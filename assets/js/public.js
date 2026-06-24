/* Comparador público — búsqueda, filtros, orden, freemium, doble moneda */
(function () { DB.init().then(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const grid = $("#grid");

  UI.renderAuth(document.getElementById("authArea"));

  // --- estado de filtros ---
  const f = {
    q: "", cat: "", region: "", discount: false, stock: false,
    rating: false, maxPrice: 3000000, brands: new Set(), sort: "best",
  };

  // ---- poblar categorías y marcas ----
  function initFilters() {
    const catSel = $("#fCat");
    DB.categories.forEach(c => catSel.add(new Option(c, c)));

    const chips = $("#chips");
    ["Tecnología", "Hogar", "Moda", "Belleza", "Deportes", "Electrodomésticos"].forEach((c, i) => {
      const b = document.createElement("button");
      b.className = "chip" + (i === 0 ? " active" : "");
      b.textContent = c;
      b.onclick = () => {
        document.querySelectorAll("#chips .chip").forEach(x => x.classList.remove("active"));
        const already = f.cat === c;
        if (already) { f.cat = ""; }
        else { b.classList.add("active"); f.cat = c; catSel.value = c; }
        if (already) catSel.value = "";
        render();
      };
      chips.appendChild(b);
    });

    const brands = [...new Set(DB.products.map(p => p.brand))].slice(0, 5);
    const bl = $("#brandList");
    brands.forEach(br => {
      const l = document.createElement("label");
      l.className = "check";
      l.innerHTML = `<input type="checkbox" value="${br}"> ${br}`;
      l.querySelector("input").onchange = e => {
        e.target.checked ? f.brands.add(br) : f.brands.delete(br);
        render();
      };
      bl.appendChild(l);
    });
  }

  // ---- bindings ----
  function bind() {
    $("#q").oninput = e => { f.q = e.target.value.toLowerCase(); render(); };
    $("#fCat").onchange = e => {
      f.cat = e.target.value;
      document.querySelectorAll("#chips .chip").forEach(x =>
        x.classList.toggle("active", x.textContent === f.cat));
      render();
    };
    $("#fRegion").onchange = e => { f.region = e.target.value; render(); };
    $("#btnCompare").onclick = () => { render(); window.scrollTo({ top: 380, behavior: "smooth" }); };
    $("#fDiscount").onchange = e => { f.discount = e.target.checked; render(); };
    $("#fStock").onchange = e => { f.stock = e.target.checked; render(); };
    $("#fRating").onchange = e => { f.rating = e.target.checked; render(); };
    $("#sort").onchange = e => { f.sort = e.target.value; render(); };
    $("#fPrice").oninput = e => {
      f.maxPrice = +e.target.value;
      $("#priceMax").textContent = DB.fmtArs(f.maxPrice);
      render();
    };

    // toggle freemium
    document.querySelectorAll("#planToggle button").forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll("#planToggle button").forEach(b => b.classList.remove("on"));
        btn.classList.add("on");
        DB.setUserPlan(btn.dataset.plan);
        updateFreemiumBar();
        render();
      };
    });
  }

  function updateFreemiumBar() {
    const premium = DB.userPlan === "premium";
    const bar = $("#freemiumBar");
    bar.querySelector(".txt").innerHTML = premium
      ? "<b>Vista premium activa.</b> Así la ven los usuarios que pagan la cuota mensual en guaraníes."
      : "<b>Vista gratuita.</b> Los usuarios gratis ven solo nombre y ubicación. Los precios requieren suscripción.";
  }

  // ---- filtrar + ordenar ----
  function compute() {
    let list = DB.products.filter(p => {
      if (f.q && !(`${p.name} ${p.brand} ${p.sub}`.toLowerCase().includes(f.q))) return false;
      if (f.cat && p.cat !== f.cat) return false;
      if (f.brands.size && !f.brands.has(p.brand)) return false;
      if (f.stock && p.stock === "out") return false;
      if (f.discount && p.oldArs <= p.priceArs) return false;
      if (f.rating && p.rating < 4.5) return false;
      if (p.priceArs > f.maxPrice) return false;
      return true;
    });
    const disc = p => DB.pctChange(p.priceArs, p.oldArs); // negativo = descuento
    const sorters = {
      best: (a, b) => (b.best - a.best) || (a.priceArs - b.priceArs),
      priceAsc: (a, b) => a.priceArs - b.priceArs,
      priceDesc: (a, b) => b.priceArs - a.priceArs,
      rating: (a, b) => b.rating - a.rating,
      discount: (a, b) => disc(a) - disc(b),
    };
    list.sort(sorters[f.sort]);
    return list;
  }

  // ---- tarjeta ----
  function card(p) {
    const premium = DB.userPlan === "premium";
    const pct = DB.pctChange(p.priceArs, p.oldArs);
    const hasDisc = p.oldArs > p.priceArs;
    const stars = "★".repeat(Math.round(p.rating)) + "☆".repeat(5 - Math.round(p.rating));
    const el = document.createElement("article");
    el.className = "card" + (p.best ? " best" : "") + (premium ? "" : " locked");

    const priceBlock = premium ? `
      <div class="price-row">
        <span class="price">${DB.fmtArs(p.priceArs)}</span>
        ${hasDisc ? `<span class="price-old">${DB.fmtArs(p.oldArs)}</span><span class="pill-off">${pct.toFixed(0)}%</span>` : ""}
      </div>
      <div class="price-gs">${DB.fmtGs(DB.toGs(p.priceArs))} · actualizado ${p.updated.toLowerCase()}</div>
      <div class="stores-line">${p.best ? `Mejor precio en <b>${p.stores} tiendas</b>` : `Disponible en <b>${p.stores} tiendas</b>`}</div>
    ` : `
      <div class="price-row"><span class="price">$000.000</span></div>
      <div class="lock-note">🔒 Suscríbete para ver precios y la actualización del día</div>
      <div class="stores-line">📍 ${p.cat} · ${p.stores} tiendas cerca</div>
    `;

    el.innerHTML = `
      ${p.best ? '<span class="best-tag badge badge-best">MEJOR PRECIO</span>' : ""}
      <div class="card-head">
        <div class="avatar" style="background:${p.color}">${p.letter}</div>
        <div>
          <div class="card-title">${p.name}</div>
          <div class="card-sub">${p.sub} · ${p.brand}</div>
          <div class="stars">${stars} <span class="cnt">(${p.reviews.toLocaleString("es")})</span></div>
        </div>
      </div>
      ${priceBlock}
      <div class="card-actions">
        <button class="btn btn-sm btn-ghost" data-add="${p.id}">＋ Comparar</button>
        ${premium
          ? `<button class="btn btn-sm btn-green" data-offer="${p.id}">Ver comercios</button>`
          : `<a class="btn btn-sm btn-green" href="login.html#registro">Desbloquear</a>`}
      </div>`;

    el.querySelector("[data-add]").onclick = () => UI.toast(`"${p.name}" agregado al comparador`);
    const offer = el.querySelector("[data-offer]");
    if (offer) offer.onclick = () => openProduct(p);
    const head = el.querySelector(".card-head");
    head.style.cursor = "pointer";
    head.onclick = () => openProduct(p);
    return el;
  }

  // ---- ficha de producto: comercios + mapa + cómo llegar ----
  function openProduct(p) {
    const premium = DB.userPlan === "premium";
    const offers = DB.offersFor(p);

    $("#pmAvatar").textContent = p.letter;
    $("#pmAvatar").style.background = p.color;
    $("#pmName").textContent = p.name;
    $("#pmSub").textContent = `${p.sub} · ${p.brand}`;
    $("#pmHint").innerHTML = premium
      ? `Disponible en <b>${offers.length} comercios</b>. Compará el precio y mirá cómo llegar a cada uno.`
      : `Con la versión gratis ves los <b>comercios y su ubicación</b>. Suscribite para ver los <b>precios</b> y la actualización del día.`;

    const list = $("#pmOffers");
    list.innerHTML = "";
    offers.forEach(o => {
      const dir = CMMap.directionsUrl(o.merchant.lat, o.merchant.lng);
      const row = document.createElement("div");
      row.className = "offer" + (o.best && premium ? " best" : "");
      row.innerHTML = `
        <div class="avatar" style="width:30px;height:30px;font-size:12px;background:${o.merchant.color}">${o.merchant.name[0]}</div>
        <div class="info">
          <div class="nm">${o.merchant.name}${o.best && premium ? ' <span class="badge badge-best" style="margin-left:4px">MEJOR PRECIO</span>' : ""}</div>
          <div class="ct">📍 ${o.merchant.city}</div>
        </div>
        <div class="pr ${premium ? "" : "locked"}">
          <div class="ars">${premium ? DB.fmtArs(o.price) : "$000.000"}</div>
          <div class="gs">${premium ? DB.fmtGs(DB.toGs(o.price)) : "₲ •••"}</div>
        </div>
        <a class="go" target="_blank" rel="noopener" href="${dir}">Cómo llegar →</a>`;
      list.appendChild(row);
    });

    $("#productModal").classList.add("open");

    const points = offers.map(o => ({
      lat: o.merchant.lat, lng: o.merchant.lng, color: o.merchant.color,
      html: `<b>${o.merchant.name}</b><br>${o.merchant.city}` +
        (premium ? `<br>${DB.fmtArs(o.price)} · ${DB.fmtGs(DB.toGs(o.price))}` : "") +
        `<br><a target="_blank" rel="noopener" href="${CMMap.directionsUrl(o.merchant.lat, o.merchant.lng)}">Cómo llegar →</a>`,
    }));
    CMMap.render($("#pmMap"), points);
  }

  // ---- render ----
  function render() {
    const list = compute();
    grid.innerHTML = "";
    list.forEach(p => grid.appendChild(card(p)));
    $("#empty").classList.toggle("hidden", list.length > 0);
    $("#cProducts").textContent = list.length;
    $("#cStores").textContent = DB.merchants.filter(m => m.active).length * 9; // tiendas aprox.
  }

  // init
  initFilters();
  bind();
  updateFreemiumBar();
  $("#priceMax").textContent = DB.fmtArs(f.maxPrice);
  // reflejar plan guardado
  document.querySelectorAll("#planToggle button").forEach(b =>
    b.classList.toggle("on", b.dataset.plan === DB.userPlan));
  render();

  // ---- anuncio de bienvenida (beneficios al entrar) ----
  const welcome = document.getElementById("welcome");
  const openWelcome = () => welcome.classList.add("open");
  const closeWelcome = () => welcome.classList.remove("open");
  welcome.querySelector("#welcomeOk").onclick = closeWelcome;
  welcome.addEventListener("click", e => { if (e.target === welcome) closeWelcome(); });
  $("#howLink").onclick = e => { e.preventDefault(); openWelcome(); };
  // se muestra una vez por sesión; reabrible desde "Cómo funciona"
  if (!sessionStorage.getItem("cm:welcomed")) { openWelcome(); sessionStorage.setItem("cm:welcomed", "1"); }

  // ---- cerrar ficha de producto ----
  const pModal = document.getElementById("productModal");
  pModal.addEventListener("click", e => { if (e.target === pModal) pModal.classList.remove("open"); });
  pModal.querySelector("[data-close]").onclick = () => pModal.classList.remove("open");
}); })();
