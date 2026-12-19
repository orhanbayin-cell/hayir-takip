# Hayır Takip – Mimari

## Bileşenler

- **Web:** Next.js App Router, TypeScript, Tailwind CSS ve shadcn/ui. Türkçe, responsive arayüz.
- **Uygulama katmanı:** Server Components ile okuma; yetkilendirme gerektiren mutasyonlar server actions veya route handlers üzerinden. Domain kuralları UI'dan bağımsız servislerde.
- **Veri:** PostgreSQL. Prisma ORM; parasal alanlarda `Decimal` ve PostgreSQL `NUMERIC`.
- **Kimlik:** Kullanıcı adı/parola ile özel credentials akışı ve veritabanı sessionları. Argon2id hash, rastgele opaque token, DB'de token hash. Admin TOTP secret'ı şifreli saklanır.
- **Dosyalar:** Vercel uyumlu private object storage (üretimde S3 uyumlu sağlayıcı); DB yalnız nesne anahtarı ve metadata tutar. Yetkilendirme sonrası kısa süreli signed URL.
- **Dağıtım:** Vercel Preview ve Production; PostgreSQL managed servis. Preview migration'ları Preview build sırasında uygulanır; Production migration'ları ayrı release adımıdır. Ortam değişkenleri Vercel secret ayarlarından.
- **Kur beslemesi:** Vercel Cron iş günü 14:00 UTC'de TCMB `today.xml` verisini çeker. Yetkili admin aynı servisi Preview'da düğmeyle tetikleyebilir; Cron çağrısı `CRON_SECRET` ile korunur.
- **Kaynak kod:** GitHub.

## İstek akışı ve güven sınırı

1. Kullanıcı güvenli cookie ile session açar.
2. Her server action/route önce sessionı doğrular, sonra role ve kampanya üyeliği/kayıt sahipliği denetler.
3. Bağış yaratma servisinde kampanyaya üyelik, kampanya durumu, tutar/kur, tahsis toplamı ve mükerrer uyarıları kontrol edilir.
4. Aynı transaction içinde bağış, tahsisler ve audit olayı yazılır. USD karşılığı ve tahsis fiyatı o anda kullanılan değerle snapshot edilir.
5. Dashboard toplamları doğrulanmış/iptal durum kurallarına göre PostgreSQL decimal değerleriyle hesaplanır.

## Yetkilendirme matrisi

| İşlem | SUPER_ADMIN | COLLECTOR |
|---|---|---|
| Kullanıcı/kampanya/parametre yönetimi | Tüm kapsam | Yok |
| Bağış listeleme | Atanmış ve arşiv dahil tüm kapsam | Yalnız kendi kayıtları, atanmış kampanyalarda |
| Bağış oluşturma | Herhangi bir atanan kampanya | Atanmış kampanyada, kaydeden kendisi |
| Bildirilmemiş/taahhüt kaydı düzenleme | Evet, audit ile | Kendi kaydı ve kampanya açıkken |
| Doğrulama, iptal, düzeltme | Evet, gerekçe/audit ile | Yok |
| Dekont erişimi | Yetkili tüm kayıtlar | Kendi bağışları |
| Rapor/Excel | Genel ve kullanıcı bazında | Kişisel kapsam |

## Veri bütünlüğü

- Tutarlar `NUMERIC(18,2)`; kurlar `NUMERIC(18,8)`.
- USD dönüşümü kayıt anındaki kampanya kuru ile hesaplanır ve saklanır. USD kuru 1'dir.
- TCMB döviz satış kurları günlük referanstır; TRY ve EUR dönüşümleri Decimal ile USD'ye çevrilir. Bülten tarihi/kaynak kur satırında tutulur; hafta sonu ve tatilde son bülten değeri sürer.
- Yardım birim fiyatı, tahsis satırında `unit_price_snapshot_try` olarak saklanır.
- Bir bağışın tahsis toplamı aynı para biriminde bağış tutarını geçemez. Bu çapraz satır kuralı transaction servisinde doğrulanır.
- Para birimi ve durumlar enum; kullanıcı adı normalize edilerek benzersiz tutulur.
- Kampanya/bağış silinmez; pasifleştirilir, arşivlenir veya iptal edilir.

## Dağıtım ve işletim

- Geliştirme: yerel PostgreSQL, `.env.local` (git dışında), migration ve sentetik seed.
- Preview: ayrı DB ve object storage bucket; gerçek bağışçı verisi yok.
- Production: TLS, erişimi kısıtlı DB, private bucket, otomatik şifreli yedek ve periyodik restore provası.
- İlk SUPER_ADMIN oluşturma: tek kullanımlık, deployment secret ile korunan bootstrap komutu; parola interaktif girilir, kaynak kod veya seed'e yazılmaz. Sonrasında bootstrap kapatılır.
- Uygulama loglarında parola, session token, TOTP secret veya dekont içeriği bulunmaz.

## Önemli operasyon kararları

- İlk admin için 2FA etkinleştirilmeden yönetim ekranları açılmaz.
- Kampanya para kurları kampanya ve para birimi bazındadır; TCMB günlük senkronlanır, admin Preview'da elle tetikleyebilir ve bağış anında kullanılan kur snapshot edilir.
- Excel çıktısı kapsamı server tarafında uygulanır ve audit log'a yazılır.
- Preview/production veritabanları ayrıdır; production deployment için yıkıcı migration kullanılmaz.
