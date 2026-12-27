// The moat of the castle: a ditch in the height field with water that ripples, splashes, fills craters dug next to it and runs dry
// when the ground under it is torn away.
import * as THREE from '../lib/three.module.min.js';
import { WaterLook, Spray } from './water.js';
import { MAT } from './world.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a);
const N = 129, DX = 0.5, FULL = -0.32;
export const MOAT = (x, z) => { const a = Math.abs(x) - 16, b = Math.abs(z + 12) - 12; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 3; }; // distance to the foot of the walls
// the ditch in the height field of the ground
function dig(T) { const n = T.n, p = T.geo.attributes.position, col = T.geo.attributes.color; for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const x = i * T.res - 32, z = k * T.res - 32, d = MOAT(x, z); if (d < 0.4 || d > 4.9) continue; const e = Math.min(1, (d - 0.4) / 0.9, (4.9 - d) / 1.1), a = i + k * n; T.h[a] = -2.3 * e * e * (3 - 2 * e); p.setY(a, T.h[a]); const q = 1 - 0.45 * e; col.setXYZ(a, q * 1.05, q * 0.95, q * 0.85); } p.needsUpdate = col.needsUpdate = true; T.geo.computeVertexNormals(); }

export class Moat {
  constructor(C) {
    this.C = C; const g = this.g = C.g; this.T = g.terrain; dig(this.T); this.lvl = this.want = FULL; this.t = 0;
    this.h = new Float32Array(N * N); this.v = new Float32Array(N * N); this.f = new Float32Array(N * N); this.wet = new Uint8Array(N * N); this.list = [];
    this.look = new WaterLook([-32, 32, -32, 32], N, g.sky.material.uniforms); const D = this.look.data; for (let i = 0; i < D.length; i += 4) { D[i] = D[i + 1] = 128; D[i + 2] = D[i + 3] = 0; }
    this.spray = new Spray(); C.group.add(this.spray.points);
    const G = this.geo = new THREE.BufferGeometry(), p = new Float32Array(N * N * 3), nr = new Float32Array(N * N * 3); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const a = (i + k * N) * 3; p[a] = i * DX - 32; p[a + 2] = k * DX - 32; nr[a + 1] = 1; }
    G.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); G.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); G.setIndex(new THREE.BufferAttribute(new Uint32Array((N - 1) * (N - 1) * 6), 1).setUsage(THREE.DynamicDrawUsage));
    this.deepM = new THREE.MeshStandardMaterial({ color: 0x1d6f7c, roughness: 0.6, transparent: true, opacity: 0.8, depthWrite: false }); this.deep = new THREE.Mesh(G, this.deepM); this.top = new THREE.Mesh(G, this.look.surface); this.deep.renderOrder = 0; this.top.renderOrder = 1; this.deep.receiveShadow = true;
    for (const m of [this.deep, this.top]) { m.frustumCulled = false; m.userData.keep = true; C.group.add(m); }
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const d = MOAT(i * DX - 32, k * DX - 32); if (d > 2 && d < 3.4) this.wet[i + k * N] = 1; }
    this.collect(); while (this.grow()); this.index(); this.wide = this.list.length;
  }
  low(a) { return this.T.h[a] < this.lvl - 0.03; }
  collect() { this.list.length = 0; for (let a = 0; a < N * N; a++) if (this.wet[a]) this.list.push(a); }
  grow() { // one step into every hollow the water touches
    const add = []; for (const a of this.list) { const i = a % N, k = (a / N) | 0; for (const [q, w] of [[i > 2, a - 1], [i < N - 3, a + 1], [k > 0, a - N], [k < N - 3, a + N]]) if (q && !this.wet[w] && this.low(w)) { this.wet[w] = 1; add.push(w); } }
    this.list.push(...add); return add.length;
  }
  index() { // squares with a wet corner; the banks hide what is too much
    const ix = this.geo.index, A = ix.array, W = this.wet; let n = 0; for (let k = 0; k < N - 1; k++) for (let i = 0; i < N - 1; i++) { const a = i + k * N; if (W[a] || W[a + 1] || W[a + N] || W[a + N + 1]) { A[n++] = a; A[n++] = a + N; A[n++] = a + 1; A[n++] = a + 1; A[n++] = a + N; A[n++] = a + N + 1; } } this.geo.setDrawRange(0, n); ix.needsUpdate = true;
  }
  get full() { return this.lvl > -2.2; }
  node(x, z) { const i = Math.round((x + 32) / DX), k = Math.round((z + 32) / DX); return i < 0 || k < 0 || i >= N || k >= N ? -1 : i + k * N; }
  at(x, z) { const a = this.node(x, z); return a >= 0 && this.wet[a] && this.full ? this.lvl + this.h[a] : -1e3; }
  has(p) { return this.at(p.x, p.z) > -100; }
  press(x, z, r, a, foam = 0) { const i0 = Math.round((x + 32) / DX), k0 = Math.round((z + 32) / DX), n = Math.ceil(r * 2 / DX); for (let k = Math.max(0, k0 - n); k <= Math.min(N - 1, k0 + n); k++) for (let i = Math.max(0, i0 - n); i <= Math.min(N - 1, i0 + n); i++) { const c = i + k * N; if (!this.wet[c]) continue; const dx = i * DX - 32 - x, dz = k * DX - 32 - z, e = Math.exp(-(dx * dx + dz * dz) / (r * r)); this.v[c] -= a * e; if (foam) this.f[c] = Math.min(1.3, this.f[c] + foam * e); } }
  cross(o, dir, len) { if (!this.full || dir.y > -0.01) return null; const t = (this.lvl - o.y) / dir.y; if (t < 0 || t > len) return null; const p = o.clone().addScaledVector(dir, t); return this.has(p) ? p : null; }
  shot(o, dir, len, s, hot) { const p = this.cross(o, dir, len); if (!p) return false; this.splash(p, s); this.jet(p, s); if (hot) for (let k = 0; k < 22; k++) this.spray.add(p.x + R(-0.6, 0.6), p.y + 0.1, p.z + R(-0.6, 0.6), R(-1, 1), R(2, 7), R(-1, 1), R(0.8, 1.8), R(1.2, 2.6), 0.9); return true; }
  jet(p, s) { const n = Math.round(8 + s * 14), y = this.lvl; for (let i = 0; i < n; i++) this.spray.add(p.x + R(-0.05, 0.05), y, p.z + R(-0.05, 0.05), R(-0.4, 0.4), R(0.35, 1) * (3.2 + s * 5), R(-0.4, 0.4), R(0.03, 0.06 + s * 0.03), R(0.8, 1.7)); }
  splash(p, s) { // s: 0.2 a pebble ... 3 a rocket, 5 a tower
    if (!this.has(p)) return false; const y = this.at(p.x, p.z), S = this.spray, big = s > 1.5; this.press(p.x, p.z, big ? 0.9 + s * 0.3 : 0.55, big ? -2 - s * 0.9 : 1.2 + s * 2, big ? 1.2 : 0.5 + s * 0.4);
    const n = big ? 80 : Math.round(6 + s * 22), up = big ? 4.5 + s * 1.5 : 1.8 + s * 2.6; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-0.1, 0.1), o = R(0.5, 1.15) * (big ? 2.4 + s * 0.6 : 0.7 + s * 1.3); S.add(p.x + Math.cos(a) * 0.2, y + 0.05, p.z + Math.sin(a) * 0.2, Math.cos(a) * o, R(0.55, 1) * up, Math.sin(a) * o, R(0.03, 0.06 + s * 0.015), R(1, 2.1)); }
    if (big) { const w = 0.5 + s * 0.3; for (let i = 0; i < 220 + s * 60; i++) { const a = R(0, 6.283), r = Math.sqrt(Math.random()) * w; S.add(p.x + Math.cos(a) * r, y + R(0, 0.4), p.z + Math.sin(a) * r, Math.cos(a) * R(0, 2), R(3, 8 + s * 2.2), Math.sin(a) * R(0, 2), 0.03 + 0.1 * Math.random() ** 3, R(1.4, 2.7)); } for (let i = 0; i < 36 + s * 8; i++) { const a = R(0, 6.283), r = Math.random() * w; S.add(p.x + Math.cos(a) * r, y + R(0, 0.6), p.z + Math.sin(a) * r, Math.cos(a) * R(0.2, 2.4), R(1.5, 7 + s * 2), Math.sin(a) * R(0.2, 2.4), R(0.7, 1.5), R(0.9, 1.9), 0.8); } }
    else for (let i = 0; i < 4 + s * 7; i++) S.add(p.x, y + 0.1, p.z, R(-0.5, 0.5), R(1, 2.4 + s * 2.6), R(-0.5, 0.5), R(0.22, 0.32 + s * 0.3), R(0.35, 0.8), 1.2);
    if ((this.spT || 0) <= 0 || big) { this.spT = 0.09; this.g.audio.play('splash', { pos: V3(p.x, y, p.z), vol: Math.min(1, 0.3 + s * 0.3), idx: s > 0.9 ? 2 : s > 0.4 ? 1 : 0, rate: big ? 0.7 : R(0.9, 1.15), ref: 12 }); } return true;
  }
  enter(p, dt) { // a projectile this frame
    const y = this.at(p.pos.x, p.pos.z); if (p.pos.y > y) { p._in = false; return; } const air = p.type === 'duck' || p.type === 'gbu' || p.type === 'meteor';
    if (!p._in) { p._in = true; const s = { rock: 0.55, ball: 0.4, grenade: 0.6, chicken: 0.9, holy: 0.8, c4: 0.5, cannonball: 1.5, wreck: 2.3, anvil: 2.3, nuke: 2, duck: 3.5, rocket: 1.2, meteor: 2.6, gbu: 2.3 }[p.type] || 0.5; this.splash(p.pos, s); if (s < 1.6) this.jet(p.pos, s * 0.8); if (!air) p.vel.multiplyScalar(p.type === 'rocket' ? 0.3 : 0.42); }
    if (air || p.type === 'nuke') return; if (p.type === 'rocket') { if (p.thrust) { p.thrust.stop(); p.thrust = null; } p.wet = (p.wet || 0) + dt; if (p.wet > 0.16) { this.g.explode(p.pos.clone(), 1.6, 4.4, { source: 'rocket' }); p.dead = p.exploded = true; } p.vel.multiplyScalar(Math.exp(-3 * dt)); return; }
    const fl = p.type === 'chicken'; p.vel.multiplyScalar(Math.exp(-(fl ? 2.6 : 3) * dt)); p.vel.y += (fl ? 26 : 6) * dt;
  }
  electric(p, k) { for (let i = 0; i < 16; i++) { const a = R(0, 6.283), r = R(0.5, 4), q = V3(p.x + Math.cos(a) * r, this.lvl + 0.1, p.z + Math.sin(a) * r); if (this.has(q)) this.g.later(R(0, 0.35), () => this.g.fx.tracer(V3(p.x + R(-0.5, 0.5), this.lvl + 0.1, p.z + R(-0.5, 0.5)), q, 0.03, 0.09, 0x9fd8ff)); } this.press(p.x, p.z, 1.5, 0.5, 0.8 * k); }
  pull(c, r, k, dt, y1, reach = 16) { if (!this.has(c) || c.y - this.lvl > reach + 3) return; this.press(c.x, c.z, Math.min(1.6, r * 0.55), -7 * k * dt, dt * 1.6); const h = Math.max(2, Math.min(reach, y1 - this.lvl)); this.pullT = (this.pullT || 0) + dt * 110 * k; while (this.pullT > 1) { this.pullT--; const a = R(0, 6.283), q = r * 0.8 * Math.sqrt(Math.random()), px = c.x + Math.cos(a) * q, pz = c.z + Math.sin(a) * q, v = Math.sqrt(22 * h) * R(0.7, 1.05), T = v / 11; if (this.at(px, pz) < -100) continue; this.spray.add(px, this.lvl + 0.1, pz, (c.x - px) / T - Math.sin(a) * 2, v, (c.z - pz) / T + Math.cos(a) * 2, Math.random() < 0.12 ? R(0.4, 0.8) : R(0.04, 0.11), T * 1.9, 0.1); } }
  blast(pos, r) { if (this.has(pos) && pos.y < this.lvl + r * 0.7) this.splash(pos, Math.min(5, 0.6 + r * 0.75)); this.dirty = 0.12; }
  drain() { if (this.want < FULL) return; this.want = -4.6; this.g.toast('O FOSSO ESVAZIOU!'); this.g.audio.play('drain', { pos: V3(0, 0, 6), vol: 0.8, ref: 16 }); this.g.addMoney(60000, V3(0, 1, 6)); }
  swept(at, dir) { // the supreme punch carries the water away with the ground; the rest runs into the gorge
    if (!this.full) return; const q = V3(0, 0, 0); let n = 0; for (const a of this.list) { q.set(a % N * DX - 32, 0, ((a / N) | 0) * DX - 32); if (!this.wet[a] || !at(q)) continue; this.wet[a] = 0; n++; for (let i = 0; i < 2; i++) { const v = R(10, 34); this.spray.add(q.x, R(-1.5, 0), q.z, dir.x * v + R(-5, 5), R(3, 15), dir.z * v + R(-5, 5), i ? R(0.04, 0.12) : R(0.6, 1.7), R(1.2, 2.4), 0.4); } }
    if (n) { this.collect(); this.index(); this.still = true; if (!this.swT) { this.swT = 1; this.g.audio.play('splash', { pos: q, vol: 1, idx: 2, rate: 0.6, ref: 16 }); } this.drain(); }
  }
  update(dt, px) {
    this.t += dt; this.spT = (this.spT || 0) - dt; const U = this.look.U; U.uT.value = this.t; if (this.lvl > this.want) { this.lvl = Math.max(this.want, this.lvl - dt * 0.9); if (Math.random() < 0.4 && this.list.length) { const a = this.list[(Math.random() * this.list.length) | 0]; this.press(a % N * DX - 32, ((a / N) | 0) * DX - 32, 0.7, R(-0.6, 0.6), 0.5); } }
    U.uLevel.value = this.lvl; this.top.visible = this.deep.visible = this.full; this.top.position.y = this.lvl; this.deep.position.y = this.lvl - 0.05;
    if (this.dirty > 0 && !this.still) { this.dirty -= dt; if (this.dirty <= 0) { if (this.grow()) { this.index(); this.dirty = 0.05; } } }
    if (this.full) {
      const { h, v, f, wet: W, list: L } = this, n = 2, q = Math.min(dt, 0.034) / n, K = 100 * q, damp = Math.exp(-0.8 * q); if (Math.random() < dt * 6 && L.length) { const a = L[(Math.random() * L.length) | 0]; this.press(a % N * DX - 32, ((a / N) | 0) * DX - 32, 0.8, R(-0.09, 0.09)); }
      const at = (c, w) => W[w] ? h[w] : h[c]; for (let s = 0; s < n; s++) { for (const c of L) v[c] = (v[c] + ((at(c, c - 1) + at(c, c + 1) + (c >= N ? at(c, c - N) : h[c]) + (c < N * (N - 1) ? at(c, c + N) : h[c])) / 4 - h[c]) * K) * damp; for (const c of L) { const y = (h[c] + v[c] * q) * (1 - 0.25 * q); h[c] = y > 1.1 ? 1.1 : y < -0.8 ? -0.8 : y; } }
      const D = this.look.data, P = this.geo.attributes.position, A = P.array, k2 = 0.5 / DX / 2.4 * 255, fk = Math.exp(-0.55 * dt); for (const c of L) { f[c] *= fk; A[c * 3 + 1] = h[c]; const i = c * 4, a = (at(c, c - 1) - at(c, c + 1)) * k2 + 128, b = ((c >= N ? at(c, c - N) : h[c]) - (c < N * (N - 1) ? at(c, c + N) : h[c])) * k2 + 128; D[i] = a < 0 ? 0 : a > 255 ? 255 : a; D[i + 1] = b < 0 ? 0 : b > 255 ? 255 : b; D[i + 2] = Math.min(255, f[c] * 255); }
      P.needsUpdate = true; this.look.map.needsUpdate = true;
    }
    this.spray.mat.uniforms.uScale.value = px; this.spray.mat.uniforms.gloom.value = U.gloom.value; this.spray.update(dt, o => { const y = this.at(o.x, o.z); return o.y < (y > -100 ? y : this.T.heightAt(o.x, o.z)); });
    // wood floats, stone sinks slowly
    if (this.full) for (const l of [this.g.physics.props, this.g.physics.bodies]) for (const b of l) this.float(b, dt);
  }
  float(b, dt) {
    if (b.dead || b.held) return; const y = this.at(b.pos.x, b.pos.z), h = b.half ? b.half.y : Math.min(0.5, b.radius), s = Math.max(0, Math.min(1, (y - b.pos.y + h) / (2 * h))); if (s <= 0) { b._wet = false; return; }
    if (!b._wet) { b._wet = true; if (b.vel.y < -1) { this.splash(b.pos, Math.min(3.5, (b.half ? b.radius : 0.4) * (0.3 + Math.min(1.6, -b.vel.y / 7)))); if (!b.half) b.vel.multiplyScalar(0.55); } }
    const wood = b.half ? b.wood : b.mainMat === MAT.WOOD; if (wood) { b.sleeping = false; b.sleepT = 0; b.vel.y += 13.2 * 1.8 * s * dt; } else if (!b.sleeping) b.vel.y += 6 * s * dt; if (!b.sleeping) { const e = Math.exp(-(wood ? 2.2 : 1.6) * s * dt); b.vel.multiplyScalar(e); b.ang.multiplyScalar(e); }
  }
  dispose() { this.look.dispose(); this.spray.dispose(); this.geo.dispose(); this.deepM.dispose(); }
}
