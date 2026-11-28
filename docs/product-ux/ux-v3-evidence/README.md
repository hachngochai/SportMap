# Bằng chứng UX V3 local

**Cập nhật sau phát hành:** V3 đã lên staging từ `525ca94`. [Receipt, kiểm tra hosted và rollback](../ux-v3-staging-release-2026-11-17.md). Các trạng thái local/chưa commit/chưa deploy bên dưới là bản ghi lịch sử trước phát hành; không thay thế release receipt.
Baseline staging `04fc7f068105552bd86f2e0c9256577de02d9c11`, nhánh `codex/ux-v3-mobile-location`, thay đổi chưa commit. [Source fingerprint và tổng kết](results/source-and-results.json) ghi SHA256 của từng file nguồn và artifact. Đây là dữ liệu synthetic; không có hosted deploy/migration/import hoặc sửa tài khoản thật.

## Ảnh đã xem lại

- Khám phá mobile WebKit touch 390×844: [trước](before/mobile.png) → [sau](after/mobile.png). Ảnh sau lấy từ lượt Leaflet cuối; danh sách đã cập nhật xong, query tên/khu vực luôn hiện và map chỉ có một launcher nổi.
- [Desktop 1440×844](after/desktop.png): tên AND môn/trình độ/ngày/vùng, hai kết quả khác format, không lọc format ngầm.
- MapLibre **basemap thật** WebKit touch: [light](after/map-light.png), [dark + selected marker](after/map-dark.png). Đã chờ tile loaded, hết loading và network idle trước chụp; không coi response font/tile đầu tiên là bằng chứng map đã render.
- Hồ sơ: [trước](before/profile.png), [owner view sau lưu + reload](after/profile-reload.png), [phiên hết hạn giữ form và footer Lưu](after/expired-draft.png).
- [Menu trước sửa](before/menu.png); trace baseline ghi touch kết thúc mà không có click điều hướng trên WebKit.

Avatar trong fixture có metadata từ bài kiểm media HTTP nhưng không có ảnh thật tương ứng, nên ảnh hồ sơ/header có thể hiện biểu tượng ảnh thiếu. Đây không phải nghiệm thu dịch vụ lưu ảnh; ảnh đại diện không nằm trong trường bắt buộc của lần lưu hồ sơ. Các hình còn lại, bố cục, map và tương tác là ứng dụng thật đang chạy local.

## Kết quả và phạm vi

- [144 unit/contract/PostGIS test, 0 fail/skip](results/full-test.log), [typecheck](results/typecheck.log), [build MapLibre cuối](results/build.log), [HTTP mặc định](results/auth-default.log).
- Browser có action/DB/reload, không force click: [MapLibre](results/maplibre.json), [Leaflet](results/leaflet.json). Mỗi provider chạy Chromium desktop 1440, Chromium touch 390 và WebKit touch 390; map/sheet kiểm thêm 320/360/430/768 và viewport ngang/thấp. Reduced motion bật. WebKit có cảnh báo meta viewport `interactive-widget` không hỗ trợ; không có unhandled page error trong hành trình đạt.
- [Lỗi chủ đích](results/failures.json), [log](results/failures.log): stale request, catalog 503/version cũ, map fail, UI submit bị abort ở browser cho hồ sơ/tạo kèo, RPC network/system và phiên hết hạn. Form giữ draft và DB không đổi.
- [Basemap MapLibre thật + dark mode + menu không JavaScript](results/live-maplibre.json): Chromium desktop/WebKit touch, Cài đặt/Trang cá nhân/Đăng xuất dùng links/form UI và kiểm route bảo vệ sau logout.
- [Cloudflare build/dry-run/native Worker](results/native.log), [receipt](results/worker.json): WSL snapshot không `.env`/secrets, workerd thật, Hyperdrive local và PostgreSQL 17/PostGIS container riêng; public reader không nới grant, Server Action lưu qua v5/v4 rồi owner reload.
- [Catalog thực](results/catalog.json), [nguồn/version/hash](results/region-source.json): 34 tỉnh, 3.321 đơn vị cấp xã; chưa có mapping quận/huyện cũ được xác minh. Geometry tham khảo, membership tâm cell coarse; không suy vị trí riêng tư hoặc gán phường từ tâm tỉnh.
- [Leaflet live tiles](results/live-leaflet-blocked.json): **BLOCKED môi trường**, OSM trả `ERR_CONNECTION_REFUSED`; không gọi là PASS tiles. Hành trình Leaflet dùng raster mock; provider/markers/events và DB thật trong fixture. Main MapLibre dùng style mock trống; lượt live riêng dùng dịch vụ OpenFreeMap thật.

Chưa thử điện thoại thật/bàn phím OS/iPhone thật. WebKit touch không thay thế thiết bị iPhone. Không có bằng chứng V3 hosted vì chưa được phát hành.

## Trace chọn lọc

Trace có session synthetic nên chỉ giữ local và được ignore, không push lên GitHub. Các link ZIP bên dưới dùng trong workspace gốc; manifest vẫn ghi hash để đối chiếu.

- [Baseline WebKit](traces/before-webkit.zip): native required trong details đóng và menu blur-null.
- [Sau sửa MapLibre WebKit](traces/after-maplibre-webkit.zip): toàn hành trình, profile save/reload, chọn sân/tạo kèo, Finder và logout.
- [Sau sửa Leaflet WebKit](traces/after-leaflet-webkit.zip): tap marker chọn venue, không đặt tâm; sheet focus/scroll, breakpoint và cùng tọa độ.
- [Transport/RPC/session WebKit](traces/transport-webkit.zip).
- [Menu SSR không JavaScript](traces/no-js-menu-webkit.zip).

Các ZIP đã kiểm integrity. Xem từ thư mục gốc bằng `pnpm --filter @sportmap/web exec playwright show-trace ../../docs/product-ux/ux-v3-evidence/traces/after-leaflet-webkit.zip`.

[Handoff, file/migration chính, cách chạy và rollback](../ux-v3-handoff-2026-11-17.md).
