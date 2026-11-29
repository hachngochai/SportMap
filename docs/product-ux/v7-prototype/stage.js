/* ==========================================================================
   SportMap V7 · "The Arena Stage" Interactive Prototype Controller
   9 Sports from sport-domain-vi.json · Diagonal 3D Arc · Vernier Dial · Morph
   ========================================================================== */

(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // 1. BESPOKE 3D-SHADED STUDIO ARTIFACTS FOR ALL 9 SPORTMAP SPORTS
  //    (Self-contained crisp vector studio sculptures — zero external CDN)
  // ------------------------------------------------------------------------
  const ARTIFACTS = {
    football: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="fbBall" cx="35%" cy="28%" r="68%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="68%" stop-color="#e5ece8"/>
            <stop offset="100%" stop-color="#b8c9c0"/>
          </radialGradient>
          <linearGradient id="fbGlove" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#10b981"/>
            <stop offset="100%" stop-color="#065f46"/>
          </linearGradient>
        </defs>
        <!-- Floating mini GK glove accent -->
        <g transform="translate(132 22) rotate(18)">
          <rect x="6" y="16" width="44" height="50" rx="18" fill="url(#fbGlove)"/>
          <rect x="11" y="2" width="10" height="24" rx="5" fill="#10b981"/>
          <rect x="23" y="0" width="10" height="26" rx="5" fill="#0d9468"/>
          <rect x="35" y="4" width="10" height="23" rx="5" fill="#059669"/>
          <rect x="12" y="54" width="32" height="10" rx="5" fill="#f8fafc" opacity=".92"/>
        </g>
        <!-- Sculpted Soccer Ball -->
        <circle cx="96" cy="100" r="64" fill="url(#fbBall)" stroke="#d0ddd6" stroke-width="1.5"/>
        <polygon points="96,74 117,89 109,113 83,113 75,89" fill="#172420"/>
        <path d="M96 74V46M117 89l25-8M109 113l18 22M83 113l-18 22M75 89L50 81" stroke="#364a43" stroke-width="2.4" stroke-linecap="round"/>
        <polygon points="96,37 112,48 106,57 86,57 80,48" fill="#1d2f29" opacity=".88"/>
        <polygon points="146,74 157,92 146,108 136,96 139,80" fill="#1d2f29" opacity=".85"/>
        <polygon points="46,74 53,80 56,96 46,108 35,92" fill="#1d2f29" opacity=".82"/>
        <polygon points="124,136 138,144 126,156 108,153 112,139" fill="#1d2f29" opacity=".8"/>
        <polygon points="68,136 80,139 84,153 66,156 54,144" fill="#1d2f29" opacity=".8"/>
        <!-- Studio Softbox Specular -->
        <ellipse cx="74" cy="68" rx="18" ry="10" transform="rotate(-26 74 68)" fill="#ffffff" opacity=".72"/>
      </svg>`,

    badminton: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="bmFrame" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0f766e"/>
            <stop offset="55%" stop-color="#064e3b"/>
            <stop offset="100%" stop-color="#111c19"/>
          </linearGradient>
          <linearGradient id="bmCork" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fffbeb"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </linearGradient>
        </defs>
        <!-- Tilted Carbon Racket -->
        <g transform="translate(100 94) rotate(-34)">
          <ellipse cx="0" cy="-26" rx="41" ry="54" fill="#ffffff" fill-opacity=".32" stroke="url(#bmFrame)" stroke-width="8"/>
          <g stroke="#334155" stroke-width="1" opacity=".32">
            <line x1="-24" y1="-68" x2="-24" y2="16"/>
            <line x1="-12" y1="-77" x2="-12" y2="25"/>
            <line x1="0" y1="-79" x2="0" y2="27"/>
            <line x1="12" y1="-77" x2="12" y2="25"/>
            <line x1="24" y1="-68" x2="24" y2="16"/>
            <line x1="-36" y1="-52" x2="36" y2="-52"/>
            <line x1="-40" y1="-36" x2="40" y2="-36"/>
            <line x1="-40" y1="-20" x2="40" y2="-20"/>
            <line x1="-36" y1="-4" x2="36" y2="-4"/>
            <line x1="-26" y1="12" x2="26" y2="12"/>
          </g>
          <rect x="-3.5" y="28" width="7" height="44" rx="3.5" fill="#1e293b"/>
          <rect x="-6.5" y="68" width="13" height="32" rx="6" fill="#006b50"/>
          <path d="M-6.5 76h13M-6.5 84h13M-6.5 92h13" stroke="#a7f3d0" stroke-width="1.5" opacity=".7"/>
        </g>
        <!-- Floating Ivory Shuttlecock -->
        <g transform="translate(154 96) rotate(24)">
          <path d="M-19 -28L-8 10H8L19 -28C11 -34 -11 -34 -19 -28Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
          <line x1="-10" y1="-28" x2="-4" y2="8" stroke="#cbd5e1" stroke-width="1.4"/>
          <line x1="0" y1="-30" x2="0" y2="8" stroke="#cbd5e1" stroke-width="1.4"/>
          <line x1="10" y1="-28" x2="4" y2="8" stroke="#cbd5e1" stroke-width="1.4"/>
          <rect x="-12" y="-12" width="24" height="3.5" rx="1.7" fill="#10b981"/>
          <path d="M-11 10H11C11 21 6 28 0 28C-6 28 -11 21 -11 10Z" fill="url(#bmCork)"/>
        </g>
      </svg>`,

    pickleball: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="pbFace" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
          <radialGradient id="pbBall" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="65%" stop-color="#84cc16"/>
            <stop offset="100%" stop-color="#4d7c0f"/>
          </radialGradient>
        </defs>
        <!-- Honeycomb Carbon Paddle -->
        <g transform="translate(96 96) rotate(-22)">
          <rect x="-46" y="-66" width="92" height="104" rx="26" fill="url(#pbFace)" stroke="#f97316" stroke-width="5.5"/>
          <path d="M-24 -36h48M-30 -16h60M-24 4h48" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" opacity=".28"/>
          <circle cx="0" cy="-16" r="18" stroke="#10b981" stroke-width="2.5" opacity=".7"/>
          <path d="M-10 38h20l-2 42a8 8 0 0 1-16 0l-2-42Z" fill="#e2e8f0"/>
          <path d="M-9 50h18M-9 60h18M-9 70h18" stroke="#94a3b8" stroke-width="2"/>
          <ellipse cx="-18" cy="-42" rx="14" ry="7" transform="rotate(-18 -18 -42)" fill="#ffffff" opacity=".16"/>
        </g>
        <!-- Perforated Pickleball -->
        <g transform="translate(158 112)">
          <circle cx="0" cy="0" r="28" fill="url(#pbBall)"/>
          <circle cx="-10" cy="-9" r="3.6" fill="#3f6212"/>
          <circle cx="6" cy="-11" r="3.4" fill="#3f6212"/>
          <circle cx="13" cy="2" r="3.5" fill="#3f6212"/>
          <circle cx="-2" cy="4" r="4" fill="#3f6212"/>
          <circle cx="-14" cy="8" r="3.2" fill="#3f6212"/>
          <circle cx="6" cy="14" r="3.2" fill="#3f6212"/>
          <ellipse cx="-8" cy="-16" rx="7" ry="3.5" fill="#ffffff" opacity=".55"/>
        </g>
      </svg>`,

    tennis: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="tnBall" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stop-color="#f7fee7"/>
            <stop offset="45%" stop-color="#bef264"/>
            <stop offset="100%" stop-color="#65a30d"/>
          </radialGradient>
        </defs>
        <g transform="translate(94 94) rotate(-32)">
          <ellipse cx="0" cy="-24" rx="44" ry="56" fill="#ffffff" fill-opacity=".22" stroke="#1e293b" stroke-width="8.5"/>
          <ellipse cx="0" cy="-24" rx="44" ry="56" stroke="#bef264" stroke-width="2" stroke-dasharray="28 180" stroke-dashoffset="-14"/>
          <g stroke="#475569" stroke-width="1.1" opacity=".34">
            <line x1="-22" y1="-72" x2="-22" y2="24"/>
            <line x1="-8" y1="-78" x2="-8" y2="30"/>
            <line x1="8" y1="-78" x2="8" y2="30"/>
            <line x1="22" y1="-72" x2="22" y2="24"/>
            <line x1="-40" y1="-44" x2="40" y2="-44"/>
            <line x1="-43" y1="-24" x2="43" y2="-24"/>
            <line x1="-40" y1="-4" x2="40" y2="-4"/>
          </g>
          <path d="M-16 26L-5 54H5L16 26" stroke="#1e293b" stroke-width="6.5" stroke-linejoin="round"/>
          <rect x="-7.5" y="54" width="15" height="44" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
        </g>
        <!-- Optic Tennis Ball -->
        <g transform="translate(154 110)">
          <circle cx="0" cy="0" r="30" fill="url(#tnBall)"/>
          <path d="M-21 -21C-7 -8 -7 8 -21 21" stroke="#ffffff" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M21 -21C7 -8 7 8 21 21" stroke="#ffffff" stroke-width="3.4" stroke-linecap="round"/>
          <ellipse cx="-9" cy="-14" rx="8" ry="4" transform="rotate(-25 -9 -14)" fill="#ffffff" opacity=".5"/>
        </g>
      </svg>`,

    basketball: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="bkBall" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#fdba74"/>
            <stop offset="45%" stop-color="#ea580c"/>
            <stop offset="100%" stop-color="#9a3412"/>
          </radialGradient>
        </defs>
        <!-- Minimalist Rim Accent -->
        <ellipse cx="110" cy="142" rx="62" ry="15" stroke="#dc2626" stroke-width="5.5" opacity=".88"/>
        <path d="M62 146L78 172M86 154L94 176M110 156V178M134 154L126 176M158 146L142 172" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round" opacity=".7"/>
        <!-- Sculpted Basketball -->
        <circle cx="110" cy="84" r="58" fill="url(#bkBall)"/>
        <path d="M52 84H168" stroke="#29150c" stroke-width="3"/>
        <path d="M110 26V142" stroke="#29150c" stroke-width="3"/>
        <path d="M72 39C94 64 94 104 72 129" stroke="#29150c" stroke-width="3" fill="none"/>
        <path d="M148 39C126 64 126 104 148 129" stroke="#29150c" stroke-width="3" fill="none"/>
        <ellipse cx="86" cy="54" rx="18" ry="10" transform="rotate(-28 86 54)" fill="#ffffff" opacity=".38"/>
      </svg>`,

    billiards: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="bi8" cx="32%" cy="28%" r="68%">
            <stop offset="0%" stop-color="#475569"/>
            <stop offset="35%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#020617"/>
          </radialGradient>
          <linearGradient id="biCue" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#fef3c7"/>
            <stop offset="70%" stop-color="#d97706"/>
            <stop offset="100%" stop-color="#78350f"/>
          </linearGradient>
        </defs>
        <!-- Maple Cue Stick -->
        <g transform="translate(110 124) rotate(-24)">
          <rect x="-86" y="-4.5" width="164" height="9" rx="4.5" fill="url(#biCue)"/>
          <rect x="74" y="-4.5" width="10" height="9" rx="2" fill="#f8fafc"/>
          <rect x="82" y="-4.5" width="6" height="9" rx="2" fill="#2563eb"/>
        </g>
        <!-- Blue Chalk Cube -->
        <g transform="translate(154 114) rotate(14)">
          <rect x="-14" y="-14" width="28" height="28" rx="6" fill="#2563eb"/>
          <circle cx="0" cy="0" r="7" fill="#60a5fa" opacity=".5"/>
        </g>
        <!-- Glossy 8-Ball -->
        <circle cx="96" cy="86" r="56" fill="url(#bi8)"/>
        <circle cx="96" cy="86" r="22" fill="#f8fafc"/>
        <text x="96" y="95" text-anchor="middle" fill="#0f172a" font-size="26" font-weight="800" font-family="system-ui, sans-serif">8</text>
        <ellipse cx="72" cy="56" rx="16" ry="8" transform="rotate(-32 72 56)" fill="#ffffff" opacity=".42"/>
      </svg>`,

    running: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="runUpper" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
          <linearGradient id="runSole" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="70%" stop-color="#e2f3eb"/>
            <stop offset="100%" stop-color="#10b981"/>
          </linearGradient>
        </defs>
        <!-- Iconic Carbon-Plate Running Sneaker (direct homage to @fbxdigital sneaker reel!) -->
        <g transform="translate(108 104) rotate(-8)">
          <!-- Upper Sculpt -->
          <path d="M-76 12C-74 -18 -56 -36 -38 -42C-24 -26 -4 -22 10 -34C24 -12 48 -4 72 6C82 10 86 18 82 28H-76V12Z" fill="url(#runUpper)"/>
          <!-- Breathable knit accent & emerald swoosh stripe -->
          <path d="M-44 6C-10 8 24 -2 62 12" stroke="#10b981" stroke-width="6.5" stroke-linecap="round"/>
          <!-- Laces -->
          <path d="M10 -22L22 -14M20 -16L32 -8M30 -10L42 -3" stroke="#f8fafc" stroke-width="3.5" stroke-linecap="round"/>
          <!-- Sculpted Thick Cushion Midsole -->
          <path d="M-82 18H84C88 28 82 40 62 42H-56C-74 42 -84 32 -82 18Z" fill="url(#runSole)" stroke="#cbd5e1" stroke-width="1.5"/>
          <!-- Carbon Plate Window -->
          <path d="M-32 32C-4 28 24 28 48 34" stroke="#006b50" stroke-width="3.5" stroke-linecap="round"/>
          <!-- Studio highlight -->
          <path d="M-54 -22C-42 -28 -32 -30 -24 -26" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".32"/>
        </g>
      </svg>`,

    cycling: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="cyHelmet" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#10b981"/>
            <stop offset="100%" stop-color="#065f46"/>
          </linearGradient>
        </defs>
        <!-- Aero Road Wheel -->
        <g transform="translate(96 106)">
          <circle cx="0" cy="0" r="56" stroke="#0f172a" stroke-width="10"/>
          <circle cx="0" cy="0" r="48" stroke="#10b981" stroke-width="2.5" stroke-dasharray="24 44"/>
          <g stroke="#64748b" stroke-width="1.5" opacity=".7">
            <line x1="-46" y1="0" x2="46" y2="0"/>
            <line x1="0" y1="-46" x2="0" y2="46"/>
            <line x1="-32" y1="-32" x2="32" y2="32"/>
            <line x1="32" y1="-32" x2="-32" y2="32"/>
          </g>
          <circle cx="0" cy="0" r="10" fill="#0f172a" stroke="#e2e8f0" stroke-width="2.5"/>
        </g>
        <!-- Minimalist Aero Helmet -->
        <g transform="translate(148 56) rotate(12)">
          <path d="M-34 8C-32 -18 -8 -30 18 -24C34 -20 42 -6 40 8H-34Z" fill="url(#cyHelmet)"/>
          <path d="M-14 -12H12M-4 -2H20" stroke="#ecfdf5" stroke-width="4" stroke-linecap="round" opacity=".82"/>
          <path d="M-34 8H40" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
        </g>
      </svg>`,

    swimming: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="swLens" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="50%" stop-color="#0284c7"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <!-- Water Ripple Rings -->
        <ellipse cx="110" cy="140" rx="74" ry="14" stroke="#38bdf8" stroke-width="2" opacity=".35"/>
        <ellipse cx="110" cy="140" rx="46" ry="8" stroke="#0ea5e9" stroke-width="2" opacity=".5"/>
        <!-- Mirrored Swim Goggles -->
        <g transform="translate(110 86) rotate(-6)">
          <!-- Silicone Strap -->
          <path d="M-74 2C-78 -26 -42 -42 0 -42C42 -42 78 -26 74 2" stroke="#0f172a" stroke-width="7" stroke-linecap="round" opacity=".85"/>
          <!-- Nose Bridge -->
          <path d="M-10 4C-4 -2 4 -2 10 4" stroke="#f97316" stroke-width="6" stroke-linecap="round"/>
          <!-- Left Lens -->
          <rect x="-68" y="-18" width="58" height="38" rx="19" fill="url(#swLens)" stroke="#ffffff" stroke-width="4"/>
          <!-- Right Lens -->
          <rect x="10" y="-18" width="58" height="38" rx="19" fill="url(#swLens)" stroke="#ffffff" stroke-width="4"/>
          <!-- Specular Glare -->
          <path d="M-54 -4L-38 -12" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".75"/>
          <path d="M24 -4L40 -12" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".75"/>
        </g>
      </svg>`
  };

  let svgUid = 0;
  function renderArtifact(sportId) {
    const raw = ARTIFACTS[sportId] || "";
    const suffix = `_u${++svgUid}`;
    return raw
      .replace(/\bid="([^"]+)"/g, (_, id) => `id="${id}${suffix}"`)
      .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${id}${suffix})`);
  }

  // ------------------------------------------------------------------------
  // 2. DATA MODEL ALIGNED WITH apps/web/src/i18n/sport-domain-vi.json
  //    (Explicitly tagged as fixture demo data inside prototype)
  // ------------------------------------------------------------------------
  const SPORTS = [
    {
      id: "football",
      label: "Bóng đá",
      tagline: "Sân 5 · Sân 7 · Tuyển vị trí & cáp đội",
      venueCount: 9,
      pinoHint: "Pino: Có 1 kèo sân 7 tối nay đang cần gấp Thủ môn!",
      quickPicks: ["Sân 5", "Sân 7", "Thủ môn", "Cáp đội", "Tối nay"],
      games: [
        {
          id: "fb-1",
          title: "Kèo Sân 7 giao lưu · Cần gấp 1 Thủ môn & 2 Cầu thủ",
          time: "Tối nay · 19:30–21:00",
          shortTime: "19:30",
          venue: "Sân bóng Chảo Lửa (Tân Bình)",
          sourceBadge: "Sân công cộng",
          format: "Sân 7",
          level: "Phối hợp phong trào",
          hostTrust: "97% đúng hẹn · 31 buổi",
          reason: "Khớp giờ tối Thứ 6 · Đúng khu vực Tân Bình",
          totalSeats: 14,
          filledSeats: 11,
          feeNote: "Chia ngoài app ~65k/người",
          tags: ["Sân 7", "Thủ môn", "Tối nay"],
          selectorLabel: "CHỌN VỊ TRÍ THI ĐẤU",
          slots: [
            { id: "gk", label: "Thủ môn", sub: "Còn 1 suất", disabled: false, seats: 1 },
            { id: "def", label: "Hậu vệ", sub: "Còn 1 suất", disabled: false, seats: 1 },
            { id: "mid", label: "Tiền vệ", sub: "Còn 1 suất", disabled: false, seats: 1 },
            { id: "fwd", label: "Tiền đạo", sub: "Đã đủ", disabled: true, seats: 1 },
            { id: "flex", label: "Linh hoạt", sub: "Cầu thủ sân", disabled: false, seats: 1 },
            { id: "pair", label: "Đi cùng bạn", sub: "2 suất sân", disabled: false, seats: 2 }
          ]
        },
        {
          id: "fb-2",
          title: "Sân 5 nhẹ nhàng sau giờ làm · Chào người mới",
          time: "Ngày mai · 18:00–19:30",
          shortTime: "Mai 18:00",
          venue: "Cụm sân Phú Nhuận Arena",
          sourceBadge: "Sân công cộng",
          format: "Sân 5",
          level: "Làm quen đội hình",
          hostTrust: "94% đúng hẹn · 18 buổi",
          reason: "Phù hợp mục tiêu giao lưu nhẹ nhàng",
          totalSeats: 10,
          filledSeats: 8,
          feeNote: "Chia ngoài app ~55k/người",
          tags: ["Sân 5"],
          selectorLabel: "CHỌN SUẤT SÂN 5",
          slots: [
            { id: "gk", label: "Thủ môn", sub: "Đã đủ", disabled: true, seats: 1 },
            { id: "out", label: "1 Cầu thủ", sub: "Còn 2 suất", disabled: false, seats: 1 },
            { id: "pair", label: "Đi cặp 2 người", sub: "Giữ đồng thời", disabled: false, seats: 2 }
          ]
        },
        {
          id: "fb-3",
          title: "Tìm đội giao hữu Sân 7 · Đã có sẵn sân đẹp",
          time: "Chủ nhật · 17:30–19:00",
          shortTime: "CN 17:30",
          venue: "Sân Thủ Đức Riverside",
          sourceBadge: "Sân công cộng",
          format: "Sân 7 · Cáp đội",
          level: "Chủ động phối hợp",
          hostTrust: "98% đúng hẹn · 42 buổi",
          reason: "Trạng thái xác nhận hai đội độc lập",
          totalSeats: 2,
          filledSeats: 1,
          feeNote: "Thỏa thuận chia tiền sân 50/50",
          tags: ["Sân 7", "Cáp đội"],
          selectorLabel: "HÌNH THỨC GIAO HỮU",
          slots: [
            { id: "team", label: "Cáp nguyên đội", sub: "Đội trưởng xác nhận", disabled: false, seats: 1 }
          ]
        }
      ]
    },
    {
      id: "badminton",
      label: "Cầu lông",
      tagline: "Vãng lai · Đi cặp · Cộng đồng SportMap v1",
      venueCount: 12,
      pinoHint: "Pino: 4 kèo Cầu lông quanh TP.HCM — có kèo đúng mức TB+!",
      quickPicks: ["TBY", "TB", "TB+", "Khá", "Đánh đôi", "Tối nay"],
      games: [
        {
          id: "bm-1",
          title: "Kèo Đánh đôi TB – TB+ · 2 sân thảm đẹp, xoay vòng đều",
          time: "Tối nay · 19:00–21:00",
          shortTime: "19:00",
          venue: "CLB Cầu lông Kỳ Hòa (Quận 10)",
          sourceBadge: "Sân công cộng",
          format: "Đánh đôi · 2 sân",
          level: "TB → TB+",
          hostTrust: "99% đúng hẹn · 54 buổi",
          reason: "Đúng tối nay · Khớp trình độ TB+ trong hồ sơ",
          totalSeats: 10,
          filledSeats: 8,
          feeNote: "Sổ chia phí ngoài app ~75k (gồm cầu)",
          tags: ["TB", "TB+", "Đánh đôi", "Tối nay"],
          selectorLabel: "CHỌN KIỂU ĐĂNG KÝ",
          slots: [
            { id: "solo", label: "1 suất lẻ", sub: "Còn 2 chỗ", disabled: false, seats: 1 },
            { id: "pair", label: "Đi cặp 2 người", sub: "Giữ 2 suất liền", disabled: false, seats: 2 },
            { id: "wait", label: "Vào hàng chờ", sub: "Khi đủ chỗ", disabled: true, seats: 1 }
          ]
        },
        {
          id: "bm-2",
          title: "Cầu lông chào người mới & TBY · Không áp lực điểm",
          time: "Tối nay · 20:00–22:00",
          shortTime: "20:00",
          venue: "Sân Cầu lông Bình Thạnh Park",
          sourceBadge: "Sân công cộng",
          format: "Đánh đôi · Chào mới",
          level: "Mới chơi → TBY",
          hostTrust: "95% đúng hẹn · 21 buổi",
          reason: "Thân thiện người mới · Giới hạn 5 người/sân",
          totalSeats: 8,
          filledSeats: 5,
          feeNote: "Chia ngoài app ~60k/người",
          tags: ["TBY", "Đánh đôi", "Tối nay"],
          selectorLabel: "CHỌN KIỂU ĐĂNG KÝ",
          slots: [
            { id: "solo", label: "1 suất lẻ", sub: "Còn 3 chỗ", disabled: false, seats: 1 },
            { id: "pair", label: "Đi cặp 2 người", sub: "Giữ đồng thời", disabled: false, seats: 2 }
          ]
        },
        {
          id: "bm-3",
          title: "Kèo Khá nhịp nhanh · Đánh set 21 điểm, cầu chuẩn thi đấu",
          time: "Ngày mai · 07:00–09:00",
          shortTime: "Mai 07:00",
          venue: "Sân Cầu lông Tân Phú Sport",
          sourceBadge: "Sân công cộng",
          format: "Đánh đôi · Nhịp cao",
          level: "TB+ → Khá",
          hostTrust: "96% đúng hẹn · 37 buổi",
          reason: "Kèo sáng cuối tuần · Còn 1 suất cuối",
          totalSeats: 8,
          filledSeats: 7,
          feeNote: "Chia ngoài app ~85k/người",
          tags: ["TB+", "Khá", "Đánh đôi"],
          selectorLabel: "CHỌN KIỂU ĐĂNG KÝ",
          slots: [
            { id: "solo", label: "Suất lẻ cuối", sub: "Còn đúng 1 chỗ", disabled: false, seats: 1 },
            { id: "pair", label: "Đi cặp 2 người", sub: "Hàng chờ cặp", disabled: false, seats: 0, waitlist: true }
          ]
        },
        {
          id: "bm-4",
          title: "Cầu lông TB sáng Chủ nhật · Có bảng xoay lượt công bằng",
          time: "Chủ nhật · 08:00–10:00",
          shortTime: "CN 08:00",
          venue: "Nhà tập Phú Thọ (Quận 11)",
          sourceBadge: "Sân công cộng",
          format: "Đánh đôi · 3 sân",
          level: "TB",
          hostTrust: "98% đúng hẹn · 63 buổi",
          reason: "Kèo đã đầy — mở danh sách chờ tự động mời lượt",
          totalSeats: 12,
          filledSeats: 12,
          feeNote: "Chia ngoài app ~70k/người",
          tags: ["TB", "Đánh đôi"],
          selectorLabel: "TRẠNG THÁI HÀNG CHỜ",
          slots: [
            { id: "wait-1", label: "Hàng chờ (1 người)", sub: "Tự mời khi trống", disabled: false, seats: 0, waitlist: true },
            { id: "wait-2", label: "Hàng chờ cặp (2)", sub: "Giữ cặp khi có 2 chỗ", disabled: false, seats: 0, waitlist: true }
          ]
        }
      ]
    },
    {
      id: "pickleball",
      label: "Pickleball",
      tagline: "Social xoay cặp · Tìm partner · DUPR tự khai",
      venueCount: 10,
      pinoHint: "Pino: Pickleball tối nay đang rất sôi động tại Thủ Đức & Q.2!",
      quickPicks: ["2.5+", "3.0+", "3.5+", "Social", "Đánh đôi", "Tối nay"],
      games: [
        {
          id: "pb-1",
          title: "Social Pickleball 2 sân có mái che · Xếp vòng cân trình",
          time: "Tối nay · 18:30–20:30",
          shortTime: "18:30",
          venue: "An Phú Pickleball Club (Thủ Đức)",
          sourceBadge: "Sân công cộng",
          format: "Đánh đôi · Social",
          level: "Kiểm soát pha bóng · DUPR ~3.0 (tự khai)",
          hostTrust: "97% đúng hẹn · 29 buổi",
          reason: "Hệ DUPR tự khai không tự quy đổi sang thang khác",
          totalSeats: 8,
          filledSeats: 6,
          feeNote: "Chia ngoài app ~90k/người",
          tags: ["3.0+", "Social", "Đánh đôi", "Tối nay"],
          selectorLabel: "CHỌN KIỂU THAM GIA",
          slots: [
            { id: "solo", label: "1 suất lẻ", sub: "Xoay cặp tại sân", disabled: false, seats: 1 },
            { id: "pair", label: "Cặp cố định (2)", sub: "Đánh chung cặp", disabled: false, seats: 2 }
          ]
        },
        {
          id: "pb-2",
          title: "Kèo Pickleball nhập môn · Hướng dẫn luật khu vực bếp",
          time: "Ngày mai · 17:00–19:00",
          shortTime: "Mai 17:00",
          venue: "Sân Thảo Điền Court",
          sourceBadge: "Sân công cộng",
          format: "Đánh đôi · Chào mới",
          level: "Học luật & chạm bóng · 2.5+",
          hostTrust: "96% đúng hẹn · 15 buổi",
          reason: "Chào người mới · NR là chưa có rating",
          totalSeats: 8,
          filledSeats: 4,
          feeNote: "Chia ngoài app ~80k/người",
          tags: ["2.5+", "Social", "Đánh đôi"],
          selectorLabel: "CHỌN KIỂU THAM GIA",
          slots: [
            { id: "solo", label: "1 suất lẻ", sub: "Còn 4 chỗ", disabled: false, seats: 1 },
            { id: "pair", label: "Đi cặp 2 người", sub: "Giữ 2 suất", disabled: false, seats: 2 }
          ]
        },
        {
          id: "pb-3",
          title: "Kèo Đôi 3.5+ đánh chiến thuật · Reset & Drop nhịp chắc",
          time: "Chủ nhật · 16:00–18:00",
          shortTime: "CN 16:00",
          venue: "Landmark Riverside Courts",
          sourceBadge: "Sân công cộng",
          format: "Đánh đôi",
          level: "Chủ động chiến thuật · 3.5+",
          hostTrust: "99% đúng hẹn · 41 buổi",
          reason: "Còn 2 suất mở cho người có nền tảng chắc",
          totalSeats: 6,
          filledSeats: 4,
          feeNote: "Chia ngoài app ~110k/người",
          tags: ["3.5+", "Đánh đôi"],
          selectorLabel: "CHỌN KIỂU THAM GIA",
          slots: [
            { id: "solo", label: "1 suất lẻ", sub: "Còn 2 chỗ", disabled: false, seats: 1 },
            { id: "pair", label: "Đăng ký cặp", sub: "Khớp cả 2 suất", disabled: false, seats: 2 }
          ]
        }
      ]
    },
    {
      id: "tennis",
      label: "Tennis",
      tagline: "Giữ rally · Đánh đôi · NTRP tự nhập",
      venueCount: 7,
      pinoHint: "Pino: Sân Tennis sáng mai còn 2 suất đánh đôi cực thoáng.",
      quickPicks: ["Đánh đơn", "Đánh đôi", "Giữ rally", "NTRP 3.0", "Sáng sớm"],
      games: [
        {
          id: "tn-1",
          title: "Tennis Đánh đôi sáng sớm · Giữ rally đều, giao bóng ổn",
          time: "Ngày mai · 06:00–08:00",
          shortTime: "Mai 06:00",
          venue: "Cụm sân Tennis Kỳ Hòa 2",
          sourceBadge: "Sân công cộng",
          format: "Đánh đôi",
          level: "Chủ động điều bóng · NTRP 3.0 (chưa xác minh)",
          hostTrust: "98% đúng hẹn · 34 buổi",
          reason: "Khung giờ mát sáng cuối tuần · Còn 2 chỗ",
          totalSeats: 4,
          filledSeats: 2,
          feeNote: "Chia tiền sân + nhặt bóng ngoài app",
          tags: ["Đánh đôi", "Giữ rally", "NTRP 3.0", "Sáng sớm"],
          selectorLabel: "CHỌN SUẤT TENNIS",
          slots: [
            { id: "solo", label: "1 suất lẻ", sub: "Còn 2 chỗ", disabled: false, seats: 1 },
            { id: "pair", label: "Cặp 2 người", sub: "Đủ 4 người ngay", disabled: false, seats: 2 }
          ]
        },
        {
          id: "tn-2",
          title: "Tập rally 1-1 buổi tối · Luyện trái tay và lên lưới",
          time: "Tối nay · 19:00–20:30",
          shortTime: "19:00",
          venue: "Sân Tennis Quận 7 Sky",
          sourceBadge: "Sân công cộng",
          format: "Đánh đơn",
          level: "Giữ rally",
          hostTrust: "94% đúng hẹn · 12 buổi",
          reason: "Kèo đánh đơn 1 vs 1 rõ ràng",
          totalSeats: 2,
          filledSeats: 1,
          feeNote: "Chia 50/50 tiền sân ngoài app",
          tags: ["Đánh đơn", "Giữ rally"],
          selectorLabel: "CHỌN SUẤT ĐÁNH ĐƠN",
          slots: [
            { id: "solo", label: "Nhận suất 1v1", sub: "Còn 1 chỗ", disabled: false, seats: 1 }
          ]
        }
      ]
    },
    {
      id: "basketball",
      label: "Bóng rổ",
      tagline: "3v3 nửa sân · 5v5 toàn sân · Vị trí rõ ràng",
      venueCount: 6,
      pinoHint: "Pino: Kèo 3v3 tối nay cần thêm 1 Hậu vệ và 1 Trung phong!",
      quickPicks: ["3v3", "5v5", "Hậu vệ", "Trung phong", "Tối nay"],
      games: [
        {
          id: "bk-1",
          title: "Bóng rổ 3v3 nửa sân · Đánh xoay vòng 3 đội tối nay",
          time: "Tối nay · 19:00–21:00",
          shortTime: "19:00",
          venue: "Sân Bóng rổ Hoa Lư (Quận 1)",
          sourceBadge: "Sân công cộng",
          format: "3v3",
          level: "Chơi nhóm cơ bản",
          hostTrust: "96% đúng hẹn · 26 buổi",
          reason: "Khớp thể thức 3v3 · Đang mở 2 vị trí",
          totalSeats: 9,
          filledSeats: 7,
          feeNote: "Chia ngoài app ~45k/người",
          tags: ["3v3", "Hậu vệ", "Trung phong", "Tối nay"],
          selectorLabel: "CHỌN VỊ TRÍ BÓNG RỔ",
          slots: [
            { id: "guard", label: "Hậu vệ (G)", sub: "Còn 1 suất", disabled: false, seats: 1 },
            { id: "fwd", label: "Tiền phong (F)", sub: "Đã đủ", disabled: true, seats: 1 },
            { id: "ctr", label: "Trung phong (C)", sub: "Còn 1 suất", disabled: false, seats: 1 },
            { id: "any", label: "Linh hoạt", sub: "Theo đội hình", disabled: false, seats: 1 }
          ]
        },
        {
          id: "bk-2",
          title: "Full-court 5v5 sân gỗ có điều hòa · Phối hợp chiến thuật",
          time: "Chủ nhật · 15:00–17:00",
          shortTime: "CN 15:00",
          venue: "Nhà thi đấu Rạch Miễu",
          sourceBadge: "Sân công cộng",
          format: "5v5",
          level: "Phối hợp có chiến thuật",
          hostTrust: "99% đúng hẹn · 44 buổi",
          reason: "Sân trong nhà chất lượng cao · Còn 3 suất",
          totalSeats: 12,
          filledSeats: 9,
          feeNote: "Chia ngoài app ~95k/người",
          tags: ["5v5", "Hậu vệ"],
          selectorLabel: "CHỌN VỊ TRÍ 5V5",
          slots: [
            { id: "guard", label: "Hậu vệ (G)", sub: "Còn 1 suất", disabled: false, seats: 1 },
            { id: "fwd", label: "Tiền phong (F)", sub: "Còn 2 suất", disabled: false, seats: 1 },
            { id: "ctr", label: "Trung phong (C)", sub: "Đã đủ", disabled: true, seats: 1 }
          ]
        }
      ]
    },
    {
      id: "billiards",
      label: "Bi-a",
      tagline: "Pool 8/9/10 bi & Carom tách biệt thang hạng",
      venueCount: 8,
      pinoHint: "Pino: Pool và Carom được tách thang hạng rõ ràng theo SportMap v1.",
      quickPicks: ["Pool 8 bi", "Pool 9 bi", "Carom 3 băng", "Hạng C", "Hạng B"],
      games: [
        {
          id: "bi-1",
          title: "Giao lưu Pool 9 bi · Hạng C → B (SportMap Pool v1)",
          time: "Tối nay · 20:00–22:30",
          shortTime: "20:00",
          venue: "CLB Billiards Midtown (Quận 3)",
          sourceBadge: "Chủ kèo tự khai",
          format: "Pool 9 bi",
          level: "Pool v1 · Hạng C → B",
          hostTrust: "95% đúng hẹn · 19 buổi",
          reason: "Không gộp thang Pool với Carom hay FargoRate",
          totalSeats: 4,
          filledSeats: 2,
          feeNote: "Chia tiền giờ bàn tại quán",
          tags: ["Pool 9 bi", "Hạng C", "Hạng B"],
          selectorLabel: "CHỌN SUẤT BÀN POOL",
          slots: [
            { id: "solo", label: "1 cơ thủ", sub: "Còn 2 chỗ", disabled: false, seats: 1 },
            { id: "pair", label: "Đi cặp 2 người", sub: "Đánh đôi 2v2", disabled: false, seats: 2 }
          ]
        },
        {
          id: "bi-2",
          title: "Carom 3 băng cuối tuần · Luyện đường bi & thế chạy đạn",
          time: "Thứ 7 · 14:00–16:30",
          shortTime: "T7 14:00",
          venue: "CLB Carom Nguyễn Du",
          sourceBadge: "Sân công cộng",
          format: "Carom 3 băng",
          level: "Carom v1 · Hạng B (Avg ~0.6 tự khai)",
          hostTrust: "98% đúng hẹn · 27 buổi",
          reason: "Tách riêng phân môn Carom 3 băng",
          totalSeats: 3,
          filledSeats: 2,
          feeNote: "Chia tiền bàn theo giờ ngoài app",
          tags: ["Carom 3 băng", "Hạng B"],
          selectorLabel: "CHỌN SUẤT CAROM",
          slots: [
            { id: "solo", label: "1 cơ thủ", sub: "Còn 1 chỗ", disabled: false, seats: 1 }
          ]
        }
      ]
    },
    {
      id: "running",
      label: "Chạy bộ",
      tagline: "Điểm hẹn công cộng · Nhóm pace · No-drop",
      venueCount: 5,
      pinoHint: "Pino: Đôi giày chạy 3D tri ân style 2027 — chọn nhóm Pace của bạn!",
      quickPicks: ["5 km", "10 km", "Pace 6:00", "No-drop", "Sáng sớm"],
      games: [
        {
          id: "rn-1",
          title: "Chạy nhẹ 8 km bình minh · Có người dẫn & chốt đoàn",
          time: "Ngày mai · 05:30–06:45",
          shortTime: "Mai 05:30",
          venue: "Điểm hẹn: Công viên Sala (Thủ Đức)",
          sourceBadge: "Điểm hẹn công cộng",
          format: "Đường bằng · 8 km",
          level: "Pace 5:45–6:30 /km · No-drop",
          hostTrust: "99% đúng hẹn · 72 buổi",
          reason: "Chờ tại điểm hẹn · Không bỏ ai lại phía sau",
          totalSeats: 16,
          filledSeats: 11,
          feeNote: "Miễn phí · Tự chuẩn bị nước",
          tags: ["5 km", "10 km", "Pace 6:00", "No-drop", "Sáng sớm"],
          selectorLabel: "CHỌN NHÓM PACE THAM KHẢO",
          slots: [
            { id: "p545", label: "Nhóm 5:45/km", sub: "Nhịp đều", disabled: false, seats: 1 },
            { id: "p615", label: "Nhóm 6:15/km", sub: "Vừa chạy vừa nói", disabled: false, seats: 1 },
            { id: "p645", label: "Chốt đoàn 6:45", sub: "Chào người mới", disabled: false, seats: 1 }
          ]
        },
        {
          id: "rn-2",
          title: "Tempo 10 km ven sông · Giữ nhịp ổn định tối Thứ 6",
          time: "Tối nay · 18:30–19:45",
          shortTime: "18:30",
          venue: "Điểm hẹn: Công viên Bến Bạch Đằng",
          sourceBadge: "Điểm hẹn công cộng",
          format: "Đường bằng · 10 km",
          level: "Pace 5:00–5:30 /km · Chia nhóm",
          hostTrust: "96% đúng hẹn · 35 buổi",
          reason: "Điểm hẹn công cộng thoáng sáng",
          totalSeats: 12,
          filledSeats: 9,
          feeNote: "Miễn phí",
          tags: ["10 km"],
          selectorLabel: "CHỌN NHÓM PACE",
          slots: [
            { id: "p500", label: "Pace 5:00/km", sub: "Còn 1 suất", disabled: false, seats: 1 },
            { id: "p530", label: "Pace 5:30/km", sub: "Còn 2 suất", disabled: false, seats: 1 }
          ]
        }
      ]
    },
    {
      id: "cycling",
      label: "Đạp xe",
      tagline: "Road · Gravel · MTB · Quy tắc đi nhóm an toàn",
      venueCount: 4,
      pinoHint: "Pino: Cung đường 35 km sáng mai chạy chế độ No-drop cực thân thiện.",
      quickPicks: ["Road", "Gravel", "35 km", "No-drop", "Sáng sớm"],
      games: [
        {
          id: "cy-1",
          title: "Đạp sáng 35 km đường bằng · Không bỏ người lại",
          time: "Ngày mai · 05:15–07:30",
          shortTime: "Mai 05:15",
          venue: "Điểm hẹn: Cầu Ba Son (phía Thủ Thiêm)",
          sourceBadge: "Điểm hẹn công cộng",
          format: "Đường nhựa · 35 km",
          level: "24–28 km/h · Road / Hybrid",
          hostTrust: "98% đúng hẹn · 40 buổi",
          reason: "Bắt buộc mũ bảo hiểm & đèn hậu · Chờ nhau ở điểm nghỉ",
          totalSeats: 12,
          filledSeats: 8,
          feeNote: "Miễn phí · Tự túc cà phê sau buổi",
          tags: ["Road", "35 km", "No-drop", "Sáng sớm"],
          selectorLabel: "CHỌN NHÓM TỐC ĐỘ",
          slots: [
            { id: "s24", label: "Nhóm 24 km/h", sub: "Êm ái · No-drop", disabled: false, seats: 1 },
            { id: "s28", label: "Nhóm 28 km/h", sub: "Giữ guồng đều", disabled: false, seats: 1 }
          ]
        }
      ]
    },
    {
      id: "swimming",
      label: "Bơi",
      tagline: "Bơi bể đầy đủ luồng · Nước mở kèm hướng dẫn an toàn",
      venueCount: 6,
      pinoHint: "Pino: Bơi bể có phân làn theo pace /100m — nhớ xem hướng dẫn an toàn!",
      quickPicks: ["Bể bơi", "Bơi sải", "Bơi ếch", "1000m", "Sáng sớm"],
      games: [
        {
          id: "sw-1",
          title: "Bơi bể 1.200m sáng sớm · Tập nhịp thở bơi sải",
          time: "Ngày mai · 06:15–07:30",
          shortTime: "Mai 06:15",
          venue: "Hồ bơi Yết Kiêu (Quận 1)",
          sourceBadge: "Sân công cộng",
          format: "Bể 50m · Bơi sải",
          level: "Pace 2:10–2:40 /100m",
          hostTrust: "97% đúng hẹn · 23 buổi",
          reason: "Bơi bể hỗ trợ đầy đủ luồng tham gia · Tuân thủ quy định hồ",
          totalSeats: 6,
          filledSeats: 4,
          feeNote: "Tự mua vé vào cổng hồ bơi",
          tags: ["Bể bơi", "Bơi sải", "1000m", "Sáng sớm"],
          selectorLabel: "CHỌN LÀN BƠI",
          slots: [
            { id: "lane1", label: "Làn 2:15/100m", sub: "Bơi sải liên tục", disabled: false, seats: 1 },
            { id: "lane2", label: "Làn 2:40/100m", sub: "Sải / ếch xen kẽ", disabled: false, seats: 1 }
          ]
        }
      ]
    }
  ];

  // ------------------------------------------------------------------------
  // 3. PROCEDURAL SFX + VIETNAMESE VOICE GUIDANCE (WEB AUDIO + WEB SPEECH)
  // ------------------------------------------------------------------------
  let audioCtx = null;
  let sfxEnabled = true;

  function ensureAudioCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playMechanicalTick(accent = false) {
    if (!sfxEnabled) return;
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = accent ? "triangle" : "sine";
      osc.frequency.setValueAtTime(accent ? 680 : 1240, now);
      osc.frequency.exponentialRampToValueAtTime(accent ? 260 : 420, now + (accent ? 0.065 : 0.028));
      gain.gain.setValueAtTime(accent ? 0.075 : 0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (accent ? 0.07 : 0.03));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (accent ? 0.075 : 0.032));
    } catch {
      // Ignore Web Audio blocks gracefully
    }
  }

  function playCompanionChime(buddyId = "pino") {
    if (!sfxEnabled) return;
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes =
        buddyId === "bibi"
          ? [587.33, 880, 1174.66]
          : buddyId === "kiko"
          ? [523.25, 659.25, 987.77]
          : [440, 554.37, 659.25];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = buddyId === "kiko" ? "sine" : "triangle";
        const t = now + i * 0.065;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.055, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    } catch {}
  }

  function stopSpeaking() {
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch {}
    const wave = $("#tour-voice-wave");
    if (wave) wave.classList.remove("is-speaking");
  }

  function speakCompanion(text, buddyId = state?.companion || "pino") {
    if (!sfxEnabled || !text) return;
    playCompanionChime(buddyId);
    const wave = $("#tour-voice-wave");
    try {
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/^(Pino|Bibi|Kiko):\s*/i, "");
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = "vi-VN";
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const viVoice = voices.find((v) => /^vi/i.test(v.lang)) || voices.find((v) => /vietnam/i.test(v.name));
      if (viVoice) utter.voice = viVoice;
      if (buddyId === "bibi") {
        utter.pitch = 1.2;
        utter.rate = 1.08;
      } else if (buddyId === "kiko") {
        utter.pitch = 1.02;
        utter.rate = 0.98;
      } else {
        utter.pitch = 1.12;
        utter.rate = 1.03;
      }
      utter.onstart = () => { if (wave) wave.classList.add("is-speaking"); };
      utter.onend = () => { if (wave) wave.classList.remove("is-speaking"); };
      utter.onerror = () => { if (wave) wave.classList.remove("is-speaking"); };
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  // ------------------------------------------------------------------------
  // 4. APPLICATION STATE, 5 KIOSTORE DRAGONS & CLOUDFLARE EDGE CLIENT
  // ------------------------------------------------------------------------
  function getOrCreateClientId() {
    const key = "sportmap:v7:clientId";
    try {
      const existing = window.localStorage.getItem(key);
      if (existing) return existing;
      const fresh = (crypto?.randomUUID ? crypto.randomUUID() : `sm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      window.localStorage.setItem(key, fresh);
      return fresh;
    } catch {
      return `sm-mem-${Date.now()}`;
    }
  }

  function readSavedName() {
    try { return window.localStorage.getItem("sportmap:v7:displayName") || ""; } catch { return ""; }
  }
  function saveLocalName(name) {
    try { window.localStorage.setItem("sportmap:v7:displayName", name); } catch {}
  }

  const DRAGON_PALETTES = {
    fire:      { id: "fire",      name: "Hỏa Long",   badge: "🔥 HỎA LONG",   neon: "#ff6e35", neon2: "#ffc268", bg1: "#1f0c07", bg2: "#0a0403", card: "#1a0c08", rgb: [255, 110, 53] },
    ice:       { id: "ice",       name: "Băng Long",  badge: "❄️ BĂNG LONG",  neon: "#44d2ff", neon2: "#a5f3fc", bg1: "#081a29", bg2: "#040b12", card: "#0c1e2e", rgb: [68, 210, 255] },
    wind:      { id: "wind",      name: "Phong Long", badge: "🍃 PHONG LONG", neon: "#30eba8", neon2: "#9dfce0", bg1: "#072119", bg2: "#030e0b", card: "#0a221b", rgb: [48, 235, 168] },
    earth:     { id: "earth",     name: "Địa Long",   badge: "🏔️ ĐỊA LONG",   neon: "#f5b942", neon2: "#ffe59c", bg1: "#1f1508", bg2: "#0c0803", card: "#1f160a", rgb: [245, 185, 66] },
    lightning: { id: "lightning", name: "Lôi Long",   badge: "⚡ LÔI LONG",   neon: "#b678ff", neon2: "#e3c4ff", bg1: "#170b29", bg2: "#090412", card: "#190d2b", rgb: [182, 120, 255] },
  };
  const LEGACY_PALETTE_MAP = { emerald: "wind", forest: "wind", mint: "wind", ocean: "ice", ivory: "earth" };

  const COMPANIONS = {
    pino: {
      id: "pino",
      short: "Pino",
      full: "Trợ lý Pino · Mầm Xanh",
      greeting: "Pino: Chào bạn! Lướt ngang xoay 9 môn hoặc bấm Hướng dẫn nhé!",
      slogan: "Ra sân vận động cùng Pino ngay nhé!",
      accent: "#30eba8",
    },
    bibi: {
      id: "bibi",
      short: "Bibi",
      full: "Trợ lý Bibi · Tia Lửa",
      greeting: "Bibi: Lên đồ chiến ngay thôi! Hôm nay mình cháy hết mình môn nào?",
      slogan: "Chốt suất liền tay — Bibi giữ chỗ cho bạn!",
      accent: "#ff6e35",
    },
    kiko: {
      id: "kiko",
      short: "Kiko",
      full: "Trợ lý Kiko · Cực Quang",
      greeting: "Kiko: Mọi kèo thật đều hiển thị rõ suất trống. Chạm để xem ngay nhé!",
      slogan: "Quét QR cùng Kiko vào sân cực mượt!",
      accent: "#44d2ff",
    },
  };

  const SPORT_FX = {
    football:   { primary: "#2ee5a8", secondary: "#ffffff", kind: "football" },
    badminton:  { primary: "#30eba8", secondary: "#fbbf24", kind: "badminton" },
    pickleball: { primary: "#a3e635", secondary: "#f97316", kind: "pickleball" },
    tennis:     { primary: "#d9f99d", secondary: "#facc15", kind: "tennis" },
    basketball: { primary: "#fb923c", secondary: "#fde047", kind: "basketball" },
    billiards:  { primary: "#c084fc", secondary: "#38bdf8", kind: "billiards" },
    running:    { primary: "#fb7185", secondary: "#fde68a", kind: "running" },
    cycling:    { primary: "#f5b942", secondary: "#38bdf8", kind: "cycling" },
    swimming:   { primary: "#38bdf8", secondary: "#a5f3fc", kind: "swimming" },
  };

  function readSavedPref(key, fallback) {
    try { return window.localStorage.getItem(key) || fallback; } catch { return fallback; }
  }
  function savePref(key, val) {
    try { window.localStorage.setItem(key, val); } catch {}
  }
  function companionArtPath(id, pose = "wave") {
    if (id === "pino") return `assets/pino-${pose}.webp`;
    return `assets/${id}-wave.webp`;
  }

  const savedCompanion = readSavedPref("sportmap:mascot-companion", "pino");
  const initialCompanion = COMPANIONS[savedCompanion] ? savedCompanion : "pino";
  const rawSavedPalette = readSavedPref("sportmap:v7:palette", "fire");
  const mappedPalette = LEGACY_PALETTE_MAP[rawSavedPalette] || rawSavedPalette;
  const savedPalette = DRAGON_PALETTES[mappedPalette] ? mappedPalette : "fire";
  const savedTheme = readSavedPref("sportmap:v7:theme", "dark");
  const savedRoam = readSavedPref("sportmap:v7:roam", "on") !== "off";
  const savedCursor = readSavedPref("sportmap:v7:cursor", "on") !== "off";
  sfxEnabled = readSavedPref("sportmap:v7:voice", "on") !== "off";

  document.documentElement.dataset.palette = savedPalette;
  document.documentElement.dataset.theme = savedTheme;
  document.documentElement.dataset.mascotCompanion = initialCompanion;
  document.documentElement.dataset.customCursor = savedCursor ? "on" : "off";

  const CITY_LABELS = { hcm: "TP.HCM", hn: "Hà Nội", dn: "Đà Nẵng" };
  const initialParams = new URLSearchParams(window.location.search);
  const initialCity = CITY_LABELS[initialParams.get("city")] ? initialParams.get("city") : "hcm";

  const state = {
    mode: "stage",          // "stage" | "list" | "onboarding"
    listTab: "games",       // "games" | "intents"
    stageView: "orbit",     // "orbit" | "showcase"
    panelTab: "slots",      // "slots" | "chat"
    scenario: "ready",      // "ready" | "empty"
    palette: savedPalette,
    theme: savedTheme,
    companion: initialCompanion,
    posterBuddy: initialCompanion,
    roamEnabled: savedRoam,
    customCursor: savedCursor,
    tourActive: false,
    tourStep: 0,
    mapOpen: false,
    companionOpen: false,
    whisperTimer: null,
    poseTimer: null,
    city: initialCity,
    apiLive: false,
    clientId: getOrCreateClientId(),
    displayName: readSavedName() || "Thành viên SportMap",
    activeSportIdx: 1,      // Start on Badminton
    visualPos: 1,
    targetPos: 1,
    velocity: 0,
    activeQuickPick: null,
    activeMatchIdx: 0,
    selectedSlotId: null,
    joinedGames: new Map(), // gameId -> { slotId, slotLabel, seats, waitlist }
    intents: [
      {
        id: "demo-intent-1",
        city: "hcm",
        sportId: "badminton",
        areaLabel: "Quận 10",
        title: "Gom 4 người lập sân cầu lông tối Thứ 4",
        timeWindow: "19:30–21:30 · Thứ 4",
        levelNote: "Mức TB – TB+",
        creatorName: "Thanh Đạt",
        interestCount: 3,
        interestedByMe: false,
      },
      {
        id: "demo-intent-2",
        city: "hcm",
        sportId: "pickleball",
        areaLabel: "Thủ Đức",
        title: "Tìm nhóm đánh Social Pickleball cuối tuần",
        timeWindow: "17:00–19:00 · Thứ 7",
        levelNote: "Chào người mới · 2.5+",
        creatorName: "Ngọc Hải",
        interestCount: 4,
        interestedByMe: false,
      },
    ],
    messagesByGame: new Map(),
    onboardingPicks: new Set(["badminton", "running"]),
    dragging: false,
    tiltX: 0,
    tiltY: 0,
    rafId: null,
    lastDetent: 1,
    pendingDeepLinkGameId: initialParams.get("game") || null,
  };

  async function apiRequest(path, options = {}) {
    if (window.location.protocol === "file:") {
      throw new Error("OFFLINE_FILE_MODE");
    }
    const res = await fetch(path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch {}
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function applyServerGame(game) {
    const sport = SPORTS.find((s) => s.id === game.sportId);
    if (!sport) return;
    const idx = sport.games.findIndex((g) => g.id === game.id);
    if (idx >= 0) sport.games[idx] = game;
    else sport.games.unshift(game);
  }

  async function hydrateFromEdge(city = state.city) {
    const dot = $("#live-status-dot");
    const statusText = $("#live-status-text");
    try {
      const data = await apiRequest(
        `/api/v7/bootstrap?city=${encodeURIComponent(city)}&clientId=${encodeURIComponent(state.clientId)}`
      );
      state.apiLive = true;
      state.city = data.city || city;
      if ($("#ctrl-city")) $("#ctrl-city").value = state.city;
      if (dot) dot.classList.add("is-live");
      if (statusText) {
        statusText.textContent = `Cloudflare Edge Live · ${data.cityLabel} (${data.stats.totalGames} kèo thật)`;
      }

      // Replace city games cleanly per sport
      const grouped = new Map(SPORTS.map((s) => [s.id, []]));
      for (const g of data.games || []) {
        if (grouped.has(g.sportId)) grouped.get(g.sportId).push(g);
      }
      for (const s of SPORTS) {
        s.games = grouped.get(s.id) || [];
      }

      // Sync user participations from Durable Object SQLite
      state.joinedGames.clear();
      for (const p of data.myParticipations || []) {
        state.joinedGames.set(p.gameId, {
          slotId: p.slotId,
          slotLabel: p.slotLabel,
          seats: p.seats,
          waitlist: !!p.waitlist,
        });
      }

      state.intents = data.intents || [];
      if (data.profile) {
        state.displayName = data.profile.displayName || state.displayName;
        saveLocalName(state.displayName);
        if (Array.isArray(data.profile.sports) && data.profile.sports.length > 0) {
          state.onboardingPicks = new Set(data.profile.sports);
        }
      }
      if ($("#onboarding-name")) $("#onboarding-name").value = state.displayName;

      // Deep link support (?sport=...&game=...)
      const requestedSport = initialParams.get("sport");
      if (state.pendingDeepLinkGameId) {
        const targetId = state.pendingDeepLinkGameId;
        state.pendingDeepLinkGameId = null;
        for (let sIdx = 0; sIdx < SPORTS.length; sIdx++) {
          const mIdx = SPORTS[sIdx].games.findIndex((g) => g.id === targetId);
          if (mIdx >= 0) {
            selectSport(sIdx, false);
            openShowcase(mIdx);
            return;
          }
        }
      } else if (requestedSport) {
        const sIdx = SPORTS.findIndex((s) => s.id === requestedSport);
        if (sIdx >= 0) selectSport(sIdx, false);
      }

      renderOrbitHUD();
      renderBelowStageList();
      renderIntents();
      if (state.stageView === "showcase") renderShowcase();
      if (state.mode === "onboarding") renderOnboarding();
    } catch {
      state.apiLive = false;
      if (dot) dot.classList.remove("is-live");
      if (statusText) statusText.textContent = "Chế độ tĩnh offline (GitHub Pages / Local)";
      renderIntents();
    }
  }

  // DOM Cache
  const $ = (sel) => document.querySelector(sel);
  const arenaStage = $("#arena-stage");
  const orbitTrack = $("#orbit-track");
  const orbitViewport = $("#orbit-viewport");
  const vernierDial = $("#vernier-dial");
  const vernierTicks = $("#vernier-ticks");
  const toastRegion = $("#toast-region");

  // ------------------------------------------------------------------------
  // 5. INITIAL BUILD OF ORBIT ITEMS & VERNIER TICKS
  // ------------------------------------------------------------------------
  const orbitButtons = [];

  function buildOrbitDOM() {
    orbitTrack.innerHTML = "";
    SPORTS.forEach((sport, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "orbit-item";
      btn.dataset.idx = String(idx);
      btn.setAttribute("aria-label", `${sport.label} — chạm để chọn hoặc mở kèo`);
      btn.innerHTML = `
        <div class="artifact-stage-box">
          <div class="artifact-float">${renderArtifact(sport.id)}</div>
          <div class="artifact-shadow"></div>
        </div>
        <span class="orbit-item-label">${sport.label}</span>
      `;
      btn.addEventListener("click", () => {
        if (idx === state.activeSportIdx || Math.abs(state.targetPos - idx) < 0.35) {
          openShowcase(0);
        } else {
          selectSport(idx, true);
        }
      });
      orbitTrack.appendChild(btn);
      orbitButtons.push(btn);
    });

    // Build symmetrical vernier ticks with 18 lead-in and 18 lead-out ticks so the dial stays evenly filled wall-to-wall at every sport index
    vernierTicks.innerHTML = "";
    const LEAD_TICKS = 18;
    const TOTAL_TICKS = LEAD_TICKS + (SPORTS.length - 1) * 6 + 1 + LEAD_TICKS;
    for (let i = 0; i < TOTAL_TICKS; i++) {
      const rel = i - LEAD_TICKS;
      const isMajor = rel >= 0 && rel <= (SPORTS.length - 1) * 6 && rel % 6 === 0;
      const tick = document.createElement("span");
      tick.className = isMajor ? "v-tick is-major" : "v-tick";
      vernierTicks.appendChild(tick);
    }
  }

  // ------------------------------------------------------------------------
  // 6. SPRING PHYSICS & 3D DIAGONAL PERSPECTIVE ARC LAYOUT
  // ------------------------------------------------------------------------
  function clampPos(v) {
    return Math.max(0, Math.min(SPORTS.length - 1, v));
  }

  function layoutOrbit(pos) {
    const isMobileFrame =
      document.documentElement.dataset.preview === "mobile" || window.innerWidth <= 960;
    const xStep = isMobileFrame ? 132 : 230;
    const ySlope = isMobileFrame ? -24 : -42; // Diagonal rising studio arc (like @fbxdigital!)
    const arcDrop = isMobileFrame ? 16 : 24;

    orbitButtons.forEach((btn, idx) => {
      const d = idx - pos;
      const absD = Math.abs(d);
      const isCenter = absD < 0.35;

      // Diagonal curved perspective trajectory
      const tx = d * xStep;
      const ty = d * ySlope + absD * absD * arcDrop;
      const scale = Math.max(0.38, 1.08 - absD * 0.28);
      const rotZ = d * -7.5;
      const opacity = absD > 2.6 ? 0 : Math.max(0, 1 - absD * 0.36);

      const tiltTransform = isCenter
        ? ` perspective(1000px) rotateX(${(state.tiltY * -8).toFixed(1)}deg) rotateY(${(state.tiltX * 10).toFixed(1)}deg)`
        : "";

      btn.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0px) scale(${scale.toFixed(3)}) rotate(${rotZ.toFixed(1)}deg)${tiltTransform}`;
      btn.style.opacity = opacity.toFixed(3);
      btn.style.zIndex = String(isCenter ? 40 : Math.round(24 - absD * 5));
      btn.style.pointerEvents = absD > 2.2 ? "none" : "auto";
      btn.classList.toggle("is-center", isCenter);
      btn.setAttribute("aria-current", isCenter ? "true" : "false");
    });

    // Slide the Vernier tick ruler proportionally (centered directly on active major tick with lead-in padding)
    const tickSpacing = 8.6; // ~1.6px avg tick + 7px gap
    const leadOffset = 18 * tickSpacing;
    const majorStride = 6 * tickSpacing;
    const rulerOffset = -(leadOffset + pos * majorStride);
    vernierTicks.style.transform = `translate3d(${rulerOffset.toFixed(1)}px, 0, 0)`;
  }

  // ------------------------------------------------------------------------
  // 6B. 3-COMPANION SYSTEM (PINO · BIBI · KIKO)
  // ------------------------------------------------------------------------
  function setCompanion(id, announce = true) {
    if (!COMPANIONS[id]) return;
    state.companion = id;
    state.posterBuddy = id;
    document.documentElement.dataset.mascotCompanion = id;
    savePref("sportmap:mascot-companion", id);

    const meta = COMPANIONS[id];
    const fabImg = $("#companion-fab-img");
    if (fabImg) {
      fabImg.src = companionArtPath(id, state.companionOpen ? "think" : "wave");
      fabImg.alt = meta.full;
    }
    if ($("#companion-fab-name")) $("#companion-fab-name").textContent = meta.short;
    if ($("#cp-active-name")) $("#cp-active-name").textContent = meta.full;

    document.querySelectorAll("[data-companion]").forEach((btn) => {
      const active = btn.dataset.companion === id;
      btn.classList.toggle("is-active", active);
      if (btn.hasAttribute("aria-pressed")) btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-poster-buddy]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.posterBuddy === id);
    });
    document.querySelectorAll(".roam-buddy").forEach((el) => {
      el.classList.toggle("is-active-leader", el.dataset.buddyId === id);
    });

    if (typeof resetAmbientParticles === "function") resetAmbientParticles();

    if (announce) {
      playCompanionChime(id);
      cueCompanion("wave", meta.greeting);
      if (typeof speakCompanion === "function") speakCompanion(meta.greeting, id);
      if (typeof spawnSportBurst === "function") {
        const fab = $("#companion-fab");
        const rect = fab ? fab.getBoundingClientRect() : null;
        if (rect) spawnSportBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, getActiveSport().id);
      }
    }
  }

  function cueCompanion(pose = "wave", text = "") {
    const fab = $("#companion-fab");
    const fabImg = $("#companion-fab-img");
    const whisper = $("#companion-whisper");
    const speech = $("#pino-speech");
    if (fabImg) fabImg.src = companionArtPath(state.companion, state.companionOpen ? "think" : pose);
    if (fab) {
      fab.classList.remove("is-bouncing");
      void fab.offsetWidth;
      fab.classList.add("is-bouncing");
    }
    clearTimeout(state.poseTimer);
    if (pose !== "wave" && !state.companionOpen) {
      state.poseTimer = setTimeout(() => {
        if (fabImg && !state.companionOpen) fabImg.src = companionArtPath(state.companion, "wave");
      }, 2200);
    }
    if (text && speech && whisper) {
      const label = COMPANIONS[state.companion]?.short || "Pino";
      speech.textContent = text.replace(/^Pino:/, `${label}:`);
      whisper.classList.remove("is-faded");
      clearTimeout(state.whisperTimer);
      state.whisperTimer = setTimeout(() => whisper.classList.add("is-faded"), 3800);
    }
  }

  function setCompanionPopover(open) {
    state.companionOpen = open;
    const pop = $("#companion-popover");
    const fab = $("#companion-fab");
    if (pop) pop.hidden = !open;
    if (fab) fab.setAttribute("aria-expanded", String(open));
    const fabImg = $("#companion-fab-img");
    if (fabImg) fabImg.src = companionArtPath(state.companion, open ? "think" : "wave");
    if (open && $("#companion-whisper")) $("#companion-whisper").classList.add("is-faded");
  }

  function tickLoop() {
    const reduced = document.documentElement.dataset.motion === "reduced";
    const diff = state.targetPos - state.visualPos;

    if (reduced) {
      state.visualPos = state.targetPos;
      state.velocity = 0;
      layoutOrbit(state.visualPos);
      state.rafId = null;
      return;
    }

    // Critically-damped smooth spring (silky 60fps feel without harsh wobble)
    const stiffness = state.dragging ? 0.28 : 0.14;
    const damping = state.dragging ? 0.62 : 0.74;
    state.velocity = (state.velocity + diff * stiffness) * damping;
    state.visualPos += state.velocity;

    if (!state.dragging && Math.abs(diff) < 0.002 && Math.abs(state.velocity) < 0.002) {
      state.visualPos = state.targetPos;
      state.velocity = 0;
      layoutOrbit(state.visualPos);
      state.rafId = null;
      return;
    }

    const nearest = Math.round(state.visualPos);
    if (nearest !== state.lastDetent && nearest >= 0 && nearest < SPORTS.length) {
      state.lastDetent = nearest;
      playMechanicalTick(false);
    }

    layoutOrbit(state.visualPos);
    state.rafId = requestAnimationFrame(tickLoop);
  }

  function ensureLoop() {
    if (!state.rafId) state.rafId = requestAnimationFrame(tickLoop);
  }

  // ------------------------------------------------------------------------
  // 7. DATA FILTERING & RENDERERS
  // ------------------------------------------------------------------------
  function getActiveSport() {
    return SPORTS[state.activeSportIdx];
  }

  function getFilteredGames(sport = getActiveSport()) {
    if (state.scenario === "empty") return [];
    if (!state.activeQuickPick) return sport.games;
    const matched = sport.games.filter((g) => g.tags.includes(state.activeQuickPick));
    return matched;
  }

  function selectSport(idx, playSound = false) {
    const clamped = Math.max(0, Math.min(SPORTS.length - 1, idx));
    const changed = clamped !== state.activeSportIdx;
    state.activeSportIdx = clamped;
    state.targetPos = clamped;
    const activeSport = SPORTS[clamped];
    if (activeSport) {
      document.documentElement.dataset.sport = activeSport.id;
    }
    if (changed) {
      state.activeQuickPick = null;
      state.activeMatchIdx = 0;
      state.selectedSlotId = null;
      if (playSound) playMechanicalTick(false);
    }
    ensureLoop();
    renderOrbitHUD();
    renderBelowStageList();
    if (state.stageView === "showcase") renderShowcase();
  }

  function renderOrbitHUD() {
    const sport = getActiveSport();
    const games = getFilteredGames(sport);
    const num = String(state.activeSportIdx + 1).padStart(2, "0");
    const total = String(SPORTS.length).padStart(2, "0");

    $("#hud-sport-index").textContent = `${num} / ${total}`;
    $("#hud-sport-tagline").textContent = sport.tagline;
    $("#hud-sport-title").textContent = sport.label.toUpperCase();
    $("#dial-sport-name").textContent = sport.label;

    if (state.scenario === "empty") {
      $("#hud-sport-meta").textContent = `0 kèo mở quanh ${CITY_LABELS[state.city]} · ${sport.venueCount} sân công cộng`;
      $("#hud-cta-text").textContent = "Tạo lời rủ gom người";
    } else if (games.length === 0) {
      $("#hud-sport-meta").textContent = `0 kèo khớp lọc "${state.activeQuickPick}" · Thử bỏ lọc nhanh`;
      $("#hud-cta-text").textContent = "Xem toàn bộ kèo môn này";
    } else {
      const openTotal = games.reduce((sum, g) => sum + Math.max(0, g.totalSeats - g.filledSeats), 0);
      $("#hud-sport-meta").textContent = state.activeQuickPick
        ? `${games.length} kèo khớp "${state.activeQuickPick}" (${openTotal} suất trống)`
        : `${games.length} kèo đang mở (${openTotal} suất trống) · ${sport.venueCount} sân công cộng`;
      $("#hud-cta-text").textContent = state.activeQuickPick
        ? `Mở ${games.length} kèo "${state.activeQuickPick}"`
        : "Mở tủ trưng bày kèo";
    }

    const clearBtn = $("#btn-clear-quickpick");
    if (clearBtn) clearBtn.hidden = !state.activeQuickPick;

    // Update Vernier ARIA
    vernierDial.setAttribute("aria-valuenow", String(state.activeSportIdx + 1));
    vernierDial.setAttribute("aria-valuetext", sport.label);

    // Quick-Picks (homage to bottom-right size selector)
    $("#quickpick-label").textContent = `Lọc nhanh · ${sport.label}`;
    const qpRow = $("#quickpick-row");
    qpRow.innerHTML = "";
    sport.quickPicks.forEach((chip) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qp-pill" + (state.activeQuickPick === chip ? " is-active" : "");
      btn.textContent = chip;
      btn.setAttribute("aria-pressed", state.activeQuickPick === chip ? "true" : "false");
      btn.addEventListener("click", () => {
        state.activeQuickPick = state.activeQuickPick === chip ? null : chip;
        state.activeMatchIdx = 0;
        state.selectedSlotId = null;
        playMechanicalTick(false);
        renderOrbitHUD();
        renderBelowStageList();
        const count = getFilteredGames(sport).length;
        if (state.activeQuickPick && count > 0) {
          cueCompanion("radar", `Pino: Tìm thấy ${count} kèo khớp "${state.activeQuickPick}"!`);
        }
      });
      qpRow.appendChild(btn);
    });
    renderListSportPills();
  }

  function renderListSportPills() {
    const row = $("#list-sport-pills");
    if (!row) return;
    row.innerHTML = "";
    SPORTS.forEach((s, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qp-pill" + (idx === state.activeSportIdx ? " is-active" : "");
      btn.textContent = s.label;
      btn.addEventListener("click", () => selectSport(idx, true));
      row.appendChild(btn);
    });
  }

  function setListTab(tab) {
    state.listTab = tab === "intents" ? "intents" : "games";
    const isIntents = state.listTab === "intents";
    $("#list-games-panel").hidden = isIntents;
    $("#list-intents-panel").hidden = !isIntents;
    $("#subtab-games").classList.toggle("is-active", !isIntents);
    $("#subtab-games").setAttribute("aria-selected", String(!isIntents));
    $("#subtab-intents").classList.toggle("is-active", isIntents);
    $("#subtab-intents").setAttribute("aria-selected", String(isIntents));
  }

  function renderBelowStageList() {
    const sport = getActiveSport();
    const games = getFilteredGames(sport);
    const grid = $("#game-grid");
    if ($("#list-games-count")) $("#list-games-count").textContent = String(games.length);
    if ($("#list-intents-count")) $("#list-intents-count").textContent = String((state.intents || []).length);

    const cityLabel = CITY_LABELS[state.city] || "TP.HCM";
    $("#results-heading").textContent = state.activeQuickPick
      ? `Kèo ${sport.label} · Lọc "${state.activeQuickPick}"`
      : `Kèo ${sport.label} quanh ${cityLabel}`;

    const querySuffix = state.activeQuickPick
      ? `/?city=${state.city}&sport=${sport.id}&q=${encodeURIComponent(state.activeQuickPick)}`
      : `/?city=${state.city}&sport=${sport.id}`;
    $("#live-url-preview").textContent = querySuffix;

    grid.innerHTML = "";
    grid.dataset.cols = games.length === 1 ? "1" : games.length === 2 || games.length === 4 ? "2" : "3";
    if (games.length === 0) {
      const emptyCard = document.createElement("div");
      emptyCard.className = "game-card";
      emptyCard.style.gridColumn = "1 / -1";
      emptyCard.innerHTML = `
        <div>
          <span class="meta-badge is-neutral">Trạng thái trống trung thực</span>
          <h3>Chưa có kèo ${sport.label} khớp điều kiện hiện tại</h3>
          <p>SportMap không tạo kèo ảo. Bạn có thể bỏ lọc nhanh hoặc đăng lời rủ gom người ngay.</p>
        </div>
        <div class="game-card-foot">
          <button type="button" class="cta-pill-dark" id="inline-reset-filter">Xem tất cả kèo ${sport.label}</button>
        </div>
      `;
      grid.appendChild(emptyCard);
      const resetBtn = emptyCard.querySelector("#inline-reset-filter");
      resetBtn?.addEventListener("click", () => {
        state.activeQuickPick = null;
        state.scenario = "ready";
        renderOrbitHUD();
        renderBelowStageList();
      });
      return;
    }

    games.forEach((g, idx) => {
      const joined = state.joinedGames.get(g.id);
      const localExtra = !state.apiLive && joined && !joined.waitlist ? joined.seats : 0;
      const openSeats = Math.max(0, g.totalSeats - g.filledSeats - localExtra);
      const card = document.createElement("article");
      card.className = "game-card";
      card.dataset.sportId = sport.id;
      card.innerHTML = `
        <span class="card-sport-watermark" aria-hidden="true">${renderArtifact(sport.id)}</span>
        <div class="game-card-body">
          <div class="game-card-top">
            <span class="meta-badge">${g.format}</span>
            <span class="meta-badge is-neutral">${g.sourceBadge}</span>
          </div>
          <h3>${g.title}</h3>
          <p class="game-card-meta-line">${g.time} · ${g.venue}</p>
          <p class="game-card-level">${g.level}</p>
        </div>
        <div class="game-card-foot">
          <span class="seats-pill">${joined ? (joined.waitlist ? "Đã vào hàng chờ" : "✓ Bạn đã gửi yêu cầu") : openSeats > 0 ? `Còn ${openSeats}/${g.totalSeats} suất` : "Đã đầy · Có hàng chờ"}</span>
          <button type="button" class="hud-ghost-pill" data-open-match="${idx}">Mở tủ 3D →</button>
        </div>
      `;
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      });
      card.addEventListener("click", (e) => {
        triggerCardSportEffect(card, e, sport.id);
        if (e.target.closest("[data-open-match]")) {
          setTimeout(() => {
            if (state.mode !== "stage") setAppMode("stage");
            openShowcase(idx);
          }, 160);
        }
      });
      grid.appendChild(card);
    });
  }

  // ------------------------------------------------------------------------
  // 8. MORPH TRANSITION -> STUDIO MATCH CONFIGURATOR
  // ------------------------------------------------------------------------
  function openShowcase(matchIdx = 0) {
    const games = getFilteredGames();
    if (games.length === 0 && state.activeQuickPick) {
      state.activeQuickPick = null;
    }
    state.stageView = "showcase";
    state.activeMatchIdx = Math.max(0, Math.min(Math.max(0, getFilteredGames().length - 1), matchIdx));
    state.selectedSlotId = null;
    arenaStage.dataset.view = "showcase";
    $("#showcase-layer").setAttribute("aria-hidden", "false");
    playMechanicalTick(true);
    renderShowcase();
  }

  function closeShowcase() {
    state.stageView = "orbit";
    arenaStage.dataset.view = "orbit";
    $("#showcase-layer").setAttribute("aria-hidden", "true");
    playMechanicalTick(false);
    renderOrbitHUD();
  }

  function renderShowcase() {
    const sport = getActiveSport();
    const games = getFilteredGames(sport);
    const gridEl = $("#showcase-grid");
    const emptyEl = $("#showcase-empty");
    const dockEl = $("#showcase-dock");

    if (games.length === 0) {
      gridEl.hidden = true;
      dockEl.hidden = true;
      emptyEl.hidden = false;
      $("#empty-artifact").innerHTML = renderArtifact(sport.id);
      $("#empty-title").textContent = `Chưa có kèo ${sport.label} quanh khu vực chọn`;
      return;
    }

    gridEl.hidden = false;
    dockEl.hidden = false;
    emptyEl.hidden = true;

    const match = games[state.activeMatchIdx] || games[0];
    const joined = state.joinedGames.get(match.id);
    const localExtra = !state.apiLive && joined && !joined.waitlist ? joined.seats : 0;
    const filledNow = Math.min(match.totalSeats, match.filledSeats + localExtra);
    const openNow = Math.max(0, match.totalSeats - filledNow);

    // Sync right-panel tab & chat badge
    const cachedMsgs = state.messagesByGame.get(match.id);
    const msgCount = cachedMsgs ? cachedMsgs.length : (match.messageCount || 0);
    $("#chat-count-badge").textContent = String(msgCount);
    setPanelTab(state.panelTab, false);
    if (state.panelTab === "chat") loadMatchMessages(match.id);

    // Left Visual Diorama + Seat Ring
    $("#diorama-artifact").innerHTML = renderArtifact(sport.id);
    $("#seat-ring-title").textContent = `Sơ đồ suất thật · ${match.format}`;
    $("#seat-ring-ratio").textContent = `${filledNow} / ${match.totalSeats} suất`;

    const tokensWrap = $("#seat-tokens");
    tokensWrap.innerHTML = "";
    const maxRenderDots = Math.min(match.totalSeats, 16);
    const userSeatsShown = joined && !joined.waitlist ? joined.seats : 0;
    const othersFilled = Math.max(0, filledNow - userSeatsShown);
    for (let i = 0; i < maxRenderDots; i++) {
      const dot = document.createElement("span");
      if (userSeatsShown > 0 && i >= othersFilled && i < filledNow) {
        dot.className = "seat-dot is-you";
        dot.textContent = "★";
        dot.title = "Suất của bạn";
      } else if (i < filledNow) {
        dot.className = "seat-dot is-filled";
        dot.textContent = "✓";
        dot.title = "Suất đã xác nhận";
      } else {
        dot.className = "seat-dot is-open";
        dot.textContent = "+";
        dot.title = "Suất đang mở";
      }
      tokensWrap.appendChild(dot);
    }
    $("#seat-ring-note").textContent = joined
      ? joined.waitlist
        ? `Bạn đang ở hàng chờ (${joined.slotLabel}) · Hệ thống tự đôn lượt khi có người rút.`
        : state.apiLive
        ? `✓ Đã chốt bền vững trên Cloudflare SQLite (${joined.slotLabel} · rev #${match.revision || 1}).`
        : `Đã giữ tạm mô phỏng (${joined.slotLabel}).`
      : openNow > 0
      ? `Còn ${openNow} suất trống thực tế${match.waitlistCount ? ` · ${match.waitlistCount} hàng chờ` : ""} · Khóa giao dịch nguyên tử.`
      : `Kèo đã đủ suất${match.waitlistCount ? ` (${match.waitlistCount} đang chờ)` : ""} · Mở hàng chờ tự động mời lượt.`;

    // Right Configurator Panel
    $("#showcase-badges").innerHTML = `
      <span class="meta-badge">${sport.label}</span>
      <span class="meta-badge is-neutral">${match.format}</span>
      <span class="meta-badge is-neutral">${match.sourceBadge}</span>
    `;
    $("#showcase-title").textContent = match.title;
    $("#showcase-submeta").textContent = `${match.time} · ${match.venue}`;
    $("#showcase-reason").textContent = `✦ ${match.reason}`;

    $("#showcase-facts").innerHTML = `
      <div class="fact-box"><span>Trình độ / Thông số</span><strong>${match.level}</strong></div>
      <div class="fact-box"><span>Độ tin cậy chủ kèo</span><strong>${match.hostTrust}</strong></div>
      <div class="fact-box"><span>Chi phí ngoài app</span><strong>${match.feeNote}</strong></div>
    `;

    // Minimalist Slot Grid (homage to SHOE SIZE 40-45 grid)
    $("#slot-selector-label").textContent = match.selectorLabel;
    const slotGrid = $("#slot-grid");
    slotGrid.innerHTML = "";
    match.slots.forEach((slot) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "slot-cell" + (state.selectedSlotId === slot.id ? " is-selected" : "");
      btn.disabled = slot.disabled || !!joined;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", state.selectedSlotId === slot.id ? "true" : "false");
      btn.innerHTML = `<strong>${slot.label}</strong><small>${slot.sub}</small>`;
      btn.addEventListener("click", () => {
        state.selectedSlotId = slot.id;
        playMechanicalTick(false);
        renderShowcase();
      });
      slotGrid.appendChild(btn);
    });

    // Primary CTA Button
    const joinBtn = $("#btn-join-match");
    if (joined) {
      joinBtn.disabled = false;
      joinBtn.classList.add("is-confirmed");
      joinBtn.textContent = joined.waitlist
        ? `✓ Đã vào hàng chờ (${joined.slotLabel}) · Bấm để rút`
        : `✓ Đã gửi yêu cầu (${joined.slotLabel}) · Bấm để rút`;
    } else {
      joinBtn.classList.remove("is-confirmed");
      const chosen = match.slots.find((s) => s.id === state.selectedSlotId);
      if (!chosen) {
        joinBtn.disabled = true;
        joinBtn.textContent = "Chọn suất hoặc vai trò phía trên";
      } else {
        joinBtn.disabled = false;
        joinBtn.textContent = chosen.waitlist
          ? `Vào danh sách chờ · ${chosen.label}`
          : `Xin tham gia kèo · ${chosen.label}`;
      }
    }

    // Bottom Dock: 5-Thumbnail Strip + Counter
    const strip = $("#thumb-strip");
    strip.innerHTML = "";
    games.slice(0, 5).forEach((g, idx) => {
      const gJoined = state.joinedGames.get(g.id);
      const localExtra = !state.apiLive && gJoined && !gJoined.waitlist ? gJoined.seats : 0;
      const openCount = Math.max(0, g.totalSeats - g.filledSeats - localExtra);
      const t = document.createElement("button");
      t.type = "button";
      t.className = "match-thumb" + (idx === state.activeMatchIdx ? " is-active" : "");
      t.setAttribute("role", "tab");
      t.setAttribute("aria-selected", idx === state.activeMatchIdx ? "true" : "false");
      t.innerHTML = `
        <span class="thumb-mini-art">${renderArtifact(sport.id)}</span>
        <span class="thumb-info">
          <strong>${g.shortTime}</strong>
          <span>${gJoined ? (gJoined.waitlist ? "Hàng chờ ★" : "Đã gửi ✓") : openCount > 0 ? `Còn ${openCount} chỗ` : "Hàng chờ"}</span>
        </span>
      `;
      t.addEventListener("click", () => {
        state.activeMatchIdx = idx;
        state.selectedSlotId = null;
        playMechanicalTick(false);
        renderShowcase();
      });
      strip.appendChild(t);
    });

    $("#dock-counter").textContent = `${String(state.activeMatchIdx + 1).padStart(2, "0")} / ${String(games.length).padStart(2, "0")}`;
  }

  // ------------------------------------------------------------------------
  // 9. ONBOARDING 3D "XẾP TÚI RA SÂN (1–5 MÔN)"
  // ------------------------------------------------------------------------
  function renderOnboarding() {
    const grid = $("#locker-grid");
    const slotsEl = $("#locker-slots");
    grid.innerHTML = "";

    SPORTS.forEach((sport) => {
      const picked = state.onboardingPicks.has(sport.id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "locker-card" + (picked ? " is-picked" : "");
      card.setAttribute("aria-pressed", picked ? "true" : "false");
      card.innerHTML = `
        <span class="locker-art">${renderArtifact(sport.id)}</span>
        <span class="locker-meta">
          <strong>${sport.label}</strong>
          <span>${sport.tagline}</span>
        </span>
        <span class="locker-check" aria-hidden="true">${picked ? "✓" : "+"}</span>
      `;
      card.addEventListener("click", () => {
        if (picked) {
          if (state.onboardingPicks.size <= 1) {
            showToast("Cần chọn tối thiểu 1 môn theo hợp đồng hồ sơ V6.");
            return;
          }
          state.onboardingPicks.delete(sport.id);
        } else {
          if (state.onboardingPicks.size >= 5) {
            showToast("Túi đồ tối đa 5 môn (khớp giới hạn 1–5 môn hiện hành).");
            return;
          }
          state.onboardingPicks.add(sport.id);
        }
        playMechanicalTick(true);
        renderOnboarding();
      });
      grid.appendChild(card);
    });

    $("#locker-count").textContent = String(state.onboardingPicks.size);
    slotsEl.innerHTML = "";
    const pickedArr = [...state.onboardingPicks];
    for (let i = 0; i < 5; i++) {
      const slot = document.createElement("div");
      const sportId = pickedArr[i];
      slot.className = "locker-slot" + (sportId ? " is-filled" : "");
      slot.innerHTML = sportId ? renderArtifact(sportId) : `<span style="color:var(--sm-muted);font-size:12px">${i + 1}</span>`;
      slotsEl.appendChild(slot);
    }
  }

  // ------------------------------------------------------------------------
  // 9B. LIVE MATCH CHAT & COMMUNITY INTENTS (CLOUDFLARE EDGE SQLITE)
  // ------------------------------------------------------------------------
  function setPanelTab(tab, loadIfChat = true) {
    state.panelTab = tab === "chat" ? "chat" : "slots";
    const isChat = state.panelTab === "chat";
    $("#panel-slots-body").hidden = isChat;
    $("#panel-chat-body").hidden = !isChat;
    $("#tab-slots").classList.toggle("is-active", !isChat);
    $("#tab-slots").setAttribute("aria-selected", String(!isChat));
    $("#tab-chat").classList.toggle("is-active", isChat);
    $("#tab-chat").setAttribute("aria-selected", String(isChat));
    if (isChat && loadIfChat) {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (match) loadMatchMessages(match.id);
    }
  }

  function renderChatList(gameId) {
    const list = $("#chat-list");
    const msgs = state.messagesByGame.get(gameId) || [];
    $("#chat-count-badge").textContent = String(msgs.length);
    list.innerHTML = "";
    if (msgs.length === 0) {
      list.innerHTML = `<p class="chat-empty">Chưa có tin nhắn nào cho kèo này. Hãy gửi lời chào hoặc hỏi về sân/cầu!</p>`;
      return;
    }
    msgs.forEach((m) => {
      const div = document.createElement("div");
      div.className = "chat-msg";
      const timeLabel = m.createdAt ? new Date(m.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "Vừa xong";
      const head = document.createElement("div");
      head.className = "chat-msg-head";
      const strong = document.createElement("strong");
      strong.textContent = m.senderName || "Thành viên";
      const timeSpan = document.createElement("span");
      timeSpan.textContent = timeLabel;
      head.append(strong, timeSpan);
      const p = document.createElement("p");
      p.textContent = m.body;
      div.append(head, p);
      list.appendChild(div);
    });
    list.scrollTop = list.scrollHeight;
  }

  async function loadMatchMessages(gameId) {
    if (!state.apiLive) {
      if (!state.messagesByGame.has(gameId)) {
        state.messagesByGame.set(gameId, [
          {
            id: "local-1",
            senderName: "Chủ kèo",
            body: "Mọi người đến sớm 10 phút khởi động nhé!",
            createdAt: new Date().toISOString(),
          },
        ]);
      }
      renderChatList(gameId);
      return;
    }
    try {
      const data = await apiRequest(`/api/v7/games/${encodeURIComponent(gameId)}/messages?city=${encodeURIComponent(state.city)}`);
      state.messagesByGame.set(gameId, data.messages || []);
      renderChatList(gameId);
    } catch {
      renderChatList(gameId);
    }
  }

  function renderIntents() {
    const grid = $("#intent-grid");
    if (!grid) return;
    grid.innerHTML = "";
    const items = state.intents || [];
    if (items.length === 0) {
      grid.innerHTML = `<div class="intent-card"><p>Chưa có lời rủ nào ở khu vực này. Bấm "+ Tạo lời rủ" để khởi xướng!</p></div>`;
      return;
    }
    items.slice(0, 6).forEach((item) => {
      const sport = SPORTS.find((s) => s.id === item.sportId);
      const card = document.createElement("article");
      card.className = "intent-card";
      const wm = document.createElement("span");
      wm.className = "card-sport-watermark";
      wm.setAttribute("aria-hidden", "true");
      wm.innerHTML = renderArtifact(sport ? sport.id : "badminton");

      const top = document.createElement("div");
      top.className = "game-card-body";
      top.innerHTML = `<div class="game-card-top"><span class="meta-badge">${sport ? sport.label : item.sportId}</span><span class="meta-badge is-neutral">${item.areaLabel}</span></div>`;
      const h3 = document.createElement("h3");
      h3.textContent = item.title;
      const meta = document.createElement("p");
      meta.className = "game-card-meta-line";
      meta.textContent = `${item.timeWindow} · ${item.levelNote} · bởi ${item.creatorName}`;
      top.append(h3, meta);

      const foot = document.createElement("div");
      foot.className = "intent-foot";
      const countSpan = document.createElement("span");
      countSpan.className = "seats-pill";
      countSpan.textContent = `${item.interestCount} người quan tâm`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "interest-btn" + (item.interestedByMe ? " is-active" : "");
      btn.textContent = item.interestedByMe ? "✓ Đã quan tâm" : "+1 Quan tâm";
      btn.addEventListener("click", async (e) => {
        triggerCardSportEffect(card, e, sport ? sport.id : getActiveSport().id);
        if (state.apiLive) {
          try {
            const res = await apiRequest(`/api/v7/intents/${encodeURIComponent(item.id)}/interest`, {
              method: "POST",
              body: JSON.stringify({ city: state.city, clientId: state.clientId }),
            });
            item.interestCount = res.interestCount;
            item.interestedByMe = res.interestedByMe;
          } catch (err) {
            showToast(err.message);
            return;
          }
        } else {
          item.interestedByMe = !item.interestedByMe;
          item.interestCount = Math.max(1, item.interestCount + (item.interestedByMe ? 1 : -1));
        }
        playMechanicalTick(false);
        renderIntents();
      });
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      });
      card.addEventListener("click", (e) => {
        if (!e.target.closest("button")) triggerCardSportEffect(card, e, sport ? sport.id : getActiveSport().id);
      });
      foot.append(countSpan, btn);
      card.append(wm, top, foot);
      grid.appendChild(card);
    });
  }

  // ------------------------------------------------------------------------
  // 10. PURE-JS GENUINE ISO/IEC 18004 QR CODE ENCODER (BYTE MODE, ECC-M)
  //     Produces 100% camera-scannable QR codes (Versions 3–7, up to 122B)
  // ------------------------------------------------------------------------
  const QR_GF_EXP = new Uint8Array(512);
  const QR_GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      QR_GF_EXP[i] = x;
      QR_GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
  })();

  function qrRsPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = QR_GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        if (poly[j] !== 0) {
          next[j + 1] ^= QR_GF_EXP[(QR_GF_LOG[poly[j]] + QR_GF_LOG[factor]) % 255];
        }
      }
      poly = next;
    }
    return poly;
  }

  function qrRsRemainder(data, ecLen) {
    const gen = qrRsPoly(ecLen);
    const buf = new Uint8Array(data.length + ecLen);
    buf.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = buf[i];
      if (coef !== 0) {
        const logC = QR_GF_LOG[coef];
        for (let j = 1; j < gen.length; j++) {
          if (gen[j] !== 0) {
            buf[i + j] ^= QR_GF_EXP[(QR_GF_LOG[gen[j]] + logC) % 255];
          }
        }
      }
    }
    return buf.slice(data.length);
  }

  // ISO/IEC 18004 ECC-M specs for Versions 3–7
  const QR_SPECS_M = [
    { ver: 3, size: 29, dataBytes: 44, blocks: 1, blockData: 44, ecPerBlock: 26, align: [6, 22], verBits: 0 },
    { ver: 4, size: 33, dataBytes: 64, blocks: 2, blockData: 32, ecPerBlock: 18, align: [6, 26], verBits: 0 },
    { ver: 5, size: 37, dataBytes: 86, blocks: 2, blockData: 43, ecPerBlock: 24, align: [6, 30], verBits: 0 },
    { ver: 6, size: 41, dataBytes: 108, blocks: 4, blockData: 27, ecPerBlock: 16, align: [6, 34], verBits: 0 },
    { ver: 7, size: 45, dataBytes: 124, blocks: 4, blockData: 31, ecPerBlock: 18, align: [6, 22, 38], verBits: 0x07c94 },
  ];

  function generateQrMatrix(text) {
    const utf8 = new TextEncoder().encode(text);
    const bytes = utf8.length > 120 ? utf8.slice(0, 120) : utf8;
    const spec = QR_SPECS_M.find((s) => bytes.length + 2 <= s.dataBytes) || QR_SPECS_M[QR_SPECS_M.length - 1];
    const { size, dataBytes, blocks, blockData, ecPerBlock, align, verBits } = spec;

    // 1. Pack Byte-mode bitstream (0100 + 8-bit length + bytes + terminator + 0xEC/0x11 pad)
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    const maxBits = dataBytes * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    const pads = [0xec, 0x11];
    let padIdx = 0;
    while (codewords.length < dataBytes) codewords.push(pads[padIdx++ & 1]);

    // 2. Split into RS blocks & interleave
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < blocks; b++) {
      const slice = codewords.slice(b * blockData, (b + 1) * blockData);
      dataBlocks.push(slice);
      ecBlocks.push(qrRsRemainder(slice, ecPerBlock));
    }
    const stream = [];
    for (let i = 0; i < blockData; i++) for (let b = 0; b < blocks; b++) stream.push(dataBlocks[b][i]);
    for (let i = 0; i < ecPerBlock; i++) for (let b = 0; b < blocks; b++) stream.push(ecBlocks[b][i]);

    // 3. Build function module map
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
    const setMod = (r, c, dark) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const inCore = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark =
            inCore &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r0 + dr, c0 + dc, dark);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0);
      setMod(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    for (const r of align) {
      for (const c of align) {
        if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(r + dr, c + dc, dark);
          }
        }
      }
    }

    // Reserve format areas + dark module
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setMod(8, i, false);
      if (!isFunc[i][8]) setMod(i, 8, false);
    }
    for (let i = size - 8; i < size; i++) {
      setMod(8, i, false);
      setMod(i, 8, false);
    }
    setMod(size - 8, 8, true);

    // Optional Version 7 18-bit version info
    if (verBits) {
      for (let i = 0; i < 18; i++) {
        const bit = ((verBits >> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setMod(a, b, bit);
        setMod(b, a, bit);
      }
    }

    // 4. Zig-zag data bit placement
    let bitIdx = 0;
    const totalStreamBits = stream.length * 8;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (isFunc[r][c]) continue;
          let dark = false;
          if (bitIdx < totalStreamBits) {
            dark = ((stream[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx++;
          }
          modules[r][c] = dark ? 1 : 0;
        }
      }
      upward = !upward;
    }

    // 5. Choose mask with lowest penalty (Mask 0..7)
    const maskFn = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
    ];

    const writeFormat = (grid, mask) => {
      // ECC Level M = 00
      let data = (0b00 << 3) | mask;
      let rem = data << 10;
      for (let i = 14; i >= 10; i--) {
        if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
      }
      const fmt = ((data << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) grid[8][i] = (fmt >> (14 - i)) & 1;
      grid[8][7] = (fmt >> 8) & 1;
      grid[8][8] = (fmt >> 7) & 1;
      grid[7][8] = (fmt >> 6) & 1;
      for (let i = 0; i <= 5; i++) grid[5 - i][8] = (fmt >> (5 - i)) & 1;
      for (let i = 0; i <= 7; i++) grid[8][size - 1 - i] = (fmt >> i) & 1;
      for (let i = 0; i <= 6; i++) grid[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
    };

    const scoreGrid = (grid) => {
      let score = 0;
      let darkCount = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 0; c < size; c++) {
          darkCount += grid[r][c];
          if (c > 0 && grid[r][c] === grid[r][c - 1]) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else run = 1;
          if (r > 0 && c > 0 && grid[r][c] === grid[r - 1][c] && grid[r][c] === grid[r][c - 1] && grid[r][c] === grid[r - 1][c - 1]) {
            score += 3;
          }
        }
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === grid[r - 1][c]) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else run = 1;
        }
      }
      const pct = Math.abs((darkCount * 100) / (size * size) - 50);
      score += Math.floor(pct / 5) * 10;
      return score;
    };

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const candidate = modules.map((row, r) => {
        const copy = new Uint8Array(row);
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskFn[m](r, c)) copy[c] ^= 1;
        }
        return copy;
      });
      writeFormat(candidate, m);
      const sc = scoreGrid(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        bestGrid = candidate;
      }
    }
    return bestGrid;
  }

  // ------------------------------------------------------------------------
  // 10B. MARKETING PNG INVITATION CARD GENERATOR (1080×1350 + ICON + BUDDY + QR)
  // ------------------------------------------------------------------------
  function buildShareUrl(match, sport) {
    const base = window.location.protocol === "file:"
      ? "https://sportmap-v7.kiostore.workers.dev/"
      : `${window.location.origin}${window.location.pathname}`;
    return `${base}?city=${encodeURIComponent(state.city)}&sport=${encodeURIComponent(sport.id)}&game=${encodeURIComponent(match.id)}`;
  }

  function loadImageAsset(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function wrapCanvasLines(ctx, text, maxWidth, maxLines = 2) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const next = current ? `${current} ${word}` : word;
      if (ctx.measureText(next).width > maxWidth && current) {
        if (lines.length === maxLines - 1) {
          let last = current;
          while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 3) {
            last = last.slice(0, -1).trimEnd();
          }
          lines.push(`${last}…`);
          return lines;
        }
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) {
      let last = current;
      if (ctx.measureText(last).width > maxWidth) {
        while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 3) {
          last = last.slice(0, -1).trimEnd();
        }
        last = `${last}…`;
      }
      lines.push(last);
    }
    return lines.slice(0, maxLines);
  }

  async function renderPosterCanvas(match, sport, buddyId = state.posterBuddy || state.companion) {
    const canvas = $("#poster-canvas");
    if (!canvas) return null;
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const dragon = DRAGON_PALETTES[state.palette] || DRAGON_PALETTES.fire;
    const buddy = COMPANIONS[buddyId] || COMPANIONS.pino;
    const shareUrl = buildShareUrl(match, sport);
    const openNow = Math.max(0, match.totalSeats - match.filledSeats);
    const ratio = Math.max(0, Math.min(1, match.filledSeats / Math.max(1, match.totalSeats)));

    // Preload bespoke Sport SVG + 3D Clay Companion WebP in parallel
    const svgRaw = renderArtifact(sport.id).trim();
    const svgSrc = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgRaw)}`;
    const [sportImg, buddyImg] = await Promise.all([
      loadImageAsset(svgSrc),
      loadImageAsset(companionArtPath(buddy.id, "wave")),
    ]);

    // 1. Deep KioStore Dragon Obsidian Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, dragon.bg1);
    bgGrad.addColorStop(0.55, dragon.bg2);
    bgGrad.addColorStop(1, "#050609");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Ambient Radial Neon Spotlights
    const glow1 = ctx.createRadialGradient(260, 320, 20, 260, 320, 520);
    glow1.addColorStop(0, `rgba(${dragon.rgb.join(",")}, 0.34)`);
    glow1.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(840, 1060, 10, 840, 1060, 460);
    glow2.addColorStop(0, `rgba(${dragon.rgb.join(",")}, 0.24)`);
    glow2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // Subtle Court Geometry Blueprint Watermark
    ctx.save();
    ctx.strokeStyle = `rgba(${dragon.rgb.join(",")}, 0.12)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(W / 2, 430, 440, 150, -0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.arc(W / 2, 430, 130, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Outer Glowing Neon Frame
    ctx.save();
    ctx.strokeStyle = dragon.neon;
    ctx.lineWidth = 4;
    ctx.shadowColor = dragon.neon;
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.roundRect(34, 34, W - 68, H - 68, 42);
    ctx.stroke();
    ctx.restore();

    // Inner Hairline Border
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(48, 48, W - 96, H - 96, 34);
    ctx.stroke();

    // Top Neon Accent Filament Bar
    const topBarGrad = ctx.createLinearGradient(160, 0, W - 160, 0);
    topBarGrad.addColorStop(0, "rgba(255,255,255,0)");
    topBarGrad.addColorStop(0.5, dragon.neon2);
    topBarGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topBarGrad;
    ctx.fillRect(160, 34, W - 320, 5);

    // 2. Top Brand Header + Dragon Element Pill
    ctx.fillStyle = dragon.neon;
    ctx.beginPath();
    ctx.roundRect(80, 78, 56, 56, 16);
    ctx.fill();
    // Pin icon inside brand mark
    ctx.fillStyle = "#0a0e12";
    ctx.beginPath();
    ctx.arc(108, 102, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(98, 108);
    ctx.lineTo(108, 124);
    ctx.lineTo(118, 108);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText("SportMap", 152, 112);
    ctx.fillStyle = dragon.neon2;
    ctx.font = "700 17px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText("THẺ MỜI RA SÂN CHÍNH THỨC", 152, 136);

    // Right Pill: City + Dragon
    const cityChip = `${CITY_LABELS[state.city] || "TP.HCM"} · ${dragon.badge}`;
    ctx.font = "800 19px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    const chipW = Math.min(340, ctx.measureText(cityChip).width + 44);
    ctx.fillStyle = `rgba(${dragon.rgb.join(",")}, 0.18)`;
    ctx.strokeStyle = dragon.neon;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(W - 80 - chipW, 82, chipW, 48, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(cityChip, W - 80 - chipW + 22, 113);

    // 3. Hero Visual Arena Box (Sport 3D Equipment + 3D Clay Companion!)
    const heroGrad = ctx.createLinearGradient(80, 174, W - 80, 520);
    heroGrad.addColorStop(0, "rgba(255,255,255,0.06)");
    heroGrad.addColorStop(1, "rgba(0,0,0,0.28)");
    ctx.fillStyle = heroGrad;
    ctx.strokeStyle = `rgba(${dragon.rgb.join(",")}, 0.45)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(80, 172, W - 160, 344, 34);
    ctx.fill();
    ctx.stroke();

    // Left Sport Halo + Large Equipment Artwork
    const artHalo = ctx.createRadialGradient(340, 345, 20, 340, 345, 165);
    artHalo.addColorStop(0, `rgba(${dragon.rgb.join(",")}, 0.42)`);
    artHalo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = artHalo;
    ctx.beginPath();
    ctx.arc(340, 345, 165, 0, Math.PI * 2);
    ctx.fill();

    if (sportImg) {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 14;
      ctx.drawImage(sportImg, 175, 204, 330, 285);
      ctx.restore();
    }

    // Sport Label Pill inside Hero
    ctx.fillStyle = dragon.neon;
    ctx.beginPath();
    ctx.roundRect(112, 200, 196, 40, 20);
    ctx.fill();
    ctx.fillStyle = "#090c10";
    ctx.font = "800 19px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText(sport.label.toUpperCase(), 132, 227);

    // Right Companion Spotlight (Pino / Bibi / Kiko) + Speech Bubble
    ctx.save();
    const buddyHalo = ctx.createRadialGradient(780, 355, 18, 780, 355, 140);
    buddyHalo.addColorStop(0, "rgba(255,255,255,0.22)");
    buddyHalo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = buddyHalo;
    ctx.beginPath();
    ctx.arc(780, 355, 140, 0, Math.PI * 2);
    ctx.fill();
    if (buddyImg) {
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 12;
      ctx.drawImage(buddyImg, 668, 232, 226, 226);
    }
    ctx.restore();

    // Cute Companion Invitation Speech Pill
    ctx.fillStyle = "rgba(10, 14, 20, 0.9)";
    ctx.strokeStyle = dragon.neon2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(548, 446, 424, 48, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 17px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    const speechLine = `${buddy.short}: "${buddy.slogan}"`;
    const fittedSpeech = wrapCanvasLines(ctx, speechLine, 392, 1)[0];
    const speechW = ctx.measureText(fittedSpeech).width;
    ctx.fillText(fittedSpeech, 548 + (424 - speechW) / 2, 476);

    // 4. Match Title & Format Tags
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 42px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    const titleLines = wrapCanvasLines(ctx, match.title, W - 160, 2);
    titleLines.forEach((ln, idx) => {
      ctx.fillText(ln, 80, 586 + idx * 54);
    });

    // 5. Four Structured Dark-Neon Info Tiles (2x2 Grid)
    const infoTiles = [
      { label: "THỜI GIAN", val: match.time, icon: "⏰" },
      { label: "ĐỊA ĐIỂM SÂN", val: `${match.venue}`, icon: "📍" },
      { label: "THỂ THỨC & TRÌNH ĐỘ", val: `${match.format} · ${match.level}`, icon: "🎯" },
      { label: "CHI PHÍ NGOÀI APP", val: match.feeNote || "Chia sân công khai", icon: "💸" },
    ];
    const tileY0 = titleLines.length > 1 ? 684 : 644;
    const tileW = (W - 180) / 2;
    const tileH = 104;
    infoTiles.forEach((tile, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const tx = 80 + col * (tileW + 20);
      const ty = tileY0 + row * (tileH + 16);

      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.strokeStyle = `rgba(${dragon.rgb.join(",")}, 0.42)`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tileW, tileH, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = dragon.neon2;
      ctx.font = "800 15px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
      ctx.fillText(`${tile.icon}  ${tile.label}`, tx + 22, ty + 35);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 22px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
      ctx.fillText(wrapCanvasLines(ctx, tile.val, tileW - 44, 1)[0], tx + 22, ty + 74);
    });

    // 6. Live Seat Availability Progress Strip
    const barY = tileY0 + 242;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.strokeStyle = `rgba(${dragon.rgb.join(",")}, 0.35)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(80, barY, W - 160, 74, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 22px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText(
      openNow > 0 ? `CÒN ${openNow} / ${match.totalSeats} SUẤT TRỐNG` : `ĐÃ ĐỦ ${match.totalSeats}/${match.totalSeats} SUẤT · MỞ HÀNG CHỜ`,
      106,
      barY + 33
    );
    ctx.fillStyle = dragon.neon2;
    ctx.font = "700 18px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    const trustText = match.hostTrust || "Chốt suất nguyên tử";
    ctx.fillText(trustText, W - 106 - ctx.measureText(trustText).width, barY + 33);

    // Progress Track + Fill
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(106, barY + 48, W - 212, 12, 6);
    ctx.fill();
    const fillGrad = ctx.createLinearGradient(106, 0, W - 106, 0);
    fillGrad.addColorStop(0, dragon.neon);
    fillGrad.addColorStop(1, dragon.neon2);
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.roundRect(106, barY + 48, Math.max(24, (W - 212) * ratio), 12, 6);
    ctx.fill();

    // 7. Bottom Viral Marketing QR Dock (Genuine Scannable QR Code!)
    const dockY = 1018;
    const dockH = 258;
    const dockGrad = ctx.createLinearGradient(80, dockY, W - 80, dockY + dockH);
    dockGrad.addColorStop(0, `rgba(${dragon.rgb.join(",")}, 0.22)`);
    dockGrad.addColorStop(1, "rgba(10, 14, 20, 0.92)");
    ctx.fillStyle = dockGrad;
    ctx.strokeStyle = dragon.neon;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(80, dockY, W - 160, dockH, 30);
    ctx.fill();
    ctx.stroke();

    // Crisp White QR Card with Quiet Zone
    const qrBoxSize = 216;
    const qrX = 104;
    const qrY = dockY + 21;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 20);
    ctx.fill();

    const qrMatrix = generateQrMatrix(shareUrl);
    const qSize = qrMatrix.length;
    const quiet = 3;
    const cell = (qrBoxSize - 24) / (qSize + quiet * 2);
    const startX = qrX + 12 + quiet * cell;
    const startY = qrY + 12 + quiet * cell;
    ctx.fillStyle = "#090c10";
    for (let r = 0; r < qSize; r++) {
      for (let c = 0; c < qSize; c++) {
        if (qrMatrix[r][c]) {
          ctx.fillRect(
            Math.floor(startX + c * cell),
            Math.floor(startY + r * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }

    // Marketing CTA beside QR
    const ctaX = qrX + qrBoxSize + 34;
    ctx.fillStyle = dragon.neon2;
    ctx.font = "800 18px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText("QUÉT MÃ QR ĐỂ TRUY CẬP SPORTMAP", ctaX, dockY + 62);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText("Vào sân chốt suất 1 chạm", ctaX, dockY + 108);

    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = "600 20px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText("✓ Miễn phí · ✓ Suất trống thật theo thời gian thực", ctaX, dockY + 150);
    ctx.fillText("✓ Không lộ SĐT cá nhân · ✓ Trợ lý Pino · Bibi · Kiko", ctaX, dockY + 184);

    // Public URL pill
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath();
    ctx.roundRect(ctaX, dockY + 202, 560, 38, 19);
    ctx.fill();
    ctx.fillStyle = dragon.neon2;
    ctx.font = "700 18px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText(shareUrl.replace(/^https?:\/\//, "").slice(0, 52), ctaX + 18, dockY + 227);

    return canvas;
  }

  async function downloadPosterPng(match, sport) {
    const canvas = await renderPosterCanvas(match, sport, state.posterBuddy || state.companion);
    if (!canvas) return;
    try {
      const link = document.createElement("a");
      link.download = `sportmap-${sport.id}-${match.id}-qr.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      showToast("Trình duyệt đang chặn xuất PNG trực tiếp từ tệp local — hãy mở trên bản web Live!");
    }
  }

  async function openPosterDialog() {
    const sport = getActiveSport();
    const games = getFilteredGames(sport);
    const match = games[state.activeMatchIdx];
    if (!match) return;
    document.querySelectorAll("[data-poster-buddy]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.posterBuddy === state.posterBuddy);
    });
    $("#poster-dialog").showModal();
    await renderPosterCanvas(match, sport, state.posterBuddy);
  }

  // ------------------------------------------------------------------------
  // 11. GESTURES: STAGE DRAG, VERNIER DIAL SCRUB, TRACKPAD HORIZONTAL, KEYS
  // ------------------------------------------------------------------------
  function bindInteractiveGestures() {
    // A. Stage drag / flick with momentum inertia (defer pointer capture until drag threshold)
    let startX = 0;
    let startPos = 0;
    let lastX = 0;
    let lastT = 0;
    let flickVel = 0;
    let dragged = false;
    let activePointerId = null;

    orbitViewport.addEventListener("pointerdown", (e) => {
      if (state.stageView !== "orbit") return;
      state.dragging = true;
      dragged = false;
      startX = e.clientX;
      lastX = e.clientX;
      lastT = performance.now();
      flickVel = 0;
      startPos = state.targetPos;
      activePointerId = e.pointerId;
    });

    orbitViewport.addEventListener("pointermove", (e) => {
      const rect = orbitViewport.getBoundingClientRect();
      if (!state.dragging && state.stageView === "orbit") {
        state.tiltX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        state.tiltY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        layoutOrbit(state.visualPos);
        return;
      }
      if (!state.dragging) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      flickVel = (e.clientX - lastX) / dt; // px/ms
      lastX = e.clientX;
      lastT = now;

      const dx = e.clientX - startX;
      if (!dragged && Math.abs(dx) > 8) {
        dragged = true;
        if (activePointerId !== null) {
          try { orbitViewport.setPointerCapture(activePointerId); } catch {}
        }
      }
      if (!dragged) return;
      state.targetPos = clampPos(startPos - dx / 175);
      ensureLoop();
    });

    const finishDrag = () => {
      if (!state.dragging) return;
      state.dragging = false;
      if (dragged && activePointerId !== null) {
        try { orbitViewport.releasePointerCapture(activePointerId); } catch {}
      }
      activePointerId = null;
      if (dragged) {
        const momentumBoost = Math.max(-1.2, Math.min(1.2, -flickVel * 0.9));
        selectSport(Math.round(clampPos(state.targetPos + momentumBoost)), true);
      }
    };
    orbitViewport.addEventListener("pointerup", finishDrag);
    orbitViewport.addEventListener("pointercancel", finishDrag);
    orbitViewport.addEventListener("pointerleave", () => {
      state.tiltX = 0;
      state.tiltY = 0;
      if (!state.dragging) layoutOrbit(state.visualPos);
    });

    // B. Trackpad horizontal wheel on stage (NEVER traps vertical page scroll!)
    let wheelLock = 0;
    orbitViewport.addEventListener(
      "wheel",
      (e) => {
        if (state.stageView !== "orbit") return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 6) {
          e.preventDefault();
          const now = performance.now();
          if (now - wheelLock > 170) {
            wheelLock = now;
            selectSport(state.activeSportIdx + (e.deltaX > 0 ? 1 : -1), true);
          }
        }
      },
      { passive: false }
    );

    // C. Vernier Dial direct scrubbing + wheel + keyboard
    let dialActive = false;
    let dialStartX = 0;
    let dialStartPos = 0;

    vernierDial.addEventListener("pointerdown", (e) => {
      dialActive = true;
      dialStartX = e.clientX;
      dialStartPos = state.targetPos;
      vernierDial.setPointerCapture(e.pointerId);
    });
    vernierDial.addEventListener("pointermove", (e) => {
      if (!dialActive) return;
      const dx = e.clientX - dialStartX;
      state.targetPos = clampPos(dialStartPos - dx / 52);
      const nearest = Math.round(state.targetPos);
      if (nearest !== state.activeSportIdx) {
        state.activeSportIdx = nearest;
        state.activeQuickPick = null;
        renderOrbitHUD();
        renderBelowStageList();
      }
      ensureLoop();
    });
    const endDial = () => {
      if (!dialActive) return;
      dialActive = false;
      selectSport(Math.round(state.targetPos), true);
    };
    vernierDial.addEventListener("pointerup", endDial);
    vernierDial.addEventListener("pointercancel", endDial);

    vernierDial.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const now = performance.now();
        if (now - wheelLock > 150 && Math.abs(delta) > 4) {
          wheelLock = now;
          selectSport(state.activeSportIdx + (delta > 0 ? 1 : -1), true);
        }
      },
      { passive: false }
    );

    vernierDial.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); selectSport(state.activeSportIdx + 1, true); }
      if (e.key === "ArrowLeft") { e.preventDefault(); selectSport(state.activeSportIdx - 1, true); }
      if (e.key === "Home") { e.preventDefault(); selectSport(0, true); }
      if (e.key === "End") { e.preventDefault(); selectSport(SPORTS.length - 1, true); }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openShowcase(0); }
    });

    // Global Escape to morph back cleanly
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.stageView === "showcase") {
        closeShowcase();
      }
    });
  }

  // ------------------------------------------------------------------------
  // 12. NAVIGATION, 3-COMPANION POPOVER & BUTTON BINDINGS
  // ------------------------------------------------------------------------
  function setAppMode(nextMode) {
    state.mode = nextMode;
    $("#view-stage").hidden = nextMode !== "stage";
    $("#view-list").hidden = nextMode !== "list";
    $("#view-onboarding").hidden = nextMode !== "onboarding";

    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.mode === nextMode);
    });

    if (nextMode === "onboarding") renderOnboarding();
    if (nextMode === "list") {
      renderBelowStageList();
      renderIntents();
    }
    if (nextMode === "stage") {
      layoutOrbit(state.visualPos);
    }
  }

  function showToast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    toastRegion.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function bindControls() {
    // Nav & Mode switching
    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => setAppMode(btn.dataset.mode));
    });

    $("#brand-home").addEventListener("click", (e) => {
      e.preventDefault();
      setAppMode("stage");
      closeShowcase();
    });

    // Orbit HUD controls
    $("#btn-prev-sport").addEventListener("click", () => selectSport(state.activeSportIdx - 1, true));
    $("#btn-next-sport").addEventListener("click", () => selectSport(state.activeSportIdx + 1, true));
    $("#btn-open-showcase").addEventListener("click", () => openShowcase(0));
    $("#btn-clear-quickpick").addEventListener("click", () => {
      state.activeQuickPick = null;
      renderOrbitHUD();
      renderBelowStageList();
    });

    // Showcase controls
    $("#btn-back-orbit").addEventListener("click", closeShowcase);
    $("#btn-close-showcase").addEventListener("click", closeShowcase);
    $("#btn-prev-match").addEventListener("click", () => {
      const len = getFilteredGames().length;
      if (len <= 1) return;
      state.activeMatchIdx = (state.activeMatchIdx - 1 + len) % len;
      state.selectedSlotId = null;
      playMechanicalTick(false);
      renderShowcase();
    });
    $("#btn-next-match").addEventListener("click", () => {
      const len = getFilteredGames().length;
      if (len <= 1) return;
      state.activeMatchIdx = (state.activeMatchIdx + 1) % len;
      state.selectedSlotId = null;
      playMechanicalTick(false);
      renderShowcase();
    });

    // Panel tabs (Slots vs Live Chat)
    $("#tab-slots").addEventListener("click", () => setPanelTab("slots"));
    $("#tab-chat").addEventListener("click", () => setPanelTab("chat"));

    // Live Match Chat Submit
    $("#chat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = $("#chat-input");
      const body = input.value.trim();
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!body || !match) return;
      if (state.apiLive) {
        try {
          const res = await apiRequest(`/api/v7/games/${encodeURIComponent(match.id)}/messages`, {
            method: "POST",
            body: JSON.stringify({
              city: state.city,
              clientId: state.clientId,
              senderName: state.displayName,
              body,
            }),
          });
          const list = state.messagesByGame.get(match.id) || [];
          list.push(res.message);
          state.messagesByGame.set(match.id, list);
          match.messageCount = list.length;
          input.value = "";
          playMechanicalTick(false);
          renderChatList(match.id);
        } catch (err) {
          showToast(err.message);
        }
      } else {
        const list = state.messagesByGame.get(match.id) || [];
        list.push({ id: String(Date.now()), senderName: state.displayName, body, createdAt: new Date().toISOString() });
        state.messagesByGame.set(match.id, list);
        input.value = "";
        renderChatList(match.id);
      }
    });

    // Join / Withdraw REAL atomic Cloudflare Durable Object SQLite transaction
    $("#btn-join-match").addEventListener("click", async () => {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      const btn = $("#btn-join-match");
      btn.disabled = true;

      try {
        if (state.joinedGames.has(match.id)) {
          if (state.apiLive) {
            const res = await apiRequest(`/api/v7/games/${encodeURIComponent(match.id)}/withdraw`, {
              method: "POST",
              body: JSON.stringify({ city: state.city, clientId: state.clientId }),
            });
            if (res.game) applyServerGame(res.game);
            state.joinedGames.delete(match.id);
            playMechanicalTick(false);
            showToast(
              res.promoted
                ? `Đã rút suất · Tự động đôn "${res.promoted}" từ hàng chờ vào sân!`
                : "Đã rút suất · Chỗ trống được giải phóng ngay trên Cloudflare SQLite."
            );
          } else {
            state.joinedGames.delete(match.id);
            playMechanicalTick(false);
            showToast("Đã rút yêu cầu mô phỏng · Suất được giải phóng ngay.");
          }
        } else {
          const chosen = match.slots.find((s) => s.id === state.selectedSlotId);
          if (!chosen) return;
          if (state.apiLive) {
            const res = await apiRequest(`/api/v7/games/${encodeURIComponent(match.id)}/join`, {
              method: "POST",
              body: JSON.stringify({
                city: state.city,
                clientId: state.clientId,
                playerName: state.displayName,
                slotId: chosen.id,
                requestId: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()),
              }),
            });
            if (res.game) applyServerGame(res.game);
            if (res.participation) {
              state.joinedGames.set(match.id, res.participation);
            }
            playMechanicalTick(true);
            showToast(
              res.participation?.waitlist
                ? `Đã vào hàng chờ (${chosen.label}) · Lưu bền vững trên Edge!`
                : `✓ Đã chốt suất (${chosen.label}) · Lưu bền vững trên Cloudflare SQLite!`
            );
          } else {
            state.joinedGames.set(match.id, {
              slotId: chosen.id,
              slotLabel: chosen.label,
              seats: chosen.seats,
              waitlist: !!chosen.waitlist,
            });
            playMechanicalTick(true);
            showToast(
              chosen.waitlist
                ? `Đã vào danh sách chờ (${chosen.label})!`
                : `Đã gửi yêu cầu tham gia (${chosen.label})!`
            );
          }
        }
      } catch (err) {
        showToast(err.message);
      } finally {
        renderShowcase();
        renderOrbitHUD();
        renderBelowStageList();
      }
    });

    $("#btn-full-detail").addEventListener("click", () => {
      openPosterDialog();
    });

    // Empty state buttons
    $("#btn-empty-intent").addEventListener("click", () => {
      $("#ci-sport").value = getActiveSport().id;
      $("#create-intent-dialog").showModal();
    });
    $("#btn-empty-expand").addEventListener("click", () => {
      showToast("Đã mở rộng bán kính quét 10 km (mô phỏng).");
    });
    $("#btn-empty-restore").addEventListener("click", () => {
      state.scenario = "ready";
      state.activeQuickPick = null;
      renderOrbitHUD();
      renderShowcase();
      renderBelowStageList();
    });

    // Dedicated List view subtabs & back to 3D stage
    $("#subtab-games").addEventListener("click", () => setListTab("games"));
    $("#subtab-intents").addEventListener("click", () => setListTab("intents"));
    $("#btn-list-to-stage").addEventListener("click", () => setAppMode("stage"));

    // Onboarding actions (Real SQLite persistence)
    $("#btn-skip-onboarding").addEventListener("click", () => {
      setAppMode("stage");
      showToast("Đã giữ bản nháp · Bạn vẫn khám phá được toàn bộ kèo công khai.");
    });
    $("#btn-finish-onboarding").addEventListener("click", async () => {
      const nameInput = $("#onboarding-name")?.value.trim();
      if (nameInput) {
        state.displayName = nameInput;
        saveLocalName(nameInput);
      }
      const picks = [...state.onboardingPicks];
      if (state.apiLive) {
        try {
          await apiRequest("/api/v7/profile", {
            method: "POST",
            body: JSON.stringify({
              city: state.city,
              clientId: state.clientId,
              displayName: state.displayName,
              sports: picks,
            }),
          });
        } catch (err) {
          showToast(err.message);
          return;
        }
      }
      const firstId = picks[0];
      const idx = SPORTS.findIndex((s) => s.id === firstId);
      if (idx >= 0) selectSport(idx, true);
      setAppMode("stage");
      showToast(`Đã lưu hồ sơ "${state.displayName}" (${picks.length} môn) lên Cloudflare Edge!`);
    });

    // Poster & Real Marketing PNG + QR Export + Clipboard Deep Link
    $("#btn-open-poster").addEventListener("click", openPosterDialog);
    $("#btn-close-poster").addEventListener("click", () => $("#poster-dialog").close());
    document.querySelectorAll("[data-poster-buddy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.posterBuddy = btn.dataset.posterBuddy;
        document.querySelectorAll("[data-poster-buddy]").forEach((b) =>
          b.classList.toggle("is-active", b.dataset.posterBuddy === state.posterBuddy)
        );
        playMechanicalTick(false);
        const sport = getActiveSport();
        const match = getFilteredGames(sport)[state.activeMatchIdx];
        if (match) await renderPosterCanvas(match, sport, state.posterBuddy);
      });
    });
    $("#btn-copy-link").addEventListener("click", async () => {
      const sport = getActiveSport();
      const match = getFilteredGames(sport)[state.activeMatchIdx];
      if (!match) return;
      const url = buildShareUrl(match, sport);
      try {
        await navigator.clipboard.writeText(url);
        showToast("Đã sao chép link kèo công khai vào bộ nhớ tạm!");
      } catch {
        showToast(`Link kèo: ${url}`);
      }
    });
    $("#btn-download-poster").addEventListener("click", async () => {
      const sport = getActiveSport();
      const match = getFilteredGames(sport)[state.activeMatchIdx];
      if (!match) return;
      await downloadPosterPng(match, sport);
      playCompanionChime(state.posterBuddy || state.companion);
      showToast("Đã tải thẻ mời PNG (1080×1350) kèm trợ lý & mã QR thật!");
    });

    // Map Modal (pauses ambient FX cleanly while open)
    const openMapModal = () => {
      state.mapOpen = true;
      $("#mock-map-pin").textContent = `📍 Sân công cộng ${getActiveSport().label} · ${CITY_LABELS[state.city]} (bán kính 5 km)`;
      $("#map-dialog").showModal();
    };
    const closeMapModal = () => {
      state.mapOpen = false;
      $("#map-dialog").close();
    };
    $("#btn-map-sim").addEventListener("click", openMapModal);
    $("#mnav-map").addEventListener("click", openMapModal);
    $("#btn-close-map").addEventListener("click", closeMapModal);
    $("#btn-apply-map").addEventListener("click", closeMapModal);
    $("#map-dialog").addEventListener("close", () => { state.mapOpen = false; });

    // Guided Voice Tour triggers
    $("#btn-start-tour").addEventListener("click", () => startGuidedTour());
    $("#btn-popover-tour").addEventListener("click", () => {
      setCompanionPopover(false);
      startGuidedTour();
    });
    $("#btn-tour-next").addEventListener("click", () => nextTourStep());
    $("#btn-tour-replay").addEventListener("click", () => replayTourVoice());
    $("#btn-tour-stop").addEventListener("click", () => stopGuidedTour());

    // Real Create Game Modal (+ Tạo kèo)
    const openCreateGame = () => {
      $("#cg-sport").value = getActiveSport().id;
      $("#create-game-dialog").showModal();
    };
    $("#btn-create-toast").addEventListener("click", openCreateGame);
    $("#btn-close-create").addEventListener("click", () => $("#create-game-dialog").close());
    $("#btn-cancel-create").addEventListener("click", () => $("#create-game-dialog").close());
    $("#create-game-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        city: state.city,
        sportId: $("#cg-sport").value,
        totalSeats: Number($("#cg-seats").value) || 8,
        title: $("#cg-title").value.trim(),
        venue: $("#cg-venue").value.trim(),
        timeText: $("#cg-time").value.trim(),
        format: $("#cg-format").value.trim(),
        level: $("#cg-level").value.trim() || "Giao lưu",
        feeNote: $("#cg-fee").value.trim() || "Chia ngoài app",
        hostName: state.displayName,
      };
      try {
        let createdGame;
        if (state.apiLive) {
          const res = await apiRequest("/api/v7/games", {
            method: "POST",
            body: JSON.stringify(payload),
          });
          createdGame = res.game;
        } else {
          createdGame = {
            id: `local-${Date.now().toString(36)}`,
            city: state.city,
            sportId: payload.sportId,
            title: payload.title,
            time: payload.timeText,
            shortTime: payload.timeText.slice(0, 8),
            venue: payload.venue,
            sourceBadge: "Chủ kèo tự khai",
            format: payload.format,
            level: payload.level,
            hostTrust: "Kèo mới tạo",
            reason: "Vừa đăng trong phiên cục bộ",
            totalSeats: payload.totalSeats,
            filledSeats: 1,
            feeNote: payload.feeNote,
            tags: [payload.format],
            selectorLabel: "CHỌN SUẤT THAM GIA",
            slots: [
              { id: "solo", label: "1 suất lẻ", sub: "Còn chỗ", disabled: false, seats: 1 },
              { id: "pair", label: "Đi cặp 2 người", sub: "Giữ 2 suất", disabled: false, seats: 2 },
            ],
          };
        }
        applyServerGame(createdGame);
        $("#create-game-dialog").close();
        $("#create-game-form").reset();
        const sIdx = SPORTS.findIndex((s) => s.id === createdGame.sportId);
        if (sIdx >= 0) selectSport(sIdx, true);
        setAppMode("stage");
        openShowcase(0);
        showToast(state.apiLive ? "✓ Đã đăng kèo thật lên Cloudflare SQLite!" : "✓ Đã thêm kèo vào phiên thử nghiệm!");
      } catch (err) {
        showToast(err.message);
      }
    });

    // Real Create Intent Modal (+ Tạo lời rủ)
    $("#btn-open-intent").addEventListener("click", () => {
      $("#ci-sport").value = getActiveSport().id;
      $("#create-intent-dialog").showModal();
    });
    $("#btn-close-intent").addEventListener("click", () => $("#create-intent-dialog").close());
    $("#btn-cancel-intent").addEventListener("click", () => $("#create-intent-dialog").close());
    $("#create-intent-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        city: state.city,
        clientId: state.clientId,
        sportId: $("#ci-sport").value,
        areaLabel: $("#ci-area").value.trim(),
        title: $("#ci-title").value.trim(),
        timeWindow: $("#ci-time").value.trim() || "Linh hoạt cuối tuần",
        levelNote: $("#ci-level").value.trim() || "Giao lưu mọi trình độ",
        creatorName: state.displayName,
      };
      try {
        if (state.apiLive) {
          const res = await apiRequest("/api/v7/intents", {
            method: "POST",
            body: JSON.stringify(payload),
          });
          state.intents.unshift(res.intent);
        } else {
          state.intents.unshift({ ...payload, id: `local-i-${Date.now()}`, interestCount: 1, interestedByMe: true });
        }
        $("#create-intent-dialog").close();
        $("#create-intent-form").reset();
        renderIntents();
        playMechanicalTick(true);
        showToast("✓ Đã đăng lời rủ gom người!");
      } catch (err) {
        showToast(err.message);
      }
    });

    // City Switcher (switches Cloudflare Durable Object shard!)
    $("#ctrl-city").addEventListener("change", (e) => {
      const nextCity = e.target.value;
      state.city = nextCity;
      state.activeQuickPick = null;
      state.activeMatchIdx = 0;
      state.selectedSlotId = null;
      playMechanicalTick(true);
      if (state.apiLive) {
        hydrateFromEdge(nextCity);
        cueCompanion("radar", `Pino: Đã chuyển sang cụm ${CITY_LABELS[nextCity]}!`);
      } else {
        renderOrbitHUD();
        renderBelowStageList();
      }
    });

    // 3-Companion Switcher & Popover Controls (Pino · Bibi · Kiko)
    document.querySelectorAll("[data-companion]").forEach((btn) => {
      btn.addEventListener("click", () => setCompanion(btn.dataset.companion, true));
    });
    $("#companion-fab").addEventListener("click", () => setCompanionPopover(!state.companionOpen));
    $("#btn-close-companion").addEventListener("click", () => setCompanionPopover(false));
    document.addEventListener("click", (e) => {
      if (state.companionOpen && !$("#companion-dock").contains(e.target)) {
        setCompanionPopover(false);
      }
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.companionOpen) setCompanionPopover(false);
      if (e.key === "Escape" && state.tourActive) stopGuidedTour();
    });

    // 5 KioStore Dragon Palettes & Light (Sculpted Bevel) / Dark (Neon)
    document.querySelectorAll("[data-palette-btn]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.paletteBtn === state.palette);
      btn.addEventListener("click", () => {
        const pal = btn.dataset.paletteBtn;
        if (!DRAGON_PALETTES[pal]) return;
        state.palette = pal;
        document.documentElement.dataset.palette = pal;
        savePref("sportmap:v7:palette", pal);
        document.querySelectorAll("[data-palette-btn]").forEach((b) =>
          b.classList.toggle("is-active", b.dataset.paletteBtn === pal)
        );
        resetAmbientParticles();
        playCompanionChime(state.companion);
        showToast(`Đã đổi bảng màu ${DRAGON_PALETTES[pal].badge}`);
      });
    });

    document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.themeBtn === state.theme));
      btn.addEventListener("click", () => {
        const theme = btn.dataset.themeBtn;
        state.theme = theme;
        document.documentElement.dataset.theme = theme;
        savePref("sportmap:v7:theme", theme);
        document.querySelectorAll("[data-theme-btn]").forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.themeBtn === theme))
        );
        playMechanicalTick(false);
      });
    });

    const syncToggleButtons = () => {
      $("#ctrl-roam").setAttribute("aria-pressed", String(state.roamEnabled));
      $("#ctrl-roam").textContent = state.roamEnabled ? "🐾 Dạo màn hình: Bật" : "🐾 Dạo màn hình: Tắt";
      $("#ctrl-sfx").setAttribute("aria-pressed", String(sfxEnabled));
      $("#ctrl-sfx").textContent = sfxEnabled ? "🔊 Giọng nói: Bật" : "🔇 Giọng nói: Tắt";
      $("#ctrl-cursor").setAttribute("aria-pressed", String(state.customCursor));
      $("#ctrl-cursor").textContent = state.customCursor ? "🎯 Con trỏ môn: Bật" : "🎯 Con trỏ môn: Tắt";
    };
    syncToggleButtons();

    $("#ctrl-roam").addEventListener("click", () => {
      state.roamEnabled = !state.roamEnabled;
      savePref("sportmap:v7:roam", state.roamEnabled ? "on" : "off");
      const layer = $("#roam-layer");
      if (layer) layer.hidden = !state.roamEnabled && !state.tourActive;
      syncToggleButtons();
      playMechanicalTick(false);
    });

    $("#ctrl-sfx").addEventListener("click", () => {
      sfxEnabled = !sfxEnabled;
      savePref("sportmap:v7:voice", sfxEnabled ? "on" : "off");
      if (!sfxEnabled) stopSpeaking();
      syncToggleButtons();
      if (sfxEnabled) playCompanionChime(state.companion);
    });

    $("#ctrl-cursor").addEventListener("click", () => {
      state.customCursor = !state.customCursor;
      savePref("sportmap:v7:cursor", state.customCursor ? "on" : "off");
      document.documentElement.dataset.customCursor = state.customCursor ? "on" : "off";
      syncToggleButtons();
      playMechanicalTick(false);
    });

    $("#ctrl-motion-btn").addEventListener("click", () => {
      const reduced = document.documentElement.dataset.motion !== "reduced";
      document.documentElement.dataset.motion = reduced ? "reduced" : "full";
      $("#ctrl-motion-btn").setAttribute("aria-pressed", String(reduced));
      $("#ctrl-motion-btn").textContent = reduced ? "✦ Hiệu ứng: Giảm" : "✦ Hiệu ứng: Mượt";
      layoutOrbit(state.visualPos);
    });

    $("#ctrl-mobile-preview").addEventListener("click", () => {
      const isMobile = document.documentElement.dataset.preview !== "mobile";
      document.documentElement.dataset.preview = isMobile ? "mobile" : "desktop";
      $("#ctrl-mobile-preview").setAttribute("aria-pressed", String(isMobile));
      $("#ctrl-mobile-preview").textContent = isMobile ? "🖥 Về Desktop" : "📱 Xem khung 390px";
      requestAnimationFrame(() => layoutOrbit(state.visualPos));
    });

    $("#ctrl-quick-intent").addEventListener("click", () => {
      setCompanionPopover(false);
      $("#ci-sport").value = getActiveSport().id;
      $("#create-intent-dialog").showModal();
    });

    window.addEventListener("resize", () => {
      layoutOrbit(state.visualPos);
      resizeFxCanvases();
      if (state.tourActive) positionTourStep(state.tourStep, false);
    });
  }

  // ------------------------------------------------------------------------
  // 13. COMPANION AMBIENT BACKGROUND FX (PINO · BIBI · KIKO × 5 DRAGONS)
  // ------------------------------------------------------------------------
  const ambientCanvas = $("#ambient-fx-canvas");
  const ambientCtx = ambientCanvas ? ambientCanvas.getContext("2d") : null;
  const fxCanvas = $("#fx-overlay-canvas");
  const fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;
  let ambientParticles = [];
  let ambientRings = [];
  let fxParticles = [];
  let fxRings = [];
  let ambientClock = 0;

  function resizeFxCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (ambientCanvas) {
      ambientCanvas.width = Math.floor(w * dpr);
      ambientCanvas.height = Math.floor(h * dpr);
      if (ambientCtx) ambientCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (fxCanvas) {
      fxCanvas.width = Math.floor(w * dpr);
      fxCanvas.height = Math.floor(h * dpr);
      if (fxCtx) fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function resetAmbientParticles() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const count = w < 760 ? 22 : 42;
    ambientParticles = [];
    ambientRings = [];
    for (let i = 0; i < count; i++) {
      ambientParticles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.8 + Math.random() * 4.2,
        vx: (Math.random() - 0.5) * 0.65,
        vy: -0.25 - Math.random() * 0.85,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.22 + Math.random() * 0.55,
      });
    }
  }

  function tickAmbientFx() {
    if (!ambientCtx || document.hidden || state.mapOpen || document.documentElement.dataset.motion === "reduced") {
      if (ambientCtx && document.documentElement.dataset.motion === "reduced") {
        ambientCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
      requestAnimationFrame(tickAmbientFx);
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    ambientClock += 0.016;
    ambientCtx.clearRect(0, 0, w, h);

    const dragon = DRAGON_PALETTES[state.palette] || DRAGON_PALETTES.fire;
    const isLight = state.theme === "light";
    const [dr, dg, db] = dragon.rgb;
    const buddy = state.companion;

    if (buddy === "pino") {
      // PINO WORLD: Bioluminescent floating leaf motes + expanding court-pulse rings
      if (Math.random() < 0.016 && ambientRings.length < 4) {
        ambientRings.push({
          x: Math.random() < 0.5 ? w * 0.14 : w * 0.86,
          y: h * (0.25 + Math.random() * 0.55),
          r: 10,
          maxR: 160 + Math.random() * 110,
          alpha: 0.34,
        });
      }
      for (let i = ambientRings.length - 1; i >= 0; i--) {
        const rg = ambientRings[i];
        rg.r += 1.25;
        rg.alpha *= 0.985;
        ambientCtx.strokeStyle = `rgba(48, 235, 168, ${rg.alpha * (isLight ? 0.55 : 0.9)})`;
        ambientCtx.lineWidth = 1.4;
        ambientCtx.beginPath();
        ambientCtx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ambientCtx.stroke();
        if (rg.r > rg.maxR || rg.alpha < 0.02) ambientRings.splice(i, 1);
      }
      for (const p of ambientParticles) {
        p.x += Math.sin(ambientClock + p.phase) * 0.45 + p.vx * 0.4;
        p.y += p.vy * 0.45;
        if (p.y < -16) { p.y = h + 14; p.x = Math.random() * w; }
        if (p.x < -16) p.x = w + 14;
        if (p.x > w + 16) p.x = -14;
        const a = p.alpha * (0.65 + 0.35 * Math.sin(ambientClock * 2 + p.phase)) * (isLight ? 0.55 : 0.85);
        ambientCtx.save();
        ambientCtx.translate(p.x, p.y);
        ambientCtx.rotate(ambientClock * 0.6 + p.phase);
        ambientCtx.fillStyle = p.phase > 3.14 ? `rgba(48, 235, 168, ${a})` : `rgba(${dr}, ${dg}, ${db}, ${a})`;
        ambientCtx.beginPath();
        ambientCtx.ellipse(0, 0, p.r * 1.4, p.r * 0.65, 0, 0, Math.PI * 2);
        ambientCtx.fill();
        ambientCtx.restore();
      }
    } else if (buddy === "bibi") {
      // BIBI WORLD: Energetic rising dragon embers + diagonal kinetic spark streaks
      for (const p of ambientParticles) {
        p.x += Math.sin(ambientClock * 3.1 + p.phase) * 0.9 + 0.32;
        p.y += p.vy * 1.35 - 0.35;
        if (p.y < -18) { p.y = h + 16; p.x = Math.random() * w; }
        if (p.x > w + 18) p.x = -14;
        const a = p.alpha * (0.6 + 0.4 * Math.sin(ambientClock * 5 + p.phase)) * (isLight ? 0.58 : 0.92);
        const grad = ambientCtx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r * 2.4);
        grad.addColorStop(0, `rgba(255, 224, 138, ${a})`);
        grad.addColorStop(0.5, `rgba(${dr}, ${dg}, ${db}, ${a * 0.78})`);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ambientCtx.fillStyle = grad;
        ambientCtx.beginPath();
        ambientCtx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2);
        ambientCtx.fill();
        // Kinetic upward tail
        ambientCtx.strokeStyle = `rgba(255, 130, 62, ${a * 0.45})`;
        ambientCtx.lineWidth = 1.2;
        ambientCtx.beginPath();
        ambientCtx.moveTo(p.x, p.y);
        ambientCtx.lineTo(p.x - 4, p.y + 11);
        ambientCtx.stroke();
      }
    } else {
      // KIKO WORLD: Flowing Aurora Light Ribbons + Twinkling Frost Constellations
      for (let band = 0; band < 2; band++) {
        ambientCtx.beginPath();
        const baseY = h * (0.16 + band * 0.14);
        for (let x = 0; x <= w; x += 36) {
          const y = baseY + Math.sin(x * 0.0045 + ambientClock * (0.7 + band * 0.3) + band * 2) * 34;
          if (x === 0) ambientCtx.moveTo(x, y);
          else ambientCtx.lineTo(x, y);
        }
        ambientCtx.strokeStyle = band === 0
          ? `rgba(68, 210, 255, ${isLight ? 0.18 : 0.22})`
          : `rgba(${dr}, ${dg}, ${db}, ${isLight ? 0.14 : 0.18})`;
        ambientCtx.lineWidth = 28;
        ambientCtx.lineCap = "round";
        ambientCtx.stroke();
      }
      for (let i = 0; i < ambientParticles.length; i++) {
        const p = ambientParticles[i];
        p.x += p.vx * 0.35;
        p.y += Math.cos(ambientClock * 0.9 + p.phase) * 0.22;
        if (p.x < -14) p.x = w + 12;
        if (p.x > w + 14) p.x = -12;
        const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(ambientClock * 2.2 + p.phase));
        const a = p.alpha * twinkle * (isLight ? 0.6 : 0.95);
        ambientCtx.fillStyle = i % 2 === 0 ? `rgba(140, 232, 255, ${a})` : `rgba(${dr}, ${dg}, ${db}, ${a})`;
        ambientCtx.beginPath();
        ambientCtx.arc(p.x, p.y, p.r * 0.78, 0, Math.PI * 2);
        ambientCtx.fill();
        // Constellation micro-lines for close frost stars
        if (i + 1 < ambientParticles.length) {
          const q = ambientParticles[i + 1];
          const dist = Math.hypot(p.x - q.x, p.y - q.y);
          if (dist < 115) {
            ambientCtx.strokeStyle = `rgba(110, 224, 255, ${(1 - dist / 115) * (isLight ? 0.16 : 0.22)})`;
            ambientCtx.lineWidth = 0.9;
            ambientCtx.beginPath();
            ambientCtx.moveTo(p.x, p.y);
            ambientCtx.lineTo(q.x, q.y);
            ambientCtx.stroke();
          }
        }
      }
    }

    requestAnimationFrame(tickAmbientFx);
  }

  // ------------------------------------------------------------------------
  // 14. SPORT-SPECIFIC CURSOR TRAIL & CLICK IMPACT BURSTS (9 UNIQUE FX)
  // ------------------------------------------------------------------------
  function spawnSportBurst(x, y, sportId = getActiveSport().id) {
    if (!fxCtx || document.documentElement.dataset.motion === "reduced") return;
    const fx = SPORT_FX[sportId] || SPORT_FX.badminton;
    const dragon = DRAGON_PALETTES[state.palette] || DRAGON_PALETTES.fire;

    // Expanding shockwave ring(s)
    const ringCount = sportId === "swimming" ? 3 : sportId === "cycling" ? 2 : 1;
    for (let r = 0; r < ringCount; r++) {
      fxRings.push({
        x,
        y,
        r: 8 + r * 6,
        speed: 3.4 - r * 0.55,
        alpha: 0.82 - r * 0.16,
        color: r === 0 ? fx.primary : dragon.neon,
        dashed: sportId === "cycling" || sportId === "football",
      });
    }

    const count = sportId === "billiards" ? 10 : sportId === "swimming" ? 14 : 16;
    const poolColors = ["#facc15", "#2563eb", "#ef4444", "#9333ea", "#f97316", "#16a34a", "#111827"];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 2.4 + Math.random() * 4.6;
      fxParticles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (sportId === "basketball" || sportId === "badminton" ? 1.8 : 0),
        r: sportId === "billiards" ? 5.2 : 2.5 + Math.random() * 3.4,
        alpha: 1,
        decay: 0.024 + Math.random() * 0.016,
        gravity: sportId === "swimming" ? -0.05 : sportId === "basketball" || sportId === "football" ? 0.14 : 0.04,
        color:
          sportId === "billiards"
            ? poolColors[i % poolColors.length]
            : i % 3 === 0
            ? dragon.neon
            : i % 2 === 0
            ? fx.primary
            : fx.secondary,
        shape:
          sportId === "running" || sportId === "badminton"
            ? "streak"
            : sportId === "swimming"
            ? "bubble"
            : sportId === "pickleball" || sportId === "tennis"
            ? "spark"
            : "orb",
      });
    }
  }

  function triggerCardSportEffect(card, event, sportId) {
    card.classList.remove("is-sport-impact");
    void card.offsetWidth;
    card.classList.add("is-sport-impact");
    playMechanicalTick(true);
    const rect = card.getBoundingClientRect();
    const x = event?.clientX || rect.left + rect.width / 2;
    const y = event?.clientY || rect.top + rect.height / 2;
    spawnSportBurst(x, y, sportId);
  }

  let lastTrailTs = 0;
  function bindCursorTrailAndShield() {
    // Subtle sport-colored cursor trail on fine pointers
    window.addEventListener(
      "pointermove",
      (e) => {
        if (!state.customCursor || e.pointerType !== "mouse" || document.documentElement.dataset.motion === "reduced") return;
        const now = performance.now();
        if (now - lastTrailTs < 34) return;
        lastTrailTs = now;
        const fx = SPORT_FX[getActiveSport().id] || SPORT_FX.badminton;
        fxParticles.push({
          x: e.clientX + 12,
          y: e.clientY + 12,
          vx: (Math.random() - 0.5) * 0.8,
          vy: (Math.random() - 0.5) * 0.8 - 0.25,
          r: 2.2 + Math.random() * 2,
          alpha: 0.65,
          decay: 0.045,
          gravity: 0,
          color: fx.primary,
          shape: getActiveSport().id === "swimming" ? "bubble" : "orb",
        });
      },
      { passive: true }
    );

    // Click burst on interactive stage buttons / sport pills
    document.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".orbit-item, .qp-pill, .cta-pill-dark, .primary-studio-cta, .locker-card")) {
        spawnSportBurst(e.clientX, e.clientY, getActiveSport().id);
      }
    });

    // Global Anti-Copy / Anti-Long-Press Drag Protection (preserves Inputs/Textareas!)
    document.addEventListener("dragstart", (e) => {
      if (!e.target.closest("input, textarea, [data-selectable]")) e.preventDefault();
    });
    document.addEventListener("contextmenu", (e) => {
      if (e.target.closest(".arena-stage, .roam-buddy, .companion-fab, .trio-switcher, .game-card, .intent-card, .locker-card")) {
        e.preventDefault();
      }
    });
  }

  function tickFxOverlay() {
    if (!fxCtx || document.hidden) {
      requestAnimationFrame(tickFxOverlay);
      return;
    }
    if (fxParticles.length === 0 && fxRings.length === 0) {
      requestAnimationFrame(tickFxOverlay);
      return;
    }
    fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = fxRings.length - 1; i >= 0; i--) {
      const rg = fxRings[i];
      rg.r += rg.speed;
      rg.alpha *= 0.92;
      fxCtx.save();
      fxCtx.strokeStyle = rg.color;
      fxCtx.globalAlpha = rg.alpha;
      fxCtx.lineWidth = 2.2;
      if (rg.dashed) fxCtx.setLineDash([6, 5]);
      fxCtx.beginPath();
      fxCtx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      fxCtx.stroke();
      fxCtx.restore();
      if (rg.alpha < 0.03) fxRings.splice(i, 1);
    }

    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const p = fxParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.96;
      p.alpha -= p.decay;
      if (p.alpha <= 0.02) {
        fxParticles.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.globalAlpha = p.alpha;
      if (p.shape === "streak") {
        fxCtx.strokeStyle = p.color;
        fxCtx.lineWidth = 2.4;
        fxCtx.lineCap = "round";
        fxCtx.beginPath();
        fxCtx.moveTo(p.x, p.y);
        fxCtx.lineTo(p.x - p.vx * 3.2, p.y - p.vy * 3.2);
        fxCtx.stroke();
      } else if (p.shape === "bubble") {
        fxCtx.strokeStyle = p.color;
        fxCtx.lineWidth = 1.6;
        fxCtx.beginPath();
        fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        fxCtx.stroke();
      } else if (p.shape === "spark") {
        fxCtx.fillStyle = p.color;
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(Math.atan2(p.vy, p.vx));
        fxCtx.fillRect(-p.r * 1.4, -p.r * 0.45, p.r * 2.8, p.r * 0.9);
      } else {
        fxCtx.fillStyle = p.color;
        fxCtx.beginPath();
        fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        fxCtx.fill();
      }
      fxCtx.restore();
    }

    requestAnimationFrame(tickFxOverlay);
  }

  // ------------------------------------------------------------------------
  // 15. FREELY ROAMING 3 COMPANIONS + JUMPING VOICE-GUIDED ONBOARDING TOUR
  // ------------------------------------------------------------------------
  const roamActors = [];

  function pickRoamWaypoint(actorIdx) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isSmall = w <= 960;
    const m = isSmall ? 34 : 52;
    // Keep roaming lively across the perimeter corridors without obscuring central interactive forms
    const zones = [
      { x: m + Math.random() * (w * 0.2), y: 74 + Math.random() * 54 },
      { x: w - m - Math.random() * (w * 0.22), y: 78 + Math.random() * 64 },
      { x: m + Math.random() * 36, y: h * 0.34 + Math.random() * (h * 0.38) },
      { x: w - m - Math.random() * 38, y: h * 0.28 + Math.random() * (h * 0.34) },
      { x: m + Math.random() * (w * 0.34), y: h - (isSmall ? 100 : 54) },
      { x: w * 0.45 + Math.random() * (w * 0.28), y: h - (isSmall ? 104 : 52) },
    ];
    return zones[(actorIdx * 2 + Math.floor(Math.random() * zones.length)) % zones.length];
  }

  function initRoamingCompanions() {
    const layer = $("#roam-layer");
    if (!layer) return;
    layer.innerHTML = "";
    layer.hidden = !state.roamEnabled;

    const specs = [
      { id: "pino", speed: 58, x: 54, y: Math.min(220, window.innerHeight * 0.3) },
      { id: "bibi", speed: 92, x: Math.max(120, window.innerWidth - 62), y: Math.min(260, window.innerHeight * 0.36) },
      { id: "kiko", speed: 44, x: 64, y: Math.max(220, window.innerHeight - 96) },
    ];

    roamActors.length = 0;
    specs.forEach((sp, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `roam-buddy roam-buddy--${sp.id}${sp.id === state.companion ? " is-active-leader" : ""}`;
      btn.dataset.buddyId = sp.id;
      btn.setAttribute("aria-label", `Trợ lý ${COMPANIONS[sp.id].short} đang dạo chơi — bấm để trò chuyện`);
      btn.innerHTML = `
        <span class="roam-buddy-sprite">
          <span class="roam-buddy-aura" aria-hidden="true"></span>
          <img src="${companionArtPath(sp.id, "wave")}" alt="${COMPANIONS[sp.id].short}" width="52" height="52" draggable="false">
        </span>
        <span class="roam-buddy-tag">${COMPANIONS[sp.id].short}</span>
      `;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setCompanion(sp.id, true);
        spawnSportBurst(e.clientX, e.clientY, getActiveSport().id);
      });
      layer.appendChild(btn);

      const wp = pickRoamWaypoint(i);
      roamActors.push({
        id: sp.id,
        el: btn,
        x: sp.x,
        y: sp.y,
        tx: wp.x,
        ty: wp.y,
        speed: sp.speed,
        pauseUntil: 0,
        leap: null,
      });
    });

    let lastTs = performance.now();
    function roamLoop(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const reduced = document.documentElement.dataset.motion === "reduced";
      const modalOpen = Boolean(document.querySelector("dialog[open]"));

      roamActors.forEach((a, idx) => {
        const isTourGuide = state.tourActive && a.id === state.companion;
        if (!state.roamEnabled && !isTourGuide) {
          a.el.style.opacity = "0";
          a.el.style.pointerEvents = "none";
          return;
        }
        a.el.style.opacity = modalOpen && !isTourGuide ? "0.22" : "1";
        a.el.style.pointerEvents = modalOpen && !isTourGuide ? "none" : "auto";

        if (a.leap) {
          const t = Math.min(1, (now - a.leap.start) / a.leap.duration);
          const ease = 1 - Math.pow(1 - t, 3);
          const arc = Math.sin(t * Math.PI) * a.leap.height;
          a.x = a.leap.sx + (a.leap.tx - a.leap.sx) * ease;
          a.y = a.leap.sy + (a.leap.ty - a.leap.sy) * ease - arc;
          a.el.classList.toggle("is-flipped", a.leap.tx < a.leap.sx);
          if (t >= 1) {
            a.x = a.leap.tx;
            a.y = a.leap.ty;
            a.el.classList.add("is-tour-leaping");
            spawnSportBurst(a.x, a.y, getActiveSport().id);
            a.leap = null;
          }
        } else if (!isTourGuide && !reduced && !modalOpen && now >= a.pauseUntil) {
          const dx = a.tx - a.x;
          const dy = a.ty - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 10) {
            a.pauseUntil = now + 1400 + Math.random() * 2400;
            const next = pickRoamWaypoint(idx);
            a.tx = next.x;
            a.ty = next.y;
          } else {
            const step = Math.min(dist, a.speed * dt);
            a.x += (dx / dist) * step;
            a.y += (dy / dist) * step;
            a.el.classList.toggle("is-flipped", dx < -2);
          }
        }

        // Clamp safely inside viewport
        const clampedX = Math.max(28, Math.min(window.innerWidth - 28, a.x));
        const clampedY = Math.max(36, Math.min(window.innerHeight - 36, a.y));
        a.el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
      });

      requestAnimationFrame(roamLoop);
    }
    requestAnimationFrame(roamLoop);
  }

  function leapActiveCompanionTo(targetX, targetY) {
    const actor = roamActors.find((a) => a.id === state.companion);
    if (!actor) return;
    const layer = $("#roam-layer");
    if (layer) layer.hidden = false;
    actor.el.classList.remove("is-tour-leaping");
    actor.leap = {
      sx: actor.x,
      sy: actor.y,
      tx: Math.max(36, Math.min(window.innerWidth - 36, targetX)),
      ty: Math.max(44, Math.min(window.innerHeight - 44, targetY)),
      start: performance.now(),
      duration: 560,
      height: 78,
    };
  }

  const TOUR_STEPS = [
    {
      selector: "#orbit-viewport",
      text: "Chào bạn mới! Lướt ngang vòng 3D ở giữa này để xoay qua 9 môn thể thao, và để ý con trỏ chuột biến hình theo từng môn nhé!",
    },
    {
      selector: "#vernier-dial",
      text: "Thanh thước Vernier ở dưới dùng để kéo nhanh từng môn cực mượt như vòng xoay cơ học.",
    },
    {
      selector: "#btn-open-showcase",
      text: "Chạm vật thể ở tâm hoặc bấm vào đây để mở tủ kèo 3D, xem sơ đồ suất thật và xuất thẻ PNG có mã QR chia sẻ!",
    },
    {
      selector: "#nav-list",
      mobileSelector: '.mnav-item[data-mode="list"]',
      text: "Tab Danh sách hiển thị tất cả kèo mở và lời rủ gom người dạng khung neon đều tăm tắp, chạm vào sẽ bung hiệu ứng riêng của môn đó.",
    },
    {
      selector: "#nav-onboarding",
      mobileSelector: '.mnav-item[data-mode="onboarding"]',
      text: "Vào Xếp túi 3D để chọn 1 đến 5 môn sở trường và lưu tên hiển thị của bạn trên sân.",
    },
    {
      selector: "#btn-create-toast",
      text: "Cuối cùng, bấm Tạo kèo ở góc trên phải bất cứ lúc nào để mở sân mới và mời bạn bè quét QR tham gia ngay!",
    },
  ];

  function resolveTourTarget(step) {
    const isMobile = window.innerWidth <= 960 || document.documentElement.dataset.preview === "mobile";
    let el = isMobile && step.mobileSelector ? document.querySelector(step.mobileSelector) : document.querySelector(step.selector);
    if (!el || el.getBoundingClientRect().width === 0) {
      el = document.querySelector(step.mobileSelector || step.selector);
    }
    return el;
  }

  function positionTourStep(idx, speak = true) {
    const step = TOUR_STEPS[idx];
    if (!step) {
      stopGuidedTour();
      return;
    }
    const target = resolveTourTarget(step);
    const spot = $("#tour-spotlight");
    const bubble = $("#tour-bubble");
    if (!target || !spot || !bubble) return;

    const r = target.getBoundingClientRect();
    const pad = 8;
    spot.hidden = false;
    spot.style.top = `${Math.max(4, r.top - pad)}px`;
    spot.style.left = `${Math.max(4, r.left - pad)}px`;
    spot.style.width = `${Math.min(window.innerWidth - 8, r.width + pad * 2)}px`;
    spot.style.height = `${Math.min(window.innerHeight - 8, r.height + pad * 2)}px`;

    // Leap active companion onto the top-right edge of the target zone!
    const jumpX = Math.min(window.innerWidth - 46, r.right + 14);
    const jumpY = Math.max(48, r.top - 8);
    leapActiveCompanionTo(jumpX, jumpY);

    // Populate dialogue bubble
    const meta = COMPANIONS[state.companion] || COMPANIONS.pino;
    $("#tour-buddy-img").src = companionArtPath(meta.id, "wave");
    $("#tour-buddy-name").textContent = meta.full;
    $("#tour-step-badge").textContent = `Bước ${idx + 1} / ${TOUR_STEPS.length}`;
    $("#tour-bubble-text").textContent = step.text;
    $("#btn-tour-next").textContent = idx === TOUR_STEPS.length - 1 ? "Hoàn tất ✓" : "Tiếp theo →";
    bubble.hidden = false;

    // Position bubble smartly inside viewport bounds
    const bw = Math.min(344, window.innerWidth - 24);
    const bh = 166;
    let bx = r.left + r.width / 2 - bw / 2;
    bx = Math.max(12, Math.min(window.innerWidth - bw - 12, bx));
    let by = r.bottom + 18;
    if (by + bh > window.innerHeight - 16) {
      by = Math.max(16, r.top - bh - 18);
    }
    bubble.style.left = `${bx.toFixed(0)}px`;
    bubble.style.top = `${by.toFixed(0)}px`;

    if (speak) {
      speakCompanion(step.text, meta.id);
    }
  }

  function startGuidedTour() {
    if (state.mode !== "stage") setAppMode("stage");
    if (state.stageView !== "orbit") closeShowcase();
    state.tourActive = true;
    state.tourStep = 0;
    const layer = $("#roam-layer");
    if (layer) layer.hidden = false;
    requestAnimationFrame(() => positionTourStep(0, true));
  }

  function nextTourStep() {
    if (!state.tourActive) return;
    if (state.tourStep >= TOUR_STEPS.length - 1) {
      stopGuidedTour();
      cueCompanion("cheer", `${COMPANIONS[state.companion].short}: Tuyệt vời! Bạn đã sẵn sàng ra sân rồi đó!`);
      playCompanionChime(state.companion);
      return;
    }
    state.tourStep += 1;
    positionTourStep(state.tourStep, true);
  }

  function replayTourVoice() {
    const step = TOUR_STEPS[state.tourStep];
    if (step) speakCompanion(step.text, state.companion);
  }

  function stopGuidedTour() {
    state.tourActive = false;
    stopSpeaking();
    const spot = $("#tour-spotlight");
    const bubble = $("#tour-bubble");
    if (spot) spot.hidden = true;
    if (bubble) bubble.hidden = true;
    roamActors.forEach((a) => a.el.classList.remove("is-tour-leaping"));
    const layer = $("#roam-layer");
    if (layer && !state.roamEnabled) layer.hidden = true;
  }

  // ------------------------------------------------------------------------
  // BOOT
  // ------------------------------------------------------------------------
  buildOrbitDOM();
  bindInteractiveGestures();
  bindControls();
  bindCursorTrailAndShield();
  resizeFxCanvases();
  resetAmbientParticles();
  initRoamingCompanions();
  requestAnimationFrame(tickAmbientFx);
  requestAnimationFrame(tickFxOverlay);
  setCompanion(state.companion, false);
  selectSport(1, false);
  layoutOrbit(state.visualPos);
  renderIntents();
  hydrateFromEdge(state.city);
  setTimeout(() => cueCompanion("wave", COMPANIONS[state.companion].greeting), 650);
})();
