"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type ItemOption = { id: string; name: string };
type Allocation = { itemId: string; amount: string; quantity: string };
type RecordValues = {
  donorName: string; amount: string; currency: string; donationDate: string; channel: string; status: string;
  reference: string; description: string; followUpDate: string; followUpNote: string; allocations: Allocation[];
};

export function DonationRecordActions({
  donationId, initialValues, items, canEdit, canCancel
}: {
  donationId: string; initialValues: RecordValues; items: ItemOption[]; canEdit: boolean; canCancel: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [values, setValues] = useState(initialValues);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function startEditing() {
    setValues(initialValues);
    setMessage("");
    setEditing(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/donations/${donationId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          donorName: values.donorName, amount: values.amount, currency: values.currency,
          donationDate: values.donationDate, channel: values.channel, status: values.status,
          reference: values.reference, description: values.description,
          followUpDate: values.status === "PLEDGED" ? values.followUpDate || undefined : undefined,
          followUpNote: values.status === "PLEDGED" ? values.followUpNote : undefined,
          allocations: values.allocations.filter((row) => row.amount).map((row) => ({
            itemId: row.itemId || undefined, amount: row.amount, quantity: row.quantity || undefined
          }))
        })
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setMessage(result?.error ?? "Değişiklik kaydedilemedi."); return; }
      setEditing(false);
      router.refresh();
    } catch {
      setMessage("Bağlantı kurulamadı. Tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelDonation() {
    if (reason.trim().length < 4) { setMessage("İptal gerekçesini en az 4 karakter yazın."); return; }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/donations/${donationId}/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason })
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setMessage(result?.error ?? "Kayıt iptal edilemedi."); return; }
      setCanceling(false);
      setReason("");
      router.refresh();
    } catch {
      setMessage("Bağlantı kurulamadı. Tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  const itemOptions = [...items];
  for (const allocation of initialValues.allocations) {
    if (allocation.itemId && !itemOptions.some((item) => item.id === allocation.itemId)) {
      itemOptions.push({ id: allocation.itemId, name: "Kayıtlı yardım kalemi" });
    }
  }

  return <div className="shrink-0">
    <div className="flex flex-wrap justify-end gap-2">
      {canEdit && <button type="button" onClick={startEditing} className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-xs font-semibold">Kaydı düzenle</button>}
      {canCancel && <button type="button" onClick={() => { setMessage(""); setCanceling(true); }} className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700">Kaydı iptal et</button>}
    </div>
    {editing && <form onSubmit={save} className="mt-4 w-full min-w-[min(90vw,34rem)] rounded-2xl border border-[var(--line)] bg-[var(--background)] p-4 sm:min-w-[34rem]">
      <h3 className="font-semibold">Bağış kaydını düzenle</h3>
      <p className="mt-1 text-xs text-[var(--muted)]">Ödeme doğrulama işlemi bu formdan yapılmaz. Doğrulanmış kayıtları yalnızca baş yönetici düzenleyebilir.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Bağışçı adı"><input required minLength={2} maxLength={160} value={values.donorName} onChange={(e) => setValues({...values, donorName:e.target.value})} className={control}/></Field>
        <Field label="Bağış tarihi"><input required type="date" value={values.donationDate} onChange={(e) => setValues({...values, donationDate:e.target.value})} className={control}/></Field>
        <Field label="Tutar"><input required type="number" min="0.01" step="0.01" value={values.amount} onChange={(e) => setValues({...values, amount:e.target.value})} className={control}/></Field>
        <Field label="Para birimi"><select value={values.currency} onChange={(e) => setValues({...values, currency:e.target.value})} className={control}><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option></select></Field>
        <Field label="Ödeme kanalı"><select value={values.channel} onChange={(e) => setValues({...values, channel:e.target.value})} className={control}><option value="CASH">Elden</option><option value="ASSOCIATION_BANK">Dernek banka hesabı</option><option value="ONLINE">Online ödeme</option></select></Field>
        <Field label="Durum">{values.status === "PAYMENT_VERIFIED" ? <input readOnly value="Ödeme doğrulandı · baş yönetici değiştirebilir" className={control}/> : <select value={values.status} onChange={(e) => setValues({...values, status:e.target.value})} className={control}><option value="PLEDGED">Taahhüt edildi</option><option value="PAYMENT_REPORTED">Ödeme bildirildi</option></select>}</Field>
        <Field label="Dekont / işlem referansı"><input maxLength={160} value={values.reference} onChange={(e) => setValues({...values, reference:e.target.value})} className={control}/></Field>
        <Field label="Açıklama"><input maxLength={3000} value={values.description} onChange={(e) => setValues({...values, description:e.target.value})} className={control}/></Field>
      </div>
      {values.status === "PLEDGED" && <div className="mt-3 grid gap-3 rounded-xl bg-white p-3 sm:grid-cols-2"><Field label="Hatırlatma tarihi"><input type="date" value={values.followUpDate} onChange={(e) => setValues({...values, followUpDate:e.target.value})} className={control}/></Field><Field label="Hatırlatma notu"><input maxLength={500} placeholder="Örn. Pazartesi ara" value={values.followUpNote} onChange={(e) => setValues({...values, followUpNote:e.target.value})} className={control}/></Field></div>}
      <div className="mt-3 rounded-xl bg-white p-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">Yardım kalemleri</p><button type="button" onClick={() => setValues({...values, allocations:[...values.allocations,{itemId:"",amount:"",quantity:""}]})} className="rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs">Kalem ekle</button></div>
        {values.allocations.length ? <div className="mt-2 space-y-2">{values.allocations.map((row,index) => <div key={index} className="grid gap-2 sm:grid-cols-[1.2fr_.7fr_.6fr_auto]"><select aria-label="Yardım türü" value={row.itemId} onChange={(e) => updateAllocation(index,{itemId:e.target.value})} className={control}><option value="">Genel bağış</option>{itemOptions.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select><input aria-label="Kalem tutarı" type="number" min="0.01" step="0.01" placeholder="Tutar" value={row.amount} onChange={(e) => updateAllocation(index,{amount:e.target.value})} className={control}/><input aria-label="Adet" type="number" min="0.001" step="0.001" placeholder="Adet" value={row.quantity} onChange={(e) => updateAllocation(index,{quantity:e.target.value})} className={control}/><button type="button" onClick={() => setValues({...values,allocations:values.allocations.filter((_,i)=>i!==index)})} className="px-2 text-xs text-red-700">Kaldır</button></div>)}</div> : <p className="mt-2 text-xs text-[var(--muted)]">Genel bağış olarak kaydedilecek.</p>}
      </div>
      {message && <p role="alert" className="mt-3 text-xs text-red-700">{message}</p>}
      <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy} className="rounded-lg bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">{busy ? "Kaydediliyor…" : "Değişiklikleri kaydet"}</button><button type="button" disabled={busy} onClick={() => {setEditing(false);setMessage("");}} className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-xs">Vazgeç</button></div>
    </form>}
    {canceling && <div className="mt-3 w-full rounded-2xl border border-red-200 bg-red-50 p-4 sm:min-w-80"><h3 className="font-semibold text-red-900">Kaydı iptal et</h3><p className="mt-1 text-xs text-red-800">Kayıt silinmez; iptal olarak işaretlenir ve toplamlardan çıkar. İptal gerekçesi denetim kaydında saklanır.</p><textarea value={reason} onChange={(e)=>setReason(e.target.value)} maxLength={500} rows={2} placeholder="İptal gerekçesi" className="mt-3 w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm"/>{message&&<p role="alert" className="mt-2 text-xs text-red-800">{message}</p>}<div className="mt-2 flex gap-2"><button type="button" disabled={busy} onClick={cancelDonation} className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white">{busy?"İptal ediliyor…":"İptali onayla"}</button><button type="button" disabled={busy} onClick={()=>{setCanceling(false);setReason("");setMessage("");}} className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs">Vazgeç</button></div></div>}
  </div>;

  function updateAllocation(index:number,patch:Partial<Allocation>) {
    setValues((current)=>({...current,allocations:current.allocations.map((row,i)=>i===index?{...row,...patch}:row)}));
  }
}

const control="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--brand)]";
function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="block text-xs font-medium">{label}<span className="mt-1.5 block">{children}</span></label>; }
