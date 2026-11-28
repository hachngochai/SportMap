"use client";

import { useLayoutEffect } from "react";
import { parseSessionBoundary, sessionBoundaryCookie } from "./session-boundary";
import { reconcileFeedbackDraft } from "@/modules/feedback/draft";

const changeSignal = "sportmap:session-changed";

function browserBoundary() {
  const prefix = sessionBoundaryCookie + "=";
  const entry = document.cookie.split(";").map(part => part.trim()).find(part => part.startsWith(prefix));
  return parseSessionBoundary(entry?.slice(prefix.length));
}

export function SessionBoundaryGuard({ boundary }: { boundary: string | null }) {
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    let loadingNewSession = false;

    function reconcile() {
      if (loadingNewSession) return false;
      const current=browserBoundary();
      if (current === boundary) {
        delete dataset.sessionRevalidating;
        return true;
      }
      loadingNewSession = true;
      dataset.sessionRevalidating = "true";
      reconcileFeedbackDraft(current);
      window.location.reload();
      return false;
    }

    const pauseCachedDocument = (event: PageTransitionEvent) => {
      if (event.persisted) dataset.sessionRevalidating = "true";
    };
    const checkVisible = () => { if (document.visibilityState === "visible") reconcile(); };
    const checkSignal = (event: StorageEvent) => {
      if (event.key === changeSignal && event.newValue !== null) reconcile();
    };
    const checkHistory = (event: PopStateEvent) => {
      if (!reconcile()) event.stopImmediatePropagation();
    };

    reconcileFeedbackDraft(browserBoundary());
    if (!reconcile()) return;
    window.addEventListener("storage", checkSignal);
    window.addEventListener("pagehide", pauseCachedDocument);
    window.addEventListener("pageshow", reconcile);
    window.addEventListener("focus", reconcile);
    window.addEventListener("popstate", checkHistory, true);
    document.addEventListener("visibilitychange", checkVisible);

    if (boundary) {
      try {
        localStorage.setItem(changeSignal, boundary);
        localStorage.removeItem(changeSignal);
      } catch {
        // When storage is disabled, focusing or restoring a tab still checks the cookie.
      }
    }

    return () => {
      window.removeEventListener("storage", checkSignal);
      window.removeEventListener("pagehide", pauseCachedDocument);
      window.removeEventListener("pageshow", reconcile);
      window.removeEventListener("focus", reconcile);
      window.removeEventListener("popstate", checkHistory, true);
      document.removeEventListener("visibilitychange", checkVisible);
    };
  }, [boundary]);
  return null;
}
