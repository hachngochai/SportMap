# SportMap QA tự động

AA đã phát hành staging ngày 17/11/2026 sau khi chạy lại typecheck/build, 129 unit/DB, HTTP regression, OpenNext build, dry-run cấu hình pilot và preflight reader thực. [Kết quả smoke hosted, ảnh và giới hạn](product-ux/aa-staging-release-2026-11-17.md). Các chỉ dẫn local và mốc “chưa phát hành” bên dưới ghi phương pháp/lịch sử trước rollout; không dùng fixture local làm bằng chứng hosted.

## AA — local, chưa phát hành (17/11/2026)

Chạy từ root repo sau `pnpm install --frozen-lockfile`, Node 24.22.2/pnpm 11.25.0. Trên Windows dùng dependency cài riêng trong filesystem Linux/WSL, không chép `node_modules` Windows. Không build lại `.next` khi fixture HTTP đang chạy.

```sh
pnpm typecheck
pnpm build
pnpm test
pnpm --filter @sportmap/web exec playwright install --with-deps chromium webkit
SPORTMAP_BROWSER_SMOKE=1 SPORTMAP_PAGING_SMOKE=1 SPORTMAP_LOCATION_SMOKE=1 pnpm test:auth
SPORTMAP_AA_UI=1 SPORTMAP_AA_JOURNEYS=1 pnpm test:auth
SPORTMAP_AA_UI=1 SPORTMAP_AA_RESPONSIVE=1 pnpm test:auth
SPORTMAP_AA_UI=1 SPORTMAP_AA_NATIVE_ZOOM=1 pnpm test:auth
pnpm cf:build
SPORTMAP_AA_UI=1 SPORTMAP_AA_WORKER=1 pnpm test:auth
```

`pnpm test` gồm ba suite AA DB/RPC, catalog chín môn, legacy, phân quyền/public projection, hidden/block, thời gian/timezone/DST/overnight và rollback. `SPORTMAP_AA_UI=1` tự bật policy trong DB **cô lập của fixture** và cấu hình tiến trình Next riêng; không cần sửa `.env.local`, không gọi backend hosted. Nó kiểm actual Server Actions/RPC, public preset, lỗi giữ input, chín form, pace roundtrip, public card qua 20 giây và consent/quyền hiện tại. Nhánh này kết thúc sau các ca AA, nên phải chạy lệnh regression riêng phía trên để kiểm thêm auth/participation/chat/admin cũ.

Responsive: Chromium/WebKit × 360/390/768/1024/1440px × light/dark, bảy route, keyboard/Escape/focus return/reduced motion. Fixture responsive vẫn giữ phép mô phỏng reflow 720px CSS + root font 200%. `SPORTMAP_AA_NATIVE_ZOOM=1` bổ sung zoom tab thật bằng `chrome.tabs.setZoom(2)` trong persistent Chromium profile cô lập, xác nhận getZoom/dpr/CSS viewport/font, không dùng CSS zoom. Extension tạm chỉ ở `.local/qa/aa/after/zoom-extension`, không đóng gói vào app hoặc cài vào browser người dùng; không cần thêm thư viện. Ảnh/JSON ở `.local/qa/aa/after/`, không cookie/token/GPS người dùng thật. Chưa phải kiểm thiết bị vật lý. `aa-journeys-browser.mjs` đếm click/select/fill/Back; không tính setup/scroll/permission hệ điều hành, không phải usability test người thật.

`aa-profile-browser.mjs` kiểm unsaved cả Link và browser Back/Forward/history.go(-2), giữ input khi hủy, hash-only không rời editor, không thêm sentinel entries. `FormHistoryGuard` chỉ thêm metadata session/index vào history và giữ metadata Next/discovery; không chứa form hoặc vị trí.

Lượt `SPORTMAP_AA_WORKER=1` cần Linux/WSL, local Unix Docker daemon và image **đã có** `public.ecr.aws/supabase/postgres:17.11.0.011`. Fixture không tự pull: Docker khởi tạo một cluster PostgreSQL/PostGIS mới từ image này, port ngẫu nhiên chỉ loopback, không mount/reset/seed các volume/container Supabase đang có. Các migration được nạp vào cluster mới; cron không tự thực thi job. Container UUID do chính lượt test tạo được stop/remove sau test. Không dùng DSN hosted/pilot credentials; không hỗ trợ remote Docker daemon.

Sau bước Auth/session setup bằng Next HTTP fixture, Node server dừng; `aa-worker-runtime.mjs` chạy bundle `.open-next/worker.js` qua Wrangler `--local`, native Workerd/Hyperdrive nối cluster mới, giữ CSP/Auth/RPC/sample rate limits. AA browser và các ca HTTP domain/time/guest sau đó đi qua Worker thật. Đây là QA runtime local, **không phải** smoke hosted hoặc xác minh GoTrue hosted. Bật Worker mà thiếu `SPORTMAP_AA_UI=1` sẽ fail ngay để tránh kiểm nhầm Node. Phải `pnpm cf:build` từ đúng source trước; không rebuild `.next` hoặc `.open-next` khi fixture đang chạy.

`pnpm test` gồm `socket-fixture.test.mjs`: ngắt TCP khi có transaction dang dở không được làm adapter PGlite giữ quyền của kết nối đã mất; transaction phải rollback và client tiếp theo đọc được trạng thái sạch. Lượt Workerd dùng PostgreSQL thật để không phụ thuộc mô phỏng một backend session của PGlite.

Để kiểm Leaflet, build riêng cùng source với `MAP_PROVIDER=leaflet` và `NEXT_PUBLIC_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png` rồi chạy `MAP_PROVIDER=leaflet NEXT_PUBLIC_MAP_TILE_URL='https://tile.openstreetmap.org/{z}/{x}/{y}.png' SPORTMAP_LOCATION_SMOKE=1 SPORTMAP_LOCATION_ONLY=1 pnpm test:auth`. Provider là cấu hình build: không đổi env lúc chạy test rồi dùng nhầm bundle MapLibre. Bài test kiểm marker/accuracy, decode PNG tile fixture, controls 44px, explicit coarse query, lỗi vị trí/callback muộn, privacy và fallback tile error. `SPORTMAP_LIVE_TILES=1` đổi sang raster thật; môi trường hiện tại không kết nối được OSM nên không ghi nhánh đó PASS. Không đổi provider staging để chạy test local này.

Fixture `aa-discovery-browser.mjs` thay hành vi map/list cũ: Áp dụng/Hủy nguyên tử, không tâm, stale response, nguồn Sân riêng, paging/recovery, Back/Forward/detail/scroll. `aa-location-browser.mjs` kiểm self marker/vòng sai số, tâm coarse chỉ sau thao tác rõ ràng, không GPS chi tiết trong request/storage/history, lỗi và callback muộn. Một số ca chặn/mock tiles để kiểm fallback/state, không phải phép đo tốc độ provider. [Kết quả thực tế và giới hạn](product-ux/aa-handoff.md).

Kiểm bổ sung khi đối chiếu lại AA: `aa-profile-browser.mjs` gửi nickname quá dài sau khi bỏ riêng ràng buộc maxlength phía browser, kiểm server trả lỗi tại trường, aria liên kết thông báo, summary/focus, mở section đóng, giữ input; khoảng trình sai chỉ đánh dấu đúng môn, lịch rảnh sai có lỗi inline. Cùng suite kiểm empty state chỉ có một thao tác bỏ trình độ và query đã bỏ domain sau khi bấm. Location fixture thu cả URL ứng dụng và console trình duyệt; HTTP harness kiểm stdout/stderr Next không chứa cặp GPS synthetic chính xác. Phạm vi log là tiến trình local do fixture chạy, chưa kiểm log hosted.

## Hồi quy nhắn riêng trước khi tham gia

`pnpm test` gồm `tests/direct-chat-postgis.test.mjs`. Bật `SPORTMAP_BROWSER_SMOKE=1 SPORTMAP_PAGING_SMOKE=1 pnpm test:auth` sau production build để chạy hai context nhắn chủ kèo/Finder trên desktop, Pixel 7 và WebKit iPhone 13, cùng các ca hồi quy hiện có.

Sau khi DB QA local cô lập đã có migration `20261112000100`, chạy từ gốc repo:

```sh
SPORTMAP_QA_CONFIG=/path/to/local.private.json node apps/web/tests/qa/direct-chat-integration.mjs
```

Script từ chối target hosted, kiểm tra các kết nối PostgreSQL độc lập, tạo manifest ownership riêng cho 13 tài khoản synthetic/11 kèo và dọn trong `finally`. Không dùng lệnh này để seed hoặc thử ghi trên staging. Xem [báo cáo nhắn riêng](qa-direct-contact-2026-11-12.md) để tách kết quả local, kiểm chứng schema hosted và phiên Access cần cho UI.

Đây là kiểm thử chức năng hiện có, không mở signup, Access, RLS hoặc rate limit. Dùng Node 24.22.2, pnpm 11.25.0, Docker và Supabase CLI v3. Windows chạy bộ tích hợp trong một checkout trên filesystem Linux của WSL; không chép node_modules từ Windows. Faker 10.6.0 và Playwright 1.65.0 được khóa trong lockfile.

## Phân biệt bằng chứng

- `pnpm test`: DB/unit trong PGlite, có một số bài đặt claims để thử nhánh phân quyền. Những bài đó không phải đăng nhập hosted.
- `pnpm test:auth`: HTTP/Server Actions với backend cô lập của test hiện có.
- Sau `pnpm build`, chạy `SPORTMAP_BROWSER_SMOKE=1 pnpm test:auth` trên shell tương thích để thêm ca Playwright vào fixture HTTP local. Có Chromium desktop, Pixel 7 và iPhone 13 giả lập. Kiểm tra Back, bộ lọc, đăng nhập từ kèo, form thay đổi, sân chưa có kèo, danh sách hàng chờ, lỗi mạng và fallback khi chặn tile. Cài browser bằng `pnpm --filter @sportmap/web exec playwright install chromium webkit`. Ảnh ở `.local/qa/navigation/`.
- `SPORTMAP_PAGING_SMOKE=1 pnpm test:auth` thêm ca Chromium Pixel 7 và WebKit iPhone 13 giả lập cho tải trang tiếp theo ở cả Kèo và Sân, quét lại khi con trỏ hết hạn và bỏ phản hồi cũ khi đổi bộ lọc.
- Bộ QA ảnh dùng stack riêng có Storage và Edge Runtime, chạy avatar, gallery, bìa, báo cáo, Finder và runner dọn. Đặt `SPORTMAP_MEDIA_LOAD=1` để thêm bài đo đọc ảnh local. [Cách chạy](product-ux/media-rollout.md#kiểm-thử-ảnh-local).
- `SPORTMAP_LIVE_TILES=1` chạy thêm ca tile thật trên Chromium desktop trong lượt browser. Ca này cần truy cập OpenFreeMap. Trong AA, nó kiểm tra marker sân chưa có kèo và mở/đóng map panel mà không đổi bộ lọc; canvas được tạo lại khi panel mở, không dùng PersistentMap.
- `qa:core`: Auth API thật và RPC PostgREST bằng từng actor riêng. Chỉ Admin API/SQL operator được dùng để seed, điều chỉnh thời gian fixture local, kiểm chứng invariant và cleanup.
- `qa:browser`: Chromium desktop, Chromium Pixel 7 và WebKit iPhone 13 giả lập. Có hai context đăng nhập độc lập, kiểm tra cookie, form, map tải tile xong và WebGL không mất context, fallback danh sách, bộ lọc và đăng xuất. OTP thật được đọc tự động từ Mailpit riêng. Không chụp trace chứa cookie.
- `qa:staging:smoke`: đi qua URL Cloudflare đã deploy và kiểm tra đúng Auth identity thuộc backend staging, discovery, lịch ICS và Cron.
- `qa:staging:media`: kiểm tra GET ảnh bằng các phiên tổng hợp đã chuẩn bị, qua Access và Worker staging. Xem [fixture cần có](#smoke-test-ảnh-trên-staging).
- `qa:*:load`: người dùng ảo có phiên riêng, dùng HTTP app cùng RPC nghiệp vụ; không phải 100 thiết bị vật lý hay 100 trình duyệt tải tile.

## Local riêng, không đụng backend dev

Chạy từ repo Linux đã cài dependency:

```sh
pnpm install --frozen-lockfile
pnpm --filter @sportmap/web exec playwright install --with-deps chromium webkit
export SUPABASE_CLI=/absolute/path/to/supabase
pnpm qa:prepare
pnpm test
pnpm typecheck
pnpm build
pnpm test:auth
pnpm qa:core
pnpm qa:browser
pnpm qa:load:local
pnpm cf:build
pnpm cf:dry-run
pnpm qa:cleanup
pnpm qa:report
```

Project Docker là `sportmap-qa`, network `sportmap_qa_loopback`, API/DB/Mailpit là 55321/55322/55324, web là 3310. Backend dev 54321/54322 không bị reset, seed hoặc dừng. Runtime mang marker sở hữu; seed mặc định Supabase tắt và chỉ nạp catalog mẫu trong DB QA. Web nhận publishable key và DSN reader riêng; admin key không được truyền vào Next.js. Lệnh tải local tự mở và dừng web của nó, từ chối dùng port 3310 đang có tiến trình khác.

Dữ liệu Faker có seed 20261107, T0 UTC và múi giờ Asia/Ho_Chi_Minh. Run ID ngẫu nhiên tránh đụng lượt khác. Mỗi lượt có 100 tài khoản Auth thật, 150 kèo nền, 25 lời rủ, 110 tin nhắn lịch sử và các biến thể hồ sơ. Môn pilot là cầu lông. Các bài tạo mới đăng ký ID vào manifest trước khi ghi. Kèo đầy có người confirmed thật. Các ca tranh suất dùng hai hoặc mười kết nối thật, kiểm tra số suất không âm và tổng suất giữ không đổi.

Chạy lại `qa:core` sau khi đã thay trạng thái fixture không thay thế một lượt sạch: dùng `qa:cleanup` rồi `qa:prepare`. Manifest của lượt đã cleanup được lưu vào archive. Sau bài xóa tài khoản, bài tải local tạo lại chính actor synthetic đã xóa qua Admin API và dùng phiên mới.

## Hosted staging

Target được khóa trong validator:

- URL: https://sportmap-staging.dangthanhdat2372006.workers.dev
- Supabase: `mcrdupewchjcerfsjegz`
- Admin/DSN/password/session và Access state chỉ nằm trong `.local/qa/`, không đưa vào Git, biến môi trường build web, trace hoặc báo cáo.

Operator đăng nhập Supabase CLI sẵn có, rồi chạy:

```sh
export QA_DEPLOYED_SHA=COMMIT_DA_XAC_MINH
export QA_WORKER_VERSION=WORKER_VERSION_DA_XAC_MINH
node apps/web/tests/qa/operator-hosted.mjs
export SPORTMAP_QA_CONFIG="$PWD/.local/qa/hosted.private.json"
pnpm qa:prepare
pnpm qa:access
pnpm qa:sessions
pnpm qa:core
pnpm qa:staging:smoke
pnpm qa:browser
pnpm qa:sessions
pnpm qa:staging:load
pnpm qa:cleanup
pnpm qa:staging:workflow
pnpm qa:report
```

`qa:access` mở Chromium riêng để chủ tài khoản tự đăng nhập email/OTP một lần. Runner chỉ giữ cookie Access của đúng hostname staging trong file riêng; không đổi policy hoặc thêm 100 email vào Access. Một danh tính Access cho runner và 100 danh tính Auth của app là hai số khác nhau.

`qa:sessions` dùng Admin generateLink và Auth verifyOtp chính thức, không gửi email. Cấu hình hosted đã quan sát ngày 07/11/2026 giới hạn token verification và sign-in 30 request/5 phút/IP. Runner cách ít nhất 12 giây giữa các bootstrap mới, lưu lịch nhịp, tái dùng phiên đã có và dừng khi 429. Vì vậy chuẩn bị 100 phiên có thể mất hơn 20 phút; đây là thời gian setup, không phải tải đồng thời. Các bài đăng xuất thu hồi phiên nên chạy lại `qa:sessions` trước tải. Không đổi ngưỡng để đạt 100.

Các cuộc đua sâu, chỉnh mốc hết hạn, gọi job trùng, moderator đặc quyền và xóa tài khoản được chạy trên local riêng. Staging dùng account synthetic, nhưng không thay clock, cờ city, Cron, quyền moderator hoặc dữ liệu người thử thật. Hosted BLOCKED được ghi rõ, không coi kết quả local là PASS hosted. OTP Gmail không gửi lại hàng loạt; bằng chứng SMTP trước đây được tách khỏi lượt tự động này.

### Smoke test ảnh trên staging

Sau khi được duyệt nghiệm thu và bật các cờ avatar, gallery, bìa kèo trên bản thử kín, chọn ba tài khoản và một kèo trong manifest QA đang hoạt động. Kèo sắp diễn ra ở sân công cộng, do `host` sở hữu và đã có ảnh bìa. `member` có suất xác nhận cùng một avatar và ảnh trong `gallerySlot`. `outsider` không có suất, để trống avatar và vị trí gallery được kiểm tra. Dùng ảnh fixture vô hại đã được chuẩn bị cho lượt thử.

Thêm khối sau vào file cấu hình riêng trỏ bởi `SPORTMAP_QA_CONFIG`, thay ID bằng fixture thực tế trong manifest:

```json
{
  "mediaSmoke": {
    "host": "U001",
    "member": "U002",
    "outsider": "U003",
    "gameId": "ID-KEO-QA",
    "gallerySlot": 2
  }
}
```

Chạy `pnpm qa:staging:media` sau `qa:access` và `qa:sessions`. Lệnh dùng lại các phiên đã lưu, chỉ gửi GET tới app và ghi kết quả vào manifest. Lượt chạy xác nhận ba danh tính tại `/account`, PNG đúng kích thước, header cache riêng tư, bytes ảnh bìa giống nhau giữa host và thành viên, và phản hồi từ chối cho người ngoài hoặc khách. Lệnh không tạo tài khoản, đổi quyền, ghi ảnh hay gọi tác vụ dọn.

## Regression bìa công khai, ảnh nhóm và báo cáo pilot

Chạy `pnpm --filter @sportmap/web test` để kiểm tra quyền nhóm, tạo buổi không trùng, sức chứa, trạng thái giao hữu và cách tính thời gian lấp suất. Bộ QA [ảnh local](product-ux/media-rollout.md#kiểm-thử-ảnh-local) cũng mở bìa đã duyệt như khách, kiểm tra Open Graph và đọc lại sau khi thu hồi. Ba phiên Playwright thử tạo đội từ lời rủ, sinh lịch, xin gia nhập, duyệt, đăng ký và xác nhận giao hữu. Bật `SPORTMAP_MEDIA_LOAD=1` để đo thêm đường đọc ảnh công khai ở các mức 1, 5 và 10 yêu cầu đồng thời.

Ảnh nhóm thử thêm hồ sơ nhóm, điều phối viên, người xuất hiện, thành viên khác và kiểm duyệt viên. Chạy tải ảnh trong giai đoạn đã duyệt, trước khi rút quyền. Bộ QA pilot dùng kèo và tài khoản giả trong DB cô lập để thử receipt tìm kiếm, mở chi tiết, gửi yêu cầu và giữ nguồn chia sẻ qua đăng nhập. Ca SQL đối chiếu điểm danh thực tế, hai phía kết nối, loại QA và xóa ghi danh.

Trên staging đã được duyệt, dùng ít nhất hai phiên qua Cloudflare Access. Thử mở link đã chia sẻ trong Zalo và Facebook trên Android/iOS, đi qua OTP, quay lại đúng kèo, gửi yêu cầu và kiểm tra bản xem trước. Mở quyền nhóm và ảnh từng bước rồi chạy lại các vai trò owner, thành viên, người xuất hiện và moderator. Ghi rõ phiên bản Worker, hệ điều hành và kết quả cho mỗi thiết bị. Đọc quota và CPU/egress hosted trước khi thử tải.

## Ngân sách và dừng tải

Để đo giao diện trước/sau, build hai checkout với cùng lockfile và chạy ở hai cổng loopback riêng, cùng `DISCOVERY_SOURCE=sample`. Chạy `node apps/web/tests/qa/measure-navigation.mjs http://127.0.0.1:3910 http://127.0.0.1:3911` từ bản nâng cấp. Script luân phiên thứ tự, bảy lượt mỗi bản/cấu hình, cache tắt. Đo LCP/CLS tải Khám phá, tổng JS giải nén thực tải và thời gian từ bấm logo ở Cài đặt đến khi thấy tiêu đề Khám phá. Kết quả là đo lab với dữ liệu mẫu, tách khỏi INP thực địa, Worker CPU, tải DB và thiết bị thật.

Trước hosted load, operator kiểm tra dashboard Free, quota và usage rồi ghi bằng chứng có thời điểm vào trường `quota` của file riêng, theo `qa.config.example.json`. Không tự cập nhật timestamp từ số liệu cũ. Cần `verified`, `at`, `workersRemaining`, `hyperdriveRemaining` và `supabaseEgressRemainingBytes`. Bằng chứng quá một giờ hoặc không đầy đủ chỉ cho smoke 1 và 5 VU, không coi là đã đạt 100.

Tải tăng 1 → 5 → 10 → 25 → 50 → 100 VU. Mỗi stage có hai vòng thao tác, nghỉ 10 giây, thêm lệch nhịp dưới 1,1 giây. Mọi actor có JWT/cookie app riêng, dùng cùng cửa Access đã được cấp. Không tải lại map tile, geocoder hay gửi email trong tải.

Ngân sách thấp hơn yêu cầu ban đầu: tối đa 1.000 HTTP app request, 15 phút và 5% Workers/Hyperdrive còn lại, dự trù tối đa bốn statement Hyperdrive cho một route được chọn. Không rõ quota thì tối đa 100 request/60 giây. Gặp HTTP/Auth lỗi hoặc 429 thì ngừng cấp request mới, chờ request đang chạy xong. Stage có ít nhất 10 mẫu và p95 toàn hành trình vượt 5.000 ms thì dừng trước stage tiếp.

`load.json` phân biệt VU đã hoạt động, HTTP đang bay cao nhất, actorCount chuẩn bị, HTTP p95 và p95 toàn hành trình HTTP + RPC. `requests` là HTTP app request, chưa gồm RPC đối chiếu và setup Auth; mỗi HTTP thành công có thêm một RPC đọc preferences. Không được gọi số account seed là số concurrency đạt.

## Cleanup, báo cáo và CI

Cleanup kiểm tra metadata owner/run/email synthetic của từng UUID, chủ từng kèo trong manifest, rồi xóa đúng ID. Nó checkpoint từng account đã xóa và kiểm tra còn 0 user/game của lượt. Profile, lời mời, message và dữ liệu phụ thuộc được cascade. Không reset DB, xóa user thật, đổi secret dự án hay dừng stack dev. Có thể gọi cleanup lại; lệch dấu sở hữu thì dừng. Phiên app của run bị xóa khỏi máy sau cleanup. File operator chứa admin key cần được giữ riêng hoặc bỏ sau đợt kiểm thử, không chia sẻ cùng báo cáo.

Kết quả nằm trong `.local/qa/local/` và `.local/qa/hosted/`: `report.html`, `report.json`, `report.xml`, `browser-results.json`, `browser-results.xml`, browser HTML và `load.json`. Lịch sử attempt được giữ; harness lỗi hoặc Auth 429 trong lần trước không biến thành PASS của sản phẩm. Chỉ xuất số liệu, lỗi đã làm sạch, run ID và phiên bản; không xuất session, key hay danh sách Gmail thật.

Workflow CI hiện có tiếp tục opt-in qua `SPORTMAP_CI_ENABLED` hoặc workflow_dispatch để tránh tự phát sinh phí runner private. Không tự bật QA hosted trong CI: nó cần Access hợp lệ, operator context và quota mới. Nghiệm thu thiết bị thật, tải kéo dài, backup/restore cụm mới và vận hành production là phạm vi khác.

Lệnh qa:staging:workflow chạy sau cleanup của lượt chính: thêm bốn actor riêng để nghiệm thu tranh suất hai người, rút suất trùng, waitlist và đổi lịch/xác nhận lại trên hosted; tự cleanup trong finally. Bốn actor này được cộng riêng vào số UUID thực chạy, không tăng con số 100 VU của bài tải đã đo.


## Dữ liệu mẫu trên staging

Khi cần đi thử trên staging, vào Khám phá để xem kèo có nhãn **[Mẫu]**. Mở Bản đồ, tìm sân Hoàng Văn Thụ và quét 10 km để thấy 11 ghim sân. Chọn ghim để xem địa chỉ và kèo tại sân. Trong Tìm bạn chơi, chọn TP. Hồ Chí Minh, Cầu lông hoặc Bóng đá, bán kính 10 km. Hồ sơ chia thành 48 hồ sơ có tên, 9 hồ sơ ẩn danh và 3 hồ sơ tàng hình ở Phú Nhuận, Bình Thạnh và Tân Bình. Kết quả vẫn qua ngưỡng nhóm và giới hạn truy vấn. Thông tin khu vực của hồ sơ có tên nằm trong giới thiệu. Điểm trên bản đồ Khám phá là sân công cộng.

Script operator dùng cấu hình Supabase staging riêng đã xác minh. Chạy từ gốc repo trong cùng workspace để giữ manifest của lượt. File cấu hình, manifest và phiên nằm ngoài Git.

```sh
SPORTMAP_QA_CONFIG=/path/to/staging.private.json node apps/web/tests/qa/demo-data.mjs populate
SPORTMAP_QA_CONFIG=/path/to/staging.private.json node apps/web/tests/qa/demo-data.mjs verify
SPORTMAP_QA_CONFIG=/path/to/staging.private.json node apps/web/tests/qa/demo-data.mjs cleanup
```

Populate giữ nguyên nội dung đã có và tạo bốn kèo ở mỗi sân đủ điều kiện, với giờ rải trong 12 ngày tính từ khi thêm. Khi kèo hết hạn, cleanup rồi populate để tạo lượt mới. Cleanup chỉ dọn tài khoản synthetic và kèo theo manifest. Không dùng tài khoản mẫu để thử xóa hồ sơ thật. Chạy verify dùng một phiên Auth bootstrap qua API, không gửi email.

Ngày 09/11/2026, local cô lập đã thử 60 hồ sơ, 28 kèo tại bảy sân và 12 lời rủ. Chạy lại không sinh trùng. Cleanup hoàn tất. Lượt hosted `qa-hdlbpknealdk` giữ lại 60 hồ sơ, 44 kèo tại 11 sân và 12 lời rủ để thử. Đã xác nhận 11 ghim, danh sách kèo và hồ sơ trên giao diện staging. Lô chín sân trong `deploy/cloudflare/pilot-hcm-catalog.sql` đã được duyệt, nạp lên staging và bổ sung 36 kèo mẫu.
