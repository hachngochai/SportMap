# Discovery V2 — phát hành staging 17/11/2026

Đã thực hiện theo chỉ thị “deploy lên staging đi”. URL: https://sportmap-staging.dangthanhdat2372006.workers.dev/ . Nhánh GitHub `staging` đã nhận merge `77bee8c627ed759424b5a3464458f30974a0d378`; các commit tài liệu sau đó không thay đổi application đã build.

Worker `sportmap-staging` đang chạy **`db026f1a-ea88-4926-946d-78a27e134f10`**, 100% traffic, deployment `f5df529e-e209-4e34-ac82-46e025b02a99`, thời điểm **06:22:10 UTC / 13:22:10 giờ Việt Nam**. [Receipt](discovery-v2-staging-evidence/release.json).

## Kiểm chứng phát hành

- **PASS:** release checkout cô lập từ merge commit; dependencies frozen/offline; `pnpm typecheck`, `pnpm test` 132/132 (không skip), `pnpm build`, HTTP business/security regression.
- **PASS:** `pnpm cf:build`, dry-run bằng cấu hình staging thực. Giữ nguyên 20 biến plaintext đã có cùng Hyperdrive, secrets, rate limit và service bindings. Chỉ thêm cờ V2, không sửa Cloudflare Access/auth hoặc bật quyền mới. [Đối chiếu cấu hình](discovery-v2-staging-evidence/configuration.json).
- **PASS:** kiểm kê migration hosted qua 300, không có conflict giữa `game_choices.format` và `sport_domain.formatId`. Chụp snapshot logical riêng tư 53 bảng (sportmap/ledger/Auth), function definitions/ACL/schema metadata trước migration. Bản này **không phải pg_dump/PITR hay backup Storage bytes**; provider không có backup/PITR. Không thực hiện destructive restore.
- **PASS:** áp dụng duy nhất migration additive `20261117000400_discovery_search_v2.sql` và ledger trong transaction với lock/statement timeout. AA ready/profile_policy giữ true; search_ready ban đầu false. Không sửa ba migration AA cũ, không rewrite dữ liệu người dùng.
- **PASS:** PostgreSQL TCP/TLS verify-full bằng login tạm có membership discovery reader, chỉ đọc; shared pilot preflight và matcher V2 thực thi trên DB thật. Role không có quyền Auth, validator private hoặc reschedule. Role tạm được drop, không đổi mật khẩu reader đang dùng. [Tổng hợp kiểm chứng](discovery-v2-staging-evidence/verification.json).
- **PASS:** deploy app tương thích trước với V2 tắt (`c4e04641-8edf-4467-8063-e47a38cabf30`); `/`, `/login` 200, discovery AA 200, criteria V2 trả 400 đúng gate. Sau đó bật search_ready, kiểm lại native reader, deploy V2 bật. [Kiểm tra khi tắt](discovery-v2-staging-evidence/compatible-smoke.json).
- **PASS hosted:** Chromium 1440×844 và WebKit 390×844: core controls visible, picker một lớp, Cancel không query/history, range không tự lọc format, chọn Đôi riêng, ngày giờ/scoped remove, reload, map thật một instance, định vị chỉ đổi camera, draft/Apply khu vực, venue source và detail→Back. Không overflow hoặc unhandled page errors. Guest bị chặn ở Admin; trang login không gặp Cloudflare challenge trong smoke. [Chi tiết browser](discovery-v2-staging-evidence/browser-smoke.json).
- **PASS hosted:** GPS trong browser là tọa độ mô phỏng, không dùng GPS thiết bị thật. Self/search marker tách; Tìm quanh đây + Apply chỉ gửi tâm làm thô. Tọa độ chính xác mô phỏng không vào application request body/storage/history. Nền OpenFreeMap/vector tiles thật đã tải được.
- **PASS hosted:** hai kèo cầu lông hiện có là legacy, chưa có range theo hệ mới; chọn TB−–TB+ mặc định trả 0 đúng policy. Khi chọn rõ “Xem thêm kèo chưa ghi trình độ”, hai kèo trở lại với nhãn chưa phân loại. Không đổi Thi đấu cũ thành TB/Khá hoặc seed game để có số đẹp. Case Đơn/Đôi cùng range có SQL/browser fixture local, không nhận đã tạo hai game đó trên hosted. [Legacy smoke](discovery-v2-staging-evidence/legacy-smoke.json).
- **PASS:** dữ liệu trước/sau: 68 Auth users, 61 profiles, 241 player_sports, 44 games, 2 avatar uploads, admin/moderator mỗi loại 1; các trường hồ sơ/quyền/trình/format/lịch/giá/consent được đối chiếu không đổi. Không tạo user/game/venue hoặc xin suất thật trong smoke V2. [Đối chiếu dữ liệu](discovery-v2-staging-evidence/data-preservation.json).

## Bằng chứng giao diện live

- [Desktop — toolbar và kết quả](discovery-v2-staging-evidence/staging-v2-1440-controls.png).
- [Mobile — toolbar](discovery-v2-staging-evidence/staging-v2-390-controls.png).
- [Mobile — map thật và vị trí mô phỏng](discovery-v2-staging-evidence/staging-v2-390-map.png).
- [Mobile — legacy được gắn nhãn riêng](discovery-v2-staging-evidence/staging-v2-390-legacy-labels.png).

Môi trường browser WSL có vài lần `ERR_NETWORK_CHANGED` lúc bắt đầu điều hướng; lượt kiểm cuối hoàn thành và receipt lưu kết quả đạt. Không coi lỗi mạng môi trường đó là số liệu uptime/latency của app. Đã xem lại ảnh live sau kiểm tra.

## Quay lại bản trước

Tag GitHub **`staging-before-discovery-v2-20261117`** trỏ `506d3ca`; Worker AA trước **`b797e2db-2209-404e-b3c2-5a669ddb420f`** được giữ làm rollback.

Nếu cần, tắt `SPORTMAP_DISCOVERY_V2_ENABLED`, xác nhận query AA hoạt động rồi chạy `supabase/rollback/20261117000400_discovery_search_v2.sql` để tắt riêng search_ready; có thể chuyển Worker về phiên bản AA trước. **Giữ AA ready/profile_policy, dữ liệu assessments, function tương thích và invariant format**. Không drop cột/bảng hoặc xóa dữ liệu để rollback. Rollback 400 đã chạy trên DB fixture; **không thực thi rollback hosted trong lần phát hành thành công này**.

## Giới hạn của lần phát hành

Live smoke tập trung vào Discovery V2 và guard khách; không tạo tài khoản thử hay phát lại các giao dịch xin suất/chat/chặn/báo cáo trên hosted. Những nghiệp vụ này có regression local đạt. Chưa kiểm điện thoại vật lý, OS permission UI/bàn phím ảo, email delivery, load test hoặc usability người thật. Không nhận đã có số liệu cải thiện hiệu năng/conversion.

Đã deploy thủ công và push source lên GitHub. Không cấu hình hay khẳng định auto-deploy cho các lần push tiếp theo; status integration Builds trước đó không đủ scope để xác minh. Các [tài liệu nghiệm thu local](discovery-v2-acceptance.md) và [evidence trước/sau](discovery-v2-evidence/README.md) vẫn là bản ghi ở giai đoạn trước phát hành, không ghi đè lịch sử.
