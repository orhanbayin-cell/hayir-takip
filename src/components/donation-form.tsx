"use client";

import { useRef, useState } from "react";
import { parseDonationTextLine } from "@/lib/donation-text-parser";

type Item = { id: string; name: string; price: string | null };
type Campaign = { id: string; name: string; items: Item[] };
type Allocation = { itemId: string; amount: string; quantity: string };

export function DonationForm({ campaigns }: { campaigns: Campaign[] }) {
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? "");
  const formRef = useRef<HTMLFormElement>(null);
  const [freeText, setFreeText] = useState("");
  const [freeTextMessage, setFreeTextMessage] = useState("");
  const [status, setStatus] = useState("PLEDGED");
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const campaign = campaigns.find((entry) => entry.id === campaignId);

  function applyFreeText() {
    const parsed = parseDonationTextLine(freeText, campaign?.items.map((item) => item.name) ?? []);
    if (parsed.issue) { setFreeTextMessage(parsed.issue); return; }
    const form = formRef.current;
    if (!form) return;
    (form.elements.namedItem("donorName") as HTMLInputElement).value = parsed.donorName;
    (form.elements.namedItem("amount") as HTMLInputElement).value = parsed.amount;
    (form.elements.namedItem("channel") as HTMLSelectElement).value = parsed.channel;
    if (parsed.currency) (form.elements.namedItem("currency") as HTMLSelectElement).value = parsed.currency;
    if (parsed.itemName) {
      const item = campaign?.items.find((entry) => entry.name === parsed.itemName);
      setAllocations(item ? [{ itemId: item.id, amount: parsed.amount, quantity: "" }] : []);
    } else setAllocations([]);
    setFreeTextMessage("Alanları doldurdum; aşağıdan kontrol edip bağışı kaydedin.");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true); setMessage("");
    const form = new FormData(formElement);
    const body = {
      campaignId, donorName: form.get("donorName"), donationDate: form.get("donationDate"), amount: form.get("amount"),
      currency: form.get("currency"), channel: form.get("channel"), status: form.get("status"),
      reference: form.get("reference"), description: form.get("description"),
      followUpDate: form.get("followUpDate") || undefined, followUpNote: form.get("followUpNote") || undefined,
      allocations: allocations.filter((item) => item.amount).map(({ itemId, amount, quantity }) => ({ itemId: itemId || undefined, amount, quantity: quantity || undefined }))
    };
    const response = await fetch("/api/donations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setMessage(result.error ?? "Kayıt oluşturulamadı."); setBusy(false); return; }
    if (result.possibleDuplicates?.length) { setMessage("Kayıt oluşturuldu. Benzer bir kayıt daha önce girilmiş; lütfen yöneticiyle kontrol edin."); }
    else { setMessage("Bağış kaydı oluşturuldu."); }
    setBusy(false);
    formElement.reset();
    setAllocations([]);
    setStatus("PLEDGED");
  }

  return <form ref={formRef} onSubmit={submit} className="mt-7 space-y-5 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-8">
    <div className="rounded-2xl bg-[var(--background)] p-4">
      <label className="block text-sm font-medium">İsterseniz tek satır yazarak başlayın<textarea value={freeText} onChange={(event) => { setFreeText(event.target.value); setFreeTextMessage(""); }} rows={2} placeholder="Örn. Süleyman Atay · 1.000 TL · Elden" className={control + " mt-2"}/></label>
      <p className="mt-2 text-xs leading-5 text-[var(--muted)]">Bağışçı adı, tutar ve ödeme yerini yazın. Yardım kalemi varsa adını da ekleyin. Alanlar taslak doldurulur; kaydetmeden önce kontrol edin.</p>
      <button type="button" onClick={applyFreeText} className="mt-3 rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm font-semibold">Alanları doldur</button>
      {freeTextMessage && <p role="status" className="mt-2 text-sm text-[var(--brand)]">{freeTextMessage}</p>}
    </div>
    <Field label="Kampanya"><select value={campaignId} onChange={(event) => { setCampaignId(event.target.value); setAllocations([]); }} className={control}>{campaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Bağışçı adı soyadı"><input name="donorName" required maxLength={160} className={control}/></Field><Field label="Bağış tarihi"><input name="donationDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className={control}/></Field></div>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Tutar"><input name="amount" type="number" min="0.01" step="0.01" required className={control}/></Field><Field label="Para birimi"><select name="currency" className={control}><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option></select></Field></div>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Ödemenin geldiği yer"><select name="channel" className={control}><option value="ONLINE">Online ödeme</option><option value="CASH">Elden</option><option value="ASSOCIATION_BANK">Dernek banka hesabı</option></select></Field><Field label="Bağış durumu"><select name="status" value={status} onChange={(event) => setStatus(event.target.value)} className={control}><option value="PLEDGED">Taahhüt edildi</option><option value="PAYMENT_REPORTED">Ödeme bildirildi</option></select></Field></div>
    <p className="text-xs leading-5 text-[var(--muted)]">{status === "PLEDGED" ? "Ödeme henüz alınmadı; bağış sözü kaydediliyor." : "Ödeme geldiği bildirildi; baş yönetici kontrol edip onaylayacak."}</p>
    {status === "PLEDGED" && <div className="rounded-2xl border border-[var(--line)] bg-[var(--background)] p-4"><h2 className="font-semibold">Kendime hatırlatma (isteğe bağlı)</h2><p className="mt-1 text-xs text-[var(--muted)]">Ödeme takibi için bir gün ve kısa not ekleyin. Taahhütler sayfasında görünür.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Hatırlatma tarihi"><input name="followUpDate" type="date" className={control}/></Field><Field label="Hatırlatma notu"><input name="followUpNote" maxLength={500} placeholder="Örn. Pazartesi ara" className={control}/></Field></div></div>}
    <Field label="Dekont / işlem referansı"><input name="reference" maxLength={160} className={control}/></Field>
    <Field label="Açıklama"><textarea name="description" rows={3} maxLength={3000} className={control}/></Field>
    <div className="rounded-2xl bg-[var(--background)] p-4"><div className="flex items-center justify-between"><div><p className="font-semibold">Yardım kalemlerine dağılım</p><p className="mt-1 text-xs text-[var(--muted)]">İsteğe bağlı; tutarlar bağışın para birimindedir.</p></div><button type="button" className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm" onClick={() => setAllocations([...allocations, { itemId: "", amount: "", quantity: "" }])}>Kalem ekle</button></div>
      <div className="mt-3 space-y-3">{allocations.map((allocation, index) => <div key={index} className="grid gap-2 sm:grid-cols-[1.4fr_.8fr_.6fr_auto]">
        <select value={allocation.itemId} onChange={(event) => update(index, { itemId: event.target.value })} className={control}><option value="">Genel bağış</option>{campaign?.items.map((item) => <option key={item.id} value={item.id}>{item.name}{item.price ? ` · ${item.price} TRY/birim` : ""}</option>)}</select>
        <input aria-label="Dağıtılan tutar" type="number" min="0.01" step="0.01" placeholder="Tutar" value={allocation.amount} onChange={(event) => update(index, { amount: event.target.value })} className={control}/>
        <input aria-label="Adet" type="number" min="0.001" step="0.001" placeholder="Adet" value={allocation.quantity} onChange={(event) => update(index, { quantity: event.target.value })} className={control}/>
        <button type="button" aria-label="Kalemi kaldır" className="rounded-xl px-3 text-sm text-red-700" onClick={() => setAllocations(allocations.filter((_, current) => current !== index))}>Kaldır</button>
      </div>)}</div>
    </div>
    {message && <p role="status" className="rounded-xl bg-[var(--brand-soft)] p-3 text-sm text-[var(--brand)]">{message}</p>}
    <button disabled={busy} className="w-full rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Kaydediliyor…" : "Bağışı kaydet"}</button>
    <p className="text-xs leading-5 text-[var(--muted)]">Bağışçı verisini yalnız kayıt için gerekli ölçüde girin. Dekont yükleme özelliği sonraki geliştirme aşamasında eklenecek.</p>
  </form>;

  function update(index: number, patch: Partial<Allocation>) {
    setAllocations((current) => current.map((item, currentIndex) => currentIndex === index ? { ...item, ...patch } : item));
  }
}

const control = "w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-3 text-sm outline-none focus:border-[var(--brand)]";
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm font-medium">{label}<span className="mt-2 block">{children}</span></label>; }
