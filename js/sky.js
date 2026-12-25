// Things that come from the sky: the flying saucer, the F-22 with its bomb and the A-10 with its cannon.
import * as THREE from '../lib/three.module.min.js';
import { Weapon, arm, box, cyl, M, WEAPONS } from './weapons.js';
import { MAT, VOX, worldToCell, cellCenter } from './world.js';
import { SPECIAL, EXT, specialMeshes, specialGravity, people, glowMat } from './arsenal.js';

const R = (a, b) => a + Math.random() * (b - a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const G = -9.81 * 1.35, UP = V3(0, 1, 0);
const eye = g => g.aimFrame.getWorldPosition(V3(0, 0, 0));
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const awake = b => { b.sleeping = false; b.sleepT = 0; b.age = Math.min(b.age, 1); };

// ---------------- models (nose toward -z, real metres) ----------------
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.15, emissive: c, emissiveIntensity: 0.3, ...o }); // a little glow of its own: seen from below against the sky, a plane would be just a black shape
// skin over cross-sections: st = [[z, halfWidth, top, bottom, edge]], round: 0 faceted like a stealth jet .. 1 a tube
function loft(st, round, mat) {
  const N = 16, P = [], I = [];
  for (const [z, w, t, b, e] of st) for (let i = 0; i < N; i++) {
    const a = i / N * 6.283, c = Math.cos(a), s = Math.sin(a), k = round ? 1 : 1 / (Math.abs(c) + Math.abs(s)) * (0.9 + 0.1 * Math.abs(Math.sin(2 * a)) * 1.9);
    P.push(c * w * k, e + (s > 0 ? s * (t - e) : s * (e - b)) * k, z);
  }
  for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; I.push(a, a + N, b, b, a + N, b + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
// flat panel from an outline [[x, z]...], thickness th, mirrored on both sides
function wing(pts, th, y, mat, both = true) {
  const g = new THREE.Group();
  for (const s of both ? [1, -1] : [1]) {
    const sh = new THREE.Shape(); pts.forEach(([x, z], i) => i ? sh.lineTo(x * s, -z) : sh.moveTo(x * s, -z)); sh.closePath();
    const e = new THREE.ExtrudeGeometry(sh, { depth: th * 0.4, bevelEnabled: true, bevelThickness: th * 0.3, bevelSize: 0.05, bevelSegments: 1 }); e.rotateX(-Math.PI / 2); const m = new THREE.Mesh(e, mat); m.position.y = y; g.add(m);
  }
  return g;
}
const fin = (pts, th, mat, x, y, z, cant) => { const sh = new THREE.Shape(); pts.forEach(([a, b], i) => i ? sh.lineTo(-a, b) : sh.moveTo(-a, b)); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: th * 0.3, bevelSize: 0.03, bevelSegments: 1 }); e.rotateY(Math.PI / 2); const m = new THREE.Mesh(e, mat); m.position.set(x, y, z); m.rotation.z = cant; return m; };
const ball = (r, mat, x, y, z, a, b, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), mat); m.position.set(x, y, z); m.scale.set(a, b, c); return m; };
const tube = (r0, r1, l, mat, x, y, z, n = 18) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, n), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; }; // r0 at the front

export function f22Model() {
  const g = new THREE.Group(), A = std(0x868f99), B = std(0x6f7882), D = std(0x2c3036, { roughness: 0.4, metalness: 0.6 });
  g.add(loft([[-9.4, 0.02, 0.02, -0.04, 0], [-8.4, 0.42, 0.34, -0.3, 0], [-7, 0.78, 0.62, -0.5, 0], [-5.4, 0.98, 0.8, -0.66, 0.02], [-4, 1.35, 0.92, -0.85, 0.05], [-2.6, 1.95, 0.95, -0.95, 0.1], [1, 2.05, 0.95, -0.95, 0.1], [4.4, 1.95, 0.75, -0.8, 0.05], [7, 1.6, 0.5, -0.5, 0]], 0, A));
  for (const s of [-1, 1]) { // intakes, nozzles and afterburners
    const i = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.9), D); i.position.set(s * 1.36, -0.05, -3.2); i.rotation.y = -s * 0.35; g.add(i);
    const n = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.7, 1.7), D); n.position.set(s * 0.72, 0, 7.3); g.add(n);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.42, 5, 12, 1, true), glowMat(0xff9a40, 0.75)); f.rotation.x = Math.PI / 2; f.position.set(s * 0.72, 0, 10.5); f.scale.y = 1; g.add(f);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 3, 10, 1, true), glowMat(0xcfe4ff, 0.95)); f2.rotation.x = Math.PI / 2; f2.position.set(s * 0.72, 0, 9.5); g.add(f2); (g.userData.burn = g.userData.burn || []).push(f, f2);
    g.add(fin([[0, 0], [3.9, 0], [3.5, 1.1], [2.9, 2.9], [1.9, 2.9]], 0.12, B, s * 1.75, 0.5, 2.7, -s * 0.48));
  }
  g.add(wing([[1.7, -3.2], [6.7, 1.7], [6.7, 2.7], [6.1, 3.5], [2.6, 4.8], [1.7, 4.8]], 0.2, 0.05, B), wing([[1.6, 4.9], [2.2, 4.7], [4.5, 6.8], [4.5, 7.6], [2.7, 9], [1.7, 8.2]], 0.14, 0, A));
  g.add(ball(1, new THREE.MeshStandardMaterial({ color: 0x6b5518, roughness: 0.08, metalness: 0.9 }), 0, 0.68, -5.3, 0.5, 0.58, 1.7));
  g.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; }); return g;
}
export function a10Model() {
  const g = new THREE.Group(), A = std(0x77828a, { roughness: 0.75, metalness: 0.1 }), B = std(0x626d76, { roughness: 0.75, metalness: 0.1 }), D = std(0x24272b, { roughness: 0.45, metalness: 0.6 }), W = std(0xe9ebe6), Rd = std(0xa82a22);
  g.add(loft([[-7.9, 0.12, 0.05, -0.32, -0.15], [-7.5, 0.42, 0.3, -0.55, -0.12], [-6.6, 0.62, 0.52, -0.72, -0.08], [-5, 0.7, 0.72, -0.8, 0], [-1, 0.72, 0.78, -0.8, 0], [3, 0.66, 0.76, -0.62, 0.05], [6, 0.45, 0.66, -0.12, 0.25], [8, 0.16, 0.5, 0.2, 0.35]], 1, A));
  g.add(wing([[0.5, -1.4], [4, -1.4], [8.4, -0.75], [8.7, 0.2], [8.4, 0.95], [4, 1.6], [0.5, 1.6]], 0.34, -0.55, B), wing([[0, 6], [2.85, 6.2], [2.85, 7.7], [0, 7.8]], 0.2, 0.42, B));
  for (const s of [-1, 1]) {
    g.add(fin([[0.2, -0.45], [1.75, -0.45], [1.75, 1.6], [0.75, 1.75]], 0.14, A, s * 2.85 - 0.07, 0.5, 5.95, 0));
    g.add(tube(0.78, 0.86, 1.3, A, s * 1.75, 1.35, 2.4, 22), tube(0.86, 0.55, 2.3, A, s * 1.75, 1.35, 4.2, 22), tube(0.66, 0.66, 0.06, D, s * 1.75, 1.35, 1.73, 22), tube(0.4, 0.44, 0.3, D, s * 1.75, 1.35, 5.3, 16));
    const py = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 1.5), A); py.position.set(s * 0.9, 1.05, 3.6); py.rotation.z = s * 0.35; g.add(py);
    g.add(tube(0.18, 0.28, 2.6, B, s * 3, -0.75, -0.6, 12)); // wheel pods
    for (const x of [4.6, 5.8]) g.add(tube(0.06, 0.16, 2, std(0x4d5a3c), s * x, -0.95, -0.2, 10));
    for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.17, 4), W); t.position.set(s * (0.5 + i * 0.03), -0.32 + i * 0.012, -7.25 + i * 0.17); t.rotation.set(0, 0, i % 2 ? 0 : Math.PI); g.add(t); } // the famous grin
    const mo = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 1.05), Rd); mo.position.set(s * 0.545, -0.31, -6.82); mo.rotation.y = s * 0.16; g.add(mo);
    g.add(ball(0.09, W, s * 0.5, 0, -7, 0.35, 1, 1.3), ball(0.05, D, s * 0.525, 0, -7.02, 0.35, 1, 1));
  }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.add(tube(0.035, 0.035, 0.6, D, Math.cos(a) * 0.1, -0.2 + Math.sin(a) * 0.1, -7.95, 6)); }
  const mf = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), glowMat(0xffc860, 0.95)); mf.position.set(0, -0.2, -8.7); mf.scale.set(1, 1, 2); mf.visible = false; g.add(mf); g.userData.flash = mf;
  g.add(ball(1, new THREE.MeshStandardMaterial({ color: 0x24394a, roughness: 0.06, metalness: 0.7 }), 0, 0.72, -4.9, 0.46, 0.55, 1.35));
  g.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; }); return g;
}
export function bombModel(s = 1) {
  const g = new THREE.Group(), A = std(0x59613f, { roughness: 0.7 }), Y = std(0xe0b52a);
  g.add(tube(0.02, 0.23, 0.7, A, 0, 0, -1.15), tube(0.23, 0.23, 1.1, A, 0, 0, -0.25), tube(0.23, 0.13, 0.9, A, 0, 0, 0.75), tube(0.236, 0.236, 0.07, Y, 0, 0, -0.7));
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.46, 0.5), std(0x3c4230)); f.position.set(Math.cos(i * 1.571 + 0.785) * 0.26, Math.sin(i * 1.571 + 0.785) * 0.26, 0.98); f.rotation.z = i * 1.571 + 0.785 - 1.571; g.add(f); }
  g.scale.setScalar(s); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); const o = new THREE.Group(); o.add(g); return o;
}
export function ufoModel(s = 1) {
  const g = new THREE.Group(), prof = [[0, -0.55], [1.1, -0.55], [1.35, -0.42], [2.5, -0.28], [4, 0.02], [4.12, 0.12], [4, 0.22], [2.6, 0.62], [1.7, 0.88], [1.55, 0.95]].map(p => new THREE.Vector2(p[0], p[1]));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 40), new THREE.MeshStandardMaterial({ color: 0xb9c3cf, metalness: 0.45, roughness: 0.3, emissive: 0x8fa3b5, emissiveIntensity: 0.28, side: THREE.DoubleSide })));
  const al = std(0x74d05a, { roughness: 0.5, metalness: 0 }), k = std(0x0b0d10, { roughness: 0.1 }); // the pilot
  g.add(ball(0.52, al, 0, 1.5, 0, 1, 1.12, 0.9), ball(0.34, al, 0, 0.98, 0, 1, 1, 0.8)); for (const x of [-1, 1]) { const e = ball(0.17, k, x * 0.2, 1.52, -0.41, 0.75, 1.25, 0.5); e.rotation.z = x * 0.45; g.add(e); g.add(ball(0.09, al, x * 0.3, 2.18, 0, 1, 1, 1)); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 5), al); a.position.set(x * 0.23, 2, 0); a.rotation.z = -x * 0.35; g.add(a); }
  const d = new THREE.Mesh(new THREE.SphereGeometry(1.55, 28, 14, 0, 6.2832, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.28, roughness: 0.04, metalness: 0.2, depthWrite: false })); d.position.y = 0.92; g.add(d);
  const L = g.userData.lights = [0xff4fa8, 0xffd23c, 0x4fe0ff].map(c => new THREE.MeshBasicMaterial({ color: c })); g.userData.cols = L.map(m => m.color.clone());
  const ring = g.userData.ring = new THREE.Group(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), L[i % 3]); m.position.set(Math.cos(a) * 3.35, 0.4, Math.sin(a) * 3.35); ring.add(m); const w = m.clone(); w.position.set(Math.cos(a) * 3.3, -0.17, Math.sin(a) * 3.3); w.scale.setScalar(1.25); ring.add(w); }
  const dk = std(0x56636f, { roughness: 0.4 }), lt = new THREE.MeshBasicMaterial({ color: 0x7ff0d0 }); // the belly: ribs, a glowing groove
  for (const [r, y, w, m] of [[1.3, -0.5, 0.13, dk], [2.05, -0.36, 0.06, lt], [2.6, -0.29, 0.09, dk], [4.05, 0.1, 0.1, dk]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 40), m); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 0.07), dk); b.position.set(Math.cos(a) * 1.98, -0.38, Math.sin(a) * 1.98); b.rotation.y = -a; g.add(b); } g.add(ring);
  const c = g.userData.core = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24), new THREE.MeshBasicMaterial({ color: 0x8affc8 })); c.rotation.x = Math.PI / 2; c.position.y = -0.57; g.add(c);
  g.scale.setScalar(s); g.children[0].castShadow = true; return g;
}
let _beam = null;
const beamMat = () => _beam || (_beam = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } },
  vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 v; void main(){ u = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
  fragmentShader: 'varying vec2 u; varying vec3 n; varying vec3 v; uniform float t, k; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))), 1.4); float r = 0.5 + 0.5 * sin(u.y * 46.0 - t * 16.0); float s = 0.75 + 0.25 * sin(u.x * 75.4 + t * 2.0); float a = e * (0.20 + 0.22 * r * r) * s * (0.45 + 0.55 * u.y) * k; gl_FragColor = vec4(vec3(0.42, 1.0, 0.72) * a * 1.5, 1.0); }',
}));

// ---------------- the three calls ----------------
class SkyCall extends Weapon {
  constructor(game, def) { super(game, def); this.rh = arm(1); this.model.add(this.rh); this.base.set(0.22, -0.19, -0.42); }
  ammo() { return [this.ready ? 1 : 0, 1]; }
  down() {
    super.down(); if (!this.ready || this.anim) return; const g = this.game, dir = this.aimDir(0.001), o = eye(g), hit = g.aimRay(o, dir, 120);
    if (!hit) { this.status = 'Mire em algum lugar'; g.audio.beep(400, 0.12, 0.12); return; }
    if (g.projectiles.some(p => p.type === this.fly && !p.dead && p.owner === (g.duel ? g.duel.boss : undefined))) return;
    this.ready = false; g.onFired(this); this.call(hit.what === 'boss' ? hit.boh.b.pos.clone() : (g.vapor && g.vapor.cross && g.vapor.cross(o, dir, hit.t)) || hit.point.clone(), V3(dir.x, 0, dir.z).normalize(), o); g.haptic(0.3); this.act = 1;
    this.play('cool', this.wait, () => { this.ready = true; this.status = this.hint; });
  }
  pose(dt) { this.act = Math.max(0, (this.act || 0) - dt * 0.6); this.tick(dt); }
  tick() {}
}
// flight across the target, sideways to whoever called it, so the pass is seen
// (and on a side from where nothing blocks the way down: back and up are where the bomb or the rounds leave the plane)
const across = (g, at, fwd, ang, back, up) => {
  const s = Math.random() < 0.5 ? 1 : -1, d = V3(0, 0, 0), o = V3(0, 0, 0); let best = null, far = -1;
  for (const a of [ang * s, -ang * s, 0.45 * s, -0.45 * s, 1.5 * s, -1.5 * s, 2.1 * s, -2.1 * s, 3.14]) { const f = fwd.clone().applyAxisAngle(UP, a); o.copy(at).addScaledVector(f, -back).setY(at.y + up); d.copy(at).sub(o); const L = d.length(), h = g.world.raycast(o, d.normalize(), L - 0.6), t = h ? h.t : L; if (t > far + 1) { far = t; best = f; } if (!h) break; }
  return best;
};

class Ufo extends SkyCall {
  constructor(game) {
    super(game, { id: 'ufo', name: 'Disco voador', level: 5, hint: 'Toque no alvo: o disco suga tudo e solta lá do alto' });
    this.toy = ufoModel(0.021); this.toy.position.set(0, 0.115, -0.07); this.rh.add(this.toy); this.fly = 'ufo'; this.wait = 9;
  }
  call(at) { const g = this.game, p = g.spawnProjectile('ufo', at.clone().add(V3(0, 90, 0)), V3(0, 0, 0)); p.at = at; p.top = Math.max(clear(g, at, 5), at.y, 0); const s = g.audio.play('ufo', { vol: 0.6, rate: 1, rateJitter: 0, reverb: 0, keep: true, speedOfSound: false }); if (s) p.thrust = { stop: () => { try { s.gain.gain.setTargetAtTime(0, g.audio.ctx.currentTime, 0.1); s.src.stop(g.audio.ctx.currentTime + 0.5); } catch (e) {} } }; g.toast('DISCO VOADOR!'); }
  tick(dt) { const T = performance.now() / 1000; this.toy.position.y = 0.115 + Math.sin(T * 2.6) * 0.006 + this.act * 0.05; this.toy.rotation.set(Math.sin(T * 1.7) * 0.12, this.toy.rotation.y + dt * (1.5 + this.act * 14), Math.cos(T * 1.9) * 0.12); }
}
class F22 extends SkyCall {
  constructor(game) {
    super(game, { id: 'f22', name: 'Caça F-22', level: 5, hint: 'Aponte o laser no alvo: o caça passa e solta a bomba' });
    const g = this.gun = new THREE.Group(); // laser designator
    g.add(box(0.085, 0.06, 0.15, 0x4a5240, 0, 0.03, -0.05), cyl(0.024, 0.026, 0.05, 0x1b1e22, -0.02, 0.035, -0.145, 'z'), cyl(0.012, 0.012, 0.04, 0x1b1e22, 0.026, 0.04, -0.14, 'z'), cyl(0.021, 0.021, 0.012, 0x3a78c8, -0.02, 0.035, -0.166, 'z', { r: 0.1, m: 0.5 }), cyl(0.02, 0.022, 0.05, 0x1b1e22, 0, 0.035, 0.045, 'z'), box(0.035, 0.012, 0.05, 0x2c3128, 0, 0.066, -0.05));
    this.led = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })); this.led.position.set(0.03, 0.062, 0.02); g.add(this.led); this.muzzle.position.set(0.026, 0.04, -0.17); g.add(this.muzzle); g.position.y = 0.05; this.rh.add(g); this.fly = 'f22'; this.wait = 4.5; this.las = 0;
  }
  call(at, fwd) {
    const g = this.game, dir = across(g, at, fwd, 0.85, 14, 13), p = g.spawnProjectile('f22', at.clone().addScaledVector(dir, -171).setY(60), V3(0, 0, 0)); p.at = at; p.dir = dir; p.v = 90; p.s = -90 * 1.9; p.low = Math.max(11, clear(g, at, 7) + 4.5); this.mark = at.clone(); this.las = 1.9;
    g.audio.play('jetfly', { vol: 1, rate: 1, rateJitter: 0, reverb: 0, keep: true, speedOfSound: false }); g.audio.beep(1500, 0.07, 0.14); g.later(0.12, () => g.audio.beep(1500, 0.07, 0.14)); g.toast('ALVO MARCADO');
  }
  tick(dt) { this.led.visible = this.ready || performance.now() % 200 < 100; if (this.las > 0) { this.las -= dt; const g = this.game, q = this.mark.clone().add(V3(R(-0.05, 0.05), R(0, 0.06), R(-0.05, 0.05))); if (!g.ctxAI) g.fx.tracer(this.muzzleWorld(), q, 0.007, 0.05, 0x40ff50); g.fx.flashSprite(q, 0.5, [0.3, 1, 0.35], 0.05); } }
}
class A10 extends SkyCall {
  constructor(game) {
    super(game, { id: 'a10', name: 'A-10 Thunderbolt', level: 5, hint: 'Chame pelo rádio: rajada de canhão em cima do alvo' });
    const g = this.gun = new THREE.Group(); // field radio
    g.add(box(0.062, 0.15, 0.036, 0x3e4636, 0, 0.09, -0.06), cyl(0.0045, 0.0035, 0.2, 0x15171a, -0.02, 0.26, -0.06, 'y'), cyl(0.009, 0.009, 0.02, 0x15171a, 0.016, 0.172, -0.06, 'y'), box(0.044, 0.03, 0.004, 0x9fd06a, 0, 0.128, -0.041, { e: 0x5f9a30, ei: 0.6 }));
    for (let i = 0; i < 5; i++) g.add(box(0.04, 0.0035, 0.004, 0x1b1e18, 0, 0.098 - i * 0.009, -0.041)); this.led = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), new THREE.MeshBasicMaterial({ color: 0x50ff40 })); this.led.position.set(0.02, 0.15, -0.041); g.add(this.led); this.rh.add(g); this.fly = 'a10'; this.wait = 5.5;
  }
  call(at, fwd) { const g = this.game, dir = across(g, at, fwd, 1, 40, 19), v = 46, p = g.spawnProjectile('a10', at.clone().addScaledVector(dir, -v * 2.6).setY(60), V3(0, 0, 0)); p.at = at; p.dir = dir; p.v = v; p.s = -v * 2.6; p.n = 0; p.low = Math.max(10, clear(g, at, 7) + 4); g.audio.play('a10fly', { vol: 0.85, rate: 1, rateJitter: 0, reverb: 0, keep: true, speedOfSound: false }); g.audio.beep(900, 0.05, 0.12); g.toast('APOIO AÉREO A CAMINHO'); }
  tick() { this.led.visible = this.act > 0 ? performance.now() % 160 < 80 : true; this.gun.rotation.x = this.act * 0.25; }
}

// ---------------- F-22 ----------------
specialMeshes.f22 = () => { const m = f22Model(); m.scale.setScalar(0.85); return m; };
specialMeshes.a10 = () => { const m = a10Model(); m.scale.setScalar(0.85); return m; };
specialMeshes.gbu = () => bombModel(1.25);
specialGravity.gbu = -30;
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
// puts the plane on its curve: level over the target, high before and after; bank in radians
function pose(p, y, slope, bank) {
  p.pos.set(p.at.x + p.dir.x * p.s, y, p.at.z + p.dir.z * p.s); const f = V3(p.dir.x, slope, p.dir.z).normalize(), l = V3(0, 0, 0).crossVectors(f, UP).normalize(), u = V3(0, 0, 0).crossVectors(l, f);
  _m.makeBasis(l, u, f.clone().negate()); p.mesh.quaternion.setFromRotationMatrix(_m).multiply(_q.setFromAxisAngle(V3(0, 0, 1), bank)); p.mesh.position.copy(p.pos);
}
// the lowest the aircraft may pass: just over whatever stands near the mark
const clear = (g, at, r) => { let top = 0; for (let x = -r; x <= r; x += 1) for (let z = -r; z <= r; z += 1) for (let y = 15.7; y > top; y -= VOX) { const c = worldToCell(at.x + x, y, at.z + z); if (c >= 0 && g.world.mat[c]) { top = y; break; } } return top; };
// the camera glances up while something is in the air (the aim itself doesn't move)
const glance = (g, k) => { if (!g.ctxAI && !(g.duel && g.duel.boss !== g.player)) g.skyLook = Math.max(g.skyLook || 0, k); };
const pathF = (p, s) => p.low + (s < 0 ? 0.0035 : 0.012) * s * s;
EXT.f22 = {
  update(g, p, dt) {
    glance(g, p.s > -80 && p.s < 60 ? 1 : 0); const was = p.s; p.s += p.v * dt; const y = pathF(p, p.s); pose(p, y, 2 * (p.s < 0 ? 0.0035 : 0.012) * p.s, smooth((p.s - 6) / 60) * 1.25 * (p.dir.x > 0 ? 1 : -1) - 0.12);
    p.mesh.userData.burn.forEach((b, i) => { b.scale.set(1, R(0.75, 1.15) * (p.s > -20 ? 1.35 : 0.8), 1); });
    if (!p.shot) { // releases where the bomb's own arc ends on the mark
      const h = y - p.at.y, T = (-6 + Math.sqrt(36 + 60 * Math.max(1, h))) / 30, U = 50; if (p.s >= -U * T) { p.shot = true; const T2 = -p.s / U, b = g.spawnProjectile('gbu', p.pos.clone().add(V3(0, -1.2, 0)), V3(p.dir.x * U, -(h - 1.2) / T2 + 15 * T2, p.dir.z * U)); b.spin.set(0, 0, 0); b.owner = p.owner; b.windK = 0; }
    }
    if (was < 0 && p.s >= 0) wash(g, p, 0.5);
    if (p.s > -60 && p.s < 90 && g.fx) for (const x of [-5.6, 5.6]) g.fx.smoke(V3(x, 0, 2.6).applyQuaternion(p.mesh.quaternion).add(p.pos), { color: [0.95, 0.97, 1], a: 0.22, s0: 0.25, s1: 0.8, life: 0.9, vy: 0 });
    if (p.s > 330) { p.dead = p.exploded = true; } return true;
  },
  hit() { return true; },
};
// a jet overhead: everything shakes, dust jumps from the ground
function wash(g, p, k) {
  g.shake(k); g.haptic(k); for (let i = 0; i < 26; i++) { const s = R(-22, 22), w = R(-4, 4), x = p.at.x + p.dir.x * s - p.dir.z * w, z = p.at.z + p.dir.z * s + p.dir.x * w; g.fx.dust(V3(x, g.terrain.heightAt(x, z) + 0.2, z), [0.7, 0.66, 0.58], { a: 0.3, s0: 0.5, s1: 2.6, vx: p.dir.x * 9, vz: p.dir.z * 9, vy: R(0.4, 1.6), life: 1.2 }); }
  if (g.vapor && g.vapor.breeze) g.vapor.breeze(p.at, p.dir);
}
EXT.gbu = {
  update(g, p) { p.mesh.quaternion.setFromUnitVectors(V3(0, 0, -1), p.vel.clone().normalize()); if (p.age > 8) p.dead = true; return false; },
  hit(g, p, what, point, normal) {
    p.dead = p.exploded = true; const duel = !!g.duel, at = point.clone().addScaledVector(normal || UP, 0.4); g.explode(at, duel ? 1.25 : 2, duel ? 4.2 : 6.8, { source: 'gbu' });
    g.audio.play('bigbomb', { pos: at, vol: 1, rate: 1, rateJitter: 0.03, reverb: 0.2, ref: 40, keep: true, speedOfSound: false }); g.audio.thump(2, { pos: at }); g.shake(0.8); g.haptic(1); return true;
  },
};

// ---------------- A-10 ----------------
const pathA = (p, s) => p.low + (s < 0 ? 0.0032 : 0.0085) * s * s;
EXT.a10 = {
  update(g, p, dt) {
    glance(g, p.s > -95 && p.s < 50 ? 0.9 : 0); const was = p.s, duel = !!g.duel; p.s += p.v * dt; const k = p.s < 0 ? 0.0032 : 0.0085, y = pathA(p, p.s); pose(p, y, 2 * k * p.s - 0.12 * smooth((-p.s - 10) / 40), smooth((p.s - 5) / 45) * -0.85 * (p.dir.x > 0 ? 1 : -1));
    const S0 = -84, S1 = -18, N = duel ? 30 : 48, on = p.s > S0 && p.s < S1; p.mesh.userData.flash.visible = on && Math.random() < 0.75;
    if (on && !p.brrt) { p.brrt = true; g.audio.play('gau8', { vol: 1, rate: 1, rateJitter: 0, reverb: 0, keep: true, speedOfSound: false, delay: 0.12 }); if (!duel) g.audio._calmT = Math.max(g.audio._calmT || 0, g.audio.ctx ? g.audio.ctx.currentTime + 1.6 : 0); }
    if (on) g.shake(dt * 1.6);
    const want = Math.floor((p.s - S0) / (S1 - S0) * N); while (p.brrt && p.n < N && p.n < want) { // rounds walk along the flight path, through the mark
      const f = p.n++ / (N - 1), len = duel ? 3.2 : 7.5, s = (f * 2 - 1) * len, w = (Math.random() + Math.random() - 1) * (duel ? 0.9 : 1.5), o = V3(0, -0.2, -8.5).applyQuaternion(p.mesh.quaternion).add(p.pos), q = V3(p.at.x + p.dir.x * s - p.dir.z * w, Math.min(p.at.y, 0.2) - 0.3, p.at.z + p.dir.z * s + p.dir.x * w);
      const d = q.sub(o).normalize(), h = g.aimRay(o, d, 170); if (!h) continue; g.fx.tracer(o.clone().addScaledVector(d, 4), h.point, 0.05, 0.07, 0xffd890); round30(g, h, d, p.n, duel);
    }
    if (p.s > S1 && !p.told) { p.told = true; if (g.duel) g.duel.onImpact(p.at); }
    if (was < 0 && p.s >= 0) wash(g, p, 0.35);
    if (p.s > -120 && p.s < 120 && Math.random() < 0.6) for (const x of [-1.5, 1.5]) g.fx.smoke(V3(x, 1.15, 5).applyQuaternion(p.mesh.quaternion).add(p.pos), { dark: 0.5, a: 0.12, s0: 0.5, s1: 1.4, life: 0.8, vy: 0 });
    if (p.s > 210) p.dead = p.exploded = true; return true;
  },
  hit() { return true; },
};
// one 30 mm round
function round30(g, h, d, n, duel) {
  const P = h.point, t = V3(0, 0, 0), r = duel ? 0.9 : 1, k = Math.ceil(r / VOX), wet = g.vapor && g.vapor.shot && g.vapor.shot(P.clone().addScaledVector(d, -40), d, 40.2, 1.15);
  for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) for (let c = -k; c <= k; c++) { const q = worldToCell(P.x + a * VOX, P.y + b * VOX, P.z + c * VOX); if (q < 0 || !g.world.mat[q] || g.world.mat[q] === MAT.FOUND) continue; const D = cellCenter(q, t).distanceTo(P); if (D < r) g.world.damageCell(q, (duel ? 230 : 330) * (1 - D / r * 0.6), { cause: 'explosion', vel: d.clone().multiplyScalar(R(3, 9)).add(V3(R(-3, 3), R(2, 7), R(-3, 3))) }); }
  if (h.what === 'b') { const b = h.bh.b; g.physics.applyImpulse(b, d.clone().multiplyScalar(2.2).add(V3(0, 1.2, 0)), P); if (b.kind === 'prop') g.damageProp(b, 90); }
  for (const b of people(g)) { const D = (b.chest ? b.chest() : b.pos).distanceTo(P); if (D < 2) { g.duel.damage(b, 8 * (1 - D / 2.4), 'a10', b.headPos ? b.headPos() : b.pos); if (b.vel) { b.vel.y += 1.2; b.vel.addScaledVector(d, 1.5); b.knockT = 0.4; b.onGround = false; } } }
  if (g.vapor) g.vapor.knock(P, 1, V3(R(-2, 2), 4, R(-2, 2)));
  if (wet) return;
  const N = h.normal || UP; g.fx.flashSprite(P, R(1, 1.8), [1, 0.86, 0.55], 0.06); if (n % 4 === 0) g.fx.light(P, 40, 0.12, 0xffc070);
  for (let i = 0; i < 4; i++) g.fx.spark(P, N.clone().multiplyScalar(R(3, 8)).add(V3(R(-5, 5), R(0, 6), R(-5, 5))), { size: 0.08, life: 0.35 });
  for (let i = 0; i < 2; i++) g.fx.dust(P.clone().addScaledVector(N, 0.2), h.what === 't' ? [0.55, 0.47, 0.36] : [0.7, 0.67, 0.62], { a: 0.7, s0: 0.5, s1: R(2.4, 4), vx: N.x * 3 + R(-1, 1), vy: N.y * R(4, 8) + 0.5, vz: N.z * 3 + R(-1, 1), life: R(0.9, 1.8), drag: 2.4 });
  if (h.what === 't') { g.fx.chipsBurst(P, 4, 0x5d4a33, 6, 0.08, UP); if (n % 6 === 3) g.crater(P.x, P.z, duel ? 0.7 : 1.05, duel ? 0.2 : 0.42); }
  if (n % 5 === 0) g.audio.play('bigimpact', { pos: P, vol: 0.4, rate: R(1.2, 1.6), ref: 16, speedOfSound: false }); else if (n % 5 === 2) g.audio.play('bullethit', { pos: P, vol: 0.5, rate: R(0.7, 1), ref: 14, speedOfSound: false });
}

// ---------------- disco voador ----------------
const ON = 1.6, OFF = 6.9, END = 9.1;
specialMeshes.ufo = () => { const g = new THREE.Group(), u = g.userData.u = ufoModel(1); g.add(u); const b = g.userData.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 1, 1, 40, 1, true), beamMat()); b.geometry.translate(0, -0.5, 0); b.visible = false; b.renderOrder = 4; g.add(b); return g; };
EXT.ufo = {
  update(g, p, dt) {
    const was = p.t || 0, t = p.t = was + dt, duel = !!g.duel, S = duel ? 0.6 : 1, rad = 4.2 * S, H = duel ? 7 : 7.5, U = p.mesh.userData, u = U.u, ph = g.physics, at = p.at, hy = p.top + H;
    if (!p.from) { const a = R(0, 6.283); p.from = V3(Math.cos(a) * 95, 60, Math.sin(a) * 95); p.exit = V3(Math.cos(a + 2.2) * 150, 95, Math.sin(a + 2.2) * 150); p.held = new Set(); u.scale.setScalar(duel ? 0.75 : 1.15); }
    const a = 1 - Math.min(1, t / ON), e = a * a * a, z = t > 7.7 ? Math.pow((t - 7.7) / 1.1, 3) : 0, hold = V3(at.x + Math.sin(t * 1.3) * 0.35, hy + Math.sin(t * 2.1) * 0.25, at.z + Math.cos(t * 1.1) * 0.35);
    p.pos.copy(hold).addScaledVector(p.from, e).addScaledVector(p.exit, z); p.mesh.position.copy(p.pos); p.mesh.rotation.set(0, 0, 0);
    u.rotation.set(Math.sin(t * 2.3) * 0.06 + p.from.z * 0.006 * a + p.exit.z * 0.003 * Math.min(1, z * 4), 0, Math.cos(t * 1.9) * 0.06 - p.from.x * 0.006 * a - p.exit.x * 0.003 * Math.min(1, z * 4)); U.u.userData.ring.rotation.y += dt * 2.4;
    u.userData.lights.forEach((m, i) => m.color.copy(u.userData.cols[i]).multiplyScalar((Math.floor(t * 9) + i) % 3 === 0 ? 1.6 : 0.35));
    const on = t > ON && t < OFF, k = on ? Math.min(1, (t - ON) * 5) : 0; U.beam.visible = on; u.userData.core.material.color.setRGB(0.54, 1, 0.78).multiplyScalar(on ? 1.6 : 0.4);
    glance(g, t < 8.4 ? 1 : 0); if (t < 8) g.greenOn = true;
    if (on) {
      const gy = g.terrain.heightAt(at.x, at.z), L = p.pos.y - 0.5 - gy; U.beam.position.y = -0.5; U.beam.scale.set(rad, L, rad); U.beam.material.uniforms.t.value = t; U.beam.material.uniforms.k.value = k * (0.88 + 0.12 * Math.sin(t * 30));
      if (was <= ON) { g.shake(0.4); g.haptic(0.6); g.fx.flashSprite(V3(at.x, p.top + 1, at.z), 9, [0.5, 1, 0.75], 0.25); } g.shake(dt * 0.5);
      const d = V3(0, 0, 0), cone = y => rad * (0.28 + 0.72 * Math.min(1, Math.max(0, (p.pos.y - y) / L)));
      // everything loose floats up and circles under the saucer
      const lift = (o, vel, m, i) => { d.set(p.pos.x - o.x, 0, p.pos.z - o.z); const D = d.length() || 0.01; if (D > cone(o.y) + 1.2 || o.y > p.pos.y) return false; d.divideScalar(D); const Y = p.pos.y - 2.2 - (i % 7) * 0.45 * S, want = Math.min(9, Math.max(-3, (Y - o.y) * 1.6)), rr = (0.7 + (i % 5) * 0.32) * S; vel.lerp(V3(-d.z * 3 + d.x * (D - rr) * 2.2, want, d.x * 3 + d.z * (D - rr) * 2.2), Math.min(1, dt * 3.5 / m)); vel.y -= G * dt; return true; };
      let n = 0; for (const list of [ph.props, ph.bodies]) for (const b of list) { n++; if (b.dead || b.prop === 'loco') continue; if (b.held) { if (Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) < rad && Math.random() < dt * 4) g.damageProp(b, 60); continue; } if (lift(b.pos, b.vel, Math.min(3, 0.7 + b.mass * 0.12), n)) { awake(b); p.held.add(b); if (b.ang.lengthSq() < 2) b.ang.set(R(-2.5, 2.5), R(-2.5, 2.5), R(-2.5, 2.5)); } }
      for (const b of duel ? people(g) : [g.player]) { if (!b.vel) continue; if (lift(b.pos, b.vel, 1, 3)) { b.onGround = false; b.knockT = 0.25; if (duel && (b.ufoT || 0) < g.clockT) { b.ufoT = g.clockT + 0.9; g.duel.damage(b, 2.5, 'disco', b.pos.clone().add(V3(0, 1.8, 0))); } } }
      // and the house comes apart from the top: whole pieces of it
      p.ck = (p.ck || 0) + dt; if (p.ck > (duel ? 1.25 : 0.32) && ph.bodies.length < ph.q.maxBodies - 6) {
        p.ck = 0; const q = R(0, 6.283), r = rad * 0.8 * Math.sqrt(Math.random()), x = p.pos.x + Math.cos(q) * r, w = p.pos.z + Math.sin(q) * r, cr = duel ? 0.9 : R(1, 1.7), n = Math.ceil(cr / VOX), v = V3(0, 0, 0), cells = [];
        for (let y = Math.min(p.pos.y - 1, 15.7); y > gy + 0.5; y -= VOX) { const c = worldToCell(x, y, w); if (c < 0 || !g.world.mat[c]) continue; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let e = -n; e <= n; e++) { const o = worldToCell(x + a * VOX, y + b * VOX, w + e * VOX); if (o >= 0 && g.world.mat[o] && g.world.mat[o] !== MAT.FOUND && Math.hypot(a, b, e) * VOX < cr) cells.push(o); } break; }
        if (cells.length > 5) { for (const c of cells) g.fx.removeCellDecals(c); const b = ph.spawnChunk(g.world.takeCells(cells)); if (b) { b.vel.set(R(-0.5, 0.5), 6, R(-0.5, 0.5)); b.ang.set(R(-1, 1), R(-1, 1), R(-1, 1)); g.addMoney(cells.length * 120, b.pos); g.audio.play('crumble', { pos: b.pos, vol: 0.6, rate: R(0.7, 0.9), ref: 12 }); for (let i = 0; i < 4; i++) g.fx.dust(b.pos.clone(), [0.7, 0.66, 0.6], { a: 0.4, s1: 2.4, vy: 1 }); } }
      }
      p.tk = (p.tk || 0) + dt; while (p.tk > 0.045) { p.tk -= 0.045; const lim = duel ? (Math.random() < 0.6 ? 1 : 0) : 3, full = ph.bodies.length > ph.q.maxBodies * 0.7; let got = 0; for (let i = 0; i < 26 && got < lim; i++) { const q = R(0, 6.283), r = rad * 0.92 * Math.sqrt(Math.random()), x = p.pos.x + Math.cos(q) * r, w = p.pos.z + Math.sin(q) * r; for (let y = Math.min(p.pos.y - 1, 24); y > gy; y -= VOX) { const c = worldToCell(x, y, w); if (c < 0 || !g.world.mat[c]) continue; if (g.world.mat[c] !== MAT.FOUND) { got++; g.world.damageCell(c, duel ? 260 : 900, { cause: 'kinetic', light: full, vel: V3(R(-1, 1), R(7, 12), R(-1, 1)) }); } break; } } }
      if (g.vapor) { g.vapor.knock(V3(p.pos.x, 0.5, p.pos.z), rad * 0.8, V3(0, 5, 0)); if (g.vapor.pull) g.vapor.pull(p.pos, rad * 0.75, 1, dt, p.pos.y - 1.5); }
      for (let i = 0; i < 2; i++) { const q = R(0, 6.283), r = rad * Math.sqrt(Math.random()); g.fx.spark(V3(p.pos.x + Math.cos(q) * r, gy + R(0.2, 3), p.pos.z + Math.sin(q) * r), V3(0, R(5, 11), 0), { size: 0.09, life: 0.9, g: 0, g0: 1, b0: 0.75 }); } if (Math.random() < 0.5) { const q = R(0, 6.283); g.fx.dust(V3(p.pos.x + Math.cos(q) * rad, gy + 0.2, p.pos.z + Math.sin(q) * rad), [0.66, 0.62, 0.52], { a: 0.35, s0: 0.5, s1: 1.8, vx: -Math.cos(q) * 3, vz: -Math.sin(q) * 3, vy: 1.5 }); }
    }
    if (was < OFF && t >= OFF) { // lets go: it all comes down at once
      let i = 0; for (const b of p.held) if (!b.dead) { awake(b); b.vel.set(b.vel.x * 0.4 + R(-1.5, 1.5), -17, b.vel.z * 0.4 + R(-1.5, 1.5)); if (b.kind === 'prop' && i++ < 14 || b.mass > 1.5 && i++ < 24) g.flung.push({ b, t: 1.8, n: 0, by: p.owner || g.player }); }
      for (const b of duel ? people(g) : []) if (b.vel && Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) < rad && b.pos.y > at.y + 2) b.vel.y = -6;
      g.audio.play('whooshbig', { pos: at, vol: 0.9, rate: 0.6 }); g.later(0.65, () => { if (!p.held.size) return; g.audio.play('bigimpact', { pos: at, vol: 1, rate: 0.75, ref: 14 }); g.audio.play('metalfall', { pos: at, vol: 0.7, rate: 0.8 }); g.shake(0.5); g.haptic(0.8); if (g.duel) g.duel.onImpact(at); });
    }
    if (t > END) { p.dead = p.exploded = true; p.thrust = null; } return true;
  },
  hit() { return true; },
};
for (const k of ['ufo', 'f22', 'a10', 'gbu']) SPECIAL.add(k);
WEAPONS.push(F22, A10, Ufo);
