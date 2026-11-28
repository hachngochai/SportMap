# Hộp thư phân trang — 08/11/2026

## Vấn đề và thay đổi

RPC cũ chỉ trả 50 sự kiện kèo hoặc 100 cập nhật; giao diện không có đường tới thông báo cũ hơn. Hai API cộng thêm `sportmap_game_inbox_page(before_event)` và `sportmap_notifications_page(before_notice)` trả `{items, older}`. Mỗi mục tối đa 50 bản ghi, đọc thêm một bản ghi để xác định trang tiếp. RPC cũ giữ nguyên cho client cũ.

Mỗi truy vấn giới hạn `recipient_id = auth.uid()`, khóa tìm kiếm theo chỉ mục người nhận/ID đã có. Cursor là bigint dương, không phải offset và không cấp quyền truy cập dữ liệu của người khác. Người chưa đăng nhập không có EXECUTE; không mở quyền bảng hoặc trả thêm danh tính. Đánh dấu đã đọc vẫn dùng RPC cũ kiểm tra đúng người nhận. Hành động nhận ID bigint hợp lệ tới giới hạn PostgreSQL.

Hai mục phân trang độc lập, giữ cursor của mục còn lại, có nút về mới nhất, giữ trang khi làm mới/đánh dấu đọc. Đăng nhập trở về đường dẫn đã kiểm tra allowlist. Thông báo cần xử lý vẫn ở đầu trang. Lỗi tải một mục không làm mất mục khác và hội thoại. Không thêm polling hoặc thông báo ngoài web. Thông báo tổng hợp vẫn chịu retention 90 ngày của job hiện có.

## Kiểm thử và phát hành

DB/unit 68/68, HTTP/Auth 1/1, typecheck, Next build, OpenNext build, Wrangler dry-run mặc định và pilot đã qua. DB regression đọc 101 bản ghi qua ba trang, không trùng/sót, xen bản ghi mới giữa các trang, đánh dấu đọc cũ, chống đánh dấu/đọc chéo và kiểm tra quyền anon. Ca UI mới kiểm tra riêng từng mục, giữ cursor, trạng thái đã đọc, làm mới, về mới nhất, cursor vượt bigint và viewport mobile.

Lượt sạch `qa-gfjfbikolfnc` có 100 tài khoản synthetic đã tạo, 32/32 ca Auth/PostgREST và 48 Playwright PASS, 6 SKIP theo thiết kế (ba ca mutation chỉ chạy desktop). Ca phân trang mới qua Chromium desktop, Pixel 7 và WebKit iPhone 13 giả lập. Cleanup xác nhận còn 0 tài khoản và 0 kèo thuộc lượt thử, đã xóa 178 kèo được ghi trong manifest. Không chạy tải hoặc tạo tài khoản hosted trong lượt này; 100 tài khoản seed không phải 100 người đồng thời. Các lỗi test ban đầu là selector dùng nhãn sai và assertion URL chạy trước điều hướng React; đã sửa test để dùng nhãn hiện có và chờ đúng URL, không bỏ assertion dữ liệu.

Dry-run trên Supabase `sportmap-staging` (`mcrdupewchjcerfsjegz`) liệt kê đúng một migration chờ: `20261108000000_notification_pages.sql`. Chưa áp dụng hosted, chưa deploy Worker cho phần này. Cần người dùng duyệt đúng migration trước, sau đó mới triển khai web. Không triển khai web mới trước migration. Rollback web về phiên bản trước vẫn dùng RPC cũ; giữ API mới để tránh xóa schema khi xử lý sự cố.

Phiên bản Worker staging gần nhất đã xác minh dùng code `2083d87`, version `fd686d60-923e-4b6a-93a3-12e1b78d2c50`. Kiểm tra website bằng trình duyệt trong app ngày 08/11 dừng ở form Cloudflare Access vì không có phiên hợp lệ. HTTP /notifications trả 302. Đây là xác nhận gateway, không chứng minh trang Hộp thư sau đăng nhập hoặc tính năng mới hoạt động hosted.

## Chạy lại

Từ checkout Linux đã cài dependency, dùng stack QA riêng theo [hướng dẫn kiểm thử](../testing.md):

```sh
pnpm test
pnpm typecheck
pnpm build
pnpm test:auth
pnpm qa:prepare
pnpm qa:core
pnpm qa:browser
pnpm qa:cleanup
pnpm cf:build
pnpm cf:dry-run
```

Chạy browser xong mới build OpenNext vì dùng chung thư mục build Next. Chạy lại lượt đã thay trạng thái thì cleanup đúng manifest trước prepare; không reset DB.

## Phần cơ bản còn giới hạn

- Catalog hosted mới có Hoàng Văn Thụ và HCA. Chưa đủ sân/điểm tập trung đã duyệt cho cả chín môn hoặc đo mật độ sử dụng.
- Chưa nghiệm thu hosted sau đăng nhập: hai phiên tạo/xin/duyệt vị trí ở HCA; metadata buổi chơi, hộp hội thoại và profile preferences của bản UX mới. Phân trang Hộp thư còn chờ migration/deploy, nên chưa thể có PASS hosted.
- Báo cáo QA hosted 07/11 vẫn là bằng chứng cho phiên bản được ghi trong [báo cáo cũ](../qa-2026-11-07.md), không tự áp sang code hiện tại. Chưa chạy lại tải hosted trong lượt này.
- Thông báo nghiệp vụ ngoài web, tiếng Anh đầy đủ, geocoder ngoài đang bật trên pilot chưa hoàn tất. SMTP OTP không thay thế kênh thông báo nghiệp vụ.
- Thiết bị thật, trình duyệt Facebook/Zalo, soak và restore trên cụm hosted mới chưa nghiệm thu.
- Đăng ký cặp nguyên tử, nguyên đội và lịch lặp nhiều buổi vẫn ở backlog mô hình dữ liệu theo [đặc tả](specification.md); không có UI giả báo đã hỗ trợ.
