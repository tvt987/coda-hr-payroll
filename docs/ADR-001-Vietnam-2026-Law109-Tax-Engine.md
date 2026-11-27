# ADR-001: Vietnam 2026 Law No. 109/2025/QH15 Tax Engine & Dual-Runtime Parity

- **Status**: Accepted
- **Date**: 2026-11-28
- **Author**: Truong Van Tinh (Principal Solution Architect)
- **Scope**: `src/engines/payroll2026.ts` (TypeScript) and `backend/src/CodaHr.Domain/Payroll/VietnamPayrollEngine.cs` (.NET 10)

---

## 1. Context

Vietnam's **Personal Income Tax Law No. 109/2025/QH15** and **Decree No. 293/2025/ND-CP** introduce major structural changes effective 2026:

1. **Higher Family Circumstance Deductions**:
   - Personal deduction rises from `11,000,000 VND` -> **`15,500,000 VND / month`** (`186,000,000 VND / year`).
   - Dependent deduction rises from `4,400,000 VND` -> **`6,200,000 VND / month`** (`74,400,000 VND / year`).
2. **Compressed 5-Tier Progressive PIT Schedule** (replacing Legacy 2025's 7-tier schedule):
   - Tier 1: `0 – 10M` @ `5%`
   - Tier 2: `10M – 30M` @ `10%`
   - Tier 3: `30M – 60M` @ `20%`
   - Tier 4: `60M – 100M` @ `30%`
   - Tier 5: `> 100M` @ `35%`
3. **Dual Statutory Insurance Ceilings**:
   - **BHXH (8% emp / 17.5% er), BHYT (1.5% emp / 3% er), and Trade Union (2% er)** are capped at `50,600,000 VND` (`20 × 2,530,000 VND` reference base).
   - **BHTN (1% emp / 1% er)** is capped at `20 × Regional Minimum Wage` under Decree 293/2025:
     - Region I: `5,310,000 × 20 = 106,200,000 VND`
     - Region II: `4,730,000 × 20 = 94,600,000 VND`
     - Region III: `4,140,000 × 20 = 82,800,000 VND`
     - Region IV: `3,700,000 × 20 = 74,000,000 VND`

Enterprise payroll platforms require both **zero-latency client-side interactive simulation** (Offer Modeler, Merit Budget Simulator, instant Gross↔Net sliders) AND an **authoritative server-side `.NET 10` payroll ledger** for disbursement, auditing, and ERP integration. Floating-point drift or rounding divergence between TypeScript and C# would cause reconciliation errors across payslips and bank batch files.

---

## 2. Architectural Decision

1. **Exact Integer VND Representation & Deterministic Half-Up Rounding**:
   - All monetary values are represented as exact whole VND integers (`long` in C#, rounded `number` integers in TypeScript).
   - Intermediate rate multiplications use `decimal` in C# rounded via `MidpointRounding.AwayFromZero` — which produces bit-for-bit identical results to JavaScript `Math.round(x)` for all non-negative amounts (`x >= 0`).
2. **Piecewise Monotonic Binary-Search Inverse Solver (`Net → Gross`)**:
   - Rather than hard-coding brittle closed-form inverse equations that break whenever custom insurance bases, non-taxable allowances, or dual ceilings (50.6M BHXH/BHYT vs 74M–106.2M BHTN) intersect a tax bracket boundary, both runtimes implement a bounded monotonic binary search over integer Gross VND.
   - Because `f(gross) = gross - insurance(gross) - pit(gross)` is strictly non-decreasing (`df/dgross >= 1 - 0.105 - 0.35 = 0.545 > 0`), binary search converges in `<= 32` iterations to **exact `<= 1 VND` residual error** across every salary band from `0 VND` to `1B+ VND`.
3. **Side-by-Side Statutory Delta Invariant**:
   - Every calculation simultaneously computes 2026 Law 109/2025 PIT and Legacy 2025 PIT using the exact same statutory insurance base, guaranteeing a pure tax-law delta (`pit2026 <= pit2025` invariant verified across the entire `10M–200M` income curve in both Vitest and xUnit suites).
4. **Full 23.5% Employer Cost Ledger**:
   - Every single-employee calculation, ATS Offer model, Salary Band Merit simulation, and Batch Payroll run explicitly surfaces the 4 employer statutory liabilities (`17.5% BHXH + 3.0% BHYT + 1.0% BHTN + 2.0% Trade Union`) with ceiling enforcement.

---

## 3. Consequences & Verification

- **Zero Reconciliation Drift**: Cross-runtime golden test vectors (`17M / 0 dep`, `45M / 1 dep`, `120M Region I–IV`, `Net → Gross` at `12M, 25M, 48.5M, 85M, 160M`) are asserted in both `src/engines/codaHr.test.ts` (Vitest) and `backend/tests/CodaHr.Api.Tests/PayrollAndAtsApiTests.cs` (xUnit + `WebApplicationFactory<Program>`).
- **Sub-Millisecond Latency**: Binary-search `SolveNetToGross` completes in `< 0.1ms` in both V8 and .NET 10 JIT without heap bloat.
- **Regulatory Extensibility**: All statutory thresholds are isolated in `VietnamPayrollConstants.cs` and the top constant block of `payroll2026.ts`, allowing future legislative amendments (e.g., 2027 regional wage adjustments) without touching solver logic.
