# Bằng chứng V4 — local, 18–19/11/2026

**Mốc lịch sử trước phát hành. V4 đã được hoàn thiện và deploy sau đó trong ngày19/11/2026:** xem [release](../ux-v4-staging-release-2026-11-19.md) và [evidence mới](../ux-v4-release-evidence/README.md). Các trạng thái “chưa deploy/chưa kiểm” bên dưới chỉ áp dụng thời điểm chốt bộ evidence này; UI admin/avatar, native permission và hosted smoke đã có kết quả mới riêng. Giữ số đo cũ để so sánh, không đổi lại thành PASS cho thời điểm chưa chạy.

V4 nằm trên nhánh `codex/ux-v4-search-detail-speed`, từ staging `a6156fea`. **Chưa push/deploy, chưa áp migration hoặc sửa dữ liệu hosted.** [Handoff](../ux-v4-handoff-2026-11-18.md) có file chính, migration/rollback và lệnh chạy local. [Source receipt](source.json) ghi commit, build ID và SHA256 nội dung ứng dụng; tài liệu/evidence không thuộc application hash.

[Check receipt cuối](results/checks.json) phân biệt PASS, MEASURED và phần chưa chạy. Remote `staging` kiểm lại vẫn ở `a6156fea`; [probe HTTP guest cuối](hosted-readonly-closeout.json) trả403 trong môi trường QA, nên không nhận đã xác minh lại runtime hosted. Worker V3 trong handoff là mốc phát hành đã ghi nhận trước đó.

## Kết quả đã chạy

- `pnpm typecheck`, `pnpm build`: PASS production Next 16.4.5, Node 24.22.2, pnpm 11.25.0. [Typecheck](results/typecheck.log), [build](results/build.log).
- `pnpm test`: **151/151 PASS, 0 skip**. [Log](results/full-suite.log). Có normalization/đ/alias/parent, search trước LIMIT, sparse V2, region/radius, privacy/blocked/hidden, profile atomic persistence/rollback, venue validity/idempotency và V4 organizer/queue/provenance/quota/revision. Đây là PGlite/PostGIS local, không phải hosted DB.
- `python scripts/test-region-update.py`: **4 PASS**; chặn xóa/tái sử dụng ID, phát hiện đổi geometry/nguồn và parent thiếu; plan không ghi DB. [Log](results/region-update.log).
- HTTP production mặc định: PASS signup/recovery/Auth/Origin/CSP/CSRF, tạo/tìm/xin/duyệt kèo và các route được bảo vệ. [Log](results/http.log).
- Hồi quy V3: PASS Chromium 1440 desktop, Chromium 390 touch và WebKit 390 touch; lưu hồ sơ qua UI → action → transaction → DB → reload, đổi city/pin, public/hidden, null schedule/3 môn chưa tự đánh giá, returnTo Finder, tạo kèo đúng sân/giờ sau reload, menu trên năm shell route và logout thực. Map bổ sung 320/360/430/768, desktop 1024/1440, landscape 844×390; không overflow, một instance, Cancel/Apply/history/focus/scroll lock. [Receipt](results/v3-browser.json), [log](results/v3-browser.log).
- Lỗi có chủ đích: PASS Chromium/WebKit touch390 — suggestions stale và 503, region version sai, provider/style/tile lỗi vẫn dùng place/radius, profile network/RPC system/session error giữ draft và DB không lưu nửa, tạo kèo lỗi transport giữ draft. [Receipt](results/failures.json), [log](results/failures.log).
- V4 browser: [receipt](results/v4-browser.json), [log](results/v4-browser.log). Một ô tìm ở cả hai tab, compound môn+region được xác nhận rồi bỏ text, venue chưa có game, dấu/đ và chip riêng, reload/Back, keyboard option/IME, organizer quyền hiện hành/ẩn và không lộ private note; đề xuất qua UI tới DB; CTA touch đúng route; kèo hủy/đầy ngay trước submit; đổi actor/logout/Back không giữ quyền cũ. GPS prompt/denied/granted/timeout/unavailable/unsupported/watchdog/callback muộn **được mô phỏng**, không phải hộp quyền OS thật. Không gửi exact GPS trong request bodies quan sát được.
- V4 lặp trên Leaflet: PASS cùng ba context desktop/Chromium touch/WebKit touch. [Receipt](results/leaflet.json), [log](results/leaflet.log). Cả hai provider kiểm thêm 320/360/430px khi bị chặn vị trí: Thử lại/Chọn khu vực thủ công nằm trọn trong viewport, hướng dẫn dài cuộn riêng, attribution không bị overlay che và anchor được tap để điều hướng thật tới trang ngoài đã stub. Không force click/JS click; không gọi đó là kiểm website của nhà cung cấp.
- Worker: PASS `pnpm cf:build`, `pnpm cf:dry-run` và native **workerd/OpenNext → Hyperdrive local → PostgreSQL17/PostGIS trong container riêng**, synthetic Auth/PostgREST. Reader riêng theo quyền sẵn có; full catalog 3.355, suggestions/SQL, validation, guest public facts, owner context, profile action/persist/reload. [Receipt](results/worker.json), [log](results/native.log). Không suy dry-run cấu hình sample thành triển khai staging.

Các lượt debug fail ở `.local/qa/ux-v4/` không bị đổi thành PASS: lỗi draft compound, thiếu facts trên detail, prefetch bị hủy khi reload WebKit, candidate streaming chậm và overlay che attribution đều được lưu, sửa hoặc loại bỏ. WebKit vẫn có cảnh báo `interactive-widget` không hỗ trợ; các lượt journey PASS không có unhandled page errors. OpenNext cảnh báo Node middleware experimental và duplicate keys trong bundle; unit có module-type warning cũ. Không bỏ assertion lỗi để có kết quả xanh.

## Hiệu năng trước/sau

[Raw trước](performance-before.json), [raw sau](performance-after.json), [summary](performance-summary.json), script `apps/web/scripts/measure-ux-v4.mjs`. Mỗi bản 24 lượt: 3 context độc lập × cold/warm × guest/member × desktop/mobile. Chromium 158.0.8127.18; desktop1440×844 không throttle, Pixel7 emulation mobile **90 ms latency, 200.000 byte/s, CPU4×**. Server production Next, DB/Auth synthetic loopback; không có WAN tới DB, map không mount, không phải benchmark hosted/điện thoại thật. Member login làm ấm shared shell trước lượt “cold”.

Tính từ click/Enter đến nội dung đích qua hai animation frames; phản hồi trung gian đo riêng bằng mutation observer. Chờ đúng heading trang đích, không tính heading cũ. Chi tiết V4 chờ cả organizer/actions. Median dưới đây gộp 6 cold/warm của mỗi nhóm, đơn vị ms:

- Desktop guest: mở kèo **84,9 → 58,4**; Back **136,1 → 62,6**; chuyển mục **92,8 → 61,7**; tìm kiếm **69,6 → 49,3**.
- Desktop member: mở kèo **144,2 → 60,9**; Back **160,1 → 77,9**; chuyển mục **378,5 → 600,8**; tìm kiếm **89,6 → 46,8**.
- Mobile guest mạng chậm: mở kèo **310,6 → 308,4**; Back **236,6 → 259,1**; chuyển mục **449,8 → 425,5**; tìm kiếm **228,0 → 202,3**.
- Mobile member mạng chậm: mở kèo **302,5 → 329,6**; Back **246,4 → 259,9**; chuyển mục **604,1 → 365,1**; tìm kiếm **227,4 → 211,3**.

Card trước không có feedback trung gian mà harness nhận diện; sau có feedback ở cả24 lượt, median desktop khoảng4–5 ms/mobile26–29 ms. **Không nhận tất cả thao tác nhanh hơn:** mobile mở kèo gần baseline, Back chậm hơn14–23 ms trong lượt đo này; desktop member chuyển Bạn chơi chậm hơn222 ms, chưa xác minh nguyên nhân; cold mở cải thiện nhưng warm chậm hơn, xem raw. Cỡ mẫu nhỏ, không kết luận thống kê hay hứa hết delay. Selective prefetch tăng khoảng1–2 request trên toàn chuỗi thao tác; không báo là đã giảm mọi request.

JavaScript ban đầu decoded **756.494 → 758.429 byte (+0,26%)**, không đạt giảm bundle tổng trong lượt đo. Picker tải theo nhu cầu nhưng phần UI tìm kiếm mới có chi phí. `Content-Length` bằng0 ở các response chunked nên **không dùng trường đó làm tổng network bytes**. Không có claim payload giảm hoặc query DB nhanh hơn từ chỉ số này.

Một candidate loading/streaming đã làm chậm rõ việc chờ nội dung đầy đủ (mobile guest khoảng775 ms); candidate đó bị loại. Bản cuối giữ phản hồi card tức thì, một RPC context thay các RPC host/chat/report tách rời, phần độc lập song song và prefetch có ngân sách. Candidate prefetch main nav các trang riêng tư cũng bị thu hẹp sau lượt đo829 ms ở desktop member; bản cuối chỉ warm card/Khám phá công khai. Giữ raw [streaming bị loại](performance-streaming-rejected.json) và [prefetch riêng tư bị thu hẹp](performance-private-prefetch-rejected.json). Vẫn kiểm permission, trạng thái, revision và số suất tại thao tác cuối. Các phép đo không đưa GPS hoặc dữ liệu tài khoản thật vào log.

## Ảnh và trace

- [Mobile trước V4](before-mobile.png), [mobile sau V4](after-mobile.png) cùng nhóm tiêu chí cầu lông/TB−–TB+/ngày mai/TP.HCM; thời điểm fixture khác nhau. Ảnh trước lấy từ evidence V3, không giả chụp lại hosted trước.
- [Gợi ý desktop](desktop-suggestions.png), [gợi ý mobile](mobile-suggestions.png), [chi tiết kèo](mobile-game.png), [quyền vị trí](mobile-location-denied.png). Dữ liệu synthetic, familiar “Thủ Đức (vùng fixture)” không đại diện catalog production.
- [Attribution MapLibre](mobile-attribution-maplibre.png), [attribution Leaflet](mobile-attribution-leaflet.png): feedback còn chừa chỗ cho provider; nút phục hồi quyền không nằm trong phần hướng dẫn cuộn.

Đã mở và xem lại ảnh bằng công cụ xem ảnh. Trace chứa session synthetic được giữ ở `.local/qa/ux-v4/browser/`, `.local/qa/ux-v4/leaflet-repo/.local/qa/ux-v4/leaflet/`, `.local/qa/ux-v3/after/` và `failures/`; chỉ commit [manifest hash](trace-manifest.json), không commit session/trace ZIP. Provider thật nhưng style trống/raster1px được mock để kiểm tương tác; không gọi đó là basemap live.

## Giới hạn còn lại

- Duyệt đề xuất bằng admin đã kiểm SQL/RPC/rollback; chưa chạy hành trình duyệt qua UI admin hoặc upload avatar mới trong bộ browser V4.
- Chưa điện thoại thật, Safari/Chrome trên thiết bị vật lý, bàn phím OS hoặc hộp cấp quyền hệ điều hành. WebKit touch emulation không phải iPhone thật; viewport thấp chỉ kiểm layout.
- V4 chưa hosted smoke/deploy. Hai migration cần trước app, có rollback giữ dữ liệu; không nhận bản staging công khai đã sửa V4.
- Độ phủ sân chỉ11 sân TP.HCM tại lần [audit chỉ đọc](catalog-audit.json); chưa xác minh đủ nguồn/hoạt động toàn quốc. Alias vùng quận/huyện cũ có geometry đã duyệt còn thiếu; familiar coverage0. Metadata upstream mới chưa phải geometry đã kiểm duyệt. Quy trình queue đã có, chưa có portal xác minh quyền sở hữu sân.
- Hiệu năng là một bộ đo local có giới hạn nêu trên; desktop member chuyển Bạn chơi, mobile Back và initial JS còn cần tối ưu tiếp nếu số liệu hosted lặp lại. Không tải trước mọi card hoặc bỏ kiểm quyền để cải thiện số đo.
