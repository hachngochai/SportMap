# AA — kế hoạch triển khai và đối chiếu nghiệm thu

Cập nhật cuối 17/11/2026: đã phát hành AA lên staging theo chỉ thị trực tiếp, sau backup logic riêng, migration, preflight quyền bằng PostgreSQL/TLS thật và dry-run cấu hình pilot. [Báo cáo phát hành và smoke hosted](aa-staging-release-2026-11-17.md) là trạng thái hiện hành; các mốc “chưa phát hành” trong kế hoạch bên dưới giữ làm lịch sử.

Cập nhật 17/11/2026: sau khi hoàn tất các chặng local và đối chiếu lại AA, chủ dự án đã chỉ thị merge toàn bộ vào `staging`. Tag `staging-before-aa-20261117` giữ mốc trước AA; xem trạng thái và cách hoàn tác trong [bàn giao](aa-handoff.md). Phần kế hoạch/phạm vi bên dưới giữ làm lịch sử trước chỉ thị merge. Chưa deploy hoặc migration hosted.

## Mốc và phạm vi

Nhánh local `codex/ux-product-coherence`, tách từ `origin/staging` tại `781e04545a321496d1fb80bb6d7e5ce0f3997885`. Working tree sạch trước tác vụ, đã fetch đối chiếu remote. Đặc tả đầy đủ lưu cạnh file này trong `aa-prompt.txt`; từng mục 1–15 là yêu cầu nghiệm thu, không chỉ tham khảo thiết kế. Không push staging, deploy, migration/seed/load hosted trong chặng AA. Staging hiện có vẫn là bản trước AA.

Giữ Next/React/TypeScript, Supabase/PostGIS, OpenNext/Cloudflare và hai map provider. Giữ chat, tham gia/hàng chờ, consent ảnh, cờ tính năng, admin/RBAC và chặn/báo cáo. Không thêm mạng xã hội, booking/thanh toán hoặc API rating bên ngoài.

## Audit ban đầu và baseline

Đã đối chiếu source Explore/map memory/providers/location, Finder/profile actions, account/menu, catalog/profile preferences SQL, discovery query, auth destination và scroll memory. Các điểm được xác nhận từ source:

- Explore có applied/draft không thống nhất, mapReturn khôi phục bộ lọc khác; hai nhóm scan và dock list/map. Camera hiện lưu riêng tâm/zoom, cần giữ ưu điểm này khi đổi mô hình.
- Chọn môn chưa reset level; skillLevels dùng chung bốn mã. SessionBrief đã có parser pace mm:ss, duration/cost và metrics; mở rộng các hợp đồng này thay vì xây hệ song song.
- Account là dashboard tài khoản; `/players/profile` là form riêng; menu có shortcut trùng navigation. PlayerProfile có `id` công khai riêng với auth user_id, phù hợp làm route projection an toàn.
- Ngưỡng nhóm/TTL nằm trong SQL grants/RPC và avatar/direct contact, nên sửa frontend đơn lẻ là không đủ. `profile` là hồ sơ chủ động công khai với thành viên; `area` và radar phải giữ ngưỡng riêng.
- Explore và TabScrollRestorer đều có đường phục hồi scroll; cần đo quyền sở hữu, không mặc định coi animation/scrollbar là nguyên nhân.
- Next 16 dùng params/searchParams Promise. Đã đọc guide page; sẽ đọc guide API tương ứng trước khi đổi routing/form/server data.

Baseline đang chạy local: `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm test:auth` và browser fixtures phù hợp. PGlite/Auth fixture là backend cô lập, không phải phiên Supabase hosted thật. Ảnh trước/sau và số thao tác sẽ dùng cùng viewport/fixture; usability với người thật chưa có người tham gia, không coi là đã làm.

## Route map

- `/`: Khám phá Kèo/Sân, thẻ kết quả là nội dung chính; một nút Bộ lọc, chip khu vực mở thẳng section khu vực, một Làm mới ở kết quả.
- Bộ lọc: dialog/sheet có tên, focus trap/Escape/focus return; khu vực (catalog/ghim, bán kính), thời gian, điều kiện theo môn. Map là công cụ trong khu vực, không có view List/Map riêng.
- `/players`: Tìm bạn và Lời mời/bạn bè; CTA hoàn thiện tối thiểu theo tác vụ, shortcut quyền tìm thấy, radar nâng cao riêng. Bỏ panel hồ sơ dẫn sang editor.
- `/account`: Trang cá nhân owner đọc được: danh tính, thể thao, lịch/vùng, quyền xem và vùng account owner-only. Không nhân bản chat/inbox.
- `/account/edit`: editor từng section có guard chưa lưu, summary/field errors, ảnh theo cờ/consent. `/players/profile` redirect tương thích, giữ from/return context được allowlist.
- `/players/[profileId]`: chỉ thành viên đăng nhập, public projection theo opaque profile ID; ẩn/chặn/không tồn tại đều không đọc được. Không trả account rồi che bằng UI.
- `/settings`, `/my-games`, `/notifications` giữ chức năng; dùng chung PageContainer/PageHeader và skeleton theo nội dung. Menu avatar chỉ Trang cá nhân, Cài đặt, Đăng xuất và admin/moderation theo quyền server.

## State và dữ liệu vị trí

`appliedFilters` duy nhất quyết định query và cursor. Mở panel clone sang `draftFilters`; mọi thay đổi bên trong chỉ sửa draft; Áp dụng commit một lần, Hủy/đóng bỏ draft. Quick filter và xóa chip là thao tác hoàn chỉnh áp dụng ngay. Camera độc lập, pan/zoom không đổi tâm/quy vấn. Browse default giữ bounds backend Toàn Việt Nam, UI radius chỉ hoạt động sau khi chọn tâm. Bỏ mapReturn và mọi restore ngầm đổi query.

Cache/snapshot được nhận diện bằng normalized query, gồm sport namespace/version, time window, legacy inclusion; abort/ignore response cũ. Tải thêm cùng query, làm mới giữ filters, cursor lỗi có recovery riêng. Explore sở hữu khôi phục state/scroll của `/`; app restorer bỏ quyền phục hồi route đó. Các route khác có một owner, tách chuyển tab với browser history. Không thêm timeout để chữa triệu chứng.

Tách `DeviceLocation` (chi tiết + accuracy, self-only, không serialize), `SearchArea` (tâm được chọn/gần đúng), `PlayerPlayArea` (ô muốn chơi đã lưu), `PublicVenuePoint` (sân công cộng). DeviceLocation chỉ sống trong map panel hiện hành; không đưa vào snapshot/cache dùng lại qua route, URL, storage, log, profile hoặc analytics. Nút 44px trên map đặt camera/marker; Tìm quanh đây mới tạo draft tâm gần đúng. Query chỉ nhận tâm tìm sau Áp dụng. Xác nhận payload bằng browser interceptor và kiểm log local.

## Privacy matrix

- Guest: discovery/game/venue công khai; không profile thành viên, email, private note, chat hoặc GPS người khác.
- Owner: danh tính, thể thao, weekly availability và vùng tự khai; email/account/private note ở phần owner-only; self GPS trong map panel; gallery theo cờ.
- Member không bị chặn: chỉ profile đã lưu, visible và mode profile; tên/avatar có consent/bio/môn/assessment/lịch-vùng muốn chơi. Không email/auth ID/private note/settings/current GPS/chat. Route trả projection tối thiểu qua RPC, private no-store.
- Blocked/hidden: từ chối fresh profile/avatar/contact dù còn card/grant cũ; thu hồi tương ứng khi cập nhật profile/block.
- Anonymous area/radar: giữ ngưỡng nhóm, token/expiry và không xuất danh tính/coords; policy mới không làm yếu các nhánh này.
- Moderator/Admin: giữ endpoint và quyền hiện hữu; không biến vai trò thành quyền xem GPS thiết bị đang ở client.

Profile mới chỉ preset cho phép tìm thấy trước nút Lưu, có thể tắt; signup email không xuất bản profile. Profile cũ giữ hidden/area/profile. Không tự mở avatar/gallery riêng tư. Public-profile bỏ ngưỡng nhóm; card không tự biến mất sau 20s, freshness và quyền thao tác được tách; API kiểm lại visible/block/sport/consent và hạn mức mỗi lần mở/gửi. Anonymous giữ expiry/ngưỡng riêng.

## Schema và compatibility

Migration mới, không sửa lịch sử đã deploy:

1. `20261117000100_aa_profile_policy.sql`: capability/policy version có gate inactive mặc định; public projection tối thiểu, public-profile policy/grants/ảnh/contact có compatibility wrapper; backup function cũ trong schema private để rollback. Existing rows/modes giữ nguyên.
2. `20261117000200_aa_sport_domains.sql`: catalog namespace/version của chín môn, assessments/requirements additive cho player/game; validator DB và RPC save/create mới bọc nghiệp vụ cũ. Giữ bốn mã legacy, không ánh xạ ordinal/rating giữa hệ. New source self/external-unverified, không có đường người dùng tự tạo verified badge. Rating theo format, unknown không phải 0/beginner.
3. `20261117000300_aa_time_availability.sql`: weekly availability additive (flexible/weekly/legacy không bịa giờ), query khoảng ngày/giờ bắt đầu [start,end), timezone catalog và horizon 30 ngày; cursor scope/version đầy đủ.

Chi tiết signature sẽ chốt từ pg_get_functiondef trong DB local đã nạp migration, không suy từ file cũ. TS catalog là nguồn cấu hình sinh seed SQL có kiểm đối chiếu. DB/RPC validate system/sport/discipline/format/version, range/step/metric và JSON keys. Direct table writes vẫn bị RLS/privilege chặn.

Gate `SPORTMAP_AA_ENABLED` và capability/policy DB phối hợp: schema mới được cài inactive, UI phụ thuộc backend chỉ bật khi đủ version. Old RPC/signature và legacy đọc/ghi còn; thiếu capability không chạy query vào cột mới. Không có phát hành nửa UI/nửa policy. Local fixture bật gate sau đủ migration để kiểm toàn bộ. Trình tự phát hành cụ thể sẽ ghi sau QA, chỉ thực thi khi được yêu cầu.

## Các chặng, file và điều kiện xong

### A — baseline, plan, wireframe

Đầu ra: spec/plan này, wireframe HTML có nội dung Việt Nam cho discovery/filter/profile và shell responsive, ảnh baseline từ fixture local, nguồn rating được kiểm lại. Đối chiếu flags từ source/cấu hình local, không đọc dữ liệu bí mật ra báo cáo. Commit plan riêng. Chỉ đánh dấu xong khi baseline có kết quả thực.

### B — Khám phá và shell

Sửa `modules/map/explore.tsx`, discovery memory/results/input, shared sheet/filter components, i18n; bỏ dock/scan duplicate/Bạn cùng gu. PageContainer/PageHeader, skeleton và scroll owner ở app. Giữ source Sân độc lập, không lọc giờ/trình độ lên sân. Empty state phân biệt request error/dữ liệu/bộ lọc; gợi ý nới riêng lẻ, không tự nới.

Xong khi apply/cancel/không tâm/quick filters/refresh/pagination/stale/cursor/map failure/back-detail/scroll đều pass; một refresh và một apply trong ngữ cảnh; source Sân không gọi filter kèo.

### C — self location và hồ sơ

Sửa map contract/providers/location hook cho self-marker + accuracy, control tại map, Find around here tách search pin. Hợp nhất account/profile editor/menu/auth destination; public profile RPC/projection; policy new preset/old preserved, avatar/contact/grants. Migration 001 và compatibility gate đi cùng.

Xong khi guest/owner/member/blocked projection đúng; public profile đơn lẻ tìm được và không mất thẻ sau 20s; hidden/block từ chối cả grant cũ; anonymous/radar không nới; consent ảnh giữ nguyên; exact GPS chỉ self client và payload chỉ coarse sau apply; links/from/unsaved edits pass.

### D — domain chín môn và thời gian

Sửa catalog/domain config + validation/schema trước UI; `creation-*`, profile sport editor, Finder/compatibility, query/RPC, contracts, cards/detail, availability editor và i18n. Làm Bi-a/Cầu lông/Chạy bộ xuyên suốt trước; tiếp tục đủ Football/Basketball/Tennis/Pickleball/Cycling/Swimming bằng cấu hình có nghĩa. Không placeholder hoặc đổi bốn nhãn chung.

Mỗi môn có discipline/format và hệ riêng khi phù hợp; NTRP/DUPR tự nhập chưa xác minh, DUPR singles/doubles tách. Community/self conventions ghi rõ SportMap version. Chạy mm:ss, bơi /100m, đạp km/h và distance/terrain/group context; cường độ/mục đích tách skill. Legacy giữ nguyên nhãn và source; lọc mới cho chọn bao gồm chưa phân loại rõ ràng.

Time presets hôm nay/ngày mai/cuối tuần/chọn ngày + advanced start date/time, qua nửa đêm và 30-day horizon. Availability nhiều ngày/nhiều interval, linh hoạt, legacy giữ nguyên; overlap theo timezone, thiếu dữ liệu là chưa biết.

Xong khi mọi môn có hồ sơ → tạo/sửa kèo → query → card/detail → Finder có validation server/DB; reject hệ khác/format khác; legacy không tự chuyển; time boundaries/timezones/overnight/pace direction tests pass.

### E — nghiệm thu và bàn giao

`pnpm test`, `pnpm typecheck`, `pnpm build`; Auth/PostGIS/browser fixtures, các regression business/admin. Responsive 360/390/768/1024/1440, zoom 200%, light/dark, reduced motion và keyboard; ảnh trước/sau theo cùng fixture. Đo số thao tác năm hành trình AA, duplicate controls và state/scroll geometry; không tự dựng conversion/usability data.

Cập nhật AGENTS/architecture/security/plan/testing theo chính sách AA, giữ lịch sử có nhãn. Handoff có commit, test thật/skip/fail, screenshots, migrations/rollback, lệnh local và trạng thái staging chưa đổi. Không dừng công việc ở B hoặc tuyên bố toàn AA đã xong vì build pass.

## Rollback và rủi ro chính

Rollback UI bằng app base `781e045`, tắt gate/policy trước rollback function wrappers. Giữ cột/bảng dữ liệu mới khi downgrade, không xóa hoặc quy đổi assessments/lịch đã lưu. Private backups khôi phục RPC legacy với ACL/search_path phù hợp; rollback test trong DB cô lập. Không sửa dữ liệu hosted/ảnh/user cũ.

Rủi ro cần kiểm riêng: giao thoa legacy/new system; public visibility/grants/ảnh bị ẩn/chặn giữa request; cursor/cache key thời gian; DST/overnight; dialog keyboard/mobile; hai scroll restorers; snapshot private khác actor. Không cache public profile chung hoặc đưa device location vào memory snapshot route.

## Trạng thái

- A: baseline 120 DB/unit PASS; Auth/browser và recovery/pagination PASS ở Desktop Chrome, Pixel 7, WebKit iPhone 13. Ảnh owner fixture chưa có profile, editor, Finder và discovery đã chụp tại 1440/390px; không phải người dùng hosted. H1 desktop x lần lượt Discovery 64,5; Account/editor 408,5; Players 296,5px, không overflow. Control count tương ứng 18/1/22/13 trong main ở trạng thái ban đầu; không coi đây là số thao tác hoàn thành hành trình. Wireframe bốn màn có nội dung Việt Nam ở 390/1440px; HTML cạnh plan, ảnh local `.local/qa/aa/`. Chưa có usability người thật hoặc số conversion.
- B: đã thay map/list dock bằng một dialog bộ lọc; applied/draft riêng, apply nguyên tử, country/radius, một refresh, reset cursor và bỏ phản hồi cũ. Browser đã PASS ba thiết bị/engine Desktop Chrome, Pixel 7, WebKit iPhone 13 cho apply/cancel/null center/stale response, Back/Forward/detail, phân trang và cursor recovery. Kiểm thử đã tìm và sửa cleanup ghi đè scroll khi chuyển tab. Shell chính dùng PageContainer chung. Bộ lọc giờ/trình độ vẫn là legacy cho tới D.
- C: hoàn tất triển khai local. Self marker/vòng sai số, coarse search rõ ràng, lỗi/callback muộn và payload/storage/history đã PASS Chrome/WebKit. Owner view/editor/public projection tách, route cũ/return context giữ, new public preset chỉ khi Lưu, hidden/block/anonymous/ảnh kiểm lại tại DB. UI đã PASS lỗi giữ input, unsaved Link navigation, public card qua 21 giây và expired grant. Ảnh đại diện lỗi có fallback, không hiện broken image.
- D: hoàn tất local cả chín môn, không placeholder; schema/RPC/UI tạo–sửa–hồ sơ–query–card–Finder cùng dùng catalog versioned. Weekly schedules, filter ngày/khung giờ/overnight, timezone/DST/horizon và cursor normalization đã có DB/unit/browser. Legacy giữ nguyên; gate false hoạt động cả trên schema cũ, gate thiếu capability từ chối.
- E: test và bằng chứng ghi tại [bàn giao AA](aa-handoff.md). Đã bổ sung native Chromium zoom 200%, guard Back/Forward/multi-entry, Leaflet desktop/WebKit (tile fixture + lỗi tile), local OpenNext build/sample Worker dry-run và runtime Workerd/Hyperdrive với PostgreSQL/PostGIS thật trong cluster thử mới. 129 unit/DB PASS, có regression disconnect/rollback của adapter fixture. OSM raster thật lỗi kết nối; thiết bị vật lý, permission UI, usability người thật và AA Worker hosted chưa kiểm, không tính các phần đó là PASS. Nhánh vẫn local, không push/deploy/migration hosted. Không có số liệu conversion hoặc khẳng định tăng tốc chưa đo.

## Tiếp nối Discovery V2 — 17/11/2026 (local)

AA đã phát hành theo [release staging](aa-staging-release-2026-11-17.md). Phần Discovery V2 sau AA có [kế hoạch riêng](discovery-v2-plan.md), [nghiệm thu](discovery-v2-acceptance.md) và [bàn giao](discovery-v2-handoff.md): SearchCriteria optional, picker độc lập, toolbar core và một map khu vực. Đây là chặng local mới; chưa merge/push/deploy hoặc migration V2 hosted. Nội dung lịch sử AA ở trên giữ nguyên theo thời điểm ghi nhận.
