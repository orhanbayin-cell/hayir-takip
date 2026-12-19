import Link from "next/link";
import { InitialAdminForm } from "@/components/initial-admin-form";

export const dynamic = "force-dynamic";

export default function InitialSetupPage() {
  const enabled = Boolean(process.env.ADMIN_BOOTSTRAP_TOKEN && process.env.ADMIN_BOOTSTRAP_TOKEN.length >= 32);
  const allowCustomAdmin = process.env.VERCEL_ENV === "preview";

  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-[var(--line)] bg-white p-7 shadow-sm md:p-9">
        <p className="text-sm font-semibold text-[var(--brand)]">Hayır Takip · İlk kurulum</p>
        {enabled ? (
          <>
            <h1 className="mt-6 text-2xl font-semibold tracking-tight">Baş yönetici hesabı</h1>
            <p className="mt-2 text-sm text-[var(--muted)]">{allowCustomAdmin ? "Preview test hesabı için yönetici adını ve kullanıcı adını seçin. Production ilk yöneticisi Yusuf Tunalı olarak kalır." : "Yusuf Tunalı hesabı için kurulum kodunu ve geçici şifreyi girin. Şifre ilk girişte değiştirilecektir."}</p>
            <InitialAdminForm allowCustomAdmin={allowCustomAdmin} />
          </>
        ) : (
          <>
            <h1 className="mt-6 text-2xl font-semibold tracking-tight">İlk kurulum kapalı</h1>
            <p className="mt-2 text-sm text-[var(--muted)]">Kurulum tamamlanmış veya etkin değil. Giriş ekranından devam edin.</p>
            <Link href="/giris" className="mt-6 inline-flex rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white">Giriş ekranı</Link>
          </>
        )}
      </section>
    </main>
  );
}
