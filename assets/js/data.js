/* ===========================================================
   CompáraMarcas — Capa de datos compartida (con adaptador)
   -----------------------------------------------------------
   Dos modos (definidos por config.js → SHEETS_API_URL):
     • DEMO   → estado en localStorage del navegador.
     • SHEETS → lee/escribe en un Google Sheet vía Apps Script
                (la "Excel de base" que pidió el cliente).

   En ambos modos los getters son SÍNCRONOS: se trabaja sobre el
   estado en memoria. Las mutaciones actualizan memoria al instante
   (optimista) y persisten en segundo plano (localStorage o Sheet).

   Llamar `await DB.init()` una vez antes de renderizar.
   Moneda base: peso (ARS). Guaraní (PYG) = peso * tipoCambio.
   =========================================================== */
(function (global) {
  const KEY = "comparamarcas:v1";
  const PLAN_KEY = "cm:userPlan"; // preferencia de vista del usuario (local siempre)

  const CATEGORIES = ["Tecnología", "Hogar", "Moda", "Belleza", "Deportes", "Electrodomésticos"];

  const MERCHANTS = [
    { id: "m1", name: "ElectroMax",   city: "Asunción",        plan: "Pro",    active: true,  color: "#6d5efc", lat: 62, lng: 40 },
    { id: "m2", name: "TecnoSur",     city: "Ciudad del Este", plan: "Básico", active: true,  color: "#22b8a8", lat: 30, lng: 70 },
    { id: "m3", name: "MegaHogar",    city: "Encarnación",     plan: "Pro",    active: true,  color: "#e0707a", lat: 75, lng: 25 },
    { id: "m4", name: "DigitalShop",  city: "Luque",           plan: "Básico", active: false, color: "#f5a14b", lat: 45, lng: 55 },
  ];

  const PRODUCTS = [
    { id: "p1",  name: "Sony WH-1000XM5",    brand: "Sony",       cat: "Tecnología", sub: "Auriculares", sku: "SNY-XM5",   color: "#6d5efc", letter: "S", rating: 4.7, reviews: 1240, priceArs: 298000, oldArs: 399000, stock: "ok",  stores: 5, updated: "Hoy 09:14",  best: true,  merchantId: "m1" },
    { id: "p2",  name: "Bose QC Ultra",      brand: "Bose",       cat: "Tecnología", sub: "Auriculares", sku: "BSE-QCU",   color: "#22b8a8", letter: "B", rating: 4.6, reviews: 980,  priceArs: 329000, oldArs: 329000, stock: "ok",  stores: 8, updated: "Hoy 09:02",  best: false, merchantId: "m1" },
    { id: "p3",  name: "JBL Tour One M2",    brand: "JBL",        cat: "Tecnología", sub: "Auriculares", sku: "JBL-T1M2",  color: "#f5a14b", letter: "J", rating: 4.4, reviews: 640,  priceArs: 189000, oldArs: 179000, stock: "low", stores: 6, updated: "Hoy 08:47",  best: false, merchantId: "m1" },
    { id: "p4",  name: "Anker Soundcore",    brand: "Anker",      cat: "Tecnología", sub: "Auriculares", sku: "ANK-SC",    color: "#8b5cff", letter: "A", rating: 4.3, reviews: 1440, priceArs: 79000,  oldArs: 99000,  stock: "ok",  stores: 9, updated: "Ayer 18:30", best: false, merchantId: "m1" },
    { id: "p5",  name: "Sennheiser M4",      brand: "Sennheiser", cat: "Tecnología", sub: "Auriculares", sku: "SEN-M4",    color: "#e0707a", letter: "S", rating: 4.5, reviews: 530,  priceArs: 279000, oldArs: 349000, stock: "ok",  stores: 4, updated: "Hoy 07:55",  best: false, merchantId: "m1" },
    { id: "p6",  name: "Marshall Major V",   brand: "Marshall",   cat: "Tecnología", sub: "Auriculares", sku: "MAR-MJ5",   color: "#35d9a3", letter: "M", rating: 4.6, reviews: 410,  priceArs: 149000, oldArs: 179000, stock: "ok",  stores: 7, updated: "Hoy 08:20",  best: false, merchantId: "m1" },
    { id: "p7",  name: "Apple Watch S9",     brand: "Apple",      cat: "Tecnología", sub: "Wearables",   sku: "APL-W9",    color: "#5aa9ff", letter: "A", rating: 4.8, reviews: 2100, priceArs: 399000, oldArs: 429000, stock: "ok",  stores: 6, updated: "Ayer 18:30", best: false, merchantId: "m1" },
    { id: "p8",  name: "Samsung Galaxy S24", brand: "Samsung",    cat: "Tecnología", sub: "Móviles",     sku: "SAM-S24",   color: "#22b8a8", letter: "S", rating: 4.7, reviews: 1890, priceArs: 749000, oldArs: 799000, stock: "low", stores: 5, updated: "Ayer 12:10", best: false, merchantId: "m1" },
    { id: "p9",  name: "Dell XPS 13",        brand: "Dell",       cat: "Tecnología", sub: "Laptops",     sku: "DLL-XPS13", color: "#6d5efc", letter: "D", rating: 4.5, reviews: 760,  priceArs: 1099000, oldArs: 1149000, stock: "ok", stores: 4, updated: "Hace 2 días", best: false, merchantId: "m1" },
    { id: "p10", name: "Cafetera Oster X",   brand: "Oster",      cat: "Hogar",      sub: "Cocina",      sku: "OST-CFX",   color: "#f5a14b", letter: "O", rating: 4.2, reviews: 320,  priceArs: 159000, oldArs: 189000, stock: "ok",  stores: 6, updated: "Hoy 09:40",  best: false, merchantId: "m1" },
    { id: "p11", name: "Nike Air Zoom",      brand: "Nike",       cat: "Deportes",   sub: "Calzado",     sku: "NIK-AZ",    color: "#35d9a3", letter: "N", rating: 4.6, reviews: 890,  priceArs: 219000, oldArs: 259000, stock: "ok",  stores: 8, updated: "Hoy 10:05",  best: false, merchantId: "m1" },
    { id: "p12", name: "Heladera Mabe 360",  brand: "Mabe",       cat: "Electrodomésticos", sub: "Línea blanca", sku: "MAB-360", color: "#5aa9ff", letter: "M", rating: 4.1, reviews: 210, priceArs: 2890000, oldArs: 3090000, stock: "out", stores: 3, updated: "Ayer 09:00", best: false, merchantId: "m1" },
  ];

  const DEFAULT = {
    exchangeRate: 5.4,
    exchangeDate: "2026-06-20",
    categories: CATEGORIES,
    merchants: MERCHANTS,
    products: PRODUCTS,
    activeMerchantId: "m1",
    userPlan: "premium",
  };

  let state = structuredClone(DEFAULT);
  let mode = "local"; // 'local' | 'sheets'

  // ---------- persistencia local ----------
  function loadLocal() {
    try {
      const raw = global.localStorage.getItem(KEY);
      if (!raw) return structuredClone(DEFAULT);
      return Object.assign(structuredClone(DEFAULT), JSON.parse(raw));
    } catch (e) { return structuredClone(DEFAULT); }
  }
  function saveLocal() {
    try { global.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  // ---------- persistencia Sheets (Apps Script) ----------
  function apiUrl() { return (global.CM_CONFIG && global.CM_CONFIG.SHEETS_API_URL) || ""; }
  function post(change) {
    // text/plain → "simple request": evita el preflight CORS que Apps Script no maneja
    return fetch(apiUrl(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(change),
    }).catch(e => console.warn("CompáraMarcas: fallo al guardar en Sheets:", e));
  }

  // toda mutación pasa por aquí
  function touch(change) {
    if (mode === "sheets") return post(change);
    saveLocal();
    return Promise.resolve();
  }

  // ---------- API pública ----------
  const DB = {
    get mode() { return mode; },
    get categories() { return state.categories; },
    get merchants() { return state.merchants; },
    get products() { return state.products; },
    get rate() { return state.exchangeRate; },
    get rateDate() { return state.exchangeDate; },
    get userPlan() { return state.userPlan; },
    get activeMerchant() { return state.merchants.find(m => m.id === state.activeMerchantId) || state.merchants[0]; },

    async init() {
      // preferencia de vista (siempre local, no es dato de la hoja)
      try { const up = global.localStorage.getItem(PLAN_KEY); if (up) DEFAULT.userPlan = up; } catch (e) {}

      const url = apiUrl();
      if (url) {
        try {
          const res = await fetch(url, { method: "GET" });
          const data = await res.json();
          if (data && Array.isArray(data.products)) {
            state = structuredClone(DEFAULT);
            state.products = data.products;
            if (Array.isArray(data.merchants) && data.merchants.length) state.merchants = data.merchants;
            if (data.config) {
              if (data.config.exchangeRate != null) state.exchangeRate = Number(data.config.exchangeRate);
              if (data.config.exchangeDate) state.exchangeDate = data.config.exchangeDate;
            }
            try { const up = global.localStorage.getItem(PLAN_KEY); if (up) state.userPlan = up; } catch (e) {}
            mode = "sheets";
            return DB;
          }
          console.warn("CompáraMarcas: respuesta de Sheets inválida, usando modo demo.");
        } catch (e) {
          console.warn("CompáraMarcas: no se pudo leer la hoja, usando modo demo:", e);
        }
      }
      state = loadLocal();
      try { const up = global.localStorage.getItem(PLAN_KEY); if (up) state.userPlan = up; } catch (e) {}
      mode = "local";
      return DB;
    },

    setRate(r, date) {
      state.exchangeRate = Number(r);
      if (date) state.exchangeDate = date;
      touch({ action: "setRate", rate: Number(r), date: state.exchangeDate });
    },
    setUserPlan(p) {
      state.userPlan = p;
      try { global.localStorage.setItem(PLAN_KEY, p); } catch (e) {}
    },
    setMerchantActive(id, active) {
      const m = state.merchants.find(x => x.id === id);
      if (!m) return;
      m.active = active;
      touch({ action: "setMerchantActive", id, active });
    },

    updatePrice(id, priceArs) {
      const p = state.products.find(x => x.id === id);
      if (!p) return;
      p.oldArs = p.priceArs;
      p.priceArs = Number(priceArs);
      p.updated = "Ahora";
      touch({ action: "updatePrice", id, priceArs: Number(priceArs) });
    },
    // actualización en lote → una sola escritura
    batchUpdate(updates) {
      updates.forEach(u => {
        const p = state.products.find(x => x.id === u.id);
        if (!p) return;
        p.oldArs = p.priceArs;
        p.priceArs = Number(u.priceArs);
        p.updated = "Ahora";
      });
      touch({ action: "batchUpdate", updates: updates.map(u => ({ id: u.id, priceArs: Number(u.priceArs) })) });
    },
    addProduct(prod) {
      const id = "p_" + Math.floor(performance.now()) + "_" + state.products.length;
      const full = Object.assign({
        id, color: "#6d5efc", letter: (prod.name || "?")[0].toUpperCase(),
        rating: 0, reviews: 0, stores: 1, best: false, oldArs: prod.priceArs,
        updated: "Ahora", merchantId: state.activeMerchantId,
      }, prod);
      state.products.push(full);
      touch({ action: "addProduct", product: full });
      return id;
    },
    removeProduct(id) {
      state.products = state.products.filter(p => p.id !== id);
      touch({ action: "removeProduct", id });
    },
    reset() {
      state = structuredClone(DEFAULT);
      saveLocal();
    },

    // ---------- helpers de moneda ----------
    toGs(ars) { return Math.round(ars * state.exchangeRate); },
    fmtArs(n) { return "$" + Math.round(n).toLocaleString("es-AR"); },
    fmtGs(n) { return "₲" + Math.round(n).toLocaleString("es-PY"); },
    pctChange(now, old) { return (!old || old === now) ? 0 : ((now - old) / old) * 100; },
  };

  global.DB = DB;
})(window);
