import Link from "next/link";
import { ArrowRight, HandHeart, History, ShieldCheck, UsersRound } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen px-5 py-10 md:px-12 md:py-16">
      <div className="mx-auto flex max-w-6xl flex-col gap-16">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]"><HandHeart size={23} /></div>
            <div><p className="font-semibold tracking-tight">Hayır Takip</p><p className="text-xs text-[var(--muted)]">Yardım ve bağış yönetimi</p></div>
          </div>
          <Link href="/giris" className="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90">Giriş yap</Link>
        </header>

        <section className="grid items-center gap-10 md:grid-cols-[1.2fr_.8fr] md:gap-16">
          <div>
            <span className="inline-flex rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)]">SUNRISE HELP · HİCAZ DERNEĞİ</span>
            <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-tight tracking-tight md:text-6xl">Yardımların takibi, ekipçe güven içinde.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[var(--muted)] md:text-lg">Kampanya hedeflerini, bağış kayıtlarını ve doğrulama durumlarını tek yerde takip edin.</p>
            <Link href="/giris" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-3 text-sm font-semibold text-white hover:opacity-90">Ekip girişi <ArrowRight size={17} /></Link>
          </div>
          <div className="rounded-3xl border border-[var(--line)] bg-white p-6 shadow-sm md:p-8">
            <p className="text-sm font-semibold text-[var(--brand)]">İLK KAMPANYA</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">Lübnan Filistin Mülteci Kampları Yardım Programı</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Başlangıç: 26 Aralık 2026</p>
            <div className="mt-8 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[var(--background)] p-4"><UsersRound size={19} className="text-[var(--brand)]"/><p className="mt-3 text-xs text-[var(--muted)]">Ekip hedefi</p><p className="mt-1 font-semibold">Kişi başı $10.000</p></div>
              <div className="rounded-2xl bg-[var(--background)] p-4"><ShieldCheck size={19} className="text-[var(--brand)]"/><p className="mt-3 text-xs text-[var(--muted)]">Güvenli takip</p><p className="mt-1 font-semibold">Yetkiye göre erişim</p></div>
            </div>
          </div>
        </section>
        <section className="rounded-3xl border border-[var(--line)] bg-white p-6 shadow-sm md:p-8" aria-labelledby="release-history">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]"><History size={20}/></span><div><h2 id="release-history" className="text-xl font-semibold">Sürüm geçmişi</h2><p className="mt-1 text-sm text-[var(--muted)]">Hayır Takip’te eklenen yenilikler</p></div></div>
            <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand)]">En son v1.4</span>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="rounded-2xl border border-[var(--line)] p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-semibold">v1.4 · İlk kullanım kolaylıkları</h3><time className="text-xs text-[var(--muted)]" dateTime="2026-12-21">21.12.2026</time></div><ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]"><li>CSV ve Excel’den kopyalanan tablolar için içe aktarma ön izlemesi iyileştirildi.</li><li>Taahhüt, bildirilen ödeme ve doğrulanan ödeme ayrımı daha açık anlatılıyor.</li><li>Yusuf Tunalı için giriş ve Authenticator açıklaması netleştirildi.</li></ul></article>
            <article className="rounded-2xl border border-[var(--line)] p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-semibold">v1.3 · Takip kolaylıkları</h3><time className="text-xs text-[var(--muted)]" dateTime="2026-12-20">20.12.2026</time></div><ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]"><li>Taahhütlere takip tarihi ve hatırlatma notu eklenebilir.</li><li>Kendi doğrulanmamış bağış kayıtlarınızı düzenleyebilir veya iptal edebilirsiniz.</li><li>Kullanım rehberi güncellendi.</li></ul></article>
            <article className="rounded-2xl border border-[var(--line)] p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-semibold">v1.2 · Bağışçı kayıtları</h3><time className="text-xs text-[var(--muted)]" dateTime="2026-12-20">20.12.2026</time></div><ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]"><li>Yanlış girilen bağışçı adı düzeltilebilir.</li><li>Bağışçı özetinde girilmiş yardım türleri görünür.</li><li>Yusuf Hoca için kısa kullanım rehberi eklendi.</li></ul></article>
            <article className="rounded-2xl border border-[var(--line)] p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-semibold">v1.1 · Özet ve dışa aktarma</h3><time className="text-xs text-[var(--muted)]" dateTime="2026-12-20">20.12.2026</time></div><ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]"><li>Hedef ve toplanan tutarın güncel TL karşılığı gösterilir.</li><li>Kendi bağış kayıtlarınızı CSV olarak indirebilirsiniz.</li></ul></article>
          </div>
          <Link href="/kullanim-kilavuzu.html" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand)]">Kullanım rehberini aç <ArrowRight size={16}/></Link>
        </section>
        <footer className="border-t border-[var(--line)] pt-5 text-xs text-[var(--muted)]">Bağışlar harici kanallardan alınır. Bu uygulama ödeme işlemi gerçekleştirmez.</footer>
      </div>
    </main>
  );
}
