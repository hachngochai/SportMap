# Bản đồ Việt Nam và định vị tùy chọn — 16/11/2026

## Quyết định trải nghiệm

- Giới hạn kéo/thu phóng theo khung Việt Nam hiện có trong cấu hình Country. Không còn lùi ra toàn thế giới hoặc lặp bản đồ. Nguồn đường biên và nhãn biển/quần đảo giữ nguyên. Khung chữ nhật vẫn có thể hiển thị một phần nền lân cận ở giáp biên.
- Khởi tạo camera ngay tại khu vực cần xem; bỏ hành trình từ góc nhìn thế giới. Lưu tâm và zoom trong bộ nhớ phiên giao diện để quay lại không bị zoom rộng dần. Danh sách vẫn là màn mặc định, map chỉ tải khi mở.
- Có lời mời cấp vị trí hoặc để sau. Chỉ nút cấp vị trí yêu cầu quyền mới từ trình duyệt. Nếu quyền đã được cấp, lần truy cập mới có thể lấy vị trí một lần để chuẩn bị camera; không tự đổi sang màn map.
- Nút Vị trí của tôi luôn cho phép yêu cầu lại theo thao tác người dùng. Ở Khám phá, mở camera gần người dùng rồi dùng vùng bản đồ khi họ chủ động quét. Ghim bán kính cũ không giữ truy vấn ở thành phố khác. Ở Bạn chơi, nút này chọn vùng tìm tạm gần đúng; không tự gửi tìm kiếm hoặc sửa hồ sơ/vùng chơi đã lưu.
- Chọn khu vực thủ công, kéo map, rời màn hoặc chuyển lại danh sách làm mất hiệu lực kết quả định vị còn chờ. Không dùng watchPosition, không bám theo di chuyển.
- Từ chối, thiếu hỗ trợ, timeout, vị trí ngoài khung hoặc độ chính xác rộng hơn 25km đều có thông báo và giữ đường chọn vùng thủ công. Không thay thế lỗi bằng một thành phố ngẫu nhiên.

## Quyền riêng tư và lớp bảo vệ

Làm tròn 0,01 độ trước callback/state. Tọa độ thiết bị chính xác không vào API, URL, log, cookie, localStorage, sessionStorage hoặc hồ sơ. Camera gần đúng chỉ ở bộ nhớ của app đang chạy. Sau khi người dùng bấm quét, API nhận vùng tìm kiếm theo hợp đồng hiện có. Các yêu cầu tile có thể phản ánh vùng map đang xem như đã mô tả trong trang Quyền riêng tư.

Permissions-Policy trước đó chặn geolocation hoàn toàn; chuyển riêng mục đó sang `(self)`, giữ camera/microphone tắt, CSP và các guard khác. Việc lấy vị trí vẫn cần quyền trình duyệt. Luồng một lần dựa trên [getCurrentPosition](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition) và [kiểm tra quyền không mở prompt](https://developer.mozilla.org/en-US/docs/Web/API/Permissions_API/Using_the_Permissions_API). Giới hạn camera dùng [MapLibre maxBounds](https://maplibre.org/maplibre-gl-js/docs/examples/restrict-map-panning-to-an-area/) và [Leaflet maxBounds/viscosity](https://leafletjs.com/reference.html#map-maxbounds).

## Kiểm chứng

- PASS: `pnpm typecheck`, `pnpm build`, OpenNext build và staging dry-run.
- PASS: 120 DB/unit; thêm kiểm làm thô vị trí, lỗi/outside/imprecise và giới hạn focus, giữ được vị trí nhãn đảo phía đông.
- PASS: Chromium/WebKit: không hỏi native khi chưa bấm, native API với quyền đã cấp và tọa độ giả lập, coarse camera, không tự gửi API/storage, từ chối/timeout, bỏ kết quả đến muộn, không đọc lại khi đổi map/list, camera khi quay lại từ privacy, giới hạn zoom-out và bỏ ghim bán kính cũ khi định vị lại.
- PASS: phục hồi danh sách 57 dòng khi map rỗng, con trỏ hết hạn, request muộn, phân trang, đổi bộ lọc, vào/ra trang kèo, auth/đăng ký/khôi phục. Desktop Chrome, Pixel 7, iPhone 13.
- PASS: adapter Leaflet thật trên Chromium/WebKit trong harness local: focus thế giới bị giới hạn, khôi phục chính xác tâm/zoom sau mount lại.
- Lỗi liên quan đã sửa: WebKit iPhone có lần click thẻ sân dài rơi vào MAIN thay vì nút khi content-visibility trì hoãn layout. Tắt tối ưu đó cho thiết bị trỏ cảm ứng; giữ ở desktop. Regression đã tái hiện trước sửa và PASS sau sửa.

Không nhận đã kiểm tra GPS vật lý trên mọi điện thoại; kiểm thử dùng vị trí giả lập trong browser và native API của trình duyệt tự động. Không có script lint riêng trong dự án. Không thêm thư viện, migration hoặc cấu hình dịch vụ định vị bên ngoài.

## Phát hành và rollback

Chỉ staging, giữ nguyên binding/feature flag/Cloudflare Access. Không sửa quyền hoặc nghiệp vụ Admin. Rollback bằng Worker trước thay đổi (`32d7104e-51e1-494c-b775-5ee2f31204e1`, mã ứng dụng `ee79991`); không có migration hoặc dữ liệu GPS cần xóa.

Đã phát hành ứng dụng `b400f34`, Worker `efd8656d-2558-4165-8ec7-baf8e9dce814`, 100% traffic staging. Header live xác nhận `geolocation=(self)`.

Kiểm ảnh/bản chạy thật trên staging: 1440×900 không cấp vị trí; 320×844, 768×1024 và 844×390 dùng native browser API với vị trí giả lập gần TP.HCM. Tất cả map Ready, không overflow ngang hoặc pageerror; đã đối chiếu ảnh camera quốc gia và khu vực gần người dùng. Chỉ kiểm public/anonymous, không sửa tài khoản hay hồ sơ hosted. Bằng chứng local tại `.local/qa/ux-review/vietnam-map/`; `git diff --stat 455e304..b400f34`: 24 files, +354/−25.
