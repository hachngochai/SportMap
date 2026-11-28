import * as THREE from "three";
import type { MascotCompanion } from "../mascot-companion";
import {
  clayMaterial,
  createPocketMapTexture,
  createSoftShadowTexture,
  glossyEyeMaterial,
  goldMaterial,
} from "./materials";
import { createMascotVfx, type MascotVfx } from "./vfx";

export interface MascotRig {
  companion: MascotCompanion;
  accentHex: number;
  stage: THREE.Group;
  root: THREE.Group;
  tumblePivot: THREE.Group;
  pelvis: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  eyeLeft: THREE.Group;
  eyeRight: THREE.Group;
  smileClosed: THREE.Object3D;
  smileOpen: THREE.Object3D;
  beakLower?: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  armLeftRest: THREE.Vector3;
  armRightRest: THREE.Vector3;
  armPeekLeft: THREE.Vector3;
  armPeekRight: THREE.Vector3;
  scoutGlassTarget: THREE.Vector3;
  whistleMouthTarget: THREE.Vector3;
  armScoutRight: THREE.Vector3;
  armWhistleLeft: THREE.Vector3;
  legLeft: THREE.Group;
  legRight: THREE.Group;
  shadow: THREE.Mesh;
  propShadow: THREE.Mesh;
  starTrophy: THREE.Group;
  compass: THREE.Group;
  compassNeedle: THREE.Mesh;
  pocketMap: THREE.Group;
  badmintonRacket: THREE.Group;
  shuttlecock: THREE.Group;
  soccerBall: THREE.Group;
  basketball: THREE.Group;
  whistle: THREE.Group;
  whistleWaves: THREE.Group;
  magnifyingGlass: THREE.Group;
  fx: MascotVfx;
}

function buildEye(): THREE.Group {
  const g = new THREE.Group();
  const eyeMat = glossyEyeMaterial();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), eyeMat);
  ball.scale.set(0.068, 0.098, 0.048);
  g.add(ball);

  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bigHighlight = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), shineMat);
  bigHighlight.position.set(0.02, 0.036, 0.038);
  g.add(bigHighlight);

  const smallHighlight = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), shineMat);
  smallHighlight.position.set(-0.022, -0.028, 0.038);
  g.add(smallHighlight);

  return g;
}

function buildBlush(): THREE.Mesh {
  const mat = clayMaterial(0xf58468, { roughness: 0.72, clearcoat: 0 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), mat);
  mesh.scale.set(0.072, 0.042, 0.022);
  return mesh;
}

function buildSneaker(laceHex: number, soleAccentHex?: number): THREE.Group {
  const shoe = new THREE.Group();
  const whiteMat = clayMaterial(0xf8fafc, { roughness: 0.36, clearcoat: 0.22 });
  const soleMat = clayMaterial(soleAccentHex ?? 0xd7e3df, { roughness: 0.55, clearcoat: 0.08 });
  const laceMat = clayMaterial(laceHex, { roughness: 0.42, clearcoat: 0.14 });

  // Sole base
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.14, 8, 16), soleMat);
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(1.06, 1.0, 0.48);
  sole.position.set(0, -0.175, 0.06);
  shoe.add(sole);

  // Upper rounded body
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.12, 10, 16), whiteMat);
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(1.0, 1.02, 0.72);
  upper.position.set(0, -0.125, 0.065);
  shoe.add(upper);

  // Raised heel ankle collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.105, 0.095, 16), whiteMat);
  collar.position.set(0, -0.075, -0.01);
  shoe.add(collar);

  // 3 sculpted 3D laces across the vamp
  for (let i = 0; i < 3; i += 1) {
    const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.075, 6, 10), laceMat);
    lace.rotation.z = Math.PI / 2;
    lace.position.set(0, -0.062 - i * 0.016, 0.078 + i * 0.036);
    shoe.add(lace);
  }

  return shoe;
}

function buildArmWithMitten(sleeveHex: number, side: -1 | 1, options?: { wristbandHex?: number; cuffHex?: number }): THREE.Group {
  const pivot = new THREE.Group();
  const sleeveMat = clayMaterial(sleeveHex);
  const mittenMat = clayMaterial(0xfff1db, { roughness: 0.4 });

  // Upper arm capsule hanging smoothly downward from shoulder pivot
  const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.25, 10, 16), sleeveMat);
  limb.position.set(side * 0.03, -0.17, 0);
  limb.rotation.z = side * 0.14;
  pivot.add(limb);

  if (options?.wristbandHex !== undefined) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.034, 12, 20),
      clayMaterial(options.wristbandHex, { roughness: 0.45 })
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(side * 0.05, -0.30, 0);
    pivot.add(band);
  } else if (options?.cuffHex !== undefined) {
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.028, 10, 18),
      clayMaterial(options.cuffHex, { roughness: 0.45 })
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.05, -0.30, 0);
    pivot.add(cuff);
  }

  // Plump cream mitten
  const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 16), mittenMat);
  mitten.scale.set(0.96, 1.06, 0.88);
  mitten.position.set(side * 0.055, -0.38, 0.015);
  pivot.add(mitten);

  // Cute thumb nub facing inward
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mittenMat);
  thumb.position.set(side * -0.035, -0.35, 0.065);
  pivot.add(thumb);

  return pivot;
}

function buildStarTrophy(): THREE.Group {
  const g = new THREE.Group();
  const mat = goldMaterial();

  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 0.24 : 0.105;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  starGeo.center();
  const star = new THREE.Mesh(starGeo, mat);
  star.position.y = 0.22;
  g.add(star);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 0.14, 14), mat);
  stem.position.y = 0.02;
  g.add(stem);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.055, 16), mat);
  base.position.y = -0.055;
  g.add(base);

  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

function buildCompass(): { compass: THREE.Group; needle: THREE.Mesh } {
  const g = new THREE.Group();
  const caseMat = clayMaterial(0xf97316, { roughness: 0.28, clearcoat: 0.4 });
  const faceMat = clayMaterial(0xfffbeb, { roughness: 0.22, clearcoat: 0.5 });
  const needleMat = new THREE.MeshBasicMaterial({ color: 0xea580c });

  const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.065, 24), caseMat);
  casing.rotation.x = Math.PI / 2;
  g.add(casing);

  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.072, 24), faceMat);
  dial.rotation.x = Math.PI / 2;
  g.add(dial);

  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 6), needleMat);
  needle.position.z = 0.045;
  g.add(needle);

  g.scale.setScalar(0.001);
  g.visible = false;
  return { compass: g, needle };
}

function buildPocketMap(): THREE.Group {
  const g = new THREE.Group();
  const tex = createPocketMapTexture();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, side: THREE.DoubleSide });

  // 3-panel zig-zag folded pocket map!
  const panelGeo = new THREE.BoxGeometry(0.16, 0.30, 0.018);
  const leftPanel = new THREE.Mesh(panelGeo, mat);
  leftPanel.position.set(-0.145, 0, 0.02);
  leftPanel.rotation.y = 0.28;
  g.add(leftPanel);

  const midPanel = new THREE.Mesh(panelGeo, mat);
  midPanel.position.set(0, 0, -0.015);
  midPanel.rotation.y = -0.24;
  g.add(midPanel);

  const rightPanel = new THREE.Mesh(panelGeo, mat);
  rightPanel.position.set(0.145, 0, 0.02);
  rightPanel.rotation.y = 0.28;
  g.add(rightPanel);

  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

function buildBadmintonRacket(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const gripMat = clayMaterial(0x1e293b, { roughness: 0.65 });
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.45 });
  const rimMat = clayMaterial(accentHex, { roughness: 0.3, clearcoat: 0.35 });
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.78 });

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.20, 12), gripMat);
  grip.position.y = 0.08;
  g.add(grip);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.32, 10), shaftMat);
  shaft.position.y = 0.33;
  g.add(shaft);

  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.024, 10, 28), rimMat);
  hoop.scale.set(0.84, 1.12, 1.0);
  hoop.position.y = 0.70;
  g.add(hoop);

  // Subtle sculpted 3D strings across the racket face
  for (const offset of [-0.08, 0, 0.08]) {
    const vStr = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.42, 6), stringMat);
    vStr.position.set(offset, 0.70, 0);
    g.add(vStr);
  }
  for (const offset of [-0.11, 0, 0.11]) {
    const hStr = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.32, 6), stringMat);
    hStr.rotation.z = Math.PI / 2;
    hStr.position.set(0, 0.70 + offset, 0);
    g.add(hStr);
  }

  // Orient racket cleanly out of the downward-hanging mitten (+Z forward-up)
  g.rotation.x = Math.PI * 0.48;
  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

function buildShuttlecock(): THREE.Group {
  const g = new THREE.Group();
  const corkMat = clayMaterial(0xfef3c7, { roughness: 0.30 });
  const bandMat = clayMaterial(0xea580c, { roughness: 0.32 });
  const featherMat = clayMaterial(0xf8fafc, { roughness: 0.36, clearcoat: 0.16 });
  const ribMat = clayMaterial(0x0f766e, { roughness: 0.40 });
  const rimMat = clayMaterial(0x10b981, { roughness: 0.34 });

  // Vivid cream cork tip + bold coral-orange collar band
  const cork = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), corkMat);
  cork.position.y = -0.06;
  g.add(cork);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.036, 16), bandMat);
  band.position.y = -0.022;
  g.add(band);

  // Crisp feathered cone skirt with high-contrast teal quills & emerald rim so it POPS on white pages!
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.138, 0.22, 16, 1, true), featherMat);
  skirt.rotation.x = Math.PI;
  skirt.position.y = 0.095;
  g.add(skirt);

  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.006, 0.22, 6), ribMat);
    rib.position.set(Math.cos(angle) * 0.094, 0.092, Math.sin(angle) * 0.094);
    rib.rotation.z = -Math.cos(angle) * 0.34;
    rib.rotation.x = Math.sin(angle) * 0.34;
    g.add(rib);
  }

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.016, 8, 20), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.20;
  g.add(rim);

  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

function buildSoccerBall(): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = clayMaterial(0xf8fafc, { roughness: 0.34, clearcoat: 0.25 });
  const patchMat = clayMaterial(0x1e293b, { roughness: 0.42, clearcoat: 0.15 });

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 18), whiteMat);
  g.add(ball);

  // Classic icosahedral dark pentagon patches cleanly seated on the sphere
  const phi = (1 + Math.sqrt(5)) / 2;
  const dirs = [
    [0, 1, phi], [0, -1, phi], [0, 1, -phi], [0, -1, -phi],
    [1, phi, 0], [-1, phi, 0], [1, -phi, 0], [-1, -phi, 0],
    [phi, 0, 1], [-phi, 0, 1], [phi, 0, -1], [-phi, 0, -1],
  ];
  const patchGeo = new THREE.CylinderGeometry(0.058, 0.062, 0.016, 5);
  const up = new THREE.Vector3(0, 1, 0);
  for (const [x, y, z] of dirs) {
    const n = new THREE.Vector3(x, y, z).normalize();
    const patch = new THREE.Mesh(patchGeo, patchMat);
    patch.position.copy(n).multiplyScalar(0.191);
    patch.quaternion.setFromUnitVectors(up, n);
    g.add(patch);
  }

  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

function buildBasketball(): THREE.Group {
  const g = new THREE.Group();
  const ballMat = clayMaterial(0xea580c, { roughness: 0.44, clearcoat: 0.18 });
  const seamMat = clayMaterial(0x27150a, { roughness: 0.6 });

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 18), ballMat);
  g.add(ball);

  const ringGeo = new THREE.TorusGeometry(0.208, 0.012, 8, 28);
  const r1 = new THREE.Mesh(ringGeo, seamMat);
  g.add(r1);
  const r2 = new THREE.Mesh(ringGeo, seamMat);
  r2.rotation.y = Math.PI / 2;
  g.add(r2);
  const r3 = new THREE.Mesh(ringGeo, seamMat);
  r3.rotation.x = Math.PI / 2;
  g.add(r3);

  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

function buildWhistle(accentHex: number): { whistle: THREE.Group; whistleWaves: THREE.Group } {
  // Local origin (0, 0, 0) is the mouthpiece tip that seats directly into the mascot's mouth/beak!
  const g = new THREE.Group();
  const metalMat = goldMaterial();
  const accentMat = clayMaterial(accentHex, { roughness: 0.28, clearcoat: 0.35 });
  const ventMat = clayMaterial(0x1e293b, { roughness: 0.7 });

  // Mouthpiece entering the lips (+Z extends outward from mouth)
  const mouthpiece = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.056, 0.145), metalMat);
  mouthpiece.position.set(0, 0, 0.06);
  g.add(mouthpiece);

  // Dark acoustic fipple vent slit on top of mouthpiece
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.044), ventMat);
  vent.position.set(0, 0.031, 0.112);
  g.add(vent);

  // Gleaming round pea-chamber drum projecting cleanly forward from the mouth
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.115, 22), metalMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(0, -0.038, 0.18);
  g.add(drum);

  // Colored sport emblem side caps on both flanks of the drum
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.123, 18), accentMat);
  cap.rotation.z = Math.PI / 2;
  cap.position.set(0, -0.038, 0.18);
  g.add(cap);

  // Front lanyard eyelet ring + sporty dangling cord loop
  const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 16), metalMat);
  eyelet.rotation.y = Math.PI / 2;
  eyelet.position.set(0, -0.042, 0.295);
  g.add(eyelet);

  const lanyard = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.013, 8, 20), accentMat);
  lanyard.rotation.x = 0.45;
  lanyard.position.set(0, -0.115, 0.31);
  g.add(lanyard);

  // 3D Animated Sound-Wave Arcs shooting out from the whistle vent during blasts!
  const whistleWaves = new THREE.Group();
  whistleWaves.position.set(0, 0.065, 0.185);
  const waveColors = [0xfbbf24, accentHex, 0x38bdf8];
  for (let i = 0; i < 3; i += 1) {
    const waveMat = new THREE.MeshBasicMaterial({
      color: waveColors[i],
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.11 + i * 0.075, 0.016, 8, 22, Math.PI * 0.72),
      waveMat
    );
    arc.rotation.z = Math.PI * 0.14;
    arc.position.set(0, 0.03 + i * 0.05, 0.05 + i * 0.07);
    whistleWaves.add(arc);
  }
  whistleWaves.visible = false;
  g.add(whistleWaves);

  g.scale.setScalar(0.001);
  g.visible = false;
  return { whistle: g, whistleWaves };
}

function buildMagnifyingGlass(accentHex: number): THREE.Group {
  // Local origin (0, 0, 0) is the EXACT CENTER of the oversized crystal lens facing +Z toward viewer!
  const g = new THREE.Group();
  const bezelMat = clayMaterial(accentHex, { roughness: 0.28, clearcoat: 0.38 });
  const gripMat = clayMaterial(0x1e293b, { roughness: 0.52, clearcoat: 0.18 });
  const goldMat = goldMaterial();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.04,
    clearcoat: 1,
    transparent: true,
    opacity: 0.38,
  });

  // Chunky oversized outer bezel so the glass reads boldly even at compact floating size
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.038, 14, 34), bezelMat);
  g.add(bezel);

  // Inner gleaming gold trim ring framing the lens
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.208, 0.015, 10, 28), goldMat);
  innerRim.position.z = 0.014;
  g.add(innerRim);

  // Convex crystal magnifying lens (semi-transparent so the magnified eye shines clearly behind!)
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.212, 24, 18), glassMat);
  lens.scale.set(1.0, 1.0, 0.24);
  g.add(lens);

  // Crisp glossy specular reflection crescent across upper-left of the glass
  const glintMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const glint = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.014, 8, 16, Math.PI * 0.44), glintMat);
  glint.rotation.z = Math.PI * 0.56;
  glint.position.z = 0.048;
  g.add(glint);

  // Handle angled cleanly down-right (-33 deg) right into the mascot's right hand!
  const handleGroup = new THREE.Group();
  handleGroup.rotation.z = 0.56;

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.042, 0.065, 14), goldMat);
  collar.position.y = -0.265;
  handleGroup.add(collar);

  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.23, 10, 14), gripMat);
  handle.position.y = -0.43;
  handleGroup.add(handle);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), goldMat);
  pommel.position.y = -0.575;
  handleGroup.add(pommel);

  g.add(handleGroup);

  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

function buildMouthPair(yPos: number, zPos: number): { closed: THREE.Group; open: THREE.Group } {
  const closed = new THREE.Group();
  const smileMat = clayMaterial(0x3a2016, { roughness: 0.25 });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 10, 18, Math.PI * 0.78), smileMat);
  arc.rotation.z = Math.PI * 1.11;
  arc.position.set(0, yPos + 0.035, zPos);
  closed.add(arc);

  const open = new THREE.Group();
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), smileMat);
  cavity.scale.set(1.18, 1.05, 0.42);
  cavity.position.set(0, yPos + 0.03, zPos - 0.008);
  open.add(cavity);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), clayMaterial(0xfb7c5c, { roughness: 0.35 }));
  tongue.scale.set(1.0, 0.62, 0.4);
  tongue.position.set(0, yPos - 0.022, zPos + 0.015);
  open.add(tongue);
  open.visible = false;

  return { closed, open };
}

function attachSharedParts(
  companion: MascotCompanion,
  accentHex: number,
  legHex: number,
  laceHex: number,
  soleAccentHex: number | undefined,
  hipY: number,
  hipX = 0.19
) {
  const stage = new THREE.Group();
  const root = new THREE.Group();
  stage.add(root);

  // World-space stage layer pinned to true floor (y = -1.05) so flying balls, shuttlecocks & landing rings
  // NEVER jump or squash when the mascot jumps or lands!
  const worldGroup = new THREE.Group();
  stage.add(worldGroup);

  // Dynamic ground contact shadow under the mascot
  const shadowTex = createSoftShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.42, 1.42);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.05;
  root.add(shadow);

  // Dedicated ground contact shadow for flying shuttlecock / soccer ball / basketball!
  const propShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const propShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), propShadowMat);
  propShadow.rotation.x = -Math.PI / 2;
  propShadow.position.y = -1.045;
  propShadow.visible = false;
  worldGroup.add(propShadow);

  // Center-of-mass pivot so true 3D tucked somersaults rotate smoothly around body center!
  const tumblePivot = new THREE.Group();
  tumblePivot.position.y = -0.16;
  root.add(tumblePivot);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.16;
  tumblePivot.add(pelvis);

  const body = new THREE.Group();
  pelvis.add(body);

  // Pivot upper body/head rotation RIGHT AT THE HIPS (hipY) so torso/legs NEVER separate when tilting!
  const head = new THREE.Group();
  head.position.y = hipY;
  body.add(head);

  const upperBody = new THREE.Group();
  upperBody.position.y = -hipY;
  head.add(upperBody);

  // Articulated legs + rounded hip socket joint + chunky sneakers cleanly embedded into body
  const legMat = clayMaterial(legHex);
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * hipX, hipY, 0);

    // Smooth ball joint inside lower torso so kicking/walking/tucking NEVER reveals a gap!
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), legMat);
    hip.add(socket);

    const legLen = Math.max(0.18, Math.abs(-0.85 - hipY));
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, legLen * 0.78, 8, 14), legMat);
    shin.position.set(0, -legLen * 0.44, 0);
    hip.add(shin);

    const sneaker = buildSneaker(laceHex, soleAccentHex);
    sneaker.position.set(0, -legLen - 0.01, 0);
    hip.add(sneaker);
    pelvis.add(hip);
    return hip;
  };
  const legLeft = makeLeg(-1);
  const legRight = makeLeg(1);

  const starTrophy = buildStarTrophy();
  const { compass, needle: compassNeedle } = buildCompass();
  const pocketMap = buildPocketMap();
  const badmintonRacket = buildBadmintonRacket(accentHex);
  const shuttlecock = buildShuttlecock();
  const soccerBall = buildSoccerBall();
  const basketball = buildBasketball();
  const { whistle, whistleWaves } = buildWhistle(accentHex);
  const magnifyingGlass = buildMagnifyingGlass(accentHex);
  worldGroup.add(shuttlecock);
  worldGroup.add(soccerBall);
  worldGroup.add(basketball);
  // Mount whistle & magnifying glass on upperBody so they align pixel-accurately to mouth/eye!
  upperBody.add(whistle);
  upperBody.add(magnifyingGlass);
  const fx = createMascotVfx();
  worldGroup.add(fx.group);

  return {
    companion,
    accentHex,
    stage,
    root,
    tumblePivot,
    pelvis,
    body,
    head,
    upperBody,
    legLeft,
    legRight,
    shadow,
    propShadow,
    starTrophy,
    compass,
    compassNeedle,
    pocketMap,
    badmintonRacket,
    shuttlecock,
    soccerBall,
    basketball,
    whistle,
    whistleWaves,
    magnifyingGlass,
    fx,
  };
}

function buildPino(): MascotRig {
  // Embed hips solidly inside Pino's sturdy emerald lower teardrop (hipY=-0.50, hipX=0.175)
  const base = attachSharedParts("pino", 0x10b981, 0x0f9a72, 0xf97316, undefined, -0.50, 0.175);
  const emeraldMat = clayMaterial(0x14b884, { roughness: 0.38, clearcoat: 0.20 });
  const faceMat = clayMaterial(0xfffbf4, {
    roughness: 0.34,
    clearcoat: 0.12,
    emissive: 0xfff8ec,
    emissiveIntensity: 0.09,
  });

  // Sculpted smooth teardrop map-pin shell attached to upperBody (pivots from hips -> zero leg gap!)
  const splinePts = [
    new THREE.Vector2(0.001, -0.72),
    new THREE.Vector2(0.18, -0.66),
    new THREE.Vector2(0.32, -0.48),
    new THREE.Vector2(0.47, -0.22),
    new THREE.Vector2(0.59, 0.04),
    new THREE.Vector2(0.64, 0.24),
    new THREE.Vector2(0.59, 0.46),
    new THREE.Vector2(0.42, 0.64),
    new THREE.Vector2(0.18, 0.73),
    new THREE.Vector2(0.001, 0.75),
  ];
  const curve = new THREE.SplineCurve(splinePts);
  const pinGeo = new THREE.LatheGeometry(curve.getPoints(36), 44);
  const pinBody = new THREE.Mesh(pinGeo, emeraldMat);
  pinBody.scale.set(1.0, 1.0, 0.84);
  base.upperBody.add(pinBody);

  // Clean bright porcelain-white face positioned clearly proud of the green teardrop front (zero green bleed!)
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.455, 36, 28), faceMat);
  face.scale.set(1.0, 0.94, 0.54);
  face.position.set(0, 0.22, 0.385);
  base.upperBody.add(face);

  // Soft sculpted emerald hood rim cradling the outer perimeter of the white face cleanly
  const hoodRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.455, 0.068, 16, 40),
    clayMaterial(0x11a677, { roughness: 0.40, clearcoat: 0.16 })
  );
  hoodRim.scale.set(1.0, 0.94, 0.72);
  hoodRim.position.set(0, 0.22, 0.395);
  base.upperBody.add(hoodRim);

  // Glossy espresso eyes + rosy cheeks + smile cleanly seated on the front of the white face
  const eyeLeft = buildEye();
  eyeLeft.position.set(-0.155, 0.255, 0.618);
  base.upperBody.add(eyeLeft);

  const eyeRight = buildEye();
  eyeRight.position.set(0.155, 0.255, 0.618);
  base.upperBody.add(eyeRight);

  const blushL = buildBlush();
  blushL.position.set(-0.265, 0.145, 0.562);
  blushL.rotation.y = -0.36;
  base.upperBody.add(blushL);

  const blushR = buildBlush();
  blushR.position.set(0.265, 0.145, 0.562);
  blushR.rotation.y = 0.36;
  base.upperBody.add(blushR);

  const { closed: smileClosed, open: smileOpen } = buildMouthPair(0.105, 0.625);
  base.upperBody.add(smileClosed);
  base.upperBody.add(smileOpen);

  // Articulated emerald arms (right wrist wears Pino's signature solar-orange wristband!)
  const armLeft = buildArmWithMitten(0x12a878, -1);
  const armLeftRest = new THREE.Vector3(-0.50, -0.08, 0.05);
  armLeft.position.copy(armLeftRest);
  base.upperBody.add(armLeft);

  const armRight = buildArmWithMitten(0x12a878, 1, { wristbandHex: 0xf97316 });
  const armRightRest = new THREE.Vector3(0.50, -0.08, 0.05);
  armRight.position.copy(armRightRest);
  base.upperBody.add(armRight);

  // Attach props to mittens
  base.starTrophy.position.set(0.06, -0.46, 0.06);
  armRight.add(base.starTrophy);

  base.badmintonRacket.position.set(0.05, -0.40, 0.08);
  armRight.add(base.badmintonRacket);

  base.compass.position.set(-0.07, -0.42, 0.12);
  armLeft.add(base.compass);

  base.pocketMap.position.set(-0.06, -0.40, 0.16);
  armLeft.add(base.pocketMap);

  return {
    ...base,
    eyeLeft,
    eyeRight,
    smileClosed,
    smileOpen,
    armLeft,
    armRight,
    armLeftRest,
    armRightRest,
    armPeekLeft: new THREE.Vector3(-0.34, 0.04, 0.44),
    armPeekRight: new THREE.Vector3(0.34, 0.04, 0.44),
    scoutGlassTarget: new THREE.Vector3(0.145, 0.255, 0.775),
    whistleMouthTarget: new THREE.Vector3(0, 0.122, 0.618),
    armScoutRight: new THREE.Vector3(0.45, -0.04, 0.38),
    armWhistleLeft: new THREE.Vector3(-0.38, 0.08, 0.42),
  };
}

function buildBibi(): MascotRig {
  const base = attachSharedParts("bibi", 0xf97316, 0xe86110, 0x10b981, 0x10b981, -0.46, 0.19);
  const orangeMat = clayMaterial(0xf97316, { roughness: 0.38, clearcoat: 0.22 });
  const seamMat = clayMaterial(0xfef3db, { roughness: 0.5 });
  const bandMat = clayMaterial(0x12a478, { roughness: 0.68, clearcoat: 0.05 });

  // Plump tangerine sports orb body
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.62, 40, 32), orangeMat);
  sphere.scale.set(1.02, 0.96, 0.96);
  sphere.position.y = 0.04;
  base.upperBody.add(sphere);

  // Sculpted curved tennis/sports ball cream seam tubes on left & right sides
  for (const side of [-1, 1] as const) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i += 1) {
      const a = -Math.PI * 0.44 + (i / 24) * Math.PI * 0.88;
      const x = side * (0.43 + Math.cos(a) * 0.16);
      const y = 0.04 + Math.sin(a) * 0.56;
      const z = Math.cos(a) * 0.44 - 0.02;
      const v = new THREE.Vector3(x, y - 0.04, z).normalize().multiplyScalar(0.618);
      pts.push(new THREE.Vector3(v.x * 1.02, v.y * 0.96 + 0.04, v.z * 0.96));
    }
    const seamCurve = new THREE.CatmullRomCurve3(pts);
    const seam = new THREE.Mesh(new THREE.TubeGeometry(seamCurve, 28, 0.024, 10, false), seamMat);
    base.upperBody.add(seam);
  }

  // Lush emerald terry headband wrapping across forehead + white emblem dot
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.086, 16, 40), bandMat);
  headband.rotation.x = Math.PI / 2 + 0.08;
  headband.position.set(0, 0.345, 0.01);
  headband.scale.set(1.02, 0.98, 1.35);
  base.upperBody.add(headband);

  const emblem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.072, 0.032, 20),
    clayMaterial(0xffffff, { roughness: 0.35 })
  );
  emblem.rotation.x = Math.PI / 2 - 0.16;
  emblem.position.set(0, 0.365, 0.585);
  base.upperBody.add(emblem);

  // Expressive eyes, cheeks, mouth right on the orb face
  const eyeLeft = buildEye();
  eyeLeft.scale.setScalar(1.08);
  eyeLeft.position.set(-0.175, 0.075, 0.592);
  base.upperBody.add(eyeLeft);

  const eyeRight = buildEye();
  eyeRight.scale.setScalar(1.08);
  eyeRight.position.set(0.175, 0.075, 0.592);
  base.upperBody.add(eyeRight);

  const blushL = buildBlush();
  blushL.position.set(-0.295, -0.025, 0.532);
  blushL.rotation.y = -0.45;
  base.upperBody.add(blushL);

  const blushR = buildBlush();
  blushR.position.set(0.295, -0.025, 0.532);
  blushR.rotation.y = 0.45;
  base.upperBody.add(blushR);

  const { closed: smileClosed, open: smileOpen } = buildMouthPair(-0.075, 0.60);
  base.upperBody.add(smileClosed);
  base.upperBody.add(smileOpen);

  // Keep Bibi's arms cleanly in upperBody so nothing ever shears during cursor look-at!
  const armLeft = buildArmWithMitten(0xf36c14, -1, { cuffHex: 0xfff1db });
  const armLeftRest = new THREE.Vector3(-0.60, -0.03, 0.03);
  armLeft.position.copy(armLeftRest);
  base.upperBody.add(armLeft);

  const armRight = buildArmWithMitten(0xf36c14, 1, { cuffHex: 0xfff1db });
  const armRightRest = new THREE.Vector3(0.60, -0.03, 0.03);
  armRight.position.copy(armRightRest);
  base.upperBody.add(armRight);

  base.starTrophy.position.set(0.06, -0.46, 0.06);
  armRight.add(base.starTrophy);

  base.badmintonRacket.position.set(0.05, -0.40, 0.08);
  armRight.add(base.badmintonRacket);

  base.compass.position.set(-0.07, -0.42, 0.12);
  armLeft.add(base.compass);

  base.pocketMap.position.set(-0.06, -0.40, 0.16);
  armLeft.add(base.pocketMap);

  return {
    ...base,
    eyeLeft,
    eyeRight,
    smileClosed,
    smileOpen,
    armLeft,
    armRight,
    armLeftRest,
    armRightRest,
    armPeekLeft: new THREE.Vector3(-0.36, -0.10, 0.45),
    armPeekRight: new THREE.Vector3(0.36, -0.10, 0.45),
    scoutGlassTarget: new THREE.Vector3(0.148, 0.075, 0.765),
    whistleMouthTarget: new THREE.Vector3(0, -0.052, 0.592),
    armScoutRight: new THREE.Vector3(0.47, -0.20, 0.38),
    armWhistleLeft: new THREE.Vector3(-0.42, -0.09, 0.40),
  };
}

function buildWing(side: -1 | 1): THREE.Group {
  const pivot = new THREE.Group();
  const wingMat = clayMaterial(0x1a96b5, { roughness: 0.4 });
  const tipMat = clayMaterial(0x147b96, { roughness: 0.42 });

  const main = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), wingMat);
  main.scale.set(0.14, 0.28, 0.11);
  main.position.set(side * 0.06, -0.22, 0.01);
  main.rotation.z = side * 0.18;
  pivot.add(main);

  const featherTip = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), tipMat);
  featherTip.scale.set(0.095, 0.16, 0.08);
  featherTip.position.set(side * 0.10, -0.37, -0.02);
  featherTip.rotation.z = side * 0.26;
  pivot.add(featherTip);

  return pivot;
}

function buildKiko(): MascotRig {
  const base = attachSharedParts("kiko", 0x0ea5c6, 0x1683a0, 0xf97316, undefined, -0.50, 0.18);
  const tealMat = clayMaterial(0x1ca3c2, { roughness: 0.42, clearcoat: 0.18 });
  const creamMat = clayMaterial(0xfff5e4, { roughness: 0.48, clearcoat: 0.08 });
  const orangeMat = clayMaterial(0xf97316, { roughness: 0.34, clearcoat: 0.25 });
  const beakMat = clayMaterial(0xfb6f47, { roughness: 0.24, clearcoat: 0.35 });

  // Sculpted plump pear-shaped kingfisher body
  const birdProfile = [
    new THREE.Vector2(0.001, -0.66),
    new THREE.Vector2(0.24, -0.62),
    new THREE.Vector2(0.49, -0.44),
    new THREE.Vector2(0.57, -0.18),
    new THREE.Vector2(0.51, 0.10),
    new THREE.Vector2(0.50, 0.28),
    new THREE.Vector2(0.44, 0.48),
    new THREE.Vector2(0.25, 0.60),
    new THREE.Vector2(0.001, 0.63),
  ];
  const birdCurve = new THREE.SplineCurve(birdProfile);
  const birdBody = new THREE.Mesh(new THREE.LatheGeometry(birdCurve.getPoints(32), 40), tealMat);
  birdBody.scale.set(1.0, 1.0, 0.92);
  base.upperBody.add(birdBody);

  // Soft cream oval belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 22), creamMat);
  belly.scale.set(0.95, 1.06, 0.55);
  belly.position.set(0, -0.20, 0.30);
  base.upperBody.add(belly);

  // Cute 3D layered tail feathers at the back (visible during 3D flips & spins!)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.42, -0.46);
  for (const offset of [-0.09, 0, 0.09]) {
    const feather = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.18, 8, 12), clayMaterial(0x14829e));
    feather.rotation.x = -1.1;
    feather.rotation.z = offset * 2.2;
    feather.position.set(offset, Math.abs(offset) * -0.2, -0.06);
    tailGroup.add(feather);
  }
  base.upperBody.add(tailGroup);

  // Crown feather tuft poking cheerfully above the visor
  const tuft1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 8, 12), tealMat);
  tuft1.position.set(-0.04, 0.67, 0.02);
  tuft1.rotation.z = 0.22;
  base.upperBody.add(tuft1);

  const tuft2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.09, 8, 12), clayMaterial(0x168ead));
  tuft2.position.set(0.06, 0.65, -0.02);
  tuft2.rotation.z = -0.3;
  base.upperBody.add(tuft2);

  // Tilted Solar-Orange Athletic Sports Visor Cap
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 0.455, 0.04);
  visorGroup.rotation.z = -0.14;
  visorGroup.rotation.x = 0.12;

  const visorBand = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 14, 34), orangeMat);
  visorBand.rotation.x = Math.PI / 2;
  visorBand.scale.set(1.03, 0.96, 1.15);
  visorGroup.add(visorBand);

  // Curved visor brim projecting forward
  const brim = new THREE.Mesh(new THREE.SphereGeometry(0.41, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), orangeMat);
  brim.scale.set(1.06, 0.28, 0.85);
  brim.position.set(0, -0.025, 0.34);
  brim.rotation.x = 0.12;
  visorGroup.add(brim);
  base.upperBody.add(visorGroup);

  // Glossy eyes + rosy cheeks
  const eyeLeft = buildEye();
  eyeLeft.scale.set(1.05, 0.94, 1.0);
  eyeLeft.position.set(-0.20, 0.23, 0.462);
  base.upperBody.add(eyeLeft);

  const eyeRight = buildEye();
  eyeRight.scale.set(1.05, 0.94, 1.0);
  eyeRight.position.set(0.20, 0.23, 0.462);
  base.upperBody.add(eyeRight);

  const blushL = buildBlush();
  blushL.position.set(-0.30, 0.13, 0.38);
  blushL.rotation.y = -0.5;
  base.upperBody.add(blushL);

  const blushR = buildBlush();
  blushR.position.set(0.30, 0.13, 0.38);
  blushR.rotation.y = 0.5;
  base.upperBody.add(blushR);

  // Sculpted 3D coral-orange upper & articulated lower beak!
  const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.20, 16), beakMat);
  beakUpper.rotation.x = Math.PI / 2 + 0.1;
  beakUpper.scale.set(1.22, 0.85, 0.62);
  beakUpper.position.set(0, 0.145, 0.515);
  base.upperBody.add(beakUpper);

  const beakLower = new THREE.Group();
  beakLower.position.set(0, 0.115, 0.465);
  const lowerMesh = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.15, 14), clayMaterial(0xea5834, { roughness: 0.28 }));
  lowerMesh.rotation.x = Math.PI / 2 + 0.22;
  lowerMesh.scale.set(1.12, 0.78, 0.48);
  lowerMesh.position.set(0, -0.015, 0.045);
  beakLower.add(lowerMesh);
  base.upperBody.add(beakLower);

  const smileClosed = new THREE.Group();
  const smileOpen = new THREE.Group();
  base.upperBody.add(smileClosed);
  base.upperBody.add(smileOpen);

  // Articulated 3D wings
  const armLeft = buildWing(-1);
  const armLeftRest = new THREE.Vector3(-0.50, 0.02, 0.0);
  armLeft.position.copy(armLeftRest);
  base.upperBody.add(armLeft);

  const armRight = buildWing(1);
  const armRightRest = new THREE.Vector3(0.50, 0.02, 0.0);
  armRight.position.copy(armRightRest);
  base.upperBody.add(armRight);

  base.starTrophy.position.set(0.08, -0.40, 0.06);
  armRight.add(base.starTrophy);

  base.badmintonRacket.position.set(0.07, -0.35, 0.08);
  armRight.add(base.badmintonRacket);

  base.compass.position.set(-0.08, -0.38, 0.12);
  armLeft.add(base.compass);

  base.pocketMap.position.set(-0.07, -0.36, 0.14);
  armLeft.add(base.pocketMap);

  return {
    ...base,
    eyeLeft,
    eyeRight,
    smileClosed,
    smileOpen,
    beakLower,
    armLeft,
    armRight,
    armLeftRest,
    armRightRest,
    armPeekLeft: new THREE.Vector3(-0.34, 0.06, 0.34),
    armPeekRight: new THREE.Vector3(0.34, 0.06, 0.34),
    scoutGlassTarget: new THREE.Vector3(0.175, 0.228, 0.675),
    whistleMouthTarget: new THREE.Vector3(0, 0.118, 0.568),
    armScoutRight: new THREE.Vector3(0.46, -0.04, 0.32),
    armWhistleLeft: new THREE.Vector3(-0.40, 0.08, 0.38),
  };
}

export function buildMascotRig(companion: MascotCompanion): MascotRig {
  if (companion === "bibi") return buildBibi();
  if (companion === "kiko") return buildKiko();
  return buildPino();
}
