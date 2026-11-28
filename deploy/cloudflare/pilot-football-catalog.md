# Sân bóng đá đầu tiên cho pilot TP.HCM

Sân bóng đá Ngôi Sao HCA, 324 Chu Văn An, Bình Thạnh. Đây là một cụm sân cho người chơi thuê. Việc có trong danh mục không xác nhận lịch trống hoặc việc đặt sân.

- [OpenStreetMap way 1036206953](https://www.openstreetmap.org/way/1036206953) từ bản trích xuất Việt Nam ngày 04/11/2026. Điểm hiển thị là tâm hộp bao sân từ dữ liệu OSM. Bản ghi lưu phiên bản nguồn và hash để phát hiện thay đổi.
- [Nguồn địa chỉ và hoạt động phục vụ khách](https://www.nhatot.com/kinh-nghiem/choi-gi-o-phuong-binh-thanh.html) ghi địa chỉ 324 Chu Văn An và hoạt động bóng đá phong trào tại sân.
- [Phong Vũ](https://tuyendung.phongvu.vn/tin-tuc-su-kien/to-chuc-thanh-cong-giai-bong-da-phong-vu-mini-cup-2025-khu-vuc-mien-nam-39351942.html) ghi địa điểm từ giải do họ tổ chức. [Dương Minh FC](https://duongminhfc.com/2-gioi-thieu.html) liệt kê cơ sở HCA ở cùng địa chỉ.

[pilot-football-catalog.sql](pilot-football-catalog.sql) dùng quy trình duyệt sân hiện có. Chạy bằng tài khoản vận hành của pilot sau khi xác minh đúng project. Script chỉ nạp một ứng viên và bản ghi đã duyệt, kèm nguồn/alias. Nếu dữ liệu nguồn thay đổi, hết hạn duyệt hoặc sân đã bị ẩn, kiểm chứng lại trước khi chạy. Chạy lại với sân đang hiển thị không ghi thêm bản duyệt. Không có thao tác đặt sân.

Diễn tập local ngày 08/11/2026 đã qua. Nạp hai lần liên tiếp tạo đúng một audit duyệt. Vai trò chỉ đọc tìm thấy sân. Hai danh tính QA thực hiện tạo kèo, xin suất thủ môn và duyệt, nhận đúng số suất còn lại 0/1 thủ môn và 2/2 cầu thủ sân. Toàn bộ lượt diễn tập rollback, sau đó xác minh không còn bản ghi sân trong DB QA. Đây là kiểm tra nghiệp vụ tại DB, chưa phải thao tác giao diện hosted.

Kiểm tra chỉ đọc trước áp dụng trên staging xác nhận nguồn HCA chưa được nhập, không có địa điểm trùng trong 350 m và điểm thuộc vùng TP.HCM. Điểm lấy từ bản trích xuất OSM đã lưu. Chưa đọc lại được API OSM trực tuyến ở phiên kiểm tra này. Các nguồn công khai hỗ trợ đối chiếu địa chỉ, chưa có xác nhận tại sân hoặc qua điện thoại.

Nếu cần thu hồi danh mục, ẩn venue theo quy trình quản trị để giữ nguồn và lịch sử duyệt. Sau khi có kèo sử dụng sân, kiểm tra ảnh hưởng trước khi thu hồi.

Kịch bản nghiệm thu website hosted còn chờ thực hiện: dùng hai phiên SportMap đã qua Cloudflare Access. Chủ kèo chọn sân HCA và tuyển một thủ môn, hai cầu thủ sân. Người chơi xin vị trí thủ môn, chủ kèo duyệt từ Kèo của tôi, và người chơi kiểm tra trạng thái đã có suất. Đánh dấu rõ kèo QA và hủy ngay sau thử. Các ca cần đổi đồng hồ, tranh suất hoặc xóa tài khoản dùng QA local.

## Đã áp dụng staging ngày 08/11/2026

Sau xác nhận của người dùng, đã chạy đúng SQL tại commit `a858698` trên `sportmap-staging` (`mcrdupewchjcerfsjegz`). Đọc lại xác nhận `osm-way-1036206953` đang công khai, chỉ gắn môn `football`, có nguồn OSM và đúng một bản duyệt approve. Hai alias là `Sân bóng đá HCA` và `Sân bóng Ngôi Sao`. Staging có tổng cộng hai sân công khai: Hoàng Văn Thụ và HCA. Chưa có dữ liệu đo mật độ sử dụng.

Kiểm tra ACL hosted xác nhận `sportmap_web_read` thuộc nhóm discovery, có SELECT sân/nguồn và không có INSERT sân. CLI vận hành không được SET ROLE discovery; không đổi quyền để vượt hạn chế này. Việc đọc bằng role discovery và tạo/xin/duyệt đã được diễn tập local như trên, chưa thay thế smoke website hosted sau đăng nhập.

Chỉ thay dữ liệu catalog, không có migration hoặc Worker mới. Worker đang dùng code `2083d87`, phiên bản `fd686d60-923e-4b6a-93a3-12e1b78d2c50`. Không tạo kèo/tài khoản test hosted trong lượt này, không có fixture cần cleanup. Nghiệm thu hai phiên đăng nhập trên hosted còn chờ quyền browser và phiên Access/SportMap hợp lệ.
