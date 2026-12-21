import Link from "next/link";
import { HandHeart } from "lucide-react";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const params = await searchParams;
  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-[var(--line)] bg-white p-7 shadow-sm md:p-9">
        <Link href="/" className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]"><HandHeart size={23}/></div>
          <div><p className="font-semibold">Hayır Takip</p><p className="text-xs text-[var(--muted)]">Ekip hesabı</p></div>
        </Link>
        <h1 className="mt-9 text-2xl font-semibold tracking-tight">Hoş geldiniz</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Devam etmek için kullanıcı adınızla giriş yapın.</p>
        <Link href="/yardim" className="mt-4 inline-flex w-full items-center justify-between rounded-xl bg-[var(--brand-soft)] px-4 py-3 text-sm font-semibold text-[var(--brand)]"><span>İlk kez mi kullanıyorsunuz? Kullanım rehberini açın</span><span aria-hidden="true">→</span></Link>
        {params.hata && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Giriş bilgileri doğrulanamadı. Hesap aktif değilse yöneticinizle görüşün.</p>}
        <form className="mt-7 space-y-4" action="/api/auth/login" method="post">
          <label className="block text-sm font-medium">Kullanıcı adı<input required name="username" autoComplete="username" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]"/></label>
          <label className="block text-sm font-medium">Şifre<input required name="password" type="password" autoComplete="current-password" className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]"/></label>
          <label className="block text-sm font-medium">Authenticator kodu <span className="font-normal text-[var(--muted)]">(yalnızca isteyen hesaplar için)</span><input name="totp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} className="mt-2 w-full rounded-xl border border-[var(--line)] px-3.5 py-3 outline-none focus:border-[var(--brand)]"/></label>
          <p className="-mt-2 text-xs leading-5 text-[var(--muted)]">Ekip üyeleri ve Yusuf Tunalı bu alanı boş bırakabilir. Diğer baş yöneticiler Authenticator uygulamasındaki 6 haneli kodu girer.</p>
          <button className="w-full rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white hover:opacity-90">Giriş yap</button>
        </form>
        <Link href="/#release-history" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand)]">Sürüm geçmişi →</Link>
        <p className="mt-5 text-center text-xs leading-5 text-[var(--muted)]">Hesabınız yoksa veya şifrenizi unuttuysanız baş yöneticinizle görüşün. Ekip üyeleri ve Yusuf Tunalı hesabı doğrulama kodu alanını boş bırakabilir.</p>
      </section>
    </main>
  );
}
