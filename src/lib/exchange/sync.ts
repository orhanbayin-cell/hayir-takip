import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { fetchTcmbSnapshot, type TcmbSnapshot } from "@/lib/exchange/tcmb";

const currencies = ["TRY", "USD", "EUR"] as const;

export async function syncCampaignRates(campaignId: string, snapshot: TcmbSnapshot, actorId: string | null = null) {
  const sourceDate = new Date(`${snapshot.sourceDate}T00:00:00.000Z`);
  const changes: Array<{ currency: string; usdPerUnit: string }> = [];

  for (const currency of currencies) {
    const usdPerUnit = new Prisma.Decimal(snapshot.usdPerUnit[currency]);
    const current = await db.campaignExchangeRate.findFirst({
      where: { campaignId, currency, validTo: null },
      orderBy: { validFrom: "desc" }
    });
    if (current?.source === "TCMB" && current.sourceDate?.getTime() === sourceDate.getTime() && current.usdPerUnit.eq(usdPerUnit)) {
      if (current.validFrom.getTime() !== sourceDate.getTime()) {
        await db.campaignExchangeRate.update({ where: { id: current.id }, data: { validFrom: sourceDate } });
      }
      continue;
    }

    await db.$transaction(async (tx) => {
      await tx.campaignExchangeRate.updateMany({ where: { campaignId, currency, validTo: null }, data: { validTo: sourceDate } });
      const created = await tx.campaignExchangeRate.create({
        data: { campaignId, currency, usdPerUnit, source: "TCMB", sourceDate, validFrom: sourceDate, createdById: actorId }
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "EXCHANGE_RATE_SYNCED",
          entityType: "CampaignExchangeRate",
          entityId: created.id,
          changes: { currency, usdPerUnit: usdPerUnit.toFixed(8), source: "TCMB", sourceDate: snapshot.sourceDate }
        }
      });
    });
    changes.push({ currency, usdPerUnit: usdPerUnit.toFixed(8) });
  }
  return { sourceDate: snapshot.sourceDate, changes };
}

export async function syncActiveCampaignRates() {
  const snapshot = await fetchTcmbSnapshot();
  const campaigns = await db.campaign.findMany({ where: { status: "ACTIVE" }, select: { id: true } });
  const results = [];
  for (const campaign of campaigns) results.push({ campaignId: campaign.id, ...(await syncCampaignRates(campaign.id, snapshot)) });
  return { sourceDate: snapshot.sourceDate, campaignsSynced: results.length, results };
}
