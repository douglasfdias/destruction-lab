// Open sea for the harbour: rolling waves, foam round the hull, and the water that parts when the supreme punch crosses it and then comes back.
import * as THREE from '../lib/three.module.min.js';
export const bedAt = (z, base) => { const t = Math.min(1, Math.max(0, (-(z + 2) - 14) / 81)); return base + 21 * t * t * (3 - 2 * t); }; // same as dep() in the shader
const HGLSL = `
uniform float uT, uLev, uDep; uniform vec4 uP; uniform float uPT;
uniform sampler2D uN; float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return texture2D(uN, (i + f + 0.5) / 128.0).r; } // value noise, from a small table
float hbw(float x){ return x < -20.0 ? 7.5 * pow(clamp((x + 35.0) / 15.0, 0.0, 1.0), 0.72) : x > 30.0 ? 7.5 - (x - 30.0) * 0.35 : 7.5; }
float hullD(vec2 p){ float ex = max(max(-35.0 - p.x, p.x - 36.0), 0.0); return length(vec2(ex, max(abs(p.y + 10.5) - hbw(clamp(p.x, -35.0, 36.0)), 0.0))); }
float sea(vec2 p){
  float h = 0.0; vec2 q = p + 0.6 * vec2(sin(p.y * 0.11 + uT * 0.3), cos(p.x * 0.09 - uT * 0.25));
  h += 0.150 * sin(dot(q, vec2(0.21, 0.13)) + uT * 0.95); h += 0.095 * sin(dot(q, vec2(-0.17, 0.36)) + uT * 1.25);
  h += 0.060 * sin(dot(q, vec2(0.62, 0.31)) - uT * 1.7); h += 0.040 * sin(dot(q, vec2(-0.55, 0.88)) + uT * 2.1); h += 0.022 * sin(dot(q, vec2(1.5, -1.1)) + uT * 2.9);
  return h * (0.45 + 0.55 * smoothstep(0.0, 14.0, min(hullD(p), -(p.y + 2.0)))); }
// the bed: a shelf by the quay, then it falls away
float dep(vec2 p){ return uDep + 21.0 * smoothstep(14.0, 95.0, -(p.y + 2.0)); }
float when(float d){ return (sqrt(2500.0 + 240.0 * max(d, 0.0)) - 50.0) / 120.0; } // the front of the blow: 50 t + 60 t^2
float gap(float d){ return min(9.0 + 0.5 * max(d, 0.0), 52.0) * smoothstep(-4.0, 9.0, d); }
// x: height added by the punch, y: foam, z: how open
vec3 part(vec2 p){
#ifndef PART
  return vec3(0.0);
#else
  if (uPT < 0.0) return vec3(0.0); vec2 r = p - uP.xy; float d = dot(r, uP.zw), l = abs(dot(r, vec2(-uP.w, uP.z))), t = uPT - when(d); if (d < -30.0 || t < 0.0) return vec3(0.0);
  float w = gap(d), far = 1.0 - smoothstep(340.0, 520.0, d), D = dep(p), qy = smoothstep(0.5, 14.0, -(p.y + 2.0));
  float op = smoothstep(0.0, 0.45, t) * (1.0 - smoothstep(3.0, 5.2, t)), n = vn(vec2(d * 0.16, uT * 0.9)) - 0.5, n2 = vn(vec2(d * 0.5, uT * 1.7 + 9.0)) - 0.5;
  float W = w * (0.03 + 0.97 * op) * (1.0 + 0.16 * n + 0.05 * n2), k = 1.6 + 0.13 * w, H = 3.0 + 0.32 * w, on = smoothstep(-4.0, 6.0, d);
  float cut = (1.0 - smoothstep(W - k, W + k * 0.25, l)) * on, h = -D * 1.03 * min(1.0, op * 2.2) * cut;
  float lip = exp(-pow((l - W - k * 0.6) / (k * 0.7), 2.0)) * on; h += H * (1.0 + 0.55 * n + 0.35 * n2) * min(1.0, op * 1.6) * lip * qy;
  float c = t - 4.85, a = max(c, 0.0), jet = smoothstep(-0.7, 0.1, c) * exp(-a * 1.15) * on; h += (4.0 + 0.40 * w) * jet * (0.8 + n + 0.7 * n2) * exp(-l * l / (5.0 + 0.10 * w * w + 60.0 * a)) * (0.2 + 0.8 * qy);
  float rr = l - 4.0 - a * 11.0; h += smoothstep(0.0, 0.8, c) * (0.5 + 0.045 * w) * cos(rr * 0.42) * exp(-rr * rr / 90.0) * exp(-a * 0.33) * (0.3 + 0.7 * qy) * smoothstep(-30.0, 6.0, d);
  float f = lip * min(1.0, op * 2.0) * 1.1 + cut * min(1.0, op * 2.0) * 0.5 + 1.5 * jet * exp(-l * l / (w * w * 0.12 + 8.0 + 60.0 * a)) + smoothstep(-0.6, 0.35, c) * exp(-a * 0.30) * 0.95 * (1.0 - smoothstep(w * 0.7, w * 1.15 + a * 3.0, l)) * on + 0.5 * smoothstep(0.0, 0.8, c) * exp(-rr * rr / 14.0) * exp(-a * 0.4);
  return vec3(h, f, op * cut) * vec3(far, far, 1.0);
#endif
}
float height(vec2 p){ vec3 q = part(p); return sea(p) * (1.0 - q.z) + q.x; }`;
const SKY = `vec3 skyCol(vec3 v){ float h = max(v.y, 0.0); vec3 c = mix(vec3(0.80,0.84,0.86), vec3(0.55,0.72,0.92), smoothstep(0.0,0.22,h)); return mix(c, vec3(0.24,0.45,0.82), smoothstep(0.2,0.8,h)); }`;
let table = null; const noise = () => { if (!table) { const d = new Uint8Array(128 * 128); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256; table = new THREE.DataTexture(d, 128, 128, THREE.RedFormat); table.wrapS = table.wrapT = THREE.RepeatWrapping; table.magFilter = table.minFilter = THREE.LinearFilter; table.needsUpdate = true; } return table; };
export class Sea {
  constructor(sky, level, depth) {
    this.level = level; this.depth = depth; this.group = new THREE.Group(); this.t = 0; this.pt = -1;
    const U = this.U = { uT: { value: 0 }, uLev: { value: level }, uDep: { value: depth }, uP: { value: new THREE.Vector4(0, 0, 0, -1) }, uPT: { value: -1 }, sunDir: sky.sunDir, gloom: sky.gloom, uN: { value: noise() }, uPx: { value: 640 } };
    // two meshes: a light one for every day, a fine one only while the water stands open
    const grid = (nx, nz, X, Z) => { const P = new Float32Array((nx + 1) * (nz + 1) * 3), I = []; for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const o = (i + k * (nx + 1)) * 3; P[o] = X(i / nx * 2 - 1); P[o + 2] = Z(k / nz); } for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const a = i + k * (nx + 1); I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); return g; };
    const calm = grid(110, 64, s => -5 + 75 * s + 600 * Math.sign(s) * Math.pow(Math.max(0, Math.abs(s) - 0.72) / 0.28, 2), s => -2 - 80 * s - 720 * Math.pow(Math.max(0, s - 0.75) / 0.25, 2)), fine = grid(230, 210, s => -60 + 200 * s + 560 * Math.sign(s) * Math.pow(Math.max(0, Math.abs(s) - 0.8) / 0.2, 2), s => -2 - 300 * s * (0.35 + 0.65 * s) - 500 * Math.pow(Math.max(0, s - 0.85) / 0.15, 2));
    const surface = open => new THREE.ShaderMaterial({ uniforms: U, defines: open ? { PART: 1 } : {}, transparent: true, side: open ? THREE.DoubleSide : THREE.FrontSide,
      vertexShader: `precision highp float; varying vec3 vW; ${HGLSL} void main(){ vec3 p = position; p.y = uLev + height(p.xz); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `precision highp float; varying vec3 vW; uniform vec3 sunDir; uniform float gloom; ${HGLSL} ${SKY}
        float lace(vec2 p){ float a = abs(vn(p) - 0.5) * 2.0, b = abs(vn(p * 2.3 + 7.0) - 0.5) * 2.0; return (1.0 - smoothstep(0.0, 0.34, a)) * 0.7 + (1.0 - smoothstep(0.0, 0.4, b)) * 0.5; }
        void main(){
          vec2 p = vW.xz; vec3 pt = part(p); if (pt.z > 0.93 && vW.y < uLev - dep(p) * 0.92) discard;
          float dist = length(cameraPosition - vW), e = 0.12 + dist * 0.004, h0 = height(p); vec2 s = vec2(height(p + vec2(e, 0.0)) - h0, height(p + vec2(0.0, e)) - h0) / e;
          float fin = 1.0 / (1.0 + dist * 0.035); vec2 q = p + vec2(uT * 0.35, -uT * 0.2), q2 = p * 1.7 - vec2(uT * 0.3, uT * 0.42); float b0 = vn(q * 1.6) + 0.5 * vn(q2 * 2.4) + 0.25 * vn(q * 7.0); s += fin * 0.85 * vec2(vn((q + vec2(0.1, 0.0)) * 1.6) + 0.5 * vn((q2 + vec2(0.17, 0.0)) * 2.4) + 0.25 * vn((q + vec2(0.1, 0.0)) * 7.0) - b0, vn((q + vec2(0.0, 0.1)) * 1.6) + 0.5 * vn((q2 + vec2(0.0, 0.17)) * 2.4) + 0.25 * vn((q + vec2(0.0, 0.1)) * 7.0) - b0) * 1.5;
          float gust = vn(p * 0.035 + uT * 0.02); s *= 0.75 + 0.5 * gust;
          vec3 V = normalize(cameraPosition - vW), N = normalize(vec3(-s.x, 1.0, -s.y)); if (dot(N, V) < 0.0) N = normalize(N - 1.8 * dot(N, V) * V);
          float c = clamp(dot(N, V), 0.0, 1.0), fr = 0.02 + 0.98 * pow(1.0 - c, 5.0); fr *= mix(1.0, 0.72, smoothstep(40.0, 250.0, dist)); vec3 r = reflect(-V, N); r.y = abs(r.y); vec3 sk = skyCol(r);
          float wall = smoothstep(0.8, 2.4, length(s)), up = clamp((vW.y - uLev) * 0.9 + 0.35, 0.0, 1.0), lit = 0.55 + 0.45 * clamp(dot(N, sunDir), 0.0, 1.0);
          vec3 deep = vec3(0.012, 0.19, 0.28), mid = vec3(0.03, 0.44, 0.52), teal = vec3(0.10, 0.62, 0.62); vec3 body = mix(deep, mid, up * 0.8 * lit + gust * 0.15); body += teal * pow(clamp(1.0 - c, 0.0, 1.0), 2.0) * up * 0.35;
          float dw = clamp((uLev - vW.y) / dep(p), 0.0, 1.0); vec3 wc = mix(vec3(0.16, 0.78, 0.76), vec3(0.02, 0.26, 0.34), pow(dw, 0.75) * 1.05); wc += 0.10 * (vn(vec2(dot(p, uP.zw) * 1.3, vW.y * 0.35 + uT * 2.2)) - 0.4); body = mix(body, wc, wall);
          vec3 col = mix(body, sk, fr * (1.0 - wall * 0.6)); 
          float sp = max(dot(r, sunDir), 0.0); col += vec3(1.0, 0.95, 0.82) * (pow(sp, 420.0) * 3.0 + pow(sp, 40.0) * 0.16) * (1.0 - wall);
          // foam: laced patches on the crests, round the hull and along the quay, thick where the water tears
          float hd = hullD(p), L = lace(p * 0.9 + vec2(sin(uT * 0.4), uT * 0.12)), L2 = lace(p * 2.1 - uT * 0.1);
          float fo = smoothstep(0.24, 0.42, h0 - pt.x) * 0.28 * L + (0.75 * exp(-hd * 1.5) + 0.35 * exp(-pow((hd - 1.6 - 0.4 * sin(uT * 0.9 + p.x * 0.3)) / 0.5, 2.0))) * (0.35 + L2) + 0.5 * exp((p.y + 2.0) * 1.8) * (0.3 + L2);
          float pf = pt.y * (0.45 + 0.75 * L2 + 0.35 * vn(p * 5.0)); pf += wall * smoothstep(0.55, 0.95, vn(vec2(dot(p, uP.zw) * 2.6, vW.y * 0.22 + uT * 1.6))) * 0.8 * pt.y; fo = clamp(fo + pf, 0.0, 1.0);
          col = mix(col, vec3(0.93, 0.97, 0.98) * (0.72 + 0.28 * lit), fo);
          float a = clamp(mix(0.86, 1.0, fr) + fo + wall, 0.0, 1.0); float hz = 1.0 - exp(-max(0.0, dist - 60.0) * 0.0032); col = mix(col, vec3(0.70, 0.79, 0.84), hz * 0.75);
          col *= mix(vec3(1.0), vec3(0.30, 0.22, 0.24), gloom);
          gl_FragColor = vec4(col, max(a, hz));
        }` });
    this.calm = new THREE.Mesh(calm, surface(false)); this.fine = new THREE.Mesh(fine, surface(true)); for (const m of [this.calm, this.fine]) { m.frustumCulled = false; m.renderOrder = 1; this.group.add(m); } this.fine.visible = false;
    // spray: thrown up by the lips as it opens and by the two walls when they meet
    const n = 20000, A = new Float32Array(n * 4), Bb = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const kind = i % 10 < 5 ? 0 : i % 10 < 8 ? 1 : 2; A.set([Math.pow(Math.random(), 1.5) * 300, Math.random() < 0.5 ? -1 : 1, kind, Math.random()], i * 4); Bb.set([Math.random(), Math.random(), Math.random()], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); sg.setAttribute('a', new THREE.BufferAttribute(A, 4)); sg.setAttribute('b', new THREE.BufferAttribute(Bb, 3));
    const sp = this.spray = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, defines: { PART: 1 }, vertexShader: `precision highp float; attribute vec4 a; attribute vec3 b; uniform float uPx; varying float vA; ${HGLSL}
      void main(){ float d = a.x, w = gap(d), t = uPT - when(d), big = step(0.80, b.z), g = 11.0, sc = 1.0 + w * 0.035; vec2 q; float y, life, al = 0.9, sz = 0.10 + 0.25 * b.y * b.y; vec2 p;
        if (a.z < 0.5) { t -= a.w * a.w * 2.6; float v = (5.0 + 13.0 * b.x) * (0.6 + 0.4 * sc) * (1.0 - 0.45 * a.w); life = 2.0 * v / g + 0.3; q = vec2(d + (b.y - 0.5) * 3.0 + 12.0 * t, a.y * (w * (1.05 + 0.10 * b.y) + t * (2.0 + 7.0 * b.y))); y = 1.5 + 0.28 * w + v * t - 0.5 * g * t * t; }
        else if (a.z < 1.5) { t -= 4.55 + 0.5 * a.w; float v = (6.0 + 17.0 * b.x * b.x) * sc * 0.62; life = 2.0 * v / g + 0.3; q = vec2(d + (b.y - 0.5) * 4.0, (b.y * 2.0 - 1.0) * (0.12 * w + 1.0 + (1.5 + 5.0 * a.w) * t)); y = 1.5 + v * t - 0.5 * g * t * t; }
        else { t = uPT - 1.6 - a.w * 5.5; life = 1.5; float yy = 34.0 - 24.0 * t; vec2 c = cameraPosition.xz + (vec2(b.x, b.y) - 0.5) * 60.0; q = vec2(0.0); y = yy; big = 0.0; al = 0.35; sz = 0.07; p = c; } // what went up comes down as rain
        if (a.z < 1.5) p = uP.xy + uP.zw * q.x + vec2(-uP.w, uP.z) * q.y;
        float on = step(0.0, t) * step(t, life) * step(0.0, uPT); vA = on * (big > 0.5 ? (a.z < 0.5 ? 0.05 : 0.05) : al) * smoothstep(life, life * 0.6, t); vec4 m = viewMatrix * vec4(p.x, uLev + y, p.y, 1.0); gl_Position = on > 0.5 ? projectionMatrix * m : vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = min(big > 0.5 ? 190.0 : 8.0, uPx * (big > 0.5 ? (2.0 + 3.2 * b.y) * sc * (0.6 + t * 0.6) : sz * sqrt(sc)) / max(0.5, -m.z)); }`,
      fragmentShader: 'precision highp float; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = vA * smoothstep(1.0, 0.15, r); if (a < 0.01) discard; gl_FragColor = vec4(0.95, 0.985, 1.0, a); }' })); sp.frustumCulled = false; sp.renderOrder = 3; sp.visible = false; this.group.add(sp);
  }
  // opens the water along a line, from (x, z) toward (dx, dz)
  part(x, z, dx, dz) { const l = Math.hypot(dx, dz); this.U.uP.value.set(x, z, dx / l, dz / l); this.pt = 0; }
  update(dt, px) {
    this.t += dt; if (px) this.U.uPx.value = px; if (this.pt >= 0) { this.pt += dt; if (this.pt > 22) this.pt = -1; }
    this.U.uT.value = this.t; this.U.uPT.value = this.pt; const o = this.pt >= 0; this.fine.visible = this.spray.visible = o; this.calm.visible = !o;
  }
  // the same surface as in the shader, for things that float: waves, and the bed where the water stands open
  at(x, z) {
    const t = this.t, qx = x + 0.6 * Math.sin(z * 0.11 + t * 0.3), qz = z + 0.6 * Math.cos(x * 0.09 - t * 0.25);
    if (this.pt >= 0) { const P = this.U.uP.value, rx = x - P.x, rz = z - P.y, d = rx * P.z + rz * P.w, l = Math.abs(-rx * P.w + rz * P.z), s = this.pt - (Math.sqrt(2500 + 240 * Math.max(d, 0)) - 50) / 120; if (d > -3 && s > 0 && s < 5.2) { const op = Math.min(1, s / 0.4) * (1 - Math.max(0, (s - 3) / 2.2)), w = Math.min(9 + 0.5 * Math.max(d, 0), 52); if (l < w * op) return this.level - bedAt(z, this.depth) - 0.5; } }
    return this.level + 0.7 * (0.15 * Math.sin(qx * 0.21 + qz * 0.13 + t * 0.95) + 0.095 * Math.sin(-qx * 0.17 + qz * 0.36 + t * 1.25) + 0.06 * Math.sin(qx * 0.62 + qz * 0.31 - t * 1.7) + 0.04 * Math.sin(-qx * 0.55 + qz * 0.88 + t * 2.1));
  }
  dispose() { for (const m of [this.calm, this.fine, this.spray]) { m.geometry.dispose(); m.material.dispose(); } }
}
