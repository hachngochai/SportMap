# Giữ ổn định chiều ngang khi chuyển tab — 15/11/2026

## Tái hiện và cách sửa

Trên staging, Orca/Windows ở cửa sổ 1280×800:

- Trang đăng nhập ngắn: body rộng 1280px, menu chính bắt đầu tại x=394,29px.
- Khám phá có danh sách dài: body rộng 1264,67px, menu bắt đầu tại x=386,63px.
- Thanh cuộn dọc chiếm khoảng 15,33px làm menu giữa trang dịch gần 7,67px. Cùng hiện tượng có thể xảy ra giữa skeleton và trang đã tải.

Đặt `scrollbar-gutter: stable` trên phần tử `html`, kèm `overflow-y: scroll` cho trình duyệt chưa hỗ trợ thuộc tính này. Trình duyệt dành sẵn chỗ cho thanh cuộn thông thường; thanh cuộn dạng phủ không cần khoảng trống đó. Tham chiếu: [CSS Overflow — scrollbar gutters](https://www.w3.org/TR/css-overflow-3/#scrollbar-gutter-property).

Không khóa chiều cao trang và không tạo vùng cuộn mới. Nội dung dài vẫn cuộn bằng window. Độ dài nút kéo của thanh cuộn vẫn thay đổi theo lượng nội dung; mục tiêu là giữ ổn định vị trí và chiều rộng bố cục.

## Kiểm chứng bản sửa

- `pnpm typecheck`: PASS.
- `pnpm build` từ workspace root: PASS.
- OpenNext/Cloudflare build và dry-run staging: PASS.
- Browser/HTTP smoke chuyên biệt: PASS, 26,9 giây, không bỏ qua test.
- Chromium với thanh cuộn thông thường rộng 17px và WebKit: 1024, 1280, 1440, 1920px, cao 900px.
- 160 phép đo: Khám phá dài, skeleton chờ RPC hồ sơ, ba tab con Bạn chơi và ba vòng đổi Bạn chơi → Hoạt động → Hộp thư → Khám phá. Chiều rộng body, vị trí header, vị trí và chiều rộng menu đều không đổi (ngưỡng kiểm tra dưới 1px).
- Chromium 1280px: body luôn 1263px, menu x=394px và rộng 486px; chiều cao tài liệu thay đổi từ 900px đến hơn 1900px.
- Kiểm tra trang dài vẫn cuộn được và không phát sinh cuộn ngang: PASS.
- Chạy lại toàn bộ responsive browser/HTTP smoke trên bản CSS này: PASS, 444 phép đo trên 22 cấu hình Chromium/WebKit và 4 trạng thái đổi hướng; gồm màn nhỏ 320px, chữ lớn và safe-area mô phỏng. Phạm vi và giới hạn phép thử như báo cáo `responsive-2026-11-15.md`.

Fixture: `apps/web/tests/fixtures/scrollbar-stability-browser.mjs`; bật bằng `SPORTMAP_SCROLLBAR_SMOKE=1 pnpm test:auth` sau khi build. Test xác nhận Chromium thực sự có khoảng thanh cuộn, tránh kết quả PASS chỉ do môi trường dùng thanh cuộn phủ. Dữ liệu và tài khoản giả lập được cô lập trong HTTP fixture.

Log và phép đo: `.local/qa/scrollbar/` và `.local/qa/ux-review/scrollbar/` (không commit cấu hình riêng).

## Triển khai và kiểm tra trực tiếp

Commit ứng dụng `55cf13d` đã push lên `staging` và triển khai Worker version `10fcfb6d-58a3-40fc-8f6f-8abc4513ea36`, 100% traffic. Đối chiếu bindings trước/sau không thay đổi; Cloudflare Access vẫn tắt theo yêu cầu trước đó, avatar flag vẫn true.

Orca/Windows sau deploy, 1280×800: chuyển bằng link giữa Khám phá dài và Đăng nhập ngắn. Hai trang đều có body rộng 1264,67px, logo x=32px, menu x=386,625px và rộng 491,167px. Không còn lệch ngang 7,67px như trước; chiều cao tài liệu vẫn lần lượt 2638px và 800px. `scrollbar-gutter` thực tế là `stable`.

HTTP không có cookie: trang chủ và form đăng nhập trả 200; `/my-games` và `/account` vẫn chuyển về đăng nhập ứng dụng; API avatar vẫn trả 401. Không phát sinh chuyển hướng qua Cloudflare Access. Kiểm tra bốn màn đăng nhập đầy đủ dùng fixture cô lập ở trên; phiên Orca staging này chưa đăng nhập ứng dụng.
