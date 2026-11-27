# ADR-002: Formula-Safe Payroll CSV Exports, UTF-8 BOM & Zero-Sink Frontend Security

- **Status**: Accepted
- **Date**: 2026-11-28
- **Author**: Truong Van Tinh (Principal Solution Architect)
- **Scope**: `src/engines/payroll2026.ts`, `src/components/VietQrSvg.tsx`, `index.html`, `nginx.conf`, `backend/src/CodaHr.Api/Program.cs`

---

## 1. Context

Enterprise HR & Finance teams in Vietnam routinely export batch payroll spreadsheets and bank bulk-transfer files (**MBBank Biz** & **Vietcombank VCB DigiBiz**) and open them directly in Microsoft Excel before uploading to corporate banking portals. This workflow creates three high-severity operational and security failure modes:

1. **CSV Formula Injection (CWE-1236 / DDE Execution)**:
   - Untrusted employee metadata (e.g., imported candidate name, custom note, or compromised HRIS field starting with `=`, `+`, `-`, `@`, `\t`, or `\r`) executes arbitrary spreadsheet formulas (`=HYPERLINK(...)`, `=CMD|...`) when a Finance Officer opens the CSV in Excel.
2. **Vietnamese Diacritic Corruption (Mojibake in Microsoft Excel)**:
   - Standard UTF-8 CSV files without a Byte Order Mark (`0xEF 0xBB 0xBF`) are misread by Windows Microsoft Excel as Windows-1252 / ANSI, corrupting Vietnamese names (*Nguyễn Minh Quân* -> `Nguyá»…n Minh QuÃ¢n`), which causes bank beneficiary verification rejections on NAPAS 247 rails.
3. **XSS & Payment QR Tampering Risks**:
   - Rendering QR codes or formatted payslips via `dangerouslySetInnerHTML` / `innerHTML` or third-party remote image hosts introduces DOM XSS and supply-chain substitution attacks (swapping a bank account QR image via compromised external CDN).

---

## 2. Architectural Decision

1. **Strict RFC 4180 + Formula-Injection Neutralization (`escapeCsvCell`)**:
   - Every cell in `exportPayrollToCsvBom` and `exportBankBatchCsvBom` (both MBBank Biz and VCB DigiBiz formats) passes through `escapeCsvCell`:
     - Any string matching `/^[=+\-@\t\r]/` is prefixed with a single quote (`'`) to neutralize formula evaluation in Excel, LibreOffice Calc, and Google Sheets.
     - Any cell containing `,`, `"`, `\r`, or `\n` is wrapped in double quotes with internal quotes escaped (`""`) per RFC 4180.
   - Bank disbursement files preserve beneficiary account numbers as sanitized strings and enforce ASCII uppercase diacritic-stripped beneficiary names for VCB DigiBiz compliance (`NGUYEN MINH QUAN`).
2. **Mandatory UTF-8 BOM (`\uFEFF`) & CRLF Line Endings (`\r\n`)**:
   - All exported CSV payloads prepend `\uFEFF` (`0xEF 0xBB 0xBF`) and use `\r\n` line endings so Windows Excel and Vietnamese corporate e-banking parsers decode diacritics and columns cleanly on first click.
3. **Zero-Sink DOM Rendering & Offline-Safe Inline SVG VietQR**:
   - The entire React 19 codebase enforces **zero** usage of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, or `eval`.
   - EMVCo NAPAS 247 MBBank VietQR codes (`970422` / CRC-16 CCITT-FALSE) are generated deterministically client-side using `qrcode` matrix primitives and rendered as pure React `<svg><rect /></svg>` elements (`VietQrSvg.tsx`) with zero external image requests.
4. **Defense-in-Depth HTTP & Meta Security Headers**:
   - Both `index.html` and `nginx.conf` enforce Strict `Content-Security-Policy` (`default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'`) and `Referrer-Policy: strict-origin-when-cross-origin`.
   - The `.NET 10` API enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and RFC 7807 `ProblemDetails` without leaking stack traces.

---

## 3. Consequences & Verification

- **Automated Regression Tests**: `src/engines/codaHr.test.ts` explicitly fuzzes `exportPayrollToCsvBom` and `exportBankBatchCsvBom` with hostile payloads (`=HYPERLINK(...)`, `=SUM(A1:A9)`, `+CMD`, `@EXEC`, `-19001234`, embedded quotes/commas) and asserts both neutralization and `\uFEFF` UTF-8 BOM prefixing.
- **Zero External Payment Dependencies**: VietQR checkout remains 100% functional offline and inside air-gapped corporate networks while eliminating QR substitution risk.
- **Compliance Auditability**: Security headers are verified on both the `.NET 10` API integration suite and headless Playwright E2E checks (`0` CSP violations, `0` failed requests).
