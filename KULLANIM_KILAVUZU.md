# Hayır Takip – Kullanım Rehberi

Bu rehber, ilk kez kullanan ekip üyeleri ve yöneticiler için hazırlanmıştır. Uygulama ödeme almaz; harici kanallardan yapılan bağışların kaydını ve takibini sağlar.

## Görsel rehber

Tarayıcıdan [Görsel kullanım rehberini](/yardim) açın. Sayfanın üstündeki **Rehberi PDF olarak kaydet** düğmesiyle rehberi yazdırabilir veya PDF olarak kaydedebilirsiniz. Ekran çizimleri örnektir; gerçek kullanıcı ya da bağışçı verisi içermez.

## Roller ve erişim

- **Ekip üyesi:** Kendi bağış kayıtlarını, bağışçılarını ve hedef özetini görür; yeni bağış kaydeder. Başka ekip üyelerinin verilerine erişemez.
- **Ekip yöneticisi:** Ekip hesapları açar, bilgilerini günceller, aktif/pasif yapar, geçici şifre verir ve kampanyaya atar. Bağışçı veya finansal raporları göremez.
- **Baş yönetici:** Kampanyayı, katılımcıları, hedefleri, kur ve yardım kalemi fiyatlarını yönetir; bağışları doğrular ve organizasyon raporlarını görür. Girişte Authenticator’dan alınan altı haneli kod gerekir.

## Ekip üyesi olarak giriş

1. Baş yöneticinizden kullanıcı adınızı ve geçici şifrenizi alın. Kullanıcı adı e-posta adresi olmak zorunda değildir.
2. `/giris` sayfasında bilgileri girin. Ekip üyesi veya ekip yöneticisiyseniz doğrulama kodunu boş bırakın.
3. **Giriş yap** düğmesine basın. İlk girişte kendinize yeni bir şifre belirleyin; şifrenizi paylaşmayın.
4. İşiniz bittiğinde **Çıkış** düğmesine basın. Ortak bilgisayarda hesabı açık bırakmayın.

## Paneldeki rakamlar

- **Hedef:** Kampanyada size atanan kişisel hedef.
- **Taahhüt:** Bağış sözü verilmiş, henüz ödeme bildirimi yapılmamış tutar.
- **Ödeme bildirildi:** Bağışçı ödemeyi yaptığını bildirmiş; yönetici kontrolü beklenir.
- **Doğrulandı:** Yönetici ödeme geldiğini kontrol edip onaylamıştır.
- **Hedef gerçekleşmesi:** Yalnızca doğrulanmış ödemeler üzerinden hesaplanır. İptal edilen kayıtlar toplamlara dahil edilmez.

## Bağış ekleme

1. Panelde **+ Bağış ekle** düğmesine basın.
2. Bağışçının adını ve ödemenin yapıldığı tarihi girin.
3. Tutarı ve orijinal para birimini (TRY, USD veya EUR) seçin. Tutarı dönüştürmeyin; kur kaydını sistem kullanır.
4. Ödeme kanalını seçin: **Online ödeme**, **Elden** veya **Dernek banka hesabı**. Online ödeme, Sunrise Help’in harici ödeme sayfasında yapılan ödemeyi anlatır; uygulama kart veya para kabul etmez.
5. Ödeme henüz yapılmadıysa **Taahhüt edildi**, yapıldığı bildirildiyse **Ödeme bildirildi** durumunu seçin. Ekip üyeleri ödeme doğrulayamaz.
6. Bağış belirli bir yardım amacı için verildiyse yardım kalemlerini ve dağılımını ekleyin. Amaç belli değilse bu bölümü boş bırakın; bağış genel bağış olarak kalır.
7. Varsa işlem numarasını/referansını ve açıklamayı ekleyin. **Bağışı kaydet** düğmesine basın ve kaydın son bağışlarda göründüğünü kontrol edin.

Aynı bağışı ikinci kez girmeyin. Hata fark ederseniz kaydı baş yöneticiye iletin. Dekont dosyası yükleme henüz kullanılamıyor; dekont numarasını referans alanına yazın.

## Ekip yöneticisi olarak kullanıcı yönetimi

1. **Ayarlar → Kullanıcılar** sayfasını açın.
2. Yeni kullanıcı için ad-soyad ve benzersiz kullanıcı adı girin; telefon isteğe bağlıdır. Sistem geçici şifre gösterir.
3. Geçici şifreyi kullanıcıya güvenli ve özel bir yoldan iletin. Hesap ilk girişte yeni şifre belirler.
4. Mevcut kullanıcıyı **Düzenle** ile güncelleyin. Ekipten ayrılan kişinin hesabını pasif yapın; bu, eski bağış kayıtlarını silmez.
5. Şifre unutulduğunda geçici şifre oluşturun ve kullanıcıya özel yoldan iletin.

Ekip yöneticisi rolü bağışçı bilgilerine ve finansal özetlere erişim vermez. Kampanya, kur ve kalem fiyatı gibi genel ayarları baş yönetici yönetir.

## Baş yönetici: kampanya ve bağış takibi

- **Kampanya:** Taslak kampanyayı kontrol edip aktif edin; katılımcıları ve kişi hedeflerini belirleyin. Genel hedef, katılımcı hedeflerinin toplamıdır.
- **Döviz kurları:** TCMB’den güncel kur alabilir veya elle kaydedebilirsiniz. Kur değişikliği daha önce kaydedilmiş bağışların USD karşılığını değiştirmez.
- **Yardım kalemleri:** Kalem ve TRY birim fiyatı tanımlayın. Yeni fiyat yalnızca yeni kayıtlarda kullanılır; geçmiş bağış fiyatı değişmez.
- **Doğrulama:** Bekleyen ödemeyi referans/ödeme kaydı üzerinden kontrol edin. Para ulaştıysa doğrulayın; mükerrer veya geçersiz kayıtları fiziksel olarak silmek yerine iptal edin.
- **Bağış izleme özeti:** Kampanya toplamı, ödeme durumu, kullanıcı bazında özet, kanal/kalem/para birimi dağılımları ve CSV raporu burada bulunur.

## Hazır Excel listeleri

Toplu Excel yükleme henüz uygulamada etkin değil. Şimdilik bağışları uygulamaya tek tek girin. Hazırlanan listenizde işlem satırları için **İsim, Ödeme Yeri, Amaç, Tutar** sütunları yeterlidir; sıra numarası isteğe bağlıdır. Sağdaki pivot/toplam alanları içeri aktarım satırı değildir.

## Sık karşılaşılan sorunlar

**Giriş yapamıyorum:** Kullanıcı adını aynen yazın. Hesap pasifse veya şifreyi unuttuysanız yöneticinizden geçici şifre isteyin.

**Kampanya/bağış ekleme görünmüyor:** Aktif kampanyaya atanıp atanmadığınızı ekip yöneticinize sorun.

**Rakamlar beklediğimden farklı:** Bildirilen ödeme doğrulanana kadar hedef çubuğunu ilerletmez. İptal edilen bağışlar sayılmaz.

**Yanlış kayıt yaptım:** Aynı bağışı yeniden eklemeyin; baş yöneticiye bildirin.

**Authenticator kodu soruluyor:** Altı haneli kod yalnızca baş yönetici hesabında kullanılır. Ekip üyesiyseniz kod alanı boş kalmalıdır.
