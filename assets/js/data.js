/* ===========================================================
   Cazador de Ofertas — Capa de datos compartida (con adaptador)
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

  // lat/lng = coordenadas geográficas reales (frontera Clorinda AR ↔ Asunción PY)
  const MERCHANTS = [
    { id: "m1", name: "ElectroMax",  city: "Clorinda",  plan: "Pro",    active: true,  color: "#6d5efc", lat: -25.2840, lng: -57.7190 },
    { id: "m2", name: "TecnoSur",    city: "Asunción",  plan: "Básico", active: true,  color: "#22b8a8", lat: -25.2997, lng: -57.6359 },
    { id: "m3", name: "MegaHogar",   city: "Lambaré",   plan: "Pro",    active: true,  color: "#e0707a", lat: -25.3450, lng: -57.6100 },
    { id: "m4", name: "DigitalShop", city: "Luque",     plan: "Básico", active: false, color: "#f5a14b", lat: -25.2667, lng: -57.4869 },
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

  // Cuentas. passHash = SHA-256 del password (sin sal). Es seguridad de DEMO:
  // suficiente para multi-cuenta real, NO apto para producción seria sin backend
  // con sal + sesiones firmadas. Contraseña de todas las demo: "demo123" (admin: "admin123").
  const HASH_DEMO = "d3ad9315b7be5dd53b31a273b3b3aba5defe700808305aa16a3062b76658a791";
  const HASH_ADMIN = "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9";
  const ACCOUNTS = [
    { id: "u_admin", name: "Administrador",   email: "admin@cazador.com", passHash: HASH_ADMIN, role: "admin",    merchantId: null, plan: null,      active: true },
    { id: "u_m1",    name: "ElectroMax",       email: "electromax@demo.com",     passHash: HASH_DEMO,  role: "merchant", merchantId: "m1", plan: null,      active: true },
    { id: "u_m2",    name: "TecnoSur",         email: "tecnosur@demo.com",       passHash: HASH_DEMO,  role: "merchant", merchantId: "m2", plan: null,      active: true },
    { id: "u_user",  name: "Usuario Premium",  email: "user@demo.com",           passHash: HASH_DEMO,  role: "user",     merchantId: null, plan: "premium", active: true },
    { id: "u_free",  name: "Usuario Gratis",   email: "gratis@demo.com",         passHash: HASH_DEMO,  role: "user",     merchantId: null, plan: "free",    active: true },
  ];

  const DEFAULT = {
    exchangeRate: 5.4,
    exchangeDate: "2026-06-20",
    categories: CATEGORIES,
    merchants: MERCHANTS,
    products: PRODUCTS,
    accounts: ACCOUNTS,
    activeMerchantId: "m1",
    userPlan: "premium",
  };

  const SESSION_KEY = "cm:session";

  async function sha256(str) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }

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
    }).catch(e => console.warn("Cazador de Ofertas: fallo al guardar en Sheets:", e));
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
    get accounts() { return state.accounts || []; },
    get session() {
      try { return JSON.parse(global.localStorage.getItem(SESSION_KEY)) || null; } catch (e) { return null; }
    },
    get activeMerchant() {
      const s = this.session;
      const id = (s && s.merchantId) || state.activeMerchantId;
      return state.merchants.find(m => m.id === id) || state.merchants[0];
    },

    // ---------- autenticación (demo-grade, ver nota arriba) ----------
    async login(email, password) {
      const passHash = await sha256(password);
      email = (email || "").trim().toLowerCase();
      if (mode === "sheets") {
        try {
          const res = await fetch(apiUrl(), {
            method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({ action: "login", email, passHash }),
          });
          const data = await res.json();
          if (!data.ok) return { ok: false, error: data.error || "Credenciales inválidas" };
          this._setSession(data.user);
          return { ok: true, user: data.user };
        } catch (e) { return { ok: false, error: "No se pudo contactar el servidor" }; }
      }
      const acc = (state.accounts || []).find(a => a.email.toLowerCase() === email);
      if (!acc || acc.passHash !== passHash) return { ok: false, error: "Correo o contraseña incorrectos" };
      if (!acc.active) return { ok: false, error: "La cuenta está suspendida" };
      this._setSession(acc);
      return { ok: true, user: acc };
    },

    async register(data) {
      const email = (data.email || "").trim().toLowerCase();
      const passHash = await sha256(data.password || "");
      const role = data.role || "user";
      if (!email || !data.password) return { ok: false, error: "Completa correo y contraseña" };

      if (mode === "sheets") {
        try {
          const res = await fetch(apiUrl(), {
            method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({ action: "register", name: data.name, email, passHash, role, city: data.city || "" }),
          });
          const out = await res.json();
          if (!out.ok) return { ok: false, error: out.error || "No se pudo registrar" };
          this._setSession(out.user);
          return { ok: true, user: out.user };
        } catch (e) { return { ok: false, error: "No se pudo contactar el servidor" }; }
      }

      if ((state.accounts || []).some(a => a.email.toLowerCase() === email))
        return { ok: false, error: "Ese correo ya está registrado" };

      let merchantId = null;
      if (role === "merchant") {
        merchantId = "m_" + Math.floor(performance.now());
        state.merchants.push({ id: merchantId, name: data.name || "Nuevo comercio", city: data.city || "—",
          plan: "Básico", active: true, color: "#6d5efc", lat: 50, lng: 50 });
      }
      const acc = { id: "u_" + Math.floor(performance.now()), name: data.name || email.split("@")[0],
        email, passHash, role, merchantId, plan: role === "user" ? "free" : null, active: true };
      state.accounts.push(acc);
      saveLocal();
      this._setSession(acc);
      return { ok: true, user: acc };
    },

    _setSession(acc) {
      const sess = { userId: acc.id, name: acc.name, email: acc.email, role: acc.role,
        merchantId: acc.merchantId || null, plan: acc.plan || null };
      try { global.localStorage.setItem(SESSION_KEY, JSON.stringify(sess)); } catch (e) {}
      if (acc.role === "user" && acc.plan) state.userPlan = acc.plan;
    },
    logout() { try { global.localStorage.removeItem(SESSION_KEY); } catch (e) {} },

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
            this._applySessionPlan();
            return DB;
          }
          console.warn("Cazador de Ofertas: respuesta de Sheets inválida, usando modo demo.");
        } catch (e) {
          console.warn("Cazador de Ofertas: no se pudo leer la hoja, usando modo demo:", e);
        }
      }
      state = loadLocal();
      try { const up = global.localStorage.getItem(PLAN_KEY); if (up) state.userPlan = up; } catch (e) {}
      mode = "local";
      this._applySessionPlan();
      return DB;
    },

    _applySessionPlan() {
      const s = this.session;
      if (s && s.role === "user" && s.plan) state.userPlan = s.plan;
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
        updated: "Ahora", merchantId: this.activeMerchant.id,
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

    // comercios que ofrecen un producto, con precio por comercio (más barato primero)
    offersFor(p) {
      const factors = { m1: 1.0, m2: 1.06, m3: 0.97, m4: 1.03 };
      const offers = state.merchants.filter(mm => mm.active).map(mm => ({
        merchant: mm, price: Math.round((p.priceArs * (factors[mm.id] || 1)) / 100) * 100,
      }));
      offers.sort((a, b) => a.price - b.price);
      if (offers.length) offers[0].best = true;
      return offers;
    },

    // ---------- helpers de moneda ----------
    toGs(ars) { return Math.round(ars * state.exchangeRate); },
    fmtArs(n) { return "$" + Math.round(n).toLocaleString("es-AR"); },
    fmtGs(n) { return "₲" + Math.round(n).toLocaleString("es-PY"); },
    pctChange(now, old) { return (!old || old === now) ? 0 : ((now - old) / old) * 100; },
  };

  global.DB = DB;
})(window);
