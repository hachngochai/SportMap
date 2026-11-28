# Discovery V2 — bằng chứng local

Tất cả ảnh và video lấy từ app thật chạy local, DB fixture riêng và Chromium/WebKit. Không seed, chụp dữ liệu riêng hoặc xin suất trên staging. Đây là bằng chứng tự động có review thị giác, không phải nghiên cứu usability với người tham gia.

Text evidence lưu newline LF thống nhất (log build chỉ bỏ khoảng trắng cuối dòng); nội dung kết quả giữ nguyên. [Manifest](manifest.json) ghi hash/size của các tệp, không tự hash chính manifest hoặc diff-stat.

- **Trước:** source AA `506d3ca`, build trong thư mục cô lập riêng. Cùng migration additive local nhưng flag V2 tắt; UI/nghiệp vụ app đúng bản AA gốc.
- **Sau:** source V2 tới `2cf5f8b`, kiểm thử `41ad3ad`; các thay đổi tiếp theo chỉ là tài liệu/bằng chứng.
- **Viewport:** Chromium 1440×844 và WebKit 390×844. Base fixture chụp hai phía giống hệt, hash SHA-256 `D3B5834C76202454C1CE1CA14E3093A9E48694D55DE40A652189A4A7FE873193`; [trước](before/fixture.json), [sau](after/fixture.json).
- Các kèo Đơn/Đôi/legacy/running dành cho kiểm tra được thêm vào DB local **sau** các ảnh base. Video và ma trận responsive có các fixture bổ sung này; không dùng chúng để giả lập số kết quả hosted.
- Ảnh map dùng nền công cộng thật OpenFreeMap, không vẽ sân hoặc đường giả. Camera trước/sau cố ý khác vì V2 fit dữ liệu đã tải; map trước mặc định góc nhìn AA. Snapshot chờ request và font; không xem các ảnh đó là phép đo tốc độ.

## Ảnh trước / sau cùng viewport và dữ liệu

- Desktop chưa chọn môn: [trước](before/1440-initial.png), [sau](after/1440-initial.png).
- Desktop chọn Cầu lông: [trước](before/1440-badminton.png), [sau](after/1440-badminton.png).
- Desktop picker trình: [trước](before/1440-skill.png), [sau](after/1440-skill.png).
- Desktop map: [trước](before/1440-map.png), [sau](after/1440-map.png).
- Mobile chưa chọn môn: [trước](before/390-initial.png), [sau](after/390-initial.png).
- Mobile chọn Cầu lông: [trước](before/390-badminton.png), [sau](after/390-badminton.png).
- Mobile picker trình: [trước](before/390-skill.png), [sau](after/390-skill.png).
- Mobile map: [trước](before/390-map.png), [sau](after/390-map.png).

## Hành trình và kết quả kiểm tra

[Video khoảng 8 giây](discovery-v2-journey.webm): môn → khoảng trình → ngày → map thật → chọn sân/tâm → áp dụng vùng → chi tiết → quay lại. Có nhịp dừng để nhìn thao tác; không đo latency. [Các bước](results/journey.json), [ảnh map thật trong video](after/390-real-map.png).

- [Core browser assertions](results/core.json), [log](results/core.log): entry visible, Đơn/Đôi, unknown label, namespace, pace, scoped Apply, reload, stale response, pan, marker trong lúc tile chậm, fit viewport và lỗi console/request. Chromium không có lỗi; WebKit chỉ ghi nhận cảnh báo không hỗ trợ `interactive-widget` của viewport, không có page error hoặc HTTP error.
- [Responsive](results/responsive.json): 140 trạng thái route (7 route × 5 widths × 2 themes × 2 engines), không overflow/alignment failure; kiểm thêm một map tại các breakpoint.
- [Native zoom 200%](results/native-zoom.json): tab zoom thật, 14 trạng thái route và picker/time/skill/map; không dùng CSS zoom để nhận native zoom PASS.
- [Log UI/recording](results/ui.log), [typecheck](results/typecheck.log), [production build](results/build.log), [132 unit/DB](results/unit.log), [SQL/TS/rollback](results/domain.log), [HTTP business/security](results/business-http.log).
- Regression: [hồ sơ và dirty navigation](results/profile.log), [navigation/paging/chat/hàng chờ/GPS](results/regression.log), [Leaflet tile fixture + lỗi tile](results/leaflet.log). Leaflet dùng tile fixture kiểm decode/state/fallback, không nhận live raster OSM PASS. MapLibre trong V2 dùng tile công cộng thật.
- [Diff stat so với base AA](results/diff-stat.txt); loại chính file diff-stat khỏi thống kê để tránh tự tham chiếu.

## Giới hạn

V2 chưa push/merge/deploy lên staging, chưa có Worker build/dry-run hoặc hosted smoke/migration/rollback V2. Không lấy kiểm tra Worker của AA làm PASS V2. Chưa kiểm thiết bị vật lý, OS permission UI/bàn phím ảo, email delivery hoặc usability người thật. Chi tiết contract, rủi ro, rollback và lệnh chạy ở [bàn giao](../discovery-v2-handoff.md), trạng thái từng nhóm ở [nghiệm thu](../discovery-v2-acceptance.md).
