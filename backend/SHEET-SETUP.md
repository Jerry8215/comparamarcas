# Backend con Google Sheets ("Excel de base")

Esto conecta Cazador de Ofertas a un **Google Sheet** real que funciona como base de datos.
Es lo que pidió el cliente ("que use Excel de base") y encaja con sus herramientas
listadas (Google Sheets / Glide). No requiere servidor ni costos: corre sobre Apps Script.

## Resultado
- El **admin** y los **comercios** editan precios desde la app → se escriben en el Sheet.
- También se puede editar el Sheet **directamente** en Google Sheets, o **pegar/importar
  un Excel** en la pestaña `Productos`. La app lo refleja al recargar.

---

## Pasos (10 minutos)

### 1. Crear la hoja
- Entra a https://sheets.google.com → **Hoja en blanco**. Ponle nombre (ej. *Cazador de Ofertas DB*).

### 2. Pegar el backend
- En esa hoja: **Extensiones → Apps Script**.
- Borra lo que haya y pega el contenido de [`Code.gs`](Code.gs). Guarda (💾).

### 3. Crear las pestañas + datos de ejemplo
- En el editor de Apps Script, selecciona la función **`setup`** en el menú desplegable y pulsa **Ejecutar**.
- Te pedirá **autorizar** (es tu propia hoja): Revisar permisos → elige tu cuenta →
  *Configuración avanzada* → *Ir a (no seguro)* → **Permitir**.
- Vuelve a la hoja: ya tienes las pestañas **Productos**, **Comercios** y **Config** con datos.

### 4. Publicar como App web
- En Apps Script: **Implementar → Nueva implementación**.
- Tipo (engranaje) → **Aplicación web**.
  - *Descripción*: `Cazador de Ofertas API`
  - *Ejecutar como*: **Yo**
  - *Quién tiene acceso*: **Cualquier persona**
- **Implementar** → autoriza si lo pide → **copia la URL** (termina en `/exec`).

### 5. Conectar la app
- Abre [`../assets/js/config.js`](../assets/js/config.js) y pega la URL:
  ```js
  window.CM_CONFIG = {
    SHEETS_API_URL: "https://script.google.com/macros/s/AKfy...AbCd/exec",
  };
  ```
- Abre `index.html` / `panel.html` / `admin.html`. Ahora leen y escriben en tu Sheet.
  (Para confirmar el modo: en la consola del navegador, `DB.mode` debe decir `"sheets"`.)

> Si dejas `SHEETS_API_URL: ""`, la app sigue funcionando en **modo demo** (localStorage),
> ideal para mostrarla sin configurar nada.

---

## Estructura de la hoja

**Productos**

| id | name | brand | cat | sub | sku | color | letter | rating | reviews | priceArs | oldArs | stock | stores | updated | best | merchantId |
|----|------|-------|-----|-----|-----|-------|--------|--------|---------|----------|--------|-------|--------|---------|------|------------|

- `priceArs` = precio en **pesos**. El guaraní lo calcula la app con el tipo de cambio.
- `stock` = `ok` · `low` · `out`.

**Comercios**: `id, name, city, plan, active, color, lat, lng`
**Config** (clave/valor): `exchangeRate`, `exchangeDate`

---

## Notas técnicas
- Las escrituras usan `Content-Type: text/plain` a propósito: evita el *preflight* CORS
  que Apps Script no responde. Las lecturas (`GET`) funcionan por la redirección con
  `Access-Control-Allow-Origin: *` que agrega Google a las apps web públicas.
- Si cambias `Code.gs`, vuelve a **Implementar → Administrar implementaciones → editar →
  Nueva versión** para que los cambios tomen efecto en la misma URL.
- Para `.xlsx` nativo (subir un Excel real desde el panel sin convertir a CSV) se agrega
  SheetJS en el frontend; con Google Sheets como base normalmente no hace falta, porque
  el comercio puede pegar el Excel directo en la pestaña `Productos`.
