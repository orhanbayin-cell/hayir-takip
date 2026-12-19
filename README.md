# Hayır Takip

Yardım organizasyonlarının kampanya ve bağış takibi için Türkçe web uygulaması.

## Gereksinimler

- Node.js 22.x
- Vercel projesi
- PostgreSQL
- `DATABASE_URL`, `DATABASE_URL_UNPOOLED` ve `TOTP_ENCRYPTION_KEY`
- `ADMIN_BOOTSTRAP_TOKEN` yalnızca ilk yönetici hesabını web üzerinden açmak için geçici olarak kullanılır.
- `CRON_SECRET` TCMB kur senkronu için Production zamanlanmış görevi etkinleştirmeden önce tanımlanır.

## İlk kurulum

1. Vercel projesini/Git bağlantısını kurun ve Preview/Development/Production değişkenlerini tanımlayın. Secret değerleri kaynak koduna eklemeyin.
2. `.env.example` dosyasındaki anahtar adlarını sağlayıcıdaki değerlerle eşleyin. Local `.env.local` dosyası git'e eklenmez.
3. Bağımlılıkları kurup Prisma istemcisini oluşturun; ilk migration'ı development veritabanına uygulayın.
4. Preview ve Production için ayrı `ADMIN_BOOTSTRAP_TOKEN` değerleri kullanın. Web'deki ilk kurulum ekranında baş yöneticiyi oluşturduktan sonra ilgili ortamın tokenını Vercel'den kaldırın. Production'da kullanıcı Yusuf Tunalı ve kullanıcı adı `yusuf.tunali` olarak sabittir.
5. `TOTP_ENCRYPTION_KEY` her ortam için ayrı, base64 kodlu 32 byte secret olmalıdır. Admin hesabı için TOTP kurulumunu tamamlayın.
6. Production TCMB günlük senkronu için Vercel'de yalnız Production ortamına `CRON_SECRET` ekleyin. Preview yönetim ekranında “TCMB’den şimdi al” ile kurları elle yenileyebilirsiniz.

Preview ve Production migration'ları ilgili Vercel build sırasında yalnız kendi ortam değişkenleriyle uygulanır. İki ortam ayrı veritabanı/bucket kullanmalıdır. Ayrıntılı kullanıcı adımları için [KULLANIM_KILAVUZU.md](KULLANIM_KILAVUZU.md) dosyasına bakın.

## Vercel önizleme akışı

- `preview` dalındaki her değişiklik korumalı bir Vercel Preview dağıtımı oluşturur.
- `main` dalında otomatik dağıtım, üretim yayını gözden geçirilene kadar `vercel.json` ile kapalıdır.
- CI, `main` ve `preview` dallarında lint, TypeScript, izin kapsamı testleri ve Prisma istemci üretimini çalıştırır.
- Gerçek bağışçı verisi test ve önizleme ortamlarında kullanılmaz.

## Güvenlik notları

- Uygulama ödeme almaz; harici kanallardaki işlemleri kaydeder.
- Collector API kapsamı `recordedById` ile sınırlandırılır. Admin mutasyonları her route'ta sunucu tarafında kontrol edilir.
- Session tokenları hashlenerek saklanır; cookie `HttpOnly`, `SameSite=Lax`, Production'da `Secure` olur.
- TOTP secret'ları AES-256-GCM ile şifrelenir. `TOTP_ENCRYPTION_KEY` base64 kodlu 32 byte olmalıdır.
- Paralar Decimal olarak işlenir; bağış kuru ve tahsis fiyatı kayıt anında snapshot olarak saklanır.

## Geliştirme aşamaları

Gereksinim, mimari, veri modeli, migration ve faz sıralaması için `REQUIREMENTS.md`, `ARCHITECTURE.md`, `DATA_MODEL.md` ve `IMPLEMENTATION_PLAN.md` dosyalarına bakın.
