# Diễn tập khôi phục SportMap V5 ngày 20/11/2026

Lượt xác nhận dùng mã **554286295e02c16a23c05529b95dc2e17b31c083** và migration **20261119004500**. Supabase CLI dựng hai dự án riêng, với PostgreSQL 17/PostGIS, GoTrue, PostgREST và Storage. Các cổng công bố chỉ nghe loopback. Tài khoản, buổi và tệp đều là dữ liệu QA. [Biên nhận máy](services-receipt.json).

- Backup logical chứa dữ liệu ứng dụng, schema và tài khoản Auth. Bỏ token một lần, session, refresh token và grant tìm người ngắn hạn. Sau restore, hai tài khoản đăng nhập bằng GoTrue và giữ ID, JWT vẫn có thời hạn 900 giây. PostgREST đọc đúng occurrence của chủ nhóm và từ chối hiển thị nhóm cho tài khoản kia.
- Sao lưu riêng byte và SHA-256 của hai tệp kiểm thử trong bucket riêng. Khôi phục metadata trong DB, nạp lại byte với Storage API và kiểm owner, nội dung và quyền. Tài khoản khác và khách bị từ chối. Khôi phục polygon và phiên bản địa danh vào PostgreSQL.
- Backup cấu hình nguồn cùng snapshot, so hash cấu hình cơ sở và kiểm TTL Auth ở đích. Route, cổng và cấu hình dự án đích dùng giá trị riêng. Từ lúc tạo xong backup đến lúc xác minh API và tệp xong khoảng 5,0 giây với 2,2 MB dump và 101 byte tệp. [Kết quả thô](services-receipt.json).
- Lượt đầu Auth khởi động trước khi Kong tìm được PostgREST mới, khiến RPC trả 502. Lượt xác nhận khởi động lại gateway, đợi cả ba dịch vụ sẵn sàng và chạy toàn bộ phép đo. Thư thật, Storage Edge handler và cấu hình Worker trên đích hosted cần diễn tập riêng.

## Kiểm qua Edge Runtime

Lượt `2bc9cea173ab7528ef2d01576042fc0691c53e8f` dùng hai dự án Supabase CLI cô lập với migration `20261119005900`. GoTrue cấp phiên cho tài khoản thử. Handler `sportmap-avatar` chạy trong Edge Runtime `v1.77.9`, nhận PNG, loại metadata, ghi đối tượng Storage riêng và trả ảnh với `private, no-store`.

Sau khi khôi phục, tài khoản giữ ID, đọc được ảnh qua cùng handler và nhận đúng SHA-256 của ảnh đã chuẩn hóa. Tài khoản khác nhận 404, khách nhận 401 và đường Storage trực tiếp vẫn giữ quyền. Gửi lại cùng ID upload trả 204 và giữ đúng đối tượng trước backup. Restore từ snapshot đến xác minh xong mất 10,16 giây với dump 2,33 MB và 441 byte tệp trong fixture. Hai stack đã dừng. [Biên nhận Edge và dịch vụ](services-edge-receipt.json).

Lượt đầu đã upload thành công nhưng truy vấn bằng chứng chọn sai tên cột của ID ảnh. Fixture cuối đọc `object_id` và chạy lại toàn bộ từ hai stack sạch. Log giữ dưới `.local/qa/v5/`. Còn đo RPO/RTO, kiểm cấu hình đích và diễn tập với người vận hành trên môi trường hosted QA.

## Phạm vi khi vận hành QA hosted

1. Ghim commit, cây artifact, phiên bản migration, polygon/source, cấu hình Cloudflare và Supabase. Ghi bộ biến/binding cần có và nguồn cấp secrets của môi trường đích. Dùng máy chủ, domain, inbox và danh tính QA tách riêng.
2. Ghi thời điểm snapshot và kiểm khoảng thiếu giữa lần backup và lần khôi phục. Sao lưu DB cùng Auth, chính sách và metadata Storage. Xuất bytes từng bucket, chuẩn hóa manifest đường dẫn, kích thước và checksum. Đối chiếu đối tượng với metadata trước khi tắt nơi nguồn.
3. Dựng đích cô lập, khôi phục đúng role/schema rồi dữ liệu. Bật lại ứng dụng và dịch vụ theo đúng config đã ghim ở đích. So catalog, quyền, các ngưỡng Auth, đăng nhập và thực hiện mutation bằng tài khoản QA. Kiểm mọi bucket private từ host đúng quyền, tài khoản khác và khách. Xác nhận outbox đã giữ state, người opt-out và luồng retry trong đích inbox được cấp.
4. Ghi thời điểm hệ thống nhận mutation hợp lệ sau restore, lệch so với thời điểm backup, chênh RPO/RTO và nguyên nhân. Đích đề xuất của kế hoạch là RPO 24 giờ và RTO 4 giờ. Điều kiện xác nhận cần lịch backup, người chịu trách nhiệm, dung lượng và thời gian trên môi trường triển khai.
5. Diễn tập tắt capability theo phần, giữ dữ liệu để bật lại. Lưu ID release và cách quay về artifact đã tương thích trước đó, kết quả trước/sau và quyền tiếp tục vận hành. Dùng lệnh trên project đích riêng; không nối chuỗi xoá dữ liệu hoặc migrate ngược trong môi trường chính.
