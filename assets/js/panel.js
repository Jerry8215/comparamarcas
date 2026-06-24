/* Panel del comercio — productos, edición de precios, lote, importación CSV, estadísticas */
(function () { DB.init().then(function () {
  const sess = UI.guard(["merchant", "admin"]);
  if (!sess) return; // redirige a login.html

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const selected = new Set();
  let filterText = "";

  // El admin ve todos los comercios; el comercio ve solo lo suyo.
  const isAdmin = sess.role === "admin";
  const m = DB.activeMerchant;
  $("#mName").textContent = isAdmin ? "Todos los comercios" : m.name;
  $("#mAvatar").textContent = isAdmin ? "A" : m.name[0];
  $("#mAvatar").style.background = isAdmin ? "#6d5efc" : m.color;
  $("#mPlan").textContent = isAdmin ? "● Vista administrador" : "● Plan " + m.plan;

  // un producto es "mío" si soy admin o me pertenece (merchantId)
  const owned = p => isAdmin || p.merchantId === sess.merchantId;
  function myProducts() { return DB.products.filter(owned); }
  function items() {
    return myProducts().filter(p =>
      !filterText || `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(filterText));
  }
  const pendientes = () => myProducts().filter(p => /ayer|días/i.test(p.updated)).length;

  function stockBadge(s) {
    return s === "ok" ? '<span class="badge badge-green">En stock</span>'
      : s === "low" ? '<span class="badge badge-yellow">Poco stock</span>'
      : '<span class="badge badge-red">Agotado</span>';
  }
  function changeCell(p) {
    const pct = DB.pctChange(p.priceArs, p.oldArs);
    if (!p.oldArs || pct === 0) return `<span class="price-old">${DB.fmtArs(p.oldArs)}</span> <span class="chg-flat">— sin cambio</span>`;
    const cls = pct < 0 ? "chg-down" : "chg-up";
    const arrow = pct < 0 ? "▼" : "▲";
    return `<span class="price-old">${DB.fmtArs(p.oldArs)}</span> <span class="${cls}">${arrow} ${Math.abs(pct).toFixed(1)}%</span>`;
  }

  // ---------- TABS ----------
  const TABS = {
    productos: renderProductos,
    precios: renderProductos,   // misma tabla, foco en actualizar
    resumen: renderResumen,
    stats: renderStats,
    fotos: renderFotos,
    perfil: renderPerfil,
    plan: renderPlan,
  };

  function setTab(tab) {
    $$(".side-link[data-tab]").forEach(l => l.classList.toggle("active", l.dataset.tab === tab));
    const titles = {
      productos: ["Mis productos", "Sube las fotos una sola vez · actualiza los precios cada día."],
      precios: ["Actualizar precios", "Edita los precios del día. Los pendientes aparecen resaltados."],
      resumen: ["Resumen", "Vista general de tu comercio en Cazador de Ofertas."],
      stats: ["Estadísticas", "Cómo se comportan tus productos en el comparador."],
      fotos: ["Fotos", "Carga única de imágenes por producto."],
      perfil: ["Perfil del comercio", "Datos visibles para los usuarios y ubicación en el mapa."],
      plan: ["Plan y destacados", "Tu suscripción y opciones para destacar productos."],
    };
    $("#pgTitle").textContent = titles[tab][0];
    $("#pgSub").textContent = titles[tab][1];
    $("#pgActions").style.display = (tab === "productos" || tab === "precios") ? "flex" : "none";
    (TABS[tab] || renderProductos)();
  }

  // ---------- RESUMEN ----------
  function renderResumen() {
    const total = DB.products.length;
    const hoy = total - pendientes();
    $("#tabBody").innerHTML = `
      ${statCards()}
      <div class="warn-banner">
        <span>⚠</span>
        <span class="txt">Tienes <b>${pendientes()} productos</b> sin actualizar precio hoy. Mantén tus precios al día para aparecer mejor posicionado.</span>
        <button class="btn btn-sm" id="goUpd">Actualizar pendientes</button>
      </div>
      <div class="table-wrap" style="padding:18px">
        <h4 style="margin:0 0 6px;font-size:14px">Estado de actualización</h4>
        <p class="muted" style="font-size:13px;margin:0">${hoy}/${total} productos con precio actualizado hoy · tipo de cambio vigente <b class="green">${DB.rate} ₲/$</b> (${DB.rateDate}).</p>
      </div>`;
    $("#goUpd").onclick = () => setTab("precios");
  }

  function statCards() {
    const total = myProducts().length;
    const hoy = total - pendientes();
    const best = myProducts().filter(p => p.best).length;
    return `<div class="stats">
      <div class="stat"><div class="lbl">📦 Productos</div><div class="val">${total}</div><div class="delta up">▲ activos en catálogo</div></div>
      <div class="stat"><div class="lbl">✓ Precios actualizados hoy</div><div class="val">${hoy} / ${total}</div><div class="delta warn">${pendientes()} pendientes</div></div>
      <div class="stat"><div class="lbl">👁 Visitas (7 días)</div><div class="val">8,940</div><div class="delta up">▲ +12.4%</div></div>
      <div class="stat"><div class="lbl">⭐ Productos "mejor precio"</div><div class="val">${best}</div><div class="delta up">▲ +5 vs ayer</div></div>
    </div>`;
  }

  // ---------- PRODUCTOS / PRECIOS (tabla) ----------
  function renderProductos() {
    $("#pendBadge").textContent = pendientes();
    $("#tabBody").innerHTML = `
      ${statCards()}
      <div class="warn-banner" id="warnBanner">
        <span>⚠</span>
        <span class="txt">Tienes <b>${pendientes()} productos</b> sin actualizar precio hoy. Mantén tus precios al día para aparecer mejor posicionado en el comparador.</span>
        <button class="btn btn-sm" id="warnBtn">Actualizar pendientes</button>
      </div>
      <div class="toolbar">
        <div class="search-field"><span class="ic">🔎</span><input id="tSearch" placeholder="Buscar producto, SKU o marca…" value="${filterText}"></div>
        <select class="select" id="tCat"><option value="">Categoría</option></select>
        <select class="select" id="tStock"><option value="">Estado</option><option value="ok">En stock</option><option value="low">Poco stock</option><option value="out">Agotado</option></select>
        <div class="grow"></div>
        <span class="sel-info"><b id="selCount">0</b> seleccionados</span>
        <button class="btn" id="btnBulk" disabled>Cambiar precio en lote</button>
      </div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr>
            <th style="width:36px"><input type="checkbox" class="cb" id="selAll"></th>
            <th style="width:48px">FOTO</th><th>PRODUCTO</th>
            <th>PRECIO ACTUAL</th><th>PRECIO ANTERIOR</th><th>STOCK</th><th>ACTUALIZADO</th>
          </tr></thead>
          <tbody id="rows"></tbody>
        </table>
      </div>`;

    const catSel = $("#tCat");
    DB.categories.forEach(c => catSel.add(new Option(c, c)));

    drawRows();

    $("#tSearch").oninput = e => { filterText = e.target.value.toLowerCase(); drawRows(); };
    $("#tCat").onchange = $("#tStock").onchange = drawRows;
    $("#selAll").onchange = e => {
      items().forEach(p => e.target.checked ? selected.add(p.id) : selected.delete(p.id));
      drawRows();
    };
    $("#btnBulk").onclick = openBulk;
    const wb = $("#warnBtn"); if (wb) wb.onclick = () => UI.toast("Filtrando productos pendientes…") || filterPending();
  }

  function filterPending() {
    filterText = ""; drawRows(true);
  }

  function drawRows(onlyPending) {
    const cat = $("#tCat") ? $("#tCat").value : "";
    const stk = $("#tStock") ? $("#tStock").value : "";
    let list = items().filter(p => (!cat || p.cat === cat) && (!stk || p.stock === stk));
    if (onlyPending) list = list.filter(p => /ayer|días/i.test(p.updated));

    const tb = $("#rows");
    tb.innerHTML = "";
    list.forEach(p => {
      const tr = document.createElement("tr");
      const late = /ayer|días/i.test(p.updated);
      tr.innerHTML = `
        <td><input type="checkbox" class="cb rcb" ${selected.has(p.id) ? "checked" : ""}></td>
        <td><div class="avatar" style="width:34px;height:34px;font-size:13px;background:${p.color}">${p.letter}</div></td>
        <td><div class="cell-prod"><div><div class="nm">${p.name}</div><div class="sku">SKU ${p.sku} · ${p.sub}</div></div></div></td>
        <td><div class="price-cell">
          <input class="price-input" type="number" value="${p.priceArs}" data-id="${p.id}">
          <span class="ok">✓</span>
          <span class="muted" style="font-size:11px">${DB.fmtGs(DB.toGs(p.priceArs))}</span>
        </div></td>
        <td>${changeCell(p)}</td>
        <td>${stockBadge(p.stock)}</td>
        <td class="${late ? "upd-late" : "muted"}" style="font-size:12.5px">${p.updated}</td>`;

      const inp = tr.querySelector(".price-input");
      const ok = tr.querySelector(".ok");
      const gs = tr.querySelector(".price-cell .muted");
      inp.oninput = () => { inp.classList.add("dirty"); gs.textContent = DB.fmtGs(DB.toGs(+inp.value || 0)); };
      const commit = () => {
        if (+inp.value === p.priceArs || !inp.value) { inp.classList.remove("dirty"); return; }
        DB.updatePrice(p.id, +inp.value);
        inp.classList.remove("dirty");
        ok.classList.add("show");
        setTimeout(() => ok.classList.remove("show"), 1400);
        UI.toast(`${p.name}: ${DB.fmtArs(+inp.value)} (${DB.fmtGs(DB.toGs(+inp.value))})`);
        drawRows();
      };
      inp.onblur = commit;
      inp.onkeydown = e => { if (e.key === "Enter") inp.blur(); };

      tr.querySelector(".rcb").onchange = e => {
        e.target.checked ? selected.add(p.id) : selected.delete(p.id);
        updateSel();
      };
      tb.appendChild(tr);
    });
    updateSel();
    $("#pendBadge").textContent = pendientes();
  }

  function updateSel() {
    const n = selected.size;
    if ($("#selCount")) $("#selCount").textContent = n;
    if ($("#btnBulk")) $("#btnBulk").disabled = n === 0;
  }

  // ---------- LOTE ----------
  function openBulk() {
    $("#bulkCount").textContent = selected.size;
    $("#modalBulk").classList.add("open");
  }
  $("#bulkApply").onclick = () => {
    const type = $("#bulkType").value, val = +$("#bulkVal").value;
    if (isNaN(val)) return UI.toast("Ingresa un valor", false);
    const updates = [];
    selected.forEach(id => {
      const p = DB.products.find(x => x.id === id);
      let np = p.priceArs;
      if (type === "pct") np = Math.round(p.priceArs * (1 + val / 100));
      else if (type === "set") np = val;
      else if (type === "add") np = p.priceArs + val;
      updates.push({ id, priceArs: Math.max(0, np) });
    });
    DB.batchUpdate(updates);
    UI.toast(`${selected.size} precios actualizados en lote`);
    selected.clear();
    $("#modalBulk").classList.remove("open");
    drawRows();
  };

  // ---------- NUEVO PRODUCTO ----------
  $("#btnNew").onclick = () => {
    const sel = $("#nCat"); sel.innerHTML = "";
    DB.categories.forEach(c => sel.add(new Option(c, c)));
    $("#modalNew").classList.add("open");
  };
  $("#nSave").onclick = () => {
    const name = $("#nName").value.trim();
    const price = +$("#nPrice").value;
    if (!name || !price) return UI.toast("Completa nombre y precio", false);
    DB.addProduct({
      name, brand: $("#nBrand").value || "—", sku: $("#nSku").value || "SKU-" + Date.now().toString().slice(-4),
      cat: $("#nCat").value, sub: $("#nSub").value || "General", priceArs: price, stock: $("#nStock").value,
    });
    UI.toast(`"${name}" agregado al catálogo`);
    ["nName", "nBrand", "nSku", "nSub", "nPrice"].forEach(i => $("#" + i).value = "");
    $("#modalNew").classList.remove("open");
    setTab("productos");
  };

  // ---------- IMPORTAR CSV ----------
  $("#btnImport").onclick = () => $("#modalImport").classList.add("open");
  $("#pickFile").onclick = () => $("#fileInput").click();
  $("#dlTemplate").onclick = () => {
    const rows = ["sku,nombre,precio,stock", ...DB.products.slice(0, 3).map(p => `${p.sku},${p.name},${p.priceArs},${p.stock}`)];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "plantilla-precios.csv"; a.click();
  };
  $("#fileInput").onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { importCSV(reader.result); $("#fileInput").value = ""; };
    reader.readAsText(file);
  };
  function importCSV(text) {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    const head = lines.shift().split(",").map(h => h.trim().toLowerCase());
    const iSku = head.indexOf("sku"), iPrice = head.indexOf("precio"), iStock = head.indexOf("stock"), iName = head.indexOf("nombre");
    let updated = 0, added = 0;
    const updates = [];
    lines.forEach(line => {
      const c = line.split(",");
      const sku = (c[iSku] || "").trim(), price = parseInt(c[iPrice], 10);
      if (!sku || isNaN(price)) return;
      const p = DB.products.find(x => x.sku.toLowerCase() === sku.toLowerCase());
      if (p) { updates.push({ id: p.id, priceArs: price }); if (iStock >= 0 && c[iStock]) p.stock = c[iStock].trim(); updated++; }
      else if (iName >= 0 && c[iName]) {
        DB.addProduct({ name: c[iName].trim(), sku, brand: "—", cat: "Tecnología", sub: "General", priceArs: price, stock: (c[iStock] || "ok").trim() });
        added++;
      }
    });
    if (updates.length) DB.batchUpdate(updates);
    $("#modalImport").classList.remove("open");
    UI.toast(`Importado: ${updated} actualizados, ${added} nuevos`);
    setTab("productos");
  }

  // ---------- otras pestañas ----------
  function renderStats() {
    const top = myProducts().sort((a, b) => b.reviews - a.reviews).slice(0, 6);
    const max = Math.max(...top.map(p => p.reviews));
    $("#tabBody").innerHTML = `
      ${statCards()}
      <div class="table-wrap" style="padding:18px">
        <h4 style="margin:0 0 14px;font-size:14px">Productos más vistos (7 días)</h4>
        ${top.map(p => `
          <div style="display:flex;align-items:center;gap:12px;margin:9px 0">
            <div class="avatar" style="width:30px;height:30px;font-size:12px;background:${p.color}">${p.letter}</div>
            <div style="width:160px;font-size:13px">${p.name}</div>
            <div style="flex:1;background:var(--surface);border-radius:6px;height:10px;overflow:hidden">
              <div style="width:${(p.reviews / max * 100).toFixed(0)}%;height:100%;background:var(--brand-grad)"></div>
            </div>
            <div class="muted" style="font-size:12px;width:60px;text-align:right">${p.reviews.toLocaleString("es")}</div>
          </div>`).join("")}
      </div>`;
  }
  function renderFotos() {
    $("#tabBody").innerHTML = `<div class="grid" style="grid-template-columns:repeat(4,1fr)">
      ${myProducts().map(p => `<div class="card" style="text-align:center">
        <div class="avatar" style="width:64px;height:64px;font-size:24px;margin:6px auto;background:${p.color}">${p.letter}</div>
        <div style="font-size:13px;font-weight:600">${p.name}</div>
        <div class="muted" style="font-size:11.5px;margin:3px 0 10px">SKU ${p.sku}</div>
        <button class="btn btn-sm btn-block">🖼 Reemplazar foto</button>
      </div>`).join("")}</div>`;
  }
  function renderPerfil() {
    $("#tabBody").innerHTML = `
      <div class="results-wrap" style="grid-template-columns:1fr 1fr;padding:0">
        <div class="table-wrap" style="padding:20px">
          <div class="field"><label>Nombre del comercio</label><input value="${m.name}"></div>
          <div class="field"><label>Ciudad</label><input value="${m.city}"></div>
          <div class="field"><label>Dirección</label><input placeholder="Av. Mcal. López 1234"></div>
          <div class="field"><label>Teléfono / WhatsApp</label><input placeholder="+595 9xx xxx xxx"></div>
          <button class="btn btn-primary" onclick="UI.toast('Perfil guardado')">Guardar cambios</button>
        </div>
        <div>
          <div class="map-box" id="profileMap"></div>
          <div class="row" style="justify-content:space-between;margin-top:10px;gap:10px">
            <p class="muted" style="font-size:12.5px;margin:0">📍 Ubicación visible gratis para todos los usuarios. Los precios requieren suscripción.</p>
            <a class="btn btn-sm" target="_blank" rel="noopener" href="${CMMap.directionsUrl(m.lat, m.lng)}">Cómo llegar</a>
          </div>
        </div>
      </div>`;
    CMMap.render(document.getElementById("profileMap"),
      [{ lat: m.lat, lng: m.lng, color: m.color, html: `<b>${m.name}</b><br>${m.city}` }], { zoom: 14 });
  }
  function renderPlan() {
    $("#tabBody").innerHTML = `
      <div class="results-wrap" style="grid-template-columns:1fr 1fr;padding:0">
        <div class="card">
          <h3 style="margin:0">Plan ${m.plan}</h3>
          <p class="muted" style="font-size:13px">Suscripción mensual del comercio (en pesos).</p>
          <div style="font-size:30px;font-weight:800;margin:10px 0">${DB.fmtArs(m.plan === "Pro" ? 45000 : 25000)}<span class="muted" style="font-size:14px;font-weight:500">/mes</span></div>
          <span class="badge badge-green">● Suscripción activa</span>
          <p class="muted" style="font-size:12.5px;margin-top:14px">Mientras la cuota esté paga, tu perfil aparece en el comparador. Si dejas de pagar, se suspende automáticamente.</p>
        </div>
        <div class="card">
          <h3 style="margin:0">Destacar productos</h3>
          <p class="muted" style="font-size:13px">Aparece en la posición "Mejor precio" del comparador.</p>
          <button class="btn btn-primary btn-block" style="margin-top:14px" onclick="UI.toast('Función de destacados — próximamente')">⭐ Destacar productos</button>
        </div>
      </div>`;
  }

  // ---------- modales: cerrar ----------
  $$(".modal-bg").forEach(bg => {
    bg.addEventListener("click", e => { if (e.target === bg) bg.classList.remove("open"); });
    $$("[data-close]", bg).forEach(b => b.onclick = () => bg.classList.remove("open"));
  });

  // ---------- nav ----------
  $$(".side-link[data-tab]").forEach(l => l.onclick = () => setTab(l.dataset.tab));
  $("#logout").onclick = () => { DB.logout(); location.href = "login.html"; };

  // init
  $("#pendBadge").textContent = pendientes();
  setTab("productos");
}); })();
