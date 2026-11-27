# Gecekondu Hikâyeleri

İBB Gecekondu Sempozyumu için harita panosu. Duvara yansıtılan harita İstanbul'un gecekondu mahallelerini gösterir. Ziyaretçiler karekodu okutup telefondan **mahalle seçer**, isterse **tam yerini işaretler**, bir **hikâye** ve/veya **fotoğraf** ekler. Gönderi haritaya not kâğıdı, mektup ya da polaroid olarak "iğnelenir".

## Parçalar

| Sayfa | Nerede | Ne yapar |
|---|---|---|
| `index.html` | Duvar / projeksiyon | Etkileşimsiz. Düğme yok. Kendi kendine tur atar; yeni gelen hikâyeye gider. |
| `kumanda.html` | Stanttaki tablet | Yalnız mahalle alanları ve noktalar. Kaydırma/yakınlaştırma duvara aynen yansır. |
| `ekle.html` | Ziyaretçinin telefonu | Karekodun açtığı form (`/ekle`). |
| `onizleme.html` | Ekip içi | Duvar + tablet + telefonu yan yana gösteren deneme sayfası. |
| `apps-script/Code.gs` | Google Sheets | Kayıtları tabloya, fotoğrafları Drive'a yazar. |
| `config.js` | — | **Kurulumda düzenlenecek tek dosya.** |

`config.js` içinde `API_URL` boşken site **demo modunda** çalışır: örnek kayıtlar görünür, formdan eklenenler yalnız aynı tarayıcıda görünür.

## Duvar nasıl davranır

- **İğneler gerçek nesne gibidir.** Haritaya iğnelenmiş kâğıt gibi yakınlaştıkça büyürler. Uzaktan küçük kartlar, yaklaşınca notun tamamı okunur, fotoğraf tam çözünürlükte görünür. Kısa metinler not kâğıdına, 220 karakteri geçenler çizgili mektup kâğıdına, fotoğraflar polaroide yazılır.
- **Otomatik tur:** tüm İstanbul → bir mahalleye gir (sağ altta mahalle bilgisi) → o mahalledeki iğnelere sırayla yaklaş → mahalleye dön → sonraki mahalle. Birkaç mahallede bir genel görünüme döner. Arada henüz hikâyesi olmayan bir mahalleye uğrayıp "ilk iğneyi sen tak" çağrısı yapar. Süreler `config.js` → `TUR`.
- **Yeni hikâye gelince:** bildirim çıkar, tur o mahalleye gidip yeni iğneye yaklaşır, konfeti atılır, sonra tura devam eder.
- Operatör için görünmez kısayollar: **F** tam ekran, **T** turu yeniden başlat.

## Tablet kumandası

Tablet ekranında, duvarın en/boy oranında (`DUVAR_ORANI`, varsayılan 16:9) bir harita çerçevesi vardır; tablette ne görünüyorsa duvarda o görünür.
- Tablete dokunulunca kontrol tablete geçer, duvar turu bırakır.
- `KUMANDA_BEKLEME` saniye (varsayılan 45) dokunulmazsa duvar tura döner; tablet de duvarı izlemeye başlar.
- Bir noktaya dokununca duvar o hikâyeye okunacak büyüklükte yaklaşır.

Tablet ekranı bilerek gri ve mekaniktir: notlar kare, fotoğraflar dikdörtgen işaret; mahalleler gri tarama (tür, tarama yönüyle ayrılır). Sağda mini harita, duvarın İstanbul'un neresini gösterdiğini çerçeveyle işaretler; mini haritaya dokununca oraya gidilir. **+ / −**, **⌂ Tüm İstanbul** ve **↻ Tura bırak** tuşları vardır; altta otomatik tura dönüşe kalan süre görünür.

**Eşleme:** Duvar ve tablet farklı cihazlar olduğu için aralarındaki iletişim bir MQTT sunucusu üzerinden (WebSocket) yürür. Varsayılan olarak iki ücretsiz, herkese açık sunucuya (HiveMQ ve EMQX) **aynı anda** bağlanılır; biri çalışmazsa diğeri taşır. Ek kurulum gerekmez.

**Bağlantı testi (etkinlikten önce mutlaka):** Tabletin sağ üstündeki gösterge her 2,5 saniyede duvara sinyal gönderip yanıt süresini ölçer: `● DUVARA BAĞLI · 84 MS · SUNUCU 2/2`. Kırmızı yanıp sönen `DUVAR YANIT VERMİYOR` görülürse:
- `SUNUCU 0/2` ise mekânın ağı bu sunucuların portlarını (8884 ve 8084) engelliyordur. Tableti ve duvar bilgisayarını bir mobil hotspot'a bağlamak en hızlı çözümdür; kalıcı çözüm 443 portundan hizmet veren kendi sunucunuzdur.
- `SUNUCU 2/2` ama yanıt yoksa duvar ile tablet farklı `?oda=` adlarıyla açılmıştır.
- Etkinlikte duvarı ve tableti **aynı gizli oda adıyla** açın:
  - Duvar: `https://mihracnar.github.io/gecekondu-hikayeleri/?oda=BIR-GIZLI-AD`
  - Tablet: `https://mihracnar.github.io/gecekondu-hikayeleri/kumanda?oda=BIR-GIZLI-AD`
  Oda adını kimse bilmezse duvarı başka biri yönetemez. (`config.js` herkese açık bir dosya olduğu için oda adını oraya değil adrese yazın.)
- Daha güvenilir bir bağlantı için ücretsiz bir HiveMQ Cloud ya da EMQX Serverless hesabı açıp `KUMANDA_BROKER`, `KUMANDA_KULLANICI`, `KUMANDA_SIFRE` alanlarını doldurabilirsiniz.
- Tableti kiosk/tam ekran modunda açın (iPad: Rehberli Erişim; Android: ekran sabitleme).

## 1. Google Sheets + Apps Script (≈10 dk)

1. Google Drive'da yeni bir **Google E-Tablolar** dosyası açın.
2. **Uzantılar → Apps Script**. `Code.gs` içeriğini silip `apps-script/Code.gs` dosyasının tamamını yapıştırın, kaydedin.
3. Fonksiyon listesinden **`kurulum`** seçip **▶ Çalıştır**, izinleri onaylayın. `hikayeler` sayfası, onay kutuları ve Drive'da fotoğraf klasörü oluşur.
4. **Dağıt → Yeni dağıtım → Web uygulaması** · Yürüten: **Ben** · Erişim: **Herkes** → **Dağıt**.
5. Çıkan `…/exec` adresini `config.js` → `API_URL` alanına yazın.

> Kodu sonradan değiştirirseniz: **Dağıt → Dağıtımları yönet → ✏️ → Yeni sürüm** (yeni dağıtım açarsanız adres değişir).

**Moderasyon:** `Code.gs` başındaki `OTOMATIK_ONAY = false` iken gönderi tabloya düşer, `onay` kutusu işaretlenince ekranda görünür; kutu kaldırılınca ekrandan da kalkar. `true` yapılırsa gönderiler anında ekranda.

## 2. GitHub Pages + alan adı

1. Yeni bir GitHub deposuna bu klasörün içeriğini yükleyin.
2. **Settings → Pages**: *Deploy from a branch*, `main` / `(root)`.
Site şu an **https://mihracnar.github.io/gecekondu-hikayeleri** adresinde yayında; karekod da bu adresteki forma gider.

Alan adı bağlanacağı zaman:
1. **Settings → Pages → Custom domain**: `gecekonduhikayeleri.istanbul`.
2. DNS'te kök alan için **A** kayıtları: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
3. DNS yayılınca **Enforce HTTPS**'i açın.
4. `config.js` → `FORM_URL` değerini `https://gecekonduhikayeleri.istanbul/ekle` yapın (karekod kendiliğinden güncellenir).

## 3. Altlık

`config.js` → `BASEMAP`:
- `"auto"` — OpenFreeMap (kâğıt tonlarına boyanmış, sokak adlı). Şu anki varsayılan.
- `"openfreemap-etiketsiz"` — aynı altlık, yazılar gizli.
- `"carto-etiketsiz"` — CARTO Light *no labels* (raster). Yoğun/kurumsal kullanımda CARTO'nun kullanım koşullarına bakın.
- `"offline"` — internet yokken sade kıyı çizgisi.

## 4. Etkinlik günü kontrol listesi

- Duvar bilgisayarında Chrome'u kiosk modunda açın: `chrome --kiosk "https://mihracnar.github.io/gecekondu-hikayeleri/?oda=…"`. Fare imleci duvarda gizlidir.
- Karekodu ekranın yanına **büyük basılı** olarak da koyun.
- Ziyaretçiler için Wi-Fi; fotoğraf telefonda ~1600 px'e küçültülüp gönderilir.
- Bir gün önce: telefondan deneme gönderisi → tablodan onay → duvarda görün → tabletle gezin → sil.

## 5. Veri notları

- **Mahalle alanları temsilîdir.** `data/bolgeler.geojson`'daki poligonlar rapordaki mahallelerin yaklaşık merkezleri çevresine çizilmiştir; gerçek sınırları göstermez. İBB mahalle sınırlarıyla aynı `id`'leri koruyarak değiştirilebilir. Alanlar: `id, ad (resmî ad), etiket (haritadaki kısa ad), ilce (semt · ilçe), tur (gecekondu | planli | koy), ozet, kaynak, lat, lng`.
- Bölgeler *İstanbul'daki Gecekondu Mahalleleri* raporundaki 25 mahalle başlığı ile işçi evleri / ucuz evler bölümünden; **Okmeydanı** D. Yıldız'ın tezinden (Boğaziçi Ü., 2019). Adlar raporun başlıklarındaki resmî adlardır; halk arasındaki adlar (Armutlu, Hacıhüsrev, 1 Mayıs) haritada etiket, panelde semt olarak geçer. Özetler rapordan kısaltılarak yazıldı; yayından önce ekipçe okunmalı.
- Demo kayıtları gerçek ziyaretçi anısı değildir (rapordan notlar, tezden Şekil 9 fotoğrafı ve bir sözlü tarih alıntısının kısaltılmış çevirisi); "ÖRNEK" damgasıyla görünür, canlı kurulumda gösterilmez. Fotoğrafın sergide kullanımı için tez yazarından izin alınmalı.
- Formdaki yayın izni metni taslaktır; İBB hukuk/KVKK birimiyle gözden geçirilmeli.

## Yerelde çalıştırma
```
python -m http.server 8000
```
→ `http://localhost:8000/onizleme.html` duvar, tablet ve telefonu yan yana açar.
