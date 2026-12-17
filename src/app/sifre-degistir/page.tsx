import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/giris");
  const params = await searchParams;
  return <main className="grid min-h-screen place-items-center px-5 py-10"><section className="w-full max-w-md rounded-3xl border border-[var(--line)] bg-white p-8 shadow-sm">
    <p className="text-sm font-semibold text-[var(--brand)]">HESAP GÜVENLİĞİ</p><h1 className="mt-3 text-2xl font-semibold">Şifrenizi yenileyin</h1>
    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">İlk girişte geçici şifreyi değiştirmeniz gerekir. Yeni şifre en az 12 karakter olmalıdır.</p>
    {params.hata && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Şifreler aynı olmalı ve en az 12 karakter içermeli.</p>}
    <form action="/api/auth/password" method="post" className="mt-6 space-y-4">
      <label className="block text-sm font-medium">Yeni şifre<input name="password" type="password" minLength={12} required autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3"/></label>
      <label className="block text-sm font-medium">Yeni şifreyi tekrar girin<input name="confirm" type="password" minLength={12} required autoComplete="new-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3"/></label>
      <button className="w-full rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white">Şifreyi değiştir</button>
    </form>
  </section></main>;
}
