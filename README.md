# CodaHR v2.0 VIP PRO — Enterprise Vietnam HRIS & 2026 Tax Compliance Suite

Flagship **16,900,000 VND Enterprise Vietnam HRIS & 2026 Tax Compliance Suite** engineered with **Law No. 109/2025/QH15 & Decree 293/2025/ND-CP** compliance, **2026 Annual PIT Finalization & 13th-Month Bonus Engine**, **Interactive Department Cost & Headcount SVG Analytics**, **1-Click MBBank Biz / VCB DigiBiz Bulk Salary Transfer CSV Export**, **Multi-Bucket OT Tax-Exemption Engine**, **5-Stage Kanban ATS**, and **Live EMVCo MBBank VietQR (`970422` / `0325456574`)**.

- **Live Demo**: https://tvt987.github.io/coda-hr-payroll/
- **Stack**: React 19 · TypeScript (strict) · Vite 6 · Tailwind CSS v4 · Vitest

## Key Capabilities (v2.0 VIP PRO)

1. **2026 Law No. 109/2025/QH15 Payroll Engine (`src/engines/payroll2026.ts`)**
   - 5 progressive PIT tiers (5%, 10%, 20%, 30%, 35%), 15,500,000₫ self deduction, 6,200,000₫ dependent deduction.
   - Side-by-side real-time comparison against Legacy 2025 Law (7 tiers, 11M / 4.4M) showing exact monthly & annual tax savings.
   - BHXH & BHYT 50,600,000₫ ceiling + Decree 293/2025 regional minimum wages (I: 5.31M, II: 4.73M, III: 4.14M, IV: 3.70M) with 20× BHTN ceilings.
   - Exact **Gross → Net** & **Net → Gross** binary search inverse solver (`<= 1₫` error) + **Employer Total Cost** (23.5%: 17.5% BHXH, 3% BHYT, 1% BHTN, 2% Trade Union).
2. **2026 Annual PIT Finalization & 13th-Month Bonus Engine (`src/engines/pitFinalizationEngine.ts`)**
   - Full-year *Quyết toán thuế TNCN cuối năm* under Law 109/2025 (186M self / 74.4M dependent, 5 annual progressive brackets).
   - Models 13th-month Tet bonus, performance/KPI bonus, partial working months, mid-year dependents, and corporate withholding modes (`Monthly Only`, `10% Bonus`, `December Progressive Spike`, `Manual Voucher`) to calculate exact **Tax Refund vs Additional Tax Due**.
3. **Department Cost & Headcount SVG Analytics + MBBank/VCB Bulk Salary CSV (`src/components/BatchPayrollView.tsx`)**
   - Interactive SVG department payroll cost dashboard (`Engineering`, `Sales`, `Operations`, `Product` — Net vs Gross vs Employer 23.5% BHXH/BHYT/BHTN/KPCĐ) + Budget/Headcount Share Donut chart.
   - **1-Click MBBank Biz & Vietcombank VCB DigiBiz Bulk Salary Disbursement CSV** with **UTF-8 BOM** and RFC 4180 + Excel CSV formula-injection protection.
   - Persistent `localStorage` Employee Vault + Formal Printable A4 Payslip PDF (`@media print`).
4. **Multi-Bucket Overtime & Night Shift Tax-Exemption Suite (`src/components/AttendanceOtView.tsx`)**
   - Labor Code 2019 Art. 98 multi-bucket calculator (150% weekday, 200% weekend, 300% holiday, +30% night shift, 210% night OT) strictly separating taxable base vs PIT-exempt OT premium with exact 2026 PIT savings.
5. **5-Stage Kanban Candidate ATS (`src/engines/ats.ts`)**
   - Persistent `localStorage` ATS Vault, Fit Score meters, salary band compliance badges, and 2026 Net take-home estimation.
6. **Enterprise VIP PRO Plans & Live MBBank VietQR (`src/engines/pricing.ts`)**
   - Live offline-safe EMVCo NAPAS 247 **MBBank VietQR (`970422` / `0325456574` / `TRUONG VAN TINH`)** inline SVG generator with CRC-16/CCITT-FALSE verification.

## Local Development

```bash
npm ci
npm test
npm run build
npm run dev
```

Engineered by **Truong Van Tinh** · [TVT Studio](https://github.com/tvt987)
