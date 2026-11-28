"use client";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { notificationVi } from "@/i18n/notification-vi";
import { useSportMapLive } from "@/modules/live/provider";
import { unreadCount } from "./core-actions";

export function NotificationBell() {
  const live = useSportMapLive();
  const [polledCount, setPolledCount] = useState(0);
  useEffect(() => {
    if (live.enabled) return;
    let stopped = false;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const value = await unreadCount();
        if (!stopped) setPolledCount(value);
      } catch { /* The next poll retries without interrupting navigation. */ }
    };
    void refresh();
    const interval = window.setInterval(() => { void refresh(); }, 30_000);
    return () => { stopped = true; window.clearInterval(interval); };
  }, [live.enabled]);
  const count = live.enabled ? live.unread : polledCount;
  return <Link href="/notifications" prefetch={false} aria-label={notificationVi.heading} className="sm-action-link relative min-w-11">
    <Bell size={18} aria-hidden="true" />
    {count > 0 && <span className="rounded-full bg-emerald-900 px-1.5 py-0.5 text-xs text-white" aria-live="polite">{count}</span>}
  </Link>;
}
