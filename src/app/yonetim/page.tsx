import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AdminConsole } from "@/components/admin-console";
import { Prisma } from "@prisma/client";
import { formatMoney } from "@/lib/money";

export default async function AdminPage() {
  const session = await requireUser();
  if (session.user.role !== "SUPER_ADMIN") redirect("/panel");
  const [campaigns, users, items] = await Promise.all([
    db.campaign.findMany({ orderBy: { startDate: "desc" }, include: { participants: { include: { user: { select: { id: true, fullName: true, username: true } } } }, exchangeRates: { where: { validTo: null }, orderBy: { currency: "asc" } }, assistanceItems: { where: { validTo: null }, include: { item: true }, orderBy: { item: { name: "asc" } } } } }),
    db.user.findMany({ select: { id: true, fullName: true, username: true, role: true, isActive: true }, orderBy: { fullName: "asc" } }),
    db.assistanceItem.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  ]);
  const campaign = campaigns.find((candidate) => candidate.status === "ACTIVE") ?? campaigns[0];
  const summary = campaign ? await Promise.all([
    db.donation.aggregate({ where: { campaignId: campaign.id, status: "PLEDGED" }, _sum: { amountUsd: true } }),
    db.donation.aggregate({ where: { campaignId: campaign.id, status: "PAYMENT_REPORTED" }, _sum: { amountUsd: true } }),
    db.donation.aggregate({ where: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" }, _sum: { amountUsd: true } }),
    db.donation.groupBy({ by: ["recordedById"], where: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" }, _sum: { amountUsd: true } }),
    db.donation.groupBy({ by: ["channel"], where: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" }, _sum: { amountUsd: true }, _count: { id: true } }),
    db.donation.groupBy({ by: ["currency"], where: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" }, _sum: { amount: true, amountUsd: true }, _count: { id: true } }),
    db.donation.findMany({ where: { campaignId: campaign.id, status: { not: "CANCELLED" } }, distinct: ["donorName"], select: { donorName: true } }),
    db.donationAllocation.findMany({ where: { donation: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" } }, select: { itemNameSnapshot: true, allocatedAmount: true, donation: { select: { exchangeRateSnapshot: true } } } })
  ]) : null;
  const totalTarget = campaign?.participants.reduce((total, participant) => total.plus(participant.targetAmount), new Prisma.Decimal(0)) ?? new Prisma.Decimal(0);
  const verifiedTotal = summary?.[2]._sum.amountUsd ?? new Prisma.Decimal(0);
  const goalPercent = totalTarget.gt(0) ? Math.min(verifiedTotal.div(totalTarget).mul(100).toNumber(), 100) : 0;
  const collectorVerified = new Map((summary?.[3] ?? []).map((entry) => [entry.recordedById, entry._sum.amountUsd ?? new Prisma.Decimal(0)]));
  const itemTotals = new Map<string, Prisma.Decimal>();
  for (const allocation of summary?.[7] ?? []) {
    const usd = allocation.allocatedAmount.mul(allocation.donation.exchangeRateSnapshot);
    itemTotals.set(allocation.itemNameSnapshot, (itemTotals.get(allocation.itemNameSnapshot) ?? new Prisma.Decimal(0)).plus(usd));
  }
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl"><a href="/panel" className="text-sm font-medium text-[var(--brand)]">← Panele dön</a><h1 className="mt-5 text-3xl font-semibold">Yönetim</h1><p className="mt-2 text-sm text-[var(--muted)]">Kampanyalar, ekip üyeleri ve hedef parametreleri.</p>
    {campaign && summary && <section className="mt-7 space-y-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-[var(--brand)]">Genel görünüm · {campaign.name}</p><p className="mt-1 text-sm text-[var(--muted)]">İlerleme yalnızca doğrulanmış ödemelere göre hesaplanır.</p></div><a href={`/api/admin/reports/export?campaignId=${campaign.id}`} className="rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-sm font-semibold">Excel için CSV indir</a></div>
      <div className="rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><div className="flex items-center justify-between gap-4"><div><p className="text-sm text-[var(--muted)]">Genel hedef · {campaign.participants.length} katılımcı</p><p className="mt-1 text-2xl font-semibold">{formatMoney(totalTarget, "USD")}</p></div><div className="text-right"><p className="text-sm text-[var(--muted)]">Gerçekleşme</p><p className="mt-1 text-2xl font-semibold">{goalPercent.toFixed(1)}%</p></div></div><div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[var(--brand-soft)]"><div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${goalPercent}%` }}/></div></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Taahhüt", formatMoney(summary[0]._sum.amountUsd ?? "0", "USD")], ["Ödeme bildirildi", formatMoney(summary[1]._sum.amountUsd ?? "0", "USD")], ["Doğrulandı", formatMoney(verifiedTotal, "USD")], ["Kalan hedef", formatMoney(Prisma.Decimal.max(totalTarget.minus(verifiedTotal), 0), "USD")]].map(([label, value]) => <article key={label} className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">{label}</p><p className="mt-2 text-xl font-semibold">{value}</p></article>)}</div>
      <div className="grid gap-5 lg:grid-cols-2"><article className="rounded-2xl border border-[var(--line)] bg-white p-5"><h2 className="font-semibold">Katılımcı hedefleri ve gerçekleşme</h2><div className="mt-3 divide-y divide-[var(--line)]">{campaign.participants.map((participant) => { const verified = collectorVerified.get(participant.userId) ?? new Prisma.Decimal(0); const percent = participant.targetAmount.gt(0) ? Math.min(verified.div(participant.targetAmount).mul(100).toNumber(), 100) : 0; return <div key={participant.id} className="py-3"><div className="flex justify-between gap-3 text-sm"><span>{participant.user.fullName}</span><span>{formatMoney(verified, "USD")} / {formatMoney(participant.targetAmount, "USD")}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--brand-soft)]"><div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${percent}%` }}/></div></div>; })}</div></article>
        <article className="rounded-2xl border border-[var(--line)] bg-white p-5"><h2 className="font-semibold">Ödeme kanalı · doğrulanmış</h2><div className="mt-3 divide-y divide-[var(--line)]">{summary[4].map((row) => <div key={row.channel} className="flex justify-between py-3 text-sm"><span>{channelLabel(row.channel)} · {row._count.id}</span><span className="font-medium">{formatMoney(row._sum.amountUsd ?? "0", "USD")}</span></div>)}{summary[4].length === 0 && <p className="py-4 text-sm text-[var(--muted)]">Henüz doğrulanmış ödeme yok.</p>}</div></article>
        <article className="rounded-2xl border border-[var(--line)] bg-white p-5"><h2 className="font-semibold">Para birimi · doğrulanmış</h2><div className="mt-3 divide-y divide-[var(--line)]">{summary[5].map((row) => <div key={row.currency} className="flex justify-between py-3 text-sm"><span>{row.currency} · {row._count.id} kayıt</span><span className="font-medium">{formatMoney(row._sum.amount ?? "0", row.currency)} · {formatMoney(row._sum.amountUsd ?? "0", "USD")}</span></div>)}{summary[5].length === 0 && <p className="py-4 text-sm text-[var(--muted)]">Henüz doğrulanmış ödeme yok.</p>}</div></article>
        <article className="rounded-2xl border border-[var(--line)] bg-white p-5"><h2 className="font-semibold">Yardım kalemi · doğrulanmış dağıtım</h2><div className="mt-3 divide-y divide-[var(--line)]">{[...itemTotals.entries()].map(([name, amount]) => <div key={name} className="flex justify-between py-3 text-sm"><span>{name}</span><span className="font-medium">{formatMoney(amount, "USD")}</span></div>)}{itemTotals.size === 0 && <p className="py-4 text-sm text-[var(--muted)]">Henüz kalemlere dağıtılmış ödeme yok.</p>}</div></article></div>
      <p className="text-sm text-[var(--muted)]">Bağışçı sayısı: {summary[6].length} · İptal edilen kayıtlar toplamlara dahil değildir.</p></section>}
    <AdminConsole campaigns={campaigns.map((campaign) => ({ id: campaign.id, name: campaign.name, status: campaign.status, startDate: campaign.startDate.toISOString().slice(0, 10), endDate: campaign.endDate?.toISOString().slice(0, 10) ?? "", defaultTargetAmount: campaign.defaultTargetAmount.toString(), participants: campaign.participants.map((p) => ({ id: p.id, userId: p.userId, fullName: p.user.fullName, targetAmount: p.targetAmount.toString() })), rates: campaign.exchangeRates.map((rate) => ({ currency: rate.currency, usdPerUnit: rate.usdPerUnit.toString(), source: rate.source, sourceDate: rate.sourceDate?.toISOString().slice(0, 10) ?? null })), items: campaign.assistanceItems.map((price) => ({ id: price.itemId, name: price.item.name, priceTry: price.unitPriceTry?.toString() ?? "" })) }))} users={users} items={items}/></div></main>;
}

function channelLabel(channel: string) { return ({ ONLINE: "Online ödeme", CASH: "Elden", ASSOCIATION_BANK: "Dernek banka hesabı" } as Record<string, string>)[channel] ?? channel; }
