import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";

const querySchema = z.object({ campaignId: z.string().uuid().optional() });

export async function GET(request: Request) {
  const session = await requireUser();
  if (session.user.role !== "SUPER_ADMIN") return new Response("Yetkisiz.", { status: 403 });

  const query = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
  if (!query.success) return new Response("Rapor filtresi geçersiz.", { status: 400 });
  const campaignId = query.data.campaignId;
  if (campaignId && !(await db.campaign.findUnique({ where: { id: campaignId }, select: { id: true } }))) {
    return new Response("Kampanya bulunamadı.", { status: 404 });
  }

  const donations = await db.donation.findMany({
    where: campaignId ? { campaignId } : {},
    orderBy: [{ donationDate: "desc" }, { createdAt: "desc" }],
    take: 50000,
    include: {
      campaign: { select: { name: true } },
      recordedBy: { select: { fullName: true } },
      allocations: { select: { itemNameSnapshot: true, allocatedAmount: true, quantity: true } }
    }
  });

  await db.auditLog.create({ data: {
    actorId: session.userId,
    action: "DONATION_REPORT_EXPORTED",
    entityType: campaignId ? "Campaign" : "DonationReport",
    entityId: campaignId ?? null,
    changes: { campaignId: campaignId ?? null, recordCount: donations.length, format: "CSV" }
  } });

  const rows = [
    ["Kampanya", "Bağışçı", "Bağış tarihi", "Tutar", "Para birimi", "Kur (USD/birim)", "USD karşılığı", "Ödeme kanalı", "Durum", "Referans", "Yardım kalemleri", "Kaydeden", "Açıklama", "Kayıt zamanı"],
    ...donations.map((donation) => [
      donation.campaign.name,
      donation.donorName,
      donation.donationDate.toISOString().slice(0, 10),
      donation.amount.toString(),
      donation.currency,
      donation.exchangeRateSnapshot.toString(),
      donation.amountUsd.toString(),
      channelLabel(donation.channel),
      statusLabel(donation.status),
      donation.reference ?? "",
      donation.allocations.map((allocation) => `${allocation.itemNameSnapshot}${allocation.quantity ? ` (${allocation.quantity.toString()})` : ""}: ${allocation.allocatedAmount.toString()}`).join(" | "),
      donation.recordedBy.fullName,
      donation.description ?? "",
      donation.createdAt.toISOString()
    ])
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
  const filename = `bagis-raporu-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(csv, { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="${filename}"`,
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff"
  } });
}

function csvCell(value: string) {
  const formulaSafe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${formulaSafe.replaceAll('"', '""')}"`;
}

function channelLabel(channel: string) {
  return ({ ONLINE: "Online ödeme", CASH: "Elden", ASSOCIATION_BANK: "Dernek banka hesabı" } as Record<string, string>)[channel] ?? channel;
}

function statusLabel(status: string) {
  return ({ PLEDGED: "Taahhüt edildi", PAYMENT_REPORTED: "Ödeme bildirildi", PAYMENT_VERIFIED: "Ödeme doğrulandı", CANCELLED: "İptal edildi" } as Record<string, string>)[status] ?? status;
}
