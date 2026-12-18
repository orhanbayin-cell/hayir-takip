import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";
import { fetchTcmbSnapshot } from "@/lib/exchange/tcmb";
import { syncCampaignRates } from "@/lib/exchange/sync";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id: campaignId } = await context.params;
  const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { id: true } });
  if (!campaign) return NextResponse.json({ error: "Kampanya bulunamadı." }, { status: 404 });

  try {
    const snapshot = await fetchTcmbSnapshot();
    const result = await syncCampaignRates(campaignId, snapshot, user.id);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "TCMB kuru şu an alınamadı. Mevcut kurlar değiştirilmedi." }, { status: 502 });
  }
}
