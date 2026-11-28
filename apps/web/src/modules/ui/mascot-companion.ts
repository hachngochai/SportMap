"use client";

import { useEffect, useState } from "react";

export const mascotCompanions = ["pino", "bibi", "kiko"] as const;
export type MascotCompanion = typeof mascotCompanions[number];
export type MascotPose = "wave" | "peek" | "radar" | "cheer" | "think";

const storageKey = "sportmap:mascot-companion";
const syncEvent = "sportmap:mascot-companion-change";
const syncChannel = "sportmap-v6-appearance";

export function isMascotCompanion(value: unknown): value is MascotCompanion {
  return typeof value === "string" && (mascotCompanions as readonly string[]).includes(value);
}

export function readMascotCompanion(): MascotCompanion {
  if (typeof window === "undefined") return "pino";
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (isMascotCompanion(raw)) return raw;
  } catch { /* Cosmetic preference never blocks rendering. */ }
  return "pino";
}

export function applyMascotCompanion(value: MascotCompanion) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.mascotCompanion = value;
  }
}

export function writeMascotCompanion(value: MascotCompanion, { broadcast = true }: { broadcast?: boolean } = {}) {
  applyMascotCompanion(value);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, value);
  } catch { /* Ignore storage quota/privacy restrictions. */ }
  window.dispatchEvent(new CustomEvent<MascotCompanion>(syncEvent, { detail: value }));
  if (broadcast && "BroadcastChannel" in window) {
    try {
      const channel = new BroadcastChannel(syncChannel);
      channel.postMessage({ companion: value });
      channel.close();
    } catch { /* Ignore unsupported channel environments. */ }
  }
}

export function previewMascotCompanion(value: MascotCompanion) {
  applyMascotCompanion(value);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<MascotCompanion>(syncEvent, { detail: value }));
  }
}

export function mascotArtSrc(companion: MascotCompanion, pose: MascotPose): string {
  if (companion === "pino") return `/v6/pino-${pose}.webp`;
  return `/v6/${companion}-wave.webp`;
}

export function useMascotCompanion(override?: MascotCompanion): MascotCompanion {
  const [companion, setCompanion] = useState<MascotCompanion>(override ?? "pino");

  useEffect(() => {
    if (override) {
      setCompanion(override);
      return;
    }
    const initial = readMascotCompanion();
    setCompanion(initial);
    applyMascotCompanion(initial);

    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<MascotCompanion>).detail;
      if (isMascotCompanion(detail)) setCompanion(detail);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey && isMascotCompanion(event.newValue)) {
        setCompanion(event.newValue);
        applyMascotCompanion(event.newValue);
      }
    };
    window.addEventListener(syncEvent, onChange);
    window.addEventListener("storage", onStorage);

    let channel: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel(syncChannel);
        channel.onmessage = ({ data }) => {
          if (isMascotCompanion(data?.companion)) {
            setCompanion(data.companion);
            applyMascotCompanion(data.companion);
          }
        };
      } catch { channel = null; }
    }

    return () => {
      window.removeEventListener(syncEvent, onChange);
      window.removeEventListener("storage", onStorage);
      channel?.close();
    };
  }, [override]);

  return override ?? companion;
}
