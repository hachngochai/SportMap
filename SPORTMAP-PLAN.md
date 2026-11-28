# SportMap — Kế hoạch sản phẩm và danh mục tình huống sử dụng

Tài liệu đặc tả mục tiêu sản phẩm, danh mục tình huống sử dụng (`A01–D06`), máy trạng thái nghiệp vụ và tiêu chí nghiệm thu của SportMap tại Việt Nam. Xem kiến trúc kỹ thuật tại [ARCHITECTURE.md](ARCHITECTURE.md), quy tắc bảo mật tại [SECURITY.md](SECURITY.md) và bản đồ tính năng hiện có tại [SPORTMAP-HANDOFF.md](SPORTMAP-HANDOFF.md).

## 1. Quyết định sản phẩm

**SportMap giúp bạn chọn một vùng trên bản đồ, tìm được kèo thật sự còn chỗ hoặc một người hợp để cùng chơi, rồi chốt việc ra sân.**

- **Kèo** dành cho buổi có giờ và sân công cộng, điểm hẹn công cộng hoặc cơ sở do chủ buổi khai báo. Thẻ cho biết còn bao nhiêu suất, cách xin suất và thông tin đặc thù theo môn. Sổ chia phí chỉ ghi nhận khoản chia và đối chiếu ngoài app; hệ thống không thu tiền hay giữ cọc.
- **Bạn chơi** dành cho người tự nguyện cho phép tìm thấy theo khu vực muốn chơi, môn, trình độ và lịch thường rảnh. Người chơi có thể đang offline. Sau khi hai bên đồng ý, mở chat riêng và đề xuất buổi chơi.
- **Rủ lập kèo** dành cho lúc chưa chốt sân hoặc giờ, với nhãn “Đang gom người”. Bày tỏ quan tâm không giữ suất. Chỉ chuyển sang kèo đã chốt khi có chủ buổi, sân và giờ cụ thể, sau đó người quan tâm chủ động xin suất.
- **Radar “Rảnh ngay”** bật tự nguyện trong 20 phút, trả tín hiệu nhóm trong ô vùng chơi đã chọn mà không cần thu vị trí thiết bị.
- **Phạm vi môn:** hỗ trợ 9 môn thể thao (bóng đá, cầu lông, pickleball, tennis, bóng rổ, bi-a, chạy bộ, đạp xe, bơi), mở rộng thông qua danh mục cấu hình và schema đặc thù từng môn.

## 2. Những vấn đề quan sát được và cách xử lý

### Thông tin rải ở nhiều kênh, nguồn cũ vẫn có ích

Các nhóm cộng đồng hiện dùng Facebook cho tuyển vãng lai/tuyển cố định và Zalo để cập nhật lịch, bình chọn, nhắc hẹn. Người chơi thường phải nhắn hỏi lại vì bài đăng thiếu rõ ràng giữa “sân chưa rõ”, giờ thực tế và số suất còn lại.

**SportMap** tạo một link kèo xem được trực tiếp trên web và chia sẻ qua Facebook/Zalo. Sân, giờ và tình trạng suất đọc từ cùng một bản ghi; host cập nhật một lần thì link cũ luôn phản ánh trạng thái mới nhất (còn chỗ, đã đầy, đổi lịch hoặc hủy). Khi đổi giờ hoặc sân, hệ thống thông báo cho người đã đăng ký. Không tự động nhập nội dung nhóm kín, danh bạ hay số điện thoại.

### Bấm tham gia và có suất là hai trạng thái khác nhau

Người chơi cần phân biệt rõ giữa đã gửi yêu cầu và đã được xác nhận chỗ.

**SportMap** hiển thị tách bạch trạng thái gửi yêu cầu, chờ duyệt/chờ suất, cần xác nhận lại và đã có suất. Các thỏa thuận tài chính thực hiện ngoài app (có thể ghi nhận trong sổ chia phí); giao dịch đặt sân hoặc thanh toán nếu có trong tương lai thuộc module booking riêng.

### Từ “thiếu người” có nghĩa khác nhau theo môn

- **Bóng đá:** nhu cầu gấp trong ngày theo vị trí (ví dụ thủ môn), tuyển thành viên đá đều hằng tuần, hoặc đã đặt sân và tìm cả đội đối thủ. Một suất thủ môn, hai suất cầu thủ và một đội đối là ba đơn vị khác nhau.
- **Cầu lông:** đăng ký vãng lai lẻ, đăng ký cặp 2 người, tuyển cố định hoặc kèo chào người mới. Số sân, khoảng trình (ví dụ TBY, TB, TB+ kèm diễn giải), giới hạn người/sân và hạn hủy đều ảnh hưởng quyết định.
- **Pickleball & Tennis:** đánh đôi cố định, tìm partner cho một buổi, social xếp vòng theo trình, kèo tính điểm trình hoặc kèo chào người mới.
- **Bóng rổ, Bi-a, Chạy bộ, Đạp xe & Bơi:** cần tiêu chí riêng như thể thức sân/bàn/phân môn, điểm hẹn công cộng, cự ly, nhóm nhịp chạy/tốc độ hoặc hướng dẫn an toàn bể bơi/nước mở.

## 3. Giao diện và cách quét bản đồ

1. **Khám phá** là trang trung tâm. Một ô tìm kiếm gom nhóm cho môn, khu vực, sân và kèo; hai tab “Kèo | Sân chơi”; bộ lọc môn, thời gian và trình độ theo từng môn với chip thể hiện điều kiện đã áp dụng.
2. Kéo hoặc phóng bản đồ chỉ đổi góc nhìn; chỉ chạy tìm kiếm khi người dùng chủ động áp dụng vùng hoặc bán kính. Hủy request cũ hoặc bỏ kết quả đến trễ. Tìm được bằng tên sân có/không dấu, địa bàn hành chính hoặc chọn vùng thủ công khi không cấp GPS.
3. Ghim sân công cộng chính xác cho kèo đã chốt, gom cụm khi thu nhỏ. Bấm cụm mở danh sách. Với Bạn chơi, dùng ô vùng chơi ở độ phân giải cố định, áp ngưỡng nhóm cho chế độ ẩn danh và ngăn kết hợp bộ lọc hẹp để suy ra cá nhân.
4. Giao diện đáp ứng cho cả **điện thoại (mobile-first)** lẫn **máy tính (PC)**: trên điện thoại có danh sách ưu tiên kết quả, hộp thoại lọc/bản đồ và nút Bản đồ nổi khi cuộn; trên PC có thanh công cụ ngang, dải chọn môn gọn và chế độ bản đồ chia đôi cạnh lưới thẻ. Danh sách và điều khiển bàn phím/trình đọc màn hình hoạt động đầy đủ kể cả khi bản đồ lỗi.
5. Thẻ kèo ưu tiên giờ, địa điểm, trình độ, số chỗ và một hành động chính theo trạng thái (“Xin tham gia”, “Vào danh sách chờ”, “Xác nhận suất”).
6. Điều hướng 4 mục chính (“Khám phá · Bạn chơi · Hoạt động · Hộp thư”) kèm lối tạo kèo. Khách xem Khám phá và link kèo công khai; chỉ yêu cầu đăng nhập khi tạo kèo, xin suất, nhắn tin hoặc xem dữ liệu cá nhân. Giữ nguyên các bộ lọc khác khi người dùng thay đổi một điều kiện.

### Quét quanh điểm ghim

1. Chọn chế độ **Quanh điểm ghim**, đặt tâm trên bản đồ hoặc tìm tên sân/khu vực để đặt tâm nhanh. Chế độ chọn vùng hành chính hoặc xem toàn vùng vẫn hoạt động độc lập.
2. Chọn bán kính **1 / 3 / 5 / 10 km** (mặc định **3 km**). Bản đồ vẽ vòng tròn xem trước. Kéo/phóng bản đồ giữ nguyên tâm ghim; chỉ truy vấn mới khi người dùng bấm Áp dụng.
3. Ở lớp **Kèo**, sân nằm trong hoặc trên rìa vòng tròn được xét (xuyên ranh giới phường/xã) nếu kèo còn nhận người và khớp bộ lọc.
4. Ở lớp **Bạn chơi**, bán kính lọc **ô vùng chơi người dùng tự chọn** giao với vòng tìm kiếm đã làm thô, không trả tọa độ hoặc khoảng cách riêng của từng hồ sơ.
5. Khi không có kết quả, gợi ý mở rộng bán kính hoặc đổi giờ nhưng giữ nguyên tâm và môn. Khi bản đồ lỗi, vẫn chọn được sân/khu vực làm tâm từ danh sách. Tâm tìm kiếm là dữ liệu tạm, không gắn vào hồ sơ và không ghi tọa độ thô vào log hay analytics.

## 4. Danh mục tình huống sử dụng và hành vi nghiệm thu

**MVP** là chức năng cốt lõi. **Tiếp theo** mở rộng điều phối lặp lại. **Mở rộng** thuộc các module nâng cao độc lập.

### A. Khám phá và chia sẻ

- **A01 · MVP · Quét vùng có chủ đích.** Chọn vùng hành chính hoặc bán kính và bấm tìm trả đúng sân/kèo hoặc vùng chơi đã chọn. Hai lần quét liên tiếp chỉ giữ kết quả mới nhất. Duyệt được địa bàn khác với vị trí thiết bị.
- **A02 · MVP · Tìm theo thời gian thực tế.** Hôm nay, ngày mai, cuối tuần, chọn khung giờ theo múi giờ địa phương của sân, hỗ trợ ca qua nửa đêm. Kèo đã bắt đầu ẩn mặc định, hỗ trợ đóng đăng ký sớm.
- **A03 · MVP · Tìm sân và xử lý trùng.** Hỗ trợ tên có/không dấu, địa chỉ cũ/mới, bí danh và chi nhánh. Đề xuất hoặc báo lỗi địa điểm đi qua hàng đợi duyệt kèm lịch sử kiểm duyệt.
- **A04 · MVP · Dữ liệu trống hoặc mạng kém.** Phân biệt không có kết quả, đang tải, mạng lỗi và quá nhiều kết quả. Danh sách dùng được nếu tile lỗi. Giữ bộ lọc và vị trí cuộn khi quay lại từ chi tiết kèo.
- **A05 · MVP · Link chia sẻ Facebook/Zalo.** Mở trực tiếp từ trình duyệt trong ứng dụng, xem không cần đăng nhập, đăng nhập xong trở về đúng kèo. Thẻ chia sẻ không lộ danh sách người tham gia, số điện thoại hay vị trí riêng.
- **A06 · Tiếp theo · Lưu nhu cầu và thông báo.** Lưu vùng, môn, khung giờ và nhận cập nhật gộp khi có kèo hoặc người mới phù hợp; tắt theo từng loại và chống trùng thông báo.
- **A07 · MVP · Quét theo bán kính quanh ghim.** Ghim sân hoặc điểm bất kỳ, chọn 1/3/5/10 km và áp dụng. Kèo ở rìa vòng tròn được tính, kèo ngoài vòng bị loại kể cả khi cùng phường. Kéo bản đồ giữ nguyên tâm; đổi tab giữ nguyên phạm vi; API không lộ vị trí cá nhân.

### B. Tạo kèo, xin suất và tổ chức

- **B01 · MVP · Tạo kèo nhanh.** Chọn môn, sân hoặc điểm hẹn, giờ, số suất và trình độ; mỗi môn hiển thị trường đặc thù riêng (thể thức, vị trí, cự ly, nhịp chạy...). Hỗ trợ tạo lại nhanh từ mẫu.
- **B02 · MVP · Tuyển lẻ hoặc tuyển theo vị trí.** Tuyển khách vãng lai lẻ hoặc theo vị trí thi đấu cụ thể (ví dụ thủ môn, hậu vệ). Khi vị trí đã đủ, không thể nhận nhầm vị trí đó.
- **B03 · MVP · Cáp nguyên đội bóng.** Đội trưởng đại diện đội gửi/trả lời lời mời giao hữu cùng môn và khu vực; hai đội xác nhận độc lập trước khi chốt trận.
- **B04 · MVP · Đi cùng bạn.** Đăng ký theo cặp 2 suất: giữ đồng thời cả 2 suất hoặc đưa vào hàng chờ theo cặp.
- **B05 · MVP · Chốt suất và chống trùng.** Hỗ trợ tự nhận hoặc gửi duyệt. Hai thiết bị tranh suất cuối chỉ một giao dịch thành công; gửi lặp không tạo trùng yêu cầu.
- **B06 · MVP · Danh sách chờ.** Khi có suất trống, mời người/cặp phù hợp theo thứ tự với thời hạn xác nhận; hết hạn chuyển lượt. Chỉ hiển thị đã có suất khi giao dịch xác nhận hoàn tất.
- **B07 · MVP · Thỏa thuận và sổ chia phí ngoài app.** Ghi nhận khoản chia dự kiến/thực tế ngoài app; không thu tiền hay giữ cọc trong hệ thống.
- **B08 · MVP · Rút, trễ hoặc vắng.** Người chơi tự rút suất; điểm danh hai chiều phân biệt có mặt và vắng, hỗ trợ giải trình tranh chấp trước khi tính vào thống kê uy tín.
- **B09 · MVP · Dời sân, giờ hoặc hủy.** Chủ kèo cập nhật kèm lý do chuẩn. Đổi giờ hoặc sân chuyển các suất đã xác nhận sang cần xác nhận lại. Kèo hủy rời bản đồ, link cũ hiện trạng thái đã hủy.
- **B10 · MVP · Khách từ nhóm có sẵn.** Chủ kèo giữ trước một số suất nội bộ mà không nhập thông tin cá nhân người ngoài; tổng suất xác nhận và suất giữ không vượt sức chứa.
- **B11 · MVP · Điều phối trước và sau buổi.** Nhắc lịch trước giờ chơi, xem chi tiết địa điểm/chuẩn bị, chat kèo cho người có suất đã xác nhận, điểm danh hai chiều và báo cáo sự cố.
- **B12 · Tiếp theo · Kèo định kỳ và bàn giao.** Nhân bản từ mẫu, lập lịch nhóm hằng tuần, mở riêng từng buổi cho khách và bàn giao quyền chủ buổi có kiểm soát.
- **B13 · Tiếp theo · Xếp vòng và điểm.** Công bố thể thức social/xoay cặp và hỗ trợ xoay vòng sân/lượt chơi thủ công; tích hợp hệ điểm trình theo lựa chọn môn.
- **B14 · Mở rộng · Booking và hoàn tiền.** Tách giao dịch đặt sân và hoàn tiền sang module booking riêng khi có đối tác sân.

### C. Rủ lập kèo và kết bạn

- **C01 · MVP · Đăng nhu cầu khi chưa có sân.** Chọn môn, vùng, khung giờ, phong cách và hạn phản hồi; hỗ trợ bày tỏ quan tâm mà không giữ suất hay lộ địa chỉ cá nhân.
- **C02 · MVP · Chuyển nhu cầu thành kèo.** Chủ lời rủ chốt sân/giờ và tạo kèo liên kết; người quan tâm nhận thông báo để mở kèo và tự xin suất. Hết hạn chưa gom đủ thì tự đóng.
- **C03 · MVP · Tìm bạn theo vùng tự chọn.** Hồ sơ theo từng môn, trình độ tự khai, lịch thường rảnh và phong cách chơi; người dùng chủ động chọn chế độ hiển thị và có thể ẩn bất kỳ lúc nào.
- **C04 · MVP · Đồng ý hai chiều.** Cho phép gửi một lời nhắn mở đầu theo ngữ cảnh môn hoặc kèo; chỉ mở trò chuyện hai chiều khi người nhận đồng ý. Có giới hạn gửi, từ chối, thu hồi, chặn và báo cáo.
- **C05 · MVP · Kết nối sau buổi chơi.** Kết nối có chọn lọc khi các bên cho phép hiển thị; chat nhóm không tự cấp quyền nhắn riêng. Chặn ngăn lời mời mới và chat riêng nhưng vẫn giữ đường báo cáo sự cố trong kèo chung.
- **C06 · Tiếp theo · Bạn chơi đều và nhóm nhỏ.** Quản lý nhóm định kỳ, CLB và lịch hằng tuần chia sẻ với thành viên đã duyệt.
- **C07 · Tiếp theo · Radar Rảnh ngay.** Tín hiệu chủ động hết hạn sau 20 phút, giới hạn tần suất quét, gom theo ô vùng chơi, áp ngưỡng nhóm, tắt ngay khi đổi điều kiện và xóa vật lý bản ghi hết hạn.

### D. An toàn, riêng tư và vận hành

- **D01 · MVP · Quyền riêng tư vị trí.** Hồ sơ mặc định ẩn. Ba chế độ hiển thị tách bạch; khu vực muốn chơi do người dùng khai báo, tách khỏi vị trí thiết bị. GPS chỉ xử lý tạm phía client để tự xem, không gửi tọa độ chính xác vào API, log hay analytics.
- **D02 · MVP · Chống theo dõi.** Ô hiển thị cố định (`0.02°`), làm thô tâm tìm kiếm, áp ngưỡng nhóm cho ẩn danh/radar và giới hạn tần suất quét/đổi ô. Không ghim từng cá nhân lên bản đồ.
- **D03 · MVP · Chặn, báo cáo và an toàn khi gặp.** Báo cáo một chạm từ kèo, hồ sơ, ảnh hoặc tin nhắn với bằng chứng chụp phía máy chủ. Khuyến nghị hẹn tại địa điểm công cộng.
- **D04 · MVP · Xác thực và xóa tài khoản.** HTTPS, xác thực Supabase Auth, phiên cookie an toàn, rate limit fail-closed và tự xóa tài khoản xác minh OTP mới trong 5 phút.
- **D05 · MVP · Uy tín có ngữ cảnh.** Chỉ hiển thị tỷ lệ tham dự từ điểm danh hai chiều đã thống nhất khi đủ dữ liệu; tách trình độ khỏi độ tin cậy và hỗ trợ giải trình tranh chấp.
- **D06 · MVP · Quản trị sự cố.** Phân quyền rõ giữa người chơi, chủ kèo, kiểm duyệt viên theo quốc gia và quản trị nền tảng; hỗ trợ ẩn nội dung vi phạm, rà soát nguồn sân, hạn chế tài khoản và ghi nhật ký audit.

Tham chiếu pháp lý tại Việt Nam: [Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15](https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160&typegroup=) · [Nghị định 356/2025/NĐ-CP](https://vanban.chinhphu.vn/?classid=1&docid=216387&pageid=27160).

## 5. Quy tắc chốt trạng thái và tiêu chí nghiệm thu

### Trạng thái nhìn thấy từ phía người chơi

- **Lời rủ:** Đang gom người → Đã tạo kèo hoặc Hết hạn. Người quan tâm chỉ trở thành người tham gia sau khi xác nhận trên kèo liên kết.
- **Kèo:** Nháp → Mở nhận → Đầy hoặc Đóng đăng ký → Đã diễn ra. Đổi lịch hoặc hủy có trạng thái và thông báo riêng. Kèo đầy tự mở lại khi suất được giải phóng trước hạn.
- **Đăng ký:** Đã gửi → Chờ duyệt hoặc Chờ suất → Đã có suất; kèm các nhánh Từ chối, Hết hạn, Tự rút, Kèo hủy và Cần xác nhận lại. Lời mời hàng chờ giữ suất tạm đến hạn; chờ duyệt thông thường không trừ sức chứa.
- **Kết nối:** Đã mời (tối đa 1 lời mở đầu) → Đã kết nối (chat hai chiều), Đã bỏ qua/Từ chối, Đã thu hồi hoặc Hết hạn. Chặn hoặc xóa tài khoản thu hồi quyền nhắn riêng.

### Kịch bản nghiệm thu lõi

1. **Một kèo đi trọn vòng đời:** host tạo kèo, chia sẻ link, người chơi xin suất, host duyệt, hai bên nhận cập nhật và điểm danh hai chiều.
2. **Xử lý biến động:** tranh suất cuối đồng thời, rút suất và mời hàng chờ, đổi giờ/sân kèm xác nhận lại, hủy kèo — mọi bên thấy cùng một trạng thái nhất quán.
3. **Từ lời rủ đến buổi chơi:** đăng lời rủ theo vùng, gom người quan tâm, chủ lời rủ liên kết kèo công khai, người quan tâm nhận thông báo và tự xin suất.
4. **Từ Tìm bạn đến trò chuyện:** hồ sơ xuất hiện khi chủ tài khoản bật hiển thị, lời mời hai chiều mở chat riêng, chặn/ẩn thu hồi quyền đúng quy tắc.
5. **Biên an toàn và thiết bị:** chạy được trên mobile và desktop, hoạt động khi bản đồ lỗi, hai tài khoản đồng thời, giữ nguyên lọc khi quay lại, tắt hiển thị biến mất trong 30 giây và tự xóa tài khoản bằng OTP mới.

## 6. Lộ trình mở rộng theo module

- **Củng cố cộng đồng địa phương:** mở rộng độ phủ danh mục sân đã xác minh và bí danh địa điểm theo tỉnh/thành, lưu nhu cầu tìm kiếm tự động thông báo và hoàn thiện gửi thông báo ngoài web (email buổi chơi/Web Push khi hạ tầng sẵn sàng).
- **Công cụ cho CLB và thi đấu phong trào:** quản lý lịch định kỳ nâng cao, xếp vòng/lượt theo môn, hồ sơ huấn luyện viên (`Coach`) và giải đấu phong trào theo từng module độc lập.
- **Đặt sân và thanh toán đối tác:** tách riêng module `booking` theo dõi giữ chỗ, thanh toán, hủy và hoàn tiền minh bạch với đối tác sân.
- **Mở rộng đa khu vực:** thêm quốc gia/thành phố bằng cấu hình vùng, ngôn ngữ, múi giờ và cờ tính năng theo quốc gia.

## 7. Nguyên tắc kiến trúc dài hạn

- **Môn thể thao là dữ liệu:** định nghĩa môn và trường đặc thù bằng cấu hình (`sports`, `sport-domain-vi.json`) để mở rộng mà không phá vỡ luồng chung.
- **Tách thực thể rõ ràng:** `User`, `PlayerProfile`, `Team`, `Club`, `Venue`, `Coach`, `Game`, `Participation`, `PlayIntent`, `Connection`, `Report` có vòng đời và quyền truy cập độc lập.
- **Giao dịch nguyên tử và outbox:** giữ suất có khóa dòng và idempotency; sự kiện ghi cùng giao dịch để thông báo, uy tín và gợi ý xử lý an toàn khi chạy lặp.
- **Bản đồ độc lập nhà cung cấp:** trừu tượng qua `IMapProvider` (MapLibre/Leaflet) và `IGeocoder` (catalog/Nominatim), truy vấn không gian trên dữ liệu SportMap bằng PostGIS (`ST_DWithin`, polygon).
- **Tách vị trí người và sân:** tọa độ sân công cộng lưu chính xác; vùng chơi người dùng lưu ô cố định; radar chỉ lưu trạng thái tạm có TTL và không lưu lịch sử di chuyển.

## 8. Thước đo sản phẩm

Chỉ số trọng tâm là **số lượt ra sân đã xác nhận có mặt mỗi tuần**, phân tách theo cụm sân, môn và ba đường tiếp cận (xin suất trực tiếp, rủ lập kèo, tìm bạn chơi).

- **Người chơi:** thời gian từ quét vùng đến gửi yêu cầu, tỷ lệ được xác nhận, tỷ lệ có mặt và tỷ lệ tìm được kèo khớp điều kiện.
- **Chủ kèo:** thời gian lấp suất, tỷ lệ phải sửa thông tin, tỷ lệ hủy do thiếu người và tỷ lệ chủ kèo quay lại tổ chức.
- **Tìm bạn:** tỷ lệ lời mời được phản hồi, tỷ lệ kết nối dẫn tới buổi chơi và tỷ lệ chơi lại trong 30 ngày.
- **An toàn và tin cậy:** tỷ lệ báo cáo và thời gian xử lý, không xảy ra giữ trùng suất, thời gian ẩn hồ sơ hiệu lực dưới 30 giây và không rò rỉ dữ liệu vị trí cá nhân.
