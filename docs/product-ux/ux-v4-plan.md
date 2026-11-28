# V4 — kế hoạch thực thi local, 18/11/2026

Baseline sạch `staging` và remote `a6156fea298cb5c79f662c8cf75298fca06500fc`, application V3 `525ca94`. Nhánh `codex/ux-v4-search-detail-speed`. Chỉ thị deploy V3 trước đó không phải quyền phát hành V4; làm local trước, không sửa dữ liệu hosted.

1. Đo production V3 với fixture DB/Auth synthetic: mở chi tiết, Back, chuyển mục, tìm tên, khách/thành viên, desktop/mobile mạng chậm, cold/warm. Ghi riêng phản hồi thao tác và nội dung hoàn tất, requests/payload, query count và không mount map khi chưa mở. Cùng harness/fixture/throttle/samples khi đo sau.
2. `modules/map` + API suggestions: một combobox, nhóm môn/vùng/sân/kèo, nhận diện môn từ alias được kiểm soát để gợi ý kết hợp người dùng xác nhận; giữ query còn lại tách sport/region/venue. Hủy/debounce/stale, IME/keyboard, bounded server SQL, URL/history/chips và semantics hai tab.
3. `use-device-location`, controls và provider: trạng thái hiện trong viewport ngay cạnh nút; gọi geolocation thật khi bấm, timeout/cancel/lifecycle và hướng dẫn quyền đúng browser, retry/manual, không apply GPS ngầm.
4. Game detail: projection server/RPC có quyền cho organizer và avatar/link, fallback không rò ID; địa chỉ/môn/giờ/chi phí/lưu ý thiếu ghi rõ. Đo/giảm waterfall; selective intent prefetch, loading/streaming và card pending, không bỏ kiểm quyền cuối hoặc cache dữ liệu riêng giữa tài khoản.
5. Catalog: kiểm nguồn/version/coverage, quy trình cập nhật alias/geometry giữ reference; kiểm kê venue theo vùng/môn; đường đề xuất/sửa có queue/kiểm duyệt/rate limit/idempotency, không tự xuất bản. Lifecycle/dedup/source/date và empty trung thực. Migration additive + rollback, không sửa migration đã phát hành.
6. Unit/contract/PostGIS/browser/privacy/regression V3, perf cùng điều kiện trước/sau, typecheck/full suite/build/native Worker; ảnh/trace xem lại và handoff ghi rõ local/hosted, mô phỏng/thiết bị thật, khoảng trống dữ liệu/test.
