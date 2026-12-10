# MedMesh — Healthcare Medicine Supply Intelligence Platform

> **Zero preventable stockouts. Zero expired medicine.**  
> Predictive stockout forecasting, FEFO expiry rescue, interactive regional supply topology, human-in-the-loop inter-facility redistribution, What-If stress simulation, and a context-aware AI Decision Assistant — localized for **Indian healthcare networks (`₹` INR)**, built with **Supabase Auth & Postgres persistence**, and configured for **zero-config Vercel deployment**.

[![React](https://img.shields.io/badge/React-18-149eca?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_Postgres-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com)
[![Deploy with Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-0d9488.svg)](./LICENSE)

---

## 1. Chosen Vertical & Personas

- **Challenge Vertical:** **Healthcare Supply Chain & Pharmacy Operations Intelligence (India)**
- **Target Operational Personas:**
  1. **System Administrator (`Dr. Ananya Rao`):** Oversees network-wide resilience across 6 regional Karnataka hospitals, authorizes cross-facility transfers, runs What-If stress simulations, and optimizes procurement spend in INR (`₹`).
  2. **Facility Manager (`Vikram Menon` — Facility A, Victoria Metro General Hospital, Bengaluru):** Focuses on site-level critical shortages (e.g., Ceftriaxone 1g IV), inbound transfers, and local runway protection.
  3. **Inventory Manager (`Priya Nair` — Facility B, Whitefield Regional Medical Center, Bengaluru):** Manages batch-level CRUD, FEFO near-expiry rotation, CSV imports/exports, expired batch quarantine, and transfer dispatches.

Regional hospital networks routinely face an operational paradox: one hospital runs out of an essential antibiotic or cold-chain biologic within days while a sister facility 24 km away holds a large surplus—often with batches nearing expiry. MedMesh unifies forecasting, expiry intelligence, constrained redistribution, stress testing, and context-aware decision assistance into a single zero-flash workspace.

---

## 2. Approach & Decision Logic

MedMesh uses a **deterministic, fully explainable statistical & constraint-based intelligence engine** (`src/intelligence/engine.js`) paired with a **context-aware natural-language Decision Assistant** (`src/intelligence/assistant.js`). Every recommendation surfaces a structured **"Why MedMesh Recommends This"** card (*Root Cause*, *Affected Facilities*, *Risk Impact*, *Recommended Action*).

### Core Algorithms & Safety Rules

1. **Weighted Consumption & 21-Day Stockout Forecasting**
   - Blends recent demand velocity with historical baseline to detect spikes early:
     $$\text{Daily Burn} = (0.60 \times \text{7-Day Avg} + 0.40 \times \text{30-Day Avg}) \times \text{Simulation Multiplier}$$
   - Excludes all expired batches from usable inventory.
   - Projects a **21-day depletion curve** against each facility's safety stock floor (`Safety Stock Days × Daily Burn`), classifying positions across **Critical (≤3d)**, **High (4–7d)**, **Elevated (8–14d)**, and **Healthy** tiers.

2. **FEFO Expiry Intelligence & Hard Safety Guards**
   - Audits batches across `Expired`, `≤7d`, `≤15d`, `≤30d`, and `≤60d` windows and computes avoidable wastage in `₹`:
     $$\text{Projected Wastage} = \max\left(0,\; \text{Batch Qty} - \lfloor\text{Days Until Expiry} \times \text{Local Daily Burn}\rfloor\right)$$
   - **Expired Quarantine Guard:** Already-expired batches are strictly blocked from redistribution proposals and transfer approvals.
   - **Post-Transit Shelf-Life Guard:** Candidate batches must retain $\ge 10\text{ days}$ of usable shelf life after transit, and transfer quantities are capped to what the recipient can consume before expiry.
   - **Cold-Chain Integrity Guard:** Temperature-sensitive medicines (2–8°C, e.g., Insulin Glargine) require both a cold-chain courier route and a refrigerated destination facility. Non-cold-chain **Facility F (Chikballapur Rural Health Hub)** is automatically protected and logged in `blockedRedistributions`.
   - **Donor Safety Reserve & Stock Reservation:** Outgoing pending/in-transit transfers reserve batch stock immediately to prevent double-allocation, while preserving donor safety buffers.

3. **Redistribution-First Procurement Planning**
   - Evaluates viable internal transfers **before** recommending external supplier purchase orders.
   - Shortages resolved via internal redistribution are automatically deferred from purchasing while tracking **Avoided Procurement Spend (`₹`)**.
   - True network-wide deficits with zero transferable surplus (e.g., **Norepinephrine 4mg/4mL** & **Vancomycin 1g IV**) trigger prioritized supplier POs with lead-time-adjusted reorder dates.

4. **Real-Time What-If Stress Simulator**
   - Applies live demand multipliers (`1.0x–3.0x`) and supplier lead-time delays (`0–+14d`) scoped to any facility or medicine category, recalculating baseline-vs-simulated runway deltas, newly critical alerts, Network Resilience Index (0–100), and an **AI Mitigation Playbook** across the entire platform.

5. **Context-Aware AI Decision Assistant (Full Page + Global Slide-Over Drawer)**
   - Reads live application state, active What-If simulation parameters, and the signed-in user's **role and assigned facility** to deliver tailored answers with metrics, tables, and deep action links.

---

## 3. How the Solution Works

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         MedMesh React SPA (Vite)                          │
├───────────────────────────────────────────────────────────────────────────┤
│  AppContext (Supabase Auth & Postgres Sync + Offline Local Fallback)      │
│      ├── src/lib/supabase.js            → Supabase client & session sync  │
│      ├── src/intelligence/engine.js     → Forecasting, FEFO, Routing, POs │
│      ├── src/intelligence/assistant.js  → Role & Simulation-Aware Q&A     │
│      └── src/utils/csv.js               → RFC-4180 CSV + Formula Guard    │
├───────────────────────────────────────────────────────────────────────────┤
│  Workspaces (Zero-Flash Synchronous Navigation)                           │
│  • Overview Dashboard   → Resilience Ring, 6-Node SVG Topology, KPIs      │
│  • Smart Redistribution → Filter Chips, WhyAI Cards, Live-Impact Modal    │
│  • Stockout Forecasts   → Horizon Filters, 21-Day Depletion vs Safety     │
│  • Expiry Monitor       → FEFO Buckets, Wastage Exposure (₹), Quarantine  │
│  • What-If Simulator    → Stress Presets, Sliders, Baseline vs Sim Chart  │
│  • Procurement Planner  → Redistribution-First POs, Approval, CSV Export  │
│  • Inventory & Facilities → Batch CRUD, Adjustments, CSV Import/Export    │
│  • Ask MedMesh AI       → Global Slide-Over Drawer + Full Assistant View  │
└───────────────────────────────────────────────────────────────────────────┘
```

### Preloaded Regional Hospital Benchmark Scenario (South India Network)

| Benchmark Medicine | Facility A (Victoria Metro) | Facility B (Whitefield Regional) | Facility C (Jayanagar Clinic) | Smart AI Action |
| :--- | :--- | :--- | :--- | :--- |
| **Medicine X — Ceftriaxone 1g IV** | **5 vials** *(Critical ~1.3d)* | **100 vials** *(40 exp in 18d + 60 fresh)* | 20 vials *(Healthy)* | FEFO transfer **B → A** · resolves stockout & rescues expiring vials |
| **Medicine Y — Insulin Glargine (2–8°C)** | **80 pens** *(Surplus, 30 exp in 23d)* | **10 pens** *(Critical ~3.1d)* | 15 pens *(High Risk)* | Cold-chain verified transfer **A → B** |
| **Medicine Z — Epinephrine 1mg** | 20 injectors *(Healthy)* | 15 injectors *(High Risk)* | **120 injectors** *(45 exp in 26d)* | FEFO transfer **C → B** · prevents wastage |

Also models **Facility D (Hebbal Surgical & ICU)**, **Facility E (Mysuru Pediatric & Maternity Care)**, non-cold-chain **Facility F (Chikballapur Rural Health Hub)**, network-wide deficits (**Norepinephrine** & **Vancomycin**), and **2 already-expired batches** quarantined from transfer.

---

## 4. Assumptions Made

1. **Seeded Baseline Dataset:** Initial inventory quantities, 30-day consumption histories (generated deterministically via a seeded function), unit prices in INR (`₹`), and inter-facility courier transit times are anchored to the current local date so stockout and expiry windows remain accurate on any evaluation date.
2. **Dual-Mode Persistence (Supabase + Local Fallback):** When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured, MedMesh authenticates via **Supabase Auth** and syncs workspace state to **Supabase Postgres** (`medmesh_workspaces`) with Row-Level Security. When unset (e.g., fresh local run without cloud credentials), it seamlessly falls back to local browser persistence.
3. **Deterministic Explainable Intelligence:** All forecasting, optimization, and natural-language Q&A execute deterministically over live application state for 100% numeric accuracy, instant latency, and zero hallucination risk.
4. **Non-Clinical Scope:** MedMesh uses simulated pharmacy stock records and does not store protected health information (PHI) or connect to live hospital ERP/EMR systems.

---

## 5. Connecting Supabase (Auth & Postgres Persistence)

1. Create a free project at [supabase.com](https://supabase.com).
2. In your Supabase Dashboard, open **SQL Editor → New Query**, paste the contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**. This creates:
   - `public.profiles` (linked to `auth.users` with RLS policies and an automatic signup trigger)
   - `public.medmesh_workspaces` (JSONB regional supply state synced per authenticated operator with RLS)
3. In Supabase **Project Settings → API**, copy your **Project URL** and **anon public key**.
4. Copy `.env.example` to `.env` locally (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   ```
5. Restart `npm run dev` — the sidebar status indicator automatically switches to **Supabase Connected** and the Sign-In page unlocks cloud account registration & cross-device state sync.

---

## 6. Evaluation Focus Areas

| Focus Area | Implementation Highlights |
| :--- | :--- |
| **Code Quality** | Clean modular architecture (`data/`, `intelligence/`, `lib/`, `context/`, `components/`, `pages/`, `utils/`, `tests/`, `supabase/`), pure deterministic engine functions, zero unused files. |
| **Security** | Supabase Row-Level Security (RLS) in `supabase/schema.sql`, CSV formula-injection neutralization (`CWE-1236`), bounded CSV imports, strict production headers in `vercel.json` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), zero committed secrets. |
| **Efficiency** | Zero-flash synchronous page transitions, Vite manual vendor/supabase/charts/icons chunk splitting, `useMemo`/`useCallback` derivation, debounced Supabase upserts, immutable 1-year asset caching in `vercel.json`. |
| **Testing** | Zero-dependency automated test suite (`npm test` via Node.js native test runner) validating forecasting, INR currency formatting, FEFO guards, cold-chain blocking, redistribution-first procurement, What-If simulation, role-aware assistant Q&A, and CSV security. |
| **Accessibility** | Native `<dialog>` modals and slide-over AI drawer (`showModal()`, `closedby="any"` + fallback, `overscroll-behavior: contain`), Skip-to-Main-Content link, dynamic route `<title>` updates, keyboard-navigable SVG Topology Map, `scope="col"` table headers, and `prefers-reduced-motion` support. |
| **Problem Alignment** | Directly addresses Indian regional hospital stockouts, expiry wastage in `₹`, cold-chain integrity, supply disruption stress testing, and role-based decision making. |

---

## 7. Running Locally & Testing

**Prerequisites:** Node.js `>= 20` and npm.

```bash
# 1. Install dependencies
npm install

# 2. Run automated test suite
npm test

# 3. Start local development server
npm run dev

# 4. Build & preview production bundle
npm run build
npm run preview
```

---

## 8. Deploying to Vercel

MedMesh is pre-configured for **Vercel** via [`vercel.json`](./vercel.json):

1. Push this repository to a **public GitHub repository** on a single branch (`main`).
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. *(Optional for Cloud Auth/Storage)* Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Project Settings → Environment Variables**.
4. Click **Deploy** — Vercel auto-detects Vite (`npm run build` → `dist`), applies SPA rewrites, immutable asset caching, and security headers automatically.

---

## License

Released under the [MIT License](./LICENSE).
