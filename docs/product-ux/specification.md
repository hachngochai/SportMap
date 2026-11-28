# Product decisions và đặc tả dữ liệu

## Quyết định chung

Game = buổi đã chốt điểm công cộng và giờ; capacity hiện tại là người, không phải cặp/đội. Play Intent = nhu cầu chưa chốt, kể cả tìm partner/nhóm đều. Quan tâm không tạo participation. Profile mặc định ẩn; nơi chơi là ô khoảng 2 km, không GPS. Radar tự nguyện nằm dưới mục bổ sung, không dùng làm bằng chứng mật độ người thật.

P0 dùng các RPC/quyền hiện tại; không thêm request cho thanh điều hướng. Kèo của tôi vẫn đọc bốn RPC cũ, chỉ phân nhóm bằng trạng thái/thời gian. Anonymous queue chỉ có nhãn thứ tự; UUID chỉ đi trong form đúng quyền host, không xuất làm biệt danh.

Chi phí trong yêu cầu mới là thông tin để quyết định, không giao dịch. Dữ liệu cũ không được chuyển fee_minor=0 thành miễn phí. Không sửa fee RPC cũ; API mới cần tên phiên bản riêng, giữ client cũ.

## Metadata buổi chơi đã triển khai P1

| Trường | Kiểu / giới hạn | Hiển thị / mặc định |
|---|---|---|
| cost | unknown/free/shared/estimate | unknown cho dữ liệu cũ |
| amount | integer VND, 1..5.000.000 | chỉ estimate |
| unit | person/session | bắt buộc khi có amount; không tự đoán |
| duration | integer phút, 15..720 | tùy chọn, giờ theo timezone địa điểm |
| booking | unknown/host-confirmed | tự khai của host; không phải xác minh booking |
| distance_km | số dương, giới hạn theo môn | chạy/đạp |
| pace_min/pace_max | số giây/km | chỉ chạy; min <= max |
| speed_min/speed_max | số km/h | chỉ đạp; min <= max |
| multiple_paces | boolean | chạy; không tự bảo đảm có pacer |
| dupr_min/dupr_max | số tự khai | pickleball, không gắn verified |
| regroup | boolean | đạp, host tự khai có điểm chờ |

Metadata JSONB nhỏ nhưng có allowlist và validation cả TS/SQL, không nhận arbitrary key, contact, tọa độ hay dữ liệu y tế. Không thêm kiểu field động không giới hạn. RLS/reader chỉ thấy metadata của Game công khai. RPC tạo mới gọi nghiệp vụ tạo cũ trong cùng transaction và ghi metadata một lần; retry không đổi điều kiện cũ âm thầm. Đổi điều kiện có ảnh hưởng cam kết cần re-confirmation riêng trước khi cho sửa; chưa thêm UI sửa metadata sau đăng.

## Chín môn

| Môn | Trường có giá trị / nội dung | Tránh ép buộc hoặc tự suy diễn |
|---|---|---|
| Bóng đá | Sân 5/7/11, vị trí mong muốn, nhận lẻ, giao lưu | Tuyển theo vị trí có sức chứa thủ môn và cầu thủ sân riêng. Đã lên staging và có sân HCA đã duyệt; chưa nghiệm thu tạo/xin/duyệt qua hai phiên hosted. Chưa cáp đội bằng participation cá nhân. |
| Cầu lông | Đơn/đôi/đổi cặp/tập, trình bốn mức, số người tuyển, chi phí/thời lượng | Không tự map Y/TBY/TB+/K vào rating toàn cầu. Người lẻ có thể xin buổi đổi cặp. Kèo đôi nhận yêu cầu hai suất từ hai người đã kết nối cùng môn. |
| Pickleball | Social/đổi cặp/đôi cố định/tập, mức chơi, DUPR optional | Social không bắt rating; rating nhập tay luôn tự khai. Không có tích hợp xác minh. |
| Bóng rổ | 3v3/5v5, pickup/tập, host chia đội nếu biết | Vị trí tùy chọn, không ép người đi pickup khai role chuyên nghiệp. |
| Tennis | Đơn/đôi/rally, trình, thời lượng và chi phí | NTRP nếu có phải ghi tự khai, không chuyển thang địa phương. |
| Chạy | Điểm tập trung, loại buổi, km, phút/km, nhiều nhóm pace nếu có | Không gọi điểm gặp là sân, không cần đặt sân. Không thu sức khỏe/thành tích. Pace thiếu = chưa rõ, không suy phù hợp. |
| Đạp | Điểm gặp, km, km/h, social/training, regroup | Không dùng pace chạy; không GPS hành trình hoặc xác nhận an toàn tự động. |
| Bơi | Hồ trong danh mục, kỹ thuật/thư giãn/sức bền, khả năng yêu cầu, vé | Chỉ khả năng tự khai, không chứng nhận HLV/cứu hộ; không quảng bá bơi mở nguy hiểm thành giao lưu thường. |
| Bi-a | Pool 8/9 và carom tự do/3 băng, tập/giao lưu | Không so level giữa pool/carom, không cá cược. |

## Profile và kết nối

Bước đầu chỉ môn (tối đa năm), ô chơi, lịch, cách chơi và quyền hiển thị; biệt danh/bio và chi tiết theo môn có thể bổ sung sau. Trường của môn chưa chọn phải ẩn, không gửi giá trị stale. Khám phá hồ sơ vẫn phải qua bộ lọc/ngưỡng/TTL hiện tại. Nếu thêm thuộc tính theo môn vào thẻ, chỉ được trả cho profile card có quyền hiện; thẻ ẩn danh không được tăng payload hoặc lộ mức trình/định danh qua bộ lọc.

Mỗi môn đã chọn có thêm một lựa chọn tự nguyện lấy từ danh mục đã có. Ví dụ vị trí bóng đá/bóng rổ, đơn/đôi tennis, phân môn bi-a, kiểu đạp và kiểu bơi. Chỉ bổ sung lựa chọn cho thẻ danh tính đã vượt điều kiện hiển thị và còn quyền tìm kiếm. Thẻ ẩn danh giữ nguyên trường. Không dùng sở thích để hạ ngưỡng nhóm hoặc dò vị trí.

Chưa coi nhiều năm kinh nghiệm là số điểm tương thích hoặc self-rating là chứng nhận. Không thu địa chỉ nhà; ghi chú vùng riêng đã tồn tại không đem ra public.

## Backlog chủ động giữ lại

- Đã có luồng duyệt cặp nguyên tử và trả suất riêng trên staging. Mời cặp từ danh sách chờ, xác nhận có hạn và thông báo trong web đã lên staging.
- Tuyển theo suất GK/outfield đã triển khai staging. Đổi vai mà giữ suất cũ, sửa sức chứa và thêm vai trò chi tiết vẫn ở backlog. [Thiết kế và kiểm thử](football-positions.md).
- Tìm đội giao hữu đã có dạng lời rủ riêng trên staging. Đội, quyền đại diện, chat đại diện và chốt đối thủ có xác nhận hai bên còn ở roadmap.
- Lịch lặp thành nhiều occurrence, đồng host: M/L.
- Nhiều mức trình cho từng phân môn trong một hồ sơ: M. Hiện có một lựa chọn cách chơi/phân môn cho mỗi môn. Lọc kèo chạy/đạp dùng điều kiện người xem nhập trong phiên.
- Đủ địa điểm công cộng cho chín môn và điểm gặp chạy/đạp: M, cần xác minh nguồn và khu vực. Pilot còn giới hạn ở catalog đã duyệt.
- Bình chọn địa điểm/giờ: M, trước mắt lời rủ + thảo luận/chốt của host.
- Booking/pass/thu tiền/hoàn tiền: ngoài đợt này.
- Public share ngoài Access, push/email/realtime trả phí, score AI: ngoài đợt này.

## 45 ca nghiệm thu

SUPPORTED nghĩa mô hình đã có, không tự động có nghĩa đã test mọi thiết bị. PARTIAL chỉ rõ giới hạn. NOT SUPPORTED không có UI giả.

| Ca | Trạng thái mục tiêu / bằng chứng cần |
|---|---|
| 1–2 tìm buổi không profile/GPS | SUPPORTED; guest đọc công khai trong phạm vi Access, tự chọn nơi chơi |
| 3 không có buổi → lời rủ | SUPPORTED; CTA theo ngữ cảnh |
| 4–10 tạo/xin/duyệt/chờ/nhận/đổi/hủy | SUPPORTED; test quyền/phiên bản/capacity |
| 11 share link + login quay lại | PARTIAL. Local kiểm tra link dự phòng, OTP và trở lại đúng trang xin suất trên desktop/mobile giả lập. Chưa thử trình duyệt thật trong Facebook/Zalo. |
| 12 tìm bạn khi chưa public | SUPPORTED; ẩn mặc định, giải thích điều kiện mời |
| 13 chặn | SUPPORTED ở DB; regression thu hồi quyền |
| 14 ít dữ liệu | SUPPORTED. Staging thử kín có hồ sơ và kèo mẫu được gắn nhãn. Dữ liệu này dùng để thử UI và không được tính là mật độ người chơi thật. |
| 15 quota một GK/hai outfield | SUPPORTED. Đã qua QA local; sân HCA đã xuất bản staging ngày 08/11. Chưa thử tạo/xin/duyệt qua hai phiên website hosted. |
| 16 đội đối thủ | SUPPORTED dưới dạng tin Tìm đội giao hữu. Tin chỉ áp dụng bóng đá, có lọc riêng, quan tâm và hủy. Không cấp suất cá nhân. Hồ sơ đội và chốt đối thủ chưa hỗ trợ. Đã lên staging, QA nghiệp vụ chạy local. |
| 17–18 cầu lông trình/đổi cặp | SUPPORTED. Chủ kèo ghi khoảng trình địa phương và diễn giải trong mô tả, người xem thấy cùng thể thức và số suất. Bộ lọc dùng bốn mức chung. |
| 19 cặp giữ hai chỗ | Hai người đồng ý trước, chủ kèo duyệt đủ hai suất trong một giao dịch. Sau duyệt mỗi người có thể rút riêng. Đã lên staging, QA nghiệp vụ chạy local. |
| 20–21 pickleball không rating / tự khai | SUPPORTED. Chi tiết phân biệt chưa có điều kiện DUPR với khoảng do chủ kèo tự công bố. SportMap chưa xác minh điểm. |
| 22–23 pickup/tennis đơn | SUPPORTED qua thể thức, role optional |
| 24, 26 cự ly/pace/tốc độ | SUPPORTED khi nhập điều kiện tìm. Kèo thiếu giá trị hoặc nằm ngoài giới hạn không qua lọc. |
| 25 cảnh báo lệch pace | SUPPORTED. Đã triển khai staging. Trong chi tiết kèo chạy có đủ khoảng pace, người xem nhập pace thoải mái để xem buổi nhanh hơn, chậm hơn hoặc khớp khoảng. Giá trị nhập chỉ ở trang đang mở. |
| 27 bơi | PARTIAL. Chi tiết nhắc xác nhận giờ có cứu hộ trực tiếp với hồ. Pilot hosted có hai hồ đã duyệt là Rạch Miễu và Văn Thánh. Chưa có dữ liệu giám sát theo buổi. |
| 28 pool/carom | SUPPORTED. Đã triển khai staging. Tìm bạn chỉ đưa thẻ đã công khai cùng nhóm pool/carom vào mục cùng phân môn và xếp điểm. Thẻ khác nhóm, chưa khai hoặc ẩn danh xem ở mục riêng. Hồ sơ vẫn có một lựa chọn và một mức trình cho bi-a. |
| 29 tuyển dài hạn | SUPPORTED. Đã triển khai staging. Có loại tin tuyển, lọc, quan tâm và quản lý riêng trong Lời rủ. Chưa có đội/CLB hoặc danh sách thành viên. |
| 30 chi phí không rõ | SUPPORTED với unknown; estimate chỉ khi có dữ liệu hợp lệ |
| 31–32 thiếu catalog/môn chưa có buổi | SUPPORTED empty state, không bịa sân |
| 33 số tuyển != tổng nhóm | SUPPORTED; nhãn tuyển thêm |
| 34–35 gửi lặp/tranh suất cuối | SUPPORTED; regression transaction thật |
| 36 cặp/vị trí | Duyệt cặp và duyệt lẻ dùng cùng khóa sức chứa. Staging có hàng chờ cặp do host duyệt, mời khi đủ hai chỗ, hạn 15 phút và yêu cầu hai người xác nhận. |
| 37 phụ thuộc khi đổi môn | SUPPORTED với reset field và validation server/SQL |
| 38 lỗi form | SUPPORTED cho lỗi nhập có thể xác định tại trường. Trả lỗi giờ, sân, giới hạn suất, trình độ và chi tiết theo môn theo catalog, giữ các giá trị đã nhập. Lỗi phiên, sự cố dịch vụ và lỗi DB không xác định vẫn báo ở cấp form. |
| 39 địa điểm chưa duyệt | SUPPORTED: không tạo official Game tại điểm lạ |
| 40 cost thẻ/chi tiết | SUPPORTED khi đọc cùng metadata; legacy unknown |
| 41 quyền chat sau hủy/đổi trạng thái | SUPPORTED. Đã triển khai staging. DB thu hồi cả đọc và gửi khi kèo hủy, chưa nghiệm thu sau đăng nhập hosted. |
| 42–43 job/privacy | SUPPORTED với regression hiện hành, không nới RLS |
| 44 mobile nhỏ/map lỗi | SUPPORTED qua emulation; thiết bị thật chưa test |
| 45 chưa profile | SUPPORTED hướng dẫn hoàn thiện, không tự public |

Hộp thư có bản phân trang cộng thêm đã deploy staging: [hành vi, kiểm thử và phần hosted chưa xác minh](notification-history.md).

Xem [thu hồi chat khi hủy và lỗi form](chat-and-form-closure.md) để đối chiếu thay đổi và điều kiện rollout.
