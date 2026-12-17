# Agent Instructions – Hayır Takip

## Proje hedefi

Türkçe, mobil uyumlu ve güvenli yardım/bağış takip uygulamasını bu repoda geliştir. Gereksinimler için `REQUIREMENTS.md`, mimari kararlar için `ARCHITECTURE.md`, veri kuralları için `DATA_MODEL.md`, faz sırası için `IMPLEMENTATION_PLAN.md` temel kaynaktır.

## Teknoloji ve kod standartları

- Next.js App Router, TypeScript strict, Tailwind CSS, shadcn/ui, PostgreSQL ve Prisma kullan.
- Para hesaplarını `number`/floating point ile yapma; Prisma `Decimal` kullan ve API sınırlarında decimal string aktar.
- Gizli değer, gerçek parola, bağışçı kişisel verisi veya production bağlantısı repoya ekleme. `.env.example` yalnız boş/açıklayıcı placeholder içerebilir.
- Migration'ları sürümlü ve geriye uyumlu yaz; üretim verisini silen veya dönüştüren migration için ayrıca inceleme gerekir.
- Türkçe arayüz, erişilebilir form etiketleri, mobil öncelikli düzen.

## Güvenlik kuralları

- Her okuma/yazmada server tarafında session, rol, kampanya üyeliği ve kayıt sahipliğini denetle. Sadece UI'da gizlemek yetki kontrolü değildir.
- Collector yalnız kendi kayıtlarını görebilir; bağışçı adı, hedef ve dekont dahil başka collector verisini sızdırma.
- Doğrulanmış bağışlar gerekçeli admin düzeltmesi olmadan değiştirilemez. Fiziksel silme yerine iptal.
- Dosya ve export erişimini ayrıca yetkilendir. Session token, parola, TOTP ve dekont verisini loglama.
- Admin bootstrap için tek kullanımlık mekanizma kullan; credential'ları test fixture'larına veya seed'e koyma.

## Veri kuralları

- Her bağışta orijinal para birimi/tutar, kur snapshot'ı ve USD karşılığı kalıcıdır.
- Her tahsiste kalem adı ve TRY fiyat snapshot'ı korunur.
- Bağış genel toplamında her `Donation` bir kez sayılır; tahsis satırları yalnız dağılım raporlarında toplanır.
- İptaller toplamlara dahil edilmez; hedef gerçekleşmesi yalnız doğrulanmış ödemedir.
- Audit kaydı, bağış/kullanıcı/kampanya gibi hassas işlemlerle aynı transaction içinde yazılır.

## Çalışma biçimi

- Değişiklikten önce ilgili kodu ve repodaki yerel talimatları incele.
- Her faz sonunda değişen dosyaları ve doğrulamaları kısa biçimde raporla. Test çalıştırılmasını gereksinim veya kullanıcı açıkça istiyorsa çalıştır; test sonuçlarını uydurma.
- Gerçek bağışçı verisi yerine açıkça sentetik veriler kullan.
- Yeni gereksinim bu belgelerle çelişirse kodlamadan önce belgeleri güncelle ve çelişkiyi belirt.
