import Link from "next/link";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";

type AidSummary = {
  name: string;
  quantity: Prisma.Decimal;
  quantityRecords: number;
  records: number;
  amounts: Map<string, Prisma.Decimal>;
  statuses: Map<string, number>;
};

export default async function AidTypesPage() {
  const session = await requireUser();
  const user = session.user;
  const campaign = await db.campaign.findFirst({
    where: { status: "ACTIVE", ...(user.role === "COLLECTOR" ? { participants: { some: { userId: user.id } } } : {}) },
    orderBy: { startDate: "desc" }
  });
  const donations = campaign ? await db.donation.findMany({
    where: { campaignId: campaign.id, status: { not: "CANCELLED" }, ...(user.role === "SUPER_ADMIN" ? {} : { recordedById: user.id }) },
    select: { status: true, currency: true, allocations: { select: { itemNameSnapshot: true, quantity: true, allocatedAmount: true } } }
  }) : [];
  const summary = new Map<string, AidSummary>();
  for (const donation of donations) {
    for (const allocation of donation.allocations) {
      const row = summary.get(allocation.itemNameSnapshot) ?? {
        name: allocation.itemNameSnapshot,
        quantity: new Prisma.Decimal(0),
        quantityRecords: 0,
        records: 0,
        amounts: new Map<string, Prisma.Decimal>(),
        statuses: new Map<string, number>()
      };
      row.records += 1;
      if (allocation.quantity) {
        row.quantity = row.quantity.plus(allocation.quantity);
        row.quantityRecords += 1;
      }
      row.amounts.set(donation.currency, (row.amounts.get(donation.currency) ?? new Prisma.Decimal(0)).plus(allocation.allocatedAmount));
      row.statuses.set(donation.status, (row.statuses.get(donation.status) ?? 0) + 1);
      summary.set(allocation.itemNameSnapshot, row);
    }
  }
  const items = Array.from(summary.values()).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  const totalQuantity = items.reduce((sum, item) => sum.plus(item.quantity), new Prisma.Decimal(0));
  const quantityRecords = items.reduce((sum, item) => sum + item.quantityRecords, 0);

  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl">
    <Link href="/panel" className="text-sm font-medium text-[var(--brand)]">← Panele dön</Link>
    <div className="mt-5"><p className="text-sm font-medium text-[var(--brand)]">{campaign?.name ?? "Hayır Takip"}</p><h1 className="mt-2 text-3xl font-semibold">Yardım türleri</h1><p className="mt-2 text-sm text-[var(--muted)]">{user.role === "SUPER_ADMIN" ? "Kampanyadaki tüm bağış kayıtlarının yardım kalemi dağılımı." : "Yalnızca sizin girdiğiniz bağışların yardım kalemi dağılımı."}</p></div>
    {campaign ? <>
      <section className="mt-6 grid gap-3 sm:grid-cols-3"><article className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">Yardım türü</p><p className="mt-2 text-xl font-semibold">{items.length}</p></article><article className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">Adedi girilmiş kalem</p><p className="mt-2 text-xl font-semibold">{formatQuantity(totalQuantity)}</p></article><article className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">Adet girilen kayıt</p><p className="mt-2 text-xl font-semibold">{quantityRecords}</p></article></section>
      <section className="mt-6 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><h2 className="font-semibold">Kalem bazında ayrıntı</h2><p className="mt-1 text-sm text-[var(--muted)]">İptal kayıtları hariçtir. Adet toplamı yalnızca bağış girişinde adet yazılmış kayıtları kapsar.</p>{items.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{items.map((item) => <article key={item.name} className="rounded-2xl border border-[var(--line)] bg-[var(--background)] p-5"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{item.name}</h3><p className="mt-1 text-xs text-[var(--muted)]">{item.records} kayıt · {statusSummary(item.statuses)}</p></div><p className="text-right text-lg font-semibold">{item.quantityRecords ? `${formatQuantity(item.quantity)} adet` : "Adet girilmemiş"}</p></div><div className="mt-4 space-y-1 border-t border-[var(--line)] pt-3 text-sm">{Array.from(item.amounts, ([currency, amount]) => <p key={currency} className="flex justify-between gap-3"><span className="text-[var(--muted)]">Dağıtılan tutar</span><strong>{formatMoney(amount, currency)}</strong></p>)}</div></article>)}</div> : <p className="py-8 text-sm text-[var(--muted)]">Henüz yardım kalemine dağıtılmış bağış yok. Bağış girişinde “Kalem ekle” seçerek yardım türü ve adedi girebilirsiniz.</p>}</section>
    </> : <section className="mt-6 rounded-2xl border border-[var(--line)] bg-white p-6 text-sm text-[var(--muted)]">Size açık aktif kampanya bulunmuyor.</section>}
  </div></main>;
}

function formatQuantity(value: Prisma.Decimal) { return value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "").replace(".", ","); }
function statusSummary(statuses: Map<string, number>) {
  return Array.from(statuses, ([status, count]) => `${statusLabel(status)} ${count}`).join(" · ");
}
function statusLabel(status: string) { return ({ PLEDGED: "Taahhüt", PAYMENT_REPORTED: "Bildirildi", PAYMENT_VERIFIED: "Doğrulandı" } as Record<string, string>)[status] ?? status; }
