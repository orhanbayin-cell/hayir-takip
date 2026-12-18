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
4. Preview için `ADMIN_BOOTSTRAP_TOKEN` olarak en az 32 karakterlik rastgele bir secret tanımlayın ve `/ilk-kurulum` sayfasında Yusuf Tunalı hesabını oluşturun. Hesap açıldıktan sonra tokenı Vercel'den kaldırın. Alternatif olarak `npm run admin:bootstrap` komutu etkileşimli terminalde kullanılabilir.
5. Admin girişinde TOTP kurulumunu tamamlayın, kampanyayı aktif edin ve Preview yönetim ekranında “TCMB’den şimdi al” ile kurları doğrulayın. Production günlük senkronu için `CRON_SECRET` gereklidir.

Preview migration'ları Preview build sırasında uygulanır. Production migration'ları release öncesinde `npm run db:deploy` ile ayrı uygulanır. Preview ve Production ayrı veritabanı/bucket kullanmalıdır.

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
