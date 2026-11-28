import * as THREE from "three";
import type { MascotPose } from "../mascot-companion";
import type { MascotRig } from "./sculpt";

export type MascotTrick =
  | "signature"
  | "somersault"
  | "backflip"
  | "twirl"
  | "cheer"
  | "wave"
  | "radar"
  | "smash"
  | "juggle"
  | "dunk"
  | "whistle"
  | "scout";

export interface AnimatorState {
  time: number;
  blinkTimer: number;
  nextBlink: number;
  autoTimer: number;
  autoIndex: number;
  activeTrick: MascotTrick | null;
  trickElapsed: number;
  trickDuration: number;
  shootDir: -1 | 1;
  launchX: number;
  burstFired: boolean;
  takeoffRingFired: boolean;
  landingRingFired: boolean;
  bounce1Fired: boolean;
  bounce2Fired: boolean;
  bounce3Fired: boolean;
  trailAccum: number;
}

const trickDurations: Record<MascotTrick, number> = {
  signature: 2.55,
  somersault: 1.72,
  backflip: 1.72,
  twirl: 1.48,
  cheer: 1.68,
  wave: 1.38,
  radar: 1.78,
  smash: 2.55,
  juggle: 2.65,
  dunk: 2.55,
  whistle: 1.72,
  scout: 2.0,
};

const autonomousCycle: MascotTrick[] = [
  "signature",
  "smash",
  "somersault",
  "juggle",
  "dunk",
  "whistle",
  "backflip",
  "scout",
  "twirl",
  "cheer",
];

export function createAnimatorState(seed = 0): AnimatorState {
  return {
    time: seed * 1.7,
    blinkTimer: 0,
    nextBlink: 2.2 + (seed % 3) * 0.7,
    autoTimer: 1.1 + (seed % 2) * 0.8,
    autoIndex: seed % autonomousCycle.length,
    activeTrick: null,
    trickElapsed: 0,
    trickDuration: 1.6,
    shootDir: 1,
    launchX: 0,
    burstFired: false,
    takeoffRingFired: false,
    landingRingFired: false,
    bounce1Fired: false,
    bounce2Fired: false,
    bounce3Fired: false,
    trailAccum: 0,
  };
}

export function triggerTrick(state: AnimatorState, trick: MascotTrick, shootDir: -1 | 1 = 1, launchX = 0) {
  state.activeTrick = trick;
  state.trickElapsed = 0;
  state.trickDuration = trickDurations[trick];
  state.shootDir = shootDir;
  state.launchX = launchX;
  state.burstFired = false;
  state.takeoffRingFired = false;
  state.landingRingFired = false;
  state.bounce1Fired = false;
  state.bounce2Fired = false;
  state.bounce3Fired = false;
  state.trailAccum = 0;
  state.autoTimer = 0;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function setPropScale(obj: THREE.Object3D, target: number, blend: number) {
  const next = THREE.MathUtils.lerp(obj.scale.x, target, blend);
  obj.scale.setScalar(Math.max(0.001, next));
  obj.visible = next > 0.03;
}

function updatePropShadow(rig: MascotRig, x: number, y: number, z: number, baseScale: number) {
  const height = Math.max(0, y - -0.96);
  const s = baseScale * Math.max(0.28, 1 - height * 0.2);
  rig.propShadow.visible = true;
  rig.propShadow.position.set(x, -1.045, z);
  rig.propShadow.scale.set(s, s, 1);
  (rig.propShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.14, 0.78 - height * 0.18);
}

export function stepMascotAnimation(
  rig: MascotRig,
  state: AnimatorState,
  dt: number,
  options: {
    pose: MascotPose;
    peekOne?: boolean;
    walkDir?: -1 | 0 | 1;
    worldX?: number;
    wideStage?: boolean;
    stageHalfWidth?: number;
    autonomous: boolean;
    pointerX: number;
    pointerY: number;
    reducedMotion: boolean;
  }
) {
  const safeDt = Math.min(dt, 0.05);
  const blend = options.reducedMotion ? 1 : Math.min(1, safeDt * 13);
  const walkDir = options.walkDir ?? 0;
  const worldX = options.worldX ?? 0;
  const wideStage = options.wideStage ?? false;
  const stageHalfWidth = options.stageHalfWidth ?? 1.5;

  // Lock character root X directly to worldX on the full-viewport stage so button & 3D body stay pixel-synced!
  rig.root.position.x = wideStage ? worldX : 0;

  if (!options.reducedMotion) {
    state.time += safeDt;
    state.blinkTimer += safeDt;
  }

  // Autonomous trick scheduler when idle, stationary & unobstructed
  const poseLocksTrick = options.pose === "peek" || options.pose === "think";
  if (!options.reducedMotion && options.autonomous && walkDir === 0 && !poseLocksTrick && !state.activeTrick) {
    state.autoTimer += safeDt;
    if (state.autoTimer >= 4.0) {
      const next = autonomousCycle[state.autoIndex % autonomousCycle.length];
      state.autoIndex += 1;
      const autoDir: -1 | 1 = worldX > 0.5 ? -1 : worldX < -0.5 ? 1 : state.autoIndex % 2 === 0 ? 1 : -1;
      triggerTrick(state, next, autoDir, worldX);
    }
  } else if (poseLocksTrick && state.activeTrick) {
    state.activeTrick = null;
  }

  // Target transforms (starting from lively idle baseline)
  const t = state.time;
  const idleBounce = options.reducedMotion ? 0 : Math.abs(Math.sin(t * 2.7)) * 0.075;
  const idleSway = options.reducedMotion ? 0 : Math.sin(t * 1.9) * 0.065;

  let rootY = idleBounce;
  let scaleX = 1 + (options.reducedMotion ? 0 : Math.sin(t * 5.4) * 0.025);
  let scaleY = 1 - (options.reducedMotion ? 0 : Math.sin(t * 5.4) * 0.028);
  let scaleZ = scaleX;

  let tumbleX = 0;
  let tumbleZ = 0;
  let pelvisYRot = options.reducedMotion ? 0 : Math.sin(t * 1.35) * 0.14;
  let directPelvisSpin = false;
  let bodyZRot = idleSway;
  let bodyXRot = 0;

  let headYRot = THREE.MathUtils.clamp(options.pointerX * 0.34, -0.38, 0.38);
  let headXRot = THREE.MathUtils.clamp(-options.pointerY * 0.22, -0.24, 0.24);
  let headZRot = -idleSway * 0.6;

  let armLX = options.reducedMotion ? 0 : Math.sin(t * 2.7) * 0.18;
  let armLZ = 0.22 + (options.reducedMotion ? 0 : Math.sin(t * 2.7 + 0.5) * 0.08);
  let armLY = 0;
  let armRX = options.reducedMotion ? 0 : -Math.sin(t * 2.7) * 0.18;
  let armRZ = -0.22 - (options.reducedMotion ? 0 : Math.sin(t * 2.7 + 0.5) * 0.08);
  let armRY = 0;

  let armLPos = rig.armLeftRest;
  let armRPos = rig.armRightRest;

  let legLX = options.reducedMotion ? 0 : Math.sin(t * 2.7) * 0.12;
  let legRX = options.reducedMotion ? 0 : -Math.sin(t * 2.7) * 0.12;
  let legLZ = 0;
  let legRZ = 0;

  let openSmile = false;
  let wantStar = false;
  let wantCompass = false;
  let wantMap = false;
  let wantRacket = false;
  let wantShuttle = false;
  let wantSoccer = false;
  let wantBasketball = false;
  let wantWhistle = false;
  let whistleBlowIntensity = 0;
  let wantGlass = false;
  let eyeMagnify = 0;
  let flipArcOpacity = 0;
  let flipArcAngle = 0;
  let orbitIntensity = 0.15;
  let showPropShadow = false;

  // Energetic 3D Walking Gait when patrolling freely across the viewport bottom!
  if (!options.reducedMotion && walkDir !== 0 && !state.activeTrick && !poseLocksTrick) {
    const stride = t * 9.8;
    const stepWave = Math.sin(stride);
    const stepBounce = Math.abs(stepWave);
    pelvisYRot = walkDir * 0.72;
    rootY = stepBounce * 0.135;
    scaleX = 1 + (0.5 - stepBounce) * 0.05;
    scaleY = 1 - (0.5 - stepBounce) * 0.06;
    scaleZ = scaleX;
    bodyXRot = 0.09;
    bodyZRot = Math.cos(stride) * 0.09;
    headYRot = -walkDir * 0.18 + Math.sin(stride * 0.5) * 0.08;
    headXRot = -0.04;
    headZRot = -Math.cos(stride) * 0.06;
    legLX = stepWave * 0.64;
    legRX = -stepWave * 0.64;
    if (rig.companion === "kiko") {
      armLZ = 0.45 + Math.abs(stepWave) * 0.35;
      armRZ = -0.45 - Math.abs(stepWave) * 0.35;
      armLX = -stepWave * 0.28;
      armRX = stepWave * 0.28;
    } else {
      armLX = -stepWave * 0.58;
      armRX = stepWave * 0.58;
      armLZ = 0.26;
      armRZ = -0.26;
    }
    orbitIntensity = 0.22;
  }

  // Apply semantic poses first (peek, think, radar, cheer, wave)
  if (options.pose === "peek") {
    armLPos = rig.armPeekLeft;
    armRPos = options.peekOne ? rig.armRightRest : rig.armPeekRight;
    armLX = -2.32;
    armLZ = 0.58;
    armLY = 0.12;
    if (options.peekOne) {
      armRX = -0.82;
      armRZ = -0.38;
      armRY = -0.10;
      headYRot = 0.20;
      headZRot = -0.12;
      openSmile = true;
    } else {
      armRX = -2.32;
      armRZ = -0.58;
      armRY = -0.12;
      headYRot = options.reducedMotion ? 0 : Math.sin(t * 2.1) * 0.12;
      headZRot = options.reducedMotion ? -0.05 : Math.sin(t * 1.8) * 0.08;
      headXRot = 0.06;
    }
    orbitIntensity = 0.05;
  } else if (options.pose === "think") {
    wantMap = true;
    armLX = -0.95;
    armLZ = -0.18;
    armLY = 0.35;
    armRPos = new THREE.Vector3(rig.armRightRest.x * 0.82, rig.armRightRest.y + 0.08, 0.24);
    armRX = -1.38;
    armRZ = 0.48;
    headZRot = 0.12 + (options.reducedMotion ? 0 : Math.sin(t * 1.6) * 0.08);
    headYRot = options.reducedMotion ? -0.1 : Math.sin(t * 1.2) * 0.22;
    orbitIntensity = 0.12;
  } else if (options.pose === "radar") {
    wantCompass = true;
    armRPos = new THREE.Vector3(rig.armRightRest.x * 0.86, rig.armRightRest.y + 0.14, 0.18);
    armRX = -2.25;
    armRZ = 0.42;
    armLX = -1.05;
    armLZ = -0.15;
    armLY = 0.3;
    headYRot = options.reducedMotion ? 0.15 : Math.sin(t * 2.2) * 0.38;
    bodyXRot = 0.08;
    orbitIntensity = 0.3;
  } else if (options.pose === "cheer") {
    wantStar = true;
    openSmile = true;
    armRX = -0.2;
    armRZ = -2.55;
    armLX = -0.15;
    armLZ = 2.45;
    rootY = 0.12 + (options.reducedMotion ? 0 : Math.abs(Math.sin(t * 5.2)) * 0.24);
    legLX = options.reducedMotion ? 0.1 : Math.sin(t * 5.2) * 0.38;
    legRX = -legLX;
    orbitIntensity = 0.9;
  }

  // Active 3D acrobatic & wide-stage sports stunts!
  if (!options.reducedMotion && state.activeTrick) {
    state.trickElapsed += safeDt;
    const p = THREE.MathUtils.clamp(state.trickElapsed / state.trickDuration, 0, 1);

    const rawTrick = state.activeTrick;
    const isSignature = rawTrick === "signature";
    const trick: Exclude<MascotTrick, "signature"> = rawTrick === "signature"
      ? rig.companion === "bibi"
        ? "dunk"
        : rig.companion === "kiko"
          ? "smash"
          : "juggle"
      : rawTrick;

    const dir = state.shootDir;
    const lx = wideStage ? state.launchX : 0;
    // Compute generous, viewport-aware travel span so projectiles fly FAR across open space and land visibly inside screen!
    const availableSpan = wideStage ? Math.max(2.9, stageHalfWidth - dir * lx - 1.0) : 1.15;

    if (trick === "somersault" || trick === "backflip") {
      const flipDir = trick === "somersault" ? 1 : -1;
      orbitIntensity = 1.0;
      const leapHeight = wideStage ? 1.05 : 0.66;

      if (p < 0.16) {
        const u = smoothstep(0, 0.16, p);
        rootY = -0.16 * u;
        scaleX = 1 + 0.16 * u;
        scaleY = 1 - 0.20 * u;
        scaleZ = 1 + 0.16 * u;
        bodyXRot = flipDir * 0.28 * u;
        armLX = flipDir * 0.85 * u;
        armRX = flipDir * 0.85 * u;
        armLZ = 0.35;
        armRZ = -0.35;
        legLX = -0.35 * u;
        legRX = -0.35 * u;
      } else if (p < 0.74) {
        if (!state.takeoffRingFired) {
          state.takeoffRingFired = true;
          rig.fx.triggerRing(rig.accentHex, lx, 0, wideStage ? 2.9 : 2.1);
        }
        const u = (p - 0.16) / 0.58;
        const arcY = 4 * u * (1 - u);
        rootY = -0.06 + arcY * leapHeight;
        const flipEase = smoothstep(0, 1, u);
        tumbleX = flipDir * flipEase * Math.PI * 2;
        tumbleZ = Math.sin(u * Math.PI) * 0.14;

        const tuck = Math.sin(u * Math.PI);
        scaleX = 1 - 0.06 * tuck;
        scaleY = 1 + 0.08 * (1 - Math.abs(u - 0.5) * 2) * 0.4;
        scaleZ = scaleX;
        legLX = -1.15 * tuck;
        legRX = -1.15 * tuck;
        if (rig.companion === "kiko") {
          const flap = Math.sin(u * Math.PI * 6) * 0.65;
          armLZ = 1.45 + flap;
          armRZ = -1.45 - flap;
        } else {
          armLX = -1.25 * tuck;
          armRX = -1.25 * tuck;
          armLZ = -0.25 * tuck;
          armRZ = 0.25 * tuck;
        }

        flipArcOpacity = Math.sin(u * Math.PI) * 0.78;
        flipArcAngle = tumbleX - flipDir * 1.1;
        openSmile = true;
      } else {
        if (!state.landingRingFired) {
          state.landingRingFired = true;
          rig.fx.triggerRing(0xfbbf24, lx, 0, wideStage ? 3.2 : 2.2);
        }
        if (!state.burstFired) {
          state.burstFired = true;
          rig.fx.triggerBurst(0.2, rig.accentHex, wideStage ? 20 : 14, lx, 0, wideStage ? 1.85 : 1.0);
        }
        const u = (p - 0.74) / 0.26;
        const impact = Math.sin(u * Math.PI);
        rootY = -0.13 * Math.exp(-u * 4) * Math.sin(u * Math.PI * 1.5);
        scaleX = 1 + 0.18 * Math.exp(-u * 4.5) * Math.sin(u * Math.PI);
        scaleY = 1 - 0.20 * Math.exp(-u * 4.5) * Math.sin(u * Math.PI);
        scaleZ = scaleX;
        tumbleX = flipDir * Math.PI * 2;
        armLZ = 2.45 * (1 - u * 0.35);
        armRZ = -2.45 * (1 - u * 0.35);
        armLX = -0.25;
        armRX = -0.25;
        legLZ = -0.18 * impact;
        legRZ = 0.18 * impact;
        openSmile = true;
        wantStar = u > 0.12 && u < 0.90;
      }
    } else if (trick === "smash") {
      // Unbounded 3D Badminton Jump Smash -> Shuttlecock rockets high across screen -> dives & bounces on the ground!
      wantRacket = p < 0.94;
      wantShuttle = p < 0.96;
      orbitIntensity = 0.88;
      const skyBonus = isSignature && rig.companion === "kiko" ? 0.18 : 0;
      const flightDist = wideStage ? Math.min(10.8, availableSpan * 0.82) : 1.15;
      const peakBoost = wideStage ? Math.min(2.65, 1.15 + flightDist * 0.16) : 0.36;
      const strikeX = lx + dir * 0.34;
      const strikeY = 1.38 + skyBonus;
      const land1X = lx + dir * flightDist;
      const bounce1Dist = wideStage ? Math.min(0.85, flightDist * 0.14) : 0.22;
      const bounce2Dist = wideStage ? Math.min(0.42, flightDist * 0.07) : 0.12;
      const floorY = -0.95;

      // Body & Racket Choreography
      if (p < 0.18) {
        const u = smoothstep(0, 0.18, p);
        rootY = -0.16 * u;
        scaleX = 1 + 0.11 * u;
        scaleY = 1 - 0.14 * u;
        scaleZ = scaleX;
        pelvisYRot = -dir * 0.52 * u;
        bodyXRot = -0.14 * u;
        headXRot = -0.26 * u;
        headYRot = dir * 0.18 * u;
        armRX = -2.75 * u;
        armRZ = -0.35 * u;
        armLX = -1.25 * u;
        armLZ = 0.4;
      } else if (p < 0.44) {
        const u = (p - 0.18) / 0.26;
        if (!state.takeoffRingFired) {
          state.takeoffRingFired = true;
          rig.fx.triggerRing(rig.accentHex, lx, 0, wideStage ? 2.6 : 1.9);
        }
        const jumpArc = 4 * u * (1 - u);
        rootY = jumpArc * ((wideStage ? 0.78 : 0.58) + skyBonus);
        const swing = smoothstep(0.32, 0.72, u);
        pelvisYRot = THREE.MathUtils.lerp(-dir * 0.52, dir * 0.62, swing);
        bodyXRot = THREE.MathUtils.lerp(-0.22, 0.24, swing);
        armRX = THREE.MathUtils.lerp(-2.82, -0.35, swing);
        armRZ = THREE.MathUtils.lerp(-0.35, -0.12, swing);
        if (rig.companion === "kiko") {
          armLZ = 1.65 + Math.sin(u * Math.PI * 8) * 0.55;
        } else {
          armLX = THREE.MathUtils.lerp(-1.15, 0.45, swing);
          armLZ = 0.68;
        }
        legLX = -0.48 * jumpArc;
        legRX = 0.42 * jumpArc;
        headYRot = dir * (0.25 + swing * 0.25);
        headXRot = THREE.MathUtils.lerp(-0.32, -0.1, swing);
        openSmile = true;
      } else if (p < 0.58) {
        // Soft athletic landing while turning head to watch shuttlecock soar across the screen!
        const u = (p - 0.44) / 0.14;
        const bounce = Math.exp(-u * 4.5) * Math.sin(u * Math.PI * 1.4);
        rootY = -0.12 * bounce;
        scaleX = 1 + 0.15 * Math.abs(bounce);
        scaleY = 1 - 0.16 * Math.abs(bounce);
        scaleZ = scaleX;
        pelvisYRot = THREE.MathUtils.lerp(dir * 0.62, dir * 0.36, u);
        armRX = THREE.MathUtils.lerp(-0.35, -0.85, u);
        armRZ = -0.32;
        armLZ = 0.6;
        headYRot = dir * 0.44;
        headXRot = -0.22 * (1 - u);
        openSmile = true;
      } else {
        // Mascot watches shuttlecock hit the ground & pumps fist in triumph!
        const u = (p - 0.58) / 0.42;
        const cheerPump = p > 0.66 ? Math.abs(Math.sin(((p - 0.66) / 0.34) * Math.PI * 2)) : 0;
        rootY = cheerPump * 0.18;
        pelvisYRot = THREE.MathUtils.lerp(dir * 0.36, dir * 0.14, u);
        headYRot = dir * THREE.MathUtils.lerp(0.46, 0.22, u);
        headXRot = THREE.MathUtils.lerp(0.14, 0.02, u);
        armRX = -2.25 - cheerPump * 0.25;
        armRZ = -0.45;
        armLZ = 1.95 * (0.55 + cheerPump * 0.45);
        openSmile = true;
      }

      // World-Space Shuttlecock Aerodynamic Flight + Ground Landing & Bounces!
      if (p < 0.31) {
        // Vertical toss up into the high strike zone
        const u = smoothstep(0, 0.31, p);
        const sx = THREE.MathUtils.lerp(lx - dir * 0.32, strikeX, u);
        const sy = THREE.MathUtils.lerp(-0.15, strikeY, Math.sin(u * Math.PI * 0.55));
        const sz = THREE.MathUtils.lerp(0.42, 0.50, u);
        rig.shuttlecock.position.set(sx, sy, sz);
        rig.shuttlecock.rotation.set(0.18, t * 4, -dir * 0.35 * u);
        showPropShadow = true;
        updatePropShadow(rig, sx, sy, sz, 0.56);
      } else if (p < 0.65) {
        // EXPLOSIVE SMASH FLIGHT ACROSS THE ENTIRE OPEN SCREEN!
        if (!state.burstFired) {
          state.burstFired = true;
          rig.fx.triggerBurst(strikeY, 0xfbbf24, wideStage ? 18 : 12, strikeX, 0.45, wideStage ? 1.85 : 1.0);
          rig.fx.triggerRing(0xf97316, lx, 0, wideStage ? 2.8 : 2.0);
        }
        const u = (p - 0.31) / 0.34;
        // Real shuttlecock drag curve: rockets off strings fast, decelerates sharply, drops nose-down!
        const xEase = 1 - Math.pow(1 - u, 1.85);
        const sx = THREE.MathUtils.lerp(strikeX, land1X, xEase);
        const sy = THREE.MathUtils.lerp(strikeY, floorY, u * u) + Math.sin(u * Math.PI) * peakBoost;
        const sz = THREE.MathUtils.lerp(0.50, 0.35, u);

        // Velocity tangent so cork nose ALWAYS leads the flight path cleanly!
        const dx = dir * (flightDist - 0.34) * 1.85 * Math.pow(Math.max(0.02, 1 - u), 0.85);
        const dy = 2 * (floorY - strikeY) * u + Math.cos(u * Math.PI) * Math.PI * peakBoost;
        const flightAngle = Math.atan2(dy, dx);
        rig.shuttlecock.position.set(sx, sy, sz);
        // Shuttlecock cork points along -Y in local space -> align -Y with velocity vector!
        rig.shuttlecock.rotation.set(0.12, 0, flightAngle + Math.PI / 2);

        state.trailAccum += safeDt;
        if (state.trailAccum >= 0.022) {
          state.trailAccum = 0;
          rig.fx.spawnTrailDot(sx, sy, sz, u < 0.45 ? 0xf97316 : 0x10b981, u < 0.45 ? 1.25 : 0.95);
        }

        showPropShadow = true;
        updatePropShadow(rig, sx, sy, sz, 0.72);
      } else if (p < 0.77) {
        // GROUND IMPACT #1 -> Crisp emerald/coral ground impact ring + spark puff + tumble bounce!
        if (!state.bounce1Fired) {
          state.bounce1Fired = true;
          rig.fx.triggerRing(0xf97316, land1X, 0.35, wideStage ? 2.0 : 1.15);
          rig.fx.triggerBurst(floorY + 0.08, 0x10b981, 10, land1X, 0.35, 0.92);
        }
        const u = (p - 0.65) / 0.12;
        const sx = land1X + dir * bounce1Dist * u;
        const sy = floorY + 4 * u * (1 - u) * (wideStage ? 0.46 : 0.24);
        const sz = 0.35;
        rig.shuttlecock.position.set(sx, sy, sz);
        rig.shuttlecock.rotation.set(0.25 * Math.sin(u * Math.PI), u * 3.2, -dir * (2.2 + u * 2.4));
        showPropShadow = true;
        updatePropShadow(rig, sx, sy, sz, 0.64);
      } else if (p < 0.86) {
        // GROUND IMPACT #2 -> Gentle 2nd hop!
        const hopStartX = land1X + dir * bounce1Dist;
        if (!state.bounce2Fired) {
          state.bounce2Fired = true;
          rig.fx.triggerRing(0x6ee7b7, hopStartX, 0.35, 0.95);
        }
        const u = (p - 0.77) / 0.09;
        const sx = hopStartX + dir * bounce2Dist * u;
        const sy = floorY + 4 * u * (1 - u) * (wideStage ? 0.16 : 0.09);
        const sz = 0.35;
        rig.shuttlecock.position.set(sx, sy, sz);
        rig.shuttlecock.rotation.set(0.18, 3.2 + u * 1.4, THREE.MathUtils.lerp(-dir * 4.6, -dir * 1.38, u));
        showPropShadow = true;
        updatePropShadow(rig, sx, sy, sz, 0.64);
      } else {
        // Settles & rests naturally on its skirt on the floor before fading out!
        const restX = land1X + dir * (bounce1Dist + bounce2Dist);
        const u = (p - 0.86) / 0.14;
        const skidX = restX + dir * 0.12 * smoothstep(0, 0.45, u);
        rig.shuttlecock.position.set(skidX, floorY - 0.01, 0.35);
        rig.shuttlecock.rotation.set(0.12, 4.6, -dir * 1.36 + Math.sin(u * Math.PI * 2) * 0.05 * (1 - u));
        showPropShadow = true;
        updatePropShadow(rig, skidX, floorY, 0.35, 0.62);
      }
    } else if (trick === "juggle") {
      // 3 Keepy-Uppies -> Rocket Long-Range Volley -> High Arc -> 3 Big Floor Bounces & Roll!
      wantSoccer = p < 0.97;
      orbitIntensity = 0.85;
      const floorY = -0.82;
      const totalDist = wideStage ? Math.min(11.6, availableSpan * 0.86) : 1.3;
      const kickStartX = lx + dir * 0.24;
      const land1X = kickStartX + dir * totalDist * 0.50;
      const land2X = land1X + dir * totalDist * 0.26;
      const land3X = land2X + dir * totalDist * 0.14;
      const endX = land3X + dir * totalDist * 0.10;

      if (p < 0.46) {
        const phase = (p / 0.46) * 3;
        const bounceIdx = Math.floor(phase);
        const b = phase - bounceIdx;
        const fromLeft = bounceIdx % 2 === 0;
        const xFrom = lx + (fromLeft ? -0.22 : 0.22);
        const xTo = lx + (fromLeft ? 0.22 : -0.22);
        const ballX = THREE.MathUtils.lerp(xFrom, xTo, b);
        const ballY = -0.68 + 4 * b * (1 - b) * 0.76;
        rig.soccerBall.position.set(ballX, ballY, 0.52);
        rig.soccerBall.rotation.x += safeDt * 9;
        rig.soccerBall.rotation.y += safeDt * 7;
        showPropShadow = true;
        updatePropShadow(rig, ballX, ballY, 0.52, 0.88);

        const kickPulse = Math.pow(Math.abs(Math.cos(b * Math.PI)), 3);
        legLX = fromLeft ? -0.92 * kickPulse : 0.18 * kickPulse;
        legRX = !fromLeft ? -0.92 * kickPulse : 0.18 * kickPulse;
        rootY = kickPulse * 0.12;
        armLZ = 0.88 + Math.sin(phase * Math.PI) * 0.22;
        armRZ = -0.88 + Math.sin(phase * Math.PI) * 0.22;
        bodyZRot = (fromLeft ? 0.11 : -0.11) * kickPulse;
        headXRot = THREE.MathUtils.lerp(0.24, -0.14, 4 * b * (1 - b));
        headYRot = (ballX - lx) * 0.75;
        openSmile = true;
        if (!state.takeoffRingFired && bounceIdx >= 1) {
          state.takeoffRingFired = true;
          rig.fx.triggerRing(rig.accentHex, lx, 0, wideStage ? 2.3 : 1.7);
        }
      } else {
        // Explosive Hop Volley Kick + Mascot tracks ball flight & cheers!
        const kickU = THREE.MathUtils.clamp((p - 0.46) / 0.14, 0, 1);
        if (!state.burstFired) {
          state.burstFired = true;
          rig.fx.triggerBurst(-0.18, rig.accentHex, wideStage ? 18 : 14, kickStartX, 0.45, wideStage ? 1.8 : 1.0);
          rig.fx.triggerRing(0xfbbf24, lx, 0, wideStage ? 2.8 : 2.0);
        }
        if (p < 0.60) {
          const hop = Math.sin(kickU * Math.PI);
          rootY = hop * 0.38;
          legRX = -1.32 * Math.sin(Math.min(1, kickU * 1.6) * Math.PI);
          legLX = 0.35 * hop;
          bodyXRot = -0.26 * hop;
          pelvisYRot = dir * 0.38 * hop;
          armLZ = 2.15 * hop + 0.35;
          armRZ = -2.15 * hop - 0.35;
        } else {
          const watchU = (p - 0.60) / 0.40;
          const cheerHop = Math.abs(Math.sin(watchU * Math.PI * 2)) * 0.16;
          rootY = cheerHop;
          pelvisYRot = dir * THREE.MathUtils.lerp(0.38, 0.15, watchU);
          headYRot = dir * THREE.MathUtils.lerp(0.45, 0.25, watchU);
          armLZ = 1.95;
          armRZ = -2.15;
          wantCompass = isSignature && rig.companion === "pino" && watchU > 0.2;
        }
        openSmile = true;

        // World-Space Soccer Ball Rocket Arc + 3 Realistic Floor Bounces & Roll!
        let bx = kickStartX;
        let by = floorY;
        const bz = 0.46;
        if (p < 0.72) {
          const u = (p - 0.46) / 0.26;
          bx = THREE.MathUtils.lerp(kickStartX, land1X, u);
          const arcH = wideStage ? Math.min(3.15, 1.45 + totalDist * 0.18) : 1.15;
          by = THREE.MathUtils.lerp(-0.56, floorY, u) + 4 * u * (1 - u) * arcH;
          rig.soccerBall.rotation.z -= dir * safeDt * 18;
          rig.soccerBall.rotation.x -= safeDt * 14;
          state.trailAccum += safeDt;
          if (state.trailAccum >= 0.024) {
            state.trailAccum = 0;
            rig.fx.spawnTrailDot(bx, by, bz, 0x34d399, 1.1);
          }
        } else if (p < 0.84) {
          if (!state.bounce1Fired) {
            state.bounce1Fired = true;
            rig.fx.triggerRing(0x34d399, land1X, bz, wideStage ? 1.85 : 1.1);
            rig.fx.triggerBurst(floorY + 0.05, 0xfbbf24, 9, land1X, bz, 0.9);
          }
          const u = (p - 0.72) / 0.12;
          bx = THREE.MathUtils.lerp(land1X, land2X, u);
          by = floorY + 4 * u * (1 - u) * (wideStage ? 1.18 : 0.48);
          rig.soccerBall.rotation.z -= dir * safeDt * 14;
        } else if (p < 0.92) {
          if (!state.bounce2Fired) {
            state.bounce2Fired = true;
            rig.fx.triggerRing(0xfbbf24, land2X, bz, 1.15);
          }
          const u = (p - 0.84) / 0.08;
          bx = THREE.MathUtils.lerp(land2X, land3X, u);
          by = floorY + 4 * u * (1 - u) * (wideStage ? 0.46 : 0.20);
          rig.soccerBall.rotation.z -= dir * safeDt * 11;
        } else {
          if (!state.bounce3Fired) {
            state.bounce3Fired = true;
            rig.fx.triggerRing(0x34d399, land3X, bz, 0.75);
          }
          const u = (p - 0.92) / 0.08;
          bx = THREE.MathUtils.lerp(land3X, endX, smoothstep(0, 1, u));
          by = floorY + 4 * u * (1 - u) * 0.14 * (1 - u);
          rig.soccerBall.rotation.z -= dir * safeDt * 8 * (1 - u * 0.6);
        }
        rig.soccerBall.position.set(bx, by, bz);
        showPropShadow = true;
        updatePropShadow(rig, bx, by, bz, 0.92);
      }
    } else if (trick === "dunk") {
      // Basketball Dribble -> High 360° Spin-Leap -> Thunderous Floor Slam -> 3 Wide Court Rebounds!
      wantBasketball = p < 0.97;
      orbitIntensity = 0.95;
      const floorY = -0.82;
      const totalDist = wideStage ? Math.min(10.2, availableSpan * 0.82) : 1.05;
      const slamX = lx + dir * Math.min(0.95, totalDist * 0.16);
      const land1X = slamX + dir * totalDist * 0.36;
      const land2X = land1X + dir * totalDist * 0.28;
      const endX = land2X + dir * totalDist * 0.20;

      if (p < 0.28) {
        const dribble = (p / 0.28) * 2;
        const d = dribble % 1;
        const bounce = 4 * d * (1 - d);
        const bx = lx + dir * 0.54;
        const by = floorY + bounce * 0.58;
        rig.basketball.position.set(bx, by, 0.36);
        rig.basketball.rotation.x += safeDt * 12;
        showPropShadow = true;
        updatePropShadow(rig, bx, by, 0.36, 0.95);

        armRX = -0.65 - bounce * 0.55;
        armRZ = -0.45;
        armLX = 0.25;
        armLZ = 0.55;
        rootY = bounce * 0.09;
        bodyXRot = 0.14;
        bodyZRot = -dir * 0.09;
        headYRot = dir * 0.26;
        headXRot = 0.15 - bounce * 0.18;
        legLX = 0.22 * (1 - bounce);
        legRX = -0.18 * (1 - bounce);
      } else if (p < 0.54) {
        const u = (p - 0.28) / 0.26;
        if (!state.takeoffRingFired) {
          state.takeoffRingFired = true;
          rig.fx.triggerRing(0xf97316, lx, 0, wideStage ? 2.7 : 2.0);
        }
        directPelvisSpin = true;
        pelvisYRot = dir * smoothstep(0, 1, u) * Math.PI * 2;
        const leap = 4 * u * (1 - u);
        rootY = leap * (wideStage ? 0.88 : 0.66);
        armRX = -0.25;
        armRZ = -2.72;
        armLZ = 1.45;
        legLX = -0.58 * leap;
        legRX = 0.42 * leap;

        const bx = lx + Math.cos(pelvisYRot) * 0.44;
        const by = rootY + 0.72 + leap * 0.18;
        const bz = Math.sin(pelvisYRot) * 0.44 + 0.18;
        rig.basketball.position.set(bx, by, bz);
        rig.basketball.rotation.y += safeDt * 24;
        rig.basketball.rotation.x += safeDt * 8;
        showPropShadow = true;
        updatePropShadow(rig, bx, by, bz, 0.92);
        openSmile = true;
      } else {
        // Slam down + Mascot lands & cheers while basketball bounces FAR across the court!
        const postU = (p - 0.54) / 0.46;
        const slam = smoothstep(0, 0.18, postU);
        armRX = THREE.MathUtils.lerp(-2.5, -0.45, slam);
        armRZ = THREE.MathUtils.lerp(-2.5, -0.35, slam);
        armLZ = 2.25 * (1 - postU * 0.35);
        const land = Math.exp(-postU * 5.2) * Math.sin(postU * Math.PI * 2);
        rootY = -0.14 * land;
        scaleX = 1 + 0.18 * Math.abs(land);
        scaleY = 1 - 0.20 * Math.abs(land);
        scaleZ = scaleX;
        headYRot = dir * THREE.MathUtils.lerp(0.25, 0.42, postU);
        openSmile = true;

        let bx = slamX;
        let by = floorY;
        const bz = 0.44;
        if (p < 0.62) {
          // Power slam straight down into the hardwood!
          const u = (p - 0.54) / 0.08;
          bx = THREE.MathUtils.lerp(lx + dir * 0.44, slamX, u);
          by = THREE.MathUtils.lerp(0.75, floorY, u * u);
          rig.basketball.rotation.z -= dir * safeDt * 20;
          state.trailAccum += safeDt;
          if (state.trailAccum >= 0.02) {
            state.trailAccum = 0;
            rig.fx.spawnTrailDot(bx, by, bz, 0xf97316, 1.25);
          }
        } else if (p < 0.77) {
          // HUGE SLAM IMPACT RING + Rebound Bounce #1 high across the floor!
          if (!state.burstFired) {
            state.burstFired = true;
            rig.fx.triggerRing(0xf97316, slamX, bz, wideStage ? 2.9 : 1.8);
            rig.fx.triggerBurst(floorY + 0.1, 0xfbbf24, wideStage ? 18 : 14, slamX, bz, wideStage ? 1.75 : 1.0);
          }
          const u = (p - 0.62) / 0.15;
          bx = THREE.MathUtils.lerp(slamX, land1X, u);
          by = floorY + 4 * u * (1 - u) * (wideStage ? 1.62 : 0.58);
          rig.basketball.rotation.z -= dir * safeDt * 18;
          state.trailAccum += safeDt;
          if (state.trailAccum >= 0.025) {
            state.trailAccum = 0;
            rig.fx.spawnTrailDot(bx, by, bz, 0xfb923c, 1.0);
          }
        } else if (p < 0.89) {
          // Rebound Bounce #2!
          if (!state.bounce1Fired) {
            state.bounce1Fired = true;
            rig.fx.triggerRing(0xfb923c, land1X, bz, 1.45);
          }
          const u = (p - 0.77) / 0.12;
          bx = THREE.MathUtils.lerp(land1X, land2X, u);
          by = floorY + 4 * u * (1 - u) * (wideStage ? 0.84 : 0.30);
          rig.basketball.rotation.z -= dir * safeDt * 14;
        } else {
          // Rebound Bounce #3 & Roll!
          if (!state.bounce2Fired) {
            state.bounce2Fired = true;
            rig.fx.triggerRing(0xfbbf24, land2X, bz, 0.95);
          }
          const u = (p - 0.89) / 0.11;
          bx = THREE.MathUtils.lerp(land2X, endX, u);
          by = floorY + 4 * u * (1 - u) * (wideStage ? 0.32 : 0.12);
          rig.basketball.rotation.z -= dir * safeDt * 10;
        }
        rig.basketball.position.set(bx, by, bz);
        showPropShadow = true;
        updatePropShadow(rig, bx, by, bz, 0.96);
      }
    } else if (trick === "whistle") {
      // Authentic Referee Whistle Blast: gleaming gold whistle directly in mouth/beak + wide sonic rings!
      wantWhistle = true;
      orbitIntensity = 0.72;

      const raise = p < 0.16 ? smoothstep(0, 0.16, p) : p > 0.84 ? 1 - smoothstep(0.84, 1.0, p) : 1;
      const blast1 = p >= 0.16 && p <= 0.44 ? Math.sin(((p - 0.16) / 0.28) * Math.PI) : 0;
      const blast2 = p >= 0.50 && p <= 0.82 ? Math.sin(((p - 0.50) / 0.32) * Math.PI) : 0;
      const blast = Math.max(blast1, blast2);
      whistleBlowIntensity = blast;

      if (!state.takeoffRingFired && p > 0.18) {
        state.takeoffRingFired = true;
        rig.fx.triggerRing(0xfbbf24, lx, 0, wideStage ? 3.1 : 2.1);
      }
      if (!state.landingRingFired && p > 0.52) {
        state.landingRingFired = true;
        rig.fx.triggerRing(rig.accentHex, lx, 0, wideStage ? 3.5 : 2.2);
      }
      if (!state.burstFired && p > 0.56) {
        state.burstFired = true;
        rig.fx.triggerBurst(0.36, 0xfbbf24, wideStage ? 16 : 12, lx, 0.15, wideStage ? 1.65 : 1.0);
      }

      const rattle = blast > 0.05 ? Math.sin(t * 72) * 0.065 * blast : 0;
      rig.whistle.position.set(
        rig.whistleMouthTarget.x - (1 - raise) * 0.22,
        rig.whistleMouthTarget.y - (1 - raise) * 0.24 + blast * 0.012,
        rig.whistleMouthTarget.z + (1 - raise) * 0.04
      );
      rig.whistle.rotation.set(
        -0.08 * blast + (1 - raise) * 0.35,
        (1 - raise) * 0.45,
        rattle
      );

      armLPos = rig.armLeftRest.clone().lerp(rig.armWhistleLeft, raise);
      armLX = -1.52 * raise;
      armLZ = -0.36 * raise + (1 - raise) * 0.22;
      armLY = 0.22 * raise;
      armRX = -0.32;
      armRZ = -2.35 + Math.sin(p * Math.PI * 6) * 0.38;

      scaleX = 1 + blast * 0.095;
      scaleZ = scaleX;
      scaleY = 1 - blast * 0.055;
      bodyXRot = -0.09 - blast * 0.07;
      headXRot = -0.10 - blast * 0.06;
      headYRot = Math.sin(p * Math.PI * 2) * 0.14;
      rootY = Math.abs(Math.sin(p * Math.PI * 3)) * 0.16 + blast * 0.08;
      openSmile = p > 0.85;
    } else if (trick === "scout") {
      // Detective Magnifying Glass held DIRECTLY in front of the right eye (real eye-magnify effect + wide radar rings!)
      wantGlass = true;
      wantMap = true;
      orbitIntensity = 0.55;

      const raise = p < 0.20 ? smoothstep(0, 0.20, p) : p > 0.84 ? 1 - smoothstep(0.84, 1.0, p) : 1;
      const scanU = THREE.MathUtils.clamp((p - 0.20) / 0.64, 0, 1);
      const sweep = Math.sin(scanU * Math.PI * 2.2);
      const inspectTilt = Math.cos(scanU * Math.PI * 2.2);
      eyeMagnify = raise;

      if (!state.takeoffRingFired && p > 0.22) {
        state.takeoffRingFired = true;
        rig.fx.triggerRing(0x10b981, lx, 0, wideStage ? 3.2 : 2.1);
      }
      if (!state.landingRingFired && p > 0.62) {
        state.landingRingFired = true;
        rig.fx.triggerRing(0xfbbf24, lx, 0, wideStage ? 3.6 : 2.2);
      }
      if (!state.burstFired && p > 0.65) {
        state.burstFired = true;
        rig.fx.triggerBurst(0.42, 0x38bdf8, wideStage ? 14 : 10, lx, 0.15, wideStage ? 1.5 : 1.0);
      }

      rig.magnifyingGlass.position.set(
        rig.scoutGlassTarget.x + (1 - raise) * 0.26 + sweep * 0.025 * raise,
        rig.scoutGlassTarget.y - (1 - raise) * 0.28 + inspectTilt * 0.015 * raise,
        rig.scoutGlassTarget.z - (1 - raise) * 0.10 + Math.sin(scanU * Math.PI) * 0.03
      );
      rig.magnifyingGlass.rotation.set(
        (1 - raise) * 0.4,
        -0.10 + sweep * 0.12 * raise,
        sweep * 0.09 * raise
      );

      armRPos = rig.armRightRest.clone().lerp(rig.armScoutRight, raise);
      armRX = -1.45 * raise;
      armRZ = 0.14 * raise - (1 - raise) * 0.22;
      armRY = -0.18 * raise;
      armLX = -1.05;
      armLZ = -0.14;
      armLY = 0.36;

      bodyXRot = 0.12 * raise;
      headYRot = sweep * 0.34 * raise;
      headXRot = -0.04 * raise + inspectTilt * 0.05 * raise;
      headZRot = -0.07 * raise - sweep * 0.08 * raise;
      rootY = Math.abs(Math.sin(p * Math.PI * 2)) * 0.08;
      openSmile = p > 0.64;
    } else if (trick === "twirl") {
      orbitIntensity = 0.88;
      directPelvisSpin = true;
      if (!state.takeoffRingFired && p > 0.12) {
        state.takeoffRingFired = true;
        rig.fx.triggerRing(rig.accentHex, lx, 0, wideStage ? 2.9 : 2.0);
      }
      if (!state.burstFired && p > 0.52) {
        state.burstFired = true;
        rig.fx.triggerBurst(0.32, 0xfbbf24, wideStage ? 16 : 10, lx, 0, wideStage ? 1.75 : 1.0);
      }
      const ease = smoothstep(0.08, 0.88, p);
      pelvisYRot = ease * Math.PI * 2;
      rootY = Math.sin(p * Math.PI) * (wideStage ? 0.52 : 0.34);
      bodyZRot = Math.sin(p * Math.PI * 2) * 0.14;
      armLZ = 1.95 * Math.sin(p * Math.PI);
      armRZ = -2.25 * Math.sin(p * Math.PI);
      legLX = Math.sin(p * Math.PI * 2) * 0.25;
      legRX = -legLX;
      openSmile = p > 0.2 && p < 0.88;
    } else if (trick === "cheer") {
      wantStar = true;
      openSmile = true;
      orbitIntensity = 1.0;
      if (!state.burstFired && p > 0.20) {
        state.burstFired = true;
        rig.fx.triggerBurst(0.42, 0xfbbf24, wideStage ? 22 : 14, lx, 0, wideStage ? 2.05 : 1.05);
        rig.fx.triggerRing(0xf97316, lx, 0, wideStage ? 3.2 : 2.1);
      }
      const hops = Math.abs(Math.sin(p * Math.PI * 2));
      rootY = hops * (wideStage ? 0.50 : 0.38);
      scaleX = 1 - hops * 0.06;
      scaleY = 1 + hops * 0.09;
      scaleZ = scaleX;
      armRZ = -2.55 - Math.sin(p * Math.PI * 4) * 0.22;
      armLZ = 2.45 + Math.sin(p * Math.PI * 4) * 0.22;
      bodyZRot = Math.sin(p * Math.PI * 4) * 0.16;
      legLX = Math.sin(p * Math.PI * 4) * 0.42;
      legRX = -legLX;
    } else if (trick === "wave") {
      openSmile = true;
      orbitIntensity = 0.45;
      rootY = Math.abs(Math.sin(p * Math.PI * 2)) * 0.16;
      armRZ = -2.35 + Math.sin(p * Math.PI * 6) * 0.45;
      armRX = -0.35;
      armLZ = 0.35;
      bodyZRot = -0.10;
      headZRot = 0.16;
      headYRot = Math.sin(p * Math.PI * 2) * 0.16;
    } else if (trick === "radar") {
      wantCompass = true;
      orbitIntensity = 0.48;
      if (!state.takeoffRingFired && p > 0.15) {
        state.takeoffRingFired = true;
        rig.fx.triggerRing(0x10b981, lx, 0, wideStage ? 3.0 : 2.0);
      }
      if (!state.landingRingFired && p > 0.55) {
        state.landingRingFired = true;
        rig.fx.triggerRing(0x10b981, lx, 0, wideStage ? 3.5 : 2.2);
      }
      armRPos = new THREE.Vector3(rig.armRightRest.x * 0.86, rig.armRightRest.y + 0.14, 0.18);
      armRX = -2.25;
      armRZ = 0.42;
      armLX = -1.05;
      armLZ = -0.15;
      armLY = 0.3;
      headYRot = Math.sin(p * Math.PI * 2.5) * 0.46;
      bodyXRot = 0.10;
      rootY = Math.abs(Math.sin(p * Math.PI * 2)) * 0.10;
    }

    if (p >= 1) {
      state.activeTrick = null;
      state.trickElapsed = 0;
      rig.tumblePivot.rotation.x = 0;
      rig.pelvis.rotation.y = 0;
    }
  }

  if (!showPropShadow) {
    rig.propShadow.visible = false;
  }

  // Smoothly apply transforms to articulated 3D bones
  rig.root.position.y = THREE.MathUtils.lerp(rig.root.position.y, rootY, blend);
  rig.root.scale.set(
    THREE.MathUtils.lerp(rig.root.scale.x, scaleX, blend),
    THREE.MathUtils.lerp(rig.root.scale.y, scaleY, blend),
    THREE.MathUtils.lerp(rig.root.scale.z, scaleZ, blend)
  );

  if (state.activeTrick === "somersault" || state.activeTrick === "backflip") {
    rig.tumblePivot.rotation.x = tumbleX;
    rig.tumblePivot.rotation.z = tumbleZ;
  } else {
    rig.tumblePivot.rotation.x = THREE.MathUtils.lerp(rig.tumblePivot.rotation.x, 0, blend);
    rig.tumblePivot.rotation.z = THREE.MathUtils.lerp(rig.tumblePivot.rotation.z, 0, blend);
  }

  if (directPelvisSpin) {
    rig.pelvis.rotation.y = pelvisYRot;
  } else {
    rig.pelvis.rotation.y = THREE.MathUtils.lerp(rig.pelvis.rotation.y, pelvisYRot, blend);
  }

  rig.body.rotation.z = THREE.MathUtils.lerp(rig.body.rotation.z, bodyZRot, blend);
  rig.body.rotation.x = THREE.MathUtils.lerp(rig.body.rotation.x, bodyXRot, blend);

  rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, headYRot, blend);
  rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, headXRot, blend);
  rig.head.rotation.z = THREE.MathUtils.lerp(rig.head.rotation.z, headZRot, blend);

  rig.armLeft.position.lerp(armLPos, blend);
  rig.armRight.position.lerp(armRPos, blend);
  rig.armLeft.rotation.set(
    THREE.MathUtils.lerp(rig.armLeft.rotation.x, armLX, blend),
    THREE.MathUtils.lerp(rig.armLeft.rotation.y, armLY, blend),
    THREE.MathUtils.lerp(rig.armLeft.rotation.z, armLZ, blend)
  );
  rig.armRight.rotation.set(
    THREE.MathUtils.lerp(rig.armRight.rotation.x, armRX, blend),
    THREE.MathUtils.lerp(rig.armRight.rotation.y, armRY, blend),
    THREE.MathUtils.lerp(rig.armRight.rotation.z, armRZ, blend)
  );

  rig.legLeft.rotation.x = THREE.MathUtils.lerp(rig.legLeft.rotation.x, legLX, blend);
  rig.legRight.rotation.x = THREE.MathUtils.lerp(rig.legRight.rotation.x, legRX, blend);
  rig.legLeft.rotation.z = THREE.MathUtils.lerp(rig.legLeft.rotation.z, legLZ, blend);
  rig.legRight.rotation.z = THREE.MathUtils.lerp(rig.legRight.rotation.z, legRZ, blend);

  // Natural blinking
  let blinkScale = 1;
  if (!options.reducedMotion && state.blinkTimer >= state.nextBlink) {
    const bt = state.blinkTimer - state.nextBlink;
    if (bt < 0.14) {
      blinkScale = 1 - Math.sin((bt / 0.14) * Math.PI) * 0.88;
    } else {
      state.blinkTimer = 0;
      state.nextBlink = 2.6 + Math.random() * 2.4;
    }
  }
  const baseEyeScaleX = rig.companion === "bibi" ? 1.08 : rig.companion === "kiko" ? 1.05 : 1.0;
  const baseEyeScaleY = rig.companion === "bibi" ? 1.08 : rig.companion === "kiko" ? 0.94 : 1.0;
  const rightEyeBoost = 1 + eyeMagnify * 0.42;
  const leftEyeSquint = 1 - eyeMagnify * 0.22;
  rig.eyeLeft.scale.x = THREE.MathUtils.lerp(rig.eyeLeft.scale.x, baseEyeScaleX, blend);
  rig.eyeLeft.scale.y = THREE.MathUtils.lerp(rig.eyeLeft.scale.y, baseEyeScaleY * blinkScale * leftEyeSquint, blend);
  rig.eyeRight.scale.x = THREE.MathUtils.lerp(rig.eyeRight.scale.x, baseEyeScaleX * rightEyeBoost, blend);
  rig.eyeRight.scale.y = THREE.MathUtils.lerp(rig.eyeRight.scale.y, baseEyeScaleY * blinkScale * rightEyeBoost, blend);

  // Expressive smile / Kiko chirping beak
  rig.smileClosed.visible = !openSmile && !wantWhistle;
  rig.smileOpen.visible = openSmile;
  if (rig.beakLower) {
    const beakOpen = wantWhistle
      ? 0.22 + whistleBlowIntensity * 0.08
      : openSmile
      ? 0.38 + Math.sin(t * 14) * 0.12
      : 0;
    rig.beakLower.rotation.x = THREE.MathUtils.lerp(rig.beakLower.rotation.x, beakOpen, blend);
  }

  // Smooth pop-in & animation for all 3D props
  const propBlend = Math.min(1, safeDt * 18);
  setPropScale(rig.starTrophy, wantStar ? 1 : 0.001, propBlend);
  if (rig.starTrophy.visible) rig.starTrophy.rotation.y = t * 2.8;

  setPropScale(rig.compass, wantCompass ? 1 : 0.001, propBlend);
  if (rig.compass.visible) rig.compassNeedle.rotation.z = Math.sin(t * 5.2) * 0.85;

  setPropScale(rig.pocketMap, wantMap ? 1 : 0.001, propBlend);
  setPropScale(rig.badmintonRacket, wantRacket ? 1 : 0.001, propBlend);
  setPropScale(rig.shuttlecock, wantShuttle ? 1.34 : 0.001, propBlend);
  setPropScale(rig.soccerBall, wantSoccer ? 1.18 : 0.001, propBlend);
  setPropScale(rig.basketball, wantBasketball ? 1.18 : 0.001, propBlend);
  setPropScale(rig.whistle, wantWhistle ? 1 : 0.001, propBlend);
  setPropScale(rig.magnifyingGlass, wantGlass ? 1 : 0.001, propBlend);

  // Animate 3D expanding sound-wave arcs shooting out of the whistle vent during blasts!
  rig.whistleWaves.visible = wantWhistle && whistleBlowIntensity > 0.06;
  if (rig.whistleWaves.visible) {
    rig.whistleWaves.children.forEach((child, idx) => {
      const mesh = child as THREE.Mesh;
      const phase = (t * 4.8 + idx * 0.33) % 1;
      const s = 0.65 + phase * 1.45;
      mesh.scale.setScalar(s);
      mesh.position.set(0, 0.03 + phase * 0.34, 0.04 + phase * 0.38);
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(phase * Math.PI) * whistleBlowIntensity * 0.92;
    });
  }

  // Dynamic ground contact shadow shrinks & softens as character leaps high in the air!
  const heightFactor = Math.max(0, rig.root.position.y);
  const shadowScale = Math.max(0.42, 1 - heightFactor * 0.45);
  rig.shadow.position.y = -1.05 - rig.root.position.y;
  rig.shadow.scale.set(shadowScale, shadowScale, 1);
  (rig.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.2, 0.92 - heightFactor * 0.58);

  // 3D VFX update (centered cleanly on the mascot's live worldX!)
  rig.fx.setFlipArc(flipArcOpacity, flipArcAngle, rig.root.position.x);
  if (!options.reducedMotion) {
    rig.fx.update(safeDt, t, orbitIntensity, rig.root.position.x);
  }
}
