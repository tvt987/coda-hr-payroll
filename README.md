# CodaHR Enterprise v3.0 — Full-Stack `.NET 10` + React 19 Vietnam 2026 Payroll, Salary Bands & ATS Monorepo

Production-grade **Enterprise Vietnam HRIS, 2026 Law No. 109/2025/QH15 Payroll Engine, Organization Salary Band Equity Heatmap, and Drag-and-Drop Kanban ATS Monorepo** engineered with dual-runtime parity across **React 19 / TypeScript (strict)** and a **Clean Architecture `.NET 10` Minimal API**.

- **Live Web App**: https://tvt987.github.io/coda-hr-payroll/
- **Frontend Stack**: React 19 · TypeScript 5.7 (strict) · Vite 6 (code-split lazy chunks) · Tailwind CSS v4 · Vitest (`73` tests)
- **Backend Stack**: `.NET 10` (`CodaHr.Domain` + `CodaHr.Api` + `CodaHr.Api.Tests`) · xUnit + `WebApplicationFactory<Program>` (`33` tests)
- **Infrastructure & Docs**: Multi-stage Dockerfiles · Nginx reverse proxy · Docker Compose (`web` + `api` + `postgres:16-alpine` + `redis:7-alpine`) · OpenAPI 3.1 (`docs/openapi.yaml`) · Architecture Decision Records (`ADR-001`, `ADR-002`)

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser SPA (React 19 · Vite 6 Code-Split)"]
    Nginx["Nginx Reverse Proxy (:3000) · Strict CSP & Gzip"]
    Api[".NET 10 Minimal API (CodaHr.Api :8080)"]
    Domain["CodaHr.Domain · Law 109/2025 Engine & ATS State Machine"]
    Pg[("PostgreSQL 16 (:5432)")]
    Redis[("Redis 7 (:6379)")]

    Browser -->|"HTTPS / Static Assets & /api/v1/*"| Nginx
    Nginx -->|"/api/v1/* & /health"| Api
    Api --> Domain
    Api --> Pg
    Api --> Redis
```

---

## Key Capabilities (v3.0 Enterprise)

### 1. Frontend Deep Craft (Enterprise Daylight `#f7f8fa` · Strict CSP · Zero-Sink DOM)
- **2026 Vietnam Law No. 109/2025/QH15 Payroll Calculator (`src/engines/payroll2026.ts`)**:
  - Exact 5 progressive PIT brackets (`5%`, `10%`, `20%`, `30%`, `35%`), `15,500,000 VND` self deduction, `6,200,000 VND` dependent deduction, `50,600,000 VND` BHXH/BHYT ceiling, and Decree 293/2025 4-region minimum wages (`5.31M` / `4.73M` / `4.14M` / `3.70M`) with `20×` BHTN ceilings.
  - Real-time side-by-side comparison vs Legacy 2025 Law (7 brackets, `11M` / `4.4M`) + binary-search **Net → Gross** solver (`<= 1 VND` error) + **23.5% Employer Cost** breakdown (`17.5%` BHXH, `3.0%` BHYT, `1.0%` BHTN, `2.0%` Trade Union).
- **Pointer Drag-and-Drop Kanban ATS + Offer Gross↔Net 2026 Modeler (`src/components/AtsKanbanBoard.tsx`)**:
  - Smooth pointer drag-and-drop across 5 hiring stages (`Applied → Technical Screen → System Design → Offer Extended → Hired`) with full keyboard (`ArrowLeft` / `ArrowRight` / `Enter`) and button accessibility.
  - Clicking any candidate card opens the **Offer Gross↔Net 2026 Compensation Modeler**, solving bidirectional Gross↔Net take-home, 2025-vs-2026 PIT savings, salary band compliance, and full **23.5% Employer Cost** + 13th-month annual CTC.
- **Organization Salary Band & Equity Heatmap (`src/engines/salaryBandEngine.ts` + `src/components/SalaryBandHeatmap.tsx`)**:
  - Compares Engineering, Product, Sales, and Operations against Vietnam 2026 P25/P50/P75 market percentiles via interactive SVG band scatter plots and a 4×4 compa-ratio equity matrix.
  - Highlights compa-ratio outliers (`< 0.85` retention risk / `> 1.15` over-band) and simulates annual merit raise budgets (base merit %, retention catch-up boost %, over-band cap, and annual 23.5% CTC budget ceiling).
- **Annual PIT Finalization, Batch Payroll & Formula-Safe Bank CSVs**:
  - Full-year *Quyết toán thuế TNCN 2026* (`186M` self / `74.4M` dependent) with 13th-month Tet & KPI bonus refund/due analysis.
  - 1-click **MBBank Biz** & **Vietcombank VCB DigiBiz** bulk transfer CSV export with mandatory **UTF-8 BOM** and RFC 4180 + Excel CSV formula-injection protection.
  - Multi-bucket Labor Code 2019 Art. 98 OT tax-exemption engine + offline-safe inline SVG EMVCo NAPAS 247 **MBBank VietQR**.

### 2. Clean Architecture `.NET 10` Backend (`backend/CodaHr.sln`)
- `backend/src/CodaHr.Domain/`: Authoritative C# implementation of Vietnam Law 109/2025 5-bracket PIT, Decree 293/2025 regional ceilings, `<= 1 VND` binary-search Net→Gross solver, batch payroll + `23.5%` employer liability ledger, and strict ATS stage state machine.
- `backend/src/CodaHr.Api/`: Minimal API with RFC 7807 `ProblemDetails` validation & security headers:
  - `GET /health`
  - `GET /api/v1/payroll/constants`
  - `POST /api/v1/payroll/gross-to-net`
  - `POST /api/v1/payroll/net-to-gross`
  - `POST /api/v1/payroll/batch-run`
  - `GET /api/v1/ats/candidates`
  - `POST /api/v1/ats/candidates/{id}/transition`
- `backend/tests/CodaHr.Api.Tests/`: `33` xUnit + `WebApplicationFactory<Program>` integration & domain parity tests (`TreatWarningsAsErrors=true`).

---

## Architecture Documentation

- **OpenAPI 3.1 Specification**: [`docs/openapi.yaml`](docs/openapi.yaml)
- **ADR-001**: [`docs/ADR-001-Vietnam-2026-Law109-Tax-Engine.md`](docs/ADR-001-Vietnam-2026-Law109-Tax-Engine.md)
- **ADR-002**: [`docs/ADR-002-FormulaSafe-Payroll-CSV-Security.md`](docs/ADR-002-FormulaSafe-Payroll-CSV-Security.md)

---

## Local Development & Docker Compose

### Option A: Full-Stack Docker Compose (`web` + `api` + `postgres` + `redis`)
```bash
docker compose up --build -d
# Web SPA + Nginx Proxy: http://localhost:3000
# .NET 10 API Health:    http://localhost:8080/health
```

### Option B: Run Frontend & `.NET 10` Backend Directly
```bash
# 1. Frontend (React 19 + Vite 6 + Vitest)
npm ci
npm test
npm run build
npm run dev

# 2. Backend (.NET 10 SDK)
dotnet test backend/CodaHr.sln
dotnet run --project backend/src/CodaHr.Api/CodaHr.Api.csproj
```

---

## Verification & Bundle Benchmark Table

| Verification Gate | Result | Details |
| :--- | :--- | :--- |
| **Gate 1 — Frontend Vitest Suite** | **73 / 73 PASSED** | `52` core payroll/PIT/ATS/CSV/VietQR tests + `21` salary band, merit budget & offer modeler tests |
| **Gate 2 — Production Bundle Split** | **0 TS / Vite Errors** | Entry `index.js`: **82.63 kB** (`21.04 kB` gzip) · `react.js`: `223.19 kB` · `engines.js`: `38.59 kB` · Lazy chunks: `AtsKanbanBoard` (`30.72 kB`), `SalaryBandHeatmap` (`20.25 kB`), `PayslipPrintModal` (`8.96 kB`), `VietQrCheckoutModal` (`4.01 kB`) |
| **Gate 3 — `.NET 10` xUnit Suite** | **33 / 33 PASSED** | `dotnet test backend/CodaHr.sln` (`0` warnings, `0` errors) with `WebApplicationFactory<Program>` across all 5 PIT tiers, `<= 1 VND` Net→Gross roundtrip, 4-region BHTN caps, batch payroll & `400` ATS transition guards |
| **Gate 4 — Playwright Headless E2E** | **100% PASSED** | Desktop `1440×900` & Mobile `390×844`: `0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow across all 7 workspace tabs + Drag-Drop ATS + Offer Modeler + Merit Simulator |
| **Security & Static Hygiene** | **0 Violations** | Strict CSP + `Referrer-Policy` + `X-Content-Type-Options: nosniff`, `0` XSS DOM sinks, `0` UI emojis, UTF-8 BOM + CSV formula neutralization |

---

Engineered by **Truong Van Tinh** · Solution Architect · [TVT Studio](https://github.com/tvt987)
