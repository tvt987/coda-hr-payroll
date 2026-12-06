# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix

> Bản đồ năng lực **Solution Architect & Principal Full-Stack / Graphics Engineer** được chứng minh trực tiếp bằng mã nguồn, thuật toán và cổng kiểm định tự động trong dự án **CodaHR Enterprise v6.0** (thực hiện bởi **Trương Văn Tình**).
>
> Concrete Solution Architect & Senior/Master engineering competencies demonstrated directly in `coda-hr-payroll`, mapped to verifiable modules, algorithms, and automated quality gates.

---

## 1. Kiến Trúc Hệ Thống & Thiết Kế Doanh Nghiệp / System & Clean Architecture

| Kỹ Năng / Competency | Áp Dụng Thực Tế Trong CodaHR / Concrete Implementation | Tệp Chứng Minh / Source Proof |
| :--- | :--- | :--- |
| **Dual-Runtime Domain Parity (TS + `.NET 10`)** | Thiết kế mô hình miền thuần túy song song giữa TypeScript và C# `.NET 10`, đảm bảo sai số `0 VND` giữa mô phỏng trình duyệt và sổ cái máy chủ | `src/engines/payroll2026.ts`, `backend/src/CodaHr.Domain/Payroll/VietnamPayrollEngine.cs` |
| **Clean Architecture & Minimal API (.NET 10)** | Tách lớp `CodaHr.Domain` (không phụ thuộc hạ tầng) với `CodaHr.Api` (9 endpoints, DI singleton engines, RFC 7807 `ProblemDetails`, `TreatWarningsAsErrors=true`) | `backend/src/CodaHr.Api/Program.cs`, `backend/src/CodaHr.Domain/` |
| **Contract-First API & ADR Governance** | Viết đặc tả đầy đủ **OpenAPI 3.1** (760 dòng schema + examples) và 2 tài liệu **Architecture Decision Records** chuẩn hóa quyết định thuế & bảo mật CSV | `docs/openapi.yaml`, `docs/ADR-001-*.md`, `docs/ADR-002-*.md` |
| **Finite State Machine Design (ATS & Choreography)** | Xây dựng máy trạng thái kiểm soát chuyển vòng tuyển dụng (chặn nhảy cóc & chặn lùi sau `Hired`) và máy trạng thái điều phối 4 pha 3D có kẹp `dt <= 0.05s` | `src/engines/ats.ts`, `AtsStageStateMachine.cs`, `src/engines/pavilionActivityDirector.ts` |
| **Containerized Multi-Service Topology** | Triển khai full-stack **Docker Compose** (`web` Nginx + `api` .NET 10 + `postgres:16-alpine` + `redis:7-alpine` AOF/LRU + healthchecks) | `docker-compose.yml`, `nginx.conf`, `Dockerfile`, `backend/Dockerfile` |

---

## 2. Toán Học Tài Chính & Nghiệp Vụ Luật Định / Financial Math & Compliance Engineering

- **Mô Hình Hóa Luật Thuế & Bảo Hiểm Đa Trần (Vietnam Law 109/2025 & Decree 293/2025)**:
  - Xử lý chính xác biểu thuế lũy tiến từng phần 5 bậc (`5% -> 35%`) song song biểu 7 bậc 2025, kết hợp 2 ngưỡng trần độc lập (`50,6tr` BHXH/BHYT/KPCĐ vs `20x` lương tối thiểu 4 vùng cho BHTN) và chế độ bảo hiểm tùy chỉnh (`customInsuranceBase`).
- **Thuật Toán Giải Ngược Hội Tụ Nhanh (Bounded Monotonic Binary Search)**:
  - Khai thác tính đơn điệu của hàm thực lĩnh (`df/dgross >= 0.545 > 0`) để viết bộ giải ngược `Net -> Gross` đạt **`<= 1 VND` sai số trong `<= 32` vòng lặp** ở độ trễ `< 0.1ms` trên cả V8 và `.NET 10` JIT.
- **Quyết Toán Thuế TNCN Cả Năm & Hiệu Ứng Dồn Thưởng Tháng 12 (`pitFinalizationEngine.ts`)**:
  - Phân tách bảo hiểm chỉ đánh trên lương hợp đồng (không đánh trên thưởng tháng 13 / KPI), mô phỏng chính xác 4 kịch bản tạm khấu trừ (kể cả kịch bản dồn thưởng tháng 12 tăng bậc đột biến) để tính số tiền hoàn thuế hay nộp bổ sung.
- **Kinh Tế Nhân Sự Đa Quốc Gia & Cổ Phần ESOP (`globalEorEngine.ts`, `esopVestingEngine.ts`)**:
  - Mã hóa quy định an sinh xã hội 6 trung tâm tài chính (`VN / SG / DE / US / UK / JP`), tính điểm hòa vốn mở pháp nhân (`ceil(setupCost / annualEorFee)`), lịch vesting 48 tháng với bước nhảy Cliff 25% tại tháng 12 và so sánh thuế VN `0,1%` vs Mỹ `20%`.
- **Phân Tách Tăng Ca Miễn Thuế Bộ Luật Lao Động 2019 Điều 98**:
  - Tính tự động hệ số tăng ca thường (`150% / 200% / 300%`), ca đêm (`130%`) và tăng ca ban đêm (`210% / 270% / 390%`), tách phần thu nhập chịu thuế `100%` khỏi phần chênh lệch miễn thuế và tính số tiền thuế TNCN tiết kiệm thực tế.
- **Kỹ Thuật Giao Thức Thanh Toán Nhị Phân (EMVCo TLV & CRC-16/CCITT-FALSE)**:
  - Tự triển khai bộ đóng gói TLV (`00/01/38/53/54/58/62/63`) cho chuẩn liên ngân hàng **NAPAS 247 VietQR** và thuật toán mã vòng kiểm tra `CRC-16/CCITT-FALSE` (đa thức `0x1021`, giá trị khởi tạo `0xFFFF`) trong `src/engines/pricing.ts`.

---

## 3. Đồ Họa 3D Thời Gian Thực, GLSL & Toán Hình Học / 3D Graphics & Shader Engineering

- **Lập Trình 5 Shader GLSL Tùy Biến (`pavilionGraphicsKit.ts`)**:
  - Tự viết vertex/fragment shader cho kính sứ phân tầng Fresnel (`CompensationGlassStepGLSL`), sóng vesting theo `InstancedBufferAttribute` (`EsopVestingPulseGLSL`), lưới sàn khử răng cưa `fwidth()` + contact AO giải tích (`PorcelainPavilionFloorGLSL`), mặt cắt không gian thực `discard` + poche mặt sau (`SectionCutawayGLSL`), và bầu trời động ngày/đêm (`PavilionClerestorySkyGLSL`).
- **Tổng Hợp Vật Liệu PBR Thủ Tục & Chuẩn Hóa UV (`createPavilionPbrSuite`, `normalizeBoxProjectUvs`)**:
  - Sinh `DataTexture` tuần hoàn không mối nối (albedo, normal, roughness, metalness, emissive) bằng nhiễu giá trị đa tần số + `AtelierSoftboxPMREM` IBL cache sẵn cho chế độ Ngày và Đêm mà không cần tải file ảnh nặng từ mạng.
- **Thiết Kế Nhân Vật 3D Phân Cấp & Diễn Hoạt Không Cấp Phát (`livingPavilionActors.ts`)**:
  - Dựng 3 nhân vật có cấu trúc khớp xương phân cấp (`torsoPivot -> headPivot / shoulder -> elbow`) gồm CFO, People-Ops Director và Kiểm toán viên ngồi trước trạm hai màn hình `CanvasTexture`, kết hợp đường cong `CatmullRomCurve3` và `40` xung thanh toán instanced.
- **Hình Học Cầu 3D & Đường Bay Lớn (`globalPayroll3dEngine.ts`)**:
  - Chuyển đổi kinh vĩ độ sang hệ trục Descartes phải (`latLonToSphere3D`), tính khoảng cách Haversine (`computeGreatCircleDistanceKm`) và nội suy cung tròn cầu SLERP (`buildGreatCircleCorridor`).
- **Kiểm Định Tầm Nhìn Chủ Thể (5-Ray Hero Frustum Stencil)**:
  - Viết hàm `evaluateHeroLineOfSight()` bắn 5 tia Raycaster từ camera tới tâm và 4 biên chủ thể để xác nhận tỷ lệ thông thoáng (`heroLineOfSightRatio >= 0.8`) theo thời gian thực.

---

## 4. Kỹ Thuật Hiệu Năng & Tối Ưu Frontend / Performance Engineering

| Kỹ Thuật / Technique | Mục Đích & Kết Quả Thực Tế / Impact |
| :--- | :--- |
| **WebGL2 `fenceSync` Backpressure Guard** | Ngăn dồn hàng đợi lệnh GPU bằng `clientWaitSync(..., 0, 0)` không chặn luồng chính |
| **Adaptive Render Tier (`high-gpu` vs `balanced-swiftshader`)** | Tự hạ DPR `<= 1.0`, bóng `1024px` và nhịp `140ms` trên renderer phần mềm để không bao giờ lag |
| **Dirty-Guarded Shadow & PMREM Updates** | `shadowMap.autoUpdate = false` + `AtelierSoftboxPMREM` cache, chỉ cập nhật khi state thay đổi |
| **Zero-Re-Render Telemetry (`ClientPerfTelemetryGuard`)** | Dùng `Float32Array` ring buffer + cập nhật thẳng `textContent` mỗi 2 khung, loại bỏ 60Hz React renders |
| **Multi-Gate GPU Power Pausing** | Tự ngắt render khi ẩn tab, ra khỏi viewport (`IntersectionObserver`), hoặc mở Docs (`tvt:pause-bg-webgl`) |
| **Vite `manualChunks` + 80ms Deferred Workbench** | Giữ T=0 chỉ tải `<= 3` JS chunks; tách `project-docs` và `workbench-deep` thành lazy chunks độc lập |
| **Zero-Dependency Pure-React Markdown Engine** | Viết parser + renderer Markdown thuần JSX trong `ProjectDocsDrawer.tsx` (bảng, code block, mục lục, copy) không thêm thư viện ngoài |

---

## 5. Bảo Mật Ứng Dụng & Kiến Trúc An Toàn / Application Security (AppSec)

- **Chống XSS Tuyệt Đối (Zero-Sink React 19)**: Không sử dụng bất kỳ DOM sink nguy hiểm nào (`dangerouslySetInnerHTML`, `innerHTML`, `eval`); bộ phân tích link Markdown trong `ProjectDocsDrawer.tsx` lọc chặt giao thức an toàn (`https://`, `http://`, `#`).
- **Chống CSV Formula Injection (`CWE-1236`)**: Vô hiệu hóa chuỗi tấn công `=HYPERLINK`, `+CMD`, `@EXEC`, `-` trên mọi tệp xuất bảng lương & ngân hàng MBBank Biz / VCB DigiBiz, đã kiểm chứng bằng bộ fuzzing tự động trong `codaHr.test.ts`.
- **Phòng Thủ Chiều Sâu HTTP & CSP**: Đồng bộ Strict CSP (`object-src 'none'`, `script-src 'self'`, không `unsafe-eval`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` và `Permissions-Policy` giữa `index.html`, `nginx.conf` và `.NET 10` middleware.
- **Lọc Bền Vững Dữ Liệu Trình Duyệt**: Toàn bộ dữ liệu khôi phục từ `localStorage` (`loadEmployeesFromStorage`, `loadShiftsFromStorage`) đều được kiểm tra kiểu, kẹp biên giá trị và fallback an toàn khi dữ liệu hỏng.

---

## 6. Kiểm Thử Tự Động & Kỷ Luật Chất Lượng / Testing & Verification Rigor

| Tầng Kiểm Định / Gate | Công Cụ & Phạm Vi / Tooling & Scope | Điểm Nổi Bật / Engineering Rigor |
| :--- | :--- | :--- |
| **Cross-Language Golden Parity** | `tests/golden_vectors.json` -> `goldenVectors.test.ts` (Vitest) + `GoldenVectorsParityTests.cs` (xUnit) | Khẳng định từng đồng VND cho hằng số, 5 bậc thuế, Gross->Net, Net->Gross (`<= 32` vòng, `<= 1 VND`) và đường cong bất biến `10M - 200M` |
| **Unit & Domain Suites** | Vitest (`8+` test files, `150+` tests) + `.NET 10` xUnit (`53` tests, `0` warnings) | Bao phủ Payroll, Annual PIT, Salary Bands, Merit Budget, Global EOR, ESOP 48M, ATS State Machine, OT Điều 98, VietQR CRC-16, 3D Activity Director, Telemetry Guard & Docs Dossier |
| **Static Hygiene Guards** | `wave9StudioRuntime.test.ts` + `projectDocs.test.ts` | Tự động quét toàn bộ `src/` và `docs/` cấm `backdrop-blur`, cấm emoji/dingbat, cấm `unsafe-eval` / HTML injection, kiểm tra `visibilitychange` + `IntersectionObserver` + `fenceSync` |
| **Playwright Headless E2E & Visual QA** | Chromium SwiftShader tại `1440x900` (Desktop) & `390x844` (Mobile) | Xác minh `0` lỗi console/page, `0px` tràn ngang trên cả Desktop & Mobile, kiểm tra trực quan ảnh chụp trạng thái đóng/mở bằng mắt thường |
