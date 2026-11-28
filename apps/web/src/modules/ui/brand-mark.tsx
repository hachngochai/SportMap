import { useId } from "react";

export function BrandMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <span
      className={`brand-mark sm-brand-emblem grid shrink-0 place-items-center overflow-hidden rounded-[12px] ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <defs>
          <linearGradient id={`${id}bg`} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#023d2f" />
            <stop offset="0.52" stopColor="#057a55" />
            <stop offset="1" stopColor="#0ea58a" />
          </linearGradient>
          <radialGradient id={`${id}glow`} cx="24%" cy="16%" r="70%">
            <stop offset="0" stopColor="#6ee7b7" stopOpacity="0.32" />
            <stop offset="1" stopColor="#6ee7b7" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}left`} x1="12" y1="10" x2="34" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.78" stopColor="#ecfdf5" />
            <stop offset="1" stopColor="#c6f6e2" />
          </linearGradient>
          <linearGradient id={`${id}right`} x1="34" y1="16" x2="52" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fde047" />
            <stop offset="0.42" stopColor="#fb923c" />
            <stop offset="1" stopColor="#ea580c" />
          </linearGradient>
        </defs>

        {/* Rich emerald-teal athletic squircle badge */}
        <rect width="64" height="64" rx="16" fill={`url(#${id}bg)`} />
        <rect width="64" height="64" rx="16" fill={`url(#${id}glow)`} />

        {/* Subtle geometric diagonal stadium-track speed sheen */}
        <path
          d="M-4 44L44 -4M12 68L68 12"
          stroke="#ffffff"
          strokeOpacity="0.06"
          strokeWidth="6"
        />

        {/* Sculpted Split-Pin Left Wing (pure white → mint ice, centered cleanly at x=32) */}
        <path
          d="M32 9.8C20.9 9.8 12.2 18.2 12.2 29.1C12.2 39.2 21.5 48.1 28.9 54.1C29.7 54.8 30.8 54.2 30.8 53.1V38.2C25.8 37.6 22.1 33.7 22.1 28.8C22.1 23.5 26.5 19.3 32 19.3C34.8 19.3 37.3 20.4 39.1 22.2L45.6 15.8C42.1 12.1 37.3 9.8 32 9.8Z"
          fill={`url(#${id}left)`}
        />

        {/* Sculpted Split-Pin Right Energy Wing (blazing sunburst gold → coral orange) */}
        <g className="sm-brand-spark">
          <path
            d="M47.8 18.4L41.1 25C41.6 26.2 41.9 27.5 41.9 28.8C41.9 33.6 38.4 37.4 33.6 38.2V53.1C33.6 54.2 34.7 54.8 35.5 54.1C42.8 48.1 51.8 39.2 51.8 29.1C51.8 25.1 50.3 21.4 47.8 18.4Z"
            fill={`url(#${id}right)`}
          />
        </g>

        {/* Crisp glass inner rim highlight */}
        <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.25" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

export function BrandWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`sm-brand-wordmark ${className}`.trim()}>
      <span className="sm-brand-word-sport">Sport</span>
      <span className="sm-brand-word-map">Map</span>
    </span>
  );
}
