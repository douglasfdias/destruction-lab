// Castle dragon: lofted body with a scale texture, crouched and roaring, wings up. Feet at y 0, looks to +z.
import * as THREE from '../lib/three.module.min.js';
const TAU = Math.PI * 2, V = a => new THREE.Vector3(...a), mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
const smooth = (arr, u) => { const q = u * (arr.length - 1), k = Math.min(arr.length - 2, q | 0), f = q - k; return arr[k] + (arr[k + 1] - arr[k]) * f * f * (3 - 2 * f); };
export function dragonMesh() {
  let P = [], C = [], U = []; const parts = [], c = new THREE.Color(), d = new THREE.Color(), cut = piv => { parts.push([P, C, U, piv]); P = []; C = []; U = []; };
  const vert = (p, col, u, v) => { P.push(p.x, p.y, p.z); C.push(col.r, col.g, col.b); U.push(u, v); };
  const tri = (a, b, e, ca, cb = ca, ce = ca, ua = [0, 0], ub = ua, ue = ua) => { vert(a, ca, ...ua); vert(b, cb, ...ub); vert(e, ce, ...ue); };
  // tube along a curve: w and h radii, col(angle, u); angle PI/2 is the top (the back)
  const tube = (pts, w, h, col, n = 30, seg = 16) => {
    const cv = new THREE.CatmullRomCurve3(pts.map(V)), len = cv.getLength(), rings = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, o = cv.getPointAt(u), t = cv.getTangentAt(u), side = new THREE.Vector3().crossVectors(V([0, 1, 0]), t);
      if (side.lengthSq() < 0.04) side.set(1, 0, 0); side.normalize(); const up = new THREE.Vector3().crossVectors(t, side).normalize();
      const rw = smooth(w, u), rh = smooth(h, u), r = [];
      for (let j = 0; j <= seg; j++) { const a = j / seg * TAU; r.push({ p: o.clone().addScaledVector(side, Math.cos(a) * rw).addScaledVector(up, Math.sin(a) * rh), c: new THREE.Color(col(Math.sin(a), u)), uv: [u * len * 1.25, j / seg * Math.max(2, Math.round((w[w.length >> 1] + h[h.length >> 1]) * 4))] }); }
      rings.push(r);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const A = rings[i][j], B = rings[i + 1][j], D = rings[i][j + 1], E = rings[i + 1][j + 1]; tri(A.p, D.p, B.p, A.c, D.c, B.c, A.uv, D.uv, B.uv); tri(D.p, E.p, B.p, D.c, E.c, B.c, D.uv, E.uv, B.uv); }
  };
  // hard spike or claw: base point, tip, radius
  const spike = (a, b, r, col, col2 = col) => { const A = V(a), B = V(b), t = B.clone().sub(A).normalize(), s = new THREE.Vector3().crossVectors(t, Math.abs(t.y) > 0.9 ? V([1, 0, 0]) : V([0, 1, 0])).normalize(), q = new THREE.Vector3().crossVectors(t, s); const ring = []; for (let j = 0; j < 6; j++) { const g = j / 6 * TAU; ring.push(A.clone().addScaledVector(s, Math.cos(g) * r).addScaledVector(q, Math.sin(g) * r)); } const ca = new THREE.Color(col), cb = new THREE.Color(col2); for (let j = 0; j < 6; j++) tri(ring[j], ring[(j + 1) % 6], B, ca, ca, cb); };
  const BACK = 0x2b0b0d, SIDE = 0x7d1712, BELLY = 0xc79552, HORN = 0x1d1512, TIP = 0xe8d8b4;
  const skin = (y) => y > 0 ? c.set(SIDE).lerp(d.set(BACK), Math.min(1, y * 1.1)).getHex() : y < -0.55 ? BELLY : c.set(SIDE).getHex();
  const belly = (y, u) => y < -0.5 ? ((u * 34 | 0) % 2 ? BELLY : 0xb07e40) : skin(y);
  // tail curled round, body low at the front, neck in an S ending with the head thrust forward
  const spine = [[5.2, 0.3, 1.2], [5.6, 0.35, -1.4], [3.8, 0.5, -3.4], [1.2, 1.3, -3.6], [0, 2.3, -2.2]];
  tube(spine, [0.05, 0.2, 0.4, 0.62, 1.05], [0.05, 0.2, 0.42, 0.66, 1.05], belly, 40);
  const torso = [[0, 2.3, -2.3], [0, 2.5, -0.9], [0, 2.75, 0.5], [0, 3.15, 1.4]];
  tube(torso, [1.03, 1.35, 1.45, 0.9], [1.05, 1.3, 1.55, 0.95], belly, 24, 20);
  const neck = [[0, 3.05, 1.2], [0, 4.3, 2.0], [0, 5.35, 1.85], [0, 5.9, 2.7], [0, 5.55, 3.7]];
  tube(neck, [0.95, 0.66, 0.52, 0.46, 0.46], [1.0, 0.7, 0.55, 0.5, 0.5], belly, 36);
  // back plates
  { const cv = new THREE.CatmullRomCurve3([...spine.slice(1), ...torso.slice(1), ...neck.slice(1)].map(V)); for (let i = 1; i < 34; i++) { const u = i / 34, p = cv.getPointAt(u), t = cv.getTangentAt(u), up = new THREE.Vector3().crossVectors(t, V([1, 0, 0])).negate().normalize(); if (up.y < 0) up.negate(); const rad = smooth([0.2, 0.45, 0.75, 1.2, 1.45, 1.0, 0.6, 0.5, 0.45], u), h = 0.35 + 0.55 * Math.sin(u * Math.PI); const base = p.clone().addScaledVector(up, rad * 0.9), tip = base.clone().addScaledVector(up, h).addScaledVector(t, -h * 0.8); spike(base.toArray(), tip.toArray(), 0.1 + h * 0.14, HORN, 0x6a4a34); } }
  spike([5.2, 0.3, 1.1], [4.5, 0.55, 2.9], 0.42, SIDE, HORN); spike([5.2, 0.3, 1.1], [5.9, 0.5, 2.3], 0.25, SIDE, HORN);
  // head: a wedge skull, brow ridges, jaws wide open
  const H = [0, 5.55, 3.55];
  const K = 1.35, at = (x, y, z) => [H[0] + x * K, H[1] + y * K, H[2] + z * K];
  tube([at(0, 0.05, -0.35), at(0, 0.22, 0.25), at(0, 0.2, 0.9), at(0, 0.18, 1.6), at(0, 0.22, 2.05)], [0.45, 0.72, 0.42, 0.3, 0.12].map(q => q * K), [0.45, 0.45, 0.25, 0.19, 0.1].map(q => q * K), y => skin(y > -0.3 ? y : 0.1), 26, 10);
  tube([at(0, -0.12, 0), at(0, -0.48, 0.55), at(0, -0.82, 1.15), at(0, -1.0, 1.7)], [0.46, 0.38, 0.25, 0.1].map(q => q * K), [0.26, 0.19, 0.13, 0.07].map(q => q * K), y => y > 0.4 ? 0x3a0705 : y < -0.3 ? BELLY : SIDE, 18, 10);
  tube([at(0, -0.1, 0.1), at(0, -0.45, 0.7), at(0, -0.6, 1.2), at(0, -0.6, 1.55)], [0.2, 0.17, 0.11, 0.02].map(q => q * K), [0.07, 0.06, 0.05, 0.02].map(q => q * K), () => 0xd8506a, 14, 8); // tongue
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) { const z = 0.55 + i * 0.22, w = 0.44 - i * 0.045, big = i === 1 || i === 6; spike(at(s * w, 0.04, z), at(s * w * 1.04, big ? -0.5 : -0.24, z + 0.06), 0.065 * K, TIP); }
    for (let i = 0; i < 6; i++) { const z = 0.5 + i * 0.22, w = 0.34 - i * 0.04, y = -0.3 - i * 0.14, big = i === 5; spike(at(s * w, y, z), at(s * w * 1.05, y + (big ? 0.42 : 0.2), z), 0.055 * K, TIP); }
    spike(at(s * 0.42, 0.45, 0.1), at(s * 0.62, 0.62, 0.95), 0.2 * K, BACK, HORN); // brow
    tube([at(s * 0.42, 0.45, 0), at(s * 0.75, 0.95, -0.6), at(s * 0.95, 1.15, -1.35), at(s * 1.0, 1.65, -1.95)], [0.22, 0.16, 0.1, 0.01].map(q => q * K), [0.22, 0.16, 0.1, 0.01].map(q => q * K), (y, u) => u > 0.6 ? TIP : HORN, 14, 8);
    tube([at(s * 0.55, 0.15, -0.05), at(s * 1.05, 0.3, -0.55), at(s * 1.35, 0.55, -1.1)], [0.16, 0.1, 0.01].map(q => q * K), [0.16, 0.1, 0.01].map(q => q * K), (y, u) => u > 0.6 ? TIP : HORN, 10, 8);
    for (let i = 0; i < 4; i++) spike(at(s * 0.55, -0.15 - i * 0.07, 0.1 + i * 0.22), at(s * (1.05 - i * 0.1), -0.3 - i * 0.1, -0.5 + i * 0.2), 0.1 * K, SIDE, TIP);
    spike(at(s * 0.14, 0.34, 1.85), at(s * 0.2, 0.62, 1.7), 0.08 * K, HORN);
  }
  // legs: thick thighs, bent, big clawed feet
  const body = [];
  for (const s of [-1, 1]) {
    tube([[s * 0.8, 2.6, -1.7], [s * 1.75, 2.0, -0.7]], [0.8, 0.45], [0.95, 0.5], skin, 10);
    tube([[s * 1.75, 2.0, -0.7], [s * 1.7, 1.0, -1.9], [s * 1.75, 0.25, -1.2]], [0.45, 0.24, 0.24], [0.45, 0.24, 0.2], skin, 14, 10);
    tube([[s * 0.9, 3.0, 0.9], [s * 1.9, 2.2, 0.8]], [0.65, 0.36], [0.75, 0.4], skin, 10);
    tube([[s * 1.9, 2.2, 0.8], [s * 1.95, 1.15, 1.9], [s * 1.9, 0.25, 2.1]], [0.36, 0.24, 0.24], [0.38, 0.24, 0.2], skin, 14, 10);
    for (const [x, z] of [[1.75, -1.1], [1.9, 2.2]]) for (const o of [-0.36, 0, 0.36]) { tube([[s * x, 0.25, z], [s * x + o, 0.24, z + 0.45], [s * x + o * 1.3, 0.2, z + 0.75]], [0.2, 0.14, 0.11], [0.18, 0.14, 0.1], skin, 6, 8); spike([s * x + o * 1.3, 0.24, z + 0.72], [s * x + o * 1.55, 0.02, z + 1.2], 0.09, HORN, TIP); }
    body.push([P, C, U]); P = []; C = []; U = [];
    // wing: raised high, long fingers, scalloped skin
    const S = [s * 1.0, 3.8, 0.4], E = [s * 3.4, 6.2, -0.6], W = [s * 4.4, 8.8, 0.3];
    const F = [[s * 10.6, 10.6, -1.0], [s * 11.0, 6.8, -1.9], [s * 9.0, 4.0, -2.4], [s * 5.6, 2.9, -2.6]], I = [s * 1.0, 3.0, -1.6];
    tube([S, E, W], [0.45, 0.26, 0.19], [0.45, 0.26, 0.19], () => SIDE, 16, 10);
    spike(W, [s * 4.2, 9.9, 0.9], 0.2, HORN, TIP); spike(E, [s * 3.9, 6.3, 0.2], 0.16, HORN, TIP);
    for (const f of F) tube([W, mix(W, f, 0.5).map((q, i) => q + [s * 0.1, 0.45, 0.1][i]), f], [0.17, 0.1, 0.015], [0.17, 0.1, 0.015], () => BACK, 14, 7);
    const dark = new THREE.Color(0x3c0b0a), lite = new THREE.Color(0xb8481f), N = 10;
    const sheet = (o, a, b, sag) => { // fan from o to the edge a-b, which curves towards o
      const col = r => dark.clone().lerp(lite, Math.sin(r * Math.PI * 0.75));
      const pt = (t, r) => { const e = mix(mix(a, b, t), o, Math.sin(t * Math.PI) * sag), p = V(mix(o, e, r)); p.z -= Math.sin(t * Math.PI) * Math.sin(r * Math.PI * 0.8) * 0.55; return p; };
      for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const t0 = i / N, t1 = (i + 1) / N, r0 = j / 6, r1 = (j + 1) / 6, A = pt(t0, r0), B = pt(t1, r0), D = pt(t0, r1), E2 = pt(t1, r1); const c0 = col(r0).multiplyScalar(i < 1 ? 0.7 : 1), c1 = col(r1).multiplyScalar(i < 1 ? 0.7 : 1); tri(A, B, D, c0, c0, c1); tri(B, E2, D, c0, c1, c1); }
    };
    for (let i = 0; i < 3; i++) sheet(W, F[i], F[i + 1], 0.24); sheet(E, F[3], I, 0.2);
    tri(V(E), V(W), V(F[3]), dark, dark, lite); tri(V(S), V(E), V(I), dark, dark, lite); cut(V(S));
  }
  P = []; C = []; U = []; for (const [a, b, e] of body) { for (const q of a) P.push(q); for (const q of b) C.push(q); for (const q of e) U.push(q); }
  const mk = (p, col, uv) => { for (let i = 0; i < uv.length; i += 2) if (!uv[i] && !uv[i + 1]) { uv[i] = 0.16; uv[i + 1] = 0.87; } /* the skin of the wings samples one light texel */ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  // scales
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, 128, 128);
  for (let col = 5; col >= -1; col--) for (let row = -1; row <= 4; row++) { const px = col * 26 - 2, py = row * 32 + (col & 1) * 16, q = x.createRadialGradient(px + 8, py + 16, 2, px + 12, py + 16, 24); q.addColorStop(0, '#fff'); q.addColorStop(0.75, '#c4c4c4'); q.addColorStop(1, '#555'); x.fillStyle = q; x.beginPath(); x.moveTo(px - 6, py); x.quadraticCurveTo(px + 40, py + 2, px + 36, py + 16); x.quadraticCurveTo(px + 40, py + 30, px - 6, py + 32); x.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, bumpMap: tex, bumpScale: 2.5, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide, emissive: 0x2a0502 });
  const uT = { value: 0 }, skinM = mat.clone(); mat.onBeforeCompile = sh => { sh.uniforms.uT = uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat tl = max(0.0, -position.z - 2.0); transformed.x += sin(uT * 1.7 + position.z * 0.7) * tl * 0.28; transformed.y += sin(uT * 1.1 + position.z * 0.5) * tl * 0.06;'); };
  const out = new THREE.Group(), solid = new THREE.Mesh(mk(P, C, U), mat); solid.castShadow = solid.receiveShadow = true; out.add(solid);
  const wings = parts.map(([p, col, uv, piv]) => { for (let i = 0; i < p.length; i += 3) { p[i] -= piv.x; p[i + 1] -= piv.y; p[i + 2] -= piv.z; } const w = new THREE.Mesh(mk(p, col, uv), skinM); w.position.copy(piv); w.castShadow = w.receiveShadow = true; out.add(w); return w; });
  // burning eyes and the glow in the throat
  const eye = new THREE.MeshBasicMaterial({ color: 0xffd21c }), slit = new THREE.MeshBasicMaterial({ color: 0x140500 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.19 * 1.35, 12, 8), eye); e.position.set(s * 0.7, H[1] + 0.4, H[2] + 0.7); e.scale.set(0.7, 0.75, 1.1); out.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(0.11 * 1.35, 8, 8), slit); p.position.set(s * 0.835, H[1] + 0.4, H[2] + 0.8); p.scale.set(0.45, 1.25, 0.5); out.add(p); }
  { const k = document.createElement('canvas'); k.width = k.height = 64; const y = k.getContext('2d'), q = y.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,240,170,1)'); q.addColorStop(0.3, 'rgba(255,130,20,.7)'); q.addColorStop(1, 'rgba(255,60,0,0)'); y.fillStyle = q; y.fillRect(0, 0, 64, 64); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(0, H[1] - 0.27, H[2] + 0.75); s.scale.setScalar(1.7); out.add(s); out.userData.glow = s; }
  out.userData.wings = wings; out.userData.uT = uT; out.userData.mouth = V([0, H[1] - 0.3, H[2] + 1.6]); return out;
}
