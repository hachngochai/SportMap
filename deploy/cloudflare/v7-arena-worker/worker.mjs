import { DurableObject } from "cloudflare:workers";

const GITHUB_PAGES_ORIGIN = "https://raw.githubusercontent.com/hachngochai/SportMap/ea560b6ddc508e104928956ab15c3ae2d232b207";

const STATIC_ASSETS = {
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/index.html": { file: "index.html", type: "text/html; charset=utf-8" },
  "/stage.css": { file: "stage.css", type: "text/css; charset=utf-8" },
  "/companion3d.js": { file: "companion3d.js", type: "application/javascript; charset=utf-8" },
  "/stage.js": { file: "stage.js", type: "application/javascript; charset=utf-8" },
  "/README.md": { file: "README.md", type: "text/markdown; charset=utf-8" },
  "/assets/pino-wave.webp": { file: "assets/pino-wave.webp", type: "image/webp", immutable: true },
  "/assets/pino-cheer.webp": { file: "assets/pino-cheer.webp", type: "image/webp", immutable: true },
  "/assets/pino-peek.webp": { file: "assets/pino-peek.webp", type: "image/webp", immutable: true },
  "/assets/pino-radar.webp": { file: "assets/pino-radar.webp", type: "image/webp", immutable: true },
  "/assets/pino-think.webp": { file: "assets/pino-think.webp", type: "image/webp", immutable: true },
  "/assets/bibi-wave.webp": { file: "assets/bibi-wave.webp", type: "image/webp", immutable: true },
  "/assets/kiko-wave.webp": { file: "assets/kiko-wave.webp", type: "image/webp", immutable: true },
};

const VALID_CITIES = new Set(["hcm", "hn", "dn"]);
const VALID_SPORTS = new Set([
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

const SPORT_META = {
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

const CITY_LABELS = {
  hcm: "TP.HCM",
  hn: "Hà Nội",
  dn: "Đà Nẵng",
};

const CITY_CENTERS = {
  hcm: { lat: 10.776, lng: 106.688 },
  hn: { lat: 21.028, lng: 105.814 },
  dn: { lat: 16.054, lng: 108.221 },
};

// Fixed user-chosen ~2km play areas (never device GPS — SECURITY.md §2)
const PLAY_CELLS = {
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

const VALID_VISIBILITIES = new Set(["hidden", "area", "profile"]);
const VALID_INTENT_TYPES = new Set(["session", "regular", "sparring"]);
const VALID_CANCEL_REASONS = new Set([
  "weather",
  "venue_issue",
  "not_enough_players",
  "host_emergency",
]);
const CANCEL_REASON_LABELS = {
  weather: "Thời tiết không thuận lợi",
  venue_issue: "Sự cố sân bãi / thay đổi từ chủ sân",
  not_enough_players: "Chưa đủ số người tối thiểu",
  host_emergency: "Chủ kèo có việc đột xuất",
};
const VALID_ATTENDANCE = new Set(["attended", "late", "no_show"]);

const SESSION_COOKIE = "sm_v7_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RADAR_TTL_MS = 20 * 60 * 1000;
const RADAR_GROUP_THRESHOLD = 3;
const AREA_GROUP_THRESHOLD = 3;
const GRANT_TTL_MS = 20 * 1000;

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
};

// Privacy & Anti-spam guard aligned with SECURITY.md §4 (blocks phones, emails, external URLs in public text)
const CONTACT_LEAK_RE =
  /(?:(?:\+?84|0)(?:[\s.\-]*\d){8,10}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|https?:\/\/|zalo\.me|t\.me|fb\.com|facebook\.com)/i;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeText(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function foldVi(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function assertNoContactLeak(fields) {
  for (const [label, value] of fields) {
    if (value && CONTACT_LEAK_RE.test(value)) {
      throw new Error(
        `Không đưa số điện thoại, email hoặc link liên hệ vào ${label} công khai (quy tắc bảo mật SportMap).`
      );
    }
  }
}

function roundCoarseCoord(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100; // 0.01° (~1.1km) coarse search center
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bytesToHex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function sha256Hex(str) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return bytesToHex(digest);
}

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return bytesToHex(bits);
}

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function escapeIcs(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function buildIcsCalendar(game, city) {
  const now = new Date();
  const dtStamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  // Derive a clean upcoming local slot timestamp from game.time_text
  const start = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tm = String(game.time || game.time_text || "").match(/(\d{1,2}):(\d{2})/);
  if (tm) {
    start.setUTCHours(Math.max(0, (Number(tm[1]) - 7 + 24) % 24), Number(tm[2]), 0, 0);
  }
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const fmtDate = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const sportLabel = SPORT_META[game.sportId || game.sport_id]?.label || "Thể thao";
  const cityLabel = CITY_LABELS[city] || city;
  const desc = `Môn: ${sportLabel} (${game.format})\\nTrình độ: ${game.level}\\nChi phí ngoài app: ${game.feeNote || game.fee_note}\\nKhu vực: ${cityLabel} · Tạo bởi SportMap (chỉ chứa thông tin công khai).`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SportMap//Arena V7//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:sportmap-${escapeIcs(game.id)}@sportmap.local`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${fmtDate(start)}`,
    `DTEND:${fmtDate(end)}`,
    `SUMMARY:${escapeIcs(`[SportMap · ${sportLabel}] ${game.title}`)}`,
    `LOCATION:${escapeIcs(`${game.venue}, ${cityLabel}`)}`,
    `DESCRIPTION:${escapeIcs(desc)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

// ============================================================================
// PUBLIC VENUE CATALOG SEEDS (21+ PUBLIC VENUES PER CITY, ALL 9 SPORTS)
// ============================================================================
function buildVenueSeeds(city) {
  if (city === "hn") {
    return [
      { id: "hn-v-fb1", name: "Sân bóng Thành Phát (Cầu Giấy)", district: "Cầu Giấy", address: "Hoàng Minh Giám, Cầu Giấy, Hà Nội", lat: 21.006, lng: 105.798, sports: ["football"], type: "Sân công cộng", facilities: "Cỏ nhân tạo · Đèn chiếu sáng · Gửi xe", hours: "06:00–22:30" },
      { id: "hn-v-fb2", name: "Sân bóng Hoàng Minh Giám", district: "Thanh Xuân", address: "Hoàng Minh Giám, Thanh Xuân, Hà Nội", lat: 21.003, lng: 105.801, sports: ["football"], type: "Sân công cộng", facilities: "Sân 5 & Sân 7 · Căng tin", hours: "06:00–22:00" },
      { id: "hn-v-fb3", name: "Sân Mỹ Đình Riverside", district: "Nam Từ Liêm", address: "Lê Đức Thọ, Mỹ Đình, Hà Nội", lat: 21.021, lng: 105.764, sports: ["football"], type: "Sân công cộng", facilities: "4 sân 7 · Bãi đỗ ô tô", hours: "05:30–23:00" },
      { id: "hn-v-bm1", name: "CLB Cầu lông Cầu Giấy", district: "Cầu Giấy", address: "Trần Quý Kiên, Cầu Giấy, Hà Nội", lat: 21.038, lng: 105.792, sports: ["badminton"], type: "Sân công cộng", facilities: "8 sân thảm Yonex · Quạt mát", hours: "05:30–22:30" },
      { id: "hn-v-bm2", name: "Sân Cầu lông Đống Đa Park", district: "Đống Đa", address: "Đặng Tiến Đông, Đống Đa, Hà Nội", lat: 21.012, lng: 105.823, sports: ["badminton"], type: "Sân công cộng", facilities: "6 sân thảm · Trần cao chống chói", hours: "06:00–22:00" },
      { id: "hn-v-bm3", name: "Nhà tập Trịnh Hoài Đức", district: "Đống Đa", address: "12 Trịnh Hoài Đức, Đống Đa, Hà Nội", lat: 21.029, lng: 105.833, sports: ["badminton", "basketball"], type: "Sân công cộng", facilities: "Nhà thi đấu tiêu chuẩn · Bãi xe rộng", hours: "06:00–21:30" },
      { id: "hn-v-bm4", name: "Sân Cầu lông Tây Hồ", district: "Tây Hồ", address: "Xuân La, Tây Hồ, Hà Nội", lat: 21.064, lng: 105.806, sports: ["badminton"], type: "Sân công cộng", facilities: "10 sân thảm · Đèn LED chống lóa", hours: "05:30–22:30" },
      { id: "hn-v-pb1", name: "Pickleball Tây Hồ Club", district: "Tây Hồ", address: "Âu Cơ, Tây Hồ, Hà Nội", lat: 21.071, lng: 105.824, sports: ["pickleball"], type: "Sân công cộng", facilities: "6 sân có mái che · Mặt Acrylic", hours: "05:30–22:30" },
      { id: "hn-v-pb2", name: "Sân Pickleball Long Biên", district: "Long Biên", address: "Cổ Linh, Long Biên, Hà Nội", lat: 21.028, lng: 105.899, sports: ["pickleball"], type: "Sân công cộng", facilities: "8 sân ngoài trời & có mái · Quầy nước", hours: "06:00–22:00" },
      { id: "hn-v-pb3", name: "Cụm sân Mỹ Đình Courts", district: "Nam Từ Liêm", address: "Tân Mỹ, Mỹ Đình, Hà Nội", lat: 21.024, lng: 105.761, sports: ["pickleball", "tennis"], type: "Sân công cộng", facilities: "Mặt sân thi đấu · Phòng thay đồ", hours: "05:30–22:30" },
      { id: "hn-v-tn1", name: "Sân Tennis Quan Hoa", district: "Cầu Giấy", address: "Nguyễn Khánh Toàn, Cầu Giấy, Hà Nội", lat: 21.035, lng: 105.802, sports: ["tennis"], type: "Sân công cộng", facilities: "3 sân cứng · Có nhặt bóng", hours: "05:30–22:00" },
      { id: "hn-v-tn2", name: "Sân Tennis Linh Đàm", district: "Hoàng Mai", address: "Bán đảo Linh Đàm, Hoàng Mai, Hà Nội", lat: 20.966, lng: 105.828, sports: ["tennis"], type: "Sân công cộng", facilities: "4 sân có đèn đêm", hours: "05:30–22:00" },
      { id: "hn-v-bk1", name: "Sân Bóng rổ Bách Khoa", district: "Hai Bà Trưng", address: "Tạ Quang Bửu, Hai Bà Trưng, Hà Nội", lat: 21.005, lng: 105.847, sports: ["basketball"], type: "Sân công cộng", facilities: "3 sân full-court · Đèn tối đến 21h30", hours: "06:00–21:30" },
      { id: "hn-v-bk2", name: "Nhà thi đấu Cầu Giấy", district: "Cầu Giấy", address: "35 Trần Quý Kiên, Cầu Giấy, Hà Nội", lat: 21.039, lng: 105.793, sports: ["basketball", "badminton"], type: "Sân công cộng", facilities: "Sàn gỗ · Điều hòa · Bảng điểm", hours: "06:30–21:30" },
      { id: "hn-v-bi1", name: "CLB Billiards Xã Đàn", district: "Đống Đa", address: "Xã Đàn, Đống Đa, Hà Nội", lat: 21.015, lng: 105.833, sports: ["billiards"], type: "Sân công cộng", facilities: "16 bàn Pool Aileex & Rasson · Không khói", hours: "09:00–23:30" },
      { id: "hn-v-bi2", name: "CLB Carom Ba Đình", district: "Ba Đình", address: "Đội Cấn, Ba Đình, Hà Nội", lat: 21.035, lng: 105.821, sports: ["billiards"], type: "Sân công cộng", facilities: "10 bàn Carom 3 băng & Libre", hours: "09:00–23:00" },
      { id: "hn-v-rn1", name: "Điểm hẹn: Hồ Tây (Trích Sài)", district: "Tây Hồ", address: "Đầu đường Trích Sài, Tây Hồ, Hà Nội", lat: 21.051, lng: 105.814, sports: ["running", "cycling"], type: "Điểm hẹn công cộng", facilities: "Vòng hồ 14.8km · Trạm nước công cộng", hours: "24/7" },
      { id: "hn-v-rn2", name: "Điểm hẹn: Công viên Thống Nhất", district: "Hai Bà Trưng", address: "Cổng Trần Nhân Tông, Hai Bà Trưng, Hà Nội", lat: 21.015, lng: 105.843, sports: ["running"], type: "Điểm hẹn công cộng", facilities: "Đường nhựa phẳng 2.2km/vòng · Nhiều cây xanh", hours: "05:00–22:00" },
      { id: "hn-v-cy1", name: "Điểm hẹn: Cầu Nhật Tân (đầu Võ Chí Công)", district: "Tây Hồ", address: "Đầu đường Võ Chí Công, Tây Hồ, Hà Nội", lat: 21.084, lng: 105.816, sports: ["cycling"], type: "Điểm hẹn công cộng", facilities: "Cung đường thoáng 30–50km", hours: "05:00–20:00" },
      { id: "hn-v-sw1", name: "Bể bơi Bốn Mùa Trần Hưng Đạo", district: "Hoàn Kiếm", address: "4 Trần Hưng Đạo, Hoàn Kiếm, Hà Nội", lat: 21.021, lng: 105.861, sports: ["swimming"], type: "Sân công cộng", facilities: "Bể 25m trong nhà · Nước ấm 4 mùa · Cứu hộ", hours: "05:30–20:30" },
    ];
  }
  if (city === "dn") {
    return [
      { id: "dn-v-fb1", name: "Sân bóng Tuyên Sơn (Hải Châu)", district: "Hải Châu", address: "Làng Thể thao Tuyên Sơn, Hải Châu, Đà Nẵng", lat: 16.034, lng: 108.224, sports: ["football"], type: "Sân công cộng", facilities: "8 sân 5 & 7 · Đèn cao áp · Gửi xe rộng", hours: "05:30–22:30" },
      { id: "dn-v-fb2", name: "Sân bóng Hòa Xuân", district: "Cẩm Lệ", address: "Khu đô thị Hòa Xuân, Cẩm Lệ, Đà Nẵng", lat: 16.008, lng: 108.221, sports: ["football"], type: "Sân công cộng", facilities: "Cỏ nhân tạo mới · Phòng tắm", hours: "06:00–22:00" },
      { id: "dn-v-fb3", name: "Sân bóng Sơn Trà Arena", district: "Sơn Trà", address: "Ngô Quyền, Sơn Trà, Đà Nẵng", lat: 16.073, lng: 108.234, sports: ["football"], type: "Sân công cộng", facilities: "Sân 7 tiêu chuẩn · Quán nước", hours: "06:00–22:30" },
      { id: "dn-v-bm1", name: "CLB Cầu lông Tuyên Sơn", district: "Hải Châu", address: "Tuyên Sơn, Hải Châu, Đà Nẵng", lat: 16.035, lng: 108.225, sports: ["badminton"], type: "Sân công cộng", facilities: "10 sân thảm · Trần cao thoáng", hours: "05:30–22:00" },
      { id: "dn-v-bm2", name: "Sân Cầu lông Thanh Khê", district: "Thanh Khê", address: "Điện Biên Phủ, Thanh Khê, Đà Nẵng", lat: 16.065, lng: 108.191, sports: ["badminton"], type: "Sân công cộng", facilities: "6 sân thảm · Có quầy cầu", hours: "06:00–22:00" },
      { id: "dn-v-bm3", name: "Sân Cầu lông Ngũ Hành Sơn", district: "Ngũ Hành Sơn", address: "Lê Văn Hiến, Ngũ Hành Sơn, Đà Nẵng", lat: 16.028, lng: 108.248, sports: ["badminton"], type: "Sân công cộng", facilities: "6 sân thảm mới", hours: "05:30–22:00" },
      { id: "dn-v-bm4", name: "Nhà tập Hải Châu", district: "Hải Châu", address: "Phan Đăng Lưu, Hải Châu, Đà Nẵng", lat: 16.039, lng: 108.220, sports: ["badminton", "basketball"], type: "Sân công cộng", facilities: "Sàn đa năng · Ghế khán giả", hours: "06:00–21:30" },
      { id: "dn-v-pb1", name: "Pickleball Mỹ Khê Club", district: "Sơn Trà", address: "Võ Nguyên Giáp, Sơn Trà, Đà Nẵng", lat: 16.061, lng: 108.246, sports: ["pickleball"], type: "Sân công cộng", facilities: "6 sân mái che gần biển · Mặt sân mới", hours: "05:30–22:30" },
      { id: "dn-v-pb2", name: "Sân Pickleball Sơn Trà", district: "Sơn Trà", address: "Phạm Văn Đồng, Sơn Trà, Đà Nẵng", lat: 16.071, lng: 108.241, sports: ["pickleball"], type: "Sân công cộng", facilities: "4 sân Acrylic · Cho thuê vợt", hours: "06:00–22:00" },
      { id: "dn-v-pb3", name: "Cụm sân Hòa Xuân Courts", district: "Cẩm Lệ", address: "Đường 29/3, Cẩm Lệ, Đà Nẵng", lat: 16.011, lng: 108.219, sports: ["pickleball", "tennis"], type: "Sân công cộng", facilities: "6 sân thi đấu · Bãi đỗ ô tô", hours: "05:30–22:00" },
      { id: "dn-v-tn1", name: "Sân Tennis Bạch Đằng", district: "Hải Châu", address: "Ven sông Hàn, Hải Châu, Đà Nẵng", lat: 16.066, lng: 108.225, sports: ["tennis"], type: "Sân công cộng", facilities: "3 sân thoáng gió sông Hàn", hours: "05:30–21:30" },
      { id: "dn-v-tn2", name: "Sân Tennis An Thượng", district: "Ngũ Hành Sơn", address: "An Thượng, Ngũ Hành Sơn, Đà Nẵng", lat: 16.049, lng: 108.246, sports: ["tennis"], type: "Sân công cộng", facilities: "2 sân cứng · Đèn đêm", hours: "06:00–22:00" },
      { id: "dn-v-bk1", name: "Sân Bóng rổ Cung Thể thao Tiên Sơn", district: "Hải Châu", address: "Phan Đăng Lưu, Hải Châu, Đà Nẵng", lat: 16.037, lng: 108.224, sports: ["basketball"], type: "Sân công cộng", facilities: "4 rổ chuẩn ngoài trời & nhà thi đấu", hours: "05:30–21:30" },
      { id: "dn-v-bk2", name: "Sân Bóng rổ Hải Châu", district: "Hải Châu", address: "Đường 2/9, Hải Châu, Đà Nẵng", lat: 16.046, lng: 108.223, sports: ["basketball"], type: "Sân công cộng", facilities: "Sân 3v3 & 5v5 · Đèn LED", hours: "06:00–21:30" },
      { id: "dn-v-bi1", name: "CLB Billiards Nguyễn Văn Linh", district: "Hải Châu", address: "Nguyễn Văn Linh, Hải Châu, Đà Nẵng", lat: 16.060, lng: 108.215, sports: ["billiards"], type: "Sân công cộng", facilities: "14 bàn Pool chuẩn thi đấu", hours: "09:00–23:30" },
      { id: "dn-v-bi2", name: "CLB Carom Phan Châu Trinh", district: "Hải Châu", address: "Phan Châu Trinh, Hải Châu, Đà Nẵng", lat: 16.064, lng: 108.221, sports: ["billiards"], type: "Sân công cộng", facilities: "8 bàn Carom 3 băng Hollywood", hours: "09:00–23:00" },
      { id: "dn-v-rn1", name: "Điểm hẹn: Công viên Biển Đông", district: "Sơn Trà", address: "Võ Nguyên Giáp, Sơn Trà, Đà Nẵng", lat: 16.069, lng: 108.247, sports: ["running", "cycling"], type: "Điểm hẹn công cộng", facilities: "Đường ven biển phẳng đẹp · Gió mát", hours: "24/7" },
      { id: "dn-v-rn2", name: "Điểm hẹn: Cầu Rồng (bờ Tây)", district: "Hải Châu", address: "Bạch Đằng, Hải Châu, Đà Nẵng", lat: 16.061, lng: 108.224, sports: ["running"], type: "Điểm hẹn công cộng", facilities: "Đường chạy ven sông Hàn sáng đèn", hours: "24/7" },
      { id: "dn-v-cy1", name: "Điểm hẹn: Chân bán đảo Sơn Trà", district: "Sơn Trà", address: "Hoàng Sa, Sơn Trà, Đà Nẵng", lat: 16.103, lng: 108.252, sports: ["cycling"], type: "Điểm hẹn công cộng", facilities: "Cung leo dốc & đường biển nổi tiếng", hours: "05:00–19:00" },
      { id: "dn-v-sw1", name: "Hồ bơi Thành tích cao Đà Nẵng", district: "Hải Châu", address: "Đường 2/9, Hải Châu, Đà Nẵng", lat: 16.042, lng: 108.224, sports: ["swimming"], type: "Sân công cộng", facilities: "Bể 50m chuẩn Olympic · Phân làn pace · Cứu hộ", hours: "05:30–19:30" },
    ];
  }
  // Default: TP.HCM
  return [
    { id: "hcm-v-fb1", name: "Sân bóng Chảo Lửa (Tân Bình)", district: "Tân Bình", address: "30 Phan Thúc Duyện, Tân Bình, TP.HCM", lat: 10.803, lng: 106.662, sports: ["football"], type: "Sân công cộng", facilities: "8 sân 5 & 7 · Cỏ mượt · Đèn LED", hours: "05:30–23:00" },
    { id: "hcm-v-fb2", name: "Cụm sân Phú Nhuận Arena", district: "Phú Nhuận", address: "Hoàng Minh Giám, Phú Nhuận, TP.HCM", lat: 10.807, lng: 106.678, sports: ["football"], type: "Sân công cộng", facilities: "6 sân 5 & 7 · Bãi xe máy & ô tô", hours: "06:00–22:30" },
    { id: "hcm-v-fb3", name: "Sân Thủ Đức Riverside", district: "Thủ Đức", address: "An Phú, TP. Thủ Đức, TP.HCM", lat: 10.799, lng: 106.748, sports: ["football"], type: "Sân công cộng", facilities: "4 sân 7 thoáng gió · Phòng thay đồ", hours: "05:30–23:00" },
    { id: "hcm-v-bm1", name: "CLB Cầu lông Kỳ Hòa (Quận 10)", district: "Quận 10", address: "796 Sư Vạn Hạnh, Quận 10, TP.HCM", lat: 10.774, lng: 106.668, sports: ["badminton"], type: "Sân công cộng", facilities: "12 sân thảm chuẩn · Trần cao 11m", hours: "05:30–23:00" },
    { id: "hcm-v-bm2", name: "Sân Cầu lông Bình Thạnh Park", district: "Bình Thạnh", address: "Nơ Trang Long, Bình Thạnh, TP.HCM", lat: 10.811, lng: 106.698, sports: ["badminton"], type: "Sân công cộng", facilities: "8 sân thảm · Quầy căng vợt", hours: "05:30–22:30" },
    { id: "hcm-v-bm3", name: "Sân Cầu lông Tân Phú Sport", district: "Tân Phú", address: "Lũy Bán Bích, Tân Phú, TP.HCM", lat: 10.785, lng: 106.634, sports: ["badminton"], type: "Sân công cộng", facilities: "10 sân thảm mới · Quạt mát", hours: "05:30–22:30" },
    { id: "hcm-v-bm4", name: "Nhà tập Phú Thọ (Quận 11)", district: "Quận 11", address: "219 Lý Thường Kiệt, Quận 11, TP.HCM", lat: 10.769, lng: 106.657, sports: ["badminton", "basketball"], type: "Sân công cộng", facilities: "Cụm nhà thi đấu lớn · Bãi xe rộng", hours: "06:00–22:00" },
    { id: "hcm-v-pb1", name: "An Phú Pickleball Club (Thủ Đức)", district: "Thủ Đức", address: "Song Hành, An Phú, TP. Thủ Đức, TP.HCM", lat: 10.801, lng: 106.743, sports: ["pickleball"], type: "Sân công cộng", facilities: "8 sân mái che · Mặt sân USAPA", hours: "05:30–22:30" },
    { id: "hcm-v-pb2", name: "Sân Thảo Điền Court", district: "Thủ Đức", address: "Xuân Thủy, Thảo Điền, TP. Thủ Đức, TP.HCM", lat: 10.805, lng: 106.735, sports: ["pickleball"], type: "Sân công cộng", facilities: "6 sân ngoài trời & có mái · Lounge", hours: "06:00–22:00" },
    { id: "hcm-v-pb3", name: "Landmark Riverside Courts", district: "Bình Thạnh", address: "Nguyễn Hữu Cảnh, Bình Thạnh, TP.HCM", lat: 10.794, lng: 106.721, sports: ["pickleball", "tennis"], type: "Sân công cộng", facilities: "Sân ven sông · Đèn LED chuẩn thi đấu", hours: "05:30–22:30" },
    { id: "hcm-v-tn1", name: "Cụm sân Tennis Kỳ Hòa 2", district: "Quận 10", address: "796 Sư Vạn Hạnh, Quận 10, TP.HCM", lat: 10.775, lng: 106.669, sports: ["tennis"], type: "Sân công cộng", facilities: "4 sân cứng · Có nhặt bóng", hours: "05:30–22:00" },
    { id: "hcm-v-tn2", name: "Sân Tennis Quận 7 Sky", district: "Quận 7", address: "Nguyễn Văn Linh, Quận 7, TP.HCM", lat: 10.733, lng: 106.716, sports: ["tennis"], type: "Sân công cộng", facilities: "4 sân cứng có đèn đêm", hours: "05:30–22:30" },
    { id: "hcm-v-bk1", name: "Sân Bóng rổ Hoa Lư (Quận 1)", district: "Quận 1", address: "2 Đinh Tiên Hoàng, Quận 1, TP.HCM", lat: 10.788, lng: 106.701, sports: ["basketball"], type: "Sân công cộng", facilities: "3 sân ngoài trời · Rổ kính cường lực", hours: "05:30–21:30" },
    { id: "hcm-v-bk2", name: "Nhà thi đấu Rạch Miễu", district: "Phú Nhuận", address: "1 Hoa Phượng, Phú Nhuận, TP.HCM", lat: 10.799, lng: 106.690, sports: ["basketball", "badminton"], type: "Sân công cộng", facilities: "Sàn gỗ điều hòa · Bảng điểm điện tử", hours: "06:00–21:30" },
    { id: "hcm-v-bi1", name: "CLB Billiards Midtown (Quận 3)", district: "Quận 3", address: "Võ Văn Tần, Quận 3, TP.HCM", lat: 10.776, lng: 106.688, sports: ["billiards"], type: "Sân công cộng", facilities: "18 bàn Pool Rasson · Điều hòa mát", hours: "09:00–23:30" },
    { id: "hcm-v-bi2", name: "CLB Carom Nguyễn Du", district: "Quận 1", address: "Nguyễn Du, Quận 1, TP.HCM", lat: 10.774, lng: 106.694, sports: ["billiards"], type: "Sân công cộng", facilities: "10 bàn Carom 3 băng chuẩn", hours: "09:00–23:00" },
    { id: "hcm-v-rn1", name: "Điểm hẹn: Công viên Sala (Thủ Đức)", district: "Thủ Đức", address: "Mai Chí Thọ, Khu đô thị Sala, Thủ Đức", lat: 10.773, lng: 106.723, sports: ["running", "cycling"], type: "Điểm hẹn công cộng", facilities: "Đường chạy rộng thoáng · Nhiều cây xanh", hours: "24/7" },
    { id: "hcm-v-rn2", name: "Điểm hẹn: Công viên Bến Bạch Đằng", district: "Quận 1", address: "Tôn Đức Thắng, Quận 1, TP.HCM", lat: 10.774, lng: 106.706, sports: ["running"], type: "Điểm hẹn công cộng", facilities: "Đường ven sông Sài Gòn sáng đèn", hours: "24/7" },
    { id: "hcm-v-cy1", name: "Điểm hẹn: Cầu Ba Son (phía Thủ Thiêm)", district: "Thủ Đức", address: "Chân cầu Ba Son, Thủ Thiêm, TP. Thủ Đức", lat: 10.781, lng: 106.712, sports: ["cycling"], type: "Điểm hẹn công cộng", facilities: "Cung đường 30–50km Mai Chí Thọ", hours: "05:00–20:00" },
    { id: "hcm-v-sw1", name: "Hồ bơi Yết Kiêu (Quận 1)", district: "Quận 1", address: "1 Nguyễn Thị Minh Khai, Quận 1, TP.HCM", lat: 10.789, lng: 106.704, sports: ["swimming"], type: "Sân công cộng", facilities: "Bể 50m & 25m chuẩn thi đấu · Cứu hộ thường trực", hours: "05:30–19:30" },
  ];
}

function buildGroupSeeds(city) {
  const cLabel = CITY_LABELS[city] || city;
  if (city === "hn") {
    return [
      { id: "hn-grp-1", sport_id: "badminton", name: "CLB Cầu Lông Cầu Giấy T3-T5", area: "Cầu Giấy", schedule: "Thứ 3 & Thứ 5 · 19:30–21:30", venue: "CLB Cầu lông Cầu Giấy", level: "TB → TB+", max_rsvp: 12, member_count: 19, rsvp_count: 8, note: "2 sân thảm cố định, chia tiền cầu minh bạch cuối tháng." },
      { id: "hn-grp-2", sport_id: "football", name: "FC Phố Cổ Sân 7 Cuối Tuần", area: "Nam Từ Liêm", schedule: "Chủ nhật · 17:30–19:00", venue: "Sân Mỹ Đình Riverside", level: "Phong trào vui vẻ", max_rsvp: 14, member_count: 24, rsvp_count: 11, note: "Nhận cáp kèo giao hữu sân 7 & tuyển thêm hậu vệ." },
      { id: "hn-grp-3", sport_id: "pickleball", name: "Tây Hồ Social Pickleball", area: "Tây Hồ", schedule: "Thứ 7 · 16:30–19:00", venue: "Pickleball Tây Hồ Club", level: "2.5+ → 3.5+", max_rsvp: 16, member_count: 28, rsvp_count: 12, note: "Xoay cặp social thân thiện, có HLV hướng dẫn người mới." },
      { id: "hn-grp-4", sport_id: "running", name: "Hồ Tây Dawn Runners", area: "Tây Hồ", schedule: "Thứ 7 & CN · 05:30", venue: "Điểm hẹn: Hồ Tây (Trích Sài)", level: "Pace 5:30–7:00 · No-drop", max_rsvp: 30, member_count: 46, rsvp_count: 18, note: "Chạy vòng Hồ Tây có pacer dẫn nhóm và chốt đoàn." },
    ];
  }
  if (city === "dn") {
    return [
      { id: "dn-grp-1", sport_id: "badminton", name: "Hội Cầu Lông Tuyên Sơn Đêm", area: "Hải Châu", schedule: "Thứ 2, 4, 6 · 19:00–21:00", venue: "CLB Cầu lông Tuyên Sơn", level: "TB → Khá", max_rsvp: 12, member_count: 21, rsvp_count: 9, note: "2 sân cố định, ưu tiên đánh đôi luân phiên công bằng." },
      { id: "dn-grp-2", sport_id: "pickleball", name: "Mỹ Khê Sea Breeze Pickleball", area: "Sơn Trà", schedule: "Thứ 4 & Thứ 7 · 17:30–19:30", venue: "Pickleball Mỹ Khê Club", level: "Mới chơi → 3.5", max_rsvp: 16, member_count: 31, rsvp_count: 13, note: "Giao lưu cởi mở gần biển Mỹ Khê, hỗ trợ mượn vợt." },
      { id: "dn-grp-3", sport_id: "football", name: "Sông Hàn United Sân 7", area: "Hải Châu", schedule: "Thứ 6 · 19:30–21:00", venue: "Sân bóng Tuyên Sơn (Hải Châu)", level: "Phong trào", max_rsvp: 14, member_count: 22, rsvp_count: 10, note: "Đá nội bộ & cáp giao hữu các đội bạn tại Đà Nẵng." },
      { id: "dn-grp-4", sport_id: "cycling", name: "Sơn Trà Sunrise Cycling", area: "Sơn Trà", schedule: "Chủ nhật · 05:15", venue: "Điểm hẹn: Chân bán đảo Sơn Trà", level: "Road / MTB · No-drop", max_rsvp: 20, member_count: 27, rsvp_count: 11, note: "Bắt buộc mũ bảo hiểm & đèn hậu. Cà phê giao lưu sau buổi." },
    ];
  }
  return [
    { id: "hcm-grp-1", sport_id: "badminton", name: "CLB Cầu Lông Kỳ Hòa T3-T5-T7", area: "Quận 10", schedule: "Thứ 3, 5, 7 · 19:00–21:00", venue: "CLB Cầu lông Kỳ Hòa (Quận 10)", level: "TB → TB+", max_rsvp: 12, member_count: 26, rsvp_count: 9, note: "2 sân thảm cố định, xoay cặp tự động không để ai chờ lâu." },
    { id: "hcm-grp-2", sport_id: "football", name: "Tân Bình Chảo Lửa FC", area: "Tân Bình", schedule: "Thứ 6 · 19:30–21:00", venue: "Sân bóng Chảo Lửa (Tân Bình)", level: "Phối hợp phong trào", max_rsvp: 14, member_count: 23, rsvp_count: 11, note: "Đá sân 7 vui vẻ, tôn trọng đối thủ, nhận cáp đội giao hữu." },
    { id: "hcm-grp-3", sport_id: "pickleball", name: "An Phú Social Pickleball Crew", area: "Thủ Đức", schedule: "Thứ 4 & CN · 18:00–20:30", venue: "An Phú Pickleball Club (Thủ Đức)", level: "2.5+ → 3.5+", max_rsvp: 16, member_count: 34, rsvp_count: 13, note: "3 sân có mái che, chào người mới & xếp vòng cân trình." },
    { id: "hcm-grp-4", sport_id: "running", name: "Sala Morning Runners · " + cLabel, area: "Thủ Đức", schedule: "Thứ 7 & CN · 05:30", venue: "Điểm hẹn: Công viên Sala (Thủ Đức)", level: "Pace 5:30–6:45 · No-drop", max_rsvp: 30, member_count: 52, rsvp_count: 19, note: "Nhóm chạy cộng đồng thân thiện, luôn có người chốt đoàn." },
  ];
}

function buildPlayerSeeds(city) {
  const cells = PLAY_CELLS[city] || PLAY_CELLS.hcm;
  const c0 = cells[0].id;
  const c1 = cells[1].id;
  const c2 = cells[2].id;
  const c3 = cells[3]?.id || c0;
  return [
    { client_id: `seed-${city}-p1`, display_name: "Thanh Đạt", sports: ["badminton", "pickleball"], visibility: "profile", play_cell: c0, level_summary: "Cầu lông TB+ · Pickleball 3.0", schedule_note: "Tối T3, T5, T7 (19:00–21:30)", bio: "Thích đánh đôi nhịp đều, đúng giờ và vui vẻ.", trust_rate: 99, sessions_count: 54 },
    { client_id: `seed-${city}-p2`, display_name: "Ngọc Hải", sports: ["badminton", "football", "running"], visibility: "profile", play_cell: c1, level_summary: "Cầu lông TB · Bóng đá Sân 7", schedule_note: "Tối T2, T4, T6 & Sáng CN", bio: "Tìm nhóm đánh cố định sau giờ làm quanh khu trung tâm.", trust_rate: 97, sessions_count: 31 },
    { client_id: `seed-${city}-p3`, display_name: "Bảo Trâm", sports: ["pickleball", "tennis"], visibility: "profile", play_cell: c2, level_summary: "Pickleball 3.0+ · Tennis Rally", schedule_note: "Chiều T7 & CN (16:00–19:30)", bio: "Chơi social vui vẻ, hoan nghênh cả bạn mới nhập môn.", trust_rate: 98, sessions_count: 29 },
    { client_id: `seed-${city}-p4`, display_name: "Gia Huy", sports: ["basketball", "football"], visibility: "profile", play_cell: c3, level_summary: "Bóng rổ 3v3 PG/SG · Bóng đá", schedule_note: "Tối T4, T6 (19:00–21:00)", bio: "Đánh 3v3 xoay vòng, ưu tiên đồng đội chịu chạy bài.", trust_rate: 96, sessions_count: 26 },
    { client_id: `seed-${city}-p5`, display_name: "Minh Thư", sports: ["swimming", "running", "cycling"], visibility: "profile", play_cell: c2, level_summary: "Bơi 2:15/100m · Chạy 5:45/km", schedule_note: "Sáng sớm 05:30–07:15", bio: "Tập bền chuẩn bị giải phong trào, thích nhóm No-drop.", trust_rate: 98, sessions_count: 37 },
    // 3 anonymous 'area' visibility profiles in c0 so >= 3 threshold works genuinely!
    { client_id: `seed-${city}-a1`, display_name: "Ẩn danh #1", sports: ["badminton", "pickleball"], visibility: "area", play_cell: c0, level_summary: "Mức TB", schedule_note: "Tối trong tuần", bio: "", trust_rate: 95, sessions_count: 12 },
    { client_id: `seed-${city}-a2`, display_name: "Ẩn danh #2", sports: ["badminton", "football"], visibility: "area", play_cell: c0, level_summary: "Mức TB+", schedule_note: "Tối T3, T5", bio: "", trust_rate: 97, sessions_count: 16 },
    { client_id: `seed-${city}-a3`, display_name: "Ẩn danh #3", sports: ["badminton", "running"], visibility: "area", play_cell: c0, level_summary: "Mức TBY – TB", schedule_note: "Cuối tuần", bio: "", trust_rate: 96, sessions_count: 14 },
  ];
}

function buildCitySeeds(city) {
  const venues = buildVenueSeeds(city);
  const byId = Object.fromEntries(venues.map((v) => [v.id, v]));
  const pick = (suffix) => byId[`${city}-v-${suffix}`] || venues[0];
  const area = city === "hn" ? "Cầu Giấy" : city === "dn" ? "Hải Châu" : "Quận 10 & Tân Bình";

  const make = (id, sport_id, vSuffix, data) => {
    const ven = pick(vSuffix);
    return {
      id: `${city}-${id}`,
      sport_id,
      venue_id: ven.id,
      venue: ven.name,
      district: ven.district,
      lat: ven.lat,
      lng: ven.lng,
      source_badge: ven.type,
      ...data,
    };
  };

  return [
    make("fb-1", "football", "fb1", {
      title: "Kèo Sân 7 giao lưu · Cần gấp 1 Thủ môn & 2 Cầu thủ",
      time_text: "Tối nay · 19:30–21:00",
      short_time: "19:30",
      format: "Sân 7",
      level: "Phối hợp phong trào",
      host_name: "Minh Quân",
      host_trust: "97% đúng hẹn · 31 buổi",
      reason: `Khớp giờ tối nay · Đúng khu vực ${area}`,
      total_seats: 14,
      filled_seats: 11,
      fee_note: "Chia ngoài app ~65k/người",
      tags: ["Sân 7", "Thủ môn", "Tối nay"],
      selector_label: "CHỌN VỊ TRÍ THI ĐẤU",
      slots: [
        { id: "gk", label: "Thủ môn", sub: "Còn 1 suất", disabled: false, seats: 1 },
        { id: "def", label: "Hậu vệ", sub: "Còn 1 suất", disabled: false, seats: 1 },
        { id: "mid", label: "Tiền vệ", sub: "Còn 1 suất", disabled: false, seats: 1 },
        { id: "fwd", label: "Tiền đạo", sub: "Đã đủ", disabled: true, seats: 1 },
        { id: "flex", label: "Linh hoạt", sub: "Cầu thủ sân", disabled: false, seats: 1 },
        { id: "pair", label: "Đi cùng bạn", sub: "2 suất sân", disabled: false, seats: 2 },
      ],
    }),
    make("fb-2", "football", "fb2", {
      title: "Sân 5 nhẹ nhàng sau giờ làm · Chào người mới",
      time_text: "Ngày mai · 18:00–19:30",
      short_time: "Mai 18:00",
      format: "Sân 5",
      level: "Làm quen đội hình",
      host_name: "Hoàng Nam",
      host_trust: "94% đúng hẹn · 18 buổi",
      reason: "Phù hợp mục tiêu giao lưu nhẹ nhàng",
      total_seats: 10,
      filled_seats: 8,
      fee_note: "Chia ngoài app ~55k/người",
      tags: ["Sân 5"],
      selector_label: "CHỌN SUẤT SÂN 5",
      slots: [
        { id: "gk", label: "Thủ môn", sub: "Đã đủ", disabled: true, seats: 1 },
        { id: "out", label: "1 Cầu thủ", sub: "Còn 2 suất", disabled: false, seats: 1 },
        { id: "pair", label: "Đi cặp 2 người", sub: "Giữ đồng thời", disabled: false, seats: 2 },
      ],
    }),
    make("fb-3", "football", "fb3", {
      title: "Tìm đội giao hữu Sân 7 · Đã có sẵn sân đẹp",
      time_text: "Chủ nhật · 17:30–19:00",
      short_time: "CN 17:30",
      format: "Sân 7 · Cáp đội",
      level: "Chủ động phối hợp",
      host_name: "Đức Anh FC",
      host_trust: "98% đúng hẹn · 42 buổi",
      reason: "Xác nhận hai đội độc lập trước khi chốt trận",
      total_seats: 2,
      filled_seats: 1,
      fee_note: "Thỏa thuận chia tiền sân 50/50",
      tags: ["Sân 7", "Cáp đội"],
      selector_label: "HÌNH THỨC GIAO HỮU",
      slots: [{ id: "team", label: "Cáp nguyên đội", sub: "Đội trưởng xác nhận", disabled: false, seats: 1 }],
    }),
    make("bm-1", "badminton", "bm1", {
      title: "Kèo Đánh đôi TB – TB+ · 2 sân thảm đẹp, xoay vòng đều",
      time_text: "Tối nay · 19:00–21:00",
      short_time: "19:00",
      format: "Đánh đôi · 2 sân",
      level: "TB → TB+",
      host_name: "Thanh Đạt",
      host_trust: "99% đúng hẹn · 54 buổi",
      reason: "Đúng tối nay · Khớp trình độ TB+ cộng đồng",
      total_seats: 10,
      filled_seats: 8,
      fee_note: "Sổ chia phí ngoài app ~75k (gồm cầu)",
      tags: ["TB", "TB+", "Đánh đôi", "Tối nay"],
      selector_label: "CHỌN KIỂU ĐĂNG KÝ",
      slots: [
        { id: "solo", label: "1 suất lẻ", sub: "Giao dịch nguyên tử", disabled: false, seats: 1 },
        { id: "pair", label: "Đi cặp 2 người", sub: "Giữ 2 suất liền", disabled: false, seats: 2 },
        { id: "wait", label: "Vào hàng chờ", sub: "Khi đủ chỗ", disabled: false, seats: 1, waitlist: true },
      ],
    }),
    make("bm-2", "badminton", "bm2", {
      title: "Cầu lông chào người mới & TBY · Không áp lực điểm",
      time_text: "Tối nay · 20:00–22:00",
      short_time: "20:00",
      format: "Đánh đôi · Chào mới",
      level: "Mới chơi → TBY",
      host_name: "Ngọc Hải",
      host_trust: "95% đúng hẹn · 21 buổi",
      reason: "Thân thiện người mới · Giới hạn 5 người/sân",
      total_seats: 8,
      filled_seats: 5,
      fee_note: "Chia ngoài app ~60k/người",
      tags: ["TBY", "Đánh đôi", "Tối nay"],
      selector_label: "CHỌN KIỂU ĐĂNG KÝ",
      slots: [
        { id: "solo", label: "1 suất lẻ", sub: "Còn chỗ", disabled: false, seats: 1 },
        { id: "pair", label: "Đi cặp 2 người", sub: "Giữ đồng thời", disabled: false, seats: 2 },
      ],
    }),
    make("bm-3", "badminton", "bm3", {
      title: "Kèo Khá nhịp nhanh · Đánh set 21 điểm, cầu chuẩn thi đấu",
      time_text: "Ngày mai · 07:00–09:00",
      short_time: "Mai 07:00",
      format: "Đánh đôi · Nhịp cao",
      level: "TB+ → Khá",
      host_name: "Tuấn Kiệt",
      host_trust: "96% đúng hẹn · 37 buổi",
      reason: "Kèo sáng cuối tuần · Còn 1 suất cuối",
      total_seats: 8,
      filled_seats: 7,
      fee_note: "Chia ngoài app ~85k/người",
      tags: ["TB+", "Khá", "Đánh đôi"],
      selector_label: "CHỌN KIỂU ĐĂNG KÝ",
      slots: [
        { id: "solo", label: "Suất lẻ cuối", sub: "Tranh suất an toàn", disabled: false, seats: 1 },
        { id: "pair", label: "Đi cặp 2 người", sub: "Hàng chờ cặp", disabled: false, seats: 2, waitlist: true },
      ],
    }),
    make("bm-4", "badminton", "bm4", {
      title: "Cầu lông TB sáng Chủ nhật · Có bảng xoay lượt công bằng",
      time_text: "Chủ nhật · 08:00–10:00",
      short_time: "CN 08:00",
      format: "Đánh đôi · 3 sân",
      level: "TB",
      host_name: "Lan Anh",
      host_trust: "98% đúng hẹn · 63 buổi",
      reason: "Kèo đã đầy — mở hàng chờ tự động mời khi có người rút",
      total_seats: 12,
      filled_seats: 12,
      fee_note: "Chia ngoài app ~70k/người",
      tags: ["TB", "Đánh đôi"],
      selector_label: "TRẠNG THÁI HÀNG CHỜ",
      slots: [
        { id: "wait-1", label: "Hàng chờ (1 người)", sub: "Tự mời khi trống", disabled: false, seats: 1, waitlist: true },
        { id: "wait-2", label: "Hàng chờ cặp (2)", sub: "Giữ cặp khi trống 2", disabled: false, seats: 2, waitlist: true },
      ],
    }),
    make("pb-1", "pickleball", "pb1", {
      title: "Social Pickleball 2 sân có mái che · Xếp vòng cân trình",
      time_text: "Tối nay · 18:30–20:30",
      short_time: "18:30",
      format: "Đánh đôi · Social",
      level: "Kiểm soát pha bóng · DUPR ~3.0 (tự khai)",
      host_name: "Bảo Trâm",
      host_trust: "97% đúng hẹn · 29 buổi",
      reason: "Hệ DUPR tự khai không tự quy đổi sang thang khác",
      total_seats: 8,
      filled_seats: 6,
      fee_note: "Chia ngoài app ~90k/người",
      tags: ["3.0+", "Social", "Đánh đôi", "Tối nay"],
      selector_label: "CHỌN KIỂU THAM GIA",
      slots: [
        { id: "solo", label: "1 suất lẻ", sub: "Xoay cặp tại sân", disabled: false, seats: 1 },
        { id: "pair", label: "Cặp cố định (2)", sub: "Đánh chung cặp", disabled: false, seats: 2 },
      ],
    }),
    make("pb-2", "pickleball", "pb2", {
      title: "Kèo Pickleball nhập môn · Hướng dẫn luật khu vực bếp",
      time_text: "Ngày mai · 17:00–19:00",
      short_time: "Mai 17:00",
      format: "Đánh đôi · Chào mới",
      level: "Học luật & chạm bóng · 2.5+",
      host_name: "Khánh Linh",
      host_trust: "96% đúng hẹn · 15 buổi",
      reason: "Chào người mới · NR là chưa có rating",
      total_seats: 8,
      filled_seats: 4,
      fee_note: "Chia ngoài app ~80k/người",
      tags: ["2.5+", "Social", "Đánh đôi"],
      selector_label: "CHỌN KIỂU THAM GIA",
      slots: [
        { id: "solo", label: "1 suất lẻ", sub: "Còn chỗ", disabled: false, seats: 1 },
        { id: "pair", label: "Đi cặp 2 người", sub: "Giữ 2 suất", disabled: false, seats: 2 },
      ],
    }),
    make("pb-3", "pickleball", "pb3", {
      title: "Kèo Đôi 3.5+ đánh chiến thuật · Reset & Drop nhịp chắc",
      time_text: "Chủ nhật · 16:00–18:00",
      short_time: "CN 16:00",
      format: "Đánh đôi",
      level: "Chủ động chiến thuật · 3.5+",
      host_name: "Quốc Huy",
      host_trust: "99% đúng hẹn · 41 buổi",
      reason: "Còn 2 suất mở cho người có nền tảng chắc",
      total_seats: 6,
      filled_seats: 4,
      fee_note: "Chia ngoài app ~110k/người",
      tags: ["3.5+", "Đánh đôi"],
      selector_label: "CHỌN KIỂU THAM GIA",
      slots: [
        { id: "solo", label: "1 suất lẻ", sub: "Còn chỗ", disabled: false, seats: 1 },
        { id: "pair", label: "Đăng ký cặp", sub: "Khớp cả 2 suất", disabled: false, seats: 2 },
      ],
    }),
    make("tn-1", "tennis", "tn1", {
      title: "Tennis Đánh đôi sáng sớm · Giữ rally đều, giao bóng ổn",
      time_text: "Ngày mai · 06:00–08:00",
      short_time: "Mai 06:00",
      format: "Đánh đôi",
      level: "Chủ động điều bóng · NTRP 3.0 (chưa xác minh)",
      host_name: "Thành Trung",
      host_trust: "98% đúng hẹn · 34 buổi",
      reason: "Khung giờ mát sáng cuối tuần · Còn 2 chỗ",
      total_seats: 4,
      filled_seats: 2,
      fee_note: "Chia tiền sân + nhặt bóng ngoài app",
      tags: ["Đánh đôi", "Giữ rally", "NTRP 3.0", "Sáng sớm"],
      selector_label: "CHỌN SUẤT TENNIS",
      slots: [
        { id: "solo", label: "1 suất lẻ", sub: "Còn chỗ", disabled: false, seats: 1 },
        { id: "pair", label: "Cặp 2 người", sub: "Đủ 4 người ngay", disabled: false, seats: 2 },
      ],
    }),
    make("tn-2", "tennis", "tn2", {
      title: "Tập rally 1-1 buổi tối · Luyện trái tay và lên lưới",
      time_text: "Tối nay · 19:00–20:30",
      short_time: "19:00",
      format: "Đánh đơn",
      level: "Giữ rally",
      host_name: "Duy Khánh",
      host_trust: "94% đúng hẹn · 12 buổi",
      reason: "Kèo đánh đơn 1 vs 1 rõ ràng",
      total_seats: 2,
      filled_seats: 1,
      fee_note: "Chia 50/50 tiền sân ngoài app",
      tags: ["Đánh đơn", "Giữ rally"],
      selector_label: "CHỌN SUẤT ĐÁNH ĐƠN",
      slots: [{ id: "solo", label: "Nhận suất 1v1", sub: "Còn 1 chỗ", disabled: false, seats: 1 }],
    }),
    make("bk-1", "basketball", "bk1", {
      title: "Bóng rổ 3v3 nửa sân · Đánh xoay vòng 3 đội tối nay",
      time_text: "Tối nay · 19:00–21:00",
      short_time: "19:00",
      format: "3v3",
      level: "Chơi nhóm cơ bản",
      host_name: "Gia Huy",
      host_trust: "96% đúng hẹn · 26 buổi",
      reason: "Khớp thể thức 3v3 · Đang mở 2 vị trí",
      total_seats: 9,
      filled_seats: 7,
      fee_note: "Chia ngoài app ~45k/người",
      tags: ["3v3", "Hậu vệ", "Trung phong", "Tối nay"],
      selector_label: "CHỌN VỊ TRÍ BÓNG RỔ",
      slots: [
        { id: "guard", label: "Hậu vệ (G)", sub: "Còn 1 suất", disabled: false, seats: 1 },
        { id: "fwd", label: "Tiền phong (F)", sub: "Đã đủ", disabled: true, seats: 1 },
        { id: "ctr", label: "Trung phong (C)", sub: "Còn 1 suất", disabled: false, seats: 1 },
        { id: "any", label: "Linh hoạt", sub: "Theo đội hình", disabled: false, seats: 1 },
      ],
    }),
    make("bk-2", "basketball", "bk2", {
      title: "Full-court 5v5 sân gỗ có điều hòa · Phối hợp chiến thuật",
      time_text: "Chủ nhật · 15:00–17:00",
      short_time: "CN 15:00",
      format: "5v5",
      level: "Phối hợp có chiến thuật",
      host_name: "Hoàng Long",
      host_trust: "99% đúng hẹn · 44 buổi",
      reason: "Sân trong nhà chất lượng cao · Còn 3 suất",
      total_seats: 12,
      filled_seats: 9,
      fee_note: "Chia ngoài app ~95k/người",
      tags: ["5v5", "Hậu vệ"],
      selector_label: "CHỌN VỊ TRÍ 5V5",
      slots: [
        { id: "guard", label: "Hậu vệ (G)", sub: "Còn 1 suất", disabled: false, seats: 1 },
        { id: "fwd", label: "Tiền phong (F)", sub: "Còn 2 suất", disabled: false, seats: 1 },
        { id: "ctr", label: "Trung phong (C)", sub: "Đã đủ", disabled: true, seats: 1 },
      ],
    }),
    make("bi-1", "billiards", "bi1", {
      title: "Giao lưu Pool 9 bi · Hạng C → B (SportMap Pool v1)",
      time_text: "Tối nay · 20:00–22:30",
      short_time: "20:00",
      source_badge: "Chủ kèo tự khai",
      format: "Pool 9 bi",
      level: "Pool v1 · Hạng C → B",
      host_name: "Nhật Minh",
      host_trust: "95% đúng hẹn · 19 buổi",
      reason: "Không gộp thang Pool với Carom hay FargoRate",
      total_seats: 4,
      filled_seats: 2,
      fee_note: "Chia tiền giờ bàn tại quán",
      tags: ["Pool 9 bi", "Hạng C", "Hạng B"],
      selector_label: "CHỌN SUẤT BÀN POOL",
      slots: [
        { id: "solo", label: "1 cơ thủ", sub: "Còn chỗ", disabled: false, seats: 1 },
        { id: "pair", label: "Đi cặp 2 người", sub: "Đánh đôi 2v2", disabled: false, seats: 2 },
      ],
    }),
    make("bi-2", "billiards", "bi2", {
      title: "Carom 3 băng cuối tuần · Luyện đường bi & thế chạy đạn",
      time_text: "Thứ 7 · 14:00–16:30",
      short_time: "T7 14:00",
      format: "Carom 3 băng",
      level: "Carom v1 · Hạng B (Avg ~0.6 tự khai)",
      host_name: "Anh Tuấn",
      host_trust: "98% đúng hẹn · 27 buổi",
      reason: "Tách riêng phân môn Carom 3 băng",
      total_seats: 3,
      filled_seats: 2,
      fee_note: "Chia tiền bàn theo giờ ngoài app",
      tags: ["Carom 3 băng", "Hạng B"],
      selector_label: "CHỌN SUẤT CAROM",
      slots: [{ id: "solo", label: "1 cơ thủ", sub: "Còn 1 chỗ", disabled: false, seats: 1 }],
    }),
    make("rn-1", "running", "rn1", {
      title: "Chạy nhẹ 8 km bình minh · Có người dẫn & chốt đoàn",
      time_text: "Ngày mai · 05:30–06:45",
      short_time: "Mai 05:30",
      format: "Đường bằng · 8 km",
      level: "Pace 5:45–6:30 /km · No-drop",
      host_name: "Runner Club",
      host_trust: "99% đúng hẹn · 72 buổi",
      reason: "Chờ tại điểm hẹn · Không bỏ ai lại phía sau",
      total_seats: 16,
      filled_seats: 11,
      fee_note: "Miễn phí · Tự chuẩn bị nước",
      tags: ["5 km", "10 km", "Pace 6:00", "No-drop", "Sáng sớm"],
      selector_label: "CHỌN NHÓM PACE THAM KHẢO",
      slots: [
        { id: "p545", label: "Nhóm 5:45/km", sub: "Nhịp đều", disabled: false, seats: 1 },
        { id: "p615", label: "Nhóm 6:15/km", sub: "Vừa chạy vừa nói", disabled: false, seats: 1 },
        { id: "p645", label: "Chốt đoàn 6:45", sub: "Chào người mới", disabled: false, seats: 1 },
      ],
    }),
    make("rn-2", "running", "rn2", {
      title: "Tempo 10 km ven sông · Giữ nhịp ổn định tối Thứ 6",
      time_text: "Tối nay · 18:30–19:45",
      short_time: "18:30",
      format: "Đường bằng · 10 km",
      level: "Pace 5:00–5:30 /km · Chia nhóm",
      host_name: "Hải Đăng",
      host_trust: "96% đúng hẹn · 35 buổi",
      reason: "Điểm hẹn công cộng thoáng sáng",
      total_seats: 12,
      filled_seats: 9,
      fee_note: "Miễn phí",
      tags: ["10 km"],
      selector_label: "CHỌN NHÓM PACE",
      slots: [
        { id: "p500", label: "Pace 5:00/km", sub: "Còn chỗ", disabled: false, seats: 1 },
        { id: "p530", label: "Pace 5:30/km", sub: "Còn chỗ", disabled: false, seats: 1 },
      ],
    }),
    make("cy-1", "cycling", "cy1", {
      title: "Đạp sáng 35 km đường bằng · Không bỏ người lại",
      time_text: "Ngày mai · 05:15–07:30",
      short_time: "Mai 05:15",
      format: "Đường nhựa · 35 km",
      level: "24–28 km/h · Road / Hybrid",
      host_name: "Việt Hoàng",
      host_trust: "98% đúng hẹn · 40 buổi",
      reason: "Bắt buộc mũ bảo hiểm & đèn hậu · Chờ nhau ở điểm nghỉ",
      total_seats: 12,
      filled_seats: 8,
      fee_note: "Miễn phí · Tự túc cà phê sau buổi",
      tags: ["Road", "35 km", "No-drop", "Sáng sớm"],
      selector_label: "CHỌN NHÓM TỐC ĐỘ",
      slots: [
        { id: "s24", label: "Nhóm 24 km/h", sub: "Êm ái · No-drop", disabled: false, seats: 1 },
        { id: "s28", label: "Nhóm 28 km/h", sub: "Giữ guồng đều", disabled: false, seats: 1 },
      ],
    }),
    make("sw-1", "swimming", "sw1", {
      title: "Bơi bể 1.200m sáng sớm · Tập nhịp thở bơi sải",
      time_text: "Ngày mai · 06:15–07:30",
      short_time: "Mai 06:15",
      format: "Bể 50m · Bơi sải",
      level: "Pace 2:10–2:40 /100m",
      host_name: "Minh Thư",
      host_trust: "97% đúng hẹn · 23 buổi",
      reason: "Bơi bể hỗ trợ đầy đủ luồng · Tuân thủ quy định an toàn hồ",
      total_seats: 6,
      filled_seats: 4,
      fee_note: "Tự mua vé vào cổng hồ bơi",
      tags: ["Bể bơi", "Bơi sải", "1000m", "Sáng sớm"],
      selector_label: "CHỌN LÀN BƠI",
      slots: [
        { id: "lane1", label: "Làn 2:15/100m", sub: "Bơi sải liên tục", disabled: false, seats: 1 },
        { id: "lane2", label: "Làn 2:40/100m", sub: "Sải / ếch xen kẽ", disabled: false, seats: 1 },
      ],
    }),
  ];
}

function defaultSlotsForSport(sportId, totalSeats) {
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

// ============================================================================
// DURABLE OBJECT: SportMapArenaDB (SQLite-backed: per-city shards + global:auth)
// ============================================================================
export class SportMapArenaDB extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      this.ensureSchema();
    });
  }

  ensureColumn(table, col, def) {
    const cols = this.ctx.storage.sql
      .exec(`PRAGMA table_info(${table})`)
      .toArray()
      .map((r) => r.name);
    if (!cols.includes(col)) {
      this.ctx.storage.sql.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  }

  ensureSchema() {
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY,
        city TEXT NOT NULL,
        sport_id TEXT NOT NULL,
        title TEXT NOT NULL,
        time_text TEXT NOT NULL,
        short_time TEXT NOT NULL,
        venue TEXT NOT NULL,
        source_badge TEXT NOT NULL,
        format TEXT NOT NULL,
        level TEXT NOT NULL,
        host_name TEXT NOT NULL,
        host_trust TEXT NOT NULL,
        reason TEXT NOT NULL,
        total_seats INTEGER NOT NULL,
        filled_seats INTEGER NOT NULL,
        fee_note TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        selector_label TEXT NOT NULL,
        slots_json TEXT NOT NULL,
        revision INTEGER NOT NULL DEFAULT 1,
        is_user_created INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS participations (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        player_name TEXT NOT NULL,
        slot_id TEXT NOT NULL,
        slot_label TEXT NOT NULL,
        seats INTEGER NOT NULL,
        is_waitlist INTEGER NOT NULL DEFAULT 0,
        request_id TEXT UNIQUE,
        created_at TEXT NOT NULL,
        UNIQUE(game_id, client_id)
      );

      CREATE TABLE IF NOT EXISTS game_messages (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS intents (
        id TEXT PRIMARY KEY,
        city TEXT NOT NULL,
        sport_id TEXT NOT NULL,
        area_label TEXT NOT NULL,
        title TEXT NOT NULL,
        time_window TEXT NOT NULL,
        level_note TEXT NOT NULL,
        creator_name TEXT NOT NULL,
        interest_count INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS intent_interests (
        intent_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (intent_id, client_id)
      );

      CREATE TABLE IF NOT EXISTS player_profiles (
        client_id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        city TEXT NOT NULL,
        sports_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- New V7 Full-Backend Tables (Non-Destructive)
      CREATE TABLE IF NOT EXISTS venues (
        id TEXT PRIMARY KEY,
        city TEXT NOT NULL,
        name TEXT NOT NULL,
        district TEXT NOT NULL,
        address TEXT NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        sports_json TEXT NOT NULL,
        venue_type TEXT NOT NULL,
        facilities TEXT NOT NULL,
        open_hours TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS venue_proposals (
        id TEXT PRIMARY KEY,
        city TEXT NOT NULL,
        name TEXT NOT NULL,
        district TEXT NOT NULL,
        address TEXT NOT NULL,
        sports_json TEXT NOT NULL,
        note TEXT NOT NULL,
        proposer_id TEXT NOT NULL,
        proposer_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending_review',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS game_expenses (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        label TEXT NOT NULL,
        amount_vnd INTEGER NOT NULL,
        paid_by TEXT NOT NULL,
        settled INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ready_radar (
        actor_id TEXT PRIMARY KEY,
        city TEXT NOT NULL,
        sport_id TEXT NOT NULL,
        play_cell TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS radar_grants (
        grant_token TEXT PRIMARY KEY,
        target_id TEXT NOT NULL,
        target_label TEXT NOT NULL,
        sport_id TEXT NOT NULL,
        play_cell TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sport_groups (
        id TEXT PRIMARY KEY,
        city TEXT NOT NULL,
        sport_id TEXT NOT NULL,
        name TEXT NOT NULL,
        area TEXT NOT NULL,
        schedule TEXT NOT NULL,
        venue TEXT NOT NULL,
        level TEXT NOT NULL,
        note TEXT NOT NULL,
        max_rsvp INTEGER NOT NULL DEFAULT 16,
        member_count INTEGER NOT NULL DEFAULT 1,
        rsvp_count INTEGER NOT NULL DEFAULT 1,
        owner_id TEXT NOT NULL DEFAULT '',
        join_code TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS group_members (
        group_id TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        member_name TEXT NOT NULL,
        rsvped INTEGER NOT NULL DEFAULT 0,
        joined_at TEXT NOT NULL,
        PRIMARY KEY (group_id, actor_id)
      );

      CREATE TABLE IF NOT EXISTS safety_reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        detail TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL
      );

      -- Global Auth / DM / Notifications / Feedback / Rate Limits
      CREATE TABLE IF NOT EXISTS auth_users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        city TEXT NOT NULL DEFAULT 'hcm',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dm_threads (
        id TEXT PRIMARY KEY,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        target_id TEXT NOT NULL,
        target_name TEXT NOT NULL,
        sport_id TEXT NOT NULL,
        context_note TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dm_messages (
        id TEXT PRIMARY KEY,
        thread_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        actor_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        link_json TEXT NOT NULL DEFAULT '{}',
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS feedback_items (
        id TEXT PRIMARY KEY,
        actor_id TEXT NOT NULL,
        category TEXT NOT NULL,
        message TEXT NOT NULL,
        contact_email TEXT NOT NULL DEFAULT '',
        allow_contact INTEGER NOT NULL DEFAULT 0,
        page_context TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'received',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS rate_limits (
        bucket_key TEXT PRIMARY KEY,
        hits INTEGER NOT NULL DEFAULT 0,
        reset_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_games_sport ON games(sport_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_messages_game ON game_messages(game_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_participations_game ON participations(game_id, is_waitlist, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_venues_city ON venues(city, district);
      CREATE INDEX IF NOT EXISTS idx_expenses_game ON game_expenses(game_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_radar_cell ON ready_radar(city, sport_id, play_cell, expires_at);
      CREATE INDEX IF NOT EXISTS idx_notif_actor ON notifications(actor_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_dm_pair ON dm_threads(sender_id, target_id);
      CREATE INDEX IF NOT EXISTS idx_dm_msgs ON dm_messages(thread_id, created_at ASC);
    `);

    // Non-destructive column additions for live shards already migrated at v1
    this.ensureColumn("games", "host_client_id", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("games", "status", "TEXT NOT NULL DEFAULT 'open'");
    this.ensureColumn("games", "cancel_reason", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("games", "venue_id", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("games", "district", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("games", "lat", "REAL");
    this.ensureColumn("games", "lng", "REAL");

    this.ensureColumn("participations", "needs_reconfirmation", "INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("participations", "attendance_status", "TEXT NOT NULL DEFAULT 'pending'");

    this.ensureColumn("intents", "intent_type", "TEXT NOT NULL DEFAULT 'session'");
    this.ensureColumn("intents", "creator_client_id", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("intents", "linked_game_id", "TEXT NOT NULL DEFAULT ''");

    this.ensureColumn("player_profiles", "visibility", "TEXT NOT NULL DEFAULT 'hidden'");
    this.ensureColumn("player_profiles", "play_cell", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "level_summary", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "schedule_note", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "bio", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "trust_rate", "INTEGER NOT NULL DEFAULT 96");
    this.ensureColumn("player_profiles", "sessions_count", "INTEGER NOT NULL DEFAULT 0");
  }

  // ---- Rate Limiting (Fail-Closed Rolling Window) ----
  checkRateLimit(bucketKey, maxHits, windowMs) {
    const now = Date.now();
    const rows = this.ctx.storage.sql
      .exec("SELECT hits, reset_at FROM rate_limits WHERE bucket_key = ?", bucketKey)
      .toArray();
    if (rows.length === 0 || Number(rows[0].reset_at) <= now) {
      this.ctx.storage.sql.exec(
        "INSERT OR REPLACE INTO rate_limits (bucket_key, hits, reset_at) VALUES (?, 1, ?)",
        bucketKey,
        now + windowMs
      );
      return true;
    }
    const hits = Number(rows[0].hits) + 1;
    if (hits > maxHits) return false;
    this.ctx.storage.sql.exec("UPDATE rate_limits SET hits = ? WHERE bucket_key = ?", hits, bucketKey);
    return true;
  }

  // ---- Seed City Data Safely (Never Overwrites User Data) ----
  ensureSeeded(city) {
    const now = new Date().toISOString();

    // 1. Venues (new table — seed if empty even on existing shards!)
    const vCnt = Number(this.ctx.storage.sql.exec("SELECT COUNT(*) AS cnt FROM venues").one().cnt);
    if (vCnt === 0) {
      for (const v of buildVenueSeeds(city)) {
        this.ctx.storage.sql.exec(
          `INSERT OR IGNORE INTO venues (id, city, name, district, address, lat, lng, sports_json, venue_type, facilities, open_hours, verified, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          v.id,
          city,
          v.name,
          v.district,
          v.address,
          v.lat,
          v.lng,
          JSON.stringify(v.sports),
          v.type,
          v.facilities,
          v.hours,
          now
        );
      }
    }

    // 2. Games
    const gCnt = Number(this.ctx.storage.sql.exec("SELECT COUNT(*) AS cnt FROM games").one().cnt);
    if (gCnt === 0) {
      for (const g of buildCitySeeds(city)) {
        this.ctx.storage.sql.exec(
          `INSERT INTO games (
            id, city, sport_id, title, time_text, short_time, venue, source_badge,
            format, level, host_name, host_trust, reason, total_seats, filled_seats,
            fee_note, tags_json, selector_label, slots_json, revision, is_user_created,
            created_at, host_client_id, status, cancel_reason, venue_id, district, lat, lng
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, 'seed-host', 'open', '', ?, ?, ?, ?)`,
          g.id,
          city,
          g.sport_id,
          g.title,
          g.time_text,
          g.short_time,
          g.venue,
          g.source_badge,
          g.format,
          g.level,
          g.host_name,
          g.host_trust,
          g.reason,
          g.total_seats,
          g.filled_seats,
          g.fee_note,
          JSON.stringify(g.tags),
          g.selector_label,
          JSON.stringify(g.slots),
          now,
          g.venue_id || "",
          g.district || "",
          g.lat ?? null,
          g.lng ?? null
        );
      }

      const bmId = `${city}-bm-1`;
      this.ctx.storage.sql.exec(
        `INSERT INTO game_messages (id, game_id, client_id, sender_name, body, created_at)
         VALUES (?, ?, 'seed-host', 'Thanh Đạt (Chủ kèo)', 'Sân đã chốt 2 thảm số 3 và 4, mọi người nhớ mang giày đế không để lại vệt nhé!', ?)`,
        crypto.randomUUID(),
        bmId,
        now
      );
      this.ctx.storage.sql.exec(
        `INSERT INTO game_expenses (id, game_id, label, amount_vnd, paid_by, settled, created_by, created_at)
         VALUES (?, ?, 'Tiền thuê 2 sân thảm (2 giờ)', 480000, 'Thanh Đạt', 0, 'seed-host', ?)`,
        crypto.randomUUID(),
        bmId,
        now
      );
      this.ctx.storage.sql.exec(
        `INSERT INTO game_expenses (id, game_id, label, amount_vnd, paid_by, settled, created_by, created_at)
         VALUES (?, ?, '1 ống cầu chuẩn thi đấu', 240000, 'Thanh Đạt', 0, 'seed-host', ?)`,
        crypto.randomUUID(),
        bmId,
        now
      );

      this.ctx.storage.sql.exec(
        `INSERT INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at, intent_type, creator_client_id)
         VALUES (?, ?, 'badminton', ?, 'Gom 4 người lập sân cầu lông tối Thứ 4', '19:30–21:30 · Thứ 4', 'Mức TB – TB+', 'Thanh Đạt', 3, ?, 'session', 'seed-host')`,
        `${city}-intent-1`,
        city,
        CITY_LABELS[city] || city,
        now
      );
      this.ctx.storage.sql.exec(
        `INSERT INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at, intent_type, creator_client_id)
         VALUES (?, ?, 'pickleball', ?, 'Tuyển thành viên cố định Social Pickleball tối Thứ 7', '17:00–19:00 · Thứ 7', 'Chào người mới · 2.5+', 'Ngọc Hải', 4, ?, 'regular', 'seed-host')`,
        `${city}-intent-2`,
        city,
        CITY_LABELS[city] || city,
        now
      );
      this.ctx.storage.sql.exec(
        `INSERT INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at, intent_type, creator_client_id)
         VALUES (?, ?, 'football', ?, 'Tìm đội giao hữu Sân 7 tối Thứ 6 (chia tiền sân 50/50)', '19:30–21:00 · Thứ 6', 'Phong trào · Vui vẻ', 'Minh Quân FC', 2, ?, 'sparring', 'seed-host')`,
        `${city}-intent-3`,
        city,
        CITY_LABELS[city] || city,
        now
      );
    } else {
      // Backfill venue lat/lng/district on already-seeded live shards so radius scan works immediately!
      const venuesByName = new Map(buildVenueSeeds(city).map((v) => [v.name, v]));
      const missingCoords = this.ctx.storage.sql
        .exec("SELECT id, venue FROM games WHERE lat IS NULL LIMIT 50")
        .toArray();
      for (const row of missingCoords) {
        const ven = venuesByName.get(row.venue);
        if (ven) {
          this.ctx.storage.sql.exec(
            "UPDATE games SET venue_id = ?, district = ?, lat = ?, lng = ? WHERE id = ?",
            ven.id,
            ven.district,
            ven.lat,
            ven.lng,
            row.id
          );
        }
      }
      // Ensure starter expenses on bm-1 if empty
      const expCnt = Number(
        this.ctx.storage.sql.exec("SELECT COUNT(*) AS cnt FROM game_expenses WHERE game_id = ?", `${city}-bm-1`).one().cnt
      );
      if (expCnt === 0) {
        this.ctx.storage.sql.exec(
          `INSERT INTO game_expenses (id, game_id, label, amount_vnd, paid_by, settled, created_by, created_at)
           VALUES (?, ?, 'Tiền thuê 2 sân thảm (2 giờ)', 480000, 'Thanh Đạt', 0, 'seed-host', ?)`,
          crypto.randomUUID(),
          `${city}-bm-1`,
          now
        );
      }
    }

    // 3. Groups / Clubs
    const grpCnt = Number(this.ctx.storage.sql.exec("SELECT COUNT(*) AS cnt FROM sport_groups").one().cnt);
    if (grpCnt === 0) {
      for (const grp of buildGroupSeeds(city)) {
        this.ctx.storage.sql.exec(
          `INSERT OR IGNORE INTO sport_groups (id, city, sport_id, name, area, schedule, venue, level, note, max_rsvp, member_count, rsvp_count, owner_id, join_code, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'seed-host', ?, ?)`,
          grp.id,
          city,
          grp.sport_id,
          grp.name,
          grp.area,
          grp.schedule,
          grp.venue,
          grp.level,
          grp.note,
          grp.max_rsvp,
          grp.member_count,
          grp.rsvp_count,
          `SM-${city.toUpperCase()}-${grp.id.slice(-1)}`,
          now
        );
      }
    }

    // 4. Community Player Profiles (strictly opt-in visibility demo profiles)
    const seedP = Number(
      this.ctx.storage.sql
        .exec("SELECT COUNT(*) AS cnt FROM player_profiles WHERE client_id LIKE 'seed-%'")
        .one().cnt
    );
    if (seedP === 0) {
      for (const p of buildPlayerSeeds(city)) {
        this.ctx.storage.sql.exec(
          `INSERT OR IGNORE INTO player_profiles (client_id, display_name, city, sports_json, updated_at, visibility, play_cell, level_summary, schedule_note, bio, trust_rate, sessions_count)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          p.client_id,
          p.display_name,
          city,
          JSON.stringify(p.sports),
          now,
          p.visibility,
          p.play_cell,
          p.level_summary,
          p.schedule_note,
          p.bio,
          p.trust_rate,
          p.sessions_count
        );
      }
    }
  }

  // ==========================================================================
  // GLOBAL AUTH, SESSIONS, DM INBOX, NOTIFICATIONS, FEEDBACK (global:auth shard)
  // ==========================================================================
  async authRegister(payload, ipKey) {
    if (!this.checkRateLimit(`auth:reg:${ipKey}`, 10, 15 * 60 * 1000)) {
      throw new Error("Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.");
    }
    const email = sanitizeText(payload?.email, 120).toLowerCase();
    const password = typeof payload?.password === "string" ? payload.password : "";
    const displayName = sanitizeText(payload?.displayName, 36);
    const city = VALID_CITIES.has(payload?.city) ? payload.city : "hcm";

    if (!EMAIL_RE.test(email)) throw new Error("Địa chỉ email chưa hợp lệ.");
    if (password.length < 10 || password.length > 128) {
      throw new Error("Mật khẩu cần từ 10 đến 128 ký tự (chuẩn bảo mật SportMap).");
    }
    if (displayName.length < 2) throw new Error("Tên hiển thị cần ít nhất 2 ký tự.");
    assertNoContactLeak([["tên hiển thị", displayName]]);

    const exists = this.ctx.storage.sql.exec("SELECT id FROM auth_users WHERE email = ?", email).toArray();
    if (exists.length > 0) {
      throw new Error("Không thể đăng ký với email này. Hãy thử đăng nhập hoặc dùng email khác.");
    }

    const userId = `u_${crypto.randomUUID().slice(0, 12)}`;
    const saltBytes = crypto.getRandomValues(new Uint8Array(16));
    const saltHex = bytesToHex(saltBytes);
    const passHash = await hashPassword(password, saltHex);
    const now = new Date().toISOString();

    this.ctx.storage.sql.exec(
      "INSERT INTO auth_users (id, email, display_name, password_hash, password_salt, city, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      userId,
      email,
      displayName,
      passHash,
      saltHex,
      city,
      now
    );

    const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash = await sha256Hex(token);
    this.ctx.storage.sql.exec(
      "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
      tokenHash,
      userId,
      Date.now() + SESSION_TTL_MS,
      now
    );

    await this.pushNotification(
      userId,
      "welcome",
      "Chào mừng đến với SportMap!",
      "Hồ sơ của bạn mặc định ở chế độ Ẩn (Tàng hình). Bạn có thể bật hiển thị hoặc mở Radar 20 phút bất kỳ lúc nào.",
      { tab: "account" }
    );

    return {
      user: { id: userId, email, displayName, city, createdAt: now },
      sessionToken: token,
    };
  }

  async authLogin(payload, ipKey) {
    if (!this.checkRateLimit(`auth:login:${ipKey}`, 12, 15 * 60 * 1000)) {
      throw new Error("Quá nhiều lần thử đăng nhập. Vui lòng chờ vài phút.");
    }
    const email = sanitizeText(payload?.email, 120).toLowerCase();
    const password = typeof payload?.password === "string" ? payload.password : "";
    if (!email || !password) throw new Error("Email hoặc mật khẩu chưa đúng.");

    const rows = this.ctx.storage.sql.exec("SELECT * FROM auth_users WHERE email = ?", email).toArray();
    if (rows.length === 0) throw new Error("Email hoặc mật khẩu chưa đúng.");
    const u = rows[0];
    const computed = await hashPassword(password, u.password_salt);
    if (!timingSafeEqual(computed, u.password_hash)) {
      throw new Error("Email hoặc mật khẩu chưa đúng.");
    }

    const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash = await sha256Hex(token);
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
      tokenHash,
      u.id,
      Date.now() + SESSION_TTL_MS,
      now
    );

    return {
      user: { id: u.id, email: u.email, displayName: u.display_name, city: u.city, createdAt: u.created_at },
      sessionToken: token,
    };
  }

  async authResolveSession(rawToken) {
    if (!rawToken || rawToken.length < 32) return null;
    const tokenHash = await sha256Hex(rawToken);
    const rows = this.ctx.storage.sql
      .exec(
        `SELECT s.expires_at, u.id, u.email, u.display_name, u.city, u.created_at
         FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id
         WHERE s.token_hash = ?`,
        tokenHash
      )
      .toArray();
    if (rows.length === 0) return null;
    const row = rows[0];
    if (Number(row.expires_at) <= Date.now()) {
      this.ctx.storage.sql.exec("DELETE FROM auth_sessions WHERE token_hash = ?", tokenHash);
      return null;
    }
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      city: row.city,
      createdAt: row.created_at,
    };
  }

  async authLogout(rawToken) {
    if (!rawToken) return { ok: true };
    const tokenHash = await sha256Hex(rawToken);
    this.ctx.storage.sql.exec("DELETE FROM auth_sessions WHERE token_hash = ?", tokenHash);
    return { ok: true };
  }

  async pushNotification(actorId, kind, title, body, linkObj = {}) {
    if (!actorId || actorId === "seed-host") return;
    this.ctx.storage.sql.exec(
      `INSERT INTO notifications (id, actor_id, kind, title, body, link_json, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      crypto.randomUUID(),
      actorId,
      kind,
      sanitizeText(title, 100),
      sanitizeText(body, 280),
      JSON.stringify(linkObj || {}),
      new Date().toISOString()
    );
  }

  async listNotifications(actorId) {
    if (!actorId) return { notifications: [], unreadCount: 0 };
    const rows = this.ctx.storage.sql
      .exec(
        "SELECT * FROM notifications WHERE actor_id = ? ORDER BY created_at DESC LIMIT 30",
        actorId
      )
      .toArray();
    const notifications = rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      body: r.body,
      link: JSON.parse(r.link_json || "{}"),
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    }));
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { notifications, unreadCount };
  }

  async markNotificationsRead(actorId, notificationId = null) {
    if (!actorId) return { ok: true };
    if (notificationId) {
      this.ctx.storage.sql.exec(
        "UPDATE notifications SET is_read = 1 WHERE id = ? AND actor_id = ?",
        notificationId,
        actorId
      );
    } else {
      this.ctx.storage.sql.exec("UPDATE notifications SET is_read = 1 WHERE actor_id = ?", actorId);
    }
    return this.listNotifications(actorId);
  }

  // ---- DM Consent Gate (1 opening intro -> Accept / Reject / Block) ----
  async requestDm(actorId, senderName, payload) {
    if (!actorId) throw new Error("Thiếu thông tin phiên người dùng.");
    if (!this.checkRateLimit(`dm:req:${actorId}`, 15, 60 * 60 * 1000)) {
      throw new Error("Bạn đã gửi quá nhiều lời mời kết nối trong giờ qua.");
    }
    const targetId = sanitizeText(payload?.targetId, 64);
    const targetName = sanitizeText(payload?.targetName, 40) || "Người chơi SportMap";
    const sportId = VALID_SPORTS.has(payload?.sportId) ? payload.sportId : "badminton";
    const openingBody = sanitizeText(payload?.body, 320);
    if (!targetId || targetId === actorId) throw new Error("Người nhận không hợp lệ.");
    if (openingBody.length < 3) throw new Error("Vui lòng nhập lời mở đầu ít nhất 3 ký tự.");
    assertNoContactLeak([["lời mở đầu kết nối", openingBody]]);

    const existing = this.ctx.storage.sql
      .exec(
        `SELECT * FROM dm_threads
         WHERE (sender_id = ? AND target_id = ?) OR (sender_id = ? AND target_id = ?)
         LIMIT 1`,
        actorId,
        targetId,
        targetId,
        actorId
      )
      .toArray();

    if (existing.length > 0) {
      const th = existing[0];
      if (th.status === "blocked") throw new Error("Không thể gửi lời mời kết nối tới tài khoản này.");
      if (th.status === "pending") {
        throw new Error("Đã gửi lời mở đầu trước đó. Chỉ được nhắn tiếp sau khi người nhận đồng ý.");
      }
      if (th.status === "accepted") {
        return { thread: this.formatDmThread(th, actorId), alreadyConnected: true };
      }
    }

    const threadId = `dm_${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const isSeedTarget = targetId.startsWith("seed-");
    // Seed community demo partners auto-accept politely after opening message so user can try 2-way chat immediately!
    const initialStatus = isSeedTarget ? "accepted" : "pending";

    this.ctx.storage.sql.exec(
      `INSERT INTO dm_threads (id, sender_id, sender_name, target_id, target_name, sport_id, context_note, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      threadId,
      actorId,
      sanitizeText(senderName, 36) || "Thành viên SportMap",
      targetId,
      targetName,
      sportId,
      `Kết nối môn ${SPORT_META[sportId]?.label || sportId}`,
      initialStatus,
      now,
      now
    );

    this.ctx.storage.sql.exec(
      `INSERT INTO dm_messages (id, thread_id, sender_id, sender_name, body, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      crypto.randomUUID(),
      threadId,
      actorId,
      sanitizeText(senderName, 36) || "Thành viên SportMap",
      openingBody,
      now
    );

    if (isSeedTarget) {
      this.ctx.storage.sql.exec(
        `INSERT INTO dm_messages (id, thread_id, sender_id, sender_name, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        crypto.randomUUID(),
        threadId,
        targetId,
        targetName,
        `Chào ${sanitizeText(senderName, 36) || "bạn"}! Mình đã đồng ý kết nối. Cuối tuần này bạn rảnh khung giờ nào để rủ lập sân ${SPORT_META[sportId]?.label || ""} nhé?`,
        new Date(Date.now() + 800).toISOString()
      );
      await this.pushNotification(
        actorId,
        "dm_accepted",
        `${targetName} đã đồng ý kết nối`,
        `Hội thoại riêng môn ${SPORT_META[sportId]?.label || sportId} đã mở — bạn có thể hẹn buổi chơi ngay.`,
        { threadId }
      );
    } else {
      await this.pushNotification(
        targetId,
        "dm_request",
        `Lời mời kết nối từ ${senderName}`,
        `Môn ${SPORT_META[sportId]?.label || sportId}: "${openingBody.slice(0, 90)}"`,
        { threadId }
      );
    }

    const row = this.ctx.storage.sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).one();
    return { thread: this.formatDmThread(row, actorId) };
  }

  formatDmThread(row, viewerId) {
    const msgs = this.ctx.storage.sql
      .exec("SELECT id, sender_id, sender_name, body, created_at FROM dm_messages WHERE thread_id = ? ORDER BY created_at ASC LIMIT 40", row.id)
      .toArray()
      .map((m) => ({
        id: m.id,
        senderId: m.sender_id,
        senderName: m.sender_name,
        body: m.body,
        mine: m.sender_id === viewerId,
        createdAt: m.created_at,
      }));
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

  async listDmThreads(actorId) {
    if (!actorId) return { threads: [] };
    const rows = this.ctx.storage.sql
      .exec(
        "SELECT * FROM dm_threads WHERE (sender_id = ? OR target_id = ?) AND status != 'blocked' ORDER BY updated_at DESC LIMIT 20",
        actorId,
        actorId
      )
      .toArray();
    return { threads: rows.map((r) => this.formatDmThread(r, actorId)) };
  }

  async respondDm(actorId, threadId, action) {
    const allowed = new Set(["accept", "reject", "block"]);
    if (!allowed.has(action)) throw new Error("Thao tác phản hồi không hợp lệ.");
    const rows = this.ctx.storage.sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).toArray();
    if (rows.length === 0) throw new Error("Không tìm thấy hội thoại.");
    const th = rows[0];
    if (th.sender_id !== actorId && th.target_id !== actorId) {
      throw new Error("Bạn không có quyền thao tác hội thoại này.");
    }
    const nextStatus = action === "accept" ? "accepted" : action === "reject" ? "rejected" : "blocked";
    if (action === "accept" && th.target_id !== actorId) {
      throw new Error("Chỉ người nhận lời mời mới có quyền đồng ý.");
    }
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      "UPDATE dm_threads SET status = ?, updated_at = ? WHERE id = ?",
      nextStatus,
      now,
      threadId
    );
    if (nextStatus === "accepted") {
      await this.pushNotification(
        th.sender_id,
        "dm_accepted",
        `${th.target_name} đã chấp nhận kết nối`,
        "Hai bạn có thể trò chuyện hai chiều để chốt lịch ra sân.",
        { threadId }
      );
    }
    const updated = this.ctx.storage.sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).one();
    return { thread: this.formatDmThread(updated, actorId) };
  }

  async postDmMessage(actorId, senderName, threadId, payload) {
    const body = sanitizeText(payload?.body, 400);
    if (body.length < 1) throw new Error("Tin nhắn không được để trống.");
    const rows = this.ctx.storage.sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).toArray();
    if (rows.length === 0) throw new Error("Không tìm thấy hội thoại.");
    const th = rows[0];
    if (th.sender_id !== actorId && th.target_id !== actorId) {
      throw new Error("Bạn không có quyền nhắn trong hội thoại này.");
    }
    if (th.status !== "accepted") {
      throw new Error("Chỉ mở nhắn tin hai chiều sau khi hai bên đã đồng ý kết nối.");
    }
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      "INSERT INTO dm_messages (id, thread_id, sender_id, sender_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      crypto.randomUUID(),
      threadId,
      actorId,
      sanitizeText(senderName, 36) || "Thành viên SportMap",
      body,
      now
    );
    this.ctx.storage.sql.exec("UPDATE dm_threads SET updated_at = ? WHERE id = ?", now, threadId);
    const updated = this.ctx.storage.sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).one();
    return { thread: this.formatDmThread(updated, actorId) };
  }

  // ---- Feedback Box (Public + Member, aligned with original SportMap /feedback) ----
  async submitFeedback(actorId, payload, ipKey) {
    if (!this.checkRateLimit(`fb:${ipKey}`, 8, 60 * 60 * 1000)) {
      throw new Error("Bạn đã gửi nhiều góp ý liên tiếp. Vui lòng thử lại sau.");
    }
    const category = payload?.category === "bug" ? "bug" : "improve";
    const message = sanitizeText(payload?.message, 1500);
    const allowContact = Boolean(payload?.allowContact);
    const contactEmail = allowContact ? sanitizeText(payload?.contactEmail, 120).toLowerCase() : "";
    const pageContext = sanitizeText(payload?.pageContext, 120);

    if (message.length < 3) throw new Error("Nội dung góp ý cần từ 3 đến 1.500 ký tự.");
    if (allowContact && contactEmail && !EMAIL_RE.test(contactEmail)) {
      throw new Error("Email liên hệ chưa đúng định dạng.");
    }

    const id = `fb_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      `INSERT INTO feedback_items (id, actor_id, category, message, contact_email, allow_contact, page_context, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'received', ?)`,
      id,
      actorId || "guest",
      category,
      message,
      contactEmail,
      allowContact ? 1 : 0,
      pageContext,
      now
    );

    if (actorId && actorId !== "guest") {
      await this.pushNotification(
        actorId,
        "feedback",
        "Đã tiếp nhận góp ý của bạn",
        `Mã góp ý #${id} đã được ghi nhận vào hàng đợi đội ngũ SportMap.`,
        { feedbackId: id }
      );
    }

    return {
      feedback: { id, category, message, status: "received", createdAt: now },
    };
  }

  async listMyFeedback(actorId) {
    if (!actorId || actorId === "guest") return { items: [] };
    const rows = this.ctx.storage.sql
      .exec("SELECT id, category, message, status, created_at FROM feedback_items WHERE actor_id = ? ORDER BY created_at DESC LIMIT 10", actorId)
      .toArray();
    return {
      items: rows.map((r) => ({
        id: r.id,
        category: r.category,
        message: r.message,
        status: r.status,
        createdAt: r.created_at,
      })),
    };
  }

  // ==========================================================================
  // PER-CITY ARENA SHARD METHODS
  // ==========================================================================
  formatGameRow(row, actorId = "") {
    const waitlistCount = Number(
      this.ctx.storage.sql
        .exec("SELECT COUNT(*) AS cnt FROM participations WHERE game_id = ? AND is_waitlist = 1", row.id)
        .one().cnt
    );
    const msgCount = Number(
      this.ctx.storage.sql.exec("SELECT COUNT(*) AS cnt FROM game_messages WHERE game_id = ?", row.id).one().cnt
    );
    const expRow = this.ctx.storage.sql
      .exec("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_vnd), 0) AS total FROM game_expenses WHERE game_id = ?", row.id)
      .one();

    return {
      id: row.id,
      city: row.city,
      sportId: row.sport_id,
      title: row.title,
      time: row.time_text,
      shortTime: row.short_time,
      venue: row.venue,
      venueId: row.venue_id || "",
      district: row.district || "",
      lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : null,
      lng: row.lng !== null && row.lng !== undefined ? Number(row.lng) : null,
      sourceBadge: row.source_badge,
      format: row.format,
      level: row.level,
      hostName: row.host_name,
      hostTrust: row.host_trust,
      isHost: Boolean(actorId && row.host_client_id && row.host_client_id === actorId),
      status: row.status || "open",
      cancelReason: row.cancel_reason || "",
      cancelReasonLabel: CANCEL_REASON_LABELS[row.cancel_reason] || "",
      reason: row.reason,
      totalSeats: Number(row.total_seats),
      filledSeats: Number(row.filled_seats),
      waitlistCount,
      messageCount: msgCount,
      expenseCount: Number(expRow.cnt),
      expenseTotalVnd: Number(expRow.total),
      feeNote: row.fee_note,
      tags: JSON.parse(row.tags_json),
      selectorLabel: row.selector_label,
      slots: JSON.parse(row.slots_json),
      revision: Number(row.revision),
      isUserCreated: Boolean(row.is_user_created),
      createdAt: row.created_at,
    };
  }

  async getBootstrap(city, actorId) {
    this.ensureSeeded(city);
    const gameRows = this.ctx.storage.sql
      .exec("SELECT * FROM games WHERE status != 'cancelled' ORDER BY is_user_created DESC, created_at DESC")
      .toArray();
    const games = gameRows.map((r) => this.formatGameRow(r, actorId));

    const myParticipations = actorId
      ? this.ctx.storage.sql
          .exec("SELECT * FROM participations WHERE client_id = ?", actorId)
          .toArray()
          .map((p) => {
            let waitlistPosition = 0;
            if (p.is_waitlist) {
              waitlistPosition = Number(
                this.ctx.storage.sql
                  .exec(
                    "SELECT COUNT(*) AS cnt FROM participations WHERE game_id = ? AND is_waitlist = 1 AND created_at <= ?",
                    p.game_id,
                    p.created_at
                  )
                  .one().cnt
              );
            }
            return {
              gameId: p.game_id,
              slotId: p.slot_id,
              slotLabel: p.slot_label,
              seats: Number(p.seats),
              waitlist: Boolean(p.is_waitlist),
              waitlistPosition,
              needsReconfirmation: Boolean(p.needs_reconfirmation),
              attendanceStatus: p.attendance_status || "pending",
              playerName: p.player_name,
            };
          })
      : [];

    const intentRows = this.ctx.storage.sql
      .exec("SELECT * FROM intents ORDER BY created_at DESC LIMIT 24")
      .toArray();
    const myInterests = new Set(
      actorId
        ? this.ctx.storage.sql
            .exec("SELECT intent_id FROM intent_interests WHERE client_id = ?", actorId)
            .toArray()
            .map((r) => r.intent_id)
        : []
    );
    const intents = intentRows.map((r) => ({
      id: r.id,
      city: r.city,
      sportId: r.sport_id,
      intentType: r.intent_type || "session",
      areaLabel: r.area_label,
      title: r.title,
      timeWindow: r.time_window,
      levelNote: r.level_note,
      creatorName: r.creator_name,
      isCreator: Boolean(actorId && r.creator_client_id && r.creator_client_id === actorId),
      linkedGameId: r.linked_game_id || "",
      interestCount: Number(r.interest_count),
      interestedByMe: myInterests.has(r.id),
      createdAt: r.created_at,
    }));

    let profile = null;
    if (actorId) {
      const pRows = this.ctx.storage.sql
        .exec("SELECT * FROM player_profiles WHERE client_id = ?", actorId)
        .toArray();
      if (pRows.length > 0) {
        const pr = pRows[0];
        profile = {
          displayName: pr.display_name,
          city: pr.city,
          sports: JSON.parse(pr.sports_json),
          visibility: pr.visibility || "hidden",
          playCell: pr.play_cell || (PLAY_CELLS[city]?.[0]?.id || ""),
          levelSummary: pr.level_summary || "",
          scheduleNote: pr.schedule_note || "",
          bio: pr.bio || "",
          trustRate: Number(pr.trust_rate || 96),
          sessionsCount: Number(pr.sessions_count || 0),
          updatedAt: pr.updated_at,
        };
      }
    }

    const venues = await this.listVenues(city, {});
    const groups = await this.listGroups(city, actorId);

    return {
      city,
      cityLabel: CITY_LABELS[city] || city,
      cityCenter: CITY_CENTERS[city] || CITY_CENTERS.hcm,
      playCells: PLAY_CELLS[city] || PLAY_CELLS.hcm,
      games,
      venues: venues.venues,
      groups: groups.groups,
      myParticipations,
      intents,
      profile,
      stats: {
        totalGames: games.length,
        totalVenues: venues.venues.length,
        totalGroups: groups.groups.length,
        totalOpenSeats: games.reduce((sum, g) => sum + Math.max(0, g.totalSeats - g.filledSeats), 0),
        totalIntents: intents.length,
      },
    };
  }

  // ---- Venues + Coarse Radius Scan + Grouped Suggestions ----
  async listVenues(city, query = {}) {
    this.ensureSeeded(city);
    const sport = VALID_SPORTS.has(query.sport) ? query.sport : "";
    const q = foldVi(query.q || "");
    const coarseLat = roundCoarseCoord(query.lat);
    const coarseLng = roundCoarseCoord(query.lng);
    const radiusKm = [1, 3, 5, 10].includes(Number(query.radiusKm)) ? Number(query.radiusKm) : null;

    const rows = this.ctx.storage.sql
      .exec("SELECT * FROM venues WHERE city = ? AND verified = 1 ORDER BY district ASC, name ASC", city)
      .toArray();
    const gameCountRows = this.ctx.storage.sql
      .exec("SELECT venue, COUNT(*) AS cnt FROM games WHERE status = 'open' GROUP BY venue")
      .toArray();
    const gamesByVenue = new Map(gameCountRows.map((r) => [r.venue, Number(r.cnt)]));

    let list = rows.map((r) => {
      const sports = JSON.parse(r.sports_json);
      const distanceKm =
        coarseLat !== null && coarseLng !== null
          ? Math.round(haversineKm(coarseLat, coarseLng, Number(r.lat), Number(r.lng)) * 10) / 10
          : null;
      return {
        id: r.id,
        city: r.city,
        name: r.name,
        district: r.district,
        address: r.address,
        lat: Number(r.lat),
        lng: Number(r.lng),
        sports,
        venueType: r.venue_type,
        facilities: r.facilities,
        openHours: r.open_hours,
        openGameCount: gamesByVenue.get(r.name) || 0,
        distanceKm,
      };
    });

    if (sport) list = list.filter((v) => v.sports.includes(sport));
    if (q) {
      list = list.filter(
        (v) =>
          foldVi(v.name).includes(q) ||
          foldVi(v.district).includes(q) ||
          foldVi(v.address).includes(q) ||
          v.sports.some((s) => foldVi(SPORT_META[s]?.label || s).includes(q))
      );
    }
    if (radiusKm && coarseLat !== null && coarseLng !== null) {
      list = list.filter((v) => v.distanceKm !== null && v.distanceKm <= radiusKm);
      list.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
    }

    return {
      city,
      coarseCenter: coarseLat !== null && coarseLng !== null ? { lat: coarseLat, lng: coarseLng } : null,
      radiusKm,
      venues: list,
    };
  }

  async proposeVenue(city, actorId, payload) {
    this.ensureSeeded(city);
    if (!this.checkRateLimit(`vprop:${actorId || "guest"}`, 5, 24 * 60 * 60 * 1000)) {
      throw new Error("Bạn đã gửi tối đa 5 đề xuất sân trong ngày.");
    }
    const name = sanitizeText(payload?.name, 100);
    const district = sanitizeText(payload?.district, 60);
    const address = sanitizeText(payload?.address, 140);
    const note = sanitizeText(payload?.note, 220);
    const proposerName = sanitizeText(payload?.proposerName, 40) || "Thành viên SportMap";
    const sports = Array.isArray(payload?.sports)
      ? [...new Set(payload.sports.filter((s) => VALID_SPORTS.has(s)))].slice(0, 5)
      : VALID_SPORTS.has(payload?.sportId)
      ? [payload.sportId]
      : [];

    if (name.length < 3) throw new Error("Tên sân đề xuất cần ít nhất 3 ký tự.");
    if (district.length < 2) throw new Error("Vui lòng nhập quận/huyện hoặc khu vực.");
    if (sports.length === 0) throw new Error("Vui lòng chọn ít nhất 1 môn thể thao.");

    assertNoContactLeak([
      ["tên sân", name],
      ["địa chỉ", address],
      ["ghi chú", note],
    ]);

    const id = `vp_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    // Strictly queued in venue_proposals — NEVER auto-published into venues (ARCHITECTURE.md §7)
    this.ctx.storage.sql.exec(
      `INSERT INTO venue_proposals (id, city, name, district, address, sports_json, note, proposer_id, proposer_name, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?)`,
      id,
      city,
      name,
      district,
      address || `${district}, ${CITY_LABELS[city]}`,
      JSON.stringify(sports),
      note,
      actorId || "guest",
      proposerName,
      now
    );

    return {
      proposal: {
        id,
        name,
        district,
        sports,
        status: "pending_review",
        message: "Đã đưa vào hàng đợi kiểm duyệt nguồn sân công cộng (không tự động xuất bản).",
      },
    };
  }

  async getSuggestions(city, rawQuery) {
    this.ensureSeeded(city);
    const q = foldVi(rawQuery || "");
    if (!q) {
      return {
        sports: Object.values(SPORT_META).slice(0, 5),
        areas: (PLAY_CELLS[city] || []).slice(0, 4),
        venues: [],
        games: [],
      };
    }

    const sports = Object.values(SPORT_META)
      .filter((s) => foldVi(s.label).includes(q) || s.id.includes(q))
      .slice(0, 4);

    const areas = (PLAY_CELLS[city] || [])
      .filter((c) => foldVi(c.label).includes(q))
      .slice(0, 4);

    const vRows = this.ctx.storage.sql.exec("SELECT id, name, district, sports_json FROM venues WHERE city = ?", city).toArray();
    const venues = vRows
      .filter((v) => foldVi(v.name).includes(q) || foldVi(v.district).includes(q))
      .slice(0, 5)
      .map((v) => ({ id: v.id, name: v.name, district: v.district, sports: JSON.parse(v.sports_json) }));

    const gRows = this.ctx.storage.sql
      .exec("SELECT id, sport_id, title, venue, short_time FROM games WHERE status = 'open' ORDER BY created_at DESC")
      .toArray();
    const games = gRows
      .filter((g) => foldVi(g.title).includes(q) || foldVi(g.venue).includes(q))
      .slice(0, 5)
      .map((g) => ({ id: g.id, sportId: g.sport_id, title: g.title, venue: g.venue, shortTime: g.short_time }));

    return { sports, areas, venues, games };
  }

  // ---- Games CRUD + Edit + Cancel + Reconfirm + Attendance + Expenses ----
  async createGame(city, actorId, payload) {
    this.ensureSeeded(city);
    const sportId = sanitizeText(payload?.sportId, 24);
    if (!VALID_SPORTS.has(sportId)) {
      throw new Error("Môn thể thao không nằm trong danh mục cấu hình 9 môn.");
    }
    const title = sanitizeText(payload?.title, 120);
    const venue = sanitizeText(payload?.venue, 100);
    const timeText = sanitizeText(payload?.timeText, 64);
    const format = sanitizeText(payload?.format, 40) || "Giao lưu";
    const level = sanitizeText(payload?.level, 60) || "Chưa xác định";
    const hostName = sanitizeText(payload?.hostName, 40) || "Chủ kèo SportMap";
    const feeNote = sanitizeText(payload?.feeNote, 80) || "Chia phí ngoài app";
    const totalSeats = Math.max(2, Math.min(30, Math.round(Number(payload?.totalSeats) || 8)));
    const filledSeats = Math.max(1, Math.min(totalSeats - 1, Math.round(Number(payload?.filledSeats) || 1)));

    if (title.length < 4) throw new Error("Tiêu đề kèo cần ít nhất 4 ký tự.");
    if (venue.length < 3) throw new Error("Vui lòng nhập tên sân hoặc điểm hẹn công cộng.");
    if (timeText.length < 3) throw new Error("Vui lòng nhập khung giờ chơi.");

    assertNoContactLeak([
      ["tiêu đề", title],
      ["địa điểm", venue],
      ["ghi chú phí", feeNote],
      ["trình độ", level],
    ]);

    // Link public catalog venue if matched
    const vMatch = this.ctx.storage.sql
      .exec("SELECT id, district, lat, lng, venue_type FROM venues WHERE city = ? AND name = ? LIMIT 1", city, venue)
      .toArray()[0];
    const sourceBadge = vMatch ? vMatch.venue_type : sanitizeText(payload?.sourceBadge, 32) || "Chủ kèo tự khai";

    const id = `${city}-${sportId.slice(0, 2)}-${crypto.randomUUID().slice(0, 8)}`;
    const shortTimeMatch = timeText.match(/\d{1,2}:\d{2}/);
    const shortTime = shortTimeMatch ? shortTimeMatch[0] : timeText.slice(0, 10);
    const tags = Array.isArray(payload?.tags)
      ? payload.tags.map((t) => sanitizeText(t, 24)).filter(Boolean).slice(0, 5)
      : [format];
    const slots = defaultSlotsForSport(sportId, totalSeats);
    const now = new Date().toISOString();

    this.ctx.storage.sql.exec(
      `INSERT INTO games (
        id, city, sport_id, title, time_text, short_time, venue, source_badge,
        format, level, host_name, host_trust, reason, total_seats, filled_seats,
        fee_note, tags_json, selector_label, slots_json, revision, is_user_created,
        created_at, host_client_id, status, cancel_reason, venue_id, district, lat, lng
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Kèo mới tạo · Đang mở nhận', 'Vừa được cộng đồng đăng trên Cloudflare Edge', ?, ?, ?, ?, 'CHỌN SUẤT THAM GIA', ?, 1, 1, ?, ?, 'open', '', ?, ?, ?, ?)`,
      id,
      city,
      sportId,
      title,
      timeText,
      shortTime,
      venue,
      sourceBadge,
      format,
      level,
      hostName,
      totalSeats,
      filledSeats,
      feeNote,
      JSON.stringify(tags),
      JSON.stringify(slots),
      now,
      actorId || "",
      vMatch?.id || "",
      vMatch?.district || CITY_LABELS[city] || "",
      vMatch?.lat ?? CITY_CENTERS[city]?.lat ?? null,
      vMatch?.lng ?? CITY_CENTERS[city]?.lng ?? null
    );

    const created = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", id).one();
    return { game: this.formatGameRow(created, actorId) };
  }

  async editGame(city, gameId, actorId, payload) {
    this.ensureSeeded(city);
    const gRows = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray();
    if (gRows.length === 0) throw new Error("Không tìm thấy kèo này.");
    const g = gRows[0];
    if (!actorId || (g.host_client_id && g.host_client_id !== actorId)) {
      throw new Error("Chỉ chủ kèo mới có quyền cập nhật giờ hoặc sân của buổi chơi này.");
    }
    if (g.status === "cancelled") throw new Error("Kèo đã hủy không thể chỉnh sửa.");

    const title = sanitizeText(payload?.title, 120) || g.title;
    const timeText = sanitizeText(payload?.timeText, 64) || g.time_text;
    const venue = sanitizeText(payload?.venue, 100) || g.venue;
    const feeNote = sanitizeText(payload?.feeNote, 80) || g.fee_note;
    const totalSeats = payload?.totalSeats
      ? Math.max(Number(g.filled_seats), Math.min(30, Math.round(Number(payload.totalSeats))))
      : Number(g.total_seats);

    assertNoContactLeak([
      ["tiêu đề", title],
      ["địa điểm", venue],
      ["ghi chú phí", feeNote],
    ]);

    const scheduleChanged = timeText !== g.time_text || venue !== g.venue;
    const shortTimeMatch = timeText.match(/\d{1,2}:\d{2}/);
    const shortTime = shortTimeMatch ? shortTimeMatch[0] : timeText.slice(0, 10);

    this.ctx.storage.sql.exec(
      `UPDATE games SET title = ?, time_text = ?, short_time = ?, venue = ?, fee_note = ?, total_seats = ?, revision = revision + 1 WHERE id = ?`,
      title,
      timeText,
      shortTime,
      venue,
      feeNote,
      totalSeats,
      gameId
    );

    let affectedActors = [];
    if (scheduleChanged) {
      this.ctx.storage.sql.exec(
        "UPDATE participations SET needs_reconfirmation = 1 WHERE game_id = ? AND is_waitlist = 0",
        gameId
      );
      affectedActors = this.ctx.storage.sql
        .exec("SELECT client_id FROM participations WHERE game_id = ? AND is_waitlist = 0", gameId)
        .toArray()
        .map((r) => r.client_id);
    }

    const updated = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
    return {
      game: this.formatGameRow(updated, actorId),
      scheduleChanged,
      affectedActors,
    };
  }

  async cancelGame(city, gameId, actorId, payload) {
    this.ensureSeeded(city);
    const gRows = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray();
    if (gRows.length === 0) throw new Error("Không tìm thấy kèo này.");
    const g = gRows[0];
    if (!actorId || (g.host_client_id && g.host_client_id !== actorId)) {
      throw new Error("Chỉ chủ kèo mới có quyền hủy buổi chơi này.");
    }
    const reason = VALID_CANCEL_REASONS.has(payload?.reason) ? payload.reason : "host_emergency";
    this.ctx.storage.sql.exec(
      "UPDATE games SET status = 'cancelled', cancel_reason = ?, revision = revision + 1 WHERE id = ?",
      reason,
      gameId
    );
    const affectedActors = this.ctx.storage.sql
      .exec("SELECT client_id FROM participations WHERE game_id = ?", gameId)
      .toArray()
      .map((r) => r.client_id);
    const updated = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
    return {
      game: this.formatGameRow(updated, actorId),
      affectedActors,
      reasonLabel: CANCEL_REASON_LABELS[reason],
    };
  }

  async reconfirmSeat(city, gameId, actorId) {
    this.ensureSeeded(city);
    if (!actorId) throw new Error("Thiếu thông tin người dùng.");
    const existing = this.ctx.storage.sql
      .exec("SELECT * FROM participations WHERE game_id = ? AND client_id = ?", gameId, actorId)
      .toArray();
    if (existing.length === 0) throw new Error("Bạn chưa có suất trong kèo này.");
    this.ctx.storage.sql.exec(
      "UPDATE participations SET needs_reconfirmation = 0 WHERE id = ?",
      existing[0].id
    );
    return { ok: true, gameId, needsReconfirmation: false };
  }

  async recordAttendance(city, gameId, actorId, payload) {
    this.ensureSeeded(city);
    const status = VALID_ATTENDANCE.has(payload?.status) ? payload.status : "attended";
    const existing = this.ctx.storage.sql
      .exec("SELECT * FROM participations WHERE game_id = ? AND client_id = ? AND is_waitlist = 0", gameId, actorId)
      .toArray();
    if (existing.length === 0) throw new Error("Chỉ thành viên đã xác nhận suất mới có thể điểm danh.");
    this.ctx.storage.sql.exec(
      "UPDATE participations SET attendance_status = ? WHERE id = ?",
      status,
      existing[0].id
    );
    if (status === "attended") {
      this.ctx.storage.sql.exec(
        "UPDATE player_profiles SET sessions_count = sessions_count + 1 WHERE client_id = ?",
        actorId
      );
    }
    return { ok: true, gameId, attendanceStatus: status };
  }

  async joinGame(city, gameId, actorId, payload) {
    this.ensureSeeded(city);
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    const playerName = sanitizeText(payload?.playerName, 40) || "Người chơi SportMap";
    const slotId = sanitizeText(payload?.slotId, 32);
    const requestId = sanitizeText(payload?.requestId, 64) || crypto.randomUUID();
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");

    const existingReq = this.ctx.storage.sql
      .exec("SELECT * FROM participations WHERE request_id = ?", requestId)
      .toArray();
    if (existingReq.length > 0) {
      const gRow = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
      return {
        game: this.formatGameRow(gRow, clientId),
        participation: {
          gameId,
          slotId: existingReq[0].slot_id,
          slotLabel: existingReq[0].slot_label,
          seats: Number(existingReq[0].seats),
          waitlist: Boolean(existingReq[0].is_waitlist),
          needsReconfirmation: Boolean(existingReq[0].needs_reconfirmation),
          playerName: existingReq[0].player_name,
        },
        idempotent: true,
      };
    }

    const gRows = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray();
    if (gRows.length === 0) throw new Error("Không tìm thấy kèo này.");
    const g = gRows[0];
    if (g.status === "cancelled") throw new Error("Kèo này đã bị hủy.");

    const already = this.ctx.storage.sql
      .exec("SELECT * FROM participations WHERE game_id = ? AND client_id = ?", gameId, clientId)
      .toArray();
    if (already.length > 0) {
      return {
        game: this.formatGameRow(g, clientId),
        participation: {
          gameId,
          slotId: already[0].slot_id,
          slotLabel: already[0].slot_label,
          seats: Number(already[0].seats),
          waitlist: Boolean(already[0].is_waitlist),
          needsReconfirmation: Boolean(already[0].needs_reconfirmation),
          playerName: already[0].player_name,
        },
      };
    }

    const slots = JSON.parse(g.slots_json);
    const slot = slots.find((s) => s.id === slotId && !s.disabled);
    if (!slot) throw new Error("Lựa chọn suất không hợp lệ hoặc đã khóa.");

    const seatsNeeded = Math.max(1, Math.min(2, Number(slot.seats) || 1));
    const openSeats = Math.max(0, Number(g.total_seats) - Number(g.filled_seats));
    const goesToWaitlist = Boolean(slot.waitlist) || openSeats < seatsNeeded;
    const now = new Date().toISOString();

    this.ctx.storage.sql.exec(
      `INSERT INTO participations (id, game_id, client_id, player_name, slot_id, slot_label, seats, is_waitlist, request_id, created_at, needs_reconfirmation, attendance_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')`,
      crypto.randomUUID(),
      gameId,
      clientId,
      playerName,
      slot.id,
      slot.label,
      seatsNeeded,
      goesToWaitlist ? 1 : 0,
      requestId,
      now
    );

    if (!goesToWaitlist) {
      this.ctx.storage.sql.exec(
        "UPDATE games SET filled_seats = filled_seats + ?, revision = revision + 1 WHERE id = ?",
        seatsNeeded,
        gameId
      );
    }

    const waitlistPosition = goesToWaitlist
      ? Number(
          this.ctx.storage.sql
            .exec("SELECT COUNT(*) AS cnt FROM participations WHERE game_id = ? AND is_waitlist = 1", gameId)
            .one().cnt
        )
      : 0;

    const updated = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
    return {
      game: this.formatGameRow(updated, clientId),
      participation: {
        gameId,
        slotId: slot.id,
        slotLabel: slot.label,
        seats: seatsNeeded,
        waitlist: goesToWaitlist,
        waitlistPosition,
        needsReconfirmation: false,
        attendanceStatus: "pending",
        playerName,
      },
    };
  }

  async withdrawGame(city, gameId, actorId, payload) {
    this.ensureSeeded(city);
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");

    const existing = this.ctx.storage.sql
      .exec("SELECT * FROM participations WHERE game_id = ? AND client_id = ?", gameId, clientId)
      .toArray();
    if (existing.length === 0) {
      const gRow = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray()[0];
      return { game: gRow ? this.formatGameRow(gRow, clientId) : null, withdrawn: false };
    }

    const part = existing[0];
    this.ctx.storage.sql.exec("DELETE FROM participations WHERE id = ?", part.id);

    let promoted = null;
    let promotedActorId = null;
    if (!part.is_waitlist) {
      this.ctx.storage.sql.exec(
        "UPDATE games SET filled_seats = MAX(0, filled_seats - ?), revision = revision + 1 WHERE id = ?",
        Number(part.seats),
        gameId
      );
      const gNow = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
      const openNow = Math.max(0, Number(gNow.total_seats) - Number(gNow.filled_seats));
      const candidate = this.ctx.storage.sql
        .exec(
          "SELECT * FROM participations WHERE game_id = ? AND is_waitlist = 1 AND seats <= ? ORDER BY created_at ASC LIMIT 1",
          gameId,
          openNow
        )
        .toArray();
      if (candidate.length > 0) {
        const c = candidate[0];
        this.ctx.storage.sql.exec("UPDATE participations SET is_waitlist = 0 WHERE id = ?", c.id);
        this.ctx.storage.sql.exec(
          "UPDATE games SET filled_seats = filled_seats + ?, revision = revision + 1 WHERE id = ?",
          Number(c.seats),
          gameId
        );
        promoted = c.player_name;
        promotedActorId = c.client_id;
      }
    }

    const updated = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
    return { game: this.formatGameRow(updated, clientId), withdrawn: true, promoted, promotedActorId };
  }

  // ---- Off-app Expense Splitter Ledger (B07 — Strictly Record-Only) ----
  async listExpenses(city, gameId) {
    this.ensureSeeded(city);
    const gRow = this.ctx.storage.sql.exec("SELECT total_seats, filled_seats FROM games WHERE id = ?", gameId).toArray()[0];
    if (!gRow) throw new Error("Không tìm thấy kèo này.");
    const rows = this.ctx.storage.sql
      .exec("SELECT * FROM game_expenses WHERE game_id = ? ORDER BY created_at ASC", gameId)
      .toArray();
    const items = rows.map((r) => ({
      id: r.id,
      gameId: r.game_id,
      label: r.label,
      amountVnd: Number(r.amount_vnd),
      paidBy: r.paid_by,
      settled: Boolean(r.settled),
      createdAt: r.created_at,
    }));
    const totalVnd = items.reduce((s, i) => s + i.amountVnd, 0);
    const divisor = Math.max(1, Number(gRow.filled_seats));
    return {
      gameId,
      items,
      totalVnd,
      headcount: divisor,
      perPersonVnd: Math.round(totalVnd / divisor),
      disclaimer: "Sổ chia phí chỉ ghi nhận đối chiếu ngoài app · SportMap không thu tiền hay giữ cọc.",
    };
  }

  async addExpense(city, gameId, actorId, payload) {
    this.ensureSeeded(city);
    const label = sanitizeText(payload?.label, 80);
    const amountVnd = Math.round(Number(payload?.amountVnd));
    const paidBy = sanitizeText(payload?.paidBy, 40) || "Chủ kèo";
    if (label.length < 2) throw new Error("Vui lòng nhập tên khoản chi (VD: Tiền sân, Tiền cầu).");
    if (!Number.isFinite(amountVnd) || amountVnd < 1000 || amountVnd > 50_000_000) {
      throw new Error("Số tiền cần nằm trong khoảng 1.000đ – 50.000.000đ.");
    }
    assertNoContactLeak([
      ["mục chi phí", label],
      ["người ứng tiền", paidBy],
    ]);
    const gExists = this.ctx.storage.sql.exec("SELECT id FROM games WHERE id = ?", gameId).toArray();
    if (gExists.length === 0) throw new Error("Không tìm thấy kèo này.");

    this.ctx.storage.sql.exec(
      `INSERT INTO game_expenses (id, game_id, label, amount_vnd, paid_by, settled, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      crypto.randomUUID(),
      gameId,
      label,
      amountVnd,
      paidBy,
      actorId || "guest",
      new Date().toISOString()
    );
    return this.listExpenses(city, gameId);
  }

  async toggleExpenseSettled(city, gameId, expenseId) {
    this.ensureSeeded(city);
    const rows = this.ctx.storage.sql
      .exec("SELECT settled FROM game_expenses WHERE id = ? AND game_id = ?", expenseId, gameId)
      .toArray();
    if (rows.length === 0) throw new Error("Không tìm thấy khoản chi.");
    const next = rows[0].settled ? 0 : 1;
    this.ctx.storage.sql.exec("UPDATE game_expenses SET settled = ? WHERE id = ?", next, expenseId);
    return this.listExpenses(city, gameId);
  }

  // ---- Messages ----
  async listMessages(city, gameId) {
    this.ensureSeeded(city);
    const rows = this.ctx.storage.sql
      .exec("SELECT id, game_id, sender_name, body, created_at FROM game_messages WHERE game_id = ? ORDER BY created_at ASC LIMIT 50", gameId)
      .toArray();
    return {
      messages: rows.map((r) => ({
        id: r.id,
        gameId: r.game_id,
        senderName: r.sender_name,
        body: r.body,
        createdAt: r.created_at,
      })),
    };
  }

  async postMessage(city, gameId, actorId, payload) {
    this.ensureSeeded(city);
    const clientId = actorId || sanitizeText(payload?.clientId, 64) || "anon";
    const senderName = sanitizeText(payload?.senderName, 36) || "Thành viên SportMap";
    const body = sanitizeText(payload?.body, 400);
    if (body.length < 1) throw new Error("Tin nhắn không được để trống.");
    assertNoContactLeak([["tin nhắn công khai", body]]);

    const exists = this.ctx.storage.sql.exec("SELECT id FROM games WHERE id = ?", gameId).toArray();
    if (exists.length === 0) throw new Error("Không tìm thấy kèo này.");

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      "INSERT INTO game_messages (id, game_id, client_id, sender_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      id,
      gameId,
      clientId,
      senderName,
      body,
      now
    );

    return {
      message: { id, gameId, senderName, body, createdAt: now },
    };
  }

  // ---- Intents (3 types: session / regular / sparring + Convert to Game) ----
  async createIntent(city, actorId, payload) {
    this.ensureSeeded(city);
    const sportId = sanitizeText(payload?.sportId, 24);
    if (!VALID_SPORTS.has(sportId)) throw new Error("Môn thể thao không hợp lệ.");
    const intentType = VALID_INTENT_TYPES.has(payload?.intentType) ? payload.intentType : "session";
    const title = sanitizeText(payload?.title, 110);
    const areaLabel = sanitizeText(payload?.areaLabel, 50) || CITY_LABELS[city] || city;
    const timeWindow = sanitizeText(payload?.timeWindow, 50) || "Linh hoạt cuối tuần";
    const levelNote = sanitizeText(payload?.levelNote, 50) || "Giao lưu mọi trình độ";
    const creatorName = sanitizeText(payload?.creatorName, 36) || "Thành viên SportMap";
    const clientId = actorId || sanitizeText(payload?.clientId, 64);

    if (title.length < 4) throw new Error("Nội dung lời rủ cần ít nhất 4 ký tự.");
    assertNoContactLeak([
      ["lời rủ", title],
      ["khu vực", areaLabel],
    ]);

    const id = `${city}-intent-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      `INSERT INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at, intent_type, creator_client_id, linked_game_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, '')`,
      id,
      city,
      sportId,
      areaLabel,
      title,
      timeWindow,
      levelNote,
      creatorName,
      now,
      intentType,
      clientId || ""
    );
    if (clientId) {
      this.ctx.storage.sql.exec(
        "INSERT OR IGNORE INTO intent_interests (intent_id, client_id, created_at) VALUES (?, ?, ?)",
        id,
        clientId,
        now
      );
    }

    return {
      intent: {
        id,
        city,
        sportId,
        intentType,
        areaLabel,
        title,
        timeWindow,
        levelNote,
        creatorName,
        isCreator: true,
        linkedGameId: "",
        interestCount: 1,
        interestedByMe: true,
        createdAt: now,
      },
    };
  }

  async toggleIntentInterest(city, intentId, actorId, payload) {
    this.ensureSeeded(city);
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");
    const rows = this.ctx.storage.sql.exec("SELECT * FROM intents WHERE id = ?", intentId).toArray();
    if (rows.length === 0) throw new Error("Không tìm thấy lời rủ.");

    const existing = this.ctx.storage.sql
      .exec("SELECT 1 FROM intent_interests WHERE intent_id = ? AND client_id = ?", intentId, clientId)
      .toArray();
    let interested = false;
    if (existing.length > 0) {
      this.ctx.storage.sql.exec("DELETE FROM intent_interests WHERE intent_id = ? AND client_id = ?", intentId, clientId);
      this.ctx.storage.sql.exec("UPDATE intents SET interest_count = MAX(1, interest_count - 1) WHERE id = ?", intentId);
    } else {
      this.ctx.storage.sql.exec(
        "INSERT INTO intent_interests (intent_id, client_id, created_at) VALUES (?, ?, ?)",
        intentId,
        clientId,
        new Date().toISOString()
      );
      this.ctx.storage.sql.exec("UPDATE intents SET interest_count = interest_count + 1 WHERE id = ?", intentId);
      interested = true;
    }

    const updated = this.ctx.storage.sql.exec("SELECT * FROM intents WHERE id = ?", intentId).one();
    return {
      intentId,
      interestCount: Number(updated.interest_count),
      interestedByMe: interested,
    };
  }

  async convertIntentToGame(city, intentId, actorId, payload) {
    this.ensureSeeded(city);
    const rows = this.ctx.storage.sql.exec("SELECT * FROM intents WHERE id = ?", intentId).toArray();
    if (rows.length === 0) throw new Error("Không tìm thấy lời rủ.");
    const intent = rows[0];
    if (intent.linked_game_id) throw new Error("Lời rủ này đã được chuyển thành kèo công khai.");

    const venue = sanitizeText(payload?.venue, 100);
    const timeText = sanitizeText(payload?.timeText, 64) || intent.time_window;
    const totalSeats = Math.max(2, Math.min(30, Number(payload?.totalSeats) || 8));
    if (venue.length < 3) throw new Error("Cần nhập sân công cộng hoặc điểm hẹn để chốt kèo.");

    const { game } = await this.createGame(city, actorId, {
      sportId: intent.sport_id,
      title: intent.title,
      venue,
      timeText,
      format: intent.intent_type === "sparring" ? "Cáp giao hữu" : "Giao lưu",
      level: intent.level_note,
      hostName: sanitizeText(payload?.hostName, 40) || intent.creator_name,
      feeNote: sanitizeText(payload?.feeNote, 80) || "Chia phí ngoài app",
      totalSeats,
    });

    this.ctx.storage.sql.exec("UPDATE intents SET linked_game_id = ? WHERE id = ?", game.id, intentId);
    const interestedActors = this.ctx.storage.sql
      .exec("SELECT client_id FROM intent_interests WHERE intent_id = ?", intentId)
      .toArray()
      .map((r) => r.client_id);

    return { game, intentId, interestedActors };
  }

  // ---- Player Profile + Player Finder + Voluntary 20-Min Ready Radar ----
  async saveProfile(city, actorId, payload) {
    this.ensureSeeded(city);
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");
    const displayName = sanitizeText(payload?.displayName, 36) || "Người chơi SportMap";
    const sports = Array.isArray(payload?.sports)
      ? [...new Set(payload.sports.filter((s) => VALID_SPORTS.has(s)))].slice(0, 5)
      : [];
    if (sports.length === 0) throw new Error("Cần chọn từ 1 đến 5 môn thể thao.");

    const visibility = VALID_VISIBILITIES.has(payload?.visibility) ? payload.visibility : "hidden";
    const validCells = new Set((PLAY_CELLS[city] || []).map((c) => c.id));
    const playCell = validCells.has(payload?.playCell) ? payload.playCell : (PLAY_CELLS[city]?.[0]?.id || "");
    const levelSummary = sanitizeText(payload?.levelSummary, 80);
    const scheduleNote = sanitizeText(payload?.scheduleNote, 80);
    const bio = sanitizeText(payload?.bio, 180);

    assertNoContactLeak([
      ["tên hiển thị", displayName],
      ["giới thiệu", bio],
      ["lịch rảnh", scheduleNote],
    ]);

    // If profile switches to hidden or changes cell, auto-disable active radar (ARCHITECTURE.md §5)
    const prev = this.ctx.storage.sql
      .exec("SELECT visibility, play_cell FROM player_profiles WHERE client_id = ?", clientId)
      .toArray()[0];
    if (visibility === "hidden" || (prev && prev.play_cell && prev.play_cell !== playCell)) {
      this.ctx.storage.sql.exec("DELETE FROM ready_radar WHERE actor_id = ?", clientId);
    }

    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      `INSERT INTO player_profiles (client_id, display_name, city, sports_json, updated_at, visibility, play_cell, level_summary, schedule_note, bio, trust_rate, sessions_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 96, 0)
       ON CONFLICT(client_id) DO UPDATE SET
         display_name = excluded.display_name,
         city = excluded.city,
         sports_json = excluded.sports_json,
         updated_at = excluded.updated_at,
         visibility = excluded.visibility,
         play_cell = excluded.play_cell,
         level_summary = excluded.level_summary,
         schedule_note = excluded.schedule_note,
         bio = excluded.bio`,
      clientId,
      displayName,
      city,
      JSON.stringify(sports),
      now,
      visibility,
      playCell,
      levelSummary,
      scheduleNote,
      bio
    );

    return {
      profile: {
        displayName,
        city,
        sports,
        visibility,
        playCell,
        levelSummary,
        scheduleNote,
        bio,
        updatedAt: now,
      },
    };
  }

  async listPlayers(city, actorId, query = {}) {
    this.ensureSeeded(city);
    const sport = VALID_SPORTS.has(query.sport) ? query.sport : "";
    const cellFilter = sanitizeText(query.playCell, 32);
    const cellMap = new Map((PLAY_CELLS[city] || []).map((c) => [c.id, c.label]));

    // Physically prune expired anonymous 20s invite grants
    const nowMs = Date.now();
    this.ctx.storage.sql.exec("DELETE FROM radar_grants WHERE expires_at <= ?", nowMs);

    const rows = this.ctx.storage.sql
      .exec("SELECT * FROM player_profiles WHERE city = ? AND visibility != 'hidden' ORDER BY sessions_count DESC, updated_at DESC", city)
      .toArray();

    const filtered = rows.filter((r) => {
      if (r.client_id === actorId) return false;
      const sp = JSON.parse(r.sports_json);
      if (sport && !sp.includes(sport)) return false;
      if (cellFilter && r.play_cell !== cellFilter) return false;
      return true;
    });

    const publicProfiles = filtered
      .filter((r) => r.visibility === "profile")
      .slice(0, 24)
      .map((r) => ({
        id: r.client_id,
        displayName: r.display_name,
        visibility: "profile",
        sports: JSON.parse(r.sports_json),
        playCell: r.play_cell,
        playCellLabel: cellMap.get(r.play_cell) || CITY_LABELS[city],
        levelSummary: r.level_summary || "Giao lưu phong trào",
        scheduleNote: r.schedule_note || "Linh hoạt tối & cuối tuần",
        bio: r.bio || "",
        trustRate: Number(r.trust_rate || 96),
        sessionsCount: Number(r.sessions_count || 0),
      }));

    // Anonymous 'area' mode: strictly apply >= 3 profiles per cell threshold (SECURITY.md §2)
    const areaBuckets = new Map();
    for (const r of filtered.filter((x) => x.visibility === "area")) {
      const k = r.play_cell || "default";
      if (!areaBuckets.has(k)) areaBuckets.set(k, []);
      areaBuckets.get(k).push(r);
    }

    const anonymousClusters = [];
    for (const [cellId, members] of areaBuckets.entries()) {
      if (members.length >= AREA_GROUP_THRESHOLD) {
        const pickTarget = members[0];
        const grantToken = `gr_${crypto.randomUUID().slice(0, 12)}`;
        const expiresAt = nowMs + GRANT_TTL_MS;
        this.ctx.storage.sql.exec(
          "INSERT INTO radar_grants (grant_token, target_id, target_label, sport_id, play_cell, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
          grantToken,
          pickTarget.client_id,
          `Bạn chơi ẩn danh · ${cellMap.get(cellId) || CITY_LABELS[city]}`,
          sport || JSON.parse(pickTarget.sports_json)[0] || "badminton",
          cellId,
          expiresAt
        );
        anonymousClusters.push({
          playCell: cellId,
          playCellLabel: cellMap.get(cellId) || CITY_LABELS[city],
          count: members.length,
          grantToken,
          targetId: pickTarget.client_id,
          expiresInSec: 20,
        });
      }
    }

    return {
      city,
      playCells: PLAY_CELLS[city] || [],
      players: publicProfiles,
      anonymousClusters,
      privacyNote: "Hồ sơ ẩn không bao giờ hiển thị; chế độ Ẩn danh theo vùng chỉ trả nhóm khi đạt ngưỡng ≥ 3 người và mã mời hết hạn sau 20 giây.",
    };
  }

  async toggleRadar(city, actorId, payload) {
    this.ensureSeeded(city);
    if (!actorId) throw new Error("Thiếu thông tin phiên người dùng.");
    const active = Boolean(payload?.active);
    const nowMs = Date.now();
    // Always physically purge expired radar rows (C07)
    this.ctx.storage.sql.exec("DELETE FROM ready_radar WHERE expires_at <= ?", nowMs);

    if (!active) {
      this.ctx.storage.sql.exec("DELETE FROM ready_radar WHERE actor_id = ?", actorId);
      return this.scanRadar(city, actorId, payload?.sportId, payload?.playCell);
    }

    const sportId = VALID_SPORTS.has(payload?.sportId) ? payload.sportId : "badminton";
    const validCells = new Set((PLAY_CELLS[city] || []).map((c) => c.id));
    const playCell = validCells.has(payload?.playCell) ? payload.playCell : (PLAY_CELLS[city]?.[0]?.id || "");
    const expiresAt = nowMs + RADAR_TTL_MS;

    this.ctx.storage.sql.exec(
      `INSERT OR REPLACE INTO ready_radar (actor_id, city, sport_id, play_cell, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      actorId,
      city,
      sportId,
      playCell,
      expiresAt,
      new Date(nowMs).toISOString()
    );

    return this.scanRadar(city, actorId, sportId, playCell);
  }

  async scanRadar(city, actorId, sportIdRaw = "", playCellRaw = "") {
    this.ensureSeeded(city);
    const nowMs = Date.now();
    this.ctx.storage.sql.exec("DELETE FROM ready_radar WHERE expires_at <= ?", nowMs);

    const mine = actorId
      ? this.ctx.storage.sql.exec("SELECT * FROM ready_radar WHERE actor_id = ?", actorId).toArray()[0] || null
      : null;

    const sportId = VALID_SPORTS.has(sportIdRaw) ? sportIdRaw : mine?.sport_id || "badminton";
    const playCell = playCellRaw || mine?.play_cell || PLAY_CELLS[city]?.[0]?.id || "";
    const cellLabel = (PLAY_CELLS[city] || []).find((c) => c.id === playCell)?.label || CITY_LABELS[city];

    const activeCount = Number(
      this.ctx.storage.sql
        .exec(
          "SELECT COUNT(*) AS cnt FROM ready_radar WHERE city = ? AND sport_id = ? AND play_cell = ? AND expires_at > ?",
          city,
          sportId,
          playCell,
          nowMs
        )
        .one().cnt
    );

    // Strictly enforce >= 3 threshold before exposing any count (SECURITY.md §2)
    const thresholdMet = activeCount >= RADAR_GROUP_THRESHOLD;
    return {
      city,
      sportId,
      playCell,
      playCellLabel: cellLabel,
      myRadar: mine
        ? {
            active: true,
            sportId: mine.sport_id,
            playCell: mine.play_cell,
            expiresAt: Number(mine.expires_at),
            remainingMinutes: Math.max(1, Math.ceil((Number(mine.expires_at) - nowMs) / 60000)),
          }
        : { active: false },
      groupSignal: {
        threshold: RADAR_GROUP_THRESHOLD,
        thresholdMet,
        signalCount: thresholdMet ? activeCount : 0,
        message: thresholdMet
          ? `Đạt ngưỡng nhóm (≥ ${RADAR_GROUP_THRESHOLD} người đang rảnh) tại ${cellLabel} — bạn có thể đăng Lời rủ để chốt sân ngay!`
          : `Chưa đạt ngưỡng ẩn danh nhóm (${RADAR_GROUP_THRESHOLD} người) tại ${cellLabel}. Radar không bao giờ hiển thị cá nhân lẻ.`,
      },
    };
  }

  // ---- Groups / Clubs / Weekly RSVP ----
  async listGroups(city, actorId) {
    this.ensureSeeded(city);
    const rows = this.ctx.storage.sql
      .exec("SELECT * FROM sport_groups WHERE city = ? ORDER BY created_at DESC", city)
      .toArray();
    const myMap = new Map();
    if (actorId) {
      for (const m of this.ctx.storage.sql.exec("SELECT * FROM group_members WHERE actor_id = ?", actorId).toArray()) {
        myMap.set(m.group_id, { joined: true, rsvped: Boolean(m.rsvped) });
      }
    }
    return {
      groups: rows.map((r) => {
        const mem = myMap.get(r.id) || { joined: false, rsvped: false };
        return {
          id: r.id,
          city: r.city,
          sportId: r.sport_id,
          name: r.name,
          area: r.area,
          schedule: r.schedule,
          venue: r.venue,
          level: r.level,
          note: r.note,
          maxRsvp: Number(r.max_rsvp),
          memberCount: Number(r.member_count),
          rsvpCount: Number(r.rsvp_count),
          joinCode: r.join_code,
          isOwner: Boolean(actorId && r.owner_id === actorId),
          joinedByMe: mem.joined,
          rsvpedByMe: mem.rsvped,
          createdAt: r.created_at,
        };
      }),
    };
  }

  async createGroup(city, actorId, payload) {
    this.ensureSeeded(city);
    const sportId = VALID_SPORTS.has(payload?.sportId) ? payload.sportId : "";
    if (!sportId) throw new Error("Vui lòng chọn môn thể thao hợp lệ.");
    const name = sanitizeText(payload?.name, 80);
    const area = sanitizeText(payload?.area, 50) || CITY_LABELS[city];
    const schedule = sanitizeText(payload?.schedule, 70);
    const venue = sanitizeText(payload?.venue, 100);
    const level = sanitizeText(payload?.level, 50) || "Giao lưu phong trào";
    const note = sanitizeText(payload?.note, 180);
    const maxRsvp = Math.max(4, Math.min(40, Math.round(Number(payload?.maxRsvp) || 14)));
    const ownerName = sanitizeText(payload?.ownerName, 40) || "Chủ nhóm SportMap";

    if (name.length < 3) throw new Error("Tên nhóm/CLB cần ít nhất 3 ký tự.");
    if (schedule.length < 3) throw new Error("Vui lòng nhập lịch sinh hoạt hàng tuần.");
    assertNoContactLeak([
      ["tên nhóm", name],
      ["địa điểm", venue],
      ["mô tả nhóm", note],
    ]);

    const id = `${city}-grp-${crypto.randomUUID().slice(0, 8)}`;
    const joinCode = `SM-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
    const now = new Date().toISOString();

    this.ctx.storage.sql.exec(
      `INSERT INTO sport_groups (id, city, sport_id, name, area, schedule, venue, level, note, max_rsvp, member_count, rsvp_count, owner_id, join_code, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?)`,
      id,
      city,
      sportId,
      name,
      area,
      schedule,
      venue || area,
      level,
      note || "Sinh hoạt đều hàng tuần trên SportMap.",
      maxRsvp,
      actorId || "",
      joinCode,
      now
    );
    if (actorId) {
      this.ctx.storage.sql.exec(
        "INSERT OR IGNORE INTO group_members (group_id, actor_id, member_name, rsvped, joined_at) VALUES (?, ?, ?, 1, ?)",
        id,
        actorId,
        ownerName,
        now
      );
    }

    const list = await this.listGroups(city, actorId);
    return { group: list.groups.find((g) => g.id === id), groups: list.groups };
  }

  async toggleGroupJoin(city, groupId, actorId, payload) {
    this.ensureSeeded(city);
    if (!actorId) throw new Error("Thiếu thông tin người dùng.");
    const g = this.ctx.storage.sql.exec("SELECT * FROM sport_groups WHERE id = ?", groupId).toArray()[0];
    if (!g) throw new Error("Không tìm thấy nhóm/CLB.");
    const memberName = sanitizeText(payload?.memberName, 40) || "Thành viên SportMap";

    const existing = this.ctx.storage.sql
      .exec("SELECT * FROM group_members WHERE group_id = ? AND actor_id = ?", groupId, actorId)
      .toArray()[0];
    if (existing) {
      this.ctx.storage.sql.exec("DELETE FROM group_members WHERE group_id = ? AND actor_id = ?", groupId, actorId);
      this.ctx.storage.sql.exec(
        "UPDATE sport_groups SET member_count = MAX(1, member_count - 1), rsvp_count = MAX(0, rsvp_count - ?) WHERE id = ?",
        existing.rsvped ? 1 : 0,
        groupId
      );
    } else {
      this.ctx.storage.sql.exec(
        "INSERT INTO group_members (group_id, actor_id, member_name, rsvped, joined_at) VALUES (?, ?, ?, 0, ?)",
        groupId,
        actorId,
        memberName,
        new Date().toISOString()
      );
      this.ctx.storage.sql.exec("UPDATE sport_groups SET member_count = member_count + 1 WHERE id = ?", groupId);
    }
    const list = await this.listGroups(city, actorId);
    return { group: list.groups.find((x) => x.id === groupId), groups: list.groups };
  }

  async toggleGroupRsvp(city, groupId, actorId, payload) {
    this.ensureSeeded(city);
    if (!actorId) throw new Error("Thiếu thông tin người dùng.");
    const g = this.ctx.storage.sql.exec("SELECT * FROM sport_groups WHERE id = ?", groupId).toArray()[0];
    if (!g) throw new Error("Không tìm thấy nhóm/CLB.");
    const memberName = sanitizeText(payload?.memberName, 40) || "Thành viên SportMap";

    const existing = this.ctx.storage.sql
      .exec("SELECT * FROM group_members WHERE group_id = ? AND actor_id = ?", groupId, actorId)
      .toArray()[0];
    if (!existing) {
      if (Number(g.rsvp_count) >= Number(g.max_rsvp)) throw new Error("Buổi định kỳ tuần này đã đủ suất RSVP.");
      this.ctx.storage.sql.exec(
        "INSERT INTO group_members (group_id, actor_id, member_name, rsvped, joined_at) VALUES (?, ?, ?, 1, ?)",
        groupId,
        actorId,
        memberName,
        new Date().toISOString()
      );
      this.ctx.storage.sql.exec(
        "UPDATE sport_groups SET member_count = member_count + 1, rsvp_count = rsvp_count + 1 WHERE id = ?",
        groupId
      );
    } else if (existing.rsvped) {
      this.ctx.storage.sql.exec("UPDATE group_members SET rsvped = 0 WHERE group_id = ? AND actor_id = ?", groupId, actorId);
      this.ctx.storage.sql.exec("UPDATE sport_groups SET rsvp_count = MAX(0, rsvp_count - 1) WHERE id = ?", groupId);
    } else {
      if (Number(g.rsvp_count) >= Number(g.max_rsvp)) throw new Error("Buổi định kỳ tuần này đã đủ suất RSVP.");
      this.ctx.storage.sql.exec("UPDATE group_members SET rsvped = 1 WHERE group_id = ? AND actor_id = ?", groupId, actorId);
      this.ctx.storage.sql.exec("UPDATE sport_groups SET rsvp_count = rsvp_count + 1 WHERE id = ?", groupId);
    }
    const list = await this.listGroups(city, actorId);
    return { group: list.groups.find((x) => x.id === groupId), groups: list.groups };
  }

  // ---- My Activity + Transparent Recommendations ----
  async getMyActivity(city, actorId) {
    this.ensureSeeded(city);
    if (!actorId) return { hosted: [], joined: [], waitlisted: [], groups: [], recommendations: [] };

    const hostedRows = this.ctx.storage.sql
      .exec("SELECT * FROM games WHERE host_client_id = ? ORDER BY created_at DESC LIMIT 20", actorId)
      .toArray();
    const hosted = hostedRows.map((r) => this.formatGameRow(r, actorId));

    const partRows = this.ctx.storage.sql
      .exec(
        `SELECT p.*, g.title, g.sport_id, g.time_text, g.venue, g.status, g.total_seats, g.filled_seats, g.revision
         FROM participations p JOIN games g ON g.id = p.game_id
         WHERE p.client_id = ? ORDER BY p.created_at DESC`,
        actorId
      )
      .toArray();

    const joined = [];
    const waitlisted = [];
    for (const p of partRows) {
      const item = {
        gameId: p.game_id,
        sportId: p.sport_id,
        title: p.title,
        time: p.time_text,
        venue: p.venue,
        gameStatus: p.status || "open",
        slotLabel: p.slot_label,
        seats: Number(p.seats),
        totalSeats: Number(p.total_seats),
        filledSeats: Number(p.filled_seats),
        revision: Number(p.revision),
        needsReconfirmation: Boolean(p.needs_reconfirmation),
        attendanceStatus: p.attendance_status || "pending",
      };
      if (p.is_waitlist) waitlisted.push(item);
      else joined.push(item);
    }

    const { groups } = await this.listGroups(city, actorId);
    const myGroups = groups.filter((g) => g.joinedByMe || g.isOwner);

    // Transparent Personalized Recommendations based on saved profile sports
    const prof = this.ctx.storage.sql.exec("SELECT * FROM player_profiles WHERE client_id = ?", actorId).toArray()[0];
    const mySports = prof ? JSON.parse(prof.sports_json) : ["badminton", "pickleball"];
    const joinedIds = new Set(partRows.map((p) => p.game_id));
    const openRows = this.ctx.storage.sql
      .exec("SELECT * FROM games WHERE status = 'open' AND filled_seats < total_seats ORDER BY created_at DESC")
      .toArray();
    const recommendations = openRows
      .filter((g) => !joinedIds.has(g.id) && mySports.includes(g.sport_id))
      .slice(0, 6)
      .map((g) => ({
        ...this.formatGameRow(g, actorId),
        matchReason: `Khớp môn ${SPORT_META[g.sport_id]?.label || g.sport_id} trong hồ sơ · Còn ${Number(g.total_seats) - Number(g.filled_seats)} suất tại ${g.district || CITY_LABELS[city]}`,
      }));

    return { hosted, joined, waitlisted, groups: myGroups, recommendations };
  }

  // ---- Safety Report (Server-side target snapshot, max 5/day, no reporter leak) ----
  async submitReport(city, actorId, payload) {
    this.ensureSeeded(city);
    const reporter = actorId || "anon";
    if (!this.checkRateLimit(`rpt:${reporter}`, 5, 24 * 60 * 60 * 1000)) {
      throw new Error("Bạn đã đạt giới hạn 5 báo cáo an toàn trong 24 giờ.");
    }
    const targetType = ["game", "player", "message", "group"].includes(payload?.targetType)
      ? payload.targetType
      : "game";
    const targetId = sanitizeText(payload?.targetId, 64);
    const reason = sanitizeText(payload?.reason, 60) || "inappropriate";
    const detail = sanitizeText(payload?.detail, 400);
    if (!targetId) throw new Error("Thiếu mã đối tượng cần báo cáo.");

    // Capture server-side evidence snapshot (SECURITY.md §4)
    let snapshot = { targetType, targetId };
    if (targetType === "game") {
      const row = this.ctx.storage.sql.exec("SELECT id, title, venue, time_text, host_name FROM games WHERE id = ?", targetId).toArray()[0];
      if (row) snapshot = row;
    } else if (targetType === "player") {
      const row = this.ctx.storage.sql.exec("SELECT client_id, display_name, play_cell, bio FROM player_profiles WHERE client_id = ?", targetId).toArray()[0];
      if (row) snapshot = row;
    }

    const id = `rpt_${crypto.randomUUID().slice(0, 8)}`;
    this.ctx.storage.sql.exec(
      `INSERT INTO safety_reports (id, reporter_id, target_type, target_id, reason, detail, snapshot_json, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
      id,
      reporter,
      targetType,
      targetId,
      reason,
      detail,
      JSON.stringify(snapshot),
      new Date().toISOString()
    );
    return { reportId: id, status: "open", message: "Đã ghi nhận báo cáo an toàn kèm bằng chứng máy chủ." };
  }

  async getGameForIcs(city, gameId) {
    this.ensureSeeded(city);
    const row = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray()[0];
    if (!row) return null;
    return this.formatGameRow(row);
  }
}

// ============================================================================
// HTTP ROUTER & STATIC EDGE DELIVERY
// ============================================================================
function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      ...extraHeaders,
    },
  });
}

function buildSessionCookie(token, clear = false) {
  if (clear) {
    return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
  }
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
}

function resolveCity(raw) {
  const c = typeof raw === "string" ? raw.toLowerCase().trim() : "";
  return VALID_CITIES.has(c) ? c : "hcm";
}

async function readJsonBody(request) {
  const len = Number(request.headers.get("content-length") || "0");
  if (len > 48_000) throw new Error("Payload quá lớn.");
  try {
    return await request.json();
  } catch {
    throw new Error("Dữ liệu JSON không hợp lệ.");
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const ipKey = request.headers.get("CF-Connecting-IP") || "local";

    // 1. Live Edge API Routes (/api/v7/*)
    if (pathname.startsWith("/api/v7/")) {
      try {
        const authStub = env.SPORTMAP_DB.getByName("global:auth");
        const cookies = parseCookies(request.headers.get("Cookie"));
        const rawSessionToken = cookies[SESSION_COOKIE] || "";
        const authUser = rawSessionToken ? await authStub.authResolveSession(rawSessionToken) : null;
        const headerClientId = sanitizeText(request.headers.get("X-Client-Id") || url.searchParams.get("clientId"), 64);
        const resolveActor = (bodyClientId = "") =>
          authUser ? authUser.id : sanitizeText(bodyClientId, 64) || headerClientId || "";

        // ---- Health ----
        if (request.method === "GET" && pathname === "/api/v7/health") {
          return jsonResponse({
            ok: true,
            service: "sportmap-v7",
            version: "7.2-full-backend",
            storage: "cloudflare-durable-objects-sqlite",
            cities: [...VALID_CITIES],
            modules: ["auth", "games", "venues", "suggestions", "players", "radar", "dm", "groups", "expenses", "ics", "notifications", "feedback", "reports"],
            appOrigin: env.APP_ORIGIN || url.origin,
          });
        }

        // ---- Auth Routes ----
        if (request.method === "GET" && pathname === "/api/v7/auth/me") {
          return jsonResponse({ user: authUser, authenticated: Boolean(authUser) });
        }
        if (request.method === "POST" && pathname === "/api/v7/auth/register") {
          const body = await readJsonBody(request);
          const res = await authStub.authRegister(body, ipKey);
          return jsonResponse(
            { user: res.user, authenticated: true },
            201,
            { "Set-Cookie": buildSessionCookie(res.sessionToken) }
          );
        }
        if (request.method === "POST" && pathname === "/api/v7/auth/login") {
          const body = await readJsonBody(request);
          const res = await authStub.authLogin(body, ipKey);
          return jsonResponse(
            { user: res.user, authenticated: true },
            200,
            { "Set-Cookie": buildSessionCookie(res.sessionToken) }
          );
        }
        if (request.method === "POST" && pathname === "/api/v7/auth/logout") {
          await authStub.authLogout(rawSessionToken);
          return jsonResponse(
            { ok: true, authenticated: false },
            200,
            { "Set-Cookie": buildSessionCookie("", true) }
          );
        }

        // ---- Bootstrap ----
        if (request.method === "GET" && pathname === "/api/v7/bootstrap") {
          const city = resolveCity(url.searchParams.get("city"));
          const actorId = resolveActor();
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const [data, notifData] = await Promise.all([
            stub.getBootstrap(city, actorId),
            actorId ? authStub.listNotifications(actorId) : Promise.resolve({ notifications: [], unreadCount: 0 }),
          ]);
          return jsonResponse({
            ...data,
            authUser,
            unreadNotifications: notifData.unreadCount,
          });
        }

        // ---- Venues & Grouped Suggestions ----
        if (request.method === "GET" && pathname === "/api/v7/venues") {
          const city = resolveCity(url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(
            await stub.listVenues(city, {
              sport: url.searchParams.get("sport"),
              q: url.searchParams.get("q"),
              lat: url.searchParams.get("lat"),
              lng: url.searchParams.get("lng"),
              radiusKm: url.searchParams.get("radiusKm"),
            })
          );
        }

        if (request.method === "POST" && pathname === "/api/v7/venues/propose") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.proposeVenue(city, actorId, body), 201);
        }

        if (pathname === "/api/v7/suggestions" && (request.method === "GET" || request.method === "POST")) {
          const body = request.method === "POST" ? await readJsonBody(request) : {};
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const q = body.q ?? url.searchParams.get("q") ?? "";
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.getSuggestions(city, q));
        }

        // ---- Games ----
        if (request.method === "POST" && pathname === "/api/v7/games") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const res = await stub.createGame(city, actorId, {
            ...body,
            hostName: authUser?.displayName || body.hostName,
          });
          if (actorId) {
            await authStub.pushNotification(
              actorId,
              "game_created",
              "Đã đăng kèo mới thành công",
              `${res.game.title} tại ${res.game.venue}.`,
              { gameId: res.game.id, sportId: res.game.sportId, city }
            );
          }
          return jsonResponse(res, 201);
        }

        const icsMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/ics$/);
        if (request.method === "GET" && icsMatch) {
          const city = resolveCity(url.searchParams.get("city"));
          const gameId = decodeURIComponent(icsMatch[1]);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const game = await stub.getGameForIcs(city, gameId);
          if (!game) return jsonResponse({ error: "Không tìm thấy kèo để xuất lịch." }, 404);
          const ics = buildIcsCalendar(game, city);
          const safeFile = gameId.replace(/[^a-zA-Z0-9_-]/g, "");
          return new Response(ics, {
            status: 200,
            headers: {
              ...SECURITY_HEADERS,
              "Content-Type": "text/calendar; charset=utf-8",
              "Content-Disposition": `attachment; filename="sportmap-${safeFile}.ics"`,
              "Cache-Control": "private, no-store",
            },
          });
        }

        const joinMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/join$/);
        if (request.method === "POST" && joinMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const res = await stub.joinGame(city, decodeURIComponent(joinMatch[1]), actorId, {
            ...body,
            playerName: authUser?.displayName || body.playerName,
          });
          if (actorId && !res.idempotent) {
            await authStub.pushNotification(
              actorId,
              res.participation?.waitlist ? "waitlist_joined" : "seat_confirmed",
              res.participation?.waitlist ? "Đã vào danh sách chờ" : "Đã chốt suất tham gia kèo",
              `${res.game.title} (${res.participation?.slotLabel}).`,
              { gameId: res.game.id, sportId: res.game.sportId, city }
            );
          }
          return jsonResponse(res);
        }

        const withdrawMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/withdraw$/);
        if (request.method === "POST" && withdrawMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const res = await stub.withdrawGame(city, decodeURIComponent(withdrawMatch[1]), actorId, body);
          if (res.promotedActorId) {
            await authStub.pushNotification(
              res.promotedActorId,
              "waitlist_promoted",
              "Bạn vừa được đôn suất từ hàng chờ!",
              `Kèo "${res.game?.title || ""}" có chỗ trống và đã giữ suất cho bạn.`,
              { gameId: res.game?.id, city }
            );
          }
          return jsonResponse(res);
        }

        const editMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/edit$/);
        if (request.method === "POST" && editMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const res = await stub.editGame(city, decodeURIComponent(editMatch[1]), actorId, body);
          if (res.scheduleChanged && Array.isArray(res.affectedActors)) {
            for (const target of res.affectedActors) {
              await authStub.pushNotification(
                target,
                "game_rescheduled",
                "Kèo đã đổi giờ hoặc sân — cần xác nhận lại",
                `${res.game.title} → ${res.game.time} · ${res.game.venue}.`,
                { gameId: res.game.id, sportId: res.game.sportId, city }
              );
            }
          }
          return jsonResponse(res);
        }

        const cancelMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/cancel$/);
        if (request.method === "POST" && cancelMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const res = await stub.cancelGame(city, decodeURIComponent(cancelMatch[1]), actorId, body);
          for (const target of res.affectedActors || []) {
            await authStub.pushNotification(
              target,
              "game_cancelled",
              "Chủ kèo đã hủy buổi chơi",
              `${res.game.title} · Lý do: ${res.reasonLabel}.`,
              { gameId: res.game.id, city }
            );
          }
          return jsonResponse(res);
        }

        const reconfirmMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/reconfirm$/);
        if (request.method === "POST" && reconfirmMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.reconfirmSeat(city, decodeURIComponent(reconfirmMatch[1]), actorId));
        }

        const attendMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/attendance$/);
        if (request.method === "POST" && attendMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.recordAttendance(city, decodeURIComponent(attendMatch[1]), actorId, body));
        }

        // ---- Off-app Expense Splitter ----
        const expToggleMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/expenses\/([^/]+)\/toggle$/);
        if (request.method === "POST" && expToggleMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(
            await stub.toggleExpenseSettled(city, decodeURIComponent(expToggleMatch[1]), decodeURIComponent(expToggleMatch[2]))
          );
        }

        const expMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/expenses$/);
        if (expMatch) {
          const gameId = decodeURIComponent(expMatch[1]);
          if (request.method === "GET") {
            const city = resolveCity(url.searchParams.get("city"));
            const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
            return jsonResponse(await stub.listExpenses(city, gameId));
          }
          if (request.method === "POST") {
            const body = await readJsonBody(request);
            const city = resolveCity(body.city || url.searchParams.get("city"));
            const actorId = resolveActor(body.clientId);
            const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
            return jsonResponse(await stub.addExpense(city, gameId, actorId, body), 201);
          }
        }

        // ---- Game Messages ----
        const msgMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/messages$/);
        if (msgMatch) {
          const gameId = decodeURIComponent(msgMatch[1]);
          if (request.method === "GET") {
            const city = resolveCity(url.searchParams.get("city"));
            const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
            return jsonResponse(await stub.listMessages(city, gameId));
          }
          if (request.method === "POST") {
            const body = await readJsonBody(request);
            const city = resolveCity(body.city || url.searchParams.get("city"));
            const actorId = resolveActor(body.clientId);
            const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
            return jsonResponse(
              await stub.postMessage(city, gameId, actorId, {
                ...body,
                senderName: authUser?.displayName || body.senderName,
              }),
              201
            );
          }
        }

        // ---- Intents + Convert to Public Game ----
        if (request.method === "POST" && pathname === "/api/v7/intents") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(
            await stub.createIntent(city, actorId, {
              ...body,
              creatorName: authUser?.displayName || body.creatorName,
            }),
            201
          );
        }

        const interestMatch = pathname.match(/^\/api\/v7\/intents\/([^/]+)\/interest$/);
        if (request.method === "POST" && interestMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.toggleIntentInterest(city, decodeURIComponent(interestMatch[1]), actorId, body));
        }

        const convertMatch = pathname.match(/^\/api\/v7\/intents\/([^/]+)\/convert$/);
        if (request.method === "POST" && convertMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const res = await stub.convertIntentToGame(city, decodeURIComponent(convertMatch[1]), actorId, {
            ...body,
            hostName: authUser?.displayName || body.hostName,
          });
          for (const target of res.interestedActors || []) {
            await authStub.pushNotification(
              target,
              "intent_converted",
              "Lời rủ bạn quan tâm đã chốt thành kèo!",
              `${res.game.title} tại ${res.game.venue} (${res.game.time}). Hãy vào xin suất ngay!`,
              { gameId: res.game.id, sportId: res.game.sportId, city }
            );
          }
          return jsonResponse(res, 201);
        }

        // ---- Player Profile, Players Finder & Ready Radar ----
        if (request.method === "POST" && pathname === "/api/v7/profile") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.saveProfile(city, actorId, body));
        }

        if (request.method === "GET" && pathname === "/api/v7/players") {
          const city = resolveCity(url.searchParams.get("city"));
          const actorId = resolveActor();
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(
            await stub.listPlayers(city, actorId, {
              sport: url.searchParams.get("sport"),
              playCell: url.searchParams.get("playCell"),
            })
          );
        }

        if (request.method === "GET" && pathname === "/api/v7/radar/scan") {
          const city = resolveCity(url.searchParams.get("city"));
          const actorId = resolveActor();
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(
            await stub.scanRadar(city, actorId, url.searchParams.get("sport"), url.searchParams.get("playCell"))
          );
        }

        if (request.method === "POST" && pathname === "/api/v7/radar/toggle") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.toggleRadar(city, actorId, body));
        }

        // ---- Groups / Clubs / Weekly RSVP ----
        if (pathname === "/api/v7/groups") {
          if (request.method === "GET") {
            const city = resolveCity(url.searchParams.get("city"));
            const actorId = resolveActor();
            const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
            return jsonResponse(await stub.listGroups(city, actorId));
          }
          if (request.method === "POST") {
            const body = await readJsonBody(request);
            const city = resolveCity(body.city || url.searchParams.get("city"));
            const actorId = resolveActor(body.clientId);
            const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
            return jsonResponse(
              await stub.createGroup(city, actorId, {
                ...body,
                ownerName: authUser?.displayName || body.ownerName,
              }),
              201
            );
          }
        }

        const grpJoinMatch = pathname.match(/^\/api\/v7\/groups\/([^/]+)\/join$/);
        if (request.method === "POST" && grpJoinMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(
            await stub.toggleGroupJoin(city, decodeURIComponent(grpJoinMatch[1]), actorId, {
              ...body,
              memberName: authUser?.displayName || body.memberName,
            })
          );
        }

        const grpRsvpMatch = pathname.match(/^\/api\/v7\/groups\/([^/]+)\/rsvp$/);
        if (request.method === "POST" && grpRsvpMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(
            await stub.toggleGroupRsvp(city, decodeURIComponent(grpRsvpMatch[1]), actorId, {
              ...body,
              memberName: authUser?.displayName || body.memberName,
            })
          );
        }

        // ---- My Activity & Recommendations ----
        if (request.method === "GET" && pathname === "/api/v7/my-activity") {
          const city = resolveCity(url.searchParams.get("city"));
          const actorId = resolveActor();
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.getMyActivity(city, actorId));
        }

        // ---- Notifications & Inbox ----
        if (request.method === "GET" && pathname === "/api/v7/notifications") {
          const actorId = resolveActor();
          return jsonResponse(await authStub.listNotifications(actorId));
        }

        if (request.method === "POST" && pathname === "/api/v7/notifications/read") {
          const body = await readJsonBody(request);
          const actorId = resolveActor(body.clientId);
          return jsonResponse(await authStub.markNotificationsRead(actorId, body.notificationId || null));
        }

        // ---- Private 2-Way DM Consent Gate ----
        if (request.method === "GET" && pathname === "/api/v7/dm/threads") {
          const actorId = resolveActor();
          return jsonResponse(await authStub.listDmThreads(actorId));
        }

        if (request.method === "POST" && pathname === "/api/v7/dm/request") {
          const body = await readJsonBody(request);
          const actorId = resolveActor(body.clientId);
          const senderName = authUser?.displayName || sanitizeText(body.senderName, 36) || "Thành viên SportMap";
          return jsonResponse(await authStub.requestDm(actorId, senderName, body), 201);
        }

        const dmRespondMatch = pathname.match(/^\/api\/v7\/dm\/([^/]+)\/respond$/);
        if (request.method === "POST" && dmRespondMatch) {
          const body = await readJsonBody(request);
          const actorId = resolveActor(body.clientId);
          return jsonResponse(await authStub.respondDm(actorId, decodeURIComponent(dmRespondMatch[1]), body.action));
        }

        const dmMsgMatch = pathname.match(/^\/api\/v7\/dm\/([^/]+)\/messages$/);
        if (request.method === "POST" && dmMsgMatch) {
          const body = await readJsonBody(request);
          const actorId = resolveActor(body.clientId);
          const senderName = authUser?.displayName || sanitizeText(body.senderName, 36) || "Thành viên SportMap";
          return jsonResponse(
            await authStub.postDmMessage(actorId, senderName, decodeURIComponent(dmMsgMatch[1]), body),
            201
          );
        }

        // ---- Feedback Box ----
        if (pathname === "/api/v7/feedback") {
          if (request.method === "GET") {
            const actorId = resolveActor();
            return jsonResponse(await authStub.listMyFeedback(actorId));
          }
          if (request.method === "POST") {
            const body = await readJsonBody(request);
            const actorId = resolveActor(body.clientId);
            return jsonResponse(await authStub.submitFeedback(actorId, body, ipKey), 201);
          }
        }

        // ---- Safety Reports ----
        if (request.method === "POST" && pathname === "/api/v7/reports") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.submitReport(city, actorId, body), 201);
        }

        return jsonResponse({ error: "API route không tồn tại." }, 404);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Lỗi xử lý máy chủ.";
        console.error(JSON.stringify({ event: "sportmap_v7_api_error", pathname, message }));
        return jsonResponse({ error: message }, 400);
      }
    }

    // 2. Static V7 Arena Stage Frontend (strict allowlist + edge cache)
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: SECURITY_HEADERS });
    }
    const asset = STATIC_ASSETS[pathname];
    if (!asset) {
      return new Response("Not Found", { status: 404, headers: SECURITY_HEADERS });
    }
    const upstream = await fetch(`${GITHUB_PAGES_ORIGIN}/${asset.file}`, {
      cf: { cacheEverything: true, cacheTtl: asset.immutable ? 86400 : 3600 },
      headers: { "User-Agent": "SportMap-V7-Edge-Worker" },
    });
    if (!upstream.ok) {
      return new Response("Không thể tải giao diện tĩnh từ nguồn.", { status: 502, headers: SECURITY_HEADERS });
    }
    const headers = new Headers(SECURITY_HEADERS);
    headers.set("Content-Type", asset.type);
    headers.set(
      "Cache-Control",
      asset.immutable ? "public, max-age=86400, stale-while-revalidate=604800" : "no-cache, must-revalidate"
    );
    return new Response(request.method === "HEAD" ? null : upstream.body, { status: 200, headers });
  },
};
