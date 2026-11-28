# Kiểm thử V6 local trước phát hành

Mã app `0a8a8aa1dd94517ad225077a5c63341368037a11`, nhánh `sportmap/v6`. Build Next/OpenNext `zl71cf0aJryq_MQbX81Ov`, kiểm ngày 22/11/2026 giờ Việt Nam trên Windows và Ubuntu WSL. Worker và Next dùng Auth, PostgREST, Storage và PostgreSQL riêng trên loopback, schema đến `20261121000400`. Nội dung góp ý, tài khoản và kèo trong bằng chứng là fixture. [Checklist 48 ca](../../v6-implementation.md) · [Biên nhận lệnh và artifact](release-checks.json) · [Runbook](../../v6-runbook.md)

- Typecheck, build Windows, OpenNext build và Worker dry-run đạt. `pnpm test` **205/205** và Auth HTTP trên WSL **1/1**, 0 skip. [Lệnh đã chạy](release-checks.json)
- PostgreSQL native **4/4**. Nhóm có hồi quy tranh suất, restore V5, ghi đồng thời V6 và bài V6 dump/restore mới. Cụm phục hồi giữ nháp, theme, audit, ảnh PNG và phản hồi qua rollback. Khi bật lại, chủ phiếu thấy ảnh và phản hồi, tài khoản khác bị từ chối, quản trị thấy audit qua RPC. Lượt đầu thiếu capability hồ sơ ở fixture, đã bật đúng flag của luồng onboarding và chạy lại đủ bốn bài. [Bài restore V6](../../../../apps/web/tests/v6-restore.native.test.mjs) · [Biên nhận lệnh](release-checks.json)
- Hồi quy V5 với cờ V6 tắt đạt **73** kiểm tra Chromium 390 px, **65** Chromium 1440 px và **73** WebKit 390 px trên cùng bundle Workerd. Giữ 86 ID cùng sáu cổng V5 còn mở theo biên nhận nguồn. [Hồi quy build mới](v5-regression.json) · [Các trạng thái kế thừa](../local/v5-regression.json)

## Layout và gợi ý

- **UI03 · Phần tự động.** Bản trước `2ib0U9HzrjglQcJAwkISe` đặt chân hộp chọn khu vực ở y=843 khi phần màn hình còn nhìn thấy kết thúc ở y=401. Hộp thoại dùng chung nay lấy cả hai mép của visual viewport để đặt vị trí và cuộn trường đang nhập vào vùng nhìn thấy. Cùng dữ liệu giả lập ở 390 × 844, Chromium và WebKit đặt chân hộp bản đồ và góp ý ở y=400, dành 44 px đệm đáy khi safe area giả lập 28 px và giữ nút cao 44 px với kiểm tra điểm chạm thật trong DOM. [Chromium](workerd-chromium-mobile-layout.json) · [WebKit](workerd-webkit-mobile-layout.json) · [Ảnh bản đồ](workerd-webkit-mobile-layout-map-keyboard-geometry.png) · [Ảnh góp ý](workerd-webkit-mobile-layout-feedback-keyboard-geometry.png)
- **TH05 và FB06 · Phần tự động.** `Shift+Tab` và `Tab` chạy vòng trong hộp thoại, `Escape` trả focus, trường có nhãn và bản đồ không tràn ngang ở cỡ chữ 200%. Kịch bản đóng bản đồ, ẩn linh vật rồi mở góp ý bằng phím và gửi vào DB thử khi vùng nhìn thấy bị thu hẹp. [Kịch bản](../../../../apps/web/tests/qa/v6-mobile-layout.mjs) · [Kết quả WebKit](workerd-webkit-mobile-layout.json)
- **PE03 và UI02.** Trạng thái ít kèo có lối Đổi thời gian và Mở rộng khu vực, dùng lại hộp thoại bộ lọc. Hủy giữ truy vấn và trả focus. Sau khi áp dụng làm ẩn nút mở, focus chuyển sang tiêu đề kết quả. Kiểm trên Chromium và WebKit. Lượt đầu đọc `history.state` trước khi browser khởi tạo truy vấn. Lượt bàn giao chờ truy vấn gốc đúng cấu trúc rồi giữ phép so sánh toàn bộ truy vấn. [Next Chromium](next-chromium-mobile.json) · [Workerd WebKit](workerd-webkit-mobile.json)

## Luồng cập nhật và hiệu năng

- Workerd chạy 15 luồng đồng thời từ năm tài khoản qua ba chu kỳ, tổng 45 luồng trong **64,98 giây**. Mỗi luồng hết hạn tự nhiên, có ID riêng và các gói đúng thứ tự. p95 từ mở luồng đến gói đầu là **215 ms** trên loopback. [Mẫu thô](live-sustained.json)
- Kiểm lifecycle trên Worker gồm hai tab dùng chung stream, ẩn/hiện tab, đóng/mở lại, Auth hết hạn và đổi theme hệ thống khi Web Storage bị chặn. [Biên nhận](session-lifecycle.json)
- Năm mẫu DB commit đến khi tin hiện trên chat cho mỗi runtime. p95 **1,812 s** ở Next Chromium và **1,808 s** ở Workerd WebKit. [Next Chromium](next-chromium-mobile.json) · [Workerd WebKit](workerd-webkit-mobile.json)
- Đo 40 lượt Chromium mobile, CPU 4×, độ trễ 90 ms và tải xuống 200.000 byte/s trên cùng máy và backend. LCP p75 V5 → V6 **580 → 652 ms** ở ngữ cảnh mới và **216 → 188 ms** khi mở lại. JS gzip **248.933 → 264.896 byte**, tăng **15,6 KiB**. Lượt bàn giao chờ tài nguyên và font tải xong trước khi chốt mẫu kích thước JS. Bộ đo một thao tác theo kịch bản và ghi riêng số mẫu event, còn CWV thực địa nằm ở RE05. [40 mẫu thô](performance-throttled.json)
- Cùng lượt đo, p95 RPC gợi ý với 6.000 kèo thử **168,71 ms**, tỉnh trống **3,54 ms** và snapshot 24 kèo **3,33 ms**, 30 mẫu cho mỗi scope. [Mẫu truy vấn](performance-throttled.json)
- Ba lượt mỗi bản khi mở, phóng to rồi đóng bản đồ trên Chromium mobile cùng mức giới hạn. Trung vị từ mở đến tải nền **5,58 → 6,58 s**. P95 khoảng cách giữa hai khung khi phóng to **16,8 → 33,3 ms**, JS heap trung vị khi mở bản đồ **19,38 → 20,95 MiB**. V6 đang nhận live ở trang chính, tháo linh vật khi mở bản đồ và khôi phục khi đóng. Kết quả ghi nhận phần chậm hơn trong lab để đối chiếu với thiết bị thật ở MC06. [Mẫu khung hình và bộ nhớ](performance-overlay.json) · [Chrome DevTools Performance](https://chromedevtools.github.io/devtools-protocol/tot/Performance/)

## Bằng chứng browser

- Chromium touch trên Workerd chạy tám ca GPS/ReadyRadar/IME/theme/live/linh vật trên build này. [Biên nhận](workerd-chromium-follow-up.json)
- WebKit touch trên Workerd chạy lại UI04, TH06, RT05, RT06 và MC03. [Biên nhận](workerd-webkit-follow-up.json)
- Next Chromium và Workerd WebKit mobile kiểm các luồng onboarding, tìm và lọc, góp ý qua quản trị, lưu theme và thu hồi quyền live. Clip mobile 390 × 844 đã phát lại trên Chromium. [Ảnh Khám phá](next-chromium-mobile-kham-pha.png) · [Ảnh ít kèo](next-chromium-mobile-vung-it-keo.png) · [Clip mobile](next-chromium-mobile.webm) · [Thu hồi quyền chat](workerd-webkit-mobile-chat-revoked.png)
- Chromium desktop 1440 × 960 trên Workerd kiểm 14 tỷ lệ tương phản × 10 cấu hình theme. [Biên nhận](workerd-chromium-desktop.json) · [Ảnh Khám phá](workerd-chromium-desktop-kham-pha.png) · [Clip desktop](workerd-chromium-desktop.webm)

## Phần nghiệm thu còn mở

Kiểm thao tác trên thiết bị thật được để sau đợt hoàn thiện code theo yêu cầu của chủ dự án. Hiện có một iPhone Safari qua thông tin chủ dự án. Bàn phím, VoiceOver, quyền hệ điều hành và hiệu năng thiết bị thật vẫn chờ đợt đó, Android Chrome còn thiếu thiết bị. Người thử tác vụ, lịch và thời hạn lưu góp ý, QA hosted, WAN/CWV thực địa, email qua provider và restore hosted giữ các cổng trong checklist. [Danh sách ca](../../v6-implementation.md#truy-vết-48-ca-v6)
