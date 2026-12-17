import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

const updateSchema = z.object({ name: z.string().trim().min(4).max(200).optional(), description: z.string().max(5000).nullable().optional(), status: z.enum(["DRAFT", "ACTIVE", "CLOSED", "ARCHIVED"]).optional(), defaultTargetAmount: z.string().regex(/^\d{1,16}(\.\d{1,2})?$/).optional(), startDate: z.string().date().optional(), endDate: z.string().date().nullable().optional() });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kampanya bilgilerini kontrol edin." }, { status: 400 });
  const existing = await db.campaign.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Kampanya bulunamadı." }, { status: 404 });
  const data = {
    ...parsed.data,
    ...(parsed.data.defaultTargetAmount ? { defaultTargetAmount: new Prisma.Decimal(parsed.data.defaultTargetAmount) } : {}),
    ...(parsed.data.startDate ? { startDate: new Date(`${parsed.data.startDate}T00:00:00.000Z`) } : {}),
    ...(parsed.data.endDate ? { endDate: new Date(`${parsed.data.endDate}T00:00:00.000Z`) } : parsed.data.endDate === null ? { endDate: null } : {})
  };
  const updated = await db.$transaction(async (tx) => {
    const row = await tx.campaign.update({ where: { id }, data });
    await tx.auditLog.create({ data: { actorId: user.id, action: "CAMPAIGN_UPDATED", entityType: "Campaign", entityId: id, changes: parsed.data } });
    return row;
  });
  return NextResponse.json({ campaign: updated });
}
