# Kiến trúc SportMap

Tài liệu mô tả ranh giới hệ thống, mô hình quyền, luồng dữ liệu và thiết kế kỹ thuật hiện hành của SportMap. Danh mục tình huống sử dụng nằm tại [SPORTMAP-PLAN.md](SPORTMAP-PLAN.md) và quy tắc bảo mật nằm tại [SECURITY.md](SECURITY.md).

## 1. Ranh giới hệ thống và cấu trúc module

- **`apps/web/src/app`**: sở hữu Next.js App Router, layout responsive (mobile-first và PC desktop) và API route handlers. Route xác thực phiên, chuẩn hóa tham số và chuyển xử lý vào các service nghiệp vụ.
- **`apps/web/src/modules`**: phân tách nghiệp vụ theo miền độc lập:
  - `auth`: phiên đăng nhập Supabase Auth, kiểm quyền truy cập tài khoản, khôi phục mật khẩu và xóa tài khoản.
  - `map`: tìm kiếm kèo/sân, gợi ý combobox, vùng hành chính, hợp đồng URL ngắn gọn, `IMapProvider` và `IGeocoder`.
  - `games`: tạo/sửa/đổi lịch kèo, suất tham gia, hàng chờ, cặp, suất khách, vị trí thi đấu, xoay vòng sân, mẫu kèo, bàn giao, sổ chia phí ngoài app và đề xuất sân.
  - `players`: hồ sơ thể thao theo môn, ô vùng chơi (`play_cell`), tìm bạn chơi, hồ sơ công khai có kiểm quyền và Radar Rảnh ngay.
  - `matching`: lời rủ một buổi, tin tuyển người chơi đều, tin tìm đội giao hữu và chuyển lời rủ sang `Game`.
  - `groups`: nhóm định kỳ, CLB, đội, quy tắc lịch tuần, RSVP và lời mời giao hữu giữa hai đội.
  - `chat`: tin nhắn kèo và yêu cầu nhắn riêng/hội thoại hai chiều.
  - `notifications` & `live`: hộp thông báo trong web, job nhắc lịch, tùy chọn email và kênh cập nhật Live định kỳ/stream.
  - `onboarding`, `preferences`, `recommendations`, `feedback`: thiết lập ban đầu, bảng màu/linh vật, gợi ý cá nhân hóa và hộp góp ý.
  - `trust`, `media`, `admin`, `ui`: điểm danh hai chiều, báo cáo an toàn, kiểm duyệt theo quốc gia, vòng đời ảnh, quản trị nền tảng và thành phần giao diện dùng chung.
- **`apps/web/src/config` & `apps/web/src/i18n`**: cờ tính năng theo quốc gia/môi trường, dữ liệu 9 môn thể thao (`sport-domain-vi.json`, `session-presets-vi.json`) và toàn bộ chuỗi hiển thị tiếng Việt/Anh.
- **`apps/web/src/db/client.ts`**: chỉ import phía máy chủ (`server-only`). Trên Cloudflare Workers, mỗi request dùng một kết nối Drizzle/Postgres.js (`max: 1`) gắn Hyperdrive và tự đóng trong `after()`. Trên local Node, dùng `DATABASE_URL` với vai trò chỉ đọc.
- **`supabase/migrations` & `supabase/functions`**: quản lý lược đồ PostgreSQL/PostGIS, RLS, RPC xác thực và 5 Edge Functions xử lý ảnh trên bucket riêng tư.
- **Sự kiện và giao dịch (`sportmap.game_events`)**: thay đổi suất và lịch kèo được ghi trong cùng giao dịch với cập nhật dữ liệu chính; giao dịch giữ suất chịu trách nhiệm kiểm soát sức chứa, phiên bản (`revision`) và khóa chống gửi trùng (`request_id`).

## 2. Đối tượng sử dụng và phân quyền

- **Khách:** xem Khám phá (kèo công khai, sân công cộng), chi tiết kèo công khai, độ phủ danh mục, hướng dẫn bơi và gửi góp ý. Cần đăng nhập khi tạo kèo, xin suất, tìm bạn hoặc nhắn tin.
- **Tài khoản thành viên:** xác thực qua Supabase Auth bằng email/mật khẩu; đăng ký tại `/register` bắt buộc xác minh email bằng mã OTP 6 số. `/forgot-password` dùng OTP recovery trong phiên bộ nhớ chỉ tồn tại một request phía máy chủ (không cấp cookie trình duyệt). Tự xóa tài khoản tại `/account/delete` yêu cầu OTP mới.
- **Hồ sơ thể thao (`PlayerProfile`):** tách riêng khỏi tài khoản xác thực, có chế độ hiển thị riêng (`hidden`, `area`, `profile`). Chủ tài khoản xem tại `/account` và chỉnh sửa tại `/account/edit` (`/players/profile` chuyển hướng tương thích).
- **Chủ kèo (`host_user_id`):** phạm vi quyền gắn với từng `Game` (duyệt/từ chối suất, đổi lịch, hủy kèo, bàn giao, quản lý ảnh bìa/đội hình/suất khách/sổ phí). Cùng một tài khoản vẫn có thể tham gia làm người chơi ở các kèo khác.
- **Nhóm, CLB và Đội:** tách biệt quyền chủ nhóm/chủ đội (duyệt thành viên, quản lý mã gia nhập/mã giao hữu, gửi/trả lời lời mời giao hữu, ủy quyền điều phối lịch) khỏi quyền chủ kèo đơn lẻ.
- **Kiểm duyệt viên (`/moderation`):** lưu quyền riêng trong DB theo phạm vi quốc gia, tách biệt hoàn toàn với hồ sơ người chơi và quyền chủ kèo.
- **Quản trị nền tảng (`/admin`):** lưu quyền riêng trong DB (không đọc từ user metadata). Quản lý tổng quan, tài khoản/hạn chế, phân quyền kiểm duyệt, kèo, nguồn sân, vận hành và góp ý; mọi thao tác lưu nhật ký audit kèm lý do. Tài khoản web không nắm khóa Supabase hay Cloudflare.

## 3. Khám phá, Bản đồ, URL và Hiệu năng

- **Một combobox gợi ý gom nhóm:** `POST /api/discovery/suggestions` gợi ý theo nhóm (môn, khu vực hành chính, sân, kèo) với truy vấn SQL gom gọn chạy trước `LIMIT`, không gọi geocoder ngoài khi người dùng gõ. Chỉ thao tác chọn rõ ràng mới chuyển từ khóa sang thực thể môn/vùng/sân và hiển thị chip riêng.
- **Hợp đồng vùng tìm (`SearchArea`):** phân biệt rõ ba chế độ: toàn quốc gia (không giới hạn), vùng hành chính theo `region ID + version` (polygon lưu phía máy chủ, tra cứu qua `GET /api/discovery/regions`), và bán kính `1 / 3 / 5 / 10 km` quanh tâm tự chọn. Tìm theo từ khóa và theo mã sân hoạt động độc lập. Tab Sân chơi (`POST /api/discovery/venues`) độc lập với bộ lọc ngày và trình độ kèo, không yêu cầu sân đang có kèo mới hiển thị.
- **Phân trang keyset:** `POST /api/discovery/games` và `POST /api/discovery/venues` trả tối đa 50 kết quả/trang bằng con trỏ gắn với nguồn, vùng, bộ lọc và thứ tự sắp xếp (hạn 10 phút). Bộ lọc thời gian kèo dùng múi giờ địa phương của sân theo khoảng `[start, end)` với chân trời 30 ngày.
- **URL ngắn và điều hướng ổn định:**
  - `canonicalDiscoveryUrl()` và `readDiscoveryUrl()` sinh và đọc URL ngắn gọn (`/`, `/?tab=venues`, `/?sport=<id>`, `/?view=all`, `/?q=<từ-khóa>`, `/players?sport=<id>&...`), chỉ dùng tham số nén `?filters=` / `?search=` cho tổ hợp vùng/bán kính/tiêu chí phức tạp và giữ tương thích ngược với URL cũ.
  - Chuyển tab nội bộ (`SectionTabs`) không gắn `#hash` thừa vào URL nhưng vẫn tôn trọng deep link có chủ đích. Thanh điều hướng chính xếp hàng chuyển tuyến tuần tự để tránh chồng lấn request.
- **Nhà cung cấp bản đồ và địa điểm:**
  - `IMapProvider` đọc `MAP_PROVIDER` tại thời điểm build/khởi động: `maplibre` (mặc định, nền vector OpenFreeMap) hoặc `leaflet` (yêu cầu `NEXT_PUBLIC_MAP_TILE_URL` hợp lệ). Giá trị không hợp lệ bị từ chối rõ ràng, không tự động fallback âm thầm. Hai provider dùng chung cơ chế gom cụm marker, vẽ polygon ô/vùng và marker vị trí thiết bị.
  - `IGeocoder` mặc định dùng `catalog` nội bộ; `nominatim` tự vận hành là tùy chọn qua cấu hình cho thao tác tìm địa điểm có chủ đích, không reverse-geocode GPS.
  - Trên mobile, bản đồ mở qua hộp thoại áp dụng/nháp (giữ một map instance qua breakpoint) và có nút mở nổi dưới linh vật Pino; trên desktop, nút bật bản đồ nằm ngay trong thanh công cụ Khám phá để mở bố cục chia đôi cố định cạnh lưới thẻ. Danh sách luôn hoạt động độc lập khi bản đồ lỗi tải tile.
  - Marker vị trí thiết bị và vòng sai số chỉ tồn tại tạm trong client; nút **Tìm quanh đây** làm thô tâm (`0.01°`) trước khi áp dụng tìm kiếm.
- **Tối ưu hiệu năng và Cloudflare Workers:**
  - `readCountryConfig()` (`apps/web/src/config/country-flags.ts`) dùng `React.cache()` gom toàn bộ cờ quốc gia và bảng capability vào **một truy vấn SQL duy nhất** mỗi request.
  - `getSessionAccess()` chạy xác thực người dùng và kiểm tra quyền tài khoản song song; các truy vấn dữ liệu độc lập trên từng trang chạy song song; dữ liệu riêng tư không bao giờ chạy trước bước kiểm tra quyền truy cập.
  - Chi tiết kèo tách dữ liệu công khai và context RPC theo phiên hiện tại; link/avatar chủ kèo chỉ trả khi thỏa quyền hiện thời.
  - Trang `/` dùng `<Suspense>` streaming skeleton và các trang đăng nhập dùng `loading.tsx`. `next.config.ts` cấu hình `experimental.staleTimes.dynamic = 30` (riêng các tuyến nhạy cảm như `/players/[profileId]`, chat và `/feedback` không dùng router cache động). Không bật prefetch tự động trên liên kết danh sách/riêng tư; chỉ tải bản đồ và bộ chọn theo nhu cầu.

## 4. Chín môn thể thao, buổi chơi và quy trình tham gia

- **Môn thể thao cấu hình từ dữ liệu:** bảng `sportmap.sports` giữ `id`, tên song ngữ, biểu tượng, màu, số người, `skill_levels` và `game_fields`. Để mở thêm môn dùng luồng suất lẻ, thêm bản ghi môn và gắn sân công cộng tương ứng trong `sportmap.venue_sports`.
- **Schema đặc thù 9 môn:** `apps/web/src/i18n/sport-domain-vi.json` định nghĩa hệ trình độ, thể thức, vị trí, nhịp chạy/cự ly và đơn vị cho cả 9 môn; validator TypeScript và PostgreSQL được kiểm tương đương. Hệ trình độ gồm 4 mức tự khai và giữ nguyên dữ liệu cũ (không tự động remap); đánh giá chuyên môn (`assessments`) và lịch rảnh hằng tuần bổ sung theo hướng mở rộng.
- **Địa điểm buổi chơi:** hỗ trợ sân trong danh mục công khai, điểm hẹn công cộng (không yêu cầu sân cố định) và cơ sở do chủ buổi tự khai báo (có nhãn phân biệt và đi vào hàng chờ rà soát nguồn riêng, không tự động xuất bản thành sân danh mục).
- **Quy trình tham gia và tổ chức:**
  - Giao dịch khóa dòng kèo khi xin/duyệt/rút suất, xử lý hàng chờ tự động mời theo thứ tự và hạn xác nhận, tính vị trí hàng chờ theo vị trí thi đấu hoặc cặp.
  - Hỗ trợ đăng ký cặp, suất khách nội bộ (trừ sức chứa nhưng không lưu thông tin cá nhân khách ngoài), giới hạn vị trí bóng đá, chia vòng/sân, mẫu tạo kèo, bàn giao quyền chủ buổi, lịch sử đổi lịch kèm trạng thái `needs_reconfirmation` và sổ chia phí ngoài app.

## 5. Bạn chơi, Vùng chơi, Radar, Lời rủ và Nhóm

- **Ô vùng chơi (`play_cell`):** `modules/players/play-area.ts` dùng lưới `v1` cố định 50 ô/độ (`0.02°`, khoảng 2 km tại Việt Nam) với gốc `(-180, -85)`. Hồ sơ chỉ lưu mã ô người dùng tự chọn trên `PlayAreaPicker` (từ danh mục công cộng hoặc bản đồ có xem trước polygon), không lưu điểm bấm hay GPS.
- **Tìm bạn chơi (`/players`):** hỗ trợ cả giao polygon vùng hành chính (theo tâm ô vùng chơi) lẫn giao vòng bán kính tìm kiếm đã làm thô, kết hợp matcher tiêu chí thưa theo môn/lịch/phong cách.
  - Hồ sơ công khai (`profile`) dùng RPC projection riêng kiểm tra quyền và trạng thái chặn trên mỗi lượt mở.
  - Chế độ ẩn danh (`area`) áp dụng ngưỡng nhóm tối thiểu 3 hồ sơ/ô sau lọc và chặn, trả thẻ ẩn danh với mã mời một lần hết hạn sau 20 giây.
  - Phân nhóm phụ của môn bi-a thực hiện trên trình duyệt từ tập thẻ công khai đã được DB cấp quyền.
- **Radar Rảnh ngay (`sportmap.ready_radar`):** giữ tối đa một trạng thái hoạt động/chờ hết hạn theo tài khoản với TTL 20 phút, lấy vùng từ ô hồ sơ tại thời điểm bật. Trigger tự tắt radar khi đổi ô, đổi quyền hiển thị hoặc bỏ môn. Khi đủ ngưỡng nhóm, giao diện dẫn người chơi đến luồng Lời rủ (không tự mở chat hay giữ suất).
- **Lời rủ (`modules/matching`):** phân biệt 3 loại cố định từ lúc tạo đến truy vấn và ràng buộc DB:
  - Lời rủ một buổi: cho phép chủ lời rủ liên kết sang `Game` cùng môn tại sân công cộng; người quan tâm nhận thông báo và chủ động xin suất (quan tâm và `Participation` tách riêng).
  - Tin tuyển người chơi đều: ghi nhận lượt quan tâm làm tín hiệu nhu cầu, không tạo thành viên hay chat tự động.
  - Tin tìm đội giao hữu: dành cho bóng đá, cho phép chủ tin tạo đội cùng môn/khu vực từ tin còn mở.
- **Nhóm, CLB và Đội (`modules/groups`):** `sport_groups` lưu hồ sơ nhóm và quy tắc lịch tuần theo múi giờ sân; chủ nhóm/điều phối viên tạo tối đa 4 buổi tương lai mỗi lượt với khóa duy nhất theo `(group, ngày địa phương)` (buổi đã hủy giữ ngày để không bị sinh đè). `sport_group_rsvps` khóa dòng nhóm để giữ và giải phóng suất khi thành viên rời nhóm. `sport_team_invites` quản lý lời mời và xác nhận giao hữu hai chiều giữa hai đội độc lập với `participations`. Mã gia nhập nhóm và mã giao hữu tách riêng và có thể đổi lại.

## 6. Nhắn tin, Thông báo, Live, Cá nhân hóa và Uy tín

- **Chat (`modules/chat`):** dùng chung bộ soạn tin và kiểm tra cờ quốc gia ở DB, nhưng tách biệt quy tắc quyền:
  - `/games/[gameId]/chat`: chỉ chủ kèo và thành viên `confirmed` trong thời hạn hợp lệ.
  - `/players/chat/[id]` và `/games/[gameId]/contact`: dùng chung quan hệ `player_invites` (một cặp tài khoản có duy nhất một quan hệ mời/hội thoại/chặn); hỗ trợ gửi một lời mở đầu trước khi người nhận đồng ý mở chat hai chiều. Tìm bạn xác lập quan hệ mời ngay khi bấm Nhắn tin trong lúc grant còn hạn.
- **Thông báo (`modules/notifications`):** tạo từ trigger DB và job runner định kỳ (nhắc trước buổi chơi, cập nhật suất, lời rủ chốt kèo, kết quả kiểm duyệt); tôn trọng cài đặt tắt/bật của người dùng và dọn nhắc lịch cũ khi đổi lịch hoặc hủy. Hàng chờ email buổi chơi hỗ trợ thử lại và chống gửi trùng khi relay được cấu hình.
- **Cập nhật Live (`modules/live`):** `POST /api/live` trả snapshot trạng thái Hộp thư/hoạt động theo phiên hiện tại; trình duyệt đồng bộ giữa nhiều tab qua `BroadcastChannel` + Web Locks để giảm tải gọi máy chủ trên Workers Free.
- **Trải nghiệm cá nhân, Gợi ý và Góp ý:**
  - `modules/onboarding`: luồng thiết lập hồ sơ ban đầu giữ nháp, cho bỏ qua và bảo toàn đường dẫn quay lại hợp lệ.
  - `modules/preferences` & `modules/ui/companion.tsx`: 5 bảng màu dùng chung semantic tokens, Sáng/Tối/Theo hệ thống, tùy chọn giảm chuyển động và linh vật Pino (WebP + CSS ngắn, có thể ẩn).
  - `modules/recommendations`: gợi ý dựa trên môn, vùng và hồ sơ có thật kèm giải thích lý do; luôn xếp sau bộ lọc người dùng tự chọn.
  - `modules/feedback`: tiếp nhận góp ý kèm ảnh cho cả khách và thành viên; thành viên theo dõi phản hồi tại `/feedback`, quản trị viên xử lý tại `/admin/feedback`.
- **Uy tín (`modules/trust`):** điểm danh hai chiều giữa chủ kèo và suất `confirmed` sau khi kèo hoàn thành; chỉ tính vào tỷ lệ tham dự khi hai bên thống nhất (trường hợp sai khác được giữ để giải trình). Khóa nhóm chủ kèo ngẫu nhiên giữ tổng hợp ổn định kể cả khi tài khoản chủ kèo bị xóa.

## 7. Pipeline ảnh và Danh mục sân công cộng

- **Xử lý ảnh (`modules/media` & `supabase/functions`):** ảnh đại diện, ảnh đại diện Finder, thư viện hồ sơ (tối đa 3 slot), ảnh bìa kèo và ảnh nhóm dùng chung kiến trúc bucket Storage riêng tư, 5 Supabase Edge Functions và vòng đời `chuẩn bị → kích hoạt → thu hồi → dọn rác`. Next.js chuyển tiếp JWT phiên cùng origin; DB xác minh lại quyền chủ sở hữu, suất tham gia, đồng ý theo phiên bản và trạng thái chặn trên mỗi lượt đọc. Chi tiết xem [docs/product-ux/media-rollout.md](docs/product-ux/media-rollout.md).
- **Danh mục sân công cộng và kiểm duyệt nguồn:** nguồn dữ liệu địa điểm (extract OSM qua chuẩn hóa facility hoặc đề xuất người dùng tại `/venues/propose`) đi vào hàng đợi riêng `venue_import_candidates` với ID nguồn, phiên bản, timestamp và hash nội dung — tách biệt hoàn toàn khỏi hồ sơ người chơi, GPS và radar.
  - Dữ liệu chờ duyệt không bao giờ được đọc trong truy vấn Khám phá hay tự động xuất bản từ geocoder/đề xuất.
  - Quá trình xuất bản đi qua giao dịch duyệt nguồn (`sportmap.review_venue_candidate` với `SECURITY INVOKER` hoặc quy trình quản trị `/admin/venues`), ghi provenance công khai và nhật ký kiểm duyệt trong cùng giao dịch. Nguồn thay đổi tự ẩn sân chờ duyệt lại; sân đang có kèo tương lai chặn thay đổi tọa độ/tên/vùng âm thầm.
