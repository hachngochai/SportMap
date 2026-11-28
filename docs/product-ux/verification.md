# Nghiệm thu và rollout

## P0

Baseline 4750385. Đã chạy DB/unit 57/57, HTTP/Auth 1/1, typecheck và Next build. Core local 30/30 với Auth thật. Playwright Chromium desktop, Pixel 7 Chromium, iPhone 13 WebKit: 28 PASS, 2 SKIP (bài tạo kèo có mutation chỉ chạy một project để không tranh manifest; các project còn lại kiểm responsive).

Regression phát hiện cần giữ danh sách người đã được duyệt và đường điểm danh khi sắp xếp lại Kèo của tôi; đã khôi phục. Đường guest đăng nhập giờ giữ next=/my-games. Đã cập nhật assertion theo hành vi mới, không bỏ kiểm tra quyền/capacity.

OTP test từng thiếu email vì Admin generateLink kích hoạt minimum interval của Auth: tái hiện được over_email_send_rate_limit HTTP 429 bằng API local. Harness chờ khoảng cách 60 giây theo last_sign_in_at, không giảm rate limit. Sau đó browser qua. Việc này là lỗi nhịp setup/test, không phải bằng chứng SMTP hosted hỏng.

Local QA dùng 55321/55322/55324 và web 3310; stack dev 54321 không được sửa/reset. Hosted không được seed hoặc xóa dữ liệu trong đợt product này.

UI đã sửa: điều hướng bốn mục, list trước trên mobile, thu gọn vùng nâng cao, bỏ EN chưa đầy đủ, thẻ không lặp, tạo → kèo/chia sẻ, form giữ nội dung và lỗi tại trường, việc cần xử lý trước lịch sử, queue dùng nhãn ẩn danh. Không mở public share ngoài Access.

## E. P1 và P2 chọn lọc

- DB/unit 62/62 và HTTP/Auth 1/1. Bài mới so sánh TS và SQL ở cả chín môn, giá trị thiếu hoặc sai kiểu/đơn vị, dữ liệu cũ, giờ tối theo múi giờ sân, retry và rollback khi chốt lời rủ. Actor ngoài không đọc được draft. Người quan tâm nhận thông báo một lần và không có suất tự động.
- Core local 30/30 trên bộ fixture 100 actor Auth thật, 150 kèo và 25 lời rủ. Số actor thực hiện RPC không phải số người đồng thời.
- Playwright 41 PASS, 4 SKIP. Có ba cấu hình Chromium desktop, Chromium Pixel 7 và WebKit iPhone 13. Bốn SKIP là hai ca tạo dữ liệu chạy trên desktop để tránh tranh manifest. Bài form chín môn, map và fallback, link bỏ qua điều hướng, hồ sơ và Hộp thư chạy trên cả ba cấu hình.
- Typecheck, Next build, OpenNext build và Wrangler dry-run đều PASS. Dry-run Worker chạy cả cấu hình mặc định lẫn cấu hình pilot hiện có. Lượt QA cuối `qa-eoabjmfemegf` đã cleanup và xác minh không còn game hoặc Auth user theo manifest.
- Hộp thư nhóm thông báo cần xem lên trước. Thực đo trên ba cấu hình là 0 request RSC làm mới trong 46 giây mô phỏng có tab hiển thị, 1 request khi bấm Làm mới. Nhịp cũ là một lần mỗi 15 giây khi tab hiển thị. Chat vẫn cập nhật theo cơ chế đang dùng và giữ bản nháp khi gửi lỗi.
- Lỗi runner đã tái hiện: đường dẫn sai một cấp tới thư mục migration. Hai ca OTP nhận 429 khi chỉ đệm 1 giây sau giới hạn email 60 giây, được chạy lại với khoảng đệm 7 giây. WebKit không chụp toàn bộ trang dài ở DPI giả lập, chuyển sang ảnh viewport.
- Rà ảnh cho thấy CTA xin suất còn xuất hiện với chủ kèo và nút tạo kèo lặp. Bản cuối kiểm tra vai trò bằng RPC boolean sẵn có, ẩn CTA xin suất cho chủ kèo và báo tạo thành công trên kèo vừa đăng.
- Hồ sơ chỉ hiện trình độ các môn đã chọn. Chưa có mức trình theo phân môn và ghép tự động theo pace/tốc độ. Yêu cầu cặp và suất theo vị trí được ghi riêng ở các phần cập nhật sau. Suất nguyên đội cần mô hình sức chứa riêng.

Tái chạy trong checkout Linux với Docker, Supabase CLI và dependency từ lockfile như [bộ QA](../testing.md). Chạy `pnpm qa:prepare`, `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm test:auth`, `pnpm qa:core`, `pnpm qa:browser`, `pnpm qa:cleanup`, `pnpm cf:build` và `pnpm cf:dry-run`. Fixture email và mutation nghiệp vụ đều chạy local. Các kết quả không thay nghiệm thu thiết bị vật lý, người dùng thật hoặc bản Worker đã triển khai.

## G. Triển khai và rollback

Nhánh sản phẩm `codex/product-ux-20261107` xuất phát từ `staging` ở `4750385`. P0 `09ee3b5`, P1 `d33be86`. Migration cộng thêm `20261107000000_session_brief.sql` là điều kiện để Worker mới đọc/ghi session brief. V1 tạo kèo được giữ nguyên và metadata cũ mặc định rỗng. Không tăng truy vấn trên danh sách công khai. Chi tiết có thêm tối đa một RPC boolean khi đăng nhập để phân biệt chủ kèo. Đọc draft chỉ xảy ra trên đường chốt lời rủ. Không thêm polling toàn trang.

Dry-run ban đầu chỉ có migration session brief. Mục bổ sung bên dưới ghi lại danh sách hiện tại. Cloudflare xác nhận [staging](https://sportmap-staging.dangthanhdat2372006.workers.dev) đang phục vụ 100% phiên bản `a902cfd1-3f87-4cf6-8b03-c66f27bd6f1d` (bản đã ghi nhận ở commit `aba269a`). GET chưa qua Access trả 302. Đây là kiểm tra trạng thái triển khai và cổng vào, chưa phải smoke có phiên đăng nhập của bản mới.

Trình tự rollout sau khi chủ dự án duyệt đúng migration và target:

1. Lưu phiên bản Worker đang chạy và kiểm tra lịch sử migration staging. Áp dụng đúng migration đã dry-run. Dừng nếu có lỗi, giữ Worker cũ.
2. Kiểm tra reader/Hyperdrive, các RPC hiện có và cấu hình pilot. Dùng chính cấu hình Worker staging đã xác minh, không dùng cấu hình sample để phát hành.
3. Triển khai Worker mới qua cùng Access. Smoke có phiên được duyệt: Khám phá danh sách/map, chi tiết kèo, Kèo của tôi, trang hồ sơ và Hộp thư. Đối chiếu HTTPS, chuyển hướng khi thiếu Access và backend đích. Các ca tạo/hủy/xóa synthetic đã thử local.
4. Nếu có lỗi, rollback Worker về `a902cfd1-3f87-4cf6-8b03-c66f27bd6f1d`. Giữ cột và hàm cộng thêm để bảo toàn metadata nếu đã có dữ liệu. Worker cũ tiếp tục dùng RPC cũ. Việc bỏ schema cần migration riêng, đánh giá dữ liệu và phê duyệt sau.

Chưa chạy lại tải 100 VU trong đợt UX. Các thay đổi mới cần smoke với phiên staging và số request giới hạn sau khi triển khai.

## Đợt hoàn thiện sau `988dc0e`

- Khám phá lọc pace chạy (giây/km ở API), tốc độ đạp (km/h) và cự ly tối đa trước giới hạn 50 kết quả, trong cùng truy vấn. Giá trị chỉ dùng cho tìm kiếm hiện tại. Kèo thiếu thông tin cần so sánh không qua lọc.
- Hồ sơ lưu một lựa chọn tự nguyện cho từng môn được chọn, lấy từ danh mục. RPC v2 giữ quyền và giới hạn của RPC tìm bạn cũ. Chỉ các thẻ được phép lộ danh tính có thể nhận thêm lựa chọn. Không có dữ liệu mới trên thẻ ẩn danh. Pool và carom khác nhóm được cảnh báo và không nhận điểm phù hợp khi cả hai đã khai.
- Hộp thư thêm một RPC giới hạn 30 hội thoại, tối đa 160 ký tự xem trước mỗi hội thoại. Giữ request theo lần tải trang hoặc làm mới. Tìm bạn chỉ nối thêm dữ liệu cho tối đa 18 thẻ đã được phép trả về. Bản xem trước chat kèo lọc tin của người đã chặn hoặc bị chặn. Chat riêng cần lời mời còn được chấp nhận. Nhãn chưa đọc dựa trên thông báo chưa đọc của tin gần nhất còn xem được, không phải bộ đếm đã đọc riêng cho chat.
- WebKit phát hiện thao tác đổi môn có thể đến trước khi trang gắn bộ xử lý. Ô chọn môn chờ đến lúc đã sẵn sàng.
- Fixture seed `20261107` có dữ liệu khác nhau cho từng môn. Bài core dùng Auth và PostgREST thật để tạo, xin, duyệt và kiểm tra người ngoài không đọc được chat của cả chín môn.

Dry-run Supabase staging `mcrdupewchjcerfsjegz` hiện có ba migration cộng thêm theo thứ tự:

1. `20261107000000_session_brief.sql`
2. `20261107000100_conversation_inbox.sql`
3. `20261107000200_profile_preferences.sql`

Kết quả local cuối: 64/64 DB/unit, 1/1 HTTP/Auth, 31/31 core với Auth thật, 44 Playwright PASS và 4 SKIP đã định trước. Typecheck, Next build, OpenNext build và Wrangler dry-run đều qua. Fixture `qa-gbacpchdkifc` đã được dọn và kiểm chứng theo manifest. Cả ba migration chạy trên QA local và đã áp dụng lên Supabase staging sau khi được duyệt. Kiểm tra hosted xác nhận đủ ba migration, RLS còn bật trên các bảng được kiểm, reader đọc được brief nhưng không đọc được sở thích hồ sơ, và anon không gọi được RPC hội thoại/tìm bạn mới.

Worker của commit `f0b47fe` được triển khai ngày 07/11/2026. Cloudflare xác nhận phiên bản `da4a75d6-ec34-41fc-8bd3-5c71c7095fee` nhận 100% lưu lượng. Yêu cầu chưa có phiên tới trang chủ, Hộp thư và API khám phá đều trả 302 về Cloudflare Access. Smoke sau đăng nhập còn chờ phiên Access hợp lệ và quyền điều khiển trình duyệt đang tắt. Chưa có thiết bị vật lý hoặc phiên dùng trình đọc màn hình thật trong môi trường kiểm thử.

Nếu cần rollback, quay lại Worker `a902cfd1-3f87-4cf6-8b03-c66f27bd6f1d` và giữ schema mới để bảo toàn dữ liệu. Các API cũ vẫn tồn tại.

## So pace trong chi tiết kèo chạy — 08/11/2026

Ca 25 dùng khoảng pace đã công bố của kèo đang mở hoặc đang đầy. Người xem nhập pace thoải mái trực tiếp trên chi tiết. Số giây/km cao hơn mốc chậm nhất nghĩa là buổi chạy nhanh hơn pace của người xem. Hai đầu khoảng được tính là khớp. Đây là so sánh theo thông tin chủ kèo tự khai. Pace người xem chỉ nằm trong state của trang, được xóa khi tải lại và không cần thêm truy vấn hay migration.

Playwright local qua cả Chromium desktop, Pixel 7 và WebKit iPhone 13 giả lập. Ca test đi từ lọc Khám phá tới kèo thật trong stack QA, kiểm tra hai chiều lệch pace, điểm biên 7:40, nhập sai và giá trị trống sau tải lại. Kết quả local kèm 68/68 DB/unit, HTTP/Auth 1/1, 32/32 Auth/PostgREST, typecheck, Next/OpenNext build và Wrangler dry-run mặc định/pilot. Fixture qa-cpmpnjenmnfk đã dọn. Ca browser mới chưa chạy trên staging. Catalog staging gần nhất đã xác minh chưa có điểm hẹn chạy bộ.

## Phân nhóm Pool và Carom trong Tìm bạn

Ca 28 dùng phân môn đã lưu của người xem. Với người đã chọn Pool hoặc Carom, các thẻ công khai cùng nhóm xuất hiện trước. Thẻ công khai khác nhóm hoặc chưa khai và thẻ ẩn danh nằm trong mục thu gọn. Chỉ thẻ công khai cùng nhóm được xếp điểm tương hợp. Khi chưa khai phân môn, người dùng có thể xem danh sách và được hướng dẫn bổ sung hồ sơ. Profile vẫn chỉ lưu một lựa chọn và một mức trình cho bi-a.

Bộ lọc trình độ, lịch và cách chơi, quyền mời và TTL vẫn do DB kiểm tra. Việc phân nhóm chỉ dùng kết quả đã được cấp quyền, không gửi truy vấn mới hoặc đọc phân môn ẩn danh.

Local đạt 68/68 DB/unit, HTTP/Auth 1/1, 32/32 Auth/PostgREST, typecheck, Next/OpenNext build và Wrangler dry-run mặc định/pilot. Lượt Playwright đầy đủ có 48 PASS, 8 SKIP theo thiết kế và một ca mới thất bại vì locator. Sau khi sửa locator cho biệt danh có nhãn demo và mục báo cáo lồng trong thẻ, ca bi-a đã PASS khi chạy riêng trên Chromium desktop với fixture sạch. Hai lượt QA cuối đã được dọn theo manifest. Ca mới chưa chạy trên thiết bị thật hoặc trên staging.

Thay đổi phân nhóm không thêm migration. Phân nhóm bi-a lên staging cùng bản phát hành aa65ba0 sau khi các migration phụ thuộc được áp dụng.

## Tin tuyển người chơi thường xuyên

Ca 29 dùng loại tin riêng trong Rủ lập kèo. Chủ tin chọn môn, vùng, lịch thường chơi và mô tả nhu cầu. Người xem có thể lọc tin tuyển, quan tâm hoặc rút quan tâm. Chủ tin thấy tổng lượt quan tâm và dùng quy trình sửa, gia hạn, hủy hiện có. Loại nhu cầu giữ nguyên sau khi đăng. Chưa có danh sách thành viên hoặc luồng nhắn riêng từ tin tuyển.

Migration `20261108000200_regular_recruitment_intents.sql` giữ lời rủ cũ là lời rủ một buổi. Hai RPC v2 tạo và lọc theo nhu cầu. Lọc trước giới hạn trang, dùng cursor từ một bản ghi người xem có quyền thấy trong cùng bộ lọc. Tin tuyển không có liên kết Game. DB chặn cả đường chốt cũ và đường tạo kèo từ bản nháp, giữ nguyên quyền theo người dùng và giới hạn hiện có.

Dry-run staging trên `mcrdupewchjcerfsjegz` liệt kê `20261108000000_notification_pages.sql`, `20261108000100_close_cancelled_game_chat.sql` và `20261108000200_regular_recruitment_intents.sql`. Cả ba đã được áp dụng trước khi deploy Worker `aa65ba0` lên staging. Khi rollback Worker, các RPC đọc cũ chỉ trả lời rủ một buổi với phép chiếu cũ, vì vậy tin tuyển được lưu nhưng không hiện cho tới khi trở về Worker mới. Cloudflare Access trả 302 ở lượt kiểm tra thiếu phiên. Chưa nghiệm thu tính năng trên hosted sau đăng nhập.

Local đạt 69/69 DB/unit, HTTP/Auth 1/1, 32/32 Auth/PostgREST, 50 Playwright PASS và 10 SKIP theo thiết kế. Ca tin tuyển chạy bằng hai phiên Chromium desktop độc lập và kiểm tra đăng, lọc, quan tâm, hủy. Hai mobile giả lập chạy regression chung. DB kiểm tra thêm quyền, cursor, retry và rollback đường chốt kèo. Typecheck, Next/OpenNext build và Wrangler dry-run mặc định/pilot đều qua. Fixture qa-kfnaamgiipjd đã dọn theo manifest.

## Staging đã triển khai aa65ba0

Dry-run và lịch sử Supabase staging xác nhận ba migration đã duyệt, lần lượt `20261108000000_notification_pages.sql`, `20261108000100_close_cancelled_game_chat.sql` và `20261108000200_regular_recruitment_intents.sql`. Bảy kiểm tra read-only đều đạt. Có đủ ba migration, RLS bật trên năm bảng liên quan, bốn RPC mới cấp cho authenticated và chặn anon, hàm kiểm tra quyền chat nội bộ không cấp authenticated, hàm loại kèo hủy, ràng buộc tin tuyển đã validate và role web không có INSERT vào lời rủ.

Worker `9951dad1-96bc-4157-911d-f49d654dd605` nhận 100% lưu lượng. GET trang chủ, Hộp thư, Lời rủ và POST khám phá đều chuyển về Cloudflare Access với HTTP 302 khi thiếu phiên. Các ca nghiệp vụ và Playwright được ghi ở trên chạy local. Chưa nghiệm thu sau đăng nhập trên hosted ở phiên bản này.

Nếu cần rollback Worker, phiên bản trước là `fd686d60-923e-4b6a-93a3-12e1b78d2c50`. Giữ migration. RPC legacy đọc lời rủ một buổi, tin tuyển được bảo toàn và hiện lại ở Worker mới. Quyền chat sau hủy tiếp tục do schema áp dụng.

## Đăng ký cặp hai suất

Ca 19 và phần duyệt cặp của ca 36 áp dụng cho kèo đôi cầu lông, pickleball và tennis. Người mời chọn kết nối đã được chấp nhận cùng môn. Người được mời đồng ý hoặc hủy trong Kèo của tôi. Chủ kèo chỉ thấy yêu cầu sau khi hai người đồng ý. Khi đủ sức chứa, một giao dịch cấp hai suất cá nhân. Mỗi người rút hoặc xác nhận lại lịch riêng sau khi được duyệt.

Yêu cầu đang chờ không giữ chỗ. Danh sách chờ lẻ được xử lý trước. Chủ kèo thử duyệt lại khi còn đủ hai suất. Mốc này duyệt trực tiếp. Hàng chờ cặp được bổ sung ở phần sau. Lời mời chưa phản hồi hết hạn sau tối đa 24 giờ và yêu cầu đã đồng ý hết hạn khi kèo bắt đầu. Đổi lịch trước duyệt yêu cầu tạo lời mời mới.

Dry-run ở đợt đăng ký cặp chỉ liệt kê migration `20261108000300_pair_game_requests.sql`. Kết quả gần nhất xem ở mục dưới. Khi triển khai, áp dụng migration trước Worker. Nếu phải quay về Worker cũ, giữ migration để bảo toàn các yêu cầu. Worker cũ đọc được hai suất cá nhân đã cấp, còn yêu cầu cặp đang chờ chỉ hiện trên Worker hỗ trợ cặp.

Local đạt 71/71 DB/unit, 1/1 HTTP/Auth và 32/32 Auth/PostgREST. Playwright có 51 PASS và 12 SKIP theo cấu hình. Ca cặp chạy trên Chromium desktop với ba phiên riêng, sau đó kiểm tra tranh sức chứa bằng hai RPC đồng thời. Mobile giả lập chạy hồi quy chung. Typecheck, Next/OpenNext build và Wrangler dry-run mặc định/pilot đều qua. Fixture qa-cpohmaofmjko đã dọn theo manifest.

## Tìm đội giao hữu và điều kiện theo môn

Tin Tìm đội giao hữu dùng vòng đời lời rủ hiện có. Chọn loại này khóa môn thành bóng đá. Chủ tin mô tả thể thức sân, khoảng trình và lịch dự kiến. Người xem lọc theo loại, khu vực và môn, bày tỏ hoặc rút quan tâm. Chủ tin có thể sửa, gia hạn và hủy. Chưa có danh tính đội, xác minh người đại diện, trao đổi riêng từ tin hay chốt đối thủ. Lượt quan tâm không giữ suất hoặc cấp quyền chat.

Migration 20261108000400_opponent_play_intents.sql giữ tin cũ, hạn chế loại mới vào bóng đá tại cả RPC và ràng buộc DB. Tin mới không chuyển thành Game ở API, bản nháp, RPC tạo kèo hay DB. Worker cũ đọc feed v2 với bộ lọc null, tiếp tục thấy lời rủ một buổi và tin tuyển dài hạn. Feed mới yêu cầu rõ cả ba loại. Cursor phải thuộc cùng tập kết quả đã được phép xem.

Migration 20261108000500_public_game_sport.sql chỉ cấp đọc mã môn theo cùng quyền của chi tiết kèo công khai. Chi tiết pickleball phân biệt chưa nêu điều kiện DUPR với khoảng điểm do chủ kèo công bố. Chi tiết bơi nhắc hỏi địa điểm về giờ có cứu hộ. Hướng dẫn cầu lông cho phép ghi TB/TB+ kèm diễn giải trong mô tả, dùng bốn mức chung để lọc. Hồ bơi ở fixture là mẫu local. Chưa có xác minh cứu hộ hoặc hồ bơi đã duyệt trên staging.

Dry-run trước phát hành trên Supabase staging mcrdupewchjcerfsjegz liệt kê ba migration: 20261108000300_pair_game_requests.sql, 20261108000400_opponent_play_intents.sql và 20261108000500_public_game_sport.sql. Cổng Cloudflare trả HTTP 302 khi thiếu phiên. Kết quả triển khai thực tế ở mục dưới. Nếu rollback Worker, giữ các migration để bảo toàn dữ liệu và quyền. Tin đối thủ và yêu cầu cặp đang chờ hiện lại khi dùng Worker hỗ trợ.

Ứng viên hồ bơi pilot là Trung tâm Thể thao dưới nước TP.HCM, tên quen dùng Hồ bơi Yết Kiêu, tại 1 Nguyễn Thị Minh Khai. Extract OSM ngày 04/11/2026 có đối tượng way 473190329. Nguồn địa phương xác nhận hoạt động bơi cộng đồng vào tháng 1/2026. Chưa xác minh lại điều kiện khách lẻ và khung giờ có cứu hộ, nên hồ vẫn chỉ là ứng viên và chưa được ghi vào catalog hosted. [Sở Văn hóa và Thể thao TP.HCM](https://svhtt.hochiminhcity.gov.vn/tin-chi-tiet/-/chi-tiet/trung-tam-the-thao-duoi-nuoc-yet-kieu-19081-2015.html) · [Báo Sài Gòn Giải Phóng](https://www.sggp.org.vn/diem-sang-cua-phong-trao-boi-cong-dong-post836253.html) · [OpenStreetMap](https://www.openstreetmap.org/way/473190329)

Local đạt 74/74 DB/unit, 1/1 HTTP/Auth và 32/32 Auth/PostgREST. Playwright đạt 53 PASS, 16 SKIP theo cấu hình. Ca giao hữu dùng hai phiên Chromium riêng, một khung nhìn 390 px, qua đăng, lọc, quan tâm và hủy. Ca theo môn kiểm tra hiển thị TB/TB+, cảnh báo hồ bơi, kèo không nêu DUPR và kèo có khoảng DUPR tự khai. Typecheck, Next/OpenNext build và Wrangler dry-run mặc định/pilot đều qua. Fixture qa-lnplckebboom đã dọn theo manifest.

## Staging đã triển khai efa12a7

Supabase staging mcrdupewchjcerfsjegz đã áp dụng đủ ba migration ghi ở trên. Bảy kiểm tra chỉ đọc đạt: lịch sử migration, RLS trên bốn bảng, quyền của năm RPC, bảng yêu cầu cặp không cấp đọc/ghi trực tiếp, hai ràng buộc tin giao hữu, quyền reader đối với hàm mã môn và điều kiện công khai dùng trong hàm.

Worker a59434d7-3708-46bf-afda-0396aa75432f nhận 100% lưu lượng. GET trang chủ, Kèo của tôi, Lời rủ giao hữu, chi tiết kèo và POST Khám phá đều trả HTTP 302 về Cloudflare Access khi thiếu phiên. Bằng chứng nghiệp vụ ở trên là QA local. Chưa chạy thử nghiệp vụ sau đăng nhập trên Worker này vì Work settings đang tắt quyền trình duyệt local và runner không còn phiên Access. Lượt phát hành không tạo fixture hosted.

Mốc rollback Worker là 9951dad1-96bc-4157-911d-f49d654dd605. Giữ migration khi rollback. Worker cũ đọc được hai suất cá nhân đã cấp và bỏ qua tin giao hữu trong feed. Yêu cầu cặp đang chờ và tin giao hữu hiện lại trên Worker mới.

## Lỗi tạo kèo tại trường và đăng nhập từ link chia sẻ

RPC tạo kèo vẫn là bước quyết định. Khi RPC trả invalid, Server Action đọc danh mục hiện tại để xác định lỗi môn, địa điểm, giờ theo múi giờ sân, số suất, trình độ và lựa chọn theo môn. Chỉ thực hiện truy vấn này sau lỗi, dùng cùng vai trò chỉ đọc. Không thêm migration hoặc mở quyền DB. Lỗi không quy được vào một trường vẫn có thông báo cấp form.

Ca 38 gửi giờ quá khứ và số suất vượt giới hạn qua trình duyệt, kiểm tra từng thông báo cùng thuộc tính aria và xác nhận số suất, mô tả và thông tin chi phí được giữ. Ca 11 mở link kèo với vai trò khách, tạo link dự phòng khi share/clipboard không khả dụng, từ chối OTP sai, đọc OTP thật từ Mailpit local và trở về đúng trang xin suất. Đây là kiểm thử web giả lập, còn thiếu trình duyệt tích hợp Facebook/Zalo và phiên đăng nhập staging.

QA local đạt 74/74 DB/unit, 1/1 HTTP/Auth, 32/32 Auth/RPC, 53 Playwright PASS và 16 SKIP theo cấu hình. Hai ca form và OTP đều qua trên Chromium desktop, Pixel 7 và WebKit iPhone 13 giả lập. Typecheck, Next/OpenNext build và hai Wrangler dry-run đạt. Fixture qa-coengekkngid đã dọn theo manifest.

Staging đã triển khai code 3d62154 trên Worker c39355b5-d986-42b8-ad76-99888dee97f4 với 100% lưu lượng. Supabase dry-run xác nhận đã cập nhật đủ migration. Trang chủ, Tạo kèo, Kèo của tôi và POST Khám phá trả HTTP 302 về Cloudflare Access khi thiếu phiên. Chưa có smoke hosted sau đăng nhập cho bản này. Mốc rollback Worker là a59434d7-3708-46bf-afda-0396aa75432f.

## Hàng chờ cặp

Chủ kèo đưa một yêu cầu đã được hai người đồng ý vào hàng chờ. Hàng chờ lẻ có ưu tiên như trước. Khi không còn lượt mời lẻ đang giữ chỗ và có hai suất trống, cặp đủ điều kiện vào hàng chờ trước nhận lời mời cùng hạn. Hai suất giữ trong tối đa 15 phút và không vượt giờ bắt đầu. Chỉ khi người thứ hai xác nhận thì cả hai mới có suất riêng. Giữ chỗ hoặc một xác nhận chưa cấp quyền chat. Hộp thư gửi mỗi người một thông báo trong web và dẫn tới Kèo của tôi.

Các RPC giữ cùng khóa dòng Game. Sau khi hủy, hết hạn, đổi lịch hoặc xóa một tài khoản, cả hai chỗ được trả đúng một lần. Kết nối bị chặn làm đề nghị không còn hợp lệ ngay, lần quét tiếp theo hoàn lại chỗ. Cron hiện tại xử lý cả lẻ và cặp. Giữ API đọc phiên bản cũ để Worker hiện tại chạy được trước khi rollout; Worker mới đọc thêm trạng thái hàng chờ và xác nhận của chính người xem.

Dry-run trước phát hành chỉ liệt kê 20261108000600_pair_waitlist.sql. Sau khi được duyệt, migration đã áp dụng vào Supabase staging mcrdupewchjcerfsjegz. Bảy kiểm tra hosted đạt, gồm lịch sử migration, RLS, quyền bảng, quyền RPC, chỉ mục một lượt giữ chỗ, trigger hoàn suất và cấu hình Cron. Worker 888b816f-04f5-46ae-a0eb-8c5328386984 phục vụ code afc61d1 với 100% lưu lượng. Trang chủ, Kèo của tôi, Hộp thư và POST Khám phá trả HTTP 302 về Cloudflare Access khi thiếu phiên. Dry-run sau rollout xác nhận DB đã cập nhật đủ. Mốc rollback Worker là c39355b5-d986-42b8-ad76-99888dee97f4. Nếu phải rollback Worker sau rollout, giữ migration và đóng hàng chờ cặp theo từng kèo trước khi quay về bản cũ để tránh giữ chỗ khi giao diện cũ không có nút xác nhận. Cần duyệt thao tác này nếu rollback thực tế.

Local đạt 76/76 DB/unit, 1/1 HTTP/Auth, 32/32 Auth/RPC, 53 Playwright PASS và 16 SKIP theo cấu hình. Sau khi đổi liên kết xác nhận trong Hộp thư sang trang Kèo của tôi dùng chung, ca cặp Chromium chạy lại đạt. Ca này có ba phiên riêng, tranh suất cặp/lẻ, hai xác nhận song song với hai lượt sweep và xác minh đúng hai thông báo. Typecheck, Next/OpenNext build và Wrangler dry-run mặc định/pilot đều đạt. Fixture qa-ammijeekejnk và qa-agjkadhobcgl đã dọn.

### Smoke staging sau đăng nhập

Ngày 08/11/2026, trình duyệt tích hợp dùng một phiên tester đã qua Cloudflare Access và SportMap. MapLibre vẽ nền bản đồ, đường biên và nhãn địa danh trong chế độ Bản đồ. Kèo của tôi và Hộp thư tải trạng thái trống của phiên này. Rủ lập kèo hiển thị các loại Tuyển người chơi thường xuyên và Tìm đội giao hữu. Form Tạo kèo đổi từ sân bóng đá Ngôi Sao HCA sang sân cầu lông Hoàng Văn Thụ, hiển thị thể thức Đánh đôi, từ chối ngày quá khứ ngay tại trường giờ và giữ sân đã chọn. Lượt smoke không tạo fixture hoặc kèo. Hai người cùng xác nhận suất cặp và Cron tranh chấp đã được kiểm thử trên local. Chưa chạy luồng ba vai trò trên staging hoặc thử điện thoại thật.

## Hồ Yết Kiêu

Đã chuẩn bị [SQL nhập pending](../../deploy/cloudflare/pilot-swimming-candidate.sql) cho đối tượng OSM way 473190329. Kiểm tra hosted chỉ đọc xác nhận điểm thuộc vùng TP.HCM, chưa có cùng mã nguồn, không có địa điểm trùng trong 350 m và catalog pilot hiện có 0 hồ bơi. Diễn tập local chạy script hai lần, tạo đúng một hàng pending, không có bản ghi công khai và còn 0 hàng sau rollback. Chưa ghi vào hosted.

Nguồn báo chí có ghi nhận hồ từng bán vé lẻ và hoạt động bơi cộng đồng vào đầu năm 2026. Trang Sở xác nhận địa chỉ và đơn vị quản lý. Cần xác nhận hồ hiện nhận khách bơi tự do trước khi duyệt dùng cho pilot. [Sở Văn hóa và Thể thao TP.HCM](https://svhtt.hochiminhcity.gov.vn/tin-chi-tiet/-/chi-tiet/trung-tam-the-thao-duoi-nuoc-yet-kieu-19081-2015.html) · [Báo Sài Gòn Giải Phóng](https://www.sggp.org.vn/diem-sang-cua-phong-trao-boi-cong-dong-post836253.html) · [Báo Công Thương](https://congthuong.vn/tpho-chi-minh-thanh-tra-phat-hien-nhieu-sai-pham-tai-trung-tam-the-thao-yet-kieu-339809.html)

## Nhãn tiếng Việt trên bản đồ

Adapter MapLibre bản địa hóa style Liberty mặc định. Ưu tiên nhãn tiếng Việt khi nguồn có, dùng tên Latin hoặc tên nguồn khi thiếu và bỏ cách ghép hai hệ chữ mặc định. Ở mức tổng quan, SportMap hiển thị Biển Đông (East Sea), Quần đảo Hoàng Sa (Việt Nam) và Quần đảo Trường Sa (Việt Nam) theo cách gọi và lập trường Việt Nam. Các điểm chỉ neo chữ trên bản đồ. Tile, ghi công và đường biên của OpenFreeMap/OSM được giữ nguyên. Style vector riêng và raster tiếp tục theo nguồn của cấu hình đó. [OpenFreeMap](https://openfreemap.org/quick_start/) · [Bộ Ngoại giao Việt Nam](https://mofa.gov.vn/vi/tin-chi-tiet/chi-tiet/viet-nam-mot-lan-nua-khang-dinh-hai-quan-dao-hoang-sa-va-truong-sa-la-thuoc-chu-quyen-cua-viet-nam--10.html)

QA local đạt 76/76 DB/unit, typecheck, Next build, 1/1 HTTP/Auth và 32/32 Auth/RPC. Bộ Playwright đầy đủ đạt 53 ca và bỏ qua 16 ca theo cấu hình. Bản cuối kiểm lại cả 6 ca bản đồ tải và bị chặn trên desktop, Pixel 7 và iPhone 13 giả lập. Ảnh khung toàn Việt Nam trên desktop và mobile cho thấy ba nhãn, gồm dòng Việt Nam bên dưới hai quần đảo, và ghi công nguồn. Không có migration mới.

Ngày 09/11/2026, code c2e31e0 đã lên Cloudflare staging với 100% lưu lượng trên Worker 46013ac9-ccb5-48bf-8998-37e6c14346ec. Dry-run Supabase mcrdupewchjcerfsjegz xác nhận đã cập nhật đủ migration. Trang chủ, Tạo kèo, Kèo của tôi và POST Khám phá chuyển về Cloudflare Access (HTTP 302) khi thiếu phiên. Trình duyệt tích hợp có phiên truy cập đã mở Khám phá → Bản đồ trên staging ở khung mobile. Ảnh xác nhận nền bản đồ, ghi công và cả ba nhãn hiển thị cùng lúc. Ca lỗi tile và fallback danh sách chạy ở local. Chưa kiểm tra trên điện thoại thật trong đợt này.

OpenNext build và Wrangler dry-run mặc định/pilot đạt. Fixture local qa-jiaimhkihpba đã dọn. Không tạo dữ liệu QA trên hosted. Mốc rollback Worker là 888b816f-04f5-46ae-a0eb-8c5328386984. Bản cập nhật nhãn không cần rollback DB.
