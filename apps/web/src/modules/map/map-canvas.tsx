"use client";

import { useEffect, useRef, useState } from "react";
import { loadMapProvider } from "./providers/load";
import type { IMapProvider, MapEvents, MapViewState } from "./providers/contract";

type Props = {
  className?:string;
  state: MapViewState;
  events: Pick<MapEvents, "onPin" | "onBounds" | "onVenue" | "onInteract" | "onCamera">;
  labels: { mapLabel: string; loadingMap: string; mapError: string; retry: string };
};

export function MapCanvas({ state, events, labels,className }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef({ state, events });
  const mounted = useRef<ReturnType<IMapProvider["mount"]> | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    latest.current = { state, events };
    mounted.current?.update(state);
  }, [state, events]);

  useEffect(() => {
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      if (!cancelled) setStatus("error");
    }, 20_000);

    async function openMap() {
      try {
        const provider = await loadMapProvider();
        if (cancelled || !container.current) return;
        mounted.current = provider.mount(container.current, latest.current.state, {
          onReady: () => {
            window.clearTimeout(timeout);
            if (!cancelled) setStatus("ready");
          },
          onError: () => {
            window.clearTimeout(timeout);
            if (!cancelled) setStatus("error");
          },
          onBounds: (bounds) => latest.current.events.onBounds(bounds),
          onCamera: (camera) => latest.current.events.onCamera?.(camera),
          onPin: (point) => latest.current.events.onPin(point),
          onVenue: (venueId) => latest.current.events.onVenue(venueId),
        });
      } catch {
        window.clearTimeout(timeout);
        if (!cancelled) setStatus("error");
      }
    }
    void openMap();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      mounted.current?.destroy();
      mounted.current = null;
    };
  }, [attempt]);

  return (
    <div className={className??"relative h-[350px] overflow-hidden rounded-2xl bg-emerald-50 sm:h-[470px] lg:h-[515px]"} aria-busy={status === "loading"}>
      <div className="absolute inset-0 z-0">
        <div ref={container} role="region" aria-label={labels.mapLabel} className="h-full w-full"
          onPointerDownCapture={()=>events.onInteract?.()} onWheelCapture={()=>events.onInteract?.()} onKeyDownCapture={()=>events.onInteract?.()}/>
      </div>
      {status !== "ready" && (
        <div role={status === "error" ? "alert" : "status"} className="absolute top-3 left-3 z-10 max-w-[75%] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
          <p>{status === "loading" ? labels.loadingMap : labels.mapError}</p>
          {status === "error" && <button type="button" className="sm-action-link mt-2" onClick={() => {
            setStatus("loading");
            setAttempt((current) => current + 1);
          }}>{labels.retry}</button>}
        </div>
      )}
    </div>
  );
}
