# 02. Hướng Dẫn Sử Dụng / Interactive User Guide

> Tài liệu này hướng dẫn từng bước khai thác **Đài Kiến Trúc Điều Hành 3D (3D Compensation Pavilion)**, **Chu Kỳ Thế Giới Sống 4 Pha (Living World Executive Cycle)**, **Bộ Giải Lương Luật 109/2025**, **Mô Phỏng ESOP 48 Tháng** và toàn bộ **8 phân hệ bàn làm việc HRIS** trong CodaHR Enterprise v6.0.
>
> Step-by-step operational walkthrough covering the **3D Law 109/2025 Compensation Pavilion**, **4-Phase Living World Executive Cycle**, **Gross-to-Net / Net-to-Gross Solvers**, **Global EOR vs Direct B2B Comparator**, **48-Month ESOP Vesting Lab**, and all **8 Deep Workbench HRIS modules**.

---

## 1. Thanh Điều Hướng Đầu Trang & Phím Tắt / Masthead & Studio Hotkeys

Thanh điều hướng cố định phía trên (`height: 48px`) cung cấp truy cập một chạm trên cả máy tính (`1440px+`) và thiết bị di động (`390px`):

- **8 Tab Phân Hệ Chính**: `2026 Payroll` (Tính lương), `Annual PIT` (Quyết toán), `Batch Ledger` (Bảng lương), `Salary Bands` (Dải lương), `EOR & ESOP`, `Kanban ATS`, `Shifts & OT` (Ca kíp & OT), `VietQR Plans` (Bảng giá).
- **Tiện Ích Bên Phải**:
  - **`Docs & Tech` / `Tài Liệu`**: Mở trình đọc tài liệu kỹ thuật tích hợp (tự động phát sự kiện `tvt:pause-bg-webgl` để giải phóng 100% GPU nền khi đang đọc).
  - **`EN` / `VI`**: Chuyển đổi song ngữ Anh - Việt toàn bộ giao diện, nhãn 3D và đơn vị tiền tệ rút gọn.
  - **`VND` / `USD`**: Quy đổi hiển thị theo tỷ giá chuẩn hệ thống (`25.450 VND/USD`).
  - **`?`**: Mở/đóng bảng chú giải phím tắt Studio (`StudioShortcutLegend`).
  - **Nút Giao Diện Sáng / Tối**: Chuyển nhanh giữa Daylight `#f7f8fa` và Dark Mode `#0a0d12`.

### Bảng Phím Tắt Nhanh / Studio Keyboard Shortcuts

| Phím / Key | Chức Năng (VI) | Action (EN) |
| :--- | :--- | :--- |
| `1` đến `6` | Chuyển nhanh 6 tab chính: Lương 3D, Quyết toán, Bảng lương, Dải lương, EOR & ESOP, ATS | Switch across top 6 tabs: Payroll, Annual PIT, Batch, Bands, Global EOR, ATS |
| `L` | Chuyển nhanh ngôn ngữ Việt / Anh (`VI` <-> `EN`) | Toggle Vietnamese / English interface language |
| `?` | Mở hoặc đóng hộp thoại phím tắt Studio | Toggle Studio Keyboard Shortcut Legend |
| `Esc` | Đóng hộp thoại phím tắt hoặc trình đọc Tài Liệu | Close open Docs Drawer or Shortcut Legend |

---

## 2. Điều Khiển Đài Kiến Trúc 3D / 3D Pavilion Stage Controls

Phía trên cùng màn hình là sân khấu WebGL2 liên tục (`CompensationPavilion3DStage.tsx`), không bao giờ bị khởi tạo lại khi chuyển chế độ.

### 2.1 Thanh Công Cụ Sân Khấu (Top Stage Ribbon)

1. **Chỉ báo hiệu năng (`stage-fps-pill`)**: Hiển thị trạng thái `WARMUP | SW/GPU`, `60 FPS · X.Xms | GPU/SW`, hoặc `0 FPS · PAUSED` được đo bằng `ClientPerfTelemetryGuard` sau khi bỏ qua 5 khung khởi động.
2. **`Executive Night` / `Atelier Daylight`**: Chuyển ánh sáng PMREM từ phòng triển lãm sứ trắng Bắc Âu sang đêm điều hành FinTech xanh lam - ngọc lục bảo.
3. **`Section Cutaway` / `Mặt cắt Hầm Thuế`**: Kích hoạt shader `SectionCutawayGLSL` cắt vát mặt trước bệ đá, mở lộ lõi **Hầm Thuế Luật Định (Subterranean Statutory Vault)** và 14 trục neo màu đồng sâm-panh, đồng thời tự động chuyển camera về góc cắt dọc.
4. **`Net -> Gross Solver` / `Giải lương Net -> Gross`**: Đảo chiều tính toán từ lương Gross sang bài toán quy đổi ngược từ mục tiêu Thực lĩnh Net, tự động đưa camera vào góc cận cảnh Thác Thuế (`tax_waterfall_macro`).
5. **`Pause` / `Resume` (`Dừng` / `Chạy`)**: Tạm dừng hoặc tiếp tục vòng lặp mô phỏng WebGL2 theo nhu cầu trình chiếu.

### 2.2 Thao Tác Camera, Phóng To & Chọn Khối 3D (Orbit, Zoom & Raycast Picking)

- **Xoay góc nhìn (Pointer Orbit)**: Nhấn giữ và kéo chuột trực tiếp trên nền 3D để xoay ngang (`yaw` trong `[-0.95, +0.95] rad`) và nghiêng dọc (`pitch` trong `[-0.38, +0.45] rad`).
- **Phóng to / Thu nhỏ an toàn cuộn trang (Rule 12 Zoom)**:
  - Cuộn chuột thông thường **luôn cuộn trang web mượt mà**, tuyệt đối không bị khung 3D cướp thao tác cuộn.
  - Để phóng to/thu nhỏ camera 3D: giữ **`Ctrl + Cuộn chuột`** (hoặc `Cmd/Alt + Wheel`), hoặc nhấn các nút **`+`**, **`-`**, **`Reset` (`Đặt lại`)** ở góc trên bên phải khung 3D.
- **4 Nút Góc Camera Nhanh (Bottom-Left Bar)**:
  - **`Overview` (`Toàn cảnh`)**: Quan sát trọn vẹn cả Đài Lương, 3 nhân vật điều hành, Thác Thuế, Thang ESOP và Vòm EOR.
  - **`5 vs 7 Tiers` (`Thác thuế 5/7`)**: Cận cảnh đối chiếu 5 cột kính mờ Luật 109/2025 phía trước với 7 cột đồng Luật cũ 2025 phía sau.
  - **`48M ESOP` (`Thang ESOP`)**: Tập trung vào 4 bậc đá travertine mang 48 lăng trụ pha lê ESOP (cột tháng 12 phình rộng 1,25x đánh dấu mốc Cliff 25%).
  - **`EOR Arch` (`Vòm EOR`)**: Hướng thẳng tới vòm cầu titan mang 5 đầu mối toàn cầu (`VN`, `SG`, `US`, `EU`, `UK`).
- **Nhấp chọn vật thể 3D (Raycast Picking)**:
  - Nhấp trực tiếp lên **Khối Monolith**, từng **cột bậc thuế 2026 / 2025**, bất kỳ **lăng trụ tháng nào trong 48 tháng ESOP**, hoặc **5 trạm phát sáng trên Vòm EOR** (`VN / SG / US / EU / UK`) để cập nhật tức thì thẻ chú thích động ở góc trên trái (`pavilion-live-callout`).

---

## 3. Điều Phối Thế Giới Sống 4 Pha / Living World Activity Choreography

Ngay dưới thanh công cụ sân khấu là **Thanh Chu Kỳ Điều Hành Trực Tiếp (`EXECUTIVE CYCLE` / `CHU KỲ TRỰC TIẾP`)** điều khiển bởi `pavilionActivityDirector.ts`:

| Mã Pha | Tên Pha (EN / VI) | Nhân Vật & Biến Đổi 3D Nổi Bật |
| :--- | :--- | :--- |
| **`01`** | **Cycle Audit** / *Kiểm Tra Bảng Lương* | **CFO** và **People-Ops Director** rà soát khung bậc lương quanh bàn kính; **Kiểm toán viên Tuân thủ (Compliance Auditor)** gõ bàn phím tốc độ cao (`auditorTypingSpeed = 1.0`), liếc đối chiếu hai màn hình OLED `PIT 5-TIER · BHXH 23.5%` và `NET-PAY BATCH · TREASURY`. |
| **`02`** | **Equity Grant** / *Phân Bổ Cổ Phần ESOP* | **People-Ops Director** thuyết trình phương án cổ phần; 6 cột ESOP vàng kim trên bàn vươn cao (`equityPillarLift >= 0.96`), Thang Pha Lê 48 tháng vọt sáng ánh vàng (`esopBoostFactor = 1.24`), cung vàng nối từ Trụ Kho Bạc sang khu ESOP đạt cường độ `1.0`. |
| **`03`** | **Disbursement** / *Giải Ngân Tự Động* | Trụ Kho Bạc trung tâm rực sáng (`vaultColumnGlow = 1.0`), 40 xung ngân hàng màu ngọc lục bảo tăng tốc tối đa (`disbursementPulseSpeed = 0.68`) truyền đồng loạt tới Tháp Thuế, Trạm Kiểm Toán và Vòm EOR (`archFlowMultiplier = 2.2`). |
| **`04`** | **Board Sign-Off** / *Chốt Báo Cáo Hội Đồng* | **Vòng Xác Thực Tuân Thủ (Payroll Approval Halo)** nâng cao trên mặt bàn kính (`approvalHaloElevation = 0.44`, `approvalHaloIntensity = 1.0`) trong khi **CFO** tập trung thực hiện cử chỉ ký duyệt chốt sổ Hội đồng (`cfoSignOffFocus = 1.0`). |

- **Cách sử dụng**:
  - Mặc định chế độ **`Auto-Cycle` (`Tự Động`)** đang bật, tự động luân chuyển tuần tự `01 -> 02 -> 03 -> 04 -> 01` mỗi `8 giây`.
  - Nhấn bất kỳ nút pha `01..04` nào để **khóa cố định** vào pha đó khi thuyết trình (tự tắt `Auto-Cycle`).
  - Nhấn lại **`Auto-Cycle` (`Tự Động`)** để tiếp tục chạy tự động.

---

## 4. Bảng Điều Khiển Bên Phải & Quy Trình Nghiệp Vụ / Control Console & Core Workflows

### 4.1 Bảng Điều Khiển Nhanh Bên Phải Khung 3D

1. **Chọn chế độ `Gross -> Net` hoặc `Net -> Gross`**:
   - Kéo thanh trượt lương (`15tr - 180tr VND`, bước `1tr`) hoặc nhấn 4 mức gợi ý nhanh (`25M`, `48.5M`, `68M`, `120M`).
   - Chiều cao Khối Monolith và 5 cột bậc thuế 2026 thay đổi mượt theo thời gian thực.
2. **Chọn Vùng Lương Nghị Định 293/2025 (`I`, `II`, `III`, `IV`) & Số Người Phụ Thuộc (`0 - 8`)**:
   - Trần **BHXH/BHYT** luôn hiển thị cố định `50,6tr VND`; trần **BHTN** tự cập nhật theo vùng (`106,2tr` Vùng I, `94,6tr` Vùng II, `82,8tr` Vùng III, `74,0tr` Vùng IV).
   - 4 ô KPI đọc nhanh **Thực lĩnh Net 2026**, **Tiết kiệm vs 2025**, **Thuế TNCN (5 bậc)** và **Chi phí DN (`+23,5%`)**.
3. **Điều khiển nhanh ESOP 48 Tháng & Hành Lang EOR**:
   - Nhấn **`3x` / `5x` / `10x`** để quan sát 48 lăng trụ ESOP vươn cao theo hệ số thoái vốn.
   - Nhấn **`B2B 0%`** vs **`EOR`** và chọn 5 trạm **`VN / SG / US / EU / UK`** ở cạnh dưới khung 3D để đo tức thì mức tiết kiệm so với tuyển dụng tại San Francisco.

### 4.2 Quy Trình Tác Nghiệp Trên 8 Phân Hệ Chuyên Sâu (Deep Workbench)

1. **Tab `2026 Payroll` (Tính Lương Chi Tiết & Phiếu Lương A4)**:
   - Nhập lương Gross/Net tùy ý, bật/tắt mức đóng bảo hiểm tùy chỉnh (`customInsuranceBase`), nhập phụ cấp miễn thuế (ăn trưa, điện thoại, trang phục).
   - Xem bảng giải trình từng bậc thuế 5 bậc 2026 vs 7 bậc 2025 và nhấn **In Phiếu Lương A4** để mở `PayslipPrintModal` tối ưu sẵn `@media print`.
2. **Tab `Annual PIT` (Quyết Toán Thuế TNCN 2026)**:
   - Chọn nhân sự mẫu hoặc tự nhập lương tháng, số tháng làm việc (`1 - 12`), thưởng tháng 13 Tết, thưởng KPI và số tháng tính giảm trừ người phụ thuộc.
   - Chọn chế độ tạm khấu trừ (`monthly_salary_only`, `bonus_withheld_10pct`, `december_progressive_spike` mô phỏng dồn thưởng vào tháng 12, hoặc `manual`) để xem chính xác khoản **Hoàn thuế** hay **Nộp thêm**.
3. **Tab `Batch Ledger` (Bảng Lương Lô & Xuất CSV Ngân Hàng)**:
   - Thêm/sửa/xóa hồ sơ nhân sự trong tổ chức (lưu tự động vào `localStorage`), theo dõi biểu đồ chi phí theo 4 phòng ban (`Engineering`, `Product`, `Sales`, `Operations`).
   - Xuất 1-click **Bảng lương Excel UTF-8 BOM**, **File chi lương lô MBBank Biz** hoặc **File chi lương lô VCB DigiBiz** (đã chuẩn hóa ASCII không dấu và vô hiệu hóa công thức độc hại).
4. **Tab `Salary Bands` (Dải Lương & Ngân Sách Tăng Lương)**:
   - Đọc bản đồ nhiệt `compa-ratio` của toàn tổ chức so với mốc thị trường Việt Nam 2026 (`P25 / P50 / P75`).
   - Cấu hình **Tỷ lệ tăng cơ bản (`baseMeritPct`)**, **Phụ trội giữ chân cho nhóm `< 0.85` (`retentionBoostPct`)**, bật **Trần tăng cho nhóm vượt khung `> 1.15` (`capOverBand`)** và nhập trần ngân sách CTC năm để mô phỏng trước khi áp dụng trực tiếp vào bảng lương.
5. **Tab `EOR & ESOP` (Phòng Lab Toàn Cầu & Cổ Phần)**:
   - Chọn 1 trong 4 vai trò mẫu (`Senior Remote Architect`, `Senior Full-Stack Eng`, `Staff / Principal Lead`, `Equal $100k Stress Test`), chỉnh quy mô đội ngũ (`1 - 20+` kỹ sư), phí EOR/tháng (`$599`) và bảo hiểm y tế Mỹ (`$12.000/năm`).
   - Chuyển sang bảng **4-Year ESOP**: kéo thanh trượt số cổ phần (`10k - 250k`), strike price, 409A FMV, hệ số exit (`2x - 15x`) và rà chuột qua biểu đồ 48 tháng để kiểm tra mốc nhảy Cliff tháng 12 cùng lợi thế thuế VN `0,1%` vs Mỹ `20%`.
6. **Tab `Kanban ATS` (Tuyển Dụng & Mô Phỏng Offer)**:
   - Kéo-thả thẻ ứng viên (hoặc dùng nút chuyển vòng bàn phím) qua 5 cột `Applied -> Technical Screen -> System Design -> Offer Extended -> Hired`.
   - Mở **Offer Modeler** ngay trên ứng viên để quy đổi Gross <-> Net theo Luật 109/2025, kiểm tra tình trạng trong/vượt dải lương (`below / within / above`), cộng lương tháng 13 và thưởng ký kết để ra tổng chi phí năm của doanh nghiệp.
7. **Tab `Shifts & OT` (Ca Kíp & Tăng Ca Điều 98)**:
   - Nhấn trạng thái ca của từng nhân sự để xoay vòng (`on_shift -> remote -> late -> leave`).
   - Nhập số giờ tăng ca ngày thường (`150%`), cuối tuần (`200%`), lễ Tết (`300%`), ca đêm thường (`+30%`) và tăng ca đêm (`210% / 270% / 390%`) để tính phần thu nhập chịu thuế, phần chênh lệch **miễn thuế TNCN** và số thuế tiết kiệm được theo Luật 109/2025.
8. **Tab `VietQR Plans` (Bảng Giá SaaS & Mã QR Thanh Toán)**:
   - Chọn gói (`SME Core`, `Growth Suite`, `Enterprise VIP PRO`), chỉnh số lượng nhân sự và chu kỳ thanh toán (Tháng / Năm giảm 20%).
   - Mở cửa sổ thanh toán để quét mã **MBBank VietQR (BIN 970422)** được sinh trực tiếp bằng toán học EMVCo + CRC-16 ngay trong trình duyệt, không phụ thuộc máy chủ ngoài.
