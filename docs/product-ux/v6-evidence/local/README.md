# Bằng chứng kiểm thử local SportMap V6

Mã đã build và kiểm `7c653ec1615db300580933fdc30c9dc713a9782c`, nhánh `sportmap/v6`. Build Next/OpenNext `aNBR6QsT5xpFEsbU4vxgE`. Build baseline V5 `wTsMp8iELOUeac745unNj` từ `ff39aa0b80199b302dfd69b8d67a9bd1586961bb`. Kiểm 21–22/11/2026 giờ Việt Nam, trên Windows và Ubuntu WSL, Node 24.22.2, pnpm 11.25.0 và Wrangler 4.156.0. [Checklist 48 ca](../../v6-implementation.md) · [Runbook](../../v6-runbook.md)

- Worker entry SHA-256 `981c1d59aa2e442390c43a5ac15c7d3c729735dc2ae0720c58f8b06d8661ab36`.
- OpenNext Worker SHA-256 `d05223bf4d44c84108a102ab62aa3bc9c5568f0c3ac2064c37be5cc65c64bc45`. SHA-256 cây `.open-next`, danh sách file sắp theo đường dẫn tương đối và checksum từng file, là `a06a19f2bf4922fddd7cfbbbd260f31f4967f1d60f8c7cc3ad632dcdc43a3475`.
- Supabase local `sportmap-v6-1795280761` trên loopback, PostgreSQL `17.11.0.011`, Auth, PostgREST và Storage từ Docker. Web dùng role discovery chỉ đọc và publishable key. Thư, hồ sơ, kèo, vị trí thử và ảnh góp ý trong ảnh/clip là fixture. Lệnh log thô giữ trong `.local/qa/v6/`. QA hosted giữ trạng thái tạm dừng.

## Kiểm tra schema và regression

- **PASS** `pnpm typecheck`, `pnpm build`, `pnpm cf:build`, `pnpm cf:dry-run`. Dry-run báo tổng Worker upload 16.516,14 KiB, gzip 3.318,54 KiB. Số này là bundle chạy server. Tệp JS tải vào browser được đo riêng. [Biên nhận lệnh chuẩn](release-checks.json)
- **PASS** `pnpm test` có 205 đạt, 0 lỗi và 0 skip. Gồm 198 test nền V5 và 7 test mới của V6. `pnpm test:auth` đạt 1/1, có các luồng đăng ký và khôi phục mật khẩu qua provider fixture, quyền login và tham gia kèo qua HTTP. [Kịch bản HTTP](../../../../apps/web/tests/auth-http.test.mjs)
- **PASS** 3 bài native PostgreSQL. Tranh suất, chuyển khách, đổi đội và hạn chế tốc độ là regression V5. `pg_dump`/`pg_restore` vòng sang cluster khác giữ dữ liệu tổng hợp V5. V6 chạy hai kết nối cùng request key để lưu onboarding và gửi góp ý, xác nhận một kết quả, một ticket và một lần tính quota. [Native V5 restore](../../../../apps/web/tests/v5-restore.native.test.mjs) · [Native V6 đồng thời](../../../../apps/web/tests/v6-concurrency.native.test.mjs)
- **PASS** Nâng schema trong test V6 bắt đầu tại `20261119006000`, tạo hồ sơ ẩn V5 rồi áp migration V6. Kiểm khi capability tắt và bật lại, tài khoản cũ, quyền role, dọn ticket/ảnh và giữ nháp/preference/ticket khi chạy rollback. Một Supabase local riêng cũng đã áp đủ schema đến `20261121000400` và chạy qua Auth/REST/Worker thật. [Migration profile](../../../../supabase/migrations/20261121000100_v6_profile_preferences.sql) · [DB test](../../../../apps/web/tests/v6-profile-recommendations.test.mjs) · [Rollback](../../../../supabase/rollback/20261121000100_v6_profile_preferences.sql)
- **PASS** Script dựng và dừng môi trường local chạy với project mới. Kiểm schema `20261121000400`, cả ba cờ DB tắt, cổng gateway trên loopback và container/network của project được dọn. [Script](../../../../apps/web/tests/qa/v6-stack.sh) · [Biên nhận](release-checks.json)
- **PASS** Hồi quy Workerd với cờ V6 tắt. Chromium 390 đạt 73 kiểm tra trình duyệt, Chromium 1440 đạt 65, WebKit 390 đạt 73. Mỗi profile dùng fixture mới, cùng build và cùng assertion hiện có. Biên nhận giữ 54 ID theo môn và G01–G32 theo trạng thái V5, gồm sáu blocker gốc. [V5 regression](v5-regression.json)

## Browser

- **PASS** Chromium desktop 1440 × 960 trên Worker. Hồ sơ V5 vào thẳng Tài khoản, gợi ý và lọc Tennis giữ hành vi, 10 cấu hình theme đạt 14 cặp đo mỗi cấu hình, preview/undo/lưu qua hai tab cùng tài khoản. [Biên nhận và số đo tương phản](workerd-chromium-desktop.json)
- **PASS** WebKit touch trên Worker. Onboarding, bốn khung mobile, lọc tay, block gỡ thẻ trong danh sách, vùng ít kèo, nút Bản đồ, ảnh góp ý và quản trị, chuyển fallback đọc snapshot, giữ nháp chat, thu hồi quyền và đăng xuất giữa hai tab. [Biên nhận WebKit](workerd-webkit-mobile.json)
- **PASS** Chromium touch qua Next. Có mất phản hồi sau commit của onboarding và góp ý rồi thử lại, cấp GPS gửi play cell, ảnh fallback, viewport thấp, lỗi lưu theme, phản hồi admin, fallback và thu hồi quyền live. Hành trình cùng commit của desktop và WebKit đã chạy với assertion lỗi trình duyệt giữ nguyên. [Biên nhận Chromium](next-chromium-mobile.json)
- **PASS** Chromium kiểm chặn Web Storage, lưu theme theo hệ thống, đồng bộ scope chat giữa hai tab, tab ẩn dừng, tab kia tiếp quản, đóng tab và mở lại đúng một stream. Hết hạn Auth kết thúc quyền đọc chat. [Biên nhận lifecycle](session-lifecycle.json)
- **PASS** Prototype file trên Chromium. Khởi tạo, quay lại, bỏ qua, chi tiết và xin suất mẫu, lọc/tìm, vùng thiếu dữ liệu, lỗi và thử lại, hoạt động, năm palette qua ba màn và gửi góp ý demo. [Biên nhận prototype](prototype.json)

## Ảnh và clip

- Mobile Chromium 390 × 844. [Onboarding](next-chromium-mobile-onboarding.png) · [Khám phá](next-chromium-mobile-kham-pha.png) · [Vùng ít kèo](next-chromium-mobile-vung-it-keo.png) · [Góp ý](next-chromium-mobile-gop-y.png) · [Clip quy trình](next-chromium-mobile.webm)
- Desktop Worker 1440 × 960. [Khám phá](workerd-chromium-desktop-kham-pha.png) · [Glass Mint tối](workerd-chromium-desktop-theme.png) · [Quản trị góp ý](next-chromium-mobile-admin.png) · [Clip desktop](workerd-chromium-desktop.webm)
- [Thu hồi quyền chat trên WebKit](workerd-webkit-mobile-chat-revoked.png) · [Prototype mobile](prototype-mobile-empty.png) · [Prototype desktop](prototype-desktop-feedback.png)

## Số đo

Chromium 158.0.8127.18, cùng DB và máy WSL, không giới hạn mạng/CPU. Mỗi tổ hợp phiên bản × thiết bị có 30 lượt bằng browser context mới và 30 lần mở lại cùng context, tổng 240 lượt. Bài đo đi từ trang Khám phá ở quyền khách đến một lần nhấn vào ô tìm kiếm. Cả hai server đã chạy trước khi lấy mẫu. [Mẫu thô và độ trễ truy vấn](performance-loopback.json)

- Mobile 390 × 844. LCP p75 **48 → 48 ms** ở context mới và **76 → 76 ms** khi mở lại, CLS p75 **0 → 0**. Sự kiện nhấn ô tìm kiếm có p75 **16 → 16 ms**. [Số đo](performance-loopback.json)
- Desktop 1440 × 900. LCP p75 **60 → 92 ms** ở context mới và **84 → 84 ms** khi mở lại. CLS p75 ở context mới **0,00102 → 0,00117**, khi mở lại **0 → 0**. Sự kiện nhấn ô tìm kiếm có p75 **24 → 24 ms**. [Số đo](performance-loopback.json)
- JS ban đầu nén gzip **248.933 → 264.703 byte**, tăng **15,4 KiB**. Ngân sách tăng trong kế hoạch là 30 KB. Linh vật WebP **8.436 byte**, minh họa desktop **93.568 byte**. Phép đo tải JS dùng các chunk đã tải trong lượt thử. [Số đo](performance-loopback.json)
- RPC xếp hạng trong vùng có thêm 6.000 kèo synthetic có p95 **177,56 ms**. Vùng rỗng p95 **3,59 ms**. Snapshot home với 24 card p95 **4,28 ms**. Mỗi scope có 30 mẫu trực tiếp qua PostgreSQL loopback, gồm chi phí client local. Dữ liệu benchmark quay lui ở cuối transaction. [Mẫu thô](performance-loopback.json)
- Từ DB xác nhận commit đến thấy tin trên chat, 5 mẫu mỗi runtime. Next Chromium p95 **1,829 s**, Worker WebKit p95 **1,832 s**. Browser cũng kiểm fallback bằng cách chặn hai yêu cầu stream rồi chờ response định kỳ có snapshot đúng quyền. [Next Chromium](next-chromium-mobile.json) · [Worker WebKit](workerd-webkit-mobile.json)
- Worker local nhận **15 stream đồng thời** của 5 tài khoản fixture ở ba scope. Cả 15 stream trả ít nhất ba gói theo đúng thứ tự. p95 gói đầu **132 ms**, sau đó client hủy stream. [Mẫu tải live](live-concurrency.json)

Số đo loopback còn thiếu field CWV/INP, WAN, cold Worker, bộ nhớ và frame timing của bản đồ trên thiết bị thật, và tải dài theo quy mô rollout. [Checklist RE05 và MC06](../../v6-implementation.md#phát-hành)
