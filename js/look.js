// The newer look, on trial in one scene: soft darkness where surfaces meet (ambient occlusion), relief and shine painted per material
// (normal + roughness), and a colour grade. LOOK.on.value = 0 gives exactly the old picture back.
import * as THREE from '../lib/three.module.min.js';
import { VOX, MAT, MATS, NX, NY, NZ, OX, OZ } from './world.js';

export const LOOK = { on: { value: 0 }, relief: { value: 1 }, ao: { value: 1 }, wants: true };
try { const q = new URLSearchParams(location.search).get('look'); if (q === '0') LOOK.wants = false; } catch (e) {}

// ---------------- colour grade: runs inside the tone mapping, so there is no extra full-screen pass ----------------
// (saturation, contrast, exposure), shadow tint, highlight tint; all zeros = untouched
export const GRADE = new Float32Array(9);
const GRADES = { casa: [0.06, 0.10, 0.12, 0.0, 0.0, 0.05, 0.05, 0.015, -0.07], posto: [0.10, 0.12, 0.10, 0.0, 0.01, 0.05, 0.03, 0.012, -0.04], vapor: [0.04, 0.13, 0.08, 0.0, 0.015, 0.05, 0.03, 0.014, -0.035], sobrado: [0.08, 0.12, 0.10, 0.0, 0.01, 0.04, 0.05, 0.016, -0.06], duelo: [0.08, 0.12, 0.12, 0.01, 0.0, 0.04, 0.06, 0.02, -0.08] };
for (const k of ['standard', 'physical', 'lambert', 'basic', 'phong', 'points', 'sprite']) THREE.ShaderLib[k].uniforms.uGrade = { value: GRADE };
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `uniform vec3 uGrade[3];
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color * (1.0 + uGrade[0].z) );
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), t = smoothstep(0.02, 0.6, l);
  c = mix(vec3(l), c, 1.0 + uGrade[0].x);
  c *= 1.0 + mix(uGrade[1], uGrade[2], t);
  vec3 s = sqrt(max(c, 0.0)); s += uGrade[0].y * 0.55 * s * (1.0 - s) * (1.0 - s); s = mix(s, s * s * (3.0 - 2.0 * s), uGrade[0].y);
  return clamp(s * s, 0.0, 1.0);
}`);

// ---------------- where the blocks are, as a small 3D picture: reading it a little off a surface tells how closed in the spot is ----------------
const occ = { value: null }, occO = { value: new THREE.Vector3() }, occS = { value: new THREE.Vector3(1, 1, 1) };
let stale = false, wait = 0;
const none = new THREE.Data3DTexture(new Uint8Array(1), 1, 1, 1); none.format = THREE.RedFormat; none.needsUpdate = true; occ.value = none;
function survey(w) {
  const n = NX * NY * NZ; let t = occ.value;
  if (t.image.data.length !== n) {
    if (t !== none) t.dispose();
    t = occ.value = new THREE.Data3DTexture(new Uint8Array(n), NX, NZ, NY); // x, z, y: the order of the cells
    t.format = THREE.RedFormat; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1;
  }
  const d = t.image.data; for (let c = 0; c < n; c++) d[c] = w.mat[c] && w.mat[c] !== MAT.GLASS ? 255 : 0;
  occO.value.set(OX, 0, OZ); occS.value.set(NX * VOX, NY * VOX, NZ * VOX); t.needsUpdate = true;
}

// ---------------- materials painted by numbers: colour, height and roughness for 2 x 2 m ----------------
const S = 512, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const lattice = new Float32Array(65536); for (let i = 0; i < 65536; i++) lattice[i] = Math.random();
function vn(x, y, p, q = p, s = 0) { // smooth noise that repeats every p x q
  const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const h = (a, b) => lattice[((((a % p) + p) % p) * 157 + (((b % q) + q) % q) * 3571 + s * 977) & 65535];
  const a = h(X, Y), b = h(X + 1, Y), c = h(X, Y + 1), d = h(X + 1, Y + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fb = (u, v, f, s = 0) => vn(u * f, v * f, f, f, s) * 0.53 + vn(u * f * 2, v * f * 2, f * 2, f * 2, s + 1) * 0.27 + vn(u * f * 4, v * f * 4, f * 4, f * 4, s + 2) * 0.2;
// each returns [height (cm), light 0..1.1, roughness, how much of the block's own colour it takes, rust]
const PAINT = {
  brick(u, v) { // courses of 12.5 cm, bricks of 25 cm
    const y = v * 16, r = Math.floor(y), x = u * 8 + (r & 1) * 0.5, b = Math.floor(x), n = fb(u, v, 24, 3), id = lattice[((b & 7) * 131 + r * 517 + 91) & 65535], id2 = lattice[((b & 7) * 71 + r * 1013 + 7) & 65535];
    const w = (n - 0.5) * 0.9, dx = Math.min(x - b, 1 - x + b) * 25 + w, dy = Math.min(y - r, 1 - y + r) * 12.5 + w, e = Math.min(dx, dy), k = ss(0.35, 1.15, e), g = vn(u * 256, v * 256, 256, 256, 8);
    return [k * (0.75 + id * 0.3) + n * 0.28 * k + g * 0.1, k > 0.5 ? 0.66 + id * 0.3 + (n - 0.5) * 0.4 + (g - 0.5) * 0.12 : 0.6 + (n - 0.5) * 0.3 + (g - 0.5) * 0.1, k > 0.5 ? 0.78 + id2 * 0.14 : 0.97, 0.25 + 0.75 * k];
  },
  plaster(u, v) { // painted render: orange peel, trowel waves, faint stains
    const a = fb(u, v, 40, 5), b = fb(u, v, 5, 9), g = vn(u * 170, v * 170, 170, 170, 4);
    return [a * 0.22 + b * 0.5 + g * 0.09, 0.9 + (b - 0.5) * 0.16 + (a - 0.5) * 0.06 + (g - 0.5) * 0.03, 0.8 + b * 0.18, 1];
  },
  rock(u, v) { // rough stones, some 30 cm each, with earth between them
    const N = 7, x = u * N + (fb(u, v, 12, 81) - 0.5) * 0.35, y = v * N * 1.0 + (fb(u, v, 12, 87) - 0.5) * 0.35, X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = (((X + i) % N + N) % N) * 97 + (((Y + j) % N + N) % N) * 1009 + 311, d = Math.hypot(X + i + 0.2 + lattice[q & 65535] * 0.6 - x, Y + j + 0.2 + lattice[(q + 5003) & 65535] * 0.6 - y); if (d < a) { b = a; a = d; id = lattice[(q + 211) & 65535]; } else if (d < b) b = d; }
    const e = b - a, k = ss(0.04, 0.16, e), n = fb(u, v, 28, 91), g = vn(u * 200, v * 200, 200, 200, 95);
    return [k * (1.0 + id * 0.5) + ss(0.1, 0.5, e) * 0.9 + n * 0.8 * k + g * 0.1, k * (0.72 + id * 0.24 + (n - 0.5) * 0.4) + (1 - k) * 0.5 + (g - 0.5) * 0.08, 0.95 - k * 0.1, 0.35 + 0.65 * k];
  },
  concrete(u, v) { // cast in panels, pin holes, damp marks
    const a = fb(u, v, 6, 13), b = fb(u, v, 48, 17), g = vn(u * 220, v * 220, 220, 220, 2), p = ss(0.9, 0.97, vn(u * 60, v * 60, 60, 60, 21)) * 0.6, s = Math.min(v % 0.5, 0.5 - v % 0.5) * 200, j = 1 - ss(0.4, 1.1, s);
    return [b * 0.25 + a * 0.25 - p * 0.35 - j * 0.35 + g * 0.08, 0.86 + (a - 0.5) * 0.2 + (b - 0.5) * 0.08 - p * 0.18 - j * 0.16 + (g - 0.5) * 0.08, 0.95 - ss(0.5, 0.75, a) * 0.2, 1];
  },
  wood(u, v) { // boards of 16.7 cm, grain along v
    const x = u * 12, b = Math.floor(x), f = x - b, id = lattice[(b * 331 + 17) & 65535], e = Math.min(f, 1 - f) * 16.7, k = ss(0.25, 0.9, e);
    const q = vn(u * 12, v * 3, 12, 3, 31 + b), g = vn(u * 120 + q * 5, v * 6, 126, 6, 40 + b), h = vn(u * 256, v * 24, 256, 24, 52), ny = (v * 4) % 1, nail = Math.hypot((Math.abs(f - 0.5) - 0.3) * 16.7, (ny - 0.12) * 50), z = 1 - ss(0.45, 0.75, nail);
    return [k * 0.7 + (g * 0.3 + h * 0.16) * k - z * 0.2, (0.84 + id * 0.14 + (g - 0.5) * 0.24 + (h - 0.5) * 0.14) * (0.45 + 0.55 * k) * (1 - z * 0.5), 0.62 + g * 0.24, 1];
  },
  tile(u, v) { // clay roof tiles: half round, each row over the next
    const y = v * 12, r = Math.floor(y), fy = y - r, x = u * 16 + (r & 1) * 0.5, b = Math.floor(x), f = x - b, id = lattice[((b & 15) * 211 + r * 797 + 5) & 65535], a = fb(u, v, 20, 61), c = Math.sqrt(Math.max(0, 1 - (f * 2 - 1) ** 2));
    const lip = ss(0, 0.09, fy);
    return [c * 2.0 + (1 - fy) * 0.9 * lip + a * 0.2, (0.62 + id * 0.24 + (a - 0.5) * 0.34) * (0.55 + 0.45 * ss(0.05, 0.6, c)) * (0.55 + 0.45 * lip), 0.62 + a * 0.3, 1];
  },
  metal(u, v) { // corrugated sheet with rust blooming in the valleys
    const w = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 24), a = fb(u, v, 7, 71), b = fb(u, v, 40, 77), r = ss(0.64, 0.84, a * 0.8 + b * 0.2 + (1 - w) * 0.05) * 0.75;
    return [w * 1.5 + r * b * 0.25, 0.86 + (b - 0.5) * 0.12 - r * 0.1, 0.34 + b * 0.14 + r * 0.45, 1 - r * 0.6, r];
  },
};
const TINT = { wood: [0.86, 0.70, 0.52], brick: [0.95, 0.92, 0.89] }; // the paint's own colour, as in the old textures
const RUST = [0.12, 0.42, 0.66];
const sets = {};
function paint(name) {
  if (sets[name]) return sets[name];
  const f = PAINT[name], C = TINT[name] || [1, 1, 1], H = new Float32Array(S * S), A = new Uint8Array(S * S * 4), B = new Uint8Array(S * S * 4);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const [h, l, r, m, o = 0] = f((x + 0.5) / S, (y + 0.5) / S), q = i * 4, L = cl(l, 0.05, 1.05) * 242; H[i] = h; for (let n = 0; n < 3; n++) A[q + n] = Math.min(255, L * C[n] * (1 - o * RUST[n])); A[q + 3] = m * 255; B[q + 2] = cl(r) * 255; }
  const px = 200 / S * 2; // cm between the two neighbours read
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const dx = (H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S]) / px, dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]) / px, q = i * 4;
    B[q] = cl(0.5 - dx * 0.5) * 255; B[q + 1] = cl(0.5 - dy * 0.5) * 255; B[q + 3] = 255;
  }
  const T = (d, srgb) => { const t = new THREE.DataTexture(d, S, S); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return sets[name] = { a: { value: T(A, true) }, b: { value: T(B, false) } };
}

const HEAD = `uniform float uLook, uAO, uRel; uniform sampler3D uOcc; uniform vec3 uOccO, uOccS; varying vec3 vLP, vLN;
float shut(vec3 p, float lod) { vec3 q = (p - uOccO) / uOccS; if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 0.0; return textureLod(uOcc, q.xzy, lod).r; }
float openness(vec3 p, vec3 n) { // 1 = in the open
  float near = shut(p + n * ${(VOX * 0.5).toFixed(3)}, 0.0), mid = shut(p + n * ${(VOX * 2).toFixed(3)}, 1.0), far = shut(p + n * ${(VOX * 4).toFixed(3)}, 2.0);
  float foot = (1.0 - abs(n.y)) * (1.0 - smoothstep(0.0, 0.7, p.y)) * 0.42; // the ground also closes in
  return (1.0 - 0.62 * smoothstep(0.0, 0.6, near)) * (1.0 - 0.28 * mid) * (1.0 - 0.26 * far) * (1.0 - foot) * 1.45;
}`;
const VERT = (inst) => `vLP = (modelMatrix * ${inst ? 'instanceMatrix * ' : ''}vec4(transformed, 1.0)).xyz; vLN = normalize(mat3(modelMatrix) * ${inst ? 'mat3(instanceMatrix) * ' : ''}objectNormal);`;
// lit by the sky: full effect. In direct sun: only a hint of it
const SHADE = `if (uLook > 0.5) { float op = openness(vLP, normalize(vLN)); op = mix(1.0, op, uAO); reflectedLight.indirectDiffuse *= op; reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.05, 0.046, 0.04) * (0.35 + 0.65 * op); reflectedLight.indirectSpecular *= op * op; reflectedLight.directDiffuse *= mix(1.0, min(op, 1.0), 0.3); }`;

function uniforms(sh, set) { Object.assign(sh.uniforms, { uLook: LOOK.on, uAO: LOOK.ao, uRel: LOOK.relief, uOcc: occ, uOccO: occO, uOccS: occS }, set ? { uCol: set.a, uNR: set.b } : {}); }
function chain(m, key, f) { const before = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); f(sh); }; m.customProgramCacheKey = () => key; m.needsUpdate = true; }

export function lookGround(m) {
  chain(m, 'look-ground', sh => { uniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP, vLN;').replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT(false));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + SHADE); });
}
// smooth models hung on a building (tiles, arches, windows): only the soft darkness
export function lookThings(group) {
  group.traverse(o => { for (const m of o.isMesh ? [].concat(o.material) : []) { if (!m.isMeshStandardMaterial || m.transparent || m.userData.look || Object.hasOwn(m, 'onBeforeCompile')) continue; m.userData.look = () => {};
    chain(m, 'look-thing', sh => { uniforms(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP, vLN;').replace('#include <project_vertex>', `#include <project_vertex>\n#ifdef USE_INSTANCING\n${VERT(true)}\n#else\n${VERT(false)}\n#endif`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + SHADE); }); } });
}
// blocks: standing ones are painted across the wall (nothing repeats on every block), loose ones carry a piece of the same paint
export function lookBlocks(m, mat, loose) {
  if (mat === MAT.GLASS || !PAINT[MATS[mat].tex]) return;
  const set = { a: { value: null }, b: { value: null } }; m.userData.look = () => { const s = paint(MATS[mat].tex); set.a.value = s.a.value; set.b.value = s.b.value; };
  chain(m, 'look-' + (loose ? 'loose' : 'still'), sh => { uniforms(sh, set);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP, vLN, vLT, vLB; varying vec2 vLU;').replace('#include <project_vertex>', `#include <project_vertex>
      ${VERT(true)}
      { vec3 N0 = normal, T0 = abs(N0.x) > 0.5 ? vec3(0.0, 0.0, -N0.x) : abs(N0.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(N0.z, 0.0, 0.0), B0 = cross(N0, T0), at = ${loose ? 'position + floor(instanceColor * 97.0) * 0.25' : 'vLP'};
        vLU = vec2(dot(at, T0), dot(at, B0)) * 0.5; vLT = normalMatrix * (mat3(instanceMatrix) * T0); vLB = normalMatrix * (mat3(instanceMatrix) * B0); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + '\nvarying vec3 vLT, vLB; varying vec2 vLU; uniform sampler2D uCol, uNR; vec4 lkA, lkB;')
      .replace('#include <map_fragment>', `if (uLook > 0.5) { lkA = texture2D(uCol, vLU); lkB = texture2D(uNR, vLU); diffuseColor.rgb *= lkA.rgb; } else {
        #include <map_fragment>
        }`)
      .replace('#include <color_fragment>', `if (uLook > 0.5) diffuseColor.rgb *= mix(vec3(dot(vColor, vec3(0.3, 0.5, 0.2))) * 1.5 + 0.06, vColor, lkA.a); else {
        #include <color_fragment>
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (uLook > 0.5) roughnessFactor = lkB.b;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (uLook > 0.5) { vec2 g = (lkB.rg * 2.0 - 1.0) * uRel; normal = normalize(normal + normalize(vLT) * g.x + normalize(vLB) * g.y); }')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + SHADE); });
}

// ---------------- switching it on for a scene, and keeping up with the destruction ----------------
export function lookScene(g, name) {
  if (name === undefined) name = LOOK.name; LOOK.name = name;
  const has = LOOK.wants && !!GRADES[name], on = has && g.started && g.qKey !== 'baixa'; LOOK.on.value = on ? 1 : 0; GRADE.set(on ? GRADES[name] : new Array(9).fill(0)); stale = false;
  if (has && (name === 'casa' || name === 'posto')) { const d = new THREE.Vector3(20, 17, 14).normalize(); g.sun.position.copy(d).multiplyScalar(40); g.sky.material.uniforms.sunDir.value.copy(d); } // the sun on the street side: facade in the light (the others keep their own sun)
  if (on) { survey(g.world); for (const m of [...g.world.meshes, ...g.physics.meshes]) if (m && m.material.userData.look) m.material.userData.look(); }
}
export function lookGone(c) { if (LOOK.on.value && occ.value.image.data.length > 1) { occ.value.image.data[c] = 0; stale = true; } }
export function lookTick(dt) { wait -= dt; if (stale && wait <= 0) { occ.value.needsUpdate = true; stale = false; wait = 0.09; } } // about 11 times a second at most
