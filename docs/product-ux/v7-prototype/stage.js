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
  // 3. PROCEDURAL TACTILE MECHANICAL SFX (Web Audio API — opt-in only)
  // ------------------------------------------------------------------------
  let audioCtx = null;
  let sfxEnabled = false;

  function playMechanicalTick(accent = false) {
    if (!sfxEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = accent ? "triangle" : "sine";
      osc.frequency.setValueAtTime(accent ? 680 : 1240, now);
      osc.frequency.exponentialRampToValueAtTime(accent ? 260 : 420, now + (accent ? 0.065 : 0.028));
      gain.gain.setValueAtTime(accent ? 0.08 : 0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (accent ? 0.07 : 0.03));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + (accent ? 0.075 : 0.032));
    } catch {
      // Ignore Web Audio blocks gracefully
    }
  }

  // ------------------------------------------------------------------------
  // 4. APPLICATION STATE & CLOUDFLARE EDGE CLIENT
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

  const COMPANIONS = {
    pino: { id: "pino", short: "Pino", full: "Trợ lý Pino", greeting: "Pino: Lướt ngang để xoay 9 môn nhé!" },
    bibi: { id: "bibi", short: "Bibi", full: "Trợ lý Bibi", greeting: "Bibi: Hôm nay mình ra sân môn nào đây?" },
    kiko: { id: "kiko", short: "Kiko", full: "Trợ lý Kiko", greeting: "Kiko: Chọn nhanh môn rồi chốt suất ngay nhé!" },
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
  const savedPalette = readSavedPref("sportmap:v7:palette", "emerald");
  const savedTheme = readSavedPref("sportmap:v7:theme", "light");
  document.documentElement.dataset.palette = savedPalette;
  document.documentElement.dataset.theme = savedTheme;
  document.documentElement.dataset.mascotCompanion = initialCompanion;

  const CITY_LABELS = { hcm: "TP.HCM", hn: "Hà Nội", dn: "Đà Nẵng" };
  const initialParams = new URLSearchParams(window.location.search);
  const initialCity = CITY_LABELS[initialParams.get("city")] ? initialParams.get("city") : "hcm";

  const state = {
    mode: "stage",          // "stage" | "list" | "onboarding"
    listTab: "games",       // "games" | "intents"
    stageView: "orbit",     // "orbit" | "showcase"
    panelTab: "slots",      // "slots" | "chat"
    scenario: "ready",      // "ready" | "empty"
    companion: initialCompanion,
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

    if (announce) {
      playMechanicalTick(true);
      cueCompanion("wave", meta.greeting);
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
      card.innerHTML = `
        <div>
          <div class="game-card-top">
            <span class="meta-badge">${g.format}</span>
            <span class="meta-badge is-neutral">${g.sourceBadge}</span>
          </div>
          <h3>${g.title}</h3>
          <p>${g.time} · ${g.venue}</p>
          <p style="margin-top:4px;color:var(--sm-primary);font-weight:600">${g.level}</p>
        </div>
        <div class="game-card-foot">
          <span class="seats-pill">${joined ? (joined.waitlist ? "Đã vào hàng chờ" : "✓ Bạn đã gửi yêu cầu") : openSeats > 0 ? `Còn ${openSeats}/${g.totalSeats} suất` : "Đã đầy · Có hàng chờ"}</span>
          <button type="button" class="hud-ghost-pill" data-open-match="${idx}">Mở tủ 3D →</button>
        </div>
      `;
      card.querySelector("[data-open-match]").addEventListener("click", () => {
        if (state.mode !== "stage") setAppMode("stage");
        openShowcase(idx);
        arenaStage.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
      const top = document.createElement("div");
      top.innerHTML = `<span class="meta-badge">${sport ? sport.label : item.sportId}</span> <span class="meta-badge is-neutral">${item.areaLabel}</span>`;
      const h3 = document.createElement("h3");
      h3.textContent = item.title;
      const meta = document.createElement("p");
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
      btn.addEventListener("click", async () => {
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
      foot.append(countSpan, btn);
      card.append(top, foot);
      grid.appendChild(card);
    });
  }

  // ------------------------------------------------------------------------
  // 10. EDITORIAL SHARE POSTER MODAL + REAL PNG CANVAS EXPORT (A05 PRIVACY-SAFE)
  // ------------------------------------------------------------------------
  function buildShareUrl(match, sport) {
    const base = window.location.protocol === "file:"
      ? "https://sportmap-v7.kiostore.workers.dev/"
      : `${window.location.origin}${window.location.pathname}`;
    return `${base}?city=${encodeURIComponent(state.city)}&sport=${encodeURIComponent(sport.id)}&game=${encodeURIComponent(match.id)}`;
  }

  function downloadPosterPng(match, sport) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue("--sm-stage-bg").trim() || "#f2f4f3";
    const fg = cs.getPropertyValue("--sm-text").trim() || "#111c19";
    const muted = cs.getPropertyValue("--sm-muted").trim() || "#52665f";
    const primary = cs.getPropertyValue("--sm-primary").trim() || "#006b50";
    const surface = cs.getPropertyValue("--sm-surface").trim() || "#ffffff";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 600);

    // Subtle gallery card surface
    ctx.fillStyle = surface;
    ctx.beginPath();
    ctx.roundRect(42, 42, 996, 516, 36);
    ctx.fill();

    // Accent pill
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.roundRect(84, 86, 290, 44, 22);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`${sport.label.toUpperCase()} · ${CITY_LABELS[state.city] || "VN"}`, 108, 115);

    // Title wrap
    ctx.fillStyle = fg;
    ctx.font = "800 38px 'Segoe UI', system-ui, sans-serif";
    const words = match.title.split(" ");
    let line = "";
    let y = 196;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 880 && line) {
        ctx.fillText(line, 84, y);
        line = w;
        y += 50;
        if (y > 296) break;
      } else {
        line = test;
      }
    }
    if (line && y <= 310) ctx.fillText(line, 84, y);

    // Meta rows
    ctx.fillStyle = muted;
    ctx.font = "600 24px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`⏰  ${match.time}`, 84, 344);
    ctx.fillText(`📍  ${match.venue} (${match.sourceBadge})`, 84, 388);
    ctx.fillText(`🎯  ${match.format} · ${match.level}`, 84, 432);

    const openNow = Math.max(0, match.totalSeats - match.filledSeats);
    ctx.fillStyle = primary;
    ctx.font = "800 24px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(
      openNow > 0 ? `✓ Còn ${openNow}/${match.totalSeats} suất trống · ${match.feeNote}` : `⏳ Kèo đã đầy · Mở danh sách chờ`,
      84,
      482
    );

    // Footer (privacy-safe public link only)
    ctx.fillStyle = muted;
    ctx.font = "600 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`SportMap V7 · Link công khai (không lộ SĐT/danh sách người chơi)`, 84, 530);

    const link = document.createElement("a");
    link.download = `sportmap-${match.id}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function openPosterDialog() {
    const sport = getActiveSport();
    const games = getFilteredGames(sport);
    const match = games[state.activeMatchIdx];
    if (!match) return;
    const openNow = Math.max(0, match.totalSeats - match.filledSeats);
    const shareUrl = buildShareUrl(match, sport);

    $("#poster-preview").innerHTML = `
      <div class="poster-card">
        <div>
          <span class="meta-badge">${sport.label} · ${match.format}</span>
          <h4>${match.title}</h4>
          <p><strong>${match.time}</strong></p>
          <p>${match.venue} (${match.sourceBadge})</p>
          <span class="meta-badge is-neutral">${openNow > 0 ? `Còn ${openNow}/${match.totalSeats} suất` : "Đang mở hàng chờ"} · ${match.level}</span>
        </div>
        <div class="poster-art">${renderArtifact(sport.id)}</div>
        <div class="poster-footer">
          <span>SportMap · Link công khai</span>
          <span>${shareUrl.replace(/^https?:\/\//, "").slice(0, 46)}</span>
        </div>
      </div>
    `;
    $("#poster-dialog").showModal();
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

    // Poster & Real PNG Export + Clipboard Deep Link
    $("#btn-open-poster").addEventListener("click", openPosterDialog);
    $("#btn-close-poster").addEventListener("click", () => $("#poster-dialog").close());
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
    $("#btn-download-poster").addEventListener("click", () => {
      const sport = getActiveSport();
      const match = getFilteredGames(sport)[state.activeMatchIdx];
      if (!match) return;
      downloadPosterPng(match, sport);
      showToast("Đã tải ảnh thẻ kèo PNG (an toàn chia sẻ Facebook/Zalo)!");
    });

    // Map Modal
    const openMapModal = () => {
      $("#mock-map-pin").textContent = `📍 Sân công cộng ${getActiveSport().label} · ${CITY_LABELS[state.city]} (bán kính 5 km)`;
      $("#map-dialog").showModal();
    };
    $("#btn-map-sim").addEventListener("click", openMapModal);
    $("#mnav-map").addEventListener("click", openMapModal);
    $("#btn-close-map").addEventListener("click", () => $("#map-dialog").close());
    $("#btn-apply-map").addEventListener("click", () => $("#map-dialog").close());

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
    });

    // 5 Palettes & Light/Dark inside Companion Popover
    document.querySelectorAll("[data-palette-btn]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.paletteBtn === savedPalette);
      btn.addEventListener("click", () => {
        const pal = btn.dataset.paletteBtn;
        document.documentElement.dataset.palette = pal;
        savePref("sportmap:v7:palette", pal);
        document.querySelectorAll("[data-palette-btn]").forEach((b) =>
          b.classList.toggle("is-active", b.dataset.paletteBtn === pal)
        );
        playMechanicalTick(false);
      });
    });

    document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.themeBtn === savedTheme));
      btn.addEventListener("click", () => {
        const theme = btn.dataset.themeBtn;
        document.documentElement.dataset.theme = theme;
        savePref("sportmap:v7:theme", theme);
        document.querySelectorAll("[data-theme-btn]").forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.themeBtn === theme))
        );
        playMechanicalTick(false);
      });
    });

    $("#ctrl-sfx").addEventListener("click", () => {
      sfxEnabled = !sfxEnabled;
      $("#ctrl-sfx").setAttribute("aria-pressed", String(sfxEnabled));
      $("#ctrl-sfx").textContent = sfxEnabled ? "♪ Âm thanh: Bật" : "♪ Âm thanh: Tắt";
      if (sfxEnabled) playMechanicalTick(true);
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

    window.addEventListener("resize", () => layoutOrbit(state.visualPos));
  }

  // ------------------------------------------------------------------------
  // BOOT
  // ------------------------------------------------------------------------
  buildOrbitDOM();
  bindInteractiveGestures();
  bindControls();
  setCompanion(state.companion, false);
  selectSport(1, false);
  layoutOrbit(state.visualPos);
  renderIntents();
  hydrateFromEdge(state.city);
  setTimeout(() => cueCompanion("wave", COMPANIONS[state.companion].greeting), 600);
})();
