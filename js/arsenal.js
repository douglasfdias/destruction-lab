// Second batch of weapons: plasma cannon, antigravity, black hole, C4 and the holy grenade.
// Each one has its view model + trigger here, and what it does to the world in the functions below the classes.
import * as THREE from '../lib/three.module.min.js';
import { Weapon, arm, box, cyl, M, WEAPONS } from './weapons.js';
import { MAT, MATS, VOX, NX, NZ, cellCenter, worldToCell } from './world.js';
import { Audio } from './audio.js';

const R = (a, b) => a + Math.random() * (b - a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const easeOut = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const pulse = (t, a, b) => (t < a || t > b) ? 0 : Math.sin((t - a) / (b - a) * Math.PI);
export const glowMat = (color, opacity = 0.5) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const G = -9.81 * 1.35;

// ---------------- Canhão de plasma ----------------
class PlasmaCannon extends Weapon {
  constructor(game) {
    super(game, { id: 'plasma', name: 'Canhão de plasma', level: 5, hint: 'Segure até carregar tudo e solte: fura qualquer coisa' });
    const g = this.gun = new THREE.Group();
    g.add(cyl(0.07, 0.085, 0.42, 0xe9edf2, 0, 0, -0.1, 'z', { m: 0.35, r: 0.35 }, 20));
    g.add(cyl(0.09, 0.09, 0.05, 0x23272f, 0, 0, 0.1, 'z', { m: 0.6 }, 20), cyl(0.088, 0.088, 0.03, 0x23272f, 0, 0, -0.12, 'z', { m: 0.6 }, 20));
    this.rails = [];
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + i * Math.PI * 2 / 3;
      const r = box(0.03, 0.03, 0.34, 0x2f3540, Math.cos(a) * 0.075, Math.sin(a) * 0.075, -0.44, { m: 0.7, r: 0.35 }); r.rotation.z = a; g.add(r);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.32), new THREE.MeshBasicMaterial({ color: 0x35e6ff })); s.position.set(Math.cos(a) * 0.055, Math.sin(a) * 0.055, -0.44); g.add(s); this.rails.push(s);
    }
    this.core = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), new THREE.MeshBasicMaterial({ color: 0xc8fbff })); this.core.position.z = -0.52; g.add(this.core);
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), glowMat(0x20d0ff, 0)); this.core.add(this.halo);
    g.add(box(0.035, 0.1, 0.05, 0x22252b, 0, -0.11, 0.02));
    this.muzzle.position.set(0, 0, -0.62); g.add(this.muzzle);
    const rh = arm(1); rh.position.set(0, -0.12, 0.05); rh.rotation.x = 0.3; g.add(rh);
    const lh = arm(-1); lh.position.set(-0.05, -0.08, -0.2); lh.rotation.set(0.25, 0.25, 0.1); g.add(lh);
    g.scale.setScalar(0.62); this.model.add(g);
    this.base.set(0.2, -0.16, -0.36); this.baseRot.set(0, 0.05, 0);
    this.hum = null;
  }
  ammo() { return [Math.round(this.charge * 100), 100]; }
  prep() {
    this.status = 'Aquecendo o plasma…'; this.charge = 0;
    this.play('raise', 0.9, () => { this.ready = true; this.status = this.hint; }, [[0.2, () => this.game.audio.play('lever', { vol: 0.4, rate: 0.6 })], [0.6, () => this.game.audio.beep(700, 0.1, 0.1)]]);
  }
  stopLoops() { if (this.hum) { this.hum.stop(); this.hum = null; } }
  down() { super.down(); if (!this.ready || this.anim) return; this.charge = 0; this.full = false; this.stopLoops(); this.hum = this.game.audio.teslaCharge({ vol: 0.45 }); }
  up() {
    const was = this.isDown; super.up();
    if (!was || !this.ready || this.anim) return;
    this.stopLoops();
    if (this.charge < 0.98) { this.charge = 0; this.status = 'Ainda não! Segure até 100%'; this.game.audio.beep(300, 0.12, 0.1); return; }
    const g = this.game;
    this.ready = false;
    plasmaShot(g, g.aimFrame.getWorldPosition(V3(0, 0, 0)), this.aimDir(0.001), this.muzzleWorld());
    g.onFired(this);
    this.kick.z = 0.2; this.kick.rx = 0.25;
    g.recoil(0.05, 0); g.shake(0.7); g.haptic(1); g.fovPunch(8);
    this.charge = 0; this.status = 'Esfriando…';
    this.play('cool', 1.8, () => { this.ready = true; this.status = this.hint; });
  }
  pose(dt) {
    if (this.isDown && this.ready && !this.anim) {
      this.charge = Math.min(1, this.charge + dt / 2.2);
      if (this.hum) this.hum.set(this.charge);
      if (this.charge >= 1 && !this.full) { this.full = true; this.game.audio.beep(1800, 0.12, 0.16); this.game.haptic(0.4); }
      this.status = this.charge >= 1 ? 'PLASMA PRONTO! Solte!' : `Carregando plasma… ${Math.round(this.charge * 100)}%`;
      this.game.shake(this.charge * dt * 1.6);
    }
    const c = this.charge, a = this.anim, t = performance.now() / 1000;
    this.core.scale.setScalar(0.5 + c * 1.1 + Math.sin(t * 40) * 0.08 * c);
    this.halo.material.opacity = c * 0.6; this.halo.scale.setScalar(1 + c * 0.8);
    this.rails.forEach((r, i) => r.material.color.setRGB(0.1 + c * 0.7, 0.35 + 0.6 * c * (0.7 + 0.3 * Math.sin(t * 22 + i * 2)), 0.5 + c * 0.5));
    this.gun.position.set(R(-1, 1) * c * 0.004, R(-1, 1) * c * 0.004, c * 0.03);
    this.gun.rotation.x = a && a.name === 'cool' ? pulse(a.t / a.dur, 0, 1) * 0.3 : 0;
    if (a && a.name === 'cool' && Math.random() < 0.3) this.game.fx.smoke(this.muzzleWorld(), { dark: 0.85, s0: 0.05, s1: 0.5, life: 0.8, vy: 0.7, a: 0.2 });
  }
  unequip() { super.unequip(); this.charge = 0; }
}

// straight tunnel through everything (any material) until the ground or 70 m
export function plasmaShot(g, o, dir, from) {
  const duel = !!g.duel, rad = duel ? 1.15 : 1.6, th = g.terrain.raycast(o, dir, 70), end = th ? th.t : 70;
  const fx = g.fx, E = o.clone().addScaledVector(dir, end), p = V3(0, 0, 0), q = V3(0, 0, 0);
  const cells = new Map(), n = Math.ceil(rad / VOX);
  for (let t = 1; t <= end; t += VOX * 0.8) {
    p.copy(o).addScaledVector(dir, t);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = -n; c <= n; c++) {
      const id = worldToCell(p.x + a * VOX, p.y + b * VOX, p.z + c * VOX);
      if (id < 0 || !g.world.mat[id] || cells.has(id)) continue;
      cellCenter(id, q).sub(o); const along = q.dot(dir), d = Math.sqrt(Math.max(0, q.lengthSq() - along * along));
      if (along > 0.8 && d <= rad * R(0.88, 1.06)) cells.set(id, along);
    }
  }
  let first = 1e9, last = 0;
  for (const [id, t] of cells) {
    first = Math.min(first, t); last = Math.max(last, t);
    g.world.damageCell(id, 1e7, { cause: 'kinetic', vel: dir.clone().multiplyScalar(R(6, 18)).add(V3(R(-4, 4), R(-1, 5), R(-4, 4))) });
  }
  for (const b of [...g.physics.props]) {
    q.copy(b.pos).sub(o); const t = q.dot(dir); if (t < 0.5 || t > end + 1) continue;
    if (Math.sqrt(Math.max(0, q.lengthSq() - t * t)) > rad + Math.min(b.radius * 0.6, 1.6)) continue;
    g.physics.applyImpulse(b, dir.clone().multiplyScalar(9 * b.mass).add(V3(0, 4 * b.mass, 0)), b.pos.clone().add(V3(0, -0.2, 0)));
    g.damageProp(b, 600);
  }
  for (const b of people(g)) {
    if (b === g.player) continue;
    q.copy(b.chest ? b.chest() : b.pos).sub(o); const t = q.dot(dir); if (t < 0.5 || t > end) continue;
    if (Math.sqrt(Math.max(0, q.lengthSq() - t * t)) < 1.1) { g.duel.damage(b, 42, 'plasma', b.headPos ? b.headPos() : b.pos); if (b.vel) { b.vel.addScaledVector(dir, 8); b.vel.y += 4; b.knockT = 0.7; b.onGround = false; } }
  }
  // beam: white core inside a thick cyan one, flickering out
  const beam = k => { fx.tracer(from, E, 0.5 * k, 0.14, 0x1fc8ff); fx.tracer(from, E, 0.2 * k, 0.16, 0xe8feff); };
  beam(1); g.later(0.07, () => beam(0.8)); g.later(0.15, () => beam(0.5)); g.later(0.24, () => beam(0.25));
  fx.flashSprite(from, 5, [0.5, 0.95, 1], 0.15); fx.light(from, 120, 0.4, 0x40d8ff);
  for (let t = 2; t < Math.min(end, 45); t += 1.1) { const c = o.clone().addScaledVector(dir, t); fx.spark(c, V3(R(-3, 3), R(-1, 4), R(-3, 3)), { size: 0.1, life: 0.5, g: -2, g0: 0.95, b0: 1 }); }
  if (cells.size) for (const t of [first, last]) {
    const c = o.clone().addScaledVector(dir, t);
    fx.light(c, 160, 0.7, 0x50d8ff); fx.flashSprite(c, 9, [0.6, 0.95, 1], 0.2); fx.shockwave(c, 5, 0.35);
    for (let i = 0; i < 26; i++) fx.spark(c, V3(R(-1, 1), R(-0.3, 1), R(-1, 1)).normalize().multiplyScalar(R(4, 14)), { size: R(0.07, 0.15), life: R(0.5, 1.3), g: -9 });
    for (let i = 0; i < 8; i++) fx.smoke(c.clone().add(V3(R(-1, 1), R(-1, 1), R(-1, 1))), { dark: 0.5, s0: 0.8, s1: 3, life: R(1.5, 3), vy: R(0.6, 1.6), vx: dir.x * 2, vz: dir.z * 2, a: 0.4 });
  }
  if (th) { g.crater(th.point.x, th.point.z, duel ? 1.2 : 1.9, duel ? 0.8 : 1.9); fx.light(th.point, 160, 0.6, 0x50d8ff); fx.shockwave(th.point, 6, 0.4); fx.chipsBurst(th.point, 24, 0x5d4a33, 9, 0.12, V3(0, 1, 0)); }
  if (g.duel) g.duel.onImpact(o.clone().addScaledVector(dir, cells.size ? first : end));
  g.audio.plasma(); if (cells.size > 20) g.later(0.3, () => g.audio.collapse(0.9, { pos: o.clone().addScaledVector(dir, first) }));
  g.slowmo(0.4, 0.5);
}

export const people = g => g.duel ? [...g.duel.bosses.filter(b => !b.ko), ...(g.duel.crew ? g.duel.crew.targets() : [])] : [];

// ---------------- shared: launcher that lobs a glowing orb ----------------
class OrbLauncher extends Weapon {
  constructor(game, def, o) {
    super(game, def); this.o = o;
    const g = this.gun = new THREE.Group();
    g.add(cyl(0.05, 0.06, 0.32, o.body, 0, 0, -0.06, 'z', { m: 0.4, r: 0.4 }, 18));
    g.add(cyl(0.095, 0.055, 0.12, o.trim, 0, 0, -0.27, 'z', { m: 0.6, r: 0.35 }, 18));
    g.add(box(0.03, 0.1, 0.045, 0x22252b, 0, -0.09, 0.03));
    this.orb = new THREE.Group(); this.orb.position.z = -0.36;
    this.orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshBasicMaterial({ color: o.core })));
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 26), glowMat(o.glow, 0.8)); this.orb.add(this.halo);
    this.halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.006, 6, 26), glowMat(o.glow, 0.6)); this.orb.add(this.halo2);
    g.add(this.orb);
    this.muzzle.position.z = -0.42; g.add(this.muzzle);
    const rh = arm(1); rh.position.set(0, -0.1, 0.05); rh.rotation.x = 0.3; g.add(rh);
    const lh = arm(-1); lh.position.set(-0.04, -0.06, -0.14); lh.rotation.set(0.2, 0.3, 0.2); g.add(lh);
    g.scale.setScalar(0.66); this.model.add(g); this.base.set(0.2, -0.16, -0.38);
  }
  ammo() { return [this.ready ? 1 : 0, 1]; }
  preview() { return { speed: this.o.speed, up: this.o.up, grav: this.o.grav, wind: 0, off: null }; }
  prep() {
    this.status = this.o.wait;
    this.play('grow', this.o.time, () => { this.ready = true; this.status = this.hint; }, [[0.1, () => this.game.audio.shimmer(this.o.up2, { vol: 0.25 })]]);
  }
  down() {
    super.down(); if (!this.ready || this.anim) return;
    const g = this.game, d = this.aimDir(0.003);
    g.spawnProjectile(this.o.type, this.muzzleWorld().addScaledVector(d, 0.3), d.clone().multiplyScalar(this.o.speed).add(V3(0, this.o.up, 0)));
    g.onFired(this);
    g.audio.play('pop', { vol: 0.9, rate: 0.6, reverb: 0.4 }); g.audio.play('whooshbig', { vol: 0.5, rate: 0.6 });
    this.kick.z = 0.1; this.kick.rx = 0.12; g.recoil(0.02, 0); g.shake(0.2); g.haptic(0.4);
    this.ready = false; this.orb.visible = false; this.status = 'Aguarde…';
    this.play('wait', this.o.rest, () => this.prep());
  }
  pose(dt) {
    const a = this.anim, t = performance.now() / 1000;
    if (a && a.name === 'grow') { this.orb.visible = true; this.orb.scale.setScalar(Math.max(0.02, easeOut(a.t / a.dur))); } else if (this.ready) this.orb.scale.setScalar(1 + Math.sin(t * 6) * 0.05);
    this.halo.rotation.set(t * 2.2, t * 1.3, 0); this.halo2.rotation.set(-t * 1.6, 0.6, t * 2);
  }
}
class AntiGrav extends OrbLauncher {
  constructor(game) { super(game, { id: 'antigrav', name: 'Antigravidade', level: 4, hint: 'Toque: cria uma área onde tudo flutua por 6 s e depois despenca' },
    { type: 'grav', body: 0x5b4b8a, trim: 0xd9c8ff, core: 0xe6d4ff, glow: 0xa060ff, speed: 24, up: 1.5, grav: -6, time: 0.9, rest: 1.6, wait: 'Invertendo a gravidade…', up2: true }); }
}
class BlackHole extends OrbLauncher {
  constructor(game) { super(game, { id: 'buraco', name: 'Buraco negro', level: 5, hint: 'Toque: um ponto preto que engole tudo e vai crescendo' },
    { type: 'hole', body: 0x4a4e5c, trim: 0x8a90a0, core: 0x000000, glow: 0x8aa0ff, speed: 22, up: 1, grav: -3, time: 1.4, rest: 2.4, wait: 'Comprimindo matéria…', up2: false }); }
}

// ---------------- C4 ----------------
export function c4Model(s = 1) {
  const g = new THREE.Group();
  for (const x of [-0.055, 0, 0.055]) g.add(box(0.05 * s, 0.17 * s, 0.045 * s, 0xd9c79a, x * s, 0, 0, { r: 0.9 }));
  g.add(box(0.18 * s, 0.022 * s, 0.05 * s, 0x2b2b2b, 0, 0.05 * s, 0), box(0.18 * s, 0.022 * s, 0.05 * s, 0x2b2b2b, 0, -0.05 * s, 0));
  g.add(box(0.08 * s, 0.06 * s, 0.02 * s, 0x23272f, 0, 0, 0.032 * s));
  const w = cyl(0.004 * s, 0.004 * s, 0.09 * s, 0xd8392b, 0.05 * s, 0.03 * s, 0.03 * s, 'y'); w.rotation.z = 0.7; g.add(w);
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.014 * s, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a })); l.position.set(0, 0.012 * s, 0.046 * s); g.add(l); g.userData.light = l;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const MAXC4 = 6;
class C4 extends Weapon {
  constructor(game) {
    super(game, { id: 'c4', name: 'C4', level: 4, hint: 'Toque: gruda uma carga. Segure: explode todas' });
    this.rh = arm(1); this.pack = c4Model(0.75); this.pack.position.set(0, 0.06, -0.07); this.pack.rotation.x = -0.4; this.rh.add(this.pack); this.model.add(this.rh);
    this.lh = arm(-1); this.det = new THREE.Group();
    this.det.add(box(0.035, 0.11, 0.035, 0x2f3540, 0, 0.03, -0.03)); this.btn = cyl(0.012, 0.012, 0.02, 0xd8392b, 0, 0.095, -0.03, 'y'); this.det.add(this.btn, cyl(0.003, 0.003, 0.1, 0x9aa0a8, 0.012, 0.13, -0.03, 'y'));
    this.lh.add(this.det); this.lh.position.set(-0.36, -0.03, 0.02); this.model.add(this.lh);
    this.base.set(0.2, -0.19, -0.42); this.hold = 0;
  }
  placed() { return this.game.projectiles.filter(p => p.type === 'c4' && !p.dead); }
  ammo() { return [MAXC4 - Math.min(MAXC4, this.game.duel ? 0 : this.placed().length), MAXC4]; }
  preview() { return { speed: 15, up: 3, grav: -13, wind: 0.1, off: [0.12, 0.06, -0.5] }; }
  prep() { this.pack.visible = true; this.play('raise', 0.35, () => { this.ready = true; this.status = this.hint; }); }
  down() { super.down(); this.hold = 0; this.done = false; }
  up() {
    const was = this.isDown; super.up();
    if (!was || this.done || !this.ready || this.anim) return;
    const g = this.game;
    if (!g.duel && this.placed().length >= MAXC4) { this.boom(); return; }
    this.ready = false;
    const p = V3(0.12, 0.06, -0.5).applyMatrix4(g.aimFrame.matrixWorld);
    g.spawnProjectile('c4', p, this.aimDir(0.004).multiplyScalar(15).add(V3(0, 3, 0)), { fuse: g.duel ? 3 : 1e9 });
    g.onFired(this); g.audio.play('whoosh', { vol: 0.4, rate: 1 });
    this.pack.visible = false;
    this.play('throw', 0.45, () => this.prep());
  }
  boom() {
    const g = this.game, list = this.placed();
    this.done = true; this.press = 1;
    if (!list.length) { this.status = 'Nenhuma carga colocada'; g.audio.beep(300, 0.1, 0.1); return; }
    g.audio.beep(2200, 0.07, 0.16); g.haptic(0.3);
    list.forEach((p, i) => g.later(0.25 + i * 0.16, () => blowC4(g, p)));
  }
  pose(dt) {
    if (this.isDown && !this.done && !this.game.duel) { this.hold += dt; if (this.hold > 0.45) this.boom(); }
    this.press = Math.max(0, (this.press || 0) - dt * 3); this.btn.position.y = 0.095 - this.press * 0.01;
    this.lh.visible = !this.game.duel;
    const a = this.anim; this.rh.position.set(0, 0, 0); this.rh.rotation.set(0, 0, 0);
    if (a && a.name === 'throw') { const t = easeOut(a.t / a.dur); this.rh.position.z = -t * 0.25; this.rh.rotation.x = -pulse(t, 0, 1) * 0.5; }
    if (this.ready && !this.isDown) { const n = this.game.duel ? 0 : this.placed().length; this.status = n ? `${n} colocada${n > 1 ? 's' : ''}. Segure FOGO para explodir` : this.hint; }
  }
}
function blowC4(g, p) {
  if (p.dead) return;
  p.dead = true; p.exploded = true;
  g.explode(p.pos.clone().addScaledVector(p.n || V3(0, 1, 0), 0.15), g.duel ? 1.15 : 1.5, g.duel ? 3.8 : 4.6, { source: 'c4', chain: !g.duel });
}

// ---------------- Granada sagrada ----------------
export function holyModel(s = 1) {
  const g = new THREE.Group(), gold = { m: 0.9, r: 0.22, e: 0x5a3c00, ei: 0.6 };
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.06 * s, 18, 14), M(0xffc93a, gold)));
  for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.061 * s, 0.006 * s, 6, 24), M(0xfff1b8, gold)); t.rotation.set(i ? 0 : Math.PI / 2, 0, 0); g.add(t); }
  g.add(cyl(0.014 * s, 0.02 * s, 0.025 * s, 0xffc93a, 0, 0.066 * s, 0, 'y', gold));
  g.add(box(0.012 * s, 0.07 * s, 0.012 * s, 0xfff1b8, 0, 0.11 * s, 0, gold), box(0.045 * s, 0.012 * s, 0.012 * s, 0xfff1b8, 0, 0.12 * s, 0, gold));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.055 * s, 0.006 * s, 6, 26), glowMat(0xffe27a, 0.9)); halo.rotation.x = Math.PI / 2; halo.position.y = 0.175 * s; g.add(halo); g.userData.halo = halo;
  return g;
}
class HolyGrenade extends Weapon {
  constructor(game) {
    super(game, { id: 'santa', name: 'Granada sagrada', level: 5, hint: 'Toque para jogar… e espere o coral' });
    this.rh = arm(1); this.gren = holyModel(0.85); this.gren.position.set(0, 0.06, -0.06); this.rh.add(this.gren); this.model.add(this.rh);
    this.base.set(0.23, -0.19, -0.42);
  }
  ammo() { return [this.ready ? 1 : 0, 1]; }
  preview() { return { speed: 17, up: 3.5, grav: -13, wind: 0.3, off: [0.12, 0.06, -0.5] }; }
  prep() { this.gren.visible = true; this.status = 'Pegando com cuidado…'; this.play('raise', 0.7, () => { this.ready = true; this.status = this.hint; }, [[0.3, () => this.game.audio.bell({ vol: 0.3 })]]); }
  down() {
    super.down(); if (!this.ready || this.anim) return;
    this.ready = false;
    this.play('throw', 0.4, () => { this.status = 'Aleluia…'; this.play('wait', 2.6, () => this.prep()); }, [[0.12, () => {
      const g = this.game, p = V3(0.12, 0.06, -0.5).applyMatrix4(g.aimFrame.matrixWorld);
      g.spawnProjectile('holy', p, this.aimDir(0.006).multiplyScalar(17).add(V3(0, 3.5, 0)), { fuse: 4.2 });
      g.onFired(this); g.audio.play('whooshbig', { vol: 0.4, rate: 1.3 }); this.gren.visible = false;
    }]]);
  }
  pose() {
    const a = this.anim, t = performance.now() / 1000; this.gren.rotation.y = t * 0.8;
    this.rh.position.set(0, 0, 0); this.rh.rotation.set(0, 0, 0);
    if (a && a.name === 'throw') { const k = a.t / a.dur; this.rh.position.set(0.05 - k * 0.08, pulse(k, 0, 0.6) * 0.1, 0.05 - easeOut(k) * 0.3); this.rh.rotation.x = 0.4 - k * 0.6; }
  }
}

// ---------------- projectiles ----------------
let _veil = null;
function veilTexture() { // soft darkness around the hole
  if (_veil) return _veil;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), q = x.createRadialGradient(64, 64, 20, 64, 64, 64);
  q.addColorStop(0, 'rgba(0,0,0,.85)'); q.addColorStop(0.35, 'rgba(0,0,0,.4)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
  _veil = new THREE.CanvasTexture(cv); return _veil;
}
export const specialMeshes = {
  hole: () => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })); core.scale.setScalar(0.12); g.add(core);
    const veil = new THREE.Sprite(new THREE.SpriteMaterial({ map: veilTexture(), transparent: true, depthWrite: false, fog: false })); veil.scale.setScalar(0.6); g.add(veil);
    g.userData = { core, veil }; return g;
  },
  grav: () => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe6d4ff })); g.add(core);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), glowMat(0x7a40ff, 0.13)); shell.scale.setScalar(0.3); g.add(shell);
    const rings = []; for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 48), glowMat(0xc9a4ff, 0.7)); r.rotation.x = Math.PI / 2; r.visible = false; g.add(r); rings.push(r); }
    g.userData = { core, shell, rings }; return g;
  },
  c4: () => c4Model(1.7),
  holy: () => holyModel(2.1),
};
// other modules add their projectiles here: type -> { update(g, p, dt), hit(g, p, what, point, normal, hit) }
export const EXT = {};
export const SPECIAL = new Set(['hole', 'grav', 'c4', 'holy']);
export const specialGravity = { hole: -3, grav: -6 };

// a special projectile touched something. Returns true when handled.
export function specialHit(g, p, what, point, normal, hit) {
  if (EXT[p.type]) return EXT[p.type].hit(g, p, what, point, normal, hit);
  if (p.type === 'hole' || p.type === 'grav') { openZone(g, p, point.addScaledVector(normal, p.type === 'hole' ? 1.6 : 0.8)); return true; }
  if (p.type === 'c4') {
    p.stuck = true; p.n = normal.clone(); p.vel.set(0, 0, 0); p.pos.copy(point).addScaledVector(normal, 0.05);
    p.cell = what === 'w' ? hit.cell : -1; p.body = null;
    p.mesh.quaternion.setFromUnitVectors(V3(0, 0, 1), normal); p.mesh.position.copy(p.pos);
    if (what === 'b') { p.body = hit.b; const iq = hit.b.quat.clone().invert(); p.lp = p.pos.clone().sub(hit.b.pos).applyQuaternion(iq); p.lq = iq.multiply(p.mesh.quaternion.clone()); }
    g.audio.play('click', { pos: p.pos, vol: 0.7, rate: 0.6 }); g.audio.beep(1500, 0.05, 0.1);
    if (p.fuse > 100) p.beep = 0; return true;
  }
  return false;
}

function openZone(g, p, at) {
  p.open = true; p.t = 0; p.tick = 0; p.pos.copy(at); p.vel.set(0, 0, 0); p.mesh.position.copy(at); p.mesh.rotation.set(0, 0, 0);
  const duel = !!g.duel;
  if (p.type === 'hole') {
    p.R = 3; p.dur = duel ? 4.5 : 9; p.ate = 0; p.rad = 0.08; p.pos.y = Math.max(p.pos.y, g.terrain.heightAt(at.x, at.z) + (duel ? 1.2 : 2));
    p.thrust = g.audio.drone(false, { pos: p.pos }); g.toast('BURACO NEGRO!'); g.shake(0.4); g.haptic(0.6);
  } else {
    p.R = duel ? 4.5 : 6.5; p.dur = duel ? 4 : 6; p.chunks = 0;
    p.thrust = g.audio.drone(true, { pos: p.pos }); g.toast('GRAVIDADE INVERTIDA!'); g.audio.shimmer(true, { pos: p.pos, vol: 0.7 });
    g.physics.wakeNear(p.pos, p.R);
  }
  g.fx.shockwave(p.pos, p.R * 1.3, 0.5);
}

// ornaments and machines of the steam museum hang on their own scripts: shake them loose instead of dragging them
const fixed = b => b.held || b.prop === 'loco';

// matter on its way into the black hole: light instanced cubes (not physics bodies), so hundreds can fly at once
let _matter = null;
function matter(g) {
  if (!_matter) {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 460);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color()); m.frustumCulled = false; m.count = 0; _matter = { m, list: [] };
  }
  if (_matter.m.parent !== g.scene) g.scene.add(_matter.m);
  return _matter;
}
function addMatter(g, pos, color, size) {
  const M = matter(g); if (M.list.length >= 460) return;
  M.list.push({ p: pos.clone(), v: V3(R(-1, 1), R(-0.5, 1.5), R(-1, 1)), s: size, c: new THREE.Color(color), r: R(0, 6), w: R(-7, 7), t: 0 });
}
function flyMatter(g, p, rad, dt) {
  const M = matter(g), d = V3(0, 0, 0), q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), S = V3(0, 0, 0);
  let n = 0;
  for (let i = M.list.length - 1; i >= 0; i--) {
    const o = M.list[i]; o.t += dt; o.r += o.w * dt;
    d.copy(p.pos).sub(o.p); const L = d.length();
    if (L < rad * 0.8 || o.t > 4) { M.list.splice(i, 1); continue; }
    d.divideScalar(L); const a = 16 + 60 / (L + 0.6);
    o.v.addScaledVector(d, a * dt); o.v.x -= d.z * a * 0.5 * dt; o.v.z += d.x * a * 0.5 * dt; o.v.multiplyScalar(1 - Math.min(0.9, dt * 1.6)); o.p.addScaledVector(o.v, dt);
  }
  for (const o of M.list) {
    const L = o.p.distanceTo(p.pos), sq = Math.min(1, (L - rad * 0.6) / (rad + 1.2)), s = o.s * Math.max(0.12, sq), v = o.v.length();
    // stretched along its flight as it gets close
    if (sq < 0.8 && v > 1) q.setFromUnitVectors(V3(0, 0, 1), d.copy(o.v).divideScalar(v)); else q.setFromEuler(e.set(o.r, o.r * 0.7, 0));
    m4.compose(o.p, q, S.set(s, s, s * (1 + (1 - sq) * 2.2))); M.m.setMatrixAt(n, m4); M.m.setColorAt(n, o.c); n++;
  }
  M.m.count = n; M.m.instanceMatrix.needsUpdate = true; if (M.m.instanceColor) M.m.instanceColor.needsUpdate = true;
}
export function clearMatter() { if (_matter) { _matter.list.length = 0; _matter.m.count = 0; } }

// a black dot that keeps growing with everything it swallows, then collapses back into nothing
function holeUpdate(g, p, dt) {
  const duel = !!g.duel, ph = g.physics, d = V3(0, 0, 0), u = p.mesh.userData, left = p.dur - p.t;
  p.ate = p.ate || 0;
  const want = Math.min(duel ? 1.5 : 3.6, 0.1 + (duel ? 0.045 : 0.034) * Math.pow(p.ate, 0.63));
  p.rad = (p.rad || 0.05) + (want - (p.rad || 0.05)) * Math.min(1, dt * 3);
  const k = left < 0.35 ? Math.max(0, left / 0.35) : 1, rad = p.rad * k, reach = Math.min(duel ? 5 : 12, (duel ? 2.2 : 3) + p.rad * 2.6 + p.t * (duel ? 0.25 : 0.5));
  u.core.scale.setScalar(Math.max(0.01, rad * (1 + Math.sin(p.t * 31) * 0.012))); u.veil.scale.setScalar(Math.max(0.01, rad * 4.4));
  p.R = reach;
  if (left > 0.35) {
    // blocks: more and more per second as it grows
    p.tick += dt;
    while (p.tick > 1 / 30) {
      p.tick -= 1 / 30;
      const goal = (duel ? 2 : 4) + p.rad * (duel ? 1.5 : 4.5);
      for (let n = 0, got = 0; n < 130 && got < goal; n++) {
        d.set(R(-1, 1), R(-1, 1), R(-1, 1)); const l = d.length(); if (l > 1 || l < 0.01) continue;
        d.multiplyScalar(reach * Math.pow(Math.random(), 0.35)).add(p.pos); const c = worldToCell(d.x, d.y, d.z);
        if (c < 0 || !g.world.mat[c]) continue;
        cellCenter(c, d); addMatter(g, d, g.world.tint[c], VOX * R(0.75, 1)); g.world.removeCell(c, { cause: 'suck' }); got++; p.ate++;
      }
    }
    // loose pieces, cars, barrels
    for (const list of [ph.bodies, ph.props]) for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i]; if (b.dead) continue;
      d.copy(p.pos).sub(b.pos); const L = d.length(); if (L > reach * 1.8) continue;
      if (fixed(b)) { if (L < reach && Math.random() < dt * 5) g.damageProp(b, 45); continue; }
      if (L < rad + 0.25 + Math.min(0.9, b.radius * 0.45)) {
        if (b.onFire) b.onFire.t = 1e9; if (b.value) g.addMoney(b.value, b.pos); if (b.prop === 'cabin' && g.vapor) g.vapor.ws.settled = false;
        if (b.kind === 'prop') for (let q = 0; q < 14; q++) addMatter(g, b.pos.clone().add(V3(R(-1, 1), R(-0.6, 0.6), R(-1, 1))), [0x30343c, 0xc8ccd2, 0xd8392b][q % 3], R(0.15, 0.4));
        p.ate += b.kind === 'prop' ? 25 : Math.max(1, b.pieces.length); ph.removeBody(b); continue;
      }
      d.divideScalar(L); const a = 34 * (0.35 + reach / (L + 1) * 0.5);
      b.sleeping = false; b.sleepT = 0; b.age = Math.min(b.age, 1);
      b.vel.addScaledVector(d, a * dt); b.vel.x -= d.z * a * 0.4 * dt; b.vel.z += d.x * a * 0.4 * dt; b.vel.y -= G * dt; b.vel.multiplyScalar(1 - Math.min(0.9, dt * 1.2));
    }
    // even the ground goes
    p.dig = (p.dig || 0) + dt;
    if (p.dig > 0.5) {
      p.dig = 0; const gh = g.terrain.heightAt(p.pos.x, p.pos.z);
      if (p.pos.y - gh < reach) { g.crater(p.pos.x, p.pos.z, 1 + p.rad * 1.3, duel ? 0.1 : 0.32); for (let i = 0; i < 7; i++) addMatter(g, V3(p.pos.x + R(-2, 2), gh + 0.1, p.pos.z + R(-2, 2)), 0x5a3c22, R(0.15, 0.35)); }
      if (p.ate > 10) g.audio.play('crumble', { pos: p.pos, vol: 0.45, rate: 0.8, lowpass: 1500 });
    }
    g.shake(dt * (0.8 + p.rad * 0.5));
  }
  flyMatter(g, p, Math.max(0.1, rad), dt);
  // people get dragged too
  const pull = (b, f) => { d.copy(p.pos).sub(b.pos); d.y -= 1; const L = d.length(); if (L > reach * 1.5 || L < 0.6) return L; b.vel.addScaledVector(d.divideScalar(L), f * k * (1.2 - L / (reach * 1.5)) * dt); return L; };
  if (!duel) { if (g.player.pos.distanceTo(p.pos) > rad + 5) pull(g.player, 34); }
  else for (const b of people(g)) { if (!b.vel) continue; const L = pull(b, 34); if (L < reach) b.knockT = Math.max(b.knockT || 0, 0.2); if (L < 1.2 + rad && (b.holeT || 0) < performance.now()) { b.holeT = performance.now() + 600; g.duel.damage(b, 7, 'buraco negro', b.pos.clone().add(V3(0, 1.8, 0))); } }
  if (left <= 0) {
    p.dead = true; p.exploded = true; clearMatter();
    g.fx.flashSprite(p.pos, 5, [1, 1, 1], 0.12); g.fx.shockwave(p.pos, reach * 2, 0.6);
    g.audio.play('pop', { pos: p.pos, vol: 1, rate: 0.4, reverb: 0.8 }); g.audio.thump(1.4, { pos: p.pos }); g.shake(0.5); g.haptic(0.7);
    if (p.ate > 15) g.toast(`ENGOLIU ${p.ate} PEDAÇOS!`);
  }
}

function gravUpdate(g, p, dt) {
  const u = p.mesh.userData, k = Math.min(1, p.t / 0.5), ph = g.physics, d = V3(0, 0, 0), top = p.pos.y + p.R * 0.75;
  u.shell.scale.setScalar(p.R * easeOut(k)); u.shell.material.opacity = 0.1 + 0.04 * Math.sin(p.t * 5); u.core.visible = false;
  u.rings.forEach((r, i) => { const f = (p.t * 0.35 + i / 4) % 1, y = -1 + 2 * f; r.visible = true; r.position.y = y * p.R; r.scale.setScalar(Math.max(0.01, Math.sqrt(1 - y * y) * p.R)); r.material.opacity = 0.7 * Math.sin(f * Math.PI); });
  for (const list of [ph.bodies, ph.props]) for (const b of list) {
    if (b.dead) continue; d.copy(b.pos).sub(p.pos); if (d.lengthSq() > (p.R + b.radius * 0.5) ** 2) continue;
    if (fixed(b)) { if (Math.random() < dt * 1.5) g.damageProp(b, 40); continue; }
    if (b.sleeping) b.ang.set(R(-1.5, 1.5), R(-1, 1), R(-1.5, 1.5));
    b.sleeping = false; b.sleepT = 0; b.age = Math.min(b.age, 1);
    const want = (top - b.pos.y) * 0.9; b.vel.y += (-G + (Math.min(3, want) - b.vel.y) * 2.5) * dt;
    b.vel.x *= 1 - dt * 0.8; b.vel.z *= 1 - dt * 0.8;
  }
  // tears small lumps off the building, which float away
  p.tick += dt;
  while (p.tick > 0.11) {
    p.tick -= 0.11;
    if (p.chunks >= (g.duel ? 14 : 38) || ph.bodies.length > ph.q.maxBodies - 25) break;
    for (let n = 0; n < 14; n++) {
      d.set(R(-1, 1), R(-1, 1), R(-1, 1)); if (d.lengthSq() > 1) continue;
      d.multiplyScalar(p.R * 0.95).add(p.pos); if (d.y < 0.5) continue;
      const cells = [];
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) { const q = worldToCell(d.x + a * VOX, d.y + b * VOX, d.z + c * VOX); if (q >= 0 && g.world.mat[q] && g.world.mat[q] !== MAT.GLASS && !cells.includes(q)) cells.push(q); }
      if (!cells.length) continue;
      let v = 0; for (const c of cells) { v += MATS[g.world.mat[c]].value; g.fx.removeCellDecals(c); g.physics.queueWake(cellCenter(c, V3(0, 0, 0))); }
      const ch = ph.spawnChunk(g.world.takeCells(cells), { vel: V3(R(-1, 1), R(1.5, 3), R(-1, 1)) }); if (ch) ch.ang.set(R(-1.2, 1.2), R(-1, 1), R(-1.2, 1.2));
      g.addMoney(v, d); p.chunks++;
      for (let i = 0; i < 3; i++) g.fx.dust(d, [0.7, 0.68, 0.72], { a: 0.35, s1: 1.4, vy: 1 });
      if (g.sndBudget < 6) { g.sndBudget++; g.audio.play('crumble', { pos: d, vol: 0.35, rate: 0.9, lowpass: 2000 }); }
      break;
    }
  }
  if (Math.random() < 0.7) { const a = R(0, 6.283), r = Math.sqrt(Math.random()) * p.R; g.fx.spark(p.pos.clone().add(V3(Math.cos(a) * r, -p.R * 0.5, Math.sin(a) * r)), V3(0, R(2, 4), 0), { size: 0.07, life: 1.2, g: 0, g0: 0.6, b0: 1 }); }
  for (const b of g.duel ? people(g) : [g.player]) {
    if (!b.vel || b.pos.distanceTo(p.pos) > p.R) continue;
    b.vel.y += (16 + (Math.min(2.2, (top - 1 - b.pos.y)) - b.vel.y) * 4) * dt; b.onGround = false; if (g.duel) b.knockT = Math.max(b.knockT || 0, 0.15);
  }
  if (p.t >= p.dur) {
    p.dead = true; p.exploded = true;
    // everything drops at once
    for (const list of [ph.bodies, ph.props]) for (const b of list) if (!b.dead && !fixed(b) && b.pos.distanceTo(p.pos) < p.R + 1) b.vel.y = Math.min(b.vel.y, -5);
    g.audio.shimmer(false, { pos: p.pos, vol: 0.7 }); g.later(0.55, () => { g.audio.collapse(1, { pos: p.pos }); g.audio.thump(1, { pos: p.pos }); g.shake(0.4); g.haptic(0.6); });
    g.toast('GRAVIDADE DE VOLTA!');
  }
}

// per-frame behaviour. Returns true if the projectile must not fly this frame.
export function specialUpdate(g, p, dt) {
  if (EXT[p.type]) return EXT[p.type].update(g, p, dt);
  if (p.open) { p.t += dt; if (p.type === 'hole') holeUpdate(g, p, dt); else gravUpdate(g, p, dt); return true; }
  if (p.type === 'hole' && p.age > 1.5 || p.type === 'grav' && p.age > 1.8) { openZone(g, p, p.pos.clone()); return true; }
  if (p.type === 'c4') {
    p.fuse -= dt;
    p.mesh.userData.light.visible = (p.age * (p.fuse < 100 ? 4 : 1.5)) % 1 < 0.5;
    if (p.fuse < 100 && Math.ceil(p.fuse * 2) !== p.lastB) { p.lastB = Math.ceil(p.fuse * 2); g.audio.beep(1600, 0.05, 0.1); }
    if (p.fuse <= 0) { blowC4(g, p); return true; }
    if (p.stuck) {
      if (p.body) { if (p.body.dead) { p.stuck = false; p.body = null; } else { p.pos.copy(p.lp).applyQuaternion(p.body.quat).add(p.body.pos); p.mesh.position.copy(p.pos); p.mesh.quaternion.copy(p.body.quat).multiply(p.lq); } }
      else if (p.cell >= 0 && !g.world.mat[p.cell]) { p.stuck = false; p.cell = -1; }
      else if (p.cell < 0) p.pos.y = p.mesh.position.y = g.terrain.heightAt(p.pos.x, p.pos.z) + 0.05;
      return p.stuck;
    }
    return false;
  }
  if (p.type === 'holy') {
    const h = p.mesh.userData.halo; if (h) h.rotation.z += dt * 3;
    if (!p.sing && (p.age > 0.9 && p.vel.length() < 3.5 || p.age > 2)) {
      p.sing = true; p.t = 0; g.audio.hallelujah({ pos: p.pos }); g.toast('ALELUIA!'); g.haptic(0.3);
      const beam = p.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.7, 40, 24, 1, true), glowMat(0xffe08a, 0)); beam.position.y = 20; p.holder = new THREE.Group(); p.holder.position.copy(p.pos); p.holder.add(beam);
      const b2 = p.beam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.7, 40, 16, 1, true), glowMat(0xffffff, 0)); b2.position.y = 20; p.holder.add(b2); g.scene.add(p.holder);
    }
    if (p.sing) {
      p.t += dt; p.vel.set(0, 0, 0);
      const k = Math.min(1, p.t / 0.5), gh = p.pos0 || (p.pos0 = p.pos.clone());
      p.pos.y = gh.y + easeOut(p.t / 2) * 1.3; p.mesh.position.copy(p.pos); p.mesh.rotation.set(0, p.t * 2.5, 0);
      p.beam.material.opacity = 0.3 * k + 0.05 * Math.sin(p.t * 9); p.beam2.material.opacity = 0.35 * k;
      if (Math.random() < 0.8) g.fx.spark(p.pos.clone().add(V3(R(-1.3, 1.3), R(0, 5), R(-1.3, 1.3))), V3(0, R(-1, 1), 0), { size: 0.09, life: 0.9, g: 0 });
      g.fx.light(p.pos, 20 * k, 0.05, 0xffe08a);
      if (p.t > 2.35) {
        const at = p.pos.clone(); g.scene.remove(p.holder); p.dead = true; p.exploded = true;
        g.explode(at, g.duel ? 1.6 : 1.9, g.duel ? 5 : 6.2, { source: 'holy' });
        g.fx.flashSprite(at, 26, [1, 0.92, 0.6], 0.3); g.fx.light(at, 260, 0.9, 0xffe08a); g.fx.shockwave(at, 20, 0.9);
        for (let i = 0; i < 40; i++) g.fx.chip(at, V3(R(-8, 8), R(3, 13), R(-8, 8)), R(0.07, 0.14), i % 3 ? 0xffffff : 0xffd24a, { shape: V3(1, 0.12, 0.5), life: 6 });
        g.later(0.5, () => g.audio.bell({ pos: at, vol: 0.6 }));
      }
      return true;
    }
  }
  return false;
}
export function specialClear(g, p) { if (p.type === 'hole') clearMatter(); if (p.holder) g.scene.remove(p.holder); }

// ---------------- sounds (all synthetic) ----------------
Object.assign(Audio.prototype, {
  _sfx(opts, ref) { if (!this.ready || this.muted) return null; if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos }; this._noise(); const [delay, sv, pan] = this._spatial(opts, ref || 14); return { c: this.ctx, t0: this.ctx.currentTime + delay, vol: sv * (opts.vol != null ? opts.vol : 0.8), pan }; },
  // plasma discharge: a falling "pew" as thick as a cannon, a scream of noise and a sub hit
  plasma(opts = {}) {
    const s = this._sfx(opts, 20); if (!s) return; const { c, t0 } = s, out = c.createGain();
    for (const [f0, f1, type, a] of [[1900, 90, 'sawtooth', 0.3], [960, 60, 'square', 0.18], [2850, 200, 'sine', 0.3]]) {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + 0.7);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(a, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9); o.connect(g).connect(out); o.start(t0); o.stop(t0 + 0.95);
    }
    const n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this._white; n.loop = true; b.type = 'bandpass'; b.Q.value = 0.9; b.frequency.setValueAtTime(5000, t0); b.frequency.exponentialRampToValueAtTime(350, t0 + 1.2);
    g.gain.setValueAtTime(0.7, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.5); n.connect(b).connect(g).connect(out); n.start(t0); n.stop(t0 + 1.55);
    this._out(out, s.vol, s.pan, 0.6); this.thump(1.6, opts); this.play('cannon', { ...opts, vol: 0.7, rate: 0.6, idx: 1, reverb: 0.6 });
  },
  // glassy arpeggio, going up or down
  shimmer(up = true, opts = {}) {
    const s = this._sfx(opts, 14); if (!s) return; const { c, t0 } = s, out = c.createGain(), N = [0, 4, 7, 11, 14, 18, 21]; if (!up) N.reverse();
    N.forEach((n, i) => { const o = c.createOscillator(), g = c.createGain(), t = t0 + i * 0.07; o.type = 'sine'; o.frequency.value = 392 * Math.pow(2, n / 12); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(g).connect(out); o.start(t); o.stop(t + 0.75); });
    this._out(out, s.vol, s.pan, 0.7);
  },
  // sustained hum while a zone is open: dark and growling (black hole) or floating (antigravity)
  drone(light, opts = {}) {
    const s = this._sfx({ vol: 0.55, ...opts }, 16); if (!s) return { stop() {} }; const { c, t0 } = s, out = c.createGain(), all = [];
    out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(1, t0 + 0.5);
    for (const [f, a] of light ? [[196, 0.16], [294, 0.12], [493.9, 0.07]] : [[82, 0.3], [87, 0.3], [123, 0.18]]) {
      const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = light ? 'triangle' : 'sawtooth'; o.frequency.setValueAtTime(f, t0); if (!light) o.frequency.linearRampToValueAtTime(f * 1.7, t0 + 5);
      l.frequency.value = light ? 5 : 11; lg.gain.value = f * 0.012; l.connect(lg).connect(o.frequency); g.gain.value = a; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = light ? 1500 : 480; o.connect(lp).connect(g).connect(out); o.start(t0); l.start(t0); all.push(o, l);
    }
    const n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this._white; n.loop = true; b.type = 'bandpass'; b.Q.value = light ? 6 : 2; b.frequency.setValueAtTime(light ? 900 : 200, t0); b.frequency.linearRampToValueAtTime(light ? 1600 : 1100, t0 + 5); g.gain.value = light ? 0.12 : 0.45; n.connect(b).connect(g).connect(out); n.start(t0); all.push(n);
    this._out(out, s.vol, s.pan, 0.4);
    return { stop: () => { const t = c.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.06); all.forEach(x => { try { x.stop(t + 0.4); } catch (e) {} }); } };
  },
  bell(opts = {}) {
    const s = this._sfx(opts, 16); if (!s) return; const { c, t0 } = s, out = c.createGain();
    for (const [f, a, d] of [[523, 0.3, 2.2], [1046, 0.2, 1.6], [1254, 0.12, 1.3], [1568, 0.12, 1.1], [2093, 0.08, 0.8]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(a, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(g).connect(out); o.start(t0); o.stop(t0 + d + 0.05); }
    this._out(out, s.vol, s.pan, 0.6);
  },
  // a small choir singing "a-le-lu-ia" (the four opening notes of Handel's chorus, 1741): saw voices through vowel formants
  hallelujah(opts = {}) {
    const s = this._sfx({ vol: 1, ...opts }, 26); if (!s) return; const { c, t0 } = s, out = c.createGain();
    const V = { a: [[800, 1, 5], [1150, 0.6, 7], [2900, 0.25, 9]], e: [[480, 1, 5], [1800, 0.55, 8], [2500, 0.3, 9]], u: [[330, 1, 5], [780, 0.5, 7], [2300, 0.08, 9]] };
    const S = [['a', 0, 0.68, [587.3, 440, 370, 146.8]], ['e', 0.7, 0.2, [440, 370, 293.7, 146.8]], ['u', 0.92, 0.42, [493.9, 392, 293.7, 196]], ['a', 1.36, 0.95, [440, 370, 293.7, 146.8]]];
    for (const [v, dt, dur, notes] of S) {
      const t = t0 + dt, env = c.createGain(), src = c.createGain(); src.gain.value = 0.16;
      env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(1, t + 0.06); env.gain.setValueAtTime(1, t + dur * 0.8); env.gain.linearRampToValueAtTime(0.0001, t + dur + 0.08);
      for (const [f, a, q] of V[v]) { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = a * 2.4; src.connect(b).connect(g).connect(env); }
      for (const f of notes) for (const det of [-9, 0, 8]) { const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det + R(-3, 3); l.frequency.value = R(4.8, 5.8); lg.gain.value = 14; l.connect(lg).connect(o.detune); o.connect(src); o.start(t); l.start(t); o.stop(t + dur + 0.12); l.stop(t + dur + 0.12); }
      env.connect(out);
    }
    this._out(out, s.vol, s.pan, 0.9);
  },
});

WEAPONS.splice(WEAPONS.length - 1, 0, C4, AntiGrav, BlackHole, PlasmaCannon, HolyGrenade); // the mini-nuke stays last
