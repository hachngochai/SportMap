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

const CITY_LABELS = {
  hcm: "TP.HCM",
  hn: "Hà Nội",
  dn: "Đà Nẵng",
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

// Privacy & Anti-spam guard aligned with SECURITY.md §4 (blocks phones, emails, external URLs in public text)
const CONTACT_LEAK_RE =
  /(?:(?:\+?84|0)(?:[\s.\-]*\d){8,10}|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|https?:\/\/|zalo\.me|t\.me|fb\.com|facebook\.com)/i;

function sanitizeText(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function assertNoContactLeak(fields) {
  for (const [label, value] of fields) {
    if (value && CONTACT_LEAK_RE.test(value)) {
      throw new Error(`Không đưa số điện thoại, email hoặc link liên hệ vào ${label} công khai (quy tắc bảo mật SportMap).`);
    }
  }
}

function buildCitySeeds(city) {
  const v =
    city === "hn"
      ? {
          area: "Cầu Giấy",
          fb1: "Sân bóng Thành Phát (Cầu Giấy)",
          fb2: "Sân bóng Hoàng Minh Giám",
          fb3: "Sân Mỹ Đình Riverside",
          bm1: "CLB Cầu lông Cầu Giấy",
          bm2: "Sân Cầu lông Đống Đa Park",
          bm3: "Nhà tập Trịnh Hoài Đức",
          bm4: "Sân Cầu lông Tây Hồ",
          pb1: "Pickleball Tây Hồ Club",
          pb2: "Sân Pickleball Long Biên",
          pb3: "Cụm sân Mỹ Đình Courts",
          tn1: "Sân Tennis Quan Hoa",
          tn2: "Sân Tennis Linh Đàm",
          bk1: "Sân Bóng rổ Bách Khoa",
          bk2: "Nhà thi đấu Cầu Giấy",
          bi1: "CLB Billiards Xã Đàn",
          bi2: "CLB Carom Ba Đình",
          rn1: "Điểm hẹn: Hồ Tây (Trích Sài)",
          rn2: "Điểm hẹn: Công viên Thống Nhất",
          cy1: "Điểm hẹn: Cầu Nhật Tân (đầu Võ Chí Công)",
          sw1: "Bể bơi Bốn Mùa Trần Hưng Đạo",
        }
      : city === "dn"
      ? {
          area: "Hải Châu",
          fb1: "Sân bóng Tuyên Sơn (Hải Châu)",
          fb2: "Sân bóng Hòa Xuân",
          fb3: "Sân bóng Sơn Trà Arena",
          bm1: "CLB Cầu lông Tuyên Sơn",
          bm2: "Sân Cầu lông Thanh Khê",
          bm3: "Sân Cầu lông Ngũ Hành Sơn",
          bm4: "Nhà tập Hải Châu",
          pb1: "Pickleball Mỹ Khê Club",
          pb2: "Sân Pickleball Sơn Trà",
          pb3: "Cụm sân Hòa Xuân Courts",
          tn1: "Sân Tennis Bạch Đằng",
          tn2: "Sân Tennis An Thượng",
          bk1: "Sân Bóng rổ Cung Thể thao Tiên Sơn",
          bk2: "Sân Bóng rổ Hải Châu",
          bi1: "CLB Billiards Nguyễn Văn Linh",
          bi2: "CLB Carom Phan Châu Trinh",
          rn1: "Điểm hẹn: Công viên Biển Đông",
          rn2: "Điểm hẹn: Cầu Rồng (bờ Tây)",
          cy1: "Điểm hẹn: Chân bán đảo Sơn Trà",
          sw1: "Hồ bơi Thành tích cao Đà Nẵng",
        }
      : {
          area: "Quận 10 & Tân Bình",
          fb1: "Sân bóng Chảo Lửa (Tân Bình)",
          fb2: "Cụm sân Phú Nhuận Arena",
          fb3: "Sân Thủ Đức Riverside",
          bm1: "CLB Cầu lông Kỳ Hòa (Quận 10)",
          bm2: "Sân Cầu lông Bình Thạnh Park",
          bm3: "Sân Cầu lông Tân Phú Sport",
          bm4: "Nhà tập Phú Thọ (Quận 11)",
          pb1: "An Phú Pickleball Club (Thủ Đức)",
          pb2: "Sân Thảo Điền Court",
          pb3: "Landmark Riverside Courts",
          tn1: "Cụm sân Tennis Kỳ Hòa 2",
          tn2: "Sân Tennis Quận 7 Sky",
          bk1: "Sân Bóng rổ Hoa Lư (Quận 1)",
          bk2: "Nhà thi đấu Rạch Miễu",
          bi1: "CLB Billiards Midtown (Quận 3)",
          bi2: "CLB Carom Nguyễn Du",
          rn1: "Điểm hẹn: Công viên Sala (Thủ Đức)",
          rn2: "Điểm hẹn: Công viên Bến Bạch Đằng",
          cy1: "Điểm hẹn: Cầu Ba Son (phía Thủ Thiêm)",
          sw1: "Hồ bơi Yết Kiêu (Quận 1)",
        };

  return [
    {
      id: `${city}-fb-1`,
      sport_id: "football",
      title: "Kèo Sân 7 giao lưu · Cần gấp 1 Thủ môn & 2 Cầu thủ",
      time_text: "Tối nay · 19:30–21:00",
      short_time: "19:30",
      venue: v.fb1,
      source_badge: "Sân công cộng",
      format: "Sân 7",
      level: "Phối hợp phong trào",
      host_name: "Minh Quân",
      host_trust: "97% đúng hẹn · 31 buổi",
      reason: `Khớp giờ tối nay · Đúng khu vực ${v.area}`,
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
    },
    {
      id: `${city}-fb-2`,
      sport_id: "football",
      title: "Sân 5 nhẹ nhàng sau giờ làm · Chào người mới",
      time_text: "Ngày mai · 18:00–19:30",
      short_time: "Mai 18:00",
      venue: v.fb2,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-fb-3`,
      sport_id: "football",
      title: "Tìm đội giao hữu Sân 7 · Đã có sẵn sân đẹp",
      time_text: "Chủ nhật · 17:30–19:00",
      short_time: "CN 17:30",
      venue: v.fb3,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-bm-1`,
      sport_id: "badminton",
      title: "Kèo Đánh đôi TB – TB+ · 2 sân thảm đẹp, xoay vòng đều",
      time_text: "Tối nay · 19:00–21:00",
      short_time: "19:00",
      venue: v.bm1,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-bm-2`,
      sport_id: "badminton",
      title: "Cầu lông chào người mới & TBY · Không áp lực điểm",
      time_text: "Tối nay · 20:00–22:00",
      short_time: "20:00",
      venue: v.bm2,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-bm-3`,
      sport_id: "badminton",
      title: "Kèo Khá nhịp nhanh · Đánh set 21 điểm, cầu chuẩn thi đấu",
      time_text: "Ngày mai · 07:00–09:00",
      short_time: "Mai 07:00",
      venue: v.bm3,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-bm-4`,
      sport_id: "badminton",
      title: "Cầu lông TB sáng Chủ nhật · Có bảng xoay lượt công bằng",
      time_text: "Chủ nhật · 08:00–10:00",
      short_time: "CN 08:00",
      venue: v.bm4,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-pb-1`,
      sport_id: "pickleball",
      title: "Social Pickleball 2 sân có mái che · Xếp vòng cân trình",
      time_text: "Tối nay · 18:30–20:30",
      short_time: "18:30",
      venue: v.pb1,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-pb-2`,
      sport_id: "pickleball",
      title: "Kèo Pickleball nhập môn · Hướng dẫn luật khu vực bếp",
      time_text: "Ngày mai · 17:00–19:00",
      short_time: "Mai 17:00",
      venue: v.pb2,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-pb-3`,
      sport_id: "pickleball",
      title: "Kèo Đôi 3.5+ đánh chiến thuật · Reset & Drop nhịp chắc",
      time_text: "Chủ nhật · 16:00–18:00",
      short_time: "CN 16:00",
      venue: v.pb3,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-tn-1`,
      sport_id: "tennis",
      title: "Tennis Đánh đôi sáng sớm · Giữ rally đều, giao bóng ổn",
      time_text: "Ngày mai · 06:00–08:00",
      short_time: "Mai 06:00",
      venue: v.tn1,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-tn-2`,
      sport_id: "tennis",
      title: "Tập rally 1-1 buổi tối · Luyện trái tay và lên lưới",
      time_text: "Tối nay · 19:00–20:30",
      short_time: "19:00",
      venue: v.tn2,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-bk-1`,
      sport_id: "basketball",
      title: "Bóng rổ 3v3 nửa sân · Đánh xoay vòng 3 đội tối nay",
      time_text: "Tối nay · 19:00–21:00",
      short_time: "19:00",
      venue: v.bk1,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-bk-2`,
      sport_id: "basketball",
      title: "Full-court 5v5 sân gỗ có điều hòa · Phối hợp chiến thuật",
      time_text: "Chủ nhật · 15:00–17:00",
      short_time: "CN 15:00",
      venue: v.bk2,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-bi-1`,
      sport_id: "billiards",
      title: "Giao lưu Pool 9 bi · Hạng C → B (SportMap Pool v1)",
      time_text: "Tối nay · 20:00–22:30",
      short_time: "20:00",
      venue: v.bi1,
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
    },
    {
      id: `${city}-bi-2`,
      sport_id: "billiards",
      title: "Carom 3 băng cuối tuần · Luyện đường bi & thế chạy đạn",
      time_text: "Thứ 7 · 14:00–16:30",
      short_time: "T7 14:00",
      venue: v.bi2,
      source_badge: "Sân công cộng",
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
    },
    {
      id: `${city}-rn-1`,
      sport_id: "running",
      title: "Chạy nhẹ 8 km bình minh · Có người dẫn & chốt đoàn",
      time_text: "Ngày mai · 05:30–06:45",
      short_time: "Mai 05:30",
      venue: v.rn1,
      source_badge: "Điểm hẹn công cộng",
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
    },
    {
      id: `${city}-rn-2`,
      sport_id: "running",
      title: "Tempo 10 km ven sông · Giữ nhịp ổn định tối Thứ 6",
      time_text: "Tối nay · 18:30–19:45",
      short_time: "18:30",
      venue: v.rn2,
      source_badge: "Điểm hẹn công cộng",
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
    },
    {
      id: `${city}-cy-1`,
      sport_id: "cycling",
      title: "Đạp sáng 35 km đường bằng · Không bỏ người lại",
      time_text: "Ngày mai · 05:15–07:30",
      short_time: "Mai 05:15",
      venue: v.cy1,
      source_badge: "Điểm hẹn công cộng",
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
    },
    {
      id: `${city}-sw-1`,
      sport_id: "swimming",
      title: "Bơi bể 1.200m sáng sớm · Tập nhịp thở bơi sải",
      time_text: "Ngày mai · 06:15–07:30",
      short_time: "Mai 06:15",
      venue: v.sw1,
      source_badge: "Sân công cộng",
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
    },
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
// DURABLE OBJECT: SportMapArenaDB (SQLite-backed, sharded per city)
// ============================================================================
export class SportMapArenaDB extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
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

        CREATE INDEX IF NOT EXISTS idx_games_sport ON games(sport_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_messages_game ON game_messages(game_id, created_at ASC);
        CREATE INDEX IF NOT EXISTS idx_participations_game ON participations(game_id, is_waitlist, created_at ASC);
      `);
    });
  }

  ensureSeeded(city) {
    const row = this.ctx.storage.sql.exec("SELECT COUNT(*) AS cnt FROM games").one();
    if (Number(row.cnt) > 0) return;

    const now = new Date().toISOString();
    const seeds = buildCitySeeds(city);
    for (const g of seeds) {
      this.ctx.storage.sql.exec(
        `INSERT INTO games (
          id, city, sport_id, title, time_text, short_time, venue, source_badge,
          format, level, host_name, host_trust, reason, total_seats, filled_seats,
          fee_note, tags_json, selector_label, slots_json, revision, is_user_created, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`,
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
        now
      );
    }

    // Seed 2 starter messages & 2 community intents so live tabs feel rich immediately
    const bmId = `${city}-bm-1`;
    this.ctx.storage.sql.exec(
      `INSERT INTO game_messages (id, game_id, client_id, sender_name, body, created_at)
       VALUES (?, ?, 'seed-host', 'Thanh Đạt (Chủ kèo)', 'Sân đã chốt 2 thảm số 3 và 4, mọi người nhớ mang giày đế không để lại vệt nhé!', ?)`,
      crypto.randomUUID(),
      bmId,
      now
    );

    this.ctx.storage.sql.exec(
      `INSERT INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at)
       VALUES (?, ?, 'badminton', ?, 'Gom 4 người lập sân cầu lông tối Thứ 4', '19:30–21:30 · Thứ 4', 'Mức TB – TB+', 'Thanh Đạt', 3, ?)`,
      `${city}-intent-1`,
      city,
      CITY_LABELS[city] || city,
      now
    );
    this.ctx.storage.sql.exec(
      `INSERT INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at)
       VALUES (?, ?, 'pickleball', ?, 'Tìm nhóm đánh Social Pickleball cuối tuần', '17:00–19:00 · Thứ 7', 'Chào người mới · 2.5+', 'Ngọc Hải', 4, ?)`,
      `${city}-intent-2`,
      city,
      CITY_LABELS[city] || city,
      now
    );
  }

  formatGameRow(row) {
    const waitlistCount = Number(
      this.ctx.storage.sql
        .exec("SELECT COUNT(*) AS cnt FROM participations WHERE game_id = ? AND is_waitlist = 1", row.id)
        .one().cnt
    );
    const msgCount = Number(
      this.ctx.storage.sql.exec("SELECT COUNT(*) AS cnt FROM game_messages WHERE game_id = ?", row.id).one().cnt
    );
    return {
      id: row.id,
      city: row.city,
      sportId: row.sport_id,
      title: row.title,
      time: row.time_text,
      shortTime: row.short_time,
      venue: row.venue,
      sourceBadge: row.source_badge,
      format: row.format,
      level: row.level,
      hostName: row.host_name,
      hostTrust: row.host_trust,
      reason: row.reason,
      totalSeats: Number(row.total_seats),
      filledSeats: Number(row.filled_seats),
      waitlistCount,
      messageCount: msgCount,
      feeNote: row.fee_note,
      tags: JSON.parse(row.tags_json),
      selectorLabel: row.selector_label,
      slots: JSON.parse(row.slots_json),
      revision: Number(row.revision),
      isUserCreated: Boolean(row.is_user_created),
      createdAt: row.created_at,
    };
  }

  async getBootstrap(city, clientId) {
    this.ensureSeeded(city);
    const gameRows = this.ctx.storage.sql
      .exec("SELECT * FROM games ORDER BY is_user_created DESC, created_at DESC")
      .toArray();
    const games = gameRows.map((r) => this.formatGameRow(r));

    const myParticipations = clientId
      ? this.ctx.storage.sql
          .exec("SELECT * FROM participations WHERE client_id = ?", clientId)
          .toArray()
          .map((p) => ({
            gameId: p.game_id,
            slotId: p.slot_id,
            slotLabel: p.slot_label,
            seats: Number(p.seats),
            waitlist: Boolean(p.is_waitlist),
            playerName: p.player_name,
          }))
      : [];

    const intentRows = this.ctx.storage.sql
      .exec("SELECT * FROM intents ORDER BY created_at DESC LIMIT 20")
      .toArray();
    const myInterests = new Set(
      clientId
        ? this.ctx.storage.sql
            .exec("SELECT intent_id FROM intent_interests WHERE client_id = ?", clientId)
            .toArray()
            .map((r) => r.intent_id)
        : []
    );
    const intents = intentRows.map((r) => ({
      id: r.id,
      city: r.city,
      sportId: r.sport_id,
      areaLabel: r.area_label,
      title: r.title,
      timeWindow: r.time_window,
      levelNote: r.level_note,
      creatorName: r.creator_name,
      interestCount: Number(r.interest_count),
      interestedByMe: myInterests.has(r.id),
      createdAt: r.created_at,
    }));

    let profile = null;
    if (clientId) {
      const pRows = this.ctx.storage.sql
        .exec("SELECT * FROM player_profiles WHERE client_id = ?", clientId)
        .toArray();
      if (pRows.length > 0) {
        profile = {
          displayName: pRows[0].display_name,
          city: pRows[0].city,
          sports: JSON.parse(pRows[0].sports_json),
          updatedAt: pRows[0].updated_at,
        };
      }
    }

    return {
      city,
      cityLabel: CITY_LABELS[city] || city,
      games,
      myParticipations,
      intents,
      profile,
      stats: {
        totalGames: games.length,
        totalOpenSeats: games.reduce((sum, g) => sum + Math.max(0, g.totalSeats - g.filledSeats), 0),
        totalIntents: intents.length,
      },
    };
  }

  async createGame(city, payload) {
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
    const sourceBadge = sanitizeText(payload?.sourceBadge, 32) || "Chủ kèo tự khai";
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
        fee_note, tags_json, selector_label, slots_json, revision, is_user_created, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Kèo mới tạo · Đang mở nhận', 'Vừa được cộng đồng đăng trên Cloudflare Edge', ?, ?, ?, ?, 'CHỌN SUẤT THAM GIA', ?, 1, 1, ?)`,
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
      now
    );

    const created = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", id).one();
    return { game: this.formatGameRow(created) };
  }

  async joinGame(city, gameId, payload) {
    this.ensureSeeded(city);
    const clientId = sanitizeText(payload?.clientId, 64);
    const playerName = sanitizeText(payload?.playerName, 40) || "Người chơi SportMap";
    const slotId = sanitizeText(payload?.slotId, 32);
    const requestId = sanitizeText(payload?.requestId, 64) || crypto.randomUUID();
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");

    // Idempotency check
    const existingReq = this.ctx.storage.sql
      .exec("SELECT * FROM participations WHERE request_id = ?", requestId)
      .toArray();
    if (existingReq.length > 0) {
      const gRow = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
      return {
        game: this.formatGameRow(gRow),
        participation: {
          gameId,
          slotId: existingReq[0].slot_id,
          slotLabel: existingReq[0].slot_label,
          seats: Number(existingReq[0].seats),
          waitlist: Boolean(existingReq[0].is_waitlist),
          playerName: existingReq[0].player_name,
        },
        idempotent: true,
      };
    }

    const gRows = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray();
    if (gRows.length === 0) throw new Error("Không tìm thấy kèo này.");
    const g = gRows[0];

    const already = this.ctx.storage.sql
      .exec("SELECT * FROM participations WHERE game_id = ? AND client_id = ?", gameId, clientId)
      .toArray();
    if (already.length > 0) {
      return {
        game: this.formatGameRow(g),
        participation: {
          gameId,
          slotId: already[0].slot_id,
          slotLabel: already[0].slot_label,
          seats: Number(already[0].seats),
          waitlist: Boolean(already[0].is_waitlist),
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
      `INSERT INTO participations (id, game_id, client_id, player_name, slot_id, slot_label, seats, is_waitlist, request_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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

    const updated = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
    return {
      game: this.formatGameRow(updated),
      participation: {
        gameId,
        slotId: slot.id,
        slotLabel: slot.label,
        seats: seatsNeeded,
        waitlist: goesToWaitlist,
        playerName,
      },
    };
  }

  async withdrawGame(city, gameId, payload) {
    this.ensureSeeded(city);
    const clientId = sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");

    const existing = this.ctx.storage.sql
      .exec("SELECT * FROM participations WHERE game_id = ? AND client_id = ?", gameId, clientId)
      .toArray();
    if (existing.length === 0) {
      const gRow = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray()[0];
      return { game: gRow ? this.formatGameRow(gRow) : null, withdrawn: false };
    }

    const part = existing[0];
    this.ctx.storage.sql.exec("DELETE FROM participations WHERE id = ?", part.id);

    let promoted = null;
    if (!part.is_waitlist) {
      this.ctx.storage.sql.exec(
        "UPDATE games SET filled_seats = MAX(0, filled_seats - ?), revision = revision + 1 WHERE id = ?",
        Number(part.seats),
        gameId
      );
      // Auto-promote earliest matching waitlisted entry (B06)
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
      }
    }

    const updated = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
    return { game: this.formatGameRow(updated), withdrawn: true, promoted };
  }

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

  async postMessage(city, gameId, payload) {
    this.ensureSeeded(city);
    const clientId = sanitizeText(payload?.clientId, 64) || "anon";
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

  async createIntent(city, payload) {
    this.ensureSeeded(city);
    const sportId = sanitizeText(payload?.sportId, 24);
    if (!VALID_SPORTS.has(sportId)) throw new Error("Môn thể thao không hợp lệ.");
    const title = sanitizeText(payload?.title, 110);
    const areaLabel = sanitizeText(payload?.areaLabel, 50) || CITY_LABELS[city] || city;
    const timeWindow = sanitizeText(payload?.timeWindow, 50) || "Linh hoạt cuối tuần";
    const levelNote = sanitizeText(payload?.levelNote, 50) || "Giao lưu mọi trình độ";
    const creatorName = sanitizeText(payload?.creatorName, 36) || "Thành viên SportMap";
    const clientId = sanitizeText(payload?.clientId, 64);

    if (title.length < 4) throw new Error("Nội dung lời rủ cần ít nhất 4 ký tự.");
    assertNoContactLeak([
      ["lời rủ", title],
      ["khu vực", areaLabel],
    ]);

    const id = `${city}-intent-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      `INSERT INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      id,
      city,
      sportId,
      areaLabel,
      title,
      timeWindow,
      levelNote,
      creatorName,
      now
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
        areaLabel,
        title,
        timeWindow,
        levelNote,
        creatorName,
        interestCount: 1,
        interestedByMe: true,
        createdAt: now,
      },
    };
  }

  async toggleIntentInterest(city, intentId, payload) {
    this.ensureSeeded(city);
    const clientId = sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");
    const rows = this.ctx.storage.sql.exec("SELECT * FROM intents WHERE id = ?", intentId).toArray();
    if (rows.length === 0) throw new Error("Không tìm thấy lời rủ.");

    const existing = this.ctx.storage.sql
      .exec("SELECT 1 FROM intent_interests WHERE intent_id = ? AND client_id = ?", intentId, clientId)
      .toArray();
    let interested = false;
    if (existing.length > 0) {
      this.ctx.storage.sql.exec(
        "DELETE FROM intent_interests WHERE intent_id = ? AND client_id = ?",
        intentId,
        clientId
      );
      this.ctx.storage.sql.exec(
        "UPDATE intents SET interest_count = MAX(1, interest_count - 1) WHERE id = ?",
        intentId
      );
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

  async saveProfile(city, payload) {
    this.ensureSeeded(city);
    const clientId = sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");
    const displayName = sanitizeText(payload?.displayName, 36) || "Người chơi SportMap";
    const sports = Array.isArray(payload?.sports)
      ? [...new Set(payload.sports.filter((s) => VALID_SPORTS.has(s)))].slice(0, 5)
      : [];
    if (sports.length === 0) throw new Error("Cần chọn từ 1 đến 5 môn thể thao.");

    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      `INSERT INTO player_profiles (client_id, display_name, city, sports_json, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(client_id) DO UPDATE SET
         display_name = excluded.display_name,
         city = excluded.city,
         sports_json = excluded.sports_json,
         updated_at = excluded.updated_at`,
      clientId,
      displayName,
      city,
      JSON.stringify(sports),
      now
    );

    return { profile: { displayName, city, sports, updatedAt: now } };
  }
}

// ============================================================================
// HTTP ROUTER & STATIC EDGE DELIVERY
// ============================================================================
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}

function resolveCity(raw) {
  const c = typeof raw === "string" ? raw.toLowerCase().trim() : "";
  return VALID_CITIES.has(c) ? c : "hcm";
}

async function readJsonBody(request) {
  const len = Number(request.headers.get("content-length") || "0");
  if (len > 32_768) throw new Error("Payload quá lớn.");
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

    // 1. Live Edge API Routes (/api/v7/*)
    if (pathname.startsWith("/api/v7/")) {
      try {
        if (request.method === "GET" && pathname === "/api/v7/health") {
          return jsonResponse({
            ok: true,
            service: "sportmap-v7",
            storage: "cloudflare-durable-objects-sqlite",
            cities: [...VALID_CITIES],
            appOrigin: env.APP_ORIGIN || url.origin,
          });
        }

        if (request.method === "GET" && pathname === "/api/v7/bootstrap") {
          const city = resolveCity(url.searchParams.get("city"));
          const clientId = sanitizeText(url.searchParams.get("clientId"), 64);
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const data = await stub.getBootstrap(city, clientId);
          return jsonResponse(data);
        }

        if (request.method === "POST" && pathname === "/api/v7/games") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.createGame(city, body), 201);
        }

        const joinMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/join$/);
        if (request.method === "POST" && joinMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.joinGame(city, decodeURIComponent(joinMatch[1]), body));
        }

        const withdrawMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/withdraw$/);
        if (request.method === "POST" && withdrawMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.withdrawGame(city, decodeURIComponent(withdrawMatch[1]), body));
        }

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
            const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
            return jsonResponse(await stub.postMessage(city, gameId, body), 201);
          }
        }

        if (request.method === "POST" && pathname === "/api/v7/intents") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.createIntent(city, body), 201);
        }

        const interestMatch = pathname.match(/^\/api\/v7\/intents\/([^/]+)\/interest$/);
        if (request.method === "POST" && interestMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.toggleIntentInterest(city, decodeURIComponent(interestMatch[1]), body));
        }

        if (request.method === "POST" && pathname === "/api/v7/profile") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.saveProfile(city, body));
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
