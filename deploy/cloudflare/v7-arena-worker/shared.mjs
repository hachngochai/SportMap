export const GITHUB_PAGES_ORIGIN = "https://raw.githubusercontent.com/hachngochai/SportMap/99b2333b2ded0686745b55bfade416c79b3a2fbd";

export const STATIC_ASSETS = {
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/index.html": { file: "index.html", type: "text/html; charset=utf-8" },
  "/stage.css": { file: "stage.css", type: "text/css; charset=utf-8" },
  "/companion3d.js": { file: "companion3d.js", type: "application/javascript; charset=utf-8" },
  "/stage.js": { file: "stage.js", type: "application/javascript; charset=utf-8" },
  "/catalog.json": { file: "catalog.json", type: "application/json; charset=utf-8" },
  "/README.md": { file: "README.md", type: "text/markdown; charset=utf-8" },
  "/assets/pino-wave.webp": { file: "assets/pino-wave.webp", type: "image/webp", immutable: true },
  "/assets/pino-cheer.webp": { file: "assets/pino-cheer.webp", type: "image/webp", immutable: true },
  "/assets/pino-peek.webp": { file: "assets/pino-peek.webp", type: "image/webp", immutable: true },
  "/assets/pino-radar.webp": { file: "assets/pino-radar.webp", type: "image/webp", immutable: true },
  "/assets/pino-think.webp": { file: "assets/pino-think.webp", type: "image/webp", immutable: true },
  "/assets/bibi-wave.webp": { file: "assets/bibi-wave.webp", type: "image/webp", immutable: true },
  "/assets/kiko-wave.webp": { file: "assets/kiko-wave.webp", type: "image/webp", immutable: true },
};

export const VALID_CITIES = new Set(["hcm", "hn", "dn"]);
export const VALID_SPORTS = new Set([
  "football",
  "badminton",
  "pickleball",
  "tennis",
  "basketball",
  "billiards",
  "running",
  "cycling",
  "swimming",
]);

export const SPORT_META = {
  football: { id: "football", label: "Bóng đá" },
  badminton: { id: "badminton", label: "Cầu lông" },
  pickleball: { id: "pickleball", label: "Pickleball" },
  tennis: { id: "tennis", label: "Tennis" },
  basketball: { id: "basketball", label: "Bóng rổ" },
  billiards: { id: "billiards", label: "Bi-a" },
  running: { id: "running", label: "Chạy bộ" },
  cycling: { id: "cycling", label: "Đạp xe" },
  swimming: { id: "swimming", label: "Bơi" },
};

export const CITY_LABELS = { hcm: "TP.HCM", hn: "Hà Nội", dn: "Đà Nẵng" };
export const CITY_CENTERS = {
  hcm: { lat: 10.776, lng: 106.688 },
  hn: { lat: 21.028, lng: 105.814 },
  dn: { lat: 16.054, lng: 108.221 },
};

export const PLAY_CELLS = {
  hcm: [
    { id: "hcm-q10", label: "Quận 10 · Kỳ Hòa", lat: 10.774, lng: 106.668 },
    { id: "hcm-tb", label: "Tân Bình · Cộng Hòa", lat: 10.801, lng: 106.652 },
    { id: "hcm-td", label: "Thủ Đức · An Phú / Thảo Điền", lat: 10.802, lng: 106.742 },
    { id: "hcm-bt", label: "Bình Thạnh · Phú Nhuận", lat: 10.804, lng: 106.698 },
    { id: "hcm-q1", label: "Quận 1 · Quận 3", lat: 10.782, lng: 106.696 },
    { id: "hcm-q7", label: "Quận 7 · Nam Sài Gòn", lat: 10.734, lng: 106.718 },
  ],
  hn: [
    { id: "hn-cg", label: "Cầu Giấy · Dịch Vọng", lat: 21.036, lng: 105.792 },
    { id: "hn-dd", label: "Đống Đa · Xã Đàn", lat: 21.015, lng: 105.829 },
    { id: "hn-th", label: "Tây Hồ · Trích Sài", lat: 21.055, lng: 105.816 },
    { id: "hn-md", label: "Nam Từ Liêm · Mỹ Đình", lat: 21.021, lng: 105.764 },
    { id: "hn-hbt", label: "Hai Bà Trưng · Bách Khoa", lat: 21.005, lng: 105.847 },
    { id: "hn-lb", label: "Long Biên · Gia Lâm", lat: 21.044, lng: 105.884 },
  ],
  dn: [
    { id: "dn-hc", label: "Hải Châu · Tuyên Sơn", lat: 16.038, lng: 108.223 },
    { id: "dn-st", label: "Sơn Trà · Mỹ Khê", lat: 16.066, lng: 108.245 },
    { id: "dn-tk", label: "Thanh Khê · Trung tâm", lat: 16.064, lng: 108.191 },
    { id: "dn-nhs", label: "Ngũ Hành Sơn · An Thượng", lat: 16.046, lng: 108.246 },
    { id: "dn-cl", label: "Cẩm Lệ · Hòa Xuân", lat: 16.008, lng: 108.221 },
  ],
};

export const VALID_VISIBILITIES = new Set(["hidden", "area", "profile"]);
export const VALID_INTENT_TYPES = new Set(["session", "regular", "sparring"]);
export const VALID_CANCEL_REASONS = new Set(["weather", "venue_issue", "not_enough_players", "host_emergency"]);
export const CANCEL_REASON_LABELS = {
  weather: "Thời tiết không thuận lợi",
  venue_issue: "Sự cố sân bãi / thay đổi từ chủ sân",
  not_enough_players: "Chưa đủ số người tối thiểu",
  host_emergency: "Chủ kèo có việc đột xuất",
};
export const VALID_ATTENDANCE = new Set(["attended", "late", "no_show"]);
export const VALID_ROLES = new Set(["member", "partner", "admin"]);
export const ROLE_LABELS = {
  guest: "Khách (Guys)",
  member: "Thành viên (Guys)",
  partner: "Đối tác sân",
  admin: "Quản trị viên",
};
export const VALID_EVENT_TYPES = new Set(["tournament", "open_play", "promo", "notice"]);
export const EVENT_TYPE_LABELS = {
  tournament: "Giải đấu",
  open_play: "Giao lưu mở",
  promo: "Ưu đãi sân",
  notice: "Thông báo sân",
};

export const SESSION_COOKIE = "sm_v7_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const RADAR_TTL_MS = 20 * 60 * 1000;
export const RADAR_GROUP_THRESHOLD = 3;
export const AREA_GROUP_THRESHOLD = 3;
export const GRANT_TTL_MS = 20 * 1000;

export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
};

export const CONTACT_LEAK_RE =
  /(?:(?:\+?84|0)(?:[\s.\-]*\d){8,10}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|https?:\/\/|zalo\.me|t\.me|fb\.com|facebook\.com)/i;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function sanitizeText(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export function foldVi(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function assertNoContactLeak(fields) {
  for (const [label, value] of fields) {
    if (value && CONTACT_LEAK_RE.test(value)) {
      throw new Error(`Không đưa số điện thoại, email hoặc link liên hệ vào ${label} công khai (quy tắc bảo mật SportMap).`);
    }
  }
}

export function roundCoarseCoord(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bytesToHex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function sha256Hex(str) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return bytesToHex(digest);
}

export async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), { name: "PBKDF2" }, false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return bytesToHex(bits);
}

export function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function escapeIcs(text) {
  return String(text || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

export function buildIcsCalendar(game, city) {
  const now = new Date();
  const fmtDate = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const start = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tm = String(game.time || game.time_text || "").match(/(\d{1,2}):(\d{2})/);
  if (tm) start.setUTCHours(Math.max(0, (Number(tm[1]) - 7 + 24) % 24), Number(tm[2]), 0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const sportLabel = SPORT_META[game.sportId || game.sport_id]?.label || "Thể thao";
  const cityLabel = CITY_LABELS[city] || city;
  const desc = `Môn: ${sportLabel} (${game.format})\\nTrình độ: ${game.level}\\nChi phí ngoài app: ${game.feeNote || game.fee_note}\\nKhu vực: ${cityLabel} · Tạo bởi SportMap (chỉ dữ liệu công khai).`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SportMap//Arena V7//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:sportmap-${escapeIcs(game.id)}@sportmap.local`,
    `DTSTAMP:${fmtDate(now)}`,
    `DTSTART:${fmtDate(start)}`,
    `DTEND:${fmtDate(end)}`,
    `SUMMARY:${escapeIcs(`[SportMap · ${sportLabel}] ${game.title}`)}`,
    `LOCATION:${escapeIcs(`${game.venue}, ${cityLabel}`)}`,
    `DESCRIPTION:${escapeIcs(desc)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function defaultSlotsForSport(sportId, totalSeats) {
  if (sportId === "football") {
    return [
      { id: "gk", label: "Thủ môn", sub: "Vị trí thủ môn", disabled: false, seats: 1 },
      { id: "out", label: "Cầu thủ sân", sub: "1 suất lẻ", disabled: false, seats: 1 },
      { id: "pair", label: "Đi cùng bạn", sub: "2 suất sân", disabled: totalSeats < 2, seats: 2 },
    ];
  }
  if (sportId === "basketball") {
    return [
      { id: "guard", label: "Hậu vệ (G)", sub: "1 suất", disabled: false, seats: 1 },
      { id: "fwd", label: "Tiền phong (F)", sub: "1 suất", disabled: false, seats: 1 },
      { id: "any", label: "Linh hoạt", sub: "1 suất", disabled: false, seats: 1 },
    ];
  }
  if (sportId === "running" || sportId === "cycling" || sportId === "swimming") {
    return [
      { id: "solo", label: "Tham gia nhóm", sub: "1 suất", disabled: false, seats: 1 },
      { id: "pair", label: "Đi cùng bạn", sub: "2 suất", disabled: totalSeats < 2, seats: 2 },
    ];
  }
  return [
    { id: "solo", label: "1 suất lẻ", sub: "Giao dịch nguyên tử", disabled: false, seats: 1 },
    { id: "pair", label: "Đi cặp 2 người", sub: "Giữ đồng thời", disabled: totalSeats < 2, seats: 2 },
    { id: "wait", label: "Vào hàng chờ", sub: "Tự mời khi trống", disabled: false, seats: 1, waitlist: true },
  ];
}

// ---- Global Shard Services (Auth, Notifications, DM Consent Gate, Feedback) ----
export function checkRateLimitSql(sql, bucketKey, maxHits, windowMs) {
  const now = Date.now();
  const rows = sql.exec("SELECT hits, reset_at FROM rate_limits WHERE bucket_key = ?", bucketKey).toArray();
  if (rows.length === 0 || Number(rows[0].reset_at) <= now) {
    sql.exec("INSERT OR REPLACE INTO rate_limits (bucket_key, hits, reset_at) VALUES (?, 1, ?)", bucketKey, now + windowMs);
    return true;
  }
  const hits = Number(rows[0].hits) + 1;
  if (hits > maxHits) return false;
  sql.exec("UPDATE rate_limits SET hits = ? WHERE bucket_key = ?", hits, bucketKey);
  return true;
}

export function pushNotificationSql(sql, actorId, kind, title, body, linkObj = {}) {
  if (!actorId || actorId === "seed-host") return;
  sql.exec(
    "INSERT INTO notifications (id, actor_id, kind, title, body, link_json, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)",
    crypto.randomUUID(),
    actorId,
    kind,
    sanitizeText(title, 100),
    sanitizeText(body, 280),
    JSON.stringify(linkObj || {}),
    new Date().toISOString()
  );
}

export function listNotificationsSql(sql, actorId) {
  if (!actorId) return { notifications: [], unreadCount: 0 };
  const rows = sql.exec("SELECT * FROM notifications WHERE actor_id = ? ORDER BY created_at DESC LIMIT 30", actorId).toArray();
  const notifications = rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    link: JSON.parse(r.link_json || "{}"),
    isRead: Boolean(r.is_read),
    createdAt: r.created_at,
  }));
  return { notifications, unreadCount: notifications.filter((n) => !n.isRead).length };
}

export function formatAuthUserRow(r) {
  if (!r) return null;
  const role = VALID_ROLES.has(r.role) ? r.role : "member";
  return {
    id: r.id,
    email: r.email,
    displayName: r.display_name,
    city: r.city,
    role,
    roleLabel: ROLE_LABELS[role] || ROLE_LABELS.member,
    partnerBadge: role === "partner" ? (r.partner_badge || "Đối tác sân chính thức") : "",
    partnerVenueId: role === "partner" ? (r.partner_venue_id || "") : "",
    partnerVenueName: role === "partner" ? (r.partner_venue_name || "") : "",
    canManageEvents: role === "partner" || role === "admin",
    isAdmin: role === "admin",
    isPartner: role === "partner",
    createdAt: r.created_at,
  };
}

export async function authRegisterSql(sql, payload, ipKey, adminEmails = []) {
  if (!checkRateLimitSql(sql, `auth:reg:${ipKey}`, 10, 15 * 60 * 1000)) {
    throw new Error("Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.");
  }
  const email = sanitizeText(payload?.email, 120).toLowerCase();
  const password = typeof payload?.password === "string" ? payload.password : "";
  const displayName = sanitizeText(payload?.displayName, 36);
  const city = VALID_CITIES.has(payload?.city) ? payload.city : "hcm";
  if (!EMAIL_RE.test(email)) throw new Error("Địa chỉ email chưa hợp lệ.");
  if (password.length < 10 || password.length > 128) throw new Error("Mật khẩu cần từ 10 đến 128 ký tự (chuẩn bảo mật SportMap).");
  if (displayName.length < 2) throw new Error("Tên hiển thị cần ít nhất 2 ký tự.");
  assertNoContactLeak([["tên hiển thị", displayName]]);

  if (sql.exec("SELECT id FROM auth_users WHERE email = ?", email).toArray().length > 0) {
    throw new Error("Không thể đăng ký với email này. Hãy thử đăng nhập hoặc dùng email khác.");
  }
  const normalizedAdmins = new Set((adminEmails || []).map((e) => String(e || "").trim().toLowerCase()).filter(Boolean));
  const initialRole = normalizedAdmins.has(email) ? "admin" : "member";
  const userId = `u_${crypto.randomUUID().slice(0, 12)}`;
  const saltHex = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const passHash = await hashPassword(password, saltHex);
  const now = new Date().toISOString();
  sql.exec(
    "INSERT INTO auth_users (id, email, display_name, password_hash, password_salt, city, role, partner_badge, partner_venue_id, partner_venue_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, '', '', '', ?)",
    userId, email, displayName, passHash, saltHex, city, initialRole, now
  );
  const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  sql.exec(
    "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    await sha256Hex(token), userId, Date.now() + SESSION_TTL_MS, now
  );
  pushNotificationSql(
    sql,
    userId,
    "welcome",
    initialRole === "admin" ? "Chào mừng Quản trị viên SportMap!" : "Chào mừng đến với SportMap!",
    initialRole === "admin"
      ? "Tài khoản của bạn đã có quyền Quản trị viên (gắn mác Đối tác sân & quản lý sự kiện sân)."
      : "Hồ sơ mặc định ở chế độ Ẩn (Tàng hình). Nếu bạn là chủ sân/CLB hợp tác, hãy gửi yêu cầu gắn mác Đối tác sân để Admin duyệt.",
    { tab: "account" }
  );
  const created = sql.exec("SELECT id, email, display_name, city, role, partner_badge, partner_venue_id, partner_venue_name, created_at FROM auth_users WHERE id = ?", userId).one();
  return { user: formatAuthUserRow(created), sessionToken: token };
}

export async function authLoginSql(sql, payload, ipKey) {
  if (!checkRateLimitSql(sql, `auth:login:${ipKey}`, 12, 15 * 60 * 1000)) {
    throw new Error("Quá nhiều lần thử đăng nhập. Vui lòng chờ vài phút.");
  }
  const email = sanitizeText(payload?.email, 120).toLowerCase();
  const password = typeof payload?.password === "string" ? payload.password : "";
  if (!email || !password) throw new Error("Email hoặc mật khẩu chưa đúng.");
  const rows = sql.exec("SELECT * FROM auth_users WHERE email = ?", email).toArray();
  if (rows.length === 0) throw new Error("Email hoặc mật khẩu chưa đúng.");
  const u = rows[0];
  if (!timingSafeEqual(await hashPassword(password, u.password_salt), u.password_hash)) {
    throw new Error("Email hoặc mật khẩu chưa đúng.");
  }
  const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  sql.exec(
    "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    await sha256Hex(token), u.id, Date.now() + SESSION_TTL_MS, new Date().toISOString()
  );
  return { user: formatAuthUserRow(u), sessionToken: token };
}

export async function authResolveSessionSql(sql, rawToken) {
  if (!rawToken || rawToken.length < 32) return null;
  const tokenHash = await sha256Hex(rawToken);
  const rows = sql.exec(
    "SELECT s.expires_at, u.id, u.email, u.display_name, u.city, u.role, u.partner_badge, u.partner_venue_id, u.partner_venue_name, u.created_at FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id WHERE s.token_hash = ?",
    tokenHash
  ).toArray();
  if (rows.length === 0) return null;
  const r = rows[0];
  if (Number(r.expires_at) <= Date.now()) {
    sql.exec("DELETE FROM auth_sessions WHERE token_hash = ?", tokenHash);
    return null;
  }
  return formatAuthUserRow(r);
}

export function writeAdminAuditSql(sql, adminUser, targetUserId, targetName, action, detail) {
  sql.exec(
    "INSERT INTO admin_audit_logs (id, admin_id, admin_name, target_user_id, target_name, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    `aud_${crypto.randomUUID().slice(0, 10)}`,
    adminUser.id,
    sanitizeText(adminUser.displayName, 40) || "Admin",
    sanitizeText(targetUserId, 64),
    sanitizeText(targetName, 48),
    sanitizeText(action, 40),
    sanitizeText(detail, 260),
    new Date().toISOString()
  );
}

export function claimAdminSql(sql, authUser, setupKeyInput, expectedKey, ipKey) {
  if (!authUser?.id) throw new Error("UNAUTHORIZED: Vui lòng đăng nhập tài khoản trước khi kích hoạt Admin.");
  if (!checkRateLimitSql(sql, `admin:claim:${ipKey}`, 6, 15 * 60 * 1000)) {
    throw new Error("Bạn thử mã kích hoạt quá nhiều lần. Vui lòng đợi 15 phút.");
  }
  const expected = String(expectedKey || "").trim();
  const provided = String(setupKeyInput || "").trim();
  if (!expected) throw new Error("FORBIDDEN: Máy chủ chưa cấu hình khóa kích hoạt Admin.");
  if (!provided || !timingSafeEqual(provided, expected)) {
    throw new Error("FORBIDDEN: Mã kích hoạt Quản trị viên không chính xác.");
  }
  sql.exec("UPDATE auth_users SET role = 'admin', partner_badge = '', partner_venue_id = '', partner_venue_name = '' WHERE id = ?", authUser.id);
  writeAdminAuditSql(sql, authUser, authUser.id, authUser.displayName, "admin_claim", "Kích hoạt quyền Quản trị viên qua khóa máy chủ hợp lệ.");
  pushNotificationSql(sql, authUser.id, "role_updated", "👑 Đã kích hoạt quyền Quản trị viên!", "Bạn có thể mở Bảng Quản trị để gắn mác Đối tác sân và quản lý sự kiện sân.", { tab: "admin" });
  const refreshed = sql.exec("SELECT id, email, display_name, city, role, partner_badge, partner_venue_id, partner_venue_name, created_at FROM auth_users WHERE id = ?", authUser.id).one();
  return { user: formatAuthUserRow(refreshed) };
}

export function submitPartnerRequestSql(sql, authUser, payload) {
  if (!authUser?.id) throw new Error("UNAUTHORIZED: Vui lòng đăng nhập để gửi yêu cầu gắn mác Đối tác sân.");
  if (authUser.role === "admin" || authUser.role === "partner") {
    throw new Error("Tài khoản của bạn đã có quyền cập nhật sự kiện sân rồi!");
  }
  if (!checkRateLimitSql(sql, `partner:req:${authUser.id}`, 4, 24 * 60 * 60 * 1000)) {
    throw new Error("Bạn đã gửi yêu cầu gần đây. Vui lòng chờ Quản trị viên duyệt.");
  }
  const city = VALID_CITIES.has(payload?.city) ? payload.city : authUser.city || "hcm";
  const venueId = sanitizeText(payload?.venueId, 64);
  const venueName = sanitizeText(payload?.venueName, 90);
  const badgeRequested = sanitizeText(payload?.badgeRequested, 48) || (venueName ? `Đối tác · ${venueName.slice(0, 34)}` : "Đối tác sân chính thức");
  const note = sanitizeText(payload?.note, 220);
  if (venueName.length < 2) throw new Error("Vui lòng nhập hoặc chọn tên sân/cụm sân hợp tác.");
  assertNoContactLeak([["tên sân hợp tác", venueName], ["nhãn đối tác", badgeRequested], ["ghi chú hợp tác", note]]);

  sql.exec("DELETE FROM partner_requests WHERE user_id = ? AND status = 'pending'", authUser.id);
  const id = `pr_${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();
  sql.exec(
    "INSERT INTO partner_requests (id, user_id, user_name, user_email, city, venue_id, venue_name, badge_requested, note, status, created_at, reviewed_at, reviewed_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, '', '')",
    id, authUser.id, authUser.displayName, authUser.email, city, venueId, venueName, badgeRequested, note || "Đề nghị gắn mác Đối tác sân để đăng tải và cập nhật sự kiện sân.", now
  );
  const admins = sql.exec("SELECT id FROM auth_users WHERE role = 'admin'").toArray();
  for (const adm of admins) {
    pushNotificationSql(sql, adm.id, "partner_request", `Yêu cầu gắn mác Đối tác mới từ ${authUser.displayName}`, `${venueName} · Nhãn đề xuất: ${badgeRequested}`, { tab: "admin", requestId: id });
  }
  return {
    request: { id, userId: authUser.id, userName: authUser.displayName, city, venueId, venueName, badgeRequested, note, status: "pending", createdAt: now },
  };
}

export function getMyPartnerRequestSql(sql, actorId) {
  if (!actorId) return null;
  const r = sql.exec("SELECT * FROM partner_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1", actorId).toArray()[0];
  if (!r) return null;
  return {
    id: r.id,
    city: r.city,
    venueId: r.venue_id,
    venueName: r.venue_name,
    badgeRequested: r.badge_requested,
    note: r.note,
    status: r.status,
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at,
  };
}

export function getAdminOverviewSql(sql, adminUser) {
  if (!adminUser || adminUser.role !== "admin") {
    throw new Error("FORBIDDEN: Chỉ Quản trị viên (Admin) mới có quyền truy cập bảng phân quyền.");
  }
  const users = sql.exec(
    "SELECT id, email, display_name, city, role, partner_badge, partner_venue_id, partner_venue_name, created_at FROM auth_users ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'partner' THEN 1 ELSE 2 END, created_at DESC LIMIT 120"
  ).toArray().map(formatAuthUserRow);

  const partnerRequests = sql.exec(
    "SELECT * FROM partner_requests ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 50"
  ).toArray().map((r) => ({
    id: r.id,
    userId: r.user_id,
    userName: r.user_name,
    userEmail: r.user_email,
    city: r.city,
    venueId: r.venue_id,
    venueName: r.venue_name,
    badgeRequested: r.badge_requested,
    note: r.note,
    status: r.status,
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at,
    reviewedBy: r.reviewed_by,
  }));

  const auditLogs = sql.exec("SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 40").toArray().map((r) => ({
    id: r.id,
    adminId: r.admin_id,
    adminName: r.admin_name,
    targetUserId: r.target_user_id,
    targetName: r.target_name,
    action: r.action,
    detail: r.detail,
    createdAt: r.created_at,
  }));

  return {
    users,
    partnerRequests,
    auditLogs,
    stats: {
      totalUsers: users.length,
      admins: users.filter((u) => u.role === "admin").length,
      partners: users.filter((u) => u.role === "partner").length,
      members: users.filter((u) => u.role === "member").length,
      pendingPartnerRequests: partnerRequests.filter((r) => r.status === "pending").length,
    },
  };
}

export function adminSetUserRoleSql(sql, adminUser, targetUserId, payload) {
  if (!adminUser || adminUser.role !== "admin") {
    throw new Error("FORBIDDEN: Chỉ Quản trị viên (Admin) mới có quyền phân quyền tài khoản.");
  }
  const target = sql.exec("SELECT * FROM auth_users WHERE id = ?", targetUserId).toArray()[0];
  if (!target) throw new Error("Không tìm thấy tài khoản cần phân quyền.");
  const nextRole = VALID_ROLES.has(payload?.role) ? payload.role : "";
  if (!nextRole) throw new Error("Vai trò không hợp lệ (chỉ chấp nhận member, partner, admin).");
  if (target.role === "admin" && nextRole !== "admin") {
    const adminCount = Number(sql.exec("SELECT COUNT(*) AS cnt FROM auth_users WHERE role = 'admin'").one().cnt);
    if (adminCount <= 1) throw new Error("Không thể hạ quyền Quản trị viên cuối cùng của hệ thống.");
  }
  const partnerBadge = nextRole === "partner" ? (sanitizeText(payload?.partnerBadge, 48) || "Đối tác sân chính thức") : "";
  const partnerVenueId = nextRole === "partner" ? sanitizeText(payload?.partnerVenueId, 64) : "";
  const partnerVenueName = nextRole === "partner" ? sanitizeText(payload?.partnerVenueName, 90) : "";
  const reason = sanitizeText(payload?.reason, 160);
  if (nextRole === "partner") {
    assertNoContactLeak([["nhãn đối tác", partnerBadge], ["tên sân hợp tác", partnerVenueName]]);
  }

  sql.exec(
    "UPDATE auth_users SET role = ?, partner_badge = ?, partner_venue_id = ?, partner_venue_name = ? WHERE id = ?",
    nextRole, partnerBadge, partnerVenueId, partnerVenueName, targetUserId
  );
  const now = new Date().toISOString();
  if (nextRole === "partner") {
    sql.exec("UPDATE partner_requests SET status = 'approved', reviewed_at = ?, reviewed_by = ? WHERE user_id = ? AND status = 'pending'", now, adminUser.displayName, targetUserId);
  }
  const detail = nextRole === "partner"
    ? `Gắn mác Đối tác sân: "${partnerBadge}"${partnerVenueName ? ` · Sân: ${partnerVenueName}` : ""}${reason ? ` · ${reason}` : ""}`
    : `Đổi vai trò ${target.role} → ${nextRole}${reason ? ` · ${reason}` : ""}`;
  writeAdminAuditSql(sql, adminUser, target.id, target.display_name, `role_${nextRole}`, detail);

  if (nextRole === "partner") {
    pushNotificationSql(
      sql,
      target.id,
      "partner_granted",
      `🤝 Admin đã gắn mác "${partnerBadge}" cho bạn!`,
      `Tài khoản của bạn đã được mở khóa quyền Cập nhật sự kiện sân${partnerVenueName ? ` (${partnerVenueName})` : ""}.`,
      { tab: "events" }
    );
  } else if (nextRole === "admin") {
    pushNotificationSql(sql, target.id, "role_updated", "👑 Tài khoản của bạn được cấp quyền Admin", "Bạn có thể quản lý phân quyền và sự kiện sân trên SportMap.", { tab: "admin" });
  } else {
    pushNotificationSql(sql, target.id, "role_updated", "Cập nhật vai trò tài khoản", "Vai trò tài khoản của bạn đã chuyển về Thành viên (Guys).", { tab: "account" });
  }

  const updatedRow = sql.exec("SELECT id, email, display_name, city, role, partner_badge, partner_venue_id, partner_venue_name, created_at FROM auth_users WHERE id = ?", targetUserId).one();
  return { user: formatAuthUserRow(updatedRow), overview: getAdminOverviewSql(sql, adminUser) };
}

export async function ensureBootstrapAdminSql(sql, emailRaw, passwordRaw, displayNameRaw = "Admin SportMap") {
  const email = sanitizeText(emailRaw, 120).toLowerCase();
  const password = typeof passwordRaw === "string" ? passwordRaw : "";
  if (!EMAIL_RE.test(email) || password.length < 6 || password.length > 128) return { provisioned: false };
  const displayName = sanitizeText(displayNameRaw, 36) || "Admin SportMap";
  const existing = sql.exec("SELECT id FROM auth_users WHERE email = ?", email).toArray()[0];
  const saltHex = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const passHash = await hashPassword(password, saltHex);
  const now = new Date().toISOString();
  if (existing) {
    sql.exec(
      "UPDATE auth_users SET display_name = ?, password_hash = ?, password_salt = ?, role = 'admin', partner_badge = '', partner_venue_id = '', partner_venue_name = '' WHERE id = ?",
      displayName, passHash, saltHex, existing.id
    );
    return { provisioned: true, updated: true, userId: existing.id };
  }
  const userId = `u_adm_${crypto.randomUUID().slice(0, 8)}`;
  sql.exec(
    "INSERT INTO auth_users (id, email, display_name, password_hash, password_salt, city, role, partner_badge, partner_venue_id, partner_venue_name, created_at) VALUES (?, ?, ?, ?, ?, 'hcm', 'admin', '', '', '', ?)",
    userId, email, displayName, passHash, saltHex, now
  );
  return { provisioned: true, updated: false, userId };
}

export function adminReviewPartnerRequestSql(sql, adminUser, requestId, payload) {
  if (!adminUser || adminUser.role !== "admin") {
    throw new Error("FORBIDDEN: Chỉ Quản trị viên (Admin) mới có quyền duyệt yêu cầu Đối tác.");
  }
  const req = sql.exec("SELECT * FROM partner_requests WHERE id = ?", requestId).toArray()[0];
  if (!req) throw new Error("Không tìm thấy yêu cầu gắn mác Đối tác này.");
  const action = payload?.action === "approve" ? "approve" : payload?.action === "reject" ? "reject" : "";
  if (!action) throw new Error("Thao tác duyệt không hợp lệ.");
  const now = new Date().toISOString();

  if (action === "approve") {
    const badge = sanitizeText(payload?.partnerBadge, 48) || req.badge_requested || "Đối tác sân chính thức";
    const venueId = sanitizeText(payload?.partnerVenueId, 64) || req.venue_id;
    const venueName = sanitizeText(payload?.partnerVenueName, 90) || req.venue_name;
    const res = adminSetUserRoleSql(sql, adminUser, req.user_id, {
      role: "partner",
      partnerBadge: badge,
      partnerVenueId: venueId,
      partnerVenueName: venueName,
      reason: `Duyệt yêu cầu #${req.id}`,
    });
    sql.exec("UPDATE partner_requests SET status = 'approved', reviewed_at = ?, reviewed_by = ? WHERE id = ?", now, adminUser.displayName, requestId);
    return { approved: true, user: res.user, overview: getAdminOverviewSql(sql, adminUser) };
  }

  const reason = sanitizeText(payload?.reason, 160) || "Chưa đủ thông tin xác minh sân hợp tác.";
  sql.exec("UPDATE partner_requests SET status = 'rejected', reviewed_at = ?, reviewed_by = ? WHERE id = ?", now, adminUser.displayName, requestId);
  writeAdminAuditSql(sql, adminUser, req.user_id, req.user_name, "partner_rejected", `Từ chối yêu cầu #${req.id}: ${reason}`);
  pushNotificationSql(sql, req.user_id, "partner_rejected", "Yêu cầu gắn mác Đối tác sân chưa được duyệt", reason, { tab: "account" });
  return { approved: false, overview: getAdminOverviewSql(sql, adminUser) };
}

export function formatDmThreadSql(sql, row, viewerId) {
  const msgs = sql.exec("SELECT id, sender_id, sender_name, body, created_at FROM dm_messages WHERE thread_id = ? ORDER BY created_at ASC LIMIT 40", row.id)
    .toArray()
    .map((m) => ({ id: m.id, senderId: m.sender_id, senderName: m.sender_name, body: m.body, mine: m.sender_id === viewerId, createdAt: m.created_at }));
  const isSender = row.sender_id === viewerId;
  return {
    id: row.id,
    peerId: isSender ? row.target_id : row.sender_id,
    peerName: isSender ? row.target_name : row.sender_name,
    sportId: row.sport_id,
    contextNote: row.context_note,
    status: row.status,
    canRespond: !isSender && row.status === "pending",
    canReply: row.status === "accepted",
    messages: msgs,
    updatedAt: row.updated_at,
  };
}

export function requestDmSql(sql, actorId, senderName, payload) {
  if (!actorId) throw new Error("Thiếu thông tin phiên người dùng.");
  if (!checkRateLimitSql(sql, `dm:req:${actorId}`, 15, 60 * 60 * 1000)) {
    throw new Error("Bạn đã gửi quá nhiều lời mời kết nối trong giờ qua.");
  }
  const targetId = sanitizeText(payload?.targetId, 64);
  const targetName = sanitizeText(payload?.targetName, 40) || "Người chơi SportMap";
  const sportId = VALID_SPORTS.has(payload?.sportId) ? payload.sportId : "badminton";
  const openingBody = sanitizeText(payload?.body, 320);
  if (!targetId || targetId === actorId) throw new Error("Người nhận không hợp lệ.");
  if (targetId.startsWith("seed-")) {
    throw new Error("Đây là hồ sơ mẫu hệ thống, không phải người thật. Hãy nhắn cho người thật bằng Mã kết bạn (SM-XXXX) hoặc mục Tìm bạn!");
  }
  if (openingBody.length < 3) throw new Error("Vui lòng nhập lời mở đầu ít nhất 3 ký tự.");
  assertNoContactLeak([["lời mở đầu kết nối", openingBody]]);

  const existing = sql.exec(
    "SELECT * FROM dm_threads WHERE (sender_id = ? AND target_id = ?) OR (sender_id = ? AND target_id = ?) LIMIT 1",
    actorId, targetId, targetId, actorId
  ).toArray();
  if (existing.length > 0) {
    const th = existing[0];
    if (th.status === "blocked") throw new Error("Không thể gửi lời mời kết nối tới tài khoản này.");
    if (th.status === "pending") throw new Error("Đã gửi lời mở đầu trước đó. Chỉ được nhắn tiếp sau khi người nhận đồng ý.");
    if (th.status === "accepted") return { thread: formatDmThreadSql(sql, th, actorId), alreadyConnected: true };
  }

  const threadId = `dm_${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();
  const cleanSender = sanitizeText(senderName, 36) || "Thành viên SportMap";
  sql.exec(
    "INSERT INTO dm_threads (id, sender_id, sender_name, target_id, target_name, sport_id, context_note, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)",
    threadId, actorId, cleanSender, targetId, targetName, sportId, `Kết nối môn ${SPORT_META[sportId]?.label || sportId}`, now, now
  );
  sql.exec(
    "INSERT INTO dm_messages (id, thread_id, sender_id, sender_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    crypto.randomUUID(), threadId, actorId, cleanSender, openingBody, now
  );
  pushNotificationSql(sql, targetId, "dm_request", `Lời mời kết nối từ ${cleanSender}`, `Môn ${SPORT_META[sportId]?.label || sportId}: "${openingBody.slice(0, 90)}"`, { threadId });
  return { thread: formatDmThreadSql(sql, sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).one(), actorId) };
}

export function submitFeedbackSql(sql, actorId, payload, ipKey) {
  if (!checkRateLimitSql(sql, `fb:${ipKey}`, 8, 60 * 60 * 1000)) {
    throw new Error("Bạn đã gửi nhiều góp ý liên tiếp. Vui lòng thử lại sau.");
  }
  const category = payload?.category === "bug" ? "bug" : "improve";
  const message = sanitizeText(payload?.message, 1500);
  const allowContact = Boolean(payload?.allowContact);
  const contactEmail = allowContact ? sanitizeText(payload?.contactEmail, 120).toLowerCase() : "";
  const pageContext = sanitizeText(payload?.pageContext, 120);
  if (message.length < 3) throw new Error("Nội dung góp ý cần từ 3 đến 1.500 ký tự.");
  if (allowContact && contactEmail && !EMAIL_RE.test(contactEmail)) throw new Error("Email liên hệ chưa đúng định dạng.");

  const id = `fb_${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  sql.exec(
    "INSERT INTO feedback_items (id, actor_id, category, message, contact_email, allow_contact, page_context, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'received', ?)",
    id, actorId || "guest", category, message, contactEmail, allowContact ? 1 : 0, pageContext, now
  );
  if (actorId && actorId !== "guest") {
    pushNotificationSql(sql, actorId, "feedback", "Đã tiếp nhận góp ý của bạn", `Mã góp ý #${id} đã được ghi nhận vào hàng đợi SportMap.`, { feedbackId: id });
  }
  return { feedback: { id, category, message, status: "received", createdAt: now } };
}
