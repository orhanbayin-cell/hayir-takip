import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";
import { DonationImport } from "@/components/donation-import";

export default async function BulkDonationPage() {
  const user = await apiUser();
  if (!user) redirect("/giris");
  const campaigns = await db.campaign.findMany({
    where: { status: "ACTIVE", ...(user.role === "COLLECTOR" ? { participants: { some: { userId: user.id } } } : {}) },
    include: { assistanceItems: { where: { validTo: null }, include: { item: { select: { name: true } } }, orderBy: { validFrom: "desc" } } },
    orderBy: { startDate: "desc" }
  });
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-4xl">
    <a className="text-sm font-medium text-[var(--brand)]" href="/bagis/yeni">← Tek bağış girişine dön</a>
    <h1 className="mt-5 text-3xl font-semibold">Excel listesinden bağış ekle</h1>
    <p className="mt-2 text-sm text-[var(--muted)]">Hazır listenizdeki bağışları ön izlemeden geçirip topluca kaydedin.</p>
    {campaigns.length ? <DonationImport campaigns={campaigns.map((campaign) => ({ id: campaign.id, name: campaign.name, items: campaign.assistanceItems.map((price) => price.item.name) }))}/> : <div className="mt-7 rounded-2xl border border-[var(--line)] bg-white p-6 text-sm text-[var(--muted)]">Size açık aktif kampanya bulunamadı.</div>}
  </div></main>;
}
