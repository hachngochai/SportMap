"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {useSportMapLive} from "@/modules/live/provider";

export function ChatRefresh() {
  const router = useRouter();
  const {enabled} = useSportMapLive();
  useEffect(() => {
    if (enabled) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [router, enabled]);
  return null;
}
