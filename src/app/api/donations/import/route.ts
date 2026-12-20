import { NextResponse } from "next/server";
import { Currency, DonationChannel, Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, isCampaignParticipant } from "@/lib/auth/guards";
import { donationReadScope } from "@/lib/auth/permissions";

export const runtime = "nodejs";

const rowSchema = z.object({
  donorName: z.string().trim().min(2).max(160),
  amount: z.string().regex(/^[0-9]{1,16}([.][0-9]{1,2})?$/),
  channel: z.nativeEnum(DonationChannel),
  itemName: z.string().trim().max(160).optional()
});
const schema = z.object({
  campaignId: z.string().uuid(),
  donationDate: z.string().date(),
  currency: z.nativeEnum(Currency),
  status: z.enum(["PLEDGED", "PAYMENT_REPORTED"]),
  rows: z.array(rowSchema).min(1).max(500)
});

export async function POST(request: Request) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Dosya veya tablo bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  const input = parsed.data;

  if (user.role === "COLLECTOR" && !(await isCampaignParticipant(input.campaignId, user.id))) {
    return NextResponse.json({ error: "Bu kampanyaya erişiminiz yok." }, { status: 403 });
  }
  const campaign = await db.campaign.findUnique({ where: { id: input.campaignId }, select: { id: true, status: true } });
  if (!campaign || campaign.status !== "ACTIVE") return NextResponse.json({ error: "Kampanya bağış kabul etmiyor." }, { status: 409 });

  const date = new Date(`${input.donationDate}T00:00:00.000Z`);
  const nextDate = new Date(date.getTime() + 24 * 60 * 60 * 1000);
  const rate = input.currency === "USD" ? new Prisma.Decimal(1) : (await db.campaignExchangeRate.findFirst({
    where: { campaignId: campaign.id, currency: input.currency, validFrom: { lt: nextDate }, OR: [{ validTo: null }, { validTo: { gt: date } }] },
    orderBy: { validFrom: "desc" }
  }))?.usdPerUnit;
  if (!rate) return NextResponse.json({ error: `Kampanya için ${input.currency} kuru seçilen tarihte tanımlı değil.` }, { status: 409 });

  const itemPrices = await db.campaignAssistanceItem.findMany({
    where: { campaignId: campaign.id, validFrom: { lt: nextDate }, OR: [{ validTo: null }, { validTo: { gt: date } }] },
    include: { item: { select: { name: true } } },
    orderBy: { validFrom: "desc" }
  });
  const itemByName = new Map<string, typeof itemPrices[number]>();
  for (const price of itemPrices) if (!itemByName.has(price.item.name.toLocaleLowerCase("tr-TR"))) itemByName.set(price.item.name.toLocaleLowerCase("tr-TR"), price);

  const normalizedRows = input.rows.map((row) => {
    const itemName = row.itemName?.trim();
    const item = itemName && !/^genel bağış$/i.test(itemName) ? itemByName.get(itemName.toLocaleLowerCase("tr-TR")) : undefined;
    return { ...row, itemName, item };
  });
  const invalidItem = normalizedRows.find((row) => row.itemName && !/^genel bağış$/i.test(row.itemName) && !row.item);
  if (invalidItem) return NextResponse.json({ error: `Yardım kalemi bulunamadı: ${invalidItem.itemName}. Kalem adını kampanyadaki tanımla aynı yazın.` }, { status: 400 });

  const result = await db.$transaction(async (tx) => {
    let possibleDuplicateCount = 0;
    for (const row of normalizedRows) {
      const amount = new Prisma.Decimal(row.amount);
      const duplicate = await tx.donation.findFirst({
        where: { ...donationReadScope(user), campaignId: campaign.id, currency: input.currency, amount, donorName: { equals: row.donorName, mode: "insensitive" }, status: { not: "CANCELLED" } },
        select: { id: true }
      });
      if (duplicate) possibleDuplicateCount += 1;
      const donation = await tx.donation.create({ data: {
        campaignId: campaign.id, recordedById: user.id, donorName: row.donorName, donationDate: date,
        amount, currency: input.currency, exchangeRateSnapshot: rate,
        amountUsd: amount.mul(rate).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
        channel: row.channel, status: input.status
      } });
      if (row.item) await tx.donationAllocation.create({ data: {
        donationId: donation.id, itemId: row.item.itemId, itemNameSnapshot: row.item.item.name,
        unitPriceSnapshotTry: row.item.unitPriceTry, allocatedAmount: amount
      } });
      await tx.auditLog.create({ data: {
        actorId: user.id, action: "DONATION_IMPORTED", entityType: "Donation", entityId: donation.id,
        changes: { campaignId: campaign.id, currency: input.currency, status: input.status, source: "spreadsheet" }
      } });
    }
    return { imported: normalizedRows.length, possibleDuplicateCount };
  });
  return NextResponse.json(result, { status: 201 });
}
