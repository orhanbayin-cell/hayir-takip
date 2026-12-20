import Link from "next/link";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";

export default async function PledgesPage() {
  const session = await requireUser();
  const user = session.user;
  const campaign = await db.campaign.findFirst({
    where: { status: "ACTIVE", ...(user.role === "COLLECTOR" ? { participants: { some: { userId: user.id } } } : {}) },
    orderBy: { startDate: "desc" }
  });
  const donations = campaign ? await db.donation.findMany({
    where: { campaignId: campaign.id, status: "PLEDGED", ...(user.role === "SUPER_ADMIN" ? {} : { recordedById: user.id }) },
    orderBy: [{ followUpAt: "asc" }, { donationDate: "asc" }, { createdAt: "asc" }],
    include: { allocations: { select: { itemNameSnapshot: true, quantity: true, allocatedAmount: true } } }
  }) : [];
  const pledgedUsd = donations.reduce((total, donation) => total.plus(donation.amountUsd), new Prisma.Decimal(0));
  const reminders = donations.filter((donation) => donation.followUpAt);
  const today = new Date().toISOString().slice(0, 10);

  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl">
    <Link href="/panel" className="text-sm font-medium text-[var(--brand)]">← Panele dön</Link>
    <div className="mt-5"><p className="text-sm font-medium text-[var(--brand)]">{campaign?.name ?? "Hayır Takip"}</p><h1 className="mt-2 text-3xl font-semibold">Taahhütler</h1><p className="mt-2 text-sm text-[var(--muted)]">Ödeme sözü verilmiş, henüz ödeme bildirimi yapılmamış bağışlar. Tahsilat takibi için ayrı listelenir.</p></div>
    {campaign ? <>
      <section className="mt-6 grid gap-3 sm:grid-cols-2"><article className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">Takip edilecek taahhüt</p><p className="mt-2 text-xl font-semibold">{formatMoney(pledgedUsd, "USD")}</p></article><article className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">Kayıt sayısı</p><p className="mt-2 text-xl font-semibold">{donations.length}</p></article></section>
      <section className="mt-6 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Hatırlatmalar</h2><p className="mt-1 text-sm text-[var(--muted)]">Takip tarihi ve notu eklenmiş taahhütler. Bu liste uygulama içinde görünür.</p></div><span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 text-sm font-medium text-[var(--brand)]">{reminders.length}</span></div>
        {reminders.length ? <div className="mt-3 divide-y divide-[var(--line)]">{reminders.map((donation) => {
          const reminderDate = donation.followUpAt!.toISOString().slice(0, 10);
          const isOverdue = reminderDate < today;
          const isToday = reminderDate === today;
          return <article key={donation.id} className="flex flex-wrap items-start justify-between gap-3 py-4"><div><div className="flex flex-wrap items-center gap-2"><p className="font-medium">{donation.donorName}</p><span className={isOverdue ? "rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700" : isToday ? "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800" : "rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--brand)]"}>{isOverdue ? "Gecikti" : isToday ? "Bugün" : "Yaklaşıyor"}</span></div><p className="mt-1 text-sm text-[var(--muted)]">{dateLabel(donation.followUpAt!)} · {donation.followUpNote || "Takip edin"}</p></div><p className="font-semibold">{formatMoney(donation.amount, donation.currency)}</p></article>;
        })}</div> : <p className="mt-4 rounded-xl bg-[var(--background)] p-4 text-sm text-[var(--muted)]">Henüz hatırlatma eklenmedi. Yeni taahhüt girerken “Hatırlatma tarihi” ve kısa not ekleyebilirsiniz.</p>}
      </section>
      <section className="mt-6 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><h2 className="font-semibold">Ödeme beklenen bağışçılar</h2>{donations.length ? <div className="mt-3 divide-y divide-[var(--line)]">{donations.map((donation) => <article key={donation.id} className="flex flex-wrap items-start justify-between gap-3 py-4"><div><p className="font-medium">{donation.donorName}</p><p className="mt-1 text-xs text-[var(--muted)]">{dateLabel(donation.donationDate)} · {channelLabel(donation.channel)}</p>{donation.allocations.length > 0 && <p className="mt-1 text-xs text-[var(--brand)]">Yardım türü: {donation.allocations.map((item) => `${item.itemNameSnapshot}${item.quantity ? ` (${formatQuantity(item.quantity)} adet)` : ""}`).join(" · ")}</p>}{donation.followUpAt && <p className="mt-1 text-xs font-medium text-[var(--brand)]">Hatırlatma: {dateLabel(donation.followUpAt)} · {donation.followUpNote || "Takip edin"}</p>}{donation.description && <p className="mt-1 text-xs text-[var(--muted)]">{donation.description}</p>}</div><div className="text-right"><p className="font-semibold">{formatMoney(donation.amount, donation.currency)}</p><p className="mt-1 text-xs text-[var(--muted)]">{formatMoney(donation.amountUsd, "USD")}</p></div></article>)}</div> : <p className="py-8 text-sm text-[var(--muted)]">Şu an takip edilecek taahhüt yok.</p>}</section>
    </> : <section className="mt-6 rounded-2xl border border-[var(--line)] bg-white p-6 text-sm text-[var(--muted)]">Size açık aktif kampanya bulunmuyor.</section>}
  </div></main>;
}

function formatQuantity(value: Prisma.Decimal) { return value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "").replace(".", ","); }
function dateLabel(value: Date) { return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" }).format(value); }
function channelLabel(channel: string) { return ({ ONLINE: "Online ödeme", CASH: "Elden", ASSOCIATION_BANK: "Dernek banka hesabı" } as Record<string, string>)[channel] ?? channel; }
