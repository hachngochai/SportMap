"use client";

import { useState } from "react";
import { participationVi } from "@/i18n/participation-vi";
import type { OAuthProvider } from "./oauth";

function GoogleMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45c-.28 1.49-1.12 2.75-2.39 3.6v2.99h3.87c2.26-2.08 3.56-5.15 3.56-8.62Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-2.99c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.08C3.23 21.3 7.3 24 12 24Z" />
      <path fill="#FBBC05" d="M5.25 14.28A7.2 7.2 0 0 1 4.87 12c0-.79.14-1.56.38-2.28V6.64H1.25A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.25 5.36l4-3.08Z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0 7.3 0 3.23 2.7 1.25 6.64l4 3.08c.95-2.85 3.61-4.97 6.75-4.97Z" />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M15.12 12.92l.43-2.82h-2.7V8.27c0-.77.38-1.52 1.59-1.52h1.23V4.35s-1.12-.19-2.19-.19c-2.23 0-3.69 1.35-3.69 3.8v2.14H7.31v2.82h2.48v6.82a9.9 9.9 0 0 0 3.06 0v-6.82h2.27Z"
      />
    </svg>
  );
}

type OAuthErrorCode = "provider_not_configured" | "limited" | "forbidden" | "unavailable";

export function SocialAuthButtons({ next }: { next: string }) {
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<OAuthErrorCode | null>(null);
  const copy = participationVi.auth.oauth;

  async function start(provider: OAuthProvider) {
    if (busy) return;
    setBusy(provider);
    setError(null);
    try {
      const response = await fetch("/api/auth/oauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, next }),
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (response.ok && typeof data?.url === "string") {
        window.location.assign(data.url);
        return;
      }
      if (data?.error === "provider_not_configured") setError("provider_not_configured");
      else if (response.status === 429 || data?.error === "limited") setError("limited");
      else if (response.status === 403 || data?.error === "forbidden") setError("forbidden");
      else setError("unavailable");
      setBusy(null);
    } catch {
      setError("unavailable");
      setBusy(null);
    }
  }

  return (
    <div className="sm-oauth-section" aria-label={copy.sectionLabel}>
      <div className="sm-oauth-divider" aria-hidden="true">
        <span>{copy.divider}</span>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          className="sm-oauth-btn sm-oauth-btn-google"
          disabled={busy !== null}
          onClick={() => void start("google")}
        >
          <GoogleMark />
          <span>{busy === "google" ? copy.redirectingGoogle : copy.continueGoogle}</span>
        </button>
        <button
          type="button"
          className="sm-oauth-btn sm-oauth-btn-facebook"
          disabled={busy !== null}
          onClick={() => void start("facebook")}
        >
          <FacebookMark />
          <span>{busy === "facebook" ? copy.redirectingFacebook : copy.continueFacebook}</span>
        </button>
      </div>
      {error && (
        <p role="status" className="mt-2.5 text-xs leading-relaxed text-amber-800">
          {copy.errors[error]}
        </p>
      )}
    </div>
  );
}
