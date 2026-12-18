# Hayır Takip – Gereksinimler

## Amaç ve kapsam

Küçük yardım ekiplerinin kampanya, katılımcı hedefleri ve harici kanallardan gelen bağışları güvenli biçimde kaydetmesini sağlayan, Türkçe ve mobile-first web uygulaması. İlk kampanya 26 Aralık 2026'da başlayacak: **Lübnan Filistin Mülteci Kampları Yardım Programı** (Sunrise Help ve Hicaz Derneği ortaklığı). Sistem sonraki kampanyalar için yeniden kullanılabilir olmalıdır.

Uygulama ödeme almaz; bağışları online ödeme, elden veya dernek banka hesabı gibi harici kanallardaki işlemler üzerinden kaydeder.

## Roller ve erişim

### SUPER_ADMIN

Kullanıcı, kampanya, katılımcı, hedef, yardım kalemi, fiyat ve kur yönetimi; tüm bağışları inceleme/doğrulama/düzeltme; genel dashboard, detaylı rapor ve Excel dışa aktarımı; kampanya kapatma/arşivleme yetkilerine sahiptir. İlk yönetici Yusuf Tunalı olarak tanımlanır; hesabı güvenli ilk kurulum akışıyla oluşturulur, parolası repoya konmaz.

### COLLECTOR

Yalnız atandığı kampanyalarda kendi bağışlarını oluşturabilir ve görebilir. Yalnız kendi kayıtlarını, politika ve bağış durumu izin veriyorsa düzenleyebilir. Kendi hedef, rapor ve dashboard bilgilerini görür. Başka toplayıcıların bağışlarını, bağışçı verilerini ve hedef gerçekleşmelerini hiçbir API veya arayüz üzerinden göremez.

## Fonksiyonel gereksinimler

1. **Kimlik ve kullanıcılar:** E-posta gerektirmeyen kullanıcı adı/parola girişi; açık kayıt yok; admin hesapları oluşturur, devre dışı bırakır ve geçici parola belirler. İlk oturumda parola değişimi zorunludur. Admin için TOTP ikinci faktör.
2. **Kampanyalar:** Ad, açıklama, başlangıç/bitiş, durum, varsayılan kişi hedefi ve hedef para birimi. Varsayılan hedef 10.000 USD. Kampanya toplam hedefi atanan kişisel hedeflerin toplamıdır.
3. **Katılımcılar:** Kampanya-kullanıcı ataması ve kişi bazında hedef. Bir kampanyada aynı kullanıcı için tek aktif katılım.
4. **Parametreler:** Yardım kalemleri ve fiyatları, kampanya döviz kurları. TCMB döviz satış kurları iş günlerinde otomatik alınır; admin Preview'da elle senkron başlatabilir. Hafta sonu ve resmî tatillerde son yayımlanan bülten kullanılır. Kaynak/tarih saklanır; manuel kur girişi de mümkündür. Fiyat/kur değişiklikleri geçmiş bağış kayıtlarına yansımaz. Başlangıç kalemleri ve fiyatları `DATA_MODEL.md` içindedir.
5. **Bağışlar:** Bağışçı adı, tarih, orijinal tutar/para birimi (TRY/USD/EUR), yardım türleri ve opsiyonel adet, ödeme kanalı, taahhüt/ödeme bildirimi/doğrulama/iptal durumu, referans/dekont, açıklama, kampanya ve kaydeden kullanıcı. Kayıt zamanı ve USD karşılığı sunucu tarafından sabitlenir.
6. **Dağılım:** Bağış tek kaleme, birden fazla kaleme veya genel bağışa ayrılabilir. Bir bağışın tutarı toplam bağış olarak yalnız bir kez sayılır. Tahsisler tutarın üzerinde olamaz; tahsis edilmeyen bakiye genel/serbest kısım olarak kalabilir.
7. **Toplamlar:** Taahhüt, bildirilen ödeme ve doğrulanmış ödeme ayrı raporlanır. Hedef gerçekleşmesi yalnız doğrulanmış, iptal edilmemiş bağışlardan hesaplanır. Para hesapları PostgreSQL `NUMERIC`/uygulama `Decimal` ile yapılır.
8. **Kişisel dashboard:** Kişisel hedef; taahhüt, bildirilen ve doğrulanmış toplamlar; kalan hedef/yüzde; bağışçı sayısı; kanal ve yardım türü dağılımları; son bağışlar; yeni bağış kısayolu.
9. **Admin dashboard:** Genel hedef ve toplamlar; katılımcı sayısı; kişi/kalem/kanal/para birimi kırılımları; doğrulama kuyruğu; kullanıcı detayları ve Excel raporu.
10. **Denetim:** Eklemeli audit log; silmek yerine iptal; doğrulanmış kayıt değişikliklerinde kontrollü düzeltme ve gerekçe; mükerrer olabilecek kayıt uyarısı.
11. **Dekontlar:** Private object storage; erişim sunucu yetkilendirmesinden sonra kısa süreli imzalı bağlantıyla. Dosya türü/boyutu doğrulanır.
12. **Başlangıç kampanyası:** Online bağış bilgilendirme adresi `https://odeme.sunrisehelp.org/5006`; uygulama dış ödeme akışını taklit etmez.

## Güvenlik ve gizlilik

- Parolalar Argon2id ile hashlenir; session tokenları kriptografik olarak rastgele üretilir ve veritabanında yalnız hashleri tutulur.
- Session cookie: `HttpOnly`, `Secure` (HTTPS), `SameSite=Lax`; session ömrü ve yenileme politikası belirlenir.
- Her sunucu route/action'da rol, kampanya üyeliği ve kayıt sahipliği kontrol edilir; kullanıcı arayüzü kontrolleri güvenlik sınırı sayılmaz.
- Login rate limiting ve genel hata mesajları uygulanır. Admin TOTP zorunludur.
- Dosyalar private storage'da tutulur; kişisel veri asgari düzeyde toplanır ve rapor indirmeleri denetlenir.
- Secret'lar environment/secret manager üzerinden verilir. Üretim veritabanı TLS kullanır ve yedekleme/geri yükleme prosedürü tanımlanır.
- Gerçek bağışçı bilgisi kullanılmadan sentetik örnek veriler oluşturulur.

## Kabul ölçütleri

- Collector A, Collector B'nin bağışlarını, isimlerini, hedeflerini veya dosyalarını URL/API değiştirerek alamaz; otomatik yetkilendirme testleri bunu doğrular.
- Yönetici tüm kampanyaları ve bağışları görebilir; collector yalnız atanmış kampanya ve kendi kayıtlarını görür.
- Kur ve fiyat değişikliği daha önce kaydedilen bağışın USD karşılığını/tahsis tutarını değiştirmez.
- Birden fazla yardım kalemine dağıtılmış bağış genel toplamda tek kez sayılır.
- İptal edilen bağış dashboard toplamlarından çıkar; doğrulanmamış ödeme hedef gerçekleşmesine girmez.
- Uygulama mobil ve masaüstü ekranlarda kullanılabilir; Excel çıktıları rol kapsamına uyar.
- Preview ortamı ve production öncesi yedekleme/geri yükleme adımları dokümante edilmiştir.

## Varsayılanlar

- Zamanlar veritabanında UTC saklanır; arayüz `Europe/Istanbul` olarak gösterir.
- Kampanya hedef para birimi USD; başlangıç kişi hedefi 10.000 USD.
- Kur, **1 birim kaynak para başına USD** olarak saklanır (USD=1). TCMB döviz satış değerlerinden TRY→USD için 1/USDTRY, EUR→USD için EURTRY/USDTRY hesaplanır. Her bağış, kayıt anındaki kur değerini ve hesaplanan USD karşılığını taşır.
- COLLECTOR düzenleme sınırları yalnız doğrulanmamış kayıtlar içindir. Doğrulanmış kayıt yalnız admin tarafından gerekçeli düzeltme/ters kayıt akışıyla değiştirilebilir.
- Mükerrer kontrolü önce uyarı ve admin incelemesidir; aynı tutarlı meşru bağışları engelleyecek kesin bir eşsiz anahtar varsayılmaz.
