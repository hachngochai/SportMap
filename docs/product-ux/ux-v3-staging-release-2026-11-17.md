# UX V3 — phát hành staging 17/11/2026

Đã phát hành theo chỉ thị mới “deploy lên staging đi”, từ source **`525ca94397279c3f2ae7f7d9bc0c109dc6d137e3`**. Source chính xác trong [receipt](ux-v3-staging-evidence/release.json) là căn cứ đối chiếu; nhánh `staging` có thể có commit tài liệu sau application commit.

URL: https://sportmap-staging.dangthanhdat2372006.workers.dev/ . Worker `sportmap-staging`, version **`6653efd6-b9cf-4a26-bb16-7e52ab0688f5`**, deployment `a680eef6-1ee4-4829-9be5-541e4369aa95`, **100% traffic**, thời điểm **15:40:20 UTC / 22:40:20 giờ Việt Nam** ngày 17/11/2026.

Đây là phát hành bản V3 hiện tại để review trên staging, **không phải xác nhận đã nghiệm thu 100% mọi mục V3**. Bản ghi [local và giới hạn](ux-v3-handoff-2026-11-17.md), [test local](ux-v3-evidence/README.md) vẫn giữ nguyên lịch sử trước phát hành.

## Kết quả phát hành

- **PASS:** checkout Linux cô lập từ commit ứng dụng; dependencies frozen/offline, typecheck, **144/144 test, 0 skip**, build production, HTTP/business/security regression, OpenNext build. Dry-run bằng cấu hình staging thật trước khi deploy; Windows OpenNext không được dùng thay cho build Linux.
- **PASS:** giữ nguyên **21 biến plaintext**, secret binding, Hyperdrive và hai rate-limit bindings; không đổi Auth/Access hoặc mật khẩu discovery reader. AA/V2 và `ready/profile_policy/search_ready` tiếp tục bật. [Đối chiếu cấu hình](ux-v3-staging-evidence/configuration.json).
- **PASS:** kiểm pending migrations chỉ có `20261117000500_ux_v3_search_regions.sql`. Snapshot logical riêng tư 53 bảng cùng function definitions/policies/columns/grants/ledger trước khi áp dụng; không commit snapshot, token hoặc credentials. Đây **không phải pg_dump/PITR/backup Storage bytes**. Áp migration + ledger trong một transaction, có lock/statement timeout. [Migration receipt](ux-v3-staging-evidence/migration.json).
- **PASS:** nhập catalog trong một transaction TCP/TLS verify-full: **34 tỉnh/thành + 3.321 đơn vị cấp xã**, toàn bộ 3.355 geometry hợp lệ; thêm 34 profile areas có reference polygon. Source/version/hash kiểm đúng adapter đã thử local, không seed sân/game/profile. [Catalog receipt](ux-v3-staging-evidence/catalog-import.json).
- **PASS:** import dùng role ngẫu nhiên có hạn chỉ ghi catalog công khai/cities; các policy tạm chỉ dành cho role đó. Đã xóa role/policy sau import. Reader preflight dùng login tạm riêng với membership discovery reader, TLS verify-full và giới hạn câu lệnh; không đọc được profiles/Auth hay gọi Finder RPC xác thực. Login tạm đã xóa; không nới quyền role public/anon/authenticated. [Kiểm chứng reader](ux-v3-staging-evidence/reader-verification.json).
- **PASS:** dữ liệu nghiệp vụ trước/sau deploy khớp: 68 Auth user IDs, 61 profiles, 241 player_sports, 44 games, 3 avatar uploads và quyền admin/moderator. Không tạo user/game/venue, không lưu hồ sơ hay logout bằng tài khoản thật để test. [Đối chiếu trường được kiểm](ux-v3-staging-evidence/data-preservation.json).
- **PASS hosted:** Chromium desktop **1440×844**, Chromium touch **390×844** và WebKit touch **390×844** (`isMobile`/`hasTouch` đúng). Tìm tên qua SQL rồi reload; region ID/version thật; version cũ trả 422; Hủy map không query/history; không tự gọi GPS; map thật một instance và tiles tải được; Apply radius thay region, giữ tên; đổi tab Sân giữ tên, xóa tên giữ radius; focus quay về launcher, không còn scroll lock/overflow ngang; Players/edit/create/Admin chặn guest và đưa đến login SportMap. [Browser receipt](ux-v3-staging-evidence/browser-smoke.json).

Một lần mở staging ban đầu bằng WebKit Windows lỗi bắt tay TLS; lượt mới cuối đã qua, không hạ xác minh TLS. WebKit vẫn báo meta viewport `interactive-widget` không hỗ trợ như local; các lượt đạt không có unhandled page errors, Chromium không có console errors. Không coi lỗi môi trường ban đầu là số liệu uptime của app.

## Ảnh live đã xem lại

- [Desktop — ô tên/khu vực và kết quả sân](ux-v3-staging-evidence/chromium-1440-controls.png).
- [Desktop — map thật](ux-v3-staging-evidence/chromium-1440-map.png).
- [Chromium mobile](ux-v3-staging-evidence/chromium-390-controls.png).
- [WebKit mobile — launcher nổi và kết quả](ux-v3-staging-evidence/webkit-390-controls.png).
- [WebKit mobile — sheet map, draft và Apply](ux-v3-staging-evidence/webkit-390-map.png).

Trace của ba lượt live được giữ local tại `.local/qa/ux-v3/staging/`, không push session/trace lên Git. [Hash trace](ux-v3-staging-evidence/trace-manifest.json). Ảnh và kết quả hosted dùng dữ liệu công khai đang có, không dựng game hay hồ sơ để có kết quả đẹp.

## Rollback

Tag GitHub **`staging-before-ux-v3-20261117`** trỏ baseline `04fc7f068105552bd86f2e0c9256577de02d9c11`. Worker trước V3 **`db026f1a-ea88-4926-946d-78a27e134f10`** được lưu làm rollback.

Nếu phải rollback: chuyển app/Worker về bản V2 trước, rồi áp `supabase/rollback/20261117000500_ux_v3_search_regions.sql` để thu hồi v5 theo workflow vận hành. **Giữ catalog, city IDs mới, play cells, profiles và các bảng/cột additive; không restore đè dữ liệu hoặc drop bảng.** Không tắt AA/V2 chỉ vì rollback V3. Rollback fixture đã kiểm local; **không thực thi rollback hosted trong lần phát hành thành công này**.

## Giới hạn còn lại

- Hosted smoke lần này là **guest/read-only**. Lưu hồ sơ/menu tài khoản/logout, tạo kèo và Finder có hành trình synthetic local/native; chưa phát lại đầy đủ các giao dịch thành viên trên hosted. Không dùng tài khoản thật của chủ dự án để logout/test.
- Chưa kiểm điện thoại vật lý/bàn phím OS; chưa hoàn tất toàn bộ ma trận route, viewport, hồ sơ có lịch/trình độ chi tiết và các biến thể lỗi theo checklist V3. Không chuyển các case chưa chạy thành PASS.
- Catalog là polygon tham khảo có version, membership dùng tâm ô vùng chơi gần đúng. Có đầy đủ danh mục tỉnh/cấp xã trong nguồn đã pin, **không đồng nghĩa có sân/người chơi cả nước**. Chưa có mapping quận/huyện cũ được xác minh (`familiar` coverage 0); không bịa mapping.
- Staging dùng MapLibre; tương tác Leaflet qua mock tiles đã đạt local, live OSM bị môi trường QA từ chối kết nối. Chưa nhận Leaflet live basemap đã đạt.
- Không cấu hình hay xác nhận auto-deploy cho lần push tiếp theo. Lần này push GitHub và deploy Worker thủ công, có receipt riêng.
