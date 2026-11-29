/* ==========================================================================
   SportMap V7 · Real-Time WebGL 3D Articulated Companion Engine
   Zero external CDN dependencies · Pure WebGL PBR Clay/Vinyl Shading
   Full 3D Rigged Models: Pino (Emerald) · Bibi (Tangerine) · Kiko (Sky-Blue)
   60fps Skeletal Animation: Walk Stride · 3D Gaze Tracking · Blink · Wave · Flip
   ========================================================================== */

(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // 1. COMPACT COLUMN-MAJOR 4x4 & 3x3 NORMAL MATRIX MATH
  // ------------------------------------------------------------------------
  function mat4Create() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }
  function mat4Copy(a) {
    return new Float32Array(a);
  }
  function mat4Perspective(fovyRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovyRad / 2);
    const nf = 1 / (near - far);
    const out = new Float32Array(16);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }
  function mat4Multiply(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }
  function mat4Translate(m, x, y, z) {
    const t = mat4Create();
    t[12] = x; t[13] = y; t[14] = z;
    return mat4Multiply(m, t);
  }
  function mat4Scale(m, x, y, z) {
    const s = mat4Create();
    s[0] = x; s[5] = y; s[10] = z;
    return mat4Multiply(m, s);
  }
  function mat4RotateX(m, rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    const r = mat4Create();
    r[5] = c; r[6] = s; r[9] = -s; r[10] = c;
    return mat4Multiply(m, r);
  }
  function mat4RotateY(m, rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    const r = mat4Create();
    r[0] = c; r[2] = -s; r[8] = s; r[10] = c;
    return mat4Multiply(m, r);
  }
  function mat4RotateZ(m, rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    const r = mat4Create();
    r[0] = c; r[1] = s; r[4] = -s; r[5] = c;
    return mat4Multiply(m, r);
  }
  function mat3NormalFromMat4(m) {
    // Exact inverse-transpose of upper-left 3x3 for non-uniform ellipsoid scaling
    const a00 = m[0], a01 = m[1], a02 = m[2];
    const a10 = m[4], a11 = m[5], a12 = m[6];
    const a20 = m[8], a21 = m[9], a22 = m[10];
    const b01 = a22 * a11 - a12 * a21;
    const b11 = -a22 * a10 + a12 * a20;
    const b21 = a21 * a10 - a11 * a20;
    let det = a00 * b01 + a01 * b11 + a02 * b21;
    if (Math.abs(det) < 1e-6) det = 1e-6;
    const inv = 1.0 / det;
    return new Float32Array([
      b01 * inv,
      b11 * inv,
      b21 * inv,
      (-a22 * a01 + a02 * a21) * inv,
      (a22 * a00 - a02 * a20) * inv,
      (-a21 * a00 + a01 * a20) * inv,
      (a12 * a01 - a02 * a11) * inv,
      (-a12 * a00 + a02 * a10) * inv,
      (a11 * a00 - a01 * a10) * inv,
    ]);
  }

  // ------------------------------------------------------------------------
  // 2. PROCEDURAL 3D MESH GENERATORS (SPHERE, CAPSULE, TORUS, TEARDROP, VISOR, CONE)
  // ------------------------------------------------------------------------
  function buildSphere(segU = 26, segV = 18) {
    const pos = [], norm = [], idx = [];
    for (let v = 0; v <= segV; v++) {
      const phi = (v / segV) * Math.PI;
      const sinP = Math.sin(phi), cosP = Math.cos(phi);
      for (let u = 0; u <= segU; u++) {
        const th = (u / segU) * Math.PI * 2;
        const x = sinP * Math.cos(th);
        const y = cosP;
        const z = sinP * Math.sin(th);
        pos.push(x, y, z);
        norm.push(x, y, z);
      }
    }
    const stride = segU + 1;
    for (let v = 0; v < segV; v++) {
      for (let u = 0; u < segU; u++) {
        const a = v * stride + u, b = a + stride;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), idx: new Uint16Array(idx) };
  }

  function buildCapsule(radius = 0.5, halfLen = 0.55, segU = 20, capSeg = 8) {
    const profile = [];
    // Top hemisphere
    for (let i = 0; i <= capSeg; i++) {
      const a = (i / capSeg) * (Math.PI / 2);
      profile.push([Math.sin(a) * radius, halfLen + Math.cos(a) * radius, Math.sin(a), Math.cos(a)]);
    }
    // Bottom hemisphere
    for (let i = 0; i <= capSeg; i++) {
      const a = (i / capSeg) * (Math.PI / 2);
      profile.push([Math.cos(a) * radius, -halfLen - Math.sin(a) * radius, Math.cos(a), -Math.sin(a)]);
    }
    return buildLathe(profile, segU);
  }

  function buildPinoBody(segU = 28) {
    // Iconic plump teardrop/location-pin clay figurine silhouette for Pino
    const pts = [];
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0 = top, 1 = bottom
      const ang = t * Math.PI;
      // Plump round top head + gentle pin taper toward lower waist + rounded base
      const y = Math.cos(ang) * 1.12;
      const baseR = Math.sin(ang);
      const sculpt = 0.88 + 0.19 * Math.sin(t * Math.PI * 0.85) - 0.14 * Math.pow(t, 2.2);
      const r = Math.max(0.001, baseR * sculpt * 0.96);
      pts.push([r, y]);
    }
    const profile = pts.map(([r, y], i) => {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dr = next[0] - prev[0];
      const dy = next[1] - prev[1];
      let nr = -dy, ny = dr;
      const len = Math.hypot(nr, ny) || 1;
      nr /= len; ny /= len;
      if (i === 0) { nr = 0; ny = 1; }
      if (i === pts.length - 1) { nr = 0; ny = -1; }
      return [r, y, nr, ny];
    });
    return buildLathe(profile, segU);
  }

  function buildLathe(profile, segU = 24) {
    const pos = [], norm = [], idx = [];
    for (let v = 0; v < profile.length; v++) {
      const [r, y, nr, ny] = profile[v];
      for (let u = 0; u <= segU; u++) {
        const th = (u / segU) * Math.PI * 2;
        const c = Math.cos(th), s = Math.sin(th);
        pos.push(r * c, y, r * s);
        norm.push(nr * c, ny, nr * s);
      }
    }
    const stride = segU + 1;
    for (let v = 0; v < profile.length - 1; v++) {
      for (let u = 0; u < segU; u++) {
        const a = v * stride + u, b = a + stride;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), idx: new Uint16Array(idx) };
  }

  function buildTorus(majorR = 1.0, tubeR = 0.11, segU = 36, segV = 14) {
    const pos = [], norm = [], idx = [];
    for (let u = 0; u <= segU; u++) {
      const th = (u / segU) * Math.PI * 2;
      const ct = Math.cos(th), st = Math.sin(th);
      for (let v = 0; v <= segV; v++) {
        const ph = (v / segV) * Math.PI * 2;
        const cp = Math.cos(ph), sp = Math.sin(ph);
        const rr = majorR + tubeR * cp;
        pos.push(rr * ct, tubeR * sp, rr * st);
        norm.push(cp * ct, sp, cp * st);
      }
    }
    const stride = segV + 1;
    for (let u = 0; u < segU; u++) {
      for (let v = 0; v < segV; v++) {
        const a = u * stride + v, b = a + stride;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), idx: new Uint16Array(idx) };
  }

  function buildVisorBrim(segU = 22, segV = 8) {
    // Curved sport sun-visor brim sweeping forward (+Z)
    const pos = [], norm = [], idx = [];
    for (let u = 0; u <= segU; u++) {
      const th = -Math.PI * 0.44 + (u / segU) * Math.PI * 0.88;
      const ct = Math.cos(th), st = Math.sin(th);
      for (let v = 0; v <= segV; v++) {
        const f = v / segV; // 0 = inner headband edge, 1 = outer forward bill
        const billExtend = 0.52 * Math.pow(Math.max(0, ct), 0.72);
        const r = 0.78 + f * billExtend;
        const x = Math.sin(th) * r;
        const z = Math.cos(th) * r;
        const y = -0.05 - f * 0.12 + Math.sin(f * Math.PI) * 0.06;
        pos.push(x, y, z);
        norm.push(Math.sin(th) * 0.25, 0.94, Math.cos(th) * 0.22);
      }
    }
    const stride = segV + 1;
    for (let u = 0; u < segU; u++) {
      for (let v = 0; v < segV; v++) {
        const a = u * stride + v, b = a + stride;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), idx: new Uint16Array(idx) };
  }

  // ------------------------------------------------------------------------
  // 3. WEBGL PBR CLAY/VINYL SHADER ENGINE
  // ------------------------------------------------------------------------
  const VS_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    uniform mat3 uNormalMat;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(uNormalMat * aNorm);
      gl_Position = uProj * uView * wp;
    }
  `;

  const FS_SRC = `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    uniform vec3 uColor;
    uniform vec3 uRimColor;
    uniform float uSpec;
    uniform float uEmissive;
    uniform float uAlpha;
    uniform vec3 uCamPos;
    void main() {
      vec3 N = normalize(vNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);

      // Soft 3-point Pixar clay/vinyl studio lighting (solid tactile depth, zero ghosting)
      vec3 keyDir = normalize(vec3(0.55, 0.78, 0.95));
      vec3 fillDir = normalize(vec3(-0.76, 0.25, 0.55));

      float keyDiff = clamp(dot(N, keyDir) * 0.62 + 0.38, 0.0, 1.0);
      float fillDiff = max(dot(N, fillDir), 0.0) * 0.24;
      vec3 hemi = mix(vec3(0.24, 0.26, 0.34), vec3(0.95, 0.95, 0.98), N.y * 0.5 + 0.5) * 0.30;

      // Clean clay/vinyl clearcoat specular
      vec3 H = normalize(keyDir + V);
      float specPow = mix(22.0, 96.0, uSpec);
      float spec = pow(max(dot(N, H), 0.0), specPow) * (0.14 + 0.54 * uSpec);

      // Subtle grounded rim light (keeps solid clay weight instead of glass look)
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 rim = uRimColor * fresnel * 0.24;

      vec3 lit = uColor * (hemi + keyDiff * 0.84 + fillDiff) + vec3(spec) + rim;
      vec3 finalCol = mix(lit, uColor * 1.18 + rim * 0.4, uEmissive);

      // Filmic saturation-preserving rolloff (premultiplied alpha for crisp WebGL compositing)
      finalCol = clamp(finalCol / (finalCol * 0.16 + vec3(0.90)), 0.0, 1.0);
      gl_FragColor = vec4(finalCol * uAlpha, uAlpha);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error("Companion3D shader error:", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function hexToRgb(hex) {
    const h = String(hex || "#ff4d4d").replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  // ------------------------------------------------------------------------
  // 4. COMPANION 3D RENDERER CLASS
  // ------------------------------------------------------------------------
  class Companion3DRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = null;
      this.ready = false;
      this.meshes = {};
      this.proj = mat4Perspective((34 * Math.PI) / 180, 1, 0.1, 30);
      this.camPos = [0, 0.12, 5.15];
      this.view = mat4Translate(mat4Create(), -this.camPos[0], -this.camPos[1], -this.camPos[2]);
      this.blinkTimer = 2.4;
      this.blinkAmt = 0;

      const gl =
        canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }) ||
        canvas.getContext("experimental-webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl) return;
      this.gl = gl;

      const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC);
      if (!vs || !fs) return;

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

      this.prog = prog;
      this.loc = {
        aPos: gl.getAttribLocation(prog, "aPos"),
        aNorm: gl.getAttribLocation(prog, "aNorm"),
        uProj: gl.getUniformLocation(prog, "uProj"),
        uView: gl.getUniformLocation(prog, "uView"),
        uModel: gl.getUniformLocation(prog, "uModel"),
        uNormalMat: gl.getUniformLocation(prog, "uNormalMat"),
        uColor: gl.getUniformLocation(prog, "uColor"),
        uRimColor: gl.getUniformLocation(prog, "uRimColor"),
        uSpec: gl.getUniformLocation(prog, "uSpec"),
        uEmissive: gl.getUniformLocation(prog, "uEmissive"),
        uAlpha: gl.getUniformLocation(prog, "uAlpha"),
        uCamPos: gl.getUniformLocation(prog, "uCamPos"),
      };

      this.uploadMesh("sphere", buildSphere(26, 18));
      this.uploadMesh("capsule", buildCapsule(0.5, 0.55, 20, 8));
      this.uploadMesh("pinoBody", buildPinoBody(28));
      this.uploadMesh("torus", buildTorus(1.0, 0.11, 36, 14));
      this.uploadMesh("thinTorus", buildTorus(1.0, 0.055, 36, 12));
      this.uploadMesh("visor", buildVisorBrim(22, 8));

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.ready = true;
    }

    uploadMesh(name, geo) {
      const gl = this.gl;
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.pos, gl.STATIC_DRAW);

      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.norm, gl.STATIC_DRAW);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);

      this.meshes[name] = { posBuf, normBuf, idxBuf, count: geo.idx.length };
    }

    drawPart(meshName, modelMat, color, opts = {}) {
      const gl = this.gl;
      const mesh = this.meshes[meshName];
      if (!mesh) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aPos);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normBuf);
      gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aNorm);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idxBuf);

      gl.uniformMatrix4fv(this.loc.uModel, false, modelMat);
      gl.uniformMatrix3fv(this.loc.uNormalMat, false, mat3NormalFromMat4(modelMat));
      gl.uniform3fv(this.loc.uColor, color);
      gl.uniform3fv(this.loc.uRimColor, opts.rim || this.currentRim);
      gl.uniform1f(this.loc.uSpec, opts.spec ?? 0.36);
      gl.uniform1f(this.loc.uEmissive, opts.emissive ?? 0.0);
      gl.uniform1f(this.loc.uAlpha, opts.alpha ?? 1.0);

      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    drawEyesAndFace(headMat, eyeY, eyeZ, eyeSpread, mouthY, cheekColor, blinkScale, isBeak = false) {
      const darkEye = [0.11, 0.07, 0.06];
      const white = [1.0, 1.0, 1.0];

      // Left & Right 3D Glossy Eyes with Animated Blinking + Specular Catchlights
      [-1, 1].forEach((side) => {
        const em = mat4Scale(mat4Translate(headMat, side * eyeSpread, eyeY, eyeZ), 0.13, 0.15 * blinkScale, 0.1);
        this.drawPart("sphere", em, darkEye, { spec: 0.95 });
        if (blinkScale > 0.35) {
          const catchM = mat4Scale(
            mat4Translate(headMat, side * eyeSpread - 0.035, eyeY + 0.048, eyeZ + 0.088),
            0.042, 0.042, 0.03
          );
          this.drawPart("sphere", catchM, white, { spec: 1.0, emissive: 0.9 });
        }
        // Rosy 3D cheek blush
        const ch = mat4Scale(
          mat4Translate(headMat, side * (eyeSpread + 0.17), eyeY - 0.15, eyeZ - 0.05),
          0.115, 0.072, 0.06
        );
        this.drawPart("sphere", ch, cheekColor, { spec: 0.18 });
      });

      if (isBeak) {
        // Kiko's adorable 3D coral-orange rounded beak
        const beakCol = [1.0, 0.47, 0.28];
        const topBeak = mat4Scale(mat4RotateX(mat4Translate(headMat, 0, mouthY + 0.03, eyeZ + 0.09), 0.2), 0.16, 0.095, 0.17);
        const botBeak = mat4Scale(mat4RotateX(mat4Translate(headMat, 0, mouthY - 0.03, eyeZ + 0.06), -0.15), 0.12, 0.065, 0.12);
        this.drawPart("sphere", topBeak, beakCol, { spec: 0.55 });
        this.drawPart("sphere", botBeak, [0.92, 0.35, 0.18], { spec: 0.45 });
      } else {
        // Cute 3D smile arc
        const smileCol = [0.46, 0.16, 0.14];
        for (let i = -1; i <= 1; i++) {
          const sx = i * 0.065;
          const sy = mouthY + Math.abs(i) * 0.025;
          const sm = mat4Scale(mat4Translate(headMat, sx, sy, eyeZ + 0.045), 0.055, 0.036, 0.04);
          this.drawPart("sphere", sm, smileCol, { spec: 0.4 });
        }
      }
    }

    render(params) {
      if (!this.ready) return;
      const gl = this.gl;
      const {
        buddy = "pino",
        time = 0,
        dt = 0.016,
        yaw = 0,
        pitch = 0,
        roll = 0,
        speed = 0,
        waveBoost = 0,
        hop = 0,
        accentHex = "#ff4d4d",
        reduced = false,
      } = params;

      // Natural blinking timer
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = 2.6 + Math.random() * 2.4;
        this.blinkAmt = 1.0;
      }
      if (this.blinkAmt > 0) this.blinkAmt = Math.max(0, this.blinkAmt - dt * 7.5);
      const blinkScale = reduced ? 1.0 : 1.0 - Math.sin(this.blinkAmt * Math.PI) * 0.88;

      // Resize canvas cleanly if needed (crisp 2x retina buffer)
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = Math.round(140 * dpr);
      if (this.canvas.width !== targetPx || this.canvas.height !== targetPx) {
        this.canvas.width = targetPx;
        this.canvas.height = targetPx;
      }
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.prog);

      gl.uniformMatrix4fv(this.loc.uProj, false, this.proj);
      gl.uniformMatrix4fv(this.loc.uView, false, this.view);
      gl.uniform3fv(this.loc.uCamPos, new Float32Array(this.camPos));

      const themeRgb = hexToRgb(accentHex);
      const buddyRim =
        buddy === "bibi" ? [1.0, 0.56, 0.24] : buddy === "kiko" ? [0.35, 0.85, 1.0] : [0.22, 0.94, 0.68];
      this.currentRim = [
        buddyRim[0] * 0.65 + themeRgb[0] * 0.35,
        buddyRim[1] * 0.65 + themeRgb[1] * 0.35,
        buddyRim[2] * 0.65 + themeRgb[2] * 0.35,
      ];

      // Motion rhythm
      const moveFactor = Math.min(1, speed / 42);
      const walkPhase = time * (5.8 + moveFactor * 4.2);
      const breath = reduced ? 0 : Math.sin(time * 2.6) * 0.025;
      const idleBob = reduced ? 0 : Math.sin(time * (buddy === "bibi" ? 3.8 : buddy === "kiko" ? 2.2 : 2.9)) * 0.08;
      const strideBob = moveFactor * Math.abs(Math.sin(walkPhase)) * 0.13;
      const totalY = idleBob + strideBob + hop * 0.04;

      // 1. OPAQUE PASS FIRST: 100% solid character geometry with full depth writes (zero bleed-through!)
      const squashY = 1.0 + breath + hop * 0.008;
      const squashXZ = 1.0 / Math.sqrt(squashY);
      let root = mat4Translate(mat4Create(), 0, totalY + 0.08, 0);
      root = mat4RotateY(root, yaw);
      root = mat4RotateX(root, pitch + moveFactor * 0.14);
      root = mat4RotateZ(root, roll);
      root = mat4Scale(root, squashXZ, squashY, squashXZ);

      const legSwing = moveFactor * Math.sin(walkPhase) * 0.65;
      const armWave = reduced ? 0.35 : Math.sin(time * 5.2) * (0.28 + waveBoost * 0.55);

      if (buddy === "pino") {
        this.renderPino(root, time, legSwing, armWave, waveBoost, blinkScale);
      } else if (buddy === "bibi") {
        this.renderBibi(root, time, legSwing, armWave, waveBoost, blinkScale);
      } else {
        this.renderKiko(root, time, legSwing, armWave, waveBoost, blinkScale);
      }

      // 2. TRANSLUCENT PASS LAST: Orbiting 3D glowing energy ring with depth-test ON & depth-write OFF
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      const ringBase = mat4Translate(mat4Create(), 0, -1.24, 0);
      const ringMain = mat4Scale(mat4RotateY(ringBase, time * 1.3), 1.06, 0.62, 1.06);
      this.drawPart("thinTorus", ringMain, buddyRim, { emissive: 0.88, alpha: 0.82, spec: 0.9 });
      if (buddy === "kiko") {
        const ringOuter = mat4Scale(mat4RotateY(mat4Translate(ringBase, 0, 0.07, 0), -time * 0.9), 1.28, 0.44, 1.28);
        this.drawPart("thinTorus", ringOuter, [0.72, 0.95, 1.0], { emissive: 0.8, alpha: 0.52 });
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    renderPino(root, time, legSwing, armWave, waveBoost, blinkScale) {
      const green = [0.09, 0.74, 0.51];
      const lightGreen = [0.22, 0.88, 0.64];
      const peach = [1.0, 0.91, 0.81];
      const orange = [0.99, 0.48, 0.14];
      const white = [0.97, 0.98, 0.99];
      const cheek = [1.0, 0.58, 0.58];

      // Iconic Emerald Teardrop Clay Body
      this.drawPart("pinoBody", mat4Scale(root, 0.98, 0.96, 0.9), green, { spec: 0.42 });

      // Cute 3D Sprout Leaf on Crown
      const leaf1 = mat4Scale(mat4RotateZ(mat4Translate(root, 0.08, 1.12, 0), -0.45 + Math.sin(time * 3.2) * 0.12), 0.16, 0.28, 0.09);
      const leaf2 = mat4Scale(mat4RotateZ(mat4Translate(root, -0.09, 1.08, 0.04), 0.55 - Math.sin(time * 3.2) * 0.1), 0.13, 0.22, 0.08);
      this.drawPart("sphere", leaf1, lightGreen, { spec: 0.5 });
      this.drawPart("sphere", leaf2, green, { spec: 0.45 });

      // Rounded Creamy Peach Face Plate
      const face = mat4Scale(mat4Translate(root, 0, 0.2, 0.45), 0.7, 0.6, 0.52);
      this.drawPart("sphere", face, peach, { spec: 0.22 });
      this.drawEyesAndFace(root, 0.24, 0.89, 0.24, 0.05, cheek, blinkScale, false);

      // Articulated Left & Right Arms + Orange Wristbands + Peach Hands
      const leftArm = mat4RotateX(mat4RotateZ(mat4Translate(root, -0.84, -0.08, 0.05), 0.42 + legSwing * 0.4), -legSwing * 0.5);
      this.drawPart("capsule", mat4Scale(mat4Translate(leftArm, 0, -0.18, 0), 0.34, 0.42, 0.34), green, { spec: 0.4 });
      this.drawPart("torus", mat4Scale(mat4Translate(leftArm, 0, -0.34, 0), 0.17, 0.34, 0.17), orange, { spec: 0.5 });
      this.drawPart("sphere", mat4Scale(mat4Translate(leftArm, 0, -0.46, 0), 0.17, 0.17, 0.17), peach, { spec: 0.3 });

      // Right Arm waves enthusiastically in true 3D!
      const rightWaveAngle = -2.35 + armWave * 0.85;
      const rightArm = mat4RotateX(mat4RotateZ(mat4Translate(root, 0.82, 0.04, 0.08), rightWaveAngle), 0.2 + waveBoost * 0.25);
      this.drawPart("capsule", mat4Scale(mat4Translate(rightArm, 0, -0.18, 0), 0.34, 0.42, 0.34), green, { spec: 0.4 });
      this.drawPart("torus", mat4Scale(mat4Translate(rightArm, 0, -0.34, 0), 0.17, 0.34, 0.17), orange, { spec: 0.5 });
      this.drawPart("sphere", mat4Scale(mat4Translate(rightArm, 0, -0.46, 0), 0.17, 0.17, 0.17), peach, { spec: 0.3 });

      // Articulated Legs + White/Orange Sport Sneakers
      [-1, 1].forEach((side) => {
        const leg = mat4RotateX(mat4Translate(root, side * 0.32, -0.88, 0), side * legSwing);
        this.drawPart("capsule", mat4Scale(mat4Translate(leg, 0, -0.1, 0), 0.3, 0.25, 0.3), green, { spec: 0.38 });
        this.drawPart("sphere", mat4Scale(mat4Translate(leg, 0, -0.28, 0.1), 0.22, 0.15, 0.3), white, { spec: 0.55 });
        this.drawPart("sphere", mat4Scale(mat4Translate(leg, 0, -0.34, 0.1), 0.23, 0.07, 0.31), orange, { spec: 0.5 });
      });
    }

    renderBibi(root, time, legSwing, armWave, waveBoost, blinkScale) {
      const orange = [1.0, 0.46, 0.14];
      const deepOrange = [0.85, 0.31, 0.06];
      const teal = [0.08, 0.72, 0.56];
      const white = [0.98, 0.98, 1.0];
      const cheek = [1.0, 0.42, 0.38];

      // Plump Glossy Tangerine Ball Body
      this.drawPart("sphere", mat4Scale(root, 0.94, 0.92, 0.9), orange, { spec: 0.52 });
      // Subtle lower sport belt stripe
      this.drawPart("thinTorus", mat4Scale(mat4Translate(root, 0, -0.36, 0), 0.87, 0.45, 0.84), deepOrange, { spec: 0.3 });

      // Iconic Emerald-Teal Athletic Headband + Front White Emblem + Fluttering Back Tails
      const band = mat4RotateX(mat4Translate(root, 0, 0.44, 0.02), 0.14);
      this.drawPart("torus", mat4Scale(band, 0.86, 1.35, 0.84), teal, { spec: 0.42 });
      this.drawPart("sphere", mat4Scale(mat4Translate(band, 0, 0.02, 0.88), 0.19, 0.11, 0.08), white, { spec: 0.7 });
      // Rear fluttering tails
      const flutter = Math.sin(time * 7.0) * 0.22;
      const tail1 = mat4Scale(mat4RotateZ(mat4RotateX(mat4Translate(band, -0.12, -0.05, -0.92), -0.6 + flutter), 0.3), 0.16, 0.34, 0.1);
      const tail2 = mat4Scale(mat4RotateZ(mat4RotateX(mat4Translate(band, 0.12, -0.08, -0.92), -0.8 - flutter), -0.35), 0.14, 0.3, 0.1);
      this.drawPart("capsule", tail1, teal, { spec: 0.4 });
      this.drawPart("capsule", tail2, [0.16, 0.86, 0.68], { spec: 0.4 });

      // Expressive Face
      this.drawEyesAndFace(root, 0.08, 0.85, 0.25, -0.14, cheek, blinkScale, false);

      // Energetic Articulated Orange Arms + Teal/White Wristbands
      const lArm = mat4RotateX(mat4RotateZ(mat4Translate(root, -0.9, -0.06, 0.05), 0.55 + legSwing * 0.5), -legSwing * 0.5);
      this.drawPart("capsule", mat4Scale(mat4Translate(lArm, 0, -0.16, 0), 0.32, 0.38, 0.32), orange, { spec: 0.48 });
      this.drawPart("torus", mat4Scale(mat4Translate(lArm, 0, -0.3, 0), 0.16, 0.35, 0.16), teal, { spec: 0.5 });
      this.drawPart("sphere", mat4Scale(mat4Translate(lArm, 0, -0.4, 0), 0.17, 0.17, 0.17), orange, { spec: 0.5 });

      const rArm = mat4RotateX(mat4RotateZ(mat4Translate(root, 0.9, 0.06, 0.08), -2.4 + armWave * 0.95), 0.25 + waveBoost * 0.25);
      this.drawPart("capsule", mat4Scale(mat4Translate(rArm, 0, -0.16, 0), 0.32, 0.38, 0.32), orange, { spec: 0.48 });
      this.drawPart("torus", mat4Scale(mat4Translate(rArm, 0, -0.3, 0), 0.16, 0.35, 0.16), teal, { spec: 0.5 });
      this.drawPart("sphere", mat4Scale(mat4Translate(rArm, 0, -0.4, 0), 0.17, 0.17, 0.17), orange, { spec: 0.5 });

      // Sprinting Sneakers
      [-1, 1].forEach((side) => {
        const leg = mat4RotateX(mat4Translate(root, side * 0.34, -0.86, 0), side * legSwing * 1.2);
        this.drawPart("capsule", mat4Scale(mat4Translate(leg, 0, -0.08, 0), 0.28, 0.22, 0.28), orange, { spec: 0.45 });
        this.drawPart("sphere", mat4Scale(mat4Translate(leg, 0, -0.26, 0.11), 0.23, 0.15, 0.32), white, { spec: 0.6 });
        this.drawPart("sphere", mat4Scale(mat4Translate(leg, 0, -0.32, 0.11), 0.24, 0.07, 0.33), teal, { spec: 0.55 });
      });
    }

    renderKiko(root, time, legSwing, armWave, waveBoost, blinkScale) {
      const sky = [0.22, 0.72, 0.92];
      const brightSky = [0.42, 0.85, 0.98];
      const cream = [1.0, 0.97, 0.86];
      const visorCol = [1.0, 0.58, 0.18];
      const feetCol = [1.0, 0.5, 0.22];
      const cheek = [1.0, 0.56, 0.62];

      // Adorable Plump Sky-Blue Penguin/Chick Body + Creamy Belly
      this.drawPart("sphere", mat4Scale(root, 0.88, 1.0, 0.84), sky, { spec: 0.45 });
      this.drawPart("sphere", mat4Scale(mat4Translate(root, 0, -0.22, 0.36), 0.62, 0.62, 0.54), cream, { spec: 0.22 });

      // Cute Top Cyan Feather Tuft
      const tuft1 = mat4Scale(mat4RotateZ(mat4Translate(root, -0.05, 1.04, 0.02), 0.25 + Math.sin(time * 3) * 0.08), 0.12, 0.24, 0.1);
      const tuft2 = mat4Scale(mat4RotateZ(mat4Translate(root, 0.09, 1.0, 0.04), -0.35), 0.1, 0.19, 0.09);
      this.drawPart("sphere", tuft1, brightSky, { spec: 0.5 });
      this.drawPart("sphere", tuft2, sky, { spec: 0.45 });

      // Iconic Glossy Tangerine 3D Sport Visor Cap
      const visorBase = mat4RotateX(mat4RotateZ(mat4Translate(root, 0, 0.58, 0.04), -0.06), -0.14);
      this.drawPart("torus", mat4Scale(visorBase, 0.78, 1.45, 0.76), visorCol, { spec: 0.62 });
      this.drawPart("visor", mat4Scale(visorBase, 0.96, 1.0, 0.98), visorCol, { spec: 0.68 });

      // Cute Beak + Blinking Eyes
      this.drawEyesAndFace(root, 0.24, 0.78, 0.25, 0.07, cheek, blinkScale, true);

      // Articulated Flapping 3D Flipper Wings
      const flap = Math.sin(time * 4.4) * 0.24;
      const lWing = mat4RotateZ(mat4Translate(root, -0.84, -0.04, 0.05), 0.48 + flap);
      this.drawPart("sphere", mat4Scale(mat4Translate(lWing, -0.06, -0.16, 0), 0.2, 0.44, 0.22), sky, { spec: 0.45 });

      const rWing = mat4RotateZ(mat4Translate(root, 0.84, 0.04, 0.08), -2.2 + armWave * 0.75 - flap * 0.5);
      this.drawPart("sphere", mat4Scale(mat4Translate(rWing, 0.06, -0.16, 0), 0.2, 0.44, 0.22), sky, { spec: 0.45 });

      // Cute Orange Paddling Webbed Feet
      [-1, 1].forEach((side) => {
        const foot = mat4RotateX(mat4Translate(root, side * 0.3, -0.96, 0.12), side * legSwing * 0.85 + Math.sin(time * 3 + side) * 0.1);
        this.drawPart("sphere", mat4Scale(foot, 0.22, 0.11, 0.3), feetCol, { spec: 0.5 });
      });
    }
  }

  window.SportMapCompanion3D = Companion3DRenderer;
})();
