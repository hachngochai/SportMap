"use client";

import * as THREE from "three";
import type { MascotCompanion, MascotPose } from "../mascot-companion";
import { setupStudioLights } from "./materials";
import { buildMascotRig, type MascotRig } from "./sculpt";
import {
  createAnimatorState,
  stepMascotAnimation,
  triggerTrick,
  type AnimatorState,
  type MascotTrick,
} from "./animator";

export const WIDE_STAGE_PX_PER_UNIT = 34.43;
const WIDE_FLOOR_BOTTOM_Y = -1.28;
const CAMERA_FOV_DEG = 35;
const HALF_FOV_TAN = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV_DEG / 2));

export interface MascotSlotConfig {
  canvas: HTMLCanvasElement;
  companion: MascotCompanion;
  pose: MascotPose;
  peekOne: boolean;
  walkDir: -1 | 0 | 1;
  shootDir: -1 | 1;
  worldX?: number;
  autonomous: boolean;
  wideStage: boolean;
  pixelWidth: number;
  pixelHeight: number;
  onReady?: () => void;
}

interface InternalSlot extends MascotSlotConfig {
  id: number;
  worldX: number;
  stageHalfWidth: number;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  rig: MascotRig;
  anim: AnimatorState;
  visible: boolean;
  readyNotified: boolean;
  needsStaticRender: boolean;
  observer?: IntersectionObserver;
}

function syncCameraForSlot(slot: InternalSlot) {
  const aspect = Math.max(0.5, slot.pixelWidth / Math.max(1, slot.pixelHeight));
  slot.camera.aspect = aspect;

  if (slot.wideStage) {
    // Keep exact mascot height on screen while opening the ENTIRE viewport width & generous open sky!
    const verticalSpan = slot.pixelHeight / WIDE_STAGE_PX_PER_UNIT;
    const centerY = WIDE_FLOOR_BOTTOM_Y + verticalSpan * 0.5;
    const cameraZ = verticalSpan / (2 * HALF_FOV_TAN);
    slot.stageHalfWidth = (slot.pixelWidth / WIDE_STAGE_PX_PER_UNIT) * 0.5;
    slot.camera.position.set(0, centerY + 0.06, cameraZ);
    slot.camera.lookAt(0, centerY, 0);
  } else {
    slot.stageHalfWidth = 1.5;
    slot.camera.position.set(0, 0.16, 4.7);
    slot.camera.lookAt(0, 0.08, 0);
  }
  slot.camera.updateProjectionMatrix();
}

function isMotionReduced() {
  if (typeof window === "undefined") return true;
  const attr = document.documentElement.dataset.motion;
  if (attr === "reduced" || attr === "off") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
        m.dispose();
      }
    }
  });
}

class SharedMascotEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private webglFailed = false;
  private slots = new Map<number, InternalSlot>();
  private nextId = 1;
  private rafId: number | null = null;
  private lastTime = 0;
  private pointerX = 0;
  private pointerY = 0;
  private listenersBound = false;
  private reducedMotion = false;
  private motionObserver: MutationObserver | null = null;

  private ensureRenderer(): THREE.WebGLRenderer | null {
    if (this.webglFailed) return null;
    if (this.renderer) return this.renderer;
    try {
      const offscreen = document.createElement("canvas");
      const renderer = new THREE.WebGLRenderer({
        canvas: offscreen,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      this.renderer = renderer;
      return renderer;
    } catch {
      this.webglFailed = true;
      return null;
    }
  }

  private bindGlobalListeners() {
    if (this.listenersBound || typeof window === "undefined") return;
    this.listenersBound = true;
    this.reducedMotion = isMotionReduced();

    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", this.onVisibilityChange);

    this.motionObserver = new MutationObserver(() => {
      const next = isMotionReduced();
      if (next !== this.reducedMotion) {
        this.reducedMotion = next;
        for (const slot of this.slots.values()) slot.needsStaticRender = true;
        this.schedule();
      }
    });
    this.motionObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });
  }

  private onPointerMove = (e: PointerEvent) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.pointerX = (e.clientX / w) * 2 - 1;
    this.pointerY = (e.clientY / h) * 2 - 1;
  };

  private onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      this.lastTime = performance.now();
      this.schedule();
    } else if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  };

  register(config: MascotSlotConfig): number | null {
    const renderer = this.ensureRenderer();
    if (!renderer) return null;
    this.bindGlobalListeners();

    const id = this.nextId++;
    const scene = new THREE.Scene();
    setupStudioLights(scene);

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1, 0.1, 60);
    const rig = buildMascotRig(config.companion);
    scene.add(rig.stage);

    const slot: InternalSlot = {
      ...config,
      id,
      worldX: config.worldX ?? 0,
      stageHalfWidth: 1.5,
      scene,
      camera,
      rig,
      anim: createAnimatorState(id),
      visible: true,
      readyNotified: false,
      needsStaticRender: true,
    };
    syncCameraForSlot(slot);

    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            slot.visible = entry.isIntersecting;
            if (slot.visible) {
              slot.needsStaticRender = true;
              this.schedule();
            }
          }
        },
        { rootMargin: "80px" }
      );
      obs.observe(config.canvas);
      slot.observer = obs;
    }

    this.slots.set(id, slot);
    this.schedule();
    return id;
  }

  setWorldX(id: number, worldX: number) {
    const slot = this.slots.get(id);
    if (!slot) return;
    slot.worldX = worldX;
    slot.needsStaticRender = true;
  }

  update(
    id: number,
    patch: Partial<
      Pick<
        MascotSlotConfig,
        "companion" | "pose" | "peekOne" | "walkDir" | "shootDir" | "worldX" | "autonomous" | "wideStage" | "pixelWidth" | "pixelHeight"
      >
    >
  ) {
    const slot = this.slots.get(id);
    if (!slot) return;

    if (patch.companion && patch.companion !== slot.companion) {
      slot.scene.remove(slot.rig.stage);
      disposeObject(slot.rig.stage);
      slot.companion = patch.companion;
      slot.rig = buildMascotRig(patch.companion);
      slot.scene.add(slot.rig.stage);
    }
    if (patch.pose !== undefined) slot.pose = patch.pose;
    if (patch.peekOne !== undefined) slot.peekOne = patch.peekOne;
    if (patch.walkDir !== undefined) slot.walkDir = patch.walkDir;
    if (patch.shootDir !== undefined) slot.shootDir = patch.shootDir;
    if (patch.worldX !== undefined) slot.worldX = patch.worldX;
    if (patch.autonomous !== undefined) slot.autonomous = patch.autonomous;

    let cameraDirty = false;
    if (patch.wideStage !== undefined && patch.wideStage !== slot.wideStage) {
      slot.wideStage = patch.wideStage;
      cameraDirty = true;
    }
    if (patch.pixelWidth !== undefined && patch.pixelWidth !== slot.pixelWidth) {
      slot.pixelWidth = patch.pixelWidth;
      cameraDirty = true;
    }
    if (patch.pixelHeight !== undefined && patch.pixelHeight !== slot.pixelHeight) {
      slot.pixelHeight = patch.pixelHeight;
      cameraDirty = true;
    }
    if (cameraDirty) syncCameraForSlot(slot);

    slot.needsStaticRender = true;
    this.schedule();
  }

  fireTrick(id: number, trick: MascotTrick, shootDir?: -1 | 1) {
    const slot = this.slots.get(id);
    if (!slot || this.reducedMotion) return;
    if (shootDir !== undefined) slot.shootDir = shootDir;
    triggerTrick(slot.anim, trick, slot.shootDir, slot.worldX);
    this.schedule();
  }

  unregister(id: number) {
    const slot = this.slots.get(id);
    if (!slot) return;
    slot.observer?.disconnect();
    slot.scene.remove(slot.rig.stage);
    disposeObject(slot.rig.stage);
    this.slots.delete(id);

    if (this.slots.size === 0 && this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private schedule() {
    if (this.rafId !== null || this.slots.size === 0) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.rafId = null;
    const renderer = this.renderer;
    if (!renderer || this.slots.size === 0) return;
    if (document.visibilityState !== "visible") return;

    const dt = Math.max(0.001, Math.min(0.05, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let anyActive = false;

    for (const slot of this.slots.values()) {
      if (!slot.visible) continue;
      if (this.reducedMotion && !slot.needsStaticRender) continue;

      anyActive = true;
      slot.needsStaticRender = false;

      // Cap internal WebGL framebuffer cleanly so full-viewport overlays stay silky 60fps even on 4K displays!
      const rawW = Math.max(64, slot.pixelWidth * dpr);
      const rawH = Math.max(64, slot.pixelHeight * dpr);
      const scaleDown = slot.wideStage
        ? Math.min(1, 1520 / rawW, 480 / rawH)
        : Math.min(1, 420 / rawW, 420 / rawH);
      const targetW = Math.max(64, Math.round(rawW * scaleDown));
      const targetH = Math.max(64, Math.round(rawH * scaleDown));

      if (slot.canvas.width !== targetW || slot.canvas.height !== targetH) {
        slot.canvas.width = targetW;
        slot.canvas.height = targetH;
      }

      if (renderer.domElement.width !== targetW || renderer.domElement.height !== targetH) {
        renderer.setSize(targetW, targetH, false);
      }

      // Compute relative pointer offset from the mascot's actual live body position on screen
      let relX = this.pointerX;
      let relY = this.pointerY;
      const rect = slot.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const cx = rect.left + rect.width / 2 + (slot.wideStage ? slot.worldX * WIDE_STAGE_PX_PER_UNIT : 0);
        const cy = slot.wideStage ? rect.bottom - 42 : rect.top + rect.height / 2;
        const px = ((this.pointerX + 1) * 0.5) * (window.innerWidth || 1);
        const py = ((this.pointerY + 1) * 0.5) * (window.innerHeight || 1);
        relX = THREE.MathUtils.clamp((px - cx) / 260, -1, 1);
        relY = THREE.MathUtils.clamp((py - cy) / 260, -1, 1);
      }

      stepMascotAnimation(slot.rig, slot.anim, dt, {
        pose: slot.pose,
        peekOne: slot.peekOne,
        walkDir: slot.walkDir,
        worldX: slot.worldX,
        wideStage: slot.wideStage,
        stageHalfWidth: slot.stageHalfWidth,
        autonomous: slot.autonomous,
        pointerX: relX,
        pointerY: relY,
        reducedMotion: this.reducedMotion,
      });

      renderer.render(slot.scene, slot.camera);

      const ctx = slot.canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(renderer.domElement, 0, 0, targetW, targetH);
      }

      if (!slot.readyNotified) {
        slot.readyNotified = true;
        slot.onReady?.();
      }
    }

    if (anyActive && !this.reducedMotion) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };
}

let singleton: SharedMascotEngine | null = null;
export function getMascotEngine(): SharedMascotEngine {
  if (!singleton) singleton = new SharedMascotEngine();
  return singleton;
}
