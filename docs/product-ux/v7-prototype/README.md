# Prototype tương tác SportMap V7 — "The Arena Stage"

Mở trực tiếp [index.html](index.html) trong trình duyệt (không cần cài đặt hay chạy server). Toàn bộ kèo, sân và số suất trong bản này là **dữ liệu minh họa (fixture)** chỉ chạy trong tab trình duyệt để trải nghiệm ý tưởng trước khi triển khai vào `apps/web`.

## Cách thử nhanh các điểm nhấn sáng tạo

1. **Quỹ đạo 9 môn 3D & Vòng xoay Vernier:**
   - Kéo trực tiếp trên sân khấu, trượt thanh khắc vạch ở đáy giữa, cuộn ngang trên trackpad hoặc nhấn phím mũi tên `←` / `→` để xoay qua cả **9 môn thể thao** (`Bóng đá`, `Cầu lông`, `Pickleball`, `Tennis`, `Bóng rổ`, `Bi-a`, `Chạy bộ`, `Đạp xe`, `Bơi`).
   - Bật nút **SFX: Bật** trên thanh công cụ để nghe tiếng *tách* cơ học nhẹ mỗi khi đi qua mốc môn.
2. **Lọc nhanh biến hình theo đặc thù môn (góc dưới-phải):**
   - Chú ý cụm chip tự thay đổi theo schema từng môn trong `sport-domain-vi.json` (ví dụ *Thủ môn / Sân 7* ở Bóng đá, *TBY / TB+ / Đánh đôi* ở Cầu lông, *Pool 9 bi / Carom 3 băng* ở Bi-a, *Pace 6:00 / No-drop* ở Chạy bộ).
   - Bấm lọc sẽ cập nhật tức thì danh sách kèo bên dưới cùng URL xem trước (`/?sport=...`).
3. **Chuyển cảnh Morph → Tủ Trưng Bày Kèo (Studio Match Configurator):**
   - Bấm vào vật thể 3D ở tâm hoặc **Mở tủ trưng bày kèo →** để xem hiệu ứng chuyển cảnh mượt sang màn 2 cột: sơ đồ suất trống thật bên trái + lưới chọn suất/vai trò bên phải + dải 5 thumbnail kèo và bộ đếm `01 / N` ở đáy.
   - Thử bấm chọn 1 suất/vai trò rồi bấm nút CTA để xem sơ đồ suất cập nhật ngay lập tức, và thử mở **Thẻ chia sẻ Zalo/FB** (chỉ dữ liệu công khai).
4. **Xếp túi ra sân 3D (Onboarding Bước 1):**
   - Chuyển sang tab **Xếp túi 3D** để chọn 1–5 môn rơi vào khay trang bị ở đáy.
5. **Kiểm tra đáp ứng & 5 bảng màu V6:**
   - Đổi nhanh giữa **Desktop** / **Mobile 390px**, **5 bảng màu** (`Emerald`, `Forest`, `Ocean`, `Ivory`, `Mint`), **Sáng / Tối**, **Vùng chưa có kèo** và **Giảm chuyển động** ngay trên thanh công cụ đầu trang.

## Tài liệu đi kèm

- Đặc tả ý tưởng & 15 tiêu chí nghiệm thu: [v7-spatial-stage-idea-2026-11-28.md](../v7-spatial-stage-idea-2026-11-28.md)
- Bộ 3 Prompt triển khai sẵn dùng: [v7-implementation-prompt-2026-11-28.md](../v7-implementation-prompt-2026-11-28.md)
