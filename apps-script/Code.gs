/**
 * Gecekondu Hikâyeleri — Google Sheets arka ucu (Apps Script web uygulaması)
 *
 * Kurulum (README.md'de adım adım):
 *  1. Yeni bir Google Sheets dosyası açın → Uzantılar → Apps Script.
 *  2. Bu dosyanın tamamını Code.gs'e yapıştırın, kaydedin.
 *  3. Üstteki fonksiyon listesinden `kurulum` seçip ▶ Çalıştır (izinleri onaylayın).
 *  4. Dağıt → Yeni dağıtım → Tür: Web uygulaması
 *       Yürüten: Ben · Erişimi olan: Herkes  → Dağıt
 *  5. Çıkan …/exec adresini sitedeki config.js içindeki API_URL'ye yazın.
 */

// true: gönderiler anında panoda görünür.
// false: "onay" sütunundaki kutu işaretlenince görünür (etkinlikte bir moderatör tabloyu açık tutar).
const OTOMATIK_ONAY = false;

const SAYFA = 'hikayeler';
const KLASOR_ADI = 'Gecekondu Hikayeleri - Fotograflar';
const BASLIKLAR = ['id', 'zaman', 'bolge_id', 'bolge_ad', 'lat', 'lng', 'isim', 'donem', 'hikaye', 'foto_url', 'foto_id', 'onay', 'not'];
const MAKS_HIKAYE = 600;
const MAKS_FOTO_BAYT = 6 * 1024 * 1024;

/** Bir kez çalıştırın: sayfayı, başlıkları, onay kutularını ve fotoğraf klasörünü hazırlar. */
function kurulum() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SAYFA) || ss.insertSheet(SAYFA);
  sh.getRange(1, 1, 1, BASLIKLAR.length).setValues([BASLIKLAR]).setFontWeight('bold').setBackground('#f5eddc');
  sh.setFrozenRows(1);
  sh.setColumnWidth(9, 380);
  const onayKol = BASLIKLAR.indexOf('onay') + 1;
  sh.getRange(2, onayKol, sh.getMaxRows() - 1, 1).insertCheckboxes();
  klasor_();
  Logger.log('Hazır. Şimdi Dağıt → Yeni dağıtım → Web uygulaması.');
}

function klasor_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('KLASOR_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const k = DriveApp.createFolder(KLASOR_ADI);
  props.setProperty('KLASOR_ID', k.getId());
  return k;
}

/** Duvar ekranı bu adresi okur: yalnız onaylı kayıtlar döner. */
function doGet(e) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('items');
  if (hit) return json_(JSON.parse(hit));
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SAYFA);
  const rows = sh.getDataRange().getValues();
  const h = rows.shift();
  const ix = {}; h.forEach((k, i) => (ix[k] = i));
  const items = rows
    .filter((r) => r[ix.id] && r[ix.onay] === true)
    .map((r) => ({
      id: String(r[ix.id]),
      zaman: r[ix.zaman] instanceof Date ? r[ix.zaman].toISOString() : String(r[ix.zaman]),
      bolge_id: r[ix.bolge_id], bolge_ad: r[ix.bolge_ad],
      lat: r[ix.lat], lng: r[ix.lng],
      isim: r[ix.isim], donem: r[ix.donem], hikaye: r[ix.hikaye], foto: r[ix.foto_url]
    }));
  const out = { ok: true, items: items, guncellendi: new Date().toISOString() };
  try { cache.put('items', JSON.stringify(out), 10); } catch (err) { /* 100 KB'ı aşarsa önbelleksiz */ }
  return json_(out);
}

/** Form gönderimi */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents || '{}');
    if (d.site) return json_({ ok: true, onay: false }); // bot tuzağı (gizli alan doluysa sessizce yut)

    const hikaye = temiz_(d.hikaye, MAKS_HIKAYE);
    const foto = String(d.foto_data || '');
    if (!d.bolge_id && !d.bolge_ad) return json_({ ok: false, hata: 'Mahalle seçilmedi' });
    if (!hikaye && !foto) return json_({ ok: false, hata: 'Hikâye ya da fotoğraf gerekli' });

    const id = Utilities.getUuid().slice(0, 8);
    let fotoUrl = '', fotoId = '';
    if (foto) {
      const m = foto.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
      if (!m) return json_({ ok: false, hata: 'Fotoğraf biçimi tanınmadı' });
      const bytes = Utilities.base64Decode(m[2]);
      if (bytes.length > MAKS_FOTO_BAYT) return json_({ ok: false, hata: 'Fotoğraf çok büyük' });
      const ad = 'gh-' + Utilities.formatDate(new Date(), 'Europe/Istanbul', 'yyyyMMdd-HHmmss') + '-' + id + '.jpg';
      const file = klasor_().createFile(Utilities.newBlob(bytes, m[1], ad));
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      fotoId = file.getId();
      fotoUrl = 'https://drive.google.com/thumbnail?id=' + fotoId + '&sz=w1600';
    }

    const lat = parseFloat(d.lat), lng = parseFloat(d.lng);
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SAYFA);
    sh.appendRow([
      id, new Date(), String(d.bolge_id || ''), temiz_(d.bolge_ad, 80),
      isFinite(lat) ? lat : '', isFinite(lng) ? lng : '',
      temiz_(d.isim, 60), temiz_(d.donem, 20), hikaye, fotoUrl, fotoId, OTOMATIK_ONAY, ''
    ]);
    sh.getRange(sh.getLastRow(), BASLIKLAR.indexOf('onay') + 1).insertCheckboxes().setValue(OTOMATIK_ONAY);
    CacheService.getScriptCache().remove('items');
    return json_({ ok: true, id: id, onay: OTOMATIK_ONAY });
  } catch (err) {
    return json_({ ok: false, hata: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/** Tabloda onay kutusu değişince önbelleği boşalt (değişiklik hemen ekrana yansısın). */
function onEdit(e) {
  try { CacheService.getScriptCache().remove('items'); } catch (err) {}
}

function temiz_(s, n) {
  // Tabloya formül olarak yazılmasın diye baştaki = + - @ karakterlerini etkisizleştir
  s = String(s || '').trim().slice(0, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
