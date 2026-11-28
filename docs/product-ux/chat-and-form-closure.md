# Thu hồi chat khi hủy kèo và lỗi form

Ca 41 của MASTER PROMPT yêu cầu thu hồi quyền chat khi kèo hủy hoặc khi người chơi mất suất. Migration `20261108000100_close_cancelled_game_chat.sql` cập nhật điều kiện quyền ở DB. Sau khi hủy, cả chủ kèo và người đã xác nhận suất mất quyền đọc lịch sử, xem bản xem trước và gửi tin. Các phiên truy cập cũ được kiểm tra lại ở lần gọi tiếp theo. Kèo đã diễn ra hơn một ngày vẫn đọc được theo quyền hiện tại và đóng gửi. Tin nhắn và bằng chứng đã gửi cho kiểm duyệt vẫn được giữ. Báo cáo mới từ trang chat cũ sẽ kiểm tra lại quyền đọc.

Ca 38 được cải thiện bằng kiểm tra ngày giờ hợp lệ, lỗi mô tả có thông tin liên hệ gắn đúng trường, lỗi trình độ và số suất có chỉ báo truy cập, và mở phần tùy chọn nếu pace hoặc thông số khác có lỗi. Sau lỗi validation, form giữ các giá trị để sửa rồi gửi lại. Ca QA đã bắt được lỗi reset của React: lựa chọn loại chi phí và đơn vị trong payload bị trả về mặc định, dù số tiền vẫn được giữ. Form hiện chặn reset tự động trước khi chuyển trang thành công. Các lỗi DB chung do điều kiện thay đổi đồng thời vẫn hiển thị ở cấp form.

## Kết quả local ngày 08/11/2026

- 68/68 DB/unit, HTTP/Auth 1/1, 32/32 Auth/PostgREST và 48 Playwright PASS. Sáu SKIP là ba ca ghi dữ liệu chạy một lần trên desktop.
- Chromium desktop, Chromium Pixel 7 và WebKit iPhone 13 giả lập kiểm tra dữ liệu còn nguyên sau khi sửa rồi gửi lại, lỗi mô tả chứa liên hệ và khoảng pace sai. Hai phiên desktop đã thử kèo bóng đá từ tạo, xin, duyệt đến hủy rồi mở lại URL chat cũ.
- Regression DB kiểm tra cả host và người đã xác nhận suất mất quyền ở RPC cũ, lịch sử phân trang, bản xem trước Hộp thư và gửi tin. Kiểm tra đọc đối với kèo đã diễn ra vẫn qua.
- Typecheck, production Next build, OpenNext và Wrangler dry-run mặc định/pilot đã qua. Đã cleanup lượt `qa-dcommdndfnok` theo manifest. Kết quả hosted trong lượt này chỉ gồm dry-run migration và Cloudflare Access trả 302 khi thiếu phiên.

## Triển khai

Nhánh này tiếp nối `a48e8e3` vì migration Hộp thư cũng đang chờ staging. Dry-run ngày 08/11/2026 trên project `mcrdupewchjcerfsjegz` liệt kê đúng hai migration theo thứ tự:

1. `20261108000000_notification_pages.sql`
2. `20261108000100_close_cancelled_game_chat.sql`

Cả hai chờ phê duyệt hosted trước khi áp dụng và deploy. Sau áp dụng, dùng hai phiên đã qua Access để kiểm tra chủ kèo và người confirmed đọc chat trước hủy, rồi cả hai mất quyền đọc/gửi và không còn hội thoại trong Hộp thư sau hủy. Kiểm tra lại quyền ở RPC, không chỉ nhìn nút trên giao diện.

Rollback Worker có thể giữ schema phân trang. Quyền chat được thực thi tại DB, nên rollback Worker vẫn giữ việc thu hồi. Nếu cần khôi phục chính sách đọc lịch sử kèo hủy, chuẩn bị migration thuận riêng từ định nghĩa cũ và duyệt thay đổi quyền trước.
