/* ===========================================================
   Configuración de Cazador de Ofertas
   -----------------------------------------------------------
   SHEETS_API_URL:
     - VACÍO ("")  → modo DEMO: los datos viven en este navegador
                      (localStorage). Útil para mostrar al cliente.
     - URL de la app web de Apps Script → modo SHEETS: la app lee y
                      escribe en tu Google Sheet (la "Excel de base").
                      Ver backend/SHEET-SETUP.md para obtener la URL.
   =========================================================== */
window.CM_CONFIG = {
  SHEETS_API_URL: "",
};
