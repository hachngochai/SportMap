# SportMap V6 trên production

Ngày 22/11/2026 lúc 12:30 ICT, Worker `sportmap` chuyển 100% traffic sang V6. Mã được build từ `main` tại `70cdf30dfdb981a2b3af058579fce9254b854219`. Build Next/OpenNext `xgufic4izrXoMb5TICgsv`, Worker version `1ca77e05-a4a2-4517-a820-e198a19b48b0`, deployment `403513bb-2fd1-47a1-9814-9560f6eeee80`. [SportMap](https://sportmap.dangthanhdat2372006.workers.dev/) · [Biên nhận máy đọc](release-receipt.json)

## Kiểm phát hành

- Typecheck, build Next/OpenNext và Worker dry-run đạt. Cùng source trên checkout WSL đạt 205 bài unit/contract/DB và một bài Auth HTTP với 0 skip. Lượt WSL đầu bị hệ điều hành dừng vì hết bộ nhớ. Lượt chạy đủ suite với sáu CPU khả dụng đã hoàn tất.
- Đã kiểm checksum và danh mục bảng của bản sao PostgreSQL trước upgrade, gồm dữ liệu ứng dụng, Auth, metadata Storage và lịch sử migration. Năm migration V6 đã áp theo dry-run, đưa production lên 137 migration qua `20261122000100`. Bản sao giữ ngoài Git. [Biên nhận migration và checksum](release-receipt.json)
- Đã thử đúng build trên cùng Worker ở mức 0% traffic trước khi chuyển. Có biên nhận khi cờ V6 tắt, khi bật V6 và khi bật thêm Live và Góp ý. Worker giữ địa chỉ `workers.dev`, preview tắt, Hyperdrive, hai rate limiter, secret dọn ảnh và lịch dọn mỗi năm phút. [Cách Cloudflare chọn version khi kiểm](https://developers.cloudflare.com/workers/versions-and-deployments/version-overrides/) · [Biên nhận](release-receipt.json)
- Trên bản 100%, Khám phá, Đăng nhập, Đăng ký, Cài đặt và Góp ý trả 200. Cài đặt có đủ năm palette. Khách mở Hoạt động và hộp góp ý quản trị được chuyển đến đăng nhập. Ảnh góp ý trả 404 cho khách và API Live từ chối khách. DB và Worker đều báo ba khả năng V6 đã bật. [Biên nhận HTTP](release-receipt.json)

## Góp ý và quay lui

Người dùng mở **Cài đặt → Góp ý** hoặc trang Góp ý trực tiếp. Quản trị viên production dùng tài khoản hiện tại để vào **Quản trị → Góp ý**. Thành viên có thể xem phản hồi của phiếu mình gửi. Lịch kiểm inbox và mốc rà phiếu 90 ngày nằm trong runbook. [Góp ý](https://sportmap.dangthanhdat2372006.workers.dev/feedback) · [Hộp quản trị](https://sportmap.dangthanhdat2372006.workers.dev/admin/feedback) · [Vận hành góp ý](../../v6-runbook.md#hộp-góp-ý)

Smoke production giới hạn ở khách và yêu cầu đọc. Bằng chứng gửi, trả lời và quyền ảnh với hai tài khoản nằm ở lượt local cô lập. QA hosted vẫn tạm dừng. Thiết bị thật, usability, WAN đa vùng, email buổi chơi và diễn tập restore hosted vẫn theo checklist. [Bằng chứng local](../recheck-local/README.md) · [Checklist](../../v6-implementation.md)

Nếu phải quay lui, chọn version V5 `769a0f7a-02dd-4140-8d98-b11368506e1b` cho 100% traffic rồi tắt các cờ V6 qua SQL rollback. Dữ liệu V6 được giữ để có thể bật lại. [Runbook](../../v6-runbook.md#thứ-tự-bật-và-quay-lui) · [SQL quay lui](../../../../supabase/rollback/20261121000100_v6_profile_preferences.sql)
