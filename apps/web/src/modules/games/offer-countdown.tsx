"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { p0Vi } from "@/i18n/p0-vi";

const ClockActions = createContext<{ expire: (key: string) => void; watch: () => () => void; refresh: () => void } | null>(null);
const ClockNow = createContext(0);

export function useOfferRefresh() { return useContext(ClockActions)?.refresh; }

export function OfferClock({ serverNow, children }: { serverNow: number; children: ReactNode }) {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  const expired = useRef(new Set<string>());
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [watchers, setWatchers] = useState(0);
  const started = useRef(0);
  const watching = watchers > 0;
  const refresh = useCallback(() => {
    if (refreshTimer.current) return;
    refreshTimer.current = setTimeout(() => { refreshTimer.current = null; router.refresh(); }, 200);
  }, [router]);
  const watch = useCallback(() => {
    setWatchers(count => count + 1);
    return () => setWatchers(count => count - 1);
  }, []);
  useEffect(() => {
    started.current = performance.now();
    setNow(serverNow);
  }, [serverNow]);
  useEffect(() => {
    if (!watching) return;
    const tick = () => setNow(serverNow + performance.now() - started.current);
    tick();
    const timer = setInterval(tick, 1000);
    const resume = () => {
      tick();
      // Some platforms pause performance.now during system sleep. Recheck the
      // authoritative deadline on resume; never rely on the device wall clock.
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", resume);
    return () => { clearInterval(timer); window.removeEventListener("focus", resume); document.removeEventListener("visibilitychange", resume); };
  }, [watching, serverNow, refresh]);
  useEffect(() => () => { if (refreshTimer.current) clearTimeout(refreshTimer.current); }, []);
  const expire = useCallback((key: string) => {
    if (expired.current.has(key)) return;
    expired.current.add(key);
    refresh();
  }, [refresh]);
  const actions = useMemo(() => ({ expire, watch, refresh }), [expire, watch, refresh]);
  return <ClockActions.Provider value={actions}>
    <ClockNow.Provider value={now}>{children}</ClockNow.Provider>
  </ClockActions.Provider>;
}

export function OfferCountdown({ expiresAt, children }: { expiresAt: string; children?: ReactNode }) {
  const clock = useContext(ClockActions);
  const now = useContext(ClockNow);
  if (!clock) throw new Error("Missing offer clock");
  const remaining = Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000));
  const ended = !Number.isFinite(remaining) || remaining <= 0;
  const { expire, watch } = clock;
  useEffect(() => watch(), [watch]);
  useEffect(() => { if (ended) expire(expiresAt); }, [ended, expire, expiresAt]);
  const duration = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  return <div>
    <p className="mt-2 text-sm font-semibold text-amber-800" role={ended ? "status" : undefined}>{ended ? p0Vi.expired : p0Vi.remaining(duration)}</p>
    {!ended && children}
  </div>;
}
