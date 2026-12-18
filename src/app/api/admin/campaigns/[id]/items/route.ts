import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

const schema = z.object({ name: z.string().trim().min(2).max(160), priceTry: z.string().regex(/^\d{1,16}(\.\d{1,2})?$/).nullable() });

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id: campaignId } = await context.params;
  const items = await db.campaignAssistanceItem.findMany({ where: { campaignId, validTo: null }, include: { item: true }, orderBy: { item: { name: "asc" } } });
  return NextResponse.json({ items });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id: campaignId } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Yardım kalemi bilgilerini kontrol edin." }, { status: 400 });
  const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { id: true } });
  if (!campaign) return NextResponse.json({ error: "Kampanya bulunamadı." }, { status: 404 });
  const itemName = parsed.data.name;
  const item = await db.assistanceItem.upsert({
    where: { name: itemName },
    create: { name: itemName },
    update: { isActive: true }
  });
  const now = new Date();
  const pricing = await db.$transaction(async (tx) => {
    await tx.campaignAssistanceItem.updateMany({ where: { campaignId, itemId: item.id, validTo: null }, data: { validTo: now } });
    const row = await tx.campaignAssistanceItem.create({ data: { campaignId, itemId: item.id, unitPriceTry: parsed.data.priceTry === null ? null : new Prisma.Decimal(parsed.data.priceTry), validFrom: now } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "ASSISTANCE_ITEM_PRICE_CHANGED", entityType: "CampaignAssistanceItem", entityId: row.id, changes: { item: itemName, priceTry: parsed.data.priceTry } } });
    return row;
  });
  return NextResponse.json({ item, pricing }, { status: 201 });
}
