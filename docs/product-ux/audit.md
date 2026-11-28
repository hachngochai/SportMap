# Product/UX audit — 07/11/2026

Baseline staging 4750385, main 5c85a15. App đang deploy aba269a, Worker a902cfd1-3f87-4cf6-8b03-c66f27bd6f1d. Yêu cầu mới cho phép thông tin chi phí, thay quyết định MVP trước đây; không có thanh toán.

## Quan sát từ nguồn công khai

Không sao chép người, liên hệ, bài đăng, ảnh hoặc địa điểm tham khảo vào DB. Đây là mẫu quan sát, không đại diện toàn bộ thị trường.

| Nguồn | Quan sát / mức truy cập |
|---|---|
| [Tuyển Vãng Lai](https://tuyenvanglai.com/) / [Hà Nội](https://tuyenvanglai.com/cau-long/ha-noi) | Đọc được: vãng lai, định kỳ, ghép cặp và pass sân được phân biệt; thông tin giờ/trình/chi phí giúp lựa chọn. Có mục chưa rõ sân. Không lấy số bài làm mật độ thật. |
| [TILU tuyển quân](https://tilu.vn/tuyen-quan) | Không tải được; không tuyên bố đã xem. |
| [TILU tìm đội](https://tilu.vn/tim-doi) | URL gốc lỗi. [Kết quả công khai theo thể thức](https://tilu.vn/tim-doi?type=6) phân biệt loại sân và đội; chỉ xem đoạn tìm kiếm. |
| [RacketGo tennis](https://racketgo.com/vi/Post/RecruitmentPostList?racketTypeId=1) | Trực tiếp lỗi; kết quả công khai của chính URL có tuyển cố định/vãng lai, lịch đều, điều kiện trình và chia phí. |
| [Reclub](https://reclub.co/vi) | Đọc được mô tả buổi chơi, thành viên, danh sách chờ. [Discover Việt Nam](https://discover.reclub.co/vi/vietnam) và [jams](https://discover.reclub.co/vietnam/jams) không tải được. |
| [Reclub guidelines](https://reclub.co/vi/community-standards) | Đọc được nguyên tắc có mặt, nhóm thật, riêng tư và rõ giờ/tiền. |
| [Run SEA Hà Nội](https://runsea.run/clubs/hanoi/) | Có điểm tập trung công cộng, giờ chạy, nhiều mục đích và lịch nhóm. Là nguồn tổng hợp, lịch cần kiểm tra lại với tổ chức. |
| [RidePlus](https://rideplus.vn/blogs/su-kien/social-ride-05-07-dong-nai-weekend-ride-vietver) | Không tải được URL sự kiện cụ thể. |
| [SportMatch guide](https://sportmatch.vn/guide) | Không tải được. |
| [Zalo bình chọn](https://help.zalo.me/huong-dan/chuyen-muc/tro-chuyen-nhom/tham-do-y-kien/) / [Community](https://help.zalo.me/huong-dan/chuyen-muc/tro-chuyen-nhom/tro-chuyen-cong-dong-them-ket-noi-them-quyen-rieng-tu/) | Đọc được lựa chọn/hạn chốt và kiểm soát tương tác. Không truy cập nhóm riêng. |
| [USA Cycling](https://usacycling.org/article/9-best-practices-for-group-rides) | Cần biết route, pace/độ khó và giao tiếp nhóm; không suy một tốc độ chuẩn cho tất cả. |
| [Red Cross](https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/water-safety.html) | Bạn bơi không thay việc chọn khu vực giám sát phù hợp. App không xác minh cứu hộ hay khả năng bơi. |

## Đối chiếu use case

| Use case | Đã chốt / đơn vị | Thông tin quyết định | Hiện có | Thiếu / ưu tiên |
|---|---|---|---|---|
| Thiếu người tối nay | Sân + giờ / cá nhân | Môn, thể thức, trình, số chỗ, chi phí | Game/duyệt | CTA, tạo → kèo, chia sẻ; P0 |
| Đi lẻ | Buổi đã chốt / một người | Có nhận lẻ, khi nào có suất | Solo recruitment | Giải thích trạng thái; P0 |
| Gom người | Chưa chốt / quan tâm | Vùng/môn/lịch/cách chơi | Play Intent | Đường tạo từ lời rủ; P1 |
| Tuyển dài hạn | Có thể lịch đều / thành viên | Lịch, trình, vùng, mục đích | Mô tả lời rủ | Nhãn nhu cầu, không giả Game; P1 |
| Partner | Cá nhân / lâu dài | Môn/phân môn, trình tự khai, lịch/vùng | Profile/consent/TTL | Chi tiết theo môn; P1 |
| Chữa cháy | Giờ gần / cá nhân hoặc vị trí | Thiếu ai, bắt đầu lúc nào | Game/choice vị trí | Nhãn gấp; quota từng vị trí chưa có; P0/P1 |
| Đội đối thủ | Đội / đội | Thể thức, trình, sân/giờ | Chưa có team actor | Lời rủ/roadmap, không giả một suất; M |
| Cặp | Hai danh tính / hai suất | Giữ chỗ nguyên tử, hủy một người | Chỉ suất cá nhân | NOT SUPPORTED, backend trước UI; L |
| Chạy/đạp | Điểm gặp / cá nhân | Cự ly, phút/km hoặc km/h | Catalog public, choice khái quát | Đúng nhãn/đơn vị, điều kiện phù hợp; P1 |
| Bơi | Hồ / cá nhân | Mức yêu cầu, giờ, vé, phạm vi hỗ trợ | Game/kiểu buổi | Không gắn nhãn HLV/cứu hộ từ self-rating; P1 |
| Bi-a | CLB/bàn / cá nhân | Pool/carom, hình thức, trình | Game/billiards choices | Không trộn phân môn; P1 |
| Booking/pass | Quyền thuê / giao dịch | Quyền thuê, đối soát | Ngoài mô hình | NOT SUPPORTED; không thêm thanh toán |

Giả thuyết sản phẩm cần xác nhận với người dùng: câu hỏi lặp tập trung vào giờ/sân/trình/chi phí và khi nào thực sự có suất. Kèo thất bại có thể do quan tâm chưa thành cam kết, đổi lịch, lệch trình hoặc thiếu số người; chưa có số liệu để quy một nguyên nhân chính. Tham gia chỉ cần thông tin liên quan môn và một danh tính hợp lệ, không địa chỉ nhà/liên hệ công khai. Tự động hóa trạng thái, chống trùng, deadline và thông báo; người chơi giữ quyền xin/xác nhận, host giữ quyền duyệt/chốt.

## Hiện trạng P0 trong code

Header ưu tiên Cài đặt, thiếu nav xuyên trang. Hero/chín nút môn chiếm chiều cao; list mode vẫn có khối map trống. Tạo kèo trả /my-games thay vì kèo vừa tạo. Queue hiển thị prefix UUID. Thẻ có chi tiết lặp và không giải thích chi phí/đặt sân. My Games trộn việc cần xử lý/lịch sử. Form chưa chỉ lỗi tại trường. EN chỉ dịch màn khám phá.

Đã có bốn mức trình, hai adapter, TTL/ẩn danh và tìm catalog trực tiếp; không tạo lại.

## Quyết định

P0 hoàn thiện điều hướng, mobile list trước, thẻ, queue/trạng thái, tạo → chi tiết/chia sẻ, lỗi form và thông tin chưa biết. P1 thêm dữ liệu có kiểu/validation và hành trình theo môn ở mức kiến trúc cho phép. Cặp/đội và sức chứa theo vị trí phải có mô hình/giao dịch riêng trước UI. Địa điểm catalog không phải bằng chứng host đã đặt. Link chia sẻ giữ nguyên Access của bản thử kín. Không thêm GPS, phí giao dịch, realtime trả phí hoặc public signup.
