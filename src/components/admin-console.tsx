"use client";

import { useState } from "react";

type Participant = { id: string; userId: string; fullName: string; targetAmount: string };
type Campaign = { id: string; name: string; status: string; startDate: string; endDate: string; defaultTargetAmount: string; participants: Participant[]; rates: { currency: string; usdPerUnit: string; source: string; sourceDate: string | null }[]; items: { id: string; name: string; priceTry: string }[] };
type User = { id: string; fullName: string; username: string; phone: string | null; role: string; isActive: boolean };
type Item = { id: string; name: string };

export function AdminConsole({ campaigns, users, items }: { campaigns: Campaign[]; users: User[]; items: Item[] }) {
  const [notice, setNotice] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(url: string, method: string, body: unknown) {
    setBusy(true); setNotice("");
    try {
      const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setNotice(result.error ?? "İşlem tamamlanamadı."); return null; }
      return result;
    } catch { setNotice("Bağlantı kurulamadı. Yeniden deneyin."); return null; }
    finally { setBusy(false); }
  }
  function formValues(event: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    return Object.fromEntries(data.entries());
  }
  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const result = await send("/api/admin/users", "POST", formValues(event));
    if (result?.temporaryPassword) { setTempPassword(result.temporaryPassword); setNotice(`Kullanıcı ${result.user.username} oluşturuldu. Geçici şifreyi güvenli şekilde iletin.`); form.reset(); }
  }
  async function createCampaign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const result = await send("/api/admin/campaigns", "POST", formValues(event));
    if (result) window.location.reload();
  }
  async function userAction(id: string, action: "activate" | "deactivate" | "reset_password") {
    const result = await send(`/api/admin/users/${id}`, "POST", { action });
    if (result?.temporaryPassword) { setTempPassword(result.temporaryPassword); setNotice("Geçici şifreyi güvenli şekilde iletin."); }
    else if (result) window.location.reload();
  }
  async function updateUser(event: React.FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const result = await send(`/api/admin/users/${id}`, "PATCH", formValues(event));
    if (result) window.location.reload();
  }
  async function syncRates(campaignId: string) {
    const result = await send(`/api/admin/campaigns/${campaignId}/rates/sync`, "POST", {});
    if (result) window.location.reload();
  }

  return <div className="mt-8 space-y-8">
    {notice && <div role="status" className="rounded-xl bg-[var(--brand-soft)] p-4 text-sm text-[var(--brand)]">{notice}{tempPassword && <p className="mt-2 select-all break-all font-mono font-semibold text-[var(--foreground)]">{tempPassword}</p>}</div>}
    <section className="rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><h2 className="text-xl font-semibold">Kullanıcılar</h2><p className="mt-1 text-sm text-[var(--muted)]">Yeni ekip hesabı oluşturun veya mevcut hesabı güncelleyin.</p><form onSubmit={createUser} className="mt-5 grid gap-3 md:grid-cols-4"><input name="fullName" required placeholder="Adı soyadı" className={control}/><input name="username" required minLength={3} placeholder="Kullanıcı adı" className={control}/><input name="phone" placeholder="Telefon (opsiyonel)" className={control}/><select name="role" className={control}><option value="COLLECTOR">Yardım toplayan</option><option value="USER_ADMIN">Ekip yöneticisi</option><option value="SUPER_ADMIN">Baş yönetici</option></select><button disabled={busy} className={button}>Kullanıcı oluştur</button></form><div className="mt-4 divide-y divide-[var(--line)]">{users.map((user) => <article key={user.id} className="py-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">{user.fullName}</p><p className="mt-0.5 text-xs text-[var(--muted)]">@{user.username} · {user.role === "SUPER_ADMIN" ? "Baş yönetici" : user.role === "USER_ADMIN" ? "Ekip yöneticisi" : "Ekip üyesi"} · {user.isActive ? "Aktif" : "Pasif"}{user.phone ? ` · ${user.phone}` : ""}</p></div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => userAction(user.id, user.isActive ? "deactivate" : "activate")} className="rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs">{user.isActive ? "Pasif yap" : "Aktifleştir"}</button><button type="button" disabled={busy} onClick={() => userAction(user.id, "reset_password")} className="rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs">Geçici şifre oluştur</button></div></div><details className="mt-3"><summary className="cursor-pointer text-xs font-medium text-[var(--brand)]">Kullanıcı bilgilerini düzenle</summary><form onSubmit={(event) => updateUser(event, user.id)} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><input name="fullName" required minLength={3} defaultValue={user.fullName} placeholder="Adı soyadı" className={control}/><input name="username" required minLength={3} defaultValue={user.username} placeholder="Kullanıcı adı" className={control}/><input name="phone" defaultValue={user.phone ?? ""} placeholder="Telefon (opsiyonel)" className={control}/><select name="role" defaultValue={user.role} className={control}><option value="COLLECTOR">Yardım toplayan</option><option value="USER_ADMIN">Ekip yöneticisi</option><option value="SUPER_ADMIN">Baş yönetici</option></select><button disabled={busy} className={button}>Değişiklikleri kaydet</button></form></details></article>)}</div></section>

    <section className="rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><h2 className="text-xl font-semibold">Kampanya oluştur</h2><form onSubmit={createCampaign} className="mt-5 grid gap-3 md:grid-cols-2"><input name="name" required minLength={4} placeholder="Kampanya adı" className={control}/><input name="organization" required defaultValue="Sunrise Help ve Hicaz Derneği" placeholder="Organizasyon" className={control}/><input name="startDate" type="date" required className={control}/><input name="endDate" type="date" className={control}/><input name="defaultTargetAmount" type="number" min="0" step="0.01" defaultValue="10000" required placeholder="Kişi başı hedef (USD)" className={control}/><input name="onlineDonationUrl" type="url" placeholder="Online bağış adresi (opsiyonel)" className={control}/><textarea name="description" placeholder="Açıklama" className={`${control} md:col-span-2`}/><button disabled={busy} className={button}>Taslak kampanya oluştur</button></form></section>

    <section className="space-y-4"><h2 className="text-xl font-semibold">Kampanyalar</h2>{campaigns.map((campaign) => <article key={campaign.id} className="rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="text-lg font-semibold">{campaign.name}</h3><p className="mt-1 text-sm text-[var(--muted)]">{campaign.startDate} · varsayılan hedef ${campaign.defaultTargetAmount} · {campaign.participants.length} katılımcı</p></div><div className="flex gap-2">{["DRAFT", "ACTIVE", "CLOSED", "ARCHIVED"].map((status) => <button key={status} onClick={async () => { const result = await send(`/api/admin/campaigns/${campaign.id}`, "PATCH", { status }); if (result) window.location.reload(); }} disabled={busy || status === campaign.status} className={`rounded-lg px-3 py-2 text-xs font-medium ${status === campaign.status ? "bg-[var(--brand)] text-white" : "border border-[var(--line)]"}`}>{statusText(status)}</button>)}</div></div>
      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <form onSubmit={async (event) => { event.preventDefault(); const values = formValues(event); const result = await send(`/api/admin/campaigns/${campaign.id}/participants`, "POST", { ...values, targetAmount: values.targetAmount || undefined }); if (result) window.location.reload(); }} className="space-y-2"><p className="text-sm font-semibold">Katılımcı hedefi ata</p><select name="userId" required className={control}><option value="">Ekip üyesi seçin</option>{users.filter((user) => user.role === "COLLECTOR" && user.isActive).map((user) => <option key={user.id} value={user.id}>{user.fullName}{campaign.participants.some((p) => p.userId === user.id) ? " · mevcut, hedefi güncelle" : ""}</option>)}</select><input name="targetAmount" type="number" min="0" step="0.01" placeholder={`Hedef USD (varsayılan ${campaign.defaultTargetAmount})`} className={control}/><button className={button}>Ata / hedefi güncelle</button></form>
        <form onSubmit={async (event) => { event.preventDefault(); const result = await send(`/api/admin/campaigns/${campaign.id}/rates`, "POST", formValues(event)); if (result) window.location.reload(); }} className="space-y-2"><p className="text-sm font-semibold">Döviz kurları</p><button type="button" disabled={busy} onClick={() => syncRates(campaign.id)} className="w-full rounded-xl border border-[var(--line)] px-4 py-3 text-sm font-semibold disabled:opacity-50">TCMB’den şimdi al</button><p className="text-xs text-[var(--muted)]">TCMB satış kuru alınır. Kayıtlar bağış hesabında 1 para biriminin USD karşılığı olarak tutulur; geçmiş bağışlar değişmez.</p><div className="rounded-xl bg-[var(--background)] p-3 text-xs text-[var(--foreground)]"><p className="font-semibold">Kampanyanın TRY karşılığı</p>{(() => { const usdPerTry = Number(campaign.rates.find((rate) => rate.currency === "TRY")?.usdPerUnit); const eurPerUnit = Number(campaign.rates.find((rate) => rate.currency === "EUR")?.usdPerUnit); const usdTry = usdPerTry > 0 ? 1 / usdPerTry : null; const eurTry = usdTry && eurPerUnit > 0 ? usdTry * eurPerUnit : null; const dates = [...new Set(campaign.rates.filter((rate) => rate.source === "TCMB" && rate.sourceDate).map((rate) => rate.sourceDate))]; return <p className="mt-1">{usdTry ? `1 USD = ${usdTry.toFixed(4)} TRY` : "USD/TRY kuru henüz alınmadı"}{eurTry ? ` · 1 EUR = ${eurTry.toFixed(4)} TRY` : ""}{dates.length ? ` · Tarih: ${dates.join(", ")}` : ""}</p>; })()}</div><label className="block text-xs font-medium">Sistemde kullanılacak karşılık: 1 para birimi kaç USD?</label><select name="currency" className={control}><option value="TRY">TRY → USD</option><option value="EUR">EUR → USD</option><option value="USD">USD</option></select><input name="usdPerUnit" type="number" min="0.00000001" step="0.00000001" required placeholder="Örn. TRY 0,01948 · USD 1 · EUR 1,0722" className={control}/><button className={button}>Elle kur kaydet</button><p className="text-xs text-[var(--muted)]">{campaign.rates.map((rate) => `${rate.currency}: 1 birim = ${rate.usdPerUnit} USD · ${rate.source === "TCMB" ? `TCMB ${rate.sourceDate ?? ""}` : "Elle girildi"}`).join(" · ") || "Henüz kur yok"}</p></form>
        <div className="space-y-3"><form onSubmit={async (event) => { event.preventDefault(); const values = formValues(event); const result = await send(`/api/admin/campaigns/${campaign.id}/items`, "POST", { ...values, priceTry: values.priceTry || null }); if (result) window.location.reload(); }} className="space-y-2"><p className="text-sm font-semibold">Yardım kalemi fiyatları</p><p className="text-xs text-[var(--muted)]">Kalemi seçin, birim fiyatı TL olarak girip kaydedin. Genel bağışta fiyat alanını boş bırakın.</p><select name="name" required className={control}>{items.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select><input name="priceTry" type="number" min="0" step="0.01" placeholder="Birim fiyatı TRY" className={control}/><button className={button}>Seçili kalemin fiyatını kaydet</button></form><div className="rounded-xl bg-[var(--background)] p-3"><p className="text-xs font-semibold">Kampanyada kayıtlı fiyatlar</p><div className="mt-2 space-y-1">{campaign.items.map((item) => <div key={item.id} className="flex justify-between gap-2 text-xs"><span>{item.name}</span><span className="font-medium">{item.priceTry ? `${item.priceTry} TRY` : "Serbest bağış"}</span></div>)}{campaign.items.length === 0 && <p className="text-xs text-[var(--muted)]">Henüz fiyat kaydedilmemiş. Yukarıdan girip kaydedebilirsiniz.</p>}</div></div></div>
      </div>
      {campaign.participants.length > 0 && <div className="mt-6 flex flex-wrap gap-2">{campaign.participants.map((p) => <span key={p.id} className="rounded-full bg-[var(--background)] px-3 py-1.5 text-xs">{p.fullName} · ${p.targetAmount}</span>)}</div>}
    </article>)}</section>
  </div>;
}

const control = "w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-3 text-sm";
const button = "rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50";
function statusText(status: string) { return ({ DRAFT: "Taslak", ACTIVE: "Aktif", CLOSED: "Kapalı", ARCHIVED: "Arşiv" } as Record<string, string>)[status] ?? status; }
