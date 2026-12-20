import { NextResponse } from "next/server";
import { Currency, DonationChannel, Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

export const runtime = "nodejs";

const allocationSchema = z.object({
  itemId: z.string().uuid().optional(),
  amount: z.string().regex(/^[0-9]{1,16}([.][0-9]{1,2})?$/),
  quantity: z.string().regex(/^[0-9]{1,12}([.][0-9]{1,3})?$/).optional()
});
const schema = z.object({
  donorName: z.string().trim().min(2).max(160),
  donationDate: z.string().date(),
  amount: z.string().regex(/^[0-9]{1,16}([.][0-9]{1,2})?$/),
  currency: z.nativeEnum(Currency),
  channel: z.nativeEnum(DonationChannel),
  status: z.enum(["PLEDGED", "PAYMENT_REPORTED", "PAYMENT_VERIFIED"]),
  reference: z.string().trim().max(160).optional(),
  description: z.string().trim().max(3000).optional(),
  followUpDate: z.string().date().optional(),
  followUpNote: z.string().trim().max(500).optional(),
  allocations: z.array(allocationSchema).max(20)
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bağış bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });

  const donation = await db.donation.findUnique({ where: { id }, include: { allocations: true } });
  if (!donation) return NextResponse.json({ error: "Bağış kaydı bulunamadı." }, { status: 404 });
  const isAdmin = user.role === "SUPER_ADMIN";
  if (!isAdmin && donation.recordedById !== user.id) return NextResponse.json({ error: "Yalnızca kendi kaydınızı düzenleyebilirsiniz." }, { status: 403 });
  if (donation.status === "CANCELLED") return NextResponse.json({ error: "İptal edilmiş kayıt değiştirilemez." }, { status: 409 });
  if (donation.status === "PAYMENT_VERIFIED" && !isAdmin) return NextResponse.json({ error: "Doğrulanmış kaydı yalnızca baş yönetici düzeltebilir." }, { status: 403 });
  if (donation.status === "PAYMENT_VERIFIED" && parsed.data.status !== "PAYMENT_VERIFIED") return NextResponse.json({ error: "Doğrulanmış kaydın durumunu değiştirmek için baş yöneticiyle görüşün." }, { status: 409 });
  if (parsed.data.status === "PAYMENT_VERIFIED" && donation.status !== "PAYMENT_VERIFIED") return NextResponse.json({ error: "Ödeme doğrulaması bu formdan yapılamaz." }, { status: 400 });

  const campaign = await db.campaign.findUnique({ where: { id: donation.campaignId }, select: { id: true } });
  if (!campaign) return NextResponse.json({ error: "Kampanya bulunamadı." }, { status: 404 });
  const dateStart = new Date(`${parsed.data.donationDate}T00:00:00.000Z`);
  const dateEnd = new Date(dateStart.getTime() + 24 * 60 * 60 * 1000);
  let rate = new Prisma.Decimal(1);
  if (parsed.data.currency === donation.currency && dateStart.getTime() === donation.donationDate.getTime()) {
    rate = donation.exchangeRateSnapshot;
  } else if (parsed.data.currency !== "USD") {
    const exchangeRate = await db.campaignExchangeRate.findFirst({
      where: { campaignId: donation.campaignId, currency: parsed.data.currency, validFrom: { lt: dateEnd }, OR: [{ validTo: null }, { validTo: { gt: dateStart } }] },
      orderBy: { validFrom: "desc" }
    });
    if (!exchangeRate) return NextResponse.json({ error: `Kampanya için ${parsed.data.currency} kuru seçilen tarihte tanımlı değil.` }, { status: 409 });
    rate = exchangeRate.usdPerUnit;
  }
  const amount = new Prisma.Decimal(parsed.data.amount);
  const amountUsd = amount.mul(rate).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const allocationTotal = parsed.data.allocations.reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0));
  if (allocationTotal.gt(amount)) return NextResponse.json({ error: "Yardım kalemlerine dağıtılan tutar bağış tutarını geçemez." }, { status: 400 });

  const resolvedAllocations: Array<{ itemId: string | null; itemNameSnapshot: string; quantity: Prisma.Decimal | null; unitPriceSnapshotTry: Prisma.Decimal | null; allocatedAmount: Prisma.Decimal }> = [];
  for (const allocation of parsed.data.allocations) {
    const currentItem = allocation.itemId ? await db.campaignAssistanceItem.findFirst({
      where: { campaignId: donation.campaignId, itemId: allocation.itemId, validFrom: { lt: dateEnd }, OR: [{ validTo: null }, { validTo: { gt: dateStart } }] },
      include: { item: true },
      orderBy: { validFrom: "desc" }
    }) : null;
    if (allocation.itemId && !currentItem) return NextResponse.json({ error: "Seçilen yardım kalemi bu kampanya ve tarihte etkin değil." }, { status: 400 });
    resolvedAllocations.push({
      itemId: currentItem?.itemId ?? null,
      itemNameSnapshot: currentItem?.item.name ?? "Genel bağış",
      quantity: allocation.quantity ? new Prisma.Decimal(allocation.quantity) : null,
      unitPriceSnapshotTry: currentItem?.unitPriceTry ?? null,
      allocatedAmount: new Prisma.Decimal(allocation.amount)
    });
  }

  const newValues = {
    donorName: parsed.data.donorName,
    donationDate: dateStart,
    amount,
    currency: parsed.data.currency,
    exchangeRateSnapshot: rate,
    amountUsd,
    channel: parsed.data.channel,
    status: parsed.data.status,
    reference: parsed.data.reference || null,
    description: parsed.data.description || null,
    followUpAt: parsed.data.status === "PLEDGED" && parsed.data.followUpDate ? new Date(`${parsed.data.followUpDate}T00:00:00.000Z`) : null,
    followUpNote: parsed.data.status === "PLEDGED" ? parsed.data.followUpNote || null : null
  };
  const changed = await db.$transaction(async (tx) => {
    const updated = await tx.donation.updateMany({ where: { id, status: donation.status, ...(isAdmin ? {} : { recordedById: user.id }) }, data: newValues });
    if (!updated.count) return false;
    await tx.donationAllocation.deleteMany({ where: { donationId: id } });
    if (resolvedAllocations.length) await tx.donationAllocation.createMany({ data: resolvedAllocations.map((allocation) => ({ donationId: id, ...allocation })) });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "DONATION_UPDATED",
        entityType: "Donation",
        entityId: id,
        reason: "Bağış kaydı düzenlendi",
        changes: {
          before: { donorName: donation.donorName, amount: donation.amount.toString(), currency: donation.currency, donationDate: donation.donationDate.toISOString().slice(0, 10), channel: donation.channel, status: donation.status, reference: donation.reference, description: donation.description, followUpAt: donation.followUpAt?.toISOString().slice(0, 10) ?? null, followUpNote: donation.followUpNote, allocations: donation.allocations.map((row) => ({ item: row.itemNameSnapshot, amount: row.allocatedAmount.toString(), quantity: row.quantity?.toString() ?? null })) },
          after: { donorName: newValues.donorName, amount: newValues.amount.toString(), currency: newValues.currency, donationDate: newValues.donationDate.toISOString().slice(0, 10), channel: newValues.channel, status: newValues.status, reference: newValues.reference, description: newValues.description, followUpAt: newValues.followUpAt?.toISOString().slice(0, 10) ?? null, followUpNote: newValues.followUpNote, allocations: resolvedAllocations.map((row) => ({ item: row.itemNameSnapshot, amount: row.allocatedAmount.toString(), quantity: row.quantity?.toString() ?? null })) }
        }
      }
    });
    return true;
  });
  if (!changed) return NextResponse.json({ error: "Kayıt başka bir işlemle güncellendi; sayfayı yenileyip tekrar deneyin." }, { status: 409 });
  return NextResponse.json({ success: true });
}
