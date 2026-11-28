# SportMap V7 · Edge Full-Stack Worker (`SportMapArenaDB`)

Worker triển khai bản **SportMap V7 — "The Arena Stage"** kèm cơ sở dữ liệu thật **Cloudflare Durable Objects SQLite** (`SportMapArenaDB`, phân mảnh theo thành phố `city:hcm`, `city:hn`, `city:dn` — tương tự kiến trúc `KioStoreDatabase`), không cần cài đặt Supabase ngoài để vận hành thử nghiệm thực tế 24/7 trên gói Cloudflare Free.

## Tính năng Backend thật trên Cloudflare Edge
- `GET /api/v7/health` — kiểm tra trạng thái Worker và SQLite Durable Object.
- `GET /api/v7/bootstrap?city=hcm&clientId=...` — tải toàn bộ kèo 9 môn thật trong SQLite, suất đã tham gia, lời rủ và hồ sơ của thiết bị.
- `POST /api/v7/games` — tạo kèo mới cho cả 9 môn (có lọc chống rò rỉ SĐT/email/link theo `SECURITY.md`).
- `POST /api/v7/games/:id/join` — giữ suất nguyên tử (suất lẻ, đi cặp 2 suất, vị trí bóng đá/bóng rổ, tự động đưa vào hàng chờ khi hết chỗ, chống gửi trùng qua `requestId`).
- `POST /api/v7/games/:id/withdraw` — rút suất nguyên tử và **tự động đôn người đứng đầu hàng chờ phù hợp** (`B06`).
- `GET/POST /api/v7/games/:id/messages` — chat trực tiếp theo từng kèo lưu bền vững trong SQLite.
- `POST /api/v7/intents` & `POST /api/v7/intents/:id/interest` — đăng và bấm quan tâm lời rủ gom người.
- `POST /api/v7/profile` — lưu tên hiển thị và 1–5 môn từ luồng **Xếp túi 3D**.

## Triển khai
File cấu hình chuẩn nằm tại [wrangler.jsonc](wrangler.jsonc) và mã nguồn tại [worker.mjs](worker.mjs). Giao diện tĩnh đồng bộ tự động từ nhánh `gh-pages` của `hachngochai/SportMap`.
