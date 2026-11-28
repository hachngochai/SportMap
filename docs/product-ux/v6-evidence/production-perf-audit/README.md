# SportMap V6 — tối ưu tốc độ chuyển tab, rút gọn URL và giao diện PC

Worker `sportmap` nhận 100% traffic ở phiên bản `95b76c14-7c20-47fc-8c3c-a17ad01d14a7` từ 21:40 ICT ngày 23/11/2026. Cloudflare ghi deployment `35ec633b-3aed-4924-8157-01e8bda02281`. OpenNext build `CqPj2hvyOttU0WNOFUvee` được đối chiếu với commit `f71ba1313da1b9a18be6557799f681a3acd28bf5` trên nhánh `fix/gemini-audit`. [SportMap production](https://sportmap.dangthanhdat2372006.workers.dev/) · [Biên nhận](receipt.json)

- Các nhóm thay đổi gồm:
  - Tối ưu tốc độ chuyển tab, gộp đọc cờ quốc gia/capability vào 1 truy vấn SQL, song song hóa auth & tải dữ liệu server, `<Suspense>` cho Khám phá `/`, khử double-fetch & giữ badge Live ổn định, tắt auto-prefetch thừa, gộp SQL gợi ý tìm kiếm và sửa các lỗi phát hiện (`28e703d`).
  - Cố định đuôi URL khi chuyển tab và loại bỏ rò query/hash giữa các mục (`1ac6664`).
  - Rút gọn đuôi link các mục con sang dạng ngắn đọc được (`/?tab=venues`, `/?sport=...`, `/?view=all`, `/?q=...`, `/players?sport=...`, tương thích ngược với `?filters=` / `?search=` cũ) và tối ưu giao diện PC (`1280px`, header dính, thanh lọc Khám phá dạng card có nút Bản đồ inline desktop, lưới 3 cột kèo/sân/bạn chơi, bản đồ chia đôi cao hơn, card Đăng nhập/Đăng ký/Quên mật khẩu, lưới 2 cột cho Cài đặt/Hoạt động/Hộp thư/Lời rủ/Nhóm, hiệu ứng hover chuột) trong khi giữ nguyên bố cục mobile (`f71ba13`).
- Đợt này chỉ phát hành Worker, không đổi migration hay Edge Functions.
- Qua `pnpm typecheck`, `ux-v3.test.mjs` (13/13), `intent-destination.test.mjs` (8/8), `pnpm build`, `pnpm test:auth` và `pnpm cf:dry-run`.
- Qua **13 lượt kiểm HTTP** (kể cả `/?tab=venues`) và kiểm tra trình duyệt trên cả **WebKit iPhone 13 (390×664)** lẫn **Chromium PC (1440×900)** ở cả 0% canary và 100% production (không lỗi 5xx/1102, giữ nguyên cron `*/5 * * * *`, `workers_dev: true`, `preview_urls: false`, bindings và secrets). [Kết quả theo URL](receipt.json)

## Quay lui

Trong Cloudflare vào Workers & Pages → `sportmap` → Deployments và rollback về phiên bản **`4dfcd9ee-ddb5-48c1-a2c4-0d16412f2623`** (hoặc mốc mobile redesign **`e448a980-ef97-402f-91e5-bd24d938b240`**). Build của bản trước là `NaapFoJNqt6epYUe_DOS6`. Xác minh build trang Khám phá cùng các tuyến đăng nhập và chuyển hướng khách sau khi quay lui. [Hướng dẫn Cloudflare](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [Biên nhận bản trước](../production-mobile-redesign/README.md)
