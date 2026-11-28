# Độ phủ dẫn đến buổi mới và kiểm hồ sơ

- Mốc `3ddf776153f31b029fec0addb1258a3933aaeb4b`, DB fixture qua migration `20261119005300`. Trang Độ phủ dùng tỉnh/thành theo danh mục đã nhập và giữ môn/tỉnh khi đi tiếp. Tỉnh chỉ được điền sẵn khi có đúng một bản ghi ánh xạ theo ID. DB kiểm ánh xạ thiếu hoặc trùng, giới hạn quốc gia và quyền reader.
- Điện Biên có 0 sân bơi công khai trong fixture. Chủ buổi mở nháp bơi hoặc đăng lời rủ với môn và tỉnh đã chọn. Người khác bấm Quan tâm, chủ buổi chốt giờ và cơ sở chưa có danh mục. DB ghi lời rủ đã chuyển, một lượt quan tâm, 0 lượt đăng ký, đề xuất sân ở trạng thái chờ duyệt. Chi tiết có nhãn nguồn từ chủ buổi và danh mục vẫn hiện 0 sân.
- Hồ sơ mới kiểm trường bắt buộc, liên kết lỗi mở và trả focus đúng chỗ. Lưu hồ sơ có môn và vùng chơi. Lượt sau dùng lại tài khoản đó để kiểm sửa giới thiệu giữ nguyên ID, tên, quyền, tỉnh và môn. Lượt đầu fixture dùng locator tương đối có ancestor sai và được sửa trước khi chạy lại.
- Next Windows `Aj59GC7o0-_ByAVpk73y4`. Workerd `cXtqW5EowobEyenkzo5h0`, SHA-256 cây OpenNext `fbdca8440ba279a6cb8d0d4ac296836485daa3097046c487041b80e88582b538`. Chromium desktop/touch và WebKit touch qua ở hai runtime. Bài tập trung coverage, quyền, auth return, migration mẫu và địa điểm 12/12. [Next](next.json) · [Workerd](workerd.json).

[Cơ sở tự khai WebKit touch](mobile-unlisted.png) · [Cơ sở tự khai desktop](desktop-unlisted.png) · [Hồ sơ WebKit touch](mobile-profile.png) · [Các trường cần bổ sung](profile-required.png).
