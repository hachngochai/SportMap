"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useOfferRefresh } from "./offer-countdown";
import { useSportMapLive } from "@/modules/live/provider";

export function WaitlistRefresh() {
  const router = useRouter();
  const offerRefresh = useOfferRefresh();
  const {enabled} = useSportMapLive();

  useEffect(() => {
    if (enabled) return;
    const refresh = () => {
      if (document.visibilityState === "visible") {
        if (offerRefresh) offerRefresh(); else router.refresh();
      }
    };
    const timer = window.setInterval(refresh, 20_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, offerRefresh, enabled]);

  return null;
}
