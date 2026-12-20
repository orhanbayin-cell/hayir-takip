"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function DonationDonorEditor({ donationId, initialName, canEdit }: { donationId: string; initialName: string; canEdit: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/donations/${donationId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ donorName: name })
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error ?? "Değişiklik kaydedilemedi.");
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError("Bağlantı kurulamadı. Tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  if (!canEdit) return <span className="shrink-0 text-xs text-[var(--muted)]">Düzeltme için yönetici</span>;
  if (!editing) return <button type="button" onClick={() => { setName(initialName); setError(""); setEditing(true); }} className="shrink-0 rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-xs font-semibold">Adı düzelt</button>;

  return <form onSubmit={save} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
    <label className="sr-only" htmlFor={`donor-${donationId}`}>Bağışçı adı</label>
    <input id={`donor-${donationId}`} value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={160} required className="min-w-40 flex-1 rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm sm:w-48" />
    <button type="submit" disabled={busy} className="rounded-lg bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">{busy ? "Kaydediliyor…" : "Kaydet"}</button>
    <button type="button" disabled={busy} onClick={() => { setEditing(false); setName(initialName); setError(""); }} className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-xs">Vazgeç</button>
    {error && <span role="alert" className="w-full text-xs text-red-700">{error}</span>}
  </form>;
}
