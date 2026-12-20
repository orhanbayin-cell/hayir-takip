import { NextResponse } from "next/server";
import { Currency, DonationChannel, Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, isCampaignParticipant } from "@/lib/auth/guards";
import { donationReadScope } from "@/lib/auth/permissions";

export const runtime = "nodejs";

const allocationSchema = z.object({ itemId: z.string().uuid().optional(), amount: z.string().regex(/^[0-9]{1,16}([.][0-9]{1,2})?$/), quantity: z.string().regex(/^[0-9]{1,12}([.][0-9]{1,3})?$/).optional() });
const donationSchema = z.object({
  campaignId: z.string().uuid(), donorName: z.string().trim().min(2).max(160), donationDate: z.string().date(),
  amount: z.string().regex(/^[0-9]{1,16}([.][0-9]{1,2})?$/), currency: z.nativeEnum(Currency),
  channel: z.nativeEnum(DonationChannel), status: z.enum(["PLEDGED", "PAYMENT_REPORTED"]),
  reference: z.string().trim().max(160).optional(), description: z.string().trim().max(3000).optional(),
  followUpDate: z.string().date().optional(), followUpNote: z.string().trim().max(500).optional(),
  allocations: z.array(allocationSchema).max(20).default([])
});

export async function GET() {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const donations = await db.donation.findMany({
    where: donationReadScope(user),
    orderBy: { createdAt: "desc" }, take: 100,
    include: { campaign: { select: { id: true, name: true } }, allocations: { select: { itemNameSnapshot: true, allocatedAmount: true, quantity: true } } }
  });
  return NextResponse.json(donations);
}

export async function POST(request: Request) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = donationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Bağış bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  const input = parsed.data;
  if (user.role === "COLLECTOR" && !(await isCampaignParticipant(input.campaignId, user.id))) return NextResponse.json({ error: "Bu kampanyaya erişiminiz yok." }, { status: 403 });
  const campaign = await db.campaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign || campaign.status !== "ACTIVE") return NextResponse.json({ error: "Kampanya bağış kabul etmiyor." }, { status: 409 });
  const donationDateStart = new Date(`${input.donationDate}T00:00:00.000Z`);
  const donationDateEnd = new Date(donationDateStart.getTime() + 24 * 60 * 60 * 1000);
  let rate = new Prisma.Decimal(1);
  if (input.currency !== "USD") {
    const exchangeRate = await db.campaignExchangeRate.findFirst({ where: { campaignId: campaign.id, currency: input.currency, validFrom: { lt: donationDateEnd }, OR: [{ validTo: null }, { validTo: { gt: donationDateStart } }] }, orderBy: { validFrom: "desc" } });
    if (!exchangeRate) return NextResponse.json({ error: `Kampanya için ${input.currency} kuru tanımlı değil.` }, { status: 409 });
    rate = exchangeRate.usdPerUnit;
  }
  const amount = new Prisma.Decimal(input.amount);
  const amountUsd = amount.mul(rate).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const allocationTotal = input.allocations.reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0));
  if (allocationTotal.gt(amount)) return NextResponse.json({ error: "Yardım kalemlerine dağıtılan tutar bağış tutarını geçemez." }, { status: 400 });

  const duplicates = await db.donation.findMany({ where: { ...donationReadScope(user), campaignId: campaign.id, currency: input.currency, amount, donorName: { equals: input.donorName, mode: "insensitive" }, status: { not: "CANCELLED" }, ...(input.reference ? { reference: input.reference } : {}) }, select: { id: true, donorName: true, amount: true, currency: true, createdAt: true }, take: 3 });
  const donation = await db.$transaction(async (tx) => {
    const row = await tx.donation.create({ data: {
      campaignId: campaign.id, recordedById: user.id, donorName: input.donorName,
      donationDate: donationDateStart, amount, currency: input.currency,
      exchangeRateSnapshot: rate, amountUsd, channel: input.channel, status: input.status,
      reference: input.reference || null, description: input.description || null,
      followUpAt: input.status === "PLEDGED" && input.followUpDate ? new Date(`${input.followUpDate}T00:00:00.000Z`) : null,
      followUpNote: input.status === "PLEDGED" ? input.followUpNote || null : null
    } });
    for (const allocation of input.allocations) {
      const currentItem = allocation.itemId ? await tx.campaignAssistanceItem.findFirst({ where: { campaignId: campaign.id, itemId: allocation.itemId, validFrom: { lt: donationDateEnd }, OR: [{ validTo: null }, { validTo: { gt: donationDateStart } }] }, include: { item: true }, orderBy: { validFrom: "desc" } }) : null;
      if (allocation.itemId && !currentItem) throw new Error("Kampanyadaki yardım kalemi bulunamadı.");
      await tx.donationAllocation.create({ data: {
        donationId: row.id, itemId: currentItem?.itemId ?? null,
        itemNameSnapshot: currentItem?.item.name ?? "Genel bağış",
        quantity: allocation.quantity ? new Prisma.Decimal(allocation.quantity) : null,
        unitPriceSnapshotTry: currentItem?.unitPriceTry ?? null,
        allocatedAmount: new Prisma.Decimal(allocation.amount)
      } });
    }
    await tx.auditLog.create({ data: { actorId: user.id, action: "DONATION_CREATED", entityType: "Donation", entityId: row.id, changes: { campaignId: campaign.id, currency: input.currency, status: input.status } } });
    return row;
  }).catch((error: unknown) => {
    if (error instanceof Error && error.message === "Kampanyadaki yardım kalemi bulunamadı.") return null;
    throw error;
  });
  if (!donation) return NextResponse.json({ error: "Seçilen yardım kalemi bu kampanyada etkin değil." }, { status: 400 });
  return NextResponse.json({ donation, possibleDuplicates: duplicates }, { status: 201 });
}
