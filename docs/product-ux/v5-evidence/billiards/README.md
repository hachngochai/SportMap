# Kiểm bi-a ngày 20/11/2026

Ứng dụng `eb3072103d854f297352d0453963c7cc48d321a9`, migration đến `20261119003000`. Dữ liệu và tài khoản synthetic cô lập.

- Next production Windows build `l5Ui89oSqOp3H8QBjWv2C`. Chromium desktop 1440, Chromium touch 390 và WebKit touch 390 đều PASS. [Kết quả Next](next-browser.json).
- Native Workerd WSL qua Hyperdrive local, PostgreSQL 17/PostGIS trong container riêng. OpenNext build `9LRvfGuyTqlnf5W_oIaSC`. SHA-256 danh sách file và digest trong `.open-next` theo thứ tự đường dẫn `70f6771e355e6e44729169b74f0a602e1536853de0a80eaced78fe223d3c3ec8`. Cả ba cấu hình trình duyệt đều PASS. [Kết quả Workerd](workerd-browser.json).
- `pnpm typecheck`, production build, OpenNext build và dry-run qua. `pnpm test` 171/171, 0 skip tại `48dad04`, trước bản sửa giữ xác nhận lưu trên UI. Native DB chạy tranh suất/chốt trận và phục hồi logical dump 2/2 tại `eb30721`.
- Trình duyệt kiểm chọn MANUP Pool 9, lọc F và G, yêu cầu đồng ý trước khi xin suất, host duyệt, đổi mức chấp, xác nhận lại và luân phiên bốn người trên hai bàn. Ca ghi kết quả dùng giờ bắt đầu đã qua trong fixture để kiểm host ghi và đối tập đọc từ UI. DB kiểm loại bàn, Carom 1 băng, không quy đổi dữ liệu cũ, lịch sử chấp điểm và quyền riêng tư.
- Lượt đầu ghi revision thành công nhưng đóng mất phần sửa và thông báo. Sửa cách giữ component trên UI rồi chạy lại cả hai runtime. Log dưới `.local/qa/v5/`.

## Ảnh

- [Tạo buổi Pool có chấp ván trên Chromium touch](mobile-billiards-handicap.png).
- [Xoay hai bàn trên WebKit touch](mobile-billiards-table-turns.png).
- [Bảng lượt trên Chromium desktop](desktop-billiards-table-turns.png).

Độ phủ bàn công khai, hosted auth và điện thoại thật tiếp tục theo [checklist V5](../../v5-implementation.md).
