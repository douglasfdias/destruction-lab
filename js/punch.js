// Mega punch: no fire and no blast, only the hit and the air it pushes. The front of the shock wave bends the picture
// behind it, makes the blocks jump as it goes through them and carries a cone of damage forward.
import * as THREE from '../lib/three.module.min.js';
import { Weapon, box, cyl, M, WEAPONS, sleeveMats } from './weapons.js';
import { FISTS } from './fists.js';
import { people } from './arsenal.js';
import { MAT, MATS, VOX, worldToCell, cellCenter, RIPPLE } from './world.js';

const R = (a, b) => a + Math.random() * (b - a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const clamp = t => Math.min(1, Math.max(0, t));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
const mix = (a, b, t) => a + (b - a) * t;

// ---------------- models (knuckles toward -z, thumb at -x) ----------------
const raw = (b64, T) => new T(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer), geos = {};
export function baked(name, rough, metalness = 0) {
  if (!geos[name]) {
    const [p, n, c, t] = FISTS[name], g = geos[name] = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(raw(p, Int16Array), v => v / 50000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(raw(n, Int8Array), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(raw(c, Uint8Array), 3, true)); g.setIndex(new THREE.BufferAttribute(raw(t, Uint16Array), 1));
  }
  return new THREE.Mesh(geos[name], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness }));
}
const metal = { m: 0.7, r: 0.3 }, paint = { m: 0.2, r: 0.4 }, rubber = { r: 0.8 };
export const lathe = (pts, color, o) => { const g = new THREE.LatheGeometry(pts.map(([z, r]) => new THREE.Vector2(r, z)), 32); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, M(color, o)); m.material.side = THREE.DoubleSide; return m; };
let slM = null;
export function sleeve() { const m = baked('sleeve', 0.88); if (!slM) { slM = m.material; slM.color.setHex(0xff8a2a); sleeveMats.push(slM); } m.material = slM; return m; }
const hose = (pts, r, color) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), 20, r, 8), M(color, { r: 0.6 }));
function dial() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), A = k => Math.PI * (0.8 + 1.4 * k);
  x.fillStyle = '#f7f4ea'; x.fillRect(0, 0, 128, 128); x.lineWidth = 15;
  for (const [a, b, c] of [[0, 0.5, '#38b34a'], [0.5, 0.78, '#ffc21c'], [0.78, 1, '#e2301f']]) { x.strokeStyle = c; x.beginPath(); x.arc(64, 64, 46, A(a), A(b)); x.stroke(); }
  x.strokeStyle = '#22252b'; x.lineWidth = 3; for (let i = 0; i <= 10; i++) { const a = A(i / 10); x.beginPath(); x.moveTo(64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38); x.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); x.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a powered work glove. Armour follows the fingers, two pistons drive the fist, a gauge shows the pressure
export function gauntletModel() {
  const g = new THREE.Group(), u = g.userData, Y = 0xffb21c, D = 0x23262c, S = 0xb4bcc6;
  const hand = u.hand = new THREE.Group(); g.add(hand); hand.add(baked('rub', 0.75), baked('yel', 0.38, 0.12), baked('stl', 0.28, 0.45));
  const fo = u.fore = new THREE.Group(); g.add(fo);
  const bel = []; for (let i = 0; i <= 16; i++) bel.push([0.05 + i * 0.0036, 0.0325 + (i % 2 ? 0.0045 : 0)]); fo.add(lathe(bel, D, rubber));     // bellows at the wrist
  fo.add(lathe([[0.104, 0.034], [0.104, 0.046], [0.108, 0.05], [0.118, 0.05], [0.122, 0.046]], S, metal));
  fo.add(lathe([[0.12, 0.04], [0.121, 0.049], [0.128, 0.0545], [0.17, 0.0575], [0.215, 0.0605], [0.222, 0.058], [0.224, 0.05]], Y, paint), lathe([[0.222, 0.05], [0.222, 0.055], [0.3, 0.055], [0.3, 0.05]], D, metal));
  u.rods = [];
  for (const s of [-1, 1]) { // pistons
    const y = -0.012, x = s * 0.06; fo.add(lathe([[0.118, 0.006], [0.118, 0.014], [0.122, 0.0165], [0.134, 0.0165], [0.137, 0.014], [0.206, 0.014], [0.209, 0.0165], [0.216, 0.0165], [0.22, 0.01], [0.221, 0]], 0x4a5059, metal).translateX(x).translateY(y));
    const rod = cyl(0.0065, 0.0065, 1, 0xf2f5f8, x * 0.94, y, 0, 'z', { m: 0.85, r: 0.15 }, 14); fo.add(rod); u.rods.push(rod);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 10), M(S, metal)); eye.position.set(s * 0.05, y, 0.028); hand.add(eye);
  }
  fo.add(hose([[-0.03, 0.036, 0.18], [-0.038, 0.05, 0.158], [-0.056, 0.05, 0.13], [-0.05, 0.046, 0.08], [-0.034, 0.03, 0.045]], 0.0052, 0xc8321e), hose([[0.03, 0.036, 0.18], [0.038, 0.05, 0.158], [0.054, 0.05, 0.13], [0.046, 0.048, 0.08], [0.03, 0.032, 0.045]], 0.0052, 0x1c1e22));
  const gz = new THREE.Group(); gz.position.set(-0.012, 0.062, 0.138); gz.rotation.set(0.62, 0, 0.16); fo.add(gz); // gauge, turned to the player
  gz.add(cyl(0.025, 0.028, 0.02, S, 0, 0, 0, 'y', metal, 28)); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0245, 0.0032, 10, 32), M(S, metal)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.011; gz.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.0235, 28), new THREE.MeshBasicMaterial({ map: dial() })); face.rotation.x = -Math.PI / 2; face.position.y = 0.0108; gz.add(face);
  const nd = u.needle = new THREE.Group(); nd.position.y = 0.0128; const nb = box(0.0026, 0.0014, 0.02, 0x15171a, 0, 0, -0.007); nd.add(nb, cyl(0.0035, 0.0035, 0.003, 0x15171a, 0, 0, 0, 'y', undefined, 10)); gz.add(nd);
  const sl = sleeve(); sl.scale.set(1.12, 1.12, 1); sl.position.z = 0.012; fo.add(sl); return g;
}
const LOOKS = { luva: gauntletModel };
// ---------------- the weapon ----------------
export class MegaPunch extends Weapon {
  constructor(game, look = 'luva', def = null) {
    super(game, def || { id: 'soco', name: 'Mega punch', level: 4, hint: 'Segure para carregar, solte para socar' });
    this.look = look;
    this.rig = new THREE.Group(); this.model.add(this.rig);
    this.ct = 1.1; this.hold = 0.42; const mk = LOOKS[look];
    this.fist = mk(); this.rig.add(this.fist);
    this.left = new THREE.Group(); const l = mk(); l.scale.x = -1; this.leftU = l.userData;
    this.left.add(l); this.model.add(this.left);
    this.base.set(0, 0, 0); this.pow = 0; this.steam = 0;
  }
  ammo() { return [Math.round(this.charge * 100), 100]; }
  prep() {
    const a = this.game.audio; this.ready = false; this.status = this.look === 'luva' ? 'Ligando a luva…' : 'Concentrando…';
    this.play('raise', 0.75, () => { this.ready = true; this.status = this.hint; }, this.look === 'luva'
      ? [[0.12, () => a.play('metaldrop', { vol: 0.3, rate: 0.8 })], [0.42, () => a.play('lever', { vol: 0.5, rate: 0.7 })], [0.6, () => a.play('click', { vol: 0.4, rate: 0.6 })]]
      : this.sounds ? this.sounds('ready') : [[0.35, () => a.play('snap', { vol: 0.35, rate: 1.5 })], [0.5, () => a.play('snap', { vol: 0.3, rate: 1.8 })]]);
  }
  down() {
    super.down(); if (!this.ready || this.anim) return;
    this.charge = 0.001; this.tick = 0; const a = this.game.audio;
    if (this.sounds) this.sounds('down'); else if (this.look === 'luva') a.play('pump', { vol: 0.5, rate: 0.7 }); else a.play('stretch', { vol: 0.5, rate: 0.7 });
  }
  up() {
    const was = this.isDown; super.up();
    if (!was || !this.ready || this.anim || !this.charge) return;
    const g = this.game, p = this.pow = Math.max(0.3, this.charge);
    this.ready = false; this.from = this.charge; this.charge = 0; this.landed = false;
    g.audio.play('whooshbig', { vol: 0.9, rate: 1.25 }); g.fovPunch(9 * p); this.shout(this.sounds ? 'kiblast' : 'kiai', this.sounds ? 1.5 : 0.35 + 0.5 * p);
    if (!g.duel) { const d = this.aimDir(), b = g.player; b.vel.x += d.x * 9 * p; b.vel.z += d.z * 9 * p; } // the whole body goes with it
    this.play('punch', this.hold, () => { this.status = 'Sacudindo a mão…'; this.play('back', 0.6, () => { this.ready = true; this.status = this.hint; }); }, [[0.085, () => this.land(p)]]);
  }
  // the voice of who throws it: each boss has its own pitch (Dona Marreta's is higher)
  shout(name, vol) { const g = this.game, T = g.duel && g.player.T; return g.audio.play(name, { vol, rate: T ? (T.f ? 1.24 : T.name === 'Betoneiras' ? 0.9 : 1) : 1, rateJitter: name === 'kiai' ? 0.05 : 0, keep: true, reverb: 0.1 }); }
  land(p) {
    const g = this.game; this.landed = true; this.steam = 0.7;
    punchHit(g, g.aimFrame.getWorldPosition(V3(0, 0, 0)), this.aimDir(), p); g.onFired(this);
  }
  pose(dt) {
    const g = this.game, u = this.fist.userData, a = this.anim, L = this.look === 'luva', T = performance.now() / 1000;
    if (this.isDown && this.ready && !a && this.charge) {
      const b = this.charge; this.charge = Math.min(1, b + dt / this.ct); this.status = this.charge >= 1 ? 'Força total! Solte!' : 'Carregando…';
      this.tick -= dt; if (this.tick <= 0 && b < 1) { this.tick = 0.2; if (this.sounds) this.sounds('tick', b); else g.audio.play(L ? 'pump' : 'stretch', { vol: 0.3 + 0.3 * b, rate: 0.8 + b * 0.7 }); }
      if (b < 1 && this.charge >= 1) { if (this.sounds) this.sounds('full'); else g.audio.play(L ? 'lever' : 'snap', { vol: 0.6, rate: 0.8 }); g.haptic(0.4); }
      g.haptic(0.04 + 0.08 * this.charge); g.fovKick += (-7 * this.charge - g.fovKick) * Math.min(1, dt * 10);
    }
    const c = smooth(this.charge), q = c * c * 0.0035;
    // rest, pulled back beside the face, and fully out in the middle of the screen
    const A = [0.185, -0.15, -0.5, 0.34, 0.3, -0.5], B = [0.225, -0.135, -0.47, 0.42, 0.2, -0.25], C = [0.0, -0.05, -0.62, 0.36, 0.34, -0.42];
    let P = A.map((v, i) => mix(v, B[i], c)), str = 1, out = c * -0.02, big = 1 + (L ? 0 : c * 0.55), k = 0, S = 1.4, thin = 1;
    if (a && a.name === 'punch') {
      k = clamp(a.t / 0.085); const e = k * k * (2 - k), S0 = A.map((v, i) => mix(v, B[i], smooth(this.from || 0)));
      P = S0.map((v, i) => mix(v, C[i], e)); str = 1 + Math.sin(k * Math.PI) * 0.7; out = e * 0.06; big = 1 + (L ? 0.5 : 0.65 * this.pow + 0.1) * e; thin = 1 - 0.3 * e; S = 1.4 + 0.4 * e;
      if (k >= 1) { const r = Math.exp(-(a.t - 0.085) * 9); P[0] += R(-1, 1) * 0.006 * r; P[1] += R(-1, 1) * 0.006 * r; str = 1 - 0.14 * r * Math.cos((a.t - 0.085) * 40); }
    } else if (a && a.name === 'back') {
      const t = smooth(a.t / a.dur * 1.15), s = L ? 0 : Math.sin(a.t * 38) * 0.35 * (1 - t); P = C.map((v, i) => mix(v, A[i], t)); P[5] += s; out = 0.06 * (1 - t); big = 1 + (L ? 0.5 : 0.75) * (1 - t); thin = 1 - 0.3 * (1 - t); S = 1.4 + 0.4 * (1 - t);
    } else if (a && a.name === 'raise') { const t = easeOut(a.t / a.dur); P[1] -= (1 - t) * 0.12; P[5] += (1 - t) * 1.2; }
    this.rig.position.set(P[0] + R(-q, q), P[1] + R(-q, q), P[2] + R(-q, q)); this.rig.rotation.set(P[3], P[4], P[5]); this.rig.scale.set(S, S, S * str);
    u.hand.position.z = -out; u.hand.scale.setScalar(big); const fw = L ? mix(1, thin, 0.6) : mix(1, big, this.foreK || 0.45); u.fore.scale.set(fw, fw, 1);
    if (L) {
      for (const [U, o] of [[u, out], [this.leftU, 0]]) for (const r of U.rods) { const z1 = 0.13, z0 = 0.028 - o / fw; r.scale.set(1, 1, z1 - z0); r.position.z = (z0 + z1) / 2; }
      const w = this.charge >= 1 ? 1 + Math.sin(T * 60) * 0.05 : this.charge; this.press = mix(this.press || 0, w, Math.min(1, dt * 18)); u.needle.rotation.y = Math.PI * (0.7 - 1.4 * this.press); this.leftU.needle.rotation.y = Math.PI * 0.7;
    } else { u.skin.emissiveIntensity = 0.2 * c + (a && a.name === 'back' ? 0.14 * (1 - a.t / a.dur) : 0); }
    // the other hand keeps the guard and goes back as the punch comes
    const e = a && a.name === 'punch' ? k : a && a.name === 'back' ? 1 - smooth(a.t / a.dur) : 0;
    this.left.position.set(-0.2 - 0.03 * e + 0.015 * c, -0.17 + 0.02 * c - 0.05 * e, -0.5 - 0.05 * c + 0.13 * e); this.left.rotation.set(0.38, -0.32, 0.55); this.left.scale.setScalar(1.35);
    if (this.steam > 0 && L) { this.steam -= dt; if (Math.random() < 0.6) { const p = V3(P[0] + 0.02, P[1] + 0.1, P[2] + 0.1).applyMatrix4(g.aimFrame.matrixWorld); g.fx.smoke(p, { color: [0.95, 0.96, 0.98], a: 0.16, s0: 0.05, s1: 0.5, life: 0.5, vy: 1.6, spread: 0.2 }); } }
  }
}

// ---------------- the hit ----------------
export function punchHit(g, o, dir, p) {
  const fx = g.fx, hit = g.aimRay(o, dir, 3.6), duel = !!g.duel, down = hit && hit.normal.y > 0.7 && dir.y < -0.45;
  const at = hit ? hit.point.clone() : o.clone().addScaledVector(dir, 1.4), away = dir.clone().negate();
  // everything stops for an instant when it lands, then eases back
  if (!g.ctxAI && !g.manualSlow) { g.timeScale = 0.04; g.targetScale = 0.04; g.slowmoT = hit ? 0.1 + 0.05 * p : 0.04; }
  fx.flashSprite(at, 2.4 * p + 0.8, [1, 1, 1], 0.05); g.shake(hit ? 0.55 + 0.45 * p : 0.4 * p); g.haptic(1.2 * p); g.fovPunch(5 * p);
  const au = g.audio;
  if (hit) { au.play('bigimpact', { vol: 1, rate: 0.72, reverb: 0.5 }); au.play('cannon', { vol: 0.9, rate: 0.62, idx: 1, reverb: 0.7, lowpass: 2600 }); au.play('bullethit', { vol: 0.6, rate: 0.55 }); }
  else au.play('cannon', { vol: 0.6, rate: 0.8, idx: 1, reverb: 0.6, lowpass: 1500 });
  au.thump(1.7 * p); au.play('whooshbig', { vol: 0.8, rate: 0.55, delay: 0.09, reverb: 0.6 });
  if (hit && hit.bh && hit.what === 'b') { const b = hit.bh.b; if (!b.held) { g.physics.applyImpulse(b, dir.clone().multiplyScalar(17 * p * b.mass).add(V3(0, 5.5 * p * b.mass, 0)), at); b._punchT = g.clockT; } g.damageProp(b, 110 * p); }
  if (hit && hit.what === 'w') { slab(g, at, dir, p); fx.chipsBurst(at, 26, 0xb9b4aa, 9 * p, 0.09, away); for (let i = 0; i < 6; i++) fx.dust(at, [0.78, 0.75, 0.7], { a: 0.45, s0: 0.4, s1: R(1.6, 2.8), vx: away.x * R(2, 6) + R(-3, 3), vy: R(-1, 3), vz: away.z * R(2, 6) + R(-3, 3), life: R(0.6, 1.3), drag: 3 }); }
  if (down) { g.crater(at.x, at.z, 1.9 * p, duel ? 0.3 : 0.85 * p); g.physics.rebuildRubble(); if (!duel) { g.player.vel.y = 4.6 * p; g.player.onGround = false; } for (let i = 0; i < 40; i++) fx.chip(at, V3(R(-6, 6), R(4, 11), R(-6, 6)).multiplyScalar(p), R(0.06, 0.18), i % 3 ? 0x5d4a33 : 0x8b8a86); }
  start(g, { o: down ? at.clone().add(V3(0, 0.3, 0)) : hit ? at.clone().addScaledVector(dir, -0.3) : at, dir: down ? UP.clone() : dir.clone(), p, down, L: (down ? 9 : duel ? 36 : 13) * (0.55 + 0.45 * p), hit: !!hit, eye: o.clone() });
  if (duel) g.later(0.35, () => { if (g.duel) g.duel.onImpact(o.clone().addScaledVector(dir, 24)); });
}
export function punchVisual(g, w) { w.t = w.d = 0; w.visual = true; w.list = []; w.i = 0; w.seen = new Set(); waves.push(w); }
// the piece of wall in front of the knuckles turns to dust, the ring around it leaves in one piece
function slab(g, at, dir, p) {
  const t = V3(0, 0, 0), n = Math.ceil(2.2 / VOX), ring = [], v0 = dir.clone().multiplyScalar(24 * p);
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = -n; c <= n; c++) {
    const q = worldToCell(at.x + a * VOX, at.y + b * VOX, at.z + c * VOX); if (q < 0 || !g.world.mat[q] || g.world.mat[q] === MAT.FOUND || (g.duel && g.world.flags[q] & (2 << g.duel.boss.team))) continue;
    cellCenter(q, t).sub(at); const ax = t.dot(dir), rr = Math.sqrt(Math.max(0, t.lengthSq() - ax * ax)); if (ax < -0.5 || ax > 1.1) continue;
    if (rr < 0.75 * p) g.world.damageCell(q, 1e4, { cause: 'explosion', vel: v0.clone().add(V3(R(-3, 3), R(-1, 4), R(-3, 3))) });
    else if (rr < (g.duel ? 1.3 : 1.95) * p) ring.push(q);
  }
  // four pieces, thrown forward and a little outward
  const right = V3(0, 0, 0).crossVectors(dir, UP).normalize(), parts = [[], [], [], []];
  for (const q of ring) { if (!g.world.mat[q]) continue; cellCenter(q, t).sub(at); parts[(t.dot(right) > 0 ? 1 : 0) + (t.y > 0 ? 2 : 0)].push(q); }
  parts.forEach((cells, i) => {
    if (cells.length < 2) return; for (const c of cells) g.fx.removeCellDecals(c); g.addMoney(cells.length * 60, at);
    const b = g.physics.spawnChunk(g.world.takeCells(cells)); if (!b) return;
    b.vel.copy(dir).multiplyScalar(R(13, 17) * p).addScaledVector(right, (i & 1 ? 1 : -1) * R(1, 3)).add(V3(0, i > 1 ? R(2, 4) : R(0, 1.5), 0)); b.ang.set(R(-6, 6), R(-6, 6), R(-6, 6));
  });
}

// ---------------- the wave ----------------
const waves = []; let rig = null;
function start(g, w) {
  w.t = 0; w.d = 0; w.seen = new Set(); w.right = V3(0, 0, 0).crossVectors(w.dir, Math.abs(w.dir.y) > 0.9 ? V3(1, 0, 0) : UP).normalize(); w.up = V3(0, 0, 0).crossVectors(w.right, w.dir);
  w.duel = !!g.duel; w.team = w.duel ? 2 << g.duel.boss.team : 0; w.me = g.player;
  // solid cells in reach, sorted by how soon the front gets to them
  const n = Math.ceil(w.L / VOX), t = V3(0, 0, 0), list = [];
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = -n; c <= n; c++) {
    const q = worldToCell(w.o.x + a * VOX, w.o.y + b * VOX, w.o.z + c * VOX); if (q < 0 || !g.world.mat[q] || g.world.flags[q] & w.team) continue;
    cellCenter(q, t).sub(w.o); const d = t.length(); if (d > w.L) continue;
    if (w.down) { if (t.y > 2.2) continue; } else { const ax = t.dot(w.dir), rr = Math.sqrt(Math.max(0, d * d - ax * ax)); if (ax < 0 || rr > 0.7 + ax * (w.duel ? 0.12 : 0.42)) continue; }
    list.push({ q, d });
  }
  w.list = list.sort((a, b) => a.d - b.d); w.i = 0; w.dur = w.L / 34; waves.push(w);
}
export function punchClear() { waves.length = 0; RIPPLE.amp.value = 0; }
export function punchUpdate(g, dt) {
  RIPPLE.amp.value = 0;
  for (let wi = waves.length - 1; wi >= 0; wi--) {
    const w = waves[wi], was = w.d; w.t += dt; const k = clamp(w.t / w.dur); w.k = k; w.d = w.L * (1 - Math.pow(1 - k, 1.7));
    if (w.t > w.dur + 0.5) { waves.splice(wi, 1); continue; }
    const t = V3(0, 0, 0), u = V3(0, 0, 0), fall = Math.pow(1 - k, 1.1), W = g.world;
    RIPPLE.pos.value.set(w.o.x, w.o.y, w.o.z, w.L * 1.25 * easeOut(w.t / (w.dur * 1.5))); RIPPLE.amp.value = Math.max(RIPPLE.amp.value, 0.42 * w.p * Math.pow(1 - clamp(w.t / (w.dur * 1.5)), 1.3));
    if (w.visual) continue;
    // Duel: the wave crosses the yard and shoves whoever it finds, dizzy but not badly hurt
    if (w.duel) for (const b of people(g)) {
      if (b === w.me || w.seen.has(b)) continue; t.copy(b.pos).sub(w.o); t.y += 1; const ax = t.dot(w.dir), d = t.length(); if (ax < 0.5 || d > w.d || Math.sqrt(Math.max(0, d * d - ax * ax)) > 1.3 + ax * 0.05) continue;
      w.seen.add(b); const near = d < 5; g.duel.damage(b, (near ? 34 : 13) * w.p, 'soco', b.headPos ? b.headPos() : b.pos); if (!b.vel || b.crate) continue;
      const v = (near ? 13 : 8) * w.p; b.vel.x += w.dir.x * v; b.vel.z += w.dir.z * v; b.vel.y += 3.5 * w.p; b.knockT = 0.6; b.onGround = false;
      if (w.p > 0.6) { if (b.T && !b.crewMember && !b.ko) { if (g.duel.realtime) b.stunT = Math.max(b.stunT || 0, 2.5); else b.dizzy = 1; } else if (b.stunT != null) b.stunT = Math.max(b.stunT, 2.5); }
    }
    while (w.i < w.list.length && w.list[w.i].d <= w.d) {
      const { q, d } = w.list[w.i++], m = W.mat[q]; if (!m) continue;
      cellCenter(q, t); u.copy(t).sub(w.o).divideScalar(d || 1); let att = 1;
      if (d > 0.8) W.traverse(w.o, u, d - VOX * 0.6, cc => { if (cc !== q) att *= 1 - MATS[W.mat[cc]].block * 0.4; return att < 0.05; });
      const f = Math.pow(1 - d / w.L, 1.3), dmg = m === MAT.GLASS ? 50 : (g.duel ? 120 : 210) * w.p * f * att * R(0.55, 1.35);
      if (dmg > 2) W.damageCell(q, dmg, { cause: 'explosion', vel: u.clone().lerp(w.dir, w.down ? 0.4 : 0.6).multiplyScalar(R(9, 22) * (0.35 + f) * w.p).add(V3(0, R(0, 3), 0)) });
    }
    if (k < 1) {
      // loose things ride the front
      let un = false; const ph = g.physics;
      for (const l of [ph.props, ph.bodies, ph.frozen]) for (let i = l.length - 1; i >= 0; i--) {
        const b = l[i]; if (w.seen.has(b) || (w.duel && b.pos.distanceTo(w.o) < 2) || b.dead || b.held || b._punchT === g.clockT) continue; t.copy(b.pos).sub(w.o); const d = t.length(); if (d > w.d + b.radius * 0.5 || d > w.L) continue;
        const ax = t.dot(w.dir); if (!w.down && (ax < -0.5 || Math.sqrt(Math.max(0, d * d - ax * ax)) > 1.2 + ax * 0.6)) continue; w.seen.add(b); t.y = 0; t.normalize(); if (!w.down) t.lerp(w.dir, 0.5);
        const v = 13 * w.p * (1 - d / w.L) / (0.6 + b.mass * 0.45); if (b.frozen) un = true; ph.applyImpulse(b, t.multiplyScalar(v * b.mass).add(V3(0, v * b.mass * (w.down ? 0.9 : 0.4), 0)), b.pos.clone().add(V3(R(-0.2, 0.2), -0.1, R(-0.2, 0.2))));
        if (b.kind === 'prop') g.damageProp(b, 70 * w.p * (1 - d / w.L));
      }
      if (un) ph.rebuildRubble();
      if (g.vapor && g.vapor.knock && !w.vk && w.d > 3) { w.vk = 1; g.vapor.knock(w.o.clone().addScaledVector(w.dir, w.down ? 0 : 4), 4, w.dir.clone().multiplyScalar(8)); }
      // dust leaves the ground along the front
      w.acc = (w.acc || 0) + (w.d - was) * (w.down ? 16 : 7) * (g.q.fx || 0.75);
      while (w.acc > 1) { w.acc--; const a = w.down ? R(0, 6.283) : R(-0.5, 0.5), h = w.down ? V3(Math.cos(a), 0, Math.sin(a)) : V3(w.dir.x, 0, w.dir.z).applyAxisAngle(UP, a), d = R(was, w.d) + 0.6; t.copy(w.o).addScaledVector(h, d); const gy = g.terrain.heightAt(t.x, t.z); if (w.o.y - gy > 3.5) continue; const s = 6 * fall + 1.5; g.fx.dust(V3(t.x, gy + 0.15, t.z), [0.68, 0.63, 0.55], { vx: h.x * s, vz: h.z * s, vy: R(0.4, 2), a: 0.4 * (0.4 + fall), s0: 0.4, s1: R(1.4, 2.6), life: R(0.7, 1.5), drag: 2.4 }); }
      // and out of the walls it goes through
      for (let i = 0; i < 9; i++) { const c = w.list[(Math.random() * w.list.length) | 0]; if (!c || Math.abs(c.d - w.d) > 1.4 || !W.mat[c.q]) continue; const D = MATS[W.mat[c.q]].dust; if (D) g.fx.dust(cellCenter(c.q, t).clone().addScaledVector(w.dir, -0.3), D, { a: 0.35, s0: 0.2, s1: R(0.8, 1.6), vx: -w.dir.x * 1.5, vz: -w.dir.z * 1.5, vy: R(0, 0.5), life: R(0.5, 1.1) }); }
    }
  }
}

// ---------------- the look of the wave: the picture is copied and drawn again bent along rings of moving air ----------------
function make(g) {
  const s = new THREE.Scene(), rings = [], sz = g.renderer.getDrawingBufferSize(new THREE.Vector2()), tex = new THREE.FramebufferTexture(sz.x, sz.y);
  const prof = []; for (let i = 0; i <= 10; i++) { const a = i / 10; prof.push(new THREE.Vector2(0.62 + a * 0.38, -0.34 * a * a)); } // a shallow bowl, bent back at the rim
  const geo = new THREE.LatheGeometry(prof, 72);
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
      uniforms: { tex: { value: tex }, res: { value: sz }, a: { value: 0 }, bend: { value: 0.05 }, fogk: { value: 0 }, seed: { value: i * 7.3 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tex; uniform vec2 res; uniform float a, bend, fogk, seed; varying vec2 vU;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 uv = gl_FragCoord.xy / res, d = vec2(dFdx(vU.y), dFdy(vU.y)); d /= max(length(d), 1e-6);
          float x = (vU.y - 0.62) / 0.38, env = x < 0.0 ? smoothstep(-1.63, 0.0, x) : 1.0 - smoothstep(0.55, 1.0, x); // steep outer edge, long soft tail
          float ang = abs(vU.x - 0.5) * 60.0, st = 0.55 + 0.45 * n(vec2(ang, seed)), w = env * a;
          vec2 off = d * bend * w * (0.75 + 0.5 * st) * vec2(res.y / res.x, 1.0);
          vec3 c = vec3(texture2D(tex, uv - off * 1.12).r, texture2D(tex, uv - off).g, texture2D(tex, uv - off * 0.88).b);
          float edge = exp(-pow((x - 0.42) * 6.5, 2.0));
          c *= 1.0 - 0.22 * w * exp(-pow((x + 0.25) * 3.0, 2.0));                 // thin dark band behind the bright front
          c = mix(c, vec3(1.0), clamp(edge * a * 0.5 + env * env * fogk * st * (0.4 + 0.6 * n(vec2(ang * 0.4, vU.y * 5.0 + seed))), 0.0, 0.85));
          gl_FragColor = vec4(c, smoothstep(0.0, 0.06, w));
        }` }));
    m.frustumCulled = false; m.visible = false; s.add(m); rings.push(m);
  }
  return { s, rings, tex, sz };
}
export function punchWarm(g) { rig = make(g); for (const m of rig.rings) m.visible = true; try { g.renderer.compile(rig.s, g.camera); } catch (e) {} for (const m of rig.rings) m.visible = false; }
export function punchRender(g) {
  const w = waves[waves.length - 1]; if (!w) return;
  const r = g.renderer, sz = r.getDrawingBufferSize(new THREE.Vector2()); if (!rig || !rig.sz.equals(sz)) { if (rig) rig.tex.dispose(); rig = make(g); }
  let any = false;
  rig.rings.forEach((m, i) => {
    const t = (w.t - i * 0.05) / (w.dur * 1.15); m.visible = t > 0 && t < 1; if (!m.visible) return; any = true;
    const e = 1 - Math.pow(1 - t, 1.7), d = w.L * e, U = m.material.uniforms, s = [1, 0.62, 0.4][i];
    if (w.down) { m.position.copy(w.o).addScaledVector(UP, 0.1 + i * 0.35); m.scale.set(0.5 + d, 0.5 + d * 0.32, 0.5 + d); }
    else { m.position.copy(w.o).addScaledVector(w.dir, d * 0.8); const q = 0.4 + d * (1.0 - i * 0.2); m.scale.setScalar(q); }
    m.quaternion.setFromUnitVectors(UP, w.dir);
    U.a.value = Math.pow(1 - t, 0.75) * s; U.bend.value = 0.1 * (0.5 + 0.5 * w.p); U.fogk.value = (w.down ? 0.95 : 0.55) * s * Math.pow(1 - t, 1.6);
  });
  if (!any) return;
  r.copyFramebufferToTexture(rig.tex); r.render(rig.s, g.camera);
}
WEAPONS.push(MegaPunch);
export const addLook = (k, f) => { LOOKS[k] = f; };
