# MedMesh — Healthcare Medicine Supply Intelligence Platform

**MedMesh** is a clean, minimal, zero-configuration React web application built to prevent medicine shortages across multi-facility healthcare networks before stock runs out. It runs completely locally in the browser using realistic simulated data and explainable forecasting algorithms — requiring no external databases, backend hosting, or API keys.

> **Demonstration System Notice:** MedMesh uses simulated healthcare inventory data and local browser-based demonstration authentication (`localStorage`). It is not connected to a live hospital network.

---

## Core Capabilities

- **Supply Overview Dashboard:** 4 focused KPI indicators, top priority redistribution spotlight, facility inventory comparison chart, 30-day consumption trend, and an immediate-attention shortage table.
- **Smart Resource Redistribution:** Matches surplus facilities with predicted shortages using FEFO shelf-life validation, transit times, and cold-chain checks — with a complete human-in-the-loop approval workflow (`Review & Approve` → `Dispatch` → `Confirm Delivery`) that atomically updates both facilities' inventories.
- **Stockout Prediction:** Explainable weighted moving-average burn-rate forecasting (`60% 7-day avg + 40% 30-day avg`) across 3, 7, and 14-day horizons with transparent calculation breakdowns and 30-day consumption curves.
- **Medicine Expiry Monitoring:** Tracks expired and 15/30/60-day expiring batches, estimates wastage exposure, blocks expired batches from transfer, and links near-expiry stock directly to redistribution.
- **Medicine Inventory Management:** Batch-level CRUD, quick stock adjustments with negative-inventory validation, search/filter/sort/pagination, and CSV import & export.
- **Healthcare Facility Management:** 6 preloaded facilities with health scores, add/edit/deactivate workflows, facility inventory inspection, and side-by-side comparison.
- **Procurement Recommendations:** Prioritizes internal redistribution before recommending external purchase orders, highlighting true network-wide deficits (e.g. Norepinephrine, Vancomycin) with order approval and inventory receipt.
- **Local AI Decision Assistant:** Plain-language operational Q&A computed directly over live application state with structured tables, metrics, and direct action links.
- **Essential Alerts & Notifications:** Filterable live alerts for critical shortages, expiring/expired batches, redistribution matches, and urgent procurement.

---

## Preloaded Demonstration Scenario

| Medicine | Facility A (Metro General) | Facility B (Eastside Regional) | Facility C (Harborview Clinic) |
|---|---:|---:|---:|
| **Medicine X — Ceftriaxone 1g IV** | **5 vials** *(Critical ~1.3d)* | **100 vials** *(40 expiring in 18d + 60 fresh)* | **20 vials** *(Healthy)* |
| **Medicine Y — Insulin Glargine** | **80 pens** *(Surplus, 30 expiring in 23d)* | **10 pens** *(Critical ~3.1d)* | **15 pens** *(High Risk)* |
| **Medicine Z — Epinephrine 1mg** | **20 injectors** *(Healthy)* | **15 injectors** *(High Risk)* | **120 injectors** *(Surplus, 45 expiring in 26d)* |

Also includes procurement-only shortages (**Norepinephrine 4mg/4mL** & **Vancomycin 1g IV**) and **2 already-expired batches** strictly blocked from transfers.

---

## Technology Stack

- **Frontend:** React 18 (JavaScript ES6+), Vite 6, Tailwind CSS 3
- **Routing & Charts:** React Router v6, Recharts, Lucide React
- **Design System:** MedMesh Clinical (designed with Google Stitch — Deep Navy `#0B192C`, Clinical Teal `#0D9488`, Serene Alabaster `#F7F9FB`, Plus Jakarta Sans)
- **Persistence & Intelligence:** Browser `localStorage` + local explainable JavaScript engine (`src/intelligence/engine.js`, `src/intelligence/assistant.js`)

---

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## Demo Accounts (Password: `demo123`)

| Role | Name | Email |
|---|---|---|
| **System Administrator** | Dr. Elena Vance | `admin@medmesh.demo` |
| **Facility Manager** | Marcus Chen | `facility@medmesh.demo` |
| **Inventory Manager** | Priya Nair | `inventory@medmesh.demo` |

Switch roles or reset demo data anytime from the top-right user menu.

---

## Deployment (Vercel)

Preconfigured with `vercel.json` for zero-config static SPA deployment on Vercel (`Build Command: npm run build`, `Output Directory: dist`).
