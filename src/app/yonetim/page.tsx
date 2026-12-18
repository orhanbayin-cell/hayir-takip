import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AdminConsole } from "@/components/admin-console";

const initialAssistanceNames = ["Yemek dağıtımı", "Gıda kolisi", "Battaniye", "Mazot", "Temiz su", "Elbise yardımı", "Ailelere çadır kurulumu ve yerleştirme", "Oyuncak", "Kurban", "Genel bağış"];

export default async function AdminSettingsPage() {
  const session = await requireUser();
  if (session.user.role !== "SUPER_ADMIN") redirect("/panel");
  const [campaigns, users, items] = await Promise.all([
    db.campaign.findMany({
      orderBy: { startDate: "desc" },
      include: {
        participants: { include: { user: { select: { id: true, fullName: true, username: true } } } },
        exchangeRates: { where: { validTo: null }, orderBy: { currency: "asc" } },
        assistanceItems: { where: { validTo: null }, include: { item: true }, orderBy: { item: { name: "asc" } } }
      }
    }),
    db.user.findMany({ select: { id: true, fullName: true, username: true, phone: true, role: true, isActive: true }, orderBy: { fullName: "asc" } }),
    db.assistanceItem.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  ]);

  const selectableItems = [...new Map([...initialAssistanceNames.map((name) => ({ id: name, name })), ...items].map((item) => [item.name, item])).values()];

  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl">
    <nav className="flex flex-wrap gap-2 text-sm"><a href="/panel" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2">Panele dön</a><a href="/yonetim/finans" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2">Finansal özet</a><a href="/yonetim/bagislar" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2">Doğrulama kuyruğu</a></nav>
    <h1 className="mt-5 text-3xl font-semibold">Yönetim ayarları</h1><p className="mt-2 text-sm text-[var(--muted)]">Kullanıcılar, kampanyalar, katılımcı hedefleri, döviz kurları ve yardım kalemleri.</p>
    <AdminConsole campaigns={campaigns.map((campaign) => ({ id: campaign.id, name: campaign.name, status: campaign.status, startDate: campaign.startDate.toISOString().slice(0, 10), endDate: campaign.endDate?.toISOString().slice(0, 10) ?? "", defaultTargetAmount: campaign.defaultTargetAmount.toString(), participants: campaign.participants.map((p) => ({ id: p.id, userId: p.userId, fullName: p.user.fullName, targetAmount: p.targetAmount.toString() })), rates: campaign.exchangeRates.map((rate) => ({ currency: rate.currency, usdPerUnit: rate.usdPerUnit.toString(), source: rate.source, sourceDate: rate.sourceDate?.toISOString().slice(0, 10) ?? null })), items: campaign.assistanceItems.map((price) => ({ id: price.itemId, name: price.item.name, priceTry: price.unitPriceTry?.toString() ?? "" })) }))} users={users} items={selectableItems}/>
  </div></main>;
}
