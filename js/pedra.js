// Masonry for the castle: stone, flags, planks and slates painted in world space (stones run across the blocks instead of repeating on
// every block) and a volume of baked light: how much sky each spot sees and how much torchlight reaches it.
import * as THREE from '../lib/three.module.min.js';
import { VOX, MAT, NX, NY, NZ, OX, OZ } from './world.js';
const R = (a, b) => a + Math.random() * (b - a);
const canvas = (S, f) => { const cv = document.createElement('canvas'); cv.width = cv.height = S; f(cv.getContext('2d'), S); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const g3 = (l, r = 0, b = 0) => `rgb(${(l + r) | 0},${l | 0},${(l + b) | 0})`;
// one dressed stone: body, lit upper edge, shaded lower edge, pits
const stone = (c, x, y, w, h, l, r, b, S, k = 1) => {
  for (const ox of x + w > S ? [0, -S] : [0]) { const X = x + ox; c.fillStyle = g3(l, r, b); c.beginPath(); c.roundRect(X, y, w, h, 7 * k); c.fill(); c.save(); c.clip();
    const q = c.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(255,250,235,.34)'); q.addColorStop(0.16, 'rgba(255,250,235,.05)'); q.addColorStop(0.72, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(20,12,5,.42)'); c.fillStyle = q; c.fillRect(X, y, w, h);
    c.fillStyle = 'rgba(255,248,230,.2)'; c.fillRect(X, y, 5 * k, h); c.fillStyle = 'rgba(20,12,5,.26)'; c.fillRect(X + w - 6 * k, y, 6 * k, h);
    for (let i = 0; i < w * h / 700; i++) { const d = R(1, 5) * k; c.fillStyle = Math.random() < 0.55 ? `rgba(30,20,10,${R(0.05, 0.2)})` : `rgba(255,250,235,${R(0.05, 0.16)})`; c.beginPath(); c.ellipse(X + R(0, w), y + R(0, h), d * R(1, 2.4), d, R(0, 3), 0, 7); c.fill(); } c.restore(); }
};
let T = null;
export function stoneTextures() {
  if (T) return T;
  const wall = canvas(1024, (c, S) => { // 4 m: courses of half a metre, now and then two thin ones
    c.fillStyle = '#4f483d'; c.fillRect(0, 0, S, S); const rows = []; for (let y = 0; y < 8; y++) Math.random() < 0.25 ? rows.push([y * 128, 64], [y * 128 + 64, 64]) : rows.push([y * 128, 128]);
    for (const [y, h] of rows) { let x = R(0, 120); const end = x + S; while (x < end - 1) { let w = R(120, 290) * (h < 100 ? 0.8 : 1); if (end - x - w < 90) w = end - x; const v = Math.random(); stone(c, x % S, y + 4, w - 8, h - 8, v < 0.12 ? R(150, 165) : v > 0.88 ? R(212, 226) : R(176, 206), R(4, 16), R(-24, -8), S); x += w; } } });
  const floor = canvas(1024, (c, S) => { // 4 m: flags of one metre, worn smooth
    c.fillStyle = '#3b372f'; c.fillRect(0, 0, S, S); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const x = i * 256, y = k * 256, cut = Math.random(); const f = (a, b, w, h) => stone(c, a + 4, b + 4, w - 8, h - 8, R(178, 212), R(0, 8), R(-10, 2), S, 0.8); if (cut < 0.3) { f(x, y, 256, 120); f(x, y + 120, 256, 136); } else if (cut < 0.55) { f(x, y, 140, 256); f(x + 140, y, 116, 256); } else f(x, y, 256, 256); } });
  const wood = canvas(512, (c, S) => { for (let i = 0; i < 8; i++) { const y = i * 64, l = R(165, 215); c.fillStyle = g3(l, 18, -30); c.fillRect(0, y, S, 64); for (let k = 0; k < 26; k++) { c.strokeStyle = `rgba(60,30,8,${R(0.06, 0.24)})`; c.lineWidth = R(1, 3); c.beginPath(); const q = y + R(3, 61); c.moveTo(0, q); c.bezierCurveTo(S * 0.3, q + R(-5, 5), S * 0.7, q + R(-5, 5), S, q); c.stroke(); } c.fillStyle = 'rgba(25,12,4,.8)'; c.fillRect(0, y, S, 4); c.fillStyle = 'rgba(255,235,200,.22)'; c.fillRect(0, y + 4, S, 3); const e = R(0, S); c.fillStyle = 'rgba(25,12,4,.7)'; c.fillRect(e, y, 4, 64); } });
  const slate = canvas(512, (c, S) => { c.fillStyle = '#1b1e24'; c.fillRect(0, 0, S, S); for (let k = -1; k < 8; k++) for (let i = -1; i < 7; i++) { const w = S / 6, h = S / 8, x = i * w + (k & 1 ? w / 2 : 0), y = k * h, l = 150 + ((i + 6) % 6 * 37 + (k + 8) % 8 * 53) % 71; c.fillStyle = g3(l, -4, 8); c.beginPath(); c.roundRect(x + 2, y, w - 4, h + 14, [0, 0, 18, 18]); c.fill(); const q = c.createLinearGradient(0, y, 0, y + h + 14); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(0.35, 'rgba(0,0,0,.08)'); q.addColorStop(0.85, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = q; c.fill(); } });
  return T = { wall, floor, wood, slate };
}

// ---------- baked light ----------
const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export class LightField {
  constructor(world, torches, roofed) { this.roofed = roofed; this.w = world; this.n = [NX >> 1, NY >> 1, NZ >> 1]; const [a, b, c] = this.n; this.data = new Uint8Array(a * b * c * 4); const t = this.tex = new THREE.Data3DTexture(this.data, a, b, c); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    this.U = { lfT: { value: t }, lfO: { value: new THREE.Vector3(OX, 0, OZ) }, lfS: { value: new THREE.Vector3(NX * VOX, NY * VOX, NZ * VOX) }, lfF: { value: 1 } }; this.torches = torches; this.D = []; for (let i = 0; i < 22; i++) { const y = 0.12 + 0.86 * (i + 0.5) / 22, r = Math.sqrt(1 - y * y), p = i * 2.39996; this.D.push([Math.cos(p) * r, y, Math.sin(p) * r]); } this.bake(); }
  solid(i, j, k) { const m = this.w.mat[i + NX * (k + NZ * j)]; return m !== 0 && m !== MAT.GLASS; }
  bake() { const [A, B, C] = this.n; this.S = new Uint8Array(A * B * C); this.L = new Float32Array(A * B * C * 4); this.q = null; for (let c = 0; c < C; c++) for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) this.calc(a, b, c); for (let c = 0; c < C; c++) for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) this.write(a, b, c); this.tex.needsUpdate = true; }
  calc(a, b, c) { // the air of one metre: share of sky it sees, light of the torches in sight
    const [A, B] = this.n, e = a + A * (b + B * c), L = this.L; let n = 0, f = -1; for (let q = 0; q < 8; q++) { const i = a * 2 + (q & 1), j = b * 2 + ((q >> 1) & 1), k = c * 2 + (q >> 2); if (this.solid(i, j, k)) n++; else if (f < 0) f = q; } this.S[e] = n > 5 ? 1 : 0; L[e * 4] = L[e * 4 + 1] = L[e * 4 + 2] = L[e * 4 + 3] = 0; if (n > 5) return;
    const x = a * 2 + (f & 1) + 0.5, y = b * 2 + ((f >> 1) & 1) + 0.5, z = c * 2 + (f >> 2) + 0.5; let sky = 0; for (const [u, v, w] of this.D) { let X = x, Y = y, Z = z, ok = 1; for (let s = 0; s < 90; s++) { X += u; Y += v; Z += w; if (X < 0 || Z < 0 || X >= NX || Z >= NZ || Y >= NY) break; if (this.solid(X | 0, Y | 0, Z | 0) || this.roofed && this.roofed(X, Y, Z)) { ok = 0; break; } } sky += ok; } L[e * 4 + 3] = sky / this.D.length;
    const px = OX + x * VOX, py = y * VOX, pz = OZ + z * VOX; for (const t of this.torches) { if (t.off) continue; const dx = t.x - px, dy = t.y - py, dz = t.z - pz, D = Math.hypot(dx, dy, dz), r = t.r || 7; if (D > r) continue; const N = Math.ceil(D / 0.4); let ok = 1; for (let s = 1; s < N; s++) { const q = s / N; if (this.solid(((px + dx * q - OX) / VOX) | 0, ((py + dy * q) / VOX) | 0, ((pz + dz * q - OZ) / VOX) | 0)) { ok = 0.12; break; } } const k = (1 - D / r) ** 2 / (0.35 + D * 0.32) * (t.k || 1) * ok; L[e * 4] += k; L[e * 4 + 1] += k * 0.55; L[e * 4 + 2] += k * 0.2; }
  }
  write(a, b, c) { // walls take the light of the air beside them, so that nothing goes black at the seams
    const [A, B, C] = this.n, S = this.S, L = this.L, id = (x, y, z) => x + A * (y + B * z), e = id(a, b, c), d = this.data; let o0 = L[e * 4], o1 = L[e * 4 + 1], o2 = L[e * 4 + 2], o3 = L[e * 4 + 3]; if (S[e]) { let n = 0; o0 = o1 = o2 = o3 = 0; for (const [u, v, w] of NB) { const x = a + u, y = b + v, z = c + w; if (x < 0 || y < 0 || z < 0 || x >= A || y >= B || z >= C) continue; const f = id(x, y, z); if (S[f]) continue; o0 += L[f * 4]; o1 += L[f * 4 + 1]; o2 += L[f * 4 + 2]; o3 += L[f * 4 + 3]; n++; } if (n) { o0 /= n; o1 /= n; o2 /= n; o3 /= n; } } d[e * 4] = Math.min(255, o0 / (1 + o0 * 0.28) * 110); d[e * 4 + 1] = Math.min(255, o1 / (1 + o1 * 0.28) * 110); d[e * 4 + 2] = Math.min(255, o2 / (1 + o2 * 0.28) * 110); d[e * 4 + 3] = Math.min(255, o3 * 255);
  }
  touch(x, y, z, r = 5) { const a = (x - OX) | 0, b = y | 0, c = (z - OZ) | 0, T = this.wait || (this.wait = [99, 99, 99, 0, 0, 0]); [a, b, c].forEach((v, i) => { T[i] = Math.max(0, Math.min(T[i], v - r | 0)); T[i + 3] = Math.min(this.n[i] - 1, Math.max(T[i + 3], v + r | 0)); }); }
  step(budget = 2.5) { // after a hole is torn the light comes in, a little every frame
    if (!this.q) { if (!this.wait) return; this.q = this.wait; this.wait = null; this.i = 0; } const [x0, y0, z0, x1, y1, z1] = this.q, w = x1 - x0 + 1, h = y1 - y0 + 1, n = w * h * (z1 - z0 + 1), t = performance.now(); let k = 0; while (this.i < n && k++ < 900) { const i = this.i++; this.calc(x0 + i % w, y0 + ((i / w) | 0) % h, z0 + ((i / (w * h)) | 0)); if ((k & 15) === 0 && performance.now() - t > budget) break; } if (this.i < n) return; for (let c = z0; c <= z1; c++) for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) this.write(a, b, c); this.tex.needsUpdate = true; this.q = null;
  }
  // o.map: 'stone' (walls and flags by the direction of the face), 'wood', or null to keep the material's own look
  patch(m, o = {}) {
    const old = m.onBeforeCompile, U = this.U, X = o.map ? stoneTextures() : null; m.onBeforeCompile = (sh, r) => {
      if (old) old.call(m, sh, r); Object.assign(sh.uniforms, U); if (X) { sh.uniforms.tW = { value: o.map === 'wood' ? X.wood : X.wall }; sh.uniforms.tF = { value: o.map === 'wood' ? X.wood : X.floor }; }
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP, vWN;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.0); vec3 n = objectNormal;\n#ifdef USE_INSTANCING\nq = instanceMatrix * q; n = mat3(instanceMatrix) * n;\n#endif\nvWP = (modelMatrix * q).xyz; vWN = normalize(mat3(modelMatrix) * n); }');
      let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP, vWN; precision highp sampler3D; uniform sampler3D lfT; uniform vec3 lfO, lfS;' + (X ? ' uniform sampler2D tW, tF;' : ''));
      if (X) f = f.replace('#include <map_fragment>', `{ vec3 a = abs(vWN); vec4 tx; ${o.map === 'wood' ? 'if (a.y > 0.5) tx = texture2D(tF, vWP.xz / 2.0); else if (a.x > a.z) tx = texture2D(tW, vWP.zy / 2.0); else tx = texture2D(tW, vWP.xy / 2.0);' : 'if (a.y > 0.6) tx = texture2D(tF, vWP.xz / 4.0); else if (a.x > a.z) tx = texture2D(tW, vec2(vWP.z, vWP.y) / 4.0); else tx = texture2D(tW, vec2(vWP.x + 1.7, vWP.y) / 4.0);'} diffuseColor *= tx; }` + (f.includes('ck.a') ? '' : ''));
      f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ vec4 lf = texture(lfT, (vWP + vWN * 0.55 - lfO) / lfS); vec3 e = (vWP - lfO) / lfS; float out1 = step(e.x, 0.0) + step(1.0, e.x) + step(e.z, 0.0) + step(1.0, e.z) + step(1.0, e.y); if (out1 > 0.5) lf = vec4(0.0, 0.0, 0.0, 1.0); float sky = lf.a; reflectedLight.indirectDiffuse *= mix(0.2, 1.25, smoothstep(0.0, 0.6, sky)) * mix(0.75, 1.0, 0.5 + 0.5 * vWN.y); reflectedLight.indirectSpecular *= mix(0.08, 1.0, sky); reflectedLight.indirectDiffuse += diffuseColor.rgb * lf.rgb * 1.25; }');
      sh.fragmentShader = f;
    }; m.customProgramCacheKey = () => 'lf' + (o.map || '') + (old ? 'd' : ''); m.needsUpdate = true; return m;
  }
}
