# UX V3 — bản sửa local ngày 17/11/2026

**Cập nhật sau phát hành:** V3 đã lên staging từ `525ca94`. [Receipt, kiểm tra hosted và rollback](ux-v3-staging-release-2026-11-17.md). Các trạng thái local/chưa commit/chưa deploy bên dưới là bản ghi lịch sử trước phát hành; không thay thế release receipt.
Baseline `staging` sạch, local và remote cùng `04fc7f068105552bd86f2e0c9256577de02d9c11`. Nhánh sửa: `codex/ux-v3-mobile-location`. Đây là bản local để review; chưa push, merge, deploy, chạy migration hay nhập catalog trên hosted. AA/V2 staging và các bằng chứng phát hành trước không có nghĩa V3 đã phát hành.

## Nguyên nhân và thay đổi

- **Lưu hồ sơ:** tái hiện trên Chromium touch và WebKit touch với hồ sơ mới, chưa mở các mục: native required `city` trong details đóng phát lỗi `invalid form control ... is not focusable`. `profile-edit-form.tsx` thống nhất validation trước action, mở mục lỗi, đưa focus tới summary/field và có link sửa. Trang edit mở sẵn phần bắt buộc còn thiếu; tách Khu vực chơi khỏi Lịch chơi. Lỗi RPC, phiên, mạng và hệ thống có mã riêng, không còn `fields:[]` không có giải thích. Không kết luận mọi trường hợp lưu cũ đều hỏng.
- **Mất kết nối khi submit:** đã tái hiện abort request trình duyệt → Server Action làm React đi vào trang lỗi và mất form, trước khi server có thể trả lỗi RPC. Profile/creation giữ action fallback SSR, khi hydrate submit qua client boundary bắt lỗi transport, giữ draft và chặn gửi trùng khi pending. `unstable_rethrow` theo tài liệu Next cài trong repo giữ nguyên redirect/framework errors. Regression chặn POST thật tại browser, xác nhận profile giữ bio, creation giữ ngày/nội dung/venue ID và DB không thay đổi; kiểm thêm lỗi RPC 08006/P0001 và phiên hết hạn.
- **Menu:** Chromium touch baseline đi Cài đặt thành công; WebKit touch baseline phát `focusout relatedTarget=null`, đóng details trước click và vẫn ở `/`. `account-menu.tsx` không đóng vì blur null; outside pointer và Escape vẫn đóng. Links/form thực hiện action rồi đóng. Header/nav không prefetch trang riêng tư; logout xóa session và revalidate layout để Back không hiện bản cache chủ hồ sơ. Không dùng timeout, force click hay đổi z-index để che lỗi.
- **Khám phá:** ô tên luôn hiện trước map, query thật trên `g.title_vi/title_en` và `v.name`; từ/alias tên nguồn sân công cộng cũng được đối sánh. Query AND với môn, ngày, trình độ sparse V2 và vùng, lọc trong SQL trước phân trang. Clear chỉ xóa tên. URL/history/cursor bao gồm bộ lọc; SSR đọc URL, Back/reload phục hồi. Đổi collection bỏ venue ID để tránh ràng buộc sai. Không có default format/discipline ngầm.
- **Tạo kèo:** picker riêng có tìm tên, khu vực, danh sách phân trang và map tùy mở; xác nhận venue ID thật. Không fallback dòng đầu. Một dialog, không form lồng, Enter tìm kiếm không đăng kèo. Giữ ngày/nội dung/số người/trình độ khi hủy/chọn lại. Đổi môn giữ sân còn hỗ trợ, xóa sân không hỗ trợ có hướng dẫn. Server kiểm lại public/sport/timezone; sân bị ẩn trước submit trả field error và giữ draft. Lời rủ giữ ràng buộc khu vực rõ ràng, áp dụng ở server trước LIMIT.
- **Bạn chơi:** union `all | region | radius`, không lấy tâm tỉnh + 3 km. Sparse criteria V2 khớp trong SQL trước LIMIT. Vùng hành chính dùng polygon tham khảo, radius dùng điều kiện gần vùng chơi coarse; thay mode thay vùng, không giao ngầm city cũ. Giữ kết quả cũ kèm trạng thái cập nhật/lỗi và yêu cầu bấm Tìm bạn khi đổi điều kiện. URL chỉ giữ điều kiện tìm; không giữ kết quả, grant, play cell hay private note. AA tắt dùng đường radius cũ trong `legacy-finder.tsx`, không đổi quyền cũ; form cũ được action tương thích tiếp nhận qua RPC cũ. V3 staging cần AA/profile/search capability đã bật theo V2.
- **Map mobile:** một nút nổi Lọc trên bản đồ ở Khám phá/Bạn chơi. Desktop dùng toolbar/panel. Sheet native dialog có draft/Hủy/Áp dụng, inert, trap focus, scroll lock, visual viewport và safe area; chưa có tâm không Áp dụng. GPS chỉ xin khi người dùng bấm; Về vị trí của tôi đổi camera, Tìm quanh đây mới đặt tâm coarse. Marker không đặt tâm. Chuyển breakpoint giữ draft và chỉ có một provider đang mount.
- **Focus khi đóng map:** lượt live tìm được launcher bị unmount khi mở sheet, khiến opener ref trỏ node rời DOM. Giữ launcher trong DOM với `hidden` và CSS tương ứng; đóng/Hủy/Escape trả focus về đúng nút. Regression kiểm focus sau mỗi lần đóng qua các breakpoint.
- **Marker:** pin trung tính 24px trong hit target 44px; selected có halo và `aria-pressed`. Gom theo khoảng cách chiếu màn hình để hit target không chồng mơ hồ; cluster đếm sân và mở danh sách tên để chọn, kể cả cùng tọa độ. Số kèo nằm trong tóm tắt sân, không thành hàng đĩa “1”. MapLibre/Leaflet dùng chung grouping/render/accessible name, giữ attribution và nút provider.
- **Leaflet chọn sân:** regression tạo kèo bằng marker bắt được tap thành đặt tâm thay vì chọn venue. Trace touch cho thấy pointer/touch kết thúc trên glyph, rồi WebKit focus map DIV; handler focus của dialog cuộn cả map trước mouseup/click, đổi target sang nền. Giới hạn cuộn hỗ trợ bàn phím vào input/select/textarea; glyph bỏ pointer-events để hit button, cùng `DomEvent.disableClickPropagation`/`bubblingMouseEvents:false` và guard bảng cluster. Không timeout/force click. Chọn venue trên map được kiểm bằng ID field và DB sau submit, Chromium desktop/touch và WebKit touch đều qua với Leaflet.

## Hợp đồng địa lý và dữ liệu

Migration additive mới: `supabase/migrations/20261117000500_ux_v3_search_regions.sql`. Không sửa migration đã phát hành. Thêm catalog RLS `search_regions`, reference `cities.search_region_id`, finder v5, save v5 bao v4 và trigger kiểm polygon cho cả client v4. Quyền public/hidden/anonymous/blocked, grant, rate limits và privacy projection tiếp tục kiểm trong DB. Profile named công khai không mất card vì TTL 20 giây; anonymous/grant vẫn hết hạn, các thao tác mở hồ sơ/liên hệ kiểm quyền hiện tại lại.

Nguồn adapter nhỏ: [vietnamese-provinces-database, commit 8b78ba5](https://github.com/thanglequoc/vietnamese-provinces-database/tree/8b78ba5118715e1fa81769286724db79346abf52). Source tham khảo geometry có dẫn upstream bando.com.vn; không phải dữ liệu địa chính được dự án chứng nhận. Version `vn-2026-11-17-8b78ba5`: 34 tỉnh/thành và 3.321 xã/phường/đặc khu. Đã đối chiếu mã/tên/cha trong metadata cùng revision với toàn bộ geometry: không sai khác. Không hard-code bước huyện bắt buộc.

- Adapter kiểm archive SHA256 `3e44d87ec775fea9159b2d8625add8d81aa7ea1dc8fe0d89b772b34d488353ee` và NDJSON SHA256 `8923411e0ce26b8f01a2f4587fd2da680c2be5db1a0c7b8810566de1f68a3d15`.
- Geometry giữ trên server, sửa validity bằng `ST_MakeValid`, không simplify. Client chỉ nhận ID, loại, cha, nhãn, version/source và cameraBounds. Bbox chỉ để camera/compatibility, không phải ranh giới tỉnh.
- Membership hồ sơ = `ST_Covers(region.geometry, centroid(play_cell_bounds(play_cell)))`. Cell chạm biên có thể khác intersection; tâm đúng biên được tính vào vùng. Dùng nhất quán cho search và xác thực province mới. Kết quả gần đúng do cell 0,02 độ, không phải vị trí người chơi. Vùng chơi cũ thiếu cell không xuất hiện; không suy huyện/phường từ tâm thành phố cũ. Cell hợp lệ cũ có thể tìm theo polygon thật mà không cần đổi city ID cũ.
- Catalog địa danh phủ cả 34 tỉnh và 3.321 đơn vị nhỏ, **không đồng nghĩa có sân/người chơi toàn quốc**. Chưa có mapping/geometry đã xác minh cho quận/huyện cũ: coverage loại `familiar` hiện **0**. Các tên này không được bịa thành vùng; UI báo không tìm thấy và cho dùng tâm+bán kính. Alias có kiểm soát như TP HCM/HCMC/Sài Gòn; tên trùng luôn có cha.
- Catalog không được nhét toàn bộ vào client. Region endpoint tối đa 12 dòng; cache client 30 truy vấn/5 phút, hủy request và chống stale. Venue/game query tối đa 50 dòng mỗi trang, cursor gắn toàn scope. Finder tối đa 18 card, không tải toàn profiles.
- Profile chọn place có city ID đồng bộ cha. Chọn map gửi duy nhất mã cell coarse để xác định cha; mơ hồ yêu cầu chọn cha, thiếu coverage báo cụ thể và giữ cell/draft. Không gửi GPS thiết bị, không tự di chuyển cell để hợp thức hóa.

Required thực tế: 1–5 môn, city catalog hợp lệ, mode/time/style hợp lệ; cell có khi mode không hidden. Tên/ảnh/bio/private note/lịch chi tiết/đánh giá từng môn không bắt buộc; null schedule và môn chưa tự đánh giá hợp lệ. Hidden giữ cell hoặc bỏ trống được. Lịch và domain khi nhập phải đúng schema từng môn. Save nhiều bảng nằm trong transaction v4; test lỗi giữa transaction xác nhận rollback toàn bộ. Avatar lưu riêng và UI nói rõ.

## Chạy local

Từ PowerShell trong `D:\sport_map_vibe`, Node >=22.13, pnpm 11.25.0:

```powershell
pnpm install --frozen-lockfile
python scripts/prepare-vietnam-regions.py
pnpm typecheck
pnpm test
pnpm build
pnpm test:auth
$env:SPORTMAP_AA_UI='1'; $env:SPORTMAP_V2_UI='1'; $env:SPORTMAP_V3_UI='1'
pnpm test:auth
```

Các cờ test chỉ bật synthetic fixture; không sửa hosted feature flags. Bỏ chúng ở terminal mới khi chạy bộ HTTP mặc định. `pnpm review:ux-v3` mở Next production với DB/Auth synthetic loopback, import catalog local, seed ví dụ V2, tự in URL/credentials thử. URL/stopFile ghi trong `.local/qa/ux-v3/review-ready.json`. Dừng bằng Ctrl+C; cũng có thể tạo file trống đúng `stopFile` trong receipt để cleanup fixture. Mỗi lần chạy DB mới, không chứa dữ liệu thật. Cần chạy build trước; muốn sửa source và review nhanh có thể dùng workflow dev thông thường với DB local được cấu hình riêng.

Trong terminal khác khi review server đã báo sẵn sàng: `pnpm --filter @sportmap/web exec node scripts/check-ux-v3-live.mjs` kiểm basemap thật light/dark và menu SSR không JavaScript. Kiểm lỗi có chủ đích: thêm `$env:SPORTMAP_V3_FAILURES='1'` vào ba cờ AA/V2/V3 rồi `pnpm test:auth`. Leaflet cần build và test với `$env:MAP_PROVIDER='leaflet'`, `$env:NEXT_PUBLIC_MAP_TILE_URL='https://tile.openstreetmap.org/{z}/{x}/{y}.png'`. Xong thì build lại trong terminal sạch để về MapLibre. Không chạy build đồng thời typecheck hoặc test dùng cùng `.next`.

Native Worker trên Linux/WSL có Docker: `pnpm cf:build`, `pnpm cf:dry-run`, sau đó `SPORTMAP_AA_UI=1 SPORTMAP_V2_UI=1 SPORTMAP_V3_UI=1 SPORTMAP_AA_WORKER=1 SPORTMAP_V3_WORKER_HTTP=1 pnpm test:auth`. Cần catalog NDJSON đã chuẩn bị ở đúng `.local/qa/ux-v3/source/`; harness tự tạo/xóa container PostgreSQL/PostGIS riêng và synthetic reader, không dùng hosted credentials.

Import vào DB local riêng: migration theo workflow Supabase local hiện có; chạy `node apps/web/scripts/import-search-regions.mjs .local/qa/ux-v3/source/regions.ndjson` để dry-run. Thêm `--apply-local` và `DATABASE_URL` loopback mới ghi, một transaction. CLI chủ động từ chối hosted URL. App V3 cần migration rồi catalog trước khi rollout; chưa import sẽ có trạng thái thiếu dữ liệu, không được coi đã hỗ trợ vùng. Không sử dụng lệnh import local để phát hành hosted.

Rollback: app về bản trước rồi dùng `supabase/rollback/20261117000500_ux_v3_search_regions.sql` thu hồi v5; giữ table/cột/geometry/profile. Test xác nhận v4 vẫn dùng được. Không xóa catalog/city mới hoặc profile để rollback. Việc phát hành/migration/import hosted cần chỉ thị riêng áp dụng cho V3.

## Kiểm chứng và bằng chứng

Kết quả cuối, viewport và source fingerprint nằm trong `ux-v3-evidence/results/`; ảnh/trace chọn lọc trong `ux-v3-evidence/`. Bản nháp tạm và các lượt debug fail ở `.local/qa/ux-v3/` không phải bằng chứng pass. Traces chỉ dùng tài khoản synthetic, không dùng session của người dùng.

[Mở bộ bằng chứng và ảnh trước/sau đã xem lại](ux-v3-evidence/README.md). Source SHA256 ứng dụng `78e37da6ad26623b1c80e276ec5519b5b2ac4f8cc321e36a7a47832aaa1f6d31`; thay đổi còn trong working tree, chưa commit. Build cuối đã trả về MapLibre. Không để một build Leaflet QA làm cấu hình mặc định của lần review sau.

- Unit/contract/PostGIS full suite: 144 pass, 0 skip. Test mới bao gồm đ/dấu/khoảng trắng/alias/cha trùng, query bound, scope/cursor, text AND các tiêu chí trước LIMIT; region xa tâm >10 km, ngoài vùng gần tâm, cell biên/legacy, quyền ẩn/chặn/anonymous; sparse V2 trước LIMIT, không format ngầm; save required/null/unrated/mismatch và rollback atomic.
- HTTP mặc định: luồng auth/signup/recovery/tạo kèo/join/profile cũ tiếp tục qua. Assertions được cập nhật có chủ đích cho contract thêm cityId và thông báo lỗi field mới, không bỏ case lỗi.
- Harness PostgREST được sửa cast `local_start` qua text trước timestamp: postgres-js suy OID 1114 rồi gọi `new Date()` theo múi giờ OS gây lệch 7 giờ riêng ở fixture Windows. Đây không phải bằng chứng hosted lưu sai giờ. Browser giờ kiểm đúng UTC trong DB và 19:30 giờ sân trên detail sau reload.
- Browser thực hiện UI → action → SQL → reload: Chromium 1440 desktop, Chromium 390 touch/isMobile và WebKit 390 touch/isMobile; kèm layout 320/360/430/768, landscape thấp. Tap thật, không force/JS click/signOut API thay UI. Trace baseline và sau sửa kiểm focus, menu, hit testing, scroll/body lock, query/history, card/map selection, venue race, sport change, intent conversion, public/hidden profile và logout/Back.
- Main browser dùng real provider với **mock style trống/raster 1px**, dữ liệu venue/game/profile synthetic trong PGlite/PostGIS: không gọi đó là tiles thật hay hosted. Kiểm basemap live và Leaflet ghi riêng trong receipt cuối.
- Worker: OpenNext/native workerd + Hyperdrive local + PostgreSQL 17/PostGIS native trong container tạm; Auth/PostgREST synthetic. Kiểm catalog đủ 3.355, public reader thật, name/region/sport/V2 criteria, lỗi version 422/no-store và Server Action lưu → transaction → owner reload. Windows OpenNext bị EPERM symlink; dùng WSL snapshot source không chứa `.env`/secrets để build/test, không đổi thành Node pass rồi gọi Worker pass.

Giới hạn: chưa thử điện thoại thật hoặc bàn phím OS/iPhone thật; WebKit emulation không phải thiết bị iPhone. Basemap/geocoder phụ thuộc dịch vụ bên ngoài; danh sách và chọn điểm đã có không phụ thuộc tiles thành công. Chưa phát hành hosted nên staging công khai vẫn là bản trước. Không nhận đã hoàn tất toàn bộ ma trận lỗi mạng/phiên/thiết bị nếu receipt không có case tương ứng.

Lượt live Leaflet tới `https://tile.openstreetmap.org/...png` trả `ERR_CONNECTION_REFUSED` ở môi trường QA, không có tile 200, ghi **BLOCKED môi trường** chứ không PASS basemap. Toàn bộ hành trình Leaflet dùng raster mock có ghi rõ, provider/event/marker là thật. WebKit ghi cảnh báo meta viewport `interactive-widget` không hỗ trợ; normal journey không có unhandled page error. Unit còn cảnh báo module-type có sẵn, OpenNext cảnh báo Node middleware experimental và dry-run cảnh báo duplicate keys từ bundle spread được compiler nội tuyến; xem log, không gọi đó là runtime fail hay bỏ kiểm tra vì cảnh báo.

## File chính và quy tắc cho lần sửa tiếp

- `app/account-menu.tsx`, `modules/players/{profile-edit-form,play-area-picker,actions,finder,legacy-finder,search-input}.tsx/ts`, `app/account/edit/page.tsx`.
- `modules/map/{name-search,region-picker,search-region,discovery-*,explore,area-filter,use-discovery-results}`, `app/api/discovery/{regions,play-area,games,venues}`.
- `modules/games/{creation-form,creation-service,venue-picker}`, `app/games/new/page.tsx`; `modules/ui/filter-dialog.tsx`; map `providers/{venue-markers,maplibre,leaflet}` và `globals.css`.
- Migration/rollback, hai catalog scripts, `tests/ux-v3.test.mjs`, `tests/fixtures/ux-v3-*`, harness `tests/auth-http.test.mjs` và `scripts/review-ux-v3.mjs`.

Giữ riêng text query, vùng hành chính, bán kính và venue ID. Giữ sparse V2 và null/unrated; không thêm default format khi tìm. Không đưa cell/GPS/private note vào public card; không bỏ block/grant/TTL để test xanh. Không quay lại select sân fallback dòng đầu, city-center radius giả vùng tỉnh, details required im lặng hoặc blur-null đóng menu trước click. Mọi thay đổi map cần kiểm cả provider và state/draft khi đổi breakpoint.

Nguồn thiết kế: [W3C form validation](https://www.w3.org/WAI/tutorials/forms/validation/), [target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html), [Luật 72/2025/QH15](https://xaydungchinhsach.chinhphu.vn/toan-van-luat-so-72-2025-qh15-to-chuc-chinh-quyen-dia-phuong-119250618161434371.htm). Luật giúp chọn mô hình hai cấp, không thay thế nguồn geometry có version.
