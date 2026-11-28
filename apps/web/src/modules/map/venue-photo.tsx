"use client";

import { useState } from "react";
import { Camera, Sparkles } from "lucide-react";
import { SportIcon } from "@/modules/ui/sport-icon";

const SPORT_ART_THEME: Readonly<Record<string, { from: string; via: string; to: string; accent: string }>> = {
  football: { from: "#064e3b", via: "#047857", to: "#022c22", accent: "#6ee7b7" },
  badminton: { from: "#115e59", via: "#0d9488", to: "#042f2e", accent: "#5eead4" },
  pickleball: { from: "#1e3a8a", via: "#0284c7", to: "#0f766e", accent: "#7dd3fc" },
  billiards: { from: "#14532d", via: "#166534", to: "#052e16", accent: "#86efac" },
  tennis: { from: "#7c2d12", via: "#c2410c", to: "#431407", accent: "#fdba74" },
  basketball: { from: "#78350f", via: "#b45309", to: "#451a03", accent: "#fcd34d" },
  swimming: { from: "#0c4a6e", via: "#0284c7", to: "#082f49", accent: "#7dd3fc" },
  running: { from: "#881337", via: "#be123c", to: "#4c0519", accent: "#fda4af" },
  cycling: { from: "#1e1b4b", via: "#3730a3", to: "#0f172a", accent: "#a5b4fc" },
};

function CourtBlueprint({ sportId }: { sportId: string }) {
  switch (sportId) {
    case "football":
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <rect x="20" y="20" width="280" height="160" rx="6" stroke="currentColor" strokeWidth="1.5" />
          <line x1="160" y1="20" x2="160" y2="180" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="160" cy="100" r="30" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="160" cy="100" r="3" fill="currentColor" />
          <rect x="20" y="56" width="44" height="88" stroke="currentColor" strokeWidth="1.5" />
          <rect x="256" y="56" width="44" height="88" stroke="currentColor" strokeWidth="1.5" />
          <rect x="20" y="78" width="18" height="44" stroke="currentColor" strokeWidth="1.5" />
          <rect x="282" y="78" width="18" height="44" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "badminton":
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <rect x="34" y="24" width="252" height="152" rx="4" stroke="currentColor" strokeWidth="1.5" />
          <rect x="34" y="38" width="252" height="124" stroke="currentColor" strokeWidth="1.2" />
          <line x1="160" y1="24" x2="160" y2="176" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" />
          <line x1="118" y1="24" x2="118" y2="176" stroke="currentColor" strokeWidth="1.2" />
          <line x1="202" y1="24" x2="202" y2="176" stroke="currentColor" strokeWidth="1.2" />
          <line x1="56" y1="24" x2="56" y2="176" stroke="currentColor" strokeWidth="1.2" />
          <line x1="264" y1="24" x2="264" y2="176" stroke="currentColor" strokeWidth="1.2" />
          <line x1="34" y1="100" x2="118" y2="100" stroke="currentColor" strokeWidth="1.2" />
          <line x1="202" y1="100" x2="286" y2="100" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "pickleball":
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <rect x="38" y="28" width="244" height="144" rx="8" stroke="currentColor" strokeWidth="1.6" />
          <rect x="116" y="28" width="88" height="144" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth="1.3" />
          <line x1="160" y1="24" x2="160" y2="176" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" />
          <line x1="38" y1="100" x2="116" y2="100" stroke="currentColor" strokeWidth="1.4" />
          <line x1="204" y1="100" x2="282" y2="100" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case "billiards":
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <rect x="34" y="28" width="252" height="144" rx="18" stroke="currentColor" strokeWidth="2" />
          <rect x="46" y="40" width="228" height="120" rx="10" stroke="currentColor" strokeWidth="1.2" />
          <line x1="104" y1="40" x2="104" y2="160" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 4" />
          <circle cx="46" cy="40" r="7" fill="currentColor" fillOpacity="0.45" />
          <circle cx="160" cy="36" r="7" fill="currentColor" fillOpacity="0.45" />
          <circle cx="274" cy="40" r="7" fill="currentColor" fillOpacity="0.45" />
          <circle cx="46" cy="160" r="7" fill="currentColor" fillOpacity="0.45" />
          <circle cx="160" cy="164" r="7" fill="currentColor" fillOpacity="0.45" />
          <circle cx="274" cy="160" r="7" fill="currentColor" fillOpacity="0.45" />
          <circle cx="216" cy="100" r="6" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case "tennis":
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <rect x="28" y="24" width="264" height="152" rx="4" stroke="currentColor" strokeWidth="1.6" />
          <rect x="28" y="42" width="264" height="116" stroke="currentColor" strokeWidth="1.3" />
          <line x1="160" y1="20" x2="160" y2="180" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
          <line x1="94" y1="42" x2="94" y2="158" stroke="currentColor" strokeWidth="1.3" />
          <line x1="226" y1="42" x2="226" y2="158" stroke="currentColor" strokeWidth="1.3" />
          <line x1="94" y1="100" x2="226" y2="100" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    case "basketball":
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <rect x="24" y="22" width="272" height="156" rx="6" stroke="currentColor" strokeWidth="1.6" />
          <line x1="160" y1="22" x2="160" y2="178" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="160" cy="100" r="28" stroke="currentColor" strokeWidth="1.5" />
          <path d="M24 44 C78 44 102 68 102 100 C102 132 78 156 24 156" stroke="currentColor" strokeWidth="1.4" />
          <path d="M296 44 C242 44 218 68 218 100 C218 132 242 156 296 156" stroke="currentColor" strokeWidth="1.4" />
          <rect x="24" y="72" width="52" height="56" stroke="currentColor" strokeWidth="1.3" />
          <rect x="244" y="72" width="52" height="56" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    case "swimming":
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <rect x="24" y="24" width="272" height="152" rx="14" stroke="currentColor" strokeWidth="1.6" />
          <line x1="24" y1="62" x2="296" y2="62" stroke="currentColor" strokeWidth="1.3" strokeDasharray="8 6" />
          <line x1="24" y1="100" x2="296" y2="100" stroke="currentColor" strokeWidth="1.3" strokeDasharray="8 6" />
          <line x1="24" y1="138" x2="296" y2="138" stroke="currentColor" strokeWidth="1.3" strokeDasharray="8 6" />
          <path d="M40 46 Q 60 38 80 46 T 120 46 T 160 46 T 200 46 T 240 46 T 280 46" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.6" />
          <path d="M40 154 Q 60 146 80 154 T 120 154 T 160 154 T 200 154 T 240 154 T 280 154" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.6" />
        </svg>
      );
    case "running":
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <rect x="28" y="28" width="264" height="144" rx="72" stroke="currentColor" strokeWidth="1.6" />
          <rect x="44" y="44" width="232" height="112" rx="56" stroke="currentColor" strokeWidth="1.3" />
          <rect x="60" y="60" width="200" height="80" rx="40" stroke="currentColor" strokeWidth="1.2" />
          <line x1="160" y1="28" x2="160" y2="60" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" />
        </svg>
      );
    default:
      return (
        <svg className="sm-venue-blueprint" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <path d="M18 148 C 68 148, 86 62, 148 72 C 206 82, 220 146, 302 52" stroke="currentColor" strokeWidth="1.8" strokeDasharray="7 5" />
          <path d="M18 164 C 76 164, 96 86, 152 94 C 210 102, 228 158, 302 74" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.55" />
          <circle cx="82" cy="112" r="5" fill="currentColor" />
          <circle cx="238" cy="108" r="5" fill="currentColor" />
        </svg>
      );
  }
}

export function VenueSymbolicArt({
  sportId,
  compact = false,
  className = "",
}: {
  sportId: string;
  compact?: boolean;
  className?: string;
}) {
  const theme = SPORT_ART_THEME[sportId] ?? SPORT_ART_THEME.football;
  return (
    <div
      className={`sm-venue-symbolic ${compact ? "sm-venue-symbolic-compact" : ""} ${className}`}
      style={{
        background: `radial-gradient(circle at 22% 18%, ${theme.via}, transparent 62%), linear-gradient(135deg, ${theme.from} 0%, ${theme.to} 100%)`,
        color: theme.accent,
      }}
      aria-hidden="true"
    >
      <CourtBlueprint sportId={sportId} />
      <div className="sm-venue-symbolic-emblem">
        <SportIcon sportId={sportId} size={compact ? 22 : 34} />
      </div>
    </div>
  );
}

export function VenueThumb({
  src,
  sportId,
  alt,
  className = "sm-map-venue-thumb",
}: {
  src: string | null;
  sportId: string;
  alt: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = Boolean(src && failedSrc !== src);
  if (!showPhoto) {
    return (
      <div className={`${className} overflow-hidden relative`} role="img" aria-label={alt}>
        <VenueSymbolicArt sportId={sportId} compact />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src!}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
    />
  );
}

export function VenuePhoto({
  src,
  sportId,
  alt,
  eyebrow,
  distanceLabel,
  realPhotoLabel,
  symbolicPhotoLabel,
  isExactPhoto,
  priority = false,
}: {
  src: string | null;
  sportId: string;
  alt: string;
  eyebrow: string;
  distanceLabel?: string;
  realPhotoLabel: string;
  symbolicPhotoLabel: string;
  isExactPhoto: boolean;
  priority?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showRealPhoto = Boolean(src && failedSrc !== src);

  return (
    <div className="sm-venue-media">
      {showRealPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src!}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          className="sm-venue-photo"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <div className="sm-venue-photo" role="img" aria-label={alt}>
          <VenueSymbolicArt sportId={sportId} />
        </div>
      )}
      <div className="sm-venue-media-overlay" aria-hidden="true" />
      <span className="sm-venue-media-badge">{eyebrow}</span>
      {showRealPhoto && isExactPhoto ? (
        <span className="sm-venue-media-real">
          <Camera size={12} aria-hidden="true" />
          {realPhotoLabel}
        </span>
      ) : (
        <span className="sm-venue-media-symbolic">
          <Sparkles size={12} aria-hidden="true" />
          {symbolicPhotoLabel}
        </span>
      )}
      {distanceLabel && <span className="sm-venue-media-dist">{distanceLabel}</span>}
    </div>
  );
}
