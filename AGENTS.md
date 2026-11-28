# SportMap

- [SPORTMAP-HANDOFF.md](SPORTMAP-HANDOFF.md) ghi ngữ cảnh repo, bản đồ tính năng theo module/route và lệnh phát triển/kiểm thử hiện tại.
- Đọc [SPORTMAP-PLAN.md](SPORTMAP-PLAN.md), [ARCHITECTURE.md](ARCHITECTURE.md) và [SECURITY.md](SECURITY.md) trước khi sửa nghiệp vụ. Xác định tình huống sử dụng và tiêu chí nghiệm thu liên quan.
- Dùng pnpm ở thư mục gốc. Chạy `pnpm typecheck` và `pnpm build` trước khi chốt thay đổi ứng dụng.
- Giữ giao diện đáp ứng tốt trên cả điện thoại (mobile-first) lẫn máy tính (PC), dùng được với danh sách khi bản đồ lỗi và giữ nội dung hiển thị trong file dịch khi thêm tính năng.
- GPS chính xác chỉ được tồn tại tạm trong client để chủ thiết bị tự xem marker/vòng sai số; không gửi API, lưu trữ, log hoặc đưa vào hồ sơ. Chỉ hành động rõ ràng “Tìm quanh đây” mới tạo tâm tìm kiếm đã làm thô. Điểm tìm kiếm, vùng chơi tự chọn và sân công cộng là dữ liệu riêng.
- Môn thể thao và giới hạn quét lấy từ cấu hình. Thêm module qua hợp đồng đã định nghĩa.
- Không commit thông tin xác thực, URL kết nối có mật khẩu hoặc dữ liệu người dùng thật. Khi cần cấu hình mới, cập nhật [apps/web/.env.example](apps/web/.env.example) bằng giá trị mẫu.
