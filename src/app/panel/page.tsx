import { redirect } from "next/navigation";
import Link from "next/link";
import { Prisma } from "@prisma/client";
import { HandHeart, LogOut, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export default async function DashboardPage() {
  const session = await requireUser();
  const user = session.user;
  const campaign = await db.campaign.findFirst({ where: { status: "ACTIVE", ...(user.role === "COLLECTOR" ? { participants: { some: { userId: user.id } } } : {}) }, orderBy: { startDate: "desc" } });
  if (!campaign) return <main className="min-h-screen p-6 md:p-12"><header className="mx-auto flex max-w-6xl items-center justify-between"><Brand/><div className="flex items-center gap-3">{user.role === "SUPER_ADMIN" && <><Link href="/yonetim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Ayarlar</Link><Link href="/yonetim/finans" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Bağış izleme özeti</Link></>}<Logout/></div></header><section className="mx-auto mt-12 max-w-6xl rounded-3xl border border-[var(--line)] bg-white p-8"><h1 className="text-2xl font-semibold">Henüz aktif kampanya yok</h1><p className="mt-2 text-[var(--muted)]">Kampanya aktif edildiğinde bağış takibi burada görünecek.</p>{user.role === "SUPER_ADMIN" && <Link href="/yonetim" className="mt-6 inline-flex rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white">Kampanya kurulumuna git</Link>}</section></main>;

  const participant = user.role === "COLLECTOR" ? await db.campaignParticipant.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } } }) : null;
  if (user.role === "COLLECTOR" && !participant) redirect("/giris?hata=kampanya-atamasi-yok");
  const where = { campaignId: campaign.id, ...(user.role === "COLLECTOR" ? { recordedById: user.id } : {}) };
  const [pledged, reported, verified, recent, donorNames] = await Promise.all([
    db.donation.aggregate({ where: { ...where, status: "PLEDGED" }, _sum: { amountUsd: true } }),
    db.donation.aggregate({ where: { ...where, status: "PAYMENT_REPORTED" }, _sum: { amountUsd: true } }),
    db.donation.aggregate({ where: { ...where, status: "PAYMENT_VERIFIED" }, _sum: { amountUsd: true } }),
    db.donation.findMany({ where, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, donorName: true, amount: true, currency: true, status: true, createdAt: true } }),
    db.donation.findMany({ where: { ...where, status: { not: "CANCELLED" } }, distinct: ["donorName"], select: { donorName: true } })
  ]);
  const donorCount = donorNames.length;
  const campaignTarget = user.role === "SUPER_ADMIN" ? await db.campaignParticipant.aggregate({ where: { campaignId: campaign.id }, _sum: { targetAmount: true } }) : null;
  const target = user.role === "SUPER_ADMIN" ? campaignTarget?._sum.targetAmount ?? new Prisma.Decimal(0) : participant?.targetAmount ?? campaign.defaultTargetAmount;
  const collected = verified._sum.amountUsd ?? new Prisma.Decimal(0);
  const percentage = new Prisma.Decimal(target).gt(0) ? Math.min(new Prisma.Decimal(collected).div(target).mul(100).toNumber(), 100) : 0;
  const remaining = new Prisma.Decimal(target).minus(collected).gt(0) ? new Prisma.Decimal(target).minus(collected) : new Prisma.Decimal(0);
  const items = [
    ["Hedef", formatMoney(target, "USD")],
    ["Taahhüt", formatMoney(pledged._sum.amountUsd ?? "0", "USD")],
    ["Ödeme bildirildi", formatMoney(reported._sum.amountUsd ?? "0", "USD")],
    ["Doğrulandı", formatMoney(collected, "USD")]
  ];
  return <main className="min-h-screen px-5 py-7 md:px-12 md:py-10">
    <header className="mx-auto flex max-w-6xl items-center justify-between"><Brand/><div className="flex items-center gap-3">{user.role === "SUPER_ADMIN" && <><a href="/yonetim/finans" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Bağış izleme</a><a href="/yonetim/bagislar" className="hidden rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium sm:inline">Doğrulama</a><a href="/yonetim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Ayarlar</a></>}<span className="hidden text-sm text-[var(--muted)] sm:inline">{user.fullName}</span><Logout/></div></header>
    <div className="mx-auto mt-10 max-w-6xl">
      <p className="text-sm font-medium text-[var(--brand)]">{campaign.name}</p><div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold tracking-tight">Merhaba, {user.fullName.split(" ")[0]}</h1><p className="mt-2 text-sm text-[var(--muted)]">Bağışlarınızı ve kampanya ilerlemesini takip edin.</p></div><a href="/bagis/yeni" className="rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white">+ Bağış ekle</a></div>
      <section className="mt-7 rounded-3xl border border-[var(--line)] bg-white p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-[var(--muted)]">Hedef gerçekleşmesi</p><p className="mt-1 text-2xl font-semibold">{percentage.toFixed(1)}%</p></div><p className="text-sm text-[var(--muted)]">Kalan {formatMoney(remaining, "USD")}</p></div><div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[var(--brand-soft)]"><div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${percentage}%` }}/></div></section>
      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.map(([label, value]) => <article key={label} className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">{label}</p><p className="mt-2 text-xl font-semibold">{value}</p></article>)}</section>
      <section className="mt-7 rounded-3xl border border-[var(--line)] bg-white p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold">Son bağışlar</h2><p className="mt-1 text-sm text-[var(--muted)]">{donorCount} bağışçı kaydı</p></div><ShieldCheck size={20} className="text-[var(--brand)]"/></div>
        <div className="mt-4 divide-y divide-[var(--line)]">{recent.length ? recent.map((donation) => <div key={donation.id} className="flex items-center justify-between gap-4 py-4"><div><p className="font-medium">{donation.donorName}</p><p className="mt-1 text-xs text-[var(--muted)]">{new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(donation.createdAt)} · {statusLabel(donation.status)}</p></div><p className="shrink-0 font-semibold">{formatMoney(donation.amount, donation.currency)}</p></div>) : <p className="py-8 text-center text-sm text-[var(--muted)]">Henüz bağış kaydı yok.</p>}</div>
      </section>
    </div>
  </main>;
}

function Brand() { return <Link href="/" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]"><HandHeart size={21}/></span><span className="font-semibold">Hayır Takip</span></Link>; }
function Logout() { return <form action="/api/auth/logout" method="post"><button className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium"><LogOut size={16}/> Çıkış</button></form>; }
function statusLabel(status: string) { return ({ PLEDGED: "Taahhüt edildi", PAYMENT_REPORTED: "Ödeme bildirildi", PAYMENT_VERIFIED: "Ödeme doğrulandı", CANCELLED: "İptal edildi" } as Record<string, string>)[status] ?? status; }
