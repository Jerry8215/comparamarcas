/* ===========================================================
   CompáraMarcas — Backend (Google Apps Script / Google Sheets)
   La hoja de cálculo es la "Excel de base":
     • Pestaña "Productos"  → catálogo y precios
     • Pestaña "Comercios"  → tiendas y estado de suscripción
     • Pestaña "Config"     → tipo de cambio del día (clave/valor)

   PUESTA EN MARCHA (ver SHEET-SETUP.md):
     1) En tu Google Sheet: Extensiones → Apps Script.
     2) Pega este archivo. Guarda.
     3) Ejecuta la función  setup()  una vez (autoriza permisos).
     4) Implementar → Nueva implementación → App web
        · Ejecutar como: Yo
        · Quién tiene acceso: Cualquier persona
        Copia la URL y pégala en assets/js/config.js
   =========================================================== */

var SHEET_ID = ""; // opcional: ID de la hoja; vacío = hoja contenedora

function ssx() {
  return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

/* ---------- Endpoints HTTP ---------- */
function doGet(e) {
  return json({
    products: readSheet("Productos"),
    merchants: readSheet("Comercios"),
    config: readConfig(),
  });
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); }
  catch (err) { return json({ ok: false, error: "JSON inválido" }); }

  try {
    switch (body.action) {
      case "login":            return json(login(body.email, body.passHash));
      case "register":         return json(register(body));
      case "updatePrice":      updatePrice(body.id, body.priceArs); break;
      case "batchUpdate":      (body.updates || []).forEach(function (u) { updatePrice(u.id, u.priceArs); }); break;
      case "addProduct":       addProduct(body.product); break;
      case "removeProduct":    removeProduct(body.id); break;
      case "setRate":          setConfig("exchangeRate", body.rate); setConfig("exchangeDate", body.date); break;
      case "setMerchantActive": setMerchantActive(body.id, body.active); break;
      default: return json({ ok: false, error: "acción desconocida: " + body.action });
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

/* ---------- Autenticación ---------- */
function safeUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, merchantId: u.merchantId || null, plan: u.plan || null };
}

function login(email, passHash) {
  email = String(email || "").trim().toLowerCase();
  var users = readSheet("Usuarios");
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].email).toLowerCase() === email) {
      if (String(users[i].passHash) !== String(passHash)) return { ok: false, error: "Correo o contraseña incorrectos" };
      if (users[i].active === false) return { ok: false, error: "La cuenta está suspendida" };
      return { ok: true, user: safeUser(users[i]) };
    }
  }
  return { ok: false, error: "Correo o contraseña incorrectos" };
}

function register(b) {
  var email = String(b.email || "").trim().toLowerCase();
  if (!email || !b.passHash) return { ok: false, error: "Datos incompletos" };
  var sh = ssx().getSheetByName("Usuarios");
  var users = readSheet("Usuarios");
  for (var i = 0; i < users.length; i++)
    if (String(users[i].email).toLowerCase() === email) return { ok: false, error: "Ese correo ya está registrado" };

  var role = b.role || "user";
  var merchantId = null;
  if (role === "merchant") {
    merchantId = "m_" + new Date().getTime();
    var msh = ssx().getSheetByName("Comercios");
    var mhead = msh.getRange(1, 1, 1, msh.getLastColumn()).getValues()[0];
    var mrow = { id: merchantId, name: b.name || "Nuevo comercio", city: b.city || "—",
                 plan: "Básico", active: true, color: "#6d5efc", lat: 50, lng: 50 };
    msh.appendRow(mhead.map(function (k) { return mrow[k] != null ? mrow[k] : ""; }));
  }
  var user = { id: "u_" + new Date().getTime(), name: b.name || email.split("@")[0], email: email,
               passHash: b.passHash, role: role, merchantId: merchantId,
               plan: role === "user" ? "free" : "", active: true };
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(head.map(function (k) { return user[k] != null ? user[k] : ""; }));
  return { ok: true, user: safeUser(user) };
}

/* ---------- Lectura ---------- */
var NUM = { priceArs: 1, oldArs: 1, rating: 1, reviews: 1, stores: 1, lat: 1, lng: 1 };
var BOOL = { best: 1, active: 1 };

function readSheet(name) {
  var sh = ssx().getSheetByName(name);
  if (!sh) return [];
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  var head = values[0];
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (row.join("") === "") continue;
    var obj = {};
    for (var c = 0; c < head.length; c++) {
      var key = head[c];
      if (!key) continue;
      var v = row[c];
      if (NUM[key]) v = Number(v) || 0;
      else if (BOOL[key]) v = (v === true || String(v).toUpperCase() === "TRUE" || v === 1);
      obj[key] = v;
    }
    out.push(obj);
  }
  return out;
}

function readConfig() {
  var sh = ssx().getSheetByName("Config");
  if (!sh) return {};
  var values = sh.getDataRange().getValues();
  var cfg = {};
  for (var r = 1; r < values.length; r++) {
    if (values[r][0]) cfg[values[r][0]] = values[r][1];
  }
  return cfg;
}

/* ---------- Escritura ---------- */
function colIndex(sh, key) {
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  return head.indexOf(key) + 1; // 1-based, 0 si no existe
}
function findRowById(sh, id) {
  var idCol = colIndex(sh, "id");
  var ids = sh.getRange(2, idCol, Math.max(0, sh.getLastRow() - 1), 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

function updatePrice(id, priceArs) {
  var sh = ssx().getSheetByName("Productos");
  var row = findRowById(sh, id);
  if (!row) return;
  var priceCol = colIndex(sh, "priceArs");
  var oldCol = colIndex(sh, "oldArs");
  var updCol = colIndex(sh, "updated");
  var prev = sh.getRange(row, priceCol).getValue();
  if (oldCol) sh.getRange(row, oldCol).setValue(prev);
  sh.getRange(row, priceCol).setValue(Number(priceArs));
  if (updCol) sh.getRange(row, updCol).setValue(stamp());
}

function addProduct(p) {
  var sh = ssx().getSheetByName("Productos");
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var row = head.map(function (k) { return p[k] != null ? p[k] : ""; });
  sh.appendRow(row);
}

function removeProduct(id) {
  var sh = ssx().getSheetByName("Productos");
  var row = findRowById(sh, id);
  if (row) sh.deleteRow(row);
}

function setMerchantActive(id, active) {
  var sh = ssx().getSheetByName("Comercios");
  var row = findRowById(sh, id);
  if (!row) return;
  sh.getRange(row, colIndex(sh, "active")).setValue(active === true || active === "true");
}

function setConfig(key, val) {
  var sh = ssx().getSheetByName("Config");
  var values = sh.getDataRange().getValues();
  for (var r = 1; r < values.length; r++) {
    if (values[r][0] === key) { sh.getRange(r + 1, 2).setValue(val); return; }
  }
  sh.appendRow([key, val]);
}

/* ---------- utilidades ---------- */
function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
function stamp() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM HH:mm");
}

/* ===========================================================
   setup() — crea las pestañas y carga datos de ejemplo.
   Ejecutar UNA vez desde el editor de Apps Script.
   =========================================================== */
function setup() {
  var ss = ssx();

  var prodHead = ["id","name","brand","cat","sub","sku","color","letter","rating","reviews","priceArs","oldArs","stock","stores","updated","best","merchantId"];
  var prods = [
    ["p1","Sony WH-1000XM5","Sony","Tecnología","Auriculares","SNY-XM5","#6d5efc","S",4.7,1240,298000,399000,"ok",5,"Hoy 09:14",true,"m1"],
    ["p2","Bose QC Ultra","Bose","Tecnología","Auriculares","BSE-QCU","#22b8a8","B",4.6,980,329000,329000,"ok",8,"Hoy 09:02",false,"m1"],
    ["p3","JBL Tour One M2","JBL","Tecnología","Auriculares","JBL-T1M2","#f5a14b","J",4.4,640,189000,179000,"low",6,"Hoy 08:47",false,"m1"],
    ["p4","Anker Soundcore","Anker","Tecnología","Auriculares","ANK-SC","#8b5cff","A",4.3,1440,79000,99000,"ok",9,"Ayer 18:30",false,"m1"],
    ["p5","Sennheiser M4","Sennheiser","Tecnología","Auriculares","SEN-M4","#e0707a","S",4.5,530,279000,349000,"ok",4,"Hoy 07:55",false,"m1"],
    ["p6","Marshall Major V","Marshall","Tecnología","Auriculares","MAR-MJ5","#35d9a3","M",4.6,410,149000,179000,"ok",7,"Hoy 08:20",false,"m1"],
    ["p7","Apple Watch S9","Apple","Tecnología","Wearables","APL-W9","#5aa9ff","A",4.8,2100,399000,429000,"ok",6,"Ayer 18:30",false,"m1"],
    ["p8","Samsung Galaxy S24","Samsung","Tecnología","Móviles","SAM-S24","#22b8a8","S",4.7,1890,749000,799000,"low",5,"Ayer 12:10",false,"m1"],
    ["p9","Dell XPS 13","Dell","Tecnología","Laptops","DLL-XPS13","#6d5efc","D",4.5,760,1099000,1149000,"ok",4,"Hace 2 días",false,"m1"],
    ["p10","Cafetera Oster X","Oster","Hogar","Cocina","OST-CFX","#f5a14b","O",4.2,320,159000,189000,"ok",6,"Hoy 09:40",false,"m1"],
    ["p11","Nike Air Zoom","Nike","Deportes","Calzado","NIK-AZ","#35d9a3","N",4.6,890,219000,259000,"ok",8,"Hoy 10:05",false,"m1"],
    ["p12","Heladera Mabe 360","Mabe","Electrodomésticos","Línea blanca","MAB-360","#5aa9ff","M",4.1,210,2890000,3090000,"out",3,"Ayer 09:00",false,"m1"]
  ];
  writeTab(ss, "Productos", prodHead, prods);

  var merchHead = ["id","name","city","plan","active","color","lat","lng"];
  var merch = [
    ["m1","ElectroMax","Clorinda","Pro",true,"#6d5efc",-25.2840,-57.7190],
    ["m2","TecnoSur","Asunción","Básico",true,"#22b8a8",-25.2997,-57.6359],
    ["m3","MegaHogar","Lambaré","Pro",true,"#e0707a",-25.3450,-57.6100],
    ["m4","DigitalShop","Luque","Básico",false,"#f5a14b",-25.2667,-57.4869]
  ];
  writeTab(ss, "Comercios", merchHead, merch);

  writeTab(ss, "Config", ["key","value"], [
    ["exchangeRate", 5.4],
    ["exchangeDate", "2026-06-20"]
  ]);

  // Usuarios. passHash = SHA-256 del password. demo123 / admin123.
  var H_DEMO = "d3ad9315b7be5dd53b31a273b3b3aba5defe700808305aa16a3062b76658a791";
  var H_ADMIN = "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9";
  writeTab(ss, "Usuarios", ["id","name","email","passHash","role","merchantId","plan","active"], [
    ["u_admin","Administrador","admin@comparamarcas.com",H_ADMIN,"admin","","",true],
    ["u_m1","ElectroMax","electromax@demo.com",H_DEMO,"merchant","m1","",true],
    ["u_m2","TecnoSur","tecnosur@demo.com",H_DEMO,"merchant","m2","",true],
    ["u_user","Usuario Premium","user@demo.com",H_DEMO,"user","","premium",true],
    ["u_free","Usuario Gratis","gratis@demo.com",H_DEMO,"user","","free",true]
  ]);

  // limpia la hoja "Hoja 1" por defecto si quedó vacía
  var def = ss.getSheetByName("Hoja 1") || ss.getSheetByName("Sheet1");
  if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
}

function writeTab(ss, name, head, rows) {
  var sh = ss.getSheetByName(name);
  if (sh) sh.clear(); else sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold");
  if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows);
  sh.setFrozenRows(1);
}
