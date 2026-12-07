# RCD Land Brooky — Web App (prototype)

Desktop web version of the RCD Brooky mobile prototype, with RCD Land branding,
a collapsible left sidebar, and added dashboards. All data is sample data and
resets on reload. Nothing is sent to a server.

## Open it
Double-click `index.html`, or serve the folder:

```bash
cd webb_app && python3 -m http.server 8080   # then open http://localhost:8080
```

The Plus Jakarta Sans font loads from Google Fonts; offline it falls back to the system font.

## Pages (left sidebar)
| Group | Page | What it does |
|---|---|---|
| Dashboards | Overview | Greeting + quick Brooky asks, KPIs, reservations-by-month, my pipeline, expiring reservations, recent activity |
| | Sales Analytics | Project / metric / period filters, stacked monthly bars, scheme mix, funnel, model performance, agent leaderboard, CSV export |
| | Inventory | Availability KPIs, sell-through bar, price list, units-by-block chart, interactive lot map (click an available lot → Compute / Reserve) |
| | Brooky Insights | Requests trend, intents, weekday × hour activity heatmap |
| Workspace | Brooky Chat | Shared project room, Brooky replies with sales-kit files, recipient switch (Brooky / All) |
| | Sales Kit | Price list, brochure, vicinity map, floor plans, sample computation, promos — preview, share, ask Brooky |
| | Computation | Cascading Project › Phase › Block › Lot › Model, payment scheme/term, live estimate, generates PDF into chat |
| | Reservations | Filter/search table, detail drawer (Details · Status timeline · Documents with upload · Payments), 5-step Reserve wizard with availability check |
| Account | Notifications · Links · Profile · Settings | Same as the app, plus **Prototype controls** in Settings (email verified, reservation access, feature flags, offline) |

Every chart has hover tooltips and a **Table** toggle.

## Demo scripts kept from the mobile prototype
- Ask Brooky “BF Townhomes price list” (any project + intent) → files.
- Reserve **BF Townhomes · Phase 1 · Block 1 · Lot 2** → “Unit is not available”.
- Compute **BF Townhomes · Phase 2 · Block 4 · Lot 15** → “no available computation”.

## Files
- `index.html` — shell + icon sprite
- `css/app.css` — theme (RCD green / gold / lime), layout, components
- `js/data.js` — sample projects, inventory, sales, reservations
- `js/charts.js` — small SVG chart kit (line, bars, horizontal bars, sparkline, heatmap)
- `js/app.js` — sign-in, router, all pages
- `assets/` — RCD / Brooky images copied from the Flutter app
