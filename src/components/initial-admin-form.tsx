"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

export function InitialAdminForm({ allowCustomAdmin = false }: { allowCustomAdmin?: boolean }) {
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [createdName, setCreatedName] = useState("Baş yönetici");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const response = await fetch("/api/setup/initial-admin", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        token: form.get("token"),
        password: form.get("password"),
        passwordConfirmation: form.get("passwordConfirmation"),
        ...(allowCustomAdmin ? { fullName: form.get("fullName"), username: form.get("username") } : {})
      })
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setPending(false);
    if (!response?.ok) {
      setError(result?.error ?? "Kurulum tamamlanamadı. Tekrar deneyin.");
      return;
    }
    setCreatedName(result?.user?.fullName ?? "Baş yönetici");
    setComplete(true);
    formElement.reset();
  }

  if (complete) {
    return (
      <div className="mt-6 space-y-4">
        <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{createdName} hesabı oluşturuldu. Girişte şifrenizi değiştirin ve TOTP kurulumunu tamamlayın.</p>
        <Link href="/giris" className="inline-flex rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white">Giriş yap</Link>
      </div>
    );
  }

  return (
    <form className="mt-7 space-y-4" onSubmit={submit}>
      {allowCustomAdmin && (
        <>
          <label className="block text-sm font-medium">Yönetici adı soyadı
            <input required name="fullName" defaultValue="Orhan Bayın" autoComplete="name" maxLength={160} className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
          </label>
          <label className="block text-sm font-medium">Kullanıcı adı
            <input required name="username" defaultValue="orhan.bayin" autoComplete="username" pattern="[a-z0-9._-]{3,64}" maxLength={64} className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
          </label>
        </>
      )}
      <label className="block text-sm font-medium">Kurulum kodu
        <input required name="token" type="password" autoComplete="off" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
      </label>
      <label className="block text-sm font-medium">Geçici şifre (8 rakam)
        <input required name="password" type="password" inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8} autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
      </label>
      <label className="block text-sm font-medium">Geçici şifreyi tekrar girin
        <input required name="passwordConfirmation" type="password" inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8} autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={pending} className="w-full rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white disabled:opacity-60">{pending ? "Hesap oluşturuluyor…" : "Hesabı oluştur"}</button>
      <p className="text-xs text-[var(--muted)]">Bu geçici şifre yalnızca ilk giriş içindir. Hesabı açtıktan sonra en az 8 karakterli yeni şifre belirlemeniz gerekir.</p>
    </form>
  );
}
