// The quay of the "Porto" scene: a floor that breaks open, the stacks of containers in the yard behind it, and rails that stop the player
import * as THREE from '../lib/three.module.min.js';
import { MAT } from './world.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), GREY = [0x8b8c90, 0x7c7d82, 0x96979a];

export class Quay { // height field of concrete, x -96..96, from the edge of the water to z 34
  constructor(P, map, z0) {
    this.P = P; this.g = P.g; this.res = 0.8; this.x0 = -96; this.z0 = z0; const n = this.n = 241, m = this.m = Math.round((34 - z0) / this.res) + 1; this.h = new Float32Array(n * m); this.base = new Float32Array(n * m); this.gone = new Uint8Array(n * m);
    const G = this.geo = new THREE.BufferGeometry(), p = new Float32Array(n * m * 3), u = new Float32Array(n * m * 2), c = new Float32Array(n * m * 3).fill(1), ix = [];
    for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const a = i + k * n, x = this.x0 + i * this.res, z = z0 + k * this.res; p[a * 3] = x; p[a * 3 + 2] = z; u[a * 2] = (x + 32) / 64; u[a * 2 + 1] = 1 - (z - z0) / 64; if (i < n - 1 && k < m - 1) ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('uv', new THREE.BufferAttribute(u, 2)); G.setAttribute('color', new THREE.BufferAttribute(c, 3)); G.setIndex(ix); G.computeVertexNormals();
    this.mat = new THREE.MeshStandardMaterial({ map, roughness: 0.92, vertexColors: true }); this.mesh = new THREE.Mesh(G, this.mat); this.mesh.receiveShadow = true; this.mesh.userData.keep = true; this.mesh.frustumCulled = false; P.group.add(this.mesh);
    // broken slabs around the holes
    this.slabs = P.inst(new THREE.BoxGeometry(1, 1, 1), 220, new THREE.MeshStandardMaterial({ roughness: 0.95 })); this.slabs.userData.keep = true; this.sn = 0; this.o = new THREE.Object3D(); this.o.scale.set(0, 0, 0); this.o.updateMatrix(); for (let i = 0; i < 220; i++) { this.slabs.setMatrixAt(i, this.o.matrix); this.slabs.setColorAt(i, new THREE.Color(GREY[i % 3])); }
  }
  at(x, z) { const n = this.n, a = (x - this.x0) / this.res, b = (z - this.z0) / this.res; if (a < 0 || b < 0 || a >= n - 1 || b >= this.m - 1) return 0; const i = a | 0, k = b | 0, s = a - i, t = b - k, h = this.h, q = i + k * n; return (h[q] * (1 - s) + h[q + 1] * s) * (1 - t) + (h[q + n] * (1 - s) + h[q + n + 1] * s) * t; }
  slab(x, z, y, s = 1) { const o = this.o; o.position.set(x, y, z); o.rotation.set(R(-0.4, 0.4), R(0, 3), R(-0.4, 0.4)); o.scale.set(R(0.7, 1.5) * s, 0.24, R(0.6, 1.2) * s); o.updateMatrix(); this.slabs.setMatrixAt(this.sn++ % 220, o.matrix); this.slabs.instanceMatrix.needsUpdate = true; }
  set(a) { // colour by depth: dusty concrete, then earth
    const p = this.geo.attributes.position, c = this.geo.attributes.color, d = this.h[a]; p.setY(a, d); if (d < -0.08) { const k = Math.min(1, -d / 0.9), j = 0.82 + (a * 37 % 11) / 50; c.setXYZ(a, (0.8 - 0.28 * k) * j, (0.78 - 0.4 * k) * j, (0.74 - 0.48 * k) * j); }
  }
  done() { const G = this.geo; G.attributes.position.needsUpdate = G.attributes.color.needsUpdate = true; G.computeVertexNormals(); this.g.world.dirty = true; }
  edge(z) { return Math.min(1, Math.max(0, (z - this.z0 - 0.9) / 2.2)); } // the wall by the water holds
  crater(x, z, r, depth) {
    if (z < this.z0 - r) return; const n = this.n, q = this.res; r = Math.max(1.25, r * 1.15); depth = Math.min(3.2, depth * 1.7 + 0.25); let hit = false;
    for (let k = Math.max(0, Math.floor((z - r - this.z0) / q)); k <= Math.min(this.m - 2, Math.ceil((z + r - this.z0) / q)); k++) for (let i = Math.max(1, Math.floor((x - r - this.x0) / q)); i <= Math.min(n - 2, Math.ceil((x + r - this.x0) / q)); i++) { const px = this.x0 + i * q, pz = this.z0 + k * q, d = Math.hypot(px - x, pz - z) / r; if (d >= 1) continue; const a = i + k * n; this.h[a] = Math.max(-3.4, this.h[a] - depth * (1 - d * d) * R(0.8, 1.15) * this.edge(pz)); this.set(a); hit = true; }
    if (!hit) return; this.done(); const s = Math.min(12, 3 + Math.round(r * 1.8)); for (let i = 0; i < s; i++) { const a = R(0, 6.283), e = r * R(0.85, 1.15), sx = x + Math.cos(a) * e, sz = z + Math.sin(a) * e; if (sz > this.z0 + 1) this.slab(sx, sz, this.at(sx, sz) + 0.06, Math.min(1.2, 0.5 + r * 0.14)); }
    for (let i = 0; i < Math.min(9, 2 + r * 1.5); i++) this.g.physics.spawnDebris(MAT.CONCRETE, V3(x + R(-r, r) * 0.6, 0.3, Math.max(this.z0 + 0.6, z + R(-r, r) * 0.6)), V3(R(-3, 3), R(3, 7), R(-3, 3)), V3(R(0.6, 1.5), R(0.3, 0.6), R(0.6, 1.3)), GREY[i % 3], {});
    this.g.physics.wakeNear(V3(x, 0, z), r + 4);
  }
  scorch(x, z, r) { const n = this.n, q = this.res, c = this.geo.attributes.color; r = Math.max(r, 0.9); for (let k = Math.max(0, Math.floor((z - r - this.z0) / q)); k <= Math.min(this.m - 1, Math.ceil((z + r - this.z0) / q)); k++) for (let i = Math.max(0, Math.floor((x - r - this.x0) / q)); i <= Math.min(n - 1, Math.ceil((x + r - this.x0) / q)); i++) { const d = Math.hypot(this.x0 + i * q - x, this.z0 + k * q - z) / r; if (d < 1) { const a = i + k * n, f = 1 - 0.5 * (1 - d); c.setXYZ(a, c.getX(a) * f, c.getY(a) * f, c.getZ(a) * f); } } c.needsUpdate = true; }
  swept(at) { // the supreme punch ploughs a trench: deeper in the middle, nothing left standing above the ground
    const n = this.n, m = this.m, G = this.gone, q = V3(0, 0, 0), fresh = []; for (let k = 1; k < m; k++) for (let i = 0; i < n; i++) { const a = i + k * n; if (G[a]) continue; q.set(this.x0 + i * this.res, 0, this.z0 + k * this.res); if (at(q)) { G[a] = 1; fresh.push(a); } }
    if (!fresh.length) return; const D = this.D || (this.D = new Uint8Array(n * m)); for (let a = 0; a < n * m; a++) D[a] = G[a] ? 6 : 0;
    for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const a = i + k * n; if (D[a]) D[a] = Math.min(D[a], 1 + Math.min(i ? D[a - 1] : 6, k ? D[a - n] : 0)); } for (let k = m - 1; k >= 0; k--) for (let i = n - 1; i >= 0; i--) { const a = i + k * n; if (D[a]) D[a] = Math.min(D[a], 1 + Math.min(i < n - 1 ? D[a + 1] : 6, k < m - 1 ? D[a + n] : 6)); }
    for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const a = i + k * n; if (!D[a]) continue; const t = -2.7 * Math.min(1, D[a] / 5) * (0.8 + (a * 53 % 17) / 42) * this.edge(this.z0 + k * this.res); if (t < this.h[a]) { this.h[a] = t; this.set(a); } }
    this.done(); for (const a of fresh) if (Math.random() < 0.05) { const x = this.x0 + a % n * this.res, z = this.z0 + ((a / n) | 0) * this.res; if (D[a] < 4 && z > this.z0 + 1.5) this.slab(x, z, this.at(x, z) + 0.08, 1.2); if (Math.abs(x) < 60) this.g.physics.spawnDebris(MAT.CONCRETE, V3(x, 0.4, z), V3(R(-4, 4), R(5, 12), R(-4, 4)), V3(R(0.8, 2), R(0.3, 0.7), R(0.8, 1.6)), GREY[a % 3], {}); }
    this.g.physics.wakeNear(V3(0, 0, 10), 70);
  }
  dispose() { this.geo.dispose(); this.mat.map.dispose(); this.mat.dispose(); }
}

export class Yard { // the stacks far behind: light boxes, no physics until something throws them
  constructor(P, list) { // [x, y, z, colour]
    this.P = P; this.g = P.g; this.all = list.map(([x, y, z, c], i) => ({ i, c, p: V3(x, y, z), r: V3(0, 0, 0), v: null, w: null, t: 0 })); this.mesh = P.inst(new THREE.BoxGeometry(6, 2.45, 2.35), list.length, new THREE.MeshStandardMaterial({ roughness: 0.7 })); this.mesh.userData.keep = true; this.mesh.castShadow = false; this.o = new THREE.Object3D(); this.fly = new Set(); for (const b of this.all) { this.mesh.setColorAt(b.i, new THREE.Color(b.c)); this.put(b); }
  }
  put(b) { const o = this.o; o.position.copy(b.p); o.rotation.set(b.r.x, b.r.y, b.r.z); o.scale.setScalar(b.gone ? 0 : 1); o.updateMatrix(); this.mesh.setMatrixAt(b.i, o.matrix); this.mesh.instanceMatrix.needsUpdate = true; }
  throw(b, v) { if (b.v || b.gone) return; b.v = v; b.w = V3(R(-3, 3), R(-2, 2), R(-3, 3)); this.fly.add(b); for (const o of this.all) if (!o.v && !o.gone && o.p.y > b.p.y && Math.abs(o.p.x - b.p.x) < 1 && Math.abs(o.p.z - b.p.z) < 1) this.throw(o, v.clone().multiplyScalar(R(0.4, 0.8))); } // what stood on it goes too
  blast(pos, r) { for (const b of this.all) { const d = b.p.distanceTo(pos); if (d < r + 2.6) this.throw(b, b.p.clone().sub(pos).normalize().multiplyScalar(7 + r * 1.2).add(V3(0, 5, 0))); } }
  swept(at) { for (const b of this.all) if (!b.v && !b.gone && at(b.p, 1)) { const v = this._d || (this._d = V3(0, 0, 0)); this.throw(b, b.p.clone().sub(this.g.labPlayer.pos).setY(0).normalize().multiplyScalar(R(24, 48)).add(V3(R(-8, 8), R(12, 26), R(-8, 8)))); b.smash = true; } }
  update(dt) { for (const b of this.fly) { b.t += dt; b.v.y -= 16 * dt; b.p.addScaledVector(b.v, dt); b.r.addScaledVector(b.w, dt); if (b.p.y < 1.2 && b.v.y < 0) { this.fly.delete(b); b.gone = true; for (let i = 0; i < 4; i++) this.g.fx.chip(b.p, V3(R(-6, 6), R(2, 8), R(-6, 6)), R(0.5, 1.1), b.c, { shape: V3(2, 0.12, 1.4) }); if (this.g.sndBudget < 7) { this.g.sndBudget++; this.g.audio.play('metalfall', { pos: b.p, vol: 0.7, rate: R(0.5, 0.7) }); } } this.put(b); } }
}

export class Rails { // handrails, sides of the stairs and fittings the grid of blocks doesn't know
  constructor() { this.f = []; this.b = []; }
  fence(a, b, c = -1, h = 1.05) { this.f.push({ a, b, c, h, x0: Math.min(a.x, b.x) - 0.3, x1: Math.max(a.x, b.x) + 0.3, z0: Math.min(a.z, b.z) - 0.3, z1: Math.max(a.z, b.z) + 0.3 }); }
  box(x0, x1, z0, z1, y0, y1, c = -1) { this.b.push({ x0, x1, z0, z1, y0, y1, c }); }
  hit(x, y, z, mat, ramps) {
    for (const f of this.f) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1 || f.off || f.c >= 0 && !mat[f.c]) continue; const dx = f.b.x - f.a.x, dz = f.b.z - f.a.z, L = dx * dx + dz * dz || 1e-6, t = Math.max(0, Math.min(1, ((x - f.a.x) * dx + (z - f.a.z) * dz) / L)), ex = f.a.x + dx * t - x, ez = f.a.z + dz * t - z; if (ex * ex + ez * ez > 0.04) continue; const base = f.a.y + (f.b.y - f.a.y) * t; if (y > base - 1.55 && y < base + f.h - 0.25) return true; }
    for (const b of this.b) if (x > b.x0 - 0.24 && x < b.x1 + 0.24 && z > b.z0 - 0.24 && z < b.z1 + 0.24 && y < b.y1 - 0.1 && y > b.y0 - 1.6 && !(b.c >= 0 && !mat[b.c]) && !b.off) return true;
    for (const r of ramps) { if (r.off || r.c >= 0 && !mat[r.c]) continue; const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, L = dx * dx + dz * dz, t = ((x - r.a.x) * dx + (z - r.a.z) * dz) / L; if (t < 0 || t > 1 || Math.abs((x - r.a.x) * dz - (z - r.a.z) * dx) / Math.sqrt(L) > r.w / 2 + 0.12) continue; const h = r.a.y + (r.b.y - r.a.y) * t; if (h > y + 0.75 && h < y + 1.65) return true; } // head against the steps
    return false;
  }
}
