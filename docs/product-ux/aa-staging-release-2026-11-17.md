# AA — phát hành staging ngày 17/11/2026

Theo chỉ thị trực tiếp của chủ dự án, đã phát hành toàn bộ AA lên [SportMap staging](https://sportmap-staging.dangthanhdat2372006.workers.dev/). Đây là phát hành thật, không phải ảnh fixture local hay chỉ push Git.

- Source ứng dụng: `46957d5f3890d64bcf6c117419b29b173015248d`, nhánh `staging`.
- Worker: `sportmap-staging`, phiên bản `b797e2db-2209-404e-b3c2-5a669ddb420f`, nhận 100% traffic.
- Deployment: `802ded63-5e97-4e5a-b988-54ad6f1510ad`, lúc `2026-11-17T03:28:21Z` (10:28 giờ Việt Nam).
- Phiên bản Worker trước: `efd8656d-2558-4165-8ec7-baf8e9dce814`, source đã phát hành `b400f34`.
- Tag Git giữ nhánh trước AA: `staging-before-aa-20261117`, source `781e045`. Git tag và Worker version là hai mốc riêng.

## Database và cấu hình

Đã đối chiếu ledger hosted với source; chỉ thiếu đúng ba migration `20261117000100`, `20261117000200`, `20261117000300`. Áp dụng cả ba cùng transaction, ghi migration ledger cùng transaction, giữ chính sách inactive trước khi app sẵn sàng. Không reset, seed catalog, xóa dữ liệu cũ hoặc sửa file migration đã phát hành.

Trước migration đã lưu snapshot dữ liệu của 50 bảng (schema SportMap, migration ledger, Auth users/identities), định nghĩa function và metadata schema/ACL ở thư mục Linux riêng quyền hạn chế; có bản sao ngoài thư mục release tạm tại `/root/sportmap-backups/pre-aa-*`. Đây là snapshot logic JSON + metadata, **không phải pg_dump, PITR hay backup Storage objects**. Provider hiện không có backup/PITR khả dụng. Snapshot, token, cookie, mật khẩu và config riêng không được đưa vào Git. Đường dẫn release/log private hiện được ghi trong `.local/aa-release-path`.

Đã đọc cấu hình trực tiếp trên Cloudflare và giữ nguyên 20 plain-text variables đang chạy, secrets, Hyperdrive ID, compatibility date/flags và chế độ Auth/Access. File pilot local cũ có một số cờ khác live nên không chép nguyên nó đè lên server. Thay đổi biến runtime có chủ đích duy nhất là `SPORTMAP_AA_ENABLED=true`. Capability DB xác nhận `{version:1,domainVersion:1,timeVersion:1,ready:true}`.

Preflight sử dụng kết nối PostgreSQL/TLS `verify-full` thật với một login ngẫu nhiên hết hạn nhanh, chỉ có membership discovery-reader và mặc định read-only/statement timeout 5 giây. Chạy script `check-pilot.mjs` hiện có, không sửa assertion để bỏ qua quyền. Các RPC, grants, capability và các Edge Function ảnh đang bật đều đạt. Login tạm đã revoke/drop trong finally; không đổi mật khẩu hoặc quyền của web reader thật. Truy vấn giả lập SET ROLE từ cổng quản trị bị từ chối nên không được tính là preflight PASS; kết quả lấy từ kết nối TCP/TLS này và Worker thực tế.

## Kiểm tra trước và sau phát hành

Checkout release riêng trên filesystem Linux, dependencies cài frozen/offline theo lockfile:

- `pnpm typecheck` — PASS.
- `pnpm test` — 129 PASS, 0 fail, 0 skip.
- `pnpm build` và `pnpm test:auth` — PASS; backend thử nghiệm cô lập, không dùng hosted cho unit/business fixtures.
- `pnpm cf:build` — PASS.
- Wrangler dry-run dùng **đúng pilot config staging** và `--keep-vars` — PASS trước deploy thật.
- Preflight đầy đủ khi capability bật — PASS; chỉ triển khai Worker sau bước này.

Smoke qua Worker/Supabase/Hyperdrive thật bằng hai tài khoản synthetic tạm:

- Đăng nhập email/mật khẩu thật, cookie Secure/HttpOnly/SameSite=Lax; không đổi tài khoản người dùng thật hoặc gửi email thử.
- Tạo hồ sơ qua Server Action v4: public preset chỉ lưu khi người dùng bấm Save; pace `5:30–7:00/km`, cự ly 5 km và lịch thứ hai `18:30–20:30` được roundtrip vào DB thật.
- Thành viên khác xem public projection với no-store; không thấy email chủ hồ sơ, auth ID hoặc private note. Guest bị chuyển về đăng nhập. Khi owner ẩn, reload của viewer không còn mở được hồ sơ.
- Bạn chơi/Hoạt động/Hộp thư render cho người đăng nhập; tài khoản thường không nhận menu hoặc dữ liệu admin.
- Bộ lọc Chạy bộ ngày mai 18–21 gửi đúng điều kiện mới và trả HTTP 200 qua Worker/Hyperdrive/PostGIS; horizon sai trả 400/no-store.
- Chromium desktop và WebKit iPhone 13 giả lập: bốn nav, list-first, dialog map/Escape, không overflow ngang, không có unhandled page error trong các luồng đã chạy.
- MapLibre trên staging tải **style và vector tile OpenFreeMap thật**. Vị trí browser synthetic hiển thị self marker khác search pin; định vị không query; Tìm quanh đây + Áp dụng mới gửi tâm thô `{lng:106.68,lat:10.8}`. Cặp GPS synthetic chi tiết không có trong application request bodies, storage hoặc history. Không dùng vị trí thực của chủ máy.
- Hai actor thử đã xóa, không tạo kèo/sân/demo catalog mới. Số tài khoản/kèo/hồ sơ trở về 68/44/61; không còn role preflight tạm.

Đối chiếu snapshot trước/sau: 61 hồ sơ giữ lựa chọn hidden/area/profile/vùng/lịch/ghi chú riêng; 241 khai báo môn giữ skill_level/preference legacy; 44 kèo giữ level/giờ/host/trạng thái; hai bản ghi ảnh giữ consent/owner/slot; admin và moderator cũ giữ nguyên. Các phép so sánh dùng khóa thật của từng bảng và chuẩn hóa định dạng timestamp, không log giá trị riêng tư.

Các lần chuẩn bị harness có lỗi kỳ vọng HTTP 201/streaming redirect, label admin dài hơn fixture và địa điểm mẫu không có trên hosted; đã sửa harness theo hành vi thực, giữ assertion tương ứng và chạy lại tới PASS. Không sửa source app để né các kiểm tra. Một lượt mở map gặp `ERR_NETWORK_CHANGED`, lượt chạy lại hoàn chỉnh tải tile thật và đạt các assertion.

## Bằng chứng

- [Deployment](aa-evidence/staging-release.json), [smoke hosted](aa-evidence/staging-smoke.json), [đối chiếu dữ liệu](aa-evidence/staging-data-preservation.json), [map thật và privacy](aa-evidence/staging-live-map.json).
- [Khám phá desktop](aa-evidence/staging-aa-discovery-Desktop-Chrome.png), [WebKit mobile](aa-evidence/staging-aa-discovery-iPhone-13.png), [map thật với GPS synthetic](aa-evidence/staging-aa-live-map-desktop.png).
- [Phần lịch/riêng tư owner đã lưu](aa-evidence/staging-aa-profile-desktop.png): chỉ chứa email và private note **synthetic của actor thử đã xóa**, không phải dữ liệu người dùng thật.

## Giới hạn

Mô hình chín môn đã được kiểm local/DB đầy đủ. Hosted hiện chỉ có địa điểm công cộng phù hợp cho Cầu lông, Pickleball, Bóng đá và Bơi. Bi-a, Tennis, Bóng rổ, Chạy bộ và Đạp xe chưa có venue phù hợp trong catalog hiện tại; màn tạo kèo hiện đúng empty state và lối rủ theo khu vực. Không seed venue giả để làm đủ checklist; không nhận đã hoàn tất chín hành trình tạo kèo trên hosted. Hồ sơ và cấu hình domain của các môn này vẫn dùng được.

Chưa kiểm điện thoại vật lý, bàn phím/permission UI hệ điều hành, usability người thật hoặc email delivery. Không chạy hosted load test. Chat/xin suất/hàng chờ có regression local đạt; lượt hosted này chỉ kiểm render/guard, không nhận đã chạy lại toàn bộ nghiệp vụ bằng các kèo công khai. Live OSM raster/Leaflet vẫn có giới hạn mạng trước đó; bản live hiện dùng MapLibre/OpenFreeMap.

Lần này đã deploy thủ công theo chỉ thị, không cấu hình tự deploy cho các lần push tương lai. API Builds hiện không đủ scope đọc, vì vậy không khẳng định integration đang bật/tắt.

## Quay lại bản trước

Giữ phiên bản Worker trước nêu trên để rollback; đảm bảo app AA đã tắt/quay về bản cũ rồi tắt `ready/profile_policy` trong singleton `sportmap.aa_capability`. Không drop cột assessments/weekly schedule hoặc xóa dữ liệu mới. Nếu cần khôi phục function cũ, dùng `supabase/rollback/20261117000100_aa_profile_policy.sql` sau khi tắt app AA; các rollback 2/3 chỉ tắt capability và giữ dữ liệu. Rollback function đã kiểm local, **chưa thực thi hosted trong lần phát hành thành công này**. Xem thêm [runbook AA](aa-handoff.md#rollback).

## Nhánh công việc tiếp theo: Discovery V2

**Cập nhật sau chỉ thị phát hành:** Discovery V2 đã merge/push `staging` và deploy; [bản ghi phát hành V2](discovery-v2-staging-release-2026-11-17.md) là trạng thái live hiện tại. Đoạn dưới giữ lịch sử lúc V2 mới hoàn thành local.

[V2 local](discovery-v2-handoff.md) phát triển từ `506d3ca` trên `codex/discovery-v2`. Không thuộc bản Worker AA đã deploy trong release này. Migration `20261117000400` và cờ `SPORTMAP_DISCOVERY_V2_ENABLED` chỉ được kiểm local, chưa áp dụng hosted. Giữ toàn bộ lịch sử triển khai/rollback AA nêu trên; phát hành V2 cần một chỉ thị riêng và bộ kiểm Worker/staging của V2.
