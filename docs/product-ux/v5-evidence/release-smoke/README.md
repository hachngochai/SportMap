# Smoke có đăng nhập cho ứng viên V5

Ứng dụng `4d9852257e6ddc2fa0c6d921cac3cb568354e861`, migration `20261119006000`. Next build `ZjSfwU-QJxBta_9bVuEkY` và Workerd build `3YFckP_vyI4o2w08PCz-h` đều qua Chromium touch 390 × 844. Lượt Workerd chạy với Hyperdrive và PostgreSQL 17/PostGIS cô lập. Cả hai dùng Auth synthetic. [Receipt Next](next-receipt.json) · [Receipt Workerd](workerd-receipt.json).

Mỗi lượt đọc build ID từ app trước khi nhập thông tin tài khoản, kiểm ba phiên với Auth của đích và kiểm quyền vào trang kiểm duyệt. Chủ buổi tạo điểm hẹn chạy bộ. Người chơi tìm, xin suất cuối và được duyệt. Sau khi đổi giờ, người chơi phải xem nội dung mới, xác nhận rồi mới dùng lại chat. Lượt thử hủy đúng buổi đã tạo. [Điểm hẹn trên mobile](mobile-created.png) · [Có suất sau xác nhận lại](mobile-reconfirmed.png).

`pnpm test` qua 197/197, không skip, tại `bcbe4696103e7d545c5fb4ef8bd81f0fb8ace886`. Có bài kiểm từ chối cấu hình trỏ vào staging dùng chung, loopback ở chế độ hosted và trùng tài khoản. `pnpm typecheck`, `pnpm build`, `pnpm cf:build` và `pnpm cf:dry-run` qua với ứng dụng `4d98522`.

Workerd ở build trên có SHA-256 cây OpenNext `9b54cee65abef04a7f0e8e2dda2cd689998876b84d970d537575c7519e63982a`. Fixture `98cf6c64858fc87fb603b390ee00d54015b72e64` qua hành trình có đăng nhập của chín môn trên WebKit touch trong 209 giây và native DB qua 2/2 ca tranh suất, khôi phục. Bài kiểm vùng thiếu sân tạo buổi bơi ở cơ sở do chủ buổi cung cấp, kiểm địa chỉ và trạng thái proposal còn chờ duyệt. [Suite WebKit](workerd-webkit-touch.json) · [Cơ sở thử nghiệm tại Điện Biên](mobile-unlisted-facility.png).

`pnpm qa:load:local` dùng Next production Linux build `3YFckP_vyI4o2w08PCz-h`, GoTrue và PostgreSQL/PostGIS của một dự án Supabase loopback mới. Bật AA, tìm nâng cao, V5, nhóm và core trong cấu hình thử. Tới bước 100 actor đã đăng nhập, p95 hành trình đọc Hoạt động và Hộp thư là 284 ms. Toàn lượt có 382 yêu cầu, 0 lỗi, 30 HTTP request cùng xử lý ở đỉnh. Đã dọn actor synthetic và dừng dự án thử. Bài tải WAN của Worker cần đích QA riêng. [Kết quả tải cục bộ](local-load.json).

Lượt đầu thử nhấn nút xác nhận ngay trên Hoạt động. Buổi chạy bộ có bước xem lịch và thông tin mới trước khi xác nhận. Lượt đó đã hủy buổi QA và lưu kết quả lỗi. Sau khi làm đúng luồng, app `1ffcb84` qua ở hai runtime. App `4d98522` chỉ đổi nhãn địa chỉ trên chi tiết và smoke kiểm đúng nhãn cho điểm hẹn công cộng. [Lượt đầu](next-first-attempt.json) · [Next trước sửa nhãn](next-before-address-label.json) · [Workerd trước sửa nhãn](workerd-before-address-label.json).

`pnpm qa:v5:smoke` trả BLOCKED khi thiếu cấu hình đích. Chứng cứ ở đây được tạo qua cùng luồng chạy với fixture local. Hosted QA vẫn cần Worker và Supabase riêng có đúng artifact, migration, cờ và tài khoản thử. [Cách cấu hình và chạy](../../v5-implementation.md#smoke-v5-trên-đích-qa-riêng).
