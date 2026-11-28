# SportMap V6 — bản cải tiến trên mobile

Worker `sportmap` nhận 100% traffic ở phiên bản `e448a980-ef97-402f-91e5-bd24d938b240` từ 18:00 ICT ngày 23/11/2026. Cloudflare ghi deployment `6fdd4c66-41fd-4998-9c9e-8d4ca81283a3`. OpenNext build `vdcEeNOW3TQJC81zEFLlt` được đối chiếu với commit `d4e99d8e7b39770654f18e37e97f62e1fd04fdba` trên nhánh `fix/gemini-audit`. [SportMap production](https://sportmap.dangthanhdat2372006.workers.dev/) · [Commit ứng dụng](https://github.com/Datdang06/Sport_Life/commit/d4e99d8e7b39770654f18e37e97f62e1fd04fdba) · [Biên nhận](receipt.json)

- Các nhóm thay đổi gồm tối ưu điều hướng và Live, bộ lọc Khám phá, Hộp thư, luồng hồ sơ và trợ lý Pino. Đợt này phát hành Worker. [Biên nhận Supabase từ đợt audit](../production-gemini-audit/README.md)
- Qua 12 lượt kiểm HTTP và 7 kiểm tra WebKit giả lập iPhone ở cả 0% và 100% traffic. Trình duyệt mở bộ lọc và form Góp ý qua Pino, trả focus về nút trợ lý khi đóng. Các probe production dùng phiên khách. [Kết quả theo URL](receipt.json)
- Trên Workerd cô lập, 20 lượt chuyển màn hình mất 2,1 giây ở WebKit giả lập iPhone và 1,0 giây ở Chromium. Sau khi làm nóng cache, mỗi lượt ghi nhận 0 RSC lặp và 1 POST Live khi dừng. TypeScript, Next build, Worker dry-run, 217 bài `pnpm test` và `pnpm test:auth` đều đạt. [Cách chạy lại](../../v6-runbook.md#tái-tạo-bài-kiểm-v6)

Pino dùng SVG/CSS tạo khối 3D. Phần tích hợp Rive/GLB và đo lỗi 1102 khi đăng nhập trên iPhone vật lý còn mở.

## Quay lui

Trong Cloudflare vào Workers & Pages → `sportmap` → Deployments và rollback về phiên bản **`3e86387b-8c5f-4e78-81d5-90c73bbe6d68`**. Build của bản trước là `6YPOW7Z79xybXj8aFyo0x`. Xác minh build trang Khám phá cùng các tuyến đăng nhập và chuyển hướng khách sau khi quay lui. [Hướng dẫn Cloudflare](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [Biên nhận bản trước](../production-gemini-audit/README.md)
