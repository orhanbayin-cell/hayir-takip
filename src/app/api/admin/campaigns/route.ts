import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

const optionalDate = z.preprocess((value) => value === "" ? undefined : value, z.string().date().optional());
const optionalUrl = z.preprocess((value) => value === "" ? undefined : value, z.string().url().max(500).optional());
const campaignInput = z.object({ name: z.string().trim().min(4).max(200), description: z.string().max(5000).optional(), startDate: z.string().date(), endDate: optionalDate, organization: z.string().trim().min(2).max(200), defaultTargetAmount: z.string().regex(/^\d{1,16}(\.\d{1,2})?$/).default("10000"), onlineDonationUrl: optionalUrl });

export async function GET() {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const campaigns = await db.campaign.findMany({ orderBy: { startDate: "desc" }, include: { participants: { include: { user: { select: { id: true, fullName: true, username: true, isActive: true } } } }, _count: { select: { donations: true } } } });
  return NextResponse.json(campaigns);
}

export async function POST(request: Request) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const parsed = campaignInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kampanya bilgilerini kontrol edin." }, { status: 400 });
  const itemCatalog = await db.assistanceItem.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
  const campaign = await db.$transaction(async (tx) => {
    const row = await tx.campaign.create({ data: {
      name: parsed.data.name, description: parsed.data.description, organization: parsed.data.organization,
      startDate: new Date(`${parsed.data.startDate}T00:00:00.000Z`),
      endDate: parsed.data.endDate ? new Date(`${parsed.data.endDate}T00:00:00.000Z`) : null,
      defaultTargetAmount: new Prisma.Decimal(parsed.data.defaultTargetAmount),
      targetCurrency: "USD", status: "DRAFT", onlineDonationUrl: parsed.data.onlineDonationUrl
    } });
    const existingPrices = await tx.campaignAssistanceItem.findMany({ where: { campaignId: "00000000-0000-4000-8000-000000000001", validTo: null } });
    const priceByItem = new Map(existingPrices.map((price) => [price.itemId, price.unitPriceTry]));
    if (itemCatalog.length) await tx.campaignAssistanceItem.createMany({ data: itemCatalog.map((item) => ({ campaignId: row.id, itemId: item.id, unitPriceTry: priceByItem.get(item.id) ?? null })) });
    await tx.auditLog.create({ data: { actorId: user.id, action: "CAMPAIGN_CREATED", entityType: "Campaign", entityId: row.id } });
    return row;
  });
  return NextResponse.json({ campaign }, { status: 201 });
}
