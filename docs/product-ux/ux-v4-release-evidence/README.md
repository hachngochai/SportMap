# Bằng chứng V4 staging — 19/11/2026

Application `10186f91efd2cc6f415f3e2eccba4ac7cc91e086`, Worker `d2895830-40e5-423f-842c-061958ebd8c0`. [Báo cáo phát hành, lệnh test, số liệu và giới hạn](../ux-v4-staging-release-2026-11-19.md). Evidence V4 local trước lượt hoàn thiện được giữ riêng ở [thư mục cũ](../ux-v4-evidence/README.md), không dùng trạng thái “chưa deploy” lịch sử để suy trạng thái hiện tại.

- [Release](release.json), [migration/ACL](migrations.json), [configuration](configuration.json), [data preservation](data-preservation.json), [native Worker](native-worker.json).
- [V3 UI](v3-regression.json), [V4 MapLibre](v4-maplibre.json), [V4 Leaflet](v4-leaflet.json), [completion UI](completion-browser.json), [hosted smoke](hosted-smoke.json).
- [151 unit/DB tests](unit.log), [typecheck](typecheck.log), [production build](build.log), [HTTP/Auth](http.log), [OpenNext build](cf-build.log), [native Worker HTTP](native-worker.log), [completion UI log](browser.log).
- [24 phép đo trước](performance-before.json), [24 phép đo sau](performance-after.json); là production Next/PGlite PostGIS/Auth synthetic loopback, browser mobile throttle, không phải benchmark hosted. Bao cả cold/warm và guest/member, feedback riêng content.
- [Ảnh mobile trước](before-mobile.png), [mobile sau](after-mobile.png), [desktop](after-desktop.png), [map hosted WebKit](hosted-mobile-map.png), [detail hosted](hosted-mobile-detail.png), [organizer/avatar local](synthetic-organizer-avatar.png), [permission denied local](location-denied.png). Đã mở xem các ảnh; điều kiện before/after khác nhau được ghi rõ trong báo cáo.
- [Manifest/hash artifact](artifact-manifest.json), [trace hash và đường dẫn local](trace-manifest.json). Trace ZIP có session synthetic/guest được giữ `.local`, không commit. Snapshot/credential/private config không nằm trong evidence.
- [Ghi chú các lượt thất bại trước khi chốt](verification-notes.json), [assert TTL ở lượt đầu](unit-ttl-first-attempt.log). Full suite cuối151/151, không skip hoặc nới assertion; giữ lịch sử SSL/prefetch/viewport và phân biệt lỗi transport với kết quả browser cuối.

Hosted PASS chỉ nói phạm vi guest/read-only Chromium1440, Chromium390 touch, WebKit390 touch với tile thật. Save/logout/admin review/upload qua UI đã kiểm local synthetic; Storage transport của upload nằm trong bộ nhớ, processor/DB dùng code thật. Chưa điện thoại thật, OS permission dialog/keyboard hoặc benchmark WAN authenticated. Độ phủ sân/alias địa danh còn hạn chế như báo cáo; không chuyển phần chưa kiểm thành PASS.

Log đưa vào Git được chuẩn hóa UTF-8/LF và bỏ khoảng trắng cuối dòng; không sửa kết quả, assertion hay số đo. Manifest hash áp dụng cho các artifact đã chuẩn hóa này; log gốc và snapshot riêng vẫn giữ local.
