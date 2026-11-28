# Sửa lỗi danh sách bị giữ vùng bản đồ trống

Đã push code `0ff2537` lên `staging`. Bản deploy cuối ngày 12/11/2026, 23:12 Asia/Bangkok có Worker version `5fad9f4f-3f1f-4e0a-bbd3-7f12a310defa`, deployment `fa8fb945-9112-43e2-92c8-f313d39b0986`, nhận 100% traffic tại [SportMap staging](https://sportmap-staging.dangthanhdat2372006.workers.dev/).

## Nguyên nhân và hành vi sau sửa

Nút Danh sách trước đây chỉ đổi giao diện, giữ nguyên điều kiện bán kính/vùng tìm kiếm từ Bản đồ. Tìm quanh điểm không có kèo rồi chuyển về Danh sách vẫn ra rỗng; nút bỏ vùng nằm trong phần nâng cao nên khó tìm.

- Mở Bản đồ ghi nhớ phạm vi và các trang kết quả của Danh sách trong bộ nhớ phiên ứng dụng. Trở về Danh sách khôi phục phạm vi đó, giữ bộ lọc môn/giờ/trình độ hiện tại. Chỉ dùng lại trang khi điều kiện trùng khớp và snapshot chưa quá 9 phút; hết hạn phải tìm lại trang đầu.
- Nút **Bỏ giới hạn vị trí** luôn xuất hiện khi đang giới hạn bán kính, vùng bản đồ hoặc sân cụ thể. Nút này bỏ điều kiện vị trí, giữ các bộ lọc khác.
- **Bỏ bộ lọc** xóa cả vùng và sân đang chọn, kể cả khi thao tác trong Bản đồ. Bỏ ghim trở về phạm vi quốc gia thay vì áp lại khung bản đồ có thể vẫn trống.
- Phản hồi vùng cũ và trang tải thêm đang chờ bị hủy khi đổi phạm vi. Khôi phục snapshot chỉ phục vụ lần quay lại tương ứng; không thay thế tìm kiếm mới hoặc Retry. Sự kiện bounds của bản đồ ẩn không sửa trạng thái danh sách.
- Áp dụng cho cả Kèo và Sân. Nếu người dùng chủ động chọn bán kính ngay trong Danh sách, phạm vi đó được giữ khi đi qua Bản đồ rồi quay lại; có nút bỏ giới hạn ngay bên ngoài phần nâng cao.

## Kiểm thử

Tái hiện trên build trước sửa: tải 57 kèo, tìm vùng trống trong Bản đồ, bấm Danh sách; test thất bại vì nhận 0 thay vì 57.

Đã chạy đạt:

- `pnpm typecheck`.
- `pnpm test`: 104/104 DB/unit, không fail/skip.
- `pnpm cf:build`: gồm production Next.js và OpenNext.
- `pnpm cf:dry-run` và dry-run với cấu hình Worker staging thực tế.
- `SPORTMAP_BROWSER_SMOKE=1 SPORTMAP_PAGING_SMOKE=1 pnpm test:auth`: đạt toàn bộ integration HTTP/PostGIS và browser, thời gian khoảng 88 giây. Bộ mới chạy trên Desktop Chrome, Pixel 7 và WebKit iPhone 13: khôi phục đủ 57 kèo/sân, chuyển chế độ không phát sinh tìm kiếm thừa, phản hồi trễ không ghi đè danh sách, bỏ bán kính và sân cụ thể, thay bộ lọc sau khôi phục, đổi lớp Kèo/Sân, xóa toàn bộ bộ lọc trong cả hai chế độ và làm mới snapshot hết hạn.
- Bộ phân trang/điều hướng hiện có vẫn đạt: Back giữ các trang đã tải, cursor hết hạn, hủy trang cũ, lỗi 429/503 và Retry, bán kính trực tiếp, pending actions và các deadline/refresh.

Fixture mới: `apps/web/tests/fixtures/discovery-recovery-browser.mjs`. Chỉ giả lập kết quả địa điểm để chọn một vùng trống xác định; truy vấn Kèo/Sân và phân trang chạy qua API với PostGIS local. Tiles bị chặn để ca hồi quy không phụ thuộc mạng ngoài hoặc WebGL; đây là kiểm thử trạng thái tìm kiếm, không phải nghiệm thu hình ảnh bản đồ trực tiếp.

## Xác minh phát hành

Đã đối chiếu source sửa đổi với bản build trước deploy, kiểm tra deployment mới nhận 100% traffic và so sánh bindings trước/sau không thay đổi. Request khách vẫn trả 302 về Cloudflare Access. Không có phiên Access hợp lệ để tự kiểm thử giao diện hosted bên trong cổng đăng nhập; kiểm thử chức năng phía trên chạy local. Không thay migration hay ghi dữ liệu ứng dụng hosted.

Logs/config xác thực nằm trong `.local/` bị Git ignore; không đưa credentials hoặc dữ liệu người dùng thật vào commit.

Metadata deploy cuối và so sánh bindings/Access nằm trong `.local/qa/map-recovery-release/release.json` và `verification.json`. Log kiểm thử bổ sung ở `.local/qa/map-recovery-baseline.log`, `.local/qa/map-recovery-browser.log` và `.local/qa/p0-evidence/final-{typecheck,unit,build,dry-run}.log`.
