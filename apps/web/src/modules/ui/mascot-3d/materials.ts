import * as THREE from "three";

export function clayMaterial(color: number, options?: { roughness?: number; clearcoat?: number; emissive?: number; emissiveIntensity?: number }) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: options?.roughness ?? 0.42,
    metalness: 0.02,
    clearcoat: options?.clearcoat ?? 0.16,
    clearcoatRoughness: 0.44,
    sheen: 0.25,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffffff),
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
  });
}

export function glossyEyeMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0x26150e,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
}

export function goldMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.22,
    roughness: 0.22,
    metalness: 0.55,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(10, 48, 34, 0.36)");
    grad.addColorStop(0.55, "rgba(10, 48, 34, 0.16)");
    grad.addColorStop(1, "rgba(10, 48, 34, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPocketMapTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fbf5e6";
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillStyle = "#b7ebd4";
    ctx.fillRect(10, 12, 46, 36);
    ctx.fillRect(70, 42, 48, 40);
    ctx.strokeStyle = "#149c72";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.quadraticCurveTo(46, 48, 66, 22);
    ctx.quadraticCurveTo(88, 64, 128, 30);
    ctx.stroke();
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(64, 42, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d9cdb4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(43, 0);
    ctx.lineTo(43, 96);
    ctx.moveTo(85, 0);
    ctx.lineTo(85, 96);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function setupStudioLights(scene: THREE.Scene) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9de6c8, 1.15);
  hemi.position.set(0, 4, 1);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff9f0, 1.5);
  key.position.set(-2.6, 4.2, 4.4);
  scene.add(key);

  // Signature Pixar rim light so 3D toys pop crisply in both Light and Dark mode.
  const rim = new THREE.DirectionalLight(0x7ef7d4, 1.25);
  rim.position.set(3.2, 2.4, -3.2);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xffe6cc, 0.55);
  fill.position.set(2.4, -1.2, 2.8);
  scene.add(fill);
}
