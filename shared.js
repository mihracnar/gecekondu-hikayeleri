/* Gecekondu Hikâyeleri — duvar, tablet kumandası ve formun ortak kodu */
(function () {
  const C = Object.assign({
    API_URL: "", FORM_URL: "https://mihracnar.github.io/gecekondu-hikayeleri/ekle", BASEMAP: "auto",
    POLL_SEC: 15, DUVAR_ORANI: 16 / 9, ETKINLIK: "",
    KUMANDA_BROKER: "", KUMANDA_ODA: "gecekondu-hikayeleri", KUMANDA_KULLANICI: "", KUMANDA_SIFRE: "", KUMANDA_BEKLEME: 45
  }, window.GH_CONFIG || {});
  C.TUR = Object.assign({ GENEL: 14, MAHALLE: 12, HIKAYE: 14, FOTO: 20, MAHALLE_BASINA: 6, MAHALLE_SAYISI: 3 }, (window.GH_CONFIG || {}).TUR || {});
  const q = new URLSearchParams(location.search);
  if (q.get("oda")) C.KUMANDA_ODA = q.get("oda");
  const DEMO = !C.API_URL;
  const LS_KEY = "gh_demo_kayitlar_v1";

  // İğnelerin "gerçek" boyu: ZREF yakınlaştırmasında 1:1 görünürler, her zoom seviyesinde iki kat büyür/küçülür.
  const ZREF = 16.5;
  // Bir iğnenin ZREF'te kapladığı yaklaşık alan (metre) — yerleşimde çakışmayı azaltmak için
  const IGNE_M = { w: 300, h: 300 };

  const RENK = {
    kagit: "#f5eddc", deniz: "#a8d8e3", kiyi: "#6fb0c2",
    kiremit: "#c8553d", turkuaz: "#2f9aa8", asma: "#6a994e", gunes: "#f2b134", murekkep: "#3a2e26"
  };
  const TUR = {
    gecekondu: { ad: "Gecekondu mahallesi", renk: RENK.kiremit, koyu: "#8f3524" },
    planli: { ad: "Planlı / kooperatif konut", renk: RENK.turkuaz, koyu: "#1d6871" },
    koy: { ad: "Köy dokusu", renk: RENK.asma, koyu: "#44682f" }
  };

  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    let a = hash(String(seed)) || 1;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function inRing(pt, ring) {
    let ins = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  function bbox(ring) {
    let a = [Infinity, Infinity, -Infinity, -Infinity];
    ring.forEach(([x, y]) => { a[0] = Math.min(a[0], x); a[1] = Math.min(a[1], y); a[2] = Math.max(a[2], x); a[3] = Math.max(a[3], y); });
    return a;
  }
  function placeInRegion(feature, seed) {
    const ring = feature.geometry.coordinates[0];
    const b = bbox(ring), r = rng(seed);
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    for (let i = 0; i < 80; i++) {
      const x = cx + (r() - 0.5) * (b[2] - b[0]) * 0.8, y = cy + (r() - 0.5) * (b[3] - b[1]) * 0.8;
      if (inRing([x, y], ring)) return [x, y];
    }
    return [feature.properties.lng, feature.properties.lat];
  }

  /* Kesin konumu olmayan iğneleri mahalle içine, birbirini olabildiğince örtmeyecek biçimde yerleştirir.
     Aynı veriyle her zaman aynı sonucu verir (duvar ve tablet aynı noktaları görür). */
  function yerlesim(stories, regions) {
    const out = {}, byReg = {};
    stories.forEach((s) => {
      if (s.lat != null && s.lng != null) out[s.id] = { ll: [s.lng, s.lat], sabit: true };
      if (regions.byId[s.bolge_id]) (byReg[s.bolge_id] = byReg[s.bolge_id] || []).push(s);
    });
    Object.entries(byReg).forEach(([rid, list]) => {
      const f = regions.byId[rid], ring = f.geometry.coordinates[0];
      const lat0 = f.properties.lat, lng0 = f.properties.lng;
      const mlat = 111320, mlng = 111320 * Math.cos((lat0 * Math.PI) / 180);
      const b = bbox(ring), cx = ((b[0] + b[2]) / 2 - lng0) * mlng, cy = ((b[1] + b[3]) / 2 - lat0) * mlat;
      list.sort((a, b) => (a.id < b.id ? -1 : 1));
      const P = list.map((s) => {
        const ll = out[s.id] ? out[s.id].ll : placeInRegion(f, s.id);
        return { id: s.id, x: (ll[0] - lng0) * mlng, y: (ll[1] - lat0) * mlat, sabit: !!out[s.id] };
      });
      const W = IGNE_M.w, H = IGNE_M.h;
      for (let it = 0; it < 90; it++) {
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
          const pi = P[i], pj = P[j];
          const nx = (pj.x - pi.x) / W, ny = (pj.y - pi.y) / H, d = Math.hypot(nx, ny);
          if (d >= 1) continue;
          const ux = d < 1e-6 ? 1 : nx / d, uy = d < 1e-6 ? 0 : ny / d, k = (1 - d) / 2;
          const mx = ux * k * W, my = uy * k * H;
          if (!pi.sabit && !pj.sabit) { pi.x -= mx; pi.y -= my; pj.x += mx; pj.y += my; }
          else if (!pi.sabit) { pi.x -= 2 * mx; pi.y -= 2 * my; }
          else if (!pj.sabit) { pj.x += 2 * mx; pj.y += 2 * my; }
        }
        P.forEach((p) => {
          if (p.sabit) return;
          if (!inRing([lng0 + p.x / mlng, lat0 + p.y / mlat], ring)) { p.x += (cx - p.x) * 0.07; p.y += (cy - p.y) * 0.07; }
        });
      }
      P.forEach((p) => { if (!p.sabit) out[p.id] = { ll: [lng0 + p.x / mlng, lat0 + p.y / mlat], sabit: false }; });
    });
    return out;
  }

  async function getJSON(url) {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error(url + " " + r.status);
    return r.json();
  }

  let _regions = null;
  async function loadRegions() {
    if (!_regions) {
      _regions = await getJSON("data/bolgeler.geojson");
      _regions.byId = {};
      _regions.features.forEach((f) => (_regions.byId[f.properties.id] = f));
    }
    return _regions;
  }

  /* ---------- Altlık ---------- */
  const GRI = { kara: "#e6e6e4", deniz: "#c4c8ca", kiyi: "#8e9294", bina: "#d4d4d2", yesil: "#dadad8", tarama: "#55595c" };
  function offlineStyle(kara, gri) {
    if (gri) return {
      version: 8, sources: { kara: { type: "geojson", data: kara } },
      layers: [
        { id: "deniz", type: "background", paint: { "background-color": GRI.deniz } },
        { id: "kara", type: "fill", source: "kara", paint: { "fill-color": GRI.kara } },
        { id: "kara-kiyi", type: "line", source: "kara", paint: { "line-color": GRI.kiyi, "line-width": 1.2 } }
      ]
    };
    return {
      version: 8,
      sources: { kara: { type: "geojson", data: kara } },
      layers: [
        { id: "deniz", type: "background", paint: { "background-color": RENK.deniz } },
        { id: "kara-golge", type: "line", source: "kara", paint: { "line-color": RENK.kiyi, "line-width": 7, "line-opacity": 0.25, "line-blur": 4 } },
        { id: "kara", type: "fill", source: "kara", paint: { "fill-color": RENK.kagit } },
        { id: "kara-kiyi", type: "line", source: "kara", paint: { "line-color": RENK.kiyi, "line-width": 1.4 } }
      ]
    };
  }
  function griyeBoya(style) {
    style.layers.forEach((l) => {
      const id = l.id.toLowerCase(), p = (l.paint = l.paint || {});
      if (l.type === "symbol") { l.layout = Object.assign(l.layout || {}, { visibility: "none" }); return; }
      if (l.type === "background") p["background-color"] = GRI.kara;
      else if (l.type === "fill" && /water|ocean|sea/.test(id)) { p["fill-color"] = GRI.deniz; delete p["fill-pattern"]; }
      else if (l.type === "line" && /waterway|river/.test(id)) p["line-color"] = GRI.deniz;
      else if (l.type === "fill" && /building/.test(id)) { p["fill-color"] = GRI.bina; p["fill-outline-color"] = "#c6c6c4"; }
      else if (l.type === "fill") { p["fill-color"] = GRI.yesil; p["fill-opacity"] = 0.6; }
      else if (l.type === "line" && /boundary|admin/.test(id)) l.layout = Object.assign(l.layout || {}, { visibility: "none" });
    });
    return style;
  }
  function recolor(style, etiketsiz) {
    style.layers.forEach((l) => {
      const id = l.id.toLowerCase(), p = (l.paint = l.paint || {});
      if (l.type === "background") p["background-color"] = RENK.kagit;
      else if (l.type === "fill" && /water|ocean|sea/.test(id)) { p["fill-color"] = RENK.deniz; delete p["fill-pattern"]; }
      else if (l.type === "line" && /waterway|river/.test(id)) p["line-color"] = RENK.deniz;
      else if (l.type === "fill" && /park|wood|forest|grass|landcover|green|cemetery/.test(id)) { p["fill-color"] = "#dfe6c2"; p["fill-opacity"] = 0.7; }
      else if (l.type === "fill" && /building/.test(id)) { p["fill-color"] = "#ebdfc6"; p["fill-outline-color"] = "#dccdae"; }
      else if (l.type === "fill" && /landuse|residential|industrial/.test(id)) { p["fill-color"] = "#efe4cd"; p["fill-opacity"] = 0.6; }
      if (l.type === "symbol") {
        l.layout = l.layout || {};
        if (etiketsiz || /poi|housenum/.test(id)) l.layout.visibility = "none";
        else { p["text-color"] = "#7a6652"; p["text-halo-color"] = RENK.kagit; p["text-halo-width"] = 1.4; }
      }
    });
    return style;
  }
  function cartoStyle() {
    return {
      version: 8,
      sources: { carto: { type: "raster", tileSize: 256, maxzoom: 20, attribution: "© OpenStreetMap katkıcıları © CARTO",
        tiles: ["a", "b", "c", "d"].map((s) => `https://${s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}@2x.png`) } },
      layers: [
        { id: "zemin", type: "background", paint: { "background-color": RENK.kagit } },
        { id: "carto", type: "raster", source: "carto", paint: { "raster-saturation": -0.25, "raster-opacity": 0.92 } }
      ]
    };
  }
  async function mapStyle(opts) {
    opts = opts || {};
    const kara = () => getJSON("data/kara.geojson").then((k) => offlineStyle(k, opts.gri));
    const B = C.BASEMAP;
    if (B === "offline" || opts.sema) return kara();
    if (opts.gri) {
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
        const r = await fetch("https://tiles.openfreemap.org/styles/positron", { signal: ctl.signal });
        clearTimeout(t); if (!r.ok) throw 0;
        return griyeBoya(await r.json());
      } catch (e) { return kara(); }
    }
    if (B === "carto-etiketsiz") return cartoStyle();
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch("https://tiles.openfreemap.org/styles/positron", { signal: ctl.signal });
      clearTimeout(t);
      if (!r.ok) throw 0;
      return recolor(await r.json(), B === "openfreemap-etiketsiz");
    } catch (e) {
      return kara();
    }
  }

  function hatch(color, alpha, aci) {
    const s = 12, cv = document.createElement("canvas");
    cv.width = cv.height = s;
    const g = cv.getContext("2d");
    g.strokeStyle = color; g.globalAlpha = alpha; g.lineWidth = 2.2; g.lineCap = "round";
    g.beginPath();
    if (aci === "yatay") { g.lineCap = "butt"; g.moveTo(0, s / 2); g.lineTo(s, s / 2); }
    else if (aci === "ters") { g.moveTo(-2, -2); g.lineTo(s + 2, s + 2); g.moveTo(s - 2, -2); g.lineTo(s + 2, 2); g.moveTo(-2, s - 2); g.lineTo(2, s + 2); }
    else { g.moveTo(-2, s + 2); g.lineTo(s + 2, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(s - 2, s + 2); g.lineTo(s + 2, s - 2); }
    g.stroke();
    return { width: s, height: s, data: g.getImageData(0, 0, s, s).data };
  }
  function addRegionLayers(map, regions, opts) {
    opts = opts || {};
    // Gri kumanda görünümünde türler renkle değil tarama yönüyle ayrılır
    const ACI = { gecekondu: "", planli: "ters", koy: "yatay" };
    Object.entries(TUR).forEach(([k, v]) => { if (!map.hasImage("tara-" + k)) map.addImage("tara-" + k, opts.gri ? hatch(GRI.tarama, 0.7, ACI[k]) : hatch(v.renk, 0.55)); });
    map.addSource("bolgeler", { type: "geojson", data: regions, promoteId: "id" });
    const renk = opts.gri ? "#4a4e51" : ["match", ["get", "tur"], "planli", TUR.planli.renk, "koy", TUR.koy.renk, TUR.gecekondu.renk];
    map.addLayer({ id: "bolge-zemin", type: "fill", source: "bolgeler", paint: { "fill-color": renk, "fill-opacity": ["case", ["boolean", ["feature-state", "secili"], false], 0.26, 0.1] } });
    map.addLayer({ id: "bolge-tarama", type: "fill", source: "bolgeler", paint: { "fill-pattern": ["match", ["get", "tur"], "planli", "tara-planli", "koy", "tara-koy", "tara-gecekondu"], "fill-opacity": opts.taramaOpak || 0.8 } });
    map.addLayer({ id: "bolge-cizgi", type: "line", source: "bolgeler", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": renk, "line-width": ["case", ["boolean", ["feature-state", "secili"], false], 3.2, 1.8], "line-dasharray": [2.2, 1.6] } });
  }

  /* ---------- Duvar ↔ tablet ↔ form iletişim kanalı ----------
     Aynı tarayıcı: BroadcastChannel · önizleme sayfası: üst pencere aracılığıyla · farklı cihazlar: MQTT */
  const BEN = uid();
  const goruldu = new Set();
  const BROKERLAR = [].concat(C.KUMANDA_BROKER || []).filter(Boolean);
  let istemciler = [], mqHazir = null;
  // Listedeki her sunucuya ayrı bağlan; mesaj hepsinden gönderilir, tekrarlar kimlikle elenir
  function mqttBaglan() {
    if (mqHazir) return mqHazir;
    mqHazir = new Promise((res) => {
      if (!BROKERLAR.length) return res([]);
      const go = () => {
        istemciler = BROKERLAR.map((url, i) => {
          try {
            const c = window.mqtt.connect(url, { clientId: "gh-" + BEN + "-" + i, username: C.KUMANDA_KULLANICI || undefined, password: C.KUMANDA_SIFRE || undefined, reconnectPeriod: 4000, connectTimeout: 8000, clean: true });
            c.on("error", () => {});
            c.on("connect", () => c.subscribe(C.KUMANDA_ODA + "/#"));
            return c;
          } catch (e) { return null; }
        }).filter(Boolean);
        res(istemciler);
      };
      if (window.mqtt) return go();
      const sc = document.createElement("script");
      sc.src = "lib/mqtt.min.js"; sc.onload = go; sc.onerror = () => res([]);
      document.head.appendChild(sc);
    });
    return mqHazir;
  }
  const baglantiSayisi = () => istemciler.filter((c) => c.connected).length;
  function kanal(ad) {
    const dinleyiciler = [];
    const teslim = (m) => {
      if (!m || m.k !== ad || m.from === BEN || goruldu.has(m.id)) return;
      goruldu.add(m.id); if (goruldu.size > 500) goruldu.clear();
      dinleyiciler.forEach((fn) => fn(m.d, m));
    };
    let bc = null;
    try { bc = new BroadcastChannel("gh-" + ad); bc.onmessage = (e) => teslim(e.data); } catch (e) {}
    window.addEventListener("message", (e) => { if (e.data && e.data.type === "gh-kanal") teslim(e.data.m); });
    const uzak = ["kumanda", "duvar"].includes(ad);
    if (uzak) mqttBaglan().then((list) => list.forEach((c) => c.on("message", (topic, buf) => {
      if (topic !== C.KUMANDA_ODA + "/" + ad) return;
      try { teslim(JSON.parse(buf.toString())); } catch (e) {}
    })));
    return {
      gonder(d) {
        const m = { k: ad, id: uid(), from: BEN, d };
        try { bc && bc.postMessage(m); } catch (e) {}
        try { if (window.parent !== window) window.parent.postMessage({ type: "gh-kanal", m }, "*"); } catch (e) {}
        if (uzak) istemciler.forEach((c) => { if (c.connected) { try { c.publish(C.KUMANDA_ODA + "/" + ad, JSON.stringify(m)); } catch (e) {} } });
      },
      dinle(fn) { dinleyiciler.push(fn); }
    };
  }
  // Farklı genişlikteki ekranlarda aynı coğrafi genişliği göstermek için yakınlaştırmayı normalleştir
  const znOf = (z, w) => z - Math.log2(w / 1000);
  const zOf = (zn, w) => zn + Math.log2(w / 1000);

  /* ---------- Veri ---------- */
  function demoLocal() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch (e) { return []; }
  }
  async function fetchStories() {
    if (!DEMO) {
      const j = await getJSON(C.API_URL + (C.API_URL.includes("?") ? "&" : "?") + "t=" + Date.now());
      return (j.items || []).map(norm);
    }
    const ornek = await getJSON("data/ornek-hikayeler.json");
    const now = Date.now();
    const base = ornek.map((o) => Object.assign({ ornek: true, zaman: new Date(now - (o.dk || 0) * 60000).toISOString() }, o));
    return base.concat(demoLocal()).map(norm);
  }
  function norm(o) {
    const lat = parseFloat(o.lat), lng = parseFloat(o.lng);
    return {
      id: String(o.id), zaman: o.zaman || new Date().toISOString(), bolge_id: o.bolge_id || "", bolge_ad: o.bolge_ad || "",
      lat: isFinite(lat) ? lat : null, lng: isFinite(lng) ? lng : null,
      isim: o.isim || "", donem: o.donem || "", hikaye: o.hikaye || "", foto: o.foto || o.foto_url || "",
      kaynak: o.kaynak || "", ornek: !!o.ornek
    };
  }
  const hikayeKanali = kanal("hikaye");
  async function submit(payload) {
    if (!DEMO) {
      const r = await fetch(C.API_URL, { method: "POST", body: JSON.stringify(payload) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.hata || "Kaydedilemedi");
      return j;
    }
    const item = Object.assign({}, payload, { id: "demo-" + Date.now().toString(36), zaman: new Date().toISOString(), foto: payload.foto_data || "" });
    delete item.foto_data; delete item.site;
    try { const a = demoLocal(); a.push(item); localStorage.setItem(LS_KEY, JSON.stringify(a)); } catch (e) {}
    hikayeKanali.gonder(item);
    return { ok: true, id: item.id, onay: true, demo: true };
  }
  function listen(fn) { hikayeKanali.dinle((d) => fn(norm(d))); }

  function setImg(img, src) {
    img.onerror = null;
    if (!src) return;
    if (/^(data:|blob:|https?:)/.test(src)) { img.src = src; return; }
    img.onerror = () => { img.onerror = null; fetch(src).then((r) => r.blob()).then((b) => (img.src = URL.createObjectURL(b))).catch(() => {}); };
    img.src = src;
  }

  function ago(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "az önce";
    if (s < 3600) return Math.floor(s / 60) + " dk önce";
    if (s < 86400) return Math.floor(s / 3600) + " sa önce";
    return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  }

  window.GH = { C, DEMO, ZREF, RENK, TUR, GRI, baglantiSayisi, BROKERLAR, $, esc, hash, rng, inRing, bbox, placeInRegion, yerlesim, loadRegions, mapStyle, addRegionLayers, kanal, znOf, zOf, fetchStories, submit, listen, setImg, ago };
})();
