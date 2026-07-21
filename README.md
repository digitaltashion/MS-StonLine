# MS StoneLine — Marble & Tile Business Management PWA

An offline-first, installable Progressive Web App for running a marble/tile
business that both sells material and provides installation services:
customers & job sites, materials (with stock tracking) & services with
barcode/QR codes, billing with a camera scanner, expenses, reports, low-stock
alerts, and JSON backup/restore.
Built with vanilla HTML/CSS/JS (ES2023+) — no frontend framework.

## Quick start

Service workers require a real origin (`http://` or `https://`), not `file://`.
Serve the folder with any static file server, for example:

```bash
# Option A — Node
npx serve .

# Option B — Python
python3 -m http.server 8080
```

Then open the printed URL on your phone or desktop Chrome/Edge and use
"Add to Home Screen" / the install icon in the address bar to install it as
a standalone app. The first load needs internet once (to fetch the CDN
libraries listed below); every load after that works fully offline, since
the service worker caches the app shell and vendor scripts.

## Demo license key

The app is gated by a **static, fully-offline** license check (no server
call — the key is validated locally against a checksum). Use this key to
unlock the demo:

```
DEMO@DPOS
```

Real keys follow the `MSL-XXXX-XXXX-XXXX-XXXX` shape; see
`js/utils/license.js` for the (deliberately simple) checksum algorithm —
swap in your own secret/algorithm before shipping to customers.

## Project structure

```
index.html                 App shell, CDN script tags, font loading
manifest.json               PWA manifest (icons, shortcuts, theme)
sw.js                        Workbox-powered service worker (offline cache)
css/
  main.css                   Design tokens (color, type, spacing) + layout
  components.css              Cards, buttons, bottom nav, FAB, sheets, forms
  animations.css               Motion, ripple, skeletons, reduced-motion
js/
  app.js                     Bootstrap: license gate, shell, routes, SW register
  db/db.js                    Dexie schema + Repo data-access layer (all IndexedDB)
  utils/
    helpers.js                 $/$$, ripple delegation, debounce, uuid, escaping
    format.js                   Currency/date formatting (Day.js)
    license.js                  Offline license validation
  components/
    toast.js                    Toast/alert/confirm/bottom-sheet helpers (SweetAlert2)
  modules/
    router.js                  Hash router with page-transition animation
    dashboard.js                 Stats, low-stock alerts, recent bills
    customers.js                 List/search/add/edit/detail + balances
    sites.js                     Job-site form + detail (address, work type, area)
    products.js                  Materials (with stock) & Services + barcode/QR
    billing.js                  Cart, scanner, checkout, credit/partial payment
    bills.js                     Receipt view, PDF export, share, record payment
    expenses.js                  Categorized expense log
    reports.js                   Chart.js sales/expense charts, top customers/sites
    settings.js                  Shop profile, license, currency/tax defaults
    backup.js                    JSON export/import of the entire database
icons/                        App icons (generated placeholders — replace with your logo)
```

## Data model (IndexedDB via Dexie)

`customers`, `sites` (job/project locations linked to a customer — address,
work type, area in sq ft), `products` (materials & services in one table,
with `type` = `material`/`service`; materials carry `stock` and
`lowStockThreshold` for inventory tracking), `bills` + `billItems` (line
items), `payments` (supports partial payments against a bill), `expenses`,
and a single-row `settings` table. See `js/db/db.js` for the full schema and
every query used by the UI.

## Notable implementation choices

- **Single-page, hash-routed** app (`#/customers/12`) — no build step, works
  from a plain static file server or any CDN/object storage.
- **Search** uses Fuse.js for fuzzy matching on customers/products; list
  rendering is debounced and re-renders only the list container.
- **Billing** supports manual entry, catalog search, and camera scanning
  (html5-qrcode) against the same cart state, with live subtotal/discount/
  tax/total computed client-side. Selling a material automatically deducts
  from its stock.
- **Low-stock alerts** are derived directly from each material's
  `stock`/`lowStockThreshold` fields — no separate reminders table to keep
  in sync, and they surface right on the dashboard.
- **Receipts** are captured with html2canvas and turned into a PDF with
  jsPDF; sharing uses the Web Share API (`navigator.share`) when available
  and falls back to a direct download.
- **Everything is local-only.** There is no backend; Backup/Restore in
  Settings is the only way to move data between devices.

## Changelog

- Customized from the GearHead bike-mechanic template into MS StoneLine for
  a marble/tile business: bikes → job sites, products split into
  Materials/Services, added stock/low-stock tracking, removed the
  service-reminders module, and rebranded license keys/UI/PWA metadata.
