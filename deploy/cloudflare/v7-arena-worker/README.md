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
- `POST /api/v7/auth/register|login|logout|claim-admin` — xác thực cookie `HttpOnly` + phân quyền 3 vai trò (`member` Guys · `partner` Đối tác sân · `admin` Quản trị viên).
- `GET/POST /api/v7/partner/request` — thành viên gửi yêu cầu gắn mác Đối tác sân.
- `GET /api/v7/admin/overview`, `POST /api/v7/admin/users/:id/role`, `POST /api/v7/admin/partner-requests/:id/review` — bảng phân quyền Admin kèm nhật ký kiểm toán `admin_audit_logs`.
- `GET/POST /api/v7/venue-events`, `PUT/DELETE /api/v7/venue-events/:id` — sự kiện sân công khai; chỉ Đối tác đã được Admin gắn mác hoặc Admin mới được đăng/cập nhật/gỡ.

## Biến bí mật máy chủ (cấu hình trên Cloudflare Secrets, không commit vào Git)
- `SPORTMAP_ADMIN_SETUP_KEY`: khóa bí mật dùng một lần cho luồng `POST /api/v7/auth/claim-admin` (mẫu: `thay-bang-khoa-bi-mat-manh`).
- `SPORTMAP_ADMIN_EMAILS` (tùy chọn): danh sách email ngăn cách bằng dấu phẩy tự nhận quyền Admin khi đăng ký (mẫu: `admin@example.com`).

## Triển khai
File cấu hình chuẩn nằm tại [wrangler.jsonc](wrangler.jsonc) và mã nguồn tại [worker.mjs](worker.mjs). Giao diện tĩnh đồng bộ tự động từ nhánh `gh-pages` của `hachngochai/SportMap`.
