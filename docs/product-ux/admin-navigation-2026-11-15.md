# Tối ưu chuyển mục quản trị — 15/11/2026

Triệu chứng: bấm mục rồi chờ trong khi màn cũ và tab cũ vẫn hiện. Trước sửa, page chờ kiểm phiên/quyền, RPC nhận lời mời và RPC dữ liệu trước khi trả cả thanh điều hướng. Chưa có fallback riêng khi đổi query tab.

## Bản sửa

- Giữ tiêu đề, thanh tab và nút làm mới trong admin layout. Tab là Link có prefetch đầy đủ, trạng thái chọn đổi ngay khi onNavigate; có trạng thái pending, hỗ trợ Back/Forward và bấm mở tab mới theo hành vi Link chuẩn.
- Dữ liệu nằm trong Suspense có key theo tab/tìm kiếm/trang/kết quả thao tác. Khi chưa tải xong, chỉ thay vùng dữ liệu bằng skeleton; không giữ nhầm nội dung của mục cũ. Không thêm animation chuyển trang khác.
- Page tải dữ liệu qua `sportmap_admin_panel`, RPC vẫn xác minh admin và trạng thái hạn chế ở DB trên mỗi request. Admin đã có quyền không gọi lại nhận lời mời. Chỉ thử nhận lời mời sau lỗi quyền 42501, rồi đọc lại dữ liệu; giữ luồng kích hoạt quản trị lần đầu. Phiên 401 chuyển về Login, lỗi dịch vụ không bị coi thành dữ liệu rỗng.
- Layout giữ guard đăng nhập. Không cache chung dữ liệu/quyền giữa người dùng và không bỏ kiểm tra quyền ở Server Action/DB. Revalidate sau thao tác quản trị giữ nguyên. Router refresh dùng nút Làm mới chung; dữ liệu prefetch có thể là bản chụp tại lúc tải, các thao tác vẫn kiểm dữ liệu/quyền hiện tại.
- Mục kiểm duyệt có pending/prefetch từ thanh admin; sau khi kiểm quyền, ba nguồn hàng đợi được tải song song thay vì nối tiếp. Giữ phản hồi 404 cho người thường.

## Kiểm chứng

Browser Chromium/WebKit kiểm 320/768/1440px, năm mục, form thao tác. Mô phỏng chưa có dữ liệu prefetch và giữ RPC: tab được chọn ngay, skeleton xuất hiện và panel cũ bị bỏ trước khi trả RPC. Ba vòng đổi mục, Back/Forward giữ đúng nội dung, DOM thanh tab không bị thay. Không gọi RPC nhận lời mời khi admin hiện có chuyển mục. Sau thu hồi role, request server mới bị từ chối. Có mở mục kiểm duyệt và chạy lại luồng Auth/kèo/duyệt/xóa tài khoản.

`pnpm typecheck`, `pnpm build` từ root, OpenNext build/dry-run và browser/HTTP Auth bản cuối PASS (24,1 giây, không bỏ qua test). Backend giả lập đã trả lỗi quyền 42501 như PostgREST thật để kiểm được nhánh từ chối/nhận lời mời thay vì làm tiến trình fixture dừng.

Probe staging trước sửa dùng một tài khoản QA riêng, 15 GET toàn trang qua năm mục: median 302ms, max 1626ms. Đây là thời gian tải HTTP gồm mạng/render, không phải thời gian đổi tab trên UI hoặc bảo đảm độ trễ cho mọi thiết bị. Kết quả sau phát hành ghi khi đo xong. Tài khoản QA sẽ được dọn sau phép đo.

Log ngoài Git: `.local/qa/admin/` và `.local/qa/ux-review/admin/`. Không có migration, thay đổi bindings, hoặc sửa tài khoản/dữ liệu người dùng thật.

## Triển khai và đo trực tiếp

Commit ứng dụng `66820f0`, Worker `9bdc1c13-f732-4421-9d0a-fbd9ddc5239d`, 100% traffic trên staging. Bindings/flags giữ nguyên, Access vẫn tắt. Auth/role/hạn chế/khôi phục/audit chạy lại trên Supabase và Worker thật PASS; tài khoản QA riêng đã dọn.

Chromium 1280×800 trên staging, ba vòng liên tiếp qua năm mục (15 lần chuyển), đo bằng event click và MutationObserver của DOM:

- Tab đổi aria-current trong 0–2ms (làm tròn đến mili giây).
- Lượt đầu cố ý chưa có prefetch: nội dung về sau 378ms; tab đã đổi sau 2ms.
- Sau khi cho tải trước, 14 lần còn lại có nội dung sau 14–20ms; median toàn bộ 15 lần là 17ms.

Đây là phép đo UI trên máy/trình duyệt thử, không phải thời gian truy vấn DB hoặc SLA cho mọi thiết bị. Probe GET toàn trang sau deploy có median 329ms, max 2231ms (15 request); phép đo reload này chưa cho thấy giảm độ trễ so với trước. Cải thiện chính được kiểm chứng là đường chuyển mục phía client: phản hồi chọn ngay, dữ liệu đã prefetch và khung điều hướng giữ nguyên. Không tuyên bố API nhanh hơn theo phần trăm dựa trên hai phép đo khác loại.

Hai tài khoản đo tốc độ đã xóa và xác minh Auth trả 404; không dùng tài khoản hay đổi dữ liệu của chủ dự án. Dữ liệu đo không chứa cookie, token, email hoặc nội dung tài khoản thật.
