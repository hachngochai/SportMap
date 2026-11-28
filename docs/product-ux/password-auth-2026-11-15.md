# Supabase Auth email/mật khẩu — 15/11/2026

Yêu cầu: đăng nhập bằng email/mật khẩu theo form thông thường; OTP email dùng để khôi phục mật khẩu. Làm trên `staging`.

## Hành vi

- `/login` có email, mật khẩu, nút hiện/ẩn, trạng thái đang gửi và link Quên mật khẩu. Giữ email khi đăng nhập sai, không trả mật khẩu trong action state.
- `/forgot-password`: gửi mã, nhập OTP 6 số cùng mật khẩu mới và xác nhận. Có đường đổi email/xin mã mới và quay lại đăng nhập.
- Tài khoản đã dùng OTP nhưng chưa có mật khẩu dùng cùng luồng này để đặt mật khẩu lần đầu. Giữ nguyên ID và dữ liệu, không tạo tài khoản khác.
- Kiểm tra mật khẩu mới 10–128 ký tự và xác nhận khớp trước khi dùng mã một lần. Mã sai/hết hạn/dùng lại bị từ chối. Nếu Supabase nhận mã nhưng từ chối lưu mật khẩu, yêu cầu mã mới và không cấp phiên đăng nhập trình duyệt.
- Thành công quay lại đăng nhập và giữ đích đến đã kiểm tra, gồm fragment của Hoạt động và ngữ cảnh xin suất. Signup công khai vẫn tắt. OTP xác minh xóa tài khoản giữ nguyên.

## Xử lý và cấu hình

Dùng API Supabase `signInWithPassword`, `resetPasswordForEmail`, `verifyOtp` với `type: recovery`, rồi `updateUser`. Client recovery dùng publishable key, chỉ giữ phiên trong bộ nhớ request máy chủ; không ghi recovery token vào cookie, localStorage hoặc URL. Thành công gọi signOut global, dọn cookie hiện có và yêu cầu đăng nhập lại. JWT cũ vẫn có thể còn hiệu lực đến hạn; lỗi signOut của nhà cung cấp không thể hoàn tác mật khẩu đã lưu.

Server Actions kiểm tra Origin; đích đến giữ allowlist hiện có. Sai email/mật khẩu dùng thông báo chung, gửi recovery không tiết lộ tài khoản tồn tại. POST Quên mật khẩu được đưa vào gateway Auth limiter hiện có; proxy áp CSP/no-store cho route mới. Không đổi quyền RPC/RLS, schema nghiệp vụ hoặc bindings Worker.

Supabase staging `mcrdupewchjcerfsjegz` đã được cập nhật riêng subject/content email recovery theo `supabase/templates/recovery.html` (hiển thị `{{ .Token }}`). GET kiểm chứng cấu hình chỉ thay đổi hai trường này và hai cờ dẫn xuất báo dùng template/subject riêng. Email bật, signup tắt, OTP 6 số/hạn 600 giây, SMTP và các cấu hình khác giữ nguyên. `supabase/config.toml` khai báo template tương ứng cho local; phải nạp lại cấu hình Auth khi khởi động stack local cũ.

Tài liệu Supabase: [password Auth](https://supabase.com/docs/guides/auth/passwords), [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp), [email templates](https://supabase.com/docs/guides/auth/auth-email-templates).

## Nghiệm thu

- `pnpm typecheck`, OpenNext/Cloudflare build và dry-run staging: PASS.
- `pnpm test`: PASS 115 DB/unit, không bỏ qua test; gồm limiter cho route recovery mới.
- HTTP production local: PASS đăng nhập email/mật khẩu, cookie HttpOnly/SameSite, Origin/allowlist, rate limit/lỗi nhà cung cấp, refresh/đăng xuất, kèo/xin suất/duyệt và OTP xóa tài khoản.
- Recovery HTTP: PASS không lộ email tồn tại, kiểm tra mật khẩu trước OTP, sai/hết hạn/dùng lại mã, lỗi update, đặt mật khẩu lần đầu, không ghi cookie recovery và đăng nhập bằng mật khẩu mới.

- `pnpm build` từ workspace root: PASS bản cuối.
- Browser Auth: PASS Chromium/WebKit ở 320, 390 và 1280px. Kiểm tra hiện/ẩn mật khẩu, giữ email khi sai, gửi/xin lại mã, mã sai, lưu mật khẩu, đăng nhập, giữ đích có fragment và mở tài khoản. Form không tràn ngang, ô nhập/nút đạt ít nhất 44px. Đã sửa trường hợp WebKit nhập trước hydration làm mất email sau đăng nhập sai.

Các fixture dùng Auth/PostgREST mô phỏng và PostGIS cô lập, không phải bằng chứng gửi email thật. Kiểm chứng browser/HTTP bản cuối mất 19,3 giây, không bỏ qua test. Mốc triển khai và nghiệm thu hosted sẽ ghi sau khi xác minh.

Log private ngoài Git: `.local/qa/password-auth/` và `.local/qa/ux-review/password-auth/`.

## Phát hành và kiểm chứng hosted

Commit ứng dụng `92ed9e8` đã push lên GitHub `staging`, deploy Worker version `72f46d93-54df-49a7-85fd-5318f5d1ed70`, 100% traffic. Bindings trước/sau giữ nguyên, avatar flag vẫn true, Cloudflare Access vẫn tắt theo yêu cầu. Không có migration mới.

Kiểm thử qua form Server Action trên Worker thật và Supabase thật: PASS mã recovery sai bị từ chối, đặt mật khẩu lần đầu thành công, không ghi phiên recovery vào trình duyệt, đăng nhập email/mật khẩu trả đúng `/account`, cookie Secure/HttpOnly/SameSite=Lax và tài khoản giữ nguyên ID. Dùng một tài khoản QA mới có nhãn sở hữu; đã xóa sau thử và xác minh Supabase trả 404 khi tra lại. Không sửa mật khẩu hoặc dữ liệu tài khoản người dùng hiện có.

OTP của phép thử hosted được tạo bằng Admin generateLink, không gửi email. Chưa kiểm thư tới hộp thư thật/khả năng giao SMTP; template hosted đã đối chiếu bằng API và SMTP giữ cấu hình cũ. Không coi phép thử này là nghiệm thu email delivery.

Orca/Windows: đã xem ảnh Login ở 1280×800 và 320×568, mở link Quên mật khẩu và xem form ở 320px. Trang cuộn được trên màn thấp; ảnh giữ ngoài Git tại `.local/qa/password-auth/{login-desktop,login-mobile,recovery-mobile}.png`. HTTP khách vẫn nhận 200 cho trang chủ/Login, 307 về Login cho trang riêng và 401 cho API avatar, không qua Access.
