import type { ReactNode } from "react";

export function SportIcon({
  sportId,
  fallback,
  size = 16,
}: {
  sportId?: string | null;
  fallback?: ReactNode;
  size?: number;
}) {
  if (sportId === "pickleball") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="inline-block shrink-0 align-[-0.18em]"
      >
        {/* Pickleball paddle head */}
        <rect
          x="3.5"
          y="2.5"
          width="12"
          height="13.5"
          rx="4.2"
          transform="rotate(-22 9.5 9.25)"
          fill="#0d9488"
          stroke="#065f46"
          strokeWidth="1.4"
        />
        {/* Handle */}
        <rect
          x="12.2"
          y="14.2"
          width="3.2"
          height="7.4"
          rx="1.4"
          transform="rotate(-22 13.8 17.9)"
          fill="#1e293b"
        />
        {/* Perforated lime-yellow pickleball */}
        <circle cx="18.2" cy="7.2" r="4.1" fill="#bef264" stroke="#4d7c0f" strokeWidth="1.2" />
        <circle cx="17.1" cy="6.4" r="0.65" fill="#4d7c0f" />
        <circle cx="19.3" cy="6.6" r="0.65" fill="#4d7c0f" />
        <circle cx="18.1" cy="8.4" r="0.65" fill="#4d7c0f" />
      </svg>
    );
  }
  return <span aria-hidden="true">{fallback}</span>;
}
