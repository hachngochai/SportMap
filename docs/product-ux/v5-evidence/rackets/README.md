# Kiểm bóng đá, cầu lông và pickleball ngày 20/11/2026

Application `9e48147d95bf5bf2b3302ce7a4e9b9eefdb653ed`. Migration đến `20261119001900`. QA bật AA, V2, V3 và V5 trong PostgreSQL/PostGIS cùng Auth synthetic trên loopback.

- Next production Windows build `YW_xA4TjmKoU8gSCzdhSS`. Chromium desktop 1440, Chromium touch 390 và WebKit touch 390 đều PASS. [Kết quả Next](next-browser.json).
- Native Workerd Linux/WSL qua Hyperdrive local và PostgreSQL 17/PostGIS trong container riêng. OpenNext build `q38ArGhlwpMzuflImX1gx`. SHA-256 từ danh sách file và digest bên trong `.open-next` sau khi sắp xếp theo đường dẫn là `8bd3d604637d78ec475df9237d23762be669783647d55975efdc8e659ad2c028`. Chromium desktop 1440, Chromium touch 390 và WebKit touch 390 đều PASS. [Kết quả Workerd](workerd-browser.json).
- `pnpm typecheck`, `pnpm test` 168/168 và 0 skip, `pnpm build`, `pnpm cf:build` và `pnpm cf:dry-run` qua. Native DB 2/2, gồm phục hồi sang cluster khác, race khóa chỗ, hai lần khai DUPR cùng version và hai người cùng rời cặp.
- Chromium cần WebGL từ trình duyệt chạy bằng user thường trong WSL. Driver Playwright trên loopback qua `SPORTMAP_QA_CHROMIUM_ENDPOINT`. WebKit chạy sau cửa sổ giới hạn đăng nhập của Worker. Lượt trước khi giãn tải nhận HTTP 429 vì hành trình synthetic dùng chung IP. Lưu các log lỗi và lượt chạy lại dưới `.local/qa/v5/`.
- Bài kiểm đi qua lọc pickleball theo DUPR/NR, khai điểm, consent của bạn đánh, host duyệt khi thiếu rating, xem roster theo quyền, đổi phí, xác nhận lại và rời cặp. Có fixture âm cho thiếu chỗ, điểm cá nhân vượt ngưỡng, retry và request khác revision ở tầng DB.

## Ảnh

- [Tạo kèo pickleball trên Chromium touch](mobile-pickleball-create.png)
- [Chủ buổi xét duyệt cặp trên WebKit touch](mobile-pickleball-review.png)
- [Bảng lượt pickleball trên Chromium desktop](desktop-pickleball-court-turns.png)
- [Bảng lượt cầu lông trên WebKit touch](mobile-badminton-court-turns.png)

Ảnh dùng dữ liệu QA. Android/Chrome và iPhone/Safari thật, hosted auth và usability với người chơi vẫn chờ kiểm. Các ca đầy đủ tiếp tục theo [checklist V5](../../v5-implementation.md).
