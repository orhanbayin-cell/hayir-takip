import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

const schema = z.object({ userId: z.string().uuid(), targetAmount: z.string().regex(/^\d{1,16}(\.\d{1,2})?$/).optional() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await apiUser();
  if (!admin || admin.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id: campaignId } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Katılımcı bilgilerini kontrol edin." }, { status: 400 });
  const [campaign, collector] = await Promise.all([
    db.campaign.findUnique({ where: { id: campaignId } }),
    db.user.findUnique({ where: { id: parsed.data.userId } })
  ]);
  if (!campaign || !collector || collector.role !== "COLLECTOR" || !collector.isActive) return NextResponse.json({ error: "Aktif ekip üyesi bulunamadı." }, { status: 404 });
  const targetAmount = new Prisma.Decimal(parsed.data.targetAmount ?? campaign.defaultTargetAmount.toString());
  const participant = await db.$transaction(async (tx) => {
    const row = await tx.campaignParticipant.upsert({
      where: { campaignId_userId: { campaignId, userId: collector.id } },
      create: { campaignId, userId: collector.id, targetAmount, targetCurrency: "USD" },
      update: { targetAmount }
    });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "CAMPAIGN_PARTICIPANT_ASSIGNED", entityType: "CampaignParticipant", entityId: row.id, changes: { campaignId, userId: collector.id, targetAmount: targetAmount.toString() } } });
    return row;
  });
  return NextResponse.json({ participant }, { status: 201 });
}
