# Độ phủ địa danh, sân và buổi chơi

Code **6e8228503abd4409965176d5508435972d3dae19**, migration đến **20261119004400**. Báo cáo đọc dữ liệu qua vai trò discovery, lọc ranh giới theo điểm sân hoặc điểm hẹn. Sân hỗ trợ nhiều môn được tính một lần trong tổng tỉnh. Báo cáo riêng số sân có nguồn kiểm duyệt và buổi công khai còn chỗ trong 30 ngày tới. Sân mẫu, sân đã ẩn và điểm hẹn của một buổi không tính trong số sân. Điểm không khớp đúng một ranh giới xuất hiện ở tổng cần đối chiếu.

- Local giữ đúng 34 tỉnh/thành và 3.321 cấp xã theo bộ polygon ghim `vn-2026-11-17-8b78ba5`. Kiểm trình duyệt lọc bơi tại Điện Biên, có số 0 và đường tạo buổi hoặc gửi thông tin sân. Bộ PostGIS kiểm huyện quen dùng riêng, sân trùng số môn, sân đóng, ghim ngoài ranh, buổi đầy hoặc quá 30 ngày và vùng có hoạt động từ điểm hẹn mà chưa có sân catalog.
- Next production Windows **tHVq2uxzyRK12lPL6V984**, Workerd WSL **JpcnhP2Tps4HDrxgF6y80**, SHA-256 cây .open-next **1b9fa853dce53bd96c479747a992be1a7441eefd6e90ecdac653a22eac2bf93c**. Cả ba cấu hình Chromium desktop/touch và WebKit touch đều qua. Suite repo **185/185**, 0 skip. [Next](next-browser.json) · [Workerd](workerd-browser.json).
- Đọc hosted staging ngày 19/11 ghi nhận 3.355 địa danh, 11 sân công khai tập trung ở TP. Hồ Chí Minh. Mẫu thử các tỉnh khác thuộc bộ QA của local. [Số đo hosted đã ghi](../staging-coverage.json).

[Ảnh 320 px ở WebKit](mobile-320.png) · [Ảnh desktop](desktop.png).

Ở mốc **103f2b0** lọc và kết quả lên trước mục dữ liệu hành chính. Trang tất cả tỉnh giữ tổng, có đường xem từng môn ở mỗi tỉnh. [Ảnh 320 px sau khi chỉnh](mobile-results-first.png).
