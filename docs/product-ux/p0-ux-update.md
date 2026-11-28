# SportMap — Bàn giao đợt sửa UX P0

**Bổ sung sau triển khai local cùng ngày:** Code P0 đã được sửa trong working tree, chưa commit hoặc phát hành. Đọc [báo cáo triển khai/QA](../qa-p0-2026-11-12.md) để biết bằng chứng mới và giới hạn nghiệm thu. Audit và checklist bên dưới giữ nguyên như yêu cầu đầu vào; các câu “chưa triển khai” là mốc trước khi bắt đầu code, không phải trạng thái working tree mới.

Cập nhật **12/11/2026**, Asia/Bangkok. Đối chiếu yêu cầu của chủ dự án với GitHub `staging` tại **`4b82e754e92fffc4113816afe3c7775d1cc9cfa5`**. Đây là tài liệu triển khai cho chat tiếp theo. Lượt hiện tại chỉ rà soát và cập nhật tài liệu.

## 1. Baseline và quyền thực hiện

Dùng duy nhất **`D:/sport_map_vibe`** làm repo làm việc cho mọi chỉnh sửa code và tài liệu theo yêu cầu của chủ dự án. Các thay đổi tài liệu vừa tạo ở checkout ổ C đã được gỡ sau khi chuyển đủ bản bàn giao về ổ D.

- GitHub `refs/heads/staging` đã được đọc trực tiếp ngày 12/11 và vẫn ở `4b82e75`.
- Repo chính để tiếp tục là **`D:/sport_map_vibe`**, nhánh **`codex/p0-ux-handoff`** tạo từ `origin/staging` ngày 12/11, HEAD `4b82e75`. Repo sạch trước khi nhận đủ bốn tài liệu local chưa commit. Remote là `https://github.com/Datdang06/Sport_Life.git`.
- Lượt audit ban đầu và 35 bài baseline chạy ở checkout `C:/Users/LEGION/Documents/ChatGPT/Sport_life/sport-life-upgrade`, nhánh `codex/sport-life-upgrade`, cùng HEAD. Sau xác nhận đường dẫn của chủ dự án, đã chuyển tài liệu về repo chính ở ổ D và checkout nhánh tách từ staging. Đường dẫn `D:/sport_map_vibe/.local/staging-checkout` trong tài liệu cũ hiện không tồn tại. Chat mới kiểm tra Git và tiếp tục trong `D:/sport_map_vibe`.
- Đã đọc deployments của đúng Worker **`sportmap-staging`**. Version **`9d5717b8-f6b1-4ba6-92f3-b67416166723`**, message `SportMap 4b82e75 staging media`, nhận **100%** lưu lượng. URL là https://sportmap-staging.dangthanhdat2372006.workers.dev/.
- Hosted Supabase là **`mcrdupewchjcerfsjegz`**, project `sportmap-staging`. Nhãn `production` do CLI in ra không phải tên môi trường sản phẩm. Đối chiếu project ref ở mọi lệnh.
- Mốc phát hành trước đã áp dụng 16 migration nâng cấp tới `20261110000700_group_photos.sql` và triển khai 5 Edge Functions. Chi tiết nghiệm thu 10/11 là lịch sử, cần kiểm tra lại nếu tác vụ mới phụ thuộc vào chúng. Ngày 12/11 chỉ đọc catalog/tổng hợp kèo và metadata deploy, chưa kiểm kê lại migration hay toàn bộ cờ runtime.
- Mốc vận hành đã bàn giao có nhóm, discovery waitlist và ảnh riêng tư được bật. Bìa công khai và ghi dữ liệu pilot đang tắt. Việc có code trên staging không tự mở các cờ này.

**Giới hạn cho đợt P0 kế tiếp** theo yêu cầu mới của chủ dự án là sửa code và kiểm thử ở checkout tách từ staging, giữ thay đổi để review. Không commit, push, merge, deploy, reset/seed hosted hoặc tự áp dụng migration hosted. Quyền đồng bộ/phát hành của các đợt cũ không áp dụng cho đợt này. Read-only hosted đúng project được dùng để xác minh. Các ca ghi hosted cần được cho phép riêng.

Giữ Cloudflare Workers Free/OpenNext, Supabase, Cloudflare Access, RLS, role đọc tối thiểu, ô chơi khoảng 2 km, TTL Finder/Radar, quyền chat và quyền ảnh. Đọc `AGENTS.md` ở root/web, kế hoạch, kiến trúc, bảo mật và các hướng dẫn Next đi kèm package trước khi sửa ứng dụng.

## 2. Kết luận về đề xuất

Đề xuất phù hợp với mục tiêu tìm kèo, tìm bạn và nhận suất. Thứ tự Khám phá → số đếm/chọn sân → tuyển đi lẻ → tương tác → nhận diện tài khoản → hàng chờ phù hợp với phụ thuộc hiện có. Cần điều chỉnh những điểm sau để giữ phạm vi và tính đúng đắn.

1. Giữ cơ chế tìm theo viewport bằng thao tác rõ ràng. Không cần auto-search sau pan. Một lần đổi bộ lọc chỉ gửi truy vấn cho nguồn đang xem.
2. Hiển thị số đã tải và `hasMore`. Chưa có nhu cầu đủ mạnh để thêm total count không gian trên mọi lần tìm.
3. Chọn sân trong lớp Kèo hiện làm thiếu kết quả ở các trang sau. Marker của lớp này cũng chỉ sinh từ kèo đã tải, nên sân hoàn toàn chưa có trong trang đầu chưa thể được chọn bằng marker ấy. Cần test thiếu kết quả và sân có kèo chỉ ở trang sau qua lớp Sân/catalog, tránh mô tả mọi marker là có thể tạo rỗng giả.
4. Cursor đã có hết hạn và nút tải lại. Cải thiện lời giải thích và độ chính xác của thông báo lỗi, giữ scope hash và TTL.
5. Chỉ thấy bóng đá đang phù hợp với dữ liệu hosted đọc được. Mở cờ solo cho môn đôi là quyết định sản phẩm khác và nằm ngoài sửa UX này.
6. Finder/SlotForm/PairForm đã có cơ chế pending ở mức khác nhau. Audit từng hành động và sửa đúng phần thiếu, tránh thay toàn bộ hệ thống form hoặc toast.
7. Avatar và menu header là cải tiến nhận diện hợp lý. Menu tối giản, dữ liệu chính chủ và fallback là đủ. Không thêm hệ thống tài khoản, thư viện menu lớn hoặc cache hồ sơ dùng chung giữa người dùng.
8. Countdown là P0 về nhận suất. Số thứ tự hàng chờ tổng quát sẽ làm sai cơ chế hiện tại. Yêu cầu mời đồng thời theo vị trí cần được tách khỏi cải tiến hiển thị.
9. Tự động hóa ba cấu hình browser là hợp lý. WebKit iPhone là giả lập, cần báo riêng phần Zalo/Facebook/thiết bị thật. Không lấy một lượt build hay QA cũ làm bằng chứng cho code mới.

## 3. Audit tại baseline

`CONFIRMED` nghĩa là đã xác nhận từ code hoặc truy vấn ghi rõ bên dưới. `PARTIAL` nghĩa là có sẵn một phần hoặc cần tái hiện hành vi. `ALREADY FIXED` nghĩa là cơ chế đã tồn tại và cần regression. `BLOCKED` chỉ dùng khi thiếu điều kiện kiểm chứng. Mức xác nhận source không thay thế nghiệm thu browser.

### P0-1 — Bộ điều kiện tìm kiếm

- **CONFIRMED, source.** `explore.tsx:43–81,115–140,278` tách `bounds/pin/radius` nháp khỏi `applied`. Môn/giờ/trình độ đổi query trực tiếp, nút bán kính chỉ gọi `setRadius`. Nhãn nháp chỉ ở dòng trạng thái nhỏ và nút tìm nằm trong phần nâng cao.
- **ALREADY FIXED, source + baseline DB/unit.** `use-discovery-results.ts:44–105` hủy request bằng AbortController, kiểm tra `signal.aborted`, gắn response với query/attempt, hủy tải thêm khi query thay đổi và có retry. Không kết luận có race response nếu chưa tái hiện được.
- **PARTIAL, source.** `discovery-memory.tsx:8–30` và `explore.tsx:35–89` giữ bộ lọc, vùng, lựa chọn sân, view và scroll trong app shell. Snapshot chưa lưu các trang kết quả. Back có `fetchOnMount`, có thể chỉ tải lại trang đầu và mất sân nếu sân không còn trong mảng marker. List/Map giữ map sau lần mở đầu.

### P0-2 — Số đếm, sân và cursor

- **CONFIRMED, source.** `explore.tsx:100–114,325`, `i18n/vi.ts:62–64` và `i18n/discovery-vi.ts:10` dùng độ dài tập đã tải, nhãn chưa nói rõ giới hạn. `discovery-query.ts:5` giới hạn 50 và service lấy thêm một dòng để xác định `hasMore`.
- **CONFIRMED, source.** `visibleGames` lọc cục bộ theo `activeVenue`. Chưa có `venueId` trong input/query/scope. Khi một sân có kèo ở nhiều trang, thao tác chọn marker chưa truy vấn đầy đủ kèo của sân đó. Marker cũng đếm tập đã tải.
- **ALREADY FIXED một phần.** `explore.tsx:372–384` có thông báo cursor lỗi và nút `current.retry`; retry giữ query. `discovery-cursor.ts:5,30–64` đã có SHA-256 scope, anchor, keyset và TTL 10 phút. API trả `invalid_cursor`; hook hiện gom mọi HTTP 400 thành `invalid`, nên chưa nên gọi mọi lỗi 400 là hết hạn.
- **PARTIAL.** `findGamesNearby` tìm quanh sân bằng bán kính và nhãn đã nói rõ “quanh địa điểm”. Đề xuất cần thêm một hành động “Kèo tại sân này” có query server riêng theo ID nếu muốn exact venue. Giữ hành động quanh sân có nghĩa hiện tại.

### P0-3 — Tuyển đi lẻ

- **ALREADY FIXED về logic phạm vi.** `discovery-query.ts:93–117` kiểm tra cờ kèo, nhận yêu cầu và metadata môn. Migration `20261106000900_solo_recruitment.sql` chỉ thêm field cho football/basketball. Không hardcode chỉ bóng đá trong query.
- **CONFIRMED HOSTED, read-only ngày 12/11.** Catalog chín môn có `solo-recruitment` ở football/basketball. Bảy môn còn lại không có. Tổng hợp kèo tương lai, status open, accepts_requests và cờ solo open trả **4 football**, không có nhóm basketball. Thêm điều kiện sân công khai, quốc gia VN, open_slots > 0, trong 30 ngày vẫn là **4 football**. Đây là snapshot quốc gia, chưa chứng minh kết quả của từng bán kính/giờ/trình độ của người xem.
- **PARTIAL về ngôn ngữ.** `vi.ts:6–8` đã ghi “Tìm đội tuyển người đi lẻ”, giải thích đội chủ động tuyển và host duyệt. Có thể bổ sung phạm vi môn ngắn gọn từ catalog. Không cần đổi thành “đăng ký cá nhân” vì nghĩa đó rộng hơn cờ hiện tại.

### P0-4 — Tương tác

- **ALREADY FIXED, source.** Finder có `id="player-search"` tại `finder.tsx:83`; `players/page.tsx:48–50` có link và mục lời mời; dòng 86 có Nhắn tin cho accepted. Không ghi các thành phần này là nút chết.
- **PARTIAL, source.** Finder dùng `useActionState`, disable khi tìm/gửi mời và có kết quả. SlotForm/PairForm disable khi pending, có thông báo kết quả, nhưng nhãn thao tác chưa đổi sang đang xử lý. Cần browser chậm để quyết định mức phản hồi còn thiếu.
- **CONFIRMED về thiếu trạng thái pending cục bộ.** Các form trả lời lời mời trong `players/page.tsx:87–101`, đánh dấu đã đọc trong `notifications/page.tsx:73,117` dùng Server Action trực tiếp và nút thường. `answerInvite` có redirect/thông báo lỗi, nên có handler và kết quả. Sửa pending/double-submit cần regression giữ đúng ý nghĩa nút approve/reject hoặc accepted/declined.
- **PARTIAL.** “Tìm theo sở thích”, “Lời mời và bạn bè”, “Điểm ghim” là copy hiện tại. Chưa có bằng chứng browser về sai focus, header che anchor, double-submit hay mất dữ liệu ở mọi form. Chỉ kết luận sau tái hiện.

### P0-5 — Nhận diện tài khoản

- **CONFIRMED, source.** `site-header.tsx:10–26` có biết user nhưng vẫn dùng icon UserRound và chữ Tài khoản cho cả guest/auth. Guest dẫn tới login, auth dẫn tới account. Chưa có avatar, biệt danh hay menu.
- **ALREADY FIXED nền tảng.** `auth/server.ts:28–42` cache client/user trong một server request. API **`GET /api/profile/avatar`** qua `media-proxy.ts` đọc avatar chính chủ, có feature flag và `private, no-store`. Có RPC `sportmap_my_player_details` trả `display_name`. Không dùng API avatar Finder có consent/TTL để dựng header.
- **ALREADY FIXED về preview.** `primary-nav.tsx:45–47` cố ý disable mục cần Auth khi chưa cấu hình và có chú thích. Không sửa bằng Auth giả hoặc mở quyền.

### P0-6 — Hàng chờ

- **ALREADY FIXED một phần.** Nhãn offered khác confirmed; cá nhân/cặp đã có deadline backend và thông báo link tới `slot-*`/`pair-*`. `offer-targets.ts:15–39` lọc offer đang hiệu lực của viewer, kể cả thông báo đã đọc. Không tạo lại hệ thống link này.
- **CONFIRMED, source.** `my-games/page.tsx:37`, `pair-requests.tsx:50–53`, `notifications/page.tsx:108` chỉ hiển thị hạn tuyệt đối, chưa có countdown. Snapshot có thể tiếp tục hiện CTA đến khi refresh sau deadline.
- **CONFIRMED, source.** `my-games/page.tsx:30,65` chỉ mount WaitlistRefresh khi `data.mine` có waitlisted/offered cá nhân. Tài khoản chỉ có cặp queued/offered chưa kích hoạt refresh. `WaitlistRefresh` đã có interval 20 giây khi visible và visibilitychange. Inbox chỉ làm mới thủ công qua `NotificationRefresh`, đã có test cho hành vi này.
- **ALREADY FIXED điều kiện vị trí.** `advance_waitlist` ở migration pair-waitlist bỏ qua người đang chờ ở vị trí chưa có chỗ, rồi chọn cá nhân phù hợp theo `(requested_at,player_id)`.
- **CONFIRMED quy tắc hiện hành cần giữ.** Hàm này trả về nếu đang có bất kỳ offer cá nhân/cặp, chọn cá nhân phù hợp trước, sau đó mới xét cặp đủ hai suất theo `(queued_at,id)`. Vì vậy chưa có FIFO chung. Người đã xác nhận một nửa offer cặp vẫn đợi người còn lại; chưa có suất confirmed để vào chat.
- **PARTIAL về deep link qua login.** `auth/destination.ts` chưa allowlist `next` chứa `#slot-*`/`#pair-*`; MyGames redirect guest tới `/login?next=%2Fmy-games`. Fragment không được gửi trong HTTP request. Cần tái hiện chuỗi Access → Auth → thẻ xác nhận trong browser trước kết luận mất anchor. Nếu cần sửa, chỉ allowlist đích nội bộ đúng cấu trúc.
- **ALREADY FIXED về mount chuông.** Tìm toàn bộ `apps/web/src` chỉ thấy định nghĩa NotificationBell, chưa có nơi import/mount. Không thể nói polling 30 giây của component đang chạy. P0 giữ badge unread là tùy chọn, không tự mount một vòng polling toàn app.

### P0-7 — Cải thiện đi kèm

- **CONFIRMED, source.** Finder truyền `labels={vi}` vào PlacePicker và dùng nhãn “Điểm ghim”, tái sử dụng ngôn ngữ tìm địa điểm chung. Nên đổi nhãn theo ngữ cảnh vùng muốn chơi, giữ phép làm thô điểm đang có.
- **PARTIAL.** Copy trùng, thứ bậc CTA và tính nhất quán empty/error cần xem trực tiếp các màn hình được sửa. Không có căn cứ để đổi toàn bộ button thành primary hoặc giới hạn mọi đoạn văn 100 ký tự.

## 4. Checklist triển khai đã điều chỉnh

Tất cả mục dưới đây **chưa triển khai trong lượt bàn giao 12/11**. Chat tiếp theo kiểm tra Git mới nhất và đối chiếu lại nếu staging vượt baseline.

### Đợt A — P0-1, P0-2, P0-3

- [ ] Tách rõ điều kiện đã áp dụng với viewport/pin nháp. Môn, trình độ, giờ, bán kính chọn sẵn áp dụng trực tiếp. Khi có pin đã chọn, đổi 3 → 10 km phải dùng đúng pin. Nếu chưa có pin, yêu cầu chọn vùng/tâm trước, tránh ngầm lấy một tâm khác. Xử lý đổi mode bounds/radius rõ ràng.
- [ ] Sau pan/zoom, hiện “Tìm trong vùng bản đồ này” ở nơi thấy ngay, kể cả bộ lọc nâng cao đóng. Chỉ query khi người dùng xác nhận vùng. Mô tả vùng áp dụng ngay cạnh danh sách. Tránh request do provider vừa mount hoặc chỉ đổi List/Map.
- [ ] Tái sử dụng abort/query identity trong hook, giữ Retry và điều kiện hợp lệ khi lỗi. Nếu giữ thẻ cũ thì gắn nhãn rõ dữ liệu lần trước; không dùng badge như dữ liệu mới đã thành công.
- [ ] Back giữ bộ lọc, vùng, view, sân và đủ trạng thái để quay về mục đã xem sau tải nhiều trang. Ưu tiên snapshot trong tab có scope và tuổi kết quả, không lưu pin vào URL/localStorage hoặc tái dùng cursor quá hạn. Refresh cần báo danh sách có thể thay đổi. Không bắt buộc cache vĩnh viễn toàn bộ response.
- [ ] Badge/list/marker dùng “Hiển thị N kèo/địa điểm”, thêm “Còn kết quả khác” theo hasMore. Khi chọn sân, N thuộc scope sân hiện tại. Không thêm COUNT(*) cho mỗi search.
- [ ] Thêm optional venueId vào input validation, service, SQL lọc, scope cursor và sample mode. Kết hợp với vùng/môn/giờ/trình độ/country/public visibility hiện tại. ID catalog là text, không áp regex UUID. Query tham số hóa, server kiểm tra quyền và phạm vi sân. Sân private/khác quốc gia không lộ metadata.
- [ ] “Kèo tại sân này” query venueId từ trang đầu của scope mới, phân trang độc lập. Giữ “Tìm kèo quanh địa điểm này” là radius có tâm sân và nhãn bán kính. Không tải mọi trang chung để lọc sân. Giữ descriptor sân đã chọn độc lập với mảng marker trả về để không mất selection khi đang loading/lỗi.
- [ ] Thay vùng/sân/bộ lọc phải hủy append cũ và reset cursor phù hợp. Cursor scope mới phải chứa venueId; giữ SHA-256, TTL 10 phút, keyset tie-break và precision thời gian. Scope hash hiện có phục vụ ràng buộc điều kiện, không gọi là chữ ký chống giả mạo.
- [ ] Giữ đường tải lại cursor hiện có, đổi copy thành “Tải lại kết quả” và giải thích danh sách có thể thay đổi. Phân biệt invalid_search/invalid_cursor nếu cần, không tự kéo dài TTL hoặc thay snapshot âm thầm.
- [ ] Solo giữ logic SQL đang đúng; giải thích phạm vi football/basketball và empty state bỏ điều kiện/mở vùng/xem các kèo nhận cá nhân. Không đổi cờ cho mọi môn và không tạo kèo hosted để làm đẹp kết quả.

### Đợt B — P0-4 và P0-5

- [ ] Lập danh sách nội bộ từng control theo component, nhãn, handler/route, trạng thái sau thao tác và tên bài test. Bao gồm Finder, hồ sơ, mời/duyệt/từ chối/thu hồi/chặn/chat/Radar; xin/duyệt/rút/nhận suất/đổi lịch/cặp/hủy/điểm danh; hội thoại/thông báo đã đọc/phân trang/làm mới.
- [ ] Giữ các handler đang đúng. Bổ sung pending cho form thực sự thiếu, chặn double-submit, giữ submitter intent của nút nhiều hành động, hiển thị lỗi và giữ input khi cần. Tái dùng mẫu trạng thái có sẵn.
- [ ] Đổi “Tìm theo sở thích” thành “Tìm bạn chơi” nếu khớp nội dung. Phân biệt pending và accepted trong mục lời mời khi đang gây nhầm. Giữ target player-search, kiểm tra cuộn/focus bàn phím và scroll offset thực tế.
- [ ] Guest thấy “Đăng nhập”; authenticated có avatar 32–36 px/biệt danh rút gọn và fallback. Dùng display_name chính chủ hoặc fallback trung tính khi thiếu profile. Mobile 360–390 px không tràn, không che primary navigation.
- [ ] Menu gọn gồm hồ sơ thể thao, Kèo của tôi, Hộp thư, Cài đặt và Đăng xuất theo feature flags. Hỗ trợ keyboard, focus, Escape, click ngoài và đóng khi chọn. Native disclosure hoặc mẫu nhẹ là đủ nếu đạt accessibility.
- [ ] Avatar dùng `/api/profile/avatar`; lỗi/404/flag tắt phải fallback, không retry ảnh lặp. Thay/xóa avatar và signout cập nhật header đúng. Không hiển thị email đầy đủ hoặc bật chia sẻ Finder để có avatar.
- [ ] Tái sử dụng user/client cache theo request. Nếu đọc details ở header và page, cân nhắc helper cache theo request để tránh RPC trùng. Không đưa token/profile vào cache công khai hoặc chặn toàn bộ header khi ảnh/profile lỗi. Đo request bổ sung thay vì giả định ảnh miễn phí.

### Đợt C — P0-6 và phần P0-7 liên quan

- [ ] Dùng component countdown chung cho offer cá nhân/cặp trong Hoạt động và Hộp thư, dựa expires_at/backend time. Hiển thị deadline theo timezone của kèo. Bù sai số đồng hồ client nếu server đã cấp thời gian; kiểm tra lại khi focus/visibility thay đổi.
- [ ] Một clock client cho phần hiển thị là đủ. Không gọi server mỗi giây hoặc tạo interval server riêng cho từng card. Đến hạn ẩn/disable CTA, refresh có gộp để nhiều card hết hạn không gây nhiều request. RPC vẫn quyết định expired/stale/schedule_changed.
- [ ] Tái sử dụng WaitlistRefresh cho pending cặp khi cần và đo tổng số request. Giữ Inbox không polling nền trong trạng thái thông thường. Nếu refresh lúc deadline hoặc focus, cập nhật test hiện có để chứng minh giới hạn và không thành polling mới.
- [ ] Giữ trạng thái pending, waitlisted, offered, confirmed, expired, needs_reconfirmation và cặp chờ người thứ hai. Người đã xác nhận nửa offer cặp thấy đang chờ partner. Không gọi offered là đã có suất. Chi tiết kèo đầy giải thích vào hàng chờ chưa bảo đảm có suất.
- [ ] Countdown không đọc aria-live từng giây, có thông báo khi đổi mốc quan trọng/hết hạn và tôn trọng reduced-motion. Không cần animation kéo dài.
- [ ] Giữ link action hiện có. Tái hiện thông báo đã đọc/offer cũ và link mở qua Access/Auth; bảo toàn anchor nội bộ nếu cần sửa allowlist, không mở redirect tùy ý.
- [ ] Không hiển thị thứ tự hàng chờ chung hoặc tạo row_number RPC. Dùng nhãn đang chờ suất phù hợp theo quy tắc hiện tại.
- [ ] Finder dùng “Chọn khu vực muốn chơi”, giữ hướng dẫn quyền riêng tư ngắn. Chỉ sửa CTA/copy/loading/error/empty/success/expired/blocked trong component liên quan. Nội dung UI đi qua file dịch hiện có.

## 5. Điểm nghiệp vụ cần tách rõ

**Thủ môn chờ và thủ môn đang giữ suất là hai trường hợp khác nhau.** Với waitlisted chưa có vị trí trống, backend bỏ qua để xét người phù hợp. Với offered còn hạn, backend đang tuần tự hóa toàn kèo. Ca “hàng chờ thủ môn không chặn suất cầu thủ sân” phải kiểm thử cả hai và ghi đúng kết quả mong đợi.

Đợt P0 mặc định giữ cơ chế một offer active toàn kèo. Nếu chủ dự án muốn đồng thời nhiều offer theo vị trí, cần quyết định riêng rồi mới thiết kế migration cộng thêm, locking/capacity, expiry/retry và concurrency tests. Đây là thay đổi nghiệp vụ có thể đưa người đang giữ suất vào tranh chấp. Không sửa SQL này chỉ để đạt một ca test viết theo giả định khác.

Tương tự, không đổi thứ tự ưu tiên cá nhân/cặp, không thêm cờ solo cho môn đôi, không mở bìa công khai/pilot tracking và không thêm push/email trong đợt này.

## 6. QA và cách đo

### Bằng chứng mới của lượt rà soát 12/11

- **PASS LOCAL** — chạy tại HEAD 4b82e75, Node test runner, PGlite/PostGIS fixture cô lập. Lệnh `node --experimental-strip-types --test tests/discovery-postgis.test.mjs tests/product-ux.test.mjs tests/map-search.test.mjs` trong `apps/web` đạt **35/35, 0 fail, 0 skip**, khoảng 10,7 giây. Bao gồm cursor/keyset/TTL, geography/public permissions, solo, offer, đổi lịch và notification targets. Không có application code mới trong lượt này.
- **PASS HOSTED** — read-only catalog và tổng hợp tuyển đi lẻ nêu ở P0-3; metadata deployment đúng Worker. Không chạy thao tác nghiệp vụ ghi dữ liệu hosted.
- **NOT TESTED trong lượt này** — browser desktop/mobile, Access/Auth end-to-end, đo request/timing, typecheck/build/OpenNext, countdown/menu/chọn-sân theo thiết kế mới. Chưa triển khai các thay đổi đó nên không có kết quả nghiệm thu mới.
- **BLOCKED cho nghiệm thu thiết bị thật** — chưa có thiết bị và phiên Zalo/Facebook trong lượt này. Browser hosted cần phiên Access/Auth hợp lệ tại lúc thực hiện.
- **FAIL** — chưa ghi nhận lỗi trong 35 bài baseline vừa chạy. Điều này không phủ định những thiếu sót UX đã xác nhận từ source.

### Regression bắt buộc sau thay đổi ở chat mới

- P0-1 dùng slow response, đổi môn liên tiếp và response ngược thứ tự; radius 3 → 10 không bấm quét; pan nhiều lần chỉ query sau xác nhận; switch List/Map; mở kèo ở trang sau rồi Back; 429/503 có Retry và đúng nhãn vùng.
- P0-2 dùng fixture hơn 50 kèo, nhiều sân, cùng giờ/khoảng cách và precision dưới mili giây. Chọn sân có kèo chỉ ở trang sau qua lớp Sân/catalog; một sân có kèo ở cả trang đầu/later. Kiểm tra marker mobile, N đã tải/hasMore, cursor >10 phút, đổi venue/filter trong lúc append, private/cross-country và reader role. Tận dụng `tests/fixtures/discovery-pages-browser.mjs` đang có 57 kết quả và ca abort/cursor.
- P0-3 test football và basketball có/không cờ, môn đôi không cờ, kèo không nhận yêu cầu, kèo đầy/hàng chờ, hết giờ và ngoài vùng. Không tạo dữ liệu hosted. Bài hiện có đã chặn badminton khai solo trái catalog.
- P0-4 dùng Chromium desktop, Pixel 7 và WebKit iPhone 13 giả lập. Mạng chậm, double-click, lỗi Server Action, dữ liệu rỗng, keyboard/anchor và disabled. Chụp bằng chứng phù hợp, tránh cookie/token/PII trong trace.
- P0-5 test guest/login/no-profile/alias dài/ảnh có-lỗi-flag tắt/đổi-xóa ảnh/signout. Kiểm tra private avatar bằng chính chủ và từ chối outsider. Menu bằng chuột/tap/keyboard, 360–390 px.
- P0-6 local có host và các actor độc lập, cá nhân và cặp, release → offer → notice → claim đúng hạn/quá hạn, deadline ngắn hơn 15 phút, partner xác nhận lệch thời điểm, reschedule/stale, reload/focus/clock skew. Test tài khoản chỉ có cặp, thông báo đã đọc, rule vị trí, tranh suất không overbook và quyền viewer. Ca race dùng kết nối DB/Auth độc lập trong bộ tích hợp, tránh coi PGlite tuần tự là bằng chứng concurrency hosted.
- Giữ regression bốn mục navigation, Kèo/Sân, Hộp thư chung, tạo → share, cặp, tuyển vị trí và profile theo môn. Chạy DB/unit, Auth HTTP, RPC tích hợp, Playwright liên quan, typecheck, Next production build. Chạy OpenNext và Wrangler dry-run để xác nhận tương thích Worker nếu đổi ứng dụng. Build Linux WSL theo runbook, không triển khai hosted.

Đọc `docs/testing.md` để dùng đúng fixture và port. Không chạy nguyên chuỗi hosted prepare/core/load vì tài liệu này cho phép read-only hosted. Chỉ fixture local/isolated DB có Faker, ownership/run manifest và cleanup. Cấu hình default phải được kiểm tra trước khi gọi runner.

### Số request trước và sau

Đo cùng dataset, cấu hình và hành trình, ghi cold/warm, số thao tác, request khởi động/HTTP API/RSC/RPC/ảnh, các request bị abort và query thực sự chạy nếu quan sát được. Browser abort không bảo đảm query DB đã dừng. Không ghi pin, cookie hoặc nội dung hồ sơ vào bằng chứng.

- Mỗi đổi bộ lọc của nguồn đang xem dự kiến một search request hợp lệ; không query đồng thời Games/Venues chỉ vì cùng control. Đổi nhiều lần có thể có request bị hủy, phải ghi đủ khi đo.
- Pan/zoom liên tiếp dự kiến không tạo search cho đến xác nhận vùng; xác nhận một lần tạo một search. List/Map không phát sinh search chỉ do đổi view.
- Exact venue gửi một search trang đầu theo venueId, tải thêm theo cursor của sân. Không quét hết các trang chung, không thêm truy vấn COUNT.
- Countdown không tạo request mỗi giây. MyGames hiện có nhịp visible 20 giây khi có waitlist cá nhân; Inbox hiện chỉ refresh theo thao tác. Đo tăng/giảm sau hỗ trợ cặp và refresh tại deadline, gộp nhiều card.
- Header đo RPC details bổ sung và request ảnh riêng. Trong cùng request server tránh đọc profile trùng; giữa navigation không giả định React cache đã cache xuyên request.

Ghi số thực tế trước/sau và môi trường. Khi chưa đo dùng NOT TESTED, không tự đặt số hoặc cam kết 200 ms. Không chạy load test 100 VU hosted cho thay đổi này.

## 7. Bàn giao kết quả của chat triển khai

Mỗi P0 cần kết luận audit cập nhật, thay đổi thực tế, file/dòng, tên test và kết quả mới. Phân biệt PASS LOCAL, PASS HOSTED, FAIL, BLOCKED, NOT TESTED. Nêu số đo request có dữ liệu thật, migration mới nếu có và trạng thái chưa áp dụng hosted, cùng quyết định còn cần chủ dự án.

Chạy `git diff --check`, `git diff --stat`, `git status --short --branch` và kiểm tra cả file mới chưa tracked. Giữ thay đổi trong checkout để review. Chỉ hoàn tất khi người dùng hiểu bộ lọc/số đã tải/scope sân, tìm đúng kèo nhiều trang, hiểu tuyển đi lẻ, nhận phản hồi thao tác, nhận diện tài khoản và deadline, đồng thời các invariant quyền riêng tư và suất vẫn đạt.

Các trang liên quan gồm [bàn giao chính](../../SPORTMAP-HANDOFF.md), [prompt chat mới](../../NEXT-CHAT-PROMPT.md), [checkpoint chương trình trước](upgrade-checkpoint.md), [QA](../testing.md), [đặc tả](specification.md) và [runbook Cloudflare](../../deploy/cloudflare/README.md).
