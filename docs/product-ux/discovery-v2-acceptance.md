# Discovery V2 — nghiệm thu local, 17/11/2026

**Cập nhật:** V2 sau đó đã được phép phát hành và deploy staging; Worker build/dry-run, migration và smoke hosted có kết quả tại [release staging](discovery-v2-staging-release-2026-11-17.md). Các mục NOT RUN theo phạm vi ở cuối tài liệu này ghi trạng thái của chặng nghiệm thu local trước phát hành.

Đọc cùng [kế hoạch V2](discovery-v2-plan.md) và [bàn giao](discovery-v2-handoff.md). Phạm vi là nội dung V2 đã gửi: phần cuối mục 4 và các mục 5–11. Không suy diễn các mục 1–3 chưa được cung cấp. Lịch sử AA và bản AA đang chạy staging được giữ nguyên.

## Đúng chức năng

1. **PASS local — core filters.** Desktop 1440×844 và WebKit 390×844 thấy môn, ngày giờ, trình độ, khu vực, Lọc trên bản đồ và Lọc thêm trước khi mở lớp phụ. Chưa chọn môn thì trình độ disabled, có câu giải thích. Sân chơi chỉ giữ môn/khu vực, không dùng trình độ hay giờ kèo để diễn giải sân trống.
2. **PASS local — trình độ cầu lông.** Một lần mở picker thấy TB−/TB/TB+, không checkbox kích hoạt hoặc select bắt chọn hệ duy nhất. Khoảng TB−–TB+ gửi min=3/max=5, không tạo format mặc định. Mở/Hủy không đổi request, số kết quả hoặc history.
3. **PASS local — Apply và xóa riêng.** Mỗi picker có một Apply của chính nó. Toolbar có nút sửa và x riêng; xóa trình giữ ngày/khu vực, xóa format giữ range tương thích. Picker khu vực không ghi đè thời gian vừa sửa trong lúc map desktop đang mở.
4. **PASS local — Đơn/Đôi.** Hai fixture cùng range khác format đều có mặt khi chỉ lọc range. Chọn Đôi mới loại Đơn. SQL thực thi qua role discovery reader và matcher TS cùng kiểm trường hợp này. Request range đến muộn không thay kết quả Đôi mới hơn.
5. **PASS local — không quy đổi hệ.** Pool B/Carom B là namespace riêng. Đổi môn xóa criteria cũ. DUPR cần chọn đơn/đôi rõ ràng trước khi nhập range; NTRP không biến thành DUPR hoặc hạng cộng đồng. Source/version khác không được coi là khớp.
6. **PASS local — định lượng.** Pace 5:30–6:30/km thành 330–390 giây/km; parser/query/card thống nhất. Các ô mở ra trống, một bound được phép trong query, khoảng dùng overlap. Cự ly tối đa dùng ≤; tốc độ km/h, pace bơi /100m và thông số Carom có nhãn riêng. Write assessment vẫn đòi cặp đầy đủ.
7. **PASS local — no-filter/legacy.** Không chọn tiêu chí thì không tạo predicate. `unknown`/`any` của bản ghi không được dùng làm wildcard query. Range chỉ trả bản ghi có cơ sở khớp hoặc kèo mở mọi trình theo policy; newcomers không tự thành range thấp. Legacy/unknown chỉ được thêm bằng tùy chọn có nhãn và nhãn card riêng. Không remap Thi đấu cũ.
8. **PASS local — hợp đồng backend.** Input schema, sample matcher, SQL matcher và cursor/cache fingerprint dùng criteria V2. Không lọc lại một trang ở client để sửa kết quả SQL. Fingerprint sort format/metric/context; bỏ criteria rỗng. Test write conflict ngăn `game_choices.format` mâu thuẫn assessment; reschedule vẫn giữ guard/quyền/revision.
9. **PASS local — khu vực/bản đồ.** CTA mở map tương tác trực tiếp: desktop inline, mobile area-only dialog. Pan chỉ đổi camera; pin/radius là draft, cần Apply. Chưa tâm không apply radius rỗng. Draft khác applied thì ẩn marker cũ. Một map instance; marker chỉ là các kết quả đã tải, có chú thích phạm vi.
10. **PASS local — tên vùng/GPS.** Không còn control Toàn Việt Nam trong Discovery; Việt Nam vẫn là boundary backend. Chọn khu vực/Bỏ giới hạn khu vực/tên tâm + bán kính đúng ngữ cảnh. Chỉ explicit Tìm quanh đây mới dùng tâm GPS làm thô. GPS chính xác không vào API, storage, history, URL hoặc console. Từ chối/timeout/ngoài Việt Nam/độ chính xác kém/callback muộn được kiểm.
11. **PASS local — state và lỗi.** Back/Forward, detail→Back, giữ trang tải thêm/scroll khi đổi tab, refresh, cursor hết hạn, lỗi 429/503, đổi nhanh và response cũ bị hủy đã kiểm bằng browser. Reload khôi phục query đã validate trong history của tab; không lưu result/private profile/auth/GPS. Map lỗi vẫn tìm catalog và dùng danh sách được.
12. **PASS local — giữ chức năng và quyền.** Các test DB/Auth, hồ sơ ẩn/public, grant hết hạn, unsaved Link/Back/Forward, xin suất, hàng chờ, chat trực tiếp/chặn/báo cáo và Admin hiện hữu vẫn được chạy. Không đổi role/permission hoặc logic tuyển người theo vị trí. Không seed hoặc xin suất trên hosted.

## Dễ tìm chức năng

- **PASS theo browser assertions:** entry core thực sự visible trước advanced; một picker tới mức TB−/TB/TB+; không chỉ dò text trong DOM hidden. Trình độ/định lượng có lối vào riêng; tên vùng và bán kính luôn có chỗ hiển thị; marker phân biệt self/search/public.
- **Chưa đo usability người thật:** không biến số thao tác tự động hoặc test xanh thành số liệu dễ dùng/conversion. Tham khảo [NN/g progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/), [recognition](https://www.nngroup.com/articles/recognition-and-recall/) và [GitLab](https://design.gitlab.com/patterns/progressive-disclosure/) chỉ để chọn bố cục/độ sâu tương tác.

## Chất lượng thị giác và accessibility

- **PASS local:** Chromium + WebKit, 360/390/768/1024/1440, light/dark, 7 route mỗi tổ hợp (140 trạng thái route). Header/content alignment, bốn nav, refresh và không overflow toàn trang được assert. Time dialog giữ keyboard/focus/Apply trong viewport; map mở một instance ở các breakpoint.
- **PASS local:** Chromium tab zoom thật `chrome.tabs.setZoom(2)`, viewport CSS 1440→720, DPR 2, root font không đổi; 14 trạng thái route light/dark. Kiểm thêm picker trình và attribution/CTA map tại 200%. Reduced motion bật trong các lượt kiểm này.
- **Đã review ảnh thực:** layout trung tính, nhận diện xanh đậm, title 26/28px, các thao tác chính 44px, card ưu tiên môn/format/tên/giờ/sân/trình/chi phí/CTA. Tránh tên vùng dài làm toolbar mobile phình; system version không lặp trên card gọn, chi tiết vẫn giữ thông tin đầy đủ.
- **Chưa xác minh:** thiết bị vật lý, bàn phím ảo/permission UI hệ điều hành, người dùng với công nghệ hỗ trợ thực tế. Browser emulation và keyboard assertions không thay thế các kiểm tra này.

## Kỹ thuật và phát hành

`pnpm typecheck`, `pnpm build`, `pnpm test` (132 PASS, 0 FAIL, 0 SKIP), HTTP business/security, AA profile/journeys, discovery/GPS/navigation/paging/stale regressions và V2 browser/zoom/responsive có kết quả thực ở handoff/evidence. SQL unit dùng PGlite + PostGIS; HTTP dùng PostgreSQL protocol adapter của fixture và Auth/PostgREST giả lập cục bộ.

**NOT RUN theo phạm vi:** V2 Worker build/dry-run, hosted migration/Worker deploy/smoke/rollback. Đặc tả yêu cầu các bước này khi có chỉ thị phát hành sau. Không tính là PASS; không lấy kết quả Worker của AA trước đây thay cho V2.
