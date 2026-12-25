// M134 minigun: six barrels that take a moment to spin up and then fire 50 rounds a second.
// Sounds are real recordings of the gun (see sfx.js); the pitch of the motor follows the barrels.
import * as THREE from '../lib/three.module.min.js';
import { Weapon, box, cyl, M, WEAPONS } from './weapons.js';
import { baked, sleeve, lathe } from './punch.js';

const R = (a, b) => a + Math.random() * (b - a), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const BELT = 600, RATE = 50, steel = { m: 0.65, r: 0.38 }, dark = { m: 0.45, r: 0.5 };
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// the flash: a star seen from behind and long tongues of fire seen from the side
let flashTex = null; const flashT = () => { if (flashTex) return flashTex; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const blob = (cx, cy, rx, ry, a) => { x.save(); x.translate(cx, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(255,250,225,${a})`); g.addColorStop(0.35, `rgba(255,205,95,${a * 0.85})`); g.addColorStop(0.7, `rgba(255,120,25,${a * 0.35})`); g.addColorStop(1, 'rgba(255,60,0,0)'); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  blob(64, 64, 26, 26, 1); for (let i = 0; i < 6; i++) { x.save(); x.translate(64, 64); x.rotate(i / 6 * 6.283 + 0.2); x.translate(26, 0); blob(0, 0, 36, 7.5, 0.95); x.restore(); } x.clearRect(128, 0, 128, 128);
  x.save(); x.beginPath(); x.rect(128, 0, 128, 128); x.clip(); blob(158, 64, 30, 24, 1); blob(188, 64, 62, 17, 1); blob(200, 50, 44, 7, 0.7); blob(196, 79, 40, 7, 0.7); x.restore();
  flashTex = new THREE.CanvasTexture(c); flashTex.colorSpace = THREE.SRGBColorSpace; return flashTex; };
function flashModel() {
  const f = new THREE.Group(), m = new THREE.MeshBasicMaterial({ map: flashT(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const uv = (g, a, b) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, a + u.getX(i) * (b - a)); return g; }; f.add(new THREE.Mesh(uv(new THREE.PlaneGeometry(0.34, 0.34), 0, 0.5), m));
  for (let i = 0; i < 3; i++) { const g = uv(new THREE.PlaneGeometry(0.5, 0.2), 0.5, 1); g.rotateY(Math.PI / 2); g.translate(0, 0, -0.2); g.rotateZ(i / 3 * Math.PI); f.add(new THREE.Mesh(g, m)); } f.traverse(o => { o.castShadow = false; }); f.visible = false; return f;
}

export function minigunModel() {
  const g = new THREE.Group(), u = g.userData, K = 0x24272c, S = 0x565c65, L = 0x8d949e;
  const rot = u.rot = new THREE.Group(); g.add(rot); u.hot = [];
  for (let i = 0; i < 6; i++) { // barrels
    const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 0.034, y = Math.sin(a) * 0.034; rot.add(cyl(0.0105, 0.0105, 0.5, S, x, y, -0.42, 'z', steel, 12));
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0112, 0.15, 12), new THREE.MeshStandardMaterial({ color: 0x4a4f57, metalness: 0.6, roughness: 0.4, emissive: 0xff3a08, emissiveIntensity: 0 })); m.rotation.x = Math.PI / 2; m.position.set(x, y, -0.6); rot.add(m); u.hot.push(m);
    const h = cyl(0.0068, 0.0068, 0.004, 0x050506, x, y, -0.676, 'z', undefined, 10); rot.add(h);
  }
  rot.add(cyl(0.009, 0.009, 0.5, K, 0, 0, -0.42, 'z', dark, 10));
  for (const [z, r, w] of [[-0.6, 0.05, 0.016], [-0.42, 0.0485, 0.014], [-0.215, 0.054, 0.03]]) { rot.add(cyl(r, r, w, L, 0, 0, z, 'z', steel, 24)); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2; rot.add(cyl(0.006, 0.006, w + 0.006, K, Math.cos(a) * (r - 0.009), Math.sin(a) * (r - 0.009), z, 'z', dark, 8)); } }
  // housing, motor, feeder, chute
  g.add(lathe([[-0.2, 0.03], [-0.2, 0.056], [-0.185, 0.062], [-0.06, 0.062], [-0.05, 0.058], [0.02, 0.058], [0.03, 0.05], [0.07, 0.05], [0.08, 0.042], [0.08, 0]], K, dark));
  for (const z of [-0.165, -0.12, -0.075]) g.add(cyl(0.0645, 0.0645, 0.008, S, 0, 0, z, 'z', steel, 28));
  g.add(cyl(0.03, 0.03, 0.14, S, 0.055, 0.052, -0.03, 'z', steel, 20), cyl(0.031, 0.031, 0.016, K, 0.055, 0.052, -0.1, 'z', dark, 20), cyl(0.024, 0.03, 0.02, K, 0.055, 0.052, 0.05, 'z', dark, 20));
  g.add(box(0.075, 0.085, 0.13, K, -0.06, -0.012, -0.09, dark), box(0.03, 0.06, 0.1, S, -0.1, -0.012, -0.09, steel));
  // spade grips and the arch between them
  for (const s of [-1, 1]) { g.add(cyl(0.0125, 0.0125, 0.13, 0x15171a, s * 0.085, -0.005, 0.165, 'y', { r: 0.8 }, 14), cyl(0.0085, 0.0085, 0.1, S, s * 0.07, 0.045, 0.115, 'z', steel, 10), cyl(0.0085, 0.0085, 0.1, S, s * 0.07, -0.055, 0.115, 'z', steel, 10), box(0.04, 0.014, 0.02, S, s * 0.08, 0.062, 0.165, steel), box(0.04, 0.014, 0.02, S, s * 0.08, -0.07, 0.165, steel)); }
  g.add(box(0.16, 0.012, 0.018, S, 0, 0.045, 0.075, steel), box(0.16, 0.012, 0.018, S, 0, -0.055, 0.075, steel)); const btn = u.btn = box(0.03, 0.02, 0.012, 0xd8342c, 0, 0.066, 0.165); g.add(box(0.13, 0.012, 0.018, K, 0, 0.055, 0.165, dark), btn);
  // belt: rounds in links, running from the box up into the feeder
  const path = new THREE.CatmullRomCurve3([V3(-0.11, -0.01, -0.09), V3(-0.17, 0.015, -0.085), V3(-0.225, -0.05, -0.06), V3(-0.24, -0.16, -0.03), V3(-0.235, -0.32, 0)]); u.path = path; u.belt = [];
  for (let i = 0; i < 26; i++) { const r = new THREE.Group(); r.add(cyl(0.0062, 0.0062, 0.05, 0xc9a24a, 0, 0, 0.008, 'z', { m: 0.7, r: 0.3 }, 8), cyl(0.0052, 0.0012, 0.026, 0xb46a3c, 0, 0, -0.03, 'z', { m: 0.5, r: 0.4 }, 8), box(0.015, 0.0145, 0.012, 0x3a3f47, 0, 0, 0.012, dark)); g.add(r); u.belt.push(r); }
  u.muzzle = new THREE.Object3D(); u.muzzle.position.set(0, 0.034, -0.72); g.add(u.muzzle); u.flash = flashModel(); u.flash.position.set(0, 0, -0.69); g.add(u.flash); return g;
}

export class Minigun extends Weapon {
  constructor(game) {
    super(game, { id: 'minigun', name: 'Minigun M134', level: 5, hint: 'Segure: os canos giram e aí ela canta' });
    const g = this.gun = minigunModel(), u = g.userData; this.model.add(g); this.muzzle = u.muzzle;
    for (const s of [-1, 1]) { const h = new THREE.Group(); const f = baked('rub', 0.8); f.scale.x = s > 0 ? 1 : -1; const sl = sleeve(); sl.position.z = -0.12; sl.scale.set(0.82, 0.82, 1); h.add(f, sl); h.scale.setScalar(0.82); h.position.set(s * 0.09, -0.004, 0.18); h.rotation.set(0.22, s * 0.32, s * -1.45); g.add(h); }
    this.base.set(0.17, -0.235, -0.6); this.cap = BELT; this.rounds = BELT; this.spin = 0; this.ang = 0; this.heat = 0; this.acc = 0; this.burst = 0; this.run = 0;
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.whir) this.stopLoops(); }); /* no gun left roaring behind another app */
  }
  ammo() { return [this.rounds, this.cap]; }
  prep() {
    const a = this.game.audio; if (this.rounds <= 0) this.rounds = this.cap; this.ready = false; this.status = 'Encaixando a fita…';
    this.play('raise', 1.1, () => { this.ready = true; this.status = this.hint; }, [[0.15, () => a.play('metaldrop', { vol: 0.35, rate: 0.7 })], [0.5, () => a.play('click', { vol: 0.5, rate: 0.6 })], [0.8, () => a.play('lever', { vol: 0.5, rate: 0.8 })]]);
  }
  down() { super.down(); if (!this.ready || this.anim) return; this.game.audio.play('click', { vol: 0.35, rate: 1.1 }); this.burst = 0; }
  up() { super.up(); this.cease(); }
  // the roar stops with the last rounds ringing out
  cease() {
    const f = this.fire; if (!f) return; this.fire = null; const a = this.game.audio, t = a.ctx.currentTime; f.gain.gain.cancelScheduledValues(t); f.gain.gain.setTargetAtTime(0, t, 0.018); try { f.src.stop(t + 0.2); } catch (e) {}
    a.play('minitail', { vol: 0.9, rateJitter: 0.04, reverb: 0.9, keep: true });
  }
  stopLoops() { this.isDown = false; this.cease(); const w = this.whir; if (w) { this.whir = null; const t = this.game.audio.ctx.currentTime; w.gain.gain.setTargetAtTime(0, t, 0.05); try { w.src.stop(t + 0.3); } catch (e) {} } this.spin = 0; }
  unequip() { this.stopLoops(); super.unequip(); }
  shot() {
    const g = this.game; if (g.duel && g.mode === 'duel' && this.burst > 0 && !g.duel.canFire()) { this.isDown = false; this.cease(); return false; }
    this.rounds--; this.burst++; this.heat = Math.min(1, this.heat + 0.0045);
    const o = g.aimFrame.getWorldPosition(V3(0, 0, 0)), dir = this.aimDir(g.ctxAI ? 0.03 : 0.009 + this.heat * 0.009);
    g.hitscan(o, dir, { dmg: 70, force: 4.5, tracer: this.burst % 2 === 1, tracerW: 0.045, from: this.muzzleWorld(), kind: 'mini', quiet: this.burst % 5 !== 1 }); g.onFired(this); return true;
  }
  // it kicks up at first and settles; after that it only trembles, so the aim stays where the player put it
  buck(g) {
    const o = this.jit || [0, 0], n = this.jit = [R(-0.0026, 0.0026), R(-0.0026, 0.0026)], up = this.burst < 14 && g.mode !== 'duel' ? 0.005 : 0;
    g.player.pitch += n[0] - o[0]; g.player.yaw += n[1] - o[1]; if (up) { g.recoil(up, 0); g.recoilP += up * 0.82; }
  }
  reload() {
    this.ready = false; this.isDown = false; this.cease(); this.status = 'Trocando a caixa de munição…'; const a = this.game.audio;
    this.play('reload', 2.8, () => { this.rounds = this.cap; this.ready = true; this.status = this.hint; }, [[0.3, () => a.play('click', { vol: 0.5, rate: 0.6 })], [0.7, () => a.play('metaldrop', { vol: 0.5, rate: 0.7 })], [1.7, () => a.play('metaldrop', { vol: 0.4, rate: 0.9 })], [2.2, () => a.play('lever', { vol: 0.5, rate: 0.8 })], [2.5, () => a.play('click', { vol: 0.5, rate: 0.8 })]]);
  }
  pose(dt) {
    const g = this.game, a = g.audio, u = this.gun.userData, an = this.anim, hold = this.isDown && this.ready && !an && this.rounds > 0;
    this.spin = hold ? Math.min(1, this.spin + dt / 0.65) : Math.max(0, this.spin - dt / 1.5); this.ang += this.spin * 52 * dt; u.rot.rotation.z = -this.ang;
    if (this.spin > 0.02 && !this.whir) { this.whir = a.play('minispin', { vol: 0.5, rate: 0.35, rateJitter: 0, keep: true, reverb: 0.1 }); if (this.whir) this.whir.src.loop = true; }
    if (this.whir) { this.whir.src.playbackRate.value = 0.32 + 0.75 * this.spin; this.whir.gain.gain.value = 0.62 * Math.pow(this.spin, 0.8) * (this.fire ? 0.45 : 1); if (this.spin <= 0.01) { try { this.whir.src.stop(); } catch (e) {} this.whir = null; } }
    let n = 0; if (hold && this.spin >= 1) {
      if (!this.fire) { this.fire = a.play('minifire', { vol: 0.95, rateJitter: 0, keep: true, reverb: 0.35 }); if (this.fire) this.fire.src.loop = true; }
      this.acc = Math.min(this.acc + dt * RATE, 6); while (this.acc >= 1 && this.rounds > 0 && this.isDown) { this.acc--; if (!this.shot()) break; n++; }
      if (n) {
        const mp = this.muzzleWorld(); g.fx.flashSprite(mp, 2.6 + Math.random() * 1.8, [1, 0.82, 0.45], 0.05); g.fx.light(mp, 7, 0.05, 0xffb860); g.vmFlash(0.35 + Math.random() * 0.4); this.buck(g); g.shake(0.03); g.haptic(0.16);
        if (Math.random() < 0.35) g.fx.smoke(mp, { dark: 0.6, s0: 0.1, s1: 0.8, life: R(0.5, 1), vy: R(0.3, 0.7), a: 0.2, spread: 0.2 });
        if (++this.run % 2 === 0) this.ejectCasing(0xc9a24a, V3(0.6, 0.6, 2), 0.024); this.kick.z = 0.018;
      }
      if (this.rounds <= 0) this.reload();
    } else { this.acc = 0; if (this.fire) this.cease(); this.heat = Math.max(0, this.heat - dt * 0.22); if (this.heat > 0.35 && Math.random() < dt * 14 && !g.ctxAI) g.fx.smoke(this.muzzleWorld(), { color: [0.85, 0.85, 0.87], s0: 0.05, s1: 0.4, life: 1.2, vy: 0.7, a: 0.14, spread: 0.05 }); }
    const h = Math.pow(this.heat, 1.6); for (const m of u.hot) m.material.emissiveIntensity = 1.7 * h;
    // the belt walks into the feeder with each round; it hangs and swings a little
    const step = 1 / u.belt.length, k = ((BELT - this.rounds) * 1) % 1 + (n ? Math.random() : 0), left = an && an.name === 'reload' ? (an.t > 0.7 && an.t < 1.7 ? 0 : 26) : Math.min(26, this.rounds);
    u.belt.forEach((r, i) => { const t = Math.min(1, Math.max(0, (i + 1 - k) * step)), p = u.path.getPointAt(t), d = u.path.getTangentAt(t); r.position.copy(p); if (n) r.position.x += R(-0.002, 0.002) * i * 0.2; r.rotation.z = Math.atan2(d.y, d.x); r.visible = i < left; });
    u.flash.visible = n > 0; if (n) { u.flash.rotation.z = R(0, 6.283); u.flash.scale.set(R(0.75, 1.25), R(0.75, 1.25), R(0.7, 1.4)); }
    u.btn.position.y = this.isDown ? 0.061 : 0.066;
    const j = n ? 0.0035 : this.spin * 0.0009; this.gun.position.set(R(-j, j), R(-j, j), R(-j, j)); this.gun.rotation.set(0.05, 0.07, 0);
    if (an && an.name === 'raise') { const t = 1 - ease(an.t / an.dur); this.gun.position.y -= t * 0.3; this.gun.rotation.x += t * 0.6; }
    if (an && an.name === 'reload') { const t = an.t / an.dur, q = ease(t / 0.18) * (1 - ease((t - 0.82) / 0.18)); this.gun.rotation.z = q * 0.55; this.gun.rotation.x += q * 0.22; this.gun.position.y -= q * 0.06; }
    if (this.ready && !an) this.status = this.isDown && this.spin < 1 ? 'Girando os canos…' : `${this.rounds}/${this.cap}`;
  }
}
WEAPONS.push(Minigun);
