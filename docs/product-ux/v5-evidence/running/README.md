# Kiểm chạy bộ ngày 20/11/2026

Ứng dụng **6c7eee68fe4753e19fa323a804ee761df27cb3fc**, migration qua **20261119003300**. Các vai trò và dữ liệu kiểm thử đều synthetic.

- **Workerd** qua ba cấu hình Chromium desktop 1440, Chromium touch 390 và WebKit touch 390. Chạy OpenNext native trong WSL, Hyperdrive local và PostgreSQL 17/PostGIS riêng. Build ID **23yCfOVjxJjsxoKgqjSZG**. SHA-256 của cây .open-next theo thứ tự đường dẫn **70141f78fe64724354fb7c004f705eb07888546e9818fe56ae9ce7fc5fcd912e**. [Kết quả Workerd](workerd-browser.json).
- **Next production Windows** build **6NHaUTSV0QENjlXjFT2gi**. Hai lượt Chromium qua. WebKit đã đi đến thông báo rời nhóm sớm, suite FAIL do tải RSC và điều hướng dự phòng. Giữ kết quả thô của lượt này. Ứng dụng đã sửa và chạy lại đạt cả ba cấu hình tại checkpoint đạp xe. [Kết quả lượt đầu](next-browser.json) · [Hồi quy sau sửa](../cycling/README.md).
- Suite repo 173/173 ở checkpoint chạy bộ, 0 skip. Typecheck, Next production build, OpenNext build và Wrangler dry-run qua. Native PostgreSQL 2/2 gồm tranh suất cuối theo nhóm pace khi cả buổi còn suất, hồi quy chốt giao hữu, chuyển khách và restore logical DB riêng.
- Bộ kiểm TS↔SQL lưu cự ly theo m, pace theo giây/km, bài interval tách khoảng pace từng đoạn. Lọc cự ly và pace cùng một nhóm trước phân trang. Cùng công viên có buổi khác giờ. Dữ liệu chạy V4 giữ nguyên. Trail kiểm dạng tuyến, mặt đường, điểm quay đầu, nguồn độ cao và điều kiện có người dẫn/chốt qua contract DB.
- UI đã kiểm tạo tại điểm hẹn công cộng, giờ tập trung/xuất phát, giữ nháp khi chuyển mục tiêu trong cùng buổi, lọc theo pace, chọn nhóm khi xin suất, host duyệt và đổi nhóm không đổi số suất. Đổi tuyến lưu bản cũ và đưa bản mới vào trang xác nhận. Fixture chuyển giờ xuất phát đã qua để kiểm người có suất báo về sớm, chủ buổi nhận thông báo và điểm danh vẫn được ghi riêng.
- Trải nghiệm trail và interval chủ yếu có kiểm schema/DB. Bằng chứng hosted có đăng nhập, thiết bị thật, đo WAN và usability với người dùng thật còn mở.

## Ảnh Workerd

- [Form nhóm pace trên Chromium touch ở 320 px](mobile-running-create-320.png).
- [Chi tiết giờ tập trung và xuất phát trên Chromium desktop](desktop-running-detail.png).
- [Chủ buổi xem người báo về trước trên WebKit touch](mobile-running-departure.png).
