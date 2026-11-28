"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { mascotArtSrc, useMascotCompanion, type MascotCompanion, type MascotPose } from "./mascot-companion";
import type { MascotTrick } from "./mascot-3d/animator";

const Mascot3DCanvas = dynamic(
  () => import("./mascot-3d/mascot-3d-canvas").then((mod) => mod.Mascot3DCanvas),
  { ssr: false }
);

function wideStageDimensions(size: number): { width: number; height: number } {
  const defaultDesktop = { width: Math.round(size * 6.5), height: Math.round(size * 2.16) };
  if (typeof window === "undefined") return defaultDesktop;
  const vw = window.innerWidth || 1024;
  if (vw >= 768) {
    return {
      width: Math.min(500, Math.max(380, Math.round(size * 6.5))),
      height: Math.round(size * 2.16),
    };
  }
  return {
    width: Math.min(340, Math.max(276, vw - 16)),
    height: Math.round(size * 1.98),
  };
}

export function PinoArt({
  className = "",
  pose = "wave",
  peekOne = false,
  walkDir = 0,
  shootDir = 1,
  trick,
  trickKey = 0,
  autonomous = false,
  wideStage = false,
  size = 64,
  companion,
  decorativeAura = false,
  interactive3D = true,
}: {
  className?: string;
  pose?: MascotPose;
  peekOne?: boolean;
  walkDir?: -1 | 0 | 1;
  shootDir?: -1 | 1;
  trick?: MascotTrick;
  trickKey?: number;
  autonomous?: boolean;
  wideStage?: boolean;
  size?: number;
  companion?: MascotCompanion;
  decorativeAura?: boolean;
  interactive3D?: boolean;
}) {
  const active = useMascotCompanion(companion);
  const src = mascotArtSrc(active, pose);
  const [live3D, setLive3D] = useState(false);
  const [wideDims, setWideDims] = useState(() => wideStageDimensions(size));

  useEffect(() => {
    if (!wideStage) return;
    const sync = () => setWideDims(wideStageDimensions(size));
    sync();
    window.addEventListener("resize", sync, { passive: true });
    return () => window.removeEventListener("resize", sync);
  }, [wideStage, size]);

  // Give normal portraits extra sky headroom; wideStage opens a full horizontal runway & tall sky!
  const squareSize = Math.round(size * 1.38);
  const canvasWidth = wideStage ? wideDims.width : squareSize;
  const canvasHeight = wideStage ? wideDims.height : squareSize;

  return (
    <span
      aria-hidden="true"
      data-pose={pose}
      data-companion={active}
      data-3d-live={live3D ? "true" : undefined}
      className={`sm-pino-art ${className}`.trim()}
      style={{ width: size, height: size }}
    >
      {decorativeAura && <span className="sm-pino-aura" />}
      {interactive3D && (
        <Mascot3DCanvas
          companion={active}
          pose={pose}
          peekOne={peekOne}
          walkDir={walkDir}
          shootDir={shootDir}
          autonomous={autonomous}
          wideStage={wideStage}
          trick={trick}
          trickKey={trickKey}
          canvasWidth={canvasWidth}
          canvasHeight={canvasHeight}
          onReady={() => setLive3D(true)}
        />
      )}
      {!live3D && (
        <span className="sm-pino-character">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            width={size}
            height={size}
            decoding="async"
            draggable={false}
            className="sm-pino-img"
          />
        </span>
      )}
    </span>
  );
}
