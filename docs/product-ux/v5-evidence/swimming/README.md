# Kiểm bơi ngày 20/11/2026

Code ứng dụng **c02821b09841faf0891be4f40261925b3f05143f**, migration đến **20261119004000**. Fixture trình duyệt ở **be9a38351c37a1566fad834a7cb63cbe8f41bac2** sửa phạm vi bộ chọn và xác nhận rời bản nháp. Hai runtime dùng cùng source ứng dụng với tài khoản và hồ bơi synthetic.

- Next production Windows build **1NQDBGc_QlRGYZx6w9aLx**. Chromium desktop 1440, Chromium touch 390 và WebKit touch 390 đều qua. [Kết quả Next](next-browser.json).
- Native Workerd WSL, OpenNext build **3ilsRIPOZ_7EVhyn5MLQQ**. SHA-256 cây .open-next theo thứ tự đường dẫn **27c04d6fd8c2043e3ed0e2320d3bf21ead12191ab497287fe962605910246e2f**. Hyperdrive local và PostgreSQL 17/PostGIS trong container riêng. Cả ba cấu hình đều qua. [Kết quả Workerd](workerd-browser.json).
- Suite repo **178/178**, 0 skip. Typecheck, Next build, OpenNext build và Wrangler dry-run qua. Native DB **2/2** gồm kiểm tranh suất, chuyển khách và restore logical DB.
- Chromium/WebKit kiểm tạo buổi bể 50 m với hai làn, vé bể và mức phí cho người có vé tháng, độ sâu nguồn synthetic, lọc pace /100 m, người chơi chọn nhóm và tự khai đủ cự ly liên tục, host duyệt, đổi sang làn chia sẻ, xác nhận lại theo cự ly mới. Đăng lời rủ nước mở qua trang riêng, có nhãn thông tin và game_id để trống. DB từ chối chuyển lời rủ thành buổi có suất.
- DB kiểm độ sâu chỉ xuất hiện khi nguồn của catalog khớp bể và chiều dài, hồ sơ bơi cũ giữ thông số, chuyển khách theo cùng ledger, loại bỏ trạng thái giữ làn cũ khi đổi giờ. Không dùng điều lệ của một sự kiện làm quy định chung. [Ví dụ cơ sở bơi](https://anhvienswimclub.com/gioi-thieu/) · [Điều lệ từ đơn vị tổ chức Lý Sơn](https://crossisland.com.vn/boi-vuot-bien-ly-son-2026/quy-dinh-thi-dau-1.html).
- Lượt đầu hộp xác nhận rời bản nháp giữ người thử ở trang tạo theo cơ chế hiện có. Lượt tiếp theo bộ chọn mô tả lấy cả form sửa tin cũ. Fixture cuối kiểm đúng hộp xác nhận và đúng form tạo. Log các lượt ở .local/qa/v5/.

## Ảnh

- [Form bể và làn ở 320 px](mobile-swimming-create-320.png).
- [Chi tiết bể trên desktop](desktop-swimming-detail.png).
- [Trang phân biệt học bơi và nước mở trên WebKit touch](mobile-swimming-guide.png).

Lịch nhóm bơi có phiên bản, nguồn bể hosted và thiết bị thật tiếp tục theo [checklist V5](../../v5-implementation.md).
