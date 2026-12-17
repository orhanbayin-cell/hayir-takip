"use client";

import { useEffect, useState } from "react";

type Setup = { secret: string; uri: string };

export function TotpSetup() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/totp", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Kurulum bilgileri alınamadı.");
      setSetup(await response.json() as Setup);
    }).catch(() => setError("Kurulum bilgileri yüklenemedi. Sayfayı yenileyin."));
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/auth/totp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    if (!response.ok) { setError("Kod doğrulanamadı. Telefonunuzdaki güncel 6 haneli kodu deneyin."); return; }
    window.location.assign("/panel");
  }

  return <div className="mt-6">
    {setup ? <div className="rounded-2xl bg-[var(--background)] p-4"><p className="text-xs font-medium text-[var(--muted)]">Authenticator uygulamasına manuel ekleme anahtarı</p><p className="mt-2 break-all font-mono text-lg font-semibold tracking-widest">{setup.secret}</p></div> : <p className="text-sm text-[var(--muted)]">Kurulum hazırlanıyor…</p>}
    <form onSubmit={submit} className="mt-5 space-y-4">
      <label className="block text-sm font-medium">Uygulamadaki 6 haneli kod<input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 font-mono tracking-widest" required minLength={6} maxLength={6}/></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={!setup || code.length !== 6} className="w-full rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white disabled:opacity-50">Doğrulamayı etkinleştir</button>
    </form>
  </div>;
}
