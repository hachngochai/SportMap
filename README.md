# SportMap

Ứng dụng web đáp ứng cho cả **điện thoại (mobile-first)** và **máy tính (PC)** giúp tìm kèo thể thao còn chỗ, sân công cộng và bạn chơi theo khu vực tại Việt Nam.

- **Bắt đầu nhanh cho phiên làm việc mới:** [Ngữ cảnh repo và bản đồ tính năng](SPORTMAP-HANDOFF.md) · [Prompt mở chat mới](NEXT-CHAT-PROMPT.md)
- **Tài liệu cốt lõi:** [Quy ước phát triển](AGENTS.md) · [Kế hoạch sản phẩm](SPORTMAP-PLAN.md) · [Kiến trúc hệ thống](ARCHITECTURE.md) · [Bảo mật và quyền riêng tư](SECURITY.md)

## Các tính năng chính

- **Khám phá và Bản đồ:** tìm kèo và sân chơi trên cùng một ô tìm kiếm gom nhóm (môn, khu vực, sân, kèo). Lọc kèo theo thời gian thực theo múi giờ sân, trình độ riêng từng môn và trạng thái hàng chờ. Chế độ chọn vùng hành chính theo polygon hoặc bán kính `1 / 3 / 5 / 10 km` quanh tâm tự chọn; URL ngắn gọn theo điều kiện lọc (`/?tab=venues`, `/?sport=...`, `/?q=...`). Danh sách hoạt động độc lập khi bản đồ gặp lỗi. Trên điện thoại có hộp thoại lọc/bản đồ theo dạng nháp → Áp dụng; trên PC có thanh công cụ ngang và chế độ bản đồ chia đôi cố định.
- **Tổ chức và tham gia 9 môn thể thao:** hỗ trợ bóng đá, cầu lông, pickleball, tennis, bóng rổ, bi-a, chạy bộ, đạp xe và bơi với cấu hình và tiêu chí riêng cho từng môn. Tạo buổi tại sân công cộng trong danh mục, điểm hẹn công cộng hoặc cơ sở chủ buổi tự khai. Hỗ trợ xin/duyệt/rút suất, hàng chờ, suất khách, đăng ký cặp, giới hạn vị trí thi đấu, xoay vòng sân, đổi lịch kèm xác nhận lại, mẫu tạo kèo, bàn giao chủ buổi và sổ chia phí ngoài app.
- **Bạn chơi và Lời rủ:** tìm bạn chơi theo môn, trình độ, lịch rảnh, phong cách chơi và vùng chơi lưu theo ô khoảng 2 km (`/players`). Hỗ trợ ba chế độ hiển thị hồ sơ (ẩn, ẩn danh theo nhóm, hồ sơ công khai có kiểm tra quyền mỗi lượt mở) và Radar Rảnh ngay có thời hạn 20 phút. Lời rủ (`/intents`) hỗ trợ gom người lập buổi chơi, tuyển người chơi đều và tìm đội giao hữu bóng đá.
- **Nhóm, CLB và Đội:** quản lý thành viên, quy tắc lịch định kỳ theo tuần, mở buổi cho khách, RSVP từng buổi, ảnh nhóm, mã gia nhập và lời mời giao hữu giữa các đội (`/groups`).
- **Hộp thư và Nhắn tin:** chat kèo dành riêng cho chủ kèo và người có suất đã xác nhận (`/games/[gameId]/chat`); chat riêng cho phép gửi một lời mở đầu từ trang kèo hoặc kết quả Tìm bạn, chỉ mở trao đổi hai chiều khi người nhận chấp nhận (`/players/chat/[id]`). Hộp thư (`/notifications`) và hoạt động (`/my-games`) hỗ trợ cập nhật Live theo quyền hiện tại.
- **Tài khoản, Trải nghiệm cá nhân và Góp ý:** đăng ký/đăng nhập email + mật khẩu kèm OTP xác minh, thiết lập hồ sơ từng bước (`/onboarding`), tùy chỉnh 5 bảng màu giao diện, chế độ Sáng/Tối, linh vật Pino, gợi ý cá nhân hóa, điểm danh hai chiều, hộp góp ý có đính kèm ảnh (`/feedback`) và khu vực kiểm duyệt/quản trị (`/moderation`, `/admin`).

## Công nghệ và cấu trúc mã nguồn

- **Web:** Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Zod 4; quản lý qua pnpm workspace tại `apps/web`.
- **Runtime:** Cloudflare Workers qua OpenNext và Hyperdrive kết nối PostgreSQL bằng vai trò chỉ đọc (`sportmap_web_read`).
- **Backend:** Supabase PostgreSQL/PostGIS, Supabase Auth (email/mật khẩu và OTP xác minh/khôi phục), Storage riêng tư, 5 Edge Functions xử lý ảnh và Cron xử lý tác vụ định kỳ. Thao tác ghi đi qua RPC xác thực với RLS và quyền tối thiểu.
- **Bản đồ:** MapLibre GL mặc định (nền vector OpenFreeMap) và adapter Leaflet (raster tile tùy chọn). Tìm địa điểm mặc định dùng danh mục SportMap; geocoder Nominatim tự vận hành là tùy chọn theo cấu hình.

Các thư mục chính:

- `apps/web/src/app`: route giao diện và API route handlers Next.js.
- `apps/web/src/modules`: logic nghiệp vụ theo miền (`admin`, `auth`, `chat`, `feedback`, `games`, `groups`, `live`, `map`, `matching`, `media`, `notifications`, `onboarding`, `players`, `preferences`, `recommendations`, `trust`, `ui`).
- `apps/web/src/config` và `apps/web/src/i18n`: cờ tính năng, truy vấn cấu hình quốc gia, dữ liệu 9 môn và chuỗi dịch.
- `apps/web/tests`: bộ test unit/DB (PGlite/PostGIS), HTTP Auth và QA có cơ chế ownership/cleanup (`tests/qa`).
- `supabase/migrations`, `supabase/rollback`, `supabase/functions`: schema/RPC/RLS, rollback và Edge Functions xử lý ảnh.
- `deploy/cloudflare`: runbook, SQL kiểm tra quyền và hướng dẫn triển khai Cloudflare Workers.
- `docs`: tài liệu kiểm thử và hướng dẫn vận hành kỹ thuật.

## Chạy nhanh với dữ liệu mẫu

Yêu cầu **Node.js >= 22.13.0** và **pnpm 11.25.0** theo `packageManager` trong [package.json](package.json).

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Mở [http://localhost:3000](http://localhost:3000). Khi chưa cấu hình `.env.local`, ứng dụng mặc định dùng `DISCOVERY_SOURCE=sample` và tắt Auth để xem Khám phá với dữ liệu minh họa mà không cần cơ sở dữ liệu. Tham khảo đầy đủ biến môi trường tại [apps/web/.env.example](apps/web/.env.example).

## Chạy local với Auth và PostgreSQL/PostGIS

Dùng Docker và Supabase CLI v3 để khởi tạo stack phát triển riêng trên loopback (trên Windows có thể chạy Docker/Supabase trong Ubuntu WSL):

```sh
docker network inspect sportmap_local >/dev/null 2>&1 || docker network create -o com.docker.network.bridge.host_binding_ipv4=127.0.0.1 sportmap_local
supabase start --network-id sportmap_local -x realtime,storage-api,imgproxy,studio,edge-runtime,logflare,vector,supavisor
mkdir -p .local
umask 077
supabase status -o env > .local/supabase.env
```

Stack mới tự áp dụng toàn bộ `supabase/migrations` và seed local. Sau đó thiết lập vai trò DB và tài khoản thử nghiệm trên loopback (cổng DB `54322`):

```sh
node apps/web/scripts/setup-local.mjs .local/supabase.env
pnpm --filter @sportmap/web dev --hostname 127.0.0.1 --port 3100
```

- Script setup chỉ chấp nhận Supabase loopback, tạo login DB chỉ đọc cho web, login job runner, tài khoản demo và ghi `apps/web/.env.local` (nằm ngoài Git).
- Mở `http://127.0.0.1:3100/login`. Nếu tài khoản thử chưa có mật khẩu, chọn **Quên mật khẩu**, lấy mã tại Mailpit (`http://127.0.0.1:54324/`), đặt mật khẩu rồi đăng nhập.
- Tài khoản thử nghiệm mặc định: `host@sportmap.test`, `player@sportmap.test`, và `ban-choi-1@sportmap.test` đến `ban-choi-3@sportmap.test`.
- Chạy thêm tiến trình nền `node apps/web/scripts/run-jobs.mjs` để xử lý tác vụ định kỳ ở local. Trên Windows có Supabase CLI đặt tại `.local/supabase/supabase`, có thể chạy `powershell -NoProfile -File scripts/start-local.ps1`.
- Khi cần thử tải avatar, gallery, ảnh bìa kèo hoặc ảnh nhóm, bật Storage/Edge Runtime theo [hướng dẫn vòng đời ảnh](docs/product-ux/media-rollout.md).

## Kiểm thử

Chạy từ thư mục gốc repo:

```sh
pnpm test
pnpm typecheck
pnpm build
pnpm test:auth
```

- `pnpm test`: kiểm thử logic ứng dụng và SQL/RPC trên PGlite + PostGIS cô lập.
- `pnpm test:auth`: chạy sau `pnpm build`, kiểm thử Next.js production server với Auth/PostgREST mô phỏng và DB thử nghiệm.

Chạy thêm kiểm thử trình duyệt Playwright trong Linux/WSL:

```sh
pnpm --filter @sportmap/web exec playwright install --with-deps chromium webkit
SPORTMAP_BROWSER_SMOKE=1 SPORTMAP_PAGING_SMOKE=1 pnpm test:auth
```

Xem chi tiết bộ QA, quyền chạy và dọn dữ liệu tại [docs/testing.md](docs/testing.md) và cấu hình CI tại [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Đóng gói và triển khai Cloudflare Workers

Xem quy trình đầy đủ về cấu hình binding, Hyperdrive, kiểm tra quyền và rollback trong [deploy/cloudflare/README.md](deploy/cloudflare/README.md). Nên build Worker trên hệ thống tệp Linux/WSL để tránh lỗi symlink/quyền trên Windows:

```sh
pnpm cf:build
pnpm --filter @sportmap/web exec wrangler deploy --config wrangler.pilot.jsonc --keep-vars --dry-run
```

Giữ schema `sportmap` ngoài exposed schemas của Supabase Data API, không dùng khóa `service_role` hoặc quyền DB admin cho web, và không chạy seed local trên môi trường hosted.
