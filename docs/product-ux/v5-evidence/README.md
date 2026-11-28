# Bằng chứng SportMap V5

Ứng viên `4d9852257e6ddc2fa0c6d921cac3cb568354e861` trên nhánh `sportmap/v5` dùng migration `20261119006000`. Ảnh mobile/desktop và receipt ghi theo đúng artifact. [Smoke có đăng nhập](release-smoke/README.md) · [Suite theo môn](sport-edges/README.md) · [Checklist 54+32 và điều kiện §9.4](../v5-implementation.md) · [Số đo V4/V5](latency-repeat-local/README.md) · [Diễn tập restore](restore/README.md).

## Các checkpoint tích hợp

Checkpoint đầu của trang bằng chứng này dùng ứng dụng `329d8215c3a2c3e59dd084c8b0ebceddf55e324c`. Các số đo và kết quả dưới đây giữ phiên bản của lượt đã chạy.

Mốc `9159c58` với fixture `0a8db2d` bổ sung tập cầu lông/pickleball, nhóm hai sân mở vãng lai và tìm sân gần ranh tỉnh. Workerd qua ba cấu hình. Next qua Chromium desktop/touch, lượt WebKit chạm hạn cả suite. Migration `20261119005900` kiểm quyền cặp khi xác nhận revision. [Buổi tập, nhóm và ranh tỉnh](racket-practice-and-province/README.md) · [Quyền cặp](pair-permissions/README.md).

Mốc `23ca6c8` với fixture `fc4661b` qua cả hai runtime. Chi tiết hiện tóm tắt môn trước xin suất. Suite có buổi chạy nhẹ và biến tốc, hai giờ và hai điểm vào cùng công viên, nút phụ trên card và tên Quận 3 cũ. [Chi tiết, bài chạy và địa danh](mobile-sport-overview/README.md) · [Xác nhận lại và điều hướng](mobile-reconfirmation/README.md) · [Bạn chơi và cặp](mobile-finder-and-pairs/README.md) · [Số đo](latency-repeat-local/README.md).

Hai lượt touch từ `0032f65` có bằng chứng luồng sân 7, mức Phối hợp phong trào, lọc bán kính và giữ tên gõ trước khi form tải xong. `dc21787` qua luồng hỏi chủ buổi đạp xe trước khi xin suất trên Workerd WebKit. Restore local đã khôi phục ảnh qua Edge Runtime cùng Auth, DB và Storage. Các lần chạy chưa qua toàn suite được gắn riêng với build ID. [Bóng đá](football-roster/README.md) · [Đạp xe](cycling/README.md) · [Restore](restore/README.md).

Ứng dụng `f91c1c7`, fixture `a24888f`, migration `20261119005900`. Workerd qua Chromium desktop/touch và WebKit touch. Next qua WebKit touch. Có tìm và kết nối bạn pickleball, đăng ký lẻ vào lượt xoay, báo rời nhóm, bơi cùng bạn và thông báo hủy bể. [Kết quả và ảnh](session-lifecycle/README.md).

Fixture `d8b2c94` trên cùng ứng dụng kiểm đổi sức chứa/phí/sân/giờ khi có người giữ suất và hàng chờ, cùng tạo/lọc/tham gia buổi chạy trail. [Kết quả và ảnh](revisions-and-trail/README.md).

## Kiểm tự động

- Next production trên Windows, Node 24.22.2 và pnpm 11.25.0. `pnpm build` và `pnpm typecheck` qua. Next build ID `OMCXkWsy6-cFg_cWogR1G`. `pnpm test` chạy 163/163, 0 skip tại `a2fd550`, trước một bản sửa cách diễn đạt thông báo về phí.
- Hồi quy V4 đã qua Chromium desktop, Chromium touch và WebKit touch với cờ V5 tắt. Suite HTTP auth chạy lại qua sau khi đồng bộ chính xác câu báo thay đổi lịch/phí. Fixture và log local trong `.local/qa/v5/`.
- Next production với địa điểm V5 bật trong DB/Auth synthetic qua Chromium desktop 1440, Chromium touch 390 và WebKit touch 390. [Kết quả từng trình duyệt](next-browser.json).
- OpenNext và Wrangler dry-run qua trong Linux/WSL. Cùng ứng dụng chạy bằng native Workerd/Hyperdrive, PostgreSQL 17/PostGIS riêng và dịch vụ Auth synthetic. Build ID Linux `sVt2TYWyDjG0pszqkK6rp`. SHA-256 của entry Worker `d05223bf4d44c84108a102ab62aa3bc9c5568f0c3ac2064c37be5cc65c64bc45` và bundle server `df163d6b036ca5b100aeb12aa36c2a33ebab59267de2db52600f94538447674d`. [Kết quả từng trình duyệt](workerd-browser.json).
- PostgreSQL native 2/2. Hai người tranh suất cuối, 20 kết nối cùng duyệt suất cuối, hai người nhận cùng một guest link, hai đại diện chốt đồng thời và phục hồi logical dump vào cluster PostgreSQL/PostGIS thứ hai. Restore kiểm record và ACL DB; Storage bytes, cấu hình khai triển và Auth vận hành vẫn cần diễn tập riêng.
- Bài tải `qa:load:local` trên checkout Linux `a2fd550` và Supabase/GoTrue riêng. Tăng tới 100 actor, 382 yêu cầu, 0 lỗi, tối đa 22 HTTP request đang xử lý cùng lúc. p95 toàn hành trình tại bước 100 actor là 222 ms. Hai đường đọc Hoạt động/Hộp thư kèm RPC xác thực. Đã cleanup actor synthetic và dừng stack thử. [Dữ liệu tải](local-auth-load.json).
- Những lượt chạy có lỗi được giữ ở `.local/qa/v5/` của workspace, gồm lỗi giữ giá trị ngày giờ WebKit, tràn 9 px khi phóng chữ ở 320 px, race khôi phục cuộn khi đóng map, request RSC khi fixture đổi trang đột ngột và chờ idle toàn mạng. Fixture cuối giữ assertion lỗi trình duyệt; dùng context mới cho link nhận suất và đợi đúng request route/mutation trước thao tác nhập địa chỉ.

## Checkpoint bóng đá, cầu lông và pickleball ngày 20/11

Artifact `9e48147d95bf5bf2b3302ce7a4e9b9eefdb653ed` đã chạy ba cấu hình Chromium desktop/touch và WebKit touch trên Next lẫn Workerd. [Kết quả, cấu hình và ảnh](rackets/README.md).

## Checkpoint tennis ngày 20/11

Artifact `235a60cb96607797fbe1824bf8d80a7fd54e6e3c` đã chạy rally, tìm theo NTRP, người thứ tư, đổi ca và lịch hội trên Chromium desktop/touch và WebKit touch ở cả hai runtime. [Kết quả, cấu hình và ảnh](tennis/README.md).

## Checkpoint bóng rổ ngày 20/11

Artifact `5fd830050b91063faca97e7102ab84aaf5b1c022` đã kiểm pickup nửa sân, xoay đội thắng, đổi giờ và xác nhận lại. Tin tìm đối theo thể thức dẫn tới giao hữu 5v5 qua hai đại diện trên Next và Workerd. [Kết quả, cấu hình và ảnh](basketball/README.md).

## Checkpoint bi-a ngày 20/11

Artifact `eb3072103d854f297352d0453963c7cc48d321a9` đã kiểm lọc hạng Pool, xác nhận điều khoản chấp, ghi kết quả riêng và luân phiên hai bàn trên Next và Workerd. [Kết quả, cấu hình và ảnh](billiards/README.md).

## Checkpoint chạy bộ ngày 20/11

Artifact `6c7eee68fe4753e19fa323a804ee761df27cb3fc` đã kiểm nhóm pace, tranh chỗ cuối, đổi tuyến, xác nhận lại và báo rời nhóm sớm. Workerd qua ba cấu hình trình duyệt. Next/Windows ghi lỗi RSC trên WebKit. [Kết quả, môi trường và ảnh](running/README.md).

## Checkpoint đạp xe ngày 20/11

Đã kiểm hai runtime qua Chromium desktop/touch và WebKit touch. Luồng chính gồm hai nhóm tốc độ, đường về, chọn điểm nhập và duyệt lại sau đổi. Hồi quy chạy bộ và RSC được kiểm cùng lượt. [Kết quả, môi trường và ảnh](cycling/README.md).

## Checkpoint bơi ngày 20/11

Đã kiểm buổi tập bể có làn, vé vào bể, pace /100 m và điều kiện bơi liên tục. Trang thông tin nước mở có thử đăng tin và DB cấm chốt suất. Hai runtime đã chạy hành trình đại diện cả 9 môn. [Kết quả, môi trường và ảnh](swimming/README.md).

## Checkpoint nhóm ngoài trời và tìm kiếm ngày 20/11

Đã kiểm tạo lịch lặp từ điểm hẹn, công bố buổi và lọc nơi chưa có sân. Workerd có bằng chứng IME, phản hồi tới muộn và Back giữ vùng/từ khóa/môn. [Kết quả, môi trường và ảnh](outdoor-groups/README.md).

## Checkpoint tạo lại buổi và vùng chưa có sân ngày 20/11

Đã kiểm mẫu riêng, bản nháp khi mất mạng, đăng ký khi map lỗi và liên kết từ Độ phủ đến lời rủ/buổi ở cơ sở tự khai. [Mẫu và kiểm lỗi](templates-and-faults/README.md) · [Độ phủ, hồ sơ và ảnh](coverage-and-profile/README.md).

## Ảnh trên artifact Workerd

- [Khám phá mobile](mobile-explore.png) · [Bản đồ WebKit touch](mobile-map-webkit.png)
- [Tạo buổi có điểm hẹn](mobile-create-meeting.png) · [Chi tiết buổi](mobile-meeting-detail.png)
- [Tạo kèo bóng đá mobile](mobile-football-form.png) · [Đội hình mobile](mobile-football-lineup.png) · [Chi tiết bóng đá desktop](desktop-football-detail.png)

Các ca touch dùng Playwright. Bằng chứng thiết bị thật còn cần Android/Chrome, iPhone/Safari, quyền GPS cấp hệ điều hành, bàn phím, Back và safe area thật. Chưa có phiên usability với người dùng thật.

## So sánh độ trễ trong lab

Cùng máy Windows, Chromium 158.0.8127.18, Next production với Auth/PostGIS synthetic trên loopback. Có 30 lượt warm và 1 lượt mở đầu mỗi cấu hình. Mobile 390 px, giả lập RTT 90 ms, 200.000 B/s, CPU 4× chậm hơn. Desktop 1440 px chạy mạng loopback và CPU bình thường. [V4 thô](latency-baseline.json) · [V5 thô](latency-candidate.json).

- **Mobile, nội dung dùng được p50/p95**. Chi tiết 204/311 → 177/282 ms. Quay lại 221/480 → 206/345 ms. Bạn chơi 295/1.014 → 326/1.054 ms. Điều khiển bản đồ 644/1.321 → 554/888 ms.
- **Mobile, phản hồi giao diện p95**. Chi tiết 23 → 12 ms, Quay lại 10 → 9 ms, Bạn chơi 28 → 22 ms, điều khiển bản đồ 232 → 97 ms. Phản hồi được đo từ thao tác click mô phỏng tới trạng thái UI, không phải INP trường thực.
- **Desktop, nội dung dùng được p50/p95**. Chi tiết 44/157 → 412/663 ms, Quay lại 31/47 → 118/147 ms, Bạn chơi 815/821 → 372/406 ms, điều khiển bản đồ 63/83 → 213/227 ms. Lượt đo ghi nhận suy giảm desktop ở ba thao tác và một mức tăng nhẹ ở Bạn chơi mobile. Đây là số đo trên bản build `QNy563d9aQSyPe_diPjdx`; cần trace cùng runtime trước khi chốt nguyên nhân.
- Trace đối chiếu 8 lượt warm trên cùng máy thấy p50 RSC chi tiết desktop V4 76 ms và V5 70 ms. Các lượt điều hướng chậm trên cả hai bản đồng thời có request tile/glyph ở lượt map trước. Lượt sớm không chồng request bản đồ thấy chi tiết 112–138 ms. Đây là tương quan trong chuỗi tác vụ, chưa chứng minh mọi phần chậm do nhà cung cấp. Desktop vẫn cần đo luồng chỉ mở chi tiết và luồng dùng bản đồ thật trên WAN. [Trace V4](trace-baseline.json) · [Trace V5](trace-candidate.json).
- Mốc bản đồ là thao tác được với điều khiển. Chưa đo tile hoàn tất, geocoder WAN, save/join/cancel, field p75 hoặc mạng WAN qua Worker production. Các ngân sách này vẫn mở.

## Staging và độ phủ quan sát được

Staging V4 chỉ được đọc công khai. Snapshot đếm 3.355 đơn vị hành chính và 11 sân ở TP.HCM, phạm vi các môn được ghi trong dữ liệu thô. Để có smoke xác thực V5 cần Worker QA, Supabase QA và tài khoản synthetic. [Dữ liệu đọc công khai](staging-coverage.json).
