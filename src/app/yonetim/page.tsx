import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AdminConsole } from "@/components/admin-console";

export default async function AdminPage() {
  const session = await requireUser();
  if (session.user.role !== "SUPER_ADMIN") redirect("/panel");
  const [campaigns, users, items] = await Promise.all([
    db.campaign.findMany({ orderBy: { startDate: "desc" }, include: { participants: { include: { user: { select: { id: true, fullName: true, username: true } } } }, exchangeRates: { where: { validTo: null }, orderBy: { currency: "asc" } }, assistanceItems: { where: { validTo: null }, include: { item: true }, orderBy: { item: { name: "asc" } } } } }),
    db.user.findMany({ where: { role: "COLLECTOR", isActive: true }, select: { id: true, fullName: true, username: true }, orderBy: { fullName: "asc" } }),
    db.assistanceItem.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  ]);
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl"><a href="/panel" className="text-sm font-medium text-[var(--brand)]">← Panele dön</a><h1 className="mt-5 text-3xl font-semibold">Yönetim</h1><p className="mt-2 text-sm text-[var(--muted)]">Kampanyalar, ekip üyeleri ve hedef parametreleri.</p><AdminConsole campaigns={campaigns.map((campaign) => ({ id: campaign.id, name: campaign.name, status: campaign.status, startDate: campaign.startDate.toISOString().slice(0, 10), endDate: campaign.endDate?.toISOString().slice(0, 10) ?? "", defaultTargetAmount: campaign.defaultTargetAmount.toString(), participants: campaign.participants.map((p) => ({ id: p.id, userId: p.userId, fullName: p.user.fullName, targetAmount: p.targetAmount.toString() })), rates: campaign.exchangeRates.map((rate) => ({ currency: rate.currency, usdPerUnit: rate.usdPerUnit.toString() })), items: campaign.assistanceItems.map((price) => ({ id: price.itemId, name: price.item.name, priceTry: price.unitPriceTry?.toString() ?? "" })) }))} users={users} items={items}/></div></main>;
}
