// Laboratório scene "Mundo a Vapor": the locomotive hanging out of the station's window, the giant wheel next door,
// and the ornaments (arched windows, signs, clock) that hang on wall blocks and fall with them.
// Loco and wheel are single 3D models moved by their own little scripts (held bodies: the physics leaves them alone).
import * as THREE from '../lib/three.module.min.js';
import { VOX, MAT, cellCenter, worldToCell } from './world.js';

const R = (a, b) => a + Math.random() * (b - a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const CX = -7;                                   // centre of the station's gabled body
const ARCH = V3(CX, 7.2, -7.25);                 // the big window the locomotive comes out of
const HUB = V3(16, 11, -13), RIM = 9.2, ROLL_R = 9.35, NCAB = 24, CAB_R = RIM + 0.8;
const WINDOWS_X = [-19, -16.5, -14, -1.5, 1, 3.5];

const COL = { blk: 0x343942, dk: 0x2c3037, red: 0xc4242c, brass: 0xc49a4a, steel: 0xc9ced6, wht: 0xf3f4f6, bei: 0xa8826a, cream: 0xeadfc8, grn: 0x17694a, leaf: 0x3f7a34, leaf2: 0x2f5f2c, wood: 0x6b4a2f, rail: 0xb39a6a, glass: 0x33506a, stone: 0x9a928b, base: 0xb9b5ad };
const TRIM = 0xa8826a, STONE = 0xc6c7ca;

// ---------- model kit: simple solids, baked into one vertex-coloured mesh ----------
const mats = {};
const cm = c => mats[c] || (mats[c] = new THREE.MeshBasicMaterial({ color: c }));
const put = (p, geo, c, x, y, z) => { const o = new THREE.Mesh(geo, cm(c)); o.position.set(x, y, z); p.add(o); return o; };
const B = (p, w, h, d, c, x, y, z) => put(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
const C = (p, a, b, h, c, x, y, z, ax = 'y', n = 18) => { const o = put(p, new THREE.CylinderGeometry(a, b, h, n), c, x, y, z); if (ax === 'x') o.rotation.z = -Math.PI / 2; if (ax === 'z') o.rotation.x = Math.PI / 2; return o; };
const bar = (p, a, b, r, c, n = 6) => { const d = b.clone().sub(a), o = put(p, new THREE.CylinderGeometry(r, r, d.length(), n), c, 0, 0, 0); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); return o; };
const ring = (p, r, t, c, x, y, z, n = 24, arc = Math.PI * 2) => put(p, new THREE.TorusGeometry(r, t, 6, n, arc), c, x, y, z);

function bake(group) {
  group.updateMatrixWorld(true);
  const parts = [];
  let n = 0;
  group.traverse(o => { if (o.isMesh) { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld); parts.push([g, o.material.color]); n += g.attributes.position.count; o.geometry.dispose(); } });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let k = 0;
  for (const [g, c] of parts) {
    pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3);
    for (let i = 0; i < g.attributes.position.count; i++) { col[(k + i) * 3] = c.r; col[(k + i) * 3 + 1] = c.g; col[(k + i) * 3 + 2] = c.b; }
    k += g.attributes.position.count; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

function locoGeo() {
  const g = new THREE.Group();
  C(g, 1.02, 1.02, 5.6, COL.blk, 0.6, 0, 0, 'x', 24); C(g, 1.1, 1.1, 1.5, COL.blk, 3.9, 0, 0, 'x', 24);
  for (const x of [-1.6, -0.4, 0.8, 2, 3.15, 4.6]) C(g, 1.12, 1.12, 0.09, COL.dk, x, 0, 0, 'x', 24);
  C(g, 0.98, 0.98, 0.1, COL.red, 4.7, 0, 0, 'x', 24); C(g, 0.6, 0.6, 0.12, COL.cream, 4.77, 0, 0, 'x'); C(g, 0.42, 0.42, 0.14, COL.red, 4.8, 0, 0, 'x');
  C(g, 0.34, 0.4, 1.3, COL.blk, 3.9, 1.55, 0); C(g, 0.52, 0.36, 0.35, COL.blk, 3.9, 2.3, 0); C(g, 0.54, 0.54, 0.1, COL.dk, 3.9, 2.5, 0);
  for (const [x, q] of [[1.9, 0.5], [-0.5, 0.55]]) {
    C(g, q, q * 1.12, 0.7, COL.blk, x, 1.2, 0);
    put(g, new THREE.SphereGeometry(q, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), COL.blk, x, 1.55, 0).scale.y = 0.7;
    C(g, q * 1.06, q * 1.06, 0.07, COL.brass, x, 1.5, 0);
  }
  C(g, 0.12, 0.28, 0.36, COL.brass, 2.95, 1.5, 0, 'y', 12);
  for (const z of [-0.32, 0.32]) B(g, 0.07, 0.7, 0.07, COL.dk, 2.95, 1.35, z);
  B(g, 0.07, 0.07, 0.7, COL.dk, 2.95, 1.72, 0);
  C(g, 0.36, 0.36, 0.6, COL.blk, 4.95, 1.25, 0, 'x'); C(g, 0.33, 0.33, 0.04, COL.cream, 5.27, 1.25, 0, 'x'); B(g, 0.7, 0.08, 0.8, COL.dk, 4.85, 0.86, 0);
  // cab
  for (const z of [-1.22, 1.22]) {
    B(g, 2.1, 0.95, 0.1, COL.blk, -3.2, -0.25, z); B(g, 2.1, 0.3, 0.1, COL.blk, -3.2, 1.55, z);
    for (const x of [-4.2, -3.2, -2.2]) B(g, 0.16, 1.3, 0.1, COL.blk, x, 0.85, z);
    for (const x of [-3.7, -2.7]) { B(g, 0.86, 0.05, 0.13, COL.red, x, 0.25, z); B(g, 0.86, 0.05, 0.13, COL.red, x, 1.38, z); }
  }
  B(g, 0.1, 2.4, 2.4, COL.blk, -2.15, 0.5, 0);
  for (const z of [-0.75, 0.75]) C(g, 0.27, 0.27, 0.08, COL.cream, -2.07, 1.2, z, 'x');
  const rs = new THREE.Shape(); rs.absarc(0, 0, 1.95, 0.72, Math.PI - 0.72); rs.absarc(0, 0, 1.8, Math.PI - 0.72, 0.72, true);
  put(g, new THREE.ExtrudeGeometry(rs, { depth: 2.7, bevelEnabled: false, curveSegments: 10 }), COL.blk, -4.55, 0.35, 0).rotation.y = Math.PI / 2;
  // running boards & handrails
  for (const z of [-1.3, 1.3]) {
    B(g, 6.6, 0.1, 0.65, COL.dk, 1.4, -0.35, z); B(g, 6.6, 0.12, 0.05, COL.cream, 1.4, -0.35, z + Math.sign(z) * 0.34);
    bar(g, V3(-2, 0.55, z * 0.86), V3(4.5, 0.55, z * 0.86), 0.05, COL.red);
    for (const x of [-1, 0.6, 2.2, 3.8]) bar(g, V3(x, 0.55, z * 0.86), V3(x, 0.45, z * 0.7), 0.035, COL.brass, 5);
  }
  B(g, 8.6, 0.45, 1.5, COL.dk, 0.2, -1.15, 0);
  // drivers with spokes, rods, cylinders, buffers
  for (const z of [-1.02, 1.02]) for (const x of [-2.1, -0.3, 1.5]) {
    ring(g, 0.8, 0.1, COL.blk, x, -1.45, z); ring(g, 0.69, 0.06, COL.red, x, -1.45, z);
    for (let a = 0; a < 5; a++) { const n = a * Math.PI / 5, c = Math.cos(n) * 0.7, s = Math.sin(n) * 0.7; bar(g, V3(x - c, -1.45 - s, z), V3(x + c, -1.45 + s, z), 0.045, COL.red, 5); }
    C(g, 0.2, 0.2, 0.24, COL.red, x, -1.45, z, 'z', 10);
  }
  for (const z of [-1.3, 1.3]) {
    B(g, 3.8, 0.18, 0.1, COL.red, 0, -1.7, z); B(g, 2.7, 0.14, 0.09, COL.steel, 2.9, -1.5, z * 1.06).rotation.z = 0.12;
    C(g, 0.45, 0.45, 1.2, COL.blk, 3.9, -1.2, z, 'x', 14); C(g, 0.47, 0.47, 0.08, COL.red, 4.52, -1.2, z, 'x', 14);
    C(g, 0.42, 0.42, 0.16, COL.blk, 3.2, -1.85, z * 0.75, 'z', 14); C(g, 0.3, 0.3, 0.18, COL.red, 3.2, -1.85, z * 0.75, 'z', 14);
  }
  B(g, 0.3, 0.55, 2.7, COL.red, 4.85, -1.2, 0);
  for (const z of [-0.85, 0.85]) { C(g, 0.12, 0.12, 0.5, COL.dk, 5.1, -1.2, z, 'x', 8); C(g, 0.26, 0.26, 0.08, COL.steel, 5.35, -1.2, z, 'x', 12); }
  g.scale.setScalar(1.13);
  return bake(g);
}

function wheelGeo() {
  const g = new THREE.Group();
  for (const z of [-0.75, 0.75]) { ring(g, RIM, 0.13, COL.wht, 0, 0, z, 72); ring(g, RIM - 0.7, 0.07, COL.wht, 0, 0, z, 72); }
  for (let i = 0; i < NCAB; i++) {
    const a = i / NCAB * Math.PI * 2, b = (i + 1) / NCAB * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = RIM - 0.7;
    for (const z of [-0.75, 0.75]) { bar(g, V3(c * 0.7, s * 0.7, z * 0.8), V3(c * RIM, s * RIM, z), 0.035, COL.wht, 4); bar(g, V3(c * RIM, s * RIM, z), V3(Math.cos(b) * q, Math.sin(b) * q, z), 0.05, COL.wht, 4); }
    bar(g, V3(c * RIM, s * RIM, -0.75), V3(c * RIM, s * RIM, 0.75), 0.07, COL.wht, 5);
  }
  C(g, 0.85, 0.85, 2.1, COL.wht, 0, 0, 0, 'z'); C(g, 0.5, 0.5, 2.3, COL.red, 0, 0, 0, 'z');
  return bake(g);
}

// arched stone surround with muntins; kind 'up' adds sill, balcony rail and red awning, 'door' has no muntins
function windowGeo(w, h, kind) {
  const g = new THREE.Group(), r = w / 2 - 0.12;
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h); s.lineTo(0, h); s.lineTo(0, 0);
  const a = new THREE.Path(); a.moveTo(0.12, 0.06); a.lineTo(0.12, h - w / 2); a.absarc(w / 2, h - w / 2, r, Math.PI, 0, true); a.lineTo(w - 0.12, 0.06); a.closePath(); s.holes.push(a);
  put(g, new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 10 }), COL.stone, 0, 0, 0);
  ring(g, r + 0.05, 0.07, COL.bei, w / 2, h - w / 2, 0.14, 14, Math.PI);
  if (kind !== 'door') {
    for (const q of [0.33, 0.67]) B(g, 0.05, h - 0.35, 0.05, COL.cream, w * q, h / 2 - 0.15, 0.05);
    for (const y of [h * 0.25, h * 0.5, h - w / 2]) B(g, w - 0.24, 0.06, 0.05, COL.cream, w / 2, y, 0.05);
  }
  if (kind === 'up') {
    B(g, w + 0.2, 0.06, 0.8, COL.red, w / 2, h - 0.5, 0.45).rotation.x = 0.5; B(g, w + 0.2, 0.2, 0.03, COL.red, w / 2, h - 0.77, 0.81);
    for (let q = 0; q <= 6; q++) B(g, 0.035, 0.8, 0.035, COL.rail, q * w / 6, 0.4, 0.5);
    B(g, w + 0.1, 0.05, 0.05, COL.rail, w / 2, 0.82, 0.5); B(g, w + 0.2, 0.12, 0.6, COL.bei, w / 2, -0.05, 0.3);
  }
  return bake(g);
}

function signTexture(txt, w, h, color, bg) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w);
  const g = cv.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height); }
  g.font = '700 90px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const k = Math.min(480 / g.measureText(txt).width, cv.height / 105);
  g.translate(256, cv.height / 2); g.scale(k, k);
  if (!bg) { g.fillStyle = '#5a4636'; g.fillText(txt, 4, 5); }
  g.fillStyle = color; g.fillText(txt, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------- blocks ----------
export function buildVapor(world) {
  const box = (x0, y0, z0, x1, y1, z1, m, col, house = true) =>
    world.box(world.ci(x0), Math.round(y0 / VOX), world.ck(z0), world.ci(x1) - 1, Math.round(y1 / VOX) - 1, world.ck(z1) - 1, m, col, house);
  const clear = (...a) => box(...a, MAT.EMPTY);
  const ZB = -17, slab = 0xc9c6bf;
  // two wings, two floors each
  for (const [a, b, s] of [[-20, CX - 4.5, -1], [CX + 4.5, 6, 1]]) {
    box(a, 0, ZB, b, 9, -8, MAT.BRICK, STONE);
    clear(s < 0 ? a + 0.5 : a, 0, ZB + 0.5, s < 0 ? b : b - 0.5, 8.5, -8.5);
    box(a, 0, ZB, b, 0.5, ZB + 0.5, MAT.FOUND, null, false); box(a, 0, -8.5, b, 0.5, -8, MAT.FOUND, null, false);
    const e = s < 0 ? a : b - 0.5; box(e, 0, ZB, e + 0.5, 0.5, -8, MAT.FOUND, null, false);
    box(a, 4.5, ZB, b, 5, -8, MAT.CONCRETE, slab); box(a, 8.5, ZB, b, 9, -8.5, MAT.CONCRETE, 0x7c7f86);
    box(a, 9, -8.5, b, 9.5, -7.5, MAT.CONCRETE, TRIM); box(a, 9, ZB, b, 9.5, ZB + 0.5, MAT.CONCRETE, TRIM);
    box(a, 4.5, -8, b, 5, -7.5, MAT.CONCRETE, TRIM);
    for (const x of s < 0 ? [-16.5, -13] : [0, 3]) box(x, 0, -12.5, x + 0.5, 8.5, -12, MAT.CONCRETE);
  }
  // gabled centre
  box(CX - 4.5, 0, ZB, CX + 4.5, 10, -7, MAT.BRICK, STONE); clear(CX - 4, 0, ZB + 0.5, CX + 4, 10, -7.5);
  for (const z of [ZB, -7.5]) box(CX - 4.5, 0, z, CX + 4.5, 0.5, z + 0.5, MAT.FOUND, null, false);
  box(CX - 4.5, 4.5, ZB, CX + 4.5, 5, -7, MAT.CONCRETE, slab);
  box(CX - 4, 8.5, -7.5, CX + 4, 10, -7, MAT.CONCRETE, STONE);           // lintel over the big window
  for (let s = 0; s < 6; s++) {
    const y = 10 + s * 0.5, w = 5 - s;
    for (const z of [ZB, -7.5]) if (w > 1) box(CX - w + 1, y, z, CX + w - 1, y + 0.5, z + 0.5, MAT.BRICK, STONE);
    for (const q of [-1, 1]) {
      const a = q < 0 ? CX - w - 0.5 : CX + Math.max(0, w - 1), b = q < 0 ? CX - Math.max(0, w - 1) : CX + w + 0.5;
      box(a, y, ZB, b, y + 0.5, -7, MAT.TILE, 0x59606c); box(a, y, -7, b, y + 0.5, -6.5, MAT.CONCRETE, TRIM);
    }
  }
  box(CX - 5, 9.5, -7, CX + 5, 10, -6.5, MAT.CONCRETE, TRIM);
  for (const x of [CX - 4.5, CX + 4]) box(x, 0, -7, x + 0.5, 9.5, -6.5, MAT.CONCRETE, TRIM);
  // big arched window
  for (let x = -3; x < 3; x += 0.5) for (let y = 5; y < 9.5; y += 0.5) if (y + 0.25 < 6.5 || Math.hypot(x + 0.25, y - 6.25) < 3.05) clear(CX + x, y, -7.5, CX + x + 0.5, y + 0.5, -7);
  // doorways between the bodies, on both floors
  for (const x of [CX - 4.5, CX + 4]) for (const y of [0, 5]) clear(x, y, -14, x + 0.5, y + 2.5, -12.5);
  // windows and the front door
  for (const x of WINDOWS_X) {
    if (x === -14) clear(x, 0, -8.5, x + 1.5, 3.5, -8); else box(x, 1, -8.5, x + 1.5, 4, -8, MAT.GLASS);
    box(x, 5.5, -8.5, x + 1.5, 8.5, -8, MAT.GLASS);
  }
  for (const x of [CX - 3.5, CX + 2]) box(x, 0.5, -7.5, x + 1.5, 4, -7, MAT.GLASS);
  for (const x of [-18, -15, 0, 3]) box(x, 1.5, ZB, x + 1.5, 3.5, ZB + 0.5, MAT.GLASS);
  // stairs along the back wall of the left wing
  for (let s = 0; s < 10; s++) {
    const x = -19 + s * 0.5;
    if (s >= 4) clear(x, 4.5, -16.5, x + 0.5, 5, -15);
    if (s) box(x, 0, -16.5, x + 0.5, s * 0.5, -15, MAT.CONCRETE, 0xb9b5ad);
    box(x, s * 0.5, -16.5, x + 0.5, s * 0.5 + 0.5, -15, MAT.WOOD, 0xa77a48);
    if (s >= 3 && s < 9) box(x, 5, -15, x + 0.5, s % 2 ? 6 : 5.5, -14.5, MAT.METAL, 0x3c4450);
  }
  // exhibits: little steam machines on wooden bases
  for (const [x, y, z] of [[CX - 2, 0, -12], [CX + 1, 0, -15], [1, 0, -15.5], [-1.5, 5, -15], [2.5, 5, -11], [-18, 5, -11]]) {
    box(x, y, z, x + 2, y + 0.5, z + 1, MAT.WOOD, 0x8a5a32); box(x, y + 0.5, z, x + 1.5, y + 1, z + 1, MAT.METAL, 0x9a3b30); box(x + 0.5, y + 1, z, x + 1, y + 2, z + 0.5, MAT.METAL, 0x3c4450);
  }
  // entrance gate on the street side, in line with the front door
  for (const x of [-16.5, -11]) {
    box(x, 0, 2.5, x + 1, 0.5, 3.5, MAT.FOUND, null, false); box(x, 0.5, 2.5, x + 1, 4, 3.5, MAT.BRICK, STONE, false);
    box(x, 4, 2.5, x + 1, 4.5, 3.5, MAT.CONCRETE, TRIM, false);
  }
  box(-16.5, 4.5, 2.5, -10, 5, 3.5, MAT.CONCRETE, TRIM, false); box(-15, 5, 2.5, -11.5, 5.5, 3.5, MAT.CONCRETE, TRIM, false);
  for (const x of [-16.5, -10.5]) box(x, 5, 3, x + 0.5, 5.5, 3.5, MAT.GLASS, 0xfff3cf, false);
  for (const [a, b] of [[-20, -16.5], [-10, -8]]) { box(a, 0, 3, b, 1, 3.5, MAT.BRICK, STONE, false); box(a, 1, 3, b, 1.5, 3.5, MAT.CONCRETE, TRIM, false); }
  // gate pillars with glass lamps, ticket booth, feet of the wheel
  for (const x of [-12.5, -2]) { box(x, 0, -3, x + 1, 3, -2, MAT.CONCRETE, TRIM, false); box(x, 3, -3, x + 1, 3.5, -2, MAT.GLASS, 0xfff3cf, false); }
  box(4.5, 0, -5.5, 8, 3, -3.5, MAT.WOOD, COL.grn); clear(5, 0, -5, 7.5, 2.5, -4); clear(5.5, 1, -4, 7, 2, -3.5); clear(5, 0, -5.5, 6, 2, -5);
  for (let i = 0; i < 7; i++) box(4.5 + i * 0.5, 2.5, -3.5, 5 + i * 0.5, 3, -3, MAT.WOOD, i % 2 ? 0xf3f4f6 : 0x1f7a56);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(HUB.x + sx * 4.5 - 0.5, 0, HUB.z + sz * 3 - 0.5, HUB.x + sx * 4.5 + 0.5, 0.5, HUB.z + sz * 3 + 0.5, MAT.FOUND, 0xb9b5ad, false);
}

const cache = {};
const geo = (k, f) => cache[k] || (cache[k] = f());
export const kit = { B, C, bar, ring, put, bake, geo };

export class Vapor {
  constructor(game) {
    this.g = game;
    this.group = new THREE.Group(); game.scene.add(this.group);
    this.mat = cache.mat || (cache.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }));
    this.matte = cache.matte || (cache.matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    this.steamT = 0; this.checkT = 0; this.t = 0;
    this.items = [];
    this.buildDecor();
    this.buildOrnaments();
    this.buildLoco();
    this.buildWheel();
  }

  dispose() { this.g.scene.remove(this.group); this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }

  mesh(geometry, material = this.mat) { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; return m; }
  held(mesh, half, mass, extra) {
    this.g.scene.add(mesh);
    return this.g.physics.addProp(mesh, half, mass, { hp: extra.hp || 60, restitution: 0.2, friction: 0.7, extra: { held: true, ...extra } });
  }
  letGo(b, J) { if (!b.held || b.dead) return; b.held = false; b.sleeping = false; b.sleepT = 0; if (J) this.g.physics.applyImpulse(b, J.multiplyScalar(b.mass), b.pos.clone().add(V3(R(-0.3, 0.3), R(-0.2, 0.2), R(-0.3, 0.3)))); }

  inst(geometry, n, material) {
    const m = new THREE.InstancedMesh(geometry, material || this.mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return m;
  }

  // ---------- scenery ----------
  buildDecor() {
    const M = new THREE.Matrix4();
    // araucária pines behind and beside the lot
    this.group.add(this.mesh(geo('pines', () => {
      const D = new THREE.Group();
      for (const [x, z, h] of [[27.5, -6, 12], [30, -19, 14], [-26.5, -13, 13], [-29, -3, 11], [-24.5, -23, 12], [3, -25, 13]]) {
        C(D, 0.16, 0.3, h, COL.wood, x, h / 2, z, 'y', 7);
        for (let q = 0; q < 4; q++) { const y = h - 2.2 + q * 0.6, r = 3 - q * 0.45; for (let a = 0; a < 9; a++) { const n = a * Math.PI * 2 / 9 + q, c = Math.cos(n), s = Math.sin(n); bar(D, V3(x, y, z), V3(x + r * c, y + 0.75, z + r * s), 0.06, COL.wood, 4); put(D, new THREE.IcosahedronGeometry(0.6, 0), COL.leaf2, x + r * c, y + 0.95, z + r * s).scale.y = 0.6; } }
      }
      return bake(D);
    }), this.matte));
    // the woods around the museum: hills far away and hundreds of instanced trees (no shadows, few triangles)
    const T = [
      geo('tPine', () => { const D = new THREE.Group(); C(D, 0.14, 0.24, 2, COL.wood, 0, 1, 0, 'y', 5); for (let i = 0; i < 3; i++) put(D, new THREE.ConeGeometry(1.9 - i * 0.5, 3, 7), i % 2 ? 0x2f6a34 : 0x285c2e, 0, 3 + i * 1.7, 0); return bake(D); }),
      geo('tRound', () => { const D = new THREE.Group(); C(D, 0.16, 0.26, 3, COL.wood, 0, 1.5, 0, 'y', 5); for (const [x, y, z, r] of [[0, 4.4, 0, 1.9], [1, 3.7, 0.5, 1.3], [-0.9, 3.9, -0.6, 1.4]]) put(D, new THREE.IcosahedronGeometry(r, 0), y > 4 ? 0x4c8a3a : 0x3f7a34, x, y, z); return bake(D); }),
      geo('tArau', () => { const D = new THREE.Group(); C(D, 0.14, 0.28, 9, COL.wood, 0, 4.5, 0, 'y', 5); for (let q = 0; q < 3; q++) for (let a = 0; a < 7; a++) { const n = a * 6.283 / 7 + q, r = 2.5 - q * 0.6; put(D, new THREE.IcosahedronGeometry(0.75, 0), 0x2f5f2c, Math.cos(n) * r, 7.9 + q * 0.6, Math.sin(n) * r).scale.y = 0.5; } put(D, new THREE.CylinderGeometry(2.4, 0.3, 0.9, 7), 0x35662f, 0, 7.8, 0); return bake(D); }),
    ];
    const spots = [[], [], []];
    for (let n = 0; n < 1500 && spots[0].length + spots[1].length + spots[2].length < 430; n++) {
      const a = R(0, 6.283), r = 26 + Math.pow(Math.random(), 0.8) * 62, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if ((Math.abs(x) < 27 && z > -22 && z < 22) || (z > 2.5 && z < 13.5)) continue; // the lot and the street
      spots[Math.random() < 0.45 ? 0 : Math.random() < 0.55 ? 1 : 2].push([x, z, R(0.85, 1.5)]);
    }
    spots.forEach((L, k) => { const m = this.inst(T[k], L.length, this.matte); m.castShadow = m.receiveShadow = false; L.forEach(([x, z, s], i) => m.setMatrixAt(i, M.compose(V3(x, -0.1, z), new THREE.Quaternion().setFromAxisAngle(UP, R(0, 6)), V3(s, s * R(0.9, 1.2), s)))); });
    const hills = this.mesh(geo('hills', () => { const D = new THREE.Group(); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, r = 125 + (i * 37 % 40), h = put(D, new THREE.SphereGeometry(1, 14, 8), i % 2 ? 0x4b7d45 : 0x3f6f42, Math.cos(a) * r, -6, Math.sin(a) * r); h.scale.set(38 + i * 13 % 18, 20 + i * 7 % 15, 34); } return bake(D); }), this.matte);
    hills.castShadow = false; this.group.add(hills);
    // bollards and bushes: knocked away by blasts, by the locomotive and by the wheel
    const posts = [], bushes = [];
    for (let x = -21; x <= 21; x += 1.6) if (x > -7.6 && (x < 9.5 || x > 14)) posts.push([x, 0, 3.1, 1]);
    for (const x of WINDOWS_X) if (x !== -14) for (const d of [0.1, 0.75, 1.4]) bushes.push([x + d, 0, -7.1, R(0.35, 0.55)]);
    for (const x of [-12.1, -2]) for (let q = 0; q < 3; q++) bushes.push([x, 0.2 + q * 0.7, -5.9, 0.45 - q * 0.09]);
    for (let x = 16; x < 23; x += 0.9) bushes.push([x, 0, 1.8, R(0.4, 0.6)]);
    this.soft = [];
    const add = (list, g2, mat, color) => {
      const m = this.inst(g2, list.length, mat);
      list.forEach(([x, y, z, s], i) => { m.setMatrixAt(i, M.compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, R(0, 6)), V3(s, s, s))); this.soft.push({ m, i, p: V3(x, y + 0.4, z), color }); });
    };
    add(posts, geo('post', () => { const D = new THREE.Group(); C(D, 0.09, 0.11, 0.9, COL.cream, 0, 0.45, 0, 'y', 8); put(D, new THREE.SphereGeometry(0.13, 8, 6), COL.cream, 0, 0.95, 0); return bake(D); }), this.mat, COL.cream);
    add(bushes, geo('bush', () => { const D = new THREE.Group(); put(D, new THREE.IcosahedronGeometry(1, 1), COL.leaf, 0, 0.7, 0); return bake(D); }), this.matte, COL.leaf);
  }

  knock(pos, r, vel) {
    const Z = new THREE.Matrix4().makeTranslation(0, -500, 0);
    for (let i = this.soft.length - 1; i >= 0; i--) {
      const s = this.soft[i];
      if (s.p.distanceToSquared(pos) > r * r) continue;
      s.m.setMatrixAt(s.i, Z); s.m.instanceMatrix.needsUpdate = true;
      const v = vel ? vel.clone().multiplyScalar(0.7) : s.p.clone().sub(pos).normalize().multiplyScalar(6);
      for (let k = 0; k < 5; k++) this.g.fx.chip(s.p, v.clone().add(V3(R(-2, 2), R(2, 5), R(-2, 2))), R(0.1, 0.22), s.color);
      this.soft.splice(i, 1);
    }
  }

  // ---------- things hanging on the walls ----------
  cells(x0, y0, z0, x1, y1, z1) {
    const out = [], w = this.g.world;
    for (let x = x0 + 0.25; x < x1; x += VOX) for (let y = y0 + 0.25; y < y1; y += VOX) for (let z = z0 + 0.25; z < z1; z += VOX) { const c = worldToCell(x, y, z); if (c >= 0 && w.mat[c] && w.mat[c] !== MAT.GLASS) out.push(c); }
    return out;
  }
  alive(cells) { let n = 0; for (const c of cells) if (this.g.world.mat[c]) n++; return cells.length ? n / cells.length : 0; }

  buildOrnaments() {
    const M = new THREE.Matrix4(), low = [], up = [];
    for (const x of WINDOWS_X) { if (x !== -14) low.push([x, 1, -8]); up.push([x, 5.5, -8]); }
    const addWins = (list, g2, w, h) => {
      const m = this.inst(g2, list.length);
      list.forEach(([x, y, z], i) => {
        m.setMatrixAt(i, M.makeTranslation(x, y, z));
        this.items.push({ at: V3(x + w / 2, y + h / 2, z), cells: this.cells(x - 0.5, y - 0.5, z - 0.5, x + w + 0.5, y + h + 0.5, z), min: 0.6, fall: () => { m.setMatrixAt(i, M.makeTranslation(0, -500, 0)); m.instanceMatrix.needsUpdate = true; this.breakWindow(x, y, z, w, h); } });
      });
    };
    addWins(low, geo('wLow', () => windowGeo(1.5, 3, 'low')), 1.5, 3);
    addWins(up, geo('wUp', () => windowGeo(1.5, 3, 'up')), 1.5, 3);
    addWins([[-14, 0, -8]], geo('wDoor', () => windowGeo(1.5, 3.5, 'door')), 1.5, 3.5);
    addWins([[CX - 3.5, 0.5, -7], [CX + 2, 0.5, -7]], geo('wMid', () => windowGeo(1.5, 3.5, 'low')), 1.5, 3.5);
    // round frame of the big window
    const arch = this.mesh(geo('arch', () => {
      const D = new THREE.Group(); ring(D, 3.05, 0.16, COL.bei, 0, 0, 0, 28, Math.PI);
      for (let a = 1; a < 8; a++) { const n = a * Math.PI / 8; bar(D, V3(0, 0, -0.4), V3(3 * Math.cos(n), 3 * Math.sin(n), -0.4), 0.045, COL.cream, 5); }
      B(D, 7, 0.25, 1.2, COL.bei, 0, -1.6, 0.5);
      for (let q = -13; q <= 13; q++) if (Math.abs(q) > 6) B(D, 0.04, 0.9, 0.04, COL.rail, q * 0.26, -1.05, 1);
      for (const s of [-1, 1]) B(D, 1.9, 0.06, 0.06, COL.rail, s * 2.5, -0.6, 1);
      return bake(D);
    })); arch.position.set(CX, 6.5, -6.95); this.group.add(arch);
    this.items.push({ at: ARCH, cells: this.cells(CX - 3.5, 4.5, -7.5, CX + 3.5, 10, -7), min: 0.75, fall: () => { this.group.remove(arch); this.breakWindow(CX - 3, 5, -7, 6, 4.5); } });
    // signs and clock: real bodies that drop when their wall goes
    const sign = (txt, x, y, z, w, h, color, bg, cells) => {
      const t = geo('sign' + txt + w, () => signTexture(txt, w, h, color, bg));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: !bg, alphaTest: bg ? 0 : 0.4, side: THREE.DoubleSide, roughness: 0.6 })); m.castShadow = true;
      m.position.set(x, y, z);
      const b = this.held(m, V3(w / 2, h / 2, 0.08), 0.4, { prop: 'deco', hp: 50, value: 6000 });
      this.items.push({ at: b.pos, cells, min: 0.5, body: b, fall: () => this.letGo(b, V3(R(-1, 1), 0, R(0.5, 2))) });
    };
    sign('MUNDO A VAPOR', -15.9, 10.1, -7.8, 7.4, 1.25, '#fff6df', '#6b2a24', this.cells(-19.5, 9, -8.5, -12.5, 9.5, -7.5));
    sign('MUNDO A VAPOR', 2.1, 10.1, -7.8, 6.8, 1.15, '#fff6df', '#6b2a24', this.cells(-1, 9, -8.5, 5.5, 9.5, -7.5));
    sign('BILHETERIA', 6.25, 3.35, -3.45, 3.4, 0.6, '#f6d58a', '#17694a', this.cells(4.5, 2.5, -4, 8, 3, -3));
    sign('RODA-GIGANTE', 19.5, 1.6, 1.2, 5.2, 0.9, '#ffffff', '#1f5f3a', [-1]);
    this.items[this.items.length - 1].cells = null;
    // the gate: sign on the beam and two wrought-iron leaves, standing open
    sign('MUNDO A VAPOR', -13.25, 5.15, 3.62, 4.6, 0.8, '#fff6df', '#6b2a24', this.cells(-15, 4.5, 2.5, -11.5, 5.5, 3.5));
    for (const s of [-1, 1]) {
      const leaf = this.mesh(geo('leaf', () => {
        const D = new THREE.Group();
        for (let i = 0; i <= 7; i++) { const x = -1.05 + i * 0.3, h = 2.7 + 0.5 * Math.sin((i + 1) / 9 * Math.PI); B(D, 0.05, h, 0.05, COL.blk, x, h / 2 - 1.6, 0); put(D, new THREE.ConeGeometry(0.06, 0.18, 6), COL.brass, x, h - 1.52, 0); }
        for (const y of [-1.45, -0.3, 0.95]) B(D, 2.2, 0.08, 0.06, COL.blk, 0, y, 0);
        for (const x of [-0.6, 0.6]) ring(D, 0.32, 0.03, COL.brass, x, 0.33, 0, 16);
        return bake(D);
      }));
      const px = s < 0 ? -15.45 : -11.05; leaf.position.set(px, 1.65, 1.95 - 0.35); leaf.rotation.y = s * -1.35;
      const b = this.held(leaf, V3(1.1, 1.6, 0.06), 0.8, { prop: 'deco', hp: 60, value: 5000 });
      const cx = s < 0 ? -16.5 : -11;
      this.items.push({ at: b.pos, cells: this.cells(cx, 0.5, 2.5, cx + 1, 4, 3.5), min: 0.6, body: b, fall: () => this.letGo(b, V3(R(-1, 1), 0, R(-1, 2))) });
    }
    const clock = this.mesh(geo('clock', () => { const D = new THREE.Group(); C(D, 0.85, 0.85, 0.14, COL.cream, 0, 0, 0, 'z', 24); ring(D, 0.85, 0.1, COL.bei, 0, 0, 0.06); B(D, 0.09, 0.6, 0.05, COL.blk, 0, 0.24, 0.1); B(D, 0.45, 0.09, 0.05, COL.blk, 0.2, 0, 0.1); return bake(D); }));
    clock.position.set(CX, 11, -6.9);
    const cb = this.held(clock, V3(0.85, 0.85, 0.12), 0.3, { prop: 'deco', hp: 50, value: 9000 });
    this.items.push({ at: cb.pos, cells: this.cells(CX - 1, 10, -7.5, CX + 1, 12, -7), min: 0.5, body: cb, fall: () => this.letGo(cb, V3(0, 0, 1.5)) });
  }

  breakWindow(x, y, z, w, h) {
    const g = this.g, n = Math.min(10, w * h * 1.4);
    for (let i = 0; i < n; i++) {
      const p = V3(x + R(0, w), y + R(0, h), z + 0.2);
      if (i % 2) g.fx.shard(p, V3(R(-2, 2), R(0, 3), R(1, 4)));
      g.fx.chip(p, V3(R(-2, 2), R(0, 3), R(1, 4)), R(0.08, 0.2), [COL.stone, COL.red, COL.rail, COL.cream][i % 4], { shape: V3(2.5, 0.4, 0.6) });
    }
    if (g.sndBudget < 7) { g.sndBudget++; g.audio.play('metalfall', { pos: V3(x, y, z), vol: 0.5 }); }
    g.addMoney(4000, V3(x + w / 2, y + h / 2, z));
  }

  // ---------- locomotive ----------
  buildLoco() {
    const m = this.mesh(geo('loco', locoGeo));
    m.rotation.order = 'YZX'; m.rotation.set(0, -Math.PI / 2 + 0.42, -0.86); m.position.set(CX + 1.3, 5.05, -3.3);
    this.loco = this.held(m, V3(5.5, 2.3, 1.6), 9, { prop: 'loco', hp: 420, value: 320000 });
    this.loco.breakable = false;
    this.ls = { state: 'held', t: 0, pitch: -0.86, yaw: m.rotation.y, v: 0 };
    const wg = this.mesh(geo('wagon', () => { const D = new THREE.Group(); B(D, 2.3, 2.1, 2.4, COL.red, 0, 0, 0); B(D, 2.5, 0.15, 2.6, COL.dk, 0, 1.12, 0); for (const x of [-0.55, 0.55]) B(D, 0.7, 0.8, 2.45, COL.glass, x, 0.3, 0); B(D, 2.35, 0.08, 2.45, COL.cream, 0, -0.35, 0); return bake(D); }));
    wg.position.set(CX, 7.6, -8); wg.rotation.x = 0.25;
    this.wagon = this.held(wg, V3(1.2, 1.1, 1.25), 1.2, { prop: 'deco', hp: 90, value: 40000 });
    // what the cab leans on: sill, balcony slab and the jambs of the big window
    this.support = this.cells(CX - 4, 4.5, -8.5, CX + 4, 5, -7).concat(this.cells(CX - 4.5, 5, -7.5, CX - 3, 8, -7), this.cells(CX + 3, 5, -7.5, CX + 4.5, 8, -7));
  }

  locoFwd() { return V3(Math.cos(this.ls.yaw), 0, -Math.sin(this.ls.yaw)); }

  dropLoco() {
    const s = this.ls, g = this.g;
    if (s.state !== 'held') return;
    s.state = 'fall'; s.t = 0; s.from = this.loco.pos.clone();
    g.toast('O TREM VAI CAIR!'); g.slowmo(0.4, 0.9); g.shake(0.4); g.haptic(0.6);
    g.audio.groan({ pos: this.loco.pos, vol: 1 }); g.audio.play('creak', { pos: this.loco.pos, idx: 2, vol: 0.8 });
    this.burst(ARCH, 2.6, 0.75);
    g.later(0.25, () => this.burst(ARCH, 3.9, 0.7));
    g.later(0.4, () => this.letGo(this.wagon, V3(R(1, 2.5), 1, 5)));
  }

  // tear a ragged hole in the blocks around a point
  burst(p, r, chance) {
    const n = Math.ceil(r / VOX), t = V3(0, 0, 0);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = -n; c <= n; c++) {
      const q = worldToCell(p.x + a * VOX, p.y + b * VOX, p.z + c * VOX);
      if (q < 0 || !this.g.world.mat[q] || cellCenter(q, t).distanceTo(p) > r || Math.random() > chance) continue;
      this.g.world.damageCell(q, 900, { cause: 'impact', vel: V3(R(-3, 3), R(0, 3), R(2, 8)) });
    }
  }

  // blocks and props inside the moving locomotive
  locoPlough(vel) {
    const b = this.loco, w = this.g.world, p = V3(0, 0, 0), h = b.half;
    let hit = 0;
    for (let x = -h.x; x <= h.x; x += 0.45) for (let y = -h.y; y <= h.y - 0.6; y += 0.45) for (let z = -h.z; z <= h.z; z += 0.45) {
      p.set(x, y, z).applyQuaternion(b.quat).add(b.pos);
      const c = worldToCell(p.x, p.y, p.z);
      if (c >= 0 && w.mat[c]) { hit++; w.damageCell(c, 700, { cause: 'impact', vel: vel.clone().multiplyScalar(0.6).add(V3(R(-2, 2), R(1, 4), R(-2, 2))) }); }
    }
    this.crushProps(o => { p.copy(o.pos).sub(b.pos).applyQuaternion(b.quat.clone().invert()); return Math.abs(p.x) < h.x + o.half.x * 0.6 && Math.abs(p.y) < h.y + 0.5 && Math.abs(p.z) < h.z + o.half.z * 0.6; }, vel);
    return hit;
  }

  crushProps(test, vel) {
    for (const o of [...this.g.physics.props]) {
      if (o.dead || o === this.loco || o === this.hub || o === this.wagon || o.prop === 'cabin' || o.prop === 'leg' || (o.crushT || 0) > this.t || !test(o)) continue;
      o.crushT = this.t + 0.6;
      if (o.prop === 'deco') { this.letGo(o, V3(vel.x * 0.6, 3, vel.z * 0.6)); continue; }
      this.g.physics.applyImpulse(o, V3(vel.x * 0.7, 5, vel.z * 0.7).multiplyScalar(o.mass), o.pos.clone().add(V3(0, -0.3, R(-0.4, 0.4))));
      this.g.damageProp(o, 150);
      this.g.audio.play('bigimpact', { pos: o.pos, vol: 0.9 });
    }
  }

  updateLoco(dt) {
    const s = this.ls, b = this.loco, g = this.g;
    if (s.state === 'done') return;
    if (s.state === 'held') { if (b.hp < 250) this.dropLoco(); return; }
    const f = this.locoFwd(), rest = 2.62;
    s.t += dt;
    if (s.state === 'fall') {
      const T = 0.95, k = Math.min(1, s.t / T), e = k * k;
      s.pitch = -0.86 * (1 - e) ;
      b.pos.copy(s.from).addScaledVector(f, e * 2.6);
      b.pos.y = s.from.y + (rest + g.terrain.heightAt(b.pos.x, b.pos.z) - s.from.y) * e;
      this.locoPlough(f.clone().multiplyScalar(4));
      if (k >= 1) {
        s.state = 'slide'; s.v = 11;
        g.audio.play('bigimpact', { pos: b.pos, vol: 1, rate: 0.75 }); g.audio.play('metalfall', { pos: b.pos, vol: 1, rate: 0.7 }); g.audio.thump(1.6, { pos: b.pos }); g.audio.collapse(1.2, { pos: b.pos });
        g.shake(0.8); g.haptic(1); g.toast('PIUÍÍÍ!'); g.addMoney(b.value, b.pos);
        for (let i = 0; i < 16; i++) g.fx.dust(b.pos.clone().add(V3(R(-4, 4), -2, R(-4, 4))), [0.75, 0.6, 0.55], { a: 0.5, s1: 4, vx: R(-4, 4), vz: R(-4, 4) });
      }
    } else if (s.state === 'slide') {
      const vel = f.clone().multiplyScalar(s.v);
      const hit = this.locoPlough(vel);
      s.v -= (7 + hit * 1.2) * dt;
      s.yaw += dt * 0.12;
      b.pos.addScaledVector(f, Math.max(0, s.v) * dt);
      b.pos.y += (rest + g.terrain.heightAt(b.pos.x, b.pos.z) - b.pos.y) * Math.min(1, dt * 10);
      s.pitch = Math.sin(s.t * 18) * 0.012 * s.v / 11;
      this.knock(V3(b.pos.x + f.x * 4, 0.4, b.pos.z + f.z * 4), 2.4, vel);
      for (let i = 0; i < 4; i++) g.fx.spark(V3(b.pos.x + f.x * R(-3, 3) + R(-1.4, 1.4), 0.2, b.pos.z + f.z * R(-3, 3)), V3(-f.x * 4 + R(-3, 3), R(1, 5), -f.z * 4 + R(-3, 3)), { size: 0.09 });
      if (s.v <= 0) {
        // from here on it is an ordinary (heavy) prop: blasts push it, and the boiler can still blow
        s.state = 'done'; b.held = false; b.sleeping = true; b.hp = 330; b.half.y = 2.25;
        g.audio.hiss && g.later(0.1, () => { for (let i = 0; i < 14; i++) this.steam(b.pos.clone().add(V3(R(-3, 3), R(-1.5, 0), R(-3, 3))), 1.6); });
      }
    }
    b.quat.setFromEuler(new THREE.Euler(0, s.yaw, s.pitch, 'YZX'));
    b.mesh.position.copy(b.pos); b.mesh.quaternion.copy(b.quat);
  }

  explodeLoco() {
    const b = this.loco, g = this.g;
    if (b.exploded) return;
    b.exploded = true; b.hp = Infinity;
    const p = b.pos.clone();
    g.explode(p, 1.7, 5.6, { chain: true, source: 'loco', exclude: b });
    for (let i = 0; i < 26; i++) this.steam(p.clone().add(V3(R(-2, 2), R(0, 2), R(-2, 2))), R(1.5, 3), V3(R(-6, 6), R(3, 9), R(-6, 6)));
    g.physics.applyImpulse(b, V3(R(-8, 8), 62, R(-8, 8)), p.clone().add(V3(R(-1, 1), -1, R(-1, 1))));
    g.addMoney(150000, p); g.toast('A CALDEIRA EXPLODIU!');
  }

  steam(p, size = 1, v) {
    this.g.fx.smoke(p, { color: [0.95, 0.95, 0.97], a: 0.5, s0: 0.5 * size, s1: 2.4 * size, life: R(1.6, 2.8), vx: v ? v.x : 0.5, vy: v ? v.y : R(1.6, 2.6), vz: v ? v.z : 0.2, drag: 0.7 });
  }

  // ---------- giant wheel ----------
  buildWheel() {
    const w = this.wheel = this.mesh(geo('wheel', wheelGeo)); w.position.copy(HUB); this.group.add(w);
    this.ws = { state: 'turn', spin: 0, sig: 1, lean: 0, leanV: 0, yaw: 0, v: 0, t: 0, vy: 0, sndT: 0 };
    const hubMesh = new THREE.Object3D(); hubMesh.position.copy(HUB);
    this.hub = this.held(hubMesh, V3(1.1, 1.1, 1.7), 5, { prop: 'hub', hp: 170, value: 0 });
    // four legs, each one can be shot away
    this.legs = [];
    const top = 0.4;
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
      const a = V3(HUB.x + sx * 4.5, 0.4, HUB.z + sz * 3), c = V3(HUB.x + sx * top, HUB.y, HUB.z + sz * 1.45), d = c.clone().sub(a), L = d.length();
      const m = this.mesh(geo('leg', () => { const D = new THREE.Group(); C(D, 0.28, 0.32, L, COL.wht, 0, 0, 0, 'y', 12); return bake(D); }));
      m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize());
      this.legs.push(this.held(m, V3(0.34, L / 2, 0.34), 1.6, { prop: 'leg', hp: 150, value: 15000 }));
    }
    const cabG = geo('cab', () => { const D = new THREE.Group(); put(D, new THREE.SphereGeometry(0.62, 12, 9), 0x8fb8d2, 0, 0, 0); C(D, 0.64, 0.5, 0.42, COL.wht, 0, -0.42, 0, 'y', 12); ring(D, 0.64, 0.06, COL.wht, 0, 0, 0, 14); return bake(D); });
    const roofG = geo('cabRoof', () => { const D = new THREE.Group(); C(D, 0.3, 0.52, 0.22, 0xffffff, 0, 0.6, 0, 'y', 12); return bake(D); });
    this.cabM = this.inst(cabG, NCAB); this.roofM = this.inst(roofG, NCAB);
    this.cabs = [];
    for (let i = 0; i < NCAB; i++) {
      this.roofM.setColorAt(i, new THREE.Color([0xd8342c, 0xf6bd23, 0x1f7a56, 0x2f7fd1][i % 4]));
      const o = new THREE.Object3D();
      const b = this.held(o, V3(0.6, 0.7, 0.6), 0.35, { prop: 'cabin', hp: 26, value: 12000 });
      this.cabs.push({ b, a: i / NCAB * Math.PI * 2, on: true });
    }
    this.poseWheel();
  }

  // frame of the wheel: X = along the ground, Y = from the ground to the hub, Z = axle
  poseWheel() {
    const s = this.ws, w = this.wheel;
    const h = V3(Math.cos(s.yaw), 0, Math.sin(s.yaw)), side = V3(-h.z, 0, h.x).multiplyScalar(s.sig);
    const x = h.clone().multiplyScalar(s.sig), y = UP.clone().multiplyScalar(Math.cos(s.lean)).addScaledVector(side, Math.sin(s.lean)), z = x.clone().cross(y);
    if (s.state === 'roll' || s.state === 'lie') w.position.copy(s.p).addScaledVector(y, ROLL_R).addScaledVector(UP, 0.8 * Math.sin(s.lean));
    w.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), s.spin));
    this.hub.pos.copy(w.position); this.hub.quat.copy(w.quaternion);
    this.hub.mesh.position.copy(w.position);
    const M = new THREE.Matrix4(), one = V3(1, 1, 1);
    const turning = s.state === 'turn';
    for (let i = 0; i < NCAB; i++) {
      const c = this.cabs[i], b = c.b;
      if (c.on) { b.pos.set(Math.cos(c.a) * CAB_R, Math.sin(c.a) * CAB_R, 0).applyQuaternion(w.quaternion).add(w.position); if (turning) b.quat.identity(); else b.quat.copy(w.quaternion); }
      if (b.dead) M.makeTranslation(0, -500, 0); else M.compose(b.pos, b.quat, one);
      this.cabM.setMatrixAt(i, M); this.roofM.setMatrixAt(i, M);
    }
    this.cabM.instanceMatrix.needsUpdate = this.roofM.instanceMatrix.needsUpdate = true;
  }

  dropCab(c, J) {
    if (!c.on) return;
    c.on = false;
    this.letGo(c.b, J || V3(R(-1, 1), 1, R(-1, 1)));
    this.g.addMoney(c.b.value, c.b.pos);
    if (this.g.sndBudget < 6) { this.g.sndBudget++; this.g.audio.play('metaldrop', { pos: c.b.pos, vol: 0.7, rate: 0.7 }); }
  }

  dropWheel() {
    const s = this.ws, g = this.g;
    if (s.state !== 'turn') return;
    s.state = 'fall'; s.vy = 0;
    // toward the station: it clips a wing, then curves out over the yard and the street
    s.dir = -1; s.bend = R(13, 19);
    this.hub.hp = Infinity;
    g.toast('A RODA SE SOLTOU!'); g.slowmo(0.45, 0.8); g.shake(0.4); g.haptic(0.7);
    g.audio.groan({ pos: HUB, vol: 1 }); g.audio.play('metalfall', { pos: HUB, vol: 1, rate: 0.6 });
    for (let i = 0; i < 30; i++) g.fx.spark(HUB, V3(R(-6, 6), R(-1, 7), R(-2, 6)), { size: 0.12 });
    g.addMoney(450000, HUB);
  }

  updateWheel(dt) {
    const s = this.ws, g = this.g, w = this.wheel;
    if (s.state === 'lie') { if (this.cabs.some(c => !c.on && !c.b.sleeping) || !s.settled) { s.settled = true; this.poseWheel(); } return; }
    if (s.state === 'turn') {
      s.spin += dt * 0.1;
      if (this.hub.hp <= 0 || this.legs.some(l => !l.held)) this.dropWheel();
    } else if (s.state === 'fall') {
      s.vy -= 13 * dt; w.position.y += s.vy * dt;
      const ground = g.terrain.heightAt(w.position.x, w.position.z) + ROLL_R;
      if (w.position.y <= ground) {
        w.position.y = ground;
        if (s.vy < -2.5) { this.thud(w.position, 1.3); s.vy *= -0.3; }
        else { s.state = 'roll'; s.v = 1.5; s.yaw = s.dir < 0 ? Math.PI : 0; s.sig = s.dir < 0 ? -1 : 1; s.p = V3(w.position.x, 0, w.position.z); }
      }
      this.wheelTouch(V3(0, 0, 0));
    } else if (s.state === 'roll') {
      s.t += dt;
      const h = V3(Math.cos(s.yaw), 0, Math.sin(s.yaw)), vel = h.clone().multiplyScalar(s.v);
      // gathers speed, then loses it; every block it breaks costs a little
      s.v += (s.t < 2.4 ? 7 : -1.2) * dt;
      const hit = this.wheelPlough(vel);
      s.v = Math.max(0.4, s.v - Math.min(s.v * 0.05, hit * 0.012));
      s.p.addScaledVector(h, s.v * dt);
      s.p.y += (g.terrain.heightAt(s.p.x, s.p.z) - s.p.y) * Math.min(1, dt * 8);
      s.spin -= s.sig * s.v * dt / ROLL_R;
      // turn toward the street (+z) while fast, keep curling the same way
      const turn = s.dir < 0 ? -1 : 1;
      if (s.t > 0.6) s.yaw += turn * s.v / s.bend * dt;
      const out = Math.abs(s.p.x) > 27 || s.p.z > 21 || s.p.z < -24;
      if (out) s.v = Math.max(0.4, s.v - 14 * dt);
      if (s.v < 3 && s.t > 3 || s.t > 9) s.leanV += (0.25 + 1.5 * Math.sin(Math.abs(s.lean))) * dt;
      else s.lean += (0.1 * s.v / 9 - s.lean) * Math.min(1, dt * 2);
      s.lean += s.leanV * dt;
      this.wheelTouch(vel);
      if (Math.hypot(s.p.x - this.loco.pos.x, s.p.z - this.loco.pos.z) < 5.5) this.dropLoco(); // rolling into the locomotive brings it down too
      this.knock(V3(s.p.x, 0.4, s.p.z), 1.8, vel);
      s.sndT -= dt;
      if (s.sndT <= 0) { s.sndT = 0.32; g.audio.thump(0.35, { pos: s.p }); g.audio.play('metalfall', { pos: s.p, vol: 0.35, rate: R(0.55, 0.7) }); g.shake(0.1); g.fx.dust(s.p, [0.7, 0.62, 0.55], { a: 0.45, s1: 2.5 }); }
      if (s.lean >= Math.PI / 2 - 0.03) { s.lean = Math.PI / 2 - 0.03; s.state = 'lie'; this.poseWheel(); this.thud(w.position, 2); this.flatten(); g.toast('TOMBOU!'); return; }
    }
    this.poseWheel();
  }

  thud(p, k) {
    const g = this.g;
    g.audio.thump(k, { pos: p }); g.audio.play('bigimpact', { pos: p, vol: 1, rate: 0.8 }); g.audio.play('metalfall', { pos: p, vol: 1, rate: 0.65 });
    g.shake(0.35 * k); g.haptic(0.5 * k);
    for (let i = 0; i < 12 * k; i++) { const a = R(0, 6.3), q = k > 1.5 ? R(2, 9) : R(0, 2); g.fx.dust(V3(p.x + Math.cos(a) * q, 0.3, p.z + Math.sin(a) * q), [0.7, 0.62, 0.55], { a: 0.5, s1: 3.5, vx: Math.cos(a) * 4, vz: Math.sin(a) * 4 }); }
  }

  // cabins that reach the ground pop off (some burst)
  wheelTouch(vel) {
    for (const c of this.cabs) {
      if (!c.on || c.b.pos.y > this.g.terrain.heightAt(c.b.pos.x, c.b.pos.z) + 0.75) continue;
      if (Math.random() < 0.3) this.popCab(c.b); else this.dropCab(c, V3(vel.x * 0.5 + R(-3, 3), R(3, 6), vel.z * 0.5 + R(-3, 3)));
      c.b.pos.y = Math.max(c.b.pos.y, 0.9);
    }
  }
  popCab(b) {
    if (b.dead) return;
    const g = this.g, c = this.cabs.find(q => q.b === b); if (c) c.on = false;
    for (let i = 0; i < 12; i++) g.fx.shard(b.pos.clone().add(V3(R(-0.4, 0.4), R(-0.3, 0.5), R(-0.4, 0.4))), V3(R(-4, 4), R(1, 5), R(-4, 4)));
    g.fx.chipsBurst(b.pos, 8, COL.wht, 4, 0.12);
    g.audio.play('glassbreak', { pos: b.pos, vol: 0.8 });
    g.addMoney(b.value, b.pos); g.physics.removeBody(b);
    this.ws.settled = false;
  }

  // blocks crossed by the rim
  wheelPlough(vel) {
    const w = this.wheel, W = this.g.world, p = V3(0, 0, 0);
    let hit = 0;
    for (let i = 0; i < 80 && hit < 45; i++) {
      const a = i / 80 * Math.PI * 2 + this.ws.spin, c = Math.cos(a), s = Math.sin(a);
      for (const r of [RIM - 0.6, RIM, RIM + 0.5]) for (const z of [-0.8, -0.3, 0.3, 0.8]) {
        p.set(c * r, s * r, z).applyQuaternion(w.quaternion).add(w.position);
        const q = worldToCell(p.x, p.y, p.z);
        if (q >= 0 && W.mat[q] && W.mat[q] !== MAT.FOUND) { hit++; W.damageCell(q, 400, { cause: 'impact', vel: vel.clone().multiplyScalar(0.7).add(V3(R(-2, 2), R(0, 4), R(-2, 2))) }); }
      }
    }
    if (hit > 3) { this.g.shake(0.25); if (Math.random() < 0.2) this.g.audio.collapse(0.6, { pos: w.position }); }
    const g0 = this.ws.p, h = vel.clone().normalize(), side = V3(-h.z, 0, h.x);
    this.crushProps(o => { const d = o.pos.clone().sub(g0); return o.pos.y < 3 && Math.abs(d.dot(side)) < 1 + o.half.x * 0.5 && Math.abs(d.dot(h)) < 3.5; }, vel);
    return hit;
  }

  // the wheel comes down flat on whatever is there
  flatten() {
    const w = this.wheel, W = this.g.world, p = V3(0, 0, 0);
    for (let i = 0; i < 100; i++) for (let r = 1; r <= RIM + 0.4; r += 0.5) {
      const a = i / 100 * Math.PI * 2; p.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(w.quaternion).add(w.position);
      const c0 = worldToCell(p.x, 0.2, p.z); if (c0 < 0) continue;
      for (let y = 0.75; y < 9; y += VOX) { const c = worldToCell(p.x, y, p.z); if (c >= 0 && W.mat[c] && W.mat[c] !== MAT.FOUND) W.damageCell(c, 260, { cause: 'impact', vel: V3(R(-3, 3), R(1, 4), R(-3, 3)) }); }
    }
    this.knock(V3(w.position.x, 0.4, w.position.z), RIM, null);
    this.crushProps(o => Math.hypot(o.pos.x - w.position.x, o.pos.z - w.position.z) < RIM && o.pos.y < 2.5, V3(0, 0, 0));
    for (const c of this.cabs) if (c.on) { if (Math.random() < 0.5) this.dropCab(c, V3(R(-4, 4), R(3, 6), R(-4, 4))); }
  }

  // ---------- hooks from the game ----------
  // returns true when the prop is handled here
  damage(b, dmg) {
    if (b.prop === 'loco') { b.hp -= dmg; if (b.hp <= 0 && this.ls.state === 'done') this.g.later(0.15, () => this.explodeLoco()); return true; }
    if (b.prop === 'hub') { b.hp -= dmg; return true; }
    if (b.prop === 'leg' || b.prop === 'deco') {
      b.hp -= dmg;
      if (b.hp <= 0 && b.held && (b !== this.wagon || this.ls.state !== 'held')) { this.letGo(b, V3(R(-1, 1), 1, R(0, 2))); this.g.addMoney(b.value, b.pos); }
      return true;
    }
    if (b.prop === 'cabin') {
      b.hp -= dmg;
      const c = this.cabs.find(q => q.b === b);
      if (b.hp <= -40) this.popCab(b); else if (b.hp <= 0 && c && c.on) this.dropCab(c);
      return true;
    }
    return false;
  }

  onExplode(pos, r) { this.knock(pos, r * 0.7); }

  update(dt) {
    this.t += dt;
    this.updateLoco(dt);
    this.updateWheel(dt);
    // steam from the chimney
    this.steamT -= dt;
    if (this.steamT <= 0 && !this.loco.exploded) {
      this.steamT = this.ls.state === 'held' ? 0.22 : this.ls.state === 'done' ? 0.3 : 0.05;
      this.steam(V3(4.4, 2.95, 0).applyQuaternion(this.loco.quat).add(this.loco.pos), 1);
    }
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT = 0.15;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        if (it.body && (it.body.dead || !it.body.held)) { this.items.splice(i, 1); continue; }
        if (it.cells && this.alive(it.cells) < it.min) { this.items.splice(i, 1); it.fall(); }
      }
      if (this.ls.state === 'held' && this.alive(this.support) < 0.7) this.dropLoco();
    }
  }
}
