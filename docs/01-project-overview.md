# 01. Tổng Quan Dự Án / Project Overview — CodaHR Enterprise v6.0

> **CodaHR Enterprise v6.0** là hệ thống **HRIS, Tính Lương Chuẩn Luật Thuế TNCN 109/2025/QH15, Mô Phỏng Cổ Phần ESOP 48 Tháng & So Sánh Chi Phí Tuyển Dụng Toàn Cầu (Global EOR vs Local Entity vs Direct B2B)** được xây dựng theo kiến trúc full-stack **React 19 + Three.js WebGL2 + `.NET 10` Minimal API**, đạt độ khớp toán học tuyệt đối giữa trình duyệt và máy chủ.
>
> **CodaHR Enterprise v6.0** is a production-grade **Enterprise Compensation, Vietnam 2026 Law No. 109/2025/QH15 Payroll, 48-Month ESOP Vesting, and Global EOR vs Direct B2B Comparator** engineered with bit-for-bit mathematical parity across **React 19 / TypeScript 5.7 (strict)**, a **Three.js WebGL2 3D Living Pavilion**, and a **Clean Architecture `.NET 10` Minimal API**.

---

## 1. Bài Toán Thực Tế / Real-World Domain Problem

Doanh nghiệp công nghệ và chuỗi bán lẻ quy mô hàng trăm chi nhánh tại Việt Nam và quốc tế đối mặt với 4 điểm nghẽn chí mạng khi vận hành nhân sự - tiền lương giai đoạn 2026:

1. **Chuyển đổi Luật Thuế TNCN 2026 (Luật số 109/2025/QH15 & Nghị định 293/2025/NĐ-CP)**:
   - Mức giảm trừ gia cảnh tăng mạnh: bản thân từ `11.000.000 VND` lên **`15.500.000 VND/tháng`** (`186.000.000 VND/năm`); người phụ thuộc từ `4.400.000 VND` lên **`6.200.000 VND/tháng`** (`74.400.000 VND/năm`).
   - Biểu thuế lũy tiến rút gọn từ **7 bậc** (2025) xuống **5 bậc** (`5% / 10% / 20% / 30% / 35%`).
   - Trần đóng bảo hiểm tách đôi phức tạp: **BHXH (8% NLĐ / 17,5% DN), BHYT (1,5% / 3%) và Kinh phí Công đoàn (2% DN)** đóng trần `50.600.000 VND/tháng`, trong khi **BHTN (1% / 1%)** đóng trần `20 x Lương tối thiểu vùng` theo 4 vùng Nghị định 293/2025 (`106,2tr / 94,6tr / 82,8tr / 74,0tr VND`).
   - Bài toán quy đổi ngược **Net -> Gross** khi có phụ cấp miễn thuế, mức đóng BH tùy chỉnh và giao cắt nhiều trần bảo hiểm dễ sinh sai số nếu dùng công thức tuyến tính giản lược.

2. **Thiếu minh bạch chi phí nhân sự xuyên biên giới (Global EOR vs Pháp nhân nội địa vs B2B)**:
   - Các lãnh đạo tài chính (CFO) và Giám đốc Nhân sự (People-Ops) cần so sánh định lượng tổng chi phí tuyển dụng (Total Employer Cost) giữa **Việt Nam (TP.HCM)**, **Singapore (CBD)**, **Đức (Berlin)**, **Hoa Kỳ (San Francisco)**, **Anh (London)** và **Nhật Bản (Tokyo)** trên 3 mô hình: Pháp nhân nội địa (Local Entity), EOR toàn cầu (`$599/ghế/tháng` + `14%` biên độ FX & tuân thủ), và Hợp đồng B2B trực tiếp (`$0` phụ phí payroll).

3. **Định giá cổ phần ESOP 48 tháng & tối ưu thuế thoái vốn xuyên quốc gia**:
   - Nhân sự kỹ thuật cao thường khó hình dung bước nhảy **12-Month Cliff (25% cổ phần mở khóa tại tháng 12)**, lịch vesting `1/48` mỗi tháng tiếp theo, và chênh lệch thuế thoái vốn khổng lồ giữa **Thuế chuyển nhượng chứng khoán Việt Nam (`0,1%` trên giá trị chuyển nhượng)** so với **Thuế lãi vốn dài hạn Hoa Kỳ (`20%` LTCG trên phần chênh lệch)**.

4. **Rủi ro bảo mật và sai lệch dữ liệu chi lương lô ngân hàng**:
   - Xuất bảng lương CSV cho **MBBank Biz** và **Vietcombank VCB DigiBiz** dễ gặp hai lỗi nghiêm trọng: lỗ hổng **CSV Formula Injection (`CWE-1236`)** qua tên/ghi chú nhân sự bắt đầu bằng `=`, `+`, `-`, `@`, và lỗi vỡ font tiếng Việt (mojibake) trên Microsoft Excel Windows khi thiếu tiền tố **UTF-8 BOM (`0xEF 0xBB 0xBF`)**.

---

## 2. Mục Tiêu Hệ Thống / System Goals

| Mục Tiêu / Goal | Chuẩn Đo Lường Thực Tế / Verified Target | Bằng Chứng Trong Mã Nguồn / Codebase Proof |
| :--- | :--- | :--- |
| **Khớp toán học 100% hai nền tảng** | Sai số `0 VND` giữa TypeScript & `.NET 10` C# | `tests/golden_vectors.json` + Vitest & xUnit |
| **Quy đổi ngược Net -> Gross chính xác** | Hội tụ `<= 32` vòng lặp, sai số `<= 1 VND` | `solveNetToGrossDetailed()` (`payroll2026.ts`) |
| **Độ mượt 3D 60 FPS & chống lag SwiftShader** | `0` PointLights, `fenceSync`, tier adaptive | `CompensationPavilion3DStage.tsx`, `pavilionGraphicsKit.ts` |
| **Bảo mật trình duyệt & tài chính OWASP** | Strict CSP, `0` XSS sinks, chống CWE-1236 | `index.html`, `nginx.conf`, `escapeCsvCell()` |
| **Kiểm soát gói tải trang gọn nhẹ** | T=0 chỉ tải `<= 3` JS chunks, lazy workbench | `vite.config.ts` (`manualChunks`) + `App.tsx` |

---

## 3. Các Năng Lực Chủ Lực / Flagship Capabilities

CodaHR Enterprise v6.0 kết hợp **Đài Kiến Trúc Điều Hành 3D (Compensation Pavilion 3D Stage)** luôn hiển thị phía trên cùng với **8 phân hệ bàn làm việc chuyên sâu (Deep Workbench Modules)**:

1. **Tính Lương 2026 (`2026 Payroll`)**: Chuyển đổi tức thời `Gross -> Net` và `Net -> Gross`, bóc tách 5 bậc Luật 109/2025 song song 7 bậc Luật cũ 2025, hiển thị số thuế tiết kiệm mỗi tháng/năm, tổng chi phí doanh nghiệp `+23,5%` và xuất **Phiếu lương A4 PDF chuẩn in (`@media print`)**.
2. **Quyết Toán Thuế TNCN Cuối Năm (`Annual PIT`)**: Mô hình hóa trọn năm `186tr` giảm trừ bản thân + `74,4tr/NPT`, thưởng tháng 13 Tết và thưởng KPI (`pitFinalizationEngine.ts`), so sánh 4 chế độ khấu trừ (`monthly_salary_only`, `bonus_withheld_10pct`, `december_progressive_spike`, `manual`) để tính chính xác **Số tiền hoàn thuế (Refund)** hay **Thuế nộp thêm (Additional Due)**.
3. **Bảng Lương Lô & Chi Lương Ngân Hàng (`Batch Ledger`)**: Quản trị danh sách nhân sự (mặc định 8 hồ sơ đa phòng ban `Engineering / Product / Sales / Operations`, lưu bền vững `localStorage` có bộ lọc schema), phân tích chi phí theo khối và xuất 1-click file chi lương lô **MBBank Biz (BIN 970422)** và **VCB DigiBiz (BIN 970436)** có UTF-8 BOM + chống chèn công thức Excel.
4. **Bản Đồ Nhiệt Dải Lương & Mô Phỏng Tăng Lương (`Salary Bands`)**: Đối chiếu lương nhân sự với chuẩn thị trường Việt Nam 2026 (`P25 / P50 / P75`, bậc `L3_MID` tới `L6_DIRECTOR`), tự động phát hiện vùng rủi ro nghỉ việc (`compa-ratio < 0.85`) và vượt khung (`> 1.15`), mô phỏng ngân sách tăng lương (Merit Budget CTC) theo trần ngân sách năm.
5. **Phòng Lab EOR Toàn Cầu & Cổ Phần ESOP 48 Tháng (`EOR & ESOP`)**:
   - **Global EOR Comparator (`globalEorEngine.ts`)**: So sánh 4 quốc gia (`VN / SG / DE / US`) giữa Local Entity, EOR (`$599/tháng`) và Direct B2B (`$0`), tính điểm hòa vốn mở pháp nhân (`entityBreakEvenHeadcount`) và quy mô đội ngũ `1 - 1.000` kỹ sư.
   - **4-Year ESOP Simulator (`esopVestingEngine.ts`)**: Mô phỏng `10.000 - 250.000` quyền chọn, giá thực hiện (`strikePriceUsd`), định giá 409A FMV, hệ số thoái vốn (`2x - 15x`), thanh trượt từng tháng `M0 - M48` và so sánh thuế VN `0,1%` vs Mỹ `20%`.
6. **Hệ Thống Tuyển Dụng Kanban ATS (`Kanban ATS`)**: Bảng kéo-thả 5 vòng (`Applied -> Technical Screen -> System Design -> Offer Extended -> Hired`), kiểm soát máy trạng thái chuyển vòng hợp lệ (không nhảy cóc, không lùi sau khi đã tuyển), cảnh báo vượt khung lương và tích hợp **Offer Modeler 2026** (bao gồm lương tháng 13 và thưởng ký kết).
7. **Ca Kíp & Tăng Ca Miễn Thuế Điều 98 (`Shifts & OT`)**: Theo dõi ca làm việc đa điểm (`on_shift / remote / late / leave`) và động cơ tính tăng ca chuẩn **Điều 98 Bộ luật Lao động 2019** (`150%` ngày thường, `200%` cuối tuần, `300%` lễ Tết, `+30%` ca đêm, tăng ca đêm `210% / 270% / 390%`), tách bạch phần chịu thuế (`100%`) và phần chênh lệch miễn thuế TNCN.
8. **Bảng Giá SaaS & Thanh Toán MBBank VietQR Offline (`VietQR Plans`)**: 3 gói thương mại (`SME Core 69k/ghế`, `Growth Suite 119k/ghế`, `Enterprise VIP PRO 169k/ghế - chuẩn 16,9M VND cho 100+ nhân sự`), chiết khấu 20% theo năm và bộ sinh mã **EMVCo / NAPAS 247 VietQR** kèm checksum **CRC-16/CCITT-FALSE** hiển thị SVG nội tuyến hoàn toàn ngoại tuyến.

---

## 4. Thế Giới Sống 3D & Các Nhân Vật Điều Hành / Wave 18 Living World 3D Actors

Sân khấu 3D trung tâm (`CompensationPavilion3DStage.tsx` + `livingPavilionActors.ts` + `pavilionActivityDirector.ts`) mô phỏng một **Đài Kiến Trúc Tài Chính Bắc Âu (Scandinavian Porcelain & Mint-Cobalt Pavilion)** sống động theo chu kỳ điều hành 4 pha (`8 giây/pha`):

- **Giám đốc Tài chính (Chief Financial Officer - CFO)**: Đứng vị trí 3/4 bên trái bàn điều hành kính, mặc vest xám-navy kèm cà vạt ngọc lục bảo, tay trái cầm **Hồ sơ Phê duyệt Hội đồng phát sáng (Board Sign-Off Folio)** và tay phải cầm **Bút ký duyệt màu đồng sâm-panh (Executive Approval Stylus)**, thực hiện cử chỉ thuyết trình và động tác ký chốt ở pha Board Sign-Off.
- **Giám đốc Nhân sự (People-Ops Director)**: Đứng đối xứng bên phải bàn điều hành, cầm **Máy tính bảng Báo cáo Đãi ngộ (Compensation Briefing Tablet)**, điều phối phân bổ cổ phần khi các cột ESOP ánh kim vươn cao.
- **Kiểm toán viên Tuân thủ Bảng lương (Seated Compliance Auditor)**: Ngồi tại trạm làm việc kính - thép xước hai màn hình Glass-OLED phát sáng (render động bằng `CanvasTexture`: màn hình trái `PIT 5-TIER · BHXH 23.5%`, màn hình phải `NET-PAY BATCH · TREASURY`), tay gõ bàn phím đối chiếu nhịp nhàng cùng **Khóa ký số Kho bạc (Hardware Treasury Signing Token)**.
- **Kiến trúc dữ liệu 3D đồng bộ thời gian thực**:
  - **Tháp Lương & Thác Thuế Trung Tâm**: Khối Monolith tổng đãi ngộ + 5 cột kính mờ Luật 109/2025 phía trước + 7 cột đồng Luật cũ 2025 phía sau.
  - **Thang Pha Lê ESOP 48 Tháng**: 4 bậc đá travertine + `1 InstancedMesh` gồm 48 lăng trụ tinh thể (12 tháng Cliff + 36 tháng Vesting).
  - **Vòm Hành Lang EOR Toàn Cầu**: Vòm cung đôi titan với 5 trạm phát sáng (`VN / SG / US / EU / UK`) và 28 xung thanh toán di chuyển liên tục.
  - **Bàn Điều Hành Kính, Trụ Kho Bạc Trung Tâm & 5 Cung Dòng Tiền**: 5 cột thanh khoản xanh ngọc, 6 cột cổ phần vàng kim, Vòng Xác Thực Tuân Thủ (Approval Halo) nâng lên khi chốt sổ, và 40 xung sáng (`InstancedMesh`) truyền dọc 5 đường cong Catmull-Rom từ Trụ Kho Bạc tới từng khu vực.

---

## 5. Giá Trị Kinh Doanh & ROI Kỹ Thuật / Business & Engineering ROI

| Chỉ Số Giá Trị / Metric | Con Số Thực Tế / Real Figure | Ý Nghĩa Đối Với CFO & CTO / Executive Impact |
| :--- | :--- | :--- |
| **Tiết kiệm chi phí tuyển dụng xuyên biên giới** | **`-62,1%` (`$127.808/năm/kỹ sư`)** | Senior Remote Architect VN B2B (`$78.000/năm`) so với US San Francisco nội địa (`$205.808/năm`) |
| **Tiết kiệm thuế thoái vốn ESOP (VN vs Mỹ)** | **`0,1%` doanh thu vs `20%` lãi vốn** | Trên gói 48.000 CP (strike `$1.25`, FMV `$3.00`, exit `5x`), thuế VN chỉ `$720` so với `$132.000` tại Mỹ |
| **Giảm thuế TNCN nhân sự nhờ Luật 109/2025** | **Tiết kiệm 100% dải `10M - 200M VND`** | Đảm bảo bất biến `pit2026 <= pit2025` trên toàn đường cong thu nhập & 4 vùng lương |
| **Độ tin cậy kiểm toán tự động** | **`150+` Vitest + `53` `.NET 10` xUnit** | Khớp từng đồng VND giữa frontend và backend qua bộ vector chuẩn dùng chung |
