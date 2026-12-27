// The "Castelo" scene at work: furniture and ornaments that hold, stop the player, break and fall; towers that topple whole; powder;
// a catapult one can use; a dragon that wakes up when somebody attacks. The blocks and the models are in castelo.js, the moat in fosso.js.
import * as THREE from '../lib/three.module.min.js';
import { VOX, MAT, MATS, NX, NZ, OX, OZ, worldToCell, cellCenter } from './world.js';
import { Vapor, kit } from './vapor.js';
import { Body } from './physics.js';
import { TOWERS, TC, TOP, ROOF, decorCastelo, land, catapultGeo } from './castelo.js';
import { dragonMesh } from './dragao.js';
import { Moat } from './fosso.js';
const { bake } = kit, V3 = (x, y, z) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), UP = V3(0, 1, 0), cl = (v, a, b) => v < a ? a : v > b ? b : v;
const AX = ['x', 'y', 'z'], u0 = V3(0, 0, 0), u1 = V3(0, 0, 0), u2 = V3(0, 0, 0), M0 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), Z0 = V3(0, 0, 1);
const WOODY = new Set(['wood', 'powder', 'bridge', 'roof']), HOME = V3(0, 0, -12);
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18M7 20l4-9 4 9"/><path d="M4 15L18 6"/><circle cx="19.5" cy="4.8" r="1.8" fill="currentColor"/></svg>';

export class Castelo extends Vapor {
  buildDecor() {} buildOrnaments() {} buildLoco() {} buildWheel() {}
  constructor(g) {
    super(g); this.log = []; g.world.log = this.log; this.solid = []; this.falls = []; this.time = 0; this.seen = {}; this.eyeK = 1; this.sunD = g.sun.position.clone().sub(g.sun.target.position); this.last = null;
    this.moat = new Moat(this); this.dm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }); this.pines = land(this.group, this.dm);
    this.buildPieces(); this.countTowers(); this.buildCatapult(); this.buildDragon();
  }
  // ---------- pieces ----------
  buildPieces() {
    const g = this.g, w = g.world, P = this.pieces = decorCastelo(), glow = [], geos = P.map(p => bake(p.G)); let n = 0; for (let i = 0; i < P.length; i++) { P[i].a = n; P[i].n = geos[i].attributes.position.count; n += P[i].n; P[i].G = null; }
    const G = this.geo = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const A = new Float32Array(n * 3); geos.forEach((q, i) => A.set(q.attributes[k].array, P[i].a * 3)); G.setAttribute(k, new THREE.BufferAttribute(A, 3)); } geos.forEach(q => q.dispose());
    const m = this.decor = new THREE.Mesh(G, this.dm); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.keep = true; this.group.add(m);
    for (const p of P) {
      const A = G.attributes.position.array, mn = V3(1e9, 1e9, 1e9), mx = V3(-1e9, -1e9, -1e9); for (let i = p.a; i < p.a + p.n; i++) { u0.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); mn.min(u0); mx.max(u0); } p.mid = mn.clone().add(mx).multiplyScalar(0.5); p.ext = mx.sub(mn).multiplyScalar(0.5);
      const S = new Set(); if (p.near) { const [x, y, z, r] = p.near; for (let a = -r; a <= r; a += 0.25) for (let b = -r; b <= r; b += 0.25) for (let c = -r; c <= r; c += 0.25) { const q = worldToCell(x + a, y + b, z + c); if (q >= 0 && w.mat[q] && a * a + b * b + c * c <= r * r) S.add(q); } }
      if (p.cells) for (const [x, y, z] of p.cells) { const q = worldToCell(x, y, z); if (q >= 0 && w.mat[q]) S.add(q); }
      if (p.box && !p.near && !p.cells) { const [x0, x1, y0, , z0, z1] = p.box; if (p.on) p.under = P.filter(o => o !== p && o.box && Math.abs(o.box[3] - y0) < 0.06 && o.box[0] < x1 && o.box[1] > x0 && o.box[4] < z1 && o.box[5] > z0); else if (y0 > 0.3) for (let x = x0 + 0.1; x < x1; x += 0.4) for (let z = z0 + 0.1; z < z1; z += 0.4) { const q = worldToCell(x, y0 - 0.25, z); if (q >= 0 && w.mat[q]) S.add(q); } else p.ground = true; }
      p.hold = [...S]; if (p.light !== undefined) glow[p.light] = p.at;
      if (p.box) { const [x0, x1, y0, y1, z0, z1] = p.box, h = V3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), o = new THREE.Object3D(); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const b = p.b = g.physics.addProp(o, h, cl(h.x * h.y * h.z * 1.6, 0.15, 4), { hp: p.hp, restitution: 0.15, friction: 0.75, extra: { held: true, prop: 'deco', piece: p, value: p.value, wood: WOODY.has(p.kind) } }); if (p.walls) b.walls = p.walls.map(q => ({ c: V3(q[0], q[1], q[2]), h: V3(q[3], q[4], q[5]) })); this.solid.push(b); }
    }
    { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), q = c.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,225,150,1)'); q.addColorStop(0.2, 'rgba(255,170,60,.55)'); q.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); this.glowG = new THREE.BufferGeometry().setFromPoints(glow); this.glowM = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 2.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const p = new THREE.Points(this.glowG, this.glowM); p.frustumCulled = false; this.group.add(p); }
  }
  slice(p, c) { // the model of a piece, centred on c
    const G = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) G.setAttribute(k, new THREE.BufferAttribute(this.geo.attributes[k].array.slice(p.a * 3, (p.a + p.n) * 3), 3)); G.translate(-c.x, -c.y, -c.z); const m = this.mesh(G, this.dm); m.userData.keep = true; return m;
  }
  hide(p) { // out of the shared model
    if (p.hidden) return; p.hidden = true; const A = this.geo.attributes.position; A.array.fill(0, p.a * 3, (p.a + p.n) * 3); for (let i = p.a; i < p.a + p.n; i++) A.array[i * 3 + 1] = -50; A.addUpdateRange(p.a * 3, p.n * 3); A.needsUpdate = true; if (p.light !== undefined) { this.glowG.attributes.position.setY(p.light, -500); this.glowG.attributes.position.needsUpdate = true; }
  }
  bits(p, pos, quat, vel, n) { // splinters in the colours of the model
    const g = this.g, A = p.mesh ? p.mesh.geometry.attributes : null, C = (A || this.geo.attributes).color, cs = []; const a = A ? 0 : p.a; for (let i = 0; i < n; i++) { const k = a + ((Math.random() * p.n) | 0); cs.push(new THREE.Color(C.getX(k), C.getY(k), C.getZ(k)).getHex()); }
    const m = p.kind === 'iron' || p.kind === 'gold' ? MAT.METAL : p.kind === 'stone' ? MAT.ROCK : MAT.WOOD, e = p.ext; for (let i = 0; i < n; i++) { u1.set(R(-e.x, e.x), R(-e.y, e.y), R(-e.z, e.z)); if (quat) u1.applyQuaternion(quat); u1.add(pos); const v = V3(R(-3, 3), R(0.5, 5), R(-3, 3)).add(vel || Z0.clone().multiplyScalar(0)); if (i < n * 0.6 && p.box) g.physics.spawnDebris(m, u1.clone(), v, V3(R(0.15, 0.4), R(0.15, 0.5), R(0.6, 1.8)), cs[i], {}); else g.fx.chip(u1.clone(), v, R(0.08, 0.25), cs[i], { shape: V3(1.6, 0.3, 1) }); }
  }
  breakPiece(p, vel) {
    if (p.gone) return; p.gone = true; const g = this.g, b = p.b, pos = b ? b.pos.clone() : p.mid.clone(); if (p.kind === 'powder') { this.hide(p); g.physics.removeBody(b); b.dead = true; g.explode(pos, 1.25, 4.3, { chain: true, source: 'barrel' }); g.addMoney(p.value, pos); if (!this.seen.pow) { this.seen.pow = 1; g.toast('A PÓLVORA EXPLODIU!'); } return; }
    this.bits(p, pos, b && b.quat, vel, p.box ? cl(Math.round(p.n / 160), 6, p.kind === 'roof' ? 22 : 14) : 6); this.hide(p); g.addMoney(p.value || 200, pos); if (b) { b.dead = true; g.physics.removeBody(b); }
    if (p.box && g.sndBudget < 7) { g.sndBudget++; g.audio.play(p.kind === 'iron' || p.kind === 'gold' ? 'metalfall' : p.kind === 'stone' ? 'crumble' : 'woodbreak', { pos, vol: 0.7, rate: p.kind === 'roof' ? 0.7 : R(0.9, 1.1) }); }
  }
  release(p, vel) { // nothing holds it any more: it becomes a loose body with its own model
    if (p.gone || p.loose) return; if (!p.box) return this.breakPiece(p, vel); p.loose = true; const b = p.b, m = p.mesh = this.slice(p, b.pos); this.hide(p); m.position.copy(b.pos); m.quaternion.copy(b.quat); this.g.scene.add(m); b.mesh = m; b.held = false; b.sleeping = false; b.sleepT = 0; if (vel) b.vel.copy(vel); b.ang.set(R(-0.4, 0.4), R(-0.3, 0.3), R(-0.4, 0.4));
    b.onHard = e => { if (p.kind === 'roof' && e.speed > 3 || p.kind === 'powder' && e.speed > 6 || WOODY.has(p.kind) && p.kind !== 'bridge' && e.speed > 7 || p.kind === 'iron' && p.fall && e.speed > 4) this.g.later(0.01, () => this.breakPiece(p, b.vel.clone().multiplyScalar(0.3))); };
  }
  checkPieces() {
    const m = this.g.world.mat, T = this.g.terrain; for (const p of this.pieces) { if (p.gone || p.loose || p.riding) continue; if (p.hold.length) { let n = 0; for (const c of p.hold) if (m[c]) n++; if (n < p.hold.length * 0.5) this.release(p); } else if (p.under) { if (p.under.some(o => o.gone || o.loose)) this.release(p); } else if (p.ground && T.heightAt(p.mid.x, p.mid.z) < -0.35) this.release(p); }
  }
  // ---------- towers: when one side of a storey is gone, everything above it goes over to that side ----------
  countTowers() {
    const w = this.g.world; this.tw = [...TOWERS.map(([x, z]) => ({ x, z, r: 3, R: 3.7, top: 20 })), { x: TC[0], z: TC[1], r: 3.5, R: 4.15, top: TOP * 2, tall: true }, { x: -3.5, z: 0, r: 2, R: 2.6, top: 18 }, { x: 3.5, z: 0, r: 2, R: 2.6, top: 18 }]; this.cellT = new Map();
    this.tw.forEach((t, i) => { t.L = []; for (let j = 0; j < t.top; j++) { const l = { n: 0, n0: 0, x: 0, z: 0, x0: 0, z0: 0 }; t.L.push(l); for (let a = -t.r; a < t.r; a += VOX) for (let b = -t.r; b < t.r; b += VOX) { const dx = a + 0.25, dz = b + 0.25, d = Math.hypot(dx, dz); if (d > t.r || d < t.r - 0.75) continue; const c = worldToCell(t.x + dx, j * VOX + 0.25, t.z + dz); if (c < 0 || !w.mat[c]) continue; l.n++; l.x += dx; l.z += dz; this.cellT.set(c, [i, j, dx, dz]); } l.n0 = l.n; l.x0 = l.x; l.z0 = l.z; } });
  }
  checkTowers() {
    for (let i = 0; i < this.tw.length; i++) { const t = this.tw[i]; if (!t.dirty) continue; t.dirty = false; for (let j = 0; j < t.top - 5; j++) { const l = t.L[j]; if (l.n0 < 8) continue; const k = l.n / l.n0; if (k > 0.72) continue; const n = Math.max(1, l.n), sx = l.x / n - l.x0 / l.n0, sz = l.z / n - l.z0 / l.n0, s = Math.hypot(sx, sz); if (k > 0.42 && s < t.r * 0.32) continue; let d = V3(-sx, 0, -sz); if (s < 0.3) d = this.last ? V3(this.last.x - t.x, 0, this.last.z - t.z) : V3(R(-1, 1), 0, R(-1, 1)); if (d.lengthSq() < 0.01) d.set(1, 0, 0); this.topple(i, j, d.normalize()); break; } }
  }
  topple(i, j, dir) {
    const g = this.g, w = g.world, t = this.tw[i], cells = []; for (let y = j; y < t.top + 10; y++) for (let a = -t.R; a < t.R; a += VOX) for (let b = -t.R; b < t.R; b += VOX) { if (Math.hypot(a + 0.25, b + 0.25) > t.R) continue; const c = worldToCell(t.x + a + 0.25, y * VOX + 0.25, t.z + b + 0.25); if (c >= 0 && w.mat[c]) cells.push(c); } const top = t.top; t.top = j; if (cells.length < 40) return;
    const H = (top - j) * VOX, pv = V3(t.x + dir.x * t.r * 0.8, j * VOX, t.z + dir.z * t.r * 0.8), o = new THREE.Group(), by = {}; let val = 0; for (const c of cells) { g.fx.removeCellDecals(c); val += MATS[w.mat[c]].value; } const taken = w.takeCells(cells); g.addMoney(val, pv.clone().add(V3(0, H / 2, 0)));
    const rel = new Float32Array(taken.length * 3); taken.forEach((e, k) => { cellCenter(e.c, u0).sub(pv); rel[k * 3] = u0.x; rel[k * 3 + 1] = u0.y; rel[k * 3 + 2] = u0.z; (by[e.m] || (by[e.m] = [])).push(k); });
    const col = new THREE.Color(); for (const m in by) { const src = g.physics.meshes[m], im = new THREE.InstancedMesh(src.geometry, src.material, by[m].length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; by[m].forEach((k, q) => { im.setMatrixAt(q, M0.makeTranslation(rel[k * 3], rel[k * 3 + 1], rel[k * 3 + 2])); im.setColorAt(q, col.set(taken[k].tint || MATS[m].color)); }); im.userData.keep = true; o.add(im); }
    const ride = []; for (const p of this.pieces) if (p.tower === i && !p.gone && !p.loose && p.mid.y > j * VOX) { p.riding = p.gone = true; const m = this.slice(p, pv); p.mesh = m; if (p.b) { p.b.dead = true; g.physics.removeBody(p.b); } this.hide(p); o.add(m); ride.push(p); }
    o.position.copy(pv); g.scene.add(o); this.falls.push({ o, pv, dir, H, taken, rel, ride, th: 0.01, w: 0.12, ax: V3(dir.z, 0, -dir.x), i: 0, t: 0, tall: t.tall }); g.toast(t.tall ? 'A TORRE CENTRAL VAI CAIR!' : 'A TORRE VAI TOMBAR!'); g.audio.groan({ pos: pv, vol: 1 }); g.audio.play('creak', { pos: pv, idx: 2, vol: 0.9, rate: 0.75 }); g.shake(0.3); g.haptic(0.5); if (t.tall) g.slowmo(0.5, 0.8);
    for (let k = 0; k < 12; k++) g.fx.dust(pv.clone().add(V3(R(-3, 3), R(0, 1), R(-3, 3))), [0.7, 0.67, 0.62], { a: 0.5, s1: 3.5 });
  }
  updateFalls(dt) {
    const g = this.g, w = g.world; for (let n = this.falls.length - 1; n >= 0; n--) {
      const f = this.falls[n]; f.t += dt; f.w += (19 / Math.max(5, f.H)) * Math.sin(Math.max(0.05, f.th)) * dt * 1.25; f.th += f.w * dt; f.o.quaternion.setFromAxisAngle(f.ax, f.th); let hits = 0, low = 0, cnt = 0; const N = f.taken.length, rel = f.rel, sp = f.w; f.i = (f.i + 1) % 3;
      if (f.th > 0.06) for (let k = f.i; k < N; k += 3) { cnt++; u0.set(rel[k * 3], rel[k * 3 + 1], rel[k * 3 + 2]); const far = u0.y; u0.applyQuaternion(f.o.quaternion).add(f.pv); if (u0.y < 0.4) low++; if (hits > 130) continue; const c = worldToCell(u0.x, u0.y, u0.z); if (c >= 0 && w.mat[c] && w.mat[c] !== MAT.FOUND && u0.y > 0) { hits++; w.damageCell(c, 1200, { cause: 'impact', light: Math.random() < 0.8, vel: V3(f.dir.x * far * sp * 0.6 + R(-2, 2), R(-1, 4), f.dir.z * far * sp * 0.6 + R(-2, 2)) }); } }
      if (hits) { f.w *= Math.max(0.93, 1 - hits * 0.0009); g.shake(Math.min(0.25, hits * 0.004)); if (g.sndBudget < 6 && Math.random() < 0.4) { g.sndBudget++; g.audio.play('rubble', { pos: f.pv, vol: 0.7, rate: R(0.8, 1), lowpass: 2200 }); }
        for (const b of [...this.solid]) if (!b.dead && b.piece && b.held) { u0.copy(b.pos).sub(f.pv); const along = u0.x * f.dir.x + u0.z * f.dir.z, side = Math.abs(u0.x * f.dir.z - u0.z * f.dir.x); if (along > 0 && along < f.H && side < 3.2 && u0.y < along / Math.tan(Math.max(0.1, f.th)) + 1 && u0.y > along / Math.tan(Math.max(0.1, f.th)) - 4) this.breakPiece(b.piece); } }
      if (f.th > 1.5 + Math.asin(Math.min(0.9, f.pv.y / f.H)) || cnt && low > cnt * 0.07 && f.th > 0.9) { this.falls.splice(n, 1); this.burst(f); }
    }
  }
  burst(f, blow) { // the fallen tower comes apart along its length
    const g = this.g, ph = g.physics, N = f.taken.length, B = new Map(), q = f.o.quaternion; for (let k = 0; k < N; k++) { const y = f.rel[k * 3 + 1], a = Math.atan2(f.rel[k * 3 + 2], f.rel[k * 3]), key = ((y / 2.2) | 0) * 4 + ((a + Math.PI) / 1.571 | 0); let l = B.get(key); if (!l) B.set(key, l = []); l.push(k); }
    const L = [...B.values()].sort(() => Math.random() - 0.5); let used = 0; L.forEach((l, n) => { u0.set(f.rel[l[0] * 3], f.rel[l[0] * 3 + 1], f.rel[l[0] * 3 + 2]); const far = u0.y, at = u0.clone().applyQuaternion(q).add(f.pv), v = blow ? blow.clone().multiplyScalar(R(16, 34)).add(V3(R(-5, 5), R(5, 14), R(-5, 5))) : V3(f.dir.x * R(0, 3), R(0.5, 3.5), f.dir.z * R(0, 3)).add(V3(R(-2, 2), 0, R(-2, 2)));
      if (n < 26 && used < 1000 && l.length > 5 && !(ph.bodies.length >= ph.q.maxBodies && !ph._freezeOldest())) { const b = new Body(), one = V3(1, 1, 1); b.quat.copy(q); b.pos.copy(at); for (const k of l) { if (l.length > 26 && k % 3 === 0) continue; const e = f.taken[k]; ph._addPiece(b, e.m, u1.set(f.rel[k * 3], f.rel[k * 3 + 1], f.rel[k * 3 + 2]).sub(u0.set(f.rel[l[0] * 3], f.rel[l[0] * 3 + 1], f.rel[l[0] * 3 + 2])), one, e.tint || MATS[e.m].color, e.dmg); } if (ph._finalize(b)) { b.kind = 'chunk'; b.restitution = 0.05; b.vel.copy(v); b.ang.set(R(-1, 1), R(-1, 1), R(-1, 1)); b.pos.y = Math.max(b.pos.y, 0.7); ph.bodies.push(b); ph._writeMatrices(b); used += b.pieces.length; } }
      else for (let i = 0; i < 4; i++) g.fx.chip(at.clone().add(V3(R(-1, 1), R(0, 1), R(-1, 1))), v.clone().add(V3(R(-3, 3), R(1, 5), R(-3, 3))), R(0.15, 0.4), 0x9b9890);
      if (n % 2 === 0) g.fx.dust(at.clone().setY(Math.max(0.4, at.y)), [0.72, 0.69, 0.63], { a: 0.55, s0: 1, s1: R(4, 7), vx: R(-4, 4), vz: R(-4, 4), vy: R(0.5, 2), life: R(2, 4) }); if (n % 5 === 0 && this.moat.has(at)) this.moat.splash(at, R(2.5, 4)); if (n % 6 === 0 && !blow && far > 2) g.terrain.crater(at.x, at.z, R(1.1, 1.8), R(0.15, 0.35)); });
    for (const p of f.ride) { const at = p.mid.clone().sub(f.pv).applyQuaternion(q).add(f.pv); at.y = Math.max(at.y, 0.8); this.bits(p, at, q, blow && blow.clone().multiplyScalar(20), p.kind === 'roof' ? 20 : 6); p.mesh.geometry.dispose(); }
    g.scene.remove(f.o); for (const m of f.o.children) if (m.isInstancedMesh) m.dispose(); this.moat.dirty = 0.12; g.world.dirty = true; if (blow) return; const c = f.pv.clone().addScaledVector(f.dir, f.H * 0.5).setY(1), k = cl(f.H / 12, 0.6, 2); g.audio.collapse(1.1 * k, { pos: c }); g.audio.play('bigimpact', { pos: c, vol: 1, rate: 0.75 }); g.audio.thump(1.2 * k, { pos: c }); g.shake(0.45 * k); g.haptic(1); ph.rebuildRubble(); if (this.dragon) this.wake();
  }
  // ---------- what stops the feet and what holds them ----------
  boxes(b) { return b.walls || (b._one || (b._one = [{ c: V3(0, 0, 0), h: b.half }])); }
  block(x, y, z) {
    for (const b of this.solid) { if (b.dead || b.air) continue; const ex = b.pos.x - x, ey = b.pos.y - y - 0.9, ez = b.pos.z - z, rr = b.radius + 1.2; if (ex * ex + ey * ey + ez * ez > rr * rr) continue; if (b.piece && b.piece.loose && b.piece.kind === 'roof') continue; Q0.copy(b.quat).invert(); for (const e of [0.4, 0.95, 1.55]) { u0.set(x, y + e, z).sub(b.pos).applyQuaternion(Q0); for (const w of this.boxes(b)) if (Math.abs(u0.x - w.c.x) < w.h.x + 0.22 && Math.abs(u0.y - w.c.y) < w.h.y + 0.02 && Math.abs(u0.z - w.c.z) < w.h.z + 0.22) return true; } }
    if (Math.abs(x) > 24 || z > 16 || z < -30) for (const p of this.pines.list) if (!p.off && y < 5 && (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + 0.3) ** 2) return true;
    return false;
  }
  top(x, y, z) {
    let g = -1e3; const lim = y + 0.56; for (const b of this.solid) {
      if (b.dead || b.air) continue; const ex = b.pos.x - x, ez = b.pos.z - z, rr = b.radius + 0.2; if (ex * ex + ez * ez > rr * rr || b.piece && b.piece.loose && b.piece.kind === 'roof') continue;
      let ax = 'y', best = 0; for (const a of AX) { const v = u0.set(a === 'x' ? 1 : 0, a === 'y' ? 1 : 0, a === 'z' ? 1 : 0).applyQuaternion(b.quat).y; if (Math.abs(v) > Math.abs(best)) { best = v; ax = a; } } if (Math.abs(best) < 0.75) continue; const s = Math.sign(best); Q0.copy(b.quat).invert();
      for (const w of this.boxes(b)) { u0.copy(w.c); u0[ax] += s * w.h[ax]; u0.applyQuaternion(b.quat).add(b.pos); u1.set(0, 0, 0); u1[ax] = s; u1.applyQuaternion(b.quat); const h = u0.y - (u1.x * (x - u0.x) + u1.z * (z - u0.z)) / u1.y; if (h > lim || h <= g) continue; u2.set(x, h, z).sub(b.pos).applyQuaternion(Q0).sub(w.c); let ok = true; for (const a of AX) if (a !== ax && Math.abs(u2[a]) > w.h[a] + 0.1) ok = false; if (ok) g = h; }
    } return g;
  }
  walker(dt) {
    const g = this.g, p = g.labPlayer, y = this.moat.at(p.pos.x, p.pos.z), wet = p.pos.y < y - 0.5; if (wet) {
      if (!this.swim) { this.swim = true; this.moat.splash(p.pos, Math.min(2.2, 0.6 + Math.abs(p.vel.y) * 0.16)); } const br = this.bridge || (this.bridge = this.pieces.find(q => q.kind === 'bridge')), low = !br.gone && !br.loose && Math.abs(p.pos.x) < 2.6 && p.pos.z > 3 && p.pos.z < 9 && p.pos.y < -0.9; /* ducks under the bridge */ p.vel.y += ((low ? -1.78 : y - 1.2) - p.pos.y) * (low ? 60 : 26) * dt + 16 * dt; if (low && Math.abs(p.pos.x) < 1.84 && p.pos.y > -1.6) { p.pos.y = -1.6; p.vel.y = Math.min(0, p.vel.y); } p.vel.y *= Math.exp(-4.5 * dt); p.vel.x *= Math.exp(-5.5 * dt); p.vel.z *= Math.exp(-5.5 * dt); if (Math.hypot(p.vel.x, p.vel.z) > 0.5 && (this.stT = (this.stT || 0) - dt) < 0) { this.stT = 0.55; this.moat.press(p.pos.x, p.pos.z, 0.6, 0.6, 0.4); g.audio.play('splash', { vol: 0.16, idx: 0, rate: R(0.7, 0.9) }); }
    } else this.swim = false;
    const say = (k, t) => { if (!this.seen[k]) { this.seen[k] = 1; g.toast(t); } }; if (p.pos.y < 2 && p.pos.z < -16.9 && p.pos.z > -21) { if (p.pos.x < -4.6 && p.pos.x > -6.8 && this.pieces.find(q => q.secret).n) say('sec', 'PASSAGEM SECRETA!'); if (Math.hypot(p.pos.x - TC[0], p.pos.z - TC[1]) < 2.6) say('ouro', 'A SALA DO TESOURO!'); }
    // eyes get used to the dark where there is a roof
    if ((this.eyT = (this.eyT || 0) - dt) < 0) { this.eyT = 0.2; let n = 0; const m = g.world.mat; for (const [a, b] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) for (let h = 1.9; h < 9; h += 0.5) { const c = worldToCell(p.pos.x + a, p.pos.y + h, p.pos.z + b); if (c >= 0 && m[c]) { n++; break; } } this.dark = n; } const want = this.dark >= 5 ? 2.7 : this.dark >= 4 ? 2 : 1; if (Math.abs(this.eyeK - want) > 0.01) { this.eyeK += (want - this.eyeK) * Math.min(1, dt * 2.2); g.eye = this.eyeK; g.setGloom(g._gk || 0, g._ge || 0); }
  }
  // ---------- catapult ----------
  buildCatapult() {
    const [F, A] = catapultGeo(), g = this.g, o = new THREE.Group(), f = this.mesh(bake(F), this.dm), arm = this.mesh(bake(A), this.dm), st = this.mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 1, flatShading: true })); f.position.y = -2; arm.position.y = 2; st.position.set(0, -2.35, 4.35); arm.add(st); o.add(f, arm); o.position.set(9.5, 2, 13.5);
    const b = this.held(o, V3(1.6, 2, 2.65), 5, { prop: 'deco', hp: 190, value: 30000, wood: true, cata: true }); b.walls = [{ c: V3(0, -1.25, 0), h: V3(1.6, 0.75, 2.6) }, { c: V3(0, 0.6, 0), h: V3(0.95, 1.4, 0.7) }]; this.solid.push(b);
    const dots = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90), 3)), new THREE.PointsMaterial({ color: 0xffc531, size: 0.34, transparent: true, opacity: 0.9, depthTest: false })); dots.frustumCulled = false; dots.visible = false; dots.renderOrder = 5; this.group.add(dots); const mark = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 28), new THREE.MeshBasicMaterial({ color: 0xffc531, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide })); mark.visible = false; mark.renderOrder = 5; mark.userData.keep = true; this.group.add(mark);
    const el = document.createElement('button'); el.className = 'btn'; el.id = 'use'; el.setAttribute('aria-label', 'Usar a catapulta'); el.innerHTML = ICON; el.style.cssText = 'display:none;position:absolute;right:calc(182px + env(safe-area-inset-right));bottom:176px;width:60px;height:60px;border-radius:30px;border:3px solid #fff;background:#E28A1C'; const hit = e => { e.preventDefault(); e.stopPropagation(); this.useCat(); }; el.addEventListener('touchstart', hit, { passive: false }); el.addEventListener('mousedown', hit); document.getElementById('hud').appendChild(el); this.key = e => { if (e.code === 'KeyG' && !e.repeat) this.useCat(); }; addEventListener('keydown', this.key);
    this.cat = { b, o, arm, st, dots, mark, el, yaw: 0, k: 0, t: 9, ang: 0 }; this.poseCat();
  }
  poseCat() { const c = this.cat; c.b.quat.setFromAxisAngle(UP, c.yaw); c.o.quaternion.copy(c.b.quat); c.arm.rotation.x = c.ang; }
  station() { const c = this.cat, s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = 2.3, z = 2.2; return V3(c.b.pos.x + x * k + z * s, 0, c.b.pos.z - x * s + z * k); }
  nearCat() { const c = this.cat, p = this.g.labPlayer.pos; return !c.b.dead && c.b.held && Math.hypot(p.x - c.b.pos.x, p.z - c.b.pos.z) < 4.8 && Math.abs(p.y - c.b.pos.y + 2) < 1.6; }
  useCat() { const c = this.cat, g = this.g; if (c.on) return this.leaveCat(); if (!this.nearCat() || g.arsenalOpen) return; c.on = true; c.k = 0; c.hold = false; c.free = 0; g.vmScene.visible = false; g.fireUp(); const p = g.labPlayer; c.want = p.yaw; g.audio.play('woodhit', { pos: c.b.pos, vol: 0.6 }); g.toast('SEGURE PARA DAR FORÇA, SOLTE PARA LANÇAR'); }
  leaveCat() { const c = this.cat; if (!c.on) return; c.on = false; c.hold = false; c.k = 0; c.dots.visible = c.mark.visible = false; this.g.vmScene.visible = true; }
  aim() { const c = this.cat, p = this.g.labPlayer, el = cl(0.46 + p.pitch * 1.1, 0.08, 1.25), v = 13 + 19 * c.k, a = c.yaw; return { p: V3(c.b.pos.x - Math.sin(a) * 0.8, c.b.pos.y + 6.7, c.b.pos.z - Math.cos(a) * 0.8), v: V3(-Math.sin(a) * Math.cos(el) * v, Math.sin(el) * v, -Math.cos(a) * Math.cos(el) * v) }; }
  fire(down) { // the shooting button works the catapult while one stands at it
    const c = this.cat; if (!c || !c.on) return false; if (down) { if (c.t > 1.7) { c.hold = true; c.k = 0; this.g.audio.play('stretch', { pos: c.b.pos, vol: 0.9, rate: 0.7 }); this.g.audio.play('creak', { pos: c.b.pos, idx: 2, vol: 0.4, rate: 1.1 }); } } else if (c.hold) { c.hold = false; c.t = 0; c.shot = false; c.go = c.k; this.g.audio.play('whooshbig', { pos: c.b.pos, vol: 1, rate: 0.75 }); } return true;
  }
  updateCat(dt) {
    const c = this.cat, g = this.g, b = c.b, p = g.labPlayer; if (b.dead || b.pos.y < -40) { if (!c.end) { c.end = true; this.leaveCat(); c.el.style.display = 'none'; } return; } const near = c.on || this.nearCat(); if (near !== c.near) { c.near = near; c.el.style.display = near ? '' : 'none'; } c.el.classList.toggle('on', !!c.on);
    if (!b.held) { if (c.on) this.leaveCat(); return; } const y = g.terrain.heightAt(b.pos.x, b.pos.z); if (y < -0.6) { b.held = false; b.sleeping = false; return; } c.t += dt;
    if (c.on) {
      const I = g.input, K = I.keys, mv = Math.hypot(I.mx, I.mz) > 0.55 || K.KeyW || K.KeyA || K.KeyS || K.KeyD; c.free = mv ? c.free + dt : 0; if (c.free > 0.25 || I.jump) { I.jump = false; this.leaveCat(); } else { let d = p.yaw - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += cl(d, -1.9 * dt, 1.9 * dt); if (Math.abs(d) > 0.05 && (c.sT = (c.sT || 0) - dt) < 0) { c.sT = 0.7; g.audio.play('creak', { pos: b.pos, idx: 2, vol: 0.25, rate: 1.4 }); } const s = this.station(); p.pos.x = s.x; p.pos.z = s.z; p.pos.y = Math.max(-0.4, g.terrain.heightAt(s.x, s.z)); p.vel.set(0, 0, 0); if (c.hold) c.k = Math.min(1, c.k + dt / 1.5); }
      c.dots.visible = c.mark.visible = !!c.hold; if (c.hold) { const { p: q, v } = this.aim(), A = c.dots.geometry.attributes.position; let end = false; for (let i = 0; i < 30; i++) { const t = (i + 1) * 0.12; u0.copy(v).multiplyScalar(t).add(q); u0.y -= 6.5 * t * t; if (!end && (u0.y < g.terrain.heightAt(u0.x, u0.z))) end = true; else if (!end && i > 1) { const w = worldToCell(u0.x, u0.y, u0.z); if (w >= 0 && g.world.mat[w]) end = true; } if (!end || i < 2) { c.mark.position.copy(u0); c.mark.quaternion.copy(g.camera.quaternion); c.mark.scale.setScalar(Math.max(0.6, u0.distanceTo(g.camera.position) * 0.05)); } A.setXYZ(i, u0.x, end ? -90 : u0.y, u0.z); } A.needsUpdate = true; }
    }
    let a = 0.17 * c.k; if (c.t < 1.7 && c.go !== undefined) { const t = c.t; a = t < 0.26 ? 0.17 * c.go + (-2.2 - 0.17 * c.go) * (t / 0.26) ** 2 : t < 0.5 ? -2.2 + Math.sin((t - 0.26) * 30) * 0.12 : -2.2 * (1 - Math.min(1, (t - 0.5) / 1.1)); if (t > 0.19 && !c.shot) this.launch(); } c.ang = a; c.st.visible = !(c.t < 1.5 && c.shot); this.poseCat();
  }
  launch() { const c = this.cat, g = this.g; c.shot = true; const k = c.k; c.k = c.go; const { p, v } = this.aim(); c.k = 0; const q = g.spawnProjectile('wreck', p, v); g.scene.remove(q.mesh); const m = new THREE.Group(), s = new THREE.Mesh(c.st.geometry, c.st.material); s.castShadow = true; m.add(s); g.scene.add(m); q.mesh = m; q.energy = 9000; q.stone = true; g.shake(0.25); g.haptic(0.7); g.audio.play('woodhit', { pos: c.b.pos, vol: 1, rate: 0.6 }); }
  // ---------- dragon ----------
  buildDragon() {
    const o = new THREE.Group(), m = dragonMesh(); m.scale.setScalar(1.15); m.position.y = -3; o.add(m); o.position.set(0, ROOF + 3, -10.5); const b = this.held(o, V3(1.7, 2, 3.2), 6, { prop: 'deco', hp: 1000, value: 500000, dragon: true });
    b.walls = [{ c: V3(0, 0, -0.4), h: V3(1.5, 1.5, 2.3) }, { c: V3(0, -2, 0.1), h: V3(2, 1, 2.4) }, { c: V3(0, 2.6, 2.3), h: V3(0.75, 1.7, 1.6) }, { c: V3(3.4, -2.3, -3.6), h: V3(2.2, 0.6, 0.8) }]; this.solid.push(b); this.dragon = { b, o, m, st: 'rest', t: 0, yaw: 0.1, roll: 0, pitch: 0, a: 0, v: V3(0, 0, 0), next: 7, ph: 0, ...m.userData, hot: 0 };
  }
  roar(vol = 1) { const d = this.dragon, pos = d.b.pos; this.g.audio.play('kiblast', { pos, vol, rate: 0.36, reverb: 0.8, ref: 26, lowpass: 1700, keep: true }); this.g.audio.play('kiai', { pos, vol: vol * 0.7, rate: 0.3, reverb: 0.6, ref: 26, lowpass: 1100, delay: 0.06, keep: true }); }
  wake() { const d = this.dragon; if (d.st !== 'rest') return; d.st = 'wake'; d.t = 0; this.roar(); this.g.shake(0.35); this.g.haptic(0.7); this.g.toast('O DRAGÃO ACORDOU!'); }
  mouth() { return this.dragon.o.localToWorld(u2.copy(this.dragon.mouth).multiplyScalar(1.15).add(V3(0, -3, 0)).clone()); }
  updateDragon(dt) {
    const d = this.dragon, g = this.g, b = d.b, p = g.labPlayer.pos; if (d.st === 'gone') return; if (b.pos.y < -40 || b.dead) { d.st = 'gone'; b.air = true; d.o.visible = false; g.toast('O DRAGÃO VIROU PÓ!'); return; } d.t += dt; d.uT.value += dt * (d.st === 'rest' ? 0.6 : 1.4); let fl = 0; d.glow.material.opacity = 0.6 + 0.4 * Math.sin(this.time * 7);
    const pose = () => { b.quat.setFromEuler(new THREE.Euler(d.pitch, d.yaw, d.roll, 'YXZ')); d.o.position.copy(b.pos); d.o.quaternion.copy(b.quat); };
    if (d.st === 'rest') { fl = Math.sin(this.time * 1.3) * 0.05; d.m.scale.y = 1.15 * (1 + Math.sin(this.time * 1.3) * 0.008); d.yaw = 0.1; pose(); if (this.g.world.mat[worldToCell(0.2, ROOF - 0.25, -11.5)] === 0) this.wake(); }
    else if (d.st === 'wake') { d.ph += dt * (5 + d.t * 5); fl = Math.sin(d.ph) * Math.min(0.55, d.t * 0.5); if (d.t > 1.1) { b.air = true; d.v.y += 9 * dt; b.pos.y += d.v.y * dt; b.pos.z += (d.t - 1.1) * 2.2 * dt; if (Math.random() < 0.5) g.fx.dust(V3(b.pos.x + R(-5, 5), ROOF + 0.4, b.pos.z + R(-4, 4)), [0.75, 0.72, 0.66], { a: 0.35, s1: 3, vx: R(-6, 6), vz: R(-6, 6) }); } pose(); if (b.pos.y > ROOF + 13) { d.st = 'fly'; d.t = 0; d.a = Math.atan2(b.pos.z - HOME.z, b.pos.x); d.v.set(0, 3, 6); } }
    else if (d.st === 'fly') {
      // goes round the castle; every few seconds comes over the player and breathes fire
      d.next -= dt; let q; if (d.next < 0 && !d.att) { d.att = 1; d.aT = 0; this.roar(0.8); } if (d.att) { d.aT += dt; q = u1.set(p.x, Math.max(p.y + 8.5, 9), p.z); const dx = q.x - b.pos.x, dz = q.z - b.pos.z, D = Math.hypot(dx, dz); if (D < 21 && !d.fire) d.fire = 2; if (D < 4.5 || d.aT > 9) { d.att = 0; d.fire = Math.min(d.fire || 0, 0.3); d.next = R(8, 12); d.a = Math.atan2(b.pos.z + d.v.z - HOME.z, b.pos.x + d.v.x); } }
      if (!d.att) { d.a += dt * 0.42; q = u1.set(Math.cos(d.a) * 27, 23 + Math.sin(d.a * 1.7) * 3, HOME.z + Math.sin(d.a) * 27); }
      const over = Math.abs(b.pos.x) < 22 && b.pos.z > -31 && b.pos.z < 6; if (over) q.y = Math.max(q.y, 21); u0.copy(q).sub(b.pos); const sp = d.att ? 14 : 12.5; if (u0.lengthSq() > 1) u0.normalize().multiplyScalar(sp); const rx = b.pos.x - TC[0], rz = b.pos.z - TC[1], rd = Math.hypot(rx, rz) || 1; if (rd < 15 && b.pos.y < 46 && this.tw[4].top > 45) { const k = (15 - rd) * 2.4 / rd; u0.x += rx * k; u0.z += rz * k; } d.v.lerp(u0, Math.min(1, dt * 1.5)); b.pos.addScaledVector(d.v, dt); const lo = g.terrain.heightAt(b.pos.x, b.pos.z) + 5.5; if (b.pos.y < lo) b.pos.y = lo;
      let dy = Math.atan2(d.v.x, d.v.z) - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw += dy * Math.min(1, dt * 3); d.roll += (cl(-dy * 1.2, -0.7, 0.7) - d.roll) * Math.min(1, dt * 3); d.pitch += (cl(-d.v.y * 0.04, -0.4, 0.4) + 0.12 - d.pitch) * Math.min(1, dt * 3); d.ph += dt * (d.v.y > 1 ? 7 : 4.6); fl = Math.sin(d.ph) * 0.5 - 0.12; pose(); if ((d.wT = (d.wT || 0) - dt) < 0) { d.wT = 1.35; g.audio.play('whooshbig', { pos: b.pos, vol: 0.5, rate: 0.5, ref: 16 }); }
      if (d.fire > 0) { d.fire -= dt; this.breathe(dt, p); if (d.fire <= 0) d.fire = 0; } if (b.hp < 420 && Math.random() < dt * 9) g.fx.smoke(b.pos, { dark: 0.2, s0: 0.6, s1: 2.6, life: 1.6, a: 0.5 });
    } else if (d.st === 'fall') { // shot down: ploughs into what is below
      fl = 0.75 + Math.sin(this.time * 17) * 0.12; if (Math.random() < 0.7) g.fx.smoke(b.pos, { dark: 0.15, s0: 1, s1: 4, life: 2.2, a: 0.6 }); if (d.t < 5 && b.vel.length() > 4) { let n = 0; for (let k = 0; k < 90 && n < 26; k++) { u0.set(R(-2, 2), R(-2.4, 2), R(-3.4, 3.6)).applyQuaternion(b.quat).add(b.pos); const c = worldToCell(u0.x, u0.y, u0.z); if (c >= 0 && g.world.mat[c] && g.world.mat[c] !== MAT.FOUND && u0.y > 0) { n++; g.world.damageCell(c, 420, { cause: 'impact', light: Math.random() < 0.5, vel: b.vel.clone().multiplyScalar(0.4).add(V3(R(-3, 3), R(1, 5), R(-3, 3))) }); } } if (n) { b.vel.multiplyScalar(1 - Math.min(0.3, n * 0.012)); this.thump(b); } }
      if (d.t > 1 && b.vel.lengthSq() < 0.5 || d.t > 6) { d.st = 'dead'; d.t = 0; b.air = false; this.g.world.dirty = true; } }
    else if (d.st === 'dead') { fl = 0; d.fold = Math.min(1, (d.fold || 0) + dt * 1.5); d.glow.visible = false; }
    const f = d.fold || 0; d.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.set(0, s * 0.9 * f, s * (fl - 0.95 * f)); w.scale.setScalar(1 - 0.25 * f); });
  }
  thump(b) { if (this.seen.thT > this.time) return; this.seen.thT = this.time + 0.35; const g = this.g; g.audio.play('bigimpact', { pos: b.pos, vol: 1, rate: 0.7 }); g.audio.collapse(1, { pos: b.pos }); g.shake(0.45); g.haptic(0.8); for (let i = 0; i < 8; i++) g.fx.dust(b.pos.clone().add(V3(R(-3, 3), R(-2, 1), R(-3, 3))), [0.7, 0.66, 0.6], { a: 0.5, s1: 4.5 }); }
  breathe(dt, p) {
    const d = this.dragon, g = this.g, m = this.mouth(), t = V3(p.x, p.y + 0.6, p.z).add(V3(Math.sin(this.time * 5) * 2.2, 0, Math.cos(this.time * 4) * 2.2)), dir = t.sub(m), L = dir.length(); dir.normalize(); d.hot -= dt; for (let i = 0; i < 3; i++) { const v = dir.clone().multiplyScalar(R(20, 27)).add(V3(R(-2, 2), R(-1.5, 1.5), R(-2, 2))); g.fx.fireball(m.clone().addScaledVector(dir, R(0, 1)), { vx: v.x, vy: v.y, vz: v.z, s0: 0.5, s1: R(2.2, 3.8), life: cl(L / 21, 0.4, 1.3) * R(0.8, 1.15), drag: 0.35 }); }
    if (!d.sn) { d.sn = 1; g.audio.play('kiaura', { pos: m, vol: 1, rate: 0.8, ref: 16 }); g.later(2.4, () => { d.sn = 0; }); } if (d.hot > 0) return; d.hot = 0.13; const w = g.world.raycast(m, dir, L + 8), q = g.terrain.raycast(m, dir, L + 8), h = w && (!q || w.t < q.t) ? w : q; if (!h) return; g.fx.light(h.point, 26, 0.25); const c0 = worldToCell(h.point.x, h.point.y, h.point.z); void c0;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) if (a * a + b * b + c * c <= 10) { const e = worldToCell(h.point.x + a * VOX, h.point.y + b * VOX, h.point.z + c * VOX); if (e >= 0 && g.world.mat[e]) { const k = g.world.mat[e]; g.world.damageCell(e, k === MAT.WOOD || k === MAT.GLASS || k === MAT.TILE ? 13 : 3, { cause: 'impact', vel: V3(R(-2, 2), R(0, 3), R(-2, 2)) }); } }
    for (const b of [...this.solid]) if (!b.dead && b !== d.b && b.pos.distanceTo(h.point) < 1.9 + Math.min(1.5, b.radius * 0.5)) g.damageProp(b, b.wood ? 9 : 2); if (!w || h !== w) g.terrain.scorch(h.point.x, h.point.z, 1.4); if (g.fx.fires.length < 9 && Math.random() < 0.3) g.fx.startFire(h.point.clone().add(V3(0, 0.1, 0)), 5, 0.8, g.audio); if (h.point.distanceTo(p) < 3.4) { g.shake(0.16); g.haptic(0.25); }
  }
  hurt(dmg) {
    const d = this.dragon, g = this.g, b = d.b; this.wake(); if (d.st === 'fall' || d.st === 'dead') { return; } b.hp -= dmg; if (b.hp > 0) { if (dmg > 60 || Math.random() < 0.06) { if (!(d.oT > this.time)) { d.oT = this.time + 1.6; this.roar(0.8); } } return; }
    d.st = 'fall'; d.t = 0; b.hp = Infinity; b.held = false; b.air = true; b.sleeping = false; b.sleepT = 0; d.fire = 0; const T = 1.9, q = V3(R(-4, 4), this.tw[4].top > 45 ? 9 : 4, -10); b.vel.copy(q).sub(b.pos).divideScalar(T); b.vel.y += 6.6 * T; const h = Math.hypot(b.vel.x, b.vel.z); if (h > 17) { b.vel.x *= 17 / h; b.vel.z *= 17 / h; } b.vel.y = Math.min(b.vel.y, 5); b.ang.set(R(-1, 1), R(-1.6, 1.6), R(-1.4, 1.4)); b.onHard = () => this.thump(b); this.roar(1); g.addMoney(b.value, b.pos); g.toast('O DRAGÃO CAIU!'); g.slowmo(0.4, 0.8); g.fx.fireball(b.pos, { s0: 2, s1: 6, life: 0.7 });
  }
  // ---------- hooks from the game ----------
  damage(b, dmg) {
    if (b.dragon) { this.hurt(dmg); return true; } if (b.cata) { b.hp -= dmg; if (b.hp <= 0 && !b.dead) { b.dead = true; const g = this.g, p = b.pos.clone(); this.leaveCat(); for (let i = 0; i < 16; i++) g.physics.spawnDebris(MAT.WOOD, p.clone().add(V3(R(-1.4, 1.4), R(-1.6, 1.8), R(-2.4, 2.4))), V3(R(-4, 4), R(2, 8), R(-4, 4)), V3(R(0.3, 0.6), R(0.3, 0.6), R(1.2, 4)), i % 3 ? 0x8a5a32 : 0x3a4048, {}); g.physics.removeBody(b); g.addMoney(b.value, p); g.audio.play('woodbreak', { pos: p, vol: 1, rate: 0.7 }); g.toast('A CATAPULTA QUEBROU!'); } return true; }
    const p = b.piece; if (!p) return false; b.hp -= dmg; if (b.hp <= 0 && !p.gone && !p.doom) { p.doom = true; if (p.kind === 'powder') this.g.later(R(0.05, 0.4), () => this.breakPiece(p)); else this.g.later(0, () => this.breakPiece(p)); } return true;
  }
  knock(pos, r, vel) { for (const p of this.pieces) if (!p.gone && (!p.box || r >= 3 && vel) && (p.b ? p.b.pos : p.mid).distanceTo(pos) < r + (p.box ? 0.4 : 0)) this.breakPiece(p, vel && vel.clone().multiplyScalar(0.6)); this.fellPines(q => (q.x - pos.x) ** 2 + (q.z - pos.z) ** 2 < r * r, vel); }
  fellPines(test, vel) { const I = this.pines; let n = 0; for (const q of I.list) if (!q.off && test(q)) { q.off = true; n++; I.im.setMatrixAt(q.i, M0.makeTranslation(0, -500, 0)); for (let k = 0; k < 7; k++) this.g.fx.chip(V3(q.x + R(-1, 1), R(0.5, 5), q.z + R(-1, 1)), (vel ? vel.clone().multiplyScalar(0.5) : V3(0, 2, 0)).add(V3(R(-4, 4), R(1, 6), R(-4, 4))), R(0.2, 0.5), k % 3 ? 0x3b7a3c : 0x6b4a2f); } if (n) I.im.instanceMatrix.needsUpdate = true; }
  onExplode(pos, r) { this.last = pos.clone(); this.moat.blast(pos, r); for (const p of this.pieces) if (!p.gone && !p.box && p.mid.distanceTo(pos) < r * 0.85) this.breakPiece(p, p.mid.clone().sub(pos).normalize().multiplyScalar(6)); this.fellPines(q => Math.hypot(q.x - pos.x, q.z - pos.z) < r * 0.8 && pos.y < 8, null); this.wake(); }
  swept(at, h) { // the front of the supreme punch
    this.sweepT = 1.2; this.wake(); this.moat.swept(at, h); for (const p of this.pieces) if (!p.gone && (at(p.mid, 0.6) || p.b && p.b.pos.y < -40)) { if (p.b && p.b.pos.y < -40) { p.gone = true; this.hide(p); if (p.mesh) p.mesh.visible = false; } else { if (p.kind === 'powder') p.kind = 'wood'; this.breakPiece(p, h.clone().multiplyScalar(R(14, 30)).add(V3(0, R(4, 12), 0))); } } for (let i = this.falls.length - 1; i >= 0; i--) if (at(u0.copy(this.falls[i].pv).setY(2))) this.burst(this.falls.splice(i, 1)[0], h); const q = V3(0, 0, 0); this.fellPines(o => at(q.set(o.x, 1, o.z), 0.4), h.clone().multiplyScalar(24));
  }
  shot(o, dir, len, s, hot) { return this.moat.shot(o, dir, len, s, hot); }
  cross(o, dir, len) { return this.moat.cross(o, dir, len); }
  enter(p, was, dt) { this.moat.enter(p, dt); }
  electric(p, k) { this.moat.electric(p, k); }
  pull(...a) { this.moat.pull(...a); }
  bubbles(p, n) { if (n > 3) this.moat.press(p.x, p.z, 0.5, 0.4, 0.4); }
  underwater(p) { const y = this.moat.at(p.x, p.z); return p.y < y + 0.5; }
  update(dt) {
    const g = this.g, S = g.renderer.shadowMap; S.autoUpdate = false; S.needsUpdate = (this.tick = (this.tick || 0) + 1) % 2 === 1; this.time += dt; if (this.sweepT > 0) this.sweepT -= dt;
    if (this.log.length) { for (const c of this.log) { const e = this.cellT.get(c); if (e) { const t = this.tw[e[0]], l = t.L[e[1]]; l.n--; l.x -= e[2]; l.z -= e[3]; t.dirty = true; this.cellT.delete(c); } } this.log.length = 0; this.wake(); this.chk = 0; }
    if (!(this.sweepT > 0)) this.checkTowers(); this.updateFalls(dt); if ((this.chk = (this.chk || 0) - dt) <= 0) { this.chk = 0.12; this.checkPieces(); if (this.solid.some(b => b.dead)) this.solid = this.solid.filter(b => !b.dead); }
    this.moat.update(dt, g.renderer.domElement.height * 0.72); this.updateCat(dt); this.updateDragon(dt); this.walker(dt); this.glowM.size = 2.6 + Math.sin(this.time * 11) * 0.12;
    // the shadow map covers 48 m: it follows the player by whole steps
    const p = g.labPlayer.pos, yw = g.labPlayer.yaw, sx = Math.round((p.x - Math.sin(yw) * 11) / 4) * 4, sz = Math.round((p.z - Math.cos(yw) * 11) / 4) * 4; if (sx !== this.shx || sz !== this.shz) { this.shx = sx; this.shz = sz; g.sun.target.position.set(sx, 0, sz); g.sun.position.set(sx, 0, sz).add(this.sunD); g.sun.target.updateMatrixWorld(); g.sun.updateMatrixWorld(); }
  }
  dispose() {
    const g = this.g; g.renderer.shadowMap.autoUpdate = true; this.leaveCat(); g.vmScene.visible = true; this.cat.el.remove(); removeEventListener('keydown', this.key); for (const f of this.falls) g.scene.remove(f.o); this.moat.dispose(); this.geo.dispose(); this.glowG.dispose(); this.glowM.map.dispose(); g.eye = 1; g.setGloom(0); super.dispose();
  }
}
