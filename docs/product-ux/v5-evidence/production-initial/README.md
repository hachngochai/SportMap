# SportMap V5 mở production đợt đầu

Chủ dự án yêu cầu mở ngay bằng hạ tầng hiện có. Ngày 21/11/2026 lúc 19:07 giờ Việt Nam, Worker `sportmap` mở địa chỉ chính thức và Supabase production mở đăng ký kèm xác nhận email. [SportMap V5](https://sportmap.dangthanhdat2372006.workers.dev/) · [Biên nhận mở](production-rollout-receipt.json)

- 100% trên Worker version `769a0f7a-02dd-4140-8d98-b11368506e1b`, deployment `4840f0a4-249e-4ba1-9b7d-ed82ae2fb7af`. App commit `4d9852257e6ddc2fa0c6d921cac3cb568354e861`, Workerd build `3YFckP_vyI4o2w08PCz-h`. SHA-256 cây bundle khớp biên nhận. Đích Supabase `enxdriqjbrqqmcvlkqzn` có 132 migration tới `20261119006000`, 9 môn và 11 sân danh mục. Preflight qua role chỉ đọc đạt. Manifest bản sao trước mở đã được kiểm checksum. [Biên nhận lần chuẩn bị](../hosted-prelaunch/README.md)
- Trang chủ, đăng nhập và đăng ký trả 200 với đúng build. Khách mở Hoạt động chuyển về đăng nhập. Chromium kiểm trang đăng ký ở khung 393px và 1440px, xác nhận trường nhập hiện và chiều ngang vừa khung. Trên khung 393px, cuộn tới nút đăng ký và kiểm nút nhận thao tác. Supabase Auth xác nhận mở đăng ký và bật email. Gmail OTP 6 số có hạn 10 phút, tối đa 30 thư mỗi giờ. Luồng nhận và nhập mã đã qua QA hosted. Kiểm lần mở production dùng quyền khách, dữ liệu người dùng bắt đầu trống. [Kết quả trình duyệt](production-initial-browser.json) · [Ảnh mobile](production-initial-mobile-register.png) · [Nút đăng ký mobile](production-initial-mobile-register-action.png) · [Ảnh desktop](production-initial-desktop-register.png) · [Bằng chứng OTP QA](../hosted-prelaunch/auth-receipt.json)
- Lúc mở production, đã tạm dừng Supabase V4 staging và tắt đường dẫn Worker `sportmap-staging` để hai suất Supabase Free phục vụ production và QA V5. QA dùng cùng build, Supabase riêng `rluncgxttcxipsiufdqp`, tự đăng ký tắt và có năm tài khoản thử theo nhóm thiết bị và bạn bè. Đường dẫn QA khi đó vào thẳng màn đăng nhập SportMap. [Kiểm đăng nhập QA sau khi mở lại](friends-qa-reopen-smoke.json)
- Sau khi mở web, PostgreSQL production ghi thành công cả `sportmap-due-jobs` và `sportmap-waitlist-sweep` lúc 19:12 giờ Việt Nam. Role đọc của web giữ quyền chỉ đọc và bị giới hạn với chat, sổ phí và ghi kèo.

## Cập nhật vận hành tối 21/11/2026

- Chủ dự án yêu cầu dừng bản thử V5. Worker `sportmap-v5-qa` đã tắt địa chỉ và preview, không có lịch Cloudflare Cron. GET trang đăng nhập QA trả 404. Supabase QA và staging đều `INACTIVE`, production `ACTIVE_HEALTHY`. Dữ liệu thử được giữ để có thể khôi phục.
- Đã tạo lời mời admin 7 ngày trên production cho email chủ dự án chỉ định. Sau khi chủ email đăng ký, xác minh mã OTP và đăng nhập qua `/admin`, quyền được gắn với tài khoản đã xác minh. Kiểm runtime xác nhận đăng ký email đang mở, trang đăng ký trả 200 và trang admin chuyển khách tới đăng nhập.
- Lần kiểm khi bàn giao xác nhận chủ dự án đã xác minh email, lời mời đã được nhận và quyền admin production đang hoạt động. Ba Worker giữ trạng thái địa chỉ đã ghi. Production vẫn nhận 100% traffic ở version `769a0f7a`.

## Nghiệm thu còn mở

G20 email thông báo buổi chơi tắt tới khi có dịch vụ gửi được xác minh và có thư chứng minh. G22, G24, G30, G32 cần thiết bị thật. G26 cần diễn tập khôi phục tài khoản và ảnh trên hosted cùng lịch sao lưu. Còn thử tác vụ với người mới và đo đủ hành trình WAN. Mục §9.4 vẫn là chuẩn nghiệm thu. [Ma trận V5](../../v5-implementation.md)

## Kiểm trước khi gộp mã nguồn vào main

Với mã V5 tại `b9eff42` và thay đổi bàn giao chỉ gồm tài liệu, `pnpm typecheck`, `pnpm test` (198/198) và `pnpm build` đạt. Lượt `pnpm test:auth` đầu chạy trong lúc suite DB còn chạy đã hết thời gian 30 giây. Lượt độc lập đạt, gồm đăng ký, khôi phục mật khẩu, đăng nhập, tạo và duyệt suất với dữ liệu thử. Nhật ký cả hai lượt giữ trong `.local/qa/v5/main-handoff-checks/`. Các kết quả này thuộc máy local. Production giữ artifact đã ghi trên.

Nếu cần ngừng nhận người dùng mới, tắt đăng ký ở Supabase production. Nếu cần đóng web, tắt thêm đường dẫn của Worker `sportmap`. Kiểm trạng thái qua API quản trị và HTTP từ ngoài. Khi xử lý dữ liệu người dùng sau phát hành, kiểm tương thích migration trước khi đổi phiên bản. [Hướng dẫn vận hành](../../../../deploy/cloudflare/README.md)
