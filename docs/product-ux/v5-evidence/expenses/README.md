# Kiểm sổ chia phí ngày 20/11/2026

Code ứng dụng **5abca8fa1bc0b4e4d9d1462b30d711d7ba8b328a**, migration **20261119004100**, fixture trình duyệt **38c9fdbb7c2453d9df5d44596de5924ac79b417a**. Hai môi trường chạy trên loopback với tài khoản và buổi synthetic.

- Next production Windows build **9A8s8mjOJdbWX5IbSoxow**. Chromium 1440, Chromium touch 390 và WebKit touch 390 đều qua. [Kết quả Next](next-browser.json).
- Native Workerd WSL, OpenNext build **u-8EuyFV4gENjWMQemB_S**, SHA-256 cây .open-next theo thứ tự đường dẫn **4602a42e4392fe6424160dd40baf01cdaf8e02a459e98693f2fbe9fce9ba9fac**. Hyperdrive local và PostgreSQL 17/PostGIS container. Cả ba cấu hình qua. [Kết quả Workerd](workerd-browser.json).
- Suite repo **180/180**, 0 skip. Typecheck, Next build, OpenNext build và Wrangler dry-run qua. Native DB **2/2**. Hai host request sửa cùng phiên bản cho đúng một bản mới. Lỗi trước commit rollback, gửi lại cùng request sau commit trả cùng kết quả, giữ duy nhất sổ lịch sử và thông báo.
- Chủ buổi nhập chi phí khi buổi đã bắt đầu, chia đều cho các suất đã chọn và có quy tắc chia phần lẻ VND. Thành viên chỉ xem phần mình, phản hồi hoặc xác nhận. Số đã ghi nhận ngoài app độc lập với phần dự kiến. Khi sửa điều khoản, phần xác nhận trở lại chưa phản hồi và khoản đã ghi nhận vẫn giữ. G16 kiểm cả quyền người ngoài, luồng tranh chấp và lịch sử. Giao diện dùng nhãn “ngoài app” ở thao tác, trạng thái và giải thích.
- Fixture đầu lấy phản hồi 404 đúng quyền qua điều hướng trang, khiến bộ thu console đánh lỗi dù các thao tác sổ đã qua. Lượt chính thức vẫn kiểm HTTP 404 và nội dung không lộ, dùng request có cùng phiên xác thực. Log thô của cả hai lượt ở .local/qa/v5/.

[Ảnh desktop](desktop-review.png) · [Ảnh WebKit touch](mobile-review.png).
