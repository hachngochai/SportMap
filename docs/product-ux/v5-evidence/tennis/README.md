# Kiểm tennis ngày 20/11/2026

Ứng dụng `235a60cb96607797fbe1824bf8d80a7fd54e6e3c`, với fixture Playwright cập nhật để chờ mutation hoàn tất, gửi đúng tham số JSON và xác nhận hộp thoại rời form.

- Next production Windows, build ID `jvaQhKT6XmH0icXcJ8ik7`. DB QA đã áp đến `20261119002400` ở thời điểm chạy. Chromium desktop 1440, Chromium touch 390 và WebKit touch 390 đều PASS. [Kết quả Next](next-browser.json).
- Native Workerd WSL qua Hyperdrive local, PostgreSQL 17/PostGIS trong container riêng, Auth synthetic và migration đến `20261119002200`. OpenNext build ID `AKuiJAnTPy9pXcv6NfWuj`. SHA-256 của danh sách file và digest trong `.open-next` đã sắp theo đường dẫn là `912f90cbe2de8840bca0d79e1b3e6ef1c040aa2824e575b8857de332348f2ebf`. Cả ba cấu hình trình duyệt đều PASS. [Kết quả Workerd](workerd-browser.json).
- `pnpm typecheck`, `pnpm test` 169/169 và 0 skip, `pnpm build`, `pnpm cf:build`, `pnpm cf:dry-run` và native DB 2/2 qua tại mốc tennis.
- Trình duyệt tạo buổi rally, lọc NTRP, bổ sung đúng người thứ tư, đọc nguồn mặt sân, đổi thời lượng và xác nhận lại suất, hủy do thời tiết, mở hội từ preset và công bố buổi có phí vãng lai. DB cũng kiểm khi bỏ buổi thì hội viên vẫn giữ tư cách và giá đã công bố giữ nguyên khi đổi điều khoản hội.
- Lượt thử trước phát hiện fixture đọc DB trước khi duyệt xong, ép mảng court thành SQL `text[]` thay vì JSON và bỏ qua hộp thoại xác nhận rời form. Log lỗi và lượt chạy lại ở `.local/qa/v5/`.

## Ảnh

- [Tạo buổi tennis trên Chromium touch](mobile-tennis-create.png).
- [Phí hội viên và khách vãng lai trên WebKit touch](mobile-tennis-club.png).
- [Chi tiết buổi tennis trên Chromium desktop](desktop-tennis-detail.png).

Ảnh dùng dữ liệu QA. Trạng thái từng ca và phần kiểm hosted, thiết bị thật nằm trong [checklist V5](../../v5-implementation.md).

## Tìm người thứ tư và cặp đối tập

- `349b92f579b8377e4b0a3891a821b962659aa486`, migration `20261119005200`. Buổi chỉ còn một vị trí cho người thứ tư dùng luồng cá nhân. Buổi đối tập cho mở Bạn chơi với bộ lọc tennis, yêu cầu người thứ hai đồng ý, sau đó chủ buổi mới duyệt cả hai suất. Journey giữ NTRP và luật no-ad, ghi cả cặp cùng bên khi chủ buổi xếp lượt. Fixture tạo kết nối synthetic cho bước consent của cặp.
- Workerd `N1DU6d_8JSnUmKUxqUjRO`, SHA-256 cây OpenNext `daebb7b70ff4232fbab0ff286c42b77c417d94e0a8c00237d63a4d66b67521af`. Qua Chromium desktop/touch, WebKit touch và native DB 2/2. [Kết quả Workerd](pairs-workerd.json).
- Next Windows `iSZLT6qe5hCYVHEPcFCti` qua Chromium desktop/touch. WebKit đi hết luồng và bộ kiểm ghi lỗi tải trước RSC của `/my-games` từ trang xin suất. `8b10815` tắt tải trước của liên kết này và giữ vùng chạm tối thiểu 44 px. [Lượt đầu có lỗi](pairs-next-initial.json).

[Cặp cùng bên trên WebKit touch](mobile-fixed-pair.png) · [Cặp cùng bên trên desktop](desktop-fixed-pair.png).
