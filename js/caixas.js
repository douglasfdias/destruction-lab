// Shipping containers: solid boxes one can climb, push, pile and walk through. Bullets punch holes in the sheet,
// blows dent it, blasts tear it open and spill what is inside. Sound ones are drawn all together; one that gets hit
// changes to a mesh of its own, whose sheets bend and whose paint (a canvas) carries the holes.
import * as THREE from '../lib/three.module.min.js';
import { MAT } from './world.js';
import { kit } from './vapor.js';
import { COLS, L20, W20, H20, NAMES, paint, join, frame, shellParts, strip, worn } from './porto.js';
const R = (a, b) => a + Math.random() * (b - a), V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0), { put, B, bake, geo } = kit;
const HX = L20 / 2, HY = H20 / 2, HZ = W20 / 2, TW = 1024, TH = 512, PALE = new Set([0xf3f1e8, 0xf2c838]), AWAY = new THREE.Matrix4().makeTranslation(0, -500, 0);
// walls of the open ones: floor, roof, sides, and the back unless it is a tunnel
const wall = (x, y, z, hx, hy, hz) => ({ c: V3(x, y, z), h: V3(hx, hy, hz) });
const WALLS = k => { const w = [wall(0, -HY + 0.1, 0, HX, 0.1, HZ), wall(0, HY - 0.05, 0, HX, 0.05, HZ), wall(0, 0, HZ - 0.06, HX, HY, 0.06), wall(0, 0, -HZ + 0.06, HX, HY, 0.06)]; if (k === 1) w.push(wall(-HX + 0.06, 0, 0, 0.06, HY, HZ)); return w; };
// the four sheets of a battered one: size, place in the canvas, and how sheet coordinates (u, v, depth) turn into the box's
const FACES = [
  { w: L20 - 0.3, h: H20 - 0.3, r: [0, 0, 512, 210], n: V3(0, 0, 1), at: (u, v, d) => [u, v, HZ - 0.03 + d] },
  { w: L20 - 0.3, h: H20 - 0.3, r: [512, 0, 512, 210], n: V3(0, 0, -1), at: (u, v, d) => [-u, v, -HZ + 0.03 - d] },
  { w: W20 - 0.28, h: H20 - 0.3, r: [0, 212, 200, 210], n: V3(-1, 0, 0), at: (u, v, d) => [-HX + 0.04 - d, v, u] },
  { w: L20 - 0.2, h: W20 - 0.18, r: [202, 212, 512, 210], n: V3(0, 1, 0), at: (u, v, d) => [u, HY - 0.03 + d, -v], roof: true },
];
const V0 = 0.02; // the sheets sit a little above the middle of the box
const spare = []; // canvases are kept from one match to the next
let atlas = null;
function logoAtlas() {
  if (atlas) return atlas; const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const x = cv.getContext('2d'); x.font = '900 104px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) { const t = NAMES[i % 6], k = Math.min(1, 480 / x.measureText(t).width); x.save(); x.translate(256 + 512 * (i > 5 ? 1 : 0), 64 + 128 * (i % 6) + 4); x.scale(k, 1); x.fillStyle = i > 5 ? '#22344a' : '#f6f4ee'; x.fillText(t, 0, 0); x.restore(); }
  atlas = new THREE.CanvasTexture(cv); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4; return atlas;
}
// indexed grid that follows the folds of the sheet
function grid(f) {
  const n = Math.round(f.w / (f.roof ? 0.6 : 0.3)), xs = []; for (let i = 0; i < n; i++) for (const [t, d] of f.roof ? [[0, 0], [0.4, 0], [0.5, 1], [0.9, 1]] : [[0, 0], [0.3, 0], [0.5, 1], [0.8, 1]]) xs.push([(i + t) / n * f.w - f.w / 2, -d * (f.roof ? 0.035 : 0.07)]); xs.push([f.w / 2, 0]); return { xs, ny: f.roof ? 10 : 12 };
}
const GR = FACES.map(grid);

export class Caixas {
  constructor(P, list) {
    this.P = P; this.g = P.g; this.all = []; this.hurt = []; this.t = 0;
    const parts = geo('cx-parts', () => shellParts(1).map(q => paint(q, 0xffffff))), G = [geo('cx0', () => join([...parts, strip(frame(0))])), geo('cx1', () => join([...parts, strip(frame(1.9))])), geo('cx2', () => join([parts[0], parts[1], parts[3], strip(frame(1.9))]))];
    this.inst = G.map((q, k) => { const l = list.filter(b => (b[5] || 0) === k).length; if (!l) return null; const m = P.inst(q, l, P.boxMat); m.count = 0; m.userData.keep = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; });
    this.frames = geo('cxf', () => [frame(0), frame(1.9), frame(1.9)].map(strip));
    // names on the sides: one draw for all of them
    const lg = new THREE.PlaneGeometry(3.7, 0.93), lm = new THREE.MeshStandardMaterial({ map: logoAtlas(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }); this.lm = lm; this.off = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 2); lg.setAttribute('aOff', this.off);
    lm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOff;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2(uv.x * 0.5, uv.y * 0.125) + aOff;'); };
    this.logos = P.inst(lg, list.length * 2, lm); this.logos.castShadow = false; this.logos.userData.keep = true; this.logos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    list.forEach((b, i) => this.make(b, i)); for (const m of this.inst) if (m) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  make([x, y, z, q, col, kind = 0, held], i) {
    const o = new THREE.Object3D(); o.position.set(x, y + HY, z); o.quaternion.setFromAxisAngle(UP, (q || 0) * Math.PI / 2); this.g.scene.add(o);
    const m = this.inst[kind], n = m.count++; m.setColorAt(n, new THREE.Color(col));
    const b = this.g.physics.addProp(o, V3(HX, HY, HZ), 1.9, { hp: 1e6, restitution: 0.08, friction: 0.75, extraSamples: [V3(0, -HY, HZ), V3(0, -HY, -HZ), V3(HX / 2, -HY, 0), V3(-HX / 2, -HY, 0), V3(0, HY, HZ), V3(0, HY, -HZ)], extra: { solid: true, prop: 'conteiner', held: !!held, cx: true, sort: kind, col, n, li: i, id: i % 4 === 3 ? -1 : (i * 5 + (col >> 4)) % 6 + (PALE.has(col) ? 6 : 0), holes: 0, torn: 0, fill: 0, walls: kind ? WALLS(kind) : null, loot: kind ? null : ['patos', 'fogos', 'madeira', 'barris', null, 'patos', 'madeira', 'fogos'][(i * 3 + 1) % 8] } });
    b.hitAt = (p, dir, type, pw) => this.hit(b, p, dir, type, pw); b.onHard = e => { if (b.hitP) this.dent(b, b.hitP, Math.min(1.3, 0.35 + e.speed * 0.07), Math.min(0.5, e.speed * 0.035)); };
    this.all.push(b); this.place(b); return b;
  }
  place(b) {
    const M = this._M || (this._M = new THREE.Matrix4()), o = this._o || (this._o = new THREE.Object3D()); M.compose(b.pos, b.quat, V3(1, 1, 1)).multiply(this._d || (this._d = new THREE.Matrix4().makeTranslation(0, -HY, 0)));
    if (!b.own && !b.dead) { this.inst[b.sort].setMatrixAt(b.n, M); this.inst[b.sort].instanceMatrix.needsUpdate = true; }
    for (let s = 0; s < 2; s++) { const k = b.li * 2 + s; if (b.own || b.id < 0 || b.dead) { this.logos.setMatrixAt(k, AWAY); } else { o.position.set(0, 0.3, (s ? -1 : 1) * (HZ - 0.015)); o.rotation.set(0, s ? Math.PI : 0, 0); o.updateMatrix(); this.logos.setMatrixAt(k, M.compose(b.pos, b.quat, V3(1, 1, 1)).multiply(o.matrix)); this.off.setXY(k, b.id > 5 ? 0.5 : 0, 1 - (b.id % 6 + 1) * 0.125); this.off.needsUpdate = true; } } this.logos.instanceMatrix.needsUpdate = true;
  }
  // ---------- damage ----------
  open(b) { // give it a mesh of its own
    if (b.own) return b.own; if (this.hurt.length >= 16) return null;
    let cv = spare.pop(); if (!cv) { cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; } const c = cv.getContext('2d', { willReadFrequently: false }); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fff'; c.fillRect(0, 0, TW, TH);
    if (b.id >= 0) for (const f of [0, 1]) { const [x, y, w, h] = FACES[f].r, u = b.id > 5 ? 512 : 0, v = b.id % 6 * 128; c.drawImage(logoAtlas().image, u, v, 512, 128, x + w / 2 - w * 1.85 / FACES[f].w, y + h * 0.18, w * 3.7 / FACES[f].w, h * 0.93 / FACES[f].h); } // tinted by the paint: a pale name on a dark box reads as bare metal
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${R(150, 185)},${R(95, 120)},75,${R(0.08, 0.3)})`; c.fillRect(R(0, 1024), R(0, 420), R(1, 3), R(8, 60)); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const k = new THREE.Color(b.col), sheets = FACES.map((f, i) => i === 2 && b.sort === 2 ? null : i).filter(i => i !== null), P = [], U = [], K = [], I = [], S = [];
    for (const fi of sheets) { const f = FACES[fi], { xs, ny } = GR[fi], b0 = P.length / 3; S[fi] = b0; for (let j = 0; j <= ny; j++) for (const [x, d] of xs) { const v = j / ny * f.h - f.h / 2; P.push(...f.at(x, v + (f.roof ? 0 : V0), d)); U.push((f.r[0] + 2 + (x / f.w + 0.5) * (f.r[2] - 4)) / TW, 1 - (f.r[1] + 2 + (0.5 - v / f.h) * (f.r[3] - 4)) / TH); K.push(k.r, k.g, k.b); } const m = xs.length; for (let j = 0; j < ny; j++) for (let i = 0; i < m - 1; i++) { const a = b0 + i + j * m; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } }
    const fr = this.frames[b.sort], n0 = P.length / 3, fp = fr.attributes.position.array, fc = fr.attributes.color.array; for (let i = 0; i < fp.length; i += 3) { P.push(fp[i], fp[i + 1] - HY, fp[i + 2]); U.push(0.9, 0.03); K.push(fc[i] * k.r, fc[i + 1] * k.g, fc[i + 2] * k.b); I.push(n0 + i / 3); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); q.setIndex(I); q.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, alphaTest: 0.5 }), m = new THREE.Mesh(q, mat); m.userData.keep = true; m.castShadow = this.g.q.shadows; m.receiveShadow = true;
    m.position.copy(b.pos); m.quaternion.copy(b.quat); this.g.scene.remove(b.mesh); b.mesh = m; this.g.scene.add(m); b.own = { cv, c, tex, m, S, dirty: true, bent: false }; this.inst[b.sort].setMatrixAt(b.n, AWAY); this.inst[b.sort].instanceMatrix.needsUpdate = true; this.place(b); this.hurt.push(b); return b.own;
  }
  // which sheet a point is on, and where
  face(b, p) {
    const l = p.clone().sub(b.pos).applyQuaternion(this._q ? this._q.copy(b.quat).invert() : (this._q = b.quat.clone().invert())), dx = HX - Math.abs(l.x), dy = HY - Math.abs(l.y), dz = HZ - Math.abs(l.z);
    let f = l.z > 0 ? 0 : 1; if (dy < dz && dy < dx && l.y > 0) f = 3; else if (dx < dz && l.x < 0 && b.sort !== 2) f = 2;
    const F = FACES[f]; return { f, u: f === 0 ? l.x : f === 1 ? -l.x : f === 2 ? l.z : l.x, v: f === 3 ? -l.z : l.y - V0, F };
  }
  dent(b, p, r, d) {
    const o = this.open(b); if (!o) return; const { f, u, v, F } = this.face(b, p), { xs, ny } = GR[f], pos = o.m.geometry.attributes.position, m = xs.length, b0 = o.S[f]; if (b0 === undefined) return;
    for (let j = 1; j < ny; j++) for (let i = 1; i < m - 1; i++) { const x = xs[i][0], y = j / ny * F.h - F.h / 2, e = Math.hypot(x - u, y - v) / r; if (e >= 1) continue; const edge = Math.min(1, Math.min(F.w / 2 - Math.abs(x), F.h / 2 - Math.abs(y)) / 0.3), a = Math.atan2(y - v, x - u), k = d * (1 - e * e) ** 2 * (1 + 0.16 * Math.sin(a * 4 + e * 9 + u * 7)) * edge, c = b0 + i + j * m;
      const ax = f < 2 ? 'Z' : f === 2 ? 'X' : 'Y', sg = f === 0 || f === 3 ? -1 : 1, lim = f === 3 ? 0.9 : f === 2 ? 1.3 : 0.95, rest = f === 0 ? HZ : f === 1 ? -HZ : f === 2 ? -HX : HY, w = pos['get' + ax](c) + sg * k; pos['set' + ax](c, Math.abs(w - rest) > lim ? rest + sg * lim : w); }
    const [X, Y, Wd, Hd] = F.r, c = o.c, cx = X + (u / F.w + 0.5) * Wd, cy = Y + (0.5 - v / F.h) * Hd, rr = r / F.w * Wd; c.save(); c.beginPath(); c.rect(X, Y, Wd, Hd); c.clip(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.5; for (let i = 0; i < 4 + r * 9; i++) { c.strokeStyle = i % 3 ? '#6e6a66' : '#e8e8ea'; c.lineWidth = R(0.6, 2); const a = R(0, 6.28), q = rr * R(0.1, 0.7), h = R(4, 16); c.beginPath(); c.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); c.lineTo(cx + Math.cos(a) * q + h * R(-1, 1), cy + Math.sin(a) * q + h * R(-0.5, 0.5)); c.stroke(); } c.restore(); o.bent = o.dirty = true;
  }
  hole(b, p, r) {
    const o = this.open(b); if (!o) return; const { f, u, v, F } = this.face(b, p); if (o.S[f] === undefined) return; const [X, Y, Wd, Hd] = F.r, c = o.c, cx = X + (u / F.w + 0.5) * Wd, cy = Y + (0.5 - v / F.h) * Hd, rr = Math.max(2.2, r / F.w * Wd), n = r > 0.15 ? 22 : 9;
    const star = (k, j) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = rr * k * (1 + (i % 2 ? j : -j) * R(0.5, 1)); c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } c.closePath(); };
    c.save(); c.beginPath(); c.rect(X, Y, Wd, Hd); c.clip(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = r > 0.15 ? 'rgba(40,34,30,.55)' : 'rgba(30,28,28,.7)'; star(r > 0.15 ? 1.45 : 1.75, 0.2); c.fill(); c.fillStyle = '#d9dbe0'; star(r > 0.15 ? 1.12 : 1.35, 0.22); c.fill(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; star(1, 0.2); c.fill(); c.restore(); o.dirty = true;
  }
  hit(b, p, dir, type, pw) {
    const g = this.g; if (b.dead || type === 'rocket' || type === 'nuke') return;
    const heavy = { cannonball: [1.1, 0.5, 0.26], wreck: [1.5, 0.7, 0.42], anvil: [1.2, 0.6, 0], meteor: [1.8, 0.8, 0.7], duck: [1.8, 0.5, 0], rock: [0.45, 0.09, 0], ball: [0.25, 0.06, 0], grenade: [0.25, 0.03, 0], gbu: [0.6, 0.2, 0.3] }[type];
    if (heavy) { this.dent(b, p, heavy[0], heavy[1]); if (heavy[2]) { this.hole(b, p, heavy[2]); b.holes += 4; b.torn += heavy[2]; } if (heavy[0] > 1) this.clang(p, 1); }
    else if (['pellet', 'smg', 'ar', 'mini', 'tiro', 'sniper', undefined].includes(type)) { const big = type === 'sniper'; this.hole(b, p, big ? 0.075 : type === 'pellet' ? 0.028 : R(0.035, 0.055)); if (big || Math.random() < 0.35) this.dent(b, p, big ? 0.5 : 0.28, big ? 0.12 : 0.035); b.holes += big ? 2 : type === 'pellet' ? 0.4 : 1; if (big) { const q = p.clone().addScaledVector(dir, this.through(b, p, dir)); this.hole(b, q, 0.11); } b.shot = (b.shot || 0) + 1; if (b.shot > 70 && b.shot % 40 === 0) { this.hole(b, p, 0.3); b.torn += 0.3; } if (b.loot === 'fogos' && b.shot > 14) this.spill(b, dir.clone().negate()); }
    if (b.held && !b.car) { b.pull = (b.pull || 0) + (heavy ? 60 : 1); if (b.pull > 40) this.P.unhook(b); }
  }
  through(b, p, dir) { const q = b.quat.clone().invert(), l = p.clone().sub(b.pos).applyQuaternion(q), d = dir.clone().applyQuaternion(q); let t = 9; for (const [a, h] of [['x', HX], ['y', HY], ['z', HZ]]) if (Math.abs(d[a]) > 1e-4) t = Math.min(t, Math.max((h - l[a]) / d[a], (-h - l[a]) / d[a])); return Math.max(0, t - 0.03); }
  clang(p, v = 0.8) { const g = this.g; if (g.sndBudget < 7) { g.sndBudget++; g.audio.play('metalfall', { pos: p, vol: v, rate: R(0.45, 0.6), reverb: 0.4 }); } }
  // a blast at pos: the side that faces it caves in; close by, it is torn open
  blast(pos, r) {
    for (const b of this.all) {
      if (b.dead) continue; const q = b.quat.clone().invert(), l = pos.clone().sub(b.pos).applyQuaternion(q), near = V3(Math.max(-HX, Math.min(HX, l.x)), Math.max(-HY, Math.min(HY, l.y)), Math.max(-HZ, Math.min(HZ, l.z))), d = near.distanceTo(l); if (d > r * 1.1) continue; const f = 1 - d / (r * 1.1), p = near.applyQuaternion(b.quat).add(b.pos); if (r > 6.5 && f > 0.4) { this.shatter(b, b.pos.clone().sub(pos).normalize().multiplyScalar(14 * f).add(V3(0, 6, 0))); continue; }
      this.dent(b, p, 0.9 + 1.5 * f, 0.25 + 0.75 * f); if (f > 0.35) { this.dent(b, p.clone().add(V3(R(-1, 1), R(-0.5, 0.5), R(-1, 1))), 0.8 + f, 0.35 * f); }
      if (f > 0.5) { const n = 1 + Math.round(f * 2); for (let i = 0; i < n; i++) this.hole(b, i ? p.clone().add(V3(R(-0.8, 0.8), R(-0.5, 0.5), R(-0.8, 0.8))) : p, i ? R(0.15, 0.4) : 0.35 + 0.5 * f); b.torn += f; b.holes += 6; this.clang(p); if (b.loot) this.spill(b, pos.clone().sub(b.pos).normalize()); }
      else b.holes += f * 2; if (b.held && !b.car && f > 0.3) this.P.unhook(b); if (b.held && b.car) this.P.letGo(b);
    }
  }
  push(pos, r, vel) { for (const b of this.all) if (!b.dead && b.pos.distanceTo(pos) < r + 2.4) { const p = b.pos.clone().addScaledVector(vel.clone().normalize(), -1.2); this.dent(b, p, 2, 0.7); this.clang(b.pos); if (b.held) { if (b.car) this.P.letGo(b); else this.P.unhook(b); } } }
  // the box comes apart into its walls
  shatter(b, v) {
    if (b.dead) return; const g = this.g; if (b.held) { if (b.car) this.P.letGo(b); else this.P.unhook(b); } if (b.loot && Math.random() < 0.6) this.spill(b, V3(0, 1, 0));
    if (b.own) { const o = b.own; o.m.removeFromParent(); o.m.geometry.dispose(); o.m.material.dispose(); o.tex.dispose(); if (spare.length < 16) spare.push(o.cv); b.own = null; this.hurt.splice(this.hurt.indexOf(b), 1); } else { this.inst[b.sort].setMatrixAt(b.n, AWAY); this.inst[b.sort].instanceMatrix.needsUpdate = true; } g.physics.removeBody(b); this.place(b); this.clang(b.pos, 1);
    for (const [x, y, z, a, h, c] of [[-1.5, 0, HZ, 5, 4, 0.2], [1.5, 0, HZ, 5, 4, 0.2], [-1.5, 0, -HZ, 5, 4, 0.2], [1.5, 0, -HZ, 5, 4, 0.2], [-1.5, HY, 0, 5, 0.2, 4], [1.5, HY, 0, 5, 0.2, 4], [HX, 0, 0, 0.2, 4, 4]]) g.physics.spawnDebris(MAT.METAL, V3(x, y, z).applyQuaternion(b.quat).add(b.pos), V3(x, y + 1, z).applyQuaternion(b.quat).multiplyScalar(R(1.5, 3)).add(v || V3(0, 2, 0)), V3(a, h, c), b.col, {});
    if (!b.paid) { b.paid = true; g.addMoney(15000, b.pos); } this.P.g.physics.wakeNear(b.pos, 5);
  }
  // what was inside
  spill(b, out) {
    const g = this.g, loot = b.loot; b.loot = null; if (!loot) return; const at = b.pos.clone().addScaledVector(out, 1.6); at.y = Math.max(at.y, b.pos.y);
    if (loot === 'madeira') for (let i = 0; i < 9; i++) g.physics.spawnDebris(MAT.WOOD, at.clone().add(V3(R(-1, 1), R(-0.5, 0.8), R(-1, 1))), out.clone().multiplyScalar(R(2, 6)).add(V3(R(-2, 2), R(2, 5), R(-2, 2))), R(0.7, 1.1), [0xc9a06a, 0xb98a55, 0xa87642][i % 3], {});
    if (loot === 'barris') for (let i = 0; i < 2; i++) { g.addBarrel(at.x, at.z); const p = g.physics.props[g.physics.props.length - 1]; p.pos.set(at.x + R(-0.6, 0.6), at.y + i * 1.1, at.z + R(-0.6, 0.6)); p.sleeping = false; p.float = 1.6; p.vel.copy(out).multiplyScalar(R(2, 4)).add(V3(0, 3, 0)); }
    if (loot === 'patos') { const q = geo('pato-b', () => { const d = new THREE.Group(); put(d, new THREE.SphereGeometry(0.2, 12, 9), 0xffd21f, 0, 0, 0).scale.set(1.2, 0.85, 1); put(d, new THREE.SphereGeometry(0.13, 10, 8), 0xffd21f, 0.15, 0.24, 0); const k = put(d, new THREE.ConeGeometry(0.06, 0.12, 6), 0xff7a1f, 0.31, 0.22, 0); k.rotation.z = -Math.PI / 2; for (const s of [-1, 1]) put(d, new THREE.SphereGeometry(0.025, 6, 5), 0x14181d, 0.25, 0.29, s * 0.07); return bake(d); });
      for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(q, this.P.mat); m.castShadow = true; m.position.copy(at).add(V3(R(-1, 1), R(0, 1), R(-1, 1))); g.scene.add(m); const p = g.physics.addProp(m, V3(0.22, 0.18, 0.18), 0.12, { restitution: 0.55, friction: 0.5, extra: { prop: 'pato', float: 2.6 } }); p.sleeping = false; p.vel.copy(out).multiplyScalar(R(2, 7)).add(V3(R(-3, 3), R(3, 7), R(-3, 3))); p.ang.set(R(-8, 8), R(-8, 8), R(-8, 8)); } g.toast('PATOS DE BORRACHA!'); }
    if (loot === 'fogos') { g.toast('FOGOS DE ARTIFÍCIO!'); for (let i = 0; i < 12; i++) g.later(0.1 + i * 0.2 + R(0, 0.12), () => { const s = at.clone(), top = s.clone().add(V3(R(-9, 9), R(11, 19), R(-9, 9))), T = 0.55, c = [0xff4a3a, 0xffd23a, 0x5ad1ff, 0x7dff6a, 0xff7ae0][i % 5]; g.audio.play('flyby', { pos: s, vol: 0.12, rate: 3 }); for (let k = 0; k < 9; k++) g.later(k / 9 * T, () => g.fx.spark(s.clone().lerp(top, k / 9), V3(R(-1, 1), R(-2, 1), R(-1, 1)), { size: 0.16, life: 0.5, g: -4 })); g.later(T, () => { const C = new THREE.Color(c); g.fx.flashSprite(top, 9, [C.r, C.g, C.b], 0.16); for (let k = 0; k < 44; k++) g.fx.chip(top, V3(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(R(5, 11)), R(0.09, 0.17), c, { life: 1.5 }); g.audio.play('bigimpact', { pos: top, vol: 0.45, rate: R(1.4, 1.8) }); }); }); }
  }
  update(dt) {
    for (const b of this.all) if (!b.dead && (b.torn > 2.3 || b.shot > 320)) this.shatter(b);
    for (const b of this.all) { if (b.dead) { if (!b.gone) { b.gone = true; if (!b.own) { this.inst[b.sort].setMatrixAt(b.n, AWAY); this.inst[b.sort].instanceMatrix.needsUpdate = true; } this.place(b); } continue; } if (!b.sleeping || b.moved) { b.moved = !b.sleeping; if (!b.own) this.place(b); } }
    this.t -= dt; if (this.t > 0) return; this.t = 0.05; let n = 0; for (const b of this.hurt) { const o = b.own; if (!o || !o.dirty || n > 1) continue; n++; o.dirty = false; o.tex.needsUpdate = true; if (o.bent) { o.bent = false; o.m.geometry.attributes.position.needsUpdate = true; o.m.geometry.computeVertexNormals(); } }
  }
  dispose() { for (const b of this.hurt) if (b.own) { b.own.m.geometry.dispose(); b.own.m.material.dispose(); b.own.tex.dispose(); if (spare.length < 16) spare.push(b.own.cv); } this.logos.geometry.dispose(); this.lm.dispose(); this.hurt.length = 0; }
}
