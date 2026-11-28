# Vận hành SportMap trên Cloudflare Workers và Supabase

Production V6 dùng Worker `sportmap` và Supabase riêng. Trang chính mở công khai, đăng ký email bật và preview tắt. Staging V4 và QA V5 đã tạm dừng. [Bàn giao](../../SPORTMAP-HANDOFF.md) · [Biên nhận production V6](../../docs/product-ux/v6-evidence/production/README.md) · [Vận hành V6](../../docs/product-ux/v6-runbook.md)

Các bước khởi tạo bên dưới dành cho một đích mới. Khi cập nhật môi trường có sẵn, dùng cấu hình ngoài Git của đúng Worker và project. Cloudflare chạy Next.js qua OpenNext. Hyperdrive kết nối tài khoản PostgreSQL chỉ đọc. Supabase giữ PostGIS, Auth, ảnh và Cron. [OpenNext](https://opennext.js.org/cloudflare/get-started) · [Giới hạn Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Hạn mức Hyperdrive](https://developers.cloudflare.com/hyperdrive/platform/pricing/)

## Việc bạn làm trong tài khoản của mình

1. **Tạo project Supabase dành riêng cho pilot.** Trong checkout sạch, liên kết đúng project bằng `supabase link --project-ref PROJECT_REF`. Với Supabase CLI v3, kiểm tra `supabase migration list --remote=PROJECT_REF` và `supabase db push --dry-run --skip-vault --remote=PROJECT_REF`. Sau khi xác nhận đúng project cùng danh sách migration, chạy `supabase db push --skip-vault --remote=PROJECT_REF --yes`. Không chạy seed mẫu. Dùng SQL Editor chạy [pilot-catalog.sql](pilot-catalog.sql) để có sân Hoàng Văn Thụ đã duyệt, sau khi kiểm tra lại nguồn. Đây là bootstrap cho project mới; staging hiện có dùng danh mục đã triển khai. Giữ schema `sportmap` ngoài danh sách schema của Data API.
2. **Chuẩn bị Auth cho đích mới.** Đặt Site URL khớp origin chính xác, đóng đăng ký trong lúc thiết lập và tạo tài khoản thử qua Authentication → Users. SportMap dùng email/mật khẩu để đăng nhập và mã số để xác minh đăng ký hoặc khôi phục. Cấu hình SMTP cùng các mẫu xác minh và khôi phục chứa `{{ .Token }}`. Đặt mã 6 chữ số và thời hạn 600 giây. Thử gửi và nhập mã với hộp thư QA được phép rồi đọc lại cấu hình. Khi cập nhật một đích đang chạy, giữ chính sách đăng ký đã được phê duyệt. [Mẫu mã](../../supabase/templates/otp.html) · [SMTP của Supabase](https://supabase.com/docs/guides/auth/auth-smtp)
3. **Tạo tài khoản DB riêng cho Worker.** Dùng psql với tài khoản quản trị của project. Nếu máy bạn chỉ có IPv4, lấy chuỗi **Session pooler** ở Supabase Connect để chạy các lệnh quản trị từ máy đó. Đặt mật khẩu thông qua `\password` để tránh lưu mật khẩu vào lệnh SQL. Chỉ role này được cấu hình trên Hyperdrive.

   ```sql
   create role sportmap_web_read login;
   grant sportmap_discovery_reader to sportmap_web_read;
   alter role sportmap_web_read set default_transaction_read_only = on;
   alter role sportmap_web_read set statement_timeout = '5s';
   ```

   Nếu psql báo lỗi xác minh chứng chỉ, tải CA từ Database Settings của đúng project. Đặt `PGSSLMODE=verify-full` và `PGSSLROOTCERT` tới file CA đó trước khi kết nối. Kiểm tra role đã tồn tại trước khi tạo hoặc đổi quyền. Trong psql chạy `\password sportmap_web_read`. Trên Cloudflare → Hyperdrive tạo cấu hình dùng **Direct connection** của Supabase, host `db.PROJECT_REF.supabase.co`, cổng 5432 và database `postgres`. Nhập username/password của role vừa tạo. Tắt query caching để trạng thái kèo cập nhật ngay. Dùng TLS `verify-full` với CA tải từ Supabase, qua phần cấu hình TLS của Hyperdrive hoặc tạo cấu hình có CA theo hướng dẫn Cloudflare. Lưu ID Hyperdrive. [Kết nối Supabase qua Hyperdrive](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/supabase/) · [TLS cho Hyperdrive](https://developers.cloudflare.com/hyperdrive/configuration/ssl-tls-certificates/)
4. **Bật tác vụ định kỳ trong Supabase.** Kiểm tra `cron.job` trước khi chạy [schedule-jobs.sql](schedule-jobs.sql) trên project pilot. Migration có thể đã tạo `sportmap-waitlist-sweep`, chỉ thêm lịch còn thiếu. Với CLI v3, dùng `supabase db query --remote=PROJECT_REF --file deploy/cloudflare/schedule-jobs.sql --yes` sau khi xác nhận SQL. Trong Cron kiểm tra cả `sportmap-waitlist-sweep` và `sportmap-due-jobs` có lượt thành công. Job mỗi phút gửi nhắc lịch vào hộp thông báo, dọn Radar và quyền mời hết hạn. Sau migration 20261122000500, kiểm tra thêm job sportmap-feedback-limits chạy lúc 03:15 UTC để dọn bộ đếm quá 24 giờ. Nếu chạy rollback của migration đó, gỡ lịch bằng cron.unschedule('sportmap-feedback-limits') trước. Chat và thông báo nghiệp vụ dùng DB hiện có. [Supabase Cron](https://supabase.com/docs/guides/cron)
5. **Đối chiếu chế độ truy cập của đích.** Production V5 dùng `workers_dev: true` và `preview_urls: false`. Khách mở được `/login` và `/register`, trang `/my-games` chuyển về đăng nhập, API riêng tư từ chối khách. Đích QA đang tạm dừng. Khi được phép mở một pilot kín, cấu hình Access theo đúng Worker và tài khoản được phép thử. [Cloudflare Access cho Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)

## Build và phát hành thủ công

Dùng Node 24.22.2 và pnpm 11.25.0 theo phiên bản đã kiểm thử cùng lockfile. Chạy các lệnh sau từ thư mục gốc trên Linux hoặc WSL. Với WSL, đặt bản sao trên filesystem Linux, cài dependency tại đó và dùng cấu hình của đích build.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
pnpm test:auth
pnpm cf:build
pnpm cf:dry-run
```

Để đóng gói trực tiếp trên Windows, dùng bản sao sạch cài dependency kiểu `hoisted` để OpenNext không phải tạo các symlink của layout mặc định. `pnpm cf:build` tự chọn Webpack trên Windows.

```powershell
pnpm install --frozen-lockfile --config.node-linker=hoisted
pnpm cf:build
pnpm cf:dry-run
```

Có thể xem chế độ dữ liệu mẫu trên Workerd local bằng `pnpm --filter @sportmap/web cf:preview --ip 127.0.0.1`. Build Worker đã đóng gói proxy Node của Next.js qua tính năng thử nghiệm của OpenNext. Khi nghiệm thu host, ưu tiên luồng OTP/cookie, CSP và lần tải SSR sau đăng nhập.

Sao chép `apps/web/wrangler.jsonc` thành `apps/web/wrangler.pilot.jsonc` (đã ignore). Giữ rate-limit và ASSETS. Trong bản pilot sửa hoặc thêm các trường sau. Ban đầu để `workers_dev: false`. Dùng `name: "sportmap-staging"` cho staging. Giá trị `APP_ORIGIN` phải khớp URL thực tế `https://sportmap-staging.TEN_TAI_KHOAN.workers.dev`.

```jsonc
"vars": {
  "SPORTMAP_RUNTIME": "cloudflare",
  "SPORTMAP_PILOT": "true",
  "DISCOVERY_SOURCE": "database",
  "DISCOVERY_WAITLIST_ENABLED": "false",
  "SPORTMAP_AVATAR_ENABLED": "false",
  "SPORTMAP_GALLERY_ENABLED": "false",
  "SPORTMAP_GAME_COVER_ENABLED": "false",
  "SPORTMAP_FINDER_AVATAR_ENABLED": "false",
  "DISCOVERY_COUNTRY_CODE": "VN",
  "SPORTMAP_AUTH_ENABLED": "true",
  "APP_ORIGIN": "https://sportmap-staging.TEN_TAI_KHOAN.workers.dev",
  "SUPABASE_URL": "https://PROJECT_REF.supabase.co",
  "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_...",
  "GEOCODER_PROVIDER": "catalog"
},
"hyperdrive": [
  { "binding": "SPORTMAP_DB", "id": "ID_HYPERDRIVE" }
]
```

Ví dụ trên dành cho khởi tạo với các module mở rộng tắt. Với Worker đã chạy, đối chiếu tên đích, origin, URL Supabase, Hyperdrive và từng cờ giữa file ngoài Git và cài đặt live trước deploy. `--keep-vars` giữ các biến trên dashboard theo hành vi Wrangler, nên vẫn cần kiểm cấu hình đích cụ thể.

Publishable key dành cho client. Worker không dùng mật khẩu DB trực tiếp, Supabase service-role key hoặc DB admin. Không đưa biến bí mật vào repo. Đối chiếu đúng chế độ truy cập nêu trên trước khi phát hành.

```sh
pnpm --filter @sportmap/web exec wrangler login
pnpm --filter @sportmap/web exec wrangler deploy --config wrangler.pilot.jsonc --keep-vars --dry-run
pnpm --filter @sportmap/web exec wrangler deploy --config wrangler.pilot.jsonc --keep-vars
```

Chỉ bật `DISCOVERY_WAITLIST_ENABLED` sau khi project đích áp dụng migration `20261109000100_discovery_waitlist.sql` và kiểm tra quyền đọc projection hàng chờ. Tắt flag trước khi rollback Worker. [Checkpoint nâng cấp](../../docs/product-ux/upgrade-checkpoint.md#thứ-tự-phát-hành-thử-kín).

Chỉ bật cờ avatar, gallery, bìa kèo và avatar Tìm bạn sau khi đối chiếu đủ migration và Edge Function ở project đích. Cấu hình runner dọn ảnh bằng token riêng và xác nhận lượt dọn thành công trước khi bật giao diện. [Rollout và tác vụ dọn ảnh](../../docs/product-ux/media-rollout.md#tác-vụ-dọn-ảnh).

Trên production kiểm trang khách, chuyển hướng đăng nhập và build thực tế. Trên QA hosted được phép, dùng tài khoản thử riêng để kiểm gửi mã, cookie Secure, bản đồ, danh sách, duyệt suất, chat, đổi lịch, thông báo và quyền moderator. Đối chiếu kết quả với [ma trận V5](../../docs/product-ux/v5-implementation.md). Theo dõi lỗi 1102 và CPU trên Workers Free. Kiểm hạn mức hiện tại trước khi mở rộng. Email buổi chơi V5 chờ nhà cung cấp, Web Push là hướng bổ sung.

Gateway trả 421 khi host không khớp. Worker còn xử lý trực tiếp, không khởi động Next.js, các lượt `POST /api/live`, `POST /api/discovery/{suggestions,regions,venues,games,places,play-area,recommendations}` và `GET` ảnh riêng tư khi cookie phiên còn hạn (token sắp hết hạn tự rơi về Next.js để làm mới cookie). `/api/discovery/games` chỉ chuyển cho Next.js khi cấu hình `SPORTMAP_PILOT_JOURNEY_KEY`. Các trang SSR `/my-games`, `/account`, `/account/edit` và `/notifications` đọc qua 1 RPC gộp sau migration `20261124000100_free_tier_page_snapshots.sql` (tự dự phòng về chuỗi RPC cũ khi migration chưa đẩy lên DB). Cờ quốc gia, danh mục môn/vùng và `sportmap_v6_capability` (dữ liệu công khai) được nhớ tối đa 30 giây trong isolate của Worker. Trên Workers Free (giới hạn khoảng 10 ms CPU mỗi request) đặt `SPORTMAP_V6_LIVE_TRANSPORT=periodic` (mặc định trong `wrangler.jsonc`); kênh stream trên Worker chỉ giữ kết nối ngắn (10 giây) và trình duyệt tự nối lại. Tìm kiếm và OTP có bộ đếm riêng theo IP tại từng Cloudflare location. Rate limit 429 kèm `Retry-After`. Nếu binding bị thiếu hoặc lỗi, gateway trả 503 và log mã `pilot_config`, `limiter_config` hoặc `limiter_unavailable`. Khi đã deploy, đối chiếu 503 ứng dụng với Hyperdrive Metrics, Supabase Auth/Cron và Worker Logs. Lỗi 1102 và CPU cần xem trên Workers, độc lập với thời gian phản hồi và chờ DB. Giữ query caching của Hyperdrive tắt và xác nhận response có session là `private, no-store`. [Rate limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) · [Workers errors](https://developers.cloudflare.com/workers/observability/errors/)

V5 có trang `/admin/operations` khi capability địa điểm đã bật. So mốc chạy DB job gần nhất với lịch Supabase Cron, số nhóm đến hạn, số đề xuất sân chờ, hàng kiểm duyệt và số email đến hạn/gửi lại/lỗi. Tiến trình gửi email dùng vai trò `sportmap_jobs` riêng. Bật cờ email của quốc gia và tiến trình gửi sau khi relay opt-in, khóa chống gửi trùng và hộp thư QA đã được kiểm.

Để chạy relay trên Cloudflare, dùng Worker riêng theo [`wrangler.session-email.jsonc`](../../apps/web/wrangler.session-email.jsonc). Bản mẫu tắt endpoint công khai, lịch chạy và cờ gửi. Tạo login PostgreSQL chỉ thuộc `sportmap_jobs` và có `statement_timeout` tối đa 15 giây. Tạo Hyperdrive TLS `verify-full` riêng với cache truy vấn tắt rồi gắn vào `SPORTMAP_JOB_DB`. Giữ Hyperdrive đọc của web và Supabase Cron cho tác vụ cơ sở dữ liệu hiện có.

Đặt `APP_ORIGIN`, `SPORTMAP_SESSION_EMAIL_RELAY` và `SPORTMAP_SESSION_EMAIL_FROM` cho đúng môi trường. Truyền `SPORTMAP_SESSION_EMAIL_TOKEN` dưới dạng Worker secret. Dùng `pnpm check:pilot:jobs` trên cùng login, kiểm inbox với endpoint HTTPS giữ `Idempotency-Key` qua retry. Sau khi QA đạt, đặt cron `* * * * *` và bật cờ worker, web cùng `countries.session_email_enabled`. Khi dừng gửi, tắt cờ Worker và lịch, giữ outbox để xử lý các bản ghi tồn theo runbook. Cấu hình Gmail của Supabase Auth phục vụ đăng ký và khôi phục mật khẩu.

Đặt `SPORTMAP_REQUEST_METRICS_ENABLED=true` để Worker xuất sự kiện `sportmap_request` cho nhóm route đã khai báo. Ghi nhận gồm route đã gom nhóm, mã HTTP, thời gian xử lý tới lúc tạo phản hồi và ID phát sinh ở Worker. Client nhận `Server-Timing` và `X-SportMap-Request`. Xem P50/P95 và tỷ lệ 5xx theo cùng route/khoảng thời gian ở Worker Logs. Theo dõi 429 riêng khi đánh giá hạn mức. Số đo server không bao gồm tải về máy, render hoặc thời điểm nội dung dùng được. So cấu hình lưu và lấy mẫu log trên đích QA trước khi dùng số liệu để nghiệm thu.

`pnpm check:pilot:web` và `pnpm check:pilot:jobs` dùng DSN trực tiếp ở cấu hình Node hoặc lab local, có thể thêm `--local`. Để kiểm tra trước một lần bật cờ, nạp cùng các biến cờ dự kiến dùng cho Worker vào tiến trình `check:pilot:web`. Lệnh xác nhận view hàng chờ đọc được bằng đúng login, kiểm tra từng chữ ký RPC và quyền EXECUTE, rồi gửi GET bằng publishable key để xác nhận các Edge Function cần dùng từ chối phiên khách và trả `private, no-store`. Finder cần bật cả quản lý avatar. Giữ token dọn ảnh trong môi trường scheduler và Edge Function. Nghiệm thu Worker thật vẫn cần phiên Auth, Hyperdrive, quyền Auth ứng dụng và lịch dọn chạy thực tế.

Quay về bản Worker trước trong Deployments nếu phát hành lỗi. Kiểm tra tương thích migration trước khi rollback. Muốn đóng pilot thì tắt `workers.dev` và mọi route liên quan. Không tự thay chế độ Access của môi trường trong khi rollback; kiểm tra Auth ứng dụng lại sau rollback.
