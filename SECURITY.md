# Bảo mật và quyền riêng tư SportMap

Mọi thay đổi liên quan đến tài khoản, dữ liệu cá nhân, vị trí, chat, phương tiện và tìm kiếm phải thỏa mãn đầy đủ các bất biến bảo mật trong tài liệu này.

## 1. Nguyên tắc nền tảng, HTTP Headers và CSP

- **Tách bí mật phía máy chủ:** kết nối Drizzle/PostgreSQL chỉ được import từ mã máy chủ (`server-only`). `DATABASE_URL`, mật khẩu job runner và các khóa bí mật nằm ngoài Git; chỉ dùng tiền tố `NEXT_PUBLIC_` cho cấu hình được phép công khai. Web không bao giờ dùng khóa `service_role` hay quyền DB admin.
- **Security Headers:** Next.js tắt `X-Powered-By`, chặn nhúng trang (`frame-ancestors`), chặn MIME sniffing, giới hạn `Referrer-Policy` khi sang origin khác và tắt mặc định quyền camera/microphone. Quyền geolocation chỉ được phép trên cùng origin khi người dùng chủ động cấp.
- **CSP theo môi trường:** môi trường dev dùng chính sách CSP nền; môi trường production (`SPORTMAP_PILOT=true`) cấp nonce riêng cho từng request đối với script Next, giới hạn nguồn kết nối/ảnh/worker và chặn nhúng (giữ CSS nội tuyến phục vụ bố cục React và MapLibre). Môi trường ngoài local phục vụ qua HTTPS.
- **Kiểm tra Origin và Rate Limit:** Server Actions đối chiếu `Origin` với `APP_ORIGIN`. Gateway Cloudflare Worker áp các binding giới hạn tần suất riêng cho tìm kiếm và xác thực/OTP theo nguyên tắc **fail-closed** (thiếu hoặc lỗi binding trả lỗi cấu hình/dịch vụ `429`/`503`, không bỏ qua để request đi tiếp).
- **Cô lập cache và bộ nhớ theo request:** dữ liệu riêng tư theo phiên luôn trả `Cache-Control: private, no-store` và không dùng cache chéo tài khoản. `React.cache()` chỉ memo trong phạm vi một request máy chủ; cache gợi ý chỉ chứa dữ liệu công khai có giới hạn kích thước, TTL, abort và stale guard. Khi đăng xuất hoặc đổi tài khoản, xóa sạch bộ nhớ lịch sử/trạng thái trang phía client.

## 2. Vị trí thiết bị (GPS), Tìm kiếm công khai và Bản đồ

- **GPS chính xác chỉ tồn tại tạm trong client:** trình duyệt kiểm tra trạng thái quyền trước khi định vị, hủy callback đến trễ và xóa ngay tọa độ hiển thị khi quyền bị thu hồi; không dùng `watchPosition`. Tọa độ GPS chi tiết chỉ để chủ thiết bị tự xem marker và vòng sai số của mình; không gửi lên API, không lưu vào hồ sơ, URL, cookie/storage, log, analytics hay route snapshot và không chia sẻ cho bất kỳ ai.
- **Làm thô chủ động qua “Tìm quanh đây”:** chỉ hành động rõ ràng **Tìm quanh đây** mới làm thô tọa độ về bước `0.01°` và chỉ gửi truy vấn khi người dùng bấm Áp dụng. Quyền vị trí thiết bị không quyết định quyền hiển thị hồ sơ.
- **Tách dữ liệu tìm kiếm khỏi dữ liệu cá nhân:** điểm tìm kiếm tạm, vùng chơi bền vững của hồ sơ và tọa độ sân công cộng là ba loại dữ liệu riêng biệt. URL và lịch sử trình duyệt chỉ giữ điều kiện tìm công khai (từ khóa, `region ID + version` hoặc tâm tìm đã chủ động áp dụng), tuyệt đối không chứa `play_cell` của hồ sơ, kết quả tìm bạn, grant hay GPS chi tiết.
- **API Khám phá công khai:**
  - Schema `sportmap` không xuất qua Supabase Data API. Vai trò đọc web (`sportmap_web_read`) chỉ có quyền `SELECT` tối thiểu kèm RLS loại trừ kèo nháp, kèo đã qua giờ và sân riêng.
  - Quét quanh ghim gửi tọa độ tâm trong thân `POST` (không đưa vào URL hoặc log lỗi); phản hồi chỉ trả sân công cộng và kèo mở hợp lệ, không trả ID tài khoản hay vị trí người chơi.
  - Kiểm tra chặt cấu trúc, kích thước body, phạm vi vùng quét, khung giờ và giới hạn số kết quả. Chế độ polygon vùng hành chính và chế độ bán kính là hai chế độ độc lập, không giao ngầm.
  - Con trỏ phân trang keyset gửi qua thân `POST`, hết hạn sau 10 phút, mang khóa sắp xếp công khai và dấu vân tay điều kiện quét; máy chủ kiểm tra lại toàn bộ điều kiện và quyền đọc ở mỗi trang.
  - Khi bật lọc hàng chờ, view nội bộ `sportmap.discovery_waitlist_games` chỉ cấp `SELECT` cho vai trò đọc, giới hạn kèo mở đã đầy tại sân công cộng trong chân trời 30 ngày, không lộ ID tài khoản, danh sách chờ hay quyền đọc bảng kèo gốc.
  - Gợi ý tìm kiếm chỉ đọc danh mục công khai (`cities`, `venues`, kèo công khai) theo quốc gia, không truy vấn `player_profiles`.
  - Tệp lịch `.ics` đọc cùng phép chiếu kèo công khai (kèo nháp và sân riêng trả `404`), escape và gấp dòng theo số byte UTF-8 để chống chèn thuộc tính lịch, không xuất email hay ID tài khoản.

## 3. Xác thực, Phiên, Mật khẩu và Tự xóa tài khoản

- **Xác thực Supabase Auth:** web chỉ dùng publishable key. Đăng ký công khai tại `/register` dùng `signUp` và bắt buộc xác minh email qua mã OTP 6 số trước khi đăng nhập bằng email/mật khẩu tại `/login`. Cookie phiên có `HttpOnly`, `SameSite=Lax` và `Secure` trên HTTPS. Đường dẫn quay lại sau đăng nhập chỉ chấp nhận các route nội bộ SportMap hợp lệ.
- **Khôi phục mật khẩu (`/forgot-password`):** gửi mã qua `resetPasswordForEmail`, xác minh bằng `verifyOtp` loại `recovery`, sau đó gọi `updateUser`. Phiên recovery chỉ nằm trong bộ nhớ của request máy chủ, không ghi cookie trình duyệt. Mật khẩu (10–128 ký tự) và xác nhận khớp được kiểm tra trước khi tiêu thụ mã một lần; khi lưu lỗi phải xin mã mới. Thành công gọi `signOut` global, xóa cookie phiên và yêu cầu đăng nhập lại (lưu ý JWT đã cấp còn hiệu lực tới hết hạn ngắn của phiên).
- **Chống dò tài khoản và lộ bí mật:** `/login` trả thông báo đồng nhất cho sai mật khẩu và tài khoản không hợp lệ; `/forgot-password` trả cùng trạng thái cho email có và chưa có tài khoản; không trả thông báo lỗi thô từ Supabase. Gateway áp rate limit Auth cho `POST` tới `/login`, `/forgot-password` và `/account/delete` cùng giới hạn phía Supabase. Không đưa mật khẩu hoặc OTP vào action state, URL hay log.
- **Tự xóa tài khoản (`/account/delete`):** bắt buộc xác minh mã OTP mới, nhập `DELETE` và đánh dấu xác nhận. RPC kiểm tra cả `iat` lẫn dấu thời gian xác thực `otp` trong `amr` của JWT do PostgREST xác thực trong giới hạn **5 phút** — JWT vừa refresh từ OTP cũ vẫn bị từ chối. Giao dịch khóa tạo kèo, hủy kèo tương lai do tài khoản tổ chức, xóa `auth.users` để khóa ngoại dọn hồ sơ, địa chỉ riêng, tin nhắn, phiên và refresh token; Server Action xóa cookie phiên. Chỉ giữ thống kê tham dự không gắn danh tính của người chơi khác và bằng chứng báo cáo theo quy tắc giữ bằng chứng.

## 4. Kèo, Suất tham gia, Hàng chờ, Đổi lịch và Điểm danh

- **RPC quyền tối thiểu:** các RPC nghiệp vụ chỉ cấp `EXECUTE` cho `authenticated`, chạy với `search_path` rỗng, xác định chủ thể từ `auth.uid()` và kiểm tra lại cờ tính năng theo quốc gia tại DB. Vai trò Khám phá không đọc được `host_user_id` hay danh sách người tham gia.
- **Tạo và hiển thị kèo:** mỗi tài khoản tối đa 20 kèo mở sắp diễn ra; hỗ trợ `request_id` chống tạo trùng. Mô tả tối đa 500 ký tự, luôn render dạng văn bản thuần và lọc mẫu số điện thoại, email, tên kênh liên hệ và URL ở DB. Trang chi tiết công khai không trả Auth ID chủ kèo hay danh sách người chơi; context RPC chỉ phục vụ hiển thị trạng thái theo phiên và không tự cấp quyền ghi (mọi thao tác ghi vẫn kiểm tra lại trạng thái kèo, sức chứa và `revision`). Các cột phí cũ không còn trong RPC công khai và không xuất ra API.
- **Suất, hàng chờ và đổi lịch:**
  - Mọi thao tác giữ suất, duyệt, rút và mời hàng chờ khóa dòng kèo trong giao dịch và xử lý idempotent không trừ thừa suất.
  - Danh sách chờ giữ lời mời có thời hạn theo đồng hồ DB; chỉ đúng tài khoản được mời mới xác nhận được. RPC `sportmap_my_waitlist_positions` chỉ trả vị trí của chính người gọi theo vị trí thi đấu/cặp, không lộ danh tính người chờ khác.
  - Chỉ chủ kèo được đổi lịch hoặc hủy (với lý do hủy theo danh mục cố định). Đổi lịch tăng `revision`, ghi lịch sử trong schema riêng và từ chối mọi biểu mẫu đăng ký/xác nhận theo phiên bản cũ; suất `needs_reconfirmation` chỉ giữ tới hạn.
- **Điểm danh và uy tín:** chỉ mở cho chủ kèo và người có suất `confirmed` sau khi kèo được đánh dấu hoàn thành (trong 7 ngày). Chỉ thống kê khi hai bên thống nhất; giới hạn tối đa một buổi tính điểm cho mỗi cặp chủ kèo/người chơi mỗi ngày; khóa nhóm chủ kèo ngẫu nhiên tách khỏi `user_id` khi chủ kèo xóa tài khoản.

## 5. Hồ sơ Bạn chơi, Vùng chơi, Radar và Ba chế độ hiển thị

- **Quyền hiển thị chủ động:** tài khoản mới đăng ký không tự động xuất bản hồ sơ; hồ sơ mặc định ở trạng thái ẩn (`hidden`) và chỉ hiển thị sau thao tác Lưu rõ ràng có lựa chọn ẩn ngay trên biểu mẫu. Email, ghi chú địa chỉ riêng, Auth ID, nội dung chat và GPS không bao giờ xuất hiện trong bất kỳ projection công khai nào.
- **Ô vùng chơi (`play_cell`) và chống dò vị trí:**
  - Vùng chơi bền vững là mã ô `v1` cố định `0.02°` (~2 km tại Việt Nam) do người dùng chọn thủ công, không suy ra từ GPS hay ghi chú riêng. Hồ sơ không có ô không xuất hiện trong tìm kiếm.
  - Tìm kiếm theo giao polygon vùng hành chính hoặc giao vòng quanh tâm ô tìm kiếm đã làm thô (cả client lẫn DB); không trả mã ô riêng từng người, tọa độ, `user_id`, liên hệ hay tổng số đếm nhóm. Ghi chú địa chỉ chỉ chính chủ đọc được.
  - Giới hạn mặc định theo quốc gia: **12 lượt tìm/phút**, **60 lượt tìm/giờ** và **8 lần đổi ô/giờ**. Bộ đếm chống dò chỉ lưu fingerprint ô truy vấn gần nhất và số lượt (không lưu lịch sử tọa độ/ghim), tự dọn sau 1 giờ không hoạt động.
- **Ba chế độ hiển thị và grant mời 20 giây:**
  - Chế độ hồ sơ công khai (`profile`) khi cờ hồ sơ công khai (`SPORTMAP_AA_ENABLED` và capability DB tương ứng) bật cho phép thành viên tìm thấy trực tiếp; mỗi lượt mở hồ sơ (`/players/[profileId]`), avatar có consent và liên hệ đều kiểm tra lại quyền hiện tại và trạng thái chặn, không cache công khai.
  - Chế độ ẩn danh (`area`) tách ngưỡng tối thiểu **3 hồ sơ/ô** sau mọi bộ lọc và trạng thái chặn. Thẻ ẩn danh chỉ mang mã mời ngẫu nhiên một lần và cờ ẩn danh; bộ lọc thông tin hồ sơ loại thẻ ẩn danh và không dùng dữ liệu ẩn để tính ngưỡng. Quan hệ đã tồn tại không hiện lại dưới dạng thẻ ẩn danh.
  - Kết quả và quyền mời Finder có TTL **20 giây**, được làm mới/kiểm tra lại khi tab quay về foreground; đổi vùng hoặc chuyển ẩn thu hồi ngay quyền mời đã cấp và rút các lời mời `pending` (giữ các hội thoại `accepted`).
  - Phân nhóm phụ của môn bi-a thực hiện phía trình duyệt trên tập thẻ công khai đã được DB cấp quyền, không gửi truy vấn bổ sung và không tính điểm thẻ ẩn danh.
- **Radar Rảnh ngay:** bảng tạm bật RLS, không cấp truy cập trực tiếp cho web/`anon`/`authenticated`. Chỉ lưu tài khoản, môn, trạng thái và thời điểm hết hạn (TTL 20 phút, một ô/môn theo hồ sơ, không lưu lịch sử). Tắt, ẩn hồ sơ, đổi vùng hoặc bỏ môn dừng đóng góp ngay. Quét giới hạn 1 lần/30 giây, ngưỡng nhóm tối thiểu 3 người khác có kiểm tra chặn hai chiều, hạn kết quả 20 giây, chỉ trả tín hiệu đạt ngưỡng (không danh tính, mã ô, khoảng cách hay số lượng). Job dọn bản ghi hết hạn; xóa tài khoản/hồ sơ cascade qua khóa ngoại.

## 6. Nhắn tin, Thông báo, Nhóm/CLB/Đội và Lời rủ

- **Nhắn riêng và liên hệ chủ kèo:** hai bên dùng chung một bản ghi lời mời, hội thoại và trạng thái chặn. Người gửi chỉ được gửi duy nhất **1 lời nhắn mở đầu** trước khi người nhận chấp nhận; người nhận có thể đồng ý mở chat hai chiều, từ chối, chặn hoặc báo cáo cả lời nhắn đang chờ. Gửi từ Finder yêu cầu grant/TTL/ngưỡng hợp lệ; liên hệ chủ kèo yêu cầu kèo công khai đang hoạt động và không cấp quyền chat kèo hay giữ suất. Giới hạn tối đa **8 yêu cầu/ngày** và **20 tin/phút**, khóa cặp và kiểm `request_id` chống gửi trùng; RPC tự xác định người nhận, không xuất Auth ID.
- **Chat kèo:** chỉ cho phép chủ kèo và người có suất `confirmed` trên mọi lượt đọc/gửi (`pending`, `waitlisted`, `needs_reconfirmation`, `withdrawn` bị từ chối). Gửi tin khóa dòng kèo để đồng bộ với hủy, rút và đổi lịch; kèo quá 1 ngày sau giờ bắt đầu đóng gửi; kèo hủy thu hồi cả đọc, gửi và bản xem trước trong Hộp thư. Phân trang bằng cursor `bigint` tối đa 50 tin/trang, áp dụng chặn trước giới hạn (tin của hai bên chặn nhau bị che mà không ảnh hưởng thành viên khác), chỉ trả biệt danh trong kèo và cờ `mine` (không trả UUID/email). Giới hạn **20 tin/phút/người**, chống gửi lặp bằng `request_id`, render văn bản thuần.
- **Thông báo và job runner:** bảng thông báo bật RLS, chỉ truy cập qua RPC của `auth.uid()`, có `dedup_key` riêng theo người nhận và không đưa nội dung tin nhắn vào bản ghi thông báo. Tùy chọn nhận tin kiểm tra tại trigger/job; đổi lịch hoặc hủy kèo dọn nhắc lịch cũ. Vai trò `sportmap_jobs` chỉ có quyền `EXECUTE` trên tác vụ định kỳ được chỉ định.
- **Nhóm, CLB và Đội:** toàn bộ bảng bật RLS và chỉ thao tác qua RPC xác thực. Thành viên chỉ xem lịch nhóm sau khi được duyệt; mã gia nhập và mã giao hữu chỉ hiển thị cho chủ nhóm/chủ đội. Lời mời giao hữu kiểm tra quyền chủ đội, cùng môn, cùng khu vực và trạng thái chặn.
- **Lời rủ (`PlayIntent`):** hỗ trợ UUID chống đăng trùng, tối đa **10 lời rủ đang mở/người**, tối đa **200 lượt quan tâm/lời rủ**, tự hết hạn sau 7 ngày, kiểm tra mẫu thông tin liên hệ trong mô tả. Chốt kèo khóa đồng thời lời rủ và kèo, kiểm tra cùng môn, sân công cộng và quyền sở hữu; không tự động tạo `participation` hay quyền chat.

## 7. Phương tiện (Ảnh hồ sơ, Bìa kèo, Ảnh nhóm, Ảnh góp ý)

- **Lưu trữ riêng tư và xác thực từng lượt đọc:** toàn bộ ảnh lưu trong các bucket Supabase Storage riêng tư và đi qua Edge Function processor tương ứng. Không có TTL dương hay cache CDN cho ảnh riêng tư.
- **Cơ chế cache có xác thực lại phía trình duyệt:** proxy ảnh dùng `Cache-Control: private, no-cache, max-age=0, must-revalidate`, `Vary: Cookie` và `ETag` theo nội dung bytes. Mọi lượt `GET` (kể cả có `If-None-Match`) đều phải đi qua processor và kiểm tra lại quyền hiện hành trước khi trả `200` hoặc `304`; upstream dùng `no-store`; phản hồi lỗi hoặc từ chối luôn trả `private, no-store`.
- **Phạm vi quyền theo loại ảnh:**
  - *Avatar & thư viện hồ sơ (`sportmap-avatars`):* mặc định riêng tư, dùng chung hạn mức một tài khoản. Thư viện 3 ảnh chỉ chủ tài khoản xem. Finder chỉ thấy avatar đã có đồng ý, kiểm tra lại trạng thái hồ sơ, môn, bộ lọc và chặn. Chat và metadata chia sẻ không nhận ảnh hồ sơ.
  - *Ảnh bìa kèo:* chủ kèo xác nhận quyền sử dụng theo từng phiên bản. Bản riêng chỉ chủ kèo và suất `confirmed` trong kèo mở sắp diễn ra tại sân công cộng xem được (có kiểm tra chặn). Bản công khai/metadata chia sẻ yêu cầu thêm quyết định duyệt của kiểm duyệt viên cùng quốc gia cho đúng phiên bản; thay hoặc gỡ ảnh thu hồi ngay quyền đọc mới.
  - *Ảnh nhóm:* đồng ý theo phiên bản và kiểm duyệt theo quốc gia; khi có báo cáo nhạy cảm đang mở, ảnh tự động tạm ẩn với thành viên.
  - *Ảnh góp ý:* chỉ người gửi (đã xác thực) và quản trị viên được phép đọc.

## 8. Báo cáo an toàn, Kiểm duyệt, Quản trị, Nguồn sân và Số liệu

- **Báo cáo an toàn (`safety_reports`):** bật RLS, không cấp đọc/ghi trực tiếp cho `anon`, `authenticated` hay vai trò Khám phá. Chỉ chấp nhận mục tiêu người báo cáo có quyền xem (kèo công khai, hồ sơ được phép thấy hoặc tin nhắn thuộc hội thoại hợp lệ). Bằng chứng được sao chụp phía máy chủ từ bản ghi gốc (không tin nội dung do client gửi), chống trùng báo cáo đang mở cùng mục tiêu, giới hạn **5 báo cáo/ngày/tài khoản**. Báo cáo ảnh bìa gắn với mã phiên bản ảnh và không tạo bản sao ảnh trong hàng kiểm duyệt. Khi xóa nội dung gốc, trigger xóa bằng chứng tương ứng trong cùng giao dịch; job dọn bằng chứng sau **30 ngày** và thông báo cũ sau **90 ngày**.
- **Kiểm duyệt và Quản trị:** bảng `moderators` (theo quốc gia) và quyền quản trị `/admin` chỉ được cấp qua kênh quản trị DB, không suy từ vai trò host hay metadata người dùng. Giao diện kiểm duyệt không tiết lộ danh tính người báo cáo; quyết định xử lý khóa dòng mục tiêu và phản hồi về đúng người gửi. Mọi thao tác quản trị ghi nhật ký audit kèm lý do.
- **Hàng đợi nguồn sân và provenance:** bảng `venue_import_candidates` và `venue_review_history` bật RLS, không mở quyền trực tiếp cho web/`anon`/`authenticated`, không có public RPC tự xuất bản. Chỉ nhận cơ sở công khai từ nguồn hợp lệ, loại bỏ `access=private/no/military` và thông tin liên hệ/người đóng góp. Hàm duyệt `sportmap.review_venue_candidate` dùng `SECURITY INVOKER` với `search_path` rỗng, kiểm tra hash nguồn, bằng chứng HTTPS, khoảng lệch điểm nguồn (`<= 500 m`), hạn nguồn (`30 ngày`), tên/alias không lộ liên hệ và chống trùng trong transaction. Dữ liệu nguồn thay đổi hoặc bị từ chối thu hồi hiển thị sân; sân có kèo tương lai chặn thay đổi tọa độ/tên/vùng âm thầm. `venue_public_sources` chỉ cấp thông tin nguồn công khai cho vai trò đọc.
- **Số liệu vận hành và khôi phục:** vai trò `sportmap_pilot_metrics_reader` chỉ đọc số tổng hợp từ tài khoản đã đồng ý (không đọc bảng Auth, vị trí hay nội dung), tự dọn mẫu sau **120 ngày** hoặc khi xóa tài khoản/ghi danh. Diễn tập khôi phục DB kiểm tra lại toàn bộ RLS/RPC và loại bỏ dữ liệu tạm (radar, grant, bộ đếm quét) khỏi bản sao.

## 9. Kiểm tra bảo mật khi phát triển

- **Mạng và vị trí:** mở DevTools gửi yêu cầu quét quanh ghim và xác nhận body chỉ chứa tâm tìm chủ động, phản hồi chỉ trả sân công cộng (không GPS, email hay Auth ID). Kiểm tra trang `/privacy` phản ánh đúng dữ liệu đi qua SportMap và nền bản đồ.
- **Hai tài khoản độc lập:** kiểm tra tắt hiển thị hồ sơ làm đối tượng biến mất khỏi Tìm bạn trong vòng 30 giây; kiểm tra đọc/gửi chat riêng bị từ chối khi chưa đồng ý, chat kèo bị từ chối khi chưa có suất `confirmed` hoặc sau khi rút/hủy; kiểm tra hai tài khoản không đọc hay sửa chéo dữ liệu của nhau.
- **Tự động hóa:** chạy `pnpm test`, `pnpm typecheck`, `pnpm build` và `pnpm test:auth` để xác minh kiểm tra origin, header CSP nonce, `private, no-store`, RLS/RPC, xóa tài khoản OTP và quyền riêng tư.
