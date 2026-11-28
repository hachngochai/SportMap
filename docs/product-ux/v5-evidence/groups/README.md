# Lịch nhóm và mở buổi vãng lai

Checkpoint lịch có migration **20261119004200** ở **02de366a7ecd898dbe7d3f2672fb6741d34fef2a**. Thêm mở buổi qua form đúng môn ở **beff2dad7566ccb3f3d2e2d8db109b4a2ae3319e**, DB đến **20261119004300**. Tài khoản, giá, sân và hẹn đều là dữ liệu QA cô lập.

- Next production Windows **Qw3BKnyJdwXnVqlBF26aZ** và Workerd WSL **vZUtrkzcg2Ph4XSCxcK5t**. SHA-256 cây .open-next theo thứ tự đường dẫn **7520cc695238f6afcd52ce9e1f6b49e10a3d48c00b61868c542e16dc90781ea3**. Chromium desktop 1440, Chromium touch 390 và WebKit touch 390 qua trên cả hai runtime. [Next](next-browser.json) · [Workerd](workerd-browser.json).
- Typecheck, build Next/OpenNext, Wrangler dry-run và repo **183/183**, 0 skip. Suite PostgreSQL/PostGIS native **2/2**. Lịch cũ còn ngày và ID khi nâng migration. Test quyền thành viên, điều phối viên, người ngoài, revocation, phản hồi cũ, replay job và ngoại lệ hủy. Lịch sử giữ giờ trước thay đổi, một thông báo cho mỗi người/revision.
- Chủ hội tennis đặt lịch hai ngày mỗi tuần và ngày kết thúc, duyệt thành viên, mở buổi theo preset rally. RSVP vào ledger ở trạng thái giữ chỗ và yêu cầu người chơi xác nhận điều khoản. Buổi mang snapshot phí vãng lai và thời lượng của hội. Đổi giờ giữ chỗ có hạn, tạo revision và chờ xác nhận lại. Hủy riêng một buổi không sinh lại khi job chạy tiếp.
- SQL căn vào quy tắc môn khi chuyển RSVP. Nếu cần lựa chọn vị trí hoặc cặp, rating bắt buộc, hoặc các suất nhóm dùng hết phần tuyển, chủ buổi thấy lỗi và có thể chủ động mời gửi yêu cầu mới. Biểu mẫu bơi xác nhận ngưỡng bơi liên tục và nhóm làn trước khi biến suất giữ thành suất xác nhận. Người ngoài vẫn đi qua luồng xin suất và chủ buổi duyệt.
- Lượt đầu bộ thử thiếu RPC xin gia nhập trong adapter loopback. Sửa hợp đồng adapter ở **7278ab4f0c82188c65162d12eed32396b134dd33**, khẳng định trang xác nhận đã lưu và chạy lại trên cả hai runtime. Log các lượt ở .local/qa/v5/.
- Lịch nhóm ở checkpoint này gắn địa điểm catalog và vẫn có thể dùng lịch riêng trước khi mở vãng lai.

## Chuyển chủ nhóm

- Checkpoint **bbf3caeb84eca1242deaf2c82e099444562ea2de**, migration **20261119004400**. Host mời người đã được duyệt, người đó đồng ý, quyền quản lý và mã mời đổi cùng giao dịch. Chủ cũ có thể rời nhóm. Lịch và ID các buổi được giữ nguyên. Xóa tài khoản chủ cũ sau khi bàn giao giữ nhóm và lịch. Nhóm còn gắn với tài khoản bị xóa báo cho thành viên trước khi đóng. Thử DB có OTP mới, offer hết hạn, rút tư cách rồi gia nhập lại, người ngoài và retry.
- Next **00GZ-XF49diRcZjjNv6zV** và Workerd **mo2PH8FQmP190PA0vlUSU** có SHA-256 cây .open-next **25054cc9d872261c2b952bb15a3282d9dd785dfb1b9b08e23efd09f03911cfc1**. Chromium desktop/touch và WebKit touch qua. Fixture **5aa6a5e5edfa998fd7f6f22df377e045f66d38b3** dùng vai trò combobox để chọn đúng thành viên. Suite repo **184/184**, 0 skip. [Next](next-handover-browser.json) · [Workerd](workerd-handover-browser.json).
- Chuyển chủ từng buổi đã công khai, thông báo đời sống nhóm qua email và kiểm hosted gắn với các checkpoint tiếp theo.

## Nguồn giờ chính thức của buổi nhóm

- Checkpoint **554286295e02c16a23c05529b95dc2e17b31c083**, migration **20261119004500**. Nâng cấp giữ giờ đã sửa lẻ từ editor cũ. Sửa giờ ở lịch nhóm khóa cùng occurrence và game. Phiên bản và thông báo cập nhật theo lần lưu. Quy tắc đổi giờ bể vẫn gỡ xác nhận làn cũ. Sửa chuỗi có thể phục hồi ngày bị bỏ theo quy tắc cũ nếu chưa có game, trong khi buổi hủy riêng vẫn giữ trạng thái hủy.
- Next **GE8TRFCumerhqRt-5e8JD** và Workerd **5_O-7pg79r2H_qKNfPJ_1**, SHA-256 cây .open-next **7ae12fd6541a961b2adc35830ef6e38633ff345d7deb5701075cafe6ad51406b**. Chromium desktop/touch và WebKit touch đều kiểm giờ chỉ đọc ở editor game, đường sang lịch nhóm và thao tác đổi giờ sau khi mở vãng lai. Repo **185/185**, native PostgreSQL **2/2**. [Next](next-group-time-browser.json) · [Workerd](workerd-group-time-browser.json).

[Ảnh desktop](desktop-calendar.png) · [Ảnh WebKit touch](mobile-calendar.png).
