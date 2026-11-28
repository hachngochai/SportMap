# Chủ buổi và điểm danh

Hai checkpoint chạy trên Next production Windows và Workerd WSL cô lập, với tài khoản QA.

## Chuyển chủ buổi

- Code **83b2bb28d835cde548f48a3e335082f738a10e64**, migration **20261119004600**. Chủ buổi đang còn hiệu lực mời người có suất xác nhận, người đó xem và đồng ý qua Hộp thư. Quyền sửa chuyển cùng giao dịch. Chủ mới tiếp tục chiếm đúng một suất. Suất chủ cũ trả về nếu chủ cũ chơi. Link chuyển khách chưa dùng được thu hồi, số suất khách vẫn giữ. Người còn lại nhận thông báo và giữ trạng thái hiện tại. Bước chọn người nhận bảo vệ các cặp đã xác nhận và các quan hệ chặn đang áp dụng.
- DB kiểm offer hết hiệu lực khi đổi lịch, từ chối người không đủ quyền, retry, xóa tài khoản chủ cũ sau bàn giao và xóa chủ hiện tại khiến buổi chưa diễn ra bị hủy kèm thông báo. Repo **187/187**, 0 skip.
- Next **7zvih1rjfU5TSDgTOJzgv** và Workerd **LHnWU8wZGxuhOvmsB84yG** với SHA-256 cây .open-next **082c72b2e02846f23d784333e94299b25db42cf0d88711d74efebe0c96ecf394**. Chromium desktop/touch và WebKit touch qua cả hai runtime. Fixture **a98d6c1e6103711876637b1a48b4b3f124b144f8** mở tab Cập nhật rồi kiểm đúng thông báo theo link của buổi. [Next](next-handover.json) · [Workerd](workerd-handover.json).

## Chủ buổi vắng và điểm danh không thống nhất

- Code **f5703feb5e19b346ec9ce6e5bc6771965770dfee**, migration **20261119004700**. Người có suất báo chủ vắng sau giờ bắt đầu kể cả khi chủ chưa hoàn tất buổi. Khoản điểm danh hai bên ghi khác có đường gửi kiểm duyệt. Người báo xem kết quả riêng. Kiểm duyệt viên trong phạm vi được giao ghi lý do. Trong lúc chờ, trường hợp của người báo được loại khỏi thống kê. Nếu kiểm duyệt xác nhận chủ vắng, cả buổi được loại. Buổi hủy và kết quả thiếu thống nhất không làm giảm uy tín.
- DB kiểm người ngoài, thành viên khác, moderator là một bên, retry, tranh chấp sau khi cập nhật điểm danh và xóa tài khoản. Kiểm trình duyệt giữ bản nháp khi ghi chú chứa thông tin liên hệ, tiếp tục thao tác khi sửa, kiểm duyệt duyệt và phản hồi chỉ cho đúng người. Repo **188/188**, 0 skip.
- Next **I7hYbmW6rzHyEwghJU8z5**, Workerd **QkrQX462fVFt7K28gNjPs**, SHA-256 cây .open-next **2beba943da832c69463d2433e90c32addddcde5b51abfd9f461f2084b5788bd0**. Chromium desktop/touch và WebKit touch qua cả hai runtime. [Next](next-attendance.json) · [Workerd](workerd-attendance.json).

[Ảnh desktop](desktop-review.png) · [Ảnh WebKit touch](mobile-review.png).
