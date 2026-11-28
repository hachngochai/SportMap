# Tuyển người theo vị trí trong bóng đá

Chủ kèo có thể bật **Tuyển theo vị trí** và đặt số suất thủ môn, cầu thủ sân riêng. Ví dụ 1 thủ môn và 2 cầu thủ sân tạo 3 suất cá nhân. Không nhập vị trí bằng tên hoặc định danh người chơi. Các kèo bóng đá cũ và kèo không bật tùy chọn vẫn dùng tổng số suất như trước.

Người chơi chọn một vị trí lúc xin. Xin suất vẫn cần chủ kèo duyệt. Khi vị trí đầy, hệ thống dùng danh sách chờ nếu khu vực đã bật tính năng đó. Hàng chờ chủ kèo có nhãn vị trí và nhãn ẩn danh. Trang kèo hiển thị số suất còn lại theo từng vị trí. Người đang có yêu cầu hoạt động muốn đổi vị trí phải rút yêu cầu rồi gửi lại.

## Giao dịch và quyền

- Migration `20261107000300_football_positions.sql` thêm hai cột sức chứa và một cột vị trí trên yêu cầu. Cột cũ và RPC cũ tiếp tục tồn tại. Form cũ không chọn vị trí không thể xin vào kèo đã chia suất.
- Xác nhận, mời từ danh sách chờ và rút suất tiếp tục khóa theo dòng kèo. Sức chứa vị trí được tính từ các yêu cầu đã duyệt, đang giữ suất chờ xác nhận và cần xác nhận lại sau đổi lịch. Số suất tổng vẫn do cơ chế hiện tại quản lý. Các vai trò không thể mượn suất của nhau.
- Cron chỉ xem xét người đang chờ có vị trí còn chỗ. Trong mỗi vị trí, ưu tiên theo thời điểm xin. Hệ thống giữ giới hạn một lời mời giữ suất đang hoạt động mỗi kèo.
- Chỉ vai trò đọc của web được lấy tổng suất theo vị trí tại địa điểm công cộng. RPC hàng chờ kiểm tra chủ kèo. RLS và quyền chat tiếp tục dựa trên trạng thái tham gia thật.

## Nghiệm thu

- Local: 64/64 DB/unit, 1/1 HTTP/Auth, 32/32 ca Auth/PostgREST, 45 Playwright PASS và 6 SKIP theo thiết kế (ba ca tạo kèo chạy trên desktop). Typecheck, Next build, OpenNext build và Wrangler dry-run qua.
- Ca Auth/PostgREST cho hai người tranh suất thủ môn cuối xác nhận đúng một người thành công. Sau đó hàng chờ thủ môn không chặn duyệt cầu thủ sân. Rút, nhận lời mời, đổi lịch, hết hạn xác nhận lại và hủy đều được kiểm tra. Hai phiên trình duyệt riêng kiểm tra form tạo/xin/duyệt và hàng chờ không hiện UUID.
- Fixture `qa-bangdnoaofbl` đã dọn. Dry-run trên `mcrdupewchjcerfsjegz` liệt kê đúng một migration mới trước khi áp dụng.

## Phạm vi và rollout

Bản này quản lý suất cá nhân theo vị trí. Việc thay cấu hình số suất sau khi đăng, đổi vai mà giữ suất cũ, xác nhận hai người cùng lúc và chốt nguyên đội chưa được hỗ trợ. Với cặp, cần lời đồng ý của hai người và giữ hai suất trong cùng giao dịch, kể cả chờ, rút hoặc đổi lịch. Với đội, cần danh tính đội và quyền đại diện tách khỏi tài khoản xin suất cá nhân.

Ngày 08/11/2026, sau khi được duyệt, staging đã bổ sung sân bóng đá Ngôi Sao HCA, 324 Chu Văn An, Bình Thạnh. Có nguồn OSM, hai alias và đúng một audit duyệt; tổng cộng hai sân công khai. [Hồ sơ và bằng chứng áp dụng](../../deploy/cloudflare/pilot-football-catalog.md). Điều kiện catalog đã xử lý; smoke tạo/xin/duyệt qua hai phiên website hosted vẫn chưa chạy. Migration `20261107000300_football_positions.sql` đã áp dụng lên `mcrdupewchjcerfsjegz` ngày 07/11/2026 sau khi được duyệt. Bảy kiểm tra quyền qua, gồm RLS trên kèo/yêu cầu, quyền đọc số suất công khai và giới hạn truy cập từng yêu cầu. Worker commit `2083d87`, phiên bản `fd686d60-923e-4b6a-93a3-12e1b78d2c50`, nhận 100% lưu lượng staging. GET trang chủ, GET Hộp thư và POST API khám phá đều trả 302 về Cloudflare Access nếu thiếu phiên. Cửa sổ quan sát 10 phút ghi nhận 20 lượt Cron thành công và 0 lượt lỗi. Chưa nghiệm thu giao diện sau đăng nhập trên hosted.

Nếu phải rollback, giữ cột mới và quay Worker về `da4a75d6-ec34-41fc-8bd3-5c71c7095fee`. Kèo đã chia suất vẫn giữ được dữ liệu và luồng duyệt đúng quyền. Bản giao diện trước không thể nhận yêu cầu mới vào loại kèo này vì chưa có ô chọn vị trí.
