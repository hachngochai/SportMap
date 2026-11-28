# Bản vá chuyển tab SportMap V6

Ngày 22/11/2026 lúc 13:19 ICT, Worker `sportmap` chuyển 100% traffic sang bản vá. Commit build từ `main` là `9b020e532d5a2e6fb43d60ea7d553395c347e383`, build `ul1Dm45pZBm8zhYWSzWJk`, Worker version `91303d24-158d-46a4-b580-6db531136976`, deployment `3963dda0-99de-44d6-935f-30c501ec66fc`. [SportMap](https://sportmap.dangthanhdat2372006.workers.dev/) · [Biên nhận](receipt.json)

## Lỗi và thay đổi

Người dùng gặp 1102 ở `/players` lúc 12:51 ICT. Workers Analytics ghi 25 invocation vượt tài nguyên trong cửa sổ sau khi phát hành V6 và ba invocation trong phút xảy ra sự cố. Đã tạm dừng live khi chẩn đoán. Một lỗi vượt tài nguyên vẫn xuất hiện sau khi tạm dừng, nên bản vá giảm tải cả tại trang và khi đổi tab. [Lỗi 1102 Cloudflare](https://developers.cloudflare.com/workers/observability/errors/) · [Cửa sổ đo](receipt.json)

- Trang Bạn chơi gom bảy lượt đọc dữ liệu của người dùng vào một RPC. Lượt đọc chi tiết dùng chung với header. Danh mục thể thao, thành phố và giới hạn bản đồ dùng một truy vấn SQL. Khách vào trực tiếp các tuyến chính đã xác định chuyển đến đăng nhập từ Worker. [RPC](../../../../supabase/migrations/20261122000200_v6_player_page_snapshot.sql) · [Lớp đọc dữ liệu](../../../../apps/web/src/modules/players/service.ts)
- Điều hướng bỏ tải trước trên thanh tab. Khi một trang còn tải, lần bấm cuối cùng được giữ để điều hướng tiếp. Back giữ mục con đã xem. [Điều hướng](../../../../apps/web/src/app/primary-nav.tsx)
- Production dùng snapshot định kỳ cho live trên Workers Free. Mỗi request lấy một snapshot. RPC xác thực phiên và quyền mỗi lần đọc. Trình duyệt có Web Locks dùng chung snapshot giữa các tab cùng phiên, và các tab đã tải bản cũ tự chuyển qua fallback. [Runbook](../../v6-runbook.md#luồng-cập-nhật-và-kiểm-tra-tải)

## Xác minh

- 205 bài tự động, Auth HTTP và bốn bài PostgreSQL native đạt. Chromium desktop và WebKit mobile trên Workerd cô lập kiểm bấm dồn, Back, lời mời, 12 lượt chuyển tab mỗi trình duyệt, chia sẻ snapshot và phiên hết hạn. Bộ V6 Chromium mobile kiểm thêm onboarding, gợi ý, giới hạn quyền chat, theme, bản đồ và hộp Góp ý từ gửi tới trả lời. [Bằng chứng](receipt.json)
- `SPORTMAP_BROWSER_SMOKE=1 pnpm test:auth` đạt trên Chromium desktop, Chromium Pixel 7 và WebKit iPhone 13 giả lập. Kịch bản giữ các bước chuyển tab, lỗi bản đồ và avatar, nhắn riêng, thao tác lời mời và làm mới suất hết hạn. Fixture được sửa để giữ đúng thuộc tính cookie, nhận RPC mới và dùng hình ảnh thử cho bài 404. [Bộ kiểm trình duyệt](../../../../apps/web/tests/auth-http.test.mjs)
- 24 lượt đọc khách ở bản 0% và 24 lượt trên bản 100% đều đúng kỳ vọng. Sau phát hành, quyền khách với ảnh góp ý và API live tiếp tục được từ chối. `workers.dev`, lịch dọn ảnh, Hyperdrive và các secret phục vụ ứng dụng đã được đối chiếu. Workers Analytics ghi 29 lượt thành công, 0 lỗi trong cửa sổ từ 13:19:47 đến 13:28:29 ICT. [Biên nhận](receipt.json)
- Bài chuyển tab có đăng nhập chạy trên dữ liệu thử cô lập. Production kiểm HTTP khách và số liệu Worker trong khoảng thời gian ghi ở biên nhận.

Lỗi 1102 tái diễn lúc 13:38:51 ICT khi người dùng mở hồ sơ từ gợi ý. Cửa sổ quan sát của bản vá này đã kết thúc trước đó. [Bản vá hồ sơ và số đo tiếp theo](../production-player-profile/README.md)

## Dữ liệu và quay lui

Schema production áp migration cộng thêm `20261122000200`. Kiểm quyền RPC, lịch sử 138 migration và checksum bản sao trước khi đổi phiên bản. Góp ý tiếp tục mở cho người dùng và quản trị viên. Nếu cần quay lui về Worker V6 `1ca77e05`, tắt cờ live ở DB trước khi chuyển traffic về bản đó. Giữ RPC cộng thêm và dữ liệu hiện có. [Vận hành và quay lui](../../v6-runbook.md)
