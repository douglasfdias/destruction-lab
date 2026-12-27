// What a shot or a thrown charge touches is the model one sees, not the plain block behind it: a ray against the triangles of the
// pieces near it. item: { parts: [[positions attribute, first vertex, vertices]], off(): no longer there, cells: blocks it stands for, mat, piece }
import * as THREE from '../lib/three.module.min.js';
import { cellCenter } from './world.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), u = V3(0, 0, 0);
export class Surface {
  constructor(world, items) {
    this.w = world; this.id = 0; const G = this.G = new Map(); for (const p of items) {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const [at, a, n] of p.parts) { const A = at.array; for (let i = a * 3; i < (a + n) * 3; i++) { const k = i % 3; if (A[i] < mn[k]) mn[k] = A[i]; if (A[i] > mx[k]) mx[k] = A[i]; } } p.mid = mn.map((v, i) => (v + mx[i]) / 2); p.ext = mn.map((v, i) => (mx[i] - v) / 2 + 0.001); p.id = 0;
      const lo = mn.map(v => Math.floor(v / 2)), hi = mx.map(v => Math.floor(v / 2)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = this.key(x, y, z); let l = G.get(k); if (!l) G.set(k, l = []); l.push(p); }
    }
  }
  key(x, y, z) { return x + 64 + 128 * (y + 8 + 64 * (z + 64)); }
  ray(o, d, maxT) {
    const id = ++this.id, O = [o.x, o.y, o.z], V = [d.x, d.y, d.z], S = V.map(v => Math.sign(v) || 1), D = V.map(v => Math.abs(v) || 1e-9), I = O.map(v => Math.floor(v / 2)), T = I.map((v, i) => (S[i] > 0 ? (v + 1) * 2 - O[i] : O[i] - v * 2) / D[i]); let bt = maxT, bp = null, bx0 = 0, by0 = 0, bz0 = 0, t = 0;
    for (let n = 0; n < 160 && t <= bt; n++) {
      if (I[1] < -7 && S[1] < 0 || I[1] > 40 && S[1] > 0 || I[0] * S[0] > 50 || I[2] * S[2] > 50) break;
      const l = I[1] >= -8 && I[1] < 56 && Math.abs(I[0]) < 64 && Math.abs(I[2]) < 64 && this.G.get(this.key(I[0], I[1], I[2])); if (l) for (const p of l) {
        if (p.id === id) continue; p.id = id; if (p.off()) continue; let a = 0, b = bt; for (let i = 0; i < 3 && a <= b; i++) { const c = p.mid[i] - O[i], e = p.ext[i], v = V[i]; if (Math.abs(v) < 1e-9) { if (Math.abs(c) > e) a = 1e9; continue; } const q = (c - e) / v, r = (c + e) / v; a = Math.max(a, Math.min(q, r)); b = Math.min(b, Math.max(q, r)); } if (a > b) continue;
        for (const [at, s, m] of p.parts) { const A = at.array; for (let i = s * 3, z = (s + m) * 3; i < z; i += 9) {
          const x0 = A[i], y0 = A[i + 1], z0 = A[i + 2], ax = A[i + 3] - x0, ay = A[i + 4] - y0, az = A[i + 5] - z0, bx = A[i + 6] - x0, by = A[i + 7] - y0, bz = A[i + 8] - z0, nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, dn = d.x * nx + d.y * ny + d.z * nz; if (p.both ? Math.abs(dn) < 1e-9 : dn > -1e-9) continue; // from outside only: whatever is already in passes through
          const px = o.x - x0, py = o.y - y0, pz = o.z - z0, tt = -(px * nx + py * ny + pz * nz) / dn; if (tt < 0 || tt >= bt) continue; const qx = px + d.x * tt, qy = py + d.y * tt, qz = pz + d.z * tt, aa = ax * ax + ay * ay + az * az, ab = ax * bx + ay * by + az * bz, bb = bx * bx + by * by + bz * bz, qa = qx * ax + qy * ay + qz * az, qb = qx * bx + qy * by + qz * bz, den = aa * bb - ab * ab, e = (bb * qa - ab * qb) / den, f = (aa * qb - ab * qa) / den; if (e < -1e-4 || f < -1e-4 || e + f > 1.0001) continue; const k = dn > 0 ? -1 : 1; bt = tt; bp = p; bx0 = nx * k; by0 = ny * k; bz0 = nz * k; } }
      }
      const i = T[0] < T[1] ? (T[0] < T[2] ? 0 : 2) : T[1] < T[2] ? 1 : 2; t = T[i]; T[i] += 2 / D[i]; I[i] += S[i];
    }
    if (!bp) return null; const point = V3(d.x, d.y, d.z).multiplyScalar(bt).add(o), M = this.w.mat; let cell = -1, bd = 1e9; if (bp.cells) for (const c of bp.cells) if (M[c]) { const e = cellCenter(c, u).distanceToSquared(point); if (e < bd) { bd = e; cell = c; } }
    return { cell, t: bt, normal: V3(bx0, by0, bz0).normalize(), point, mat: bp.own || cell < 0 ? bp.mat : M[cell], piece: bp.piece || null, smooth: true };
  }
}
