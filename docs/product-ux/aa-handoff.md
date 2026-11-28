# AA — bàn giao local, 17/11/2026

**Cập nhật phát hành 17/11/2026:** theo chỉ thị mới của chủ dự án, đã áp dụng ba migration và deploy source `46957d5` lên Worker staging phiên bản `b797e2db-2209-404e-b3c2-5a669ddb420f`, 100% traffic. Smoke hosted với Supabase thật và MapLibre/OpenFreeMap thật đạt; dữ liệu cũ/quyền admin giữ nguyên, actor thử đã xóa. [Báo cáo phát hành, ảnh, giới hạn và rollback](aa-staging-release-2026-11-17.md) là trạng thái mới nhất. Các ghi nhận “chưa deploy/hosted” bên dưới là lịch sử nghiệm thu local trước chỉ thị phát hành, không còn mô tả trạng thái runtime hiện tại.

## Trạng thái phát hành

Ngày 17/11/2026, theo chỉ thị rõ ràng của chủ dự án, đã merge toàn bộ nhánh `codex/ux-product-coherence` tới `559bc5b` vào `staging` bằng merge commit riêng. Nền trước merge là `781e04545a321496d1fb80bb6d7e5ce0f3997885`, được giữ bằng annotated tag `staging-before-aa-20261117`. Đây là thay đổi nhánh Git, **chưa migration/seed hosted hoặc deploy Worker AA**. URL staging vẫn là bản trước AA; không dùng ảnh local làm bằng chứng đã phát hành. Cloudflare Access/Auth/admin/credentials không thay đổi. Các ghi nhận “chưa push/merge” trong báo cáo chặng bên dưới mô tả trạng thái trước chỉ thị merge này.

### Hoàn tác merge trên Git

Merge có parent thứ nhất là staging cũ và parent thứ hai là toàn bộ nhánh AA. Có thể dùng `git revert -m 1 <SHA-merge-AA>` rồi push `staging` để tạo commit hoàn tác, giữ nguyên lịch sử; không reset/force-push nhánh dùng chung. Tag trước AA là mốc source, không phải backup database hay Worker deployment. Sau merge đã đối chiếu source ứng dụng, tests, migrations và rollback với nhánh AA: không có thay đổi hay mất file; bổ sung duy nhất là cập nhật tài liệu trạng thái merge.

Nếu sau này đã deploy hoặc bật migration/policy AA, revert Git riêng lẻ chưa đưa web/database về bản cũ: cần rollback Worker và gate/policy theo phần Rollback bên dưới. Các cột dữ liệu AA được giữ lại, không drop để hoàn tác giao diện. GitHub workflow hiện tại không có deploy job; merge lần này không chạy CLI deploy hoặc migration hosted.

Đặc tả: [AA đầy đủ](aa-prompt.txt). Quyết định và privacy matrix: [implementation plan](aa-implementation-plan.md). [Đối chiếu đầy đủ mục 1–15](aa-acceptance.md) ghi yêu cầu, bằng chứng và ngoại lệ. [Wireframe](aa-wireframes.html) là phương án thiết kế; ảnh trong `aa-evidence/` là app Next thật trên dữ liệu thử nghiệm cô lập.

## Đối chiếu lại bản AA người dùng chỉ định

Ngày 17/11/2026 đã đọc toàn bộ `D:\SPORT-LIFE-UX-PROMPT-CODEX-6.1-SOL.txt` và đối chiếu với bản đặc tả trong repo. Hai file giống hệt từng byte, SHA-256 `B4FBED07609DE268D3C2AF435791F010730AE8660879379F9610BF9993E2374B`.

Lượt kiểm tra lại phát hiện hai thiếu sót triển khai mà checklist PASS trước đó chưa phản ánh đủ: lỗi server của editor mới dẫn đến section thay vì từng trường, và empty state có hai thao tác cùng bỏ lọc trình độ. Đã bổ sung lỗi tại trường/nhóm dữ liệu cụ thể, thông báo tiếng Việt, `aria-invalid`/`aria-describedby`, mở section lỗi và focus đúng control từ summary; lỗi domain chỉ rõ môn liên quan. Nút bỏ lọc trình độ trong empty state được giữ một bản. Không đổi RPC/schema/quyền hoặc phát hành.

Browser regression mới cố ý gửi nickname quá dài, khoảng trình cầu lông sai và lịch rảnh sai qua Server Action thật, kiểm lỗi inline, summary focus, mở section đóng, giữ input và lưu thành công sau sửa. Bổ sung ca empty state chỉ có một thao tác bỏ trình độ và request sau đó không còn domain filter. Kiểm riêng GPS giờ có assertion cho URL ứng dụng, console trình duyệt và stdout/stderr ứng dụng local, bên cạnh payload/storage/history; không coi đây là kiểm hệ thống log hosted.

Visual review còn phát hiện WebKit có thể focus ô lỗi nhưng chưa cuộn tới ô đó. Thao tác từ summary nay đưa control vào giữa vùng nhìn thấy, không thêm timeout hay can thiệp route scroll restoration; browser kiểm cả focus và viewport. Ảnh lỗi tại trường trên [desktop](aa-evidence/profile-field-errors-desktop.png) và [WebKit mobile](aa-evidence/profile-field-errors-webkit.png) dùng dữ liệu synthetic local.

Commit sửa bổ sung: `644747c`. Đã chạy lại typecheck/build, 129 unit/DB không skip, hồi quy HTTP/business/browser (~145 giây), AA UI/responsive/native zoom (~159 giây), cf:build/sample dry-run và Worker AA (~27 giây), đều PASS. Sau điều chỉnh focus cuối cùng đã rebuild và chạy lại Chrome/WebKit Worker với assertion ô lỗi nằm trong viewport. Không chạy lại Leaflet vì không sửa provider; bằng chứng Leaflet trước đó vẫn có giới hạn live OSM như đã ghi.

Do đó không dùng tuyên bố “100% local” cũ làm bảo đảm không còn lỗi hay đã nghiệm thu toàn bộ AA. Kết quả phía dưới có phạm vi cụ thể; các giới hạn môi trường/người tham gia và các bước phát hành chưa thực thi vẫn còn nguyên.

## Các chặng và thay đổi

- **A — PASS local:** xác minh base/working tree, baseline 120 unit/DB, production build và HTTP/browser; lưu wireframe, ảnh và geometry. Các kết luận từ source được phân biệt với quan sát trình duyệt.
- **B — PASS local:** bỏ map/list dock và mapReturn. Một applied filter tạo query, draft trong dialog Áp dụng/Hủy; quick filters áp dụng ngay. Country browse không cần GPS; quanh điểm yêu cầu tâm rõ ràng, radius 1/3/5/10 km. Hủy bỏ nháp; pan/zoom không query. Giữ source Sân, paging/recovery, stale-response protection, Back/Forward/detail/card focus và scroll. Một refresh ở mỗi màn chính.
- **C — PASS local:** DeviceLocation có shape riêng, self marker/vòng sai số và nút 44px trong map. Chỉ “Tìm quanh đây” mới tạo tâm làm thô 0,01°; chỉ Áp dụng mới tìm. Không GPS chi tiết trong request, storage, history hay profile. `/account` đọc hồ sơ, `/account/edit` chỉnh từng phần, redirect link cũ giữ context allowlist. Tên/avatar dẫn thẳng trang cá nhân; menu giữ settings/logout/admin/moderator đúng server. Public projection chỉ cho thành viên, private/no-store, không email/auth ID/private note/current GPS. New public preset chỉ xuất bản lúc Save; old hidden/area và consent ảnh giữ nguyên. Public card không biến mất sau 20 giây; open/contact/avatar kiểm lại hidden/block ngay cả grant cũ. Anonymous/radar giữ chính sách riêng.
- **D — PASS local:** catalog/validator/schema/RPC/UI xuyên suốt đủ chín môn; legacy bốn mã không quy đổi. Bi-a Pool/Carom và format riêng; cầu lông mô tả cộng đồng SportMap; tennis self/NTRP chưa xác minh; pickleball DUPR singles/doubles, NR riêng; bóng đá 5/7/11 và tuyển vị trí giữ; bóng rổ 3v3/5v5; chạy pace giây/km/cự ly/cách chạy; xe tốc độ/cự ly/địa hình/xe/đi nhóm; bơi kiểu/cự ly/pace100m/môi trường, không chứng nhận an toàn. Lọc ngày/giờ bắt đầu theo timezone sân, [start,end), overnight rõ, horizon 30 ngày; query/cursor versioned. Weekly availability nhiều ngày/khoảng, flexible và timezone, legacy thiếu giờ vẫn unknown. Form giờ HH:mm 24h độc lập locale trình duyệt.
- **E — PASS trong phạm vi tự động local:** unit/DB, HTTP/actions, browser/regression/responsive, ảnh và số thao tác bên dưới. Các kiểm chứng ngoài môi trường này vẫn được liệt kê riêng, không báo đã chạy.

Các file chính: `modules/map/{explore,discovery-filters,discovery-memory,discovery-query,location-types,area-filter}`, map providers/hook; `modules/players/{finder,profile-edit-form,profile-summary,actions,visibility-quick-toggle}`; `modules/games/{sport-domain,sport-domain-editor,domain-filter,time-domain,time-fields,creation-*,schedule-*}`; `i18n/sport-domain-vi.json`; shared PageContainer/PageHeader/dialog/scroll; account/menu/public-profile routes; ba migration và rollback; tests và docs. Danh sách chính xác trong Git, không sửa UI admin hoặc viết lại chat/participation.

## Kiểm chứng thực tế

Môi trường: Node 24.22.2, pnpm 11.25.0, Linux filesystem trong Ubuntu WSL. Source chính ở `D:\sport_map_vibe`, mirror Linux có dependency riêng. Unit/HTTP Node dùng PGlite/PostGIS; lượt Worker riêng dùng PostgreSQL 17/PostGIS thật trong container mới. Auth/PostgREST là mock cô lập của fixture, không phải Supabase hosted.

- `pnpm typecheck` — PASS.
- `pnpm build` — PASS, production Next.
- `pnpm test` — 129 PASS, 0 fail, 0 skip. Bao gồm AA schema cũ khi gate tắt, chín môn TS/DB cùng catalog, source/system/format/range/rating/pace, time/weekly timezone/DST, auth destination, preflight capability/ACL và regression socket bị ngắt giữa transaction. Test mới tái hiện adapter bị kẹt trước sửa; sau sửa client tiếp theo chạy được và không thấy dữ liệu chưa commit.
- Bốn bài AA DB riêng — PASS: policy/projection/hide/block/anonymous/rollback; catalog và full roundtrip; pre-AA schema compatibility; time/availability. Sửa điều kiện domain của kèo giữ history/revision/reconfirmation và tạo đúng một thông báo cho người đã tham gia; stale/IDOR bị từ chối.
- Đã kiểm thêm mixed-version: gọi RPC profile v2 cũ khi AA đang bật không xóa assessments hoặc weekly availability đã lưu bằng v4. NR trong đúng hệ/thể thức chỉ xuất hiện khi bật include-unclassified; tắt lựa chọn, khác namespace/source/version/format vẫn loại, cả TS và SQL cùng kết quả. Không quy NR thành số 0 hoặc beginner.
- HTTP + browser regression — PASS (~142 giây cho lượt ghi nhận): Chrome desktop, Pixel 7 giả lập, WebKit iPhone 13 giả lập. Immediate nav/slow skeleton/reduced motion, apply/cancel/null/stale/source/pagination/cursor/map fallback/Back-detail-scroll; self location lỗi/callback muộn/GPS payload; direct message host/Finder, request/consent/block; xin suất/phê duyệt/waitlist/pair/deadline; password/signup/recovery/origin; admin guard giữ nguyên.
- AA UI — PASS Chrome desktop và WebKit iPhone 13: Save thật, invalid range giữ input, new public preset/hidden, public card qua 21 giây, expired grant/current authorization, chín form, chạy pace roundtrip/query/card, đổi môn reset, unsaved Link navigation. Back, Forward và history.go(-2) khi form bẩn được kiểm cả hủy và đồng ý: hủy giữ input, không unmount editor hoặc thêm sentinel vào history; hash trong editor không gây cảnh báo rời trang. Giờ 24h và giờ sai được kiểm lại sau visual review.
- Responsive — PASS Chromium/WebKit × 360/390/768/1024/1440 × light/dark × bảy route. Không overflow ngang, title cùng mép header, bốn nav links, một refresh/màn chính, focus trap/24 lần Tab/Escape/restore focus, reduced motion. Tổng 140 trạng thái route và 20 dialog contexts; không coi đây là 140 test độc lập hay thiết bị thật.
- Zoom mô phỏng reflow/font và **native Chromium tab zoom 200% — PASS**. Fixture riêng dùng `chrome.tabs.setZoom(2)`/`getZoom=2` trong profile Chromium cô lập: CSS viewport 1440→720, devicePixelRatio 1→2, root font vẫn 16px, visualViewport.scale=1. Bảy route × sáng/tối (14 trạng thái), không overflow, dialog keyboard/footer dùng được. Không dùng CSS zoom hoặc pinch emulation để nhận kết quả này; không xác nhận zoom UI của Safari/điện thoại vật lý.
- Leaflet — PASS production build riêng, Chromium desktop/WebKit iPhone 13: tile fixture decode, marker/vòng sai số riêng, coarse search đúng thao tác, không GPS chi tiết trong payload/storage/history, callback muộn, lỗi vị trí và fallback khi tile bị chặn. Nút zoom đã sửa từ 30px thành 44px trên desktop và touch; selector đủ specificity để không bị CSS Leaflet ghi đè. Raster tile thật OpenStreetMap chưa tải được từ môi trường này (HTTP/browser đều lỗi kết nối); không báo live tiles PASS.
- `pnpm cf:build` và `pnpm cf:dry-run` — PASS **local, cấu hình mẫu** `wrangler.jsonc`, không deploy. OpenNext sinh Worker bundle và Wrangler kết thúc `--dry-run: exiting now`. Không dùng kết quả sample để nhận pilot bindings/hosted AA đã được nghiệm thu. OpenNext vẫn có cảnh báo Node middleware experimental vốn có của runtime; cần staging smoke riêng khi phát hành.
- Worker runtime — PASS hai lượt liên tiếp trên **Workerd + Hyperdrive local + PostgreSQL 17/PostGIS thật**. Fixture chuẩn bị phiên Auth synthetic bằng Node HTTP hiện có, dừng Node rồi chạy bundle OpenNext qua `wrangler dev --local` trên cùng loopback origin. Chrome/WebKit chạy lại profile Save/errors/weekly hours, public projection/quyền hiện tại/hidden, chín form, tạo chạy bộ/pace, Back/Forward/multi-entry. HTTP Worker từ chối domain/horizon sai với 400/no-store, query hợp lệ trả kèo vừa tạo, guest profile redirect login. Giữ nguyên CSP/Auth/RPC guards và sample rate limits; không dùng pilot credentials hoặc remote bindings. [Kết quả](aa-evidence/worker-runtime-results.json), [ảnh app chạy trên Worker](aa-evidence/worker-profile-desktop.png).

Lượt Worker dùng image local đã có `public.ecr.aws/supabase/postgres:17.11.0.011`, `--pull=never`, container tên UUID riêng, không mount volume có sẵn và chỉ publish port loopback. Sau test container tự dọn; hai stack Supabase dev/QA đang có không bị reset/seed/stop. Cron không tự chạy job trong fixture, nghiệp vụ sweep được kiểm riêng. Các lần thử Hyperdrive với PGlite không ổn định không được tính PASS; kết luận runtime lấy từ PostgreSQL thật, có session backend độc lập.
- `git diff --check` — PASS.

Log chi tiết local ở `.local/qa/aa/{typecheck,build,profile-db,regression,final-ui,leaflet-build,leaflet-browser,cf-build,cf-dry-run,worker-native,socket-fixture}.log`, unit ở `.local/qa/password-auth/unit.log`. [Lệnh chạy lại từ repo](../testing.md#aa--local-chưa-phát-hành-17112026). Không tính bài skip hoặc các lượt thử fixture/live tile thất bại như passed.

Các commit local: `6280e2e` kế hoạch, `e182977` baseline/wireframe, `06ce226` discovery/profile/GPS có gate, `0f0938f` domain chín môn/lịch/kiểm thử, `618d1ef` focus/touch và QA ban đầu, `e04ea02` guard history/NR/Leaflet và native zoom, `4af2cc5` runtime Workerd/PostGIS thật và hồi quy socket bị ngắt. Dùng `git log 781e045..HEAD --oneline` để xem toàn bộ. [Git diff --stat](aa-evidence/git-diff-stat.txt) ghi thay đổi so với base, loại chính file thống kê khỏi phép đếm để tránh tự tham chiếu. Không có push nào trong AA.

Lượt hoàn thiện bổ sung sau `618d1ef`: `app/form-history-guard.tsx` theo dõi chỉ index/session trong history, không ghi dữ liệu form/GPS; capture popstate trước router để hủy traversal khi cần, giữ nguyên các trường Next/discovery. Không thêm history sentinel hoặc scroll restorer. Native zoom chỉ dùng extension tạm trong browser test, không cài vào trình duyệt người dùng hay bundle sản phẩm. Leaflet kiểm bằng build `--webpack` riêng vì dependency symlink của sandbox không nằm trong root Turbopack; source main vẫn `pnpm build` theo repo.

Visual review Leaflet bổ sung: vector pane mặc định nằm dưới marker sân, làm chấm tự xem bị che khi đứng ở sân. Self dot nay nằm trên marker pane, accuracy ring vẫn theo khoảng cách thật; test kiểm self ở giữa camera và trong viewport, thứ tự layer, không chỉ đếm DOM. Nền ảnh Leaflet là tile PNG fixture có chủ đích; không coi đó là street map provider đã tải thành công.

## Bằng chứng trước/sau

Ảnh chỉ chứa dữ liệu synthetic local. Baseline lấy đúng source `781e045`; owner baseline chưa có hồ sơ, after đã được fixture tạo, vì vậy không dùng hai ảnh đó để tuyên bố đo layout cùng nội dung. Full-page screenshot có thể chụp bottom nav cố định giữa ảnh dài; ảnh `viewport` thể hiện đúng màn nhìn thấy.

- Discovery desktop trước: [ảnh](aa-evidence/before-chromium-1440-discovery.png); sau: [ảnh](aa-evidence/after-chromium-1440-discover-viewport.png).
- Discovery mobile trước: [WebKit](aa-evidence/before-webkit-390-discovery.png); sau: [WebKit](aa-evidence/after-webkit-390-discover-viewport.png).
- Account trước: [ảnh](aa-evidence/before-chromium-1440-account.png); trang cá nhân sau: [desktop](aa-evidence/after-chromium-1440-profile-viewport.png), [mobile](aa-evidence/after-chromium-390-profile-viewport.png).
- Editor cũ: [mobile](aa-evidence/before-webkit-390-editor.png); bộ lọc mới: [mobile](aa-evidence/after-webkit-390-filters.png); dark: [desktop](aa-evidence/after-chromium-1440-discover-dark.png).
- Kiểm chứng bổ sung: [native zoom 200%](aa-evidence/chromium-native-zoom-200-filters.png), [số đo zoom thật](aa-evidence/native-zoom.json), [Leaflet self marker](aa-evidence/leaflet-Desktop-Chrome-mock-self.png). Nền Leaflet trong ảnh là tile fixture để kiểm provider/marker, không mô tả thành bản đồ đường phố thật đã tải được.

Số thao tác được ghi bằng Chromium 1440: click/select/fill/Back mỗi lần tính một, không tính setup/assertion/scroll/hộp thoại quyền hệ điều hành. [Raw trước](aa-evidence/before-journeys-before.json), [raw sau](aa-evidence/after-journeys-after.json). Đây không phải usability test hoặc phép đo thời gian/conversion.

Lượt đo lại hành trình trước dùng Git archive riêng của base và Next production `--webpack` vì Turbopack từ chối dependency symlink ngoài workspace archive; không sửa base hoặc source hiện hành để tạo kết quả. Không so hiệu năng hai bundler. Lượt baseline A ban đầu và build bản mới vẫn dùng script `pnpm build` của repo.

- Tìm cầu lông tối mai 18–21 gần sân: trước không hoàn tất (UI không hỗ trợ ngày mai + khung giờ); sau 9 thao tác tạo query đúng. Không khẳng định luôn có kết quả.
- Đổi vùng rồi quay lại: trước 5 thao tác nhưng Map → Danh sách mất vùng vừa chọn; sau 4 thao tác đổi vùng rồi history Back giữ đúng vùng/giờ. Hai cách tương tác khác nhau, không suy phần trăm tăng tốc.
- Sửa trình độ bi-a từ trang cá nhân: trước 3 thao tác lưu legacy advanced; sau 3 thao tác lưu hạng trong Pool v1 do chủ hồ sơ chọn. Không coi hai hệ trình độ tương đương.
- Ẩn hồ sơ từ trang cá nhân: trước 3, sau 1, cả hai xác nhận bằng DB.
- Xem vị trí của tôi: trước chỉ recenter camera gần đúng, chưa hoàn tất tiêu chí self-marker/accuracy; sau 2 thao tác với quyền được mock đã cấp, có self marker và vòng sai số riêng, chưa áp dụng search.

Geometry baseline H1 desktop x: Discovery 64,5px, Account/editor 408,5px, Players 296,5px. Sau cùng một PageContainer/title mép header; [measurements](aa-evidence/after-measurements.json) ghi 140 trạng thái và không có lỗi alignment/overflow. Baseline control count 18/1/22/13 là số control ban đầu, **không** phải số bước hành trình. Sau kiểm đúng một refresh trên bốn màn chính; bỏ map/list dock, restart refresh trùng và Bạn cùng gu.

Visual review đã tìm và sửa broken avatar, bio bị bó hẹp trên mobile, focus Tab rời dialog, định dạng thứ khác ICU gây hydration WebKit, và ô giờ AM/PM. Scroll cleanup từng ghi đè vị trí route cũ cũng đã được tái hiện/sửa và kiểm bằng paging/detail/back. Không tắt animation hoặc content-visibility chỉ để né lỗi.

## Migration và ranh giới tương thích

Theo thứ tự, chỉ file additive mới:

1. `20261117000100_aa_profile_policy.sql`: capability inactive, projection/current authorization và wrapper/backups các function cũ.
2. `20261117000200_aa_sport_domains.sql`: catalog, assessments cột JSONB, validator/constraint/RPC v3, reader grants. Không chuyển mã legacy.
3. `20261117000300_aa_time_availability.sql`: weekly availability, time matcher, RPC v4/Finder, domain editing/history; capability hoàn chỉnh domainVersion/timeVersion 1.

`SPORTMAP_AA_ENABLED=false` mặc định; DB `ready=false,profile_policy=false`. App AA bật mà capability thiếu/không ready thì fail closed; preflight kiểm phiên bản và ACL RPC mới. Gate tắt không query cột/function AA trên schema cũ. Endpoint/signature cũ giữ, old modes và ảnh consent không backfill thành public. PostgREST được yêu cầu reload schema sau migration.

## Phát hành sau khi được chỉ thị

Các bước sau là runbook, **chưa thực thi hosted**:

1. Xác nhận riêng project/URL staging, migration ledger, backup DB và phiên bản app rollback. Không dùng `supabase db reset`, seed hoặc SQL QA trên hosted.
2. Cài ba migration mới đúng thứ tự khi app flag còn false; đối chiếu ACL/search_path, reader permissions và PostgREST schema reload. Không đổi exposed schemas hay Auth/Access để thuận tiện test.
3. Trên backend local cô lập đủ schema, bật policy để chạy toàn bộ lệnh AA ở `docs/testing.md`. Hosted rollout có thể bật DB policy trước app trong cửa sổ kiểm soát; policy này cũng thay hành vi các RPC cũ, nên không coi nó chỉ là cờ UI.
4. Khi được duyệt phát hành, operator kích hoạt singleton `sportmap.aa_capability` (`ready=true,profile_policy=true`) và cấu hình `SPORTMAP_AA_ENABLED=true` cho **đúng staging**; dùng preflight sẵn có `pnpm check:pilot:web`. Không đưa credentials lên argv/Git. Capability hoàn chỉnh phải có version/domainVersion/timeVersion cùng 1.
5. Build/check runtime Workers theo runbook hiện hữu, trên Linux filesystem:

   ```sh
   pnpm cf:build
   pnpm --filter @sportmap/web exec wrangler deploy --config wrangler.pilot.jsonc --keep-vars --dry-run
   ```

   Cấu hình pilot/credentials nằm ngoài Git; không thay bằng sample `wrangler.jsonc`. Dry-run không phải deploy. Kiểm tra route/bindings/flags đúng staging rồi mới thực thi lệnh phát hành được cho phép.
6. Smoke AA qua Worker bằng guest/owner/member/blocked: discovery/Back/filters, login return context, profile/avatar/privacy, cả chín môn và legacy, chat/xin suất/admin. Không chạy hosted load/seed để lấp checklist. Nếu có lỗi bật gate/policy thì rollback dưới đây.

## Rollback

Tắt app `SPORTMAP_AA_ENABLED`, tắt DB policy/ready, sau đó quay app về release trước AA. Tắt policy có chủ đích ngừng discovery public theo quy tắc mới, không xóa hồ sơ.

Các file `supabase/rollback/20261117000300_aa_time_availability.sql`, `...000200_aa_sport_domains.sql` tắt capability, giữ dữ liệu. `...000100_aa_profile_policy.sql` còn khôi phục function canonical từ private backups trong transaction. Giữ cột assessments/weekly schedule/history mới để không mất thông tin người dùng; không drop hoặc tự chuyển dữ liệu về bốn mã. Canonical function rollback đã được kiểm trong DB cô lập. Việc mở lại AA sau rollback phải rà soát wrapper/capability, không chỉ bật flag cũ.

## Giới hạn chưa kiểm chứng

- Chưa phát hành AA: chưa hosted Worker AA smoke, pilot-specific dry-run hoặc hosted migration/rollback. Local OpenNext build/sample dry-run và runtime Workerd/Hyperdrive với PostgreSQL thật đã PASS; vẫn cần bước phát hành riêng theo chỉ thị, không phải chứng cứ production hiện tại.
- Native Chromium zoom đã kiểm; chưa bàn phím ảo/permission prompt hệ điều hành, thiết bị vật lý hoặc phiên test với người thật. Không có số liệu conversion/tốc độ cải thiện, không kết luận toàn bộ WCAG chỉ bằng fixture. Đề xuất usability với một người mới và một người chơi có kinh nghiệm khi có người tham gia, theo năm hành trình đã ghi.
- Unsaved guard đã kiểm Link, Back/Forward/multi-entry trong cùng app trên Chromium/WebKit; native beforeunload bảo vệ rời document. Không tuyên bố mọi extension/router bên ngoài hoặc mọi browser đều đã test, không lưu bản nháp hồ sơ vào storage để né giới hạn.
- Browser location fixture dùng mock permission/tile để kiểm privacy/state/fallback cho cả MapLibre/Leaflet; live raster tile OSM không truy cập được từ môi trường này. Camera/tile/search region vẫn có thể tiết lộ khu vực; chỉ GPS chi tiết self được giữ client.
- Chín môn đã có roundtrip/query/validation ở DB và kiểm form browser; hành trình tạo kèo browser hoàn chỉnh dùng Chạy bộ, không nhận đã chạy đủ chín hành trình tạo/sửa kèo bằng browser. Worker kiểm các luồng AA đại diện trên PostgreSQL thật, Auth vẫn synthetic; toàn bộ hồi quy nghiệp vụ chạy qua fixture Next Node riêng. Log GPS được kiểm ở console/stdout/stderr local, chưa kiểm pipeline log hosted.
- Catalog sân không được xác nhận phủ toàn quốc; “Toàn Việt Nam” là phạm vi query. Các mô tả trình độ cộng đồng là quy ước SportMap, không phải chuẩn quốc gia hay badge chứng nhận.

Nguồn chuyên môn đã đối chiếu khi triển khai: [USTA NTRP](https://www.usta.com/en/home/play/adult-tennis/programs/national/usta-ntrp-ratings-faqs.html), [DUPR rating](https://www.dupr.com/es/post/whats-my-dupr-check-your-rating-and-what-each-level-means), [W3C target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html). 44px là lựa chọn thiết kế chính, không được mô tả là mức AA bắt buộc 44px. Phương pháp zoom thật dùng [Chrome Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-setZoom) trong [persistent Chromium test context](https://playwright.dev/docs/chrome-extensions).
