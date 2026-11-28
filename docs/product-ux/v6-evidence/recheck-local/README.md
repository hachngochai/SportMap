# Đối chiếu lại luồng SportMap V6 trên local

Mã app `6a98d42a63adf72c6d07872c731486f24a90749b`, build Next/OpenNext `PDM1wY7Q9Tm2hO38IlPfA`. Kiểm ngày 22/11/2026 giờ Việt Nam. Supabase riêng chạy Auth, PostgREST, Storage và PostgreSQL `17.11.0.011` trên loopback, áp tới migration `20261122000100`. [Checklist §12](../../v6-implementation.md) · [Vận hành và quay lui](../../v6-runbook.md) · [Biên nhận lệnh và artifact](release-checks.json)

## Phát hiện và thay đổi

- **ON02, ON03, ON04.** Link xác nhận lại và đổi nhóm đến bước kiểm quyền V5 sau đăng nhập. Hồ sơ V5 thiếu thông tin mở trình sửa và giữ địa chỉ quay lại. Người chưa có hồ sơ có thể vào thiết lập từ trang người muốn mời rồi quay lại đúng trang đó. Lời mời chỉ tạo sau nút Nhắn tin. Kịch bản mất mạng chặn trước commit, làm rơi phản hồi sau commit và thử lại.
- **RT04, RT06.** Bản trước dùng revision cả tỉnh để bật thông báo. Bản mới nhận revision kèm trang gợi ý, gộp các cập nhật gần nhau và kiểm lại qua API xếp hạng riêng của phiên trước khi đếm những kèo chưa hiển thị. Chỉ bấm Làm mới mới thay danh sách. Sau hai stream lỗi, bản đọc dự phòng đầu tiên dùng khoảng chờ ngắn và UI chỉ ghi Cập nhật định kỳ khi nhận snapshot thành công.
- **FB02.** Khi cookie phiên đổi hoặc khi trang của phiên mới tải, khôi phục nháp chỉ giữ dữ liệu đúng boundary. Kịch bản đi tới chat rồi đăng xuất ở tab khác để kiểm khóa nháp bị xóa trên trang đăng nhập.
- **MC01.** Linh vật chào khi bắt đầu, phản ứng khi server xác nhận lưu và giữ tĩnh khi tải lại nháp, quay lại hoặc lỗi lưu. Asset WebP giữ nguyên.

## Kiểm tự động

- `pnpm typecheck`, `pnpm build`, `pnpm cf:build` và `pnpm cf:dry-run` đạt. `pnpm test` **205/205**, auth HTTP **1/1**, PostgreSQL native **4/4**, 0 skip. [Biên nhận lệnh](release-checks.json)
- Hành trình V6 chạy trên Next Chromium mobile, Workerd WebKit mobile và Workerd Chromium desktop. Kiểm chín ca bổ sung trên Workerd Chromium và sáu ca trong nhóm đó trên Workerd WebKit. Bộ kiểm 140 tỷ lệ tương phản chạy ở desktop. [Next Chromium](next-chromium-mobile.json) · [Workerd WebKit](workerd-webkit-mobile.json) · [Workerd desktop](workerd-chromium-desktop.json) · [Chín ca Chromium](workerd-chromium-follow-up.json) · [Sáu ca WebKit](workerd-webkit-follow-up.json)
- Sau lần stream lỗi thứ hai, snapshot dự phòng đầu tiên đến sau **1,66 s** trên Next Chromium và **1,94 s** trên Workerd WebKit. Hai phép đo loopback dùng lỗi HTTP 503 có chủ đích và xác nhận snapshot thật có quyền đọc. [Next](next-chromium-mobile.json) · [Workerd](workerd-webkit-mobile.json)
- Workerd Chromium kiểm chung một stream giữa hai tab, chuyển tab và mở lại, phiên Auth hết hạn và theme theo hệ thống khi Web Storage bị chặn. [Vòng đời phiên](session-lifecycle.json)
- Hai browser trên Workerd giữ chân hộp bản đồ và góp ý ở y=400 khi vùng nhìn giả lập kết thúc ở y=401. Nút cao 44 px và đạt kiểm điểm chạm. Kiểm vòng focus, Escape, chữ 200% và gửi góp ý khi ẩn linh vật. [Chromium](workerd-chromium-mobile-layout.json) · [WebKit](workerd-webkit-mobile-layout.json)
- Hồi quy V5 trên cùng build Workerd với cờ V6 tắt đạt **73** kiểm tra ở Chromium 390, **65** ở Chromium 1440 và **73** ở WebKit 390. Biên nhận giữ toàn bộ 54 ID theo môn và G01–G32 của V5, gồm sáu ca đang chờ bằng chứng. [Biên nhận V5](v5-regression.json)
- Kiểm upgrade áp cả năm migration V6 lên hồ sơ V5 có sẵn và xác nhận ba cờ V6 mặc định tắt. Bài native dùng `pg_dump` và `pg_restore` sang cụm riêng sau SQL quay lui, kiểm bản nháp, theme, quyền ảnh và audit khi bật lại. [Bài upgrade](../../../../apps/web/tests/v6-profile-recommendations.test.mjs) · [Bài restore](../../../../apps/web/tests/v6-restore.native.test.mjs)
- Dừng cụm local của lượt kiểm sau khi thu bằng chứng. Xác minh không còn container, network hoặc volume khớp mã project. [Biên nhận](release-checks.json)

## Đo hiệu năng local

40 lượt trên Chromium mobile giữa hai build Next với CPU 4× và mạng giả lập 90 ms, 200.000 byte/s tải xuống. JS gzip đầu trang **248.933 → 265.276 byte**, tăng **16,0 KiB**, trong ngân sách 30 KB. LCP p75 **568 → 656 ms** ở ngữ cảnh mới và **180 → 176 ms** khi mở lại. Đây là phép đo lab trên cùng máy và DB. [Mẫu thô](performance-throttled.json)

RPC p95 **162,19 ms** khi xếp hạng 6.000 kèo, **3,33 ms** ở tỉnh trống và **3,14 ms** khi đọc snapshot 24 kèo. Mỗi scope có 30 lượt. Chi phí khi nhiều người nhận thông báo cùng lúc cần đo trên đích QA. [Mẫu truy vấn](performance-throttled.json)

Phép đo theo luồng mặc định cho p95 khoảng cách khung hình V5 → V6 **16,8 → 33,3 ms**. V5 lấy khung nhìn theo ghim kết quả và V6 dùng điểm mở mặc định khi gợi ý trống, dẫn đến hai tập ô bản đồ khác nhau. Kịch bản kiểm soát cho hai bản mở cùng vị trí, cùng mức zoom và chạy ba lượt mỗi bản. P95 khoảng cách khung hình **33,3 ms** ở cả hai, thời gian mở tới sẵn sàng trung vị **6.692 → 6.645 ms** và JS heap trung vị khi mở **25,42 → 20,10 MiB**. V6 có luồng live và dỡ linh vật khi mở bản đồ. Phép đo trên thiết bị thật thuộc MC06. [Cùng khung nhìn](performance-overlay.json) · [Luồng mặc định](performance-overlay-default-flow.json)

Workerd loopback giữ **15 stream đồng thời** từ năm tài khoản thử qua ba chu kỳ đóng và mở lại. 45 lượt nhận gói đầu tiên với p95 **113 ms**. Đây là thời gian từ lúc yêu cầu stream đến gói đầu, trong thử nghiệm 64,5 giây. [Mẫu tải live](live-sustained.json)

## Ảnh và clip

Hai clip đã được kiểm giải mã trong Chromium và đúng kích thước khung hình.

- Mobile 390 × 844. [Onboarding](next-chromium-mobile-onboarding.png) · [Số kèo gợi ý mới](workerd-chromium-follow-up-rt06-recommendations-new.png) · [Thu hồi chat trên WebKit](workerd-webkit-mobile-chat-revoked.png) · [Clip mobile](next-chromium-mobile.webm)
- Desktop 1440 × 960. [Khám phá](workerd-chromium-desktop-kham-pha.png) · [Clip desktop](workerd-chromium-desktop.webm)

## Điều kiện còn mở

Chín ca còn mở cần bàn phím và trình đọc màn hình trên thiết bị, người dùng thử tác vụ, lịch và thời hạn lưu góp ý hoặc đích hosted có phép. iPhone Safari dành cho vòng thao tác sau theo yêu cầu chủ dự án. Cổng Android, email thực, restore hosted, WAN và tải dài tiếp tục theo checklist. [Ma trận V6](../../v6-implementation.md#truy-vết-48-ca-v6) · [Kịch bản thiết bị](../../v6-runbook.md#vòng-thiết-bị-thật-và-tác-vụ-người-dùng)
