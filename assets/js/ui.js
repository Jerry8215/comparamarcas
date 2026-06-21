/* Utilidades compartidas de UI: toast, iconos SVG, sesión simulada */
(function (global) {
  // --- toast ---
  let toastEl;
  function toast(msg, ok = true) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = (ok ? '<span class="ic">✓</span>' : '<span class="ic" style="color:var(--red)">!</span>') + msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  // --- iconos (emoji simples, sin dependencias) ---
  const IC = {
    search: "🔎", filter: "⚙", store: "🏷", grid: "▦", refresh: "↻", photo: "🖼",
    chart: "📊", user: "👤", star: "⭐", gear: "⚙", map: "📍", excel: "⬆",
    plus: "＋", box: "📦", money: "💸", eye: "👁", check: "✓", warn: "⚠",
  };

  // --- guardia de rutas: exige sesión con rol permitido, si no redirige a login ---
  function guard(roles) {
    const s = (global.DB && DB.session) || null;
    if (!s || (roles && roles.indexOf(s.role) === -1)) {
      const here = location.pathname.split("/").pop() || "index.html";
      location.href = "login.html?next=" + encodeURIComponent(here);
      return null;
    }
    return s;
  }

  // pinta el bloque de sesión del header público (#authArea)
  function renderAuth(el) {
    if (!el) return;
    const s = (global.DB && DB.session) || null;
    if (s) {
      const dest = s.role === "merchant" ? "panel.html" : s.role === "admin" ? "admin.html" : "index.html";
      el.innerHTML = `<a class="link" href="${dest}">${s.name}</a>
        <a class="btn btn-sm" href="#" id="logoutBtn">Salir</a>`;
      el.querySelector("#logoutBtn").onclick = e => { e.preventDefault(); DB.logout(); location.reload(); };
    } else {
      el.innerHTML = `<a class="link" href="login.html">Iniciar sesión</a>
        <a class="btn btn-primary btn-sm" href="login.html#registro">Registrarse</a>`;
    }
  }

  global.UI = { toast, IC, guard, renderAuth };
})(window);
