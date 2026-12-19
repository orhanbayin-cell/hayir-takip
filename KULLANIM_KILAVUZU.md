# Hayır Takip – Kullanım Kılavuzu

Bu kılavuz, kampanyaya katılan ekip üyeleri ve baş yönetici için hazırlanmıştır. Uygulama, farklı kanallardan yapılan bağışların kaydını ve takibini sağlar; uygulama üzerinden ödeme alınmaz.

## 1. Giriş ve hesap güvenliği

1. Size baş yöneticinin verdiği kullanıcı adı ve geçici şifreyle **Giriş** sayfasından oturum açın. E-posta adresi kullanılmaz.
2. İlk oturumda kendi kalıcı şifrenizi belirleyin. Şifre en az 8 karakter olmalıdır.
3. Baş yönetici hesabında iki aşamalı doğrulama zorunludur. Authenticator uygulamasına Hayır Takip kaydını ekleyin; ekrandaki kurulum anahtarını uygulamadaki **anahtar** alanına girin ve uygulamanın ürettiği altı haneli kodu Hayır Takip’e yazın. Anahtarı güvenli bir yerde saklayın.
4. Ortak bilgisayarda işiniz bitince **Çıkış** yapın. Şifrenizi veya doğrulama anahtarınızı başkalarıyla paylaşmayın.

Hesaplar yalnızca baş yönetici tarafından açılır, düzenlenir veya pasifleştirilir. Şifre unutulursa baş yönetici geçici şifre oluşturur; hesabın sahibi ilk girişte şifresini değiştirir.

## 2. Ekip üyesi: bağış kaydetme

1. **Panel** ekranındaki **Bağış ekle** düğmesini seçin.
2. Bağışçı adı, bağış tarihi, tutar ve para birimini girin. Para birimleri TRY, USD ve EUR’dur.
3. Ödeme kanalını seçin: **Online ödeme**, **Elden** veya **Dernek banka hesabı**. Online ödeme adresi harici kanalda kullanılır; uygulama kart veya banka ödemesi işlemez.
4. Durumu gerçek duruma göre seçin: **Taahhüt edildi**, **Ödeme bildirildi** veya **Ödeme doğrulandı**. Ödeme belgesi görülmeden “Ödeme doğrulandı” seçmeyin.
5. Bağış birden fazla yardım kalemine dağıtıldıysa kalemleri ve tutarlarını ekleyin. Kalemlere ayrılan toplam, bağış tutarını aşamaz. Genel bağışta kalem dağılımı boş bırakılabilir.
6. Varsa işlem referansı ve açıklama ekleyin, sonra kaydedin.

Kendi hesabınızla kaydettiğiniz bağışları ve kendi hedef ilerlemenizi görürsünüz. Başka ekip üyelerinin bağışçı adlarına veya hedeflerine erişemezsiniz.

### Bağış durumu ne anlama gelir?

| Durum | Kullanım | Hedef gerçekleşmesine dahil mi? |
|---|---|---|
| Taahhüt edildi | Bağış sözü verildi, ödeme henüz bildirilmedi | Hayır |
| Ödeme bildirildi | Bağışçı ödediğini bildirdi; kontrol bekliyor | Hayır |
| Ödeme doğrulandı | Yönetici ödemeyi kontrol edip onayladı | Evet |
| İptal edildi | Kayıt iptal edildi; silinmez | Hayır |

## 3. Panel ve hedef takibi

Panelde hedef, taahhüt, ödeme bildirimi ve doğrulanmış tutar ayrı gösterilir. İlerleme çubuğu yalnızca doğrulanmış bağışa göre hesaplanır. Kalan hedef de aynı ölçüte göre gösterilir.

Baş yönetici panelinde genel kampanya özeti ve her ekip üyesi için aynı biçimde kişi özeti yer alır. Ekip üyeleri yalnızca kendi özetlerini görür. Baş yönetici, yönetim ve bağış izleme ekranlarından tüm kampanyayı takip edebilir.

## 4. Baş yönetici: kampanya ve ekip ayarları

**Ayarlar** ekranında baş yönetici:

- Kampanyayı taslak, aktif, kapalı veya arşiv durumuna alabilir.
- Kullanıcı oluşturabilir, kullanıcı bilgilerini ve aktiflik durumunu değiştirebilir; geçici şifre belirleyebilir.
- Kullanıcıyı kampanyaya katılımcı olarak atayabilir ve kişisel USD hedefini girebilir. Atanmamış katılımcılar için kampanyanın varsayılan hedefi kullanılır.
- Yardım kalemi seçip güncel TRY birim fiyatını belirleyebilir. Fiyat güncellemesi geçmiş bağışlardaki fiyat kaydını değiştirmez.
- TCMB’den döviz satış kurlarını alabilir veya kuru elle girebilir. Kurlar USD karşılığı olarak kaydedilir; yeni kur geçmiş bağışları değiştirmez.

Kampanya hedefi, kampanya katılımcılarına atanan hedeflerin toplamıdır. Kampanya aktif olmadan bağış girişi açılamaz.

## 5. Baş yönetici: doğrulama ve bağış izleme

**Doğrulama kuyruğu** ekranında ödeme bildirilen kayıtları kontrol edin. Dekont, işlem referansı veya kurum kayıtlarıyla karşılaştırdıktan sonra doğrulayın. Hatalı veya mükerrer kayıtları fiziksel olarak silmek yerine iptal edin ve açıklama ekleyin.

**Bağış izleme özeti** ekranı yöneticiye özeldir. Burada ödeme durumu, kullanıcı, kanal, para birimi ve yardım kalemi dağılımlarını; bağışçı ayrıntılarını ve CSV dışa aktarımını görebilirsiniz. Ekip üyelerine bu raporu veya dışa aktarılan dosyaları iletmeyin.

Genel bağış tutarı her bağış kaydını bir kez sayar. Yardım kalemi dağılımları yalnızca dağılım raporlarında toplanır; aynı ödeme toplamı çoğaltmaz. İptal edilmiş kayıtlar toplamların dışında kalır.

## 6. Excel listelerini hazırlama

Hazır listedeki işlem satırları şu sütunlarla içe aktarılmaya uygun olmalıdır:

| Sütun | Açıklama |
|---|---|
| Sıra No | İsteğe bağlı satır numarası; hesaplamaya katılmaz |
| İsim | Bağışçı adı soyadı |
| Ödeme Yeri | Örneğin Elden veya Sunrise; içe aktarırken uygulamadaki ödeme kanalına eşleştirilir |
| Amaç | Yardım kalemi; boşsa genel bağış olarak ele alınır |
| Tutar | Bağış tutarı; bu şablon TL tutarı varsayar |

Özet, pivot tablo ve toplam satırlarını işlem listesine dahil etmeyin. Aynı kişinin ayrı ödemelerini ayrı satırlarda tutun. Başarıyla yüklenen her satır bir bağış kaydı olur.

**Excel’den toplu yükleme bu sürümde henüz etkin değildir.** Üretim sürümü açıldıktan sonra, önce dosyayı kontrol edip hatalı satırları gösterecek ve yönetici onayıyla kaydedecek bir içe aktarım ekranı eklenecektir. Gerçek bağışçı listesini genel sohbetlere veya herkese açık bağlantılara yüklemeyin.

## 7. Veri ve kayıt kuralları

- Orijinal tutar ve para birimi korunur; kayıt anındaki kur ve USD karşılığı saklanır.
- Bağışçı adı ve bağış ayrıntıları kişisel veridir. Yalnız yetkili kullanıcılarla paylaşılmalıdır.
- Dekontu, işlem kaydıyla ilişkilendirin; uygulamada dekont yükleme henüz sunulmuyorsa referans veya açıklama alanı kullanın.
- Bağış tutarı, ödeme kanalı veya durumu konusunda emin değilseniz kaydı doğrulanmış olarak işaretlemeyin.
- Kampanya kapandıktan sonra kayıtları arşivleyin; eski bağış kayıtlarını silmeyin.

## Yardım

Kullanıcı erişimi, geçici şifre, hedef veya kampanya ayarı için baş yöneticiyle görüşün. Bir bağış kaydında hata varsa kaydı yapan kişi ve baş yöneticiyle birlikte düzeltilmesini sağlayın.
