# CodaHR Enterprise v4.0 — Global EOR Comparator, 4-Year ESOP Tax Lab, Vietnam 2026 Payroll & `.NET 10` HRIS Monorepo

Production-grade **Enterprise Global Compensation & Vietnam HRIS Monorepo** combining a **Rippling/Deel Global EOR vs Local Entity vs Direct B2B Cost Comparator (VN / SG / DE / US)**, a **4-Year Startup Equity / ESOP Vesting & 1-Year Cliff Exit Tax Simulator**, **Vietnam 2026 Law No. 109/2025/QH15 Payroll & Annual PIT Finalization**, **Org Salary Band Equity Heatmap**, and **Drag-and-Drop Kanban ATS** — engineered with bit-for-bit mathematical parity across **React 19 / TypeScript (strict)** and a **Clean Architecture `.NET 10` Minimal API**.

- **Live Web App**: https://tvt987.github.io/coda-hr-payroll/
- **Frontend Stack**: React 19 · TypeScript 5.7 (strict) · Vite 6 (`React.lazy` + `manualChunks`) · Tailwind CSS v4 · Vitest (`99` tests)
- **Backend Stack**: `.NET 10` (`CodaHr.Domain` + `CodaHr.Api` + `CodaHr.Api.Tests`) · xUnit + `WebApplicationFactory<Program>` (`53` tests, `TreatWarningsAsErrors=true`)
- **Infrastructure & Docs**: Multi-stage Dockerfiles · Nginx reverse proxy · Docker Compose (`web` + `api` + `postgres:16-alpine` + `redis:7-alpine`) · OpenAPI 3.1 (`docs/openapi.yaml`) · Architecture Decision Records (`ADR-001`, `ADR-002`)

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser SPA (React 19 · Vite 6 Lazy Chunks < 85 kB Entry)"]
    Nginx["Nginx Reverse Proxy (:3000) · Strict CSP & Gzip"]
    Api[".NET 10 Minimal API (CodaHr.Api :8080)"]
    Domain["CodaHr.Domain · Global EOR · ESOP Cliff · Law 109/2025 · ATS"]
    Pg[("PostgreSQL 16 (:5432)")]
    Redis[("Redis 7 (:6379)")]

    Browser -->|"HTTPS / Static Assets & /api/v1/*"| Nginx
    Nginx -->|"/api/v1/* & /health"| Api
    Api --> Domain
    Api --> Pg
    Api --> Redis
```

---

## Key Capabilities (v4.0 Enterprise)

### 1. Rippling / Deel Global EOR vs Local Entity vs Direct B2B Comparator (`globalEorEngine.ts` + lazy `GlobalEorLab.tsx`)
- Benchmarks hiring a **Senior Engineer / Remote Architect** across **4 global jurisdictions**:
  - **Vietnam (Ho Chi Minh City)**: `21.5%` mandatory employer social contributions (`17.5%` BHXH + `3.0%` BHYT capped at `50.6M VND/mo`, `1.0%` BHTN capped at `106.2M VND/mo`).
  - **Singapore (CBD)**: `17.0%` Employer CPF (capped at `SGD 8,000/mo` Ordinary Wage ceiling) + Skills Development Levy (`SDL`).
  - **Germany (Berlin)**: `20.5%` statutory employer social security (`9.3%` Pension + `1.3%` Unemployment + `8.1%` Health + `1.8%` Long-Term Care with 2026 BBG caps).
  - **United States (San Francisco, CA)**: FICA (`6.2%` OASDI capped at `$176.1k` + `1.45%` uncapped Medicare) + FUTA/CA SUTA + Employer Group Healthcare (`$12k/yr` configurable).
- Compares **Local Entity Statutory Payroll** vs **Deel/Remote Global EOR (`$599/mo` configurable)** vs **Direct B2B Remote Contractor (`$0` payroll overhead)** with an interactive **SVG 4-Country Total Employer Cost & Savings Bar Chart**, entity setup break-even headcount, and live team-size scaling (`1–20` engineers) highlighting **`-62.1%` savings (`$127,808/yr` per architect)** for a Senior Vietnam B2B Remote Architect vs US SF onshore.

### 2. 4-Year Startup Equity / ESOP Vesting & 1-Year Cliff Tax Simulator (`esopVestingEngine.ts` + `EsopVestingPanel.tsx`)
- Models **Option Grant (`10,000 – 250,000` shares)**, **Exercise Strike Price (`$0.50 – $5.00`)**, **Current 409A FMV**, **Projected Exit Multiple (`2× – 15×`)**, and **4-Year / 12-Month Cliff (`25%` unlock at Month 12 + `1/48th` monthly ramp)**.
- Compares **Vietnam `0.1%` Securities Transfer Tax** vs **US `20%` Federal Long-Term Capital Gains Tax** side by side via an interactive **SVG 48-Month Cumulative Vested Equity & Net Exit Payout Curve** with an explicit **Month-12 Cliff Jump Marker**, interactive month scrubber (`M0–M48`), and 4-year milestone ledger.

### 3. Enterprise Vietnam 2026 HRIS Suite (Daylight `#f7f8fa` · Strict CSP · Zero-Sink DOM)
- **Vietnam Law No. 109/2025/QH15 Payroll Calculator (`src/engines/payroll2026.ts`)**: 5 progressive PIT tiers (`5%–35%`), `15.5M / 6.2M` deductions, `50.6M` BHXH/BHYT ceiling, Decree 293/2025 4-region minimum wages & `20×` BHTN ceilings, `<= 1 VND` binary-search Net→Gross solver, and `23.5%` Employer Cost breakdown.
- **Organization Salary Band & Equity Heatmap (`SalaryBandHeatmap.tsx`)**: Benchmarks Engineering, Product, Sales & Operations against Vietnam 2026 P25/P50/P75 percentiles with compa-ratio outlier detection (`< 0.85` / `> 1.15`) and annual merit budget CTC simulation.
- **Pointer Drag-and-Drop Kanban ATS + Offer Modeler (`AtsKanbanBoard.tsx`)**: Smooth 5-stage candidate pipeline with keyboard accessibility and integrated 2026 Offer Gross↔Net compensation modeling.
- **Annual PIT Finalization, Formula-Safe Bank CSVs & MBBank VietQR**: Full-year *Quyết toán thuế TNCN 2026*, 1-click **MBBank Biz / VCB DigiBiz** bulk salary CSVs (UTF-8 BOM + CSV formula neutralization), Labor Code 2019 Art. 98 OT tax-exemption calculator, and offline-safe inline SVG EMVCo NAPAS 247 **MBBank VietQR (BIN 970422)**.

### 4. Clean Architecture `.NET 10` Backend (`backend/CodaHr.sln`)
- `backend/src/CodaHr.Domain/`: Authoritative C# domain engines (`GlobalEor`, `Equity`, `Payroll`, `Ats`) with exact numeric parity against the TypeScript engines.
- `backend/src/CodaHr.Api/`: Minimal API with RFC 7807 `ProblemDetails` validation & strict security headers:
  - `GET /health`
  - `GET /api/v1/payroll/constants`
  - `POST /api/v1/payroll/gross-to-net`
  - `POST /api/v1/payroll/net-to-gross`
  - `POST /api/v1/payroll/batch-run`
  - `GET /api/v1/ats/candidates`
  - `POST /api/v1/ats/candidates/{id}/transition`
  - `POST /api/v1/global/eor-compare` *(v4.0)*
  - `POST /api/v1/equity/esop-schedule` *(v4.0)*
- `backend/tests/CodaHr.Api.Tests/`: `53` xUnit + `WebApplicationFactory<Program>` integration & domain parity tests (`0` warnings, `TreatWarningsAsErrors=true`).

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
| **Gate 1 — Frontend Vitest Suite** | **99 / 99 PASSED** | `52` core payroll/PIT/ATS/CSV/VietQR + `21` salary band/merit + `26` Global EOR (VN/SG/DE/US) & 4-Year ESOP cliff tax tests |
| **Gate 2 — Production Bundle Split** | **0 TS / Vite Errors** | Entry `index.js`: **83.53 kB** (`21.32 kB` gzip, `< 95 kB` budget) · Lazy chunks: `GlobalEorLab` (`42.83 kB`), `global-eor-engines` (`10.49 kB`), `AtsKanbanBoard` (`30.72 kB`), `SalaryBandHeatmap` (`20.25 kB`) |
| **Gate 3 — `.NET 10` xUnit Suite** | **53 / 53 PASSED** | `dotnet test backend/CodaHr.sln` (`0` warnings, `0` errors) across Payroll, Batch, ATS state machine, `POST /api/v1/global/eor-compare` & `POST /api/v1/equity/esop-schedule` |
| **Gate 4 — Playwright Headless E2E** | **100% PASSED** | Desktop `1440×900` & Mobile `390×844` against `vite preview`: `0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow + live Global EOR, ESOP Cliff SVG & core HRIS interactive checks + visual screenshot verification |
| **Security & Static Hygiene** | **0 Violations** | Strict CSP + `Referrer-Policy` + `X-Content-Type-Options: nosniff`, `0` XSS DOM sinks (`dangerouslySetInnerHTML`/`innerHTML`/`eval`), `0` UI emojis, `0` custom cursors, UTF-8 BOM + CSV formula neutralization |

---

Engineered by **Truong Van Tinh** · Solution Architect · [TVT Studio](https://github.com/tvt987)
