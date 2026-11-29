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
          <radialGradient id="fbLeather" cx="32%" cy="26%" r="72%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="52%" stop-color="#edf2ef"/>
            <stop offset="84%" stop-color="#c3d0c9"/>
            <stop offset="100%" stop-color="#7f9188"/>
          </radialGradient>
          <radialGradient id="fbPanel" cx="35%" cy="28%" r="75%">
            <stop offset="0%" stop-color="#334155"/>
            <stop offset="55%" stop-color="#111827"/>
            <stop offset="100%" stop-color="#020617"/>
          </radialGradient>
          <radialGradient id="fbRim" cx="72%" cy="76%" r="55%">
            <stop offset="0%" stop-color="#34d399" stop-opacity=".28"/>
            <stop offset="100%" stop-color="#34d399" stop-opacity="0"/>
          </radialGradient>
          <clipPath id="fbClip"><circle cx="110" cy="96" r="68"/></clipPath>
        </defs>
        <!-- Photorealistic Match Soccer Ball -->
        <circle cx="110" cy="96" r="68" fill="url(#fbLeather)" stroke="#94a3b8" stroke-width="1.2"/>
        <circle cx="110" cy="96" r="68" fill="url(#fbRim)"/>
        <g clip-path="url(#fbClip)">
          <!-- Hex seam grooves -->
          <path d="M110 68V34M135 85L168 74M125 114L147 144M95 114L73 144M85 85L52 74" stroke="#64748b" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M110 34L142 46L168 74L165 114L147 144L110 156L73 144L55 114L52 74L78 46Z" fill="none" stroke="#94a3b8" stroke-width="1.5" opacity=".75"/>
          <!-- Center shaded pentagon -->
          <polygon points="110,67 136,85 126,115 94,115 84,85" fill="url(#fbPanel)" stroke="#0f172a" stroke-width="1.5"/>
          <!-- Perimeter 3D foreshortened pentagons -->
          <polygon points="110,20 132,34 123,45 97,45 88,34" fill="url(#fbPanel)"/>
          <polygon points="174,64 184,92 169,112 155,96 159,74" fill="url(#fbPanel)"/>
          <polygon points="46,64 61,74 65,96 51,112 36,92" fill="url(#fbPanel)"/>
          <polygon points="148,136 164,148 148,166 126,160 131,142" fill="url(#fbPanel)"/>
          <polygon points="72,136 89,142 94,160 72,166 56,148" fill="url(#fbPanel)"/>
          <!-- Studio specular reflection & subtle stitching highlights -->
          <ellipse cx="84" cy="58" rx="22" ry="11" transform="rotate(-30 84 58)" fill="#ffffff" opacity=".76"/>
          <ellipse cx="76" cy="52" rx="9" ry="4" transform="rotate(-30 76 52)" fill="#ffffff" opacity=".92"/>
          <path d="M98 73L122 73" stroke="#94a3b8" stroke-width="1" opacity=".35"/>
        </g>
        <circle cx="110" cy="96" r="67.5" fill="none" stroke="#ffffff" stroke-opacity=".32" stroke-width="1.4"/>
      </svg>`,

    badminton: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="bmGraphite" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#34d399"/>
            <stop offset="32%" stop-color="#0f766e"/>
            <stop offset="68%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#334155"/>
          </linearGradient>
          <linearGradient id="bmGrip" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#064e3b"/>
            <stop offset="50%" stop-color="#10b981"/>
            <stop offset="100%" stop-color="#022c22"/>
          </linearGradient>
          <linearGradient id="bmFeather" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="72%" stop-color="#e2e8f0"/>
            <stop offset="100%" stop-color="#94a3b8"/>
          </linearGradient>
          <radialGradient id="bmCork" cx="35%" cy="32%" r="70%">
            <stop offset="0%" stop-color="#fef9c3"/>
            <stop offset="55%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#92400e"/>
          </radialGradient>
        </defs>
        <!-- Pro Isometric Graphite Badminton Racket -->
        <g transform="translate(94 94) rotate(-35)">
          <ellipse cx="0" cy="-28" rx="42" ry="55" fill="#ffffff" fill-opacity=".14" stroke="url(#bmGraphite)" stroke-width="7.5"/>
          <ellipse cx="0" cy="-28" rx="42" ry="55" stroke="#a7f3d0" stroke-width="1.3" stroke-dasharray="36 220" stroke-dashoffset="-12" opacity=".85"/>
          <!-- High-tension string bed -->
          <g stroke="#e2e8f0" stroke-width=".95" opacity=".52">
            <line x1="-28" y1="-68" x2="-28" y2="12"/><line x1="-20" y1="-76" x2="-20" y2="20"/>
            <line x1="-12" y1="-81" x2="-12" y2="25"/><line x1="-4" y1="-83" x2="-4" y2="27"/>
            <line x1="4" y1="-83" x2="4" y2="27"/><line x1="12" y1="-81" x2="12" y2="25"/>
            <line x1="20" y1="-76" x2="20" y2="20"/><line x1="28" y1="-68" x2="28" y2="12"/>
            <line x1="-35" y1="-60" x2="35" y2="-60"/><line x1="-40" y1="-48" x2="40" y2="-48"/>
            <line x1="-42" y1="-36" x2="42" y2="-36"/><line x1="-42" y1="-24" x2="42" y2="-24"/>
            <line x1="-40" y1="-12" x2="40" y2="-12"/><line x1="-35" y1="0" x2="35" y2="0"/>
            <line x1="-26" y1="12" x2="26" y2="12"/>
          </g>
          <!-- Sculpted T-Joint, Shaft & Wrapped Cushion Grip -->
          <path d="M-8 25 L-3.5 34 H3.5 L8 25 Z" fill="#0f172a"/>
          <rect x="-3" y="32" width="6" height="40" rx="3" fill="#1e293b"/>
          <rect x="-2" y="32" width="1.6" height="40" fill="#94a3b8" opacity=".45"/>
          <path d="M-5 66 H5 L7 74 H-7 Z" fill="#0f172a"/>
          <rect x="-6.8" y="73" width="13.6" height="32" rx="4.5" fill="url(#bmGrip)"/>
          <path d="M-6.8 79 L6.8 83 M-6.8 86 L6.8 90 M-6.8 93 L6.8 97" stroke="#a7f3d0" stroke-width="1.3" opacity=".65"/>
          <rect x="-7.4" y="101" width="14.8" height="4.5" rx="2" fill="#0f172a"/>
        </g>
        <!-- Realistic Goose-Feather Shuttlecock -->
        <g transform="translate(154 102) rotate(26)">
          <!-- Overlapping individual feathers -->
          <path d="M-21 -30 C-18 -34 -12 -34 -9 -29 L-4 10 H-10 Z" fill="url(#bmFeather)" stroke="#94a3b8" stroke-width=".9"/>
          <path d="M-12 -32 C-8 -36 -2 -36 1 -31 L1 10 H-5 Z" fill="#ffffff" stroke="#94a3b8" stroke-width=".9"/>
          <path d="M-1 -32 C3 -36 9 -36 12 -31 L6 10 H0 Z" fill="url(#bmFeather)" stroke="#94a3b8" stroke-width=".9"/>
          <path d="M9 -30 C13 -34 19 -34 21 -29 L10 10 H5 Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width=".9"/>
          <!-- Stitched silk thread rings -->
          <path d="M-15 -14 Q0 -11 15 -14" stroke="#10b981" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M-12 -4 Q0 -1.5 12 -4" stroke="#0f766e" stroke-width="2" stroke-linecap="round"/>
          <rect x="-11" y="6" width="22" height="5" rx="2" fill="#059669"/>
          <!-- Rounded PU Cork Base -->
          <path d="M-11 10 H11 C11 22 6 29 0 29 C-6 29 -11 22 -11 10 Z" fill="url(#bmCork)" stroke="#78350f" stroke-width="1"/>
          <ellipse cx="-4" cy="18" rx="3.2" ry="5" transform="rotate(-14 -4 18)" fill="#ffffff" opacity=".42"/>
        </g>
      </svg>`,

    pickleball: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="pbCarbon" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#334155"/>
            <stop offset="48%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#020617"/>
          </linearGradient>
          <linearGradient id="pbRim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fb923c"/>
            <stop offset="50%" stop-color="#ea580c"/>
            <stop offset="100%" stop-color="#9a3412"/>
          </linearGradient>
          <radialGradient id="pbBall3d" cx="32%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#fef9c3"/>
            <stop offset="52%" stop-color="#84cc16"/>
            <stop offset="100%" stop-color="#3f6212"/>
          </radialGradient>
        </defs>
        <!-- Pro Raw-Carbon Pickleball Paddle -->
        <g transform="translate(94 96) rotate(-24)">
          <rect x="-46" y="-66" width="92" height="106" rx="24" fill="url(#pbCarbon)" stroke="url(#pbRim)" stroke-width="5.5"/>
          <!-- Subtle carbon weave & sweet-spot graphic -->
          <path d="M-36 -38H36M-40 -22H40M-40 -6H40M-36 10H36" stroke="#ffffff" stroke-opacity=".08" stroke-width="1.2"/>
          <path d="M-24 -52V24M0 -56V28M24 -52V24" stroke="#ffffff" stroke-opacity=".08" stroke-width="1.2"/>
          <circle cx="0" cy="-14" r="20" stroke="#84cc16" stroke-width="2" opacity=".75"/>
          <circle cx="0" cy="-14" r="8" stroke="#fb923c" stroke-width="1.8" opacity=".85"/>
          <!-- Gloss sheen across paddle face -->
          <path d="M-36 -54 L26 -54 L-36 6 Z" fill="#ffffff" opacity=".08"/>
          <!-- Ergonomic Cushioned Handle -->
          <path d="M-11 40 H11 L9 84 C9 89 5 92 0 92 C-5 92 -9 89 -9 84 Z" fill="#1e293b" stroke="#475569" stroke-width="1.2"/>
          <path d="M-10 48 L10 53 M-10 58 L10 63 M-9.5 68 L9.5 73 M-9 78 L9 82" stroke="#94a3b8" stroke-width="2" opacity=".72"/>
          <rect x="-11" y="40" width="22" height="5" rx="2" fill="#f97316"/>
        </g>
        <!-- Realistic 3D Recessed-Hole Pickleball -->
        <g transform="translate(158 112)">
          <circle cx="0" cy="0" r="30" fill="url(#pbBall3d)" stroke="#365314" stroke-width="1.4"/>
          <circle cx="-11" cy="-10" r="4" fill="#1a2e05" stroke="#d9f99d" stroke-width=".9"/>
          <circle cx="6" cy="-12" r="3.8" fill="#1a2e05" stroke="#d9f99d" stroke-width=".9"/>
          <circle cx="15" cy="1" r="3.8" fill="#1a2e05" stroke="#d9f99d" stroke-width=".9"/>
          <circle cx="-1" cy="4" r="4.3" fill="#1a2e05" stroke="#d9f99d" stroke-width=".9"/>
          <circle cx="-15" cy="8" r="3.6" fill="#1a2e05" stroke="#d9f99d" stroke-width=".9"/>
          <circle cx="8" cy="15" r="3.5" fill="#1a2e05" stroke="#d9f99d" stroke-width=".9"/>
          <ellipse cx="-10" cy="-18" rx="8" ry="3.8" transform="rotate(-24 -10 -18)" fill="#ffffff" opacity=".62"/>
        </g>
      </svg>`,

    tennis: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="tnFrame" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#475569"/>
            <stop offset="45%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#1e293b"/>
          </linearGradient>
          <radialGradient id="tnBall3d" cx="32%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#f7fee7"/>
            <stop offset="42%" stop-color="#bef264"/>
            <stop offset="82%" stop-color="#65a30d"/>
            <stop offset="100%" stop-color="#365314"/>
          </radialGradient>
        </defs>
        <!-- Pro Aerodynamic Tennis Racket -->
        <g transform="translate(92 94) rotate(-33)">
          <ellipse cx="0" cy="-24" rx="44" ry="57" fill="#ffffff" fill-opacity=".12" stroke="url(#tnFrame)" stroke-width="9"/>
          <ellipse cx="0" cy="-24" rx="44" ry="57" stroke="#bef264" stroke-width="2.5" stroke-dasharray="40 160" stroke-dashoffset="-14"/>
          <g stroke="#e2e8f0" stroke-width="1" opacity=".48">
            <line x1="-28" y1="-68" x2="-28" y2="20"/><line x1="-18" y1="-76" x2="-18" y2="28"/>
            <line x1="-9" y1="-80" x2="-9" y2="32"/><line x1="0" y1="-81" x2="0" y2="33"/>
            <line x1="9" y1="-80" x2="9" y2="32"/><line x1="18" y1="-76" x2="18" y2="28"/>
            <line x1="28" y1="-68" x2="28" y2="20"/>
            <line x1="-38" y1="-54" x2="38" y2="-54"/><line x1="-43" y1="-40" x2="43" y2="-40"/>
            <line x1="-44" y1="-26" x2="44" y2="-26"/><line x1="-43" y1="-12" x2="43" y2="-12"/>
            <line x1="-38" y1="2" x2="38" y2="2"/><line x1="-29" y1="16" x2="29" y2="16"/>
          </g>
          <!-- Open Throat Y-Bridge -->
          <path d="M-20 26 L-7 56 H7 L20 26" stroke="#0f172a" stroke-width="7" stroke-linejoin="round"/>
          <line x1="-15" y1="30" x2="15" y2="30" stroke="#bef264" stroke-width="3"/>
          <!-- Leather Overgrip -->
          <rect x="-7.5" y="55" width="15" height="46" rx="5" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.3"/>
          <path d="M-7.5 63L7.5 67M-7.5 72L7.5 76M-7.5 81L7.5 85M-7.5 90L7.5 94" stroke="#cbd5e1" stroke-width="1.8"/>
        </g>
        <!-- Fuzzy Optic-Yellow Match Tennis Ball -->
        <g transform="translate(154 112)">
          <circle cx="0" cy="0" r="32" fill="url(#tnBall3d)" stroke="#3f6212" stroke-width="1.4"/>
          <path d="M-22 -22 C-7 -8 -7 8 -22 22" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
          <path d="M22 -22 C7 -8 7 8 22 22" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
          <ellipse cx="-10" cy="-16" rx="9" ry="4.5" transform="rotate(-26 -10 -16)" fill="#ffffff" opacity=".56"/>
        </g>
      </svg>`,

    basketball: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="bkLeather" cx="32%" cy="26%" r="72%">
            <stop offset="0%" stop-color="#fed7aa"/>
            <stop offset="32%" stop-color="#f97316"/>
            <stop offset="72%" stop-color="#c2410c"/>
            <stop offset="100%" stop-color="#581c0c"/>
          </radialGradient>
          <clipPath id="bkClip"><circle cx="110" cy="86" r="61"/></clipPath>
        </defs>
        <!-- Pro Steel Rim & Nylon Net -->
        <ellipse cx="110" cy="148" rx="64" ry="15" stroke="#dc2626" stroke-width="6"/>
        <ellipse cx="110" cy="147" rx="62" ry="13.5" stroke="#fca5a5" stroke-width="1.2" opacity=".55"/>
        <path d="M60 152L76 178M84 159L94 182M110 162V184M136 159L126 182M160 152L144 178M68 164L96 172M152 164L124 172" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round" opacity=".76"/>
        <!-- Photorealistic Pebbled Basketball -->
        <circle cx="110" cy="86" r="61" fill="url(#bkLeather)" stroke="#431407" stroke-width="1.6"/>
        <g clip-path="url(#bkClip)">
          <path d="M48 86 H172" stroke="#1c0a04" stroke-width="3.6"/>
          <path d="M110 24 V148" stroke="#1c0a04" stroke-width="3.6"/>
          <path d="M70 36 C95 64 95 108 70 136" stroke="#1c0a04" stroke-width="3.6" fill="none"/>
          <path d="M150 36 C125 64 125 108 150 136" stroke="#1c0a04" stroke-width="3.6" fill="none"/>
          <!-- Specular channel highlights -->
          <path d="M48 84 H172" stroke="#fdba74" stroke-width=".9" opacity=".45"/>
          <ellipse cx="86" cy="54" rx="20" ry="11" transform="rotate(-28 86 54)" fill="#ffffff" opacity=".36"/>
          <ellipse cx="78" cy="48" rx="8" ry="4" transform="rotate(-28 78 48)" fill="#ffffff" opacity=".52"/>
        </g>
      </svg>`,

    billiards: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="biObsidian" cx="30%" cy="24%" r="72%">
            <stop offset="0%" stop-color="#64748b"/>
            <stop offset="28%" stop-color="#1e293b"/>
            <stop offset="62%" stop-color="#090d16"/>
            <stop offset="100%" stop-color="#000000"/>
          </radialGradient>
          <radialGradient id="biRedBall" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#fca5a5"/>
            <stop offset="48%" stop-color="#dc2626"/>
            <stop offset="100%" stop-color="#7f1d1d"/>
          </radialGradient>
          <linearGradient id="biMaple" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#78350f"/>
            <stop offset="42%" stop-color="#d97706"/>
            <stop offset="86%" stop-color="#fef3c7"/>
            <stop offset="100%" stop-color="#ffffff"/>
          </linearGradient>
        </defs>
        <!-- Secondary Crimson 3-Ball behind -->
        <circle cx="152" cy="112" r="32" fill="url(#biRedBall)" stroke="#450a0a" stroke-width="1.2"/>
        <circle cx="156" cy="112" r="12" fill="#ffffff"/>
        <text x="156" y="117" text-anchor="middle" fill="#0f172a" font-size="14" font-weight="800" font-family="sans-serif">3</text>
        <ellipse cx="141" cy="96" rx="9" ry="4.5" transform="rotate(-30 141 96)" fill="#ffffff" opacity=".48"/>
        <!-- Tapered Pro Maple Cue Stick -->
        <g transform="translate(106 132) rotate(-21)">
          <path d="M-92 -6 L82 -3 L82 3 L-92 6 Z" fill="url(#biMaple)"/>
          <rect x="76" y="-3" width="8" height="6" rx="1" fill="#f8fafc"/>
          <rect x="83" y="-3" width="5" height="6" rx="1.5" fill="#2563eb"/>
          <rect x="-92" y="-6" width="36" height="12" rx="3" fill="#0f172a"/>
        </g>
        <!-- Glossy Acrylic 8-Ball -->
        <circle cx="94" cy="84" r="58" fill="url(#biObsidian)" stroke="#475569" stroke-width="1.4"/>
        <circle cx="98" cy="86" r="23" fill="#f8fafc"/>
        <text x="98" y="96" text-anchor="middle" fill="#020617" font-size="28" font-weight="800" font-family="sans-serif">8</text>
        <!-- Curved window specular gloss -->
        <ellipse cx="68" cy="52" rx="18" ry="8.5" transform="rotate(-34 68 52)" fill="#ffffff" opacity=".52"/>
        <ellipse cx="62" cy="48" rx="7" ry="3" transform="rotate(-34 62 48)" fill="#ffffff" opacity=".88"/>
      </svg>`,

    running: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="runKnit" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f43f5e"/>
            <stop offset="55%" stop-color="#be123c"/>
            <stop offset="100%" stop-color="#4c0519"/>
          </linearGradient>
          <linearGradient id="runFoam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="68%" stop-color="#f1f5f9"/>
            <stop offset="100%" stop-color="#cbd5e1"/>
          </linearGradient>
        </defs>
        <!-- Modern Carbon-Plated Racing Super-Shoe -->
        <g transform="translate(108 104) rotate(-8)">
          <!-- Engineered mesh upper -->
          <path d="M-78 14 C-76 -18 -58 -38 -36 -44 C-22 -26 -2 -20 12 -36 C28 -10 52 -2 76 8 C86 12 90 20 84 30 H-78 Z" fill="url(#runKnit)" stroke="#fda4af" stroke-opacity=".45" stroke-width="1.3"/>
          <!-- Heel collar & pull tab -->
          <path d="M-66 -28 C-56 -38 -42 -42 -36 -44" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
          <!-- Dynamic aero wing stripe -->
          <path d="M-48 8 C-14 10 24 -4 66 12" stroke="#fef08a" stroke-width="6.5" stroke-linecap="round"/>
          <path d="M-40 14 C-8 14 24 4 58 16" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".7"/>
          <!-- Crisscross Laces -->
          <path d="M12 -24 L24 -14 M22 -17 L34 -8 M32 -10 L44 -2" stroke="#ffffff" stroke-width="3.4" stroke-linecap="round"/>
          <!-- Sculpted Thick Zoom-style Midsole -->
          <path d="M-84 18 H86 C92 30 84 42 62 44 H-58 C-76 44 -86 34 -84 18 Z" fill="url(#runFoam)" stroke="#94a3b8" stroke-width="1.4"/>
          <!-- Exposed Carbon Fiber Propulsion Plate -->
          <path d="M-38 33 C-6 27 28 28 54 35" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round"/>
          <!-- Rubber Waffle Outsole -->
          <path d="M-70 43 H66" stroke="#1e293b" stroke-width="3.8" stroke-dasharray="10 4" stroke-linecap="round"/>
        </g>
      </svg>`,

    cycling: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="cyCarbonRim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#334155"/>
            <stop offset="50%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#1e293b"/>
          </linearGradient>
          <linearGradient id="cyAero" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fb923c"/>
            <stop offset="100%" stop-color="#c2410c"/>
          </linearGradient>
        </defs>
        <!-- Deep-Section Carbon Road Bike Wheel + Disc Brake Rotor -->
        <g transform="translate(96 104)">
          <!-- Outer tire + classic tan sidewall -->
          <circle cx="0" cy="0" r="61" stroke="#0f172a" stroke-width="5.5"/>
          <circle cx="0" cy="0" r="57" stroke="#d97706" stroke-width="2.2"/>
          <!-- Deep carbon aero rim -->
          <circle cx="0" cy="0" r="51" stroke="url(#cyCarbonRim)" stroke-width="9.5"/>
          <circle cx="0" cy="0" r="51" stroke="#f59e0b" stroke-width="2" stroke-dasharray="26 54"/>
          <!-- Radial steel spokes -->
          <g stroke="#cbd5e1" stroke-width="1.2" opacity=".72">
            <line x1="-45" y1="0" x2="45" y2="0"/><line x1="0" y1="-45" x2="0" y2="45"/>
            <line x1="-32" y1="-32" x2="32" y2="32"/><line x1="32" y1="-32" x2="-32" y2="32"/>
            <line x1="-41" y1="-17" x2="41" y2="17"/><line x1="-41" y1="17" x2="41" y2="-17"/>
          </g>
          <!-- Metallic Disc Brake Rotor & Hub -->
          <circle cx="0" cy="0" r="19" fill="none" stroke="#94a3b8" stroke-width="3" stroke-dasharray="5 3"/>
          <circle cx="0" cy="0" r="10" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/>
          <circle cx="0" cy="0" r="4" fill="#f8fafc"/>
        </g>
        <!-- Sculpted Aero Road Helmet -->
        <g transform="translate(152 54) rotate(12)">
          <path d="M-36 10 C-34 -18 -8 -32 20 -26 C36 -22 44 -6 42 10 H-36 Z" fill="url(#cyAero)" stroke="#fed7aa" stroke-opacity=".5" stroke-width="1.2"/>
          <path d="M-16 -12 H14 M-4 -2 H22" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M-36 10 H42" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round"/>
        </g>
      </svg>`,

    swimming: `
      <svg viewBox="0 0 220 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="swMirror" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#a5f3fc"/>
            <stop offset="38%" stop-color="#0ea5e9"/>
            <stop offset="78%" stop-color="#1d4ed8"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
          <linearGradient id="swSplash" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity=".1"/>
            <stop offset="50%" stop-color="#7dd3fc" stop-opacity=".85"/>
            <stop offset="100%" stop-color="#38bdf8" stop-opacity=".1"/>
          </linearGradient>
        </defs>
        <!-- Water Ripples & Splash Droplets -->
        <ellipse cx="110" cy="144" rx="76" ry="15" stroke="url(#swSplash)" stroke-width="2.5"/>
        <ellipse cx="110" cy="144" rx="46" ry="8" stroke="#38bdf8" stroke-width="2" opacity=".65"/>
        <circle cx="46" cy="120" r="4" fill="#7dd3fc" opacity=".8"/>
        <circle cx="174" cy="114" r="5" fill="#bae6fd" opacity=".85"/>
        <circle cx="164" cy="128" r="2.8" fill="#38bdf8" opacity=".7"/>
        <!-- Mirrored Pro Competition Swim Goggles -->
        <g transform="translate(110 86) rotate(-5)">
          <path d="M-76 4 C-80 -28 -44 -44 0 -44 C44 -44 80 -28 76 4" stroke="#0f172a" stroke-width="7.5" stroke-linecap="round"/>
          <path d="M-76 4 C-78 -22 -42 -36 0 -36 C42 -36 78 -22 76 4" stroke="#38bdf8" stroke-width="2" opacity=".5"/>
          <path d="M-11 4 C-4 -3 4 -3 11 4" stroke="#f97316" stroke-width="6.5" stroke-linecap="round"/>
          <!-- Left Mirrored Polycarbonate Lens -->
          <rect x="-70" y="-20" width="60" height="40" rx="20" fill="url(#swMirror)" stroke="#f8fafc" stroke-width="4"/>
          <rect x="-65" y="-15" width="50" height="30" rx="15" fill="none" stroke="#bae6fd" stroke-opacity=".55" stroke-width="1.4"/>
          <!-- Right Mirrored Polycarbonate Lens -->
          <rect x="10" y="-20" width="60" height="40" rx="20" fill="url(#swMirror)" stroke="#f8fafc" stroke-width="4"/>
          <rect x="15" y="-15" width="50" height="30" rx="15" fill="none" stroke="#bae6fd" stroke-opacity=".55" stroke-width="1.4"/>
          <!-- Crisp Horizon Mirror Speculars -->
          <path d="M-55 -6 L-34 -12 M-50 4 L-38 0" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round" opacity=".82"/>
          <path d="M25 -6 L46 -12 M30 4 L42 0" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round" opacity=".82"/>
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

  const PALETTE_ORDER = [
    "fire",
    "coral",
    "rose",
    "pink",
    "fuchsia",
    "lightning",
    "indigo",
    "cobalt",
    "ice",
    "cyan",
    "teal",
    "wind",
    "forest",
    "lime",
    "yellow",
    "amber",
    "earth",
    "bronze",
    "silver",
    "obsidian",
  ];

  const DRAGON_PALETTES = {
    fire:      { id: "fire",      name: "Đỏ",          badge: "ĐỎ",       neon: "#ff4d4d", neon2: "#ff9c8f", bg1: "#1f0808", bg2: "#0a0303", card: "#1a0808", rgb: [255, 77, 77],   swatch: "linear-gradient(135deg,#ef4444,#ff9c8f)" },
    coral:     { id: "coral",     name: "Đỏ san hô",   badge: "SAN HÔ",   neon: "#ff6b7a", neon2: "#ffb8c0", bg1: "#21090d", bg2: "#0c0406", card: "#1c090d", rgb: [255, 107, 122], swatch: "linear-gradient(135deg,#e11d48,#ffb8c0)" },
    rose:      { id: "rose",      name: "Hồng đào",    badge: "HỒNG ĐÀO", neon: "#fb7185", neon2: "#fecdd3", bg1: "#210a10", bg2: "#0b0407", card: "#1c0a10", rgb: [251, 113, 133], swatch: "linear-gradient(135deg,#f43f5e,#fecdd3)" },
    pink:      { id: "pink",      name: "Hồng neon",   badge: "HỒNG",     neon: "#ff3ea5", neon2: "#ff9ed2", bg1: "#210817", bg2: "#0c0309", card: "#1d0815", rgb: [255, 62, 165],  swatch: "linear-gradient(135deg,#ec4899,#ff9ed2)" },
    fuchsia:   { id: "fuchsia",   name: "Tím hồng",    badge: "TÍM HỒNG", neon: "#e879f9", neon2: "#f5d0fe", bg1: "#1d0924", bg2: "#0a030d", card: "#190820", rgb: [232, 121, 249], swatch: "linear-gradient(135deg,#d946ef,#f5d0fe)" },
    lightning: { id: "lightning", name: "Tím",         badge: "TÍM",      neon: "#b574ff", neon2: "#e3c4ff", bg1: "#170b29", bg2: "#090412", card: "#190d2b", rgb: [181, 116, 255], swatch: "linear-gradient(135deg,#9333ea,#e3c4ff)" },
    indigo:    { id: "indigo",    name: "Chàm",        badge: "CHÀM",     neon: "#818cf8", neon2: "#c7d2fe", bg1: "#0c0e29", bg2: "#050614", card: "#0e102b", rgb: [129, 140, 248], swatch: "linear-gradient(135deg,#4f46e5,#c7d2fe)" },
    cobalt:    { id: "cobalt",    name: "Xanh coban",  badge: "COBAN",    neon: "#4f95ff", neon2: "#a8cbff", bg1: "#08142b", bg2: "#030914", card: "#0a172e", rgb: [79, 149, 255],  swatch: "linear-gradient(135deg,#2563eb,#a8cbff)" },
    ice:       { id: "ice",       name: "Xanh dương",  badge: "XANH",     neon: "#38bdf8", neon2: "#9ee8ff", bg1: "#081a29", bg2: "#040b12", card: "#0c1e2e", rgb: [56, 189, 248],  swatch: "linear-gradient(135deg,#0ea5e9,#9ee8ff)" },
    cyan:      { id: "cyan",      name: "Ngọc lam",    badge: "NGỌC LAM", neon: "#00e5ff", neon2: "#9cf6ff", bg1: "#051f26", bg2: "#020d11", card: "#072229", rgb: [0, 229, 255],   swatch: "linear-gradient(135deg,#06b6d4,#9cf6ff)" },
    teal:      { id: "teal",      name: "Xanh ngọc",   badge: "XANH NGỌC",neon: "#2dd4bf", neon2: "#99f6e4", bg1: "#06211f", bg2: "#020d0d", card: "#082422", rgb: [45, 212, 191],  swatch: "linear-gradient(135deg,#0d9488,#99f6e4)" },
    wind:      { id: "wind",      name: "Lục",         badge: "LỤC",      neon: "#2ee5a8", neon2: "#98fce0", bg1: "#072119", bg2: "#030e0b", card: "#0a221b", rgb: [46, 229, 168],  swatch: "linear-gradient(135deg,#10b981,#98fce0)" },
    forest:    { id: "forest",    name: "Xanh lá đậm", badge: "LÁ ĐẬM",   neon: "#4ade80", neon2: "#bbf7d0", bg1: "#082111", bg2: "#030d06", card: "#0a2413", rgb: [74, 222, 128],  swatch: "linear-gradient(135deg,#16a34a,#bbf7d0)" },
    lime:      { id: "lime",      name: "Vàng chanh",  badge: "CHANH",    neon: "#a3e635", neon2: "#d9f99d", bg1: "#162107", bg2: "#090d03", card: "#172408", rgb: [163, 230, 53],  swatch: "linear-gradient(135deg,#65a30d,#d9f99d)" },
    yellow:    { id: "yellow",    name: "Vàng",        badge: "VÀNG",     neon: "#facc15", neon2: "#fef08a", bg1: "#211b05", bg2: "#0d0a02", card: "#221c07", rgb: [250, 204, 21],  swatch: "linear-gradient(135deg,#eab308,#fef08a)" },
    amber:     { id: "amber",     name: "Hổ phách",    badge: "HỔ PHÁCH", neon: "#fbbf24", neon2: "#fde68a", bg1: "#211606", bg2: "#0d0902", card: "#211707", rgb: [251, 191, 36],  swatch: "linear-gradient(135deg,#d97706,#fde68a)" },
    earth:     { id: "earth",     name: "Cam",         badge: "CAM",      neon: "#ff922b", neon2: "#ffd18c", bg1: "#211206", bg2: "#0c0703", card: "#1f1208", rgb: [255, 146, 43],  swatch: "linear-gradient(135deg,#f97316,#ffd18c)" },
    bronze:    { id: "bronze",    name: "Nâu đồng",    badge: "NÂU ĐỒNG", neon: "#e09f67", neon2: "#f7d4b2", bg1: "#1f140c", bg2: "#0c0805", card: "#1d130b", rgb: [224, 159, 103], swatch: "linear-gradient(135deg,#a86432,#f7d4b2)" },
    silver:    { id: "silver",    name: "Trắng bạc",   badge: "BẠC",      neon: "#e2e8f0", neon2: "#ffffff", bg1: "#141922", bg2: "#080a0f", card: "#151a24", rgb: [226, 232, 240], swatch: "linear-gradient(135deg,#64748b,#f8fafc)" },
    obsidian:  { id: "obsidian",  name: "Đen than",    badge: "ĐEN THAN", neon: "#cbd5e1", neon2: "#ffffff", bg1: "#0d1016", bg2: "#040507", card: "#11151d", rgb: [203, 213, 225], swatch: "linear-gradient(135deg,#0f172a,#94a3b8)" },
  };
  const LEGACY_PALETTE_MAP = { emerald: "wind", forest: "forest", mint: "teal", ocean: "ice", ivory: "amber" };

  const COMPANIONS = {
    pino: {
      id: "pino",
      short: "Pino",
      full: "Trợ lý Pino · Lá Xanh",
      greeting: "Pino: Chào bạn! Chạm vào mình để chọn màu, mở hướng dẫn hoặc xoay 9 môn nhé!",
      slogan: "Ra sân vận động cùng Pino ngay nhé!",
      accent: "#2ee5a8",
    },
    bibi: {
      id: "bibi",
      short: "Bibi",
      full: "Trợ lý Bibi · Tia Lửa",
      greeting: "Bibi: Lên đồ chiến ngay thôi! Hôm nay mình cháy hết mình môn nào?",
      slogan: "Chốt suất liền tay — Bibi giữ chỗ cho bạn!",
      accent: "#ff922b",
    },
    kiko: {
      id: "kiko",
      short: "Kiko",
      full: "Trợ lý Kiko · Cực Quang",
      greeting: "Kiko: Mọi kèo thật đều hiển thị rõ suất trống. Chạm để xem ngay nhé!",
      slogan: "Quét QR cùng Kiko vào sân cực mượt!",
      accent: "#38bdf8",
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
    mode: "stage",          // "stage" | "list" | "activity" | "onboarding"
    listTab: "games",       // "games" | "venues" | "players" | "intents" | "groups"
    activityTab: "mine",    // "mine" | "recs"
    stageView: "orbit",     // "orbit" | "showcase"
    panelTab: "slots",      // "slots" | "chat" | "expenses" | "tools"
    scenario: "ready",      // "ready" | "empty"
    palette: savedPalette,
    theme: savedTheme,
    companion: initialCompanion,
    companionPose: "wave",
    posterBuddy: initialCompanion,
    roamEnabled: savedRoam,
    customCursor: savedCursor,
    bgmEnabled: false,
    tourActive: false,
    tourStep: 0,
    mapOpen: false,
    companionOpen: false,
    whisperTimer: null,
    poseTimer: null,
    city: initialCity,
    cityCenter: { lat: 10.776, lng: 106.688 },
    playCells: [],
    apiLive: false,
    authUser: null,
    myPartnerRequest: null,
    venueEvents: [],
    authTab: "login",
    inboxTab: "notifs",
    unreadNotifications: 0,
    pendingDmCount: 0,
    notifications: [],
    dmThreads: [],
    dmPeers: [],
    messengerSideTab: "threads",
    activeDmThreadId: null,
    draftDmPeer: null,
    messengerPollTimer: null,
    clientId: getOrCreateClientId(),
    displayName: readSavedName() || "Thành viên SportMap",
    profileVisibility: "hidden",
    profilePlayCell: "",
    profileSchedule: "",
    activeSportIdx: 1,      // Start on Badminton
    visualPos: 1,
    targetPos: 1,
    velocity: 0,
    activeQuickPick: null,
    searchQuery: "",
    timePreset: "all",      // "all" | "today" | "tomorrow" | "weekend"
    venueFilter: "",
    radiusActive: false,
    mapRadiusKm: 3,
    mapCoarseCenter: null,
    mapSelectedVenue: null,
    activeMatchIdx: 0,
    selectedSlotId: null,
    joinedGames: new Map(), // gameId -> { slotId, slotLabel, seats, waitlist, waitlistPosition, needsReconfirmation, attendanceStatus }
    venues: [],
    players: [],
    anonymousClusters: [],
    radar: null,
    groups: [],
    activity: { hosted: [], joined: [], waitlisted: [], groups: [], recommendations: [] },
    expensesByGame: new Map(),
    intents: [
      {
        id: "demo-intent-1",
        city: "hcm",
        sportId: "badminton",
        intentType: "session",
        areaLabel: "Quận 10",
        title: "Gom 4 người lập sân cầu lông tối Thứ 4",
        timeWindow: "19:30–21:30 · Thứ 4",
        levelNote: "Mức TB – TB+",
        creatorName: "Thành Đạt",
        interestCount: 3,
        interestedByMe: false,
      },
      {
        id: "demo-intent-2",
        city: "hcm",
        sportId: "pickleball",
        intentType: "regular",
        areaLabel: "Thủ Đức",
        title: "Tuyển người đánh Social Pickleball cuối tuần",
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
    pendingChatCode: initialParams.get("chat") || null,
    dmFriendCode: "",
    dmDiscoverable: false,
    lastKnownDmCount: 0,
  };

  function foldVi(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .trim();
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

  function formatVnd(amount) {
    return `${Number(amount || 0).toLocaleString("vi-VN")} đ`;
  }

  async function apiRequest(path, options = {}) {
    if (window.location.protocol === "file:") {
      throw new Error("OFFLINE_FILE_MODE");
    }
    const res = await fetch(path, {
      credentials: "same-origin",
      ...options,
      headers: {
        "Content-Type": "application/json",
        "X-Client-Id": state.clientId,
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
    if (game.status === "cancelled") {
      sport.games = sport.games.filter((g) => g.id !== game.id);
      return;
    }
    const idx = sport.games.findIndex((g) => g.id === game.id);
    if (idx >= 0) sport.games[idx] = game;
    else sport.games.unshift(game);
  }

  function syncHeaderAuthAndBadges() {
    const authBtn = $("#btn-open-auth");
    const authLabel = $("#hdr-auth-label");
    if (authBtn && authLabel) {
      if (state.authUser) {
        const r = roleOf(state.authUser);
        authBtn.classList.add("is-signed-in");
        authBtn.dataset.role = r;
        const prefix = r === "admin" ? "👑 " : r === "partner" ? "🤝 " : "";
        authLabel.textContent = `${prefix}${state.authUser.displayName}`;
      } else {
        authBtn.classList.remove("is-signed-in");
        authBtn.dataset.role = "guest";
        authLabel.textContent = "Đăng nhập";
      }
    }
    const evCountEl = $("#venue-events-count");
    if (evCountEl) evCountEl.textContent = String((state.venueEvents || []).length);
    const badge = $("#inbox-unread-badge");
    if (badge) {
      badge.hidden = !state.unreadNotifications;
      badge.textContent = state.unreadNotifications > 9 ? "9+" : String(state.unreadNotifications || 0);
    }
    const chatBadge = $("#chat-unread-badge");
    if (chatBadge) {
      const dmNotifCount = (state.notifications || []).filter(
        (n) => !n.isRead && (n.kind === "dm_request" || n.kind === "dm_message" || n.kind === "dm_accepted")
      ).length;
      const count = Math.max(Number(state.pendingDmCount || 0), dmNotifCount);
      chatBadge.hidden = count <= 0;
      chatBadge.textContent = count > 9 ? "9+" : String(count);
    }
  }

  function populatePlayCellSelects() {
    const cells = state.playCells || [];
    const targets = [$("#onboarding-playcell"), $("#radar-cell-select")];
    targets.forEach((sel) => {
      if (!sel) return;
      const cur = sel.value || state.profilePlayCell;
      sel.innerHTML = "";
      cells.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = c.label;
        sel.appendChild(opt);
      });
      if (cur && cells.some((c) => c.id === cur)) sel.value = cur;
      else if (cells[0]) sel.value = cells[0].id;
    });
  }

  function populateVenueDatalist() {
    const dl = $("#venue-datalist");
    if (!dl) return;
    dl.innerHTML = "";
    (state.venues || []).forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v.name;
      dl.appendChild(opt);
    });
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
      state.cityCenter = data.cityCenter || state.cityCenter;
      state.playCells = data.playCells || [];
      state.venues = data.venues || [];
      state.groups = data.groups || [];
      state.venueEvents = data.venueEvents || [];
      state.authUser = data.authUser || null;
      state.unreadNotifications = Number(data.unreadNotifications || 0);
      state.pendingDmCount = Number(data.pendingDmCount || 0);
      if (state.authUser) refreshMyPartnerRequest().then(() => { if ($("#auth-dialog")?.open) syncAuthDialogView(); });
      else state.myPartnerRequest = null;

      if (state.authUser?.displayName) {
        state.displayName = state.authUser.displayName;
        saveLocalName(state.displayName);
      }

      if ($("#ctrl-city")) $("#ctrl-city").value = state.city;
      if (dot) dot.classList.add("is-live");
      if (statusText) {
        statusText.textContent = `Edge Live · ${data.cityLabel} (${data.stats.totalGames} kèo · ${data.stats.totalVenues || state.venues.length} sân)`;
      }

      // Replace city games cleanly per sport & sync real venue counts per sport
      const grouped = new Map(SPORTS.map((s) => [s.id, []]));
      for (const g of data.games || []) {
        if (grouped.has(g.sportId)) grouped.get(g.sportId).push(g);
      }
      for (const s of SPORTS) {
        s.games = grouped.get(s.id) || [];
        const vc = state.venues.filter((v) => v.sports.includes(s.id)).length;
        if (vc > 0) s.venueCount = vc;
      }

      // Sync user participations from Durable Object SQLite
      state.joinedGames.clear();
      for (const p of data.myParticipations || []) {
        state.joinedGames.set(p.gameId, {
          slotId: p.slotId,
          slotLabel: p.slotLabel,
          seats: p.seats,
          waitlist: !!p.waitlist,
          waitlistPosition: Number(p.waitlistPosition || 0),
          needsReconfirmation: !!p.needsReconfirmation,
          attendanceStatus: p.attendanceStatus || "pending",
        });
      }

      state.intents = data.intents || [];
      if (data.profile) {
        state.displayName = data.profile.displayName || state.displayName;
        saveLocalName(state.displayName);
        state.profileVisibility = data.profile.visibility || "hidden";
        state.profilePlayCell = data.profile.playCell || "";
        state.profileSchedule = data.profile.scheduleNote || data.profile.levelSummary || "";
        if (Array.isArray(data.profile.sports) && data.profile.sports.length > 0) {
          state.onboardingPicks = new Set(data.profile.sports);
        }
      }
      if ($("#onboarding-name")) $("#onboarding-name").value = state.displayName;
      if ($("#onboarding-visibility")) $("#onboarding-visibility").value = state.profileVisibility;
      if ($("#onboarding-schedule")) $("#onboarding-schedule").value = state.profileSchedule;

      syncHeaderAuthAndBadges();
      populatePlayCellSelects();
      populateVenueDatalist();

      // Deep link support (?sport=...&game=... or ?chat=SM-XXXX)
      const requestedSport = initialParams.get("sport");
      if (state.pendingChatCode) {
        const code = state.pendingChatCode;
        state.pendingChatCode = null;
        openMessengerChatByCode(code);
      }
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
      renderVenues();
      renderIntents();
      renderGroups();
      if (state.stageView === "showcase") renderShowcase();
      if (state.mode === "onboarding") renderOnboarding();
      if (state.mode === "activity") loadAndRenderActivity();
    } catch {
      state.apiLive = false;
      if (dot) dot.classList.remove("is-live");
      if (statusText) statusText.textContent = "Chế độ tĩnh offline (GitHub Pages / Local)";
      syncHeaderAuthAndBadges();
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
    const vpW = orbitViewport?.clientWidth || Math.min(340, window.innerWidth - 40);
    const xStep = isMobileFrame ? Math.min(102, Math.max(80, vpW * 0.295)) : 230;
    const ySlope = isMobileFrame ? -18 : -42; // Diagonal rising studio arc (like @fbxdigital!)
    const arcDrop = isMobileFrame ? 12 : 24;

    orbitButtons.forEach((btn, idx) => {
      const d = idx - pos;
      const absD = Math.abs(d);
      const isCenter = absD < 0.35;

      // On mobile keep only immediate center + neighbors in layout so no off-screen card protrudes outside stage!
      if (isMobileFrame && absD > 1.35) {
        btn.style.display = "none";
        btn.style.opacity = "0";
        btn.style.pointerEvents = "none";
        btn.classList.remove("is-center");
        btn.setAttribute("aria-current", "false");
        return;
      }
      if (btn.style.display === "none") btn.style.display = "flex";

      // Diagonal curved perspective trajectory
      const tx = d * xStep;
      const ty = d * ySlope + absD * absD * arcDrop;
      const scale = isMobileFrame
        ? Math.max(0.46, 0.96 - absD * 0.30)
        : Math.max(0.38, 1.08 - absD * 0.28);
      const rotZ = d * (isMobileFrame ? -5.5 : -7.5);
      const opacity = absD > (isMobileFrame ? 1.35 : 2.6) ? 0 : Math.max(0, 1 - absD * (isMobileFrame ? 0.38 : 0.36));

      const tiltTransform = isCenter
        ? ` perspective(1000px) rotateX(${(state.tiltY * -8).toFixed(1)}deg) rotateY(${(state.tiltX * 10).toFixed(1)}deg)`
        : "";

      btn.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0px) scale(${scale.toFixed(3)}) rotate(${rotZ.toFixed(1)}deg)${tiltTransform}`;
      btn.style.opacity = opacity.toFixed(3);
      btn.style.zIndex = String(isCenter ? 40 : Math.round(24 - absD * 5));
      btn.style.pointerEvents = absD > (isMobileFrame ? 1.25 : 2.2) ? "none" : "auto";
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
  // 6B. SINGLE LIVING 3D COMPANION SYSTEM (DAT'S 3D MODELS + DARK NEON GLOW)
  // ------------------------------------------------------------------------
  let companionRenderer3d = null;
  const SPORT_TRICK_MAP = {
    football: "juggle",
    badminton: "smash",
    pickleball: "smash",
    tennis: "smash",
    basketball: "dunk",
    billiards: "twirl",
    running: "whistle",
    cycling: "radar",
    swimming: "cheer",
  };

  function triggerCompanionTrick(trick) {
    if (!companionRenderer3d || !trick) return;
    const dir = typeof livingActor !== "undefined" && livingActor.x > window.innerWidth * 0.5 ? -1 : 1;
    companionRenderer3d.fireTrick(trick, dir);
  }

  function setCompanion(id, announce = true) {
    if (!COMPANIONS[id]) return;
    state.companion = id;
    state.posterBuddy = id;
    document.documentElement.dataset.mascotCompanion = id;
    savePref("sportmap:mascot-companion", id);

    const meta = COMPANIONS[id];
    const lc = $("#living-companion");
    if (lc) lc.dataset.buddy = id;
    const actorImg = $("#companion-actor-img");
    if (actorImg) {
      actorImg.src = companionArtPath(id, state.companionOpen ? "think" : "wave");
      actorImg.alt = meta.full;
    }
    if ($("#cp-active-name")) $("#cp-active-name").textContent = meta.full;

    document.querySelectorAll("[data-companion]").forEach((btn) => {
      const active = btn.dataset.companion === id;
      btn.classList.toggle("is-active", active);
      if (btn.hasAttribute("aria-pressed")) btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-poster-buddy]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.posterBuddy === id);
    });

    if (typeof resetAmbientParticles === "function") resetAmbientParticles();

    if (announce) {
      playCompanionChime(id);
      cueCompanion("wave", meta.greeting);
      triggerCompanionTrick("signature");
      if (typeof speakCompanion === "function") speakCompanion(meta.greeting, id);
      if (typeof spawnSportBurst === "function" && typeof livingActor !== "undefined") {
        spawnSportBurst(livingActor.x, livingActor.y, getActiveSport().id);
      }
      if (typeof livingActor !== "undefined") {
        livingActor.spinBoost = Math.PI * 2;
        livingActor.waveBoost = 1.0;
        livingActor.hopBoost = 8;
      }
    }
  }

  function cueCompanion(pose = "wave", text = "") {
    state.companionPose = pose;
    const actorImg = $("#companion-actor-img");
    const whisper = $("#companion-whisper");
    const speech = $("#pino-speech");
    if (actorImg) actorImg.src = companionArtPath(state.companion, state.companionOpen ? "think" : pose);
    if (typeof livingActor !== "undefined") {
      livingActor.hopBoost = 14;
    }
    if (pose === "cheer") triggerCompanionTrick("cheer");
    else if (pose === "radar") triggerCompanionTrick("radar");
    else if (pose === "peek") triggerCompanionTrick("scout");
    clearTimeout(state.poseTimer);
    if (pose !== "wave" && !state.companionOpen) {
      state.poseTimer = setTimeout(() => {
        state.companionPose = "wave";
        if (actorImg && !state.companionOpen) actorImg.src = companionArtPath(state.companion, "wave");
      }, 2400);
    }
    if (text && speech && whisper) {
      const label = COMPANIONS[state.companion]?.short || "Pino";
      speech.textContent = text.replace(/^Pino:/, `${label}:`);
      whisper.classList.remove("is-faded");
      clearTimeout(state.whisperTimer);
      state.whisperTimer = setTimeout(() => whisper.classList.add("is-faded"), 3800);
    }
  }

  function positionCompanionPopover() {
    const pop = $("#companion-popover");
    if (!pop || pop.hidden || typeof livingActor === "undefined") return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pw = Math.min(326, vw - 24);
    const ph = Math.min(pop.offsetHeight || 430, vh - 28);
    let left = livingActor.x > vw * 0.5 ? livingActor.x - pw - 52 : livingActor.x + 52;
    if (left < 12 || left + pw > vw - 12) {
      left = Math.max(12, Math.min(vw - pw - 12, livingActor.x - pw / 2));
    }
    let top = livingActor.y - ph + 44;
    top = Math.max(14, Math.min(vh - ph - 14, top));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function setCompanionPopover(open) {
    state.companionOpen = open;
    const pop = $("#companion-popover");
    const trig = $("#companion-trigger");
    if (pop) pop.hidden = !open;
    if (trig) trig.setAttribute("aria-expanded", String(open));
    const actorImg = $("#companion-actor-img");
    if (actorImg) actorImg.src = companionArtPath(state.companion, open ? "think" : "wave");
    if (open) {
      if ($("#companion-whisper")) $("#companion-whisper").classList.add("is-faded");
      requestAnimationFrame(positionCompanionPopover);
    }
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
    let list = [...(sport.games || [])];
    if (state.activeQuickPick) {
      list = list.filter((g) => (g.tags || []).includes(state.activeQuickPick));
    }
    if (state.venueFilter) {
      const vf = foldVi(state.venueFilter);
      list = list.filter((g) => foldVi(g.venue).includes(vf));
    }
    if (state.searchQuery) {
      const sq = foldVi(state.searchQuery);
      list = list.filter(
        (g) =>
          foldVi(g.title).includes(sq) ||
          foldVi(g.venue).includes(sq) ||
          foldVi(g.district || "").includes(sq) ||
          foldVi(g.level || "").includes(sq)
      );
    }
    if (state.timePreset === "today") {
      list = list.filter((g) => foldVi(g.time).includes("toi nay") || foldVi(g.time).includes("hom nay"));
    } else if (state.timePreset === "tomorrow") {
      list = list.filter((g) => foldVi(g.time).includes("ngay mai") || foldVi(g.shortTime).includes("mai"));
    } else if (state.timePreset === "weekend") {
      list = list.filter((g) => /thu 7|chu nhat|cuoi tuan|t7|cn/.test(foldVi(`${g.time} ${g.shortTime}`)));
    }
    if (state.radiusActive && state.mapCoarseCenter && state.mapRadiusKm) {
      list = list.filter((g) => {
        if (g.lat === null || g.lat === undefined || g.lng === null || g.lng === undefined) return true;
        return haversineKm(state.mapCoarseCenter.lat, state.mapCoarseCenter.lng, g.lat, g.lng) <= state.mapRadiusKm;
      });
    }
    return list;
  }

  function hasActiveDiscoveryFilters() {
    return Boolean(state.searchQuery || state.venueFilter || state.radiusActive || state.timePreset !== "all");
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
      if (playSound) {
        playMechanicalTick(false);
        if (activeSport && SPORT_TRICK_MAP[activeSport.id]) {
          triggerCompanionTrick(SPORT_TRICK_MAP[activeSport.id]);
        }
      }
    }
    ensureLoop();
    renderOrbitHUD();
    renderBelowStageList();
    renderVenues();
    if (state.mode === "list" && state.listTab === "players") loadAndRenderPlayers();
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
    const allowed = new Set(["games", "venues", "players", "intents", "groups"]);
    state.listTab = allowed.has(tab) ? tab : "games";
    const map = {
      games: ["#list-games-panel", "#subtab-games"],
      venues: ["#list-venues-panel", "#subtab-venues"],
      players: ["#list-players-panel", "#subtab-players"],
      intents: ["#list-intents-panel", "#subtab-intents"],
      groups: ["#list-groups-panel", "#subtab-groups"],
    };
    Object.entries(map).forEach(([key, [panelSel, btnSel]]) => {
      const active = key === state.listTab;
      const p = $(panelSel);
      const b = $(btnSel);
      if (p) p.hidden = !active;
      if (b) {
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      }
    });
    if (state.listTab === "venues") renderVenues();
    if (state.listTab === "players") {
      loadAndRenderPlayers();
      loadAndRenderRadar();
    }
    if (state.listTab === "intents") renderIntents();
    if (state.listTab === "groups") renderGroups();
  }

  function renderBelowStageList() {
    const sport = getActiveSport();
    const games = getFilteredGames(sport);
    const grid = $("#game-grid");
    if ($("#list-games-count")) $("#list-games-count").textContent = String(games.length);
    if ($("#list-venues-count")) $("#list-venues-count").textContent = String((state.venues || []).filter((v) => v.sports.includes(sport.id)).length || (state.venues || []).length);
    if ($("#list-intents-count")) $("#list-intents-count").textContent = String((state.intents || []).length);
    if ($("#list-groups-count")) $("#list-groups-count").textContent = String((state.groups || []).length);
    if ($("#btn-clear-discovery-filters")) $("#btn-clear-discovery-filters").hidden = !hasActiveDiscoveryFilters();

    const cityLabel = CITY_LABELS[state.city] || "TP.HCM";
    const filterParts = [];
    if (state.activeQuickPick) filterParts.push(`"${state.activeQuickPick}"`);
    if (state.venueFilter) filterParts.push(state.venueFilter);
    if (state.radiusActive) filterParts.push(`≤ ${state.mapRadiusKm} km`);
    if (state.searchQuery) filterParts.push(`tìm "${state.searchQuery}"`);
    $("#results-heading").textContent = filterParts.length
      ? `Kèo ${sport.label} · ${filterParts.join(" · ")}`
      : `Kèo ${sport.label} quanh ${cityLabel}`;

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

    // Sync right-panel tab & chat badge & reconfirmation banner & host controls
    const cachedMsgs = state.messagesByGame.get(match.id);
    const msgCount = cachedMsgs ? cachedMsgs.length : (match.messageCount || 0);
    $("#chat-count-badge").textContent = String(msgCount);
    const reconfBanner = $("#reconfirm-banner");
    if (reconfBanner) reconfBanner.hidden = !(joined && !joined.waitlist && joined.needsReconfirmation);
    const hostStrip = $("#host-manage-strip");
    if (hostStrip) {
      hostStrip.hidden = !match.isHost;
      if ($("#host-rev-num")) $("#host-rev-num").textContent = String(match.revision || 1);
    }
    const attendSub = $("#attend-status-sub");
    if (attendSub) {
      attendSub.textContent = joined?.attendanceStatus === "attended"
        ? "✓ Bạn đã xác nhận có mặt ở buổi này"
        : joined && !joined.waitlist
        ? "Xác nhận có mặt để tăng điểm uy tín"
        : "Cần chốt suất chính thức để điểm danh";
    }
    setPanelTab(state.panelTab, false);
    if (state.panelTab === "chat") loadMatchMessages(match.id);
    if (state.panelTab === "expenses") loadMatchExpenses(match.id);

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
  // 9B. LIVE MATCH CHAT, OFF-APP EXPENSES, VENUES, PLAYERS/RADAR, GROUPS & INTENTS
  // ------------------------------------------------------------------------
  function setPanelTab(tab, loadRemote = true) {
    const allowed = new Set(["slots", "chat", "expenses", "tools"]);
    state.panelTab = allowed.has(tab) ? tab : "slots";
    const mapping = {
      slots: ["#panel-slots-body", "#tab-slots"],
      chat: ["#panel-chat-body", "#tab-chat"],
      expenses: ["#panel-expenses-body", "#tab-expenses"],
      tools: ["#panel-tools-body", "#tab-tools"],
    };
    Object.entries(mapping).forEach(([k, [bodySel, tabSel]]) => {
      const active = k === state.panelTab;
      if ($(bodySel)) $(bodySel).hidden = !active;
      if ($(tabSel)) {
        $(tabSel).classList.toggle("is-active", active);
        $(tabSel).setAttribute("aria-selected", String(active));
      }
    });
    if (loadRemote) {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (match && state.panelTab === "chat") loadMatchMessages(match.id);
      if (match && state.panelTab === "expenses") loadMatchExpenses(match.id);
    }
  }

  function renderExpenses(gameId) {
    const data = state.expensesByGame.get(gameId) || { items: [], totalVnd: 0, headcount: 1, perPersonVnd: 0 };
    if ($("#expense-total-vnd")) $("#expense-total-vnd").textContent = formatVnd(data.totalVnd);
    if ($("#expense-headcount")) $("#expense-headcount").textContent = String(data.headcount || 1);
    if ($("#expense-per-person")) $("#expense-per-person").textContent = `${formatVnd(data.perPersonVnd)} / người`;
    const list = $("#expense-list");
    if (!list) return;
    list.innerHTML = "";
    if (!data.items || data.items.length === 0) {
      list.innerHTML = `<p class="chat-empty">Chưa có khoản chi nào. Thêm tiền sân/cầu bên dưới để hệ thống tự chia đều.</p>`;
      return;
    }
    data.items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "expense-row";
      const left = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = item.label;
      const small = document.createElement("small");
      small.textContent = `Ứng trước: ${item.paidBy}`;
      left.append(strong, small);

      const right = document.createElement("div");
      right.className = "expense-row-right";
      const amt = document.createElement("strong");
      amt.textContent = formatVnd(item.amountVnd);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qp-pill" + (item.settled ? " is-active" : "");
      btn.textContent = item.settled ? "✓ Đã chia" : "Chưa xong";
      btn.addEventListener("click", async () => {
        if (state.apiLive) {
          try {
            const updated = await apiRequest(
              `/api/v7/games/${encodeURIComponent(gameId)}/expenses/${encodeURIComponent(item.id)}/toggle`,
              { method: "POST", body: JSON.stringify({ city: state.city }) }
            );
            state.expensesByGame.set(gameId, updated);
          } catch (err) {
            showToast(err.message);
            return;
          }
        } else {
          item.settled = !item.settled;
        }
        playMechanicalTick(false);
        renderExpenses(gameId);
      });
      right.append(amt, btn);
      row.append(left, right);
      list.appendChild(row);
    });
  }

  async function loadMatchExpenses(gameId) {
    if (!state.apiLive) {
      if (!state.expensesByGame.has(gameId)) {
        state.expensesByGame.set(gameId, { items: [], totalVnd: 0, headcount: 4, perPersonVnd: 0 });
      }
      renderExpenses(gameId);
      return;
    }
    try {
      const data = await apiRequest(`/api/v7/games/${encodeURIComponent(gameId)}/expenses?city=${encodeURIComponent(state.city)}`);
      state.expensesByGame.set(gameId, data);
      renderExpenses(gameId);
    } catch {
      renderExpenses(gameId);
    }
  }

  function renderVenues() {
    const grid = $("#venue-grid");
    if (!grid) return;
    const sport = getActiveSport();
    let venues = (state.venues || []).filter((v) => v.sports.includes(sport.id));
    if (venues.length === 0) venues = [...(state.venues || [])];
    if (state.searchQuery) {
      const sq = foldVi(state.searchQuery);
      venues = venues.filter((v) => foldVi(v.name).includes(sq) || foldVi(v.district).includes(sq) || foldVi(v.address).includes(sq));
    }
    if (state.radiusActive && state.mapCoarseCenter && state.mapRadiusKm) {
      venues = venues
        .map((v) => ({ ...v, distanceKm: Math.round(haversineKm(state.mapCoarseCenter.lat, state.mapCoarseCenter.lng, v.lat, v.lng) * 10) / 10 }))
        .filter((v) => v.distanceKm <= state.mapRadiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);
    }

    if ($("#list-venues-count")) $("#list-venues-count").textContent = String(venues.length);
    if ($("#venues-heading")) {
      $("#venues-heading").textContent = `Sân ${sport.label} công cộng tại ${CITY_LABELS[state.city] || state.city}`;
    }

    grid.innerHTML = "";
    grid.dataset.cols = venues.length === 1 ? "1" : venues.length === 2 ? "2" : "3";
    if (venues.length === 0) {
      grid.innerHTML = `<div class="game-card" style="grid-column:1/-1"><div><h3>Chưa tìm thấy sân khớp bộ lọc</h3><p>Hãy bỏ lọc tìm kiếm hoặc đề xuất sân công cộng mới vào danh mục.</p></div></div>`;
      return;
    }

    venues.forEach((v) => {
      const card = document.createElement("article");
      card.className = "game-card";
      const spId = v.sports[0] || sport.id;
      const distBadge = v.distanceKm !== null && v.distanceKm !== undefined ? ` · ~${v.distanceKm} km` : "";
      card.innerHTML = `
        <span class="card-sport-watermark" aria-hidden="true">${renderArtifact(spId)}</span>
        <div class="game-card-body">
          <div class="game-card-top">
            <span class="meta-badge">${v.district}${distBadge}</span>
            <span class="meta-badge is-neutral">${v.venueType}</span>
          </div>
          <h3></h3>
          <p class="game-card-meta-line"></p>
          <p class="game-card-level"></p>
        </div>
        <div class="game-card-foot">
          <span class="seats-pill">${v.openGameCount > 0 ? `${v.openGameCount} kèo đang mở` : `Mở cửa ${v.openHours}`}</span>
          <div class="card-foot-actions">
            <button type="button" class="qp-pill" data-venue-games="1">Xem kèo</button>
            <button type="button" class="qp-pill is-active" data-venue-create="1">+ Tạo kèo</button>
            <a class="qp-pill" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.lat},${v.lng}`)}">Maps ↗</a>
          </div>
        </div>
      `;
      card.querySelector("h3").textContent = v.name;
      card.querySelector(".game-card-meta-line").textContent = v.address;
      card.querySelector(".game-card-level").textContent = v.facilities;

      card.querySelector("[data-venue-games]").addEventListener("click", (e) => {
        triggerCardSportEffect(card, e, spId);
        state.venueFilter = v.name;
        setListTab("games");
        renderBelowStageList();
      });
      card.querySelector("[data-venue-create]").addEventListener("click", () => {
        $("#cg-sport").value = spId;
        $("#cg-venue").value = v.name;
        $("#create-game-dialog").showModal();
      });
      grid.appendChild(card);
    });
  }

  async function loadAndRenderRadar() {
    const dot = $("#radar-pulse-dot");
    const txt = $("#radar-status-text");
    const btn = $("#btn-toggle-radar");
    const cellSel = $("#radar-cell-select");
    const sportId = getActiveSport().id;
    const playCell = cellSel?.value || state.profilePlayCell || state.playCells[0]?.id || "";
    if (!state.apiLive) {
      if (txt) txt.textContent = "Kết nối Edge để bật Radar 20 phút ngưỡng nhóm ≥ 3 người.";
      return;
    }
    try {
      const data = await apiRequest(
        `/api/v7/radar/scan?city=${encodeURIComponent(state.city)}&sport=${encodeURIComponent(sportId)}&playCell=${encodeURIComponent(playCell)}`
      );
      state.radar = data;
      const active = Boolean(data.myRadar?.active);
      if (dot) dot.classList.toggle("is-active", active);
      if (btn) btn.textContent = active ? `Tắt Radar (${data.myRadar.remainingMinutes}p)` : "Bật Radar 20p";
      if (txt) {
        txt.textContent = active
          ? `Radar của bạn ĐANG BẬT (${data.myRadar.remainingMinutes} phút còn lại) · ${data.groupSignal.message}`
          : data.groupSignal.message;
      }
    } catch {
      if (txt) txt.textContent = "Không thể quét tín hiệu Radar lúc này.";
    }
  }

  async function loadAndRenderPlayers() {
    const grid = $("#player-grid");
    const anonRow = $("#anonymous-clusters-row");
    if (!grid) return;
    const sportId = getActiveSport().id;
    const playCell = $("#radar-cell-select")?.value || "";
    if (state.apiLive) {
      try {
        const data = await apiRequest(
          `/api/v7/players?city=${encodeURIComponent(state.city)}&sport=${encodeURIComponent(sportId)}`
        );
        state.players = data.players || [];
        state.anonymousClusters = data.anonymousClusters || [];
      } catch {}
    }

    if (anonRow) {
      anonRow.innerHTML = "";
      anonRow.hidden = state.anonymousClusters.length === 0;
      state.anonymousClusters.forEach((cl) => {
        const chip = document.createElement("div");
        chip.className = "anon-cluster-chip";
        const span = document.createElement("span");
        span.textContent = `🛡️ Nhóm ẩn danh (${cl.count} người đạt ngưỡng ≥ 3) tại ${cl.playCellLabel} · Mã mời hiệu lực ${cl.expiresInSec}s`;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "qp-pill is-active";
        b.textContent = "Nhắn mở đầu ẩn danh";
        b.addEventListener("click", () => {
          openDmRequestModal(cl.targetId, `Bạn chơi ẩn danh (${cl.playCellLabel})`, sportId);
        });
        chip.append(span, b);
        anonRow.appendChild(chip);
      });
    }

    grid.innerHTML = "";
    const list = state.players || [];
    grid.dataset.cols = list.length === 1 ? "1" : list.length === 2 ? "2" : "3";
    if (list.length === 0) {
      grid.innerHTML = `<div class="game-card" style="grid-column:1/-1"><div><h3>Chưa có hồ sơ mở cho môn ${getActiveSport().label}</h3><p>Hồ sơ mặc định Tàng hình. Bạn có thể bật hiển thị ở mục Xếp túi hoặc bật Radar 20 phút phía trên.</p></div></div>`;
      return;
    }

    list.forEach((p) => {
      const card = document.createElement("article");
      card.className = "game-card";
      const spLabels = (p.sports || []).map((id) => SPORTS.find((s) => s.id === id)?.label || id).join(" · ");
      card.innerHTML = `
        <span class="card-sport-watermark" aria-hidden="true">${renderArtifact(sportId)}</span>
        <div class="game-card-body">
          <div class="game-card-top">
            <span class="meta-badge">${p.playCellLabel}</span>
            <span class="meta-badge is-neutral">${p.trustRate}% uy tín · ${p.sessionsCount} buổi</span>
          </div>
          <h3></h3>
          <p class="game-card-meta-line"></p>
          <p class="game-card-level"></p>
        </div>
        <div class="game-card-foot">
          <span class="seats-pill">${spLabels}</span>
          <button type="button" class="hud-ghost-pill is-compact" data-dm-btn="1">💬 Nhắn tin →</button>
        </div>
      `;
      card.querySelector("h3").textContent = p.displayName;
      card.querySelector(".game-card-meta-line").textContent = `${p.scheduleNote}${p.bio ? ` · ${p.bio}` : ""}`;
      card.querySelector(".game-card-level").textContent = p.levelSummary;
      card.querySelector("[data-dm-btn]").addEventListener("click", () => {
        if (String(p.id || "").startsWith("seed-")) {
          showToast("Hồ sơ mẫu minh họa · Bấm 💬 Tin nhắn trên thanh đầu trang để kết nối người chơi thật qua Mã kết bạn (SM-XXXX)!");
          return;
        }
        openMessengerChat({ id: p.id, displayName: p.displayName, sportId, areaLabel: p.playCellLabel });
      });
      grid.appendChild(card);
    });
  }

  function openDmRequestModal(targetId, targetName, sportId) {
    openMessengerChat({ id: targetId, displayName: targetName, sportId });
  }

  function renderGroups() {
    const grid = $("#group-grid");
    if (!grid) return;
    const list = state.groups || [];
    if ($("#list-groups-count")) $("#list-groups-count").textContent = String(list.length);
    grid.innerHTML = "";
    if (list.length === 0) {
      grid.innerHTML = `<div class="intent-card"><p>Chưa có nhóm/CLB nào tại khu vực này. Bấm "+ Tạo nhóm / CLB" để khởi tạo!</p></div>`;
      return;
    }
    list.forEach((grp) => {
      const sp = SPORTS.find((s) => s.id === grp.sportId);
      const card = document.createElement("article");
      card.className = "intent-card";
      card.innerHTML = `
        <span class="card-sport-watermark" aria-hidden="true">${renderArtifact(grp.sportId)}</span>
        <div class="game-card-body">
          <div class="game-card-top">
            <span class="meta-badge">${sp ? sp.label : grp.sportId} · ${grp.area}</span>
            <span class="meta-badge is-neutral">Mã: ${grp.joinCode || "SPORTMAP"}</span>
          </div>
          <h3></h3>
          <p class="game-card-meta-line"></p>
          <p class="game-card-level"></p>
        </div>
        <div class="intent-foot">
          <span class="seats-pill">${grp.memberCount} TV · RSVP ${grp.rsvpCount}/${grp.maxRsvp}</span>
          <div class="card-foot-actions">
            <button type="button" class="interest-btn ${grp.joinedByMe ? "is-active" : ""}" data-grp-join="1">${grp.joinedByMe ? "✓ Thành viên" : "Tham gia"}</button>
            <button type="button" class="interest-btn ${grp.rsvpedByMe ? "is-active" : ""}" data-grp-rsvp="1">${grp.rsvpedByMe ? "✓ Đã RSVP" : "RSVP tuần này"}</button>
          </div>
        </div>
      `;
      card.querySelector("h3").textContent = grp.name;
      card.querySelector(".game-card-meta-line").textContent = `${grp.schedule} · ${grp.venue}`;
      card.querySelector(".game-card-level").textContent = `${grp.level} · ${grp.note}`;

      card.querySelector("[data-grp-join]").addEventListener("click", async (e) => {
        triggerCardSportEffect(card, e, grp.sportId);
        if (state.apiLive) {
          try {
            const res = await apiRequest(`/api/v7/groups/${encodeURIComponent(grp.id)}/join`, {
              method: "POST",
              body: JSON.stringify({ city: state.city, clientId: state.clientId, memberName: state.displayName }),
            });
            state.groups = res.groups || state.groups;
            showToast(res.group?.joinedByMe ? `Đã tham gia nhóm "${grp.name}"!` : `Đã rời nhóm "${grp.name}".`);
          } catch (err) {
            showToast(err.message);
            return;
          }
        } else {
          grp.joinedByMe = !grp.joinedByMe;
          grp.memberCount += grp.joinedByMe ? 1 : -1;
        }
        renderGroups();
      });

      card.querySelector("[data-grp-rsvp]").addEventListener("click", async (e) => {
        triggerCardSportEffect(card, e, grp.sportId);
        if (state.apiLive) {
          try {
            const res = await apiRequest(`/api/v7/groups/${encodeURIComponent(grp.id)}/rsvp`, {
              method: "POST",
              body: JSON.stringify({ city: state.city, clientId: state.clientId, memberName: state.displayName }),
            });
            state.groups = res.groups || state.groups;
            showToast(res.group?.rsvpedByMe ? `✓ Đã chốt suất RSVP tuần này cho "${grp.name}"!` : "Đã hủy RSVP tuần này.");
          } catch (err) {
            showToast(err.message);
            return;
          }
        } else {
          grp.rsvpedByMe = !grp.rsvpedByMe;
          grp.rsvpCount += grp.rsvpedByMe ? 1 : -1;
        }
        renderGroups();
      });

      grid.appendChild(card);
    });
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

  const INTENT_TYPE_LABELS = {
    session: "Rủ lập kèo",
    regular: "Tuyển chơi đều",
    sparring: "Tìm đội giao hữu",
  };

  function renderIntents() {
    const grid = $("#intent-grid");
    if (!grid) return;
    grid.innerHTML = "";
    const items = state.intents || [];
    if ($("#list-intents-count")) $("#list-intents-count").textContent = String(items.length);
    if (items.length === 0) {
      grid.innerHTML = `<div class="intent-card"><p>Chưa có lời rủ nào ở khu vực này. Bấm "+ Tạo lời rủ" để khởi xướng!</p></div>`;
      return;
    }
    items.slice(0, 10).forEach((item) => {
      const sport = SPORTS.find((s) => s.id === item.sportId);
      const typeLabel = INTENT_TYPE_LABELS[item.intentType] || "Rủ lập kèo";
      const card = document.createElement("article");
      card.className = "intent-card";
      const wm = document.createElement("span");
      wm.className = "card-sport-watermark";
      wm.setAttribute("aria-hidden", "true");
      wm.innerHTML = renderArtifact(sport ? sport.id : "badminton");

      const top = document.createElement("div");
      top.className = "game-card-body";
      top.innerHTML = `<div class="game-card-top"><span class="meta-badge">${sport ? sport.label : item.sportId} · ${typeLabel}</span><span class="meta-badge is-neutral">${item.areaLabel}</span></div>`;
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
      countSpan.textContent = item.linkedGameId
        ? "✓ Đã chốt thành kèo công khai"
        : `${item.interestCount} người quan tâm`;

      const rightBtns = document.createElement("div");
      rightBtns.className = "card-foot-actions";

      if (item.linkedGameId) {
        const openGameBtn = document.createElement("button");
        openGameBtn.type = "button";
        openGameBtn.className = "interest-btn is-active";
        openGameBtn.textContent = "Mở kèo đã chốt →";
        openGameBtn.addEventListener("click", () => {
          jumpToGameById(item.linkedGameId, item.sportId);
        });
        rightBtns.appendChild(openGameBtn);
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "interest-btn" + (item.interestedByMe ? " is-active" : "");
        btn.textContent = item.interestedByMe ? "✓ Quan tâm" : "+1 Quan tâm";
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
        rightBtns.appendChild(btn);

        if ((item.intentType || "session") === "session") {
          const convBtn = document.createElement("button");
          convBtn.type = "button";
          convBtn.className = "interest-btn";
          convBtn.textContent = "Chốt sang kèo →";
          convBtn.addEventListener("click", () => {
            $("#cv-intent-id").value = item.id;
            $("#cv-venue").value = "";
            $("#cv-time").value = item.timeWindow || "";
            $("#cv-seats").value = "8";
            $("#convert-intent-dialog").showModal();
          });
          rightBtns.appendChild(convBtn);
        }

        if (!item.isCreator && item.creatorId) {
          const dmBtn = document.createElement("button");
          dmBtn.type = "button";
          dmBtn.className = "interest-btn";
          dmBtn.textContent = "💬 Nhắn";
          dmBtn.addEventListener("click", () => {
            openMessengerChat({
              id: item.creatorId,
              displayName: item.creatorName || "Người rủ kèo",
              sportId: item.sportId || getActiveSport().id,
              areaLabel: item.areaLabel || "",
            });
          });
          rightBtns.appendChild(dmBtn);
        }
      }

      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      });
      card.addEventListener("click", (e) => {
        if (!e.target.closest("button")) triggerCardSportEffect(card, e, sport ? sport.id : getActiveSport().id);
      });
      foot.append(countSpan, rightBtns);
      card.append(wm, top, foot);
      grid.appendChild(card);
    });
  }

  function jumpToGameById(gameId, fallbackSportId = null) {
    for (let sIdx = 0; sIdx < SPORTS.length; sIdx++) {
      const mIdx = SPORTS[sIdx].games.findIndex((g) => g.id === gameId);
      if (mIdx >= 0) {
        state.activeQuickPick = null;
        state.venueFilter = "";
        state.searchQuery = "";
        state.timePreset = "all";
        state.radiusActive = false;
        setAppMode("stage");
        selectSport(sIdx, false);
        openShowcase(mIdx);
        return true;
      }
    }
    if (fallbackSportId) {
      const sIdx = SPORTS.findIndex((s) => s.id === fallbackSportId);
      if (sIdx >= 0) {
        setAppMode("stage");
        selectSport(sIdx, false);
        openShowcase(0);
        return true;
      }
    }
    return false;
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

    // Right Pill: City + Sport Badge
    const cityChip = `${CITY_LABELS[state.city] || "TP.HCM"} · ${sport.label.toUpperCase()}`;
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

    // Clean Branded App Badge (QR encodes exact match deep link)
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath();
    ctx.roundRect(ctaX, dockY + 202, 560, 38, 19);
    ctx.fill();
    ctx.fillStyle = dragon.neon2;
    ctx.font = "700 18px 'Be Vietnam Pro', 'Segoe UI', sans-serif";
    ctx.fillText("SportMap · Quét QR bằng Camera hoặc Zalo để mở kèo", ctaX + 18, dockY + 227);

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
  // 12. NAVIGATION, ACTIVITY HUB, REAL MAP, AUTH, INBOX/DM, SEARCH & BINDINGS
  // ------------------------------------------------------------------------
  function setAppMode(nextMode) {
    state.mode = nextMode;
    $("#view-stage").hidden = nextMode !== "stage";
    $("#view-list").hidden = nextMode !== "list";
    if ($("#view-activity")) $("#view-activity").hidden = nextMode !== "activity";
    $("#view-onboarding").hidden = nextMode !== "onboarding";

    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.mode === nextMode);
    });

    if (nextMode === "onboarding") {
      populatePlayCellSelects();
      renderOnboarding();
    }
    if (nextMode === "list") {
      renderBelowStageList();
      if (state.listTab === "venues") renderVenues();
      if (state.listTab === "players") { loadAndRenderPlayers(); loadAndRenderRadar(); }
      if (state.listTab === "intents") renderIntents();
      if (state.listTab === "groups") renderGroups();
    }
    if (nextMode === "activity") {
      loadAndRenderActivity();
    }
    if (nextMode === "stage") {
      layoutOrbit(state.visualPos);
    }
  }

  function setActivityTab(tab) {
    state.activityTab = tab === "recs" ? "recs" : "mine";
    const isRecs = state.activityTab === "recs";
    if ($("#activity-mine-panel")) $("#activity-mine-panel").hidden = isRecs;
    if ($("#activity-recs-panel")) $("#activity-recs-panel").hidden = !isRecs;
    if ($("#act-tab-mine")) {
      $("#act-tab-mine").classList.toggle("is-active", !isRecs);
      $("#act-tab-mine").setAttribute("aria-selected", String(!isRecs));
    }
    if ($("#act-tab-recs")) {
      $("#act-tab-recs").classList.toggle("is-active", isRecs);
      $("#act-tab-recs").setAttribute("aria-selected", String(isRecs));
    }
  }

  async function loadAndRenderActivity() {
    if (state.apiLive) {
      try {
        state.activity = await apiRequest(`/api/v7/my-activity?city=${encodeURIComponent(state.city)}`);
      } catch {}
    } else {
      const joined = [];
      for (const [gid, p] of state.joinedGames.entries()) {
        for (const sp of SPORTS) {
          const g = sp.games.find((x) => x.id === gid);
          if (g) joined.push({ gameId: g.id, sportId: sp.id, title: g.title, time: g.time, venue: g.venue, slotLabel: p.slotLabel, seats: p.seats, needsReconfirmation: false });
        }
      }
      state.activity = { hosted: [], joined, waitlisted: [], groups: [], recommendations: SPORTS[state.activeSportIdx].games.slice(0, 3) };
    }

    const mineGrid = $("#activity-mine-grid");
    const recsGrid = $("#activity-recs-grid");
    const myItems = [
      ...(state.activity.hosted || []).map((g) => ({ kind: "host", gameId: g.id, sportId: g.sportId, title: g.title, time: g.time, venue: g.venue, badge: g.status === "cancelled" ? "Đã hủy" : "Chủ kèo", sub: `${g.filledSeats}/${g.totalSeats} suất · rev #${g.revision}` })),
      ...(state.activity.joined || []).map((p) => ({ kind: "joined", gameId: p.gameId, sportId: p.sportId, title: p.title, time: p.time, venue: p.venue, badge: p.needsReconfirmation ? "⚠️ Cần xác nhận lại" : "✓ Đã chốt suất", sub: `${p.slotLabel} (${p.seats} suất)`, needsReconfirmation: p.needsReconfirmation })),
      ...(state.activity.waitlisted || []).map((p) => ({ kind: "wait", gameId: p.gameId, sportId: p.sportId, title: p.title, time: p.time, venue: p.venue, badge: "Hàng chờ", sub: `${p.slotLabel} · Tự đôn khi trống` })),
    ];
    const recs = state.activity.recommendations || [];

    if ($("#act-mine-count")) $("#act-mine-count").textContent = String(myItems.length);
    if ($("#act-recs-count")) $("#act-recs-count").textContent = String(recs.length);

    if (mineGrid) {
      mineGrid.innerHTML = "";
      mineGrid.dataset.cols = myItems.length === 1 ? "1" : myItems.length === 2 ? "2" : "3";
      if (myItems.length === 0) {
        mineGrid.innerHTML = `<div class="game-card" style="grid-column:1/-1"><div><h3>Bạn chưa tham gia hoặc tạo kèo nào tại ${CITY_LABELS[state.city]}</h3><p>Quay lại Sân khấu 3D để chốt suất đầu tiên hoặc bấm "+ Đăng kèo mới".</p></div><div class="game-card-foot"><button type="button" class="cta-pill-dark" id="act-go-stage">Khám phá Sân khấu 3D →</button></div></div>`;
        mineGrid.querySelector("#act-go-stage")?.addEventListener("click", () => setAppMode("stage"));
      } else {
        myItems.forEach((item) => {
          const sp = SPORTS.find((s) => s.id === item.sportId);
          const card = document.createElement("article");
          card.className = "game-card";
          card.innerHTML = `
            <span class="card-sport-watermark" aria-hidden="true">${renderArtifact(item.sportId)}</span>
            <div class="game-card-body">
              <div class="game-card-top">
                <span class="meta-badge">${sp ? sp.label : item.sportId}</span>
                <span class="meta-badge is-neutral">${item.badge}</span>
              </div>
              <h3></h3>
              <p class="game-card-meta-line"></p>
              <p class="game-card-level"></p>
            </div>
            <div class="game-card-foot">
              <span class="seats-pill">${item.sub}</span>
              <button type="button" class="hud-ghost-pill is-compact" data-act-open="1">Mở tủ 3D →</button>
            </div>
          `;
          card.querySelector("h3").textContent = item.title;
          card.querySelector(".game-card-meta-line").textContent = `${item.time} · ${item.venue}`;
          card.querySelector(".game-card-level").textContent = item.needsReconfirmation
            ? "Chủ kèo vừa đổi lịch — mở kèo để xác nhận lại suất"
            : "Đồng bộ thời gian thực trên Cloudflare Edge";
          card.querySelector("[data-act-open]").addEventListener("click", () => jumpToGameById(item.gameId, item.sportId));
          mineGrid.appendChild(card);
        });
      }
    }

    if (recsGrid) {
      recsGrid.innerHTML = "";
      recsGrid.dataset.cols = recs.length === 1 ? "1" : recs.length === 2 ? "2" : "3";
      if (recs.length === 0) {
        recsGrid.innerHTML = `<div class="game-card" style="grid-column:1/-1"><div><h3>Chưa có gợi ý mới</h3><p>Hãy chọn thêm môn yêu thích ở mục Xếp túi 3D.</p></div></div>`;
      } else {
        recs.forEach((g) => {
          const sp = SPORTS.find((s) => s.id === g.sportId);
          const open = Math.max(0, g.totalSeats - g.filledSeats);
          const card = document.createElement("article");
          card.className = "game-card";
          card.innerHTML = `
            <span class="card-sport-watermark" aria-hidden="true">${renderArtifact(g.sportId)}</span>
            <div class="game-card-body">
              <div class="game-card-top">
                <span class="meta-badge">${sp ? sp.label : g.sportId}</span>
                <span class="meta-badge is-neutral">Gợi ý minh bạch</span>
              </div>
              <h3></h3>
              <p class="game-card-meta-line"></p>
              <p class="game-card-level"></p>
            </div>
            <div class="game-card-foot">
              <span class="seats-pill">Còn ${open}/${g.totalSeats} suất</span>
              <button type="button" class="hud-ghost-pill is-compact" data-rec-open="1">Xem ngay →</button>
            </div>
          `;
          card.querySelector("h3").textContent = g.title;
          card.querySelector(".game-card-meta-line").textContent = `${g.time} · ${g.venue}`;
          card.querySelector(".game-card-level").textContent = `✦ ${g.matchReason || g.reason}`;
          card.querySelector("[data-rec-open]").addEventListener("click", () => jumpToGameById(g.id, g.sportId));
          recsGrid.appendChild(card);
        });
      }
    }
  }

  // ---- Real Interactive Map Renderer (Plots Public Venues by Real Lat/Lng) ----
  function renderInteractiveMap() {
    const pinsLayer = $("#map-pins-layer");
    const summary = $("#map-venue-summary");
    const ring = $("#map-radius-ring");
    const districtWrap = $("#map-district-chips");
    if (!pinsLayer) return;

    const sport = getActiveSport();
    const allVenues = state.venues || [];
    const sportVenues = allVenues.filter((v) => v.sports.includes(sport.id));
    const displayVenues = sportVenues.length > 0 ? sportVenues : allVenues;

    if (summary) {
      summary.textContent = `${displayVenues.length} sân ${sport.label} · ${CITY_LABELS[state.city]} (${state.mapRadiusKm} km)`;
    }
    if (ring) {
      const sizePx = state.mapRadiusKm === 1 ? 82 : state.mapRadiusKm === 3 ? 136 : state.mapRadiusKm === 5 ? 186 : 238;
      ring.style.width = `${sizePx}px`;
      ring.style.height = `${sizePx}px`;
    }

    // Compute city lat/lng bounding box for crisp spatial projection
    const lats = displayVenues.map((v) => v.lat).filter(Number.isFinite);
    const lngs = displayVenues.map((v) => v.lng).filter(Number.isFinite);
    const minLat = lats.length ? Math.min(...lats) - 0.015 : state.cityCenter.lat - 0.05;
    const maxLat = lats.length ? Math.max(...lats) + 0.015 : state.cityCenter.lat + 0.05;
    const minLng = lngs.length ? Math.min(...lngs) - 0.02 : state.cityCenter.lng - 0.06;
    const maxLng = lngs.length ? Math.max(...lngs) + 0.02 : state.cityCenter.lng + 0.06;

    const project = (lat, lng) => {
      const x = 10 + ((lng - minLng) / Math.max(0.01, maxLng - minLng)) * 80;
      const y = 14 + (1 - (lat - minLat) / Math.max(0.01, maxLat - minLat)) * 68;
      return { x: Math.max(8, Math.min(92, x)), y: Math.max(12, Math.min(82, y)) };
    };

    pinsLayer.innerHTML = "";
    if (state.mapCoarseCenter) {
      const cp = project(state.mapCoarseCenter.lat, state.mapCoarseCenter.lng);
      const uPin = document.createElement("span");
      uPin.className = "map-venue-pin is-user-coarse";
      uPin.style.left = `${cp.x.toFixed(1)}%`;
      uPin.style.top = `${cp.y.toFixed(1)}%`;
      uPin.textContent = "◎ Tâm 0,01°";
      uPin.title = "Tâm tìm kiếm đã làm thô (0,01°) — không lưu hồ sơ";
      pinsLayer.appendChild(uPin);
    }

    displayVenues.forEach((v) => {
      const pt = project(v.lat, v.lng);
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "map-venue-pin" + (state.mapSelectedVenue?.id === v.id ? " is-selected" : "");
      pin.style.left = `${pt.x.toFixed(1)}%`;
      pin.style.top = `${pt.y.toFixed(1)}%`;
      pin.textContent = v.openGameCount > 0 ? `📍 ${v.openGameCount}` : "📍";
      pin.title = `${v.name} (${v.district})`;
      pin.addEventListener("click", () => {
        state.mapSelectedVenue = v;
        state.mapCoarseCenter = { lat: Math.round(v.lat * 100) / 100, lng: Math.round(v.lng * 100) / 100 };
        renderInteractiveMap();
      });
      pinsLayer.appendChild(pin);
    });

    const selCard = $("#map-selected-card");
    if (selCard) {
      if (state.mapSelectedVenue) {
        selCard.hidden = false;
        $("#map-sel-name").textContent = state.mapSelectedVenue.name;
        $("#map-sel-meta").textContent = `${state.mapSelectedVenue.district} · ${state.mapSelectedVenue.facilities} (${state.mapSelectedVenue.openGameCount} kèo mở)`;
      } else {
        selCard.hidden = true;
      }
    }

    if (districtWrap) {
      districtWrap.innerHTML = "";
      const districts = [...new Set(displayVenues.map((v) => v.district))];
      districts.forEach((d) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "qp-pill" + (state.mapSelectedVenue?.district === d ? " is-active" : "");
        chip.textContent = d;
        chip.addEventListener("click", () => {
          const found = displayVenues.find((v) => v.district === d);
          if (found) {
            state.mapSelectedVenue = found;
            state.mapCoarseCenter = { lat: Math.round(found.lat * 100) / 100, lng: Math.round(found.lng * 100) / 100 };
            renderInteractiveMap();
          }
        });
        districtWrap.appendChild(chip);
      });
    }
  }

  // ---- Grouped Suggestions Renderer (Discovery Combobox + Quick Search Modal) ----
  let suggestTimer = null;
  async function fetchAndRenderSuggestions(rawQuery, containerEl, onDone = null) {
    if (!containerEl) return;
    let data = { sports: [], areas: [], venues: [], games: [] };
    if (state.apiLive) {
      try {
        data = await apiRequest("/api/v7/suggestions", {
          method: "POST",
          body: JSON.stringify({ city: state.city, q: rawQuery }),
        });
      } catch {}
    } else {
      const q = foldVi(rawQuery);
      data.sports = SPORTS.filter((s) => !q || foldVi(s.label).includes(q)).slice(0, 4).map((s) => ({ id: s.id, label: s.label }));
    }

    containerEl.innerHTML = "";
    const appendGroup = (heading, rows, onPick) => {
      if (!rows || rows.length === 0) return;
      const lbl = document.createElement("div");
      lbl.className = "sug-group-title";
      lbl.textContent = heading;
      containerEl.appendChild(lbl);
      rows.forEach((r) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sug-item";
        const left = document.createElement("span");
        left.textContent = r.title || r.name || r.label;
        const right = document.createElement("small");
        right.textContent = r.district || r.venue || r.shortTime || "";
        btn.append(left, right);
        btn.addEventListener("click", () => {
          onPick(r);
          if (onDone) onDone();
        });
        containerEl.appendChild(btn);
      });
    };

    appendGroup("Môn thể thao", data.sports, (s) => {
      const idx = SPORTS.findIndex((x) => x.id === s.id);
      if (idx >= 0) selectSport(idx, true);
      setAppMode("list");
      setListTab("games");
    });
    appendGroup("Sân công cộng", data.venues, (v) => {
      if (v.sports?.[0]) {
        const idx = SPORTS.findIndex((x) => x.id === v.sports[0]);
        if (idx >= 0) selectSport(idx, false);
      }
      state.venueFilter = v.name;
      setAppMode("list");
      setListTab("games");
      renderBelowStageList();
    });
    appendGroup("Khu vực", data.areas, (a) => {
      state.searchQuery = a.label.split("·")[0].trim();
      if ($("#discovery-search-input")) $("#discovery-search-input").value = state.searchQuery;
      setAppMode("list");
      setListTab("games");
      renderBelowStageList();
    });
    appendGroup("Kèo đang mở", data.games, (g) => {
      jumpToGameById(g.id, g.sportId);
    });

    if (!containerEl.childElementCount) {
      containerEl.innerHTML = `<p class="chat-empty">Không tìm thấy kết quả khớp "${rawQuery}".</p>`;
    }
    containerEl.hidden = false;
  }

  // ---- Inbox & DM Threads Modal Renderer ----
  async function loadAndRenderInbox() {
    if (state.apiLive) {
      try {
        const [nRes, dRes] = await Promise.all([
          apiRequest("/api/v7/notifications"),
          apiRequest("/api/v7/dm/threads"),
        ]);
        state.notifications = nRes.notifications || [];
        state.unreadNotifications = Number(nRes.unreadCount || 0);
        state.dmThreads = dRes.threads || [];
        syncHeaderAuthAndBadges();
      } catch {}
    }

    if ($("#inbox-notif-count")) $("#inbox-notif-count").textContent = String(state.notifications.length);
    if ($("#inbox-dm-count")) $("#inbox-dm-count").textContent = String(state.dmThreads.length);

    const nPanel = $("#inbox-notifs-panel");
    if (nPanel) {
      nPanel.innerHTML = "";
      if (state.notifications.length === 0) {
        nPanel.innerHTML = `<p class="chat-empty">Hộp thông báo trống. Khi bạn chốt suất, đổi lịch hoặc có lời mời mới sẽ hiện tại đây.</p>`;
      } else {
        state.notifications.forEach((n) => {
          const card = document.createElement("div");
          card.className = "inbox-card" + (n.isRead ? "" : " is-unread");
          const head = document.createElement("div");
          head.className = "inbox-card-head";
          const st = document.createElement("strong");
          st.textContent = n.title;
          const tm = document.createElement("small");
          tm.textContent = n.createdAt ? new Date(n.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "";
          head.append(st, tm);
          const p = document.createElement("p");
          p.textContent = n.body;
          card.append(head, p);
          if (n.link?.gameId) {
            const go = document.createElement("button");
            go.type = "button";
            go.className = "qp-pill";
            go.style.alignSelf = "flex-start";
            go.textContent = "Mở kèo →";
            go.addEventListener("click", () => {
              $("#inbox-dialog").close();
              jumpToGameById(n.link.gameId, n.link.sportId);
            });
            card.appendChild(go);
          } else if (n.link?.threadId) {
            const go = document.createElement("button");
            go.type = "button";
            go.className = "qp-pill is-active";
            go.style.alignSelf = "flex-start";
            go.textContent = "💬 Mở tin nhắn →";
            go.addEventListener("click", () => {
              $("#inbox-dialog").close();
              openMessengerChat(null, n.link.threadId);
            });
            card.appendChild(go);
          }
          nPanel.appendChild(card);
        });
      }
    }

    const dPanel = $("#inbox-dm-panel");
    if (dPanel) {
      dPanel.innerHTML = "";
      if (state.dmThreads.length === 0) {
        dPanel.innerHTML = `<p class="chat-empty">Chưa có hội thoại riêng. Vào Khám phá → Bạn chơi &amp; Radar để gửi 1 lời mở đầu kết nối!</p>`;
      } else {
        state.dmThreads.forEach((th) => {
          const card = document.createElement("div");
          card.className = "dm-thread-card";
          const statusLabel = th.status === "accepted" ? "Đã kết nối (2 chiều)" : th.status === "pending" ? "Chờ đồng ý" : "Đã từ chối";
          const head = document.createElement("div");
          head.className = "inbox-card-head";
          const st = document.createElement("strong");
          st.textContent = `${th.peerName} · ${th.contextNote}`;
          const badge = document.createElement("span");
          badge.className = "meta-badge is-neutral";
          badge.textContent = statusLabel;
          head.append(st, badge);

          const msgsBox = document.createElement("div");
          msgsBox.className = "dm-msgs-box";
          (th.messages || []).forEach((m) => {
            const b = document.createElement("div");
            b.className = "dm-bubble" + (m.mine ? " is-mine" : "");
            b.textContent = `${m.senderName}: ${m.body}`;
            msgsBox.appendChild(b);
          });

          card.append(head, msgsBox);

          if (th.canRespond) {
            const actRow = document.createElement("div");
            actRow.className = "dm-actions-row";
            [["accept", "✓ Đồng ý mở chat"], ["reject", "Từ chối"], ["block", "Chặn"]].forEach(([act, lbl]) => {
              const btn = document.createElement("button");
              btn.type = "button";
              btn.className = "qp-pill" + (act === "accept" ? " is-active" : act === "block" ? " is-danger" : "");
              btn.textContent = lbl;
              btn.addEventListener("click", async () => {
                try {
                  await apiRequest(`/api/v7/dm/${encodeURIComponent(th.id)}/respond`, {
                    method: "POST",
                    body: JSON.stringify({ action: act, clientId: state.clientId }),
                  });
                  await loadAndRenderInbox();
                  showToast("Đã cập nhật trạng thái kết nối.");
                } catch (err) {
                  showToast(err.message);
                }
              });
              actRow.appendChild(btn);
            });
            card.appendChild(actRow);
          } else if (th.canReply) {
            const form = document.createElement("form");
            form.className = "dm-reply-form";
            form.innerHTML = `<input type="text" maxlength="400" placeholder="Nhắn hẹn lịch ra sân..." required><button type="submit" class="cta-pill-dark is-compact">Gửi</button>`;
            form.addEventListener("submit", async (e) => {
              e.preventDefault();
              const inp = form.querySelector("input");
              const body = inp.value.trim();
              if (!body) return;
              try {
                await apiRequest(`/api/v7/dm/${encodeURIComponent(th.id)}/messages`, {
                  method: "POST",
                  body: JSON.stringify({ body, clientId: state.clientId, senderName: state.displayName }),
                });
                inp.value = "";
                await loadAndRenderInbox();
              } catch (err) {
                showToast(err.message);
              }
            });
            card.appendChild(form);
          }
          dPanel.appendChild(card);
        });
      }
    }
  }

  // ---- Dedicated 2-Pane Live Peer-to-Peer Messenger Controller ----
  function initialsForName(name) {
    const parts = String(name || "SM").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "SM";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function setMessengerSideTab(tab) {
    state.messengerSideTab = tab === "peers" ? "peers" : "threads";
    const isPeers = state.messengerSideTab === "peers";
    if ($("#messenger-thread-list")) $("#messenger-thread-list").hidden = isPeers;
    if ($("#messenger-peer-list")) $("#messenger-peer-list").hidden = !isPeers;
    $("#msg-side-threads-tab")?.classList.toggle("is-active", !isPeers);
    $("#msg-side-peers-tab")?.classList.toggle("is-active", isPeers);
  }

  function stopMessengerPoll() {
    if (state.messengerPollTimer) {
      clearInterval(state.messengerPollTimer);
      state.messengerPollTimer = null;
    }
  }

  function renderMessengerMeBar() {
    const nameInp = $("#messenger-my-name");
    if (nameInp && document.activeElement !== nameInp) {
      nameInp.value = state.displayName || "";
    }
    const codeEl = $("#messenger-my-code");
    if (codeEl) codeEl.textContent = state.dmFriendCode || "SM-....";
    const discBtn = $("#btn-toggle-dm-discoverable");
    if (discBtn) {
      discBtn.setAttribute("aria-pressed", String(Boolean(state.dmDiscoverable)));
      discBtn.classList.toggle("is-active", Boolean(state.dmDiscoverable));
      discBtn.textContent = state.dmDiscoverable
        ? "🟢 Đang mở · Người thật thấy bạn"
        : "🙈 Đang ẩn · Chỉ nối qua mã";
    }
  }

  async function syncDmPresence(overrideDiscoverable) {
    if (!state.apiLive) return null;
    try {
      const payload = {
        clientId: state.clientId,
        displayName: state.displayName,
        city: state.city,
        sportId: getActiveSport().id,
      };
      if (overrideDiscoverable !== undefined) {
        payload.discoverable = Boolean(overrideDiscoverable);
      }
      const res = await apiRequest("/api/v7/dm/presence", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res?.me) {
        state.dmFriendCode = res.me.friendCode || state.dmFriendCode;
        state.dmDiscoverable = Boolean(res.me.discoverable);
        renderMessengerMeBar();
      }
      return res?.me || null;
    } catch {
      return null;
    }
  }

  function startMessengerPoll() {
    stopMessengerPoll();
    state.messengerPollTimer = setInterval(() => {
      const dlg = $("#chat-dialog");
      if (!dlg || !dlg.open) {
        stopMessengerPoll();
        return;
      }
      if (!document.hidden && state.apiLive) {
        loadMessengerData(true);
      }
    }, 2500);
  }

  async function loadMessengerData(silent = false) {
    const q = ($("#messenger-search-input")?.value || "").trim();
    if (state.apiLive) {
      try {
        const [dRes, pRes] = await Promise.all([
          apiRequest("/api/v7/dm/threads"),
          apiRequest(`/api/v7/dm/peers?q=${encodeURIComponent(q)}`),
          !silent ? syncDmPresence() : Promise.resolve(null),
        ]);
        const nextThreads = dRes.threads || [];
        const totalMsgs = nextThreads.reduce((acc, t) => acc + (t.messages || []).length, 0);
        const gotNewIncoming = silent && totalMsgs > state.lastKnownDmCount;
        state.lastKnownDmCount = totalMsgs;
        state.dmThreads = nextThreads;
        state.pendingDmCount = Number(dRes.pendingIncoming || 0);
        state.dmPeers = pRes.peers || [];
        syncHeaderAuthAndBadges();
        if (gotNewIncoming) playMechanicalTick(false);
        if (q && state.dmPeers.some((p) => p.matchedByCode)) {
          setMessengerSideTab("peers");
        }
      } catch {}
    } else {
      state.dmPeers = [];
    }
    renderMessengerMeBar();
    renderMessengerUI(!silent);
  }

  async function openMessengerChatByCode(codeRaw) {
    const clean = String(codeRaw || "").trim().toUpperCase();
    if (!clean) return openMessengerChat();
    await openMessengerChat();
    const inp = $("#messenger-search-input");
    if (inp) inp.value = clean;
    setMessengerSideTab("peers");
    await loadMessengerData(false);
    const hit = (state.dmPeers || []).find((p) => p.matchedByCode || String(p.friendCode || "").toUpperCase() === clean);
    if (hit) {
      selectMessengerPeer(hit);
    } else {
      showToast(`Chưa tìm thấy người chơi với mã ${clean}. Hãy kiểm tra lại mã hoặc bảo bạn mở mục Tin nhắn trước nhé!`);
    }
  }

  function renderMessengerUI(shouldScroll = false) {
    const q = foldVi($("#messenger-search-input")?.value || "");
    const threads = (state.dmThreads || []).filter((th) =>
      !q || foldVi(`${th.peerName} ${th.contextNote} ${(th.messages || []).map((m) => m.body).join(" ")}`).includes(q)
    );
    const peers = (state.dmPeers || []).filter((p) =>
      !q || p.matchedByCode || foldVi(`${p.displayName} ${p.friendCode || ""} ${p.areaLabel} ${p.subtitle}`).includes(q)
    );

    if ($("#msg-threads-count")) $("#msg-threads-count").textContent = String((state.dmThreads || []).length);
    if ($("#msg-peers-count")) $("#msg-peers-count").textContent = String((state.dmPeers || []).length);

    // 1. Render Threads Sidebar (100% Real Human Threads)
    const tList = $("#messenger-thread-list");
    if (tList) {
      tList.innerHTML = "";
      if (threads.length === 0) {
        tList.innerHTML = `<p class="chat-empty">Chưa có hội thoại với người thật. Hãy gửi <b>Mã kết bạn (${state.dmFriendCode || "SM-..."})</b> cho bạn bè hoặc nhập mã của họ vào ô tìm kiếm phía trên!</p>`;
      } else {
        threads.forEach((th) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "messenger-row-btn" + (state.activeDmThreadId === th.id ? " is-active" : "");
          const lastMsg = (th.messages || [])[th.messages.length - 1];
          const preview = lastMsg ? `${lastMsg.mine ? "Bạn: " : ""}${lastMsg.body}` : th.contextNote;
          btn.innerHTML = `
            <span class="messenger-avatar" aria-hidden="true"></span>
            <span class="messenger-row-meta">
              <span class="messenger-row-top">
                <strong></strong>
                ${th.canRespond ? `<span class="messenger-pill-dot" title="Lời mời kết nối mới"></span>` : ""}
              </span>
              <small></small>
            </span>
          `;
          btn.querySelector(".messenger-avatar").textContent = initialsForName(th.peerName);
          btn.querySelector("strong").textContent = th.peerName;
          btn.querySelector("small").textContent = preview;
          btn.addEventListener("click", () => {
            state.activeDmThreadId = th.id;
            state.draftDmPeer = null;
            renderMessengerUI(true);
            $("#messenger-composer-input")?.focus();
          });
          tList.appendChild(btn);
        });
      }
    }

    // 2. Render Real Opt-In Humans Sidebar (ZERO BOTS / SEEDS!)
    const pList = $("#messenger-peer-list");
    if (pList) {
      pList.innerHTML = "";
      if (peers.length === 0) {
        pList.innerHTML = `<p class="chat-empty">Chưa có người thật nào bật hiển thị (hoặc khớp mã tìm kiếm). Bấm nút <b>🙈 Đang ẩn · Chỉ nối qua mã</b> ở thanh trên để mở hiển thị, hoặc nhập đúng <b>Mã SM-XXXX</b> của bạn bè để nhắn tin 2 người thật!</p>`;
      } else {
        peers.forEach((p) => {
          const btn = document.createElement("button");
          btn.type = "button";
          const isCurDraft = state.draftDmPeer && state.draftDmPeer.id === p.id;
          btn.className = "messenger-row-btn" + (isCurDraft ? " is-active" : "");
          const spLabel = SPORTS.find((s) => s.id === p.sportId)?.label || "Thể thao";
          btn.innerHTML = `
            <span class="messenger-avatar" aria-hidden="true"></span>
            <span class="messenger-row-meta">
              <span class="messenger-row-top"><strong></strong></span>
              <small></small>
            </span>
          `;
          btn.querySelector(".messenger-avatar").textContent = initialsForName(p.displayName);
          const strongEl = btn.querySelector("strong");
          if (p.online) {
            const dot = document.createElement("span");
            dot.className = "messenger-online-dot";
            dot.title = "Đang hoạt động";
            strongEl.appendChild(dot);
          }
          strongEl.appendChild(document.createTextNode(p.displayName));
          btn.querySelector("small").textContent = `${p.friendCode ? `${p.friendCode} · ` : ""}${spLabel} · ${p.areaLabel || ""}`;
          btn.addEventListener("click", () => {
            selectMessengerPeer(p);
          });
          pList.appendChild(btn);
        });
      }
    }

    // 3. Render Right Active Conversation Pane
    const emptyEl = $("#messenger-empty-state");
    const activeEl = $("#messenger-active-pane");
    const activeThread = (state.dmThreads || []).find((t) => t.id === state.activeDmThreadId) || null;
    const draft = !activeThread ? state.draftDmPeer : null;

    if (!activeThread && !draft) {
      if (emptyEl) emptyEl.hidden = false;
      if (activeEl) activeEl.hidden = true;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    if (activeEl) activeEl.hidden = false;

    const peerName = activeThread ? activeThread.peerName : draft.displayName;
    const sportId = activeThread ? activeThread.sportId : draft.sportId || getActiveSport().id;
    const sportLbl = SPORTS.find((s) => s.id === sportId)?.label || "Thể thao";
    if ($("#messenger-peer-avatar")) $("#messenger-peer-avatar").textContent = initialsForName(peerName);
    if ($("#messenger-peer-name")) $("#messenger-peer-name").textContent = peerName;
    if ($("#messenger-peer-meta")) {
      $("#messenger-peer-meta").textContent = activeThread
        ? activeThread.contextNote
        : `Bắt đầu kết nối · Môn ${sportLbl}${draft.areaLabel ? ` · ${draft.areaLabel}` : ""}`;
    }

    const statusBadge = $("#messenger-peer-status");
    const consentBar = $("#messenger-consent-bar");
    const msgsList = $("#messenger-messages-list");
    const hintEl = $("#messenger-composer-hint");
    const compForm = $("#messenger-composer-form");
    const compInput = $("#messenger-composer-input");

    if (activeThread) {
      const statusText =
        activeThread.status === "accepted"
          ? "✓ Chat 2 chiều"
          : activeThread.canRespond
          ? "Lời mời mới"
          : activeThread.status === "pending"
          ? "Chờ đồng ý"
          : "Đã đóng";
      if (statusBadge) statusBadge.textContent = statusText;
      if (consentBar) consentBar.hidden = !activeThread.canRespond;

      if (msgsList) {
        const prevCount = msgsList.childElementCount;
        msgsList.innerHTML = "";
        (activeThread.messages || []).forEach((m) => {
          const wrap = document.createElement("div");
          wrap.className = "msg-bubble-wrap" + (m.mine ? " is-mine" : "");
          const bubble = document.createElement("div");
          bubble.className = "msg-bubble";
          bubble.textContent = m.body;
          const tm = document.createElement("span");
          tm.className = "msg-bubble-time";
          tm.textContent = `${m.mine ? "Bạn" : m.senderName} · ${
            m.createdAt ? new Date(m.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "Vừa xong"
          }`;
          wrap.append(bubble, tm);
          msgsList.appendChild(wrap);
        });
        if (shouldScroll || msgsList.childElementCount > prevCount) {
          msgsList.scrollTop = msgsList.scrollHeight;
        }
      }

      if (activeThread.canReply) {
        if (hintEl) hintEl.hidden = true;
        if (compForm) compForm.hidden = false;
        if (compInput) compInput.placeholder = `Nhắn cho ${peerName} (hẹn giờ, chọn sân...)`;
      } else {
        if (compForm) compForm.hidden = true;
        if (hintEl) {
          hintEl.hidden = false;
          hintEl.textContent = activeThread.canRespond
            ? "Bấm '✓ Đồng ý mở chat' ở trên để bắt đầu trò chuyện 2 chiều."
            : activeThread.status === "pending"
            ? "Đã gửi 1 lời mở đầu. Chat 2 chiều sẽ tự mở ngay khi người nhận đồng ý."
            : "Hội thoại này đã kết thúc.";
        }
      }
    } else if (draft) {
      if (statusBadge) statusBadge.textContent = "Hội thoại mới";
      if (consentBar) consentBar.hidden = true;
      if (msgsList) {
        msgsList.innerHTML = `<p class="chat-empty">Hãy gửi 1 lời mở đầu lịch sự để kết nối với <b>${peerName}</b> (không kèm SĐT hay link ngoài). Chat 2 chiều mở ngay khi đối phương đồng ý!</p>`;
      }
      if (hintEl) {
        hintEl.hidden = false;
        hintEl.textContent = "🛡️ Chống làm phiền SportMap: gửi 1 lời mở đầu, không đưa SĐT/email/link ngoài.";
      }
      if (compForm) compForm.hidden = false;
      if (compInput) compInput.placeholder = `Gửi lời chào mở đầu cho ${peerName}...`;
    }
  }

  function selectMessengerPeer(peer) {
    if (!peer || !peer.id) return;
    const existing = (state.dmThreads || []).find((th) => th.peerId === peer.id);
    if (existing) {
      state.activeDmThreadId = existing.id;
      state.draftDmPeer = null;
      setMessengerSideTab("threads");
    } else {
      state.activeDmThreadId = null;
      state.draftDmPeer = {
        id: peer.id,
        displayName: peer.displayName || "Người chơi SportMap",
        sportId: peer.sportId || getActiveSport().id,
        areaLabel: peer.areaLabel || "",
      };
    }
    renderMessengerUI(true);
    $("#messenger-composer-input")?.focus();
  }

  async function openMessengerChat(presetPeer = null, presetThreadId = null) {
    setCompanionPopover(false);
    const dlg = $("#chat-dialog");
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    await loadMessengerData(false);

    if (presetThreadId) {
      state.activeDmThreadId = presetThreadId;
      state.draftDmPeer = null;
      setMessengerSideTab("threads");
    } else if (presetPeer && presetPeer.id) {
      selectMessengerPeer(presetPeer);
    } else if ((state.dmThreads || []).length > 0) {
      setMessengerSideTab("threads");
      if (!state.activeDmThreadId) state.activeDmThreadId = state.dmThreads[0].id;
    } else {
      setMessengerSideTab("peers");
    }
    renderMessengerUI(true);
    startMessengerPoll();
  }

  // ---- Gentle Ambient Web Audio BGM Toggle (Matches Original Pino Audio Setting) ----
  let bgmTimer = null;
  function setBgmEnabled(on) {
    state.bgmEnabled = Boolean(on);
    const btn = $("#ctrl-bgm");
    const lbl = $("#lbl-ctrl-bgm");
    if (btn) btn.setAttribute("aria-pressed", String(state.bgmEnabled));
    if (lbl) lbl.textContent = state.bgmEnabled ? "Nhạc nền: Bật" : "Nhạc nền: Tắt";
    clearInterval(bgmTimer);
    bgmTimer = null;
    if (!state.bgmEnabled) return;
    const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63];
    let step = 0;
    const pulse = () => {
      if (!state.bgmEnabled || document.hidden) return;
      try {
        const ctx = ensureAudioCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(notes[step++ % notes.length], ctx.currentTime);
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.018, ctx.currentTime + 0.12);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 1.15);
      } catch {}
    };
    pulse();
    bgmTimer = setInterval(pulse, 1300);
  }

  // ---------------- ARENA PORTAL LOGIN (3 live 3D companions) ----------------
  const PORTAL_LANE_HINTS = {
    guys: "Tìm kèo, giữ suất và nhắn tin với người chơi thật.",
    partner: "Chủ sân · CLB: sau khi Admin gắn mác Đối tác, bạn được cập nhật sự kiện sân.",
    admin: "Quản trị viên: gắn mác Đối tác sân, duyệt yêu cầu và xem nhật ký thao tác.",
  };
  const PORTAL_STATUS_TEXT = {
    idle: "Ba người bạn đồng hành. Một sân chơi chung.",
    typing: "Bibi, Pino và Kiko đang chăm chú lắng nghe…",
    hidden: "Cả ba đã che mắt — bí mật của bạn được bảo vệ.",
    peeking: "Chỉ hé nhìn một chút thôi…",
    register: "Chào thành viên mới! Cả ba vẫy tay đón bạn 👋",
    error: "Ối, thông tin chưa khớp. Thử lại nhé!",
    success: "Vào sân thôi! 🎉",
  };
  const portal = {
    state: "idle",
    lane: "guys",
    trio: null,
    raf: 0,
    lastTs: 0,
    pointerX: 0,
    pointerY: 0,
    keyPulse: 0,
    revertTimer: 0,
  };

  function readAccentHex() {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--sm-neon").trim();
    return /^#[0-9a-f]{3,8}$/i.test(v) ? v : "#2ee5a8";
  }

  function setPortalState(next, holdMs = 0) {
    portal.state = next;
    const dlg = $("#auth-dialog");
    if (dlg) dlg.dataset.portalState = next;
    const pill = $("#portal-status-pill");
    if (pill) pill.textContent = PORTAL_STATUS_TEXT[next] || PORTAL_STATUS_TEXT.idle;
    clearTimeout(portal.revertTimer);
    if (holdMs > 0) {
      portal.revertTimer = setTimeout(() => setPortalState(derivePortalFocusState()), holdMs);
    }
  }

  function derivePortalFocusState() {
    const active = document.activeElement;
    const pw = $("#auth-password");
    const pwBtn = $("#btn-toggle-auth-pw");
    if (active === pw || active === pwBtn) return pw && pw.type === "text" ? "peeking" : "hidden";
    if (active && active.closest && active.closest("#auth-form") && active.tagName === "INPUT") return "typing";
    return state.authTab === "register" ? "register" : "idle";
  }

  function seedPortalSparks() {
    const host = $("#portal-sparks");
    if (!host || host.childElementCount) return;
    const colors = ["var(--sm-neon)", "#38bdf8", "#fb923c", "#a78bfa"];
    for (let i = 0; i < 22; i++) {
      const s = document.createElement("i");
      s.style.setProperty("--x", `${Math.round(Math.random() * 100)}%`);
      s.style.setProperty("--s", `${2 + Math.round(Math.random() * 4)}px`);
      s.style.setProperty("--d", `${7 + Math.random() * 8}s`);
      s.style.setProperty("--delay", `${-Math.random() * 12}s`);
      s.style.setProperty("--drift", `${Math.round(Math.random() * 80 - 40)}px`);
      s.style.setProperty("--c", colors[i % colors.length]);
      host.appendChild(s);
    }
  }

  function startPortalTrio() {
    const canvas = $("#login-trio-canvas");
    const fallback = $("#portal-trio-fallback");
    if (!portal.trio && canvas && window.SportMapLoginTrio3D) {
      try {
        const t = new window.SportMapLoginTrio3D(canvas);
        portal.trio = t.ready ? t : null;
      } catch {
        portal.trio = null;
      }
    }
    if (canvas) canvas.hidden = !portal.trio;
    if (fallback) fallback.hidden = Boolean(portal.trio);
    if (!portal.trio || portal.raf) return;
    portal.lastTs = performance.now();
    const loop = (now) => {
      if (!$("#auth-dialog")?.open) {
        portal.raf = 0;
        return;
      }
      const dt = Math.min(0.05, (now - portal.lastTs) / 1000);
      portal.lastTs = now;
      portal.trio.render({
        state: portal.state,
        dt,
        pointerX: portal.pointerX,
        pointerY: portal.pointerY,
        keyPulse: portal.keyPulse,
        accentHex: readAccentHex(),
        darkMode: document.documentElement.dataset.theme !== "light",
        reduced: document.documentElement.dataset.motion === "reduced",
      });
      portal.keyPulse = 0;
      portal.raf = requestAnimationFrame(loop);
    };
    portal.raf = requestAnimationFrame(loop);
  }

  function openAuthPortal(lane) {
    if (lane && PORTAL_LANE_HINTS[lane]) setPortalLane(lane);
    syncAuthDialogView();
    seedPortalSparks();
    const dlg = $("#auth-dialog");
    if (dlg && !dlg.open) dlg.showModal();
    setPortalState(state.authUser ? "success" : derivePortalFocusState(), state.authUser ? 1400 : 0);
    startPortalTrio();
    if (portal.trio) portal.trio.triggerReaction("wave");
  }

  function setPortalLane(lane) {
    portal.lane = PORTAL_LANE_HINTS[lane] ? lane : "guys";
    const dlg = $("#auth-dialog");
    if (dlg) dlg.dataset.portalRole = portal.lane;
    document.querySelectorAll("[data-portal-lane]").forEach((b) => {
      const on = b.dataset.portalLane === portal.lane;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-checked", String(on));
    });
    const hint = $("#portal-lane-hint");
    if (hint) hint.textContent = PORTAL_LANE_HINTS[portal.lane];
  }

  function roleOf(user) {
    return user?.role === "admin" || user?.role === "partner" ? user.role : user ? "member" : "guest";
  }
  function canManageEvents() {
    const r = roleOf(state.authUser);
    return r === "admin" || r === "partner";
  }

  function syncAuthDialogView() {
    const guestEl = $("#auth-guest-view");
    const memEl = $("#auth-member-view");
    if (state.authUser) {
      const u = state.authUser;
      const role = roleOf(u);
      if (guestEl) guestEl.hidden = true;
      if (memEl) memEl.hidden = false;
      if ($("#auth-member-name")) $("#auth-member-name").textContent = u.displayName;
      if ($("#auth-member-email")) $("#auth-member-email").textContent = u.email;
      if ($("#auth-member-avatar")) $("#auth-member-avatar").textContent = initialsForName(u.displayName);
      const rb = $("#auth-role-badge");
      if (rb) {
        rb.dataset.role = role;
        rb.textContent = role === "admin" ? "👑 Quản trị viên" : role === "partner" ? "🤝 Đối tác sân" : "🏸 Thành viên (Guys)";
      }
      const pb = $("#auth-partner-badge");
      if (pb) {
        pb.hidden = role !== "partner";
        pb.textContent = `🏷️ ${u.partnerBadge || "Đối tác sân chính thức"}${u.partnerVenueName ? ` · ${u.partnerVenueName}` : ""}`;
      }
      if ($("#btn-open-admin-console")) $("#btn-open-admin-console").hidden = role !== "admin";
      if ($("#btn-open-event-studio")) $("#btn-open-event-studio").hidden = !(role === "admin" || role === "partner");
      if ($("#btn-open-partner-request")) $("#btn-open-partner-request").hidden = role !== "member";
      if ($("#portal-admin-claim")) $("#portal-admin-claim").hidden = role === "admin";
      const reqStatus = $("#portal-request-status");
      if (reqStatus) {
        const r = state.myPartnerRequest;
        if (role === "member" && r) {
          reqStatus.hidden = false;
          reqStatus.textContent =
            r.status === "pending"
              ? `⏳ Đang chờ Admin duyệt gắn mác cho "${r.venueName}".`
              : r.status === "rejected"
              ? `Yêu cầu cho "${r.venueName}" chưa được duyệt. Bạn có thể bổ sung và gửi lại.`
              : `✓ Yêu cầu "${r.venueName}" đã được duyệt.`;
        } else {
          reqStatus.hidden = true;
        }
      }
    } else {
      if (guestEl) guestEl.hidden = false;
      if (memEl) memEl.hidden = true;
      const isReg = state.authTab === "register";
      if ($("#auth-name-wrap")) $("#auth-name-wrap").hidden = !isReg;
      if ($("#auth-display-name")) $("#auth-display-name").required = isReg;
      if ($("#auth-password")) $("#auth-password").autocomplete = isReg ? "new-password" : "current-password";
      if ($("#btn-auth-submit")) $("#btn-auth-submit").textContent = isReg ? "Tạo tài khoản →" : "Đăng nhập →";
      if ($("#auth-tab-login")) $("#auth-tab-login").classList.toggle("is-active", !isReg);
      if ($("#auth-tab-register")) $("#auth-tab-register").classList.toggle("is-active", isReg);
      if ($("#portal-intro")) $("#portal-intro").hidden = !isReg;
      if ($("#portal-switch-login")) $("#portal-switch-login").hidden = isReg;
      if ($("#btn-portal-to-login")) $("#btn-portal-to-login").hidden = !isReg;
    }
  }

  // ---------------- PARTNER REQUEST · ADMIN CONSOLE · VENUE EVENTS ----------------
  async function refreshMyPartnerRequest() {
    if (!state.apiLive || !state.authUser) {
      state.myPartnerRequest = null;
      return;
    }
    try {
      const res = await apiRequest("/api/v7/partner/request");
      state.myPartnerRequest = res.request || null;
      if (res.user) state.authUser = res.user;
    } catch {}
  }

  function openPartnerRequest() {
    if (!state.authUser) {
      showToast("Đăng nhập trước, sau đó gửi yêu cầu gắn mác Đối tác sân nhé!");
      openAuthPortal("partner");
      return;
    }
    if (canManageEvents()) {
      openEventStudio();
      return;
    }
    $("#auth-dialog")?.open && $("#auth-dialog").close();
    if ($("#pr-venue-name") && state.myPartnerRequest?.venueName) $("#pr-venue-name").value = state.myPartnerRequest.venueName;
    $("#partner-request-dialog")?.showModal();
  }

  const ADMIN_UI = { tab: "requests", data: null, q: "" };

  async function openAdminConsole() {
    if (roleOf(state.authUser) !== "admin") {
      showToast("Chỉ Quản trị viên mới mở được Bảng Quản trị.");
      return;
    }
    $("#auth-dialog")?.open && $("#auth-dialog").close();
    $("#admin-dialog")?.showModal();
    await loadAdminOverview();
  }

  async function loadAdminOverview() {
    try {
      ADMIN_UI.data = await apiRequest("/api/v7/admin/overview");
      renderAdminConsole();
    } catch (err) {
      showToast(err.message);
    }
  }

  function setAdminTab(tab) {
    ADMIN_UI.tab = tab;
    document.querySelectorAll("[data-admin-tab]").forEach((b) => b.classList.toggle("is-active", b.dataset.adminTab === tab));
    if ($("#admin-requests-list")) $("#admin-requests-list").hidden = tab !== "requests";
    if ($("#admin-users-pane")) $("#admin-users-pane").hidden = tab !== "users";
    if ($("#admin-audit-list")) $("#admin-audit-list").hidden = tab !== "audit";
  }

  function fmtShortDate(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
    } catch {
      return "";
    }
  }

  function makeEl(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  async function adminSetRole(userId, payload) {
    try {
      const res = await apiRequest(`/api/v7/admin/users/${encodeURIComponent(userId)}/role`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      ADMIN_UI.data = res.overview;
      if (state.authUser && res.user?.id === state.authUser.id) state.authUser = res.user;
      renderAdminConsole();
      showToast(payload.role === "partner" ? `✓ Đã gắn mác "${res.user.partnerBadge}" cho ${res.user.displayName}` : `✓ Đã cập nhật vai trò ${res.user.displayName}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function adminReview(requestId, action, extra = {}) {
    try {
      const res = await apiRequest(`/api/v7/admin/partner-requests/${encodeURIComponent(requestId)}/review`, {
        method: "POST",
        body: JSON.stringify({ action, ...extra }),
      });
      ADMIN_UI.data = res.overview;
      renderAdminConsole();
      showToast(action === "approve" ? "✓ Đã duyệt & gắn mác Đối tác sân" : "Đã từ chối yêu cầu");
    } catch (err) {
      showToast(err.message);
    }
  }

  function renderAdminConsole() {
    const d = ADMIN_UI.data;
    if (!d) return;
    const stats = $("#admin-stats");
    if (stats) {
      stats.innerHTML = "";
      [
        ["Tổng tài khoản", d.stats.totalUsers],
        ["Đối tác sân", d.stats.partners],
        ["Admin", d.stats.admins],
        ["Chờ duyệt", d.stats.pendingPartnerRequests],
      ].forEach(([label, val]) => {
        const box = makeEl("div", "admin-stat");
        box.append(makeEl("span", "", label), makeEl("strong", "", String(val)));
        stats.appendChild(box);
      });
    }

    // Partner requests
    const reqList = $("#admin-requests-list");
    if (reqList) {
      reqList.innerHTML = "";
      if (!d.partnerRequests.length) reqList.appendChild(makeEl("p", "admin-empty", "Chưa có yêu cầu gắn mác Đối tác nào."));
      d.partnerRequests.forEach((r) => {
        const row = makeEl("div", "admin-row");
        const top = makeEl("div", "admin-row-top");
        const who = makeEl("div");
        who.append(makeEl("strong", "", r.userName), document.createElement("br"), makeEl("small", "", `${r.userEmail} · ${fmtShortDate(r.createdAt)}`));
        const chip = makeEl("span", "role-badge", r.status === "pending" ? "⏳ Chờ duyệt" : r.status === "approved" ? "✓ Đã duyệt" : "✕ Từ chối");
        chip.dataset.role = r.status === "approved" ? "partner" : "member";
        top.append(who, chip);
        row.appendChild(top);
        row.appendChild(makeEl("small", "", `🏟️ ${r.venueName} · Nhãn đề xuất: ${r.badgeRequested}`));
        if (r.note) row.appendChild(makeEl("small", "", `“${r.note}”`));
        if (r.status === "pending") {
          const ctr = makeEl("div", "admin-row-controls");
          const badgeInp = document.createElement("input");
          badgeInp.maxLength = 48;
          badgeInp.value = r.badgeRequested;
          badgeInp.setAttribute("aria-label", "Nhãn Đối tác sẽ gắn");
          const ok = makeEl("button", "cta-pill-dark", "Duyệt & gắn mác");
          ok.type = "button";
          ok.addEventListener("click", () => adminReview(r.id, "approve", { partnerBadge: badgeInp.value.trim(), partnerVenueName: r.venueName, partnerVenueId: r.venueId }));
          const no = makeEl("button", "hud-ghost-pill", "Từ chối");
          no.type = "button";
          no.addEventListener("click", () => adminReview(r.id, "reject", { reason: "Chưa đủ thông tin xác minh sân hợp tác." }));
          ctr.append(badgeInp, ok, no);
          row.appendChild(ctr);
        }
        reqList.appendChild(row);
      });
    }

    // Users
    const usersList = $("#admin-users-list");
    if (usersList) {
      usersList.innerHTML = "";
      const q = foldVi(ADMIN_UI.q || "");
      const users = d.users.filter((u) => !q || foldVi(`${u.displayName} ${u.email}`).includes(q));
      if (!users.length) usersList.appendChild(makeEl("p", "admin-empty", "Không tìm thấy tài khoản phù hợp."));
      users.forEach((u) => {
        const row = makeEl("div", "admin-row");
        const top = makeEl("div", "admin-row-top");
        const who = makeEl("div");
        who.append(makeEl("strong", "", u.displayName), document.createElement("br"), makeEl("small", "", u.email));
        const chip = makeEl("span", "role-badge", u.role === "admin" ? "👑 Admin" : u.role === "partner" ? `🤝 ${u.partnerBadge || "Đối tác"}` : "🏸 Guys");
        chip.dataset.role = u.role;
        top.append(who, chip);
        row.appendChild(top);

        const ctr = makeEl("div", "admin-row-controls");
        const sel = document.createElement("select");
        sel.setAttribute("aria-label", `Vai trò của ${u.displayName}`);
        [["member", "Thành viên (Guys)"], ["partner", "Đối tác sân"], ["admin", "Quản trị viên"]].forEach(([v, l]) => {
          const o = document.createElement("option");
          o.value = v;
          o.textContent = l;
          if (u.role === v) o.selected = true;
          sel.appendChild(o);
        });
        const badgeInp = document.createElement("input");
        badgeInp.maxLength = 48;
        badgeInp.placeholder = "Nhãn Đối tác (VD: Đối tác Sân Kỳ Hòa)";
        badgeInp.value = u.partnerBadge || "";
        const venueInp = document.createElement("input");
        venueInp.maxLength = 90;
        venueInp.placeholder = "Sân hợp tác";
        venueInp.setAttribute("list", "venue-datalist");
        venueInp.value = u.partnerVenueName || "";
        const syncVis = () => {
          const isP = sel.value === "partner";
          badgeInp.hidden = !isP;
          venueInp.hidden = !isP;
        };
        sel.addEventListener("change", syncVis);
        syncVis();
        const save = makeEl("button", "cta-pill-dark", "Lưu");
        save.type = "button";
        save.addEventListener("click", () =>
          adminSetRole(u.id, {
            role: sel.value,
            partnerBadge: badgeInp.value.trim(),
            partnerVenueName: venueInp.value.trim(),
            partnerVenueId: (state.venues || []).find((v) => v.name === venueInp.value.trim())?.id || "",
          })
        );
        ctr.append(sel, badgeInp, venueInp, save);
        row.appendChild(ctr);
        usersList.appendChild(row);
      });
    }

    // Audit
    const audit = $("#admin-audit-list");
    if (audit) {
      audit.innerHTML = "";
      if (!d.auditLogs.length) audit.appendChild(makeEl("p", "admin-empty", "Chưa có thao tác quản trị nào."));
      d.auditLogs.forEach((a) => {
        const row = makeEl("div", "admin-row");
        row.append(makeEl("strong", "", `${a.adminName} → ${a.targetName}`), makeEl("small", "", `${a.detail} · ${fmtShortDate(a.createdAt)}`));
        audit.appendChild(row);
      });
    }
    setAdminTab(ADMIN_UI.tab);
  }

  const EVENT_TYPE_UI = { tournament: "🏆 Giải đấu", open_play: "🤝 Giao lưu mở", promo: "🎁 Ưu đãi sân", notice: "📢 Thông báo" };

  async function loadVenueEvents() {
    if (!state.apiLive) return;
    try {
      const res = await apiRequest(`/api/v7/venue-events?city=${encodeURIComponent(state.city)}`);
      state.venueEvents = res.events || [];
    } catch {}
  }

  function resetVenueEventForm() {
    const f = $("#venue-event-form");
    if (!f) return;
    f.reset();
    $("#ve-id").value = "";
    $("#ve-sport").value = getActiveSport()?.id || "badminton";
    if (state.authUser?.partnerVenueName) $("#ve-venue").value = state.authUser.partnerVenueName;
    $("#btn-ve-submit").textContent = "Đăng sự kiện →";
  }

  function renderVenueEvents() {
    const manage = canManageEvents();
    if ($("#venue-event-form")) $("#venue-event-form").hidden = !manage;
    if ($("#event-locked-note")) $("#event-locked-note").hidden = manage;
    const sub = $("#event-studio-sub");
    if (sub) {
      const u = state.authUser;
      sub.textContent = manage
        ? roleOf(u) === "admin"
          ? "Bạn là Quản trị viên: có thể đăng, sửa và gỡ mọi sự kiện sân."
          : `Đang đăng với mác “${u.partnerBadge || "Đối tác sân"}”. Bạn chỉ sửa được sự kiện do mình đăng.`
        : `Giải đấu, giờ giao lưu và ưu đãi tại ${CITY_LABELS[state.city] || "khu vực"} do Bên hợp tác đã được Admin gắn mác đăng tải.`;
    }
    const list = $("#venue-event-list");
    if (!list) return;
    list.innerHTML = "";
    const events = state.venueEvents || [];
    if (!events.length) {
      list.appendChild(makeEl("p", "admin-empty", "Chưa có sự kiện sân nào tại khu vực này."));
      return;
    }
    const isAdmin = roleOf(state.authUser) === "admin";
    events.forEach((ev) => {
      const card = makeEl("article", "event-card");
      const top = makeEl("div", "event-card-top");
      top.append(makeEl("span", "event-type-chip", EVENT_TYPE_UI[ev.eventType] || ev.eventTypeLabel), makeEl("small", "event-meta", ev.sportLabel));
      card.append(top, makeEl("h4", "", ev.title));
      card.appendChild(makeEl("span", "event-meta", `🏟️ ${ev.venueName}`));
      card.appendChild(makeEl("span", "event-meta", `🕒 ${ev.timeWindow}`));
      if (ev.feeNote) card.appendChild(makeEl("p", "", `💸 ${ev.feeNote}`));
      card.appendChild(makeEl("p", "", ev.description));
      card.appendChild(makeEl("span", "event-organizer", `✔ ${ev.organizerBadge} · ${ev.organizerName}`));
      const editable = isAdmin || (state.authUser && ev.organizerId === state.authUser.id);
      if (editable && canManageEvents()) {
        const act = makeEl("div", "event-card-actions");
        const edit = makeEl("button", "qp-pill", "✏️ Sửa");
        edit.type = "button";
        edit.addEventListener("click", () => {
          $("#ve-id").value = ev.id;
          $("#ve-sport").value = ev.sportId;
          $("#ve-type").value = ev.eventType;
          $("#ve-title").value = ev.title;
          $("#ve-venue").value = ev.venueName;
          $("#ve-time").value = ev.timeWindow;
          $("#ve-fee").value = ev.feeNote || "";
          $("#ve-desc").value = ev.description;
          $("#btn-ve-submit").textContent = "Lưu cập nhật →";
          $("#ve-title").focus();
        });
        const del = makeEl("button", "qp-pill is-danger", "Gỡ");
        del.type = "button";
        del.addEventListener("click", async () => {
          try {
            const res = await apiRequest(`/api/v7/venue-events/${encodeURIComponent(ev.id)}?city=${encodeURIComponent(state.city)}`, { method: "DELETE" });
            state.venueEvents = res.events || [];
            renderVenueEvents();
            showToast("Đã gỡ sự kiện sân.");
          } catch (err) {
            showToast(err.message);
          }
        });
        act.append(edit, del);
        card.appendChild(act);
      }
      list.appendChild(card);
    });
  }

  async function openEventStudio() {
    $("#auth-dialog")?.open && $("#auth-dialog").close();
    if (state.companionOpen) setCompanionPopover(false);
    renderVenueEvents();
    resetVenueEventForm();
    $("#event-studio-dialog")?.showModal();
    await loadVenueEvents();
    renderVenueEvents();
  }

  function routeAfterLogin(user) {
    const role = roleOf(user);
    if (portal.lane === "admin") {
      if (role === "admin") return openAdminConsole();
      showToast("Tài khoản chưa có quyền Admin. Nhập khóa kích hoạt máy chủ nếu bạn là quản trị viên.");
      openAuthPortal("admin");
      const claim = $("#portal-admin-claim");
      if (claim) claim.open = true;
      return;
    }
    if (portal.lane === "partner") {
      if (role === "partner" || role === "admin") return openEventStudio();
      return openPartnerRequest();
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

    // Panel tabs (Slots · Chat · Off-App Expenses · Utility Tools)
    $("#tab-slots").addEventListener("click", () => setPanelTab("slots"));
    $("#tab-chat").addEventListener("click", () => setPanelTab("chat"));
    $("#tab-expenses")?.addEventListener("click", () => setPanelTab("expenses"));
    $("#tab-tools")?.addEventListener("click", () => setPanelTab("tools"));

    // Reconfirm seat after host reschedules (B09)
    $("#btn-reconfirm-seat")?.addEventListener("click", async () => {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      try {
        if (state.apiLive) {
          await apiRequest(`/api/v7/games/${encodeURIComponent(match.id)}/reconfirm`, {
            method: "POST",
            body: JSON.stringify({ city: state.city, clientId: state.clientId }),
          });
        }
        const j = state.joinedGames.get(match.id);
        if (j) j.needsReconfirmation = false;
        showToast("✓ Đã xác nhận lại suất theo giờ/sân mới!");
        renderShowcase();
      } catch (err) {
        showToast(err.message);
      }
    });

    // Off-App Expense Form (B07 — Record-Only)
    $("#expense-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      const label = $("#exp-label").value.trim();
      const amountVnd = Number($("#exp-amount").value);
      if (!label || !amountVnd) return;
      try {
        if (state.apiLive) {
          const data = await apiRequest(`/api/v7/games/${encodeURIComponent(match.id)}/expenses`, {
            method: "POST",
            body: JSON.stringify({ city: state.city, label, amountVnd, paidBy: state.displayName, clientId: state.clientId }),
          });
          state.expensesByGame.set(match.id, data);
        } else {
          const cur = state.expensesByGame.get(match.id) || { items: [], totalVnd: 0, headcount: match.filledSeats || 4, perPersonVnd: 0 };
          cur.items.push({ id: String(Date.now()), label, amountVnd, paidBy: state.displayName, settled: false });
          cur.totalVnd += amountVnd;
          cur.perPersonVnd = Math.round(cur.totalVnd / Math.max(1, cur.headcount));
          state.expensesByGame.set(match.id, cur);
        }
        $("#exp-label").value = "";
        $("#exp-amount").value = "";
        playMechanicalTick(false);
        renderExpenses(match.id);
        showToast("✓ Đã ghi khoản chi vào sổ chia phí ngoài app!");
      } catch (err) {
        showToast(err.message);
      }
    });

    // Showcase Utility Tools: .ics Calendar, Copy Link, Attendance Check-In, Safety Report, Host Edit/Cancel
    $("#btn-download-ics")?.addEventListener("click", () => {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      if (state.apiLive) {
        window.open(`/api/v7/games/${encodeURIComponent(match.id)}/ics?city=${encodeURIComponent(state.city)}`, "_blank");
        showToast("📅 Đang tải tệp lịch .ics (chỉ chứa thông tin công khai)!");
      } else {
        showToast("Mở bản Live trên Cloudflare để tải tệp lịch .ics chuẩn RFC 5545.");
      }
    });

    $("#btn-copy-link-inline")?.addEventListener("click", async () => {
      const sport = getActiveSport();
      const match = getFilteredGames(sport)[state.activeMatchIdx];
      if (!match) return;
      const url = buildShareUrl(match, sport);
      try {
        await navigator.clipboard.writeText(url);
        showToast("🔗 Đã sao chép link kèo công khai!");
      } catch {
        showToast(`Link kèo: ${url}`);
      }
    });

    $("#btn-attend-checkin")?.addEventListener("click", async () => {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      const joined = state.joinedGames.get(match.id);
      if (!joined || joined.waitlist) {
        showToast("Bạn cần chốt suất chính thức ở tab Chọn suất trước khi điểm danh.");
        return;
      }
      try {
        if (state.apiLive) {
          await apiRequest(`/api/v7/games/${encodeURIComponent(match.id)}/attendance`, {
            method: "POST",
            body: JSON.stringify({ city: state.city, status: "attended", clientId: state.clientId }),
          });
        }
        joined.attendanceStatus = "attended";
        playMechanicalTick(true);
        showToast("✅ Đã ghi nhận điểm danh có mặt vào hồ sơ uy tín!");
        renderShowcase();
      } catch (err) {
        showToast(err.message);
      }
    });

    $("#btn-report-game")?.addEventListener("click", async () => {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      if (!state.apiLive) {
        showToast("Báo cáo an toàn cần kết nối máy chủ Edge.");
        return;
      }
      try {
        const res = await apiRequest("/api/v7/reports", {
          method: "POST",
          body: JSON.stringify({
            city: state.city,
            clientId: state.clientId,
            targetType: "game",
            targetId: match.id,
            reason: "safety_check",
            detail: "Người dùng báo cáo rà soát an toàn từ tủ kèo 3D.",
          }),
        });
        showToast(`🛡️ ${res.message} (#${res.reportId})`);
      } catch (err) {
        showToast(err.message);
      }
    });

    $("#btn-host-edit")?.addEventListener("click", () => {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      $("#he-title").value = match.title;
      $("#he-time").value = match.time;
      $("#he-seats").value = String(match.totalSeats);
      $("#he-venue").value = match.venue;
      $("#he-fee").value = match.feeNote || "";
      $("#host-edit-dialog").showModal();
    });
    $("#btn-close-host-edit")?.addEventListener("click", () => $("#host-edit-dialog").close());
    $("#btn-cancel-host-edit")?.addEventListener("click", () => $("#host-edit-dialog").close());
    $("#host-edit-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      try {
        const res = await apiRequest(`/api/v7/games/${encodeURIComponent(match.id)}/edit`, {
          method: "POST",
          body: JSON.stringify({
            city: state.city,
            clientId: state.clientId,
            title: $("#he-title").value.trim(),
            timeText: $("#he-time").value.trim(),
            totalSeats: Number($("#he-seats").value),
            venue: $("#he-venue").value.trim(),
            feeNote: $("#he-fee").value.trim(),
          }),
        });
        if (res.game) applyServerGame(res.game);
        $("#host-edit-dialog").close();
        renderShowcase();
        renderBelowStageList();
        showToast(
          res.scheduleChanged
            ? `✓ Đã cập nhật kèo (rev #${res.game.revision}) & gửi thông báo xác nhận lại!`
            : `✓ Đã cập nhật thông tin kèo (rev #${res.game.revision}).`
        );
      } catch (err) {
        showToast(err.message);
      }
    });

    $("#btn-host-cancel")?.addEventListener("click", async () => {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      try {
        const res = await apiRequest(`/api/v7/games/${encodeURIComponent(match.id)}/cancel`, {
          method: "POST",
          body: JSON.stringify({ city: state.city, clientId: state.clientId, reason: "host_emergency" }),
        });
        if (res.game) applyServerGame(res.game);
        closeShowcase();
        renderOrbitHUD();
        renderBelowStageList();
        showToast(`Đã hủy kèo (${res.reasonLabel}) và thông báo cho người tham gia.`);
      } catch (err) {
        showToast(err.message);
      }
    });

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

    // Dedicated Discovery subtabs, search bar, time presets, radar & back to 3D stage
    $("#subtab-games").addEventListener("click", () => setListTab("games"));
    $("#subtab-venues")?.addEventListener("click", () => setListTab("venues"));
    $("#subtab-players")?.addEventListener("click", () => setListTab("players"));
    $("#subtab-intents").addEventListener("click", () => setListTab("intents"));
    $("#subtab-groups")?.addEventListener("click", () => setListTab("groups"));
    $("#btn-list-to-stage").addEventListener("click", () => setAppMode("stage"));
    $("#btn-edit-my-visibility")?.addEventListener("click", () => setAppMode("onboarding"));

    // Activity View tabs
    $("#act-tab-mine")?.addEventListener("click", () => setActivityTab("mine"));
    $("#act-tab-recs")?.addEventListener("click", () => setActivityTab("recs"));
    $("#btn-recs-edit-bag")?.addEventListener("click", () => setAppMode("onboarding"));
    $("#btn-act-create-game")?.addEventListener("click", () => {
      $("#cg-sport").value = getActiveSport().id;
      $("#create-game-dialog").showModal();
    });
    $("#btn-act-open-inbox")?.addEventListener("click", () => {
      $("#inbox-dialog").showModal();
      loadAndRenderInbox();
    });

    // Discovery Search Combobox + Time Presets + Clear Filters
    const searchInput = $("#discovery-search-input");
    const sugDrop = $("#discovery-suggestions");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.searchQuery = searchInput.value.trim();
        renderBelowStageList();
        renderVenues();
        clearTimeout(suggestTimer);
        if (state.searchQuery.length >= 1) {
          suggestTimer = setTimeout(() => {
            fetchAndRenderSuggestions(state.searchQuery, sugDrop, () => {
              if (sugDrop) sugDrop.hidden = true;
            });
          }, 180);
        } else if (sugDrop) {
          sugDrop.hidden = true;
        }
      });
      document.addEventListener("click", (e) => {
        if (sugDrop && !sugDrop.hidden && !e.target.closest(".search-combo-wrap")) {
          sugDrop.hidden = true;
        }
      });
    }
    document.querySelectorAll("[data-time-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.timePreset = btn.dataset.timePreset;
        document.querySelectorAll("[data-time-preset]").forEach((b) =>
          b.classList.toggle("is-active", b.dataset.timePreset === state.timePreset)
        );
        renderBelowStageList();
      });
    });
    $("#btn-clear-discovery-filters")?.addEventListener("click", () => {
      state.searchQuery = "";
      state.venueFilter = "";
      state.timePreset = "all";
      state.radiusActive = false;
      if (searchInput) searchInput.value = "";
      document.querySelectorAll("[data-time-preset]").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.timePreset === "all")
      );
      renderBelowStageList();
      renderVenues();
      showToast("Đã bỏ lọc khu vực & thời gian.");
    });

    // Ready Radar 20-Min Toggle & Cell Selector
    $("#radar-cell-select")?.addEventListener("change", () => loadAndRenderRadar());
    $("#btn-toggle-radar")?.addEventListener("click", async () => {
      if (!state.apiLive) {
        showToast("Radar 20 phút yêu cầu kết nối Edge Live.");
        return;
      }
      const nextActive = !Boolean(state.radar?.myRadar?.active);
      const playCell = $("#radar-cell-select")?.value || state.playCells[0]?.id || "";
      try {
        const res = await apiRequest("/api/v7/radar/toggle", {
          method: "POST",
          body: JSON.stringify({
            city: state.city,
            clientId: state.clientId,
            active: nextActive,
            sportId: getActiveSport().id,
            playCell,
          }),
        });
        state.radar = res;
        await loadAndRenderRadar();
        playMechanicalTick(true);
        showToast(nextActive ? "📡 Đã bật Radar Rảnh ngay (tự tắt sau 20 phút)!" : "Đã tắt Radar Rảnh ngay.");
      } catch (err) {
        showToast(err.message);
      }
    });

    // Header Quick Search Spotlight Modal
    $("#btn-open-search")?.addEventListener("click", () => {
      $("#search-dialog").showModal();
      const inp = $("#modal-search-input");
      if (inp) {
        inp.value = "";
        inp.focus();
        fetchAndRenderSuggestions("", $("#modal-search-results"), () => $("#search-dialog").close());
      }
    });
    $("#btn-close-search")?.addEventListener("click", () => $("#search-dialog").close());
    $("#modal-search-input")?.addEventListener("input", (e) => {
      const val = e.target.value.trim();
      clearTimeout(suggestTimer);
      suggestTimer = setTimeout(() => {
        fetchAndRenderSuggestions(val, $("#modal-search-results"), () => $("#search-dialog").close());
      }, 150);
    });

    // Arena Portal Login (KioStore concept · 3 live 3D companions · RBAC)
    const syncPortalThemeIcon = () => {
      const btn = $("#btn-portal-theme");
      if (!btn) return;
      const isDark = document.documentElement.dataset.theme !== "light";
      btn.textContent = isDark ? "☀️" : "🌙";
      btn.title = isDark ? "Chuyển sang chế độ Sáng" : "Chuyển sang chế độ Tối Neon";
    };
    $("#btn-portal-theme")?.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      const targetBtn = document.querySelector(`[data-theme-btn="${next}"]`);
      if (targetBtn) {
        targetBtn.click();
      } else {
        state.theme = next;
        document.documentElement.dataset.theme = next;
        savePref("sportmap:v7:theme", next);
      }
      syncPortalThemeIcon();
    });
    $("#btn-open-auth")?.addEventListener("click", () => {
      syncPortalThemeIcon();
      openAuthPortal();
    });
    $("#btn-close-auth")?.addEventListener("click", () => $("#auth-dialog")?.close());
    $("#auth-dialog")?.addEventListener("close", () => {
      if (portal.raf) {
        cancelAnimationFrame(portal.raf);
        portal.raf = 0;
      }
      const pw = $("#auth-password");
      const eye = $("#btn-toggle-auth-pw");
      if (pw && pw.type === "text") pw.type = "password";
      if (eye) {
        eye.setAttribute("aria-pressed", "false");
        eye.setAttribute("aria-label", "Hiện mật khẩu");
      }
    });
    $("#auth-dialog")?.addEventListener("pointermove", (e) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      portal.pointerX = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
      portal.pointerY = Math.max(-1, Math.min(1, 1 - (e.clientY / h) * 2));
    });
    document.querySelectorAll("[data-portal-lane]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setPortalLane(btn.dataset.portalLane);
        portal.trio?.triggerReaction("wave");
        playMechanicalTick(false);
      });
    });
    const switchPortalAuthTab = (tab) => {
      state.authTab = tab === "register" ? "register" : "login";
      syncAuthDialogView();
      setPortalState(state.authTab === "register" ? "register" : "idle");
      portal.trio?.triggerReaction("register");
    };
    $("#auth-tab-login")?.addEventListener("click", () => switchPortalAuthTab("login"));
    $("#auth-tab-register")?.addEventListener("click", () => switchPortalAuthTab("register"));
    $("#btn-portal-to-register")?.addEventListener("click", () => switchPortalAuthTab("register"));
    $("#btn-portal-to-login")?.addEventListener("click", () => switchPortalAuthTab("login"));

    ["#auth-display-name", "#auth-email"].forEach((sel) => {
      const inp = $(sel);
      if (!inp) return;
      inp.addEventListener("focus", () => setPortalState("typing"));
      inp.addEventListener("input", () => {
        const len = inp.value.length;
        portal.pointerX = Math.max(-0.85, Math.min(0.85, (len / 26) * 1.7 - 0.85));
        portal.keyPulse = 1;
        portal.trio?.pulseKeystroke();
        setPortalState("typing");
      });
      inp.addEventListener("blur", () => {
        setTimeout(() => {
          if ($("#auth-dialog")?.open) setPortalState(derivePortalFocusState());
        }, 80);
      });
    });

    const pwInput = $("#auth-password");
    const pwToggle = $("#btn-toggle-auth-pw");
    if (pwInput) {
      pwInput.addEventListener("focus", () => setPortalState(pwInput.type === "text" ? "peeking" : "hidden"));
      pwInput.addEventListener("input", () => setPortalState(pwInput.type === "text" ? "peeking" : "hidden"));
      pwInput.addEventListener("blur", () => {
        setTimeout(() => {
          if ($("#auth-dialog")?.open) setPortalState(derivePortalFocusState());
        }, 120);
      });
    }
    pwToggle?.addEventListener("pointerdown", (e) => e.preventDefault());
    pwToggle?.addEventListener("mousedown", (e) => e.preventDefault());
    pwToggle?.addEventListener("click", () => {
      if (!pwInput) return;
      const show = pwInput.type === "password";
      pwInput.type = show ? "text" : "password";
      pwToggle.setAttribute("aria-pressed", String(show));
      pwToggle.setAttribute("aria-label", show ? "Ẩn mật khẩu" : "Hiện mật khẩu");
      pwToggle.title = show ? "Ẩn mật khẩu" : "Hiện mật khẩu";
      pwInput.focus();
      setPortalState(show ? "peeking" : "hidden");
      playMechanicalTick(false);
    });

    $("#btn-auth-edit-bag")?.addEventListener("click", () => {
      $("#auth-dialog")?.close();
      setAppMode("onboarding");
    });
    $("#auth-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.apiLive) {
        setPortalState("error", 1600);
        portal.trio?.triggerReaction("error");
        showToast("Đăng nhập tài khoản hoạt động trên bản Live Cloudflare Edge.");
        return;
      }
      const isReg = state.authTab === "register";
      const email = $("#auth-email").value.trim();
      const password = $("#auth-password").value;
      const displayName = $("#auth-display-name").value.trim();
      const submitBtn = $("#btn-auth-submit");
      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await apiRequest(isReg ? "/api/v7/auth/register" : "/api/v7/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password, displayName, city: state.city }),
        });
        state.authUser = res.user;
        state.displayName = res.user.displayName;
        saveLocalName(state.displayName);
        $("#auth-form").reset();
        setPortalState("success");
        portal.trio?.triggerReaction("success");
        playCompanionChime(state.companion);
        syncHeaderAuthAndBadges();
        await Promise.all([hydrateFromEdge(state.city), refreshMyPartnerRequest()]);
        showToast(isReg ? `✓ Chào mừng ${res.user.displayName} đến với SportMap!` : `✓ Đã đăng nhập: ${res.user.displayName} (${res.user.roleLabel || "Thành viên"})`);
        setTimeout(() => {
          $("#auth-dialog")?.close();
          routeAfterLogin(res.user);
        }, 620);
      } catch (err) {
        setPortalState("error", 1800);
        portal.trio?.triggerReaction("error");
        showToast(err.message);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
    $("#btn-auth-logout")?.addEventListener("click", async () => {
      try {
        await apiRequest("/api/v7/auth/logout", { method: "POST", body: "{}" });
      } catch {}
      state.authUser = null;
      state.myPartnerRequest = null;
      $("#auth-dialog")?.close();
      syncHeaderAuthAndBadges();
      await hydrateFromEdge(state.city);
      showToast("Đã đăng xuất an toàn.");
    });

    // RBAC · Admin Claim · Partner Badge Request · Admin Console · Venue Events
    $("#btn-open-admin-console")?.addEventListener("click", () => openAdminConsole());
    $("#btn-open-event-studio")?.addEventListener("click", () => openEventStudio());
    $("#ctrl-quick-events")?.addEventListener("click", () => openEventStudio());
    $("#btn-venues-open-events")?.addEventListener("click", () => openEventStudio());
    $("#btn-open-partner-request")?.addEventListener("click", () => openPartnerRequest());
    $("#btn-events-become-partner")?.addEventListener("click", () => {
      $("#event-studio-dialog")?.close();
      openPartnerRequest();
    });

    $("#admin-claim-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const keyInp = $("#admin-setup-key");
      const setupKey = keyInp?.value.trim() || "";
      if (!setupKey) return;
      try {
        const res = await apiRequest("/api/v7/auth/claim-admin", {
          method: "POST",
          body: JSON.stringify({ setupKey }),
        });
        state.authUser = res.user;
        if (keyInp) keyInp.value = "";
        syncHeaderAuthAndBadges();
        syncAuthDialogView();
        playCompanionChime(state.companion);
        showToast("👑 Đã kích hoạt quyền Quản trị viên!");
        openAdminConsole();
      } catch (err) {
        setPortalState("error", 1500);
        portal.trio?.triggerReaction("error");
        showToast(err.message);
      }
    });

    $("#btn-close-partner-req")?.addEventListener("click", () => $("#partner-request-dialog")?.close());
    $("#btn-cancel-partner-req")?.addEventListener("click", () => $("#partner-request-dialog")?.close());
    $("#partner-request-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const venueName = $("#pr-venue-name").value.trim();
      const venueObj = (state.venues || []).find((v) => v.name === venueName);
      try {
        const res = await apiRequest("/api/v7/partner/request", {
          method: "POST",
          body: JSON.stringify({
            city: state.city,
            venueId: venueObj?.id || "",
            venueName,
            badgeRequested: $("#pr-badge").value.trim(),
            note: $("#pr-note").value.trim(),
          }),
        });
        state.myPartnerRequest = res.request;
        $("#partner-request-form").reset();
        $("#partner-request-dialog")?.close();
        showToast("✓ Đã gửi yêu cầu gắn mác Đối tác sân — Admin sẽ duyệt và kích hoạt quyền sự kiện!");
      } catch (err) {
        showToast(err.message);
      }
    });

    $("#btn-close-admin")?.addEventListener("click", () => $("#admin-dialog")?.close());
    document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.addEventListener("click", () => setAdminTab(btn.dataset.adminTab));
    });
    $("#admin-user-search")?.addEventListener("input", (e) => {
      ADMIN_UI.q = e.target.value;
      renderAdminConsole();
    });

    $("#btn-close-events")?.addEventListener("click", () => $("#event-studio-dialog")?.close());
    $("#btn-ve-reset")?.addEventListener("click", () => resetVenueEventForm());
    $("#venue-event-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("#ve-id").value.trim();
      const venueName = $("#ve-venue").value.trim();
      const venueObj = (state.venues || []).find((v) => v.name === venueName);
      const payload = {
        city: state.city,
        sportId: $("#ve-sport").value,
        eventType: $("#ve-type").value,
        title: $("#ve-title").value.trim(),
        venueId: venueObj?.id || "",
        venueName,
        timeWindow: $("#ve-time").value.trim(),
        feeNote: $("#ve-fee").value.trim(),
        description: $("#ve-desc").value.trim(),
      };
      try {
        const res = await apiRequest(
          id ? `/api/v7/venue-events/${encodeURIComponent(id)}` : "/api/v7/venue-events",
          { method: id ? "PUT" : "POST", body: JSON.stringify(payload) }
        );
        state.venueEvents = res.events || [];
        syncHeaderAuthAndBadges();
        renderVenueEvents();
        resetVenueEventForm();
        playMechanicalTick(true);
        showToast(id ? "✓ Đã cập nhật sự kiện sân!" : "✓ Đã đăng sự kiện sân mới lên SportMap!");
      } catch (err) {
        showToast(err.message);
      }
    });

    // Dedicated Live Messenger Chat Modal & Quick Entry Points
    $("#btn-open-chat")?.addEventListener("click", () => openMessengerChat());
    $("#ctrl-quick-chat")?.addEventListener("click", () => openMessengerChat());
    $("#btn-close-chat")?.addEventListener("click", () => {
      stopMessengerPoll();
      $("#chat-dialog")?.close();
    });
    $("#chat-dialog")?.addEventListener("close", () => stopMessengerPoll());
    $("#msg-side-threads-tab")?.addEventListener("click", () => {
      setMessengerSideTab("threads");
      renderMessengerUI(false);
    });
    $("#msg-side-peers-tab")?.addEventListener("click", () => {
      setMessengerSideTab("peers");
      renderMessengerUI(false);
    });
    $("#btn-messenger-browse-peers")?.addEventListener("click", () => {
      setMessengerSideTab("peers");
      $("#messenger-search-input")?.focus();
    });
    let msgSearchTimer = null;
    $("#messenger-search-input")?.addEventListener("input", () => {
      clearTimeout(msgSearchTimer);
      msgSearchTimer = setTimeout(() => loadMessengerData(true), 180);
    });

    $("#btn-dm-match-host")?.addEventListener("click", () => {
      const match = getFilteredGames()[state.activeMatchIdx];
      if (!match) return;
      if (match.isHost) {
        showToast("Bạn chính là chủ kèo này — dùng khung Chat kèo bên dưới để nhắn với cả nhóm nhé!");
        return;
      }
      if (!match.hostId || String(match.hostId).startsWith("seed-")) {
        showToast("Kèo mẫu hệ thống không có chủ kèo thật · Bấm 💬 Tin nhắn trên thanh đầu trang để kết nối người chơi thật bằng Mã SM-XXXX!");
        return;
      }
      openMessengerChat({
        id: match.hostId,
        displayName: match.hostName || "Chủ kèo SportMap",
        sportId: match.sportId || getActiveSport().id,
        areaLabel: match.district || match.venue || "",
      });
    });

    // Personal Identity, Friend Code Copy & Discoverable Opt-In inside Messenger
    $("#messenger-my-name")?.addEventListener("change", async (e) => {
      const val = e.target.value.trim();
      if (val.length < 2) return;
      state.displayName = val;
      saveLocalName(val);
      await syncDmPresence();
      showToast(`✓ Đã cập nhật tên hiển thị: ${val}`);
    });
    $("#btn-copy-friend-code")?.addEventListener("click", async () => {
      if (!state.dmFriendCode) await syncDmPresence();
      if (!state.dmFriendCode) return;
      try {
        await navigator.clipboard.writeText(state.dmFriendCode);
        showToast(`✓ Đã sao chép mã kết bạn ${state.dmFriendCode} — gửi cho bạn bè nhập vào ô tìm kiếm!`);
      } catch {
        showToast(`Mã kết bạn của bạn: ${state.dmFriendCode}`);
      }
    });
    $("#btn-copy-chat-link")?.addEventListener("click", async () => {
      if (!state.dmFriendCode) await syncDmPresence();
      if (!state.dmFriendCode) return;
      const inviteUrl = `${window.location.origin}/?chat=${encodeURIComponent(state.dmFriendCode)}`;
      try {
        await navigator.clipboard.writeText(inviteUrl);
        showToast("✓ Đã sao chép link mời nhắn tin trực tiếp! Gửi cho bạn bè mở là chat 2 chiều ngay.");
      } catch {
        showToast(inviteUrl);
      }
    });
    $("#btn-toggle-dm-discoverable")?.addEventListener("click", async () => {
      const next = !state.dmDiscoverable;
      const me = await syncDmPresence(next);
      if (me) {
        playMechanicalTick(false);
        showToast(
          next
            ? `🟢 Đã bật hiển thị! Người chơi thật khác sẽ thấy "${me.displayName}" (${me.friendCode}) trong mục Người thật.`
            : "🙈 Đã ẩn khỏi danh sách công khai — chỉ bạn bè có Mã kết bạn mới nhắn được."
        );
      }
    });

    // Lightweight background check (12s) for incoming real-human messages/requests while tab is visible
    setInterval(async () => {
      if (document.hidden || !state.apiLive) return;
      const dlg = $("#chat-dialog");
      if (dlg && dlg.open) return;
      try {
        const dRes = await apiRequest("/api/v7/dm/threads");
        const prevPending = state.pendingDmCount;
        state.dmThreads = dRes.threads || [];
        state.pendingDmCount = Number(dRes.pendingIncoming || 0);
        const totalMsgs = state.dmThreads.reduce((acc, t) => acc + (t.messages || []).length, 0);
        if (state.pendingDmCount > prevPending || (state.lastKnownDmCount > 0 && totalMsgs > state.lastKnownDmCount)) {
          playMechanicalTick(false);
        }
        state.lastKnownDmCount = totalMsgs;
        syncHeaderAuthAndBadges();
      } catch {}
    }, 12000);

    const handleMessengerConsent = async (action) => {
      const threadId = state.activeDmThreadId;
      if (!threadId || !state.apiLive) return;
      try {
        await apiRequest(`/api/v7/dm/${encodeURIComponent(threadId)}/respond`, {
          method: "POST",
          body: JSON.stringify({ action, clientId: state.clientId }),
        });
        await loadMessengerData(false);
        playMechanicalTick(true);
        showToast(action === "accept" ? "✓ Đã mở chat 2 chiều!" : "Đã cập nhật trạng thái hội thoại.");
      } catch (err) {
        showToast(err.message);
      }
    };
    $("#btn-msg-accept")?.addEventListener("click", () => handleMessengerConsent("accept"));
    $("#btn-msg-reject")?.addEventListener("click", () => handleMessengerConsent("reject"));
    $("#btn-msg-block")?.addEventListener("click", () => handleMessengerConsent("block"));

    $("#messenger-composer-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = $("#messenger-composer-input");
      const body = (input?.value || "").trim();
      if (!body) return;

      const activeThread = (state.dmThreads || []).find((t) => t.id === state.activeDmThreadId) || null;
      const draft = !activeThread ? state.draftDmPeer : null;

      if (!state.apiLive) {
        const now = new Date().toISOString();
        if (activeThread) {
          activeThread.messages.push({ id: `l-${Date.now()}`, senderName: state.displayName, body, mine: true, createdAt: now });
        } else if (draft) {
          const localTh = {
            id: `local-dm-${Date.now()}`,
            peerId: draft.id,
            peerName: draft.displayName,
            sportId: draft.sportId,
            contextNote: `Kết nối môn ${SPORTS.find((s) => s.id === draft.sportId)?.label || ""}`,
            status: "accepted",
            canRespond: false,
            canReply: true,
            messages: [{ id: `l-${Date.now()}`, senderName: state.displayName, body, mine: true, createdAt: now }],
          };
          state.dmThreads.unshift(localTh);
          state.activeDmThreadId = localTh.id;
          state.draftDmPeer = null;
          setMessengerSideTab("threads");
        }
        input.value = "";
        renderMessengerUI(true);
        return;
      }

      try {
        if (activeThread && activeThread.canReply) {
          const res = await apiRequest(`/api/v7/dm/${encodeURIComponent(activeThread.id)}/messages`, {
            method: "POST",
            body: JSON.stringify({ body, clientId: state.clientId, senderName: state.displayName }),
          });
          if (res.thread) {
            const idx = state.dmThreads.findIndex((t) => t.id === res.thread.id);
            if (idx >= 0) state.dmThreads[idx] = res.thread;
            else state.dmThreads.unshift(res.thread);
          }
          input.value = "";
          playMechanicalTick(false);
          renderMessengerUI(true);
        } else if (draft) {
          const res = await apiRequest("/api/v7/dm/request", {
            method: "POST",
            body: JSON.stringify({
              clientId: state.clientId,
              senderName: state.displayName,
              targetId: draft.id,
              targetName: draft.displayName,
              sportId: draft.sportId,
              body,
            }),
          });
          if (res.thread) {
            const idx = state.dmThreads.findIndex((t) => t.id === res.thread.id);
            if (idx >= 0) state.dmThreads[idx] = res.thread;
            else state.dmThreads.unshift(res.thread);
            state.activeDmThreadId = res.thread.id;
            state.draftDmPeer = null;
            setMessengerSideTab("threads");
          }
          input.value = "";
          playCompanionChime(state.companion);
          renderMessengerUI(true);
        }
      } catch (err) {
        showToast(err.message);
      }
    });

    // Header Inbox & DM Modal
    $("#btn-open-inbox")?.addEventListener("click", () => {
      $("#inbox-dialog").showModal();
      loadAndRenderInbox();
    });
    $("#btn-close-inbox")?.addEventListener("click", () => $("#inbox-dialog").close());
    $("#inbox-tab-notifs")?.addEventListener("click", () => {
      state.inboxTab = "notifs";
      $("#inbox-notifs-panel").hidden = false;
      $("#inbox-dm-panel").hidden = true;
      $("#inbox-tab-notifs").classList.add("is-active");
      $("#inbox-tab-dm").classList.remove("is-active");
    });
    $("#inbox-tab-dm")?.addEventListener("click", () => {
      state.inboxTab = "dm";
      $("#inbox-notifs-panel").hidden = true;
      $("#inbox-dm-panel").hidden = false;
      $("#inbox-tab-notifs").classList.remove("is-active");
      $("#inbox-tab-dm").classList.add("is-active");
    });
    $("#btn-mark-all-read")?.addEventListener("click", async () => {
      if (state.apiLive) {
        try {
          await apiRequest("/api/v7/notifications/read", { method: "POST", body: JSON.stringify({ clientId: state.clientId }) });
          await loadAndRenderInbox();
          showToast("✓ Đã đánh dấu tất cả thông báo là đã đọc.");
        } catch (err) {
          showToast(err.message);
        }
      }
    });

    // DM 1-Opening-Message Request Modal
    $("#btn-close-dm-req")?.addEventListener("click", () => $("#dm-request-dialog").close());
    $("#btn-cancel-dm-req")?.addEventListener("click", () => $("#dm-request-dialog").close());
    $("#dm-request-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.apiLive) {
        showToast("Kết nối nhắn riêng yêu cầu bản Live Cloudflare Edge.");
        return;
      }
      try {
        await apiRequest("/api/v7/dm/request", {
          method: "POST",
          body: JSON.stringify({
            clientId: state.clientId,
            senderName: state.displayName,
            targetId: $("#dm-req-target-id").value,
            targetName: $("#dm-req-target-name").value,
            sportId: $("#dm-req-sport-id").value,
            body: $("#dm-req-body").value.trim(),
          }),
        });
        $("#dm-request-dialog").close();
        showToast("✓ Đã gửi lời mời kết nối! Mở Hộp thư → Tin nhắn riêng để theo dõi.");
        await loadAndRenderInbox();
      } catch (err) {
        showToast(err.message);
      }
    });

    // Propose Venue Modal (Pending Moderation Queue)
    $("#btn-open-propose-venue")?.addEventListener("click", () => {
      $("#pv-sport").value = getActiveSport().id;
      $("#propose-venue-dialog").showModal();
    });
    $("#btn-close-propose")?.addEventListener("click", () => $("#propose-venue-dialog").close());
    $("#btn-cancel-propose")?.addEventListener("click", () => $("#propose-venue-dialog").close());
    $("#propose-venue-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const res = await apiRequest("/api/v7/venues/propose", {
          method: "POST",
          body: JSON.stringify({
            city: state.city,
            clientId: state.clientId,
            proposerName: state.displayName,
            sportId: $("#pv-sport").value,
            district: $("#pv-district").value.trim(),
            name: $("#pv-name").value.trim(),
            address: $("#pv-address").value.trim(),
            note: $("#pv-note").value.trim(),
          }),
        });
        $("#propose-venue-dialog").close();
        $("#propose-venue-form").reset();
        showToast(`✓ ${res.proposal.message}`);
      } catch (err) {
        showToast(err.message);
      }
    });

    // Create Recurring Group / Club Modal
    $("#btn-open-create-group")?.addEventListener("click", () => {
      $("#grp-sport").value = getActiveSport().id;
      $("#create-group-dialog").showModal();
    });
    $("#btn-close-group")?.addEventListener("click", () => $("#create-group-dialog").close());
    $("#btn-cancel-group")?.addEventListener("click", () => $("#create-group-dialog").close());
    $("#create-group-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const res = await apiRequest("/api/v7/groups", {
          method: "POST",
          body: JSON.stringify({
            city: state.city,
            clientId: state.clientId,
            ownerName: state.displayName,
            sportId: $("#grp-sport").value,
            maxRsvp: Number($("#grp-max").value) || 14,
            name: $("#grp-name").value.trim(),
            schedule: $("#grp-schedule").value.trim(),
            area: $("#grp-area").value.trim(),
            venue: $("#grp-venue").value.trim(),
            note: $("#grp-note").value.trim(),
          }),
        });
        state.groups = res.groups || state.groups;
        $("#create-group-dialog").close();
        $("#create-group-form").reset();
        renderGroups();
        playMechanicalTick(true);
        showToast(`✓ Đã tạo nhóm/CLB "${res.group?.name || ""}" (Mã: ${res.group?.joinCode || ""})!`);
      } catch (err) {
        showToast(err.message);
      }
    });

    // Convert Session Intent -> Public Game Modal
    $("#btn-close-convert")?.addEventListener("click", () => $("#convert-intent-dialog").close());
    $("#btn-cancel-convert")?.addEventListener("click", () => $("#convert-intent-dialog").close());
    $("#convert-intent-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const intentId = $("#cv-intent-id").value;
      try {
        const res = await apiRequest(`/api/v7/intents/${encodeURIComponent(intentId)}/convert`, {
          method: "POST",
          body: JSON.stringify({
            city: state.city,
            clientId: state.clientId,
            hostName: state.displayName,
            venue: $("#cv-venue").value.trim(),
            timeText: $("#cv-time").value.trim(),
            totalSeats: Number($("#cv-seats").value) || 8,
          }),
        });
        if (res.game) applyServerGame(res.game);
        const found = state.intents.find((x) => x.id === intentId);
        if (found) found.linkedGameId = res.game.id;
        $("#convert-intent-dialog").close();
        renderIntents();
        renderBelowStageList();
        jumpToGameById(res.game.id, res.game.sportId);
        showToast("✓ Đã chốt lời rủ thành kèo công khai & gửi thông báo cho người quan tâm!");
      } catch (err) {
        showToast(err.message);
      }
    });

    // Public & Member Feedback Box Modal
    const openFeedbackDialog = async () => {
      setCompanionPopover(false);
      $("#feedback-dialog").showModal();
      const hist = $("#feedback-history-list");
      if (hist && state.apiLive) {
        try {
          const data = await apiRequest("/api/v7/feedback");
          if (data.items && data.items.length > 0) {
            hist.hidden = false;
            hist.innerHTML = "";
            data.items.slice(0, 4).forEach((item) => {
              const row = document.createElement("div");
              row.textContent = `[${item.category === "bug" ? "Báo lỗi" : "Góp ý"} · Đã nhận] ${item.message.slice(0, 90)}`;
              hist.appendChild(row);
            });
          } else {
            hist.hidden = true;
          }
        } catch {
          hist.hidden = true;
        }
      }
    };
    $("#ctrl-quick-feedback")?.addEventListener("click", openFeedbackDialog);
    $("#btn-close-feedback")?.addEventListener("click", () => $("#feedback-dialog").close());
    $("#btn-cancel-feedback")?.addEventListener("click", () => $("#feedback-dialog").close());
    $("#fb-allow-contact")?.addEventListener("change", (e) => {
      if ($("#fb-email-wrap")) $("#fb-email-wrap").hidden = !e.target.checked;
    });
    $("#feedback-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiRequest("/api/v7/feedback", {
          method: "POST",
          body: JSON.stringify({
            clientId: state.clientId,
            category: $("#fb-category").value,
            message: $("#fb-message").value.trim(),
            allowContact: $("#fb-allow-contact").checked,
            contactEmail: $("#fb-email")?.value.trim() || "",
            pageContext: `${state.mode}/${state.city}/${getActiveSport().id}`,
          }),
        });
        $("#feedback-dialog").close();
        $("#feedback-form").reset();
        if ($("#fb-email-wrap")) $("#fb-email-wrap").hidden = true;
        showToast("✓ Cảm ơn bạn! Góp ý đã được lưu vào hệ thống SportMap.");
      } catch (err) {
        showToast(err.message);
      }
    });

    // Ambient BGM Toggle inside Companion Popover
    $("#ctrl-bgm")?.addEventListener("click", () => {
      setBgmEnabled(!state.bgmEnabled);
    });

    // Onboarding actions (Real SQLite persistence including visibility & play_cell)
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
      state.profileVisibility = $("#onboarding-visibility")?.value || "hidden";
      state.profilePlayCell = $("#onboarding-playcell")?.value || state.playCells[0]?.id || "";
      state.profileSchedule = $("#onboarding-schedule")?.value.trim() || "";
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
              visibility: state.profileVisibility,
              playCell: state.profilePlayCell,
              scheduleNote: state.profileSchedule,
              levelSummary: state.profileSchedule,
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

    // Real Interactive Map Modal (pauses ambient FX cleanly while open; coarse 0.01° GPS only on explicit click!)
    const openMapModal = () => {
      state.mapOpen = true;
      state.mapSelectedVenue = null;
      renderInteractiveMap();
      $("#map-dialog").showModal();
    };
    const closeMapModal = () => {
      state.mapOpen = false;
      $("#map-dialog").close();
    };
    $("#btn-map-sim").addEventListener("click", openMapModal);
    $("#btn-list-open-map")?.addEventListener("click", openMapModal);
    $("#mnav-map").addEventListener("click", openMapModal);
    $("#btn-close-map").addEventListener("click", closeMapModal);
    $("#map-dialog").addEventListener("close", () => { state.mapOpen = false; });

    document.querySelectorAll("[data-radius]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mapRadiusKm = Number(btn.dataset.radius) || 3;
        document.querySelectorAll("[data-radius]").forEach((b) =>
          b.classList.toggle("is-active", Number(b.dataset.radius) === state.mapRadiusKm)
        );
        renderInteractiveMap();
      });
    });

    $("#btn-find-nearby")?.addEventListener("click", () => {
      const applyCoarse = async (rawLat, rawLng, label) => {
        // Strictly round to 0.01° (~1.1km) BEFORE sending anywhere — exact GPS stays strictly temporary!
        const cLat = Math.round(rawLat * 100) / 100;
        const cLng = Math.round(rawLng * 100) / 100;
        state.mapCoarseCenter = { lat: cLat, lng: cLng };
        state.radiusActive = true;
        if (state.apiLive) {
          try {
            const res = await apiRequest(
              `/api/v7/venues?city=${encodeURIComponent(state.city)}&lat=${cLat}&lng=${cLng}&radiusKm=${state.mapRadiusKm}`
            );
            showToast(`📍 ${label} · Tìm thấy ${res.venues.length} sân trong ${state.mapRadiusKm} km (tâm làm thô 0,01°).`);
          } catch {}
        } else {
          showToast(`📍 ${label} (tâm làm thô 0,01° · bán kính ${state.mapRadiusKm} km).`);
        }
        renderInteractiveMap();
      };

      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => applyCoarse(pos.coords.latitude, pos.coords.longitude, "Đã định vị tạm trình duyệt"),
          () => applyCoarse(state.cityCenter.lat, state.cityCenter.lng, `Dùng tâm khu vực ${CITY_LABELS[state.city]} (chưa cấp GPS)`),
          { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 }
        );
      } else {
        applyCoarse(state.cityCenter.lat, state.cityCenter.lng, `Dùng tâm khu vực ${CITY_LABELS[state.city]}`);
      }
    });

    $("#btn-map-view-venue-games")?.addEventListener("click", () => {
      if (state.mapSelectedVenue) {
        state.venueFilter = state.mapSelectedVenue.name;
        closeMapModal();
        setAppMode("list");
        setListTab("games");
        renderBelowStageList();
      }
    });
    $("#btn-map-create-at-venue")?.addEventListener("click", () => {
      if (state.mapSelectedVenue) {
        const v = state.mapSelectedVenue;
        closeMapModal();
        $("#cg-sport").value = v.sports?.[0] || getActiveSport().id;
        $("#cg-venue").value = v.name;
        $("#create-game-dialog").showModal();
      }
    });
    $("#btn-reset-map-radius")?.addEventListener("click", () => {
      state.radiusActive = false;
      state.mapCoarseCenter = null;
      state.venueFilter = "";
      closeMapModal();
      renderBelowStageList();
      renderVenues();
      showToast(`Đang xem toàn bộ sân và kèo tại ${CITY_LABELS[state.city]}.`);
    });
    $("#btn-apply-map").addEventListener("click", () => {
      if (!state.mapCoarseCenter) state.mapCoarseCenter = { ...state.cityCenter };
      state.radiusActive = true;
      closeMapModal();
      setAppMode("list");
      renderBelowStageList();
      renderVenues();
      showToast(`✓ Đã áp dụng bán kính ${state.mapRadiusKm} km quanh vùng đã chọn!`);
    });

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
        clientId: state.clientId,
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
        intentType: $("#ci-type")?.value || "session",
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

    // Single Living 3D Companion Switcher & Integrated Hub Controls (Pino · Bibi · Kiko)
    document.querySelectorAll("[data-companion]").forEach((btn) => {
      btn.addEventListener("click", () => setCompanion(btn.dataset.companion, true));
    });
    $("#btn-close-companion").addEventListener("click", () => setCompanionPopover(false));
    document.addEventListener("click", (e) => {
      if (state.companionOpen && !$("#living-companion-layer").contains(e.target)) {
        setCompanionPopover(false);
      }
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.companionOpen) setCompanionPopover(false);
      if (e.key === "Escape" && state.tourActive) stopGuidedTour();
    });

    // Complete 20-Color Spectrum Vault with Arrow-Stepper Picker + Light / Dark
    const spectrumBar = $("#palette-spectrum-bar");
    if (spectrumBar) {
      spectrumBar.innerHTML = "";
      PALETTE_ORDER.forEach((palId, idx) => {
        const meta = DRAGON_PALETTES[palId];
        if (!meta) return;
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "spectrum-dot";
        dot.dataset.paletteId = palId;
        dot.setAttribute("role", "option");
        dot.setAttribute("aria-label", `${meta.name} (${idx + 1}/${PALETTE_ORDER.length})`);
        dot.title = `${meta.name} (${idx + 1}/${PALETTE_ORDER.length})`;
        dot.style.setProperty("--dot-bg", meta.swatch || meta.neon);
        dot.style.setProperty("--dot-glow", meta.neon);
        dot.addEventListener("click", () => applyPalette(palId, true));
        spectrumBar.appendChild(dot);
      });
    }

    function syncPalettePickerUI() {
      const idx = Math.max(0, PALETTE_ORDER.indexOf(state.palette));
      const palId = PALETTE_ORDER[idx] || "fire";
      const meta = DRAGON_PALETTES[palId] || DRAGON_PALETTES.fire;
      const orb = $("#palette-active-orb");
      const nameEl = $("#palette-active-name");
      const countEl = $("#palette-active-count");
      if (orb) orb.style.background = meta.swatch || `linear-gradient(135deg, ${meta.neon}, ${meta.neon2})`;
      if (nameEl) nameEl.textContent = meta.name;
      if (countEl) countEl.textContent = `${idx + 1} / ${PALETTE_ORDER.length}`;
      if (spectrumBar) {
        spectrumBar.querySelectorAll(".spectrum-dot").forEach((dot) => {
          const isCur = dot.dataset.paletteId === palId;
          dot.classList.toggle("is-active", isCur);
          dot.setAttribute("aria-selected", String(isCur));
        });
      }
    }

    function applyPalette(palId, announce = true) {
      if (!DRAGON_PALETTES[palId]) return;
      state.palette = palId;
      document.documentElement.dataset.palette = palId;
      savePref("sportmap:v7:palette", palId);
      syncPalettePickerUI();
      resetAmbientParticles();
      if (announce) {
        playMechanicalTick(true);
        if (typeof livingActor !== "undefined") livingActor.hopBoost = 6;
        if (typeof spawnSportBurst === "function" && typeof livingActor !== "undefined") {
          spawnSportBurst(livingActor.x, livingActor.y, getActiveSport().id);
        }
      }
    }

    function stepPalette(delta) {
      const curIdx = Math.max(0, PALETTE_ORDER.indexOf(state.palette));
      const nextIdx = (curIdx + delta + PALETTE_ORDER.length) % PALETTE_ORDER.length;
      applyPalette(PALETTE_ORDER[nextIdx], true);
    }

    syncPalettePickerUI();
    $("#btn-palette-prev")?.addEventListener("click", () => stepPalette(-1));
    $("#btn-palette-next")?.addEventListener("click", () => stepPalette(1));
    $("#palette-display-pill")?.addEventListener("click", () => stepPalette(1));
    $("#palette-stepper")?.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepPalette(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepPalette(1);
      }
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
        if (theme === "dark") {
          triggerCompanionTrick("twirl");
          if (typeof spawnSportBurst === "function" && typeof livingActor !== "undefined") {
            spawnSportBurst(livingActor.x, livingActor.y, getActiveSport().id);
          }
        }
      });
    });

    const syncToggleButtons = () => {
      $("#ctrl-roam").setAttribute("aria-pressed", String(state.roamEnabled));
      $("#lbl-ctrl-roam").textContent = state.roamEnabled ? "Dạo quanh: Bật" : "Dạo quanh: Tắt";
      $("#ctrl-sfx").setAttribute("aria-pressed", String(sfxEnabled));
      $("#lbl-ctrl-sfx").textContent = sfxEnabled ? "Giọng nói: Bật" : "Giọng nói: Tắt";
      $("#ctrl-cursor").setAttribute("aria-pressed", String(state.customCursor));
      $("#lbl-ctrl-cursor").textContent = state.customCursor ? "Con trỏ: Bật" : "Con trỏ: Tắt";
    };
    syncToggleButtons();

    $("#ctrl-roam").addEventListener("click", () => {
      state.roamEnabled = !state.roamEnabled;
      savePref("sportmap:v7:roam", state.roamEnabled ? "on" : "off");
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
      $("#lbl-ctrl-motion").textContent = reduced ? "Hiệu ứng: Giảm" : "Hiệu ứng: Mượt";
      layoutOrbit(state.visualPos);
    });

    $("#ctrl-mobile-preview").addEventListener("click", () => {
      const isMobile = document.documentElement.dataset.preview !== "mobile";
      document.documentElement.dataset.preview = isMobile ? "mobile" : "desktop";
      $("#ctrl-mobile-preview").setAttribute("aria-pressed", String(isMobile));
      $("#lbl-ctrl-mobile").textContent = isMobile ? "Về Desktop" : "Khung 390px";
      requestAnimationFrame(() => {
        layoutOrbit(state.visualPos);
        if (state.companionOpen) positionCompanionPopover();
      });
    });

    $("#ctrl-quick-intent").addEventListener("click", () => {
      setCompanionPopover(false);
      $("#ci-sport").value = getActiveSport().id;
      $("#create-intent-dialog").showModal();
    });

    window.addEventListener("resize", () => {
      layoutOrbit(state.visualPos);
      resizeFxCanvases();
      if (state.companionOpen) positionCompanionPopover();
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
      if (e.target.closest(".arena-stage, .living-companion, .trio-switcher, .game-card, .intent-card, .locker-card")) {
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
  // 15. SINGLE LIVING 3D SPRING-PHYSICS COMPANION + VOICE-GUIDED TOUR
  //     (Only the 1 selected companion renders — silky 60fps 3D banking)
  // ------------------------------------------------------------------------
  const livingActor = {
    x: Math.max(90, window.innerWidth - 78),
    y: Math.max(120, window.innerHeight - 92),
    vx: 0,
    vy: 0,
    tx: Math.max(90, window.innerWidth - 78),
    ty: Math.max(120, window.innerHeight - 92),
    rotY: 0,
    rotX: 0,
    rotZ: 0,
    spinBoost: 0,
    hopBoost: 0,
    waveBoost: 0,
    hovered: false,
    dragging: false,
    pauseUntil: 0,
    leap: null,
    pointerX: window.innerWidth / 2,
    pointerY: window.innerHeight / 2,
  };

  function pickGentleWaypoint() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isSmall = w <= 960 || document.documentElement.dataset.preview === "mobile";
    if (isSmall) {
      // On mobile, dock along the clean bottom edge just above the fixed bottom nav so it never covers quick-pick buttons!
      const deckY = Math.max(h - 92, h * 0.86);
      const mobileAnchors = [
        { x: w - 44, y: deckY },
        { x: w * 0.5, y: deckY },
        { x: 44, y: deckY },
      ];
      const candidates = mobileAnchors.filter((pt) => Math.hypot(pt.x - livingActor.x, pt.y - livingActor.y) > 70);
      const pool = candidates.length ? candidates : mobileAnchors;
      return pool[Math.floor(Math.random() * pool.length)];
    }
    const m = 76;
    const bottomSafe = 88;
    const anchors = [
      { x: w - m, y: h - bottomSafe },
      { x: w - m - Math.min(60, w * 0.05), y: Math.max(180, h * 0.52) },
      { x: m, y: h - bottomSafe },
      { x: m + Math.min(40, w * 0.04), y: Math.max(180, h * 0.54) },
    ];
    const candidates = anchors.filter((pt) => Math.hypot(pt.x - livingActor.x, pt.y - livingActor.y) > 120);
    const pool = candidates.length ? candidates : anchors;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function initLivingCompanion() {
    const container = $("#living-companion");
    const trigger = $("#companion-trigger");
    const bodyEl = $("#lc-body");
    const shadowEl = $("#lc-shadow");
    const canvas3d = $("#companion-3d-canvas");
    const fallbackImg = $("#companion-actor-img");
    if (!container || !trigger || !bodyEl) return;

    const renderer3d = canvas3d && window.SportMapCompanion3D ? new window.SportMapCompanion3D(canvas3d) : null;
    companionRenderer3d = renderer3d && renderer3d.ready ? renderer3d : null;
    const hasWebGL3D = Boolean(companionRenderer3d);
    if (canvas3d) canvas3d.hidden = !hasWebGL3D;
    if (fallbackImg) fallbackImg.hidden = hasWebGL3D;

    // Initial comfortable bottom-right resting position
    livingActor.x = Math.max(44, window.innerWidth - (window.innerWidth <= 960 ? 44 : 76));
    livingActor.y = Math.max(124, window.innerHeight - (window.innerWidth <= 960 ? 92 : 88));
    livingActor.tx = livingActor.x;
    livingActor.ty = livingActor.y;
    livingActor.pauseUntil = performance.now() + 2600;

    window.addEventListener(
      "pointermove",
      (e) => {
        livingActor.pointerX = e.clientX;
        livingActor.pointerY = e.clientY;
      },
      { passive: true }
    );

    trigger.addEventListener("pointerenter", () => {
      livingActor.hovered = true;
      livingActor.waveBoost = 0.85;
    });
    trigger.addEventListener("pointerleave", () => { livingActor.hovered = false; });

    // Smooth click-to-open integrated menu OR drag-to-reposition
    let downX = 0;
    let downY = 0;
    let startAX = 0;
    let startAY = 0;
    let moved = false;
    let activePid = null;

    trigger.addEventListener("pointerdown", (e) => {
      downX = e.clientX;
      downY = e.clientY;
      startAX = livingActor.x;
      startAY = livingActor.y;
      moved = false;
      activePid = e.pointerId;
      livingActor.dragging = true;
      livingActor.leap = null;
    });

    window.addEventListener("pointermove", (e) => {
      if (!livingActor.dragging || e.pointerId !== activePid) return;
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      if (!moved && Math.hypot(dx, dy) > 8) {
        moved = true;
        if (state.companionOpen) setCompanionPopover(false);
      }
      if (!moved) return;
      livingActor.x = Math.max(54, Math.min(window.innerWidth - 54, startAX + dx));
      livingActor.y = Math.max(64, Math.min(window.innerHeight - 64, startAY + dy));
      livingActor.tx = livingActor.x;
      livingActor.ty = livingActor.y;
      livingActor.vx = dx * 0.14;
      livingActor.vy = dy * 0.14;
    });

    const endActorPointer = (e) => {
      if (!livingActor.dragging || e.pointerId !== activePid) return;
      livingActor.dragging = false;
      activePid = null;
      if (!moved) {
        setCompanionPopover(!state.companionOpen);
        livingActor.waveBoost = 1.0;
        playMechanicalTick(false);
      } else {
        livingActor.pauseUntil = performance.now() + 4200;
      }
    };
    window.addEventListener("pointerup", endActorPointer);
    window.addEventListener("pointercancel", endActorPointer);

    let lastTs = performance.now();
    function livingLoop(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const tSec = now * 0.001;
      const reduced = document.documentElement.dataset.motion === "reduced";
      const modalOpen = Boolean(document.querySelector("dialog[open]"));

      container.style.opacity = modalOpen && !state.tourActive ? "0.24" : "1";
      trigger.style.pointerEvents = modalOpen && !state.tourActive ? "none" : "auto";

      if (livingActor.leap) {
        const prog = Math.min(1, (now - livingActor.leap.start) / livingActor.leap.duration);
        const ease = 1 - Math.pow(1 - prog, 3);
        const arc = Math.sin(prog * Math.PI) * livingActor.leap.height;
        const prevX = livingActor.x;
        const prevY = livingActor.y;
        livingActor.x = livingActor.leap.sx + (livingActor.leap.tx - livingActor.leap.sx) * ease;
        livingActor.y = livingActor.leap.sy + (livingActor.leap.ty - livingActor.leap.sy) * ease - arc;
        livingActor.vx = (livingActor.x - prevX) / Math.max(0.016, dt);
        livingActor.vy = (livingActor.y - prevY) / Math.max(0.016, dt);
        if (prog >= 1) {
          livingActor.x = livingActor.leap.tx;
          livingActor.y = livingActor.leap.ty;
          livingActor.tx = livingActor.x;
          livingActor.ty = livingActor.y;
          livingActor.vx = 0;
          livingActor.vy = 0;
          livingActor.hopBoost = 9;
          livingActor.waveBoost = 1.0;
          spawnSportBurst(livingActor.x, livingActor.y, getActiveSport().id);
          livingActor.leap = null;
        }
      } else if (!livingActor.dragging && !state.tourActive && !state.companionOpen && !livingActor.hovered && !modalOpen) {
        if (state.roamEnabled && !reduced) {
          const dx = livingActor.tx - livingActor.x;
          const dy = livingActor.ty - livingActor.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 18 && now >= livingActor.pauseUntil) {
            livingActor.pauseUntil = now + 2600 + Math.random() * 2800;
            const wp = pickGentleWaypoint();
            livingActor.tx = wp.x;
            livingActor.ty = wp.y;
          } else if (now >= livingActor.pauseUntil) {
            const maxSpd = state.companion === "bibi" ? 72 : state.companion === "kiko" ? 42 : 54;
            const desiredVx = (dx / Math.max(1, dist)) * Math.min(maxSpd, dist * 1.4);
            const desiredVy = (dy / Math.max(1, dist)) * Math.min(maxSpd, dist * 1.4);
            livingActor.vx += (desiredVx - livingActor.vx) * Math.min(1, dt * 2.8);
            livingActor.vy += (desiredVy - livingActor.vy) * Math.min(1, dt * 2.8);
            livingActor.x += livingActor.vx * dt;
            livingActor.y += livingActor.vy * dt;
          } else {
            livingActor.vx *= 0.88;
            livingActor.vy *= 0.88;
            livingActor.x += livingActor.vx * dt;
            livingActor.y += livingActor.vy * dt;
          }
        } else {
          const restX = Math.max(66, window.innerWidth - (window.innerWidth <= 960 ? 54 : 76));
          const restY = Math.max(124, window.innerHeight - (window.innerWidth <= 960 ? 120 : 88));
          livingActor.x += (restX - livingActor.x) * Math.min(1, dt * 4.5);
          livingActor.y += (restY - livingActor.y) * Math.min(1, dt * 4.5);
          livingActor.vx *= 0.85;
          livingActor.vy *= 0.85;
        }
      } else {
        livingActor.vx *= 0.82;
        livingActor.vy *= 0.82;
      }

      livingActor.x = Math.max(54, Math.min(window.innerWidth - 54, livingActor.x));
      livingActor.y = Math.max(64, Math.min(window.innerHeight - 64, livingActor.y));
      container.classList.toggle("is-left-side", livingActor.x < window.innerWidth * 0.36);
      container.style.transform = `translate3d(${livingActor.x.toFixed(1)}px, ${livingActor.y.toFixed(1)}px, 0)`;

      // Decay kinetic boosts smoothly
      livingActor.spinBoost *= Math.pow(0.06, dt);
      livingActor.hopBoost *= Math.pow(0.08, dt);
      livingActor.waveBoost = Math.max(state.tourActive ? 0.8 : 0, livingActor.waveBoost * Math.pow(0.28, dt));

      const speed = Math.hypot(livingActor.vx, livingActor.vy);
      const lookDx = Math.max(-1, Math.min(1, (livingActor.pointerX - livingActor.x) / 300));
      const lookDy = Math.max(-1, Math.min(1, (livingActor.pointerY - livingActor.y) / 300));

      // True 3D skeletal orientation (radians): expressive 3/4 view toward user while leaning smoothly into travel
      const travelYaw = speed > 10 && !state.tourActive && !state.companionOpen ? Math.max(-0.42, Math.min(0.42, livingActor.vx * 0.008)) : 0;
      const gazeYaw = lookDx * 0.42;
      const targetYaw = (speed > 12 ? travelYaw : gazeYaw) + livingActor.spinBoost;
      const targetPitch = lookDy * 0.22 + (livingActor.vy * 0.0025);
      const targetRoll = Math.max(-0.26, Math.min(0.26, -livingActor.vx * 0.0036));

      livingActor.rotY += (targetYaw - livingActor.rotY) * Math.min(1, dt * 8.5);
      livingActor.rotX += (targetPitch - livingActor.rotX) * Math.min(1, dt * 8.5);
      livingActor.rotZ += (targetRoll - livingActor.rotZ) * Math.min(1, dt * 8.5);

      if (hasWebGL3D) {
        const pal = DRAGON_PALETTES[state.palette] || DRAGON_PALETTES.fire;
        const walkDir =
          !livingActor.dragging && !state.companionOpen && !state.tourActive && Math.abs(livingActor.vx) > 10
            ? livingActor.vx > 0
              ? 1
              : -1
            : 0;
        renderer3d.render({
          buddy: state.companion,
          pose: state.companionOpen ? "think" : state.companionPose || "wave",
          walkDir,
          time: tSec,
          dt,
          yaw: livingActor.rotY,
          pitch: livingActor.rotX,
          roll: livingActor.rotZ,
          speed,
          pointerX: lookDx,
          pointerY: lookDy,
          waveBoost: livingActor.waveBoost,
          hop: livingActor.hopBoost,
          accentHex: pal.neon,
          darkMode: state.theme !== "light",
          autonomous: state.roamEnabled && !state.companionOpen && !state.tourActive && !livingActor.dragging && !livingActor.hovered,
          reduced,
        });
      } else {
        const floatY = reduced ? 0 : Math.sin(tSec * 2.6) * 6;
        bodyEl.style.transform = `translate3d(0, ${(floatY - livingActor.hopBoost).toFixed(1)}px, 0)`;
      }

      if (shadowEl) {
        const sScale = Math.max(0.72, 1 - livingActor.hopBoost * 0.02);
        shadowEl.style.transform = `scale(${sScale.toFixed(3)})`;
      }

      requestAnimationFrame(livingLoop);
    }
    requestAnimationFrame(livingLoop);
  }

  function leapActiveCompanionTo(targetX, targetY) {
    livingActor.spinBoost = Math.PI * 2;
    triggerCompanionTrick("somersault");
    livingActor.leap = {
      sx: livingActor.x,
      sy: livingActor.y,
      tx: Math.max(60, Math.min(window.innerWidth - 60, targetX)),
      ty: Math.max(70, Math.min(window.innerHeight - 70, targetY)),
      start: performance.now(),
      duration: 640,
      height: 82,
    };
  }

  const TOUR_STEPS = [
    {
      selector: "#orbit-viewport",
      text: "Chào bạn mới! Lướt ngang vòng 3D ở giữa này để xoay qua 9 môn thể thao, và để ý con trỏ chuột biến hình sắc nét theo từng môn nhé!",
    },
    {
      selector: "#vernier-dial",
      text: "Thanh thước Vernier ở dưới dùng để kéo nhanh từng môn cực mượt như vòng xoay cơ học.",
    },
    {
      selector: "#btn-open-showcase",
      text: "Chạm vật thể ở tâm hoặc bấm vào đây để mở tủ kèo 3D, xem sơ đồ suất thật và xuất thẻ mời PNG có mã QR!",
    },
    {
      selector: "#nav-list",
      mobileSelector: '.mnav-item[data-mode="list"]',
      text: "Tab Khám phá gom gọn Kèo mở, Sân chơi công cộng, Bạn chơi & Radar 20 phút, Lời rủ và Nhóm/CLB dạng thẻ neon đều tăm tắp!",
    },
    {
      selector: "#nav-onboarding",
      mobileSelector: '.mnav-item[data-mode="activity"]',
      text: "Vào Xếp túi để chọn 1 đến 5 môn sở trường, ô vùng chơi 2km và chế độ ẩn danh riêng tư của bạn.",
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

    // Leap our single living 3D companion gracefully onto the target edge!
    const jumpX = Math.min(window.innerWidth - 56, r.right + 18);
    const jumpY = Math.max(58, r.top - 4);
    leapActiveCompanionTo(jumpX, jumpY);

    // Populate dialogue bubble
    const meta = COMPANIONS[state.companion] || COMPANIONS.pino;
    $("#tour-buddy-img").src = companionArtPath(meta.id, "wave");
    $("#tour-buddy-name").textContent = meta.full;
    $("#tour-step-badge").textContent = `Bước ${idx + 1} / ${TOUR_STEPS.length}`;
    $("#tour-bubble-text").textContent = step.text;
    $("#btn-tour-next").textContent = idx === TOUR_STEPS.length - 1 ? "Hoàn tất ✓" : "Tiếp theo →";
    bubble.hidden = false;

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
    if (state.companionOpen) setCompanionPopover(false);
    if (state.mode !== "stage") setAppMode("stage");
    if (state.stageView !== "orbit") closeShowcase();
    state.tourActive = true;
    state.tourStep = 0;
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
    livingActor.pauseUntil = performance.now() + 2500;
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
  initLivingCompanion();
  requestAnimationFrame(tickAmbientFx);
  requestAnimationFrame(tickFxOverlay);
  setCompanion(state.companion, false);
  selectSport(1, false);
  layoutOrbit(state.visualPos);
  renderIntents();
  hydrateFromEdge(state.city).then(() => {
    const q = new URLSearchParams(window.location.search);
    const authParam = q.get("auth");
    if (authParam === "login" || authParam === "guys" || authParam === "partner" || authParam === "admin") {
      openAuthPortal(authParam === "login" ? "guys" : authParam);
    } else if (q.get("events") === "1") {
      openEventStudio();
    }
  });
  setTimeout(() => cueCompanion("wave", COMPANIONS[state.companion].greeting), 650);
})();
