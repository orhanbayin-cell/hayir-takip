import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });

  const donations = await db.donation.findMany({
    where: { recordedById: user.id },
    orderBy: [{ donationDate: "desc" }, { createdAt: "desc" }],
    include: { campaign: { select: { name: true } }, allocations: { select: { itemNameSnapshot: true } } }
  });
  const headers = ["Kampanya", "Bağışçı", "Bağış tarihi", "Tutar", "Para birimi", "USD karşılığı", "Ödeme kanalı", "Durum", "Yardım kalemleri", "Dekont / işlem referansı", "Açıklama"];
  const rows = donations.map((donation) => [
    donation.campaign.name,
    donation.donorName,
    donation.donationDate.toISOString().slice(0, 10),
    donation.amount.toFixed(2).replace(".", ","),
    donation.currency,
    donation.amountUsd.toFixed(2).replace(".", ","),
    channelLabel(donation.channel),
    statusLabel(donation.status),
    donation.allocations.map((allocation) => allocation.itemNameSnapshot).join(", "),
    donation.reference ?? "",
    donation.description ?? ""
  ]);
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="hayir-takip-bagislarim-${date}.csv"`,
      "cache-control": "private, no-store"
    }
  });
}

function csvCell(value: string) {
  const safe = /^[\\s]*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function channelLabel(channel: string) {
  return ({ ONLINE: "Online ödeme", CASH: "Elden", ASSOCIATION_BANK: "Dernek banka hesabı" } as Record<string, string>)[channel] ?? channel;
}

function statusLabel(status: string) {
  return ({ PLEDGED: "Taahhüt edildi", PAYMENT_REPORTED: "Ödeme bildirildi", PAYMENT_VERIFIED: "Ödeme doğrulandı", CANCELLED: "İptal edildi" } as Record<string, string>)[status] ?? status;
}
