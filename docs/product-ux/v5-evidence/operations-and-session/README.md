# Vận hành và phiên trên màn hình hẹp

## Trang vận hành

- Code `42af55198f8dce205ab9e8970eb1c9bd850ed8ed`, migration `20261119004800`. Trang `/admin/operations` lấy số hàng chờ đề xuất sân, ca kiểm duyệt, lần hoàn tất job và trạng thái outbox từ DB. Chỉ quản trị viên còn quyền mở được. Job ghi dấu hoàn tất cùng transaction. Email ở trạng thái tắt trong fixture. `SPORTMAP_REQUEST_METRICS_ENABLED` bật ở Worker test để ghi nhóm route, status, thời gian và mã tra cứu ngẫu nhiên.
- `pnpm test` đạt 190/190. Next production `X8c5h0I_MVsQEPb_T1Qd5` qua Chromium desktop 1440, Chromium touch 390 và WebKit touch 390. [Kết quả Next](next-operations.json).
- Workerd xác nhận cùng chức năng trên checkpoint `20923e14fae9660d8b4a9ba0d189dd8bce63d27f`. Cả ba trình duyệt kiểm mã `X-SportMap-Request` và `Server-Timing` thật. Build ID `rLG6nF5octepngHLpA_IA`, SHA-256 cây `.open-next` `b48dc17615d2ac784ac561a7880fb23ef36431ee997f6f9eabfc68612a782f80`. PostgreSQL native 2/2. [Kết quả Workerd](workerd-operations-session.json).
- Lượt Workerd đầu thiếu cờ trong binding fixture. Bản sửa fixture `0666e6c` đã chuyển cờ vào đúng runtime. Một lượt trung gian dừng ở đăng nhập từ link khách trên WebKit. Lượt cuối dùng cùng kiểm tra, qua đủ ba trình duyệt. [Ảnh desktop](desktop-operations.png) · [Ảnh WebKit touch](mobile-operations.png).

## Điều hướng phiên và 320 px

- Cookie thông báo phiên chứa UUID ngẫu nhiên và chỉ dùng để yêu cầu tab mở lại dữ liệu. Cookie đăng nhập vẫn HttpOnly, quyền được kiểm bằng phiên và DB. Tab cũ đối chiếu marker khi nhận tín hiệu trình duyệt, khi focus hoặc khi trở lại bằng Back. Phiên mới tải lại route qua server.
- Test mở đồng thời hai tab. Tab thứ hai đang xem một khoản phí riêng, tự về đăng nhập khi logout ở tab thứ nhất. Back không trả email tài khoản cũ. Đăng nhập tài khoản QA khác cập nhật cả hai tab. Forward về sổ phí cũ bị từ chối và không có nội dung riêng. Chromium desktop, Chromium touch và WebKit touch qua trên Workerd `20923e1`. [Kết quả](workerd-operations-session.json).
- Ở 320 px với chữ 125%, menu có nhãn đầy đủ, thao tác chạm và mục Đăng xuất, nằm trong viewport. Escape đóng menu và trả focus. Các lượt thử giữ assertion về chiều rộng. Chuyển sang đo trực tiếp phần chữ vì hộp chữ của Chromium có thể báo chiều cao cuộn vượt line-height một pixel dù mọi ký tự hiển thị. Tắt prefetch hai link trong thanh công cụ admin sau khi WebKit báo lỗi khi rời route. [Ảnh WebKit ở 320 px](mobile-account-320.png).
- Môi trường Next/Workerd ở trên dùng tài khoản synthetic và loopback. Thiết bị thật, Hosted V5, quan sát email và đầu mối trực hàng chờ còn thiếu.
