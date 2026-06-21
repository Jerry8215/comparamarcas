/* Administración — tipo de cambio manual + control de comercios/suscripciones */
(function () { DB.init().then(function () {
  if (!UI.guard(["admin"])) return; // solo administrador

  const $ = s => document.querySelector(s);

  function refreshStats() {
    $("#sActive").textContent = DB.merchants.filter(m => m.active).length;
    $("#sProducts").textContent = DB.products.length;
    $("#sRate").textContent = DB.rate;
    $("#sRateDate").textContent = "vigente " + DB.rateDate;
    $("#rate").value = DB.rate;
    $("#rateDate").value = DB.rateDate;
    updateExample();
  }

  function updateExample() {
    const r = +$("#rate").value || DB.rate;
    $("#example").innerHTML = `<b>${DB.fmtArs(100000)}</b> = <b class="green">${DB.fmtGs(100000 * r)}</b>`;
  }
  $("#rate").oninput = updateExample;

  $("#saveRate").onclick = () => {
    const r = +$("#rate").value;
    if (!r || r <= 0) return UI.toast("Ingresa un tipo de cambio válido", false);
    DB.setRate(r, $("#rateDate").value);
    UI.toast(`Tipo de cambio guardado: ${r} ₲/$ — precios recalculados`);
    refreshStats();
  };

  function drawMerchants() {
    const tb = $("#merchRows");
    tb.innerHTML = "";
    DB.merchants.forEach(m => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><div class="cell-prod"><div class="avatar" style="width:30px;height:30px;font-size:12px;background:${m.color}">${m.name[0]}</div><div class="nm">${m.name}</div></div></td>
        <td class="muted">${m.city}</td>
        <td>${m.plan}</td>
        <td>${m.active ? '<span class="badge badge-green">● Activa</span>' : '<span class="badge badge-red">● Suspendida</span>'}</td>
        <td><button class="btn btn-sm" data-id="${m.id}">${m.active ? "Suspender" : "Reactivar"}</button></td>`;
      tr.querySelector("button").onclick = () => {
        DB.setMerchantActive(m.id, !m.active);
        UI.toast(`${m.name}: ${m.active ? "suscripción reactivada" : "suspendida — productos ocultados"}`);
        drawMerchants(); refreshStats();
      };
      tb.appendChild(tr);
    });
  }

  $("#logout").onclick = () => { DB.logout(); location.href = "login.html"; };

  refreshStats();
  drawMerchants();
}); })();
