# Admin V2 — audit và kế hoạch 15/11/2026

Baseline source `9907195`. Phạm vi: chỉ admin và backend phục vụ admin. Chưa có ảnh ClubLineUp đính kèm trong yêu cầu mới; triển khai theo mô tả trắng/emerald, không tuyên bố đã đối chiếu pixel ảnh chưa được cung cấp.

## Phase 0 — source đã đối chiếu

Next 16 App Router/React 19/TypeScript, Tailwind 4, lucide-react, font Be Vietnam Pro. Cloudflare/OpenNext, Supabase Auth SSR HttpOnly, PostgreSQL/PostGIS; Drizzle reader cho danh mục công khai. Không có thư viện chart hoặc virtualization. Admin dùng `/admin?tab=...` với layout giữ nguyên, streaming panel, pagination 25 dòng, RPC security definer; `/moderation` riêng theo quốc gia. Cookie/Origin, gateway rate limit và hook hạn chế đã có. Không có permission registry chi tiết hoặc role kế thừa; không suy quyền từ metadata. Ma trận quyền thực thi trong `admin-v2-permissions.csv`.

Điểm cần sửa: hàng tab chưa thành sidebar, theme toàn app đang ảnh hưởng admin; thiếu filter trạng thái, KPI điều hướng, Action Center và hoạt động gần đây; UI lỗi phụ thuộc error boundary chung; prefetch mọi tab không phù hợp yêu cầu mới không tải mục chưa mở. Thao tác đã có reason/confirm/audit và kiểm phiên bản kèo. Không có backend phân công report, bulk, export, cấu hình hệ thống, thông báo admin hoặc phê duyệt venue qua web. Venue import/review là quy trình operator riêng: không đưa nút verify giả vào dashboard.

Baseline kiểm gần nhất: UI đã prefetch 14–20ms, cold 378ms; GET toàn trang median 329ms. Đây là phép đo trước thay đổi V2, không cam kết bản V2 nhanh hơn nếu chưa đo lại. Bỏ tải trước tất cả mục theo yêu cầu mới là tradeoff: cold tab có skeleton, chỉ tải khi mở mục.

## Kế hoạch và quyết định

1. Foundation: shell/sidebar desktop thu gọn, drawer mobile, token scoped admin trắng–emerald, shortcut tìm kiếm theo mục hiện hữu. Giữ URLs/guards/data/actions cũ. Không sửa layout, theme, điều hướng hoặc nghiệp vụ User.
2. Dashboard: RPC additive riêng, KPI thật, số liệu tổng hợp có cửa sổ thời gian và hoạt động gần đây; không dựng active users/trend nếu chưa có event đáng tin. Không tải toàn bộ người dùng để tính chart.
3. Management: thêm lọc server qua API tương thích, detail/action drawer giữ URL filter và quyền cũ; không bulk nguy hiểm. Table/Map, clustering, nguồn venue pending chỉ triển khai sau khi API operator có hợp đồng công bố an toàn.
4. Permissions: giữ administrators toàn nền tảng và moderators theo quốc gia. Không tạo role mới chỉ để đủ danh sách; map thao tác tương đương, kiểm test trực tiếp SQL/RPC. Quyền operator bootstrap/admin cấp cao giữ nguyên.
5. Performance: bounded payload/pagination, loại prefetch thừa, giữ streaming/optimistic UI, không cache quyền dùng chung. Chỉ thêm index sau query plan chứng minh nhu cầu.
6. QA: typecheck/build, browser responsive, Auth/business regression, non-admin/role revoke, hosted read-only/QA-owned, rollback. Mỗi milestone commit/push; ghi rõ chức năng chưa triển khai.

## Rủi ro và rollback

Shell CSS chỉ scope `.admin-v2`, không đổi root theme hoặc User. UI có thể revert commit độc lập. API mới không đổi API cũ; rollback DB chỉ drop hàm additive sau khi rollback web, không drop bảng/dữ liệu/role. Cloudflare Access staging đang tắt theo yêu cầu trước; giữ nguyên trạng thái, không đổi lớp bảo vệ khác.

## Milestone V2 foundation + dashboard + management

Đã làm: sidebar desktop thu gọn/tablet icon/mobile drawer, topbar, tài khoản/đăng xuất, trả về User, palette trắng chỉ ở Admin, tìm nhanh theo phạm vi; dashboard sáu KPI thật, lịch kèo 7/30/90 ngày tổng hợp server, Action Center theo quyền, năm audit gần nhất. Bảng có filter server, search, 25 dòng và has_more thật; xử lý trong native dialog drawer, giữ query/filter/page sau thao tác. Chỉ hiện kiểm duyệt khi RPC xác nhận quyền. RPC V2 additive, API/role cũ giữ nguyên.

Đã kiểm: typecheck/OpenNext/dry-run; 118 DB/unit; browser/Auth trên Chromium/WebKit ở 320/768/1440px, drawer, menu mobile/Escape, Ctrl+K và trở lại User; kiểm role revoke/cold skeleton; DB xác minh filter, pagination 25+1 và rollback giữ tài khoản/quyền/API cũ. Không có script lint riêng trong package; không nhận đã chạy lint.

Chưa hoàn tất toàn Master: analytics tăng trưởng/active users (thiếu event nguồn), notification admin riêng, map/clustering/venue verify web (operator pipeline chưa có API an toàn), assignment báo cáo, bulk/export, role/permission registry mới, settings/system health và filter sheet chuyên dụng mobile. Không có menu/nút giả cho các mục này. Moderation dùng shell V2 chung, giữ thao tác/endpoint hiện hữu; links và quyền còn nguyên. Không gộp trạng thái lịch kèo thành chỉ số kèo được tạo.

Rollback: deploy lại Worker trước V2 (ứng dụng `66820f0`), sau đó chạy rollback `20261115000400` rồi `20261115000300`. Các hàm mới được drop, role/bảng/người dùng/kèo và RPC cũ không bị xóa. Migration đã được thử rollback trong DB cô lập trước hosted.


## Bổ sung sau kiểm trực tiếp

Dùng shell V2 chung cho `/moderation`, vẫn kiểm moderator ở server và trả 404 cho người thường. Moderator không phải platform admin chỉ có menu kiểm duyệt; không hiện tìm kiếm tài khoản/kèo/sân của Admin. Giữ nguyên phê duyệt ảnh/giải quyết báo cáo, không tự thêm quyền hoặc thay quyết định xử lý.

Thêm RPC `sportmap_admin_records_v2` additive cho sắp xếp server theo tên/email hoặc thời gian; API V2 và legacy giữ nguyên. Pagination/filter/sort được giữ sau hành động. Sửa KPI kèo mở dẫn đúng bộ lọc kèo mở sắp tới, tránh lẫn kèo đóng. Chỉ số UUID không giả làm ngày tạo tài khoản. Bộ lọc không phù hợp từng mục được chuẩn hóa về Tất cả. Chỉnh bảng/nút/dòng tài khoản và biên input trên màn nhỏ. Migration `20261115000400` chỉ thêm hàm, có rollback riêng; rollback toàn V2 phải chạy 004 rồi 003 sau khi deploy lại ứng dụng cũ.

Phát hiện POST `/moderation` chưa được gateway rate limit như `/admin`; bổ sung cùng binding hiện có, vẫn giữ kiểm Origin/session/role tại Server Action/RPC. Test đường dẫn mã hóa và trailing slash trả 429; GET không bị chặn bởi giới hạn mutation. Không đổi cấu hình Cloudflare/binding hoặc luồng User.

Kiểm chứng milestone bổ sung: typecheck, OpenNext build/dry-run, root `pnpm build`, 118 DB/unit và HTTP/Auth browser đều PASS. Chromium/WebKit ở 320/768/1440px, focus trả về nút menu sau Escape, menu/tìm nhanh đúng quyền moderator, role revoke, cold RPC skeleton. DB thử anon và moderator từ chối RPC Admin, sort/filter đúng, rollback 004 rồi 003 giữ 30 tài khoản và quyền Admin/API cũ. Không có script lint riêng; chưa nhận đã đo hiệu năng DB trên tải lớn.

Kiểm ảnh live phát hiện search input ở 320px bị bóp hẹp bởi hai select; sửa bộ lọc thành grid thích ứng, input đủ chiều ngang, thêm chỉ dẫn cuộn ngang riêng bảng. Regression Chromium/WebKit xác nhận ô tìm kiếm rộng tối thiểu 240px ở viewport 320px, các luồng Admin/Auth vẫn PASS. Bảng vẫn phân trang 25 dòng, không tải thêm bản ghi để xử lý responsive.

## Nghiệm thu staging

Ứng dụng `ee79991`, Worker `32d7104e-51e1-494c-b775-5ee2f31204e1`, 100% traffic staging. Migration 003/004 đã áp; API legacy và V2 đều còn. Các binding/feature flag/Cloudflare Access không thay đổi khi deploy. Không merge vào main.

- PASS — `pnpm typecheck`, `pnpm build`, OpenNext build và staging dry-run.
- PASS — 118 DB/unit, không skip; test quyền/IDOR/role tự nâng/phiên bản/rollback trong bộ hiện có và bổ sung V2.
- PASS — Auth/business HTTP regression và Chromium/WebKit, 320/768/1440px; năm mục, drawer, Ctrl+K/Escape, mobile focus, quay lại User, thu hồi role và dữ liệu RPC chậm có skeleton.
- PASS — Hosted E2E bằng tài khoản QA riêng: claim lời mời đã xác minh, người thường bị từ chối API cũ/mới, hạn chế chặn JWT đang có ở PostgREST/media, gỡ hạn chế có hiệu lực ngay, ghi audit và giữ query/filter/sort/page sau action. Hai tài khoản QA đã xóa, kiểm tra 404; không dùng mật khẩu/tài khoản chủ dự án.
- PASS — Đối chiếu ảnh live desktop/tablet/mobile; search input thực tế 273px ở viewport 320px, drawer/menu/focus hoạt động. Tài khoản kiểm tra ảnh được dọn sau chạy.
- CHƯA KIỂM — Lint riêng (dự án không có script); tải lớn/EXPLAIN DB và so sánh p95 trên cùng điều kiện. Không nhận toàn bộ Master đã hoàn thành.

Hiệu năng live, 15 chuyển mục trên Chromium: active median 1ms, data median 429ms; lần cold đầu 1747ms. Phạm vi là click đến DOM active/panel, không phải FCP hay p95 tải lớn. Baseline cũ đã prefetch dữ liệu: 14–20ms; cold 378ms. Không thể suy ra API mới nhanh hơn từ hai điều kiện khác nhau. V2 tuân thủ không tải tab chưa mở, dùng optimistic active/skeleton trong lúc chờ; không cache quyền dùng chung.

Các đề xuất chưa triển khai và lý do nằm trong mục milestone phía trên: cần thiết kế API/nguồn dữ liệu/quyền vận hành tương ứng. Đặc biệt không tự đưa dữ liệu venue đang review ra web hoặc cấp quyền export/role cao cấp chỉ vì có menu mẫu. Hệ quyền mới là tùy chọn theo Master và chưa có nhu cầu nghiệp vụ đủ rõ để mở rộng.

Diff snapshot của ứng dụng (không tính commit ghi kết quả QA sau deploy):

```text
git diff --stat 9907195..ee79991
 apps/web/cloudflare-gateway.mjs                    |  2 +-
 apps/web/src/app/admin/admin-nav.tsx               | 57 +++++++++++++++-------
 apps/web/src/app/admin/admin-shell.tsx             | 34 +++++++++++++
 apps/web/src/app/admin/admin-v2.css                | 20 ++++++++
 apps/web/src/app/admin/dashboard.tsx               | 18 +++++++
 apps/web/src/app/admin/error.tsx                   |  3 ++
 apps/web/src/app/admin/layout.tsx                  | 18 +++----
 apps/web/src/app/admin/page.tsx                    | 47 ++++++++++--------
 apps/web/src/app/admin/record-drawer.tsx           |  8 +++
 apps/web/src/app/moderation/error.tsx              |  2 +
 apps/web/src/app/moderation/layout.tsx             | 17 +++++++
 apps/web/src/app/moderation/page.tsx               |  4 +-
 apps/web/src/i18n/admin-vi.ts                      |  7 +++
 apps/web/src/modules/admin/actions.ts              |  4 +-
 apps/web/tests/admin-postgis.test.mjs              | 40 +++++++++++++++
 apps/web/tests/auth-http.test.mjs                  |  6 ++-
 apps/web/tests/fixtures/admin-browser.mjs          | 26 ++++++++--
 apps/web/tests/review-fixes.test.mjs               |  2 +
 docs/product-ux/admin-v2-permissions.csv           | 13 +++++
 docs/product-ux/admin-v2-plan.md                   | 47 ++++++++++++++++++
 supabase/migrations/20261115000300_admin_v2.sql    | 54 ++++++++++++++++++++
 .../migrations/20261115000400_admin_v2_records.sql | 36 ++++++++++++++
 supabase/rollback/20261115000300_admin_v2.sql      |  7 +++
 .../rollback/20261115000400_admin_v2_records.sql   |  6 +++
 24 files changed, 424 insertions(+), 54 deletions(-)
```
