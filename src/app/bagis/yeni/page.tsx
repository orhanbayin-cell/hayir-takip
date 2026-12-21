import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";
import { DonationForm } from "@/components/donation-form";

export default async function NewDonationPage() {
  const user = await apiUser();
  if (!user) redirect("/giris");
  const campaigns = await db.campaign.findMany({
    where: { status: "ACTIVE", ...(user.role === "COLLECTOR" ? { participants: { some: { userId: user.id } } } : {}) },
    include: { assistanceItems: { where: { validTo: null }, include: { item: true }, orderBy: { validFrom: "desc" } } },
    orderBy: { startDate: "desc" }
  });
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-3xl"><div className="flex flex-wrap items-center justify-between gap-3"><a className="text-sm font-medium text-[var(--brand)]" href="/panel">← Panele dön</a><a className="rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm font-medium" href="/bagis/toplu">Excel listesinden yükle</a></div><h1 className="mt-5 text-3xl font-semibold">Yeni bağış kaydı</h1><p className="mt-2 text-sm text-[var(--muted)]">{user.role === "USER_ADMIN" ? "Kendi topladığınız bağışı kaydedin. Bu hesap diğer ekip üyelerinin bağışlarını göremez." : "Bu uygulama ödeme almaz; harici kanallardan gelen bağışları kaydeder."}</p>{campaigns.length ? <DonationForm campaigns={campaigns.map((campaign) => ({ id: campaign.id, name: campaign.name, items: campaign.assistanceItems.map((price) => ({ id: price.itemId, name: price.item.name, price: price.unitPriceTry?.toString() ?? null })) }))}/> : <div className="mt-7 rounded-2xl border border-[var(--line)] bg-white p-6 text-sm text-[var(--muted)]">Size atanmış aktif bir kampanya yok.</div>}</div></main>;
}
