# Kiểm tra đa thiết bị — 15/11/2026

Nhánh triển khai: `staging`. Mốc trước đợt này: `c521fce`.

## Lỗi đã sửa

- Tên sân hoặc địa chỉ dài không có khoảng trắng làm card và trang chi tiết tràn ngang; trên trình duyệt mobile còn có thể khiến cả trang bị thu nhỏ. Nội dung dài giờ xuống dòng; flex/grid và form cho phép co chiều ngang.
- Header co giãn tên tài khoản khi chữ lớn, giữ logo và avatar. Menu tài khoản giới hạn chiều cao theo viewport động và cuộn riêng, tới được nút cuối bằng bàn phím ngay cả khi màn thấp.
- Thanh điều hướng và toolbar Bản đồ dùng chung biến kích thước/khoảng trống; không dựa trên hai số đo độc lập. Màn ngang thấp có bố cục gọn hơn.
- Khai báo viewport-fit cover và interactive-widget resizes-content; áp safe-area cho đầu trang, hai mép, thanh dưới và menu. Không khóa phóng to của người dùng.
- Vùng chạm của nút và ô nhập/chọn đạt tối thiểu 44px trên thiết bị cảm ứng. Cỡ chữ ô nhập/chọn là 16px để hạn chế phóng tự động khi focus trên mobile.
- Khi focus ô tìm kiếm ở viewport thấp, trang cuộn đủ để ô nhập nằm trên toolbar cố định.

## Phạm vi kiểm chứng

Chromium chạy 12 cấu hình; WebKit chạy 10 cấu hình:

- Điện thoại: 320×568, 390×844, ngang 844×390.
- Viewport thấp 390×320, chữ lớn 125% ở 320px và 390px.
- Vùng tai thỏ/home indicator mô phỏng; safe-area ngang trái/phải 44px và dưới 21px, safe-area dọc trên 47px/dưới 34px.
- Tablet: 768×1024 và 1024×768.
- Laptop: 1280×800; desktop: 1440×900; màn rộng: 1920×1080. Hai cấu hình laptop/màn rộng chạy Chromium, các cấu hình còn lại chạy cả hai engine.
- Bốn lần đổi hướng trong phiên, giữ nguyên tab con đã chọn.

Mỗi cấu hình xem Khám phá, Bạn chơi, Hoạt động, Hộp thư, form đăng kèo, hồ sơ thể thao, tài khoản, chi tiết kèo, chat kèo, menu tài khoản và form xin suất bằng tài khoản thứ hai. Tất cả tab con đều được mở. Dữ liệu thử có biệt danh dài, tiêu đề 85 ký tự liền nhau và tên sân/địa chỉ dài.

Kết quả responsive cuối: PASS — 444 phép đo trên 22 cấu hình engine/kích thước và 4 trạng thái đổi hướng, không có lỗi tràn ngang hoặc vùng chạm nhỏ trong các selector được kiểm. Menu đạt giới hạn viewport/điều hướng, nút cuối focus được; tab con giữ đúng khi xoay màn hình. Kiểm tra chiều rộng dùng documentElement.clientWidth, không dùng innerWidth làm tiêu chuẩn trên mobile vì trình duyệt có thể mở rộng layout viewport khi có nội dung tràn.

Kiểm trực tiếp qua Orca: điện thoại 320px, tablet 768px, điện thoại ngang và desktop 1440px; đã mở trang và xem screenshot. Ảnh nằm tại `.local/qa/responsive/manual-*.png`. Kiểm tra ô chọn trực tiếp phát hiện chiều cao 38,7px còn sót; đã bổ sung min-block-size và đưa input/select/textarea vào phép đo vùng chạm.

## Build và phát hành

- pnpm typecheck: PASS.
- pnpm build từ workspace root: PASS bản cuối.
- OpenNext/Cloudflare build và dry-run đúng staging: PASS.
- Responsive browser/HTTP smoke: PASS bản cuối (100,4 giây); không có test bỏ qua.
- Hồi quy chuyển tab, tìm bản đồ/list, kết bạn/chat, duyệt yêu cầu, đếm ngược nhận suất: PASS trọn vòng trên `e41b6bd` (158,2 giây). Sau đó chỉ thêm một dòng min-block-size cho trường nhập cảm ứng; đã chạy lại toàn bộ responsive/HTTP và build cho thay đổi đó.

Commit `e41b6bd` đã push và deploy Worker version `84f468b1-28c9-4470-bf8e-872490daf0ac`, 100% traffic; bindings giữ nguyên, Access vẫn bảo vệ staging. Đợt vùng chạm ô nhập/chọn đã push riêng ở `a82b042` sau khi kiểm chứng. Thông tin deploy cuối ghi trong phần dưới.

Các phép thử chạy trên Next production local với dữ liệu giả lập cô lập. Viewport, safe-area, chữ lớn và engine đều được mô phỏng; chưa kiểm trên điện thoại/iPad vật lý hoặc bàn phím hệ điều hành thật. Không coi các phép thử này là bảo đảm cho mọi thiết bị.

Log: `.local/qa/responsive/{run.log,measurements.json}` và `.local/qa/ux-review/responsive*/`. Các ảnh tự động giữ trong `.local/qa/responsive/`; không đưa cấu hình riêng hoặc tài khoản thật lên repository.

Deploy cuối: mã ứng dụng `a82b042`, Worker version `290c63f5-acea-44bf-bc9c-99eb4ad86b70`, 100% traffic; đối chiếu sau deploy xác nhận bindings giữ nguyên, Access hoạt động và avatar flag vẫn true.
