# V4 — hợp đồng triển khai và mốc local trước phát hành

**Cập nhật sau: V4 đã hoàn thiện và deploy staging 19/11/2026 theo chỉ thị mới**, application `10186f9`, Worker `d2895830-40e5-423f-842c-061958ebd8c0`. Đọc [release hiện tại](ux-v4-staging-release-2026-11-19.md) và [evidence mới](ux-v4-release-evidence/README.md) cho migration, UI admin/avatar/native permission, số đo và hosted smoke. Nội dung bên dưới ghi mốc local trước phát hành: baseline staging `a6156fea298cb5c79f662c8cf75298fca06500fc`, nhánh `codex/ux-v4-search-detail-speed`, lúc đó hosted còn V3. Không dùng dữ liệu/tài khoản thật để lưu, tạo kèo hoặc logout trong QA.

## Thay đổi và nguyên nhân

- Hai ô tên/khu vực riêng của V3 được thay bằng combobox **Tìm môn, sân hoặc khu vực**. Gợi ý nội bộ chia nhóm môn, điều kiện kết hợp, vùng, sân và kèo; chỉ lựa chọn rõ ràng mới chuyển từ khóa thành điều kiện. Chọn `cầu lông + vùng` xóa text đã chuyển, tránh AND lại toàn chuỗi và mất kết quả. Chọn môn riêng giữ phần tên còn lại; Enter không chọn gợi ý thì tìm tên nguyên văn. Chip xóa/sửa riêng, xóa vùng không xóa sân, đổi tab giữ điều kiện hợp lệ. Tab Sân có venue ID riêng và không nhận time/level của kèo.
- Suggestions dùng SQL trước LIMIT, chuẩn hóa dấu/đ/khoảng trắng và alias từ catalog; giới hạn input/kết quả, debounce 220ms, AbortController + guard kết quả cũ, cache 30 mục/60 giây chỉ dữ liệu công khai. Không gọi Nominatim autocomplete. Geocoder địa chỉ/map vẫn là thao tác riêng.
- Phản hồi định vị trước đây nằm trong phần trợ giúp dễ bị khuất. Nay pending/error/success ở trong canvas đang nhìn thấy, có hướng dẫn Chrome/Safari, Thử lại và Chọn khu vực thủ công. `getCurrentPosition` được gọi bởi nút, có native timeout và watchdog 13 giây; đổi quyền rồi quay lại được kiểm tra, request cũ/đóng map mất hiệu lực. GPS chỉ ở client; xem chấm xanh không apply filter. Không khẳng định website buộc hộp quyền hiện lại. Chú giải nằm ngoài khung canvas; thông báo chừa chỗ attribution, giữ hai nút xử lý luôn hiện và chỉ cuộn hướng dẫn dài.
- Chi tiết kèo đọc địa chỉ/môn qua public projection, có fallback thể thức/thời lượng/mô tả/lưu ý chưa cung cấp. Chủ kèo qua RPC theo tài khoản hiện tại, chỉ có tên/profile URL/avatar khi quyền hiện hành cho phép; anonymous/hidden/blocked/mất profile không nhận auth ID hoặc private note. Link avatar vẫn kiểm quyền tại API ảnh. Phần quyền/organizer được render trên server cùng nội dung chi tiết.
- V3 detail có các bước kiểm host/chat/report nối tiếp. Nay một RPC context, cover/session độc lập chạy song song. Không thêm loading boundary cho detail/chat/join: candidate streaming bị loại sau khi đo thấy chậm nội dung hoàn tất. Card phản hồi pending ngay, CTA giữ đích riêng. Card và đích Khám phá chỉ prefetch theo hover/focus/touch có chủ đích; main nav không prefetch các đích riêng tư sau khi candidate này làm chậm lượt đo. Ngân sách tối đa 2/10 giây và tôn trọng save-data/2g; picker giờ/trình độ tải khi mở. Không cache dữ liệu quyền giữa các tài khoản; mutation xin suất vẫn kiểm trạng thái/suất/revision thật.
- Thêm `/venues/propose` và `/admin/venues`: hàng chờ riêng, xác thực/rate limit/idempotency; không tự tạo sân công khai. Quản trị viên đối chiếu nguồn/quyền sử dụng/tọa độ/môn/trùng lặp rồi duyệt atomically, có revision và provenance. Sân có kèo tương lai chặn sửa vị trí/đóng âm thầm; trường hợp trùng cần quyết định gộp. Công cụ duyệt JSON dành cho quản trị viên, chưa phải portal xác minh chủ sân.

## Dữ liệu và cập nhật catalog

[Kiểm kê chỉ đọc](ux-v4-evidence/catalog-audit.json) trên V3 hosted: **34 tỉnh/thành, 3.321 xã/phường, 11 sân công khai**, tất cả 11 sân ở TP.HCM; 2 cầu lông, 2 bóng đá, 5 pickleball, 2 bơi. Có nguồn OSM đã duyệt cho 11 sân, không có cặp trùng tên trong 250m theo phép kiểm hiện tại. Đây là kiểm kê, không phải xác nhận mọi sân còn hoạt động hoặc không còn trùng tên/alias khác.

Catalog hành chính `vn-2026-11-17-8b78ba5` từ [snapshot nguồn](https://github.com/thanglequoc/vietnamese-provinces-database/tree/8b78ba5118715e1fa81769286724db79346abf52), archive SHA256 `3e44d87ec775fea9159b2d8625add8d81aa7ea1dc8fe0d89b772b34d488353ee`. Geometry tham khảo, không phải ranh giới khảo sát pháp lý. Alias chủ yếu tên tiếng Anh và một số tên TP.HCM; **familiar district coverage vẫn 0**. Phường Thủ Đức hiện hành không đại diện toàn vùng thành phố/quận cũ. Fixture “Thủ Đức (vùng fixture)” chỉ phục vụ test, không nhập hosted.

Đã kiểm metadata file upstream, chưa đối chiếu/duyệt geometry mới, chưa tự cập nhật nguồn. Quy trình cập nhật:

1. Pin revision/license/checksum mới; adapter `scripts/prepare-vietnam-regions.py` tạo candidate NDJSON riêng. Không thay hằng số/checksum cũ để bỏ qua xác minh.
2. `python scripts/plan-region-update.py current.ndjson candidate.ndjson --output plan.json` chỉ lập diff/hash/version. Xóa hoặc tái sử dụng ID bị chặn; đổi parent/geometry phải review membership/legacy. Giữ reference ID, lưu lịch sử nguồn; không suy alias quận/huyện bằng contains địa chỉ hay tâm tỉnh. Mapping không 1–1 cần phạm vi/geometry được xác minh riêng.
3. Thử transaction/import và các fixture biên/legacy/rollback trên DB local, kiểm old app vẫn đọc được, review URL version cũ trả lỗi có hướng dẫn. Migration/operator update additive có backup/receipt; không xóa city/profile để thay catalog. Hosted chỉ thực hiện sau chỉ thị phát hành riêng.

Danh mục vùng, tìm địa chỉ và danh mục sân tiếp tục tách biệt. `scripts/audit-catalog.sql` kiểm kê vùng/môn, nguồn, ngày duyệt, trùng lặp và hàng chờ sau migration V4. Mở rộng dữ liệu sân theo nguồn được phép, duyệt từng cơ sở; không tuyên bố phủ toàn quốc từ seed/OSM. Empty dùng “Chưa có sân được cập nhật ở khu vực này”, có mở rộng vùng/đề xuất sân.

## Chạy local và migration

Node 24.22.2, pnpm 11.25.0, Next 16.4.5. Từ gốc repo: `pnpm install --frozen-lockfile`, cấu hình từ `.env.example` cho DB/Auth local riêng, `pnpm dev`. Không trỏ app QA ghi vào hosted.

Hai migration mới, giữ nguyên mọi migration đã phát hành:

- `20261118000100_ux_v4_game_context.sql`: public facts + authenticated context.
- `20261118000200_venue_proposals.sql`: queue/provenance + propose/review RPC/RLS.

Cần áp migration **trước** app V4 trong một lần phát hành được cho phép. Rollback app về V3 trước rồi dùng hai file tương ứng trong `supabase/rollback/`; chỉ thu hồi API mới, giữ queue/provenance/reference/data. Test rollback không xóa dữ liệu. V4 chưa có compatibility flag để chạy thiếu migration.

Review synthetic không cần hosted credentials: chuẩn bị catalog như V3, `pnpm build`, rồi `pnpm review:ux-v3`. Lệnh dùng production artifact, disposable DB/Auth loopback; URL và hướng dẫn dừng ở `.local/qa/ux-v3/review-ready.json`. Không chạy build khi server/test đang đọc cùng `.next`.

```powershell
pnpm typecheck
pnpm test
python scripts/test-region-update.py
pnpm build
pnpm test:auth
$env:SPORTMAP_AA_UI='1'; $env:SPORTMAP_V2_UI='1'; $env:SPORTMAP_V3_UI='1'
$env:SPORTMAP_V4_UI='1'; pnpm test:auth
Remove-Item Env:SPORTMAP_V4_UI
pnpm test:auth # hồi quy V3
$env:SPORTMAP_V3_FAILURES='1'; pnpm test:auth
Remove-Item Env:SPORTMAP_V3_FAILURES
```

Worker Linux: `pnpm cf:build`, `pnpm cf:dry-run`, rồi `SPORTMAP_AA_UI=1 SPORTMAP_V2_UI=1 SPORTMAP_V3_UI=1 SPORTMAP_AA_WORKER=1 SPORTMAP_V3_WORKER_HTTP=1 pnpm test:auth`. PostgreSQL17/PostGIS container riêng, reader riêng, native workerd/Hyperdrive local; Auth/PostgREST synthetic. Không coi dry-run cấu hình sample là deploy staging.

Kết quả cuối, số liệu hiệu năng, ảnh đã xem và giới hạn: [bằng chứng V4](ux-v4-evidence/README.md). Không đánh dấu phần chưa chạy hoặc mô phỏng thành kiểm điện thoại/hosted thật.
