# Điều kiện triển khai ảnh SportMap

Trạng thái M4 ngày 09/11/2026. Chủ tài khoản quản lý avatar và bộ ảnh riêng tư trong Hồ sơ thể thao. Chủ kèo có thể đặt một ảnh bìa dành cho người đã xác nhận suất. Avatar chỉ xuất hiện trong Tìm bạn sau khi chủ ảnh đồng ý cho phiên bản đó. Ảnh nhóm và công khai bìa cần cổng quyền riêng.

## Avatar riêng tư

- Trình duyệt chuẩn bị ảnh JPG, PNG hoặc WebP tối đa 8 MB, cắt vuông theo tâm và cho xem trước. API chỉ nhận PNG 256×256 tối đa 300 KiB. Processor kiểm tra cấu trúc PNG, CRC và giới hạn dữ liệu giải nén rồi mã hóa lại raster. Không lưu file gốc, EXIF hoặc GPS.
- Next gọi processor bằng JWT của phiên và publishable key. Edge Function xác thực JWT qua Auth rồi mới gọi RPC giới hạn cho service role. Bucket `sportmap-avatars` là private và có policy restrictive chặn truy cập trực tiếp của `anon` và `authenticated`. Trình duyệt nhận bytes từ API cùng origin với `private, no-store`. Kiểm tra lại quyền đọc sau khi tải bytes từ Storage. Không phát hành URL ký. [Supabase Storage](https://supabase.com/docs/guides/storage/serving/downloads).
- Mỗi vị trí có tối đa một ảnh active. Mỗi chủ tài khoản có tối đa một phiên pending cho toàn bộ ảnh hồ sơ. Retry dùng mã thao tác và digest. Ảnh cũ vẫn đọc được cho đến khi ảnh mới đã lưu và được kích hoạt. Gỡ ảnh thu hồi lượt đọc mới và hủy phiên pending của vị trí đó. Khi xóa tài khoản, FK bỏ liên kết chủ nhưng giữ ID đối tượng để dọn. Ảnh đã hiển thị trong tab hoặc được người dùng lưu trước khi gỡ vẫn có thể còn trên thiết bị đó.
- Processor chỉ xóa object quá hạn trong lô tối đa 20. Chỉ xác nhận dọn metadata sau khi Storage trả thành công. Phiên ghi hết hạn sau hai phút. Bản ghi chưa dọn giữ ít nhất 20 phút để bảo vệ lượt ghi đang bay và giữ hạn mức sáu lượt chuẩn bị trong 20 phút.

### Thứ tự phát hành avatar

1. Xác nhận đúng dự án và Storage. Chạy dry-run rồi áp dụng migration `20261109000200_private_avatars.sql` sau khi được duyệt. Migration tạo bucket và policy riêng, không nới quyền cho các bucket khác.
2. Triển khai riêng function `sportmap-avatar` theo `supabase/config.toml`. Mỗi lượt đọc/ghi tự xác thực JWT trong handler. Cấp `SPORTMAP_AVATAR_CLEANUP_TOKEN` là chuỗi hex ngẫu nhiên 64 ký tự từ kho bí mật. Chỉ Edge Function giữ khóa service. [Cấu hình Edge Functions](https://supabase.com/docs/guides/functions/auth-headers).
3. Cấu hình [tác vụ dọn ảnh](#tác-vụ-dọn-ảnh) chạy mỗi năm phút. Nghiệm thu lịch hosted trước khi mở UI.
4. Kiểm tra hai phiên trên staging theo quy trình đã duyệt rồi bật `SPORTMAP_AVATAR_ENABLED=true` ở web. Khi rollback, tắt cờ web và giữ processor cùng tác vụ dọn. Việc phát hành công khai ảnh là một quyết định riêng.

### Tác vụ dọn ảnh

- Đặt `SPORTMAP_MEDIA_SUPABASE_URL` là origin HTTPS của dự án đã duyệt, `SPORTMAP_MEDIA_PROJECT_REF` là ref của cùng dự án và `SPORTMAP_MEDIA_PUBLISHABLE_KEY` là publishable key. Nạp `SPORTMAP_AVATAR_CLEANUP_TOKEN` từ kho bí mật của scheduler. Token phải trùng với Edge Function. [Edge Function secrets](https://supabase.com/docs/guides/functions/secrets).
- Chạy `node scripts/cleanup-media.mjs` để kiểm tra cấu hình. Sau khi duyệt lịch, chạy `node scripts/cleanup-media.mjs --apply` mỗi năm phút. Runner chỉ gửi đến origin đã đối chiếu, chờ tối đa 30 giây và báo lỗi nếu nhận mã khác 204. Khi thử local, thêm `--local` và dùng origin loopback có cổng riêng. Log chỉ ghi kết quả và mã HTTP.
- Với Cloudflare Worker, đặt cron `*/5 * * * *` trong cấu hình staging, đặt `SPORTMAP_MEDIA_CLEANUP_ENABLED=true` và `SPORTMAP_MEDIA_PROJECT_REF` cho đúng Supabase. Truyền token riêng qua Worker secret `SPORTMAP_AVATAR_CLEANUP_TOKEN`. Cron kiểm tra project, chỉ gọi Edge Function dọn ảnh và báo lỗi khi nhận mã khác 204. Cấu hình mặc định trong Git không có cron. Xác nhận một lượt chạy thành công trước khi bật giao diện ảnh.
- Giữ lịch chạy khi tắt cờ web/Edge của gallery, bìa hoặc Finder. Lỗi tạm thời được thử lại ở lượt sau. Kiểm tra số ảnh đến hạn bằng quyền operator với `select count(*) from sportmap.avatar_uploads a where sportmap.avatar_due(a)`. Nếu backlog kéo dài, kiểm tra trạng thái Edge/Storage và tiến độ scheduler trước khi mở rộng pilot.

### Cho phép xem avatar trong Tìm bạn

- Chủ ảnh bật hoặc tắt quyền cho ảnh đang dùng. Ảnh mới mặc định riêng tư. Chuyển hồ sơ sang Tàng hình hoặc Ẩn danh theo vùng tự thu hồi đồng ý. Khi hiện hồ sơ trở lại, chủ ảnh cần bật lại quyền.
- Mỗi lần đọc cần kết quả tìm theo tên còn hạn cho đúng người xem và môn, hồ sơ đích vẫn cho phép hiển thị, nhóm vẫn đạt ngưỡng sau bộ lọc và không có chặn giữa hai người. Lượt tìm hợp lệ tối đa 20 giây. Thẻ ẩn danh giữ đúng hai trường mã mời và cờ ẩn danh. Chỉ thẻ được phép có chỉ báo ảnh, không có mã đối tượng Storage.
- API trả ảnh `private, no-store` và kiểm tra lại quyền sau khi tải ảnh từ Storage. Hết hạn hoặc thu hồi làm thất bại lượt đọc tiếp theo. Bộ ảnh thể thao tiếp tục chỉ cho chủ tài khoản xem.
- Sau khi duyệt, áp dụng `20261109000600_finder_avatar_consent.sql` và triển khai `sportmap-finder-avatar`. `SPORTMAP_FINDER_AVATAR_ENABLED` mặc định tắt trên web và Edge. Nghiệm thu ngưỡng nhóm, TTL, đổi quyền và chặn trước khi bật. Cần bật cả avatar riêng tư để chủ ảnh quản lý quyền.

Trước mỗi lần bật cờ ảnh, chạy `pnpm check:pilot:web` với login chỉ đọc và các cờ dự kiến. Lệnh kiểm tra chữ ký và quyền của RPC, sau đó xác nhận Edge Function từ chối GET của khách. Sau khi cờ ảnh đã bật trên bản thử kín, chạy `pnpm qa:staging:media` với các phiên thử có sẵn. Nghiệm thu tác vụ dọn riêng. [Cấu hình preflight](../../deploy/cloudflare/README.md) · [Smoke test ảnh](../testing.md#smoke-test-ảnh-trên-staging).

## Bộ ảnh thể thao riêng tư

- Ba vị trí tùy chọn trong Hồ sơ có luồng cắt vuông, xem trước, thay và gỡ riêng. Ảnh dùng cùng chuẩn PNG 256×256 và hạn mức với avatar. Gallery chỉ đọc ảnh của phiên hiện tại. URL API chứa số vị trí, không có mã tài khoản hay mã Storage.
- Sau khi duyệt, áp dụng migration `20261109000300_private_profile_gallery.sql`. Dữ liệu avatar hiện có thuộc vị trí 0 và các RPC cũ giữ hợp đồng cũ. Triển khai Edge Function `sportmap-profile-gallery` và cập nhật `sportmap-avatar` từ cùng bản nguồn. Hai function dùng chung bộ xử lý trong `_shared`. [Cấu trúc Supabase Edge Functions](https://supabase.com/docs/guides/functions/development-environment#recommended-project-structure).
- Nghiệm thu dọn ảnh với tác vụ avatar hiện có, kiểm tra hai tài khoản trên staging rồi bật `SPORTMAP_GALLERY_ENABLED=true` ở cả Edge Runtime và web. Khi rollback, tắt cờ ở cả hai nơi, giữ migration và tác vụ dọn. Gallery không phát hành quyền chia sẻ.

## Ảnh bìa kèo cho người đã xác nhận suất

- Host mở Quản lý ảnh bìa từ chi tiết kèo sau khi đăng. Host có thể lưu, thay và gỡ một ảnh. Mỗi lần lưu yêu cầu xác nhận quyền sử dụng và cam kết ảnh không có người nhận diện được hoặc thông tin riêng tư. Khung 16:9 cố định dùng ảnh PNG 512×288 tối đa 600 KiB.
- API cấp ảnh cho host và người có suất `confirmed` của kèo mở, sắp diễn ra, tại sân công cộng. Chặn giữa host và người xem hoặc chuyển suất sang chờ xác nhận lại thu hồi quyền đọc. Hủy, đóng, xóa kèo hoặc mất host đưa ảnh vào hàng dọn. Ảnh kèo đã bắt đầu hơn một ngày cũng vào hàng dọn nếu kèo chưa đóng.
- API kiểm tra quyền sau khi đọc object và trả `private, no-store`. Khám phá hiển thị biểu tượng theo môn. Link chia sẻ dùng poster SportMap. URL Storage giữ riêng và không có thông tin chủ kèo trong phản hồi.
- Sau khi duyệt, áp dụng migration `20261109000400_private_game_covers.sql`, cập nhật các Edge Function dùng chung và triển khai `sportmap-game-cover`. Kiểm tra dọn ảnh bằng tác vụ avatar hiện có. Cờ `SPORTMAP_GAME_COVER_ENABLED` mặc định tắt ở cả Edge Runtime và web. Tắt cả hai cờ khi rollback và giữ tác vụ dọn.

## Báo cáo và gỡ ảnh bìa

- Người đang có quyền xem ảnh có thể báo cáo đúng phiên bản đang hiển thị. Lý do riêng gồm quyền sử dụng ảnh, người xuất hiện và nội dung nhạy cảm hoặc liên quan đến trẻ em. Dùng cùng hạn mức báo cáo trong ngày. Chủ ảnh có thể gỡ trực tiếp ở trang quản lý.
- Mỗi báo cáo giữ mã phiên bản ngẫu nhiên độc lập với khóa Storage. Kiểm duyệt viên được cấp quyền theo quốc gia chỉ đọc bytes của phiên bản còn hiệu lực qua mục báo cáo đang chờ. Gỡ ảnh và kết luận báo cáo trong cùng giao dịch. Khi host đã thay ảnh, xử lý mục cũ chỉ kết luận báo cáo. Gỡ ảnh, đóng báo cáo hoặc xóa tài khoản thu hồi lượt đọc mới. Hàng kiểm duyệt giữ lý do và trạng thái, không sao chép file ảnh.
- Ưu tiên mục nhạy cảm hoặc có trẻ em trong quy trình thử kín. Chỉ kiểm duyệt viên có phân công mở ảnh trong hàng đợi. Dùng nút gỡ và chuyển vụ việc qua kênh xử lý nội bộ được phân công. Ảnh nhóm cần quyền đồng ý riêng theo từng người xuất hiện và cơ chế rút lại. Vai trò host không cấp quyền thay mặt nhóm hay đội.
- Áp dụng cả migration `20261109000500_game_cover_reports.sql` trước khi triển khai bản web/Edge có chức năng báo cáo. Nghiệm thu bằng tài khoản chủ kèo, người chơi và kiểm duyệt viên trước khi bật cờ ảnh bìa trên staging.

## Công khai bìa đã duyệt

- Chủ kèo gửi đúng phiên bản ảnh bìa đang dùng. Kiểm duyệt viên cùng quốc gia xem ảnh và quyết định. Chỉ dùng ảnh sân hoặc dụng cụ, tránh người nhận diện được, thông tin liên hệ và thông tin riêng tư. Chủ kèo không tự duyệt ảnh của mình.
- Khách xem bìa đã duyệt trên chi tiết kèo còn mở ở sân công cộng. Bản xem trước chia sẻ dùng URL của phiên bản đã duyệt. Người đã đăng nhập có thể báo cáo ảnh công khai. URL cũ dừng cấp ảnh khi rút quyền, thay, gỡ hoặc hủy kèo. Bản xem trước đã được nền tảng chia sẻ lưu có thể tồn tại tới khi nền tảng cập nhật.
- Áp dụng migration `20261110000100_public_cover_review.sql` và triển khai Edge Function `sportmap-game-cover` cùng mã dùng chung trước khi thử. Cần bật `SPORTMAP_GAME_COVER_ENABLED` và `SPORTMAP_PUBLIC_GAME_COVER_ENABLED` ở web và Edge Runtime, cùng `public_game_covers_enabled` cho quốc gia thử. Cờ đều mặc định tắt. Khi thu hồi rollout, tắt cờ quốc gia trước rồi tắt cờ web và Edge. Giữ bucket riêng.

## Ảnh nhóm, CLB và đội

- Chủ nhóm tải một ảnh 512×288. Mỗi ảnh có một danh sách thành viên nhận diện được do người tải khai. Người tải xác nhận quyền sử dụng, khai đủ người xuất hiện và chỉ gửi ảnh người trưởng thành. Người được chọn xem bản riêng và đồng ý trên đúng phiên bản. Hệ thống không gắn thẻ tự động, nhận diện khuôn mặt hay thu dữ liệu sinh trắc học.
- Kiểm duyệt viên đúng quốc gia chỉ nhận mục chờ duyệt khi đủ quyền đồng ý. Sau khi duyệt, chỉ thành viên đã được duyệt mới đọc được, với kiểm tra chặn. Một người được chọn có thể từ chối hoặc rút đồng ý và thu hồi cả phiên bản. Rời nhóm, hạ quyền hiển thị hồ sơ hoặc xóa hồ sơ cũng thu hồi ảnh liên quan. Ảnh nhóm không xuất hiện trong Khám phá hay metadata chia sẻ.
- Thành viên có quyền xem có thể báo cáo đúng phiên bản. Báo cáo nhạy cảm tạm ẩn ảnh khỏi thành viên trong khi kiểm duyệt. Kiểm duyệt viên có thể gỡ hoặc đóng báo cáo. Mục có trẻ em, nội dung nhạy cảm, thông tin riêng tư hoặc quyền sử dụng không rõ cần được gỡ trong lượt duyệt.
- Áp dụng migration `20261110000600_group_profiles.sql` và `20261110000700_group_photos.sql` sau các migration trước. Triển khai `sportmap-group-photo` cùng mã processor chung. Cần cờ web `SPORTMAP_GROUPS_ENABLED`, cờ web và Edge `SPORTMAP_GROUP_PHOTOS_ENABLED`, và cờ DB quốc gia `sport_groups_enabled` cùng `group_photos_enabled`. Khi rollback, tắt cờ DB ảnh trước để thu hồi lượt đọc, tắt cờ web và Edge, tiếp tục job dọn ảnh. Job nghiệp vụ chuyển ảnh chờ quá 7 ngày vào hàng dọn Storage.

### Kiểm thử ảnh local

Chạy `pnpm --filter @sportmap/web test` cho các ca PNG và RPC trong PGlite. Để kiểm thử qua Storage và Edge Runtime, dùng bản sao local với `project_id` riêng, API/DB ở `127.0.0.1:57321`/`127.0.0.1:57322` và cổng web `3510` còn trống. Bật Storage và Edge Runtime, áp dụng migrations, bật `SPORTMAP_GALLERY_ENABLED=true`, `SPORTMAP_GAME_COVER_ENABLED=true`, `SPORTMAP_PUBLIC_GAME_COVER_ENABLED=true`, `SPORTMAP_FINDER_AVATAR_ENABLED=true` và `SPORTMAP_GROUP_PHOTOS_ENABLED=true` trong Edge Runtime. Đặt cùng một `SPORTMAP_AVATAR_CLEANUP_TOKEN` thử nghiệm cho Edge Function và tiến trình QA.

Chạy `pnpm build` và cài hai trình duyệt Chromium, WebKit của Playwright. Ghi kết quả `supabase status -o env` vào một tệp local ngoài Git. Chạy `node apps/web/tests/qa/avatar-local.mjs <tệp-env-local>` từ thư mục gốc. Bài QA tạo tài khoản thử và gọi Storage/Edge qua API local. Dừng stack thử nghiệm khi hoàn tất.

Thêm `SPORTMAP_MEDIA_LOAD=1` vào tiến trình QA để đo thời gian đọc đến hết body ở 1, 5 và 10 request đồng thời. Mỗi mức chạy năm lượt. Bài đo thử thêm ảnh bìa tổng hợp gần giới hạn 600 KiB, chỉ trên loopback. Kết quả không đo CPU Worker, egress hay quota hosted.

## Vòng đời mục tiêu cho các loại ảnh tiếp theo

1. Tạo phiên upload có idempotency key, mục đích, owner, giới hạn kích thước và thời hạn. Key lưu trữ do server sinh. Ảnh chờ xử lý đi vào bucket riêng, với hạn xóa cho upload dở.
2. Bộ xử lý tin cậy xác minh bytes, giải mã với giới hạn pixel/bộ nhớ, đổi orientation, bỏ metadata và mã hóa lại biến thể đã chuẩn hóa. Chỉ chấp nhận loại đã có decoder được thử. Từ chối SVG, ảnh động hoặc tệp không khớp định dạng. Xóa bản upload thô sau xử lý.
3. Lưu owner, mục đích, kích thước, MIME chuẩn, object key, trạng thái và visibility. Chỉ chuyển active sau khi biến thể đã ghi đủ. Thay ảnh chuyển bản cũ vào hàng dọn trong cùng giao dịch cập nhật metadata. Lần chạy lặp không tạo thêm ảnh hoặc bỏ mất bản đang dùng.
4. Kiểm tra quyền đọc ở server/DB trên mọi lượt cấp URL. Giữ bucket riêng và tách key đối tượng khỏi định danh hồ sơ công khai. Dùng đường dẫn ảnh với TTL hữu hạn và cache đúng quyền. Cần đo hành vi thu hồi URL cũ trước khi xác định thời hạn chính thức.
5. Ẩn ảnh ngay khi owner xóa ảnh, ẩn hồ sơ hoặc xóa tài khoản. Job retry idempotent dọn bản thô, variant mồ côi và ảnh đã gỡ. Ghi mã lỗi/lượt dọn, giữ nguyên quyền riêng tư của người dùng trong logs.

## Ai xem được

- **Avatar và gallery.** Chủ tài khoản quản lý ảnh. Chia sẻ avatar giới hạn ở kết quả Tìm bạn theo hồ sơ còn quyền và cần đồng ý cho từng ảnh. Các kết quả tìm bạn ẩn danh không có trường ảnh, ID ảnh hoặc placeholder riêng từng người. Gallery riêng tư.
- **Bìa kèo.** Host quản lý trong phạm vi kèo được phép. Ảnh công khai cần một quyết định riêng, kể cả khi kèo đang công khai. Khi chia sẻ, ưu tiên poster thương hiệu cho ảnh nhóm hoặc ảnh chưa có quyền công khai. Kèo bị ẩn/gỡ thu hồi quyền cấp URL.
- **Ảnh nhóm.** Phiên bản, sự đồng ý và quyền xem của thành viên có vòng đời riêng với lịch và suất. Chỉ ảnh bìa kèo qua luồng duyệt công khai mới dùng được trong metadata chia sẻ.
- **Storage.** App web tiếp tục dùng publishable key. Upload trực tiếp phải vào vùng chờ. Chỉ bộ xử lý đáng tin cậy được ghi biến thể active. Cần kiểm thử thử bỏ qua UI và tự PUT object có key hợp lệ nhưng bytes chưa được xác minh.

Trần hiện tại là một avatar, ba ảnh gallery và một bìa cho mỗi kèo. Kích thước thử kín của bìa là 512×288 để giữ ngân sách xử lý và truyền tải. Quy trình báo cáo cần xử lý riêng ảnh nhạy cảm hoặc ảnh có người chưa thành niên. Media chỉ xử lý định dạng và kích thước, không thu dữ liệu sinh trắc học hay tự gắn thẻ người trong ảnh.

## Cổng nghiệm thu

- Bật Storage trong stack local riêng và xác nhận phiên Auth, vai trò đọc, ghi, xử lý và dọn. Thử upload giả MIME, ảnh hỏng, quá dung lượng hoặc số pixel, EXIF/GPS, nội dung động và retry song song. Xác nhận ảnh trả về là bản mã hóa mới.
- Thử owner, người không liên quan, hồ sơ công khai, ẩn danh, tàng hình, kết nối, block, thu hồi và xóa tài khoản. Kiểm tra cả API, object URL, cache và metadata Open Graph. Chạy trước/sau khi một URL đã được cấp.
- Đo kích thước ảnh, thời gian xử lý, p95 kích thước phản hồi, Worker CPU, Storage egress và cleanup backlog theo điều kiện pilot. Ưu tiên avatar kích thước nhỏ trước gallery/bìa. Nếu pipeline chưa phù hợp ngân sách, giữ ảnh ở sau cờ rollout.
- Phát hành theo thứ tự môi trường Storage, migration, xử lý nền, rồi mới bật UI. Khi rollback, tắt lượt upload mới và tiếp tục dọn các phiên đã tạo. Mỗi bước cần kiểm tra staging sau phê duyệt dự án.
