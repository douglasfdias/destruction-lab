// Soco Supremo: one punch that clears everything in front of it, to the horizon. Blocks, cars, trees, the city, the hills
// and even the clouds; it leaves a gorge in the ground. The picture goes comic-book for an instant when it lands.
import * as THREE from '../lib/three.module.min.js';
import { WEAPONS, M } from './weapons.js';
import { MegaPunch, baked, lathe, punchVisual, sleeve, addLook } from './punch.js';
import { MAT, VOX, worldToCell, cellCenter } from './world.js';
import { people } from './arsenal.js';

const R = (a, b) => a + Math.random() * (b - a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0), clamp = t => Math.min(1, Math.max(0, t));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const NOISE = `float hh(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float nn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

// ---------------- gloves: charcoal leather that cracks open with golden light, wide blue cuffs ----------------
export function supremeModel() {
  const g = new THREE.Group(), u = g.userData, h = u.hand = new THREE.Group(), fo = u.fore = new THREE.Group(); g.add(h, fo);
  const m = baked('rub', 0.5), glow = { value: 0 }, B = 0x1f3fa8, Au = 0xe9b13a; h.add(m);
  m.material.color.setRGB(1.5, 1.42, 1.5);
  m.material.onBeforeCompile = s => {
    s.uniforms.uGlow = glow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position * 1000.0;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; uniform float uGlow;\n${NOISE}`).replace('#include <emissivemap_fragment>', `
      vec3 q = vO * 0.052 + 1.6 * vec3(nn(vO * 0.06), nn(vO * 0.06 + 9.0), nn(vO * 0.06 + 21.0));
      float ck = abs(nn(q) - 0.5), w = 0.012 + 0.03 * uGlow; float line = smoothstep(w, w * 0.25, ck), halo = smoothstep(0.17, 0.0, ck);
      diffuseColor.rgb *= 1.0 - 0.7 * line; totalEmissiveRadiance += (vec3(1.0, 0.72, 0.22) * line * (0.35 + 5.0 * uGlow) + vec3(1.0, 0.36, 0.05) * halo * uGlow * 0.55);`);
  };
  u.skin = { set emissiveIntensity(v) { glow.value = Math.min(1, v * 5); } };
  fo.add(lathe([[0.046, 0.034], [0.046, 0.046], [0.052, 0.05], [0.06, 0.05], [0.066, 0.046]], Au, { m: 0.6, r: 0.3 }), lathe([[0.06, 0.044], [0.075, 0.048], [0.12, 0.053], [0.17, 0.058], [0.205, 0.064], [0.207, 0.06], [0.17, 0.054]], B, { r: 0.5 }));
  fo.add(lathe([[0.2, 0.061], [0.198, 0.0655], [0.205, 0.0685], [0.212, 0.0665], [0.212, 0.061]], Au, { m: 0.6, r: 0.3 }), lathe([[0.128, 0.0535], [0.128, 0.0565], [0.136, 0.0578], [0.136, 0.0545]], Au, { m: 0.6, r: 0.3 }));
  const s = sleeve(); s.position.z = -0.018; fo.add(s); return g;
}

export class Supremo extends MegaPunch {
  constructor(game) {
    super(game, 'supremo', { id: 'supremo', name: 'Soco Supremo', level: 6, hint: 'Segure até o fim e solte: não sobra nada na frente' });
    this.labOnly = true; /* not in the Duelo for now */ this.ct = 1.9; this.hold = 0.8; this.foreK = -0.18;
  }
  sounds(k, b) {
    const a = this.game.audio;
    if (k === 'ready') return [[0.3, () => a.play('stretch', { vol: 0.35, rate: 0.6 })], [0.55, () => a.play('snap', { vol: 0.4, rate: 0.8 })]];
    if (k === 'down') { this.wind = a.play('meteorfall', { vol: 0.55, rate: 0.55, rateJitter: 0 }); a.play('stretch', { vol: 0.3, rate: 0.5 });
      this.voice = a.play('kicharge', { vol: 1, rateJitter: 0, keep: true, reverb: 0.25 }); // no voice here: the only shout is the one of the blow
      const u = this.aura = a.play('kiaura', { vol: 0.5, rateJitter: 0, keep: true, reverb: 0 }); if (u) { const g = u.gain.gain, t = a.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0.02, t); g.linearRampToValueAtTime(0.5, t + 1.9); u.src.loop = true; } }
    if (k === 'tick') a.play('stones', { vol: 0.12 + 0.3 * b, rate: 0.7 });
    if (k === 'full') a.play('sparkle', { vol: 0.5, rate: 0.8 });
  }
  stopLoops() { for (const v of [this.voice, this.aura]) if (v) { const t = this.game.audio.ctx.currentTime; v.gain.gain.setTargetAtTime(0, t, 0.035); try { v.src.stop(t + 0.3); } catch (e) {} } this.voice = this.aura = null; if (this.wind) { try { this.wind.src.stop(); } catch (e) {} this.wind = null; } if (this.game.supC && !this.game.ctxAI) this.game.supC = 0; }
  up() { const c = this.charge; if (this.isDown && c && c < 0.97) { this.isDown = false; this.charge = 0; this.stopLoops(); this.status = 'Ainda não! Segure até o fim'; this.game.audio.beep(300, 0.12, 0.1); return; } super.up(); this.stopLoops(); }
  pose(dt) {
    super.pose(dt); const g = this.game; if (g.ctxAI) return; g.supC = this.isDown && this.ready && !this.anim ? this.charge : 0;
    if (g.supC > 0.15 && Math.random() < 0.5) { // pebbles and dust lift off the ground around the feet
      const a = R(0, 6.283), r = R(1.5, 5), p = g.player.pos, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = Math.max(p.y - 0.1, g.terrain.heightAt(x, z));
      g.fx.chip(V3(x, y + 0.1, z), V3(R(-0.3, 0.3), R(4, 7) * g.supC + 1.5, R(-0.3, 0.3)), R(0.04, 0.12), 0x7a6a55, { life: 1.4 }); if (Math.random() < 0.4) g.fx.dust(V3(x, y + 0.1, z), [0.7, 0.66, 0.6], { a: 0.2, s1: 1.2, vy: 1.6, life: 0.9 });
    }
  }
  land() { this.landed = true; const g = this.game; supremeHit(g, g.aimFrame.getWorldPosition(V3(0, 0, 0)), this.aimDir()); g.onFired(this); }
}

// ---------------- the blow ----------------
const PAUSE = 0.95; // the world stops, the letters are painted, then everything goes
let S = null, storm = null, gorge = null; const flying = [], hidden = [];
const width = (s, d) => s.duel ? 2.1 : d < 55 ? 3.4 + d * 0.42 : 26.5 + (d - 55) * 0.02; // opens like a fan, then runs straight so its walls meet at the horizon
function supremeHit(g, o, dir) {
  const duel = !!g.duel, sky = !duel && dir.y > 0.55, h = V3(dir.x, 0, dir.z).normalize();
  const s = S = { t: 0, rt: 0, o, dir: duel || sky ? dir.clone() : h, h, right: V3(-h.z, 0, h.x), front: 0, duel, sky, i: 0, own: g.ctxAI, seen: new Set(), team: duel ? g.duel.boss.team : -1, me: g.player, dd: 0 };
  if (!g.ctxAI) { g.timeScale = 0.03; g.targetScale = 0.03; g.slowmoT = PAUSE; g.supC = 0; }
  const P = g.ctxAI ? 0.25 : PAUSE; s.P = P; g.haptic(1);
  const a = g.audio; a._calmT = a.ctx ? a.ctx.currentTime + P + 1.9 : 0; // the big hit first, the rubble after
  a.play('bullethit', { vol: 0.9, rate: 0.4, keep: true }); a.play('bigbomb', { vol: 0.85, rate: 0.72, delay: P, reverb: 0.8, keep: true, rateJitter: 0 }); a.play('meteorhit', { vol: 1, rate: 0.62, idx: 0, delay: P + 0.01, keep: true });
  a.thump(2, { delay: P + 0.01 }); if (!g.ctxAI) for (const d of [0.14, 0.46]) a.play('stamp', { vol: 1, rate: d < 0.3 ? 1 : 0.9, delay: d, rateJitter: 0, keep: true }); a.play('jetfly', { vol: 0.5, rate: 0.62, delay: P + 0.08, keep: true, rateJitter: 0 }); a.play('meteorhit', { vol: 0.7, rate: 0.45, idx: 1, delay: P + 1.2, reverb: 1, keep: true });
  // cells in the way, nearest first
  const W = g.world, t = V3(0, 0, 0), L = s.list = [], own = duel ? 2 << s.team : 0;
  if (!sky) for (let c = 0; c < W.mat.length; c++) {
    if (!W.mat[c]) continue; cellCenter(c, t).sub(o); const j = 0.88 + 0.22 * Math.abs(Math.sin(c * 12.9898));
    if (duel) { if (W.flags[c] & own) continue; const d = t.dot(dir); if (d < 2 || d > 70) continue; const r = Math.sqrt(Math.max(0, t.lengthSq() - d * d)); if (r < 2.1 * j) L.push([c, d]); }
    else { const d = t.dot(h); if (d < 0.6 || g._sea && t.y < -1.75 && d < 14) continue; /* the deck one stands on holds */ const l = t.dot(s.right) / width(s, d), y = (t.y + o.y) / (4.2 + 0.75 * d); if (l * l + y * y < j * j) L.push([c, d]); }
  }
  L.sort((p, q) => p[1] - q[1]);
  s.seeds = new Set(); for (let i = 0; i < (duel ? 4 : 22); i++) if (L.length) s.seeds.add(L[(Math.random() * L.length) | 0][0]);
  punchVisual(g, { o: o.clone().addScaledVector(dir, 1.2), dir: dir.clone(), p: 1.25, L: 34, dur: 0.75 });
  g.sky.material.uniforms.sdir.value.copy(dir.y < 0.06 ? V3(h.x, 0.06, h.z).normalize() : dir);
  s.sea = !duel && !sky && g._sea; s.dig = s.dig || []; s.di = 0;
  if (s.sea) { if (gorge) gorge.visible = false; if (storm) storm.visible = false; if (crackLot) crackLot.visible = false; // no earth out here: the water opens and comes back
    a.play('splash', { vol: 1, idx: 2, rate: 0.3, delay: P + 0.1, keep: true, reverb: 1 }); a.play('splash', { vol: 0.9, idx: 1, rate: 0.28, delay: P + 0.5, keep: true, reverb: 1 }); a.play('drain', { vol: 0.5, rate: 0.45, delay: P + 0.9, keep: true }); for (const [d, r, v] of [[4.5, 0.32, 1], [4.8, 0.42, 1], [5.4, 0.3, 0.9], [6.1, 0.5, 0.7]]) a.play('splash', { vol: v, idx: 2, rate: r, delay: P + d, keep: true, reverb: 1 }); a.play('meteorhit', { vol: 0.9, rate: 0.5, idx: 1, delay: P + 4.75, keep: true, reverb: 1 }); a.thump(1.6, { delay: P + 4.7 }); g.later(P + 4.7, () => { g.shake(0.8); g.haptic(1.5); });
  } else if (!sky) { carve(g, s); makeStorm(g, s); }
  if (duel) g.later(0.45, () => { const e = s.o.clone().addScaledVector(dir, 24); e.y = Math.max(3, e.y); if (g.duel) g.duel.onImpact(e); });
  if (!g.ctxAI) g.toast('SOCO SUPREMO!');
}
// ground: a trench in the part that can be dug, and past it a gorge with torn walls that runs to the horizon
const bank = (u, d, H) => { // three broken steps up, then a slope back to the plain
  if (u < 0.78) return 0; if (u > 1.14) return H * (1 - smooth(1.14, 1.5, u)); const x = (u - 0.78) / 0.36 * 3 + 0.35 * Math.sin(d * 0.37) + 0.2 * Math.sin(d * 1.1), k = Math.min(2, Math.max(0, Math.floor(x))); return H * clamp((k + smooth(0, 0.4, x - k)) / 3);
};
const rough = (u, d, s) => Math.sin(d * 0.9 + s * 3 + u * 5) * 0.5 + Math.sin(d * 2.3 + u * 9) * 0.3 + Math.sin(d * 0.31 + s) * 0.6;
function carve(g, s) {
  const T = g.terrain, n = T.n, pos = T.geo.attributes.position, col = T.geo.attributes.color, half = T.size / 2; s.dig = [];
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const x = i * T.res - half, z = k * T.res - half, rx = x - s.o.x, rz = z - s.o.z, d = rx * s.h.x + rz * s.h.z; if (d < 2.2) continue;
    if (s.duel) { const y = s.o.y + s.dir.y / Math.max(0.2, Math.hypot(s.dir.x, s.dir.z)) * d; if (y > 5.5 || g.world.get(((x + 24) / VOX) | 0, 0, ((z + 26) / VOX) | 0)) continue; }
    const l = rx * s.right.x + rz * s.right.z, u = Math.abs(l) / width(s, d); if (u > 1.5) continue;
    const e = Math.min(half - Math.abs(x), half - Math.abs(z)), edge = smooth(0, 7, e), st = smooth(2.2, 7, d), dep = s.duel ? 0.7 : 1.7;
    const H = (s.duel ? 0.5 : 0.7 + d * 0.05), rg = rough(l * 0.4, d, Math.sign(l));
    s.dig.push([i + k * n, (-dep * edge * smooth(0.95, 0.55, u) * (1 + 0.12 * rg) + bank(u, d, H) * (1 + 0.3 * rg)) * st, d, u]);
  }
  s.dig.sort((a, b) => a[2] - b[2]); s.di = 0; s.pos = pos; s.col = col;
  if (s.duel) return;
  if (gorge) { g.scene.remove(gorge); gorge.geometry.dispose(); }
  const P = [], C = [], I = [], NA = 120, NU = 48, a = new THREE.Color(0x6b4a2e), b = new THREE.Color(0x9c7a52), c = new THREE.Color(); s.rows = [];
  for (let i = 0; i <= NA; i++) {
    const d = 4 + 360 * Math.pow(i / NA, 1.7); s.rows.push(d);
    for (let j = 0; j <= NU; j++) {
      const q = j / NU * 2 - 1, v = Math.sign(q) * Math.pow(Math.abs(q), 0.6) * 1.5, u = Math.abs(v), w = width(s, d), l = v * w, x = s.o.x + s.h.x * d + s.right.x * l, z = s.o.z + s.h.z * d + s.right.z * l;
      const H = d < 46 ? 0.7 + d * 0.05 : Math.min(19, 3 + (d - 46) * 0.16), rg = rough(l * 0.4, d, Math.sign(v)), inside = Math.abs(x) < half - 0.4 && Math.abs(z) < half - 0.4;
      P.push(x, inside ? -7 : (u > 1.45 ? -0.1 : 0.05 + 0.1 * Math.abs(rg)) + bank(u, d, H) * (1 + 0.28 * rg), z); const k = clamp(0.25 + 0.35 * u * (0.6 + 0.4 * Math.sin(l * 1.9 + d * 0.15)) + 0.2 * rg); c.lerpColors(a, b, k); C.push(c.r, c.g, c.b);
      if (i < NA && j < NU) { const m = i * (NU + 1) + j; I.push(m, m + 1, m + NU + 1, m + 1, m + NU + 2, m + NU + 1); }
    }
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals(); G.setDrawRange(0, 0);
  gorge = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide })); gorge.frustumCulled = false; cracks(gorge.material); veil(g, s); s.per = NU * 6; g.scene.add(gorge);
}
// cracks of light in the ground, one pattern in world space for the lot and for the plain behind it
const crackA = { value: 0 }, crackO = { value: V3(0, 0, 0) }, crackH = { value: V3(0, 0, -1) }, crackF = { value: 0 }; let crackLot = null;
const CRACK = `float cd = dot(vW - uCO, uCH), cl = length((vW - uCO).xz - uCH.xz * cd), cw = 3.0 + clamp(cd, 0.0, 55.0) * 0.38; vec2 cq = vW.xz * 0.16; cq += 1.3 * vec2(nn(vec3(vW.xz * 0.21, 1.0)), nn(vec3(vW.xz * 0.21, 8.0)));
  float ck = abs(nn(vec3(cq, 3.0)) - 0.5), cz = max(fwidth(ck), 0.004), cm = smoothstep(cw, cw * 0.6, cl) * smoothstep(1.5, 5.0, cd) * step(cd, uCF); vec3 cg = (vec3(1.0, 0.72, 0.22) * 2.6 * smoothstep(0.018 + cz, 0.006, ck) + vec3(1.0, 0.34, 0.05) * 0.5 * smoothstep(0.11, 0.0, ck)) * cm * uCA;`;
function cracks(m) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uCA: crackA, uCO: crackO, uCH: crackH, uCF: crackF }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec3 uCO, uCH; uniform float uCA, uCF;\n${NOISE}`).replace('#include <emissivemap_fragment>', `{ ${CRACK} totalEmissiveRadiance += cg; }`); };
}
// the lot itself keeps its material: the light is a second skin over the same shape, only while it glows
function veil(g, s) {
  if (!crackLot) { crackLot = new THREE.Mesh(g.terrain.geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.AdditiveBlending, uniforms: { uCA: crackA, uCO: crackO, uCH: crackH, uCF: crackF }, vertexShader: 'varying vec3 vW; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `varying vec3 vW; uniform vec3 uCO, uCH; uniform float uCA, uCF; ${NOISE} void main(){ ${CRACK} gl_FragColor = vec4(cg, 1.0); }` })); crackLot.frustumCulled = false; g.scene.add(crackLot); }
  crackLot.visible = true; crackO.value.copy(s.o); crackH.value.copy(s.h); crackF.value = 0; crackA.value = 1;
}
const rock = [0x6b4a2e, 0x8a6a48, 0x9a958c, 0xb9b4aa, 0x4d5058, 0xa9553e].map(c => new THREE.Color(c));
function makeStorm(g, s) {
  const n = Math.round(300 * (g.q.fx || 0.75));
  if (!storm) { const geo = new THREE.DodecahedronGeometry(0.6, 0); storm = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), 300); storm.frustumCulled = false; g.scene.add(storm); }
  storm.count = n; storm.visible = true; s.rk = [];
  for (let i = 0; i < n; i++) {
    const d = 3 + 170 * Math.pow(Math.random(), 1.5), w = width(s, d), l = R(-1, 1) * w; storm.setColorAt(i, rock[(Math.random() * rock.length) | 0]);
    s.rk.push({ d, p: V3(s.o.x + s.h.x * d + s.right.x * l, R(0, 1 + d * 0.06), s.o.z + s.h.z * d + s.right.z * l), v: s.h.clone().multiplyScalar(R(30, 75)).addScaledVector(s.right, l / w * R(4, 16)).add(V3(0, R(6, 26), 0)), a: R(0, 6), w: R(-9, 9), ax: V3(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(), s: R(0.3, 1.1) * (1 + d * 0.022) * (s.duel ? 0.45 : 1) });
  }
  storm.instanceColor.needsUpdate = true;
}
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s4 = V3(0, 0, 0);
const V0 = g => g.vapor && g.vapor.wheel;
function fling(g, s, o, parts) {
  o.visible = false; hidden.push(o); const h = o.geometry && o.geometry.parameters && o.geometry.parameters.height || 6;
  for (let i = 0; i < parts; i++) { const m = o.clone(); m.visible = true; m.scale.y *= 1 / parts; m.position.y += parts > 1 ? ((i + 0.5) / parts - 0.5) * h : 0; m.castShadow = false; g.scene.add(m); flying.push({ m, v: s.h.clone().multiplyScalar(R(26, 60)).addScaledVector(s.right, R(-9, 9)).add(V3(0, R(8, 20) + i * 5, 0)), w: V3(R(-2.5, 2.5), R(-2, 2), R(-2.5, 2.5)), t: 0 }); }
}
export function supremoClear(g) {
  S = null; for (const f of flying) g.scene.remove(f.m); flying.length = 0; for (const o of hidden) o.visible = true; hidden.length = 0;
  if (crackLot) crackLot.visible = false; crackA.value = 0;
  if (gorge) gorge.visible = false; if (storm) storm.visible = false; g.supC = 0; g.sky.material.uniforms.split.value = 0;
}
export function supremoUpdate(g, dt, rdt) {
  for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i], m = f.m; f.t += dt; f.v.y -= 11 * dt; m.position.addScaledVector(f.v, dt); m.rotation.x += f.w.x * dt; m.rotation.y += f.w.y * dt; m.rotation.z += f.w.z * dt; if (f.free && m.position.y < 0.4 && f.v.y < 0 && Math.abs(m.position.x) < 60 && m.position.z > -60) { const y = g.terrain.heightAt(m.position.x, m.position.z) + 0.3; if (m.position.y < y) { m.position.y = y; f.v.y *= -0.3; f.v.x *= 0.55; f.v.z *= 0.55; f.w.multiplyScalar(0.45); if (Math.abs(f.v.y) < 1.2) { f.v.set(0, 0, 0); f.w.set(0, 0, 0); f.rest = true; } } }
    if (f.rest) { f.v.set(0, 0, 0); continue; } if (f.t > 6 || m.position.y < -14) { g.scene.remove(m); flying.splice(i, 1); } }
  const s = S; if (!s) return; s.rt += rdt; if (s.rt >= s.P) s.t += dt; const t = s.t, was = s.front, f = s.front = !s.go ? 0 : 50 * t + 60 * t * t, W = g.world, U = g.sky.material.uniforms, v = V3(0, 0, 0);
  U.split.value = s.rt < s.P ? 0 : Math.max(U.split.value, 1 - Math.exp(-(t) * 1.6));
  if (!s.go && s.rt >= s.P) { s.go = 1; g.shake(1); g.haptic(2); if (!s.own) g.fovPunch(s.sea ? 24 : 16); if (s.sea) s.sea.part(s.o.x, s.o.z, s.h.x, s.h.z); }
  if (s.sea) { if (s.go && t > 1.8 && t < 4) g.shake(rdt * 0.7); for (const m of g._loose || []) if (m.visible && !s.seen.has(m)) { v.copy(m.position).sub(s.o); const d = v.dot(s.h); if (d > 1 && d < f && Math.abs(v.dot(s.right)) < Math.min(9 + 0.5 * d, 52) + (m.userData.r || 2) * 0.6) { s.seen.add(m); blow(g, s, m); } } }
  if (s.go && t < 1.8) g.shake(rdt * 2.6 * (1 - t / 1.8)); if (t < 1.6 && !s.own) g.haptic(0.25);
  if (!s.sky && !s.duel) { crackF.value = f; crackA.value = t < 5 ? 1 : Math.max(0.45, 1 - (t - 5) * 0.15); }
  if (s.sky || t > 9) return;
  // blocks: most turn to dust and chips, some fly as whole pieces
  let n = 0; while (s.i < s.list.length && s.list[s.i][1] < f && n++ < 620) {
    const c = s.list[s.i++][0]; if (!W.mat[c]) continue; v.copy(s.dir).multiplyScalar(R(26, 48)).add(V3(R(-6, 6), R(2, 14), R(-6, 6)));
    if (s.seeds.has(c)) {
      const cells = [], p = cellCenter(c, V3(0, 0, 0)); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let e = -2; e <= 2; e++) { const o = worldToCell(p.x + a * VOX, p.y + b * VOX, p.z + e * VOX); if (o >= 0 && W.mat[o] && Math.hypot(a, b, e) < 2.5 && !(s.duel && W.flags[o] & (2 << s.team))) cells.push(o); }
      if (cells.length > 4) { for (const o of cells) g.fx.removeCellDecals(o); g.addMoney(cells.length * 80, p); const B = g.physics.spawnChunk(W.takeCells(cells)); if (B) { B.vel.copy(s.dir).multiplyScalar(R(26, 40)).add(V3(R(-3, 3), R(8, 15), R(-3, 3))); B.ang.set(R(-7, 7), R(-7, 7), R(-7, 7)); } continue; }
    }
    W.damageCell(c, 1e6, { cause: 'explosion', vel: v.clone(), light: Math.random() < 0.86 });
  }
  const at = (p, m = 0) => { v.copy(p).sub(s.o); if (s.duel) { const d = v.dot(s.dir); return d > 1.5 && d < f && Math.sqrt(Math.max(0, v.lengthSq() - d * d)) < 2.6 + m; } const d = v.dot(s.h); return d > 0.4 && d < f && Math.abs(v.dot(s.right)) < width(s, d) + m && p.y < 5 + d * 0.8; };
  if (f < 460) {
    // loose things, cars, people
    let un = false; const ph = g.physics;
    for (const l of [ph.props, ph.bodies, ph.frozen]) for (let i = l.length - 1; i >= 0; i--) { const b = l[i]; if (s.seen.has(b) || b.dead || !at(b.pos, b.prop === 'loco' ? 12 : b.radius * 0.6)) continue; /* the train never gets away */ s.seen.add(b); if (b.prop === 'loco') { wreckLoco(g, s, b); continue; } if (!s.duel && (b.held || ['deco', 'leg', 'cabin', 'hub'].includes(b.prop))) { smash(g, s, b); continue; } if (b.held) { g.damageProp(b, 900); continue; } if (b.frozen) un = true; const V = R(24, 42) / (1 + b.mass * 0.12); ph.applyImpulse(b, s.dir.clone().multiplyScalar(V * b.mass).add(V3(0, R(5, 11) * b.mass, 0)), b.pos.clone().add(V3(R(-0.4, 0.4), -0.2, R(-0.4, 0.4)))); if (b.kind === 'prop') g.damageProp(b, 160); }
    if (un) ph.rebuildRubble();
    if (s.duel) for (const b of people(g)) if (b !== s.me && !s.seen.has(b) && at(b.pos.clone().add(V3(0, 1, 0)))) { s.seen.add(b); g.duel.damage(b, 32, 'soco', b.headPos ? b.headPos() : b.pos); if (b.vel) { b.vel.x += s.dir.x * 15; b.vel.z += s.dir.z * 15; b.vel.y += 7; b.knockT = 1; b.onGround = false; } }
    if (g.vapor) { if (g.vapor.knock) g.vapor.knock(s.o.clone().addScaledVector(s.dir, Math.min(30, f)), s.duel ? 3 : Math.min(14, width(s, Math.min(30, f))), s.h.clone().multiplyScalar(22)); if (g.vapor.swept) g.vapor.swept(at, s.h); if (!s.duel) { if (V0(g) && at(g.vapor.wheel.position, 3)) wreckWheel(g, s); leftovers(g, s, at); } woods(g, s, was, f, at); }
    // the ground opens behind the front
    let dug = false; while (s.di < s.dig.length && s.dig[s.di][2] < f) { const [id, h, , u] = s.dig[s.di++], T = g.terrain; T.h[id] = Math.max(-4.5, T.h[id] + h); s.pos.setY(id, T.h[id]); const k = u < 0.95 ? 0.8 : u < 1.3 ? 0.62 : 0.85; if (u < 1.35) { if (s.duel || u < 0.95) s.col.setXYZ(id, k * 0.86, k * 0.68, k * 0.5); else s.col.setXYZ(id, 0.95, 0.6, 0.44); } /* the red cast turns grass into bare rock */ dug = true; }
    if (dug) { s.pos.needsUpdate = s.col.needsUpdate = true; if (!g.duel) W.dirty = true; if (s.di >= s.dig.length || (s.gn = (s.gn || 0) + 1) % 4 === 0) g.terrain.geo.computeVertexNormals(); if (s.di >= s.dig.length) ph.rebuildRubble(); }
    if (!s.duel && gorge && s.rows) { let r = 0; while (r < s.rows.length - 1 && s.rows[r + 1] < f) r++; gorge.visible = true; gorge.geometry.setDrawRange(0, r * s.per); }
    // the city, the lamps and the trees go too
    for (const G of [g.city, g.labDecor.visible && g.labDecor]) if (G && G.visible) for (const o of G.children) {
      if (!o.visible) continue; if (o.isGroup) { for (const c of o.children) if (c.visible && at(c.position)) fling(g, s, c, 1); continue; }
      v.copy(o.position).sub(s.o); const d = v.dot(s.h), P = o.geometry.parameters; if (s.duel ? d < 1 || d > f || Math.abs(v.dot(s.right)) > 5 + d * 0.16 + P.width * 0.3 : d < 1 || d > f || Math.abs(v.dot(s.right)) > width(s, d) + P.width * 0.3) continue;
      if (G === g.city) { if (P.height > 1) { fling(g, s, o, 3); for (let i = 0; i < 2; i++) g.fx.dust(o.position.clone().add(V3(R(-4, 4), R(-6, 4), R(-4, 4))), [0.72, 0.67, 0.6], { a: 0.5, s0: 4, s1: R(12, 20), life: R(2, 3.6), vx: s.h.x * 14, vz: s.h.z * 14, vy: 3, drag: 0.8 }); } else fling(g, s, o, 1); } else fling(g, s, o, 1);
    }
    const T = g.trees; T.pos.forEach(([x, z], i) => { if (!s.seen.has(T.pos[i]) && at(V3(x, 1, z), 0.5)) { s.seen.add(T.pos[i]); m4.makeTranslation(0, -500, 0); T.tI.setMatrixAt(i, m4); T.cI.setMatrixAt(i, m4); T.tI.instanceMatrix.needsUpdate = T.cI.instanceMatrix.needsUpdate = true; for (let j = 0; j < 14; j++) g.fx.chip(V3(x, R(1, 5), z), s.h.clone().multiplyScalar(R(15, 40)).add(V3(R(-5, 5), R(2, 12), R(-5, 5))), R(0.2, 0.6), j % 4 ? 0x4f8a3c : 0x6b4a2f); } });
    // walls of dust on both sides
    if (dt > 0 && !s.sea) for (let i = 0; i < 9 * (g.q.fx || 0.75); i++) { const d = R(Math.max(2, was), Math.min(f, 150)), sd = Math.random() < 0.5 ? -1 : 1, w = width(s, d), l = sd * w * R(0.8, 1.15), z = 1 + d * 0.05; if (d > 150) break; g.fx.dust(V3(s.o.x + s.h.x * d + s.right.x * l, R(0.2, 2 + d * 0.04), s.o.z + s.h.z * d + s.right.z * l), [0.7, 0.62, 0.52], { a: 0.42, s0: 0.8 * z, s1: R(2.5, 5) * z, vx: s.h.x * 12 + s.right.x * sd * R(2, 6), vz: s.h.z * 12 + s.right.z * sd * R(2, 6), vy: R(1, 4), life: R(1.6, 3.4), drag: 1.3 }); }
  }
  if (storm && storm.visible) {
    let live = 0; s.rk.forEach((r, i) => { let k = 0; if (r.d < f) { r.t = (r.t || 0) + dt; r.v.y -= 13 * dt; r.p.addScaledVector(r.v, dt); r.a += r.w * dt; k = r.p.y < -2 ? 0 : 1 - smooth(3.2, 4.6, r.t); } if (k > 0 || r.d >= f) live++; m4.compose(k ? r.p : s4.set(0, -500, 0), q4.setFromAxisAngle(r.ax, r.a), V3(1, 1, 1).multiplyScalar(Math.max(0.01, r.s * k))); storm.setMatrixAt(i, m4); });
    storm.instanceMatrix.needsUpdate = true; if (!live) storm.visible = false;
  }
}
// at sea: boats and buoys fly off, hills on the far shore burst
function blow(g, s, m) {
  const c = m.position.clone(), r = m.userData.r || 2; if (!m.userData.hill) { fling(g, s, m, 1); return; }
  m.visible = false; hidden.push(m); const col = m.material.color.clone().multiplyScalar(0.62); for (let i = 0; i < 26; i++) { const o = new THREE.Mesh(new THREE.DodecahedronGeometry(R(0.08, 0.24) * r, 0), new THREE.MeshLambertMaterial({ color: col })); o.position.set(c.x + R(-0.7, 0.7) * r, R(0, 0.5) * r, c.z + R(-8, 8)); g.scene.add(o); flying.push({ m: o, v: s.h.clone().multiplyScalar(R(20, 60)).addScaledVector(s.right, R(-34, 34)).add(V3(0, R(18, 62), 0)), w: V3(R(-2, 2), R(-2, 2), R(-2, 2)), t: 0 }); }
  for (let i = 0; i < 9; i++) g.fx.dust(V3(c.x + R(-0.7, 0.7) * r, R(2, 0.4 * r), c.z), [0.86, 0.86, 0.84], { a: 0.6, s0: 14, s1: R(34, 60), vy: R(4, 13), vx: R(-10, 10), life: R(3, 5), drag: 0.6 });
}
// one loose piece of something bigger
function piece(g, s, m, at, k = 1) { m.position.copy(at); m.castShadow = false; g.scene.add(m); flying.push({ m, v: s.h.clone().multiplyScalar(R(16, 40) * k).addScaledVector(s.right, R(-11, 11)).add(V3(0, R(9, 24), 0)), w: V3(R(-6, 6), R(-6, 6), R(-6, 6)), t: 0, free: true }); }
function wreckLoco(g, s, b) {
  const V = g.vapor; if (b.gone) return; b.gone = true; const p = b.pos.clone(), q = b.quat.clone(), k = 0x1d2126, rd = 0xb3261c, gr = 0x1f5a3c, br = 0xd9a53a, m = { m: 0.6, r: 0.4 };
  V.explodeLoco(); V.ls.state = 'done'; b.held = true; b.pos.y = -90; b.mesh.visible = false; b.mesh.position.y = -90;
  const add = (o, x, y, z) => { o.quaternion.premultiply(q); piece(g, s, o, V3(x, y, z).applyQuaternion(q).add(p), 0.8); };
  for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.1, 18, 1, true, R(0, 3), R(3.4, 5.6)), M(i % 2 ? gr : k, m)); t.material = t.material.clone(); t.material.side = THREE.DoubleSide; t.rotation.z = Math.PI / 2; add(t, 3 - i * 1.2, 0.5, 0); }
  for (let i = 0; i < 8; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(i < 6 ? 0.72 : 0.45, 0.13, 8, 20), M(rd, m)); for (let a = 0; a < 3; a++) { const c = new THREE.Mesh(new THREE.BoxGeometry(i < 6 ? 1.4 : 0.85, 0.09, 0.09), M(rd, m)); c.rotation.z = a * 1.047; w.add(c); } add(w, 2.6 - (i >> 1) * 1.6, -1.6, i % 2 ? 1.1 : -1.1); }
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.28, 1.3, 14), M(k, m)); add(cone, 3.6, 2.2, 0);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), M(br, m)), 1.4, 1.9, 0); add(new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.16, 20), M(br, m)), 4.2, 0.5, 0);
  for (let i = 0; i < 6; i++) add(new THREE.Mesh(new THREE.BoxGeometry(R(0.9, 1.9), R(0.8, 1.7), 0.1), M(i % 2 ? gr : rd, m)), -3 + R(-1, 1), R(0, 1.8), R(-1, 1));
  for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.BoxGeometry(R(2, 3.6), 0.12, 0.16), M(0xb4bcc6, m)), R(-2, 3), -1.4, i % 2 ? 1.2 : -1.2);
  for (let i = 0; i < 26; i++) g.fx.spark(p, V3(R(-9, 9), R(2, 14), R(-9, 9)).addScaledVector(s.h, 14), { size: 0.14 }); g.addMoney(b.value || 0, p);
}
// a sign, a gate, a leg of the wheel: gone in a burst of its own pieces
function smash(g, s, b) {
  const p = b.pos.clone(), h = b.half || V3(0.5, 0.5, 0.5), n = Math.min(9, 3 + ((h.x + h.y + h.z) | 0)), c = b.prop === 'leg' ? 0xf1f1ee : b.prop === 'cabin' ? 0x8fb8d2 : 0x7a2b22;
  b.held = false; b.hp = Infinity; b.pos.y = -60; if (b.mesh) { b.mesh.visible = false; b.mesh.position.y = -60; } g.addMoney(b.value || 0, p);
  for (let i = 0; i < n; i++) piece(g, s, new THREE.Mesh(new THREE.BoxGeometry(R(0.15, 0.5) + h.x * 0.25, R(0.12, 0.4) + h.y * 0.25, R(0.08, 0.25)), M(i % 3 ? c : 0x3a3f47, { r: 0.6 })), p.clone().add(V3(R(-h.x, h.x), R(-h.y, h.y), R(-h.z, h.z)).applyQuaternion(b.quat)));
}
function wreckWheel(g, s) {
  const V = g.vapor, w = V.wheel; if (!w || V.ws.gone) return; V.ws.gone = true; const c = w.position.clone(); w.visible = false; V.ws.p = V3(c.x, 0, c.z); V.ws.state = 'lie'; V.ws.settled = true; V.hub.hp = Infinity; V.hub.pos.y = -90; g.addMoney(450000, c);
  const rad = 6.6, wm = { m: 0.4, r: 0.45 }; for (let i = 0; i < 12; i++) { const a = i * 0.5236, z = i % 2 ? 0.7 : -0.7, t = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.15, 6, 8, 0.5), M(i % 3 ? 0xf1f1ee : 0xd8342c, wm)); t.geometry.translate(-rad, 0, 0); t.rotation.z = a; piece(g, s, t, V3(c.x + Math.cos(a) * rad, c.y + Math.sin(a) * rad, c.z + z), 0.8); const b = new THREE.Mesh(new THREE.BoxGeometry(rad * 0.9, 0.12, 0.12), M(0xf1f1ee, wm)); b.rotation.z = a; piece(g, s, b, V3(c.x + Math.cos(a) * rad * 0.5, c.y + Math.sin(a) * rad * 0.5, c.z - z), 0.8); }
  for (const k of V.cabs) if (k.on) { k.on = false; smash(g, s, k.b); }
}
// whatever single models are left on the lot (arches, signs, palms, pool rim): thrown or flattened as the front passes
function leftovers(g, s, at) {
  const V = g.vapor; if (!s.lo) { s.lo = []; const own = new Set(g.physics.props.map(b => b.mesh)); V.group.updateMatrixWorld(true); V.group.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.visible || o.userData.keep || o.userData.tied || own.has(o) || o === V.wheel || o === V.water) return; const G = o.geometry; if (!G.boundingSphere) G.computeBoundingSphere(); if (G.boundingSphere.radius < 60) s.lo.push([o, G.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), G.boundingSphere.radius]); }); }
  s.lo = s.lo.filter(([o, p, rad]) => { if (!at(p)) return true; o.visible = false; for (let i = 0; i < Math.min(16, 3 + rad * 2); i++) g.fx.chip(p.clone().add(V3(R(-rad, rad) * 0.7, R(0, 2), R(-rad, rad) * 0.7)), s.h.clone().multiplyScalar(R(12, 36)).add(V3(R(-6, 6), R(3, 14), R(-6, 6))), R(0.15, 0.5), [0x6b4a2f, 0x9a958c, 0x4f8a3c][i % 3]); return false; });
}
// steam museum: hundreds of instanced trees and the hills behind them
function woods(g, s, a, b, at) {
  if (s.duel) return; const p = V3(0, 0, 0);
  if (!s.tr) { s.tr = []; const V = g.vapor; const own = new Set((V.skin || []).map(k => k.m)); for (const k of V.soft || []) own.add(k.m); V.group.traverse(o => { if (!o.isInstancedMesh || own.has(o)) return; o.updateMatrixWorld(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); p.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); if (p.y > -50) s.tr.push([o, i, p.clone()]); } });
    V.group.traverse(o => { if (s.sea || !o.isMesh || o.isInstancedMesh || !o.geometry.boundingSphere && !o.geometry.computeBoundingSphere() && false) return; if (o.geometry.boundingSphere.radius < 90) return; o.geometry = o.geometry.clone(); const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).sub(s.o); const d = p.dot(s.h), l = Math.abs(p.dot(s.right)); if (d > 0 && l < width(s, d) * 1.02) P.setY(i, Math.min(P.getY(i), -8)); } P.needsUpdate = true; o.geometry.computeVertexNormals(); });
  }
  s.tr = s.tr.filter(([o, i, q]) => { if (!at(q, 0.4) && !(q.y < 4 && at(p.copy(q).setY(1), 0.4))) return true; m4.makeTranslation(0, -500, 0); o.setMatrixAt(i, m4); o.instanceMatrix.needsUpdate = true; if (Math.random() < 0.5) g.fx.chip(q.clone().add(V3(0, 2, 0)), s.h.clone().multiplyScalar(R(15, 40)).add(V3(R(-5, 5), R(3, 14), R(-5, 5))), R(0.3, 0.9), Math.random() < 0.7 ? 0x3f6f42 : 0x6b4a2f); return false; });
}

// ---------------- the comic-book frame: ink, speed lines and blur over the finished picture ----------------
let post = null, sheet = null;
function makePost(g) {
  const sz = g.renderer.getDrawingBufferSize(new THREE.Vector2()), tex = new THREE.FramebufferTexture(sz.x, sz.y);
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, fog: false, uniforms: { tex: { value: tex }, res: { value: sz }, c: { value: new THREE.Vector2(0.5, 0.5) }, ink: { value: 0 }, lines: { value: 0 }, seed: { value: 0 }, blur: { value: 0 }, calm: { value: 0 }, white: { value: 0 } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tex; uniform vec2 res, c; uniform float ink, lines, seed, blur, calm, white; ${NOISE}
      float L(vec2 p){ return dot(texture2D(tex, p).rgb, vec3(0.3, 0.59, 0.11)); }
      float rays(vec2 q, float k, float r0, float s){ float r = length(q), a = atan(q.y, q.x); vec3 d = vec3(cos(a), sin(a), 0.0); float n = nn(vec3(d.xy * k, s)) * 0.65 + nn(vec3(d.xy * k * 2.7, s + 5.0)) * 0.35; return smoothstep(0.56, 0.68, n + (r - r0) * 0.22) * smoothstep(r0 * 0.55, r0 * 1.15, r + (n - 0.5) * 0.5); }
      void main(){
        vec2 uv = gl_FragCoord.xy / res, q = (uv - c) * vec2(res.x / res.y, 1.0); vec3 col = texture2D(tex, uv).rgb;
        if (blur > 0.002) { col = vec3(0.0); float j = hh(vec3(gl_FragCoord.xy, seed)); for (int i = 0; i < 8; i++) col += texture2D(tex, c + (uv - c) * (1.0 - blur * (float(i) + j) / 8.0)).rgb; col /= 8.0; }
        if (calm > 0.0) { float g = dot(col, vec3(0.3, 0.59, 0.11)); col = mix(col, vec3(smoothstep(0.02, 0.95, g)) * vec3(0.86, 0.92, 1.08), calm * 0.8); col *= 1.0 - calm * 0.75 * smoothstep(0.35, 1.25, length(q)); }
        if (ink > 0.5) {
          vec2 e = 1.6 / vec2(res.y); float x = L(uv + vec2(e.x, 0.0)) - L(uv - vec2(e.x, 0.0)), y = L(uv + vec2(0.0, e.y)) - L(uv - vec2(0.0, e.y));
          float ed = smoothstep(0.05, 0.16, length(vec2(x, y))), l = L(uv), d = max(ed, 1.0 - smoothstep(0.2, 0.26, l)); d = max(d, 0.45 * (1.0 - smoothstep(0.42, 0.47, l))); d = max(d, rays(q, 13.0, 0.42, seed));
          col = ink < 1.5 ? mix(vec3(1.0, 0.99, 0.95), vec3(0.04, 0.03, 0.07), d) : mix(vec3(0.03, 0.02, 0.06), mix(vec3(0.62, 0.36, 0.06), vec3(0.85, 0.5, 0.08), rays(q, 13.0, 0.42, seed)), d); // kept dark: the white letters go on top
        } else { float s = rays(q, 17.0, 0.62 - 0.12 * lines, seed); col = mix(col, vec3(1.0), s * lines * 0.8); col = mix(col, vec3(1.0, 0.98, 0.93), white * smoothstep(1.3, 0.0, length(q))); }
        gl_FragColor = vec4(col, 1.0);
      }` });
  const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
  // letters.webp: 完全破壊 on the first row, ゴ ド ォ ン on the second
  if (!sheet) { sheet = new THREE.TextureLoader().load('letters.webp'); sheet.generateMipmaps = true; sheet.minFilter = THREE.LinearMipmapLinearFilter; }
  const L = []; for (let i = 0; i < 9; i++) {
    const lm = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, uniforms: { tex: { value: sheet }, cell: { value: new THREE.Vector2() }, box: { value: new THREE.Vector4() }, rot: { value: 0 }, asp: { value: 1 }, a: { value: 0 }, wipe: { value: 1 }, col: { value: new THREE.Color() }, sh: { value: new THREE.Color() } },
      vertexShader: 'uniform vec4 box; uniform float rot, asp; varying vec2 vU; void main(){ vU = uv; vec2 p = position.xy * box.zw; p = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * p; gl_Position = vec4((box.x + p.x) / asp, box.y + p.y, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tex; uniform vec2 cell; uniform float a, wipe; uniform vec3 col, sh; varying vec2 vU;
        float T(vec2 u){ if (min(u.x, u.y) < 0.0 || max(u.x, u.y) > 1.0) return 0.0; return texture2D(tex, (cell + vec2(u.x, u.y)) * vec2(0.25, 0.5)).a; }
        void main(){ float w = smoothstep(0.0, 0.12, wipe * 1.2 - (vU.x * 0.35 + (1.0 - vU.y) * 0.65)); float t = T(vU) * w, b = T(vU + vec2(-0.028, 0.032)) * w; gl_FragColor = vec4(mix(sh, col, t), max(t, b) * a); }` });
    const e = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lm); e.frustumCulled = false; e.renderOrder = 2 + i; e.visible = false; s.add(e); L.push(e);
  }
  return { s, m, tex, sz, L };
}
// ゴゴゴ trembles around the screen while the punch charges; 完全 and 破壊 are struck during the pause; ドォン flies past with the blast
function letters(g, T, c, asp, now) {
  const set = (i, ch, x, y, h, rot, a, col, sh, wipe = 1) => { const e = post.L[i], u = e.material.uniforms; e.visible = a > 0.01; if (!e.visible) return; u.cell.value.set(ch % 4, ch < 4 ? 1 : 0); u.box.value.set(x, y, h, h); u.rot.value = rot; u.asp.value = asp; u.a.value = a; u.wipe.value = wipe; u.col.value.setHex(col, THREE.LinearSRGBColorSpace); u.sh.value.setHex(sh, THREE.LinearSRGBColorSpace); };
  for (const e of post.L) e.visible = false; const W = asp;
  if (T > 3) { if (c > 0.02) for (let i = 0; i < 6; i++) { const q = clamp(c * 6.6 - i * 1.0), z = Math.floor(now * 16 + i * 3), sd = i % 2 ? 1 : -1, j = 0.012 * c; set(i, 4, sd * (W * 0.8 - (i >> 1) * 0.09 * W) + Math.sin(z * 12.9) * j, 0.62 - (i >> 1) * 0.33 + Math.sin(z * 7.7) * j, 0.36 + 0.1 * c - (i >> 1) * 0.04, sd * 0.14, q * 0.85, 0x140c20, 0xf3efe6); } return; }
  if (T < PAUSE) { // two strokes, two characters each, right column first as in Japanese
    for (let i = 0; i < 4; i++) { const t = T - (i < 2 ? 0.12 : 0.44) - (i % 2) * 0.06; if (t < 0) continue; const k = 1 + 0.7 * Math.pow(1 - clamp(t / 0.1), 2), col = i < 2 ? 1 : -1; set(i, i, col * Math.min(0.98, W * 0.5) + (col > 0 ? 0 : -0.02), i % 2 ? -0.46 : 0.46, 0.98 * k, 0.05 * (i % 2 ? -1 : 1), clamp(t / 0.03), 0xffffff, 0xd81e1a, clamp(t / 0.1)); }
    return;
  }
  const t = T - PAUSE; if (t < 1.1) [5, 6, 7].forEach((ch, i) => { const k = 0.75 + t * 0.9, h = [0.95, 0.6, 0.85][i]; set(i, ch, (-0.78 + i * 0.72) * W * 0.62 * k + 0.06 * W, 0.34 - i * 0.06 + Math.sin(Math.floor(t * 24) * 9 + i) * 0.02 * (1 - t), h * k, 0.16, clamp((1.05 - t) / 0.4), 0xffd23a, 0xc0170f); });
}
export function supremoWarm(g) { post = makePost(g); try { g.renderer.compile(post.s, g.camera); } catch (e) {} }
export function supremoRender(g) {
  const s = S && !S.own ? S : null, c = g.supC || 0, T = s ? s.rt : 9; if (T > 3 && c < 0.02) return;
  const r = g.renderer, sz = r.getDrawingBufferSize(new THREE.Vector2()); if (!post || !post.sz.equals(sz)) { if (post) post.tex.dispose(); post = makePost(g); }
  const U = post.m.uniforms, now = performance.now() / 1000; U.seed.value = Math.floor(now * 14) % 97 * 1.7; U.c.value.set(0.5, 0.5);
  U.ink.value = T < 0.12 ? 1 : T < PAUSE ? 2 : 0; if (T < PAUSE) U.seed.value = T < 0.46 ? 11.3 : 23.9; // one light and one dark frame, never a strobe
  const k = T - PAUSE; U.lines.value = c > 0.02 && T > 3 ? c * 0.38 : k > 0 ? Math.pow(clamp(1 - k / 2.1), 1.2) : 0; U.blur.value = c > 0.02 && T > 3 ? 0.03 * c * c : k > 0 ? 0.2 * Math.pow(clamp(1 - k / 1.3), 2) : 0;
  U.calm.value = T > 3 ? smooth(0.05, 1, c) : 0; U.white.value = k > 0 ? 0.95 * Math.pow(clamp(1 - k / 0.5), 2) : 0;
  letters(g, T, c, sz.x / sz.y, now); r.copyFramebufferToTexture(post.tex); r.render(post.s, g.camera);
}
addLook('supremo', supremeModel); WEAPONS.push(Supremo);
