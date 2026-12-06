# 03. Công Nghệ Bên Trong / Tech Stack & Architecture

> Phân tích toàn diện kiến trúc kỹ thuật, phiên bản thư viện thực tế, động cơ toán học song hành TypeScript / `.NET 10`, pipeline đồ họa Three.js WebGL2 đạt chuẩn **60 FPS & chống lag SwiftShader**, và phòng thủ bảo mật OWASP Strict CSP trong **CodaHR Enterprise v6.0**.
>
> Deep technical architecture dossier covering exact verified dependencies, dual-runtime TypeScript / `.NET 10` mathematical parity, WebGL2 custom GLSL shaders, 60 FPS SwiftShader anti-lag strategy, zero-PointLight lighting design, and OWASP Strict CSP defense-in-depth.

---

## 1. Bảng Công Nghệ Chính Xác / Verified Tech Stack

| Tầng / Layer | Công Nghệ & Phiên Bản Thực Tế / Exact Version | Vai Trò Trong Hệ Thống / Responsibility |
| :--- | :--- | :--- |
| **Frontend Runtime** | `react@^19.0.0`, `react-dom@^19.0.0` | SPA UI + `React.lazy`, `Suspense`, `createPortal` |
| **Language & Strictness** | `typescript@^5.7.3` (`strict`, `noUnusedLocals`, `noUnusedParameters`) | Kiểm soát kiểu tuyệt đối trên toàn bộ `src/` |
| **3D Engine** | `three@^0.187.0`, `@types/three@^0.187.0` | WebGL2 Pavilion Stage, 5 GLSL shaders, InstancedMesh, PMREM IBL |
| **Build & Bundler** | `vite@^6.2.0`, `@vitejs/plugin-react@^4.3.4` | Tách chunk thủ công (`manualChunks`), nhúng tài liệu `?raw` |
| **Styling System** | `tailwindcss@^4.0.9`, `@tailwindcss/vite@^4.0.9` | Design tokens Scandinavian Porcelain/Cobalt & Dark Mode (`[data-theme="dark"]`) |
| **Offline VietQR** | `qrcode@^1.5.4`, `@types/qrcode@^1.5.5` | Sinh ma trận QR nội bộ cho chuỗi EMVCo NAPAS 247 (inline SVG) |
| **Frontend Test Runner** | `vitest@^3.0.7` | `150+` bài kiểm thử đơn vị, golden vectors & static hygiene |
| **Backend API** | `.NET 10` Minimal API (`CodaHr.Domain`, `CodaHr.Api`, `TreatWarningsAsErrors=true`) | 9 REST endpoints, RFC 7807 `ProblemDetails`, OpenAPI 3.1 (`docs/openapi.yaml`) |
| **Backend Test Suite** | `xUnit` + `WebApplicationFactory<Program>` (`CodaHr.Api.Tests`) | `53` bài kiểm thử tích hợp & đối chiếu `tests/golden_vectors.json` |
| **Infrastructure** | Docker multi-stage, `nginx.conf`, `postgres:16-alpine`, `redis:7-alpine` | Reverse proxy `/api/`, Gzip, immutable cache, AOF + `allkeys-lru` |

---

## 2. Kiến Trúc Mô-Đun Toàn Hệ Thống / Modular System Architecture

```text
+---------------------------------------------------------------------------------+
| Browser SPA (React 19 + TypeScript 5.7 Strict + Vite 6 Manual Chunks)           |
|                                                                                 |
|  [Entry: index.js + react.js]                                                   |
|     |-- App.tsx (48px Masthead, Hotkeys, 80ms Deferred Deep Mount)              |
|     |-- Lazy Chunk: pavilion-stage.js                                           |
|     |     |-- CompensationPavilion3DStage.tsx (WebGL2 Persistent Canvas)        |
|     |     |-- graphics/pavilionGraphicsKit.ts (5 GLSL Shaders, 20 PBR Maps)     |
|     |     |-- graphics/livingPavilionActors.ts (CFO, Director, Auditor, Arcs)   |
|     |     |-- graphics/clientPerfTelemetryGuard.ts (Ring Buffer Telemetry)      |
|     |     |-- engines/pavilionActivityDirector.ts (4-Phase State Machine)       |
|     |     |-- engines/payroll2026.ts | globalEorEngine.ts | esopVestingEngine.ts|
|     |-- Lazy Chunk: workbench-deep.js (80ms deferred, T=0 <= 3 JS chunks)       |
|     |     |-- WorkbenchDeep.tsx + 8 HRIS Views + VietQrSvg + PayslipPrintModal  |
|     |     |-- engines/pitFinalizationEngine.ts | salaryBandEngine.ts | ats.ts   |
|     |-- Lazy Chunk: project-docs.js                                             |
|           |-- ProjectDocsDrawer.tsx + 4 standalone docs/*.md (?raw imports)     |
+-----------------------------------------+---------------------------------------+
                                          | HTTPS / Static + /api/v1/*
                                          v
+---------------------------------------------------------------------------------+
| Nginx Reverse Proxy (:3000 -> :80) · Strict CSP · Gzip · 1y Immutable /assets/  |
+-----------------------------------------+---------------------------------------+
                                          | /api/v1/* & /health
                                          v
+---------------------------------------------------------------------------------+
| .NET 10 Minimal API (CodaHr.Api :8080) · Security Headers · RFC 7807 Problems   |
|   |-- GET  /health                          |-- GET  /api/v1/payroll/constants  |
|   |-- POST /api/v1/payroll/gross-to-net     |-- POST /api/v1/payroll/net-to-gross
|   |-- POST /api/v1/payroll/batch-run        |-- GET  /api/v1/ats/candidates     |
|   |-- POST /api/v1/ats/candidates/{id}/transition                               |
|   |-- POST /api/v1/global/eor-compare       |-- POST /api/v1/equity/esop-schedule
|                                         |                                       |
|   +--> CodaHr.Domain (VietnamPayrollEngine, GlobalEorEngine, EsopVestingEngine, |
|                       AtsStageStateMachine)                                     |
|   +--> PostgreSQL 16 (:5432) + Redis 7 (:6379, AOF + 256MB allkeys-lru)         |
+---------------------------------------------------------------------------------+
```

---

## 3. Động Cơ Toán Học Song Hành & Độ Khớp Bit-for-Bit / Dual-Runtime Parity Engines

Toàn bộ nghiệp vụ lõi được tách thành các **pure deterministic engines** không phụ thuộc DOM hay framework, chia sẻ cùng bộ kiểm chứng `tests/golden_vectors.json` (xem chi tiết tại `docs/ADR-001-Vietnam-2026-Law109-Tax-Engine.md`):

1. **Biểu diễn số nguyên VND chính xác & làm tròn nhất quán**:
   - TypeScript dùng số nguyên làm tròn (`Math.round`), `.NET 10` dùng `long` kết hợp nhân `decimal` với `MidpointRounding.AwayFromZero` — cho kết quả khớp tuyệt đối từng đồng VND trên mọi số không âm.
2. **Bộ giải ngược Net -> Gross bằng tìm kiếm nhị phân đơn điệu (`solveNetToGrossDetailed`)**:
   - Vì hàm thu nhập thực lĩnh `f(gross) = gross - insurance(gross) - pit(gross)` luôn đơn điệu tăng với đạo hàm `>= 1 - 0.105 - 0.35 = 0.545 > 0`, thuật toán binary search có cận động luôn hội tụ trong **`<= 32` vòng lặp** với sai số **`<= 1 VND`**, bất kể mức đóng bảo hiểm tùy chỉnh hay điểm gãy trần `50,6tr` BHXH/BHYT vs `74tr - 106,2tr` BHTN.
3. **Bất biến Luật 109/2025 vs Luật cũ 2025**:
   - Cả 2 biểu thuế đều tính trên cùng cơ sở bảo hiểm để đo thuần chênh lệch thuế suất, đảm bảo bất biến `pit2026 <= pit2025` trên toàn dải `10M - 200M VND` qua 4 vùng lương và nhiều mức người phụ thuộc.
4. **Động cơ EOR, ESOP, ATS & EMVCo VietQR**:
   - `globalEorEngine.ts` + `GlobalEorEngine.cs`: Tính chuẩn trần đóng góp 4 quốc gia (`VN` 21,5% có trần, `SG` CPF 17% trần `$72k` + SDL, `DE` 20,5% với 2 trần BBG `$104k / $71,6k`, `US` FICA 6,2% trần `$176,1k` + Medicare 1,45% + FUTA/SUTA + Healthcare).
   - `globalPayroll3dEngine.ts`: Bổ sung tọa độ cầu 3D (`latLonToSphere3D`), phép nội suy cầu SLERP (`buildGreatCircleCorridor`) và kinh tế hành lang 6 hub (`VN / SG / US / DE / UK / JP`).
   - `esopVestingEngine.ts` + `EsopVestingEngine.cs`: Tạo lịch vesting 49 điểm (`M0..M48`), mở khóa `25%` tại tháng 12, tính thuế VN `0,1%` trên doanh thu gộp vs Mỹ `20%` trên lãi vốn.
   - `pricing.ts`: Sinh chuỗi TLV chuẩn **EMVCo / NAPAS 247 (GUID `A000000727`, mã dịch vụ `QRIBFTTA`, tiền tệ ISO 4217 `704`)** và tính mã kiểm tra **CRC-16/CCITT-FALSE** (`poly 0x1021`, `init 0xFFFF`).

---

## 4. Kiến Trúc Đồ Họa WebGL2, 5 GLSL Shaders & Chiến Lược 60 FPS Chống Lag SwiftShader

Đài Kiến Trúc 3D (`CompensationPavilion3DStage.tsx`, `pavilionGraphicsKit.ts`, `livingPavilionActors.ts`) được thiết kế để đạt **60 FPS trên GPU phần cứng** đồng thời **không bao giờ treo khung hình trên phần mềm giả lập SwiftShader**:

### 4.1 Năm Shader GLSL Tùy Biến & 20 Bản Đồ PBR Thủ Tục

- **`CompensationGlassStepGLSL`**: Kính sứ mờ đa tầng hiển thị tỷ trọng Bảo hiểm / Thuế TNCN / Thực lĩnh, kèm hiệu ứng Fresnel cạnh vát, vạch chia bậc luật định và xung ánh sáng mềm.
- **`EsopVestingPulseGLSL`**: Đọc thuộc tính instanced `aMonthIndex` trên 1 `InstancedMesh` duy nhất cho 48 lăng trụ pha lê, chạy sóng sáng ngọc lục bảo tuần tự từ `M1 -> M48` và nhấn vàng kim tại mốc Cliff `M12`.
- **`PorcelainPavilionFloorGLSL`**: Sàn sứ đá vôi kẻ ron kiến trúc `1,5m` khử răng cưa bằng `fwidth()`, nhúng vòng la bàn luật định, bóng tiếp xúc giải tích (analytical contact AO) dưới các khối đài và hòa mượt vào chân trời.
- **`SectionCutawayGLSL`**: Cắt phẳng không gian thực (`dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w < 0 -> discard`) tạo mặt cắt kiến trúc với lớp gạch chéo poche mặt sau (`!gl_FrontFacing`) và viền phát sáng ngọc lục bảo dọc đường cắt.
- **`PavilionClerestorySkyGLSL`**: Vòm bầu trời chuyển mượt giữa ánh sáng giếng trời Bắc Âu ban ngày và dải cực quang FinTech xanh lam ban đêm.
- **20 Bản Đồ PBR Thủ Tục (`createPavilionPbrSuite` + `AtelierSoftboxPMREM`)**: Tạo hoàn toàn trong RAM bằng `DataTexture` tuần hoàn (Nordic Travertine, Porcelain Limestone, Brushed Titanium, Champagne Bronze, Slate Navy Vault) kèm `normalizeBoxProjectUvs()` đảm bảo mật độ texel đồng nhất trên mọi mặt cạnh vát.

### 4.2 Quy Tắc Ánh Sáng `0 PointLights` & Tối Ưu Vẽ GPU

- **Tuyệt đối `0 PointLights`**: Toàn cảnh chỉ dùng `1 HemisphereLight` + `2 DirectionalLight` (`keyLight` đổ bóng `PCFSoftShadowMap`, `rimLight` tách khối) + môi trường IBL `AtelierSoftboxPMREM` được cache trước và chỉ gắn lại khi đổi preset (dirty-checked).
- **Gom Lệnh Vẽ Bằng `InstancedMesh`**:
  - `48` lăng trụ ESOP -> `1` draw call.
  - `40` xung giải ngân trên 5 cung Catmull-Rom -> `1` draw call.
  - `28` xung thanh toán trên Vòm EOR -> `1` draw call.
  - `14` trục neo hầm thuế, `13` thanh giằng vòm, `13` vòng đệm chân cột, `8` điểm sáng Approval Halo -> mỗi nhóm `1` draw call.
- **0 Cấp Phát Bộ Nhớ Trên Mỗi Khung Hình (Zero Per-Frame Allocations)**: `livingPavilionActors.ts` tái sử dụng toàn bộ scratch objects (`scratchDummy`, `scratchPoint`) trong `update()`; mọi Geometry, Material, Texture và PMREM RenderTarget đều đăng ký qua `DisposableRegistry.track()` để giải phóng sạch 100% khi unmount.

### 4.3 Bộ 6 Cơ Chế 60 FPS & Chống Lag SwiftShader

1. **Phân tầng phần cứng tự động (`detectRenderTier(gl)`)**:
   - Phát hiện chuỗi trình điều khiển phần mềm (`swiftshader|llvmpipe|softpipe|mesa offscreen|swrast`).
   - `high-gpu`: `DPR <= 2.0`, bản đồ bóng `2048x2048`, chạy `requestAnimationFrame` tốc độ đầy đủ.
   - `balanced-swiftshader`: `DPR <= 1.0`, bản đồ bóng `1024x1024`, nhịp khung có điều tiết (`140ms` timer + `wakeRenderRef` đánh thức tức thì khi người dùng tương tác).
2. **`preserveDrawingBuffer: false` & Cập Nhật Bóng Bẩn (`shadowMap.autoUpdate = false`)**:
   - Loại bỏ hoàn toàn hiện tượng nghẽn copy framebuffer trên SwiftShader và chỉ tính lại shadow map khi thông số lương, lighting, cutaway hoặc pha điều hành thực sự đổi (`markShadowDirty()`).
3. **Kiểm Soát Áp Lực Hàng Đợi WebGL2 (`fenceSync`)**:
   - Chèn `gl2.fenceSync(SYNC_GPU_COMMANDS_COMPLETE, 0)` + `gl2.flush()` sau mỗi `renderer.render()` và kiểm tra không chặn `clientWaitSync(activeFence, 0, 0)` ở khung tiếp theo để tránh dồn hàng đợi GPU.
4. **Cổng Tạm Dừng Đa Tầng (0% GPU Khi Không Quan Sát)**:
   - Tự dừng render khi tab ẩn (`visibilitychange` / `document.hidden`), khi cuộn khỏi màn hình (`IntersectionObserver` `threshold: 0.05`), khi người dùng bấm Pause, khi `prefers-reduced-motion: reduce` (giảm tốc độ 0.2x), và khi nhận sự kiện **`tvt:pause-bg-webgl`** (kích hoạt tự động lúc mở **Trình Đọc Tài Liệu Dự Án**).
5. **Đo Đạc Hiệu Năng Không Gây Re-Render React (`ClientPerfTelemetryGuard`)**:
   - Khởi động đồng bộ 6 khung (`skipFirstN: 5` + 1 mẫu ổn định), lưu thời gian xử lý vào bộ đệm vòng `Float32Array(16)`, ghi trực tiếp vào `fpsTextRef.current.textContent` mỗi 2 khung mà không gọi `setState`, đồng thời kiểm soát nhất quán Rule 14 (`displayedFps <= min(60, ceil(1000 / displayedMs))`) và công bố `window.__TVT_STAGE_METRICS__`.
6. **Tách Chunk Vite & Trì Hoãn 80ms Dưới Màn Hình Đầu (`vite.config.ts` + `App.tsx`)**:
   - Chia 4 chunk rõ ràng: `react`, `pavilion-stage`, `workbench-deep` (trì hoãn 80ms để T=0 chỉ tải `<= 3` JS chunks) và `project-docs` (tách riêng 4 tài liệu Markdown).

---

## 5. Phòng Thủ Bảo Mật OWASP & Strict CSP / Security Architecture

Chi tiết quyết định kiến trúc bảo mật được ghi nhận tại `docs/ADR-002-FormulaSafe-Payroll-CSV-Security.md`:

- **Strict Content-Security-Policy** (đồng bộ ở `index.html` và `nginx.conf`):
  ```text
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self';
  worker-src 'self' blob:; object-src 'none'; base-uri 'self';
  ```
- **Zero-Sink DOM & Anti-XSS**: Cấm tuyệt đối `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write` và `eval` trên toàn bộ `src/`. Cả QR thanh toán (`VietQrSvg.tsx`) lẫn trình đọc Markdown tích hợp (`ProjectDocsDrawer.tsx`) đều render 100% bằng phần tử React JSX thuần; host WebGL dọn DOM bằng `container.replaceChildren(canvas)`.
- **Chống CSV Formula Injection (`CWE-1236`) & Lỗi Font Excel**: Mọi ô xuất CSV MBBank Biz / VCB DigiBiz đi qua `escapeCsvCell()` chèn dấu nháy đơn `'` trước mọi ký tự kích hoạt công thức (`=`, `+`, `-`, `@`, `\t`, `\r`), chuẩn RFC 4180 và thêm tiền tố UTF-8 BOM (`\uFEFF`) + dòng `\r\n`.
- **Phòng Thủ API `.NET 10`**: Gắn cứng `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, kiểm tra biên đầu vào nghiêm ngặt và trả chuẩn RFC 7807 `ProblemDetails` không rò rỉ stack trace.
- **Vệ Sinh CSS & Giao Diện**: Không dùng `backdrop-blur` gây tụt FPS compositing, áp dụng `content-visibility: auto`, `overflow-x: clip`, `overscroll-behavior: contain` và không dùng bất kỳ emoji/dingbat Unicode nào trong mã nguồn.
