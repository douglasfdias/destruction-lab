// Laboratório scene "Casarão Colonial": an invented two-storey Brazilian house with clay-tile roof, stone arches,
// wooden balcony, garden with palms, swimming pool and a little football pitch. Blocks carry the structure; tiles, arches and window grilles hang on them.
import * as THREE from '../lib/three.module.min.js';
import { VOX, MAT, worldToCell } from './world.js';
import { Vapor, kit } from './vapor.js';
import { WaterLook, Spray } from './water.js';

const { B, C, bar, ring, put, bake, geo } = kit;
const R = (a, b) => a + Math.random() * (b - a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
// plan coordinates: u = 0..27 from right to left seen from the street, d = 0..27 from the front to the back (0.5 m cells)
const X = u => -7 + u * VOX, Z = d => -11 - d * VOX; // edges, in metres
const COL = { wall: 0xf3e6c4, deep: 0xe9cf98, frame: 0x2f62a8, inside: 0xe9e4da, wood: 0x8a5c3f, wood2: 0xa87048, white: 0xf1f0ea, tile: 0xd08a68, blue: 0x5aa9cf, slab: 0xc9c6bf, leaf: 0x3f7a34, lime: 0xb7c63a };
// roof height in cells above the wall top: one wide gable from front to back
const back = c => 7 - Math.abs(c - 14) / 2;
const PX0 = -18, PX1 = -11, PZ0 = -12.5, PZ1 = -5.5, FLOOR = -1.55, LEVEL = -0.14, NW = 49, ND = 49, DX = (PX1 - PX0) / (NW - 1); // the pool
const TOP = 12, DR = 3, D1 = 20; // first roof row; where the big gable starts; last roofed row

// ---------- blocks ----------
export function buildSobrado(w) {
  const i0 = w.ci(-7), k0 = w.ck(-11.5);
  const S = (u, j, d, m, col, house = true) => w.set(i0 + 27 - u, j, k0 - d, m, col, house);
  const G = (u, j, d) => w.get(i0 + 27 - u, j, k0 - d);
  const box = (u0, j0, d0, u1, j1, d1, m, col, house) => { for (let j = j0; j <= j1; j++) for (let d = d0; d <= d1; d++) for (let u = u0; u <= u1; u++) S(u, j, d, m, typeof col === 'function' ? col() : col, house); };
  const gone = (...a) => box(...a, MAT.EMPTY);
  const rock = () => new THREE.Color().setHSL(0.09, R(0.24, 0.34), R(0.56, 0.7)).getHex();
  const wall = (u0, d0, u1, d1, j1, m, col) => { box(u0, 0, d0, u1, 0, d1, MAT.FOUND, null, false); box(u0, 1, d0, u1, j1, d1, m, col); };
  // ---- ground floor: one big living room in front; kitchen, dining room with the stairs and a small bathroom behind
  const P = MAT.PLASTER;
  wall(0, 1, 0, 24, 5, P, COL.wall); wall(27, 1, 27, 24, 5, P, COL.wall);
  wall(0, 4, 20, 4, 5, P, COL.deep); wall(20, 1, 20, 24, 5, P, COL.deep); wall(20, 11, 27, 11, 5, MAT.ROCK, rock);
  wall(1, 13, 19, 13, 5, P, COL.inside); wall(7, 14, 7, 23, 5, P, COL.inside); wall(15, 20, 19, 20, 5, P, COL.inside); wall(15, 21, 15, 23, 5, P, COL.inside); wall(0, 24, 27, 24, 5, P, COL.wall);
  // stone arcade
  for (const u of [0, 7, 14, 20, 27]) { box(u, 0, 0, u, 0, 0, MAT.FOUND, null, false); box(u, 1, 0, u, 4, 0, MAT.ROCK, rock); }
  box(0, 5, 0, 27, 6, 0, MAT.ROCK, rock);
  // openings downstairs
  gone(16, 0, 4, 17, 4, 4); gone(3, 0, 13, 5, 4, 13); gone(15, 0, 13, 17, 4, 13); gone(7, 0, 15, 7, 4, 16); gone(17, 0, 20, 18, 4, 20); gone(10, 0, 24, 12, 4, 24); gone(20, 0, 15, 20, 4, 16);
  box(2, 2, 4, 4, 4, 4, MAT.GLASS); box(9, 1, 4, 12, 4, 4, MAT.GLASS); box(3, 2, 24, 5, 3, 24, MAT.GLASS); box(0, 2, 8, 0, 4, 10, MAT.GLASS); box(0, 2, 17, 0, 4, 19, MAT.GLASS); box(27, 2, 16, 27, 4, 18, MAT.GLASS);
  // floor between the storeys, and the open terrace at the back
  box(0, 6, 1, 27, 6, 24, MAT.CONCRETE, COL.slab);
  // ---- second floor: three rooms in a row, a wide hall behind them and a bathroom at its end
  const up = (u0, d0, u1, d1, col) => box(u0, 7, d0, u1, 11, d1, P, col);
  up(0, 0, 7, 0, COL.wall); up(20, 0, 27, 0, COL.wall); up(0, 1, 0, 20, COL.wall); up(27, 1, 27, 20, COL.wall); up(0, 20, 27, 20, COL.wall);
  up(7, 1, 7, 4, COL.deep); up(20, 1, 20, 4, COL.deep); up(8, 4, 19, 4, COL.deep);
  up(8, 5, 8, 12, COL.inside); up(19, 5, 19, 12, COL.inside); up(1, 13, 26, 13, COL.inside); up(20, 14, 20, 19, COL.inside);
  gone(13, 7, 4, 14, 10, 4); for (const u of [4, 13, 22]) gone(u, 7, 13, u + 1, 10, 13); gone(20, 7, 14, 20, 10, 15); gone(17, 7, 20, 18, 10, 20);
  box(2, 9, 0, 3, 10, 0, MAT.GLASS); box(9, 8, 4, 12, 10, 4, MAT.GLASS); box(15, 8, 4, 18, 10, 4, MAT.GLASS); box(3, 8, 20, 5, 10, 20, MAT.GLASS); box(23, 9, 20, 24, 10, 20, MAT.GLASS); box(0, 8, 6, 0, 10, 8, MAT.GLASS); box(27, 8, 6, 27, 10, 8, MAT.GLASS); box(0, 8, 15, 0, 10, 17, MAT.GLASS);
  // stairs: from the dining room up along the back wall to the hall
  for (let s = 0; s < 7; s++) for (let d = 18; d <= 19; d++) { const u = 14 - s; if (s < 6) S(u, 6, d, 0); box(u, 0, d, u, s, d, MAT.CONCRETE, 0xb9b5ad); S(u, s, d, MAT.WOOD, 0xa77a48); }
  const rail = (u, d, m = MAT.WOOD, col = COL.wood2) => S(u, 7, d, m, col);
  for (let u = 9; u <= 15; u++) rail(u, 17); for (let d = 18; d <= 19; d++) rail(15, d);
  // balcony posts (the rails are ornaments); parapet of the terrace
  for (const u of [10, 17]) box(u, 7, 0, u, 11, 0, MAT.WOOD, COL.wood); for (let u = 8; u <= 19; u++) if (u !== 10 && u !== 17) S(u, 7, 0, MAT.WOOD, COL.wood);
  box(0, 7, 24, 27, 8, 24, P, COL.wall); box(0, 7, 21, 0, 8, 23, P, COL.wall); box(27, 7, 21, 27, 8, 23, P, COL.wall);
  // ---- roof: walls grow up to meet it, then the tile steps (two cells deep where it steps, so they hold each other)
  const roofRow = (d, H) => {
    for (let u = 0; u <= 27; u++) {
      const j = TOP + Math.floor(H(u + 0.5)), low = TOP + Math.floor(Math.min(H(u - 0.5), H(u + 1.5)));
      const face = d === 0 && (u <= 7 || u >= 20) || d === DR + 1 && u > 6 && u < 21, m = face ? P : d < 4 && u > 7 && u < 20 ? MAT.WOOD : MAT.TILE;
      for (let y = Math.max(TOP, Math.min(j, low + 1) - (low < j ? 1 : 0)); y <= j; y++) S(u, y, d, m, face ? COL.wall : m === MAT.WOOD ? COL.wood : new THREE.Color(COL.tile).offsetHSL(R(-0.01, 0.01), 0, R(-0.05, 0.04)).getHex());
    }
  };
  for (let d = 0; d <= D1; d++) roofRow(d, back);
  for (let d = 0; d <= D1; d++) for (let u = 0; u <= 27; u++) { // fill between wall top and tiles
    if (G(u, 11, d) !== P && !(d === DR + 1 && u > 6 && u < 21)) continue;
    const roof = TOP + Math.floor(back(u + 0.5));
    for (let j = TOP; j <= roof; j++) { if (G(u, j, d)) continue; S(u, j, d, P, d === DR + 1 || d < 1 ? COL.wall : COL.inside); }
  }
  box(13, 13, 4, 14, 15, 4, MAT.GLASS); // attic window
  for (const u of [10, 17]) box(u, 12, 0, u, TOP + Math.floor(back(u + 0.5)), 0, MAT.WOOD, COL.wood); box(8, 12, 0, 19, 12, 0, MAT.WOOD, COL.wood); // tie beam and posts of the porch gable
  // ---- furniture (plain, made up)
  const W = MAT.WOOD, T = MAT.TRIM;
  box(6, 0, 11, 11, 0, 11, W, 0x3f5f8a); box(6, 1, 11, 11, 1, 11, W, 0x35527a); box(7, 0, 5, 9, 0, 5, W, COL.wood2); box(7, 1, 5, 9, 2, 5, MAT.GLASS, 0x15181d); box(8, 0, 8, 9, 0, 8, W, COL.wood2);
  box(9, 1, 14, 12, 1, 14, W, 0x9a6a3c); S(9, 0, 14, W, 0x9a6a3c); S(12, 0, 14, W, 0x9a6a3c); box(1, 0, 23, 6, 1, 23, T, 0xdedbd2); box(1, 0, 21, 1, 3, 22, MAT.METAL, 0xf2f4f6); box(3, 0, 18, 4, 1, 19, T, 0xdedbd2);
  for (const u of [2, 10, 25]) { box(u, 7, 9, u + 1, 7, 12, W, u === 10 ? 0xf0e9dc : u === 2 ? 0xd9e6ea : 0xf0e2c8); } for (const u of [7, 18, 20]) box(u, 7, 11, u, 10, 12, W, 0xa9825a);
  // ---- the lot, open on all sides: barbecue shed, little blue house, planters
  const yard = (x0, z0, x1, z1, y1, m, col, y0 = 0) => { for (let x = x0; x < x1; x += VOX) for (let z = z0; z < z1; z += VOX) for (let y = y0; y < y1; y += VOX) w.set(w.ci(x + 0.1), Math.round(y / VOX), w.ck(z + 0.1), y === 0 && m === P ? MAT.FOUND : m, y === 0 && m === P ? COL.deep : col, false); };
  // barbecue shed behind the pool: posts all around, stepped tile roof, brick grill and a bench
  const lean = (ox, z0, z1, y) => { for (let i = 0; i < 7; i++) { const x = ox - i * 0.5, h = y + (i >> 1) * 0.5; yard(x, z0, x + 0.5, z1, h + 0.5, MAT.TILE, COL.tile, h - (i && !(i % 2) ? 0.5 : 0)); } };
  for (const z of [-21.5, -19, -16.5]) { yard(-16, z, -15.5, z + 0.5, 2.5, W, COL.wood); yard(-18.5, z, -18, z + 0.5, 4, W, COL.wood); }
  yard(-16, -21.5, -15.5, -16, 3, W, COL.wood, 2.5); lean(-15.5, -21.5, -16, 3);
  yard(-18.5, -21, -17.5, -19.5, 1.5, MAT.BRICK, null); yard(-18.5, -21, -18, -20, 3, MAT.BRICK, null, 1.5); yard(-18.5, -18.5, -17.5, -16.5, 1, W, COL.wood2, 0.5); yard(-18.5, -17, -17.5, -16.5, 0.5, W, COL.wood2); yard(-18.5, -18.5, -17.5, -18, 0.5, W, COL.wood2);
  // tool house near the pitch
  yard(15.5, -20, 18.5, -19.5, 2.5, P, 0xe2b089); yard(15.5, -17, 18.5, -16.5, 2.5, P, 0xe2b089); yard(18, -19.5, 18.5, -17, 2.5, P, 0xe2b089); yard(15.5, -19.5, 16, -17, 3, P, 0xe2b089);
  for (let y = 0; y < 4; y++) for (const z of [-18.5, -18]) w.set(w.ci(18.1), y, w.ck(z + 0.1), 0); lean(18.5, -20, -16.5, 2.5);
  // brick curb of the flower bed in front of the porch
  for (const [x0, z0, x1, z1] of [[-2.5, -9.5, 0.5, -8.5], [2.5, -9.5, 7, -8.5]]) { yard(x0, z1 - 0.5, x1, z1, 0.5, MAT.BRICK, null); yard(x0, z0, x0 + 0.5, z1, 0.5, MAT.BRICK, null); yard(x1 - 0.5, z0, x1, z1, 0.5, MAT.BRICK, null); }
}

// ---------- models hanging on the blocks ----------
// a 1 x 1 m piece of colonial roof: boards and rafters below, rows of half-round clay tiles above (they run along x)
const panelGeo = () => {
  const g = new THREE.Group(), L = 1.118;
  B(g, L, 0.04, 1, COL.wood2, 0, -0.03, 0); for (const z of [-0.25, 0.25]) B(g, L, 0.09, 0.07, COL.wood, 0, -0.09, z);
  B(g, L, 0.03, 1, 0xa85c40, 0, 0.005, 0);
  for (let q = 0; q < 4; q++) for (let s = 0; s < 3; s++) {
    const o = put(g, new THREE.CylinderGeometry(0.098, 0.115, L / 3 + 0.05, 7, 1, true, 0, Math.PI), [0xd98a66, 0xcf7d5a, 0xe29a76, 0xc4714f][(q * 5 + s * 3) % 4], -L / 2 + (s + 0.5) * L / 3, 0.012 + 0.012, -0.375 + q * 0.25);
    o.rotation.set(0, 0, -Math.PI / 2); o.rotation.order = 'ZXY'; o.rotation.set(0, -Math.PI / 2 + Math.PI / 2, Math.PI / 2);
  }
  return bake(g);
};
const capGeo = () => { const g = new THREE.Group(); for (let s = 0; s < 3; s++) C(g, 0.15, 0.17, 0.38, s % 2 ? 0xd98a66 : 0xc4714f, 0, 0, -0.333 + s * 0.333, 'z', 9); return bake(g); };
const boardGeo = () => { const g = new THREE.Group(); B(g, 1.13, 0.2, 0.06, COL.wood, 0, -0.1, 0); B(g, 0.1, 0.12, 0.3, COL.wood, 0, -0.16, -0.12); return bake(g); };
// arched window: white frame, panes, and a white grille standing off the wall
const winGeo = (W, H, door) => {
  const g = new THREE.Group(), rise = Math.min(0.5, W * 0.28), path = (o, m) => { o.moveTo(m, 0); o.lineTo(m, H - rise); o.quadraticCurveTo(W / 2, H + rise * 0.9 - m * 1.6, W - m, H - rise); o.lineTo(W - m, 0); o.lineTo(m, 0); };
  const s = new THREE.Shape(), h = new THREE.Path(); path(s, 0); path(h, 0.1); s.holes.push(h);
  put(g, new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 10 }), COL.frame, 0, 0, 0);
  if (door) { for (const x of [0.1, W - 0.4]) { B(g, 0.3, H - rise, 0.05, COL.white, x + 0.15, (H - rise) / 2, 0.1); for (const [y, c] of [[0.5, 0x7a2f2a], [1.1, 0x2f7a5a], [1.6, 0x2f5f9a]]) B(g, 0.2, 0.42, 0.06, c, x + 0.15, y, 0.1); } B(g, W, 0.08, 0.08, COL.white, W / 2, H - rise, 0.06); return bake(g); }
  B(g, W + 0.12, 0.07, 0.24, COL.white, W / 2, 0, 0.1); B(g, 0.06, H - 0.2, 0.05, COL.white, W / 2, H / 2, 0.03); for (const y of [H * 0.36, H - rise]) B(g, W, 0.05, 0.05, COL.white, W / 2, y, 0.03);
  for (const x of [-0.24, W + 0.24]) { B(g, 0.44, H - rise, 0.06, COL.frame, x, (H - rise) / 2, 0.06); for (let y = 0.15; y < H - rise - 0.1; y += 0.14) B(g, 0.34, 0.05, 0.03, 0x4a80c4, x, y, 0.1); } // open shutters
  return bake(g);
};
const palmGeo = () => {
  const g = new THREE.Group(); let p = V3(0, 0, 0);
  for (let i = 0; i < 9; i++) { const q = V3(0.012 * i * i * 0.5, (i + 1) * 0.62, 0); bar(g, p, q, 0.095 - i * 0.005, i % 2 ? 0x8f8a78 : 0x7a7564, 7); p = q; }
  bar(g, p, V3(p.x + 0.05, p.y + 0.7, 0), 0.075, 0x7fa04a, 7); p = V3(p.x + 0.05, p.y + 0.6, 0);
  for (let a = 0; a < 11; a++) {
    const n = a * 2.4, el = a < 4 ? 1.0 : a < 8 ? 0.5 : 0.1, len = 2.3, col = a === 9 ? 0x8f9a3c : a % 3 ? 0x4f8f35 : 0x6aa53c; let c = p.clone(), e = el;
    for (let s = 0; s < 6; s++) {
      const dir = V3(Math.cos(n) * Math.cos(e), Math.sin(e), Math.sin(n) * Math.cos(e)), q = c.clone().addScaledVector(dir, len / 6), side = V3(-Math.sin(n), 0, Math.cos(n)), wd = 0.42 * Math.sin((s + 1.2) / 7.4 * Math.PI) + 0.08;
      for (const sd of [-1, 1]) { const v = [c, q, q.clone().addScaledVector(side, sd * wd).add(V3(0, -wd * 0.55, 0)), c.clone().addScaledVector(side, sd * wd).add(V3(0, -wd * 0.55, 0))], bg = new THREE.BufferGeometry(); const t = (A, D, E, F) => [A, D, E, A, E, F]; const L = [...t(...v), ...t(v[0], v[3], v[2], v[1])]; bg.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(o => [o.x, o.y, o.z]), 3)); bg.computeVertexNormals(); put(g, bg, col, 0, 0, 0); }
      c = q; e -= 0.3;
    }
  }
  return bake(g);
};
const crown = (list, trunk, cols) => () => { const g = new THREE.Group(); bar(g, V3(0, 0, 0), V3(0, trunk, 0), 0.11, 0x6b4a2f, 7); list.forEach(([x, y, z, r], i) => { const o = put(g, new THREE.IcosahedronGeometry(r, 1), cols[i % cols.length], x, y, z), q = o.geometry.attributes.position; for (let k = 0; k < q.count; k++) { const f = 1 + 0.16 * Math.sin(q.getX(k) * 9 + q.getY(k) * 7) * Math.cos(q.getZ(k) * 8); q.setXYZ(k, q.getX(k) * f, q.getY(k) * f, q.getZ(k) * f); } o.geometry.computeVertexNormals(); }); return bake(g); };
const spikyGeo = () => { const g = new THREE.Group(); for (const [x, y, z] of [[-0.9, 2.2, 0.1], [-0.4, 3, -0.3], [0.3, 3.4, 0.2], [0.9, 2.6, -0.1], [0, 2.4, 0.5]]) { bar(g, V3(0, 0, 0), V3(x, y, z), 0.05, 0x8a7a62, 5); for (let a = 0; a < 16; a++) { const n = a * 2.4, e = 1.2 - a * 0.14; const o = put(g, new THREE.ConeGeometry(0.05, 0.75, 3), a % 2 ? 0xd3d66a : 0x9fb23a, 0, 0, 0), dir = V3(Math.cos(n) * Math.cos(e), Math.sin(e), Math.sin(n) * Math.cos(e)); o.position.set(x, y, z).addScaledVector(dir, 0.36); o.quaternion.setFromUnitVectors(UP, dir); } } return bake(g); };

export class Sobrado extends Vapor {
  buildLoco() {} buildWheel() {}
  damage() { return false; }
  // instances of one model that vanish (with chips) when the block they sit on is gone
  hang(key, make, list, chip) {
    const m = this.inst(geo(key, make), list.length, this.matte), M = new THREE.Matrix4(), c = new THREE.Color(); this.mirror(m);
    list.forEach((o, i) => {
      m.setMatrixAt(i, M.compose(o.p, o.q || new THREE.Quaternion(), V3(1, 1, 1))); if (chip) m.setColorAt(i, c.setScalar(o.dim || R(0.86, 1.08)));
      this.skin.push({ m, i, p: V3(-o.p.x, o.p.y, o.p.z), cells: o.cells, chip: chip || COL.white });
    });
    return m;
  }
  // the house is drawn mirrored: its ornaments live in a group flipped in x
  mirror(m) { if (!this.mir) { this.mir = new THREE.Group(); this.mir.scale.x = -1; this.group.add(this.mir); } this.mir.add(m); }
  cell(u, j, d) { return worldToCell(X(27 - u) + 0.25, j * VOX + 0.25, Z(d) - 0.25); }

  buildOrnaments() {
    this.skin = this.skin || [];
    const w = this.g.world, Q = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a), ZA = V3(0, 0, 1), tilt = Math.atan(0.5);
    const top = (u, d) => { const uu = Math.max(0, Math.min(27, u)), dd = Math.max(0, Math.min(D1, d)); for (let j = 23; j >= TOP; j--) { const c = this.cell(uu, j, dd); if (w.mat[c]) return c; } return -1; };
    const tiles = [], caps = [], boards = [];
    const plane = (H, c) => (TOP + 1 + H(c)) * VOX + 0.05;
    const rows = (H, d0, d1) => {
      for (let d = d0; d < d1; d += 2) for (let c = -1; c <= 29; c += 2) {
        const s = Math.sign(H(c + 0.5) - H(c - 0.5)); // +1: rises to the right
        tiles.push({ p: V3(X(c), plane(H, c), Z(d + 1)), q: Q(ZA, s * tilt), cells: [top(c - 1, Math.min(d, d1 - 1)), top(c, Math.min(d + 1, d1 - 1))].filter(q => q >= 0) });
      }
    };
    rows(back, -2, 23);
    const edge = (H, d, u0, u1) => { for (let c = u0; c <= u1; c += 2) { const s = Math.sign(H(c + 0.5) - H(c - 0.5)); boards.push({ p: V3(X(c), plane(H, c) - 0.02, Z(d)), q: Q(ZA, s * tilt), cells: [top(c, d)], dim: 1 }); } };
    edge(back, -2, -1, 29); edge(back, 23, -1, 29);
    for (const [c, H, d0, d1] of [[14, back, -2, 22]]) for (let d = d0; d < d1; d += 2) caps.push({ p: V3(X(c), plane(H, c) + 0.02, Z(d + 1)), cells: [top(c, d + 1)] });
    for (const [ox, z0, z1, y] of [[-15.5, -21.5, -16, 3], [18.5, -20, -16.5, 2.5]]) for (let z = z0 + 0.5; z < z1; z += 1) for (let i = 0; i < 4; i++) { const x = Math.max(ox - 2.95, ox - i), zz = Math.min(z, z1 - 0.5); tiles.push({ p: V3(-x, y + 0.55 + (ox + 0.5 - x) * 0.5, zz), q: Q(ZA, tilt), cells: [worldToCell(Math.max(ox - 2.9, x - 0.2), y + 0.2 + Math.min(3, i) * 0.5, zz)].filter(c => w.mat[c]) }); }
    this.hang('sTile', panelGeo, tiles, COL.tile); this.hang('sCap', capGeo, caps, COL.tile); this.hang('sBoard', boardGeo, boards, COL.wood);
    // windows and door
    const win = (key, W, H, list, door) => this.hang(key, () => winGeo(W, H, door), list.map(([u, j, d]) => ({ p: V3(X(u), j * VOX, Z(d) + 0.0), cells: [this.cell(u - 1, j + 1, d), this.cell(u + Math.round(W / VOX), j + 1, d), this.cell(u, j - 1, d), this.cell(u + 1, j + Math.round(H / VOX), d)].filter(c => w.mat[c]) })));
    win('sW2', 2, 1.75, [[9, 8, 4], [15, 8, 4]]); win('sW1', 2, 2.1, [[9, 1, 4]]); win('sW3', 1.5, 1.6, [[2, 2, 4]]); win('sDoor', 1, 2.55, [[16, 0, 4]], true);
    const side = (key, list, W, H) => this.hang(key, () => winGeo(W, H), list.map(([left, d, j]) => ({ p: V3(left ? X(0) : X(28), j * VOX, left ? Z(d + W / VOX) : Z(d)), q: Q(UP, left ? -Math.PI / 2 : Math.PI / 2), cells: [this.cell(left ? 0 : 27, j - 1, d), this.cell(left ? 0 : 27, j + 1, d - 1), this.cell(left ? 0 : 27, j + 1, d + W / VOX)].filter(c => w.mat[c]) })));
    side('sW4', [[1, 8, 2], [1, 17, 2], [0, 16, 2], [1, 6, 8], [0, 6, 8], [1, 15, 8]], 1.5, 1.6);
    // stone arches between the pillars
    const rk = this.rockMat || (this.rockMat = cacheRock(this.g.texs));
    for (const [u, n] of [[1, 6], [8, 6], [15, 5], [21, 6]]) {
      const W = n * VOX, g2 = geo('sArch' + n, () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(W * 0.06, 0.62, W / 2, 0.66); s.quadraticCurveTo(W * 0.94, 0.62, W, 0); s.lineTo(W, 0.8); s.lineTo(0, 0.8); s.lineTo(0, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.56, bevelEnabled: false, curveSegments: 12 }); });
      const m = new THREE.InstancedMesh(g2, rk, 1); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.mirror(m); const p = V3(X(u), 1.72, Z(1) - 0.02); m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
      this.skin.push({ m, i: 0, p: V3(-p.x - W / 2, p.y + 0.6, p.z + 0.3), cells: [u, u + n - 1, u + (n >> 1)].map(q => this.cell(q, 5, 0)), chip: 0xc9ab7e });
    }
    // balcony rails, attic window
    const rails = []; for (let u = 8; u < 20; u += 2) rails.push({ p: V3(X(u + 1), 3.5, Z(0) - 0.12), cells: [this.cell(u, 7, 0), this.cell(u + 1, 7, 0)] });
    this.hang('sRail', () => { const g = new THREE.Group(); for (const x of [-0.45]) B(g, 0.1, 1.05, 0.1, COL.white, x, 0.52, 0); B(g, 1, 0.09, 0.09, COL.white, 0, 1.02, 0); for (let x = -0.3; x < 0.5; x += 0.2) B(g, 0.05, 0.5, 0.05, COL.white, x, 0.76, 0); return bake(g); }, rails, COL.wood);
    win('sAttic', 1, 1.45, [[13, 13, 4]]);
  }

  buildDecor() {
    this.buildPool(); this.buildToys(); this.soft = []; this.skin = this.skin || [];
    const M = new THREE.Matrix4();
    const add = (key, make, list, color, r = 0.4) => { const m = this.inst(geo(key, make), list.length, this.matte); list.forEach(([x, y, z, s, a], i) => { m.setMatrixAt(i, M.compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, a === undefined ? R(0, 6) : a), V3(s, s, s))); this.soft.push({ m, i, p: V3(x, y + r, z), color }); }); };
    this.matte.side = THREE.DoubleSide;
    add('sPalm', palmGeo, [[3.6, 0, -1.6, 0.85], [6.6, 0, -3.8, 1], [5, 0, 1.2, 0.78], [9.4, 0, -8.5, 0.95], [-9, 0, -14.9, 0.9], [-20.2, 0, -14.4, 1], [-20.2, 0, -8.6, 0.82]], 0x4f8f35, 1.2);
    add('sMango', crown([[0, 3.3, 0, 1.25], [0.9, 2.9, 0.4, 0.85], [-0.9, 3, -0.3, 0.9], [0.1, 3.9, -0.4, 0.85]], 2.6, [0x35682c, 0x427a33, 0x2d5c28]), [[8.6, 0, 1.4, 0.85], [11, 0, -20.5, 1.15], [-11.5, 0, -20, 1.1], [21.6, 0, -14, 1], [-21.2, 0, -2.6, 0.95]], 0x3f7a34, 1);
    add('sCacau', crown([[0, 1.9, 0, 0.85], [0.6, 1.5, 0.3, 0.6], [-0.7, 1.6, 0.2, 0.65], [0, 2.4, -0.2, 0.6]], 1.4, [0x4c8a3a, 0x5b9a3e, 0x3f7a34]), [[6.2, 0, -9, 0.95]], 0x4c8a3a, 1);
    add('sSpiky', spikyGeo, [[-2, 0, -9, 0.8], [7.8, 0, -11.5, 1]], 0xb7c63a, 1);
    const bush = [], lime = [];
    for (let z = 1.8; z > -9.4; z -= 0.55) lime.push([-7.2, 0, z, R(0.36, 0.46)]);
    for (const [x, z] of [[-1.2, -9], [-0.4, -9], [3.2, -9], [4, -9], [4.8, -9], [7.9, -13], [7.9, -15], [7.9, -20], [3, 1.6], [6.2, 0.2], [-8.4, -16], [19.4, -16.4], [14.8, -20.2]]) bush.push([x, 0, z, R(0.42, 0.6)]);
    const ball = c => () => { const g = new THREE.Group(); for (const [x, y, z, r] of [[0, 0.8, 0, 0.8], [0.5, 0.6, 0.3, 0.55], [-0.5, 0.55, -0.25, 0.55]]) put(g, new THREE.IcosahedronGeometry(r, 1), c, x, y, z); return bake(g); };
    add('sBush', ball(0x5a8f3a), bush, 0x5a8f3a); add('sLime', ball(COL.lime), lime, COL.lime);
    add('sFlower', () => { const g = new THREE.Group(); for (let i = 0; i < 9; i++) put(g, new THREE.IcosahedronGeometry(0.09, 0), i % 2 ? 0xd8489a : 0xf0a3c8, Math.cos(i * 2.4) * 0.55, 0.75 + (i % 3) * 0.2, Math.sin(i * 2.4) * 0.55); return bake(g); }, [[-0.8, 0, -8.9, 0.8, 0], [3.6, 0, -8.9, 0.8, 1], [4.6, 0, -8.9, 0.9, 2], [6.2, 0, 0.2, 0.9, 0]], 0xd8489a);
  }

  // ---------- pool: a hole in the ground with a tiled shell, and a sheet of water that really ripples ----------
  buildPool() {
    const g = this.g, T = g.terrain, P = this.pool = { level: LEVEL, target: LEVEL, hp: 100, h: new Float32Array(NW * ND), v: new Float32Array(NW * ND), f: new Float32Array(NW * ND), ice: new Float32Array(NW * ND), cold: 0 };
    const look = this.look = new WaterLook([PX0, PX1, PZ0, PZ1], NW, g.sky.material.uniforms); this.spray = new Spray(); this.group.add(this.spray.points);
    const pos = T.geo.attributes.position;
    for (let k = 0; k < T.n; k++) for (let i = 0; i < T.n; i++) { const x = i * T.res - T.size / 2, z = k * T.res - T.size / 2; if (x >= PX0 && x <= PX1 && z >= PZ0 && z <= PZ1) { const id = i + k * T.n; T.h[id] = FLOOR - 0.08; pos.setY(id, FLOOR - 0.08); } }
    pos.needsUpdate = true; T.geo.computeVertexNormals();
    const tileM = look.patch((() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#e8f6f8'; c.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = `hsl(${R(190, 200)},${R(55, 70)}%,${R(60, 74)}%)`; c.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29); }
      const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, envMapIntensity: 0.5 });
    })());
    this.tileM = tileM;
    this.shell = new THREE.Group(); this.group.add(this.shell);
    const quad = (w, h, x, y, z, rx, ry) => { const q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.8, uv.getY(i) * h * 0.8); const m = new THREE.Mesh(q, tileM); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; this.shell.add(m); };
    const W = PX1 - PX0, D = PZ1 - PZ0, cx = (PX0 + PX1) / 2, cz = (PZ0 + PZ1) / 2, H = 0.08 - FLOOR, my = (0.08 + FLOOR) / 2;
    quad(W, D, cx, FLOOR, cz, -Math.PI / 2, 0); quad(W, H, cx, my, PZ0, 0, 0); quad(W, H, cx, my, PZ1, 0, Math.PI); quad(D, H, PX0, my, cz, 0, Math.PI / 2); quad(D, H, PX1, my, cz, 0, -Math.PI / 2);
    const rim = this.mesh(geo('pRim', () => { const G = new THREE.Group(), c = 0xe9e2d2; for (const s of [-1, 1]) { B(G, W + 1.5, 0.1, 0.78, c, cx, 0.04, cz + s * (D / 2 + 0.37)); B(G, 0.78, 0.1, D, c, cx + s * (W / 2 + 0.37), 0.04, cz); } for (const z of [cz - 0.35, cz + 0.35]) { bar(G, V3(PX0 + 0.12, FLOOR + 0.4, z), V3(PX0 + 0.12, 0.8, z), 0.03, 0xd8dde3, 8); bar(G, V3(PX0 + 0.12, 0.8, z), V3(PX0 - 0.45, 0.1, z), 0.03, 0xd8dde3, 8); } for (let i = 0; i < 4; i++) bar(G, V3(PX0 + 0.12, -0.2 - i * 0.32, cz - 0.35), V3(PX0 + 0.12, -0.2 - i * 0.32, cz + 0.35), 0.025, 0xd8dde3, 6); return bake(G); }), this.matte); this.shell.add(rim);
    const wg = new THREE.PlaneGeometry(W, D, NW - 1, ND - 1); wg.rotateX(-Math.PI / 2);
    wg.attributes.position.setUsage(THREE.DynamicDrawUsage); this.water = new THREE.Mesh(wg, look.surface); this.water.frustumCulled = false;
    this.water.position.set(cx, LEVEL, cz); this.water.renderOrder = 1; this.group.add(this.water);
  }
  dispose() { super.dispose(); if (this.water) { this.water.geometry.dispose(); this.look.dispose(); this.spray.dispose(); this.tileM.map.dispose(); this.tileM.dispose(); } }
  inPool(p, m = 0) { return p.x > PX0 - m && p.x < PX1 + m && p.z > PZ0 - m && p.z < PZ1 + m; }
  waterAt(x, z) { const i = Math.round((x - PX0) / (PX1 - PX0) * (NW - 1)), k = Math.round((z - PZ0) / (PZ1 - PZ0) * (ND - 1)); return this.pool.level + (i >= 0 && k >= 0 && i < NW && k < ND ? this.pool.h[i + k * NW] : 0); }
  foam(x, z, r, a) { const f = this.pool.f; for (let k = 0; k < ND; k++) for (let i = 0; i < NW; i++) { const dx = PX0 + i * DX - x, dz = PZ0 + k * DX - z, q = (dx * dx + dz * dz) / (r * r); if (q < 3) { const c = i + k * NW; f[c] = Math.min(1.3, f[c] + a * Math.exp(-q)); } } }
  // ---- things that touch the water ----
  cross(o, dir, len) { if (!this.wet || dir.y > -0.01) return null; const t = (this.pool.level - o.y) / dir.y; if (t < 0 || t > len) return null; const p = o.clone().addScaledVector(dir, t); return this.inPool(p) ? p : null; } // where a ray meets the water
  // a shot along a ray: where it goes through the surface, a jet of water and a trail of bubbles down to the bottom
  shot(o, dir, len, s, hot) {
    const p = this.cross(o, dir, len); if (!p) return false; const t = p.distanceTo(o);
    const i = Math.round((p.x - PX0) / DX) + Math.round((p.z - PZ0) / DX) * NW; if (this.pool.ice[i] > 0.3) { this.crackIce(p, 0.5 + s * 0.6); }
    this.splash(p, s); this.jet(p, s); const deep = Math.min(len - t, (p.y - FLOOR) / -dir.y); for (let k = 0; k < 3 + s * 7; k++) this.bubbles(p.clone().addScaledVector(dir, Math.random() * deep), 1);
    if (hot) for (let k = 0; k < 26; k++) this.spray.add(p.x + R(-0.6, 0.6), p.y + 0.1, p.z + R(-0.6, 0.6), R(-1, 1), R(2, 7), R(-1, 1), R(0.8, 1.8), R(1.2, 2.6), 0.9); // steam
    return true;
  }
  jet(p, s) { const n = Math.round(8 + s * 16), y = this.waterAt(p.x, p.z); for (let i = 0; i < n; i++) this.spray.add(p.x + R(-0.04, 0.04), y, p.z + R(-0.04, 0.04), R(-0.35, 0.35), R(0.35, 1) * (3 + s * 4.5), R(-0.35, 0.35), R(0.03, 0.06 + s * 0.025), R(0.8, 1.7)); } // thin column, like a bullet makes
  bubbles(p, n) { if (!this.wet) return; for (let i = 0; i < n; i++) { const o = this.spray, y = Math.max(FLOOR + 0.05, p.y + R(-0.1, 0.1)); o.add(p.x + R(-0.12, 0.12), y, p.z + R(-0.12, 0.12), 0, 0, 0, R(0.02, 0.06), 4); o.p[o.p.length - 1].up = R(0.7, 1.5); } }
  // a projectile this frame: splash going in, drag and bubbles below
  enter(p, was, dt) {
    if (!this.wet || !this.inPool(p.pos)) { p._in = false; return; }
    const big = { duck: 2.1, wreck: 0.4, anvil: 0.4, nuke: 0.5, meteor: 0.6, gbu: 0.4 }[p.type] || 0.1, y = this.waterAt(p.pos.x, p.pos.z), low = p.pos.y - big;
    if (low > y) { if (p._in) { p._in = false; if (p.vel.y > 2) this.splash(p.pos, big > 1 ? 1.45 : 0.4); } return; }
    if (!p._in) { p._in = true; const s = { rock: 0.55, ball: 0.4, grenade: 0.6, chicken: 0.9, holy: 0.8, c4: 0.5, cannonball: 1.45, wreck: 2.2, anvil: 2.2, nuke: 1.9, duck: 3, rocket: 1.2, meteor: 2, gbu: 2, hole: 0.5, grav: 0.5, twister: 0.5 }[p.type] || 0.5; this.splash(p.pos, s); if (s < 1.5) this.jet(p.pos, s * 0.8); if (p.type !== 'duck' && p.type !== 'gbu' && p.type !== 'meteor') p.vel.multiplyScalar(p.type === 'rocket' ? 0.3 : 0.42); }
    if (p.type === 'duck' || p.type === 'gbu' || p.type === 'meteor') return;
    const under = p.pos.y < y; if (p.type === 'rocket') { if (p.thrust) { p.thrust.stop(); p.thrust = null; } p.wet = (p.wet || 0) + dt; this.bubbles(p.pos, 3); if (p.wet > 0.16) { this.g.explode(p.pos.clone(), 1.6, 4.4, { source: 'rocket' }); p.dead = p.exploded = true; } p.vel.multiplyScalar(Math.exp(-3 * dt)); return; }
    if (!under) return; const float = p.type === 'chicken'; p.vel.multiplyScalar(Math.exp(-(float ? 2.6 : 3.2) * dt)); p.vel.y += (float ? 26 : 8) * dt; if (p.rolling) p.rolling = p.pos.y < FLOOR + 0.3;
    if (Math.random() < dt * 14) this.bubbles(p.pos, 1); if (float && Math.random() < dt * 8) this.press(p.pos.x, p.pos.z, 0.3, 0.5);
  }
  electric(p, k) { const lev = this.pool.level; for (let i = 0; i < 16; i++) { const a = R(0, 6.283), r = R(0.5, 3.4), q = V3(Math.max(PX0, Math.min(PX1, p.x + Math.cos(a) * r)), lev + 0.06, Math.max(PZ0, Math.min(PZ1, p.z + Math.sin(a) * r))); this.g.later(R(0, 0.35), () => this.g.fx.tracer(V3(p.x + R(-0.5, 0.5), lev + 0.06, p.z + R(-0.5, 0.5)), q, 0.03, 0.09, 0x9fd8ff)); } this.foam(p.x, p.z, 1.4, 0.8 * k); }
  // tornado, black hole, antigravity, flying saucer: lift the water toward a point (y1), swirling
  pull(c, r, k, dt, y1, reach = 16) {
    if (!this.wet || !this.inPool(c, r)) return; const x = Math.max(PX0 + 0.3, Math.min(PX1 - 0.3, c.x)), z = Math.max(PZ0 + 0.3, Math.min(PZ1 - 0.3, c.z)); if (c.y - this.pool.level > reach + 3) return;
    this.press(x, z, Math.min(1.6, r * 0.55), -9 * k * dt); this.foam(x, z, r * 0.7, dt * 1.6 * k); const y = this.pool.level, h = Math.max(2, Math.min(reach, y1 - y)); this.pullT = (this.pullT || 0) + dt * 90 * k;
    while (this.pullT > 1) { this.pullT--; const a = R(0, 6.283), q = r * 0.75 * Math.sqrt(Math.random()), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (!this.inPool({ x: px, z: pz })) continue; const v = Math.sqrt(2 * 11 * h) * R(0.7, 1.05), T = v / 11; this.spray.add(px, this.waterAt(px, pz) + 0.05, pz, (x - px) / T - Math.sin(a) * 2, v, (z - pz) / T + Math.cos(a) * 2, Math.random() < 0.12 ? R(0.3, 0.6) : R(0.03, 0.09), T * 1.9, 0.1); }
  }
  breeze(at, d) { if (!this.wet) return; for (let i = 0; i < 26; i++) this.press(R(PX0, PX1), R(PZ0, PZ1), 0.4, R(-1.1, 1.1)); for (let i = 0; i < 60; i++) { const x = R(PX0, PX1), z = R(PZ0, PZ1); this.spray.add(x, this.pool.level + 0.05, z, d.x * R(2, 6), R(0.6, 2), d.z * R(2, 6), R(0.02, 0.05), 1); } } // a jet passing low
  freeze(o, dir, len, r) {
    const p = this.cross(o, dir, len); if (!p) return false;
    const I = this.pool.ice; for (let k = 0; k < ND; k++) for (let i = 0; i < NW; i++) { const q = Math.hypot(PX0 + i * DX - p.x, PZ0 + k * DX - p.z) / r; if (q < 1.5) { const c = i + k * NW; I[c] = Math.min(1, I[c] + Math.exp(-q * q * 2) * 0.35); } }
    this.pool.cold = 9; this.spray.add(p.x, p.y + 0.1, p.z, R(-0.4, 0.4), R(0.6, 1.4), R(-0.4, 0.4), R(0.4, 0.8), 0.9, 1); if ((this.iceT || 0) <= 0) { this.iceT = 0.35; this.g.audio.play('glasshit', { pos: p, vol: 0.5, rate: R(0.6, 0.8) }); } return true;
  }
  crackIce(p, r) { const I = this.pool.ice; let n = 0; for (let k = 0; k < ND; k++) for (let i = 0; i < NW; i++) { const c = i + k * NW; if (I[c] > 0.2 && Math.hypot(PX0 + i * DX - p.x, PZ0 + k * DX - p.z) < r) { I[c] = 0; n++; } } if (n) { for (let i = 0; i < Math.min(24, n * 2); i++) this.g.fx.shard(V3(p.x + R(-r, r) * 0.6, this.pool.level + 0.1, p.z + R(-r, r) * 0.6), V3(R(-3, 3), R(2, 6), R(-3, 3))); this.g.audio.play('glassbreak', { pos: p, vol: 0.7, rate: R(0.8, 1) }); } }
  underwater(p) { return this.wet && this.inPool(p, 0.5) && p.y < this.pool.level + 0.5; }
  press(x, z, r, a) { // push the surface down (or up): the waves do the rest
    const P = this.pool; for (let k = 0; k < ND; k++) for (let i = 0; i < NW; i++) { const dx = PX0 + i / (NW - 1) * (PX1 - PX0) - x, dz = PZ0 + k / (ND - 1) * (PZ1 - PZ0) - z, q = (dx * dx + dz * dz) / (r * r); if (q < 4) P.v[i + k * NW] -= a * Math.exp(-q); }
  }
  get wet() { return this.pool.level > FLOOR + 0.15; }
  splash(p, s) { // s: 0.2 a pebble ... 3 a rocket
    if (!this.wet || !this.inPool(p)) return false;
    const y = this.waterAt(p.x, p.z), q = V3(p.x, y + 0.1, p.z), S = this.spray, big = s > 1.5;
    if (big && this.pool.cold > 0) this.crackIce(p, 0.8 + s);
    this.press(p.x, p.z, big ? 0.7 + s * 0.22 : 0.2 + s * 0.28, big ? -2.6 - s * 1.2 : 1.8 + s * 2.6); this.foam(p.x, p.z, big ? 0.7 + s * 0.55 : 0.22 + s * 0.4, big ? 1.3 : 0.7 + s * 0.5);
    const ring = big ? 90 : Math.round(8 + s * 26), up = big ? 4.5 + s * 1.6 : 1.8 + s * 2.6;
    for (let i = 0; i < ring; i++) { const a = i / ring * 6.283 + R(-0.1, 0.1), o = R(0.5, 1.15) * (big ? 2.6 + s * 0.5 : 0.7 + s * 1.3); S.add(p.x + Math.cos(a) * 0.15, y + 0.05, p.z + Math.sin(a) * 0.15, Math.cos(a) * o, R(0.55, 1) * up, Math.sin(a) * o, R(0.03, 0.05 + s * 0.015), R(1, 2)); } // crown
    if (big) { // a column of water shoots up and rains back
      for (let i = 0; i < 620; i++) { const a = R(0, 6.283), r = Math.sqrt(Math.random()) * 0.8; S.add(p.x + Math.cos(a) * r, y + R(0, 0.4), p.z + Math.sin(a) * r, Math.cos(a) * R(0, 1.7), R(3, 8 + s * 2.2), Math.sin(a) * R(0, 1.7), 0.025 + 0.075 * Math.random() ** 3, R(1.4, 2.6)); }
      for (let i = 0; i < 60; i++) { const a = R(0, 6.283), r = Math.random() * 0.7; S.add(p.x + Math.cos(a) * r, y + R(0, 0.6), p.z + Math.sin(a) * r, Math.cos(a) * R(0.2, 2), R(1.5, 7 + s * 2.2), Math.sin(a) * R(0.2, 2), R(0.7, 1.5), R(0.9, 1.9), 0.8); }
    } else for (let i = 0; i < 5 + s * 8; i++) S.add(p.x, y + 0.1, p.z, R(-0.5, 0.5), R(1, 2.4 + s * 2.6), R(-0.5, 0.5), R(0.22, 0.32 + s * 0.3), R(0.35, 0.8), 1.2);
    if ((this.spT || 0) <= 0 || s > 1.5) { this.spT = 0.09; this.g.audio.play('splash', { pos: q, vol: Math.min(1, 0.3 + s * 0.35), idx: s > 0.9 ? 2 : s > 0.4 ? 1 : 0, rate: s > 1.5 ? 0.7 : R(0.9, 1.15), ref: 12 }); }
    return true;
  }
  drain() { if (this.pool.target < LEVEL) return; this.pool.target = FLOOR - 0.05; this.g.toast('A PISCINA RACHOU!'); this.g.audio.play('drain', { pos: V3((PX0 + PX1) / 2, 0, (PZ0 + PZ1) / 2), vol: 0.8, ref: 14 }); this.g.addMoney(35000, V3((PX0 + PX1) / 2, 0.5, (PZ0 + PZ1) / 2)); }

  // the supreme punch goes by. at(p, margin): has the front passed over this point? The water leaves with the ground around it
  swept(at, dir) {
    if (this.blown) return; const g = this.g, P = this.pool, q = V3(0, 0, 0); let hit = 0, near = 0;
    for (let i = 0; i <= 6; i++) for (let k = 0; k <= 6; k++) { q.set(PX0 + (PX1 - PX0) * i / 6, 0, PZ0 + (PZ1 - PZ0) * k / 6); if (at(q)) hit++; if (at(q, 2.5)) near++; }
    if (!hit) { if (near && this.wet) this.drain(); return; }
    this.blown = true; const wet = this.wet;
    if (wet) {
      const S = this.spray; for (let i = 0; i < 1100; i++) { const v = R(10, 34); S.add(R(PX0, PX1), R(FLOOR, P.level + 0.3), R(PZ0, PZ1), dir.x * v + R(-5, 5), R(3, 15), dir.z * v + R(-5, 5), 0.03 + 0.1 * Math.random() ** 2, R(1.4, 2.8)); }
      for (let i = 0; i < 90; i++) { const v = R(8, 26); S.add(R(PX0, PX1), P.level, R(PZ0, PZ1), dir.x * v + R(-3, 3), R(2, 11), dir.z * v + R(-3, 3), R(0.9, 2.2), R(0.8, 1.7), 0.7); }
      g.audio.play('splash', { pos: V3((PX0 + PX1) / 2, 0, (PZ0 + PZ1) / 2), vol: 1, idx: 2, rate: 0.6, ref: 16 }); if (P.target >= LEVEL) g.addMoney(35000, V3((PX0 + PX1) / 2, 0.5, (PZ0 + PZ1) / 2));
    }
    P.level = P.target = FLOOR - 0.05; P.ice.fill(0); this.water.visible = false; this.shell.visible = false; g.fx.chipsBurst(V3((PX0 + PX1) / 2, 0.2, (PZ0 + PZ1) / 2), 40, 0x7cc4d8, 14, 0.18);
    const T = g.terrain, C = T.geo.attributes.color; for (let k = 0; k < T.n; k++) for (let i = 0; i < T.n; i++) { const x = i * T.res - T.size / 2, z = k * T.res - T.size / 2; if (x >= PX0 - 0.3 && x <= PX1 + 0.3 && z >= PZ0 - 0.3 && z <= PZ1 + 0.3) { const n = R(0.62, 0.76); C.setXYZ(i + k * T.n, n * 0.95, n * 0.6, n * 0.44); } } C.needsUpdate = true; /* bare earth where the tiles were */
  }

  // garden things: floats, loungers, parasols and a small football pitch
  buildToys() {
    const add = (key, make, x, y, z, half, mass, extra, rot = 0) => { const m = this.mesh(geo(key, make), this.matte); m.position.set(x, y, z); m.rotation.y = rot; this.g.scene.add(m); return this.g.physics.addProp(m, half, mass, { hp: 80, restitution: 0.3, friction: 0.6, extra: { prop: 'deco', value: 600, ...extra } }); };
    const ringG = (a, b) => () => { const G = new THREE.Group(); for (let i = 0; i < 8; i++) { const o = put(G, new THREE.TorusGeometry(0.46, 0.16, 8, 5, Math.PI / 4), i % 2 ? a : b, 0, 0, 0); o.rotation.set(Math.PI / 2, 0, i * Math.PI / 4); } return bake(G); };
    add('tRing1', ringG(0xe8483a, 0xf6f3ea), PX0 + 2.2, LEVEL + 0.1, PZ0 + 2, V3(0.5, 0.16, 0.5), 0.08, { float: 2.2 }); add('tRing2', ringG(0xf6bd23, 0x2f7fd0), PX1 - 2, LEVEL + 0.1, PZ1 - 1.8, V3(0.5, 0.16, 0.5), 0.08, { float: 2.2 });
    add('tMat', () => { const G = new THREE.Group(); for (let i = 0; i < 5; i++) C(G, 0.13, 0.13, 1.7, i % 2 ? 0xffffff : 0xe05a9a, -0.52 + i * 0.26, 0, 0, 'z', 9); C(G, 0.16, 0.16, 1.3, 0xe05a9a, 0, 0.12, -0.75, 'x', 9); return bake(G); }, PX0 + 5.3, LEVEL + 0.1, PZ0 + 3.6, V3(0.65, 0.13, 0.85), 0.1, { float: 2.2 }, 0.6);
    const ball = (key, r, a, b) => () => { const G = new THREE.Group(), s = new THREE.IcosahedronGeometry(r, 1); put(G, s, a, 0, 0, 0); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) put(G, new THREE.IcosahedronGeometry(r * 0.42, 1), b, x * r * 0.66, y * r * 0.66, z * r * 0.66); return bake(G); };
    add('tBeach', ball('b', 0.27, 0xffffff, 0x2f9fd8), PX1 - 4.2, LEVEL + 0.2, PZ0 + 1.6, V3(0.2, 0.2, 0.2), 0.05, { float: 2.4 }); add('tFoot', ball('f', 0.17, 0xf4f4f0, 0x24262b), 14, 0.15, -6.4, V3(0.13, 0.13, 0.13), 0.06, {});
    for (const [x, z] of [[-11.5, -14.6], [-13.2, -14.6], [-15.6, -14.6]]) add('tLounger', () => { const G = new THREE.Group(); B(G, 0.62, 0.07, 1.3, 0xf3f1ea, 0, -0.02, 0.32); const k = B(G, 0.62, 0.07, 0.8, 0xf3f1ea, 0, 0.2, -0.62); k.rotation.x = 0.6; for (const a of [-0.26, 0.26]) for (const b of [-0.3, 0.85]) B(G, 0.05, 0.26, 0.05, 0xc9ced6, a, -0.16, b); B(G, 0.5, 0.05, 0.9, 0x3fa7c9, 0, 0.04, 0.35); return bake(G); }, x, 0.29, z, V3(0.31, 0.28, 0.95), 0.25, {});
    for (const [x, z, c] of [[-14.4, -14.8, 0], [-20, -5.6, 1]]) add('tParasol' + c, () => { const G = new THREE.Group(); C(G, 0.03, 0.03, 2.5, 0xe9e2d2, 0, 0, 0, 'y', 7); C(G, 0.25, 0.3, 0.1, 0x9a978f, 0, -1.2, 0, 'y', 12); for (let i = 0; i < 8; i++) { const o = put(G, new THREE.ConeGeometry(1.35, 0.55, 2, 1, true, i * Math.PI / 4, Math.PI / 4), i % 2 ? 0xffffff : c ? 0xf08a2a : 0x2f9fd8, 0, 1.15, 0); o.castShadow = true; } return bake(G); }, x, 1.25, z, V3(0.3, 1.25, 0.3), 0.3, {});
    for (const s of [-1, 1]) add('tGoal', () => { const G = new THREE.Group(), c = 0xffffff; for (const z of [-1.4, 1.4]) { bar(G, V3(0, -0.85, z), V3(0, 0.85, z), 0.05, c, 8); bar(G, V3(0, 0.85, z), V3(-0.8, -0.85, z), 0.025, 0xc9ced6, 5); } bar(G, V3(0, 0.85, -1.4), V3(0, 0.85, 1.4), 0.05, c, 8); bar(G, V3(-0.8, -0.85, -1.4), V3(-0.8, -0.85, 1.4), 0.025, 0xc9ced6, 5); for (let i = 1; i < 9; i++) bar(G, V3(0, 0.85, -1.4 + i * 0.31), V3(-0.8, -0.85, -1.4 + i * 0.31), 0.009, 0xeeeeee, 3); for (let i = 1; i < 6; i++) bar(G, V3(-0.8 * i / 6, 0.85 - 1.7 * i / 6, -1.4), V3(-0.8 * i / 6, 0.85 - 1.7 * i / 6, 1.4), 0.009, 0xeeeeee, 3); return bake(G); }, 14 + s * 4.7, 0.86, -6.4, V3(0.45, 0.86, 1.42), 0.5, {}, s < 0 ? 0 : Math.PI);
  }

  updatePool(dt) {
    const P = this.pool, g = this.g; this.spT = (this.spT || 0) - dt; this.iceT = (this.iceT || 0) - dt;
    if (this.mend) { // a crater's raised rim must not poke through the tiles while they hold
      this.mend = false; const T = g.terrain, pos = T.geo.attributes.position;
      if (this.shell.visible) { for (let k = 0; k < T.n; k++) for (let i = 0; i < T.n; i++) { const x = i * T.res - T.size / 2, z = k * T.res - T.size / 2, id = i + k * T.n; if (x >= PX0 && x <= PX1 && z >= PZ0 && z <= PZ1 && T.h[id] !== FLOOR - 0.08) { T.h[id] = FLOOR - 0.08; pos.setY(id, FLOOR - 0.08); } } pos.needsUpdate = true; T.geo.computeVertexNormals(); }
    }
    if (P.level > P.target) { P.level = Math.max(P.target, P.level - dt * 0.34); if (Math.random() < 0.3) this.press(R(PX0, PX1), R(PZ0, PZ1), 0.4, 0.25); const a = this.wt * 5, cx = (PX0 + PX1) / 2, cz = (PZ0 + PZ1) / 2; this.press(cx + Math.cos(a) * 0.4, cz + Math.sin(a) * 0.4, 0.5, 0.35); this.foam(cx + Math.cos(a) * 0.6, cz + Math.sin(a) * 0.6, 0.35, dt * 5); } // whirlpool over the crack
    this.water.visible = P.level > FLOOR + 0.03;
    if (this.water.visible) {
      const h = P.h, v = P.v; this.wt = (this.wt || 0) + dt;
      if (Math.random() < dt * 4) this.press(R(PX0, PX1), R(PZ0, PZ1), 0.6, R(-0.07, 0.07)); // breeze
      const f = P.f, n = Math.max(1, Math.min(4, Math.round(dt * 120))), q = Math.min(dt, 0.034) / n, K = 4 * 2.5 * 2.5 / (DX * DX) * q, damp = Math.exp(-0.75 * q);
      for (let s = 0; s < n; s++) { // shallow-water waves, 2.5 m/s, bouncing off the walls
        for (let k = 0; k < ND; k++) for (let i = 0; i < NW; i++) { const c = i + k * NW; v[c] = (v[c] + ((h[i ? c - 1 : c] + h[i < NW - 1 ? c + 1 : c] + h[k ? c - NW : c] + h[k < ND - 1 ? c + NW : c]) / 4 - h[c]) * K) * damp; }
        let mean = 0; for (let c = 0; c < h.length; c++) { h[c] += v[c] * q; mean += h[c]; } mean /= h.length; // the amount of water doesn't change
        for (let c = 0; c < h.length; c++) { const y = h[c] - mean; h[c] = y > 1.3 ? 1.3 : y < -0.8 ? -0.8 : y; }
      }
      if (P.cold > 7) { const I = P.ice, gr = dt * 5; for (let k = 1; k < ND - 1; k++) for (let i = 1; i < NW - 1; i++) { const c = i + k * NW; if (I[c] < 1) { const m = Math.max(I[c - 1], I[c + 1], I[c - NW], I[c + NW]); if (m > 0.55 && Math.random() < 0.35) I[c] = Math.min(1, I[c] + gr * 3); } } } // it creeps outward for a couple of seconds
      if (P.cold > 0) { P.cold -= dt; const I = P.ice, m = dt * (P.cold < 4 ? 0.3 : 0.02); let any = 0; for (let c = 0; c < I.length; c++) if (I[c] > 0) { I[c] = Math.max(0, I[c] - m); any = 1; if (I[c] > 0.3) { v[c] *= 0.6; h[c] *= 0.85; f[c] = 0; } } if (any && P.cold <= 0) P.cold = 1; } // ice holds the water still, then melts
      const pos = this.water.geometry.attributes.position, low = FLOOR + 0.02 - P.level, fk = Math.exp(-0.85 * dt);
      for (let c = 0; c < h.length; c++) { const ex = Math.min(c % NW, NW - 1 - c % NW), ez = Math.min((c / NW) | 0, ND - 1 - ((c / NW) | 0)); pos.setY(c, Math.max(low, Math.min(h[c], 0.2 + Math.min(ex, ez) * 0.13))); const w = Math.abs(v[c]); f[c] = Math.min(1.3, f[c] * fk + (w > 0.9 ? (w - 0.9) * dt * 1.6 : 0)); }
      pos.needsUpdate = true; this.water.position.y = P.level; this.look.upload(h, f, DX, P.ice);
    }
    this.look.U.uT.value = this.wt || 0; this.look.U.uLevel.value = this.water.visible ? P.level : -99; this.spray.mat.uniforms.uScale.value = g.renderer.domElement.height * 0.72; this.spray.mat.uniforms.gloom.value = this.look.U.gloom.value;
    this.spray.update(dt, o => { if (o.up) { if (!this.wet) return true; if (o.y < this.waterAt(o.x, o.z) - 0.02) return false; const c = Math.round((o.x - PX0) / DX) + Math.round((o.z - PZ0) / DX) * NW; if (c >= 0 && c < P.v.length) { P.v[c] += 0.25; P.f[c] = Math.min(1, P.f[c] + 0.12); } return true; } // drops fall back in the pool (rings) or on the ground
      if (this.wet && this.inPool(o)) { if (o.y > this.waterAt(o.x, o.z)) return false; if (!o.mist && Math.random() < 0.5) { const c = Math.round((o.x - PX0) / DX) + Math.round((o.z - PZ0) / DX) * NW; P.v[c] -= 0.8 + o.s * 9; P.f[c] = Math.min(1, P.f[c] + 0.25); } return true; }
      return o.y < 0.08;
    });
    // bodies in the water: light things float, the rest sinks slowly
    const swim = b => {
      if (b.dead || b.held || !this.inPool(b.pos)) { b._wet = false; return; }
      const r = b.half ? b.half.y : Math.min(0.5, b.radius), y = this.waterAt(b.pos.x, b.pos.z), s = Math.max(0, Math.min(1, (y - b.pos.y + r) / (2 * r)));
      if (s <= 0 || !this.wet) { if (b._wet) b._wet = false; return; }
      const wood = !b.half && b.mainMat === MAT.WOOD, size = b.half ? Math.max(b.half.x, b.half.z) : b.radius, hs = Math.hypot(b.vel.x, b.vel.z);
      if (!b._wet) { b._wet = true; const q = Math.min(3, size * 1.1 * (0.3 + Math.min(1.6, Math.abs(b.vel.y) / 7)) + (b.half ? b.mass * 0.2 : 0)); if (b.vel.y < -0.8) { this.splash(b.pos, Math.max(0.2, q)); if (q > 0.35 && q < 1.5) this.jet(b.pos, q * 0.7); this.bubbles(b.pos, 2 + q * 5); if (!b.half) b.vel.multiplyScalar(0.55); if (this.pool.cold > 0) this.crackIce(b.pos, size + 0.3); } }
      if (!b.sleeping && s < 0.97 && hs + Math.abs(b.vel.y) > 0.5) { this.press(b.pos.x + b.vel.x * 0.06, b.pos.z + b.vel.z * 0.06, Math.max(0.2, Math.min(1, size * 0.8)), Math.min(6, hs * 1.6 + Math.max(0, -b.vel.y) * 1.2) * dt * 4); if (hs > 1.2) this.foam(b.pos.x, b.pos.z, size * 0.7, dt * hs); } // wake
      if (s > 0.9 && !b.float && !wood && b.vel.y < -0.2 && Math.random() < dt * 9) this.bubbles(b.pos, 1 + size * 2); // sinking
      if (wood) { b.sleeping = false; b.sleepT = 0; b.vel.y += 13.2 * 1.7 * s * dt; }
      if (b.float) { b.sleeping = false; b.sleepT = 0; b.vel.y += 13.2 * b.float * s * dt; b.vel.x += Math.sin(this.wt * 0.5 + b.pos.z) * 0.12 * dt; b.vel.z += Math.cos(this.wt * 0.4 + b.pos.x) * 0.12 * dt; const u = V3(0, 1, 0).applyQuaternion(b.quat); b.ang.x += u.z * -4 * dt; b.ang.z += u.x * 4 * dt; const e = 0.25; if (b.pos.x < PX0 + 0.6) b.vel.x += e * dt * 8; if (b.pos.x > PX1 - 0.6) b.vel.x -= e * dt * 8; if (b.pos.z < PZ0 + 0.6) b.vel.z += e * dt * 8; if (b.pos.z > PZ1 - 0.6) b.vel.z -= e * dt * 8; } else if (!b.sleeping && !wood) b.vel.y += 8 * s * dt;
      if (!b.sleeping) { const k = Math.exp(-(b.float ? 2.4 : 1.8) * s * dt); b.vel.multiplyScalar(k); b.ang.multiplyScalar(k); }
    };
    for (const b of g.physics.props) swim(b); for (const b of g.physics.bodies) swim(b);
    for (const c of g.fx.chips) if (!c.rest && c.v.y < 0 && this.wet && this.inPool(c.p)) { // small splinters: a little ring each, and they slow down
      const y = this.waterAt(c.p.x, c.p.z); if (c.p.y > y) continue; const k = Math.round((c.p.x - PX0) / DX) + Math.round((c.p.z - PZ0) / DX) * NW;
      if (!c.inW) { c.inW = true; P.v[k] -= 2.5; P.f[k] = Math.min(1, P.f[k] + 0.3); c.v.multiplyScalar(0.3); c.life = Math.min(c.life, c.t + 2.2); if (Math.random() < 0.5) for (let i = 0; i < 3; i++) this.spray.add(c.p.x, y + 0.03, c.p.z, R(-0.8, 0.8), R(1, 2.4), R(-0.8, 0.8), R(0.02, 0.05), 0.8); } else c.v.y += 9 * dt;
    }
    // wading player
    const p = g.labPlayer, y = this.waterAt(p.pos.x, p.pos.z);
    if (this.wet && this.inPool(p.pos) && p.pos.y < y - 0.25) { if (!this.pin) { this.pin = true; this.splash(p.pos, 0.4 + Math.min(1.2, Math.abs(p.vel.y) / 6)); } const k = Math.exp(-5 * dt), hs = Math.hypot(p.vel.x, p.vel.z); p.vel.x *= k; p.vel.z *= k; this.stT = (this.stT || 0) - dt; if (hs > 0.6 && this.stT <= 0) { this.stT = 0.45; this.press(p.pos.x, p.pos.z, 0.35, 0.8); this.foam(p.pos.x, p.pos.z, 0.35, 0.3); this.g.audio.play('splash', { vol: 0.16, idx: 0, rate: R(0.7, 0.9) }); } } else this.pin = false;
  }

  onExplode(pos, r) {
    this.knock(pos, r * 0.7);
    const dx = Math.max(PX0 - pos.x, 0, pos.x - PX1), dz = Math.max(PZ0 - pos.z, 0, pos.z - PZ1), d = Math.hypot(dx, dz);
    if (d < r * 1.5) this.mend = true;
    if (this.wet && d > r * 0.4 && d < r * 3) { const x = Math.max(PX0, Math.min(PX1, pos.x)), z = Math.max(PZ0, Math.min(PZ1, pos.z)); for (let i = 0; i < 18; i++) this.press(x + R(-1, 1) * r * 0.5, z + R(-1, 1) * r * 0.5, 0.5, 2.2 * (1 - d / (r * 3))); } // the shock wave shakes the water
    if (d > r || pos.y > r * 0.8) return;
    if (this.wet) { const q = V3(Math.max(PX0 + 0.2, Math.min(PX1 - 0.2, pos.x)), 0, Math.max(PZ0 + 0.2, Math.min(PZ1 - 0.2, pos.z))); this.splash(q, Math.min(4.6, r * 0.75 * (1 - d / r * 0.7))); }
    this.pool.hp -= r * (r > 5.5 ? 22 : 11) * (1 - d / r); if (this.pool.hp <= 0) this.drain();
    if (r > 5.5 && d < r * 0.35 && this.shell.visible) { this.shell.visible = false; this.drain(); this.pool.level = Math.min(this.pool.level, FLOOR + 0.6); this.g.fx.chipsBurst(V3(pos.x, 0.2, pos.z), 30, 0x7cc4d8, 9, 0.16); }
  }
  update(dt) {
    this.updatePool(dt);
    this.checkT -= dt; if (this.checkT > 0) return; this.checkT = 0.12;
    const mat = this.g.world.mat, Z0 = new THREE.Matrix4().makeTranslation(0, -500, 0); let shown = 0;
    for (let i = this.skin.length - 1; i >= 0; i--) {
      const s = this.skin[i]; let gone = false; for (const c of s.cells) if (!mat[c]) { gone = true; break; }
      if (!gone) continue;
      s.m.setMatrixAt(s.i, Z0); s.m.instanceMatrix.needsUpdate = true; this.skin.splice(i, 1);
      if (shown++ < 14) for (let k = 0; k < 4; k++) this.g.fx.chip(s.p, V3(R(-2, 2), R(0.5, 3.5), R(-1.5, 2.5)), R(0.1, 0.24), s.chip);
    }
  }
}
let rockM = null;
const cacheRock = texs => { if (!rockM) { const t = texs.rock.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.needsUpdate = true; rockM = new THREE.MeshStandardMaterial({ map: t, color: 0xc9ab7e, roughness: 0.95 }); } return rockM; };
