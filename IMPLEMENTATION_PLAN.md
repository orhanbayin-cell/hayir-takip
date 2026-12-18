# Hayır Takip – Uygulama Planı

## Faz 1 – Proje altyapısı, kimlik doğrulama ve yetkilendirme

- Next.js/TypeScript/Tailwind/shadcn başlangıcı, lint/format ve ortam değişkeni şablonu.
- PostgreSQL/Prisma bağlantısı, migration, güvenli admin bootstrap.
- Username/parola, Argon2id, session cookie, parola değiştirme, logout, rate limiting.
- Admin TOTP kurulumu ve zorunlu doğrulama.
- Merkezi server-side authorization yardımcıları; sahiplik ve kampanya üyeliği kontrolleri.
- İki collector ve iki ayrı bağışla sentetik test fixture'ları; yatay erişim testleri.

## Faz 2 – Kullanıcı, kampanya ve parametre yönetimi

- Kullanıcı ekleme/düzenleme/aktif-pasif/geçici parola.
- Kampanya CRUD, katılımcı atama, kişisel hedef.
- Yardım kalemi ve tarihçeli TRY fiyatları; TCMB günlük XML kur senkronu, admin manuel Preview tetiklemesi ve kampanya kur snapshot'ları.
- İlk kampanya/kalemlerin sentetik olmayan parametre seed'i; parola ve kur yok.

## Faz 3 – Bağış girişi ve takibi

- Bağış oluşturma, tahsis dağılımı, kur ve birim fiyat snapshot.
- Durum geçişleri; collector'ın yalnız kendi uygun kayıtlarını düzenlemesi.
- Dekont metadata ve mükerrer olasılık uyarısı.
- Liste, filtre, detay ve güvenli dosya erişimi.

## Faz 4 – Dashboard ve raporlama

- Collector dashboard ve kişisel rapor.
- Admin dashboard; hedef, durum, kişi, kalem, kanal ve para birimi kırılımları.
- Decimal tabanlı toplamlar ve yetkiye göre Excel dışa aktarımı.

## Faz 5 – Dekont, audit ve mutabakat

- Private object storage, imzalı kısa süreli indirme, dosya doğrulama.
- Audit inceleme ekranı; düzeltme/iptal gerekçeleri.
- Ödeme referansı ve mutabakat iş akışı.

## Faz 6 – Güvenlik doğrulaması ve Preview

- Yetkisiz rol/sahiplik senaryoları otomatik testleri.
- CSRF/session/rate-limit, upload, export ve veri izolasyonu incelemesi.
- Sentetik veriyle Vercel Preview, ayrı PostgreSQL ve private bucket.
- Migration, yedekleme, restore provası ve production öncesi checklist.

## Sıralama ve çıkış ölçütü

Önce belgeler ve migration tamamlanır; sonra her faz kendi kabul ölçütleriyle ilerler. Faz 1 sonunda collector izolasyon testleri geçmeden bağış ekranı açılmaz. Preview onayı production dağıtımından önce alınır. Bu plan, uygulamanın otomatik test ve preview ortamını içerir; test/deployment sonuçları yalnız çalıştırıldıklarında raporlanır.
