// Third batch: freeze ray, super magnet, meteor shower, tornado and the giant rubber duck. Also the arsenal's categories.
import * as THREE from '../lib/three.module.min.js';
import { Weapon, arm, box, cyl, M, WEAPONS, order } from './weapons.js';
import { MAT, VOX, NX, NZ, cellCenter, worldToCell } from './world.js';
import { SPECIAL, EXT, specialMeshes, specialGravity, people, glowMat } from './arsenal.js';
import { Audio } from './audio.js';

const R = (a, b) => a + Math.random() * (b - a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const easeOut = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const pulse = (t, a, b) => (t < a || t > b) ? 0 : Math.sin((t - a) / (b - a) * Math.PI);
const G = -9.81 * 1.35, UP = V3(0, 1, 0);
const eye = g => g.aimFrame.getWorldPosition(V3(0, 0, 0));
const loose = b => !b.dead && !b.held && b.prop !== 'loco';
const awake = b => { b.sleeping = false; b.sleepT = 0; b.age = Math.min(b.age, 1); };

// ---------------- Raio congelante ----------------
const ICE = 0xa8ecff;
class FreezeRay extends Weapon {
  constructor(game) {
    super(game, { id: 'gelo', name: 'Raio congelante', level: 3, hint: 'Segure para congelar. Depois qualquer tiro estilhaça!' });
    const g = this.gun = new THREE.Group();
    g.add(cyl(0.045, 0.05, 0.26, 0xe8f4fb, 0, 0, -0.05, 'z', { r: 0.35 }, 18), cyl(0.06, 0.035, 0.07, 0x3a8fd0, 0, 0, -0.21, 'z', { m: 0.4 }, 18));
    const tank = cyl(0.04, 0.04, 0.16, 0x6fd6ff, 0, 0.085, -0.01, 'z', { r: 0.15, e: 0x1e7fb0, ei: 0.7 }, 16); g.add(tank);
    g.add(cyl(0.044, 0.044, 0.02, 0x2b3a4a, 0, 0.085, 0.07, 'z'), cyl(0.044, 0.044, 0.02, 0x2b3a4a, 0, 0.085, -0.09, 'z'));
    this.crystals = [];
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, c = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.09, 5), M(0xd4f6ff, { r: 0.1, e: 0x58c8ff, ei: 0.8 })); c.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.26); c.rotation.x = -Math.PI / 2; g.add(c); this.crystals.push(c); }
    const grip = box(0.032, 0.1, 0.045, 0x22303f, 0, -0.075, 0.04); grip.rotation.x = -0.2; g.add(grip);
    this.muzzle.position.z = -0.3; g.add(this.muzzle);
    const rh = arm(1); rh.position.set(0, -0.085, 0.06); rh.rotation.x = 0.25; g.add(rh);
    const lh = arm(-1); lh.position.set(-0.04, -0.05, -0.12); lh.rotation.set(0.2, 0.3, 0.2); g.add(lh);
    this.model.add(g); this.base.set(0.2, -0.16, -0.38); this.fuel = 1; this.tick = 0;
  }
  ammo() { return [Math.round(this.fuel * 100), 100]; }
  stopLoops() { if (this.h) { this.h.stop(); this.h = null; } }
  down() {
    super.down(); if (!this.ready || this.anim) return;
    const g = this.game;
    if (g.duel) { this.ready = false; freezeAt(g, this, 1.9, true); g.onFired(this); this.kick.z = 0.05; this.play('cool', 1.4, () => { this.ready = true; }); return; }
    this.stopLoops(); this.h = g.audio.hiss({ freq: 5200, q: 0.8, vol: 0.35 });
  }
  up() { super.up(); this.stopLoops(); }
  pose(dt) {
    const g = this.game, on = this.isDown && this.ready && !this.anim && !g.duel && this.fuel > 0.02;
    if (on) { this.fuel = Math.max(0, this.fuel - dt / 7); this.tick -= dt; if (this.tick <= 0) { this.tick = 0.05; freezeAt(g, this, 1.05, false); } if (this.fuel <= 0.02) { this.stopLoops(); this.isDown = false; } }
    else this.fuel = Math.min(1, this.fuel + dt / 3);
    this.crystals.forEach((c, i) => c.scale.setScalar(on ? 1 + 0.3 * Math.sin(performance.now() / 40 + i) : 1));
    this.gun.position.set(on ? R(-1, 1) * 0.002 : 0, on ? R(-1, 1) * 0.002 : 0, 0);
    if (this.ready) this.status = on ? 'Congelando…' : this.hint;
  }
}
const dirs6 = () => [1, -1, NX, -NX, NX * NZ, -NX * NZ];
function freezeAt(g, w, rad, big) {
  const o = eye(g), dir = w.aimDir(0.004), hit = g.aimRay(o, dir, 34), from = w.muzzleWorld(), end = hit ? hit.point : o.clone().addScaledVector(dir, 34);
  g.fx.tracer(from, end, big ? 0.12 : 0.05, big ? 0.25 : 0.07, 0x9fe8ff); g.fx.tracer(from, end, big ? 0.05 : 0.02, big ? 0.25 : 0.07, 0xffffff);
  g.fx.light(end, big ? 60 : 14, big ? 0.5 : 0.1, 0x80d8ff);
  if (big) { g.audio.shimmer(true, { vol: 0.5 }); g.audio.zap(0.3, { vol: 0.3 }); }
  if (g.vapor && g.vapor.freeze && g.vapor.freeze(o, dir, hit ? hit.t : 34, big ? 1.8 : 0.9)) return; // the pool freezes over
  if (!hit) return;
  g.fx.smoke(end, { color: [0.86, 0.96, 1], a: 0.3, s0: 0.3, s1: 1.5, life: 1, vy: 0.3 });
  for (let i = 0; i < (big ? 24 : 2); i++) g.fx.spark(end, V3(R(-3, 3), R(-1, 3), R(-3, 3)), { size: 0.06, life: 0.5, g: -3, g0: 0.95, b0: 1 });
  const n = Math.ceil(rad / VOX), t = V3(0, 0, 0);
  if (hit.what === 'w') for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = -n; c <= n; c++) {
    const q = worldToCell(end.x + a * VOX, end.y + b * VOX, end.z + c * VOX);
    if (q < 0 || !g.world.mat[q] || g.world.mat[q] === MAT.FOUND || g.frozen.has(q) || cellCenter(q, t).distanceTo(end) > rad * R(0.8, 1.1)) continue;
    g.frozen.add(q); g.world.hp[q] = Math.min(g.world.hp[q], 5); g.world.setTint(q, ICE, 1.45);
  }
  if (hit.what === 'b' && hit.bh.b.kind === 'prop') iceProp(g, hit.bh.b);
  if (hit.what === 'boss') icePerson(g, hit.boh.b, 3.5);
  else if (g.duel) for (const b of people(g)) if (b !== g.player && b.pos.distanceTo(end) < rad + 0.8) icePerson(g, b, 2.5);
}
const iceMat = () => new THREE.MeshStandardMaterial({ color: 0xbdf0ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.5, depthWrite: false });
let _ice = null;
function iceProp(g, b) {
  if (b.ice || b.held || !b.mesh || b.prop === 'loco') return;
  b.ice = new THREE.Mesh(new THREE.BoxGeometry(b.half.x * 2.12, b.half.y * 2.15, b.half.z * 2.15), _ice || (_ice = iceMat())); b.mesh.add(b.ice); b.hp = Math.min(b.hp, 14);
  g.audio.play('glasshit', { pos: b.pos, vol: 0.7, rate: 0.7 });
}
function icePerson(g, b, s) {
  if ((b.iceT || 0) > g.clockT) return; b.iceT = g.clockT + s;
  g.duel.damage(b, 6, 'gelo', b.headPos ? b.headPos() : b.pos);
  if (b.T && !b.ko) { if (g.duel.realtime) b.stunT = Math.max(b.stunT || 0, s + 1); else b.dizzy = 1; } else if (b.stunT != null) b.stunT = Math.max(b.stunT, s + 1);
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2.1, 1), _ice || (_ice = iceMat())); g.scene.add(m); g.iceBoxes.push({ m, b });
}
// a frozen block breaks like glass and takes its frozen neighbours with it
export function shatterFrozen(g, c, pos) {
  for (let i = 0; i < 5; i++) g.fx.shard(pos.clone().add(V3(R(-0.25, 0.25), R(-0.25, 0.25), R(-0.25, 0.25))), V3(R(-3, 3), R(0, 4), R(-3, 3)));
  for (let i = 0; i < 3; i++) g.fx.chip(pos, V3(R(-3, 3), R(1, 4), R(-3, 3)), R(0.08, 0.2), ICE);
  for (const d of dirs6()) { const n = c + d; if (g.frozen.has(n) && Math.random() < 0.85) g.later(R(0.02, 0.09), () => { if (g.frozen.has(n)) g.world.damageCell(n, 1e6, { cause: 'ice', vel: V3(0, 0, 0) }); }); }
}

// ---------------- Super ímã ----------------
export function magnetModel(s = 1) {
  const g = new THREE.Group(), red = M(0xe02c2c, { r: 0.35, m: 0.2 }), grey = M(0xd9dee5, { m: 0.8, r: 0.25 });
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.075 * s, 0.027 * s, 12, 24, Math.PI), red); t.rotation.x = Math.PI / 2; g.add(t); // opens toward -z after the flip below
  t.rotation.set(Math.PI / 2, 0, 0); t.scale.y = 1;
  for (const x of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.027 * s, 0.027 * s, 0.09 * s, 12), red); a.rotation.x = Math.PI / 2; a.position.set(x * 0.075 * s, 0, -0.045 * s); g.add(a); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * s, 0.028 * s, 0.045 * s, 12), grey); b.rotation.x = Math.PI / 2; b.position.set(x * 0.075 * s, 0, -0.11 * s); g.add(b); }
  return g;
}
class Magnet extends Weapon {
  constructor(game) {
    super(game, { id: 'ima', name: 'Super ímã', level: 4, hint: 'Segure: puxa carros e metal. Solte: arremessa tudo' });
    const g = this.gun = new THREE.Group(); this.mag = magnetModel(1.25); this.mag.position.z = -0.12; g.add(this.mag);
    g.add(cyl(0.022, 0.026, 0.16, 0x2b2f38, 0, 0, 0.05, 'z'));
    const rh = arm(1); rh.position.set(0, -0.02, 0.1); rh.rotation.x = 0.1; g.add(rh);
    this.model.add(g); this.muzzle.position.z = -0.3; g.add(this.muzzle); this.base.set(0.2, -0.15, -0.36); this.caught = new Set(); this.t = 0;
  }
  ammo() { return [this.caught.size, 12]; }
  stopLoops() { if (this.h) { this.h.stop(); this.h = null; } }
  target() { return eye(this.game).addScaledVector(this.aimDir(), 5.5).add(V3(0, 0.4, 0)); }
  down() { super.down(); if (!this.ready || this.anim) return; this.caught.clear(); this.t = 0; this.stopLoops(); this.h = this.game.audio.drone(true, { vol: 0.35 }); }
  up() {
    const was = this.isDown; super.up(); this.stopLoops();
    if (!was || !this.ready || this.anim) return;
    const g = this.game, dir = this.aimDir(0.002), at = this.target();
    // never empty-handed: scrap from the pocket
    for (let i = this.caught.size; i < (g.duel ? 9 : 5); i++) { const b = g.physics.spawnDebris(MAT.METAL, at.clone().add(V3(R(-0.7, 0.7), R(-0.5, 0.5), R(-0.7, 0.7))), V3(0, 0, 0), R(0.5, 0.9), 0x8ea3b8, { breakable: false }); if (b) this.caught.add(b); }
    for (const b of this.caught) { if (b.dead || b.pos.distanceTo(at) > 6) continue; awake(b); b.vel.copy(dir).multiplyScalar(b.kind === 'prop' ? 26 : 34).add(V3(R(-1.2, 1.2), R(0.5, 2.5), R(-1.2, 1.2))); b.ang.set(R(-6, 6), R(-6, 6), R(-6, 6)); g.flung.push({ b, t: 1.6, n: 0, by: g.player }); }
    this.caught.clear(); g.onFired(this);
    g.audio.play('whooshbig', { vol: 0.9, rate: 0.6 }); g.audio.play('metalfall', { vol: 0.6, rate: 0.8 }); g.audio.zap(0.4, { vol: 0.4 });
    this.kick.z = 0.12; g.recoil(0.02, 0); g.shake(0.35); g.haptic(0.6); this.ready = false;
    this.play('cool', 0.8, () => { this.ready = true; });
    if (g.duel) { const h = g.aimRay(eye(g), dir, 60); if (h) g.later(h.t / 32, () => { g.wreckHit(h.point, h.normal, 26); g.explodeCells(h.point, 1.3); g.duel.onImpact(h.point); }); }
  }
  pose(dt) {
    const g = this.game, on = this.isDown && this.ready && !this.anim;
    this.mag.rotation.z = on ? Math.sin(performance.now() / 25) * 0.05 : 0;
    if (!on) { if (this.ready) this.status = this.hint; return; }
    this.t += dt; const o = eye(g), dir = this.aimDir(), at = this.target(), d = V3(0, 0, 0), ph = g.physics;
    this.status = `Puxando… ${this.caught.size} peças`;
    for (const list of [ph.bodies, ph.props]) for (const b of list) {
      if (!loose(b)) { if (b.held && b.prop !== 'hub' && b.pos.distanceTo(o) < 22 && d.copy(b.pos).sub(o).normalize().dot(dir) > 0.93) g.damageProp(b, 60 * dt); continue; }
      const metal = b.kind === 'prop' ? b.prop !== 'wood' : b.mainMat === MAT.METAL; if (!metal) continue;
      d.copy(b.pos).sub(o); const L = d.length(); if (L > 24 || d.dot(dir) / L < 0.6) continue;
      if (this.caught.size >= 26 && !this.caught.has(b)) continue;
      this.caught.add(b); awake(b);
      d.copy(at).sub(b.pos); const D = d.length(); d.divideScalar(D || 1);
      const sp = Math.min(15, D * 4); b.vel.lerp(d.multiplyScalar(sp).add(V3(0, D > 3 ? 1.5 : 0, 0)), Math.min(1, dt * 4)); b.vel.y -= G * dt * 0.9;
    }
    // rips metal blocks out of whatever is in the crosshair
    const h = g.aimRay(o, dir, 24);
    if (h && ph.bodies.length < ph.q.maxBodies - 15) for (let i = 0, got = 0; i < 40 && got < 1; i++) { const c = worldToCell(h.point.x + R(-3.5, 3.5), h.point.y + R(-3, 3), h.point.z + R(-3.5, 3.5)); if (c >= 0 && g.world.mat[c] === MAT.METAL) { got++; g.world.damageCell(c, 900 * dt * 12, { cause: 'kinetic', vel: o.clone().sub(h.point).normalize().multiplyScalar(10) }); } }
    if (Math.random() < 0.6) { const a = R(0, 6.28), s = at.clone().add(V3(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0).applyQuaternion(g.camera.quaternion)); g.fx.spark(s, this.muzzleWorld().sub(s).multiplyScalar(2), { size: 0.06, life: 0.35, g: 0, g0: 0.6, b0: 1 }); }
    g.shake(dt * 0.5);
  }
}

// ---------------- Chuva de meteoros ----------------
const FALL = [2.5, 3.2, 3.75, 4.3, 4.85, 5.5, 6.05, 6.55, 7.05, 7.65, 8.25]; // seconds until each rock lands: the big ones (0, 4, 8, 10) match the accents of the music
class Meteors extends Weapon {
  constructor(game) {
    super(game, { id: 'meteoro', name: 'Chuva de meteoros', level: 5, hint: 'Toque no alvo: o feitiço chama os meteoros' });
    const g = this.gun = new THREE.Group(), wood = 0x4a2c18, pts = []; // a carved wizard's wand, from pommel to tip
    for (const [r, z] of [[0, 0.075], [0.011, 0.073], [0.0145, 0.064], [0.011, 0.055], [0.0085, 0.05], [0.0125, 0.044], [0.0135, 0.02], [0.012, -0.01], [0.0135, -0.03], [0.009, -0.037], [0.0125, -0.043], [0.0125, -0.05], [0.0082, -0.056], [0.0078, -0.1], [0.0088, -0.106], [0.0072, -0.112], [0.0062, -0.18], [0.0068, -0.186], [0.0054, -0.192], [0.004, -0.27], [0.0032, -0.3], [0, -0.302]]) pts.push(new THREE.Vector2(r, -z));
    const stick = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), M(wood, { r: 0.55 })), q = stick.geometry.attributes.position; // slightly crooked, with grain
    for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = Math.max(0, y); q.setXYZ(i, q.getX(i) + Math.sin(k * 24) * 0.0035 * Math.min(1, k * 12), y, q.getZ(i) + Math.sin(k * 17 + 1) * 0.003 * Math.min(1, k * 12)); }
    stick.geometry.computeVertexNormals(); stick.rotation.x = -Math.PI / 2; g.add(stick);
    for (let i = 0; i < 9; i++) { const v = new THREE.Mesh(new THREE.TorusGeometry(0.0135, 0.0022, 6, 14), M(0x2e1a0e, { r: 0.7 })); v.position.z = 0.036 - i * 0.0085; v.rotation.set(0.25, 0.15, 0); g.add(v); }
    this.tip = new THREE.Group(); this.tip.position.z = -0.303; const gc = document.createElement('canvas'); gc.width = gc.height = 64; const gx = gc.getContext('2d'), gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); // soft light, no hard edge
    for (const [p, c] of [[0, 'rgba(255,255,240,1)'], [0.14, 'rgba(255,226,140,.95)'], [0.35, 'rgba(255,140,40,.4)'], [0.7, 'rgba(255,80,20,.1)'], [1, 'rgba(255,60,10,0)']]) gr.addColorStop(p, c); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); halo.scale.setScalar(0.085); this.tip.add(halo); g.add(this.tip);
    const rh = arm(1); rh.position.set(0.004, -0.02, 0.03); rh.rotation.x = 0.3; rh.scale.setScalar(0.85); g.add(rh);
    this.muzzle.position.z = -0.31; g.add(this.muzzle); this.model.add(g); this.base.set(0.19, -0.15, -0.36); this.cast = 9; this.glow = 1;
  }
  ammo() { return [this.ready ? 1 : 0, 1]; }
  prep() { this.status = 'Preparando o feitiço…'; this.play('raise', 0.9, () => { this.ready = true; this.status = this.hint; }, [[0.25, () => this.game.audio.play('sparkle', { vol: 0.14, rate: 1.2 })]]); }
  down() {
    super.down(); if (!this.ready || this.anim) return;
    const g = this.game, hit = g.aimRay(eye(g), this.aimDir(0.002), 120);
    if (!hit) { this.status = 'Mire em algum lugar'; g.audio.beep(400, 0.12, 0.12); return; }
    this.ready = false; g.onFired(this); const at = hit.what === 'boss' ? hit.boh.b.pos.clone() : hit.point.clone(), duel = !!g.duel, N = duel ? 4 : 11, a0 = R(0, 6.283);
    const dir = V3(Math.cos(a0) * 0.4, -1, Math.sin(a0) * 0.4).normalize();
    for (let i = 0; i < N; i++) {
      const a = R(0, 6.283), r = i ? Math.sqrt(Math.random()) * (duel ? 2.6 : i % 4 && i < 10 ? 7 : 3) : 0, q = at.clone().add(V3(Math.cos(a) * r, 0, Math.sin(a) * r));
      g.spawnProjectile('meteor', q.addScaledVector(dir, -34 * (duel ? [2.5, 3.2, 3.9, 4.85][i] : FALL[i])), dir.clone().multiplyScalar(34)).n = i;
    }
    g.audio.omen(duel ? 6.5 : 0); g.toast('CHUVA DE METEOROS!'); g.haptic(0.4); this.cast = 0; g.gloomT = duel ? 6 : 9.4;
    g.audio.play('sparkle', { vol: 0.4, rate: 0.8 }); g.audio.play('whooshbig', { vol: 0.5, rate: 0.7 });
    for (let k = 0; k < 5; k++) g.later(0.75 + k * 0.05, () => g.fx.tracer(this.muzzleWorld(), at.clone().add(V3(0, 55, 0)), 0.012, 0.16, 0xffa040)); // the spell shoots up to the sky
    this.play('cool', duel ? 4 : 6.5, () => this.prep());
  }
  pose(dt) { // a loop in the air, then the wand points at the sky and stays lit while the rocks fall
    const t = this.cast += dt, loop = Math.min(1, t / 0.7), a = loop * 6.283, w = t < 0.7 ? Math.sin(loop * Math.PI) : 0, up = t < 0.6 ? 0 : t < 3.4 ? easeOut((t - 0.6) / 0.18) : 1 - easeOut((t - 3.4) / 0.6);
    this.gun.rotation.set(0.42 + Math.sin(a) * 0.5 * w + up * 0.55, 0.3 + (1 - Math.cos(a)) * 0.3 * w - up * 0.05, 0); this.gun.position.set(-0.03 * up, 0.035 * up + Math.sin(a) * 0.03 * w, -0.03 * up);
    const lit = t < 5 ? 2.2 : this.ready ? 1 : 0.35; this.glow += (lit - this.glow) * Math.min(1, dt * 7); this.tip.scale.setScalar(this.glow * (1 + 0.15 * Math.sin(performance.now() * 0.013)));
    if (Math.random() < (t < 3.6 ? 0.9 : 0.12)) this.game.fx.spark(this.muzzleWorld(), V3(R(-0.6, 0.6), R(-0.2, 1.1), R(-0.6, 0.6)), { size: t < 3.6 ? 0.035 : 0.02, life: 0.5 });
  }
}
specialMeshes.meteor = () => {
  const g = new THREE.Group(), r = R(0.4, 0.75), geo = new THREE.IcosahedronGeometry(r, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const n = 0.86 + 0.24 * Math.abs(Math.sin(p.getX(i) * 9 + p.getY(i) * 7 + p.getZ(i) * 11)); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n); } geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, M(0x4a3228, { r: 1, e: 0xff4a08, ei: 0.55 }))); const h = new THREE.Mesh(new THREE.SphereGeometry(r * 1.45, 12, 10), glowMat(0xff7a20, 0.35)); g.add(h); return g;
};
specialGravity.meteor = -0.001;
EXT.meteor = {
  update(g, p, dt) { if (!p.roar && p.pos.y < 50) { p.roar = true; g.audio.meteorFall(p.n, { pos: V3(p.pos.x, 4, p.pos.z) }); } p.trailAcc += dt; while (p.trailAcc > 0.035) { p.trailAcc -= 0.035; if (p.pos.y < 45) { g.fx.fireball(p.pos, { s0: 1.1, s1: 0.4, life: 0.35, vy: 0 }); if (Math.random() < 0.5) g.fx.smoke(p.pos, { dark: 0.25, s0: 0.5, s1: 1.8, life: 1.2, a: 0.4, vy: 0.3 }); } } if (p.age > 12) p.dead = true; return false; },
  hit(g, p, what, point, normal) { p.dead = true; p.exploded = true; const duel = !!g.duel; g.explode(point.addScaledVector(normal, 0.25), duel ? 0.9 : 1.25, duel ? 2.9 : 4, { source: 'meteor' }); g.audio.meteorBoom(p.n, { pos: p.pos }); g.ember = p.n % 4 === 0 || p.n === 10 ? 1 : Math.max(g.ember, 0.5); return true; },
};

// ---------------- Tornado ----------------
let _wind = null;
function windTexture() {
  if (_wind) return _wind;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  for (let i = 0; i < 90; i++) { const y = R(0, 64), w = R(50, 190), X = R(-60, 256); x.strokeStyle = `rgba(${i % 3 ? '255,255,255' : '120,105,90'},${R(0.15, 0.6)})`; x.lineWidth = R(1, 5); for (const o of [0, 256]) { x.beginPath(); x.moveTo(X + o, y); x.quadraticCurveTo(X + o + w / 2, y - 6, X + o + w, y + R(-3, 3)); x.stroke(); } }
  _wind = new THREE.CanvasTexture(c); _wind.wrapS = THREE.RepeatWrapping; _wind.repeat.set(2, 1); _wind.colorSpace = THREE.SRGBColorSpace; return _wind;
}
const funnel = f => 0.35 + Math.pow(f, 1.35) * 4.4;
export const tornadoMesh = () => {
  const g = new THREE.Group(), N = 11, segs = [], mat = new THREE.MeshBasicMaterial({ map: windTexture(), color: 0xd6d0c6, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1.25) / N, m = new THREE.Mesh(new THREE.CylinderGeometry(funnel(b), funnel(a), 14 / N * 1.25, 22, 1, true), mat); m.position.y = (i + 0.6) * 14 / N; m.rotation.y = R(0, 6); g.add(m); segs.push(m); }
  g.userData.segs = segs; return g;
};
class Tornado extends Weapon {
  constructor(game) {
    super(game, { id: 'tornado', name: 'Tornado', level: 5, hint: 'Toque para soltar um tornado na direção da mira' });
    this.rh = arm(1); this.jar = new THREE.Group(); // a little storm in a jar
    this.jar.add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.13, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfeaf5, transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false })), cyl(0.057, 0.057, 0.02, 0xc9824a, 0, 0.072, 0, 'y'), cyl(0.056, 0.056, 0.01, 0x9fc4d4, 0, -0.065, 0, 'y'));
    this.tw = tornadoMesh(); this.tw.scale.setScalar(0.0083); this.tw.position.y = -0.058; this.jar.add(this.tw);
    this.jar.position.set(0, 0.09, -0.06); this.rh.add(this.jar); this.model.add(this.rh); this.base.set(0.22, -0.18, -0.42);
  }
  ammo() { return [this.ready ? 1 : 0, 1]; }
  preview() { return { speed: 18, up: 2, grav: -13, wind: 0, off: [0.12, 0.06, -0.5] }; }
  prep() { this.jar.visible = true; this.status = 'Sacudindo o pote…'; this.play('raise', 0.8, () => { this.ready = true; this.status = this.hint; }); }
  down() {
    super.down(); if (!this.ready || this.anim) return; const g = this.game; this.ready = false;
    g.spawnProjectile('twister', V3(0.12, 0.06, -0.5).applyMatrix4(g.aimFrame.matrixWorld), this.aimDir(0.003).multiplyScalar(18).add(V3(0, 2, 0))); g.onFired(this);
    g.audio.play('whooshbig', { vol: 0.6, rate: 0.8 }); this.jar.visible = false; this.play('wait', 3, () => this.prep());
  }
  pose(dt) { this.tw.userData.segs.forEach((s, i) => { s.rotation.y += dt * (9 - i * 0.4); }); }
}
specialMeshes.twister = () => { const g = tornadoMesh(); g.scale.setScalar(0.05); return g; };
EXT.twister = {
  update(g, p, dt) {
    const duel = !!g.duel, S = duel ? 0.62 : 1;
    if (!p.open) { p.mesh.userData.segs.forEach(s => { s.rotation.y += dt * 9; }); if (p.age > 1.6) this.hit(g, p, 't', p.pos.clone(), UP); return p.open; }
    p.t += dt; const H = 14 * S, k = Math.min(1, p.t / 0.9) * Math.min(1, Math.max(0, p.dur - p.t)), ph = g.physics, d = V3(0, 0, 0);
    // wanders along the aim, wobbling; turns back at the edge of the lot
    p.yaw += Math.sin(p.t * 1.3 + p.seed) * dt * 0.9; const sp = duel ? 1.6 : 3.4;
    p.pos.x += Math.cos(p.yaw) * sp * dt; p.pos.z += Math.sin(p.yaw) * sp * dt;
    if (Math.abs(p.pos.x) > 21 || p.pos.z < -21 || p.pos.z > 16) p.yaw = Math.atan2(-5 - p.pos.z, -p.pos.x) + R(-0.3, 0.3);
    p.pos.y = g.terrain.heightAt(p.pos.x, p.pos.z);
    p.mesh.position.copy(p.pos); p.mesh.scale.setScalar(Math.max(0.02, S * k));
    const cx = y => Math.sin(p.t * 2.2 + y * 0.32) * y * 0.09, cz = y => Math.cos(p.t * 1.7 + y * 0.28) * y * 0.08;
    p.mesh.userData.segs.forEach((s, i) => { s.rotation.y += dt * (13 - i * 0.7); s.position.x = cx(s.position.y); s.position.z = cz(s.position.y); });
    const swirl = (o, vel, pull) => { // steers a velocity into the spiral; false when out of reach
      const y = o.y - p.pos.y; if (y > H * 1.1 || y < -3) return false;
      d.set(o.x - p.pos.x - cx(y), 0, o.z - p.pos.z - cz(y)); const L = d.length() || 0.01, want = funnel(Math.min(1, Math.max(0, y / H))) * S + 0.4; if (L > want + 5 * S) return false;
      d.divideScalar(L); const T = (duel ? 8 : 12) * k; vel.lerp(V3(-d.z * T - d.x * (L - want) * 2.6, (y < H * 0.85 ? 5.5 : -1) * k, d.x * T - d.z * (L - want) * 2.6), Math.min(1, dt * pull * k)); return true;
    };
    for (const list of [ph.bodies, ph.props]) for (const b of list) { if (b.dead) continue; if (!loose(b)) { if (Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) < 4 * S && Math.random() < dt * 3) g.damageProp(b, 40); continue; } if (swirl(b.pos, b.vel, 3.2 / (0.6 + b.mass * 0.25))) { awake(b); b.vel.y -= G * dt; if (b.ang.lengthSq() < 4) b.ang.set(R(-4, 4), R(-4, 4), R(-4, 4)); } }
    p.tick += dt;
    while (p.tick > 0.033) {
      p.tick -= 0.033;
      for (let n = 0, got = 0; n < 44 && got < (duel ? 2 : 5); n++) {
        const y = R(0.2, H), r = (funnel(y / H) * 0.7 + 0.9) * S * Math.sqrt(Math.random()), a = R(0, 6.283), c = worldToCell(p.pos.x + cx(y) + Math.cos(a) * r, p.pos.y + y, p.pos.z + cz(y) + Math.sin(a) * r);
        if (c < 0 || !g.world.mat[c]) continue; got++; g.world.damageCell(c, duel ? 110 : 170, { cause: 'kinetic', vel: V3(-Math.sin(a) * 9, R(4, 9), Math.cos(a) * 9) });
      }
    }
    for (let i = 0; i < 2; i++) { const a = R(0, 6.28), r = R(1, 3) * S; g.fx.dust(V3(p.pos.x + Math.cos(a) * r, p.pos.y + 0.2, p.pos.z + Math.sin(a) * r), [0.62, 0.55, 0.46], { a: 0.4, s0: 0.6, s1: 2.2, vx: -Math.sin(a) * 6, vz: Math.cos(a) * 6, vy: R(0.5, 2), life: 0.9 }); }
    for (const b of duel ? people(g) : [g.player]) { if (!b.vel || Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) > 3.4 * S) continue; if (swirl(b.pos, b.vel, 6)) { b.vel.y += 16 * dt; b.onGround = false; b.knockT = 0.25; if (duel && (b.windT || 0) < g.clockT) { b.windT = g.clockT + 0.8; g.duel.damage(b, 6, 'tornado', b.pos.clone().add(V3(0, 1.8, 0))); } } }
    g.shake(dt * 1.1); if (g.vapor && g.vapor.pull) g.vapor.pull(p.pos, 2.6 * S, 0.8 * k, dt, p.pos.y + 7, 7); // waterspout
    if (g.vapor) g.vapor.knock(V3(p.pos.x, 0.4, p.pos.z), 1.8, V3(0, 6, 0));
    if (p.t >= p.dur) { p.dead = true; p.exploded = true; }
    return true;
  },
  hit(g, p, what, point) {
    if (p.open) return true; // a second hit used to start the wind twice, and one of them never stopped
    p.open = true; p.t = 0; p.tick = 0; p.dur = g.duel ? 5 : 10; p.seed = R(0, 6); p.yaw = Math.atan2(p.vel.z, p.vel.x); p.pos.copy(point); p.vel.set(0, 0, 0); p.mesh.rotation.set(0, 0, 0);
    p.thrust = g.audio.wind({ pos: p.pos }); g.toast('TORNADO!'); g.haptic(0.5); return true;
  },
};

// ---------------- Pato gigante ----------------
export function duckModel(s = 1) {
  const g = new THREE.Group(), Y = M(0xffd21f, { r: 0.35 }), O = M(0xff7a1a, { r: 0.4 }), S = (r, m, x, y, z, a = 1, b = 1, c = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r * s, 22, 16), m); o.position.set(x * s, y * s, z * s); o.scale.set(a, b, c); g.add(o); return o; };
  S(1, Y, 0, -0.1, 0.1, 1, 0.8, 1.22); S(0.62, Y, 0, 0.95, -0.55); const tail = S(0.42, Y, 0, 0.3, 1.2, 0.8, 0.6, 1); tail.rotation.x = -0.7;
  for (const x of [-1, 1]) { const w = S(0.55, M(0xf7c100, { r: 0.4 }), x * 0.86, 0.02, 0.25, 0.32, 0.62, 1); w.rotation.x = -0.2; S(0.13, M(0x111111, { r: 0.1 }), x * 0.3, 1.12, -1.02); S(0.045, M(0xffffff, { e: 0xffffff }), x * 0.33, 1.18, -1.13); }
  S(0.3, O, 0, 0.88, -1.2, 1.05, 0.32, 1); S(0.26, O, 0, 0.78, -1.14, 0.9, 0.25, 0.8);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
class GiantDuck extends Weapon {
  constructor(game) {
    super(game, { id: 'pato', name: 'Pato gigante', level: 4, hint: 'Toque: cai um pato gigante, quica e esmaga tudo' });
    this.rh = arm(1); this.duck = duckModel(0.058); this.duck.position.set(0, 0.1, -0.07); this.duck.rotation.y = 0.5; this.rh.add(this.duck); this.model.add(this.rh); this.base.set(0.22, -0.19, -0.42);
  }
  ammo() { return [this.ready ? 1 : 0, 1]; }
  prep() { this.status = 'Quá…'; this.play('raise', 0.5, () => { this.ready = true; this.status = this.hint; }, [[0.25, () => this.game.audio.squeak({ vol: 0.4 })]]); }
  down() {
    super.down(); if (!this.ready || this.anim) return; const g = this.game, dir = this.aimDir(0.002), hit = g.aimRay(eye(g), dir, 120);
    if (!hit) { this.status = 'Mire em algum lugar'; g.audio.beep(400, 0.12, 0.12); return; }
    this.ready = false; g.audio.squeak({ vol: 0.6, pitch: 1.2 }); this.sq = 1; g.onFired(this);
    const at = hit.what === 'boss' ? hit.boh.b.pos.clone() : hit.point.clone(), p = g.spawnProjectile('duck', at.clone().setY(Math.max(0, at.y) + 26), V3(0, -4, 0));
    p.dir = V3(dir.x, 0, dir.z).normalize(); g.audio.whistle(1.1, { pos: at, vol: 0.45 }); this.play('cool', 2.2, () => this.prep());
  }
  pose(dt) { this.sq = Math.max(0, (this.sq || 0) - dt * 3); const q = Math.sin(this.sq * Math.PI) * 0.35; this.duck.scale.set(1 + q, 1 - q, 1 + q); }
}
specialMeshes.duck = () => duckModel(1);
EXT.duck = {
  update(g, p, dt) {
    const duel = !!g.duel, r = duel ? 1.35 : 2.1, d = V3(0, 0, 0), W = g.world, dir = p.dir || (p.dir = V3(0, 0, -1));
    p.n = p.n || 0; p.sq = (p.sq || 0) * Math.exp(-dt * 7);
    if (p.rest != null) {
      p.rest -= dt; if (p.rest <= 0) { p.dead = true; p.exploded = true; g.fx.chipsBurst(p.pos, 26, 0xffd21f, 8, 0.2); g.audio.squeak({ pos: p.pos, pitch: 1.7, vol: 0.9 }); g.audio.play('pop', { pos: p.pos, vol: 0.9 }); }
    } else {
      p.vel.y -= 26 * dt; p.pos.addScaledVector(p.vel, dt);
      let hits = 0; const n = Math.ceil(r / VOX);
      if (p.vel.y < 0) for (let a = -n; a <= n; a++) for (let b = -n; b <= 1; b++) for (let c = -n; c <= n; c++) {
        const q = worldToCell(p.pos.x + a * VOX, p.pos.y + b * VOX, p.pos.z + c * VOX); if (q < 0 || !W.mat[q] || W.mat[q] === MAT.FOUND || cellCenter(q, d).distanceTo(p.pos) > r) continue;
        hits++; W.damageCell(q, 1e6, { cause: 'impact', vel: d.sub(p.pos).normalize().multiplyScalar(R(4, 10)).add(V3(0, R(1, 5), 0)) });
      }
      const floor = g.terrain.heightAt(p.pos.x, p.pos.z), low = p.pos.y - r * 0.85, base = worldToCell(p.pos.x, low - 0.05, p.pos.z), land = low <= floor || base >= 0 && W.mat[base] === MAT.FOUND;
      if (hits) p.vel.y *= 1 - Math.min(0.4, hits * 0.006);
      if (p.vel.y < 0 && (land || hits && p.vel.y > -7)) {
        if (land) { p.pos.y = Math.max(p.pos.y, floor + r * 0.85); if (floor > -4) g.crater(p.pos.x, p.pos.z, r * 0.9, 0.7 * Math.pow(0.7, p.n)); }
        p.n++; p.sq = 1; const f = Math.pow(0.8, p.n - 1); p.vel.set(dir.x * 5.5 * f, 13 * f, dir.z * 5.5 * f);
        g.audio.squeak({ pos: p.pos, pitch: 0.42 + p.n * 0.05, dur: 0.45, vol: 1 }); g.audio.play('bigimpact', { pos: p.pos, vol: 0.9, rate: 0.8 }); g.audio.thump(1.2 * f, { pos: p.pos }); g.shake(0.5 * f); g.haptic(0.7 * f);
        for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; g.fx.dust(V3(p.pos.x + Math.cos(a) * r, low + 0.2, p.pos.z + Math.sin(a) * r), [0.7, 0.64, 0.55], { a: 0.5, s1: 2.6, vx: Math.cos(a) * 6, vz: Math.sin(a) * 6 }); }
        for (const b of [...g.physics.props]) if (!b.dead && b.pos.distanceTo(p.pos) < r + b.radius * 0.7) { g.physics.applyImpulse(b, b.pos.clone().sub(p.pos).setY(0).normalize().multiplyScalar(7).add(V3(0, 5, 0)).multiplyScalar(b.mass), null); g.damageProp(b, 260); }
        g.physics.blast(p.pos, 9 * f, r * 2.2, null);
        for (const b of people(g)) if (b.pos.distanceTo(p.pos) < r + 1.1) { g.duel.damage(b, 24 * f, 'pato', b.pos.clone().add(V3(0, 1.8, 0))); if (b.vel) { b.vel.y += 5; b.vel.addScaledVector(dir, 5); b.knockT = 0.6; b.onGround = false; } }
        if (g.duel && p.n === 1) g.duel.onImpact(p.pos);
        if (p.n >= (duel ? 4 : 6)) { p.rest = 1.6; p.vel.set(0, 0, 0); }
      }
      if (p.age > 14) p.dead = true;
    }
    const q = p.sq * 0.4 * Math.cos((1 - p.sq) * 7); p.mesh.scale.set(r * (1 + q * 0.6), r * (1 - q), r * (1 + q * 0.6)); p.mesh.position.copy(p.pos); p.mesh.position.y -= q * r * 0.5;
    p.mesh.rotation.set(p.rest != null ? 0 : Math.max(-0.4, Math.min(0.4, p.vel.y * 0.02)), Math.atan2(-dir.x, -dir.z), 0); return true;
  },
  hit() { return true; },
};

for (const t of ['meteor', 'twister', 'duck']) SPECIAL.add(t);

// ---------------- every frame ----------------
export function wildReset(g) { g.gloomT = g.gloom = g.ember = g.green = 0; g.greenOn = false; g.setGloom(0); g.audio.omenStop(0.4); g.frozen = new Set(); g.flung = []; for (const i of g.iceBoxes || []) g.scene.remove(i.m); g.iceBoxes = []; g.clockT = g.clockT || 0; }
export function wildTick(g, dt) {
  g.clockT += dt;
  const gr = g.green || 0; if (g.greenOn || gr > 0) { g.green = g.greenOn ? Math.min(1, gr + dt / 0.9) : Math.max(0, gr - dt / 1.2); g.greenOn = false; const k = g.gloom; g.setGloom(k * k * (3 - 2 * k), g.ember); }
  if (g.gloomT > 0 || g.gloom > 0) { // daylight fades when the spell reaches the sky and comes back after the last rock
    g.gloomT -= dt; const full = g.duel ? 5.4 : 8.8, on = g.gloomT > 0 && g.gloomT < full; g.ember *= Math.exp(-dt * 3);
    g.gloom = on ? Math.min(g.duel ? 0.75 : 1, g.gloom + dt / 1.3) : g.gloomT > 0 ? g.gloom : Math.max(0, g.gloom - dt / 2.5); const k = g.gloom; g.setGloom(k * k * (3 - 2 * k), g.ember);
  }
  for (let i = g.iceBoxes.length - 1; i >= 0; i--) { const o = g.iceBoxes[i]; o.m.position.copy(o.b.pos).add(V3(0, 1, 0)); if (o.b.iceT < g.clockT || o.b.ko) { for (let k = 0; k < 14; k++) g.fx.shard(o.m.position.clone().add(V3(R(-0.4, 0.4), R(-0.9, 0.9), R(-0.4, 0.4))), V3(R(-3, 3), R(1, 4), R(-3, 3))); g.audio.play('glassbreak', { pos: o.m.position, vol: 0.7 }); g.scene.remove(o.m); g.iceBoxes.splice(i, 1); } }
  // things thrown by the magnet smash through walls
  const p = V3(0, 0, 0);
  for (let i = g.flung.length - 1; i >= 0; i--) {
    const f = g.flung[i], b = f.b, sp = b.vel.length(); f.t -= dt;
    if (f.t <= 0 || b.dead || sp < 6 || f.n > 70) { g.flung.splice(i, 1); continue; }
    const r = Math.min(1.7, b.radius * 0.9), n = Math.ceil(r / VOX); let hits = 0;
    for (let a = -n; a <= n; a++) for (let c = -n; c <= n; c++) for (let e = -n; e <= n; e++) { p.set(a * VOX, c * VOX, e * VOX); if (p.length() > r) continue; const q = worldToCell(b.pos.x + p.x + b.vel.x * dt, b.pos.y + p.y, b.pos.z + p.z + b.vel.z * dt); if (q >= 0 && g.world.mat[q] && g.world.mat[q] !== MAT.FOUND) { hits++; g.world.damageCell(q, sp * 9, { cause: 'impact', vel: b.vel.clone().multiplyScalar(0.4).add(V3(R(-2, 2), R(0, 3), R(-2, 2))) }); } }
    if (hits) { f.n += hits; b.vel.multiplyScalar(1 - Math.min(0.25, hits * 0.012)); }
    if (g.duel) for (const q of people(g)) if (q !== f.by && !f.hit && q.pos.distanceTo(b.pos) < 1.9) { f.hit = true; g.duel.damage(q, 5, 'sucata', q.pos.clone().add(V3(0, 1.8, 0))); q.vel.addScaledVector(b.vel, 0.12); }
  }
}

Object.assign(Audio.prototype, {
  // the doom horns (~11.6 s, accents at 2.5, 5.4 and 8.2 s); end > 0 fades them early. A new call replaces the one playing
  omen(end = 0) {
    this.omenStop(0.3); const s = this._omen = this.play('omen', { vol: 0.95, rate: 1, rateJitter: 0, reverb: 0, keep: true, pos: null, speedOfSound: false });
    if (this.ctx) this._calmT = this.ctx.currentTime + (end || 9); // falling rubble keeps quiet meanwhile, so each hit is heard
    if (s && end) setTimeout(() => { if (this._omen === s) this.omenStop(1.2); }, end * 1000);
  },
  omenStop(fade = 0.5) { const s = this._omen, t = this.ctx && this.ctx.currentTime; this._omen = null; if (!s) return; s.gain.gain.cancelScheduledValues(t); s.gain.gain.setTargetAtTime(0, t, fade / 3); try { s.src.stop(t + fade + 0.2); } catch (e) {} },
  // a rock coming down: a deep roar swelling for 1.6 s, cut by its own impact
  meteorFall(n, opts = {}) { (this._falls = this._falls || {})[n] = this.play('meteorfall', { ref: 26, reverb: 0, vol: n % 4 === 0 || n === 10 ? 0.5 : 0.22, rate: 1, speedOfSound: false, idx: n % 2, ...opts }); },
  // impact: deep layered blast; the big rocks shake everything, and the music ducks so the hit lands
  meteorBoom(n, opts = {}) {
    const big = n % 4 === 0 || n === 10, f = this._falls && this._falls[n]; if (f) { const t = this.ctx.currentTime; f.gain.gain.setTargetAtTime(0, t, 0.03); try { f.src.stop(t + 0.2); } catch (e) {} this._falls[n] = null; }
    this.play('meteorhit', { ref: 30, keep: true, reverb: 0, ...opts, vol: big ? 0.85 : 0.42, rate: big ? 1 : 0.92 + Math.random() * 0.16, idx: big ? 0 : 1 + n % 2, duration: big ? 2.6 : 1.1 });
    if (this._omen) { const g = this._omen.gain.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(big ? 0.4 : 0.75, t, 0.02); g.setTargetAtTime(0.95, t + (big ? 0.35 : 0.12), big ? 0.25 : 0.12); }
  },
  // roaring wind with slow gusts, until stop()
  wind(opts = {}) {
    const s = this._sfx({ vol: 0.75, ...opts }, 18); if (!s) return { stop() {} }; const { c, t0 } = s, out = c.createGain(), all = [];
    out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(1, t0 + 0.8);
    for (const [f, q, a, lf] of [[260, 1.2, 0.9, 0.31], [620, 2.5, 0.5, 0.53], [1500, 5, 0.16, 0.87]]) {
      const n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); n.buffer = this._white; n.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = a; l.frequency.value = lf; lg.gain.value = f * 0.45; l.connect(lg).connect(b.frequency); n.connect(b).connect(g).connect(out); n.start(t0, Math.random()); l.start(t0); all.push(n, l);
      n.stop(t0 + 45); l.stop(t0 + 45); // never outlives the storm, whatever happens
    }
    this._out(out, s.vol, s.pan, 0.2);
    return { stop: () => { const t = c.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.25); all.forEach(x => { try { x.stop(t + 1.2); } catch (e) {} }); } };
  },
});

// ---------------- categories (the arsenal panel follows this order) ----------------
export const CATS = [
  { id: 'classicas', name: 'Clássicas', color: '#4FA3FF', ids: ['pedra', 'estilingue', 'pistola', 'smg', 'shotgun', 'fuzil', 'rifle50', 'minigun'] },
  { id: 'explosivas', name: 'Explosivas', color: '#FF6A3D', ids: ['granada', 'canhao', 'rpg', 'c4', 'santa', 'nuke', 'f22', 'a10'] },
  { id: 'energia', name: 'Energia', color: '#A07BFF', ids: ['tesla', 'gelo', 'plasma', 'ima', 'antigrav', 'buraco'] },
  { id: 'malucas', name: 'Malucas', color: '#35C97F', ids: ['galinha', 'bola', 'bigorna', 'pato', 'meteoro', 'tornado', 'ufo', 'soco', 'supremo'] },
];
export const WORDER_UI = CATS.flatMap(c => c.ids);
WEAPONS.push(FreezeRay, Magnet, Meteors, Tornado, GiantDuck);
order.sort = list => list.sort((a, b) => WORDER_UI.indexOf(a.id) - WORDER_UI.indexOf(b.id));
