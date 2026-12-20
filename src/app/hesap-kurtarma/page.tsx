import Link from "next/link";
import { AccountRecoveryForm } from "@/components/account-recovery-form";

export const dynamic = "force-dynamic";

export default function AccountRecoveryPage() {
  const enabled = process.env.VERCEL_ENV === "production"
    && Boolean(process.env.ADMIN_RECOVERY_TOKEN && process.env.ADMIN_RECOVERY_TOKEN.length >= 32);

  if (!enabled) {
    return (
      <main className="grid min-h-screen place-items-center px-5 py-10">
        <section className="w-full max-w-md rounded-3xl border border-[var(--line)] bg-white p-7 shadow-sm md:p-9">
          <h1 className="text-2xl font-semibold tracking-tight">Kurtarma bağlantısı kapalı</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">Hesap kurtarma etkin değil. Giriş ekranından devam edin.</p>
          <Link href="/giris" className="mt-6 inline-flex rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white">Giriş ekranı</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-[var(--line)] bg-white p-7 shadow-sm md:p-9">
        <p className="text-sm font-semibold text-[var(--brand)]">Hayır Takip · Hesap kurtarma</p>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">İki yönetici hesabını hazırla</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          Orhan Bayın için sınırlı yönetici hesabı açılır veya yenilenir. Yusuf Tunalı hesabının geçici şifresi sıfırlanır ve Authenticator kurulumu yeniden başlatılır.
        </p>
        <AccountRecoveryForm />
      </section>
    </main>
  );
}
