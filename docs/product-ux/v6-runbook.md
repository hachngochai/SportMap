# Vận hành và kiểm thử SportMap V6

Mã V6 trên production được build từ `main`. Kiểm thử ghi dữ liệu dùng cụm Supabase loopback riêng hoặc đích QA đã được cấp phép. Giữ các cờ ở trạng thái tắt khi áp schema lần đầu. [Bản production đang chạy](v6-evidence/production-discovery-layout/README.md) · [Biên nhận V6 lần đầu](v6-evidence/production/README.md) · [Checklist V6](v6-implementation.md) · [Vận hành Cloudflare](../../deploy/cloudflare/README.md)

## Thứ tự bật và quay lui

1. Lưu lại phiên bản Worker, trạng thái các cờ và bản sao khôi phục của DB/Auth/Storage trên đúng đích. Xác minh quyền role đọc, kết nối TLS, các binding và job hiện có qua preflight V5.
2. Áp theo thứ tự `20261121000100` đến `20261122000300`. Các migration cộng thêm bảng, chỉ mục và RPC. Kết quả gợi ý mang revision của danh mục. Snapshot của Bạn chơi vẫn dùng quy tắc V5. Snapshot hồ sơ kiểm phiên và quyền AA, còn thanh tài khoản dùng chung dữ liệu với giao diện. Kiểm tra bản cũ khi cờ DB đang tắt. [Revision danh mục](../../supabase/migrations/20261122000100_v6_recommendation_live_revision.sql) · [RPC trang Bạn chơi](../../supabase/migrations/20261122000200_v6_player_page_snapshot.sql) · [RPC hồ sơ](../../supabase/migrations/20261122000300_profile_render_reads.sql)
3. Triển khai cùng schema với V5 Auth, AA, V2 search, V5 session locations và production flags hiện hữu. Đặt `SPORTMAP_V6_APP_VERSION` theo artifact. Đọc `sportmap_v6_capability` qua PostgREST, kiểm schema đã nạp và đối chiếu kết quả giữa phiên khách và thành viên. Vai trò `sportmap_discovery_reader` vẫn dùng phép chiếu công khai, không đọc các bảng V6 riêng tư.
4. Bật `SPORTMAP_V6_ENABLED=true` và `sportmap.v6_capability.enabled` trên đích thử riêng. Smoke với cờ bật và tắt. Chạy bước này trước khi bật live và góp ý. Release ra production cần quyền phát hành riêng và biên nhận đúng artifact.
5. Bật từng khả năng. Live cần `SPORTMAP_V6_LIVE_ENABLED=true` và `live_enabled=true`. Góp ý cần `SPORTMAP_V6_FEEDBACK_ENABLED=true`, một bí mật ngẫu nhiên `SPORTMAP_V6_FEEDBACK_SECRET` 32–128 ký tự base64url trong secret store và `feedback_enabled=true`. Dùng kết nối operator và tham số SQL để lưu **SHA-256** của bí mật vào `feedback_ingest_hash`. Giữ nguyên quyền RLS và route rate limit. Khóa ingest chỉ đi từ server tới RPC. Quay vòng khóa bằng cờ tắt, cập nhật hash và Worker secret, rồi smoke lại.
6. Khi phải quay lui, tắt cờ app và chạy [SQL rollback](../../supabase/rollback/20261121000100_v6_profile_preferences.sql). Sau đó có thể phục hồi Worker V5 tương thích. Đọc lại hồ sơ cũ, lịch kèo và suất, rồi đối chiếu số bản nháp, preference, ticket, ảnh và audit bằng role operator. Khi bật lại với cùng schema, các thiết lập và góp ý tồn tại qua lần quay lui.

Khi cần quay lui riêng bản vá hồ sơ, chuyển Worker về phiên bản tương thích trước rồi giữ các RPC đọc cộng thêm trên DB. Nếu cần gỡ hai hàm, dùng SQL quay lui sau khi bản cũ đã phục vụ traffic. [Biên nhận và thứ tự quay lui](v6-evidence/production-player-profile/README.md#dữ-liệu-và-quay-lui)

## Luồng cập nhật và kiểm tra tải

`POST /api/live` dùng phiên cùng origin. PostgREST xác thực JWT. RPC kiểm hàng phiên Auth và quyền của phạm vi ở mỗi lần đọc, kể cả trong luồng NDJSON có tuổi tối đa 22 giây. Gói live chỉ gửi tín hiệu sau commit và số liệu cần cho giao diện. Quyền gửi tin và chốt suất thuộc RPC nghiệp vụ. Trình duyệt bỏ gói cũ, giữ phạm vi theo tài khoản, dừng khi tab ẩn hoặc mất mạng và thử lại với backoff. Worker và Next dùng chung schema và mã tạo response. Khi dùng stream, Worker bật `enable_request_signal` để hủy kết nối khi trình duyệt ngắt. [Request.signal](https://developers.cloudflare.com/workers/runtime-apis/request/)

Với Workers Free, cấu hình `SPORTMAP_V6_LIVE_TRANSPORT=periodic` dùng một snapshot mỗi request và hiển thị **Cập nhật định kỳ**. Nhịp đọc khi tab hiện là 2,5 giây cho chat, 5 giây cho nội dung và 12 giây cho trạng thái phiên. Các tab cùng phiên và phạm vi có Web Locks dùng chung snapshot qua BroadcastChannel. Tab đã tải bản cũ chuyển sang polling sau khi nhận HTTP 409 cho yêu cầu stream. Dùng `SPORTMAP_V6_LIVE_TRANSPORT=stream` trên môi trường có đủ ngân sách CPU đã đo. Nếu Cloudflare báo 1102, xem outcome CPU trong Workers Metrics riêng với thời gian phản hồi. Có thể tạm dừng bằng `sportmap.v6_capability.live_enabled=false` rồi kiểm lại trước khi bật. [Giới hạn CPU Cloudflare](https://developers.cloudflare.com/workers/platform/limits/#cpu-time)

Luồng HTTP phía server đọc định kỳ PostgREST. Đây là quyết định triển khai V6 trên hạ tầng hiện dùng. Cần đo số đọc theo tài khoản, số kết nối đồng thời, p95 commit → UI và tải DB trước khi mở rộng. Hyperdrive không hỗ trợ `LISTEN/NOTIFY` và Worker hỗ trợ streaming response. [Giới hạn Hyperdrive](https://developers.cloudflare.com/hyperdrive/reference/supported-databases-and-features/) · [Cloudflare Streams](https://developers.cloudflare.com/workers/runtime-apis/streams/)

Theo dõi HTTP 429/503 của live, thời gian truy vấn, pool PostgREST, tỷ lệ reconnect và mức độ trễ trên điện thoại. Theo dõi p75 LCP, INP và CLS theo thiết bị bằng dữ liệu thực khi được phép thu. Đo độ trễ onboarding và số lần chỉnh lọc khi thử nghiệm với người dùng. Giữ dữ liệu khảo sát ở mức tác vụ và thời gian, tách thông tin cá nhân, tìm kiếm và góp ý.

## Hộp góp ý

- Người có quyền admin mở `/admin/feedback` để phân công, phân loại và trả lời. Gộp ticket trùng vào một ticket chính bằng mã UUID. Chọn **Đã giải quyết** cho ticket gộp. Nội dung và lịch sử của cả hai còn trong inbox.
- Ghi chú chỉ có ở hộp quản trị. Người gửi đã đăng nhập xem trạng thái và phản hồi ở `/feedback`. Khách gửi được, email là lựa chọn chủ động để người phụ trách có thể liên hệ ngoài app. Nội dung vi phạm ở kèo, hồ sơ hoặc chat dùng chức năng Báo cáo V5.
- Ảnh được xem trước ở máy, ghi lại thành PNG, xác minh và loại metadata ở server. Tải qua endpoint kiểm lại quyền chủ ticket hoặc admin. Giới hạn 512 KiB ảnh sau mã hóa lại, cạnh tối đa 640 px. Xóa ticket sẽ xóa ảnh và lịch sử xử lý gắn với ticket. Audit hệ thống giữ mã và lý do của thao tác xóa.
- Quản trị viên production hiện có phụ trách inbox. Lịch vận hành đặt một lượt đọc mỗi ngày làm việc và rà lại phiếu cùng ảnh sau 90 ngày tính từ lúc gửi. Quản trị viên nhập lý do và xác nhận xóa qua inbox tùy tình trạng xử lý. Sau khi xóa, đối chiếu audit và quyền mở ảnh. Lịch purge tự động và vòng đời bản sao chứa góp ý chờ xác nhận riêng. [Hộp quản trị](https://sportmap.dangthanhdat2372006.workers.dev/admin/feedback)
- Khi có thời hạn dọn hàng loạt được duyệt, DBA dùng `retention_days` trong khoảng 7–730. Đếm hàng trong `sportmap.v6_feedback` có `submitted_at < statement_timestamp() - make_interval(days => retention_days)`, chạy `sportmap.v6_purge_feedback(retention_days)` rồi ghi số đã xóa. Bộ đếm tần suất quá 24 giờ có tác vụ riêng sportmap-feedback-limits trong cấu hình Cron của repo. Sau khi thời hạn xóa phiếu được duyệt, DBA có thể đặt `sportmap.feedback_retention_days` trong phiên chạy `schedule-jobs.sql` để thêm lịch `sportmap-feedback-retention`. [SQL lưu và xóa](../../supabase/migrations/20261121000400_v6_feedback.sql)

## Lệnh xác minh

Từ repo Linux/WSL với Node 24 và pnpm 11, sau khi cài Playwright Chromium/WebKit:

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm test:auth
pnpm cf:build
pnpm cf:dry-run
pnpm --filter @sportmap/web exec node --test tests/v5-seats.native.test.mjs tests/v5-restore.native.test.mjs tests/v6-concurrency.native.test.mjs tests/v6-restore.native.test.mjs
```

Chạy `pnpm test:auth` cho từng profile V5 trên fixture mới để tách dữ liệu tên nhóm và tài khoản của từng lượt. Dùng `SPORTMAP_AA_UI=1 SPORTMAP_V2_UI=1 SPORTMAP_V3_UI=1 SPORTMAP_V5_LOCATIONS_UI=1 SPORTMAP_AA_WORKER=1` và đặt `SPORTMAP_V5_QA_PROFILE` lần lượt thành `chromium-390`, `chromium-1440` và `webkit-390`. Bài V5 và V6 dùng file vùng thử `.local/qa/ux-v3/source/regions.ndjson` từ bộ dữ liệu kiểm trước đây. [Hợp đồng dữ liệu vùng](ux-v3-handoff-2026-11-17.md) · [Hướng dẫn test repo](../testing.md)

### Tái tạo bài kiểm V6

1. Dùng `status=$(bash apps/web/tests/qa/v6-stack.sh start)` từ repo Linux. Đặt `SUPABASE_CLI` trỏ đến CLI nếu chưa có trên `PATH`. Script tạo thư mục tạm, project, network 127.0.0.1 và port dành riêng, áp schema và bật Auth/PostgREST/Storage. [Script setup và cleanup](../../apps/web/tests/qa/v6-stack.sh)
2. Đặt `SPORTMAP_V6_STACK_STATUS` bằng `$status`, `SPORTMAP_V6_SOURCE` là commit app đã build và `SPORTMAP_V6_EVIDENCE_DIR` là thư mục đầu ra riêng. Giữ `status.json` trong thư mục tạm có quyền riêng. Bộ thử tạo tài khoản test và nhập vùng, dùng kết nối web chỉ đọc. Chạy từng lượt để fixture giữ một khóa ingest xuyên bài.
3. Chạy `pnpm --filter @sportmap/web exec node tests/qa/v6-browser.mjs`. Dùng `SPORTMAP_V6_RUNTIME=workerd` cho bundle OpenNext. Chọn `SPORTMAP_V6_PROFILE=desktop` hoặc mặc định mobile, `SPORTMAP_V6_BROWSER=webkit` hoặc mặc định Chromium. `SPORTMAP_V6_RECORD=1` bật clip Playwright. Chạy thêm `tests/qa/v6-session-lifecycle.mjs` cùng lệnh `exec node` để kiểm hai tab, hết hạn phiên và theme hệ thống khi storage bị chặn.
4. Chạy `SPORTMAP_V6_RUNTIME=workerd pnpm --filter @sportmap/web exec node tests/qa/v6-follow-up.mjs` cho chín ca bổ sung. Chromium kiểm toàn bộ, gồm đường dẫn vào thiết lập và quay lại lời mời, giả lập API GPS, tiếng Việt IME, tải nền bản đồ, hết hạn offer, cập nhật chat/gợi ý và vòng đời linh vật. Dùng `SPORTMAP_V6_CASES=ON04,UI04,TH06,RT05,RT06,MC03 SPORTMAP_V6_BROWSER=webkit` cho phạm vi kiểm chéo. Quyền hệ điều hành, bàn phím và trình đọc màn hình cần chạy trên Android/iPhone thật. [Đối chiếu và biên nhận](v6-evidence/recheck-local/README.md)
5. Chạy `tests/qa/v6-mobile-layout.mjs` cùng lệnh `exec node`, với `SPORTMAP_V6_RUNTIME=workerd` và lần lượt `SPORTMAP_V6_BROWSER=webkit`, `chromium`. Kịch bản giả lập thay đổi chiều cao và độ lệch của visual viewport, safe area, hit target, điều hướng phím và cỡ chữ 200%. Kết quả thiết bị thật có biên nhận riêng. [Bằng chứng layout](v6-evidence/recheck-local/README.md#kiểm-tự-động)
6. Đặt `SPORTMAP_V6_BASELINE_WEB` tới `apps/web` của checkout V5 đã build và chạy `pnpm --filter @sportmap/web exec node tests/qa/v6-performance.mjs`. Bộ đo chạy V5/V6 trên cùng backend, luân phiên thứ tự, cùng máy và browser. Đặt `SPORTMAP_V6_MEASURE_NETWORK=throttled` để mô phỏng mobile CPU 4×, độ trễ 90 ms, tải xuống 200.000 byte/s và tải lên 93.750 byte/s. Có mẫu riêng cho ngữ cảnh mới và mở lại. Một tương tác lab đo một thao tác theo kịch bản. Bài đo RPC chèn dữ liệu tổng hợp trong transaction và quay lui ở cuối. Chạy `tests/qa/v6-live-load.mjs` với `SPORTMAP_V6_RUNTIME=workerd SPORTMAP_V6_LIVE_CYCLES=3` để kiểm 15 stream qua ba chu kỳ hết hạn và mở lại.
7. Với `SPORTMAP_V6_BASELINE_WEB` như trên, chạy `SPORTMAP_V6_RUNTIME=next pnpm --filter @sportmap/web exec node tests/qa/v6-overlay-performance.mjs`. Kịch bản tạo kết quả trống ở cả hai bản để bản đồ mở cùng vị trí và mức zoom. Đo khoảng cách khung hình, JS heap và thời gian sẵn sàng trong ba lượt mỗi bản. So trên thiết bị thật ở MC06. [Mẫu lab](v6-evidence/recheck-local/performance-overlay.json)
8. Sau khi lưu bằng chứng, chạy `bash apps/web/tests/qa/v6-stack.sh stop "$(dirname "$status")"`. Giữ riêng log có thông tin phiên, cấu hình và dấu vết test. Bàn giao ảnh, clip, log đã lọc và biên nhận.

Chạy thêm `SPORTMAP_V6_RUNTIME=workerd SPORTMAP_V6_LIVE_TRANSPORT=periodic pnpm --filter @sportmap/web exec node tests/qa/v6-navigation.mjs`. Chạy một lần với Chromium và một lần với `SPORTMAP_V6_BROWSER=webkit`. Kịch bản giữ chậm lượt mở Hoạt động để kiểm bấm tab liên tiếp, Back, lời mời, hai tab dùng chung snapshot và phiên hết hạn. Cùng cấu hình đó, dùng `tests/qa/v6-player-profile.mjs` để kiểm mở hồ sơ từ gợi ý và đăng nhập lại khi phiên hết hạn. [Bản vá chuyển tab](v6-evidence/production-navigation/README.md) · [Bản vá hồ sơ](v6-evidence/production-player-profile/README.md)

Chạy `tests/qa/v6-mobile-redesign.mjs` với cùng stack và lệnh `exec node`. Bộ kiểm làm nóng năm màn hình rồi chuyển 20 lần trong 10 giây, đếm RSC và POST Live. Mỗi lượt lưu biên nhận theo trình duyệt và chế độ Live. WebKit giả lập iPhone kiểm thêm vùng chạm, bề ngang 320 px, Pino mở Góp ý, Ẩn linh vật, Giảm chuyển động và nút Lưu hồ sơ. Dùng `SPORTMAP_V6_LIVE_TRANSPORT=stream` để kiểm thêm chế độ stream. Mở đúng phiên bản Cloudflare và kiểm trên iPhone vật lý để nghiệm thu Error 1102 trên hạ tầng thật. [Kịch bản Playwright](../../apps/web/tests/qa/v6-mobile-redesign.mjs)

## Vòng thiết bị thật và tác vụ người dùng

Khi đến lượt kiểm thủ công, dùng tài khoản thử trên đích cô lập có HTTPS. Ghi commit, build, hệ điều hành, phiên bản trình duyệt, thiết bị, cấu hình chuyển động và mạng trước khi chạy. Dùng cùng bộ kèo và quyền khi so hai build.

1. **UI03, RE03.** Trên iPhone Safari và Android Chrome, mở ô tìm, bộ chọn khu vực, bản đồ và góp ý khi bật bàn phím. Chạm các nút áp dụng, gửi và đóng, kiểm hàng điều hướng và mép an toàn. Thử cho phép, từ chối và thu hồi vị trí, đưa app xuống nền rồi mở lại, đăng xuất qua tab khác và đổi theme.
2. **TH05.** Dùng VoiceOver hoặc TalkBack để đi hết vòng focus của hộp thoại, nghe tên nút, lỗi trường, trạng thái kết nối và kiểm focus khi đóng. Phóng to, tăng cỡ chữ, đổi chế độ giảm chuyển động và thử lại thao tác chính.
3. **MC06.** Mở bản đồ trên khám phá khi live đang chạy, zoom/pan, đóng và mở lại, đo khoảng cách khung hình, JS heap, request và thời gian bản đồ sẵn sàng khi công cụ cho phép. Ghi số lượt và điều kiện cho từng bản.
4. **UI06.** Người thử tự tìm kèo, đổi khu vực, đọc lý do gợi ý, xin suất, sửa hồ sơ, đổi theme và gửi góp ý. Ghi thời gian, lỗi và điểm cần trợ giúp theo từng tác vụ. Dùng riêng người mới và người quay lại nếu có thể. Cất ảnh hoặc clip đã bỏ dữ liệu tài khoản thật cùng biên nhận.

## Nguồn minh họa

Linh vật WebP là ảnh render đất sét mềm của ghim bản đồ xanh bạc hà vẫy tay, có mặt kem và giày dây cam. Ứng dụng tải khi cần, dùng CSS chuyển động ngắn theo trạng thái và icon ghim làm fallback. Khám phá dùng trọn chiều ngang cho kết quả khi đóng bản đồ. [Ảnh linh vật](../../apps/web/public/v6/companion.webp) · [Prompt tạo ảnh](v6-prototype/README.md)
