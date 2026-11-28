"use client";

import { useEffect } from "react";

export function PilotGameView({ game, marker }: { game: string; marker: string }) {
  useEffect(() => {
    void fetch("/api/pilot/game-view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ game, marker }),
      keepalive: true,
    }).catch(() => {});
  }, [game, marker]);
  return null;
}
