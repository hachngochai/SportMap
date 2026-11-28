# SportMap — Ngữ cảnh repo và bản đồ tính năng

Tài liệu tóm tắt toàn bộ cấu trúc mã nguồn, chức năng hiện có, kiến trúc vận hành và lệnh kiểm thử của repository SportMap (`Datdang06/Sport_Life`). Dùng tài liệu này làm điểm vào khi tiếp tục phát triển.

- [Quy ước repo](AGENTS.md) · [Quy ước Next.js](apps/web/AGENTS.md) · [Prompt mở chat mới](NEXT-CHAT-PROMPT.md)
- [Kế hoạch sản phẩm](SPORTMAP-PLAN.md) · [Kiến trúc hệ thống](ARCHITECTURE.md) · [Bảo mật và quyền riêng tư](SECURITY.md)
- [Hướng dẫn chạy local](README.md) · [Kiểm thử và QA](docs/testing.md) · [Vận hành Cloudflare](deploy/cloudflare/README.md) · [Vòng đời ảnh](docs/product-ux/media-rollout.md)

## Tổng quan sản phẩm

SportMap là ứng dụng web giúp người dùng tại Việt Nam tìm kèo thể thao còn chỗ, tra cứu sân công cộng, tìm bạn chơi theo khu vực và tổ chức buổi chơi định kỳ. Giao diện được tối ưu đáp ứng cho cả **điện thoại (mobile-first)** và **máy tính (PC desktop)**.

- **9 môn thể thao:** bóng đá (`football`), cầu lông (`badminton`), pickleball (`pickleball`), tennis (`tennis`), bóng rổ (`basketball`), bi-a (`billiards`), chạy bộ (`running`), đạp xe (`cycling`) và bơi (`swimming`).
- **Trải nghiệm mobile (`< 1024px`):** thanh điều hướng 4 mục ở đáy (`Khám phá`, `Bạn chơi`, `Hoạt động`, `Hộp thư`), nút bật Bản đồ cạnh bộ lọc và chuyển sang nút nổi dưới linh vật Pino khi cuộn, hộp thoại bộ lọc/bản đồ theo mô hình nháp → Áp dụng.
- **Trải nghiệm PC (`>= 1024px`):** thanh đầu trang cố định (tối đa `1280px`), thanh điều khiển Khám phá tách hàng gọn với dải chọn môn tự xuống dòng (không thanh cuộn ngang), nút bật Bản đồ ngay trên thanh công cụ mở bố cục chia đôi cố định (`split-view`), lưới thẻ 2–3 cột (`md:grid-cols-2 xl:grid-cols-3`), thẻ đăng nhập căn giữa và lưới 2 cột cho Cài đặt, Hoạt động, Hộp thư, Lời rủ và Nhóm.
- **URL ngắn, ổn định:** Khám phá dùng đường dẫn gọn (`/`, `/?tab=venues`, `/?sport=<id>`, `/?view=all`, `/?q=<từ-khóa>`); Bạn chơi dùng `/players?sport=<id>&...`; chỉ dùng tham số nén (`?filters=` / `?search=`) khi có bộ lọc phức tạp theo vùng/bán kính/chuyên môn. Chuyển tab trong cùng trang không sinh hash thừa ở cuối URL.

## Bản đồ tính năng theo module và route

### 1. Khám phá và Bản đồ (`/` · `apps/web/src/modules/map`)

- **Hai tab nội dung:** Kèo (`games`) và Sân chơi (`venues`). Tab Sân chơi độc lập với bộ lọc ngày và trình độ kèo.
- **Một ô tìm kiếm gom nhóm:** gợi ý môn, khu vực hành chính, sân và kèo (`POST /api/discovery/suggestions`) áp điều kiện trước `LIMIT`, không tự động gọi geocoder ngoài theo từng ký tự.
- **Ba chế độ vùng tìm:** phạm vi toàn quốc gia, vùng hành chính theo polygon (`GET /api/discovery/regions`), hoặc bán kính `1 / 3 / 5 / 10 km` quanh tâm tự chọn (`POST /api/discovery/games`, `POST /api/discovery/venues`).
- **Bản đồ và danh sách độc lập lỗi:** hỗ trợ hai provider qua `IMapProvider` — MapLibre GL (mặc định, nền vector OpenFreeMap) và Leaflet (raster tile qua cấu hình). Danh sách vẫn hoạt động đầy đủ khi bản đồ lỗi tải tile.
- **Phân trang và lọc:** phân trang keyset tối đa 50 mục/trang (con trỏ 10 phút), bộ lọc theo giờ địa phương của sân (chân trời 30 ngày), trình độ/tiêu chí riêng từng môn và lọc kèo chỉ còn hàng chờ.
- **Vị trí thiết bị (GPS):** chỉ giữ tạm trong trình duyệt để chủ thiết bị tự xem marker và vòng sai số; chỉ nút **Tìm quanh đây** mới làm thô tọa độ (`0.01°`) để tạo tâm tìm kiếm khi người dùng bấm Áp dụng.

### 2. Tổ chức kèo và nghiệp vụ 9 môn (`/games/*` · `apps/web/src/modules/games`)

- **Cấu hình theo môn:** danh mục `sportmap.sports` và schema đặc thù từng môn tại `apps/web/src/i18n/sport-domain-vi.json` (được kiểm tương đương giữa TypeScript và PostgreSQL).
- **Địa điểm buổi chơi:** hỗ trợ sân trong danh mục công khai, điểm hẹn công cộng (phù hợp chạy bộ, đạp xe, bơi...) hoặc cơ sở do chủ buổi tự khai báo (có nhãn phân biệt và hàng chờ duyệt nguồn riêng).
- **Quản lý buổi chơi và suất tham gia:**
  - Tạo kèo (`/games/new`), dùng mẫu tạo nhanh (`/games/templates`), chỉnh sửa/đổi lịch (`/games/[gameId]/edit`), ảnh bìa kèo (`/games/[gameId]/cover`), bàn giao chủ buổi (`/games/[gameId]/handover`).
  - Xin suất (`/games/[gameId]/join`), duyệt/từ chối/rút suất, hàng chờ tự động mời lượt và xem vị trí hàng chờ của chính mình, xác nhận lại khi đổi giờ/sân, đăng ký cặp và quản lý suất khách (`/games/[gameId]/guest`, `/games/[gameId]/guests`).
  - Nghiệp vụ chuyên biệt: đội hình & giới hạn vị trí bóng đá (`/games/[gameId]/lineup`, `/games/[gameId]/result`), xoay vòng sân/cặp (`/games/[gameId]/court-turns`), sổ chia phí ghi nhận khoản chia ngoài app (`/games/[gameId]/expenses`), hướng dẫn bơi (`/swimming/guide`), tệp lịch `.ics`.
- **Danh mục sân và độ phủ:** xem độ phủ vùng/sân (`/catalog-coverage`) và đề xuất sân công cộng (`/venues/propose`).

### 3. Bạn chơi, Lời rủ và Nhóm (`/players`, `/intents`, `/groups` · `modules/players`, `modules/matching`, `modules/groups`)

- **Tìm bạn chơi (`/players`):** lọc theo môn, trình độ, lịch rảnh, phong cách chơi và vùng chơi bền vững lưu theo mã ô `v1` cố định (`0.02°`, khoảng 2 km).
- **Ba chế độ hiển thị hồ sơ:** ẩn (`hidden`, mặc định), ẩn danh theo vùng (`area`, áp ngưỡng nhóm tối thiểu 3 hồ sơ/ô và mã mời dùng một lần hết hạn sau 20 giây) và hiển thị hồ sơ công khai cho thành viên (`profile`, xem tại `/players/[profileId]` với kiểm tra quyền và chặn tại thời điểm mở).
- **Radar Rảnh ngay:** bật chủ động với TTL 20 phút, tự tắt khi đổi ô/ẩn hồ sơ/bỏ môn, chỉ trả tín hiệu khi đạt ngưỡng nhóm (không lộ danh tính, tọa độ hay số đếm).
- **Lời rủ (`/intents`):** hỗ trợ ba loại tách biệt — rủ lập một buổi chơi (có thể liên kết chuyển sang `Game`), tin tuyển người chơi thường xuyên và tin tìm đội giao hữu bóng đá.
- **Nhóm, CLB và Đội (`/groups`, `/groups/[groupId]`):** quy tắc lịch hằng tuần theo múi giờ sân, mở riêng buổi cho khách (`/groups/new-meeting`), quản lý suất thành viên (`RSVP`), ảnh nhóm, mã gia nhập và mã giao hữu riêng, lời mời giao hữu giữa hai đội (`/groups/[groupId]/matches/new`, `/groups/matches/[inviteId]`).

### 4. Hoạt động, Hộp thư và Nhắn tin (`/my-games`, `/notifications`, `/games/[gameId]/chat`, `/players/chat/[id]` · `modules/chat`, `modules/notifications`, `modules/live`)

- **Hoạt động (`/my-games`):** gom toàn bộ trạng thái suất của người dùng (đang chờ duyệt, đã xác nhận, hàng chờ/đề nghị suất, cần xác nhận lại, kèo đang tổ chức).
- **Hộp thư (`/notifications`):** hiển thị thông báo kèo/hệ thống, lời nhắn chờ và danh sách hội thoại đang hoạt động.
- **Chat kèo (`/games/[gameId]/chat`):** chỉ dành cho chủ kèo và thành viên có suất `confirmed`; tự đóng quyền đọc/gửi khi rút suất, cần xác nhận lại hoặc hủy kèo.
- **Chat riêng (`/players/chat/[id]`, `/games/[gameId]/contact`):** cho phép gửi một lời mở đầu từ kết quả Tìm bạn hoặc liên hệ chủ kèo; người nhận đồng ý mới mở trao đổi hai chiều, hoặc từ chối/chặn/báo cáo.
- **Cập nhật Live (`POST /api/live`):** hỗ trợ chế độ cập nhật định kỳ chia sẻ giữa nhiều tab trình duyệt qua `BroadcastChannel` + Web Locks (tối ưu giới hạn CPU ngắn của Cloudflare Workers) và chế độ stream theo cấu hình.

### 5. Tài khoản, Trải nghiệm cá nhân, Gợi ý và Góp ý (`/account`, `/settings`, `/onboarding`, `/feedback` · `modules/auth`, `modules/onboarding`, `modules/preferences`, `modules/recommendations`, `modules/feedback`)

- **Xác thực:** đăng ký bằng email/mật khẩu kèm mã xác minh 6 số (`/register`), đăng nhập (`/login`), khôi phục mật khẩu bằng OTP recovery (`/forgot-password`), trang trạng thái hạn chế (`/account/restricted`) và tự xóa tài khoản xác minh OTP mới (`/account/delete`).
- **Onboarding (`/onboarding`):** hướng dẫn thiết lập hồ sơ ban đầu từng bước, giữ bản nháp, có thể bỏ qua và quay lại đúng đích nội bộ.
- **Hồ sơ cá nhân (`/account`, `/account/edit`, `/account/pickleball-rating`):** quản lý thông tin cá nhân, môn chơi, đánh giá trình độ theo môn, lịch rảnh hằng tuần, vùng chơi, avatar và thư viện tối đa 3 ảnh (`/players/profile` tự chuyển hướng tương thích).
- **Cài đặt và diện mạo (`/settings`):** 5 bảng màu semantic (`emerald`, `forest`, `ocean`, `ivory`, `mint`), chế độ Sáng/Tối/Theo hệ thống, tùy chọn giảm chuyển động, ẩn/hiện linh vật Pino (`modules/ui/companion.tsx`), bật/tắt hoặc chọn mục tiêu gợi ý, quản lý thông báo web và tùy chọn nhận email.
- **Gợi ý cá nhân hóa (`POST /api/discovery/recommendations`):** gợi ý dựa trên môn, vùng và dữ liệu thật của hồ sơ kèm lý do rõ ràng; luôn ưu tiên bộ lọc người dùng chủ động chọn.
- **Hộp góp ý (`/feedback`, `POST /api/feedback`):** khách và thành viên gửi góp ý kèm tùy chọn đính kèm ảnh; thành viên theo dõi phản hồi ngay tại `/feedback`.

### 6. Uy tín, Kiểm duyệt và Quản trị (`/moderation`, `/admin/*` · `modules/trust`, `modules/admin`)

- **Điểm danh và uy tín (`/games/[gameId]/attendance`):** xác nhận tham dự hai chiều giữa chủ kèo và người chơi trong 7 ngày, hỗ trợ giải trình tranh chấp, thống kê ẩn danh vẫn giữ nguyên khi tài khoản chủ kèo bị xóa.
- **Kiểm duyệt (`/moderation`):** quyền kiểm duyệt theo quốc gia lưu riêng trong DB; xử lý báo cáo kèo, hồ sơ, tin nhắn, ảnh bìa kèo và ảnh nhóm với bằng chứng chụp phía máy chủ.
- **Quản trị nền tảng (`/admin`, `/admin/venues`, `/admin/operations`, `/admin/feedback`):** quản trị tài khoản/hạn chế, cấp quyền kiểm duyệt, duyệt đề xuất và nguồn sân công cộng, vận hành hệ thống và xử lý hộp góp ý.

## Phạm vi nghiệp vụ có chủ đích

- **Sổ chia phí:** chỉ ghi nhận khoản chia và đối chiếu thanh toán ngoài app; không xử lý thu tiền hay giữ cọc trong hệ thống.
- **Danh mục sân:** phục vụ tra cứu và đề xuất địa điểm; không có luồng đặt sân/thanh toán trực tiếp.
- **Môn bơi:** bơi bể hỗ trợ đầy đủ luồng tạo/tham gia; bơi nước mở ở phạm vi thông tin/lời rủ kèm hướng dẫn an toàn (`/swimming/guide`).
- **Thông báo ngoài web:** hộp thư trong web là kênh mặc định; gửi email buổi chơi kiểm soát qua cờ và relay cấu hình riêng; Web Push chưa triển khai.

## Công nghệ và tối ưu vận hành

- **Ứng dụng web:** Next.js App Router 16.4.5, React 19, TypeScript 5.9, Tailwind CSS v4, Zod 4, Drizzle ORM + `postgres`, MapLibre GL, Leaflet, Lucide, phông chữ Be Vietnam Pro.
- **Hạ tầng đích:** Cloudflare Workers (đóng gói qua `@opennextjs/cloudflare`), Cloudflare Hyperdrive kết nối Supabase PostgreSQL/PostGIS bằng vai trò chỉ đọc `sportmap_web_read`, Supabase Auth, Supabase Storage riêng tư, 5 Edge Functions xử lý ảnh (`sportmap-avatar`, `sportmap-finder-avatar`, `sportmap-profile-gallery`, `sportmap-game-cover`, `sportmap-group-photo`) và Supabase Cron.
- **Tối ưu hiệu năng và giới hạn Workers:**
  - `readCountryConfig()` (`apps/web/src/config/country-flags.ts`) dùng `React.cache()` gom toàn bộ cờ quốc gia và capability vào một truy vấn SQL duy nhất mỗi request.
  - Kết nối DB trên Cloudflare (`apps/web/src/db/client.ts`) dùng `max: 1` theo từng invocation qua Hyperdrive và đóng socket bằng `after()`.
  - Kiểm tra phiên (`getSessionAccess()`) và các lượt đọc độc lập chạy song song; dữ liệu riêng tư chỉ đọc sau khi vượt qua kiểm tra quyền.
  - Trang `/` dùng `<Suspense>` streaming skeleton và các tab đăng nhập có `loading.tsx`; `experimental.staleTimes.dynamic = 30` (bỏ cache router trên tuyến nhạy cảm như hồ sơ bạn chơi, chat và góp ý).
  - `/api/discovery/suggestions` và `/api/discovery/regions` gom truy vấn SQL thành một lượt đọc; không bật prefetch tự động trên liên kết danh sách/riêng tư.

## Cấu trúc thư mục chính

- `apps/web/src/app`: route App Router và API route handlers.
- `apps/web/src/modules`: mã nghiệp vụ tách theo miền (`admin`, `auth`, `chat`, `feedback`, `games`, `groups`, `live`, `map`, `matching`, `media`, `notifications`, `onboarding`, `players`, `preferences`, `recommendations`, `trust`, `ui`).
- `apps/web/src/config`: cờ tính năng, truy vấn cấu hình quốc gia và tham số runtime.
- `apps/web/src/i18n`: chuỗi giao diện tiếng Việt/Anh và cấu hình 9 môn (`sport-domain-vi.json`, `session-presets-vi.json`).
- `apps/web/src/db`: kết nối PostgreSQL/Hyperdrive phía máy chủ.
- `apps/web/tests`: bài test unit/DB (PGlite + PostGIS), HTTP Auth và bộ QA có dọn dữ liệu (`tests/qa`).
- `supabase/migrations`, `supabase/rollback`, `supabase/functions`: lược đồ DB, RPC, chính sách RLS, kịch bản hoàn tác và 5 Edge Functions xử lý ảnh.
- `deploy/cloudflare`: runbook vận hành, SQL kiểm tra quyền và cấu hình triển khai Worker.

## Lệnh phát triển, kiểm thử và đóng gói

Yêu cầu **Node.js >= 22.13.0** và **pnpm 11.25.0** ở thư mục gốc repo.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Bộ kiểm tra trước khi chốt thay đổi:

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm test:auth
```

Đóng gói và kiểm thử cấu hình Cloudflare Workers (nên chạy trên hệ thống tệp Linux/WSL):

```sh
pnpm cf:build
pnpm cf:dry-run
pnpm check:pilot:web
pnpm check:pilot:jobs
```
