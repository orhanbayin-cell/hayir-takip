import { NextResponse } from "next/server";
import { Currency, Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

const schema = z.object({ currency: z.nativeEnum(Currency), usdPerUnit: z.string().regex(/^\d{1,10}(\.\d{1,8})?$/) });

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id: campaignId } = await context.params;
  const rates = await db.campaignExchangeRate.findMany({ where: { campaignId, validTo: null }, orderBy: { currency: "asc" } });
  return NextResponse.json({ rates });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id: campaignId } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kur bilgisini kontrol edin." }, { status: 400 });
  const usdPerUnit = new Prisma.Decimal(parsed.data.usdPerUnit);
  if (usdPerUnit.lte(0) || (parsed.data.currency === "USD" && !usdPerUnit.eq(1))) return NextResponse.json({ error: "Kur pozitif olmalı; USD kuru 1 olmalıdır." }, { status: 400 });
  const exists = await db.campaign.findUnique({ where: { id: campaignId }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: "Kampanya bulunamadı." }, { status: 404 });
  const now = new Date();
  const rate = await db.$transaction(async (tx) => {
    await tx.campaignExchangeRate.updateMany({ where: { campaignId, currency: parsed.data.currency, validTo: null }, data: { validTo: now } });
    const created = await tx.campaignExchangeRate.create({ data: { campaignId, currency: parsed.data.currency, usdPerUnit, source: "MANUAL", sourceDate: null, validFrom: now, createdById: user.id } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "EXCHANGE_RATE_CREATED", entityType: "CampaignExchangeRate", entityId: created.id, changes: { currency: created.currency, usdPerUnit: created.usdPerUnit.toString() } } });
    return created;
  });
  return NextResponse.json({ rate }, { status: 201 });
}
