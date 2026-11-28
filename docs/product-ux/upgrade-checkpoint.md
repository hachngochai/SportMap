# Checkpoint nâng cấp SportMap

**Bổ sung sau triển khai local 12/11:** Đã có code UX P0 chưa commit trong repo chính. Xem [QA triển khai P0](../qa-p0-2026-11-12.md); giữ các checkpoint dưới đây làm lịch sử. Chưa phát hành source mới hoặc ghi hosted.

**Đối chiếu mới ngày 12/11/2026.** GitHub staging đã ở `4b82e754e92fffc4113816afe3c7775d1cc9cfa5`. Worker `sportmap-staging` version `9d5717b8-f6b1-4ba6-92f3-b67416166723` nhận 100% lưu lượng, message `SportMap 4b82e75 staging media`. Mốc phát hành 10/11 đã triển khai 16 migration nâng cấp tới `20261110000700_group_photos.sql` và 5 Edge Functions. Mục chờ nghiệm thu/deploy bên dưới là lịch sử trước phát hành. Đợt tiếp theo theo [bàn giao UX P0](p0-ux-update.md), giữ thay đổi local để review và chưa commit/push/merge/deploy hay ghi hosted.

## Snapshot chương trình nâng cấp trước phát hành 10/11

Cập nhật 10/11/2026. Baseline GitHub `staging` đối chiếu ở `dba8c919f9c7a93d6ccfa7e0597f55fe08e77549`. Bản nâng cấp phát triển trên `codex/sport-life-upgrade`. Code hosted theo bản bàn giao lúc đó là `c2e31e0`, với 44 migration tới `20261108000600_pair_waitlist.sql`. Bản bàn giao lưu riêng bằng chứng local, emulation và hosted.

## Tiến độ bàn giao

- **Đã nghiệm thu local.** Điều hướng và Back, Khám phá kèo/sân có phân trang, Tìm bạn và Rảnh ngay, các luồng suất/hàng chờ/đổi lịch, avatar và gallery, bìa riêng cho người đã có suất, báo cáo ảnh và quyền avatar trong Tìm bạn.
- **Bìa công khai.** Chủ kèo gửi từng phiên bản để kiểm duyệt. Bìa đã duyệt có thể xuất hiện ở chi tiết kèo và Open Graph. Thu hồi trên từng phiên bản.
- **Task 17 và 24.** Nhóm định kỳ, CLB và đội có hồ sơ riêng, quyền điều phối lịch, mã mời, duyệt thành viên, đăng ký từng buổi và xác nhận giao hữu. Ảnh nhóm có đồng ý theo phiên bản, kiểm duyệt, báo cáo và thu hồi. Cờ mặc định tắt cho đến khi nghiệm thu core và có nhu cầu pilot.
- **Task 28.** Báo cáo theo tuần gồm điểm danh, xin suất, quay lại chơi, thời gian lấp suất, phễu tìm và chia sẻ kèo, lời mời kết nối và buổi chơi chung. Dữ liệu pilot cần có phân loại kèo và người tham gia đo tự nguyện.
- **Chờ nghiệm thu staging.** Duyệt migration và cấu hình, giữ cờ ảnh tắt trong lượt smoke đầu, triển khai Edge Functions, xác minh lịch dọn và chạy smoke với phiên qua Access. Kiểm tra thêm thiết bị thật và trình duyệt trong Zalo/Facebook. Số tải, CPU và egress hosted ghi riêng.

## M0 · Audit baseline

### Đã hỗ trợ

- **Khám phá.** List/Map, PostGIS theo bounds hoặc bán kính 1/3/5/10 km, tìm tên và alias sân công cộng, bộ lọc môn/giờ/trình độ và điều kiện chạy/đạp. MapLibre mặc định, Leaflet tùy cấu hình. Provider nạp sau khi người dùng mở map và có fallback danh sách. OSM pending nằm trong hàng duyệt riêng.
- **Bạn chơi.** Finder, xếp hạng theo thuộc tính tự khai, ô chơi thô, ba chế độ quyền riêng tư, chặn, mời có TTL, kết nối hai chiều và chat. Ready Radar có opt-in, TTL 20 phút, cờ tính năng và ngưỡng nhóm riêng.
- **Hoạt động và hộp thư.** Host tạo/xin/duyệt/rút/chờ/hủy/đổi lịch, xác nhận lại, điểm danh, lịch ICS. Suất vị trí và cặp có giao dịch nguyên tử. Dashboard ưu tiên việc cần xử lý. Hộp thư có thông báo hành động, cursor và lịch sử chat. Lời rủ một buổi, tuyển đều và tìm đội giao hữu có vòng đời riêng.
- **Chín môn.** Catalog và metadata TS/SQL đã có. Form giữ dữ liệu khi lỗi, chi phí/đặt sân không rõ giữ trạng thái chưa rõ. Share có sao chép và ca login return. Xem [45 ca nghiệp vụ](specification.md#45-ca-nghiệm-thu) và [bằng chứng trước nâng cấp](verification.md).

### Cần cải thiện

- **Điều hướng.** `primary-nav.tsx` đặt Tài khoản vào bốn mục và bỏ Bạn chơi. So khớp pathname hiện chỉ đánh dấu Khám phá tại `/`, nên các trang chi tiết kèo mất khu vực hiện hành. `site-header.tsx` hiện hiển thị Đăng kèo kể cả chế độ mẫu, trong khi tuyến tạo trả 404 nếu Auth chưa cấu hình.
- **Back.** Chi tiết kèo và trang xin suất có link cố định về `/`; từ Hộp thư hay Kèo của tôi vẫn về Khám phá. `explore.tsx` giữ bộ lọc và vùng quét trong state của trang, nên một lần mở lại route có thể tạo state mới. Bật lại bản đồ dựng provider theo focus cũ, trong khi kéo map chỉ cập nhật bounds.
- **Phản hồi.** Chưa có route loading trong App Router. Khám phá đã có pending/retry cho truy vấn; inbox, profile, finder và dashboard có nhiều RPC nhưng không có số đo xác định RPC nào là nút thắt của lần chuyển trang. `getSessionUser` đã cache theo request.
- **Chất lượng kèo.** `discovery-query.ts` giới hạn 50 kèo mở có suất. Kèo đầy có hàng chờ xem được qua link chi tiết. Urgency trên `game-results.tsx` chỉ dựa vào giờ. Một số trạng thái và thể thức theo môn cần kiểm tra lại ở thẻ, chi tiết và quyền gửi yêu cầu.

### Còn thiếu

- **Tìm sân độc lập.** Tìm tên sân qua catalog đã có. Marker trong Khám phá được tổng hợp từ kèo trả về, nên sân công khai chưa có kèo không xuất hiện trên map. Cần truy vấn catalog theo vùng/môn và lớp marker độc lập.
- **Ảnh.** Chưa có pipeline xác thực và làm sạch ảnh, bucket riêng, kiểm tra quyền đọc, vòng đời upload/xóa hay ảnh hồ sơ và bìa kèo. Cần tách ảnh công khai được cấp quyền khỏi ảnh hồ sơ được phép xem có thời hạn.
- **Mở rộng.** Team/CLB, lịch lặp, kênh nhắc ngoài web, analytics dựa trên tham gia thực tế và phục hồi hosted cần các cổng nghiệm thu riêng.

## Thứ tự và tiêu chí nghiệm thu

1. **M0 · P0 · Task 00–01.** Xác nhận Git và migration, audit route/auth/map/QA, ghi trạng thái ở trên. Điều hướng đích là Khám phá (Kèo/Sân), Bạn chơi (tìm bạn, Rảnh ngay, lời rủ, kết nối), Hoạt động (việc cần xử lý, lịch, lịch sử), Hộp thư (hội thoại, lời mời, cập nhật). Hồ sơ/cài đặt vào Tài khoản ở header. Giữ các URL chia sẻ và đường dẫn đăng nhập.
2. **M1 · P0 · Task 02–06 · sau M0.** Một thanh điều hướng mobile, trạng thái active trên tuyến con, Back theo nguồn hợp lệ và tuyến cha khi mở trực tiếp. Quay về Khám phá giữ bộ lọc/vùng quét trong bộ nhớ của tab. Kiểm tra khách và người đăng nhập, bàn phím, reduced motion, loading và Back qua link chia sẻ. Giữ route/RPC hiện hành.
3. **M2 · P0/P1 · Task 07–10, 13 · sau M1.** Sân đã công bố xuất hiện dù không có kèo. Kèo và sân có nguồn dữ liệu riêng, dùng chung controls/provider. Quét theo thao tác, giới hạn kết quả, list dùng được khi tile lỗi. Kèo chờ tách khỏi còn suất. Ca SQL phải chạy với role chỉ đọc và fixture sân riêng/pending/công khai.
4. **M3 · P0/P1 · Task 11–13 · sau M1.** Phân biệt tìm bạn với Ready Radar và nghiệm thu lại điều kiện mời, ẩn danh, chặn, ngưỡng, TTL, rate limit. Tín hiệu nhóm chỉ dùng vùng được phép; không đưa thẻ người lên map sân. Avatar phụ thuộc cổng quyền M4.
5. **M4 · P1 · Task 14–18 · sau M3.** Chốt ma trận owner/viewer, anonymous/hidden, host/participant và block/delete trước media API. Chỉ rollout sau khi test decode/re-encode, quyền object, thu hồi URL, quota, dọn upload lỗi, ảnh public có sự đồng ý và chi phí Worker/Storage. Bộ QA ảnh dùng stack local riêng với Storage và Edge Runtime.
6. **M5 · P0/P1 · Task 19–23 · sau M1, phối hợp M2.** Tái sử dụng form, RPC và dashboard. Ưu tiên tín hiệu giờ/giá/chỗ thật, link đến tác vụ chờ hoặc xác nhận lại và share an toàn. Chín môn kiểm tra lại đổi môn, validation TS/SQL, luồng tạo/xin/duyệt ở nơi có fixture. **P2 · Task 24** chỉ sau core và pilot có nhu cầu xác nhận.
7. **M6 · P0 · Task 25–29 · chạy theo từng mốc, chốt sau các phần đủ điều kiện.** Test DB/unit, Auth, Playwright, build Next/OpenNext, quyền riêng tư, số đo before/after có môi trường và mẫu. Tách số liệu demo. Nghiệm thu hosted, quota, migration và deploy theo quy trình duyệt sẵn có. Team/CLB và tính năng có chi phí có cổng riêng.

M1 mở đường song song cho M2, M3 và phần không cần map/media của M5. M4 dùng chính sách hiển thị của M3. M6 giữ bằng chứng cho mỗi commit và khóa rollout nếu thiếu cổng quyền hoặc kiểm thử.

## Nhật ký

- **M0 (`ffe1e32`):** Đọc handoff và hướng dẫn root/web, đối chiếu các route, query khám phá, flags, quyền đọc và migrations. Kết quả trong handoff mô tả bản đã chạy trước đó.
- **M1 (`38ae1c3`):** App shell dùng bốn mục điều hướng, nút Tài khoản riêng, link theo ngữ cảnh, phụ đề khu vực, và liên kết con trong Hoạt động/Hộp thư. Mã nguồn Back chỉ nhận các giá trị nội bộ cố định. Trạng thái quét/bộ lọc chỉ nằm trong bộ nhớ của app shell, đặt lại khi tải trang mới. Chuyển Danh sách/Bản đồ giữ instance sau lần mở đầu. Form tạo/đổi lịch/hồ sơ cảnh báo ở nút Back và khi tải lại/rời tài liệu. Skeleton được đặt sau ranh giới Khám phá để giữ mã HTTP 307/404 hiện hành của route riêng tư. Đã chạy 78/78 DB/unit, typecheck, Next build, 1/1 Auth HTTP. Ca Back, reduced motion và cảnh báo form đã chạy lại đạt trên Chromium desktop/Pixel 7 và WebKit iPhone 13 sau khi đồng bộ guard với lúc hydrate.
- **M2a (`3ff7392`):** Sport Radar tách hai mục Kèo chơi và Sân chơi, dùng chung vùng, môn và một map. API sân POST tối đa 50 kết quả theo bounds/bán kính, dùng index hiện có và quyền reader hiện hành, không truy vấn bảng người chơi hoặc ứng viên. Nút tìm kèo quanh sân giữ vùng trong tab. Ca SQL xác nhận sân công cộng chưa có kèo vẫn xuất hiện và sân riêng bị loại. 79/79 DB/unit, typecheck, build, Auth HTTP và Playwright ba cấu hình đã đạt với dữ liệu PGlite cô lập, gồm fallback danh sách khi chặn tile. Ảnh kiểm tra ở `.local/qa/navigation/`.
- **M2b (`04b390e`):** Bộ lọc hàng chờ dùng projection chỉ đọc cho kèo đầy, công khai, còn thời gian và có cờ hàng chờ. Danh sách phân biệt đã đầy với còn suất. Giữ RLS bảng kèo và quyền RPC ghi. Typecheck, Next build, ca SQL quyền đọc/view, Auth HTTP và Playwright ba cấu hình đạt. Migration `20261109000100_discovery_waitlist.sql` phải có trước khi bật `DISCOVERY_WAITLIST_ENABLED=true`; flag mặc định tắt. Rollback bằng cách tắt flag trước, giữ view/index để tương thích giữa hai phiên bản Worker.
- **M2c:** Thêm phân trang cho kèo và sân. Mỗi lượt tải tối đa 50 dòng theo khóa thứ tự gồm khoảng cách nếu quét bán kính, thời gian hoặc tên và ID. Con trỏ hết hạn sau 10 phút. Đổi bộ lọc hủy trang đang tải và bắt đầu danh sách mới. Dữ liệu công khai có thể thay đổi giữa các trang. Quét lại khi cần thứ tự mới nhất.
- **M3 (`0ffb2c0`):** Link Bạn cùng gu mang duy nhất slug môn đã chọn và kiểm tra lại bằng catalog ở trang đến. Thẻ công khai giải thích các tiêu chí tương hợp hiện có. Thẻ ẩn danh giữ nguyên dữ liệu và không xếp điểm. Empty state cho đổi bán kính và mở lời rủ. Ready Radar phân biệt rõ với tìm dài hạn, chỉ làm mới đồng hồ ở hạn tín hiệu hoặc khi số phút đổi. 82/82 DB/unit, typecheck, Next build, Auth HTTP và Playwright ba cấu hình đạt. Bộ regression hiện hành vẫn kiểm tra chặn, ngưỡng theo ô, giới hạn và TTL.
- **M4 (`97a705a`):** Chốt vòng đời, ma trận quyền và cổng nghiệm thu trước khi triển khai media. [Điều kiện triển khai ảnh](media-rollout.md).
- **M4a:** Hồ sơ thể thao cho chủ tài khoản xem trước, lưu, thay và gỡ avatar. Trình duyệt cắt ảnh 256×256. Edge Function xác thực phiên, chuẩn hóa PNG và ghi vào bucket riêng. API đọc kiểm tra lại ảnh hiện hành sau khi tải từ Storage và trả dữ liệu với `private, no-store`. Cờ `SPORTMAP_AVATAR_ENABLED` mặc định tắt.
- **M4b:** Thêm tối đa ba ảnh thể thao riêng tư trong Hồ sơ. Từng vị trí có vòng đời riêng, cùng hạn mức, bucket và tác vụ dọn với avatar. Mặc định tắt `SPORTMAP_GALLERY_ENABLED` ở web và Edge Runtime.
- **M4c:** Chủ kèo quản lý một ảnh bìa 16:9 sau khi đăng và xác nhận quyền sử dụng. Ảnh dành cho chủ kèo và người có suất confirmed chưa bị chặn. API đọc kiểm tra lại quyền, trạng thái kèo và sân công cộng. Cờ `SPORTMAP_GAME_COVER_ENABLED` mặc định tắt ở web và Edge Runtime.
- **M4d:** Người đang xem bìa được báo cáo theo phiên bản. Kiểm duyệt viên đúng quốc gia đọc và gỡ đúng ảnh trong mục báo cáo đang chờ. Mục cũ có thể kết luận sau khi host thay ảnh, không tác động đến ảnh thay thế. Hàng kiểm duyệt chỉ giữ lý do và trạng thái.
- **M4e:** Chủ hồ sơ bật/tắt quyền xem từng avatar trong Tìm bạn. Ảnh mới riêng tư. Quyền đọc gắn với lượt tìm theo tên tối đa 20 giây và kiểm tra lại bộ lọc, ngưỡng nhóm, ẩn danh, chặn. Cờ `SPORTMAP_FINDER_AVATAR_ENABLED` mặc định tắt ở web và Edge Runtime.
- **M4f (`4d66f87`):** Chủ kèo gửi công khai theo phiên bản. Kiểm duyệt đúng quốc gia trước khi mở quyền khách, metadata và báo cáo của tài khoản đăng nhập. Bản thay thế cần quyết định mới. [Cờ và thứ tự triển khai](media-rollout.md#công-khai-bìa-đã-duyệt).
- **Ảnh nhóm và quản lý lịch (`e001399`):** Hồ sơ nhóm mở cho thành viên đã duyệt. Chủ nhóm cấp và thu quyền điều phối lịch. Ảnh chỉ cho người tải và người xuất hiện xem trước lúc chờ quyền. Kiểm duyệt đúng quốc gia mở quyền thành viên sau đồng ý, xử lý báo cáo và thu hồi theo phiên bản. [Quyền và vòng đời](media-rollout.md#ảnh-nhóm-clb-và-đội).
- **Phễu pilot (`f66ef12`):** Lời mời, kết nối chơi cùng, tìm đến xin suất và tham dự từ chia sẻ được tổng hợp theo tuần. Phạm vi là các tài khoản đã ghi danh, có giới hạn lưu và lọc demo/QA.
- **M5 (`ac2cfcd`):** Hộp thư đọc lời mời giữ suất đang hiệu lực của chính phiên và đưa đến đúng thẻ xác nhận đơn/cặp, kèm hạn đọc từ RPC. Thông báo đổi lịch dẫn về thẻ kèo cần xem lại. Yêu cầu mới dẫn đến việc cần xử lý. Metadata chia sẻ dùng tiêu đề, giờ, sân và trạng thái công khai, với poster thương hiệu tĩnh và URL kèo chính tắc. 83/83 DB/unit, typecheck, Next build, Auth HTTP và Playwright ba cấu hình đạt. Auth HTTP kiểm tra hạn giữ suất đơn trước/sau nhận và metadata theo user agent crawler. Regression SQL kiểm tra chín môn và vòng đời cặp.
- **M6:** Lượt đo đầu phát hiện skeleton ở ranh giới trang làm chậm render. Chuyển skeleton xuống kết quả truy vấn và giữ phản hồi pending ở link. Trace Pixel 7 chỉ ra nhãn dữ liệu mẫu đổi dòng khi font tải xong, nên nhãn và nút hành động dùng hàng riêng trên mobile. Bộ lọc pace/cự ly khôi phục cả giá trị đang hiển thị sau Back hoặc đổi nguồn Radar.

## Bằng chứng của bản nâng cấp

- **Local:** 83/83 DB/unit, 1/1 Auth HTTP, typecheck và Next production build. Chromium desktop, Chromium Pixel 7 và WebKit iPhone 13 đạt các ca Back, giữ bộ lọc, form bẩn, sân không có kèo, hàng chờ, thử lại sau lỗi mạng và fallback khi chặn tile. Chromium desktop đạt thêm ca OTP giữ link theo ngữ cảnh và tile thật OpenFreeMap, xác nhận canvas được giữ khi chuyển List/Map. Ảnh ở `.local/qa/navigation/`. Ca HTTP sử dụng PGlite và provider Auth thử nghiệm.
- **Supabase local trên WSL:** Áp dụng migration trong stack `sportmap-upgrade-qa` riêng, API/DB/Mailpit 56321/56322/56324 và web 3410. Chỉ đổi tên stack, cổng và đường kết nối local trong bản sao QA để giữ stack có sẵn. Auth/PostgREST core đạt. Playwright 53 PASS và 16 SKIP theo cấu hình, gồm luồng xác nhận cặp trên Chromium desktop và OTP qua Mailpit. Thử tải 1→5→10→25→50→100 người dùng ảo, 382 HTTP app request, 0 lỗi. Stage 100 có p95 hành trình HTTP + RPC là 162 ms. Đã dọn fixture và dừng stack do lượt này tạo.
- **Worker:** OpenNext 1.20.16 và Wrangler 4.156.0 dry-run trong WSL Linux đạt. Upload 11.224,89 KiB thô và 2.343,54 KiB gzip, 83 static asset. OpenNext vẫn báo middleware Node.js còn thử nghiệm. Phạm vi dry-run dùng cấu hình mẫu.
- **Avatar M4a:** Stack `sportmap-avatar-qa` tách riêng trên WSL với Storage và Edge Runtime, API/DB 57321/57322 và web 3510. Hai tài khoản QA xác nhận chặn đọc chéo, chặn truy cập Storage và RPC trực tiếp, trả cùng kết quả khi upload song song cùng mã thao tác, và dọn ảnh sau xóa tài khoản. Chromium Pixel 7 và WebKit iPhone 13 giả lập đạt luồng xem trước, lưu, tải lại và gỡ. Đã dừng stack thử nghiệm. Ảnh kiểm tra ở `.local/qa/avatar/`. [Cách chạy lại](media-rollout.md#kiểm-thử-ảnh-local).
- **Regression M4a:** 85/85 DB/unit, 1/1 Auth HTTP, typecheck và Next production build đạt. OpenNext 1.20.16 và Wrangler 4.156.0 dry-run với cấu hình mẫu đạt. Gói Worker 11.672,54 KiB thô và 2.434,32 KiB gzip, 83 static asset.
- **Gallery M4b:** Stack Supabase local trên WSL chạy lại avatar và gallery bằng hai tài khoản. Đạt luồng xem trước, lưu và đọc lại sau reload trên Chromium Pixel 7 và WebKit iPhone 13 giả lập. Ca gỡ ảnh gallery chạy trên Pixel 7. Kiểm tra chặn đọc/xóa chéo tài khoản, chặn RPC/Storage trực tiếp, retry song song, dọn sau xóa tài khoản và giữ hành vi avatar cũ. Đã dừng stack thử nghiệm. Ảnh kiểm tra ở `.local/qa/gallery/`.
- **Regression M4b:** 86/86 DB/unit, 1/1 Auth HTTP, typecheck và Next production build sạch trên Windows đạt. OpenNext 1.20.16 và Wrangler 4.156.0 dry-run trong WSL đạt với cấu hình mẫu. Gói Worker 11.689,47 KiB thô và 2.435,02 KiB gzip, 84 static asset.
- **Ảnh bìa M4c:** 88/88 DB/unit, 1/1 Auth HTTP, typecheck, Next production build và OpenNext/Wrangler dry-run đạt. Gói Worker 11.736,28 KiB thô và 2.439,00 KiB gzip, 85 static asset. Supabase local đạt luồng host tải/gỡ ảnh trên Pixel 7 và người có suất confirmed đọc ảnh trên iPhone 13 giả lập. Lượt QA chặn gửi thiếu xác nhận, ghi trái quyền, đọc trước xác nhận, đọc sau block/hủy, RPC/Storage trực tiếp và ảnh bìa trong HTML khách. Ảnh ở `.local/qa/cover/`.
- **Báo cáo ảnh M4d:** 89/89 DB/unit, 1/1 Auth HTTP, typecheck, Next production build và OpenNext/Wrangler dry-run đạt. Supabase local và Playwright với ba tài khoản xác nhận báo cáo, quyền kiểm duyệt theo quốc gia, gỡ ảnh hiện tại và xử lý báo cáo của ảnh đã thay. Ảnh QA ở `.local/qa/cover-moderation/`.
- **Avatar Tìm bạn M4e:** 90/90 DB/unit, 1/1 Auth HTTP, typecheck, Next production build và OpenNext/Wrangler dry-run đạt. Supabase local cùng Playwright xác nhận bật/tắt chia sẻ, xem ảnh với lượt tìm đúng quyền, từ chối khách và người ngoài lượt tìm, hết hạn và thu hồi. Ca DB kiểm tra đổi ảnh, ẩn danh, chặn và ngưỡng nhóm. Ảnh QA ở `.local/qa/finder-avatar/`.
- **Phân trang M2c:** 92/92 DB/unit, Auth HTTP với ca API phân trang, typecheck, Next production build và OpenNext/Wrangler dry-run đạt. SQL đọc ba trang qua cả vùng và bán kính, với thời gian trùng đến mili giây và sân trùng tên. Chromium Pixel 7 và WebKit iPhone 13 giả lập tải thêm cho cả hai nguồn, quét lại khi con trỏ hết hạn và đổi bộ lọc khi trang cũ đang chờ. Gói Worker 11.964,50 KiB thô và 2.483,24 KiB gzip.
- **Ảnh và vận hành M6:** WSL loopback, Next production 16.4.5, Node 24.22.2 và Supabase local có Edge/Storage. Đọc năm loại ảnh qua web/Auth/Edge/Storage, năm lượt tại mỗi mức 1/5/10 đồng thời, tổng 400 phản hồi thành công. Ở mức 10, p95 của 50 mẫu mỗi loại là 57 ms avatar riêng, 45 ms gallery, 49 ms bìa nhỏ, 80 ms bìa lớn và 49 ms avatar Tìm bạn. Một ảnh bìa tổng hợp 591.250 byte mất 98 ms để tải lên và kích hoạt, trả về 590.284 byte. Đây là mẫu tải đầu cho media ở bản này. Chưa đo CPU Worker hay egress hosted. Runner dọn đạt ca kiểm tra cấu hình, sai đích, sai token, chạy thành công và chạy lặp. Navigation/Auth chạy lại đạt trên Chromium desktop, Pixel 7 và iPhone 13 giả lập.
- **Số liệu pilot M6:** 93/93 DB/unit đạt. Ca SQL xác nhận ranh giới tuần theo múi giờ sân, mẫu số suất đã xác nhận, hai bên thống nhất, chênh lệch, kèo hủy và tách QA/demo. Vai trò đọc chỉ truy cập kết quả tổng hợp. Migration đã áp dụng trong stack Supabase local và bộ QA ảnh chạy lại đạt.
- **Nâng cấp có dữ liệu M6:** Trên stack WSL riêng dừng schema ở `20261109000200_private_avatars.sql`, tạo một avatar qua Auth và Storage thật. Dry-run liệt kê đúng năm migration còn lại đến `20261109000700_pilot_attendance_metrics.sql`. Sau khi áp dụng, RPC và API avatar cũ giữ đúng mã đối tượng và SHA-256, xử lý gửi lại cùng mã thao tác và gỡ ảnh. Bộ QA ảnh mới chạy tiếp đạt rồi stack được dừng.
- **Preflight M6:** `pnpm check:pilot:web` kiểm tra phụ thuộc theo cờ dự kiến. View hàng chờ phải đọc được bằng login web và giữ quyền ngoài hai role Data API. Chữ ký RPC và quyền EXECUTE phải đúng. GET thử với publishable key phải nhận 401 và `private, no-store` từ từng Edge Function cần dùng. Bộ 95/95 DB/unit, typecheck, Next build và QA ảnh trên Supabase local đều đạt. QA chạy kiểm tra phụ thuộc với login PostgreSQL chỉ đọc, sau đó chạy các luồng có phiên và runner dọn.
- **Smoke có phiên M6:** `pnpm qa:staging:media` dùng ba phiên tổng hợp từ manifest và chỉ gửi GET tới app. Diễn tập Supabase local đạt đọc avatar/gallery của thành viên, đối chiếu SHA-256 ảnh bìa giữa host và người có suất, chặn người ngoài và khách, xác nhận kích thước PNG và header cache. 96/96 DB/unit và Next build đạt. Lượt chạy thật qua Cloudflare Access còn thuộc nghiệm thu staging.
- **Chuyển đổi xin suất M6:** 97/97 DB/unit, typecheck và Next build đạt. Ca SQL xác nhận ranh giới tuần, hạn 7 ngày, phiên bản lịch, xác nhận trùng và tách QA/demo. Migration áp dụng trên Supabase local, gọi báo cáo bằng role đọc số liệu và chạy lại bộ QA ảnh thành công.
- **Quay lại chơi M6:** 98/98 DB/unit, typecheck và Next build đạt. Ca SQL kiểm tra buổi đầu theo múi giờ sân, buổi trùng giờ, giới hạn 30 ngày, nhóm chưa đủ thời gian và loại QA/demo. Migration áp dụng trên Supabase local, gọi báo cáo bằng role đọc số liệu và chạy lại preflight cùng QA ảnh thành công.
- **Bìa công khai, nhóm và lấp suất (10/11):** 100/100 DB/unit, 1/1 Auth HTTP, Next production build và bộ Supabase local đạt. WebKit iPhone 13 giả lập kiểm tra duyệt bìa, quyền khách, Open Graph và thu hồi. Chromium Pixel 7 giả lập kiểm tra lời rủ → đội → tạo buổi → duyệt thành viên → đăng ký → xác nhận giao hữu. OpenNext 1.20.16 và Wrangler 4.156.0 dry-run đạt với cấu hình mẫu, gói Worker 12.059,36 KiB thô và 2.498,91 KiB gzip.
- **Đo lại ảnh (10/11):** WSL loopback, Next 16.4.5, Node 24.22.2, Supabase local với Edge và Storage. Sáu đường đọc, 5/25/50 mẫu mỗi loại ở mức 1/5/10 đồng thời, 480 phản hồi thành công. Ở mức 10, p95 là 59 ms bìa công khai (1.929 byte), 97 ms bìa riêng cùng kích thước và 132 ms bìa riêng 590.284 byte. Cùng lượt đo, p95 avatar riêng, gallery và avatar Tìm bạn lần lượt là 99, 84 và 116 ms. Bìa công khai có số đo local đầu tiên ở lượt này. Các số đo giữa hai lượt local được giữ riêng.
- **Hồ sơ và ảnh nhóm, phễu pilot (10/11):** 101/101 DB/unit, 1/1 Auth HTTP và typecheck đạt. Supabase local áp dụng đủ migration trên DB mới. Diễn tập tăng cấp bốn migration mới trên DB có ảnh và thành viên từ bản trước giữ dữ liệu cũ và quyền của role tác vụ nền. Chromium kiểm tra từ cấp quyền điều phối đến xin đồng ý, duyệt và thu hồi ảnh. Ca phễu kiểm tra receipt từ tìm kiếm, mở chi tiết, xin suất và giữ nguồn share qua đăng nhập. OpenNext 1.20.16 và Wrangler 4.156.0 dry-run đạt, gói Worker 12.027,56 KiB thô và 2.484,49 KiB gzip với 87 static asset.
- **Tải và dọn ảnh (10/11):** WSL loopback với Next 16.4.5, Node 24.22.2 và Supabase local. Bảy đường đọc, 5/25/50 mẫu mỗi loại tại 1/5/10 đồng thời, 560 phản hồi thành công. Ảnh nhóm 1.320 byte đạt p95 22/45/75 ms. Ở mức 10, bìa công khai đạt 56 ms và bìa riêng 590.284 byte đạt 185 ms. Kiểm tra dọn sau thu hồi và xóa tài khoản, chạy lặp và dừng stack local đạt.
- **Đo lab trước/sau:** Windows, Next.js 16.4.5, Node 24.22.2, Chromium 158.0.8127.18, bảy lượt mỗi bản/cấu hình, cùng lockfile, cache tắt, server loopback và dữ liệu mẫu. Baseline `dba8c91`. Cấu hình mobile dùng Pixel 7 giả lập, 90 ms RTT, 1,6 Mbps xuống, 0,75 Mbps lên, CPU 4× chậm hơn. Số dưới đây là p75 của mẫu lab.
  - Desktop. LCP 76 → 76 ms. CLS 0,005 → 0,001. Bấm logo ở Cài đặt đến tiêu đề Khám phá 70,7 → 91,7 ms.
  - Mobile giới hạn mạng. LCP 1.028 → 764 ms. CLS 0 → 0,001. Điều hướng 932,5 → 934 ms.
  - JS giải nén được tải ở Khám phá 615,62 → 624,91 KiB. Cả hai bản giữ danh sách không tải canvas. Lượt lỗi trước khi tách hàng mobile có CLS khoảng 0,256.

## Thứ tự phát hành thử kín

Ngày 10/11, ref GitHub `staging` vẫn ở `dba8c91`. GET khách chuyển đến Cloudflare Access. Bản nâng cấp cần 16 migration so với baseline Git, theo thứ tự bên dưới. Dry-run trên Supabase local là bằng chứng kỹ thuật riêng. Phát hành hosted cần phê duyệt dự án và phiên Access để chạy nghiệm thu.

1. Xác nhận project đích và phiên bản đang chạy, quyền Cloudflare Access, ngân sách Worker/Hyperdrive và egress. Đối chiếu thứ tự migration từ `20261109000100_discovery_waitlist.sql` đến `20261110000700_group_photos.sql` với dry-run của đúng project. Kiểm tra grant của view hàng chờ, các RPC media/nhóm và schema số liệu pilot.
2. Sau khi duyệt, áp dụng migration bổ sung rồi chạy lại ca đọc bằng vai trò discovery. Build Worker với flag tắt trước. Kiểm tra khách qua Access, OTP, khám phá sân/kèo và Back. Sau khi xác nhận view đúng mới bật `DISCOVERY_WAITLIST_ENABLED`.
3. Kiểm tra thực tế hàng chờ đơn/cặp, đổi lịch, chia sẻ và quay về từ OTP. Dùng ca hosted đã được phép trong ngân sách. Khi rollback, tắt flag và chuyển Worker về bản trước. View/index bổ sung có thể cùng tồn tại với Worker cũ.
4. Triển khai Edge Function và runner dọn theo thứ tự trong [runbook ảnh](media-rollout.md). Giữ cờ ảnh tắt trong lượt smoke đầu. Chạy `pnpm check:pilot:web` với cấu hình dự kiến rồi nghiệm thu dọn, đọc chéo tài khoản, điều kiện Finder và quyền kiểm duyệt trước khi bật từng cờ. Sau khi bật cờ ảnh trên bản thử kín, chạy [smoke test có phiên](../testing.md#smoke-test-ảnh-trên-staging). Khi quay lui bản web, tiếp tục dọn dữ liệu media đã ghi.
5. Ghi riêng phiên bản, ca và hạn chế của emulation, thiết bị thật và browser tích hợp. Mở pilot theo một hoặc hai môn có cụm sân và host thật. Sau cổng nghiệm thu core, xác nhận nhu cầu rồi bật `SPORTMAP_GROUPS_ENABLED` cùng cờ quốc gia `sport_groups_enabled`. Thử chủ nhóm, thành viên, chủ đội nhận lời và người ngoài. Mở ảnh nhóm riêng theo [runbook ảnh](media-rollout.md#ảnh-nhóm-clb-và-đội).
6. Khi có sự đồng ý tham gia đo, đưa tài khoản pilot thật vào `sportmap.pilot_player_enrolment`, đối chiếu kèo thật, bật `pilot_journeys_enabled` cho quốc gia pilot rồi cấu hình bí mật `SPORTMAP_PILOT_JOURNEY_KEY` trên Worker. Xác nhận job hiện có gọi `public.sportmap_process_due_jobs()` để giữ giới hạn lưu 120 ngày. Khi dừng đo, tắt cờ quốc gia và bỏ key. Xóa bản ghi ghi danh khi một người rút để dọn mẫu liên quan.

## Kiểm chứng sản phẩm sau pilot

Migration `20261109000700_pilot_attendance_metrics.sql` cung cấp phép đếm theo tuần và múi giờ sân. Chỉ đếm một suất `confirmed` trong kèo đã hoàn thành thuộc nhóm `real` khi cả host và người chơi đánh dấu có mặt. Người chơi demo hoặc có marker QA bị loại. Kèo chưa phân loại, QA và demo nằm ở các cột riêng. Kèo bị hủy và suất vắng hai chiều hoặc chưa thống nhất có mẫu số riêng.

Sau khi đối chiếu manifest và kèo thực tế của pilot, operator ghi nhóm `real`, `demo` hoặc `qa` vào `sportmap.pilot_game_classification` theo ID kèo. Các bản ghi cũ bắt đầu ở trạng thái chưa phân loại. Nhóm `real` cần xác minh trực tiếp và không suy từ tiêu đề, ID hay thiếu marker. Cấp role `sportmap_pilot_metrics_reader` cho tài khoản báo cáo riêng đã được duyệt. Role chỉ chạy phép tổng hợp trong schema riêng. Ví dụ đọc bốn tuần từ một thứ Hai ISO:

```sql
select * from sportmap_metrics.weekly_attendance('VN', date '2026-11-02', 4);
```

Số liệu phản ánh dữ liệu điểm danh còn lưu tại lúc chạy. Đổi hoặc xóa bản ghi ảnh hưởng lần tổng hợp sau. Chỉ số tham gia đếm suất người chơi, tách khỏi số kèo đã tổ chức.

Migration `20261109000800_pilot_slot_conversion.sql` dùng sự kiện hiện có để đo bước **xin suất → xác nhận trong 7 ngày**. Mỗi yêu cầu vào tuần phát sinh theo múi giờ sân. Tỷ lệ là `confirmed_within_seven_days / observed_for_seven_days`, chỉ tính khi mẫu số lớn hơn 0. Cột `requested` còn gồm yêu cầu chưa đủ 7 ngày quan sát. Xác nhận phải đến sau yêu cầu của cùng người, kèo và phiên bản lịch. Mỗi yêu cầu chỉ tính một lần dù có nhiều sự kiện xác nhận.

```sql
select * from sportmap_metrics.weekly_slot_conversion('VN', date '2026-11-02', 4);
```

Phạm vi là kèo `real` và tài khoản có dữ liệu sự kiện còn lưu. Loại QA và demo ở cả người xin lẫn chủ kèo. Luồng vào hàng chờ hoặc nhận cặp chỉ có xác nhận mà thiếu `SlotRequested` nằm ngoài mẫu số. Kèo hủy sau khi đã xác nhận vẫn phản ánh chuyển đổi đã xảy ra. Vùng từng tắt ghi sự kiện Hộp thư có thể thiếu dữ liệu. So sánh theo thời kỳ có cùng độ bao phủ.

Migration `20261109000900_pilot_return_to_play.sql` đo **quay lại chơi trong 30 ngày**. Mỗi người vào đúng một nhóm tuần theo buổi có mặt đầu tiên còn ghi nhận trong quốc gia. Cả hai buổi phải là kèo thật đã hoàn thành, suất confirmed và hai bên xác nhận có mặt. Hai kèo cùng giờ chỉ tính một lần xuất hiện. Tỷ lệ là `returned_within_thirty_days / observed_for_thirty_days` khi mẫu số lớn hơn 0. `first_time_players` gồm cả người chưa đủ 30 ngày theo dõi. Lịch sử chưa phân loại hoặc đã bị xóa có thể làm thay đổi nhóm tuần ở lần đọc sau.

```sql
select * from sportmap_metrics.weekly_return_to_play('VN', date '2026-11-02', 4);
```

Migration `20261110000300_pilot_fill_time.sql` đo thời gian từ lúc mở kèo đến khi đủ số suất có người xác nhận. Cờ quốc gia `pilot_fill_time_enabled` mặc định tắt. Chỉ lấy kèo mở từ lúc bật, sân công cộng, loại `real` và đủ người xác nhận ở phiên bản lịch gốc. Lời mời đang giữ suất, hồ sơ demo và tài khoản QA không lấp mẫu. Báo cáo trả số kèo được theo dõi, số kèo đã đầy và trung vị tính theo phút của các kèo đã đầy. Kèo đổi lịch trước khi đầy vẫn nằm trong số theo dõi.

```sql
select * from sportmap_metrics.weekly_fill_time('VN', date '2026-11-02', 4);
```

Migration `20261110000400_pilot_connections.sql` đo theo tuần lời mời mới giữa hai tài khoản cùng quốc gia đã ghi danh. Tỷ lệ chấp nhận dùng cửa sổ bảy ngày. Chơi cùng trong 30 ngày cần hai người có suất confirmed và điểm danh hai chiều trong cùng kèo thật, cùng môn, sau khi kết nối. Hai người phải là người tham gia của kèo để có bằng chứng điểm danh cho cả hai.

Migration `20261110000500_pilot_game_journeys.sql` đo lượt tìm trang đầu đã đăng nhập, có kết quả kèo thật, mở chi tiết từ kết quả và xin suất cá nhân. Chứng từ tìm gắn với kèo được trả và hết hiệu lực trong DB sau 30 phút. Link chia sẻ chỉ mang nhãn chung `from=share`. Lượt share dedup theo người và kèo, chỉ ghi sau xác thực. Tham dự từ share cần yêu cầu cùng phiên bản lịch, suất confirmed, kèo hoàn thành và điểm danh hai chiều. Khách, lượt prefetch, tìm sân, kết quả trang sau, đăng ký cặp và lượt mở không có dấu nguồn nằm ngoài phạm vi phép đo.

```sql
select * from sportmap_metrics.weekly_connections('VN', date '2026-11-02', 4);
select * from sportmap_metrics.weekly_game_journeys('VN', date '2026-11-02', 4);
```

Các chỉ số chỉ xuất số tổng hợp. Phễu ghi danh có thể thiếu mẫu do lỗi mạng, lượt mở ngoài app hoặc thu hồi ghi danh. Phần nghiệm thu còn lại gồm staging có phiên Access, thiết bị thật và trình duyệt Zalo/Facebook, số liệu INP/CPU/egress hosted và kết quả pilot có kèo, người chơi thật.
