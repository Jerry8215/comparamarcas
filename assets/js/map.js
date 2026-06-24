/* Mapa reutilizable sobre Leaflet + OpenStreetMap (sin API key).
   Leaflet está vendorizado en assets/vendor/leaflet; solo los "tiles"
   (imágenes del mapa) requieren conexión. Sin conexión → fallback. */
(function (global) {
  function available() { return typeof global.L !== "undefined"; }

  function pinIcon(color) {
    return L.divIcon({
      className: "cm-pin-wrap",
      html: '<span class="cm-pin" style="background:' + (color || "#7c5cff") + '"></span>',
      iconSize: [18, 18], iconAnchor: [9, 18], popupAnchor: [0, -16],
    });
  }

  // points: [{ lat, lng, color, html }]
  function render(el, points, opts) {
    opts = opts || {};
    if (!el) return null;
    if (!available()) return fallback(el, points);
    if (el._cmMap) { try { el._cmMap.remove(); } catch (e) {} el._cmMap = null; } // reabrir el modal
    el.classList.remove("map-fallback");
    el.innerHTML = "";
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: !!opts.scroll });
    el._cmMap = map;
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: "&copy; OpenStreetMap",
    }).addTo(map);

    const pts = (points || []).filter(p => p && isFinite(p.lat) && isFinite(p.lng));
    pts.forEach(p => {
      const mk = L.marker([p.lat, p.lng], { icon: pinIcon(p.color) }).addTo(map);
      if (p.html) mk.bindPopup(p.html);
    });

    if (pts.length === 1) map.setView([pts[0].lat, pts[0].lng], opts.zoom || 14);
    else if (pts.length > 1) map.fitBounds(pts.map(p => [p.lat, p.lng]), { padding: [40, 40], maxZoom: 14 });
    else map.setView([-25.29, -57.65], 11);

    // el contenedor puede estar oculto al crearse (dentro de un modal)
    setTimeout(() => map.invalidateSize(), 80);
    return map;
  }

  function fallback(el, points) {
    el.classList.add("map-fallback");
    const p = points && points[0];
    el.innerHTML = '<div class="map-fallback-inner">🗺️ Mapa disponible con conexión a internet.' +
      (p ? '<br><a class="link" target="_blank" rel="noopener" href="' + directionsUrl(p.lat, p.lng) + '">Abrir ubicación en Google Maps →</a>' : "") +
      "</div>";
    return null;
  }

  function directionsUrl(lat, lng) {
    return "https://www.google.com/maps/dir/?api=1&destination=" + lat + "," + lng;
  }

  global.CMMap = { render, directionsUrl, available };
})(window);
