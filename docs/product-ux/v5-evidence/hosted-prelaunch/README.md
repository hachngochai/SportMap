# SportMap V5 trên Cloudflare và Supabase ngày 21/11/2026

Biên nhận dưới đây mô tả giai đoạn trước khi mở web. Trạng thái tiếp theo được ghi ở [Biên nhận mở production đợt đầu](../production-initial/README.md).

Ứng viên `4d9852257e6ddc2fa0c6d921cac3cb568354e861`, Workerd build `3YFckP_vyI4o2w08PCz-h`, SHA-256 cây bundle `9b54cee65abef04a7f0e8e2dda2cd689998876b84d970d537575c7519e63982a`. Cả hai dự án mới ở Singapore dùng migration tới `20261119006000`. Worker `sportmap-staging` phục vụ V4 trong thời gian nghiệm thu.

## QA hosted

- Worker `sportmap-v5-qa`, version `6c5300d6-6f07-4b35-ae6b-af796f48fa54`, Supabase `rluncgxttcxipsiufdqp`. Cloudflare Access bảo vệ mọi đường dẫn. Khách nhận chuyển hướng Access trên `/`, `/login` và `/register`. Preflight chạy bằng đúng login PostgreSQL chỉ đọc. TLS xác minh máy chủ, Hyperdrive tắt cache truy vấn.
- Chromium touch 390 × 844 qua sáu bước của kịch bản hosted. Ba phiên đúng project. Chủ kèo tạo điểm hẹn chạy bộ, người chơi tìm và xin suất, chủ kèo duyệt và đổi giờ, người chơi xem lại rồi xác nhận. Chủ kèo báo cáo tin nhắn, moderator xử lý. Trả suất thu hồi quyền chat, đăng xuất thu hồi quyền vào Hoạt động. Cuối bài chủ kèo hủy đúng kèo QA. [Biên nhận](browser-receipt.json) · [Xác nhận lịch trên mobile](mobile-reconfirmed.png) · [Kiểm duyệt trên mobile](mobile-moderation.png)
- Lượt đầu sai quyền ghi thư mục biên nhận trong bản checkout Linux. Sau khi sửa, một lượt dừng khi thao tác select trước lúc React sẵn sàng. Runner chờ tải trang tương tác và giữ nguyên các assertion. Một lượt khác trả HTTP 503 khi kiểm quyền moderator. Lượt đối chiếu tài khoản thường trả 404 qua ba yêu cầu kế tiếp. Giữ biên nhận các lượt fail trong `.local/qa/v5/release-smoke-hosted/` và tiếp tục đo tỷ lệ lỗi trên WAN.
- Gmail gửi mã đăng ký và mã khôi phục tới hòm thư QA. Ứng dụng xác minh hai mã qua UI. Mật khẩu mới đăng nhập được, đăng xuất thu hồi phiên. Giới hạn mặc định 2 email/giờ đã chặn một lượt khôi phục. Cấu hình QA sau đó khớp staging ở 30 email/giờ và 60 giây mỗi địa chỉ. Đã dọn hai tài khoản email QA và đóng lại tự đăng ký trên đích QA. [Biên nhận Auth](auth-receipt.json)
- Khôi phục riêng bảy bảng danh mục từ dump production mới sang Supabase QA, sau khi áp đúng chuỗi migration. Đích xác nhận 34 tỉnh/thành, 3.321 đơn vị cấp xã, 4 vùng tên cũ và 11 sân. Biên nhận 13 giây gồm đọc đối chiếu. Auth và Storage của snapshot production này trống. [Biên nhận khôi phục danh mục](catalog-restore.json) · [Diễn tập Auth, Storage và Edge cô lập](../restore/README.md)
- Đo WAN warm từ Khám phá vào Hoạt động khi đã đăng nhập. Desktop 30 lượt, P95 phản hồi 2 ms và tới tab Hoạt động dùng được 456 ms. Mobile giả lập 390 × 844, thêm 90 ms, 200.000 byte/giây, CPU chậm 4 lần, 30 lượt, P95 phản hồi 13 ms và nội dung dùng được 454 ms. Hai điều kiện đo được giữ riêng. Còn đường ghi, cold, trước/sau trên cùng WAN và field CWV. [Số đo từng lượt](wan-activity.json)
- Sau các bài tự động, tạm dừng Supabase QA và tuyến QA để trả suất Free về production. Lưu lại project và chính sách Access để khôi phục cho đợt điện thoại thật. [Ảnh desktop từ fixture cục bộ](../running/desktop-running-detail.png)

## Production trước phát hành

- Worker `sportmap` đã nhận đúng ứng viên. Phiên bản `769a0f7a-02dd-4140-8d98-b11368506e1b` có cấu hình tạo và tham gia kèo, nhóm, chat, kiểm duyệt và ảnh. `workers.dev` và Version URLs tắt. Kiểm đường dẫn chính trả 404 và đăng nhập staging trả 200. [Biên nhận production](production-receipt.json)
- Supabase `enxdriqjbrqqmcvlkqzn` áp đủ 132 migration. Chín môn và danh mục hành chính toàn quốc đã nạp. Danh mục 11 sân tại TP.HCM gồm 2 bóng đá, 2 cầu lông, 5 pickleball, 2 bơi. Sân Chảo Lửa cập nhật hình học OSM v3 và địa chỉ 38 Phan Thúc Duyện. [Nguồn đơn vị vận hành sân](https://sanchaolua.com/)
- Hyperdrive dùng role chỉ đọc và TLS `verify-full`. Năm Edge Functions active. Kiểm quyền khách trả 401 với `private, no-store`, gọi trực tiếp bằng quyền dọn ảnh trả 204. Hai job lịch trong cơ sở dữ liệu và một lượt dọn ảnh theo cron Cloudflare đã chạy thành công sau khi production resume. Snapshot trước mở có SHA-256 `bbb173450f1e4852974a4a7ca4d8c8a15cbc953903dbd56512d08a719a4dbdf5` và 95.823.440 byte. [Biên nhận Edge](production-edge.json) · [Biên nhận lịch dọn ảnh](production-media-cron.json)
- Supabase production đã resume và kiểm lại dữ liệu. Cấu hình Gmail, mã 6 số hết hạn 600 giây và giới hạn gửi đã lưu. Tự đăng ký vẫn tắt. `pnpm typecheck`, `pnpm test` (198/198), `pnpm build` và `pnpm test:auth` đều đạt. Worker outbox riêng đã qua dry run, kiểm native Workerd khi cờ tắt và test tích hợp retry/dedupe. Gửi email buổi chơi còn chờ relay.

## Cổng mở truy cập công khai

Vẫn cần kết quả Android Chrome và iPhone Safari thật, thử tác vụ với người thật, đo đủ hành trình WAN và kiểm ngân sách, nhà cung cấp email đổi lịch/nhắc giờ cho outbox, diễn tập khôi phục Auth và Storage trên đích hosted cùng lịch backup và người vận hành. Bản phát hành giữ cổng §9.4. [Ma trận V5](../../v5-implementation.md)
