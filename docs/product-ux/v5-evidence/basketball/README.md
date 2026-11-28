# Kiểm bóng rổ và giao hữu đội ngày 20/11/2026

Ứng dụng `5fd830050b91063faca97e7102ab84aaf5b1c022`, fixture `8869710`, migration đến `20261119002600`. Các lượt dùng dữ liệu, tài khoản và dịch vụ Auth synthetic cô lập.

- Next production Windows, build ID `d2F7t2e_mJv6rQxJbUPfJ`. Chromium desktop 1440, Chromium touch 390 và WebKit touch 390 đều PASS. [Kết quả Next](next-browser.json).
- Workerd Linux/WSL, Hyperdrive local và PostgreSQL 17/PostGIS trong container riêng. Build ID `kjuL7dA7DR8pSBmG6CGzG`, SHA-256 danh sách file và digest `.open-next` theo thứ tự đường dẫn `4cd03a181396be73fffd6d44da00923ba519c0f0181a9c24bd7e282ecfdccdb3`. Cả ba cấu hình trình duyệt đều PASS. [Kết quả Workerd](workerd-browser.json).
- `pnpm typecheck`, `pnpm test` 170/170, 0 skip, `pnpm build`, `pnpm cf:build` và `pnpm cf:dry-run` qua. PostgreSQL native 2/2, gồm cả bóng đá lẫn bóng rổ khi hai đội đồng thời chốt với cùng một đối thủ, cùng khung giờ.
- UI đã kiểm pickup nửa sân, tìm và xin suất, điểm danh, luân phiên 3v3, giữ đội thắng, đổi giờ và xác nhận lại. Tin tìm đối 5v5 lọc đúng thể thức và dẫn đến chốt điều khoản từ hai tài khoản đại diện. DB kiểm đội giao hữu dùng bản ghi lịch riêng, quy tắc sân và trạng thái thi đấu giữ trong revision.
- Lượt WebKit đầu tiên chạm giới hạn 20 buổi đang mở vì harness dùng lại host. QA đóng đúng các buổi synthetic do từng trình duyệt tạo trước khi chạy trình duyệt tiếp theo. Fixture native dùng tham số JSON đúng kiểu và khởi động lại bridge Chromium khi endpoint loopback hết hạn. Giữ các log lỗi và lượt chạy lại dưới `.local/qa/v5/`.

## Ảnh

- [Tạo pickup trên Chromium touch](mobile-basketball-pickup.png).
- [Chọn đội thắng trên WebKit touch](mobile-basketball-turn.png).
- [Hai đội chốt giao hữu trên desktop](desktop-basketball-match.png).

Hosted có xác thực và Android/iPhone thật vẫn cần kiểm. Từng ca và các nhánh chưa có bằng chứng đủ nằm trong [checklist V5](../../v5-implementation.md).
