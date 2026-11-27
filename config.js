/* Gecekondu Hikâyeleri — ayarlar
   Kurulumdan sonra yalnız bu dosyayı düzenlemeniz yeterli. */
window.GH_CONFIG = {
  // Google Apps Script web uygulamasının adresi (…/exec ile biter).
  // Boş bırakılırsa site "demo" modunda çalışır: örnek kayıtlar gösterilir,
  // formdan eklenenler yalnızca aynı tarayıcıda görünür.
  API_URL: "",

  // Karekodun açacağı form adresi
  // Şimdilik GitHub Pages adresi; alan adı bağlanınca "https://gecekonduhikayeleri.istanbul/ekle" yapın
  FORM_URL: "https://mihracnar.github.io/gecekondu-hikayeleri/ekle",

  // Altlık:
  //  "auto"                 OpenFreeMap (etiketli), ulaşılamazsa sade kıyı haritası
  //  "openfreemap-etiketsiz" OpenFreeMap, yer adları gizli
  //  "carto-etiketsiz"      CARTO Light (no labels) raster altlık
  //  "offline"              yalnız sade kıyı çizgisi
  BASEMAP: "auto",

  // Duvar ekranı
  POLL_SEC: 15,          // kaç saniyede bir yeni kayıt kontrol edilsin
  DUVAR_ORANI: 16 / 9,   // yansıtılan yüzeyin en/boy oranı (tablet kumandası bu çerçeveyi gösterir)

  // Otomatik tur (saniye)
  TUR: {
    GENEL: 14,            // tüm İstanbul görünümünde bekleme
    MAHALLE: 12,          // mahalleye girince, iğnelere geçmeden önce
    HIKAYE: 14,           // bir not üzerinde (uzun metinlerde otomatik uzar)
    FOTO: 20,             // bir fotoğraf üzerinde
    MAHALLE_BASINA: 6,    // bir ziyarette gösterilecek en fazla iğne
    MAHALLE_SAYISI: 3     // genel görünüme dönmeden önce gezilecek mahalle
  },

  // Tablet kumandası — duvar ile tablet arasında görüntü eşlemesi (MQTT, WebSocket)
  // Etkinlikte duvarı  https://mihracnar.github.io/gecekondu-hikayeleri/?oda=GIZLI-BIR-AD  ,
  // tableti  https://mihracnar.github.io/gecekondu-hikayeleri/kumanda?oda=GIZLI-BIR-AD  ile açın.
  // Birden fazla sunucu yazılırsa duvar ve tablet hepsine birden bağlanır; biri çalışmasa da diğeri taşır.
  KUMANDA_BROKER: ["wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt"],
  KUMANDA_ODA: "gecekondu-hikayeleri-r7k2q9",
  KUMANDA_KULLANICI: "",
  KUMANDA_SIFRE: "",
  KUMANDA_BEKLEME: 45,   // tablete bu kadar saniye dokunulmazsa duvar tura döner

  // Etkinlik bilgisi (başlık kartının altında görünür)
  ETKINLIK: "İBB Gecekondu Sempozyumu"
};
