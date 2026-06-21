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

  // --- sesión simulada (sin backend) ---
  const Session = {
    get role() { return localStorage.getItem("cm:role") || "guest"; }, // guest|merchant|admin
    login(role) { localStorage.setItem("cm:role", role); },
    logout() { localStorage.removeItem("cm:role"); },
  };

  global.UI = { toast, IC, Session };
})(window);
