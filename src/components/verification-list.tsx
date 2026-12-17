"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/money";

type Donation = { id: string; campaign: string; donorName: string; amount: string; currency: string; status: string; reference: string; collector: string; createdAt: string };

export function VerificationList({ donations: initial }: { donations: Donation[] }) {
  const [donations, setDonations] = useState(initial);
  const [error, setError] = useState("");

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
  }

  return <section className="mt-7 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7">
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {donations.length ? <div className="divide-y divide-[var(--line)]">{donations.map((donation) => <article key={donation.id} className="grid gap-3 py-5 md:grid-cols-[1fr_auto] md:items-center"><div><p className="font-semibold">{donation.donorName} · {formatMoney(donation.amount, donation.currency)}</p><p className="mt-1 text-sm text-[var(--muted)]">{donation.campaign} · {donation.collector} · {donation.status === "PLEDGED" ? "Taahhüt edildi" : "Ödeme bildirildi"}</p>{donation.reference && <p className="mt-1 text-xs text-[var(--muted)]">Referans: {donation.reference}</p>}</div><div className="flex gap-2"><button onClick={() => act(donation.id, "verify")} className="rounded-xl bg-[var(--brand)] px-3 py-2.5 text-sm font-semibold text-white">Ödeme doğrula</button><button onClick={() => act(donation.id, "cancel")} className="rounded-xl border border-[var(--line)] px-3 py-2.5 text-sm">İptal et</button></div></article>)}</div> : <p className="py-10 text-center text-sm text-[var(--muted)]">Doğrulama bekleyen kayıt yok.</p>}
  </section>;
}
