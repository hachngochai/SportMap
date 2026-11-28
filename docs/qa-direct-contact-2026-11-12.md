# Nhắn riêng chủ kèo và bạn tìm được

Đợt bổ sung theo yêu cầu chủ dự án ngày 12/11/2026. Migration: `20261112000100_direct_message_requests.sql`.

## Hành vi

- Chi tiết kèo đang nhận người hoặc đã đầy có **Nhắn riêng chủ kèo**. Khách đăng nhập rồi trở lại đúng trang liên hệ. Người dùng mở hội thoại và gửi một câu hỏi mà chưa cần xin suất. Chủ kèo không phải tạo hồ sơ khám phá để nhận hoặc trả lời.
- Kết quả **Tìm bạn** có **Nhắn tin**, bên cạnh **Mời kết bạn**. RPC dùng lại kiểm tra grant, TTL 20 giây, trạng thái hiển thị, môn, ngưỡng nhóm và chặn. Lời mời được xác lập lúc bấm nút còn hợp lệ, nên có thời gian soạn tin sau đó mà không kéo dài quyền tìm kiếm. Người ẩn danh vẫn có nhãn ẩn danh trước khi đồng ý.
- Trước khi đồng ý, người gửi chỉ có một lời mở đầu. Người nhận thấy lời nhắn trong **Hộp thư**, có thể **Đồng ý trò chuyện**, **Từ chối**, báo cáo hoặc chặn. Người gửi có thể thu hồi. Sau đồng ý, cả hai nhắn riêng bằng trình soạn và lịch sử hiện có.
- Hộp thư phân biệt lời nhắn chờ và chat riêng. Trạng thái chờ nhận phản hồi theo nhịp cập nhật khi tab đang mở, hiện là 10 giây; không triển khai WebSocket hoặc push trong đợt này. Trình soạn giữ nội dung khi lỗi và có pending/disabled.
- Chat kèo vẫn chỉ dành cho chủ kèo và người đã xác nhận suất. Nhắn riêng không cấp suất, quyền vào chat kèo, quyền xem danh sách thành viên hoặc ảnh riêng.

## Quyền và dữ liệu

Một cặp tài khoản dùng chung quan hệ và trạng thái chặn. Kèo không công khai, đã bắt đầu, bị hủy, không có chủ, tài khoản tự liên hệ mình và feature flag tắt đều bị từ chối. Không nhận ID tài khoản người nhận từ trình duyệt; RPC tự tìm chủ kèo hoặc đối chiếu grant Finder.

Giữ RLS và quyền đọc bảng riêng tư. FK của lời mời và người gửi tin tham chiếu Auth để hỗ trợ chủ kèo không có hồ sơ; trigger vẫn dọn quan hệ bạn bè khi xóa hồ sơ không có ngữ cảnh kèo. Xóa Auth dọn lời mời/tin; xóa kèo dọn liên hệ có ngữ cảnh kèo đó. Không tạo tự động hồ sơ công khai, không lưu tọa độ người chơi, không thêm thông tin liên hệ vào Khám phá.

Khóa cặp và khóa dòng chống tạo trùng; request ID chống gửi lặp. Tối đa tám yêu cầu/ngày và hai mươi tin/phút, một lời nhắn trước đồng ý. Lời mời chờ hết hạn sau bảy ngày. Yêu cầu bị từ chối/thu hồi chỉ có thể mở lại sau thời gian chờ bảy ngày; chặn không được mở lại qua kèo khác. Gia hạn lời mời chưa chấp nhận xóa lời mở đầu cũ, không đưa tin cũ vào yêu cầu mới. Báo cáo dùng bằng chứng phía máy chủ, gồm cả lời nhắn chờ và trường hợp người gửi chưa có hồ sơ.

## Kiểm chứng local

- **111/111 DB/unit PASS**, gồm bảy ca mới trong `tests/direct-chat-postgis.test.mjs`; kiểm tra chủ kèo không có hồ sơ, một lời mở đầu, đồng ý/trả lời, outsider, giữ quyền chat kèo, chặn/báo cáo, private/past/cancelled/flag off, hạn mức, retry, hết hạn, gia hạn, Finder ẩn danh/grant và cleanup.
- **Bốn ca tranh chấp trên PostgreSQL thật PASS** với các kết nối độc lập: hai lần mở cùng một cặp; hai lời mở đầu đồng thời chỉ lưu một; hai chiều cùng liên hệ; chặn tranh với gửi tin; hạn mức được kiểm tra bằng chín yêu cầu song song chỉ tám được tạo. Hai kiểm tra đầu dùng chung một ca. Fixture sở hữu riêng 13 tài khoản synthetic và 11 kèo; đã cleanup hết. Không chạy dữ liệu thử trên hosted.
- **Browser PASS** trên Chromium desktop, Pixel 7 và WebKit iPhone 13 giả lập: hai context độc lập, hỏi chủ kèo trước khi có suất, double-click không nhân đôi tin, người nhận tìm trong Hộp thư, đồng ý rồi trả lời, người gửi tự thấy phản hồi khi tab hiển thị, chặn và từ chối mở lại, gửi lời mở đầu từ Finder, kiểm tra tràn ngang.
- Toàn bộ Auth HTTP/PostGIS, phân trang/khôi phục Map–List, pending actions, hàng chờ/cặp/countdown và điều hướng hiện có tiếp tục được chạy cùng fixture browser.
- `pnpm typecheck`, `pnpm cf:build` (gồm Next production build), Wrangler dry-run và `git diff --check` PASS.

Fixture HTTP mô phỏng Auth/PostgREST, truy vấn ứng dụng chạy qua PGlite/PostGIS. Adapter tắt introspection nên được sửa trả `sports` dưới dạng JSON như PostgREST thực, thay vì literal PostgreSQL. Bộ tranh chấp riêng dùng PostgreSQL thật với role/JWT context theo giao dịch, không tự nhận là E2E Supabase Auth hosted. Thiết bị vật lý và UI sau Cloudflare Access chưa được nghiệm thu trong lượt này.

Bằng chứng local được Git ignore: `.local/qa/contact-{unit-all,postgres,browser-final,typecheck,build,dry-run}.log`, `.local/qa/contact-release/`; manifest cleanup local trong `.local/qa/local/direct-contact-manifest.json` ở bản build WSL.

## Phát hành staging

Code **`08d9c4de353071d74c159ab0f269bec943a1c9b2`** đã push GitHub `staging`. Đã áp đúng một migration `20261112000100` lên Supabase **`mcrdupewchjcerfsjegz`**; không seed, không thay roles, Vault hoặc dữ liệu nghiệp vụ. Chín kiểm tra read-only trong `deploy/cloudflare/check-direct-chat.sql` đều TRUE: migration, RLS, FK Auth, opener flag, unique pair, quyền RPC, helper riêng tư, public reader bị từ chối và các cờ chat hiện có đang bật.

Worker version **`f866d4d6-e710-4568-b985-f829ac90a98c`**, deployment **`3123f0d0-8257-4d8f-8e05-236575fd5167`**, nhận **100% traffic** từ 12/11/2026, 23:54 Asia/Bangkok tại [staging](https://sportmap-staging.dangthanhdat2372006.workers.dev/). Đã so sánh toàn bộ runtime bindings trước/sau giữ nguyên; guest GET vẫn trả 302 tới Cloudflare Access. Đối chiếu byte của **311** file source/test/migration và package ứng dụng giữa checkout Windows với bản build WSL đạt. Metadata và hash nằm trong `.local/qa/contact-release/`.

Nghiệm thu giao diện hosted sau Access cần phiên đăng nhập của người thử; kết quả chức năng trong báo cáo là local/isolated PostgreSQL, tách khỏi xác minh schema và deployment hosted.
