// Water look: a reflecting, rippling surface, tiles seen through it (refraction, depth, dancing light) and round droplets.
import * as THREE from '../lib/three.module.min.js';
const R = (a, b) => a + Math.random() * (b - a);

// light pattern cast on the bottom: bright cell borders of a tiling Voronoi
let _caus = null;
function causticTexture() {
  if (_caus) return _caus; const S = 128, N = 16, P = [], d = new Uint8Array(S * S * 4); for (let i = 0; i < N; i++) P.push([R(0, S), R(0, S)]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let a = 1e9, b = 1e9; for (const p of P) { let u = Math.abs(x - p[0]), v = Math.abs(y - p[1]); u = Math.min(u, S - u); v = Math.min(v, S - v); const q = Math.hypot(u, v); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    const e = Math.exp(-(b - a) / 4.2) * 0.85 + Math.exp(-(b - a) / 14) * 0.15, k = 4 * (x + y * S); d[k] = d[k + 1] = d[k + 2] = 255 * Math.min(1, e); d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return _caus = t;
}

const SKY = `vec3 skyCol(vec3 v, vec3 sunDir, float gloom, float ember){
  float h = max(v.y, 0.0);
  vec3 c = mix(vec3(0.80,0.84,0.86), vec3(0.55,0.72,0.92), smoothstep(0.0, 0.22, h)); c = mix(c, vec3(0.24,0.45,0.82), smoothstep(0.2, 0.8, h));
  vec3 d = mix(vec3(0.34,0.11,0.045) * (1.0 + ember), vec3(0.05,0.035,0.06), smoothstep(0.0, 0.35, h));
  return mix(c, d, gloom); }`;

export class WaterLook {
  // box: x0, x1, z0, z1, floor; n: grid size; sky: the sky's uniforms (shared, so storms darken the water too)
  constructor(box, n, sky) {
    this.n = n; this.data = new Uint8Array(n * n * 4); const t = this.map = new THREE.DataTexture(this.data, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    const [x0, x1, z0, z1] = box, U = this.U = {
      uT: { value: 0 }, uLevel: { value: 0 }, uMap: { value: t }, uCaus: { value: causticTexture() }, uBox: { value: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) }, uN: { value: n },
      sunDir: sky.sunDir, gloom: sky.gloom, ember: sky.ember, green: sky.green, uFade: { value: 1 },
    };
    const SAMPLE = `uniform sampler2D uMap; uniform vec4 uBox; uniform float uN, uT;
      vec4 wave(vec2 p){ vec2 f = clamp((p - uBox.xy) / uBox.zw, 0.0, 1.0); return texture2D(uMap, (f * (uN - 1.0) + 0.5) / uN); }
      vec2 slope(vec2 p){ vec2 g = (wave(p).xy - 0.502) * 2.4;
        return g + 0.030 * vec2(sin(p.x*3.1 + p.y*1.3 + uT*1.5) + sin(p.x*7.3 - p.y*5.1 - uT*2.3), cos(p.y*3.7 - p.x*1.7 + uT*1.3) + sin(p.y*8.1 + p.x*4.3 + uT*2.1))
          + 0.020 * vec2(sin(p.x*17.0 + p.y*11.0 + uT*3.4), cos(p.y*19.0 - p.x*9.0 - uT*3.1)); }`;
    this.surface = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; uniform vec3 sunDir; uniform float gloom, ember, green; varying vec3 vW; uniform sampler2D uCaus; ${SAMPLE} ${SKY}
        void main(){
          vec3 V = normalize(cameraPosition - vW); vec2 s = slope(vW.xz); vec3 N = normalize(vec3(s.x, 1.0, s.y)); if (V.y < 0.0) N = -N;
          float c = clamp(dot(N, V), 0.0, 1.0), fr = 0.03 + 0.97 * pow(1.0 - c, 5.0); vec3 r = reflect(-V, N); r.y = abs(r.y);
          vec3 sky = skyCol(r, sunDir, gloom, ember) * mix(vec3(1.0), vec3(0.74, 0.99, 0.79), green); float sp = max(dot(r, sunDir), 0.0);
          vec3 glint = mix(vec3(1.0,0.96,0.85), vec3(1.0,0.4,0.15), gloom) * (pow(sp, 700.0) * 2.2 + pow(sp, 60.0) * 0.22);
          vec3 body = mix(vec3(0.10,0.60,0.74), vec3(0.02,0.07,0.11), gloom * 0.85); float crest = clamp(length(s) * 0.55, 0.0, 0.35); body += crest * vec3(0.25,0.35,0.32) * (1.0 - gloom * 0.8);
          vec3 col = mix(body, sky, fr); float a = mix(0.20 + crest * 0.5, 1.0, fr);
          vec2 q = vW.xz + s * 0.25; float bub = texture2D(uCaus, q * 0.55 + uT * 0.01).r * 0.6 + texture2D(uCaus, q.yx * 1.35 - uT * 0.02).r * 0.6;
          float foam = smoothstep(0.12, 0.75, wave(vW.xz).z * (0.45 + bub)); 
          col = mix(col, mix(vec3(0.95,0.99,1.0), vec3(0.30,0.24,0.26), gloom * 0.8), foam); a = max(a, foam * 0.92);
          float ic = smoothstep(0.15, 0.6, wave(vW.xz).w * (0.6 + bub)); vec2 iq = vW.xz * 0.9; float cr = smoothstep(0.35, 0.9, texture2D(uCaus, iq).r) * 0.7 + smoothstep(0.4, 0.9, texture2D(uCaus, iq.yx * 2.3).r) * 0.35;
          col = mix(col, (vec3(0.66,0.85,0.94) + cr * 0.4) * (1.0 - gloom * 0.7) + sky * 0.12, ic); a = mix(a, 0.93, ic);
          col += glint; a = clamp(a + glint.r * 0.8, 0.0, 1.0);
          gl_FragColor = vec4(col, a);
        }`,
    });
    // tiles: standard material, with the part below the surface bent, tinted by depth and lit by caustics
    this.patch = mat => {
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uLevel, gloom; uniform sampler2D uCaus; ${SAMPLE}`)
          .replace('#include <map_fragment>', `
            float dep = max(0.0, uLevel - vWP.y), inW = smoothstep(0.0, 0.03, dep); vec3 ray = normalize(cameraPosition - vWP);
            vec2 sp2 = vWP.xz + ray.xz / max(ray.y, 0.2) * dep, sl = slope(sp2); // where this ray leaves the water
            vec4 tx = texture2D(map, vMapUv + sl * min(dep, 1.2) * 0.42 * inW); diffuseColor *= tx;
            float len = dep / max(ray.y, 0.3) + dep; vec3 ab = exp(-len * vec3(0.34, 0.055, 0.035)); vec3 tint = vec3(0.02, 0.40, 0.52);
            vec3 wetC = diffuseColor.rgb * ab + tint * (1.0 - exp(-len * 0.16));
            vec2 cp = (vWP.xz + vWP.y * vec2(0.5, 0.35)) * 0.36 + sl * 0.10; float cs = min(texture2D(uCaus, cp + vec2(uT * 0.021, uT * 0.014)).r, texture2D(uCaus, cp * 1.31 + vec2(-uT * 0.017, uT * 0.023)).r);
            wetC *= 0.82 + (1.0 - gloom) * 2.6 * smoothstep(0.10, 0.75, cs) * exp(-dep * 0.25);
            diffuseColor.rgb = mix(diffuseColor.rgb, wetC, inW);`);
      };
      mat.customProgramCacheKey = () => 'pool-tiles'; return mat;
    };
  }
  // h: heights, f: foam (0..1), dx: grid step
  upload(h, f, dx, ice) {
    const n = this.n, d = this.data, k2 = 0.5 / dx / 2.4 * 255;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const c = i + k * n, a = (h[i ? c - 1 : c] - h[i < n - 1 ? c + 1 : c]) * k2 + 128, b = (h[k ? c - n : c] - h[k < n - 1 ? c + n : c]) * k2 + 128, q = c * 4;
      d[q] = a < 0 ? 0 : a > 255 ? 255 : a; d[q + 1] = b < 0 ? 0 : b > 255 ? 255 : b; d[q + 2] = Math.min(255, f[c] * 255); d[q + 3] = ice ? ice[c] * 255 : 0;
    }
    this.map.needsUpdate = true;
  }
  dispose() { this.map.dispose(); this.surface.dispose(); }
}

// round, glossy water drops that fly, fall and make rings where they land
export class Spray {
  constructor(max = 1400) {
    this.max = max; this.p = []; const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(max * 3); this.at = new Float32Array(max * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aS', new THREE.BufferAttribute(this.at, 2).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uScale: { value: 300 }, gloom: { value: 0 } },
      vertexShader: 'attribute vec2 aS; varying float vA; varying float vM; uniform float uScale; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; vA = aS.y; vM = step(0.2, aS.x); gl_PointSize = clamp(aS.x * uScale / max(0.2, -m.z), 1.5, 260.0); }',
      fragmentShader: 'varying float vA; varying float vM; uniform float gloom; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; float hi = smoothstep(0.5, 0.0, length(q - vec2(-0.3, -0.35))); vec3 drop = mix(vec3(0.80,0.94,0.98), vec3(1.0), hi); vec3 mist = vec3(0.93,0.98,1.0); float a = mix((0.72 + 0.28 * hi) * smoothstep(1.0, 0.55, r), pow(1.0 - r, 1.3) * 0.42, vM); gl_FragColor = vec4(mix(drop, mist, vM) * (1.0 - 0.75 * gloom), a * vA); }',
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 3;
  }
  add(x, y, z, vx, vy, vz, size, life, drag = 0.25) { if (this.p.length >= this.max) this.p.shift(); this.p.push({ x, y, z, vx, vy, vz, s: size, life, t: 0, drag, mist: size >= 0.2 }); }
  update(dt, land) {
    let n = 0; const P = this.p;
    for (let i = 0; i < P.length; i++) {
      const o = P[i]; o.t += dt; if (o.t > o.life) continue; if (o.up) { o.x += Math.sin(o.t * 9 + i) * 0.25 * dt; o.y += o.up * dt; o.z += Math.cos(o.t * 8 + i) * 0.25 * dt; if (land(o)) continue; P[n++] = o; continue; } const k = Math.exp(-o.drag * dt); o.vx *= k; o.vz *= k; o.vy = o.vy * k - (o.mist ? 5 : 11) * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (o.vy < 0 && land(o)) continue; P[n++] = o;
    }
    P.length = n;
    for (let i = 0; i < n; i++) { const o = P[i], f = o.t / o.life; this.pos[i * 3] = o.x; this.pos[i * 3 + 1] = o.y; this.pos[i * 3 + 2] = o.z; this.at[i * 2] = o.mist ? o.s * (0.6 + f * 1.6) : o.s; this.at[i * 2 + 1] = o.mist ? (1 - f) : Math.min(1, (1 - f) * 3); }
    this.geo.setDrawRange(0, n); this.geo.attributes.position.needsUpdate = this.geo.attributes.aS.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}
