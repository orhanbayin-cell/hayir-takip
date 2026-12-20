"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

export function AccountRecoveryForm() {
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    const response = await fetch("/api/setup/account-recovery", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        token: values.get("token"),
        orhanPassword: values.get("orhanPassword"),
        orhanPasswordConfirmation: values.get("orhanPasswordConfirmation"),
        yusufPassword: values.get("yusufPassword"),
        yusufPasswordConfirmation: values.get("yusufPasswordConfirmation")
      })
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setPending(false);
    if (!response?.ok) {
      setError(result?.error ?? "İşlem tamamlanamadı. Bilgileri kontrol edip tekrar deneyin.");
      return;
    }
    formElement.reset();
    setComplete(true);
  }

  if (complete) {
    return (
      <div className="mt-7 space-y-4">
        <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
          Hesap kurtarma tamamlandı. Orhan Bayın ve Yusuf Tunalı, kendileri için belirlenen geçici şifreyle ayrı ayrı giriş yapmalı.
          İlk girişte yeni şifre belirlenir. Yusuf Tunalı ardından Authenticator kurulumunu tamamlamalıdır.
        </p>
        <Link href="/giris" className="inline-flex rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white">Giriş ekranı</Link>
      </div>
    );
  }

  return (
    <form className="mt-7 space-y-4" onSubmit={submit}>
      <label className="block text-sm font-medium">Tek kullanımlık kurtarma kodu
        <input required name="token" type="password" autoComplete="off" minLength={32} maxLength={256} className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
      </label>
      <fieldset className="space-y-4 rounded-2xl border border-[var(--line)] p-4">
        <legend className="px-1 text-sm font-semibold">Orhan Bayın hesabı</legend>
        <label className="block text-sm font-medium">Geçici şifre (8 rakam)
          <input required name="orhanPassword" type="password" inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8} autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
        </label>
        <label className="block text-sm font-medium">Geçici şifreyi tekrar girin
          <input required name="orhanPasswordConfirmation" type="password" inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8} autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
        </label>
      </fieldset>
      <fieldset className="space-y-4 rounded-2xl border border-[var(--line)] p-4">
        <legend className="px-1 text-sm font-semibold">Yusuf Tunalı hesabı</legend>
        <label className="block text-sm font-medium">Geçici şifre (8 rakam)
          <input required name="yusufPassword" type="password" inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8} autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
        </label>
        <label className="block text-sm font-medium">Geçici şifreyi tekrar girin
          <input required name="yusufPasswordConfirmation" type="password" inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8} autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]" />
        </label>
      </fieldset>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={pending} className="w-full rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Hesaplar hazırlanıyor…" : "İki hesabı hazırla"}
      </button>
      <p className="text-xs leading-5 text-[var(--muted)]">
        Her iki geçici şifreyi yalnız ilgili kişiye iletin. Yusuf hesabının mevcut şifresi ve Authenticator kaydı yenilenir; açık oturumlar kapatılır.
        Bu kurtarma kodu işlem başarılı olursa bir daha kullanılamaz.
      </p>
    </form>
  );
}
