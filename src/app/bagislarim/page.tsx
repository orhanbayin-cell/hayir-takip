import Link from "next/link";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { DonationRecordActions } from "@/components/donation-record-actions";

export default async function MyDonationsPage() {
  const session = await requireUser();
  const donations = await db.donation.findMany({
    where: { recordedById: session.user.id },
    orderBy: [{ donationDate: "desc" }, { createdAt: "desc" }],
    include: {
      campaign: { select: { name: true } },
      allocations: { select: { itemId: true, itemNameSnapshot: true, allocatedAmount: true, quantity: true } }
    }
  });
  const campaignIds = [...new Set(donations.map((donation) => donation.campaignId))];
  const campaigns = campaignIds.length ? await db.campaign.findMany({
    where: { id: { in: campaignIds } },
    select: { id: true, assistanceItems: { select: { itemId: true, item: { select: { name: true } } } } }
  }) : [];
  const itemOptionsByCampaign = new Map(campaigns.map((campaign) => [
    campaign.id,
    Array.from(new Map(campaign.assistanceItems.map((price) => [price.itemId, { id: price.itemId, name: price.item.name }])).values())
  ]));
  const active = donations.filter((donation) => donation.status !== "CANCELLED");
  const donors = new Map<string, { count: number; pledged: Prisma.Decimal; reported: Prisma.Decimal; verified: Prisma.Decimal; cancelled: number; items: Set<string> }>();
  for (const donation of donations) {
    const row = donors.get(donation.donorName) ?? { count: 0, pledged: new Prisma.Decimal(0), reported: new Prisma.Decimal(0), verified: new Prisma.Decimal(0), cancelled: 0, items: new Set<string>() };
    row.count += 1;
    if (donation.status === "PLEDGED") row.pledged = row.pledged.plus(donation.amountUsd);
    if (donation.status === "PAYMENT_REPORTED") row.reported = row.reported.plus(donation.amountUsd);
    if (donation.status === "PAYMENT_VERIFIED") row.verified = row.verified.plus(donation.amountUsd);
    if (donation.status === "CANCELLED") row.cancelled += 1;
    else for (const allocation of donation.allocations) row.items.add(allocation.itemNameSnapshot);
    donors.set(donation.donorName, row);
  }
  const donorRows = Array.from(donors, ([donorName, totals]) => ({ donorName, ...totals })).sort((a, b) => b.verified.plus(b.reported).plus(b.pledged).comparedTo(a.verified.plus(a.reported).plus(a.pledged)));
  const sum = (status: string) => active.filter((donation) => donation.status === status).reduce((total, donation) => total.plus(donation.amountUsd), new Prisma.Decimal(0));
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl">
    <Link href="/panel" className="text-sm font-medium text-[var(--brand)]">← Panele dön</Link>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold">Bağışlarım</h1><p className="mt-2 text-sm text-[var(--muted)]">Yalnızca sizin kaydettiğiniz bağışları ve bağışçı bazlı özeti görürsünüz.</p></div><Link href="/api/donations/export" className="inline-flex min-h-11 items-center rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-semibold">Excel için CSV indir</Link></div>
    <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[["Taahhüt", sum("PLEDGED")], ["Ödeme bildirildi", sum("PAYMENT_REPORTED")], ["Doğrulandı", sum("PAYMENT_VERIFIED")], ["Bağışçı", donorRows.length]].map(([label, amount]) => <article key={String(label)} className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">{String(label)}</p><p className="mt-2 text-xl font-semibold">{String(label) === "Bağışçı" ? String(amount) : formatMoney(amount as Prisma.Decimal, "USD")}</p></article>)}
    </section>
    <section className="mt-6 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><h2 className="font-semibold">Bağışçı bazında özet</h2>{donorRows.length ? <div className="mt-3 divide-y divide-[var(--line)]">{donorRows.map((donor) => <article key={donor.donorName} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto] sm:items-center"><div><p className="font-medium">{donor.donorName}</p><p className="mt-1 text-xs text-[var(--muted)]">{donor.count} kayıt{donor.cancelled ? ` · ${donor.cancelled} iptal` : ""}</p>{donor.items.size > 0 && <p className="mt-1 text-xs text-[var(--brand)]">Yardım türü: {Array.from(donor.items).join(" · ")}</p>}</div><div className="grid grid-cols-3 gap-3 text-right text-xs sm:min-w-[380px]"><p><span className="block text-[var(--muted)]">Taahhüt</span><strong>{formatMoney(donor.pledged, "USD")}</strong></p><p><span className="block text-[var(--muted)]">Bildirildi</span><strong>{formatMoney(donor.reported, "USD")}</strong></p><p><span className="block text-[var(--muted)]">Doğrulandı</span><strong>{formatMoney(donor.verified, "USD")}</strong></p></div></article>)}</div> : <p className="py-8 text-sm text-[var(--muted)]">Henüz bağış kaydı yok.</p>}</section>
    <section className="mt-6 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><h2 className="font-semibold">Tüm bağış kayıtları</h2><p className="mt-1 text-xs text-[var(--muted)]">Kendi kayıtlarınızı düzenleyebilirsiniz. İptal edilen kayıtlar silinmez; denetim izi için saklanır.</p>{donations.length ? <div className="mt-3 divide-y divide-[var(--line)]">{donations.map((donation) => {
      const canEdit = donation.status !== "CANCELLED" && (session.user.role === "SUPER_ADMIN" || donation.status !== "PAYMENT_VERIFIED");
      const canCancel = donation.status !== "CANCELLED" && (session.user.role === "SUPER_ADMIN" || donation.status !== "PAYMENT_VERIFIED");
      return <article key={donation.id} className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start"><div><p className="font-medium">{donation.donorName}</p><p className="mt-1 text-xs text-[var(--muted)]">{donation.campaign.name} · {new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" }).format(donation.donationDate)} · {statusLabel(donation.status)}</p><p className="mt-1 text-sm font-semibold">{formatMoney(donation.amount, donation.currency)} <span className="text-xs font-normal text-[var(--muted)]">({formatMoney(donation.amountUsd, "USD")})</span></p>{donation.allocations.length > 0 && <p className="mt-1 text-xs text-[var(--muted)]">Yardım türü: {donation.allocations.map((allocation) => allocation.itemNameSnapshot).join(" · ")}</p>}</div><DonationRecordActions
        donationId={donation.id}
        canEdit={canEdit}
        canCancel={canCancel}
        items={itemOptionsByCampaign.get(donation.campaignId) ?? []}
        initialValues={{
          donorName: donation.donorName,
          amount: donation.amount.toString(),
          currency: donation.currency,
          donationDate: donation.donationDate.toISOString().slice(0, 10),
          channel: donation.channel,
          status: donation.status,
          reference: donation.reference ?? "",
          description: donation.description ?? "",
          followUpDate: donation.followUpAt?.toISOString().slice(0, 10) ?? "",
          followUpNote: donation.followUpNote ?? "",
          allocations: donation.allocations.map((allocation) => ({ itemId: allocation.itemId ?? "", amount: allocation.allocatedAmount.toString(), quantity: allocation.quantity?.toString() ?? "" }))
        }}
      /></article>;
    })}</div> : <p className="py-8 text-sm text-[var(--muted)]">Henüz bağış kaydı yok.</p>}</section>
  </div></main>;
}
function statusLabel(status: string) { return ({ PLEDGED: "Taahhüt edildi", PAYMENT_REPORTED: "Ödeme bildirildi", PAYMENT_VERIFIED: "Ödeme doğrulandı", CANCELLED: "İptal edildi" } as Record<string, string>)[status] ?? status; }
