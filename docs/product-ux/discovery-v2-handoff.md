# Discovery V2 — bàn giao local

**Cập nhật phát hành:** đã push/merge vào `staging` và deploy V2 theo chỉ thị tiếp theo của người dùng. Xem [release staging 17/11/2026](discovery-v2-staging-release-2026-11-17.md) để lấy Worker version, migration hosted, smoke và rollback hiện tại. Các ghi nhận “chưa phát hành” bên dưới là lịch sử bàn giao local trước chỉ thị đó.

Ngày 17/11/2026. Nhánh `codex/discovery-v2`, base `staging`/`506d3ca`. **V2 chưa push, merge hoặc deploy lên staging; migration 400 chưa áp dụng hosted.** Bản AA staging và dữ liệu thật không bị sửa trong công việc V2. [Nghiệm thu](discovery-v2-acceptance.md) tách chức năng, khả năng tìm thấy và thị giác; [kế hoạch](discovery-v2-plan.md) lưu quyết định trước triển khai.

## Phần đã thay đổi

- `modules/games/search-criteria.ts`: hợp đồng query version 2, optional predicates, identity rating, OR format tương thích, overlap và unknown policy; tách hoàn toàn default query khỏi full assessment. Validation profile/game cũ giữ nguyên.
- `modules/map/discovery-input.ts`, `discovery-query.ts`, `discovery-service.ts`, `discovery-cursor.ts`, `discovery-filters.ts`, `search.ts` và API discovery: đồng bộ DB/sample/query/fingerprint, readiness gate; không client-filter trang DB.
- `search-criteria-picker.tsx`, `time-picker.tsx`, `area-filter.tsx`, `explore.tsx`: core toolbar, scoped drafts/Apply và một applied state. Giữ source/history/pagination/abort của kiến trúc sẵn có. Desktop map inline và mobile editor chỉ khu vực, một instance.
- `discovery-history.ts`: serialize/validate public query trong history của tab, giữ reload và Back sau reload. Không ghi result, token, private profile hoặc self GPS. Gate tắt bỏ criteria không tương thích an toàn.
- `providers/maplibre.ts`: gắn overlay trên `style.load`, không đợi mọi tile/font của `load`; giữ readiness của nền qua tile decode. Guard source/layer khi style được phục hồi. Có browser test giữ chậm PBF trong lúc marker sân đã hiện.
- Marker DOM cập nhật ngay cả trước style metadata; mobile mở với draft chưa có tâm không ẩn kết quả applied. Fit padding riêng của editor chừa attribution/zoom controls, giữ default các caller khác; MapLibre và Leaflet cùng hỗ trợ.
- Shared `FilterDialog`, `AppliedFilter`, `TabBar`, `MapCanvas`, `MapLocationControls`, `ListCard`, `SportFacts` được mở rộng bằng props tùy chọn. Các caller ngoài Discovery giữ default hiện hữu. Không viết lại Bạn chơi/Trang cá nhân/Hoạt động/Hộp thư.
- `globals.css`, `i18n/discovery-v2-vi.ts`: bố cục compact, tên vùng gọn nhưng vẫn hiện bán kính, edit/x riêng, font/card/spacing/focus/responsive và copy ngữ cảnh.

## Migration và policy

Thêm duy nhất `supabase/migrations/20261117000400_discovery_search_v2.sql`; không sửa ba migration AA đã deploy. Thêm readiness `search_ready=false`, RPC capability công khai chỉ trả trạng thái; SQL validator/matcher private và role discovery reader tối thiểu. Trigger chỉ chặn write mới có hai format mâu thuẫn, không rewrite legacy. Endpoint reschedule cũ giữ tên/signature và guard; implementation AA cũ chuyển thành helper không cấp execute cho web roles.

- Không chọn level: legacy/null còn được tìm theo tiêu chí khác đã chọn.
- Chọn level: cùng system/version/source/discipline và format được định nghĩa mới so range; badminton community có OR Đơn/Đôi, DUPR cần một format rõ.
- `requirement=any` hoặc legacy level `all` là kèo mở mọi trình; newcomers không tương đương numeric level. Unknown/legacy khác chỉ vào kết quả khi opt-in, gắn nhãn chưa đủ dữ liệu; namespace đã khai khác vẫn bị loại.
- Scalar metrics là mức tối đa; interval pace/speed overlap inclusive. Pace nhỏ hơn nghĩa nhanh hơn. Các schema ghi vẫn yêu cầu đầy đủ thông tin.

## Lệnh đã chạy và môi trường

Chạy từ workspace Linux cô lập bằng phiên bản Node/pnpm của môi trường. Không dùng Supabase hosted hoặc token triển khai.

```sh
pnpm typecheck
pnpm build
pnpm test
pnpm test:auth
SPORTMAP_AA_UI=1 SPORTMAP_AA_JOURNEYS=1 pnpm test:auth
SPORTMAP_BROWSER_SMOKE=1 SPORTMAP_LOCATION_SMOKE=1 SPORTMAP_PAGING_SMOKE=1 pnpm test:auth
SPORTMAP_AA_UI=1 SPORTMAP_V2_UI=1 SPORTMAP_V2_QA=1 pnpm test:auth
SPORTMAP_AA_UI=1 SPORTMAP_V2_UI=1 pnpm test:auth
```

Kết quả: typecheck/build PASS; 132 unit/DB PASS, không skip. HTTP giữ Origin/session/recovery/privacy/authorization; AA profile giữ full-domain save, pace, hidden projection, expired grant và dirty navigation. Browser regression giữ phân trang hai nguồn, cursor lỗi, scroll/detail/Back, 429/503, response cũ, GPS failure/late callback và chat/hàng chờ. Ma trận 140 trạng thái route + native zoom 200% PASS. Các lượt core cuối kiểm thêm range qua reload, response range đến muộn, marker trong lúc tile bị giữ chậm và fit marker công cộng đã tải. Không xóa assertion quyền hoặc nới assertion DB để xanh.

Rollback 400 được chạy trên DB fixture: capability anon mặc định tắt, bật local cho test, rollback trả về tắt và snapshot hai kèo giữ nguyên domain/choices/revision. Leaflet được build riêng và kiểm marker/44px/GPS/fallback bằng tile fixture; live raster OSM không được nhận PASS. Fixture avatar GET của tài khoản hợp lệ chưa có ảnh trả 204 thay vì rơi vào nhánh 401 mặc định của mock; các ca unsigned/denied và media bytes giữ nguyên kiểm tra, không sửa auth/media production. Core cuối không có HTTP/page errors; WebKit chỉ có cảnh báo viewport `interactive-widget` không được hỗ trợ.

SQL fixtures chạy PGlite + PostGIS; HTTP dùng adapter PostgreSQL protocol của fixture và Auth/PostgREST giả lập. Đây không phải hosted integration test hoặc native PostgreSQL/Workerd V2. Script browser thật dùng Chromium/WebKit; chưa kiểm thiết bị vật lý, OS permission UI/email delivery hoặc usability có người tham gia.

## Bằng chứng

Xem [thư mục evidence](discovery-v2-evidence/README.md): tám cặp ảnh trước/sau ở cùng viewport và cùng base fixture (manifest SHA-256 trùng), ảnh map dùng tile thật, kết quả responsive/zoom và video hành trình. Ví dụ range Đơn/Đôi, legacy và running chỉ thêm trong DB local sau các ảnh so sánh, không seed dữ liệu thật.

Video: môn → trình → ngày → map → tâm/Apply → chi tiết → quay lại. Không bấm xin suất. Các nhịp dừng ngắn trong recording chỉ giúp người xem đọc thao tác, không phải phép đo hiệu năng. Thời gian chạy toàn bộ test cũng không phải latency sản phẩm.

Raw log local nằm ở `.local/qa/discovery-v2/` và các helper dùng lại `.local/qa/aa/`, `.local/qa/password-auth/unit.log`; không commit private cấu hình hoặc log lỗi chứa form. Summary/manifest được chọn lại trong evidence.

## Phát hành sau này và rollback

Chưa chạy V2 Worker build/dry-run, hosted smoke, migration/rollback hoặc load test; không nhận PASS các bước chưa chạy. Khi có chỉ thị phát hành, cần:

1. Kiểm backup/provider restore và thống kê format conflict read-only; không sửa dữ liệu thật để làm đẹp test. Giữ phiên bản Worker AA trước làm đường quay lại.
2. Cài migration additive 400 với `search_ready=false`; kiểm lại ACL, endpoint AA cũ và DB/sample parity trên cấu hình đích. Không bật cờ app trước readiness.
3. Worker build/dry-run theo script thực, deploy app tương thích với flag V2 tắt; bật readiness/cờ sau preflight. Kiểm SQL/frontend compatibility và staging smoke gồm map/criteria/privacy. Không suy rằng git push tự deploy.
4. Nếu cần rollback, tắt `SPORTMAP_DISCOVERY_V2_ENABLED` trước, dùng `supabase/rollback/20261117000400_discovery_search_v2.sql` để tắt readiness; có thể quay app AA trước. Giữ cột/dữ liệu/helper và invariant format. Không drop dữ liệu AA/V2 hoặc đổi role để rollback nhanh. Rollback hosted chưa được chạy trong task này.

Giới hạn catalog hosted đã ghi ở release AA vẫn có hiệu lực: không suy từ thiếu dữ liệu SportMap rằng ngoài đời không có sân. V2 không thêm geocoder, feed, radar người, thông báo đẩy hoặc quyền mới.
