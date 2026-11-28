# Staging dùng trực tiếp đăng nhập SportMap — 15/11/2026

Chủ dự án yêu cầu bỏ bước xác minh Cloudflare để đi thẳng vào web và dùng đăng nhập SportMap. Đã thực hiện trong Cloudflare Dashboard, đúng Worker `sportmap-staging` → Access → Manage access → Remove Worker-specific Access. Dashboard sau thay đổi hiển thị “This Worker is not protected by Access”. Không sửa policy của Worker khác hay cấu hình toàn tài khoản.

## Xác minh ngay sau thay đổi

Các request dưới đây không gửi cookie và không tự đi theo redirect:

- GET `/`: HTTP 200, nội dung SportMap, không có redirect Cloudflare Access.
- GET `/login?next=%2Faccount`: HTTP 200, form Email/Gửi mã của SportMap.
- GET `/my-games`: HTTP 307 tới `/login?next=%2Fmy-games` trên chính staging.
- GET `/account`: HTTP 307 tới `/login?next=%2Faccount` trên chính staging.
- GET `/api/profile/avatar`: HTTP 401, `private, no-store`.

Trình duyệt đã mở `/login` và thấy heading Đăng nhập SportMap cùng trường Email; không gửi OTP thử nghiệm hoặc tạo tài khoản. Kiểm tra HTTP bằng client không cookie tách khỏi phiên Cloudflare Dashboard của operator. Bằng chứng local: `.local/access-verification.json`.

Supabase Auth/email OTP, shouldCreateUser:false, quyền RPC/RLS, kiểm tra origin và rate limit của ứng dụng không thay đổi. Trang chủ vẫn là Khám phá công khai như thiết kế; đường vào đăng nhập trực tiếp là `/login`. Không thêm yêu cầu đăng nhập để xem Khám phá.

Dòng hướng dẫn chia sẻ kèo đã bỏ yêu cầu email Cloudflare Access và đổi sang tài khoản SportMap được mời. README, runbook và bàn giao ghi rõ quyết định hiện tại; những báo cáo có ngày trước đó vẫn giữ làm bằng chứng lịch sử. Không tự bật lại Access khi deploy/rollback theo hướng dẫn cũ.

pnpm typecheck, pnpm build từ workspace root, OpenNext build và Wrangler dry-run: PASS. Mã ứng dụng `3824e0b` đã push staging và deploy Worker version `c51426ed-da7c-4c87-9ca6-0d6596ef90d3`, 100% traffic. Bindings/flags giữ nguyên. Sau deploy, kiểm tra guest lặp lại vẫn nhận 200 ở trang chủ/login, 307 tới SportMap login ở trang riêng tư và 401 ở API avatar; không có redirect Cloudflare Access. Không gửi OTP hoặc thay dữ liệu người dùng.
