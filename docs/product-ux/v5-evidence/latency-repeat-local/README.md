# Đo lặp độ trễ V4 và V5 ngày 20/11/2026

Next production, Chromium `158.0.8127.18`, PGlite/PostGIS và Auth synthetic trên loopback. Desktop 1440 px với CPU 1×, không giới hạn băng thông. Mobile 390 px theo Pixel 7, CPU chậm 4×, 90 ms và 200.000 byte/giây. Mỗi profile có 30 vòng warm và một lần mở đầu. V4 `664e1da` build `NG2wSaOAOJlxHZKzEuuGg`. V5 `a15cf36` build `soqXoj9YaY4VRf66MNVv9` với fixture `c2e7249`. [Mẫu thô V4](v4-raw.json) · [Mẫu thô V5](v5-raw.json).

## Nội dung dùng được

Các cặp dưới đây là p50 / p95 của lượt warm, tính bằng ms.

- **Mobile.** Mở chi tiết 161 / 179 → 161 / 179. Back 179 / 210 → 181 / 198. Bạn chơi 962 / 987 → 194 / 985. Khung bản đồ 173 / 202 → 179 / 203.
- **Desktop.** Mở chi tiết 51 / 201 → 53 / 217. Back 59 / 62 → 59 / 77. Bạn chơi 343 / 853 → 344 / 832. Khung bản đồ 49 / 80 → 77 / 99.

Bạn chơi trên mobile cải thiện ở giữa phân bố, còn nhóm lượt chậm quanh 1 giây. Mở chi tiết, Back và map desktop vẫn có đuôi chậm hơn V4. Lượt đo trước có đuôi desktop lớn hơn nhiều. Các lần đo giữ riêng để tránh lấy khác biệt giữa hai lượt chạy làm một cải thiện do code. Trace trước ghi thời gian RSC và lỗi provider trùng thời điểm ở một số mẫu, nguyên nhân của phần đuôi còn cần kiểm trên đích QA. [Số đo và trace trước](../README.md#so-sánh-độ-trễ-trong-lab).

## Phản hồi thao tác

P95 xuất hiện trạng thái phản hồi trong DOM trên mobile: chi tiết 5 → 3 ms, Back 3 → 3 ms, Bạn chơi 4 → 4 ms, mở khung bản đồ 30 → 31 ms. Mốc dùng được đo theo mục nội dung hoặc nút thao tác trong khung. Độ trễ đến frame hiển thị, thời gian tile, tạo/sửa kèo, quản lý hàng chờ, WAN/hosted và field CWV cần thêm bằng chứng cho §7.2 và §9.4.

## Đo lại sau khi chỉnh Bạn chơi trên mobile

Ứng dụng `9fb5bb11fb34e190b5afe612065e6fa3d4e2b877`, build `BPXFJnqx2ooL7MQ_J4WFy`, fixture tại `78df575`. Cùng Chromium, profile và vòng lặp với V4 ở trên. Dùng trung vị của hai mẫu giữa và p95 thứ hạng gần nhất, làm tròn ms. [Mẫu thô V4](v4-raw.json) · [Mẫu thô V5 mới](v5-mobile-finder-raw.json).

- **Mobile, p50 / p95 nội dung dùng được.** Chi tiết 161 / 179 → 161 / 178 ms, Back 179 / 210 → 184 / 213 ms, Bạn chơi 963 / 987 → 967 / 985 ms, mở khung bản đồ 174 / 202 → 173 / 222 ms.
- **Desktop, p50 / p95 nội dung dùng được.** Chi tiết 52 / 201 → 54 / 200 ms, Back 59 / 62 → 58 / 64 ms, Bạn chơi 343 / 853 → 345 / 361 ms, mở khung bản đồ 49 / 80 → 63 / 96 ms.
- **Phản hồi trong DOM trên mobile, p95.** Chi tiết 5 → 4 ms, Back 3 → 3 ms, Bạn chơi 4 → 3 ms, bản đồ 30 → 24 ms. Bài đo chờ nội dung hoặc điều khiển đích xuất hiện rồi đọc mốc ở frame kế, có thể gồm khoảng chờ giữa hai lần Playwright kiểm điều kiện. Phản hồi DOM và mốc nội dung giữ trường riêng trong dữ liệu thô.

Lượt mới không lặp lại cải thiện trung vị mobile của Bạn chơi ở mốc trước. Đuôi desktop giảm ở lượt này, trong khi p95 mở khung bản đồ tăng 20 ms trên mobile và 16 ms trên desktop. Cả bốn đường warm nằm trong ngân sách lab của kế hoạch ở cấu hình đã ghi. Chưa có trace đủ để gán chênh lệch cho một thay đổi cụ thể. Giữ số đo tạo/sửa buổi, hàng chờ, tile, WAN và field CWV ở trạng thái cần bằng chứng.

## Đo thời điểm nội dung sẵn sàng trong trình duyệt

V4 `664e1da`, build `NG2wSaOAOJlxHZKzEuuGg`. V5 `e3c1396`, build `HXaed5GxmQcxCIo50-Gtp`, fixture `5308823`. Dùng cùng CPU, mạng, độ rộng, Auth synthetic và 30 lượt warm cùng một lượt đầu mỗi profile. Người chạy dùng touch trên mobile. MutationObserver ghi phản hồi và thời điểm nội dung đã vào DOM. Hai lần `requestAnimationFrame` ghi cơ hội kế tiếp để trình duyệt vẽ nội dung. Mốc bản đồ kiểm điều khiển bán kính sẵn sàng. Mẫu thô giữ cả mốc trước và sau khi trình điều khiển Playwright nhận ra điều kiện. [V4 thô](v4-frames-raw.json) · [V5 thô](v5-reconfirmation-frames-raw.json).

- **Mobile, p50 / p95 đến frame nội dung.** Chi tiết 165 / 188 → 164 / 204 ms, Back 181 / 200 → 182 / 199 ms, Bạn chơi 318 / 486 → 468 / 487 ms, khung bản đồ 63 / 105 → 68 / 79 ms.
- **Desktop, p50 / p95 đến frame nội dung.** Chi tiết 50 / 88 → 53 / 83 ms, Back 45 / 61 → 47 / 78 ms, Bạn chơi 330 / 346 → 333 / 348 ms, khung bản đồ 29 / 38 → 30 / 37 ms.
- **Phản hồi trong DOM ở mobile, p95.** Chi tiết 12 → 12 ms, Back 9 → 10 ms, Bạn chơi 8 → 9 ms, khung bản đồ 39 → 34 ms. Bài đo không có dấu phản hồi riêng khi mở map desktop, nên trường tương ứng là `null`.

Bạn chơi trên mobile có trung vị frame tăng 150 ms. P95 frame là 487 ms, còn p95 chờ Playwright thấy đủ trường là 999 ms. Giữ riêng hai mốc để đọc đúng thời gian hiển thị. Lượt này đạt ngưỡng lab cho bốn thao tác đã đo, trong cấu hình đã ghi. Còn điều tra trung vị Bạn chơi, đo độ trễ tile, thao tác ghi, WAN/hosted và field CWV theo §7.2.

## Trace từ phản hồi route đến nội dung

Lượt trace dùng probe `515b8cd4a0c576e90f83c8827e2be0e257b5d840`, tám vòng warm và một lần mở đầu mỗi profile. V4 build `NG2wSaOAOJlxHZKzEuuGg`. V5 build `x75M4WU2Daylxc8MNFAEq` từ source ứng dụng `5ae82979e7301be91d44b53a1f3f43668458344b`, receipt ghi HEAD tài liệu `9893b3c`. Cùng Chromium, độ rộng, mô phỏng CPU/mạng, Auth synthetic và dữ liệu loopback. Mốc hoàn tất RSC cùng hệ thời gian với mốc chạm. [Trace V4](v4-frames-route-trace.json) · [Trace V5](v5-frames-route-trace.json).

- **Mobile, trung vị đến frame.** Chi tiết 309 → 192 ms. Back 468 → 251 ms. Bạn chơi 445 → 262 ms. Điều khiển bản đồ 505 → 127 ms. Trên V5, phản hồi DOM trung vị lần lượt là 12, 10, 10 và 30 ms. Lượt tám mẫu dùng tìm phần chờ, còn phân bố p95 có 30 mẫu nằm ở phần trên.
- **Bạn chơi.** Trên desktop, trung vị frame 357 → 358 ms. Cả hai bản hình thành nội dung khoảng 303–318 ms sau khi skeleton xuất hiện ở các lượt desktop. Hai lượt mobile V5 chậm nhất vẫn còn khoảng 274 và 373 ms từ lúc RSC tải xong đến DOM dùng được. Dấu thời gian này phù hợp với một phần chờ ở phía trình duyệt khi chuyển từ skeleton. V5 mobile có cả các lượt DOM hiện trong 41–80 ms sau RSC. Trung vị mobile đổi chiều giữa hai lượt đo, nên cần A/B cùng tải để xác định ảnh hưởng riêng của skeleton và dựng nội dung.

## Đăng buổi và duyệt suất

Probe `9c44dce` dùng `SPORTMAP_V5_MEASURE_WRITES=1 SPORTMAP_V5_TRACE=1`. Cùng hai cấu hình Chromium `158.0.8127.18`, Next production, Auth synthetic và PGlite/PostGIS loopback. Mobile 390 px, CPU chậm 4×, mạng giả lập 90 ms và 200.000 byte/giây hai chiều. Desktop 1440 px, CPU và mạng không giới hạn. V4 `664e1da`, build `NG2wSaOAOJlxHZKzEuuGg`. V5 `4738bb1`, build `WpMyO1dB9A_aghNOv5YBL`. Mỗi profile có tám lượt warm và một lượt đầu riêng. Hai tài khoản đăng buổi bóng đá có sân danh mục, xin suất và duyệt từ Hoạt động. Mọi mẫu có phản hồi server action và xác nhận người chơi thực sự có suất. [V4 thô](v4-writes-trace.json) · [V5 thô](v5-writes-trace.json).

- **Mobile đăng buổi.** Trung vị phản hồi nút V4 → V5 là 62 → 92 ms. Trung vị frame dùng được 405 → 457 ms. Lượt đầu 560 → 861 ms. Thời gian tới byte đầu của POST gồm mạng mô phỏng và xử lý server, trung vị 120 → 130 ms. Trung vị thời gian hoàn tất POST 164 → 203 ms.
- **Mobile duyệt suất.** Trung vị phản hồi nút 118 → 70 ms. Trung vị frame sau khi yêu cầu rời danh sách 536 → 563 ms. Lượt đầu 515 → 807 ms. Lượt warm chậm nhất có frame 1.036 → 1.101 ms. POST ở hai lượt chậm đó bắt đầu sau khoảng 432 và 470 ms, nên cần đo phần chờ trước request trên trình duyệt. Trung vị byte đầu 118 → 113 ms.
- **Desktop.** Trung vị frame đăng buổi 190 → 214 ms và duyệt suất 188 → 202 ms. Trung vị phản hồi nút 8 → 10 ms cho đăng buổi và 5 → 5 ms cho duyệt suất.

Lượt này ghi nhận chi phí hiển thị thêm của luồng ghi và các mẫu phản hồi chạm vượt 200 ms. Mẫu tám lượt chỉ hỗ trợ đọc trace và trung vị quan sát được. P95 ổn định, sửa buổi, tile thực, WAN và field Core Web Vitals còn cần đo riêng.

## Đo 30 lượt đăng buổi và duyệt suất ngày 21/11/2026

Probe `5b51d50` với `SPORTMAP_V5_MEASURE_WRITES=1`. Mỗi cấu hình và phiên bản có 30 lượt warm và một lượt đầu riêng sau đăng nhập. Dùng cùng Chromium `158.0.8127.18`, CPU chậm 4× và mạng 90 ms / 200.000 byte/giây trên mobile 390 px. Desktop 1440 px giữ CPU và mạng mặc định. App V4 `664e1da` build `NG2wSaOAOJlxHZKzEuuGg`. App V5 `9093e26` build `aZSishxqYSAYgzu_bRNzP`, trường HEAD trong receipt ghi `da63dab` của checkout lúc chạy probe. Cả 240 mẫu warm đều có đúng một POST cho thao tác được đo và từng lượt duyệt có xác minh lại từ tài khoản người chơi. [V4 thô](v4-writes-30.json) · [V5 thô](v5-writes-30.json).

Các cặp là p50 / p95 warm tính bằng ms, với p95 theo thứ hạng gần nhất.

- **Mobile đăng buổi.** Phản hồi DOM 75 / 162 → 19 / 69. Frame dùng được 460 / 699 → 214 / 602. Lượt đầu 793 → 454. Byte đầu của POST có trung vị 128 → 129.
- **Mobile duyệt suất.** Phản hồi DOM 152 / 418 → 13 / 115. Frame dùng được 616 / 1.320 → 228 / 676. Lượt đầu 490 → 197. Số lượt phản hồi quá 200 ms là 10/30 → 1/30. Byte đầu của POST có trung vị 122 → 120.
- **Desktop đăng buổi.** Phản hồi DOM 12 / 17 → 9 / 14. Frame dùng được 173 / 215 → 177 / 252. Lượt đầu 132 → 426. P95 byte đầu của POST tăng 100 → 127.
- **Desktop duyệt suất.** Phản hồi DOM 10 / 17 → 3 / 7. Frame dùng được 177 / 264 → 158 / 225. Lượt đầu 114 → 205.

Ở lượt duyệt mobile chậm nhất của V5, click vào listener sau 379 ms và POST bắt đầu sau 424 ms. Task 382 ms chồng lên thời điểm chạm, trong khi byte đầu của POST tới sau 136 ms kể từ lúc gửi. Lượt V4 chậm nhất cũng chờ trước POST với một task 547 ms. Trace xác định đoạn chờ trên main thread của trình duyệt, chưa định danh hàm gây task. Kết quả 30 lượt warm nằm trong ngân sách lab cho hai thao tác này. Đuôi desktop tạo buổi và các lượt đầu desktop vẫn tăng. Số đo sửa lịch, tile thật, WAN trên Worker và field CWV được theo dõi riêng.

## Đo 30 lượt đổi giờ bắt đầu ngày 21/11/2026

Probe `82d8a2c680dc35430833e03df02faaad72e7642c` với `SPORTMAP_V5_MEASURE_EDITS=1`. Cùng Chromium, Next production, Auth synthetic, loopback và profile CPU/mạng ở trên. V4 `664e1da` build `NG2wSaOAOJlxHZKzEuuGg`. V5 app `1ffcb84` build `ZGBoQ988AhJtLuWyTb8iu`. Raw V5 ghi HEAD `a1ece80` lúc chạy probe. Mỗi profile lặp đổi giờ trên một buổi bóng đá có người đã được duyệt. Từng lượt warm có đúng một POST lưu. Người chơi xác nhận giờ mới từ tab Cần xử lý rồi kiểm trạng thái có suất trong Kèo sắp tới. Hai lần đầu dừng ở việc chọn tab trong probe. Các lần đó giữ trong log local và nằm ngoài phân bố đã hoàn thành. [V4 thô](v4-edits-30.json) · [V5 thô](v5-edits-30.json).

- **Mobile, p50 / p95 warm.** Phản hồi DOM 59 / 101 → 11 / 19 ms. Frame Hoạt động dùng được 494 / 741 → 232 / 537 ms. Lượt đầu 644 → 504 ms. P95 chờ đến lúc POST bắt đầu 100 → 19 ms. Mốc Playwright nhận đủ nội dung có trường riêng trong raw.
- **Desktop, p50 / p95 warm.** Phản hồi DOM 3 / 6 → 6 / 10 ms. Frame dùng được 347 / 371 → 452 / 477 ms. Lượt đầu 365 → 545 ms. P95 từ lúc gửi POST đến byte đầu tăng từ 27 lên 92 ms. P95 hoàn tất POST tăng từ 58 lên 232 ms. P95 từ khi POST hoàn tất đến DOM giảm từ 307 còn 266 ms. Không có long task trong các mẫu desktop.

Chênh lệch desktop tập trung ở phản hồi POST trước khi dựng trang. V5 đọc thêm capability địa điểm và đi qua RPC giữ idempotency, revision và quyền xác nhận lại. Dấu thời gian phía browser chưa tách riêng từng truy vấn trong khoảng chờ này. Giữ các kiểm tra trong giao dịch và đo thêm bằng PostgreSQL/Hyperdrive trên QA trước khi tối ưu tiếp phần ghi. Cả hai cấu hình warm nằm trong ngân sách lab với dữ liệu này. Tile thật, WAN có auth và field CWV còn chờ đo tại đích.
