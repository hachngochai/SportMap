# SportMap V7 — Bộ Prompt Triển Khai & Thiết Kế ("The Arena Stage")

Tài liệu này chứa **3 bộ prompt sẵn sàng sử dụng** cho đội ngũ `Sport_Life` (SportMap), bám sát đặc tả tại [v7-spatial-stage-idea-2026-11-28.md](v7-spatial-stage-idea-2026-11-28.md) và toàn bộ quy ước trong [AGENTS.md](../../AGENTS.md), [ARCHITECTURE.md](../../ARCHITECTURE.md), [SECURITY.md](../../SECURITY.md).

- **Prompt 1 — Prototype Tương Tác Nhanh (Dùng trước để duyệt cảm giác & hiệu ứng)**
- **Prompt 2 — Triển Khai Chính Thức Vào Ứng Dụng Next.js (`apps/web`)**
- **Prompt 3 — Thiết Kế Asset Minh Họa / Marketing Cho Thẻ Chia Sẻ & Social**

---

## Prompt 1 — Dựng Prototype Tương Tác Độc Lập (`docs/product-ux/v7-prototype/index.html`)

Dùng prompt này khi muốn tạo ngay bản demo chạy trực tiếp trong trình duyệt (không cần DB/Docker) để kiểm nghiệm cảm giác xoay 3D, vòng xoay Vernier và chuyển cảnh morph trên cả PC lẫn điện thoại trước khi tích hợp sâu vào `apps/web`:

```text
Làm việc trên repo SportMap (Datdang06/Sport_Life).
Đọc trước AGENTS.md, SPORTMAP-HANDOFF.md và docs/product-ux/v7-spatial-stage-idea-2026-11-28.md. Tham khảo cấu trúc docs/product-ux/v6-prototype/ để giữ đồng nhất quy ước prototype trong repo.

NHIỆM VỤ:
Xây dựng một prototype tương tác độc lập tại docs/product-ux/v7-prototype/index.html (kèm README.md ngắn) mô phỏng đầy đủ trải nghiệm SportMap V7 "The Arena Stage" lấy cảm hứng từ phong cách 3D Curved Arc Carousel + Tactile Vernier Dial + Seamless Spatial Morph Transition (nhưng tái thiết kế hoàn toàn cho bài toán tìm kèo 9 môn thể thao Việt Nam).

YÊU CẦU TRẢI NGHIỆM BẮT BUỘC TRONG PROTOTYPE:
1. Quỹ đạo vòng cung 3D 9 môn thể thao (bóng đá, cầu lông, pickleball, tennis, bóng rổ, bi-a, chạy bộ, đạp xe, bơi):
   - Vật thể ở tâm phóng lớn, nghiêng nhẹ theo con trỏ/chạm, có bóng đổ sàn studio mềm; các môn hai bên thu nhỏ dọc theo đường cong chéo có chiều sâu.
   - Tận dụng Canvas/WebGL nhẹ hoặc SVG 3D khối cách điệu phong cách designer-vinyl/studio với fallback mượt khi bật Giảm chuyển động.
2. Vòng xoay khắc vạch (Tactile Vernier Dial) ở đáy giữa:
   - Kéo chuột, vuốt ngang trên mobile, cuộn ngang trackpad hoặc bấm phím mũi tên trái/phải để xoay mượt có quán tính lò xo và điểm dừng nam châm (magnetic snap) vào từng môn.
   - Có tùy chọn bật/tắt tiếng "tách" cơ học siêu nhẹ (Web Audio synth, mặc định tắt cho đến khi người dùng bật).
3. HUD tối giản 4 góc lấy cảm hứng studio 2027:
   - Trên-trái: Tên môn lớn + số kèo mẫu (ghi rõ nhãn "Dữ liệu minh họa") + link "Xem tất cả kèo ->".
   - Trên-phải: Chuyển nhanh chế độ [Sân khấu | Danh sách], chuyển khung [Desktop | Mobile 390px], chuyển 5 bảng màu V6 (Emerald, Forest, Ocean, Ivory, Mint) × Sáng/Tối, và nút chuyển tình huống [Có dữ liệu | Vùng chưa có kèo | Giảm chuyển động].
   - Dưới-phải: Cụm Quick-Pick tự đổi nội dung theo đúng đặc thù từng môn từ apps/web/src/i18n/sport-domain-vi.json (ví dụ Bóng đá: Sân 5 / Sân 7 / Thủ môn / Tối nay; Cầu lông: TBY / TB / TB+ / Đánh đôi; Bi-a: 8 bi / 9 bi / Carom 3B; Chạy bộ: 5km / 10km / Pace 6:00 / No-drop...).
4. Chuyển cảnh Morph liền mạch sang "Tủ Trưng Bày Kèo" (Studio Match Configurator):
   - Bấm vào môn ở tâm hoặc thẻ kèo nổi bật sẽ morph êm (không giật trang) sang bố cục 2 cột: trái là Sân Mini trực quan hiển thị ghế trống/đã chốt; phải là thông tin kèo + lưới chọn nhanh vai trò/kiểu suất (1 suất lẻ / Đi cặp 2 suất / Vị trí thủ môn / Vào hàng chờ) + nút pill hành động chính.
   - Thanh đáy có dải 5 thumbnail kèo thu nhỏ (bên trái) để bấm đổi kèo tức thì và bộ đếm "01 / 07" kèm nút mũi tên tròn (bên phải).
5. Không làm bẩn mã nguồn production: chỉ tạo file trong docs/product-ux/v7-prototype/, toàn bộ dữ liệu mẫu ghi rõ là dữ liệu trình diễn, dùng tiếng Việt tự nhiên.
```

---

## Prompt 2 — Master Prompt Triển Khai SportMap V7 Vào Ứng Dụng (`apps/web`)

Dùng prompt này sau khi hai anh em đã ưng ý hướng thiết kế và muốn AI agent triển khai hoàn chỉnh, chuẩn production vào mã nguồn SportMap:

```text
Triển khai SportMap V7 ("The Arena Stage" — Sân khấu chọn kèo 3D & chuyển cảnh không gian) trên repo SportMap (Datdang06/Sport_Life) theo đặc tả tại docs/product-ux/v7-spatial-stage-idea-2026-11-28.md.

Đọc trước AGENTS.md, SPORTMAP-HANDOFF.md, SPORTMAP-PLAN.md, ARCHITECTURE.md và SECURITY.md. Đối chiếu hiện trạng thực tế trong apps/web/src/modules/map/explore.tsx, apps/web/src/modules/ui/mascot-3d/, apps/web/src/modules/ui/sound-engine.ts, apps/web/src/modules/preferences/ và apps/web/src/i18n/sport-domain-vi.json trước khi viết mã.

NGUYÊN TẮC CỐT LÕI (KHÔNG THỎA HIỆP):
1. Dữ liệu thật, không bịa đặt: mọi số lượng kèo, sân, chỗ trống, vị trí thi đấu, lý do gợi ý và phân trang đọc từ hợp đồng API/SSR hiện có (loadDiscoveryPage, /api/discovery/games, /api/discovery/venues, /api/discovery/recommendations). Tuyệt đối không bịa số online, độ khớp giả hay kèo giả; vùng rỗng phải hiển thị đường tiếp tục trung thực.
2. Quyền riêng tư & bảo mật (SECURITY.md): GPS chính xác chỉ tồn tại tạm ở client; tuyệt đối không tự gọi GPS khi mở Sân khấu, không gửi tọa độ thô lên API/URL/log; thẻ chia sẻ công khai không lộ danh sách người chơi, SĐT, email hay vị trí riêng.
3. Responsive Mobile-first & PC:
   - Mobile (< 1024px): chiều cao Sân khấu tối đa ~44–48dvh để thẻ kèo đầu tiên vẫn lộ rõ phía dưới; hỗ trợ vuốt 1 ngón cái; vùng chạm >= 44×44px; không đè nút Bản đồ, Góp ý hay thanh điều hướng 4 mục ở đáy.
   - Desktop (>= 1024px): bố cục triển lãm thoáng, tương tác mượt với kéo chuột, cuộn ngang trackpad và bàn phím, tuyệt đối KHÔNG khóa thao tác cuộn dọc trang.
4. Một ngân sách GPU & Fallback toàn diện:
   - Tái sử dụng three (^0.187.0) và vật liệu từ apps/web/src/modules/ui/mascot-3d/materials.ts (không cài thêm thư viện 3D/motion nặng bên ngoài).
   - Tải lười WebGL bằng next/dynamic(..., { ssr: false }); SSR và trạng thái lỗi WebGL / reduced-motion hiển thị bản 2D Studio Arc sắc nét (CLS <= 0.05).
   - Khi MapLibre GL mở (mapOpen === true), tab nền hoặc ra khỏi viewport, lập tức tạm dừng render loop của Sân khấu 3D để không tranh GPU với bản đồ.
   - Luôn có nút chuyển 1 chạm [Sân khấu | Danh sách]; khi bản đồ hoặc WebGL lỗi, Danh sách vẫn hoạt động 100%.
5. Cấu hình hóa & Đa ngôn ngữ:
   - Môn thể thao và bộ Quick-Pick đọc động từ sportmap.sports + sport-domain-vi.json (không hardcode if/else phá vỡ khả năng thêm môn mới).
   - Toàn bộ chuỗi hiển thị đặt tại apps/web/src/i18n/stage-v7-vi.ts và apps/web/src/i18n/en.ts.
   - Tương thích trọn vẹn 5 bảng màu V6 (emerald, forest, ocean, ivory, mint) × Sáng/Tối/Hệ thống, đạt chuẩn tương phản WCAG AA.

KIẾN TRÚC & PHẠM VI TRIỂN KHAI:
- Tạo module mới gọn gàng tại apps/web/src/modules/stage/:
  1. stage-config.ts: sinh danh sách mục quỹ đạo và quick-pick đặc thù cho cả 9 môn từ sport-domain-vi.json (tách rõ Pool/Carom, NTRP/DUPR, vị trí bóng đá, pace chạy/bơi, không tự quy đổi giữa các hệ).
  2. sport-sculpts.ts: dựng 9 mô hình 3D procedural tối giản mang phong cách studio designer-vinyl (tận dụng vật liệu soft-clay và bóng sàn mềm sẵn có; có fallback huy hiệu 3D tổng quát cho môn mới).
  3. orbit-stage-canvas.tsx + orbit-stage-fallback.tsx: quỹ đạo cong chéo 3D có quán tính lò xo, tilt nhẹ theo con trỏ, tương tác kết nối Pino curator khi người dùng không ẩn linh vật.
  4. vernier-dial.tsx: thanh khắc vạch xúc giác có accessible slider (keyboard + touch + drag + SFX cơ học nhẹ qua sound-engine.ts khi bật âm).
  5. match-showcase-drawer.tsx: chuyển cảnh morph mượt sang Studio Match Configurator (hiển thị trực quan chỗ trống thật + lưới chọn vai trò/suất lẻ/đi cặp/hàng chờ + dải 5 thumbnail kèo + bộ đếm "01 / N"). Mọi hành động ghi đi qua luồng/RPC có sẵn và giữ đúng return URL khi khách cần đăng nhập.
  6. match-poster-card.tsx: tiện ích tạo ảnh thẻ kèo triển lãm (Canvas/SVG phía client) tại /games/[gameId] phục vụ chia sẻ Facebook/Zalo không lộ dữ liệu riêng tư.
- Tích hợp an toàn vào:
  - apps/web/src/modules/map/explore.tsx: chế độ chuyển [Sân khấu | Danh sách] đồng bộ URL ngắn qua canonicalDiscoveryUrl() và lưu chế độ ưa thích trong modules/preferences.
  - apps/web/src/modules/onboarding/: tùy chọn "Xếp túi 1–5 môn" kiểu quỹ đạo 3D kèm khay 5 ô trang bị ở Bước 1, giữ nguyên draft/revision/idempotency và chế độ lưới cơ bản cho trợ năng.
  - Đưa tính năng sau cờ cấu hình (cập nhật apps/web/.env.example bằng giá trị mẫu an toàn).

KIỂM THỬ & NGHIỆM THU BẮT BUỘC TRƯỚC KHI CHỐT:
1. Viết unit/contract test cho stage-config (9 môn + môn mở rộng), đồng bộ URL/filter, và kiểm tra không rò rỉ dữ liệu riêng trong match-poster.
2. Kiểm tra đầy đủ 15 tiêu chí V7-ST01 đến V7-ST15 trong docs/product-ux/v7-spatial-stage-idea-2026-11-28.md trên cả mobile (390×844, 320px) và desktop (1440×900), đủ 5 palette × Sáng/Tối, trạng thái WebGL lỗi và prefers-reduced-motion.
3. Chạy đầy đủ ở thư mục gốc repo:
   - pnpm typecheck
   - pnpm test
   - pnpm build
   - pnpm test:auth
4. Báo cáo ngắn gọn kết quả thực tế (PASS/BLOCKED theo từng tiêu chí V7-ST01..V7-ST15), kích thước chunk bổ sung và các file đã thay đổi. Trao đổi bằng tiếng Việt.
```

---

## Prompt 3 — Prompt Sinh Asset Minh Họa Editorial (Tùy Chọn Cho Ảnh Bìa / Banner Giới Thiệu V7)

Dùng prompt này nếu cần tạo bộ ảnh tĩnh siêu sạch đồng bộ phong cách triển lãm 2027 (cho trường hợp ảnh bìa mặc định theo môn hoặc bài giới thiệu sản phẩm trên Facebook/TikTok):

```text
Minimalist 2027 industrial-design studio product photograph of a single recreational sports artifact floating gently above an off-white architectural gallery floor (#F5F7F6) with a soft diffused elliptical contact shadow underneath.
Subject: [THAY MÔN: e.g., matte emerald carbon badminton racket paired with a crisp ivory feather shuttlecock / honeycomb pickleball paddle with neon apricot perforated ball / sculpted white-and-emerald runner sneaker with subtle mint midsole / glossy dark-slate 8-ball beside chalk-tipped maple cue].
Style: High-end designer vinyl meets refined sports editorial, subtle matte clay and satin anodized aluminum textures, clean studio softbox lighting, generous negative space around the object for minimalist Swiss typography overlays.
Strict rules: Centered single subject, ultra-clean silhouette, no people, no hands, no text, no logos, no watermarks, no cluttered background. Aspect ratio 4:3.
```
