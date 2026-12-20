"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/money";

type Donation = { id: string; campaign: string; donorName: string; amount: string; currency: string; status: string; reference: string; collector: string; createdAt: string };

export function VerificationList({ donations: initial }: { donations: Donation[] }) {
  const [donations, setDonations] = useState(initial);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const reported = donations.filter((donation) => donation.status === "PAYMENT_REPORTED");
  const allReportedSelected = reported.length > 0 && reported.every((donation) => selected.includes(donation.id));

  async function act(id: string, action: "verify" | "cancel") {
    setError("");
    let reason: string | undefined;
    if (action === "cancel") {
      reason = window.prompt("İptal gerekçesini girin:")?.trim();
      if (!reason) return;
    }
    const response = await fetch(`/api/donations/${id}/verify`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, reason }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(result.error ?? "İşlem tamamlanamadı."); return; }
    setDonations((current) => current.filter((donation) => donation.id !== id));
    setSelected((current) => current.filter((item) => item !== id));
  }

  async function verifySelected() {
    if (!selected.length || busy) return;
    if (!window.confirm(`${selected.length} bildirilen ödemeyi doğrulamak istiyor musunuz? Yalnızca seçili “Ödeme bildirildi” kayıtları onaylanacak.`)) return;
    setBusy(true);
    setError("");
    const response = await fetch("/api/donations/verify-bulk", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: selected }) });
    const result = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) { setError(result.error ?? "Toplu doğrulama tamamlanamadı. Listeyi yenileyip tekrar deneyin."); return; }
    const ids = new Set(selected);
    setDonations((current) => current.filter((donation) => !ids.has(donation.id)));
    setSelected([]);
  }

  return <section className="mt-7 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7">
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {reported.length > 0 && <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--background)] p-4">
      <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" checked={allReportedSelected} onChange={(event) => setSelected(event.target.checked ? reported.map((donation) => donation.id) : [])}/>{allReportedSelected ? "Tüm bildirilen ödemeler seçildi" : "Tüm bildirilen ödemeleri seç"}</label>
      <button type="button" disabled={!selected.length || busy} onClick={() => void verifySelected()} className="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Doğrulanıyor…" : `Seçilen ${selected.length} ödemeyi doğrula`}</button>
    </div>}
    {donations.length ? <div className="divide-y divide-[var(--line)]">{donations.map((donation) => <article key={donation.id} className="grid gap-3 py-5 md:grid-cols-[1fr_auto] md:items-center"><div className="flex items-start gap-3">{donation.status === "PAYMENT_REPORTED" && <input aria-label={`${donation.donorName} ödemesini seç`} type="checkbox" checked={selected.includes(donation.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, donation.id] : current.filter((item) => item !== donation.id))}/>}<div><p className="font-semibold">{donation.donorName} · {formatMoney(donation.amount, donation.currency)}</p><p className="mt-1 text-sm text-[var(--muted)]">{donation.campaign} · {donation.collector} · {donation.status === "PLEDGED" ? "Taahhüt edildi" : "Ödeme bildirildi"}</p>{donation.reference && <p className="mt-1 text-xs text-[var(--muted)]">Referans: {donation.reference}</p>}</div></div><div className="flex gap-2"><button onClick={() => act(donation.id, "verify")} disabled={donation.status !== "PAYMENT_REPORTED" || busy} className="rounded-xl bg-[var(--brand)] px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Ödeme doğrula</button><button onClick={() => act(donation.id, "cancel")} disabled={busy} className="rounded-xl border border-[var(--line)] px-3 py-2.5 text-sm disabled:opacity-50">İptal et</button></div></article>)}</div> : <p className="py-10 text-center text-sm text-[var(--muted)]">Doğrulama bekleyen kayıt yok.</p>}
  </section>;
}
