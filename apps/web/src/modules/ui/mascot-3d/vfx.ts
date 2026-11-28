import * as THREE from "three";

export interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  progress: number;
  maxScale: number;
}

interface TrailNode {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  baseScale: number;
}

export interface MascotVfx {
  group: THREE.Group;
  flipArc: THREE.Mesh;
  flipArcMat: THREE.MeshBasicMaterial;
  particles: BurstParticle[];
  orbiters: THREE.Mesh[];
  triggerBurst: (
    originY: number,
    colorAccent: number,
    count?: number,
    originX?: number,
    originZ?: number,
    spread?: number
  ) => void;
  triggerRing: (colorHex: number, originX?: number, originZ?: number, maxScale?: number) => void;
  spawnTrailDot: (x: number, y: number, z: number, colorHex: number, radiusScale?: number) => void;
  setFlipArc: (opacity: number, spinAngle: number, originX?: number) => void;
  update: (dt: number, time: number, orbitIntensity: number, originX?: number) => void;
}

function createStarGeometry(outerR = 0.095, innerR = 0.044, depth = 0.036): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function createMascotVfx(): MascotVfx {
  const group = new THREE.Group();

  // Pool of 4 expanding ground shockwave / landing dust rings so takeoff & remote landing rings overlap cleanly!
  const ringGeo = new THREE.RingGeometry(0.38, 0.50, 40);
  const rings: ShockRing[] = [];
  for (let i = 0; i < 4; i += 1) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = -1.03;
    mesh.visible = false;
    group.add(mesh);
    rings.push({ mesh, mat, progress: 1, maxScale: 2.2 });
  }
  let ringCursor = 0;

  // Curved anime/Pixar 3D motion-trail ribbon arc during somersaults
  const flipArcGeo = new THREE.TorusGeometry(0.92, 0.045, 10, 36, Math.PI * 1.15);
  const flipArcMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const flipArc = new THREE.Mesh(flipArcGeo, flipArcMat);
  flipArc.rotation.y = Math.PI / 2;
  flipArc.position.set(0, 0.25, -0.06);
  group.add(flipArc);

  // Pool of 24 glossy comet-trail puffs for high-speed flying shuttlecocks & balls!
  const trailGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const trails: TrailNode[] = [];
  for (let i = 0; i < 24; i += 1) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(trailGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    trails.push({ mesh, mat, age: 1, maxAge: 0.42, baseScale: 1 });
  }
  let trailCursor = 0;

  // Pool of 24 3D burst particles (alternating beveled 3D stars & glossy orbs that bounce off the floor!)
  const starGeo = createStarGeometry(0.088, 0.042, 0.03);
  const orbGeo = new THREE.SphereGeometry(0.052, 12, 10);
  const palette = [0xfbbf24, 0xf97316, 0x34d399, 0x38bdf8, 0xfb7185];
  const particles: BurstParticle[] = [];

  for (let i = 0; i < 24; i += 1) {
    const mat = new THREE.MeshStandardMaterial({
      color: palette[i % palette.length],
      emissive: palette[i % palette.length],
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.2,
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(i % 2 === 0 ? starGeo : orbGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    particles.push({
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinY: 0,
      life: 0,
      maxLife: 1,
      baseScale: i % 2 === 0 ? 1.05 : 0.85,
    });
  }
  let particleCursor = 0;

  // 3 gentle ambient sparkling star motes
  const orbiterStarGeo = createStarGeometry(0.055, 0.025, 0.018);
  const orbiters: THREE.Mesh[] = [];
  const orbColors = [0xfbbf24, 0x34d399, 0xfb923c];
  for (let i = 0; i < 3; i += 1) {
    const mat = new THREE.MeshBasicMaterial({
      color: orbColors[i],
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(orbiterStarGeo, mat);
    group.add(m);
    orbiters.push(m);
  }

  const vfx: MascotVfx = {
    group,
    flipArc,
    flipArcMat,
    particles,
    orbiters,
    triggerRing(colorHex: number, originX = 0, originZ = 0, maxScale = 2.2) {
      const slot = rings[ringCursor % rings.length];
      ringCursor += 1;
      slot.mat.color.setHex(colorHex);
      slot.mesh.position.set(originX, -1.03, originZ);
      slot.maxScale = maxScale;
      slot.progress = 0;
      slot.mesh.visible = true;
    },
    triggerBurst(
      originY: number,
      colorAccent: number,
      count = 12,
      originX = 0,
      originZ = 0,
      spread = 1.0
    ) {
      const clamped = Math.min(count, particles.length);
      for (let spawned = 0; spawned < clamped; spawned += 1) {
        const p = particles[particleCursor % particles.length];
        particleCursor += 1;
        const angle = (spawned / clamped) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speed = (1.15 + Math.random() * 1.25) * spread;
        p.mesh.position.set(
          originX + Math.cos(angle) * 0.14,
          originY + (Math.random() - 0.3) * 0.22,
          originZ + Math.sin(angle) * 0.14 + 0.08
        );
        p.vx = Math.cos(angle) * speed;
        p.vy = (1.5 + Math.random() * 1.55) * Math.min(1.25, 0.72 + spread * 0.35);
        p.vz = Math.sin(angle) * speed * 0.55;
        p.spinX = (Math.random() - 0.5) * 11;
        p.spinY = (Math.random() - 0.5) * 11;
        p.life = 0;
        p.maxLife = 0.78 + Math.random() * 0.42;
        p.mesh.visible = true;
        const mat = p.mesh.material as THREE.MeshStandardMaterial;
        const hex = spawned % 2 === 0 ? colorAccent : palette[spawned % palette.length];
        mat.color.setHex(hex);
        mat.emissive.setHex(hex);
      }
    },
    spawnTrailDot(x: number, y: number, z: number, colorHex: number, radiusScale = 1.0) {
      const node = trails[trailCursor % trails.length];
      trailCursor += 1;
      node.mesh.position.set(x, y, z);
      node.mat.color.setHex(colorHex);
      node.age = 0;
      node.maxAge = 0.44;
      node.baseScale = radiusScale;
      node.mesh.scale.setScalar(radiusScale);
      node.mat.opacity = 0.84;
      node.mesh.visible = true;
    },
    setFlipArc(opacity: number, spinAngle: number, originX = 0) {
      flipArcMat.opacity = opacity;
      flipArc.visible = opacity > 0.01;
      flipArc.position.x = originX;
      flipArc.rotation.x = spinAngle;
    },
    update(dt: number, time: number, orbitIntensity: number, originX = 0) {
      // Update all active shockwave / landing rings
      for (const r of rings) {
        if (r.progress < 1) {
          r.progress = Math.min(1, r.progress + dt * 1.75);
          const eased = 1 - Math.pow(1 - r.progress, 3);
          const s = 0.32 + eased * r.maxScale;
          r.mesh.scale.set(s, s, 1);
          r.mat.opacity = (1 - r.progress) * 0.82;
          r.mesh.visible = true;
        } else {
          r.mesh.visible = false;
        }
      }

      // Update projectile speed-trail dots
      for (const node of trails) {
        if (!node.mesh.visible) continue;
        node.age += dt;
        if (node.age >= node.maxAge) {
          node.mesh.visible = false;
          continue;
        }
        const u = node.age / node.maxAge;
        node.mat.opacity = (1 - u) * 0.62;
        node.mesh.scale.setScalar(Math.max(0.05, node.baseScale * (1 - u * 0.85)));
      }

      // Update 3D confetti burst particles with gravity + real floor bounce!
      for (const p of particles) {
        if (!p.mesh.visible) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.mesh.visible = false;
          continue;
        }
        const t = p.life / p.maxLife;
        p.vy -= 4.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        if (p.mesh.position.y < -1.01) {
          p.mesh.position.y = -1.01;
          p.vy = Math.abs(p.vy) * 0.42;
          p.vx *= 0.72;
          p.vz *= 0.72;
        }
        p.mesh.rotation.x += p.spinX * dt;
        p.mesh.rotation.y += p.spinY * dt;
        const pop = t < 0.14 ? t / 0.14 : 1 - Math.pow((t - 0.14) / 0.86, 2);
        const sc = Math.max(0.01, pop * p.baseScale);
        p.mesh.scale.setScalar(sc);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - t * t);
      }

      // Update ambient sparkle orbiters
      orbiters.forEach((orb, idx) => {
        const mat = orb.material as THREE.MeshBasicMaterial;
        const targetOp = orbitIntensity * (0.5 + 0.5 * Math.sin(time * 3.8 + idx * 2.1));
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOp, Math.min(1, dt * 8));
        orb.visible = mat.opacity > 0.02;
        if (orb.visible) {
          const a = time * 1.9 + idx * ((Math.PI * 2) / 3);
          orb.position.set(
            originX + Math.cos(a) * 1.04,
            0.22 + Math.sin(time * 2.4 + idx * 1.7) * 0.36,
            Math.sin(a) * 0.45
          );
          orb.rotation.z = time * 2.8 + idx;
          orb.rotation.y = time * 2.2;
        }
      });
    },
  };

  return vfx;
}
