# D. Hành trình và các quyết định trên giao diện

So sánh đường đi từ giao diện ngay sau khi người dùng đã đăng nhập, trừ ca chỉ xem công khai. Các số dưới đây là bước trên màn hình, không phải thời gian đo với người dùng. Một bước là chọn bộ lọc, mở một mục hoặc gửi form. Không đếm từng lần gõ.

| Nhu cầu | Trước → sau | Kết quả hoặc điều kiện còn thiếu |
|---|---|---|
| Xem cầu lông tối nay | Khám phá, lọc môn, lọc 24 giờ, mở thẻ → Khám phá, lọc môn, chọn Tối nay, mở thẻ. 3 thao tác sau khi vào Khám phá, 1 chuyển trang. | Bắt đầu từ 18:00 tới trước 00:00 theo giờ nơi chơi. Có thể xem kèo công khai trong bản thử mà không lập hồ sơ. |
| Đã có sân, tuyển thêm hai người | Gửi form → Kèo của tôi → mở chi tiết → tự chép URL. Giờ gửi form → chi tiết → Sao chép link. Bớt 1 lần chuyển trang. | Suất tính theo người tuyển thêm. Đã duyệt mới có suất. Link vẫn qua Access. |
| Cần thủ môn | Chọn bóng đá và điều kiện vị trí trong form, gửi → chi tiết. | Có thể diễn đạt vị trí cần tuyển. Chưa giữ suất riêng cho thủ môn và cầu thủ sân. |
| Tìm bạn đánh tennis | Khám phá → Tìm bạn → tennis → tìm. Số thao tác tương đương, màn hình gợi ý hồ sơ tại chỗ và thu radar xuống sau kết quả. | Vẫn cần đúng môn, ô chơi và quyền hiển thị để gửi lời mời. Thẻ hiện lựa chọn đánh đơn/đôi nếu người đó cho phép hiển thị hồ sơ. |
| Tìm nhóm chạy vừa pace | Khám phá → chạy bộ → mở kèo. Thẻ và chi tiết nay ghi cự ly và khoảng phút/km khi host khai. | Điền pace muốn chạy và cự ly tối đa, rồi bấm Áp dụng điều kiện. Buổi thiếu thông tin hoặc không khớp được loại khỏi kết quả. Trong chi tiết buổi còn mở hoặc đang đầy, mục So với pace của bạn dùng khoảng đã khai để so với giá trị nhập tại chỗ. |
| Pickleball cho người mới | Khám phá → pickleball → lọc trình → mở kèo. 3 thao tác, 1 chuyển trang sau khi vào Khám phá. | DUPR tùy chọn và ghi rõ tự khai. Cấu hình mức trình cơ bản vẫn dùng bốn mức. |
| Đến lượt trong danh sách chờ | Mở Kèo của tôi → tìm dòng giữ suất → xác nhận. Sau thay đổi, việc có hạn lên trước trong Cần xử lý. | Giữ deadline và xác nhận tại DB. |
| Đọc Hộp thư | Mở Hộp thư. Thông báo xin suất, giữ suất và đổi lịch chưa đọc nằm trước cập nhật chung. Bấm Làm mới khi muốn xem thay đổi. | Chat riêng và chat kèo có chung danh sách với bản xem trước theo quyền hiện tại. Làm mới vẫn gửi một yêu cầu từ trình duyệt theo thao tác. |
| Kiểm tra chi phí | Đọc ngay trên thẻ, không cần chuyển trang. Mở chi tiết thấy cùng cách diễn giải. | Chưa rõ, miễn phí, chia thực tế và dự kiến là bốn trạng thái riêng. Chi phí có số đi kèm đơn vị. |
| Sửa hồ sơ nhưng giữ riêng tư | Tài khoản → hồ sơ → chọn môn/vùng và chế độ hiển thị → lưu. | Có thông tin theo môn đã chọn. Biệt danh, bio và ghi chú riêng được thu gọn. Hồ sơ mới giữ ẩn mặc định. |
| Chưa chốt sân | Khám phá → CTA đăng lời rủ → mở form → gửi. Từ kết quả rỗng giữ môn đã lọc. | Sau khi chốt, mở lời rủ → tạo kèo từ mẫu → chọn sân/giờ → gửi. Bỏ vòng tìm và gắn lại kèo sau khi đăng. |

## Giao diện đã nghiệm thu

Desktop Chromium và hai cấu hình mobile giả lập Pixel 7 Chromium, iPhone 13 WebKit. Có kiểm tra không tràn ngang, focus bàn phím qua link bỏ qua điều hướng, list trước khi tải map, bản đồ WebGL và danh sách khi chặn tile. Form các môn đổi trường theo môn. Bài chốt lời rủ chạy desktop và kiểm tra trạng thái sau khi tạo.

Playwright sinh ảnh viewport bằng dữ liệu synthetic từ màn khám phá, Kèo của tôi, form có lỗi, hồ sơ và kèo vừa chốt. Đường dẫn đầu ra là `.local/qa/local/product-artifacts/` trong checkout chạy QA. Không lưu ảnh tài khoản thật trong Git. Chưa có nghiên cứu usability với người thật, thiết bị vật lý hoặc kiểm thử screen reader độc lập.
