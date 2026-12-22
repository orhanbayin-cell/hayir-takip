import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";

export default async function FinanceDashboardPage() {
  const session = await requireUser();
  if (session.user.role !== "SUPER_ADMIN") redirect("/panel");
  const campaign = await db.campaign.findFirst({
    orderBy: [{ status: "asc" }, { startDate: "desc" }],
    where: { status: "ACTIVE" },
    include: { participants: { include: { user: { select: { id: true, fullName: true } } } } }
  }) ?? await db.campaign.findFirst({
    orderBy: { startDate: "desc" },
    include: { participants: { include: { user: { select: { id: true, fullName: true } } } } }
  });

  if (!campaign) return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl"><AdminNav/><h1 className="mt-5 text-3xl font-semibold">Bağış izleme özeti</h1><p className="mt-3 rounded-2xl border border-[var(--line)] bg-white p-5 text-[var(--muted)]">Henüz kampanya bulunmuyor. Önce yönetim ayarlarından kampanya oluşturun.</p></div></main>;

  const [pledged, reported, verified, statusByRecorder, channels, currencies, donors, allocations, donations, allCount] = await Promise.all([
    db.donation.aggregate({ where: { campaignId: campaign.id, status: "PLEDGED" }, _sum: { amountUsd: true }, _count: { id: true } }),
    db.donation.aggregate({ where: { campaignId: campaign.id, status: "PAYMENT_REPORTED" }, _sum: { amountUsd: true }, _count: { id: true } }),
    db.donation.aggregate({ where: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" }, _sum: { amountUsd: true }, _count: { id: true } }),
    db.donation.groupBy({ by: ["recordedById", "status"], where: { campaignId: campaign.id, status: { not: "CANCELLED" } }, _sum: { amountUsd: true }, _count: { id: true } }),
    db.donation.groupBy({ by: ["channel"], where: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" }, _sum: { amountUsd: true }, _count: { id: true } }),
    db.donation.groupBy({ by: ["currency"], where: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" }, _sum: { amount: true, amountUsd: true }, _count: { id: true } }),
    db.donation.findMany({ where: { campaignId: campaign.id, status: { not: "CANCELLED" } }, distinct: ["donorName"], select: { donorName: true } }),
    db.donationAllocation.findMany({ where: { donation: { campaignId: campaign.id, status: "PAYMENT_VERIFIED" } }, select: { itemNameSnapshot: true, allocatedAmount: true, donation: { select: { exchangeRateSnapshot: true } } } }),
    db.donation.findMany({ where: { campaignId: campaign.id, status: { not: "CANCELLED" } }, orderBy: [{ donationDate: "desc" }, { createdAt: "desc" }], take: 100, include: { recordedBy: { select: { fullName: true, role: true } }, allocations: { select: { itemNameSnapshot: true, allocatedAmount: true, quantity: true } } } }),
    db.donation.count({ where: { campaignId: campaign.id, status: { not: "CANCELLED" } } })
  ]);

  const totalTarget = campaign.participants.reduce((total, participant) => total.plus(participant.targetAmount), new Prisma.Decimal(0));
  const pledgedTotal = pledged._sum.amountUsd ?? new Prisma.Decimal(0);
  const reportedTotal = reported._sum.amountUsd ?? new Prisma.Decimal(0);
  const verifiedTotal = verified._sum.amountUsd ?? new Prisma.Decimal(0);
  const remaining = Prisma.Decimal.max(totalTarget.minus(verifiedTotal), 0);
  const percent = totalTarget.gt(0) ? Math.min(verifiedTotal.div(totalTarget).mul(100).toNumber(), 100) : 0;
  const campaignTargetByUser = new Map(campaign.participants.map((participant) => [participant.userId, participant.targetAmount]));
  const userNames = new Map(campaign.participants.map((participant) => [participant.userId, participant.user.fullName]));
  const recorderTotals = new Map<string, { pledged: Prisma.Decimal; reported: Prisma.Decimal; verified: Prisma.Decimal; count: number }>();
  for (const row of statusByRecorder) {
    const total = recorderTotals.get(row.recordedById) ?? { pledged: new Prisma.Decimal(0), reported: new Prisma.Decimal(0), verified: new Prisma.Decimal(0), count: 0 };
    const amount = row._sum.amountUsd ?? new Prisma.Decimal(0);
    if (row.status === "PLEDGED") total.pledged = amount;
    if (row.status === "PAYMENT_REPORTED") total.reported = amount;
    if (row.status === "PAYMENT_VERIFIED") total.verified = amount;
    total.count += row._count.id;
    recorderTotals.set(row.recordedById, total);
  }
  const participantProgress = campaign.participants.map((participant) => {
    const target = participant.targetAmount;
    const actual = recorderTotals.get(participant.userId)?.verified ?? new Prisma.Decimal(0);
    const percentage = target.gt(0) ? actual.div(target).mul(100).toNumber() : 0;
    return { id: participant.id, name: participant.user.fullName, target, actual, percentage, barWidth: Math.min(percentage, 100) };
  });
  const userIds = [...recorderTotals.keys()];
  const recorderUsers = userIds.length ? await db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, fullName: true, role: true } }) : [];
  const recorderUserById = new Map(recorderUsers.map((user) => [user.id, user]));
  const statusCharts = [
    { name: "Taahhüt", amount: pledgedTotal, count: pledged._count.id, color: "bg-amber-500" },
    { name: "Ödeme bildirildi", amount: reportedTotal, count: reported._count.id, color: "bg-sky-600" },
    { name: "Ödeme doğrulandı", amount: verifiedTotal, count: verified._count.id, color: "bg-[var(--brand)]" }
  ];
  const maxStatusAmount = Prisma.Decimal.max(...statusCharts.map((item) => item.amount), new Prisma.Decimal(1));
  const itemTotals = new Map<string, Prisma.Decimal>();
  for (const allocation of allocations) {
    const usd = allocation.allocatedAmount.mul(allocation.donation.exchangeRateSnapshot);
    itemTotals.set(allocation.itemNameSnapshot, (itemTotals.get(allocation.itemNameSnapshot) ?? new Prisma.Decimal(0)).plus(usd));
  }

  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl">
    <AdminNav/><h1 className="mt-5 text-3xl font-semibold">Bağış izleme özeti</h1><p className="mt-2 text-sm text-[var(--muted)]">{campaign.name} · bağışçı ve bağış ayrıntıları yalnızca yöneticiye görünür.</p>
    <div className="mt-6 flex flex-wrap gap-2"><a href={`/api/admin/reports/export?campaignId=${campaign.id}`} className="rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-sm font-semibold">Bağış raporunu CSV indir</a><a href="/yonetim/bagislar" className="rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white">Doğrulama kuyruğu</a></div>
    <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><div><p className="text-sm text-[var(--muted)]">Katılımcı hedefleri toplamı · {campaign.participants.length} kişi</p><p className="mt-1 text-2xl font-semibold">{formatMoney(totalTarget, "USD")}</p></div><div className="flex flex-wrap gap-6"><div className="text-right"><p className="text-sm text-[var(--muted)]">Doğrulanmış gerçekleşme</p><p className="mt-1 text-xl font-semibold">{formatMoney(verifiedTotal, "USD")} · %{percent.toFixed(1)}</p></div><div className="text-right"><p className="text-sm text-[var(--muted)]">Kalan hedef</p><p className="mt-1 text-xl font-semibold">{formatMoney(remaining, "USD")}</p></div></div></section>
    <section className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[{ label: "Taahhüt", amount: pledgedTotal }, { label: "Ödeme bildirildi", amount: reportedTotal }, { label: "Doğrulandı", amount: verifiedTotal }, { label: "Aktif bağışçı", amount: null }].map(({ label, amount }) => <article key={label} className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">{label}</p><p className="mt-2 text-xl font-semibold">{amount === null ? donors.length : formatMoney(amount, "USD")}</p></article>)}</section>
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <article className="rounded-2xl border border-[var(--line)] bg-white p-5 md:p-6"><h2 className="font-semibold">Ödeme durumu dağılımı</h2><p className="mt-1 text-sm text-[var(--muted)]">Durumlar ayrı sayılır, iptal kayıtları dahil edilmez.</p><div className="mt-5 space-y-4">{statusCharts.map((item) => { const width = Math.min(item.amount.div(maxStatusAmount).mul(100).toNumber(), 100); return <div key={item.name}><div className="flex justify-between gap-3 text-sm"><span>{item.name} · {item.count} kayıt</span><span className="font-medium">{formatMoney(item.amount, "USD")}</span></div><div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--background)]"><div className={`h-full rounded-full ${item.color}`} style={{ width: `${width}%` }}/></div></div>; })}</div></article>
      <article className="rounded-2xl border border-[var(--line)] bg-white p-5 md:p-6"><h2 className="font-semibold">Kullanıcı bazında bağış özeti</h2><p className="mt-1 text-sm text-[var(--muted)]">Bar, doğrulanmış bağışın kişisel hedefe oranını gösterir.</p><div className="mt-4 space-y-4">{[...recorderTotals.entries()].map(([id, totals]) => { const user = recorderUserById.get(id); const target = campaignTargetByUser.get(id); const percentage = target?.gt(0) ? totals.verified.div(target).mul(100).toNumber() : null; const width = percentage === null ? 0 : Math.min(percentage, 100); return <div key={id} className="rounded-xl bg-[var(--background)] p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{user?.fullName ?? userNames.get(id) ?? "Kullanıcı"}</p><p className="mt-0.5 text-xs text-[var(--muted)]">{user?.role === "SUPER_ADMIN" ? "Baş yönetici" : "Ekip üyesi"} · {totals.count} bağış</p></div><p className="text-sm font-semibold">Doğrulandı {formatMoney(totals.verified, "USD")}</p></div>{target ? <div className="mt-3"><div className="h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${width}%` }}/></div><p className="mt-1 text-xs text-[var(--muted)]">Hedefin %{percentage?.toFixed(1)}’i · hedef {formatMoney(target, "USD")}</p></div> : <p className="mt-3 text-xs text-[var(--muted)]">Bu kullanıcıya katılımcı hedefi atanmamış.</p>}<div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[var(--muted)] sm:grid-cols-3"><span>Taahhüt {formatMoney(totals.pledged, "USD")}</span><span>Bildirildi {formatMoney(totals.reported, "USD")}</span><span>{target ? `Kişisel hedef ${formatMoney(target, "USD")}` : "Katılımcı hedefi yok"}</span></div></div>; })}{recorderTotals.size === 0 && <p className="py-5 text-sm text-[var(--muted)]">Henüz bağış kaydı yok.</p>}</div></article>
      <article className="rounded-2xl border border-[var(--line)] bg-white p-5"><h2 className="font-semibold">Ödeme kanalı · doğrulanmış</h2><Breakdown rows={channels.map((row) => ({ label: `${channelLabel(row.channel)} · ${row._count.id} kayıt`, value: formatMoney(row._sum.amountUsd ?? "0", "USD") }))}/></article>
      <article className="rounded-2xl border border-[var(--line)] bg-white p-5"><h2 className="font-semibold">Para birimi · doğrulanmış</h2><Breakdown rows={currencies.map((row) => ({ label: `${row.currency} · ${row._count.id} kayıt`, value: `${formatMoney(row._sum.amount ?? "0", row.currency)} · ${formatMoney(row._sum.amountUsd ?? "0", "USD")}` }))}/></article>
      <article className="rounded-2xl border border-[var(--line)] bg-white p-5"><h2 className="font-semibold">Yardım kalemi · doğrulanmış dağıtım</h2><Breakdown rows={[...itemTotals.entries()].map(([label, amount]) => ({ label, value: formatMoney(amount, "USD") }))}/></article>
      <article className="rounded-2xl border border-[var(--line)] bg-white p-5"><h2 className="font-semibold">Kişi bazında hedef / gerçekleşen</h2><p className="mt-1 text-xs text-[var(--muted)]">Gerçekleşen tutar yalnızca doğrulanmış bağışları gösterir.</p><div className="mt-4 space-y-4">{participantProgress.map((row) => <div key={row.id}><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-medium">{row.name}</span><span>{formatMoney(row.actual, "USD")} / {formatMoney(row.target, "USD")}</span></div><div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--brand-soft)]"><div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${row.barWidth}%` }}/></div><p className="mt-1 text-xs text-[var(--muted)]">Hedefin %{row.percentage.toFixed(1)}’i gerçekleşti</p></div>)}{participantProgress.length === 0 && <p className="py-4 text-sm text-[var(--muted)]">Henüz katılımcı hedefi atanmamış.</p>}</div></article>
    </div>
    <section id="bagis-ayrintilari" className="mt-6 scroll-mt-6 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">Bağışçı ve bağış ayrıntıları</h2><p className="mt-1 text-sm text-[var(--muted)]">{allCount} aktif kayıt · en yeni 100 kayıt gösterilir.</p></div><a href={`/api/admin/reports/export?campaignId=${campaign.id}`} className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-semibold">Tüm kayıtları dışa aktar</a></div><div className="mt-5 space-y-3">{donations.map((donation) => <details key={donation.id} className="rounded-2xl border border-[var(--line)] p-4"><summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3"><span><span className="font-semibold">{donation.donorName}</span><span className="ml-2 text-sm text-[var(--muted)]">{new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(donation.donationDate)} · {donationStatus(donation.status)}</span></span><span className="text-right"><span className="block font-semibold">{formatMoney(donation.amount, donation.currency)}</span><span className="text-xs text-[var(--muted)]">{formatMoney(donation.amountUsd, "USD")}</span></span></summary><div className="mt-4 grid gap-2 border-t border-[var(--line)] pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4"><p><span className="text-[var(--muted)]">Kaydeden:</span> {donation.recordedBy.fullName} · {donation.recordedBy.role === "SUPER_ADMIN" ? "Baş yönetici" : "Ekip üyesi"}</p><p><span className="text-[var(--muted)]">Kanal:</span> {channelLabel(donation.channel)}</p><p><span className="text-[var(--muted)]">Bağış tarihi:</span> {new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(donation.donationDate)}</p><p><span className="text-[var(--muted)]">Kayıt zamanı:</span> {new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(donation.createdAt)}</p>{donation.reference && <p className="sm:col-span-2"><span className="text-[var(--muted)]">Referans:</span> {donation.reference}</p>}{donation.description && <p className="sm:col-span-2"><span className="text-[var(--muted)]">Açıklama:</span> {donation.description}</p>}{donation.allocations.length > 0 && <p className="sm:col-span-2 lg:col-span-4"><span className="text-[var(--muted)]">Yardım kalemleri:</span> {donation.allocations.map((allocation) => `${allocation.itemNameSnapshot}${allocation.quantity ? ` (${allocation.quantity.toString()} adet)` : ""}: ${formatMoney(allocation.allocatedAmount, donation.currency)}`).join(" · ")}</p>}</div></details>)}{donations.length === 0 && <p className="py-8 text-center text-sm text-[var(--muted)]">Henüz bağış kaydı yok.</p>}</div></section>
  </div></main>;
}

function AdminNav() { return <nav className="flex flex-wrap gap-2 text-sm"><a href="/panel" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2">Panele dön</a><a href="/yonetim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2">Yönetim ayarları</a><a href="/yonetim/bagislar" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2">Doğrulama kuyruğu</a></nav>; }
function Breakdown({ rows }: { rows: { label: string; value: string }[] }) { return <div className="mt-3 divide-y divide-[var(--line)]">{rows.map((row) => <div key={row.label} className="flex justify-between gap-3 py-3 text-sm"><span>{row.label}</span><span className="text-right font-medium">{row.value}</span></div>)}{rows.length === 0 && <p className="py-4 text-sm text-[var(--muted)]">Henüz kayıt yok.</p>}</div>; }
function channelLabel(channel: string) { return ({ ONLINE: "Online ödeme", CASH: "Elden", ASSOCIATION_BANK: "Dernek banka hesabı" } as Record<string, string>)[channel] ?? channel; }
function donationStatus(status: string) { return ({ PLEDGED: "Taahhüt edildi", PAYMENT_REPORTED: "Ödeme bildirildi", PAYMENT_VERIFIED: "Doğrulandı" } as Record<string, string>)[status] ?? status; }
