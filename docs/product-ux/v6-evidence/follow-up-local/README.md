# Kiểm thử bổ sung SportMap V6 trên loopback

Mã app `105349c28df9bf24f23a01fb6fbc24ce67963e35` trên `sportmap/v6`, build Next/OpenNext `2ib0U9HzrjglQcJAwkISe`, kiểm ngày 22/11/2026 giờ Việt Nam. Artifact gốc nằm ở `apps/web/.open-next` trong checkout WSL ghi tại `.local/qa/v6/candidate-workdir`. Supabase riêng chạy Auth, PostgREST, Storage và PostgreSQL `17.11.0.011` với schema đến `20261121000400`. Các tài khoản, vị trí, nội dung chat và ảnh góp ý là dữ liệu thử. [Biên nhận build và lệnh](release-checks.json) · [Checklist 48 ca](../../v6-implementation.md) · [Runbook](../../v6-runbook.md)

- Kết quả mới dùng chung nút Làm mới khi danh sách có kèo mới. Chat dành sẵn chỗ cho nút xem tin để thông báo không dời nội dung. Linh vật hoãn tải đến khi hiện trong tab đang dùng. Glass Mint chuyển sang nền đặc khi hệ thống yêu cầu giảm chuyển động hoặc giảm trong suốt, hoặc khi người dùng giảm/tắt trang trí.
- `pnpm typecheck`, `pnpm build`, `pnpm cf:build` và `pnpm cf:dry-run` đạt. `pnpm test` đạt **205/205**, 0 skip. `pnpm test:auth` chạm giới hạn 30 giây ở lượt Windows, sau đó đạt **1/1** trên WSL với cùng mã và cấu hình lệnh chuẩn. Bài native PostgreSQL đạt **3/3**, gồm tranh suất, restore cluster thử và đồng thời của V6. [Biên nhận lệnh](release-checks.json)
- Hồi quy V5 với cờ V6 tắt đạt **73** kiểm tra ở Chromium 390 px, **65** ở Chromium 1440 px và **73** ở WebKit 390 px. Ba profile Workerd dùng fixture riêng và build đã ghi trên. Giữ 86 ID và sáu cổng V5 còn mở theo biên nhận gốc. [Hồi quy trên build mới](v5-regression.json) · [Ma trận kế thừa](../local/v5-regression.json)

## Browser

- **Workerd · Chromium touch.** Tám ca ở §12 đạt trên build mới. ON06 kiểm quyền GPS bằng API giả lập, timeout và chọn tỉnh. PE06 kiểm vùng tìm tạm, quyền tài khoản và ReadyRadar hết hạn. UI04 kiểm chữ 125% ở 320 px, IME, chuỗi tải → lỗi → thử lại → trống và nút làm mới giữ vị trí. [Tám ca và assertion](workerd-chromium-follow-up.json)
- **Workerd · Chromium touch.** TH01 kiểm 5 palette × sáng/tối trên Khám phá, Bạn chơi, Hoạt động, Hộp thư, Tài khoản và Cài đặt. Cả 10 cấu hình mở được nền bản đồ mặc định, ghim sân và bốn mục chú giải. TH06 kiểm Glass Mint nền đặc khi giảm chuyển động và tắt trang trí, mở bản đồ, trả focus và mở góp ý. [Bản đồ Glass Mint tối](workerd-chromium-follow-up-th01-mint-dark-map.png) · [Dialog góp ý](workerd-chromium-follow-up-th06-opaque-mint-dialog.png)
- **Workerd · Chromium touch.** RT05 kiểm đồng hồ lệch ±6 giờ và trạng thái thật của suất. RT06 kiểm vị trí đọc, thông báo trong cây trợ năng và áp kèo mới khi bấm làm mới. MC03 giữ luồng onboarding chạy trong lúc ảnh tải chậm, dừng animation khi rời viewport hoặc tab, tiếp tục bằng ảnh đã tải. Vòng đời tab được kích hoạt trong kịch bản. [Chat khi đang đọc lịch sử](workerd-chromium-follow-up-rt06-chat-reading.png) · [Tám ca và assertion](workerd-chromium-follow-up.json)
- **Workerd · WebKit touch.** UI04, TH06, RT05, RT06 và MC03 đạt trên khung giả lập iPhone 13. Lượt đầu có lỗi khi `page.goto` chen vào điều hướng của Cài đặt và lượt thử kế tiếp thấy báo lỗi `/api/live` khi tải lại dư thừa. Lượt bàn giao mở Khám phá bằng liên kết trong app và giữ kiểm tra toàn bộ `pageerror`. Playwright ghi nhận thông báo tương tự từ WebKit khi request cùng origin bị hủy lúc thay tài liệu. [Biên nhận năm ca](workerd-webkit-follow-up.json) · [Thảo luận Playwright](https://github.com/microsoft/playwright/issues/42823)
- **Hành trình V6.** Next Chromium touch kiểm mất phản hồi onboarding/góp ý và retry. Workerd Chromium desktop đạt 140 phép đo tương phản. Workerd WebKit touch chạy onboarding, gợi ý thủ công, giao diện mobile, góp ý, fallback realtime, thu hồi quyền và đổi tài khoản. Browser lifecycle riêng kiểm chia sẻ stream giữa tab, token hết hạn và theme khi storage bị chặn. [Next Chromium](next-chromium-mobile.json) · [Workerd desktop](workerd-chromium-desktop.json) · [Workerd WebKit](workerd-webkit-mobile.json) · [Lifecycle](session-lifecycle.json)

## Ảnh và clip cùng build

- Mobile Chromium 390 × 844. [Khám phá](next-chromium-mobile-kham-pha.png) · [Góp ý](next-chromium-mobile-gop-y.png) · [Clip luồng mobile](next-chromium-mobile.webm)
- Mobile Chromium 320 × 760, chữ 125%. [Tên kèo dài](workerd-chromium-follow-up-ui04-long-title.png) · [Lỗi và thử lại](workerd-chromium-follow-up-ui04-search-error.png)
- Desktop Workerd 1440 × 960. [Khám phá](workerd-chromium-desktop-kham-pha.png) · [Clip desktop](workerd-chromium-desktop.webm)
- WebKit mobile. [Thu hồi quyền chat](workerd-webkit-mobile-chat-revoked.png)

## Số đo

Chromium `158.0.8127.18` trên WSL. Cùng máy, backend và browser, hai bản Next đã khởi động trước khi đo. Baseline V5 `ff39aa0b80199b302dfd69b8d67a9bd1586961bb`, build `wTsMp8iELOUeac745unNj`. Mỗi bản và mỗi khung màn hình có 30 lượt ngữ cảnh mới và 30 lượt mở lại, tổng **240 lượt**. Không giả lập mạng/CPU trong phép đo này. [Mẫu thô](performance-loopback.json)

- **Mobile.** LCP p75 của ngữ cảnh mới **48 → 44 ms**, mở lại **80 → 80 ms**, CLS p75 **0 → 0**. Thao tác nhấn ô tìm kiếm p75 **16 → 16 ms**. [Mẫu lab](performance-loopback.json)
- **Desktop.** LCP p75 ngữ cảnh mới **56 → 92 ms**, mở lại **84 → 84 ms**. CLS p75 ngữ cảnh mới **0,00102 → 0,00117**. Thao tác nhấn ô tìm kiếm p75 **24 → 24 ms**. [Mẫu lab](performance-loopback.json)
- **Tải ban đầu.** Browser tải JS gzip **248.933 → 264.754 byte**, tăng **15,5 KiB** trên cả hai khung. Giới hạn tăng là 30 KB. Linh vật WebP **8.436 byte**, minh họa desktop **93.568 byte**. [Tệp và mẫu](performance-loopback.json)
- **PostgreSQL.** p95 gợi ý trên 6.000 kèo thử **165,94 ms**, tỉnh trống **3,90 ms**, snapshot 24 kèo **3,26 ms**. Mỗi scope có 30 lượt. Transaction quay lui sau đo. [Mẫu truy vấn](performance-loopback.json)
- **Live.** p95 DB commit đến chat **1,819 s** trên Next Chromium, **1,818 s** trên Workerd WebKit, năm mẫu cho mỗi runtime. Workerd chạy 15 stream đồng thời của năm tài khoản, p95 gói đầu **91 ms** và mỗi stream nhận ít nhất ba gói đúng thứ tự. [Next](next-chromium-mobile.json) · [Workerd](workerd-webkit-mobile.json) · [Tải đồng thời](live-concurrency.json)

## Các cổng còn mở

- **UI03, TH05, MC06 và RE03.** Cần Android Chrome và iPhone Safari thật để kiểm bàn phím, safe area, quyền hệ điều hành, VoiceOver/TalkBack, zoom, hiệu năng frame và bộ nhớ. Công cụ từ chối thao tác mở Chrome và nối DevTools trên Android Emulator với lý do `blocked by policy`. Bài kiểm bàn phím hệ điều hành chưa chạy. [Checklist](../../v6-implementation.md#truy-vết-48-ca-v6)
- **UI06 và FB06.** Cần nhóm người dùng thử, người phụ trách inbox, lịch đọc và thời hạn giữ ticket/ảnh. [Luồng vận hành](../../v6-runbook.md#hộp-góp-ý)
- **RE04, RE05 và RE06.** QA hosted vẫn tạm dừng. Còn đo WAN, cold Worker, CWV thực địa và tải dài theo quy mô rollout. Các cổng V5 về thiết bị, email qua provider, nhóm thử và restore hosted giữ nguyên từ biên nhận V5. [Hiện trạng production V5](../../v5-evidence/production-initial/README.md#nghiệm-thu-còn-mở)
