# SportMap V7 — Ý Tưởng & Đặc Tả Thiết Kế: "The Arena Stage" (Sân Khấu Chọn Kèo 3D 2027)

- **Ngày lập:** 28/11/2026
- **Trạng thái:** Bản thiết kế ý tưởng (Concept Blueprint) dành cho đội ngũ phát triển `Sport_Life` (SportMap) review và triển khai nối tiếp nền tảng V6.
- **Tài liệu gốc đối chiếu:** [AGENTS.md](../../AGENTS.md) · [SPORTMAP-HANDOFF.md](../../SPORTMAP-HANDOFF.md) · [SPORTMAP-PLAN.md](../../SPORTMAP-PLAN.md) · [ARCHITECTURE.md](../../ARCHITECTURE.md) · [SECURITY.md](../../SECURITY.md) · [Kế hoạch V6](v6-experience-plan-2026-11-21.txt)
- **Nguồn cảm hứng tương tác:** Video showcase *"Webshops in 2027"* của `@fbxdigital` (`tiktok.com/@fbxdigital/video/7707595291377143072`) — kết hợp ngôn ngữ triển lãm vật thể nổi 3D theo quỹ đạo vòng cung, vòng xoay khắc vạch xúc giác (tactile vernier dial) và chuyển cảnh không gian liền mạch (spatial morph transition) vào màn chi tiết.

---

## 1. Tóm Tắt Ý Tưởng Đột Phá (The Big Idea)

> **Biến thao tác "lọc kèo – chọn môn – xin suất" khô khan thành một *Sân Khấu Triển Lãm Thể Thao Không Gian* (Spatial Sport Stage) — nơi 9 môn thể thao lơ lửng sống động trên quỹ đạo 3D tối giản, xoay mượt bằng đầu ngón tay như đồng hồ cơ học, và biến hình liền mạch thành bảng chốt suất trong đúng 1 chạm.**

### Vì sao không "sao chép webshop", mà phải tái sinh thành ý tưởng độc bản cho SportMap?

Video gốc của `@fbxdigital` gây ấn tượng mạnh nhờ 4 đòn bẩy thị giác – tương tác:
1. **Không gian phòng trưng bày cực thoáng (Editorial Off-White Studio):** Nền sạch, ánh sáng mềm, bóng đổ sàn tinh tế, chữ tối giản có phân cấp mạnh → sản phẩm tự tỏa sáng không cần banner quảng cáo.
2. **Quỹ đạo vòng cung chéo 3D (Diagonal Perspective Arc):** Vật thể ở tâm phóng lớn nổi bật, các vật thể hai bên thu nhỏ dần theo chiều sâu không gian.
3. **Vòng xoay khắc vạch (Tactile Vernier Scrubber Dial):** Kéo trackpad / vuốt ngang / trượt thanh vạch `| | | | |` ở đáy giữa mang lại cảm giác "vặn bánh xe thật" thay vì bấm nút rời rạc.
4. **Chuyển cảnh biến hình tức thì (Seamless Spatial Morph):** Bấm vào vật thể ở tâm không giật sang trang mới trắng xóa, mà vật thể tự trượt sang trái làm tâm điểm, bên phải mở ra bảng chọn nhanh dạng lưới pill (như chọn size `40–46`), phía dưới là thanh thumbnail chuyển nhanh kèm bộ đếm `01 / 07`.

**Cách SportMap V7 chuyển hóa sáng tạo để tạo bản sắc chưa ứng dụng thể thao nào tại Việt Nam có:**

| Thành phần trong tham chiếu 2027 | Phiên bản SportMap V7 — "The Arena Stage" (Độc lạ & Thực dụng) |
|---|---|
| Đôi sneaker 3D lơ lửng trên vòng cung | **9 Cổ Vật Thể Thao 3D (Procedural Clay/Vinyl Sculpt)** đại diện 9 môn trong `sport-domain-vi.json` — tận dụng ngay `three` (`^0.187.0`) & bộ vật liệu đã có sẵn trong `apps/web/src/modules/ui/mascot-3d/`! |
| Thanh trượt khắc vạch ở đáy giữa | **Vòng Xoay Chọn Môn Vernier + Âm Thanh Tích Tắc Cơ Học** (nối trực tiếp `sound-engine.ts` khi người dùng bật SFX, hỗ trợ cuộn trackpad, vuốt 1 ngón cái và phím mũi tên). |
| Tên mẫu + giá tiền (`$149.99`) góc trên-trái | **HUD Dữ Liệu Thật Góc Trên-Trái:** Tên môn lớn + chỉ số kèo/sân thật theo vùng đang xem (ví dụ: `14 kèo còn chỗ · 6 sân gần vùng chọn` — **tuyệt đối không bịa số**, nếu 0 kèo hiển thị lối hành động trung thực `"Chưa có kèo · Tạo lời rủ →"`). |
| Hàng chọn nhanh size giày `40–46` góc dưới-phải | **Cụm Quick-Pick Thông Minh Đổi Hình Theo Môn** đọc trực tiếp từ `sport-domain-vi.json`: Bóng đá (`Sân 5 · Sân 7 · Thủ môn · Tối nay`), Cầu lông (`TBY · TB · TB+ · Đánh đôi`), Pickleball (`2.5+ · 3.0+ · Social · Đôi`), Bi-a (`8 bi · 9 bi · Carom 3B`), Chạy bộ (`5km · 10km · Pace 6:00 · No-drop`), v.v. |
| Màn chi tiết sản phẩm + lưới `SHOE SIZE` + nút `Select a size` | **Tủ Trưng Bày Kèo Không Gian (Studio Match Configurator):** Bấm vào môn hoặc kèo nổi bật sẽ morph mượt thành màn 2 cột: bên trái là **Mô Hình Sân Mini 3D / Ảnh Bìa Kèo** thể hiện trực quan các ô suất trống – đã chốt thật; bên phải là **Lưới Chọn Vai Trò / Kiểu Đăng Ký** (`Thủ môn` / `1 suất lẻ` / `Đi cặp 2 suất` / `Nhóm Pace`) + 1 nút pill chốt suất duy nhất nối thẳng giao dịch nguyên tử V5/V6. |
| Dải 5 thumbnail đáy trái + bộ đếm `01 / 07` đáy phải | **Dải 5 Kèo Khớp Nhất (Live Match Strip):** Chuyển nhanh giữa các kèo thật đang mở cùng môn ngay trong Sân khấu mà không phải bấm Back ra danh sách; kèm nút tròn `→` và lối thoát tức thì sang **Bản đồ** hoặc **Danh sách đầy đủ**. |

---

## 2. Ba Trụ Cột Sáng Tạo Độc Lạ Của SportMap V7

### Trụ cột 1: "Quỹ Đạo 9 Môn" (Spatial Sport Orbit & Tactile Vernier Dial)

- **Chế độ song hành không ép buộc:** Trên trang Khám phá (`/`), người dùng có nút chuyển gọn ở thanh đầu mục: **`Sân khấu` | `Danh sách`** (cùng với nút **`Bản đồ`** hiện có).
  - Người thích tốc độ/truyền thống luôn giữ nguyên giao diện danh sách V6 đầy đủ.
  - Người bật `Sân khấu` bước vào không gian triển lãm 3D tối giản với nền studio tương thích trọn vẹn **5 bảng màu V6** (`emerald`, `forest`, `ocean`, `ivory`, `mint`) và chế độ **Sáng / Tối / Hệ thống**.
- **9 Cổ Vật Thể Thao 3D (Procedural Three.js — siêu nhẹ, không cần tải file GLB nặng):**
  Kế thừa triết lý *designer-vinyl / soft-clay studio* từ `apps/web/src/modules/ui/mascot-3d/materials.ts` và `sculpt.ts` (đã có sẵn bóng đá, bóng rổ, vợt cầu lông, quả cầu, giày sneaker!):
  1. `football` (**Bóng đá**): Quả bóng lục giác nổi khối + găng thủ môn mini lơ lửng lệch góc.
  2. `badminton` (**Cầu lông**): Vợt carbon mảnh nghiêng 32° + quả cầu lông vũ tự xoay chậm.
  3. `pickleball` (**Pickleball**): Vợt mặt tổ ong mờ + bóng đục lỗ nổi bật màu năng lượng.
  4. `tennis` (**Tennis**): Vợt khung oval + bóng nỉ vàng có đường chỉ trắng nổi.
  5. `basketball` (**Bóng rổ**): Quả bóng cam vân gân sâu + vòng vành rổ tối giản nghiêng nhẹ.
  6. `billiards` (**Bi-a**): Bi số 8/9 phủ clearcoat bóng gương + đầu cơ phấn xanh lam.
  7. `running` (**Chạy bộ**): **Đôi giày chạy bộ đế carbon tối giản** (một cái "nháy mắt" tri ân tinh tế hình ảnh sneaker trong video `@fbxdigital`!).
  8. `cycling` (**Đạp xe**): Bánh xe road căm mảnh khí động học + mũ bảo hiểm thể thao.
  9. `swimming` (**Bơi**): Kính bơi tròng gương phản sáng + phao phân làn mini.
- **Vật lý chuyển động có hồn (Tactile Physics):**
  - Quỹ đạo cong chéo (`x(t)`, `y(t)`, `z(t)`, `scale(t)`) với lực quán tính lò xo (*critically-damped spring*), tự hút nhẹ vào mốc môn gần nhất (magnetic detent) khi thả tay.
  - Khi di chuyển con trỏ (desktop) hoặc chạm nhẹ (mobile), vật thể tâm nghiêng tinh tế ±8° theo góc nhìn và đổ bóng elip mềm xuống mặt sàn studio.
  - Khi đổi môn trên dial, một tiếng *"tách"* cơ học cực nhẹ phát ra nếu người dùng đã bật SFX trong `sound-engine.ts` (tôn trọng mặc định không làm phiền và nút tắt âm).
- **Mở rộng theo cấu hình:** Thứ tự và danh sách môn đọc hoàn toàn từ cấu hình `sportmap.sports` + `sport-domain-vi.json`. Nếu tương lai thêm môn thứ 10 mà chưa có mesh 3D riêng, tự sinh huy hiệu khối 3D trung tính từ `color` + `SportIcon` (không hardcode `if/else` vỡ app).

### Trụ cột 2: "Chuyển Cảnh Biến Hình Vào Tủ Trưng Bày Kèo" (Seamless Spatial Morph → Studio Match Configurator)

Đây là khoảnh khắc **"wow" thật sự** kết nối thẩm mỹ 2027 với nghiệp vụ lõi của SportMap ("chốt việc ra sân nhanh nhất"):

1. **Chạm vào môn trung tâm hoặc nút `Khám phá kèo →`:**
   - Các môn hai bên trượt êm ra ngoài rìa và mờ dần (`opacity → 0`, `240ms cubic-bezier(.22, 1, .36, 1)`).
   - Vật thể 3D của môn đang chọn trượt mượt sang nửa trái màn hình, đồng thời biến hóa thành **Sân Mini 3D Trực Quan (Live Slot Diorama)** (hoặc khung ảnh bìa kèo đã duyệt nếu kèo có `coverPhoto` hợp lệ!).
   - Trên Sân Mini 3D, **các chấm ghế / vị trí thi đấu** phản ánh trung thực trạng thái chỗ thật từ server (`openSeats`, `confirmedCount`, `waitlistCount`, hoặc hạn mức vị trí `goalkeeper / outfield` của bóng đá) — chạm để xoay nhẹ góc nhìn, hoặc bấm **"Mở ghim trên Bản đồ"** để xem sân công cộng.
2. **Nửa phải là Bảng Chốt Suất Kiểu Studio (Right Configurator Panel):**
   - **Đầu mục:** Tên kèo / thể thức, thời gian theo múi giờ địa phương sân, tên sân kèm nhãn nguồn minh bạch (`Sân công cộng` / `Điểm hẹn công cộng` / `Chủ kèo tự khai`), mức trình độ đúng hệ môn (không quy đổi NTRP/DUPR/Pool/Carom), lý do gợi ý V6 nếu thuộc luồng `Dành cho bạn`.
   - **Lưới Chọn Nhanh Tương Ứng Nghiệp Vụ (Grid 2×3 kiểu size-grid tối giản):**
     - *Bóng đá:* Chọn vị trí còn trống (`Thủ môn · còn 1`, `Cầu thủ sân · còn 3`, hoặc `Cáp nguyên đội`). Vị trí đã đủ tự khóa rõ ràng (tuân thủ B02).
     - *Cầu lông / Pickleball / Tennis:* Chọn nhanh `1 suất lẻ`, `Đi cặp (2 suất)`, hoặc `Vào danh sách chờ` nếu kèo đã đầy.
     - *Chạy bộ / Đạp xe / Bơi:* Hiển thị các thẻ thông số buổi (`Cự ly`, `Khoảng pace/tốc độ`, `Cách chờ nhau`, `Bể bơi / Nước mở + link hướng dẫn an toàn`).
   - **Một nút CTA pill duy nhất theo đúng trạng thái thực tế:** `"Xin tham gia"`, `"Đăng ký cặp 2 suất"`, `"Vào hàng chờ"`, `"Xác nhận lại suất"`, hoặc `"Đăng nhập để xin suất"` (khách vẫn xem thoải mái, đăng nhập xong quay lại đúng kèo — tuân thủ A05 & V6-ON04).
   - **Liên kết phụ rõ ràng:** `"Xem đầy đủ chi tiết & chat kèo →"` đi thẳng `/games/[gameId]`.
3. **Thanh Điều Khiển Đáy (Bottom Studio Dock):**
   - **Góc dưới-trái:** Dải 5 thẻ thu nhỏ (thumbnail strip) hiển thị 5 kèo tiếp theo trong danh sách kết quả hiện tại (gồm badge môn/ảnh bìa + giờ ngắn + số chỗ trống) để lướt so sánh kèo cực nhanh mà không mất bối cảnh.
   - **Góc dưới-phải:** Bộ đếm kiểu tạp chí (`01 / 07` — tính trên tập kết quả đang tải, có nút tải trang kế tiếp theo keyset cursor thật) + nút tròn `←` / `→` và nút thu gọn về `Danh sách`.

### Trụ cột 3: Ba Điểm Chạm Sáng Tạo Phụ Trợ (Độc Quyền SportMap)

Để ý tưởng không chỉ dừng ở màn Khám phá mà lan tỏa thành một **hệ trải nghiệm thống nhất**:

1. **Onboarding "Xếp Túi Ra Sân 3D" (`/onboarding` Bước 1):**
   - Thay vì danh sách checkbox đơn điệu khi chọn 1–5 môn yêu thích, người mới xoay nhẹ vòng cung 3D để chọn môn; mỗi môn bấm chọn sẽ bật sáng viền accent và rơi gọn vào **"Khay 5 ô trang bị"** ở góc dưới-trái (giống dải 5 thumbnail trong video gốc!).
   - Vẫn giữ nguyên chế độ form truyền thống accessible (`checkbox` thật phía dưới + chuyển nhanh dạng lưới nút cho người bật `reduced-motion`), đảm bảo hoàn tất Bước 1 trong < 20 giây, không thay đổi hợp đồng lưu nháp V6.
2. **Pino Studio Curator (Kết nối linh vật có sẵn):**
   - Linh vật 3D **Pino** (`apps/web/src/modules/ui/mascot-3d/`) không bị bỏ rơi mà trở thành "giám tuyển sân khấu": khi người dùng dừng lại ở Cầu lông, Pino ló nhẹ ở góc với động tác đánh cầu (`smash`); dừng ở Bóng đá thì tâng bóng (`juggle`); dừng ở Bóng rổ thì úp rổ (`dunk`) — tái sử dụng 100% animation đã lập trình trong `animator.ts`!
   - Khi người dùng mở Bản đồ, bật Ẩn linh vật hoặc bật Giảm chuyển động, Pino tự động rút gọn/ẩn theo đúng quy tắc V6 §8.3.
3. **Thẻ Kèo Triển Lãm Khi Chia Sẻ Facebook / Zalo ("Match Poster Mode" — Nâng cấp A05):**
   - Trên trang công khai `/games/[gameId]`, thêm nút **"Tạo thẻ ảnh chia sẻ"** (render phía client từ Canvas/SVG tối giản theo đúng thẩm mỹ Studio 2027: nền off-white hoặc tối theo palette, biểu tượng môn nổi bật, giờ + sân công cộng + số chỗ còn trống + mã QR mở link kèo).
   - **Bất biến bảo mật:** Thẻ chia sẻ tuyệt đối chỉ dùng dữ liệu kèo công khai — không bao giờ in danh sách người tham gia, số điện thoại, avatar riêng tư hay tọa độ cá nhân.

---

## 3. Wireframe Bố Cục Responsive (Desktop & Mobile)

### 3.1. Desktop (`>= 1024px`) — Bố cục triển lãm toàn khung không bẫy cuộn

```text
+------------------------------------------------------------------------------+
| [SportMap]   Khám phá  Bạn chơi  Hoạt động  Hộp thư       [+ Tạo kèo] [Avt] |
+------------------------------------------------------------------------------+
| [ Ô tìm kiếm gom nhóm... ]   [Vùng: TP.HCM v]   [Sân khấu | Danh sách] [Map] |
+------------------------------------------------------------------------------+
|  CẦU LÔNG                                                  [ • 14 kèo mở ]  |
|  6 sân công cộng · Tối nay từ 18:00                        [+ Tạo kèo này]  |
|  Xem tất cả kèo ->                                                           |
|                                                                              |
|        (Bóng đá)           [ 🏸 CẦU LÔNG 3D ]           (Pickleball)         |
|          nhỏ                (lơ lửng · tâm)                 nhỏ              |
|     (Bơi)   \             - - bóng đổ mềm - -            /   (Tennis)        |
|                                                                              |
|  [02 / 09]            | | | | | | ▲ | | | | | |        [TBY][TB][TB+][Đôi]  |
|                        <-- Kéo / cuộn chọn môn -->     [Chào mới][Tối nay]  |
+------------------------------------------------------------------------------+
|  ↓ Cuộn xuống vẫn thấy đầy đủ lưới thẻ Kèo 2–3 cột & bộ lọc tiêu chuẩn V6   |
+------------------------------------------------------------------------------+
```

**Khi bấm chọn kèo / mở Studio Match Configurator (Desktop Morph):**

```text
+------------------------------------------------------------------------------+
| <- Quay lại Quỹ đạo 9 môn                                   [Mở Bản đồ] [x] |
+------------------------------------------------------------------------------+
|                                    |  CẦU LÔNG · ĐÁNH ĐÔI · TB → TB+        |
|                                    |  Kèo giao lưu tối thứ 5 — Sân Kỳ Hòa   |
|     [ 🏸 Sân Cầu Lông Mini 3D ]    |  19:00–21:00 · Sân công cộng đã xác minh|
|     (hiển thị trực quan 6/8 suất   |  Lý do gợi ý: Đúng lịch rảnh · Cùng mức |
|      đã chốt, 2 suất đang mở)      |                                         |
|                                    |  CHỌN SUẤT THAM GIA                     |
|         - - bóng sàn - -           |  [ 1 suất lẻ ]  [ Đi cặp (2 suất) ]    |
|                                    |                                         |
|                                    |  [======== Xin tham gia kèo ========]  |
|                                    |  Xem chi tiết đầy đủ & sổ chia phí ->   |
+------------------------------------+-----------------------------------------+
| [Kèo 1*] [Kèo 2] [Kèo 3] [Kèo 4] [Kèo 5]                  01 / 07   (<-)(->) |
+------------------------------------------------------------------------------+
```

### 3.2. Mobile (`< 1024px`, chuẩn 390 × 844) — Gọn dưới nửa màn hình, ưu tiên thao tác 1 ngón cái

```text
+------------------------------------+
| SportMap · TP.HCM     [DS | 3D] [A]|
| [ Tìm môn, sân, khu vực...       ] |
+------------------------------------+
| CẦU LÔNG · 14 kèo mở   [+ Tạo kèo] |
|                                    |
|    (BĐ)   [ 🏸 CẦU LÔNG ]   (PB)   |  <- Cao tối đa 42–46dvh,
|            - bóng mềm -            |     vuốt ngang mượt 1 ngón
|      | | | | ▲ | | | | | |         |  <- Vòng xoay Vernier chạm nhạy
|  [TBY] [TB] [TB+] [Đôi] [Tối nay]  |  <- Quick-pick cuộn ngang gọn
+------------------------------------+
| ▼ Kèo Cầu lông đang mở (14)        |  <- Lộ ngay thẻ kèo đầu tiên
| +--------------------------------+ |     trong màn hình đầu (above
| | 19:00 · Sân Kỳ Hòa · Còn 2 chỗ | |     the fold) không bị che khuất!
| | [Xem nhanh 3D]  [Xin tham gia] | |
| +--------------------------------+ |
|          [Bản đồ]  [Góp ý · Pino]  |
+------------------------------------+
| [Khám phá] [Bạn] [Hoạt động] [Thư] |
+------------------------------------+
```

---

## 4. Kiến Trúc Kỹ Thuật & Ràng Buộc An Toàn (Bám Sát SportMap)

### 4.1. Tận dụng nền tảng có sẵn, không phình bundle

- **Module đề xuất:** `apps/web/src/modules/stage/` (tách biệt hoàn toàn khỏi `modules/map` và `modules/games`, kết nối qua props/callback hợp đồng rõ ràng):
  - `stage-config.ts`: Ánh xạ động từ `sportmap.sports` + `sport-domain-vi.json` ra metadata quỹ đạo & bộ Quick-Pick chips theo từng môn (không lặp lại dữ liệu môn ở 2 nơi).
  - `sport-sculpts.ts`: 9 mô hình 3D procedural dùng lại `THREE` và `clayMaterial` / `createSoftShadowTexture` từ `modules/ui/mascot-3d/materials.ts`.
  - `orbit-stage-canvas.tsx`: Client component tải lười (`next/dynamic(..., { ssr: false })`) quản lý **một WebGL renderer duy nhất**, tự tạm dừng (`pause`) khi tab nền, ngoài viewport (`IntersectionObserver`), hoặc khi MapLibre GL mở.
  - `orbit-stage-fallback.tsx`: Phiên bản **CSS 3D Transform + SVG/Icon sắc nét** dùng cho SSR ban đầu (tránh layout shift / blank canvas), thiết bị không hỗ trợ WebGL, hoặc khi bật `prefers-reduced-motion` / `Tắt trang trí`.
  - `vernier-dial.tsx`: Thanh trượt khắc vạch hỗ trợ Pointer Events, Wheel (không chặn cuộn trang dọc trên desktop — chỉ bắt cuộn ngang hoặc kéo trực tiếp trên sân khấu!), Keyboard (`ArrowLeft`/`ArrowRight`/`Home`/`End`, `role="slider"`, `aria-valuetext`).
  - `match-showcase-drawer.tsx`: Màn morph Studio Match Configurator nối trực tiếp vào trạng thái kèo hiện có và điều hướng an toàn tới `/games/[gameId]` / luồng xin suất V5/V6.
  - `match-poster-card.tsx`: Bộ dựng thẻ ảnh chia sẻ Facebook/Zalo phía client từ dữ liệu kèo công khai.
- **Chuỗi giao diện (i18n):** Toàn bộ văn bản đặt trong `apps/web/src/i18n/stage-v7-vi.ts` và `apps/web/src/i18n/en.ts`.
- **URL & Lịch sử duyệt:** Mọi thao tác xoay môn hoặc bấm Quick-Pick đồng bộ qua `canonicalDiscoveryUrl()` (`/?sport=badminton&...`), giữ trọn tính năng Back/Forward và chia sẻ link. Chế độ `Sân khấu` / `Danh sách` lưu trong preference giao diện (cùng `modules/preferences`), không làm bẩn URL công khai bằng state nội bộ.
- **Chi phí Cloudflare Workers:** **0 truy vấn DB bổ sung**, **0 thay đổi schema bắt buộc** ở Giai đoạn 1 (tái sử dụng hoàn toàn `loadDiscoveryPage`, `POST /api/discovery/games`, `POST /api/discovery/venues`, `POST /api/discovery/recommendations`).

### 4.2. Bất biến Bảo mật, Quyền riêng tư & Chất lượng (`SECURITY.md` + `AGENTS.md`)

1. **Vị trí & GPS:** Tuyệt đối không tự gọi GPS khi mở Sân khấu 3D; không hiển thị khoảng cách kiểu "cách bạn 450m" từ GPS chính xác. Chỉ dùng vùng tìm kiếm chủ động hoặc tâm đã làm thô (`0.01°`) sau hành động rõ ràng **Tìm quanh đây**.
2. **Dữ liệu thật 100%:** Không tạo kèo mẫu giả trên production, không làm giả số người đang xem, không bịa huy hiệu hoặc mức độ khẩn cấp. Khi môn đang xoay có 0 kèo trong vùng hiện tại, hiển thị trạng thái trống trung thực cùng 3 lối ra hữu ích: *Mở rộng bán kính*, *Xem sân công cộng môn này*, hoặc *Tạo lời rủ gom người*.
3. **Không xung đột Bản đồ & WebGL:** Khi người dùng bật Bản đồ (`mapOpen === true`), Sân khấu 3D tự giải phóng animation loop và nhường toàn bộ GPU/WebGL cho MapLibre GL. Nếu bản đồ lỗi tải tile, Sân khấu và Danh sách vẫn hoạt động độc lập bình thường.
4. **Quyền truy cập & Trợ năng (A11y):**
   - Mọi thao tác xoay chọn môn và chốt suất đều làm được bằng bàn phím (`Tab`, `ArrowLeft/Right`, `Enter`, `Escape`).
   - Vùng chạm tối thiểu `44 × 44 CSS px` cho mọi nút pill, dial handle và nút mũi tên trên mobile.
   - Đạt tương phản WCAG AA (`>= 4.5:1` cho chữ, `>= 3:1` cho viền/focus) trên đủ **5 bảng màu × Sáng/Tối** (đặc biệt kiểm kỹ `Warm Ivory` và `Dark Mode`).
   - Tôn trọng tuyệt đối `prefers-reduced-motion: reduce` và thiết lập *"Giảm chuyển động / Tắt trang trí"* trong `/settings`.

### 4.3. Ngân sách hiệu năng đề xuất

- **LCP (p75):** `<= 2.5s` (nhờ SSR render tức thì bản 2D studio nhẹ, WebGL chỉ hydrate sau idle/frame đầu).
- **INP (p75):** `<= 200ms` khi xoay dial, đổi môn hoặc chọn quick-pick.
- **CLS:** `<= 0.05` (khung sân khấu có `aspect-ratio` / chiều cao cố định từ SSR, không nhảy trang khi Three.js sẵn sàng).
- **Tăng dung lượng JS ban đầu:** `<= 18 KB` gzip cho route `/` (vì `three` đã tách chunk lười và tái sử dụng chung với `mascot-3d`, không cài thêm thư viện 3D/animation nặng mới như Spline/GSAP/Lottie).

---

## 5. Lộ Trình Triển Khai 5 Chặng (A → E)

- **Chặng A — Prototype tương tác độc lập (`docs/product-ux/v7-prototype/index.html`):**
  Dựng ngay bản prototype HTML/CSS/JS chạy trực tiếp trên trình duyệt (tương tự `docs/product-ux/v6-prototype/index.html`) mô phỏng đầy đủ: Quỹ đạo 9 môn + Vòng xoay Vernier + Quick-Pick đổi theo môn + Morph sang Studio Match Configurator + 5 palette Sáng/Tối + khung thử Mobile `390×844` & Desktop `1440×900` để hai anh em duyệt cảm giác chạm trước khi đụng code production.
- **Chặng B — Nền tảng `modules/stage` & Bản Fallback 2D/A11y:**
  Xây `stage-config.ts` đọc từ `sport-domain-vi.json`, `vernier-dial.tsx`, `orbit-stage-fallback.tsx`, chuỗi dịch `stage-v7-vi.ts` / `en.ts`, nút chuyển `Sân khấu | Danh sách` trên `explore.tsx` và đồng bộ `canonicalDiscoveryUrl`. Đảm bảo mọi test V5/V6 vẫn xanh 100%.
- **Chặng C — 9 Cổ Vật 3D Procedural + Hiệu Ứng Morph:**
  Xây `sport-sculpts.ts` (9 mô hình 3D tối giản dùng chung vật liệu với `mascot-3d`), `orbit-stage-canvas.tsx` (lazy WebGL + tự dừng khi mở Bản đồ / tab nền), tích hợp SFX xúc giác vào `sound-engine.ts` và phản ứng Pino Curator.
- **Chặng D — Studio Match Configurator, Onboarding 3D & Thẻ Chia Sẻ:**
  Hoàn thiện `match-showcase-drawer.tsx` nối trực tiếp luồng xin suất/hàng chờ/vị trí/đi cặp thật, nâng cấp Bước 1 `/onboarding` với khay 5 ô trang bị và thêm nút tải/chia sẻ `Match Poster` công khai trên `/games/[gameId]`.
- **Chặng E — Kiểm Thử, Đo Hiệu Năng & Phát Hành Qua Cờ Tính Năng:**
  Đưa sau cờ tính năng (`SPORTMAP_V7_STAGE_ENABLED`, mặc định cấu hình linh hoạt theo môi trường), chạy đủ `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:auth`, Playwright mobile/desktop + đo khung hình WebGL song song MapLibre.

---

## 6. Bộ Tiêu Chí Nghiệm Thu V7 (`V7-ST01` – `V7-ST15`)

- **V7-ST01 · Quỹ đạo 9 môn động từ cấu hình:** Đọc đúng 9 môn từ `sportmap.sports` + `sport-domain-vi.json`; chọn môn cập nhật URL chuẩn `/?sport=<id>` và khớp hoàn toàn với bộ lọc danh sách.
- **V7-ST02 · Vòng xoay Vernier đa phương thức:** Hoạt động mượt với vuốt cảm ứng (mobile), kéo chuột, cuộn ngang trackpad và bàn phím (`ArrowLeft/Right`, `Home/End`); **không** chặn cuộn dọc của trang.
- **V7-ST03 · Quick-Pick đặc thù theo môn:** Đổi môn trên quỹ đạo lập tức đổi cụm quick-pick đúng schema môn đó (không trộn Pool/Carom, NTRP/DUPR hay pace chạy/bơi).
- **V7-ST04 · Chuyển cảnh Morph sang Match Configurator:** Chuyển mượt từ quỹ đạo vào kèo chi tiết; chọn đúng suất lẻ / cặp / vị trí bóng đá / hàng chờ; mọi thao tác ghi vẫn đi qua server RPC & kiểm tra `revision`.
- **V7-ST05 · Dải 5 kèo & phân trang thật:** Thumbnail strip và bộ đếm `01 / N` phản ánh đúng danh sách kết quả thực tế từ server; không nhân bản hoặc bịa dữ liệu.
- **V7-ST06 · Trạng thái trống & lỗi trung thực:** Môn có 0 kèo hoặc mất mạng hiện thông báo rõ ràng kèm hành động mở rộng vùng / xem sân / tạo lời rủ / thử lại.
- **V7-ST07 · Cô lập GPU giữa Sân khấu 3D và Bản đồ:** Khi mở MapLibre GL, Sân khấu 3D dừng render loop ngay lập tức; đóng bản đồ khôi phục sạch không rò rỉ bộ nhớ hay lỗi WebGL context lost.
- **V7-ST08 · Fallback khi tắt WebGL hoặc bản đồ lỗi:** Giả lập lỗi WebGL vẫn hiển thị bản 2D Studio Arc sắc nét; bản đồ lỗi tile vẫn dùng Sân khấu và Danh sách trọn vẹn.
- **V7-ST09 · Tôn trọng `reduced-motion` & Ẩn linh vật:** Bật `prefers-reduced-motion` hoặc tắt trang trí trong `/settings` chuyển sang chuyển trạng thái tức thì (không lắc/quay liên tục) và giữ đủ chức năng.
- **V7-ST10 · Đủ 5 bảng màu × Sáng/Tối:** Kiểm tương phản chữ (`>= 4.5:1`) và focus ring (`>= 3:1`) trên `emerald`, `forest`, `ocean`, `ivory`, `mint` ở cả Light và Dark mode.
- **V7-ST11 · Mobile 390×844 & 320px không tràn ngang:** Chiều cao Sân khấu mobile `<= 48dvh`, lộ sẵn kết quả phía dưới, không đè FAB Bản đồ / Góp ý / thanh điều hướng đáy, mọi hit target `>= 44px`.
- **V7-ST12 · Bảo mật vị trí & thẻ chia sẻ:** DevTools xác nhận không gửi GPS thô lên API; thẻ `Match Poster` công khai không chứa danh sách người chơi, SĐT, email hay địa chỉ riêng.
- **V7-ST13 · Onboarding 3D giữ trọn contract V6:** Chọn 1–5 môn trên quỹ đạo lưu đúng draft/revision/idempotency; Back/reload không mất dữ liệu; chuyển sang lưới checkbox truyền thống dễ dàng.
- **V7-ST14 · Tiếng Việt / Tiếng Anh qua i18n:** Toàn bộ nhãn mới nằm trong file dịch (`stage-v7-vi.ts`, `en.ts`), không hardcode chuỗi hiển thị trong component.
- **V7-ST15 · Không hồi quy V5/V6:** Toàn bộ `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:auth` đạt 100%, tốc độ tải đầu trang và CPU Cloudflare Workers không regression.
