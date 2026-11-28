"use client";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { tabRouteKey, takeTabScroll } from "./tab-scroll-memory";

export function TabScrollRestorer() {
  const pathname = usePathname(), query = useSearchParams().toString();
  useEffect(() => {
    const y = takeTabScroll(tabRouteKey(pathname, query));
    // Explore owns its query snapshots and waits for its own result height.
    if (pathname === "/") return;
    if (y === null || window.location.hash) return;
    let frame = 0;
    const stop = () => { observer.disconnect(); cancelAnimationFrame(frame); };
    const restore = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // Wait through the skeleton until the window can reach the saved offset.
        if (document.documentElement.scrollHeight >= y + window.innerHeight - 2) {
          window.scrollTo(0, y);
          stop();
        }
      });
    };
    const observer = new ResizeObserver(restore);
    observer.observe(document.body); restore();
    const events = ["pointerdown", "touchstart", "wheel", "keydown"] as const;
    events.forEach(name => window.addEventListener(name, stop, { once: true, passive: true }));
    const timer = window.setTimeout(stop, 15_000);
    return () => { stop(); clearTimeout(timer); events.forEach(name => window.removeEventListener(name, stop)); };
  }, [pathname, query]);
  return null;
}
