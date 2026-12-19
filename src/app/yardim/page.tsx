import Link from "next/link";
import { ArrowLeft, CircleHelp, HandHeart } from "lucide-react";

export default function HelpPage() {
  return (
    <main className="min-h-screen px-5 py-8 md:px-10 md:py-12">
      <article className="mx-auto max-w-3xl rounded-3xl border border-[var(--line)] bg-white p-6 shadow-sm md:p-10">
        <Link href="/giris" className="inline-flex items-center gap-2 text-sm font-medium text-[var(--brand)]"><ArrowLeft size={16}/> Giriş ekranına dön</Link>
        <div className="mt-8 flex items-center gap-3"><span className="grid size-12 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]"><HandHeart size={25}/></span><div><p className="font-semibold">Hayır Takip</p><p className="text-sm text-[var(--muted)]">Yeni başlayanlar için kısa rehber</p></div></div>
        <h1 className="mt-7 text-3xl font-semibold tracking-tight">İlk kez mi kullanıyorsunuz?</h1>
        <p className="mt-3 text-base leading-7 text-[var(--muted)]">Hoş geldiniz. Bu sayfa giriş yapmanıza, panelinizi anlamanıza ve ilk bağış kaydınızı oluşturmanıza yardımcı olur. Teknik bilgi gerekmez.</p>

        <section className="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--background)] p-5 md:p-6">
          <h2 className="text-xl font-semibold">Başlamadan önce</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--muted)]">
            <li>Hesabınızı baş yönetici açar; uygulamada kendi kendinize hesap oluşturamazsınız.</li>
            <li>Baş yöneticinizden kullanıcı adınızı ve geçici şifrenizi alın. Kullanıcı adı e-posta adresiniz değildir.</li>
            <li>Şifrenizi başkalarıyla paylaşmayın. Ortak cihazda işiniz bitince çıkış yapın.</li>
          </ul>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">1. Giriş yapın</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-[var(--muted)]">
            <li>Kullanıcı adınızı ve şifrenizi girin.</li>
            <li>Ekip üyesiyseniz <strong className="text-[var(--foreground)]">Doğrulama kodu</strong> alanını boş bırakın.</li>
            <li>İlk girişte yeni bir şifre belirleyin. En az 8 karakter kullanın.</li>
          </ol>
          <p className="mt-3 rounded-xl bg-[var(--brand-soft)] p-4 text-sm leading-6 text-[var(--foreground)]">Altı haneli doğrulama kodu yalnızca baş yönetici içindir. Kod, baş yöneticinin Authenticator uygulamasında görünür; ekip üyelerinin böyle bir uygulama kurması gerekmez.</p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">2. Paneldeki rakamları anlayın</h2>
          <dl className="mt-3 space-y-3 text-sm leading-6">
            <div><dt className="font-semibold">Hedef</dt><dd className="text-[var(--muted)]">Sizden toplanması beklenen tutar.</dd></div>
            <div><dt className="font-semibold">Taahhüt</dt><dd className="text-[var(--muted)]">Bağış sözü verilmiş, ancak ödeme henüz bildirilmemiş tutar.</dd></div>
            <div><dt className="font-semibold">Ödeme bildirildi</dt><dd className="text-[var(--muted)]">Bağışçı ödediğini bildirmiştir; yönetici kontrolünü bekler.</dd></div>
            <div><dt className="font-semibold">Doğrulandı</dt><dd className="text-[var(--muted)]">Yönetici ödemeyi kontrol edip onaylamıştır. Hedef çubuğu bu tutara göre ilerler.</dd></div>
          </dl>
          <p className="mt-4 text-sm leading-6 text-[var(--muted)]">Ekip üyesi olarak yalnızca kendi kayıtlarınızı ve kendi hedefinizi görürsünüz.</p>
        </section>

        <section className="mt-8 rounded-2xl border border-[var(--line)] p-5 md:p-6">
          <h2 className="text-xl font-semibold">3. Bağış kaydedin</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Panele döndüğünüzde <strong className="text-[var(--foreground)]">Bağış ekle</strong> düğmesine basın. Formda bağışçının adını, ödeme tarihini, tutarı ve para birimini girin. Ardından paranın geliş yerini ve ödeme durumunu seçin.</p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--muted)]">
            <li>Ödeme henüz yapılmadıysa <strong className="text-[var(--foreground)]">Taahhüt edildi</strong> seçin.</li>
            <li>Ödeme yapıldığı bildirildiyse <strong className="text-[var(--foreground)]">Ödeme bildirildi</strong> seçin.</li>
            <li><strong className="text-[var(--foreground)]">Online ödeme</strong>, başka bir ödeme sayfasında yapılan ödemeyi ifade eder. Bu uygulama ödeme almaz.</li>
            <li>Bağışın amacı belli değilse yardım kalemi eklemeyin; kayıt genel bağış olarak kalır.</li>
            <li>Varsa işlem numarasını referans alanına yazın. Dekont dosyası yükleme henüz desteklenmiyor.</li>
          </ul>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Kaydettikten sonra panelinizde göründüğünü kontrol edin. Aynı bağışı tekrar girmemek için önce son bağışlar listenize bakın.</p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">Bir sorun olursa</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Giriş yapamıyor, kampanyayı göremiyor veya yanlış kayıt oluşturduysanız baş yöneticinizden yardım isteyin. Şifrenizi unuttuysanız yönetici geçici şifre oluşturabilir. Yanlış kaydı tekrar tekrar eklemeyin.</p>
        </section>

        <section className="mt-8 rounded-2xl bg-[var(--background)] p-5 md:p-6">
          <div className="flex items-center gap-2"><CircleHelp size={19} className="text-[var(--brand)]"/><h2 className="text-lg font-semibold">Baş yöneticiyseniz</h2></div>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Önce Ayarlar’da kampanyayı aktif edin, ekip hesaplarını oluşturup kampanyaya atayın ve hedefleri belirleyin. Ödeme bildirimlerini Doğrulama ekranından kontrol edin. Kampanya özeti ve raporlar Bağış izleme özeti sayfasındadır.</p>
        </section>

        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <Link href="/giris" className="inline-flex justify-center rounded-xl bg-[var(--brand)] px-5 py-3 font-semibold text-white">Giriş ekranına dön</Link>
          <p className="self-center text-sm text-[var(--muted)]">Excel’den liste yükleme henüz uygulamada etkin değil.</p>
        </div>
      </article>
    </main>
  );
}
