"use client";

import { useEffect, useRef } from "react";
import type { MascotCompanion, MascotPose } from "../mascot-companion";
import type { MascotTrick } from "./animator";
import { getMascotEngine, WIDE_STAGE_PX_PER_UNIT } from "./engine";

export interface MascotStageController {
  setRoamPx: (px: number) => void;
}

export function Mascot3DCanvas({
  companion,
  pose,
  peekOne = false,
  walkDir = 0,
  shootDir = 1,
  worldX,
  autonomous = true,
  wideStage = false,
  fullStage = false,
  trick,
  trickKey = 0,
  canvasWidth,
  canvasHeight,
  onReady,
  onController,
}: {
  companion: MascotCompanion;
  pose: MascotPose;
  peekOne?: boolean;
  walkDir?: -1 | 0 | 1;
  shootDir?: -1 | 1;
  worldX?: number;
  autonomous?: boolean;
  wideStage?: boolean;
  fullStage?: boolean;
  trick?: MascotTrick;
  trickKey?: number;
  canvasWidth: number;
  canvasHeight: number;
  onReady?: () => void;
  onController?: (ctrl: MascotStageController | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const slotRef = useRef<number | null>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onControllerRef = useRef(onController);
  onControllerRef.current = onController;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = getMascotEngine();
    const id = engine.register({
      canvas,
      companion,
      pose,
      peekOne,
      walkDir,
      shootDir,
      worldX: worldX ?? 0,
      autonomous,
      wideStage: wideStage || fullStage,
      pixelWidth: canvasWidth,
      pixelHeight: canvasHeight,
      onReady: () => onReadyRef.current?.(),
    });
    slotRef.current = id;
    if (id !== null) {
      onControllerRef.current?.({
        setRoamPx: (px: number) => engine.setWorldX(id, px / WIDE_STAGE_PX_PER_UNIT),
      });
    }
    return () => {
      if (slotRef.current !== null) {
        engine.unregister(slotRef.current);
        slotRef.current = null;
        onControllerRef.current?.(null);
      }
    };
    // Mount/unmount lifecycle only; subsequent prop updates flow through engine.update().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (slotRef.current === null) return;
    getMascotEngine().update(slotRef.current, {
      companion,
      pose,
      peekOne,
      walkDir,
      shootDir,
      ...(worldX !== undefined ? { worldX } : {}),
      autonomous,
      wideStage: wideStage || fullStage,
      pixelWidth: canvasWidth,
      pixelHeight: canvasHeight,
    });
  }, [companion, pose, peekOne, walkDir, shootDir, worldX, autonomous, wideStage, fullStage, canvasWidth, canvasHeight]);

  useEffect(() => {
    if (slotRef.current === null || !trick || trickKey <= 0) return;
    getMascotEngine().fireTrick(slotRef.current, trick, shootDir);
  }, [trick, trickKey, shootDir]);

  const className = fullStage
    ? "sm-pino-fullstage"
    : wideStage
    ? "sm-pino-canvas sm-pino-canvas--wide"
    : "sm-pino-canvas";

  return (
    <canvas
      ref={canvasRef}
      width={canvasWidth}
      height={canvasHeight}
      aria-hidden="true"
      className={className}
      style={fullStage ? { width: "100%", height: canvasHeight } : { width: canvasWidth, height: canvasHeight }}
    />
  );
}
