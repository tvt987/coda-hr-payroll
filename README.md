# CodaHR — Vietnam Payroll & ATS Suite (2026 Law No. 109/2025/QH15)

Enterprise Vietnamese HR Tech SaaS platform featuring a **2026 Law No. 109/2025/QH15 & Decree 293/2025/ND-CP Payroll Engine**, interactive **Company Batch Payroll** (UTF-8 BOM Excel CSV & Formal A4 Payslip PDF), **5-Stage Kanban Candidate ATS**, **Shift Attendance & Labor Code 2019 OT Engine**, and **Enterprise Per-Seat Pricing with EMVCo Techcombank VietQR**.

- **Live Demo**: https://tvt987.github.io/coda-hr-payroll/
- **Stack**: React 19 · TypeScript (strict) · Vite 6 · Tailwind CSS v4 · Vitest

## Key Capabilities

1. **2026 Law No. 109/2025/QH15 Payroll Engine (`src/engines/payroll2026.ts`)**
   - 5 progressive PIT tiers (5%, 10%, 20%, 30%, 35%), 15,500,000₫ self deduction, 6,200,000₫ dependent deduction.
   - Side-by-side real-time comparison against Legacy 2025 Law (7 tiers, 11M / 4.4M) showing exact monthly & annual tax savings.
   - BHXH & BHYT 50,600,000₫ ceiling + Decree 293/2025 regional minimum wages (I: 5.31M, II: 4.73M, III: 4.14M, IV: 3.70M) with 20× BHTN ceilings.
   - Exact **Gross → Net** & **Net → Gross** binary search inverse solver (`<= 1₫` error) + **Employer Total Cost** (17.5% BHXH, 3% BHYT, 1% BHTN, 2% Trade Union).
   - 8-employee Company Payroll Batch table with **UTF-8 BOM Excel CSV Export** (formula-injection hardened) & printable **Formal A4 Payslip PDF (`@media print`)**.
2. **Kanban Candidate ATS (`src/engines/ats.ts`)**
   - 5 structured stages (`Applied`, `Technical Screen`, `System Design`, `Offer Extended`, `Hired`), one-click stage transitions, Fit Score meter, live salary band validation, 2026 Net estimate & `localStorage` persistence.
3. **Shift Attendance & Labor Code 2019 OT (`src/engines/attendance.ts`)**
   - Live daily shift roster + Art. 98 Overtime & PIT tax-exempt differential calculator (Weekday 150%, Weekend 200%, Holiday 300%, Night shift surcharges).
4. **Enterprise SaaS Pricing & EMVCo Techcombank VietQR (`src/engines/pricing.ts`)**
   - Per-seat SME / Growth / Enterprise estimator (`VI/EN`, `VNĐ/USD`, Light/Dark) + offline-safe scannable NAPAS 247 EMVCo VietQR inline SVG generator with CRC-16/CCITT-FALSE validation.

## Local Development

```bash
npm ci
npm test
npm run build
npm run dev
```

Engineered by **Truong Van Tinh** · [TVT Studio](https://github.com/tvt987)
