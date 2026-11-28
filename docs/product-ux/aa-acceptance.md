# AA — đối chiếu đầy đủ yêu cầu 1–15

Cập nhật sau đối chiếu: **AA đã phát hành staging ngày 17/11/2026**, source `46957d5`, Worker `b797e2db-2209-404e-b3c2-5a669ddb420f`. [Nghiệm thu hosted và giới hạn thực tế](aa-staging-release-2026-11-17.md). Checklist local và các ngoại lệ bên dưới được giữ làm lịch sử; trạng thái “chưa deploy” đã được thay bằng báo cáo phát hành này, còn thiết bị/người thật, email delivery và venue coverage vẫn có giới hạn rõ ràng.

Đối chiếu source và fixture local trên nhánh `codex/ux-product-coherence`, nền staging `781e045`. Ngày 17/11/2026, chủ dự án đã chỉ thị merge toàn bộ AA vào `staging`; mốc trước merge được giữ bằng tag `staging-before-aa-20261117`. Trạng thái PASS dưới đây chỉ áp dụng phạm vi local đã chạy. [Kết quả test, trạng thái Git/runtime, migration và rollback](aa-handoff.md) ghi rõ môi trường và giới hạn. Chưa deploy/migration hosted; các mục dưới đây là ghi nhận nghiệm thu local trước khi merge, không phải smoke web đang chạy.

Đối chiếu lại file chuẩn `D:\SPORT-LIFE-UX-PROMPT-CODEX-6.1-SOL.txt` ngày 17/11: giống hệt bản `aa-prompt.txt`. Đã phát hiện và sửa bổ sung lỗi inline của editor chưa gắn từng trường và hai nút cùng bỏ trình độ trong empty state; checklist trước lượt này mô tả phần đó quá rộng. [Ghi nhận và phạm vi kiểm lại](aa-handoff.md#đối-chiếu-lại-bản-aa-người-dùng-chỉ-định). PASS dưới đây không đồng nghĩa thiết bị thật, live tiles hay hosted đã được nghiệm thu.

1. **Nguồn sự thật/phạm vi — PASS local.** Dùng `D:\sport_map_vibe`, nhánh riêng từ staging; đã kiểm remote/working tree, đọc AGENTS/architecture/security/plan/testing và Next docs cài sẵn. Không dùng main làm chuẩn, không reset thay đổi người dùng. Giữ stack, chat/participation/admin và các endpoint cũ. Không phát hành khi chỉ có yêu cầu hoàn thiện local.

2. **Mục tiêu sản phẩm — PASS triển khai.** Thẻ kèo ưu tiên thông tin quyết định; chọn môn trước hệ trình độ; điều khiển phụ trong dialog/section. DeviceLocation khác SearchCenter/PlayerPlayArea/PublicVenuePoint. Không tạo booking, thanh toán, feed hoặc verified rating giả. Hiệu quả tìm được kèo thực tế chưa được khẳng định bằng conversion hay khảo sát không có người tham gia.

3. **Đối chiếu hiện trạng — PASS.** Audit/baseline/wireframe được lưu trước sửa. mapReturn, refresh trùng, dock và level chung đã được thay có kiểm chứng; giữ ưu điểm provider contract, pagination, scroll memory, stable gutter và opacity/reduced motion. Không lấy nhận xét thiết kế làm số liệu hiệu năng.

4. **Điều hướng — PASS.** Bốn nav chính; avatar/tên dẫn `/account`; menu gọn, admin/moderator theo RPC server. `/account/edit` tách form khỏi owner read view; `/players/profile` redirect với from/returnTo allowlist; login/bookmark cũ được kiểm. Public route `/players/[profileId]` có auth/noindex/private no-store, projection riêng không owner-only data.

5. **Khám phá/map/filter — PASS.** Danh sách kết quả là chính, map trong bộ lọc khu vực; không map/list dock/mapReturn. Country default không xin GPS. Radius 1/3/5/10 default3, quanh điểm chưa có tâm khóa Apply; catalog không giả làm geocoder toàn quốc. Pan/zoom chỉ camera. Draft/Apply/Cancel nguyên tử, quick filters ngay; abort/ignore stale, cursor reset, refresh giữ scope, tải thêm cùng query, recovery cursor rõ. Sân chỉ có thuộc tính sân. Back/Forward/detail giữ pages/selection/scroll; Explore là owner scroll riêng, không chồng thêm timeout/restore.

6. **Vị trí/quyền hồ sơ — PASS local.** Self GPS chi tiết tạm trong client, marker/vòng sai số/nút định vị44px; explicit Tìm quanh đây tạo coarse center, Apply mới query. Không watchPosition, không exact GPS vào API/storage/history/profile/log. Denied/timeout/unavailable/outside/imprecise và callback muộn đã kiểm. Public preset chỉ cho hồ sơ mới khi Save, opt-out trước Save; cũ hidden/area/profile và avatar/gallery consent giữ. Public bỏ group threshold và không mất card qua21s, nhưng open/avatar/contact kiểm hidden/block hiện tại cả grant cũ. Anonymous/radar không nới ngưỡng/expiry. Guest/owner/member/blocked và rollback được kiểm ở DB/HTTP.

7. **Thời gian — PASS.** Upcoming/today/tomorrow/weekend/date/range, giờ bắt đầu24h HH:mm, ngày/khung qua nửa đêm rõ, horizon30 ngày, [start,end), timezone theo sân. Lịch rảnh weekly nhiều ngày/khoảng/flexible/timezone; legacy preset không tự suy giờ, thiếu dữ liệu unknown. DB/TS boundaries, DST, overnight, query/cursor và availability roundtrip có test. Lịch thường rảnh không phải cam kết tham gia hoặc kiểm toàn thời lượng.

8. **Domain chín môn — PASS.** Catalog versioned cùng validator TS/DB; tích hợp profile/create/edit/query/card/detail/Finder. Pool8/9/10 khác Caromfree/3, self conventions có mô tả; cầu lông có mức/mô tả riêng; tennis self/NTRP chưa xác minh; DUPR2–8 singles/doubles, NR unknown; bóng đá5/7/11 và tuyển vị trí giữ; rổ3v3/5v5; chạy mm:ss/cự ly/mục đích/chờ; xe tốc độ/cự ly/địa hình/loại xe/nhóm; bơi kiểu/cự ly/pace100m/môi trường và giới hạn an toàn. Unknown/any/newcomers khác nhau. Legacy bốn mã không convert. Include unclassified là opt-in; NR đúng hệ/thể thức được thêm khi bật, khác hệ/version/source/format vẫn loại. Dữ liệu user gõ không tạo verified badge.

9. **Trang cá nhân — PASS.** Owner read view có tên/bio/vùng chơi/sports/domain/lịch/trust dữ liệu thật và unknown khi thiếu; account/email/private note/settings/delete/signout chỉ owner. Editor section/pending/error summary/field feedback/giữ input; guard Link + Back/Forward/multi-entry + beforeunload. Avatar lỗi có fallback, ảnh chỉ theo flag/consent. Public projection không email/auth ID/private note/settings/GPS/admin. CTA hoàn thiện theo trường thiếu, giữ return context sau Save; không ép upload ảnh hoặc khai hồ sơ để chỉ xem.

10. **Shell/visual/accessibility — PASS phạm vi fixture.** Shared PageContainer/PageHeader/skeleton/reserved avatar/map; font/tokens hiện có, 4 nav và không dock phụ; stable gutter giữ. 360/390/768/1024/1440 × Chromium/WebKit × light/dark, reduced motion và keyboard/focus/Escape/restore, không overflow/mép title lệch. Có native Chromium tab zoom200% + phép mô phỏng reflow/font; Leaflet/MapLibre có controls44px và list fallback. Đây không phải tuyên bố toàn bộ WCAG hay toàn bộ thiết bị thật đã nghiệm thu.

11. **Cải thiện bổ sung — PASS local.** Card duration/endtime chỉ khi có dữ liệu, cost rõ thiếu/actual; khoảng cách đường thẳng từ tâm đã chọn. Không diễn giải venue catalog thành sân trống giờ. Empty/network/no center/filter quá hẹp tách; country không hứa catalog phủ toàn quốc; fixture do hệ thống kiểm soát sửa tiêu đề nhất quán, không sửa nội dung user hosted. Trust/skill/schedule tách, không gộp thành điểm người chơi tốt. Không thêm analytics chứa địa chỉ/GPS/chat/profile người khác.

12. **A–E/plan/rollback — PASS local.** Plan/privacy/state/schema/dependencies được commit trước; baseline/wireframe, discovery, profile/GPS/policy, domain/time và QA đều có đầu ra chạy. Ba migration additive + rollback, app/DB gate hoàn chỉnh chống half rollout. Source trước AA vẫn query được khi gate tắt, API cũ giữ. Không kết thúc ở chặng B hoặc chỉ build rồi nhận đã xong.

13. **Tests/evidence — PASS local; ngoại lệ ghi rõ.** `pnpm typecheck`, `pnpm build`,129 unit/DB không skip; HTTP/browser business regression, AA UI, responsive/native zoom, Leaflet fixture/fallback. Worker local build/sample dry-run và runtime **Workerd + Hyperdrive + PostgreSQL/PostGIS thật** PASS, không hosted release; hai lượt runtime dùng container mới tự dọn, không chạm DB dev/QA có sẵn. Năm hành trình có số thao tác trước/sau với raw JSON và giới hạn nhiệm vụ trước chưa hỗ trợ; geometry/control counts/ảnh có phương pháp. Chưa có người tham gia usability hoặc thiết bị vật lý; không tạo dữ liệu giả thay thế.

14. **Nguồn chuyên môn — PASS trong phạm vi dùng.** USTA/DUPR/W3C được đối chiếu và dẫn ở handoff; mức cộng đồng/CLB được ghi là quy ước SportMap có version, không chuẩn quốc gia hay quy đổi liên hệ. 44px là quyết định thiết kế, không ghi AA bắt buộc44px. Rating nhập từ bên ngoài luôn chưa xác minh.

15. **Báo cáo — PASS.** Plan và checkpoints/commits, source/test references, ảnh trước/sau, diffstat, migration/rollback, lệnh local và trạng thái staging riêng trong handoff/testing. Mọi bước hosted chỉ là runbook chưa thực thi. Không hỏi lại quyết định đã rõ hoặc nhận đã kiểm thứ chưa chạy.

## Các việc phụ thuộc môi trường/người tham gia

- **Không thực thi theo phạm vi:** push/merge/deploy, hosted migration/rollback/smoke/load/seed; cần chỉ thị phát hành riêng theo AA. App staging hiện tại không phải bản AA local.
- **Không thể chứng minh bằng mô phỏng:** bàn phím ảo/permission UI hệ điều hành/điện thoại vật lý và usability người thật. Có đề xuất thử năm hành trình với người mới/người chơi kinh nghiệm khi có người tham gia.
- **Live raster OSM chưa xác minh:** kết nối từ môi trường này thất bại qua HTTP lẫn browser. Leaflet provider/state/privacy/tile-error fallback đã chạy bằng tile fixture; không nhận live street map PASS hoặc đổi staging provider để né lỗi.
- **Không có claim ngoài phép đo:** chưa có số conversion, thời gian hoàn thành người thật, cải thiện hiệu năng theo phần trăm hoặc catalog sân phủ toàn quốc.

## Nghiệm thu tiếp nối Discovery V2

Trạng thái phát hành AA hiện tại xem [release staging](aa-staging-release-2026-11-17.md); các ghi nhận chưa deploy ở phần lịch sử trên thuộc thời điểm nghiệm thu local AA. [Acceptance V2](discovery-v2-acceptance.md) ghi riêng contract search/picker/map, ba tiêu chí chức năng–tìm thấy–thị giác và phần chưa kiểm. V2 chưa phát hành; không dùng PASS local để nhận hosted PASS.
