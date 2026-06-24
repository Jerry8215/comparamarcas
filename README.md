# CompáraMarcas — Directorio y comparador de precios (Paraguay)

App web que reproduce las dos maquetas aprobadas (`preview.png` y `preview-panel.png`) y
deja funcionando el flujo completo acordado con el cliente:

- **Comercios**: pagan una cuota mensual (en pesos) para publicar y actualizar productos.
- **Usuarios (Paraguay)**: descargan/usan gratis y ven **nombre + ubicación en el mapa**.
  Para ver **precios, productos y la actualización del día** pagan una cuota mensual en guaraníes → **Freemium**.
- **Doble moneda**: el comercio carga el precio en **pesos**; el guaraní se calcula con el
  **tipo de cambio del día** que el administrador define a mano.
- La app **solo muestra precios y ubicación. No procesa compras.**

## Cómo ejecutarlo

No requiere instalación ni dependencias (HTML/CSS/JS puro).

```bash
# opción 1 — abrir directo
#   doble clic en comparamarcas/index.html

# opción 2 — servidor local (recomendado)
cd comparamarcas
npx serve .
# luego abrir http://localhost:3000
```

## Acceso / cuentas (login real)

El acceso ya **no** es un selector de rol: hay cuentas reales con login, registro y
sesión, guardia de rutas (el panel exige comercio/admin; el admin exige admin) y
**aislamiento por comercio** (cada comercio ve y edita solo sus productos).

Cuentas de demostración (contraseña entre paréntesis):

| Correo | Rol | Contraseña |
|---|---|---|
| `admin@comparamarcas.com` | Administrador | `admin123` |
| `electromax@demo.com` | Comercio (m1) | `demo123` |
| `tecnosur@demo.com` | Comercio (m2) | `demo123` |
| `user@demo.com` | Usuario **premium** | `demo123` |
| `gratis@demo.com` | Usuario **gratis** | `demo123` |

> Las contraseñas se guardan como **SHA-256** (sin sal). Es suficiente para un sistema
> multi-cuenta real de demo, pero **no** es seguridad de producción: para producción se
> agrega sal + sesiones firmadas en el backend. El login requiere *contexto seguro*
> (https, localhost o `file://` en Chrome) porque usa `crypto.subtle`.

## Páginas

| Archivo | Qué es | Maqueta |
|---|---|---|
| `index.html` | Comparador público: búsqueda, filtros, orden, doble moneda, **toggle Freemium** | `preview.png` |
| `panel.html` | Panel del comercio: tabla de productos, **edición de precio inline**, **cambio en lote**, **importar CSV/Excel**, fotos, estadísticas, perfil con mapa, plan | `preview-panel.png` |
| `admin.html` | Administración: **tipo de cambio manual del día**, comercios, suspender/reactivar suscripción | — |
| `login.html` | Acceso/registro (usuario / comercio / admin) — sesión simulada | — |

## Dos modos de datos

Definido en `assets/js/config.js` con `SHEETS_API_URL`:

| Modo | Cuándo | Dónde viven los datos |
|---|---|---|
| **DEMO** (URL vacía) | Mostrar al cliente sin configurar nada | `localStorage` del navegador |
| **SHEETS** (URL puesta) | Producción / "Excel de base" | **Google Sheet** vía Apps Script |

Para activar el modo Sheets (la base de datos en Google Sheets que pidió el cliente),
seguir **[backend/SHEET-SETUP.md](backend/SHEET-SETUP.md)** (≈10 min, sin servidor ni costos).
En la consola del navegador, `DB.mode` indica el modo activo.

## Cómo está conectado todo

- `assets/js/data.js` — capa de datos única con **adaptador**: mismos getters síncronos,
  pero persiste en `localStorage` (demo) o en el **Google Sheet** (producción). Lo que el
  comercio edita en `panel.html` se refleja en `index.html`, y el tipo de cambio del admin
  recalcula todos los guaraníes.
- `backend/Code.gs` — backend Apps Script (la hoja como base de datos) + `setup()` que crea
  y carga las pestañas automáticamente.
- Moneda base = **peso (ARS)**. Guaraní (PYG) = `precio × tipoCambio`.

## Probar las funciones clave

1. **Editar precio (uno por uno):** `panel.html` → escribe en *Precio actual* → Enter. El guaraní se recalcula y aparece el ✓.
2. **Cambio en lote (500+ productos):** selecciona varias filas → *Cambiar precio en lote* → p. ej. `-5%`.
3. **Importar Excel/CSV:** *Importar Excel / CSV* → *Descargar plantilla* → edítala en Excel → guárdala como CSV → *Elegir archivo*.
4. **Tipo de cambio del día:** `admin.html` → cambia el valor → *Guardar*. Vuelve a `index.html`: los guaraníes cambian.
5. **Freemium:** en `index.html`, alterna *Gratis / Premium* para ver cómo se ocultan los precios al usuario gratuito.
6. **Mapa + Cómo llegar:** en `index.html`, clic en un producto → abre su ficha con los **comercios que lo tienen**, precio en pesos/guaraníes, **mapa con pines** y botón **"Cómo llegar"** (Google Maps). El perfil del comercio (`panel.html`) también muestra su ubicación real en el mapa. Usa Leaflet + OpenStreetMap (gratis, sin API key); los *tiles* requieren internet.

## Notas sobre el roadmap acordado (milestones)

- M1 Diseño y base ✅ (este entregable: diseño funcional + modelo de datos).
- M2 Panel del comercio ✅ (carga, actualización individual y en lote, CSV).
- M3 App del usuario ✅ (comparador + mapa + Freemium).
- M4 Optimización y publicación — empaquetado Android (la base web sirve como referencia 1:1 para el cliente).

> **Sobre "Importar Excel":** se implementa con **CSV** (exportable desde Excel) para no depender de
> librerías externas y funcionar 100% offline. Si se requiere leer `.xlsx` nativo, se agrega SheetJS en M2.
