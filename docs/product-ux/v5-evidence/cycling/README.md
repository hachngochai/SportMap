# Kiểm đạp xe ngày 20/11/2026

Migration đến 20261119003600. Dữ liệu và tài khoản synthetic trên cả hai runtime cô lập.

- Next production Windows artifact **1efc75f12b53d67f1cfd92c2ca8dcd811faeb3da**, build **maWoQEYzoxcEzV-aGLZKn**. Chromium desktop 1440, Chromium touch 390 và WebKit touch 390 đều qua luồng chạy bộ và đạp xe. [Kết quả Next](next-browser.json).
- Native Workerd WSL artifact **b6d8793f5c2652a466e4d3984d2937f1a401ef9c**, OpenNext build **XGWZmtpIfm31SemW7N9qB**. SHA-256 cây .open-next theo thứ tự đường dẫn **e1891b77aad9526a0697cd8dba6712677e45d6e7f51ff8d3fa603f6ce237b3c9**. Hyperdrive local, PostgreSQL 17/PostGIS riêng. Cả ba cấu hình trình duyệt đều qua. [Kết quả Workerd](workerd-browser.json).
- Typecheck, Next production build, OpenNext build, Wrangler dry-run. Suite repo **175/175**, 0 skip tại checkpoint đạp xe, ca hủy và rời đoàn đã chạy lại khi bổ sung assertion. Native DB **2/2** ở artifact Workerd.
- UI kiểm chuyến Road một chiều và cách quay về, hai nhóm tốc độ trung bình khi di chuyển, loại xe/trợ lực, no-drop có người dẫn/chốt, đường dẫn thuê xe ngoài SportMap, lọc cự ly/tốc độ cùng nhóm, xin nhập đoàn và host duyệt. Đổi giờ nhập hoặc điểm nhập cần người chơi đọc điều kiện rồi host duyệt lại. Lượt duyệt từ màn hình cũ trả stale, chỗ được giữ đến hạn.
- DB kiểm MTB riêng, xe không phù hợp, điều kiện trợ lực, nhóm đầy, guest link, retry, đọc theo quyền, hủy vì địa điểm, báo về trước và điểm danh riêng. Tìm gần dựa trên ghim xuất phát. Không nhập lịch hoặc giá từ trang ví dụ. [Saigon Cycles](https://xedapcaocap.com/tour/).
- Lượt đầu xác nhận lại chạy bộ đã lưu nhưng tự chuyển khỏi trang, gây lỗi tải RSC trên WebKit. Sửa bằng trạng thái xác nhận do server trả ngay tại trang. Lượt Workerd tiếp theo thấy request Explore từ liên kết ở khung trống Hoạt động. Tắt prefetch tự động cho liên kết này rồi chạy lại. Log các lượt ở .local/qa/v5/.

## Ảnh

- [Form điểm nhập đoàn ở 320 px](mobile-cycling-create-320.png).
- [Duyệt điểm nhập mới trên WebKit touch](mobile-cycling-host-review.png).
- [Chi tiết chuyến đạp desktop](desktop-cycling-detail.png).

## Social, Gravel và MTB

Ứng dụng `5ae82979e7301be91d44b53a1f3f43668458344b`, fixture `2bc9cea173ab7528ef2d01576042fc0691c53e8f`, migration `20261119005900`. Workerd WSL build `2RGhlwF-AbwFK3L9dpTQj`, SHA-256 cây `.open-next` `b2cd630da2a6f7c89d5ecbd0216ee53fa59bf34064a667b5e262cf55cf4d5dfe`. WebKit touch 390 qua luồng tạo, lọc, chọn xe, xin và duyệt trên Auth synthetic/PostgreSQL native.

- **CY01.** Buổi 18 km ghi rõ tốc độ hành trình 17,5–20 km/h, yêu cầu tên người dẫn, người chốt và cách báo về trước. Bộ lọc no-drop loại các chuyến cùng dải tốc độ chỉ theo nhịp riêng. [Mobile Social](webkit-390-cycling-social-request.png).
- **CY03.** Gravel và MTB tách loại tuyến, địa hình, mức kỹ thuật, loại xe và chính sách trợ lực. Cùng dải tốc độ vẫn lọc đúng loại. Card và form xin suất hiển thị kỹ thuật. Chuyến MTB chỉ nhận xe địa hình và không có lựa chọn trợ lực. DB xác nhận mỗi yêu cầu được duyệt và còn đúng một suất. [Mobile Gravel](webkit-390-cycling-gravel-request.png) · [Mobile MTB](webkit-390-cycling-mtb-request.png).

Cùng lượt qua hồi quy Road hai nhóm, nguồn thuê xe, điểm nhập đoàn và đổi lịch. Lượt đầu đọc danh sách xe trong lúc form đang tải. Fixture cuối kiểm pathname và đợi select hiện rồi mới so chính xác các loại xe. Lần chạy Next WebKit sau khởi động lại dừng từ chuyển hướng đăng nhập. Kết quả WebKit Workerd và luồng Road từ hai runtime được lưu riêng. [Kết quả WebKit Workerd](workerd-webkit-variants.json) · [Checklist V5](../../v5-implementation.md).

## Hỏi chủ buổi trước khi xin suất

- **CY05.** `dc217870b0f940fa40041426367fd2db4c0dbab0`, migration `20261119005900`. Chi tiết và form xin suất đặt thông tin chuẩn bị cùng điều khoản thuê xe trước thao tác đăng ký. WebKit touch 390 trên Workerd qua gửi lời mở đầu, chủ buổi mở từ Hộp thư, đồng ý, trả lời và người hỏi đọc được phản hồi. DB kiểm chưa có suất trước và sau cuộc trò chuyện. Sau khi gửi yêu cầu và được duyệt mới có suất. [Kết quả Workerd](workerd-webkit-preparation.json) · [Thông tin thuê xe](webkit-390-cycling-novice-rental.png) · [Cuộc trò chuyện](webkit-390-cycling-novice-conversation.png).
- Workerd build `9b7qfKGdetfaqpU_4LNcI`, SHA-256 cây `.open-next` `3ec47a3b4c50e1bf5a492cc16a908e29132d568b55cebf562299da48c21cfaed`. Typecheck, Next build, OpenNext build và Wrangler dry-run qua. DB chat 7/7 và DB native 2/2.
- Next Windows build `q2bx7YoeulMggqNo_iAsC` có ảnh luồng đạp và tới các ca cuối. Kết quả toàn suite WebKit **FAIL** vì một request tải trước trang nhóm bị trình duyệt chặn. `9f51c67` bỏ prefetch tự động ở liên kết hồ sơ nhóm. [Kết quả Next](next-webkit-preparation-failed.json).
