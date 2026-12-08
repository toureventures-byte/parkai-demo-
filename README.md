# ParkGrid Web (`parkgrid-web`)

Frontend web application for **ParkGrid**, built with React 19, TypeScript, Vite, and Tailwind CSS. It connects to `parkgrid-backend` for Voice AI Intercom operations, multi-tenant role-based access control, automated parking revenue-leakage audits, monthly parker management, and AI operational summaries.

## Key Features

- **Voice AI Intercom (`/app/intercom`)**:
  - **Call log**: Filterable call history (`Today`, `Last 7 days`, `Last 30 days`, lane, reason, decision, free-text search) with KPI cards (`Today's auto-opens` cap gauge, autonomous resolution rate, human transfers, p95 gate latency) and a slide-over `CallDetailDrawer` displaying parsed transcript turns and authenticated audio playback (`Blob URL` stream).
  - **Lanes & routing**: Configure physical entry/exit lanes, E.164 SIP DID/extension routing, and PARCS gate controllers (`Simulation mode`, `Flash`, `HUB / ZEAG`, `SKIDATA`) with active/paused toggles.
  - **Policy & limits**: Manage automated answering, E.164 fallback transfer number, bilingual `EN`/`ES` support, automated gate-open motifs (`Lost ticket`, `Validation issue`, `Insufficient funds`), daily auto-open safety caps, and hardware timeout bounds (`1000-5000 ms`).
- **Multi-format Export Ingestion (`/app/data`)**: Parses CSV/TSV/TXT (`papaparse`), `.xlsx`/`.xlsm` spreadsheets (`read-excel-file/universal`), and PDF activity reports (`pdfjs-dist`) directly in the browser.
- **Automated Audit & Insights (`/app/insights`)**: Computes property KPIs, daily charts (`recharts`), revenue/comp/variance findings, and downloadable PDF reports (`jspdf`).
- **Monthly Parkers (`/app/monthly`)**: Tracks active rosters, billing balances, overdue accounts, and payment history.
- **Ask ParkGrid (`/app/assistant`)**: Connects to `parkgrid-backend` (`/api/v1/facilities/:id/summary` and `/api/v1/facilities/:id/chat`) using JWT authentication with automatic token refresh, falling back to deterministic local audit summaries and Q&A (`autoSummary`, `offlineAnswer`) when offline.

## Responsive Navigation & Mobile Support

- **Desktop (`>= 1024px`)**: Collapsible left sidebar organized into two operational sections (`Operations`: `Voice AI`, `Monthly parkers`; `Audit & Data`: `Insights & audit`, `Upload data`, `Ask ParkGrid`) paired with a global facility selector and role menu in the top bar.
- **Tablet (`768px`)**: Compact sidebar navigation, 2x2 KPI grids, and adaptive table/filter wrapping.
- **Mobile (`320px` - `767px`)**: Fixed bottom navigation bar (`Voice`, `Monthly`, `Insights`, `Upload`, `Ask`) with `>= 44px` touch targets, stacked card layouts replacing wide tables, and full-screen drawers/modals.

## Role-Based Access Control (RBAC)

Access to organization facilities and Voice AI mutations is hydrated from `/api/v1/auth/me` (`active_organization.role`):

| Role | Call log & Audio | Insights, Monthly & Ask | Lanes & Policy Mutations |
| :--- | :--- | :--- | :--- |
| `Owner` | Read | Read / Write | Read / Write |
| `Manager` | Read | Read / Write | Read / Write |
| `Auditor` | Read | Read | Read-only (mutations disabled) |
| `Viewer` | Read | Read | Read-only (mutations disabled) |

## Prerequisites

- Node.js 20+ and npm
- Optional for local offline/demo mode, required for production & Voice AI Intercom: a running `parkgrid-backend` (Django Ninja) instance

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file from the template:

   ```bash
   cp .env.example .env
   ```

   Configure `.env`:
   - `VITE_API_BASE_URL`: Backend base URL (`http://localhost:8000` locally, HTTPS API origin in production).
   - `VITE_GOOGLE_CLIENT_ID`: Google OAuth 2.0 Client ID for Google Identity Services.

3. Start the development server:

   ```bash
   npm run dev
   ```

   By default, the Vite dev server (`vite.config.ts`) proxies `/api/v1` requests to `http://localhost:8000`.

## Available Scripts

Scripts defined in `package.json`:

- `npm run lint` - Run `oxlint` static analysis across the codebase
- `npm run build` - Type-check with TypeScript and build production assets (`tsc -b && vite build`)
- `npm run dev` - Start the Vite development server (`vite`)
- `npm run preview` - Preview the production build locally (`vite preview`)

Sample data verification scripts (via `tsx`):

- `npx tsx scripts/check-detect.ts public/sample` - Verify file type and column detection on the sample pack
- `npx tsx scripts/check-analyze.ts public/sample` - Verify KPI computation and audit findings on the sample pack

## Security & Architecture Notes

- **Backend-Unified AI (`api/ai.js` removed)**: Legacy serverless proxies have been removed. All live AI summary and chat requests go through the authenticated Django Ninja backend (`parkgrid-backend`), with deterministic local fallbacks when offline.
- **Hardened Spreadsheet Parsing (`xlsx` removed)**: The `xlsx` (`0.18.5`) dependency has been removed to eliminate prototype pollution and ReDoS risks. Modern `.xlsx` and `.xlsm` files are parsed with `read-excel-file/universal`.
- **Authenticated Audio Streaming**: Voice AI call recordings are fetched with `Authorization: Bearer <token>` and `X-Organization-ID` headers into a short-lived local `Blob URL` revoked on drawer close, without exposing raw provider URLs or tokens in query strings.
- **Human-Readable Error Boundary**: Uncaught rendering errors display a clean recovery screen via `ErrorBoundary` without exposing raw stack traces.
