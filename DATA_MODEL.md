# Hayır Takip – Veri Modeli

Şema PostgreSQL ve Prisma içindir. Kaynak şema `prisma/schema.prisma`, ilk migration `prisma/migrations/20261217000000_initial/migration.sql` dosyasındadır.

## Varlıklar

| Varlık | Amaç / temel kurallar |
|---|---|
| `User` | Ad soyad, normalize kullanıcı adı, Argon2id hash, opsiyonel telefon, rol, aktiflik, ilk girişte parola değişimi ve TOTP durumu. |
| `Session` | Hashed opaque token, son geçerlilik ve iptal zamanı. |
| `Campaign` | Ad/açıklama/tarih/durum, hedef para birimi ve varsayılan hedef (`NUMERIC`). |
| `CampaignParticipant` | Kampanya-kullanıcı ilişkisi ve kişisel hedef; aynı kampanya/kullanıcı çifti tekil. |
| `AssistanceItem` | Yeniden kullanılabilir yardım kalemi kataloğu, aktif/pasif. |
| `CampaignAssistanceItem` | Kampanya için geçerli kalem fiyatı (`TRY`) ve yürürlük tarihleri. Fiyat değişiminde yeni satır açılır; geçmiş bağış tahsisi snapshot tutar. |
| `CampaignExchangeRate` | Kampanya/para birimi, USD dönüşüm katsayısı (1 kaynak birim = kaç USD), kaynak (TCMB/manuel), TCMB bülten tarihi, etkinlik aralığı ve opsiyonel admin aktörü. Yeni kur yeni satırdır. |
| `Donation` | Tek bağış işlemi, bağışçı ve kanal bilgisi, orijinal amount/currency, sabit `exchange_rate_snapshot` ve `amount_usd`, durum, açıklama, dekont metadata. |
| `DonationAllocation` | Bağışın bir veya daha fazla kaleme ayrılan miktarı ve kalem adı/fiyat snapshot'ı. Bağış toplamına ikinci kez eklenmez. |
| `AuditLog` | Aktör, işlem, hedef kayıt, gerekçe, değişiklik özeti ve zaman. Secret veya dosya içeriği yazılmaz. |

## Para ve durum kuralları

- TRY/USD/EUR bağış tutarı ve USD dönüşümü decimal'dır; giriş ölçeği iki basamak.
- Kampanya kurları USD karşılığıdır: ör. `currency=EUR`, `usd_per_unit=1.08`; USD için `1.00000000`.
- TCMB günlük `today.xml` döviz satış alanı esas alınır; TRY→USD `1 / USDTRY`, EUR→USD `EURTRY / USDTRY` formülüyle Decimal hesaplanır. Kaynağın bülten tarihi saklanır. Hafta sonu/tatilde TCMB'nin son yayımladığı bülten geçerlidir.
- Cron ve adminin elle başlattığı Preview senkronu aynı idempotent servisi kullanır. Kaynak ve oran değişince yeni satır açılır; mevcut bağışların `exchange_rate_snapshot` değeri değişmez.
- Durum geçişleri: `PLEDGED` (taahhüt) → `PAYMENT_REPORTED` (ödeme bildirildi) → `PAYMENT_VERIFIED` (doğrulandı); `CANCELLED` her aşamadan admin işlemiyle. Her geçiş audit edilir.
- Dashboard: taahhüt toplamı taahhüt durumundaki, bildirilen toplam ödeme bildirildi durumundaki, doğrulanan toplam doğrulanmış durumdaki iptal edilmemiş kayıtların USD toplamıdır. Kümülatif durum sayaçları ayrıca istenirse ayrı sunulur; aynı bağış üç toplamda birden yinelenmez.
- Hedef gerçekleşmesi `PAYMENT_VERIFIED` kayıtları üzerinden hesaplanır. Kalan hedef `max(hedef - doğrulanan, 0)`.
- Bir bağışta tahsis yoksa genel bağış sayılır. Tahsis varsa kalem raporu tahsis satırlarını gösterir; dashboard genel bağış toplamı `Donation` üzerinden yalnız bir kez hesaplanır.

## Başlangıç verisi

İlk kampanya: `Lübnan Filistin Mülteci Kampları Yardım Programı`; başlangıç `2026-12-26`; kurumlar Sunrise Help ve Hicaz Derneği; hedef USD; varsayılan kişi hedefi 10,000.00 USD. Başlangıç yardım kalemleri ve TRY fiyatları:

| Kalem | TRY |
|---|---:|
| Yemek dağıtımı | 8,000 |
| Gıda kolisi | 3,000 |
| Battaniye | 1,000 |
| Mazot | 3,000 |
| Temiz su | 3,000 |
| Elbise yardımı | 2,000 |
| Ailelere çadır kurulumu ve yerleştirme | 25,000 |
| Oyuncak | 2,000 |
| Kurban | 15,000 |
| Genel bağış | Serbest (fiyat NULL) |

Kur değerleri ve kullanıcı kimlik bilgileri migration'a yazılmaz. Kur bilgileri TCMB'den senkronlanır veya admin tarafından manuel girilir; ilk admin bootstrap akışıyla açılır.
