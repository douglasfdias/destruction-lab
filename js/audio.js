// Audio: real CC0 samples, layered, with distance delay/lowpass, a reverb send and a synthetic sub-bass layer for big booms.
import { SFX } from './sfx.js';

const SPEED_OF_SOUND = 343;
const DEBRIS = new Set(['rubble', 'crumble', 'stones', 'glassbreak', 'glassfall', 'woodbreak', 'woodfall', 'woodhit', 'metalfall', 'metalhit', 'metaldrop', 'glasshit', 'hit', 'can']);

export class Audio {
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.ready = false;
    this.listener = { x: 0, y: 0, z: 0, fx: 0, fz: -1 };
    this.muted = false;
    this.loops = {};
  }

  async init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.knee.value = 10;
    this.comp.ratio.value = 5;
    this.comp.attack.value = 0.003;
    this.comp.release.value = 0.25;
    // phone speakers can't play the deep sub: cut it so it doesn't eat headroom
    this.hp = c.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 50; this.hp.Q.value = 0.7;
    // brick-wall limiter at the very end: big blasts used to clip hard, and some Android phones mute the
    // speaker for a few seconds to protect it when they get loud saturated bass (the sound "disappeared")
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -6; this.limiter.knee.value = 0; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001; this.limiter.release.value = 0.12;
    this.outGain = c.createGain(); this.outGain.gain.value = 0.92;
    // soft clipper after the limiter: catches the fast peaks the limiter lets through (output never passes ~0.93)
    this.clip = c.createWaveShaper(); this.clip.oversample = '2x';
    const cv = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1, a = Math.abs(x); cv[i] = a < 0.7 ? x : Math.sign(x) * (0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3)); }
    this.clip.curve = cv;
    this.master.connect(this.hp).connect(this.comp).connect(this.limiter).connect(this.clip).connect(this.outGain).connect(c.destination);
    // reverb send (generated outdoor-ish impulse response)
    this.reverb = c.createConvolver();
    this.reverb.buffer = this._impulse(2.2, 2.8);
    this.revGain = c.createGain();
    this.revGain.gain.value = 0.35;
    this.reverb.connect(this.revGain).connect(this.master);
    // decode all samples
    const jobs = [];
    for (const [name, list] of Object.entries(SFX)) {
      this.buffers[name] = [];
      list.forEach((b64, i) => {
        const bin = atob(b64);
        const arr = new Uint8Array(bin.length);
        for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
        jobs.push(c.decodeAudioData(arr.buffer).then(buf => { this.buffers[name][i] = buf; }).catch(() => {}));
      });
    }
    await Promise.all(jobs);
    for (const k of Object.keys(this.buffers)) this.buffers[k] = this.buffers[k].filter(Boolean);
    this.ready = true;
  }

  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  // called every frame: if the system paused the audio (a long hitch, a call, the screen), bring it back
  watchdog(now) {
    if (!this.ctx || this.muted || document.hidden) return;
    if (this.ctx.state !== 'running' && (!this._wd || now - this._wd > 1000)) { this._wd = now; this.resume(); }
  }

  _impulse(seconds, decay) {
    const c = this.ctx, len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // early reflections cluster + diffuse tail
        const early = i < c.sampleRate * 0.08 && Math.random() < 0.004 ? (Math.random() * 2 - 1) * 0.8 : 0;
        d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - t, decay)) * 0.5 + early;
      }
    }
    return buf;
  }

  setListener(pos, dir) {
    this.listener.x = pos.x; this.listener.y = pos.y; this.listener.z = pos.z;
    const l = Math.hypot(dir.x, dir.z) || 1;
    this.listener.fx = dir.x / l; this.listener.fz = dir.z / l;
  }

  // name: sample set; opts: {pos, vol, rate, rateJitter, reverb, delay, lowpass, idx}
  play(name, opts = {}) {
    if (!this.ready || this.muted) return null;
    // sounds made by another boss's weapon come from where that boss stands
    if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos };
    const set = this.buffers[name];
    if (!set || !set.length) return null;
    const c = this.ctx;
    const buf = set[opts.idx != null ? opts.idx % set.length : (Math.random() * set.length) | 0];
    const src = c.createBufferSource();
    src.buffer = buf;
    const jit = opts.rateJitter != null ? opts.rateJitter : 0.08;
    src.playbackRate.value = (opts.rate || 1) * (1 + (Math.random() * 2 - 1) * jit);
    let vol = opts.vol != null ? opts.vol : 1;
    let delay = opts.delay || 0;
    let pan = 0, lp = opts.lowpass || 20000;
    if (opts.pos) {
      const dx = opts.pos.x - this.listener.x, dy = opts.pos.y - this.listener.y, dz = opts.pos.z - this.listener.z;
      const d = Math.hypot(dx, dy, dz);
      const ref = opts.ref || 6;
      vol *= Math.min(1, ref / Math.max(ref, d)) ** 0.85;
      if (opts.speedOfSound !== false) delay += d / SPEED_OF_SOUND;
      lp = Math.min(lp, 22000 / (1 + d * 0.035));
      // stereo pan from listener right vector
      const rx = -this.listener.fz, rz = this.listener.fx;
      pan = Math.max(-0.85, Math.min(0.85, (dx * rx + dz * rz) / Math.max(1, d)));
    }
    if (this._calmT && c.currentTime < this._calmT && DEBRIS.has(name)) { if (Math.random() < 0.6) return null; vol *= 0.4; }
    if (vol < 0.003) return null;
    // voice budget: a phone mixes only so many at once, and past that the whole sound drops out for a moment.
    // Quiet sounds are skipped first; reverb is the first luxury to go
    const nv = this._voices || 0;
    if (nv > 34 || (nv > 22 && vol < 0.45) || (nv > 14 && vol < 0.12)) return null;
    if (this._duckT && c.currentTime < this._duckT && vol < 0.75 && !opts.keep) return null;
    this._voices = nv + 1; src.onended = () => { this._voices--; };
    const g = c.createGain();
    g.gain.value = vol;
    let node = src;
    if (lp < 19000) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = Math.max(300, lp); f.Q.value = 0.5;
      node.connect(f); node = f;
    }
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    if (p) { p.pan.value = pan; node.connect(p); node = p; }
    node.connect(g);
    g.connect(this.master);
    const rv = opts.reverb != null ? opts.reverb : 0.25;
    if (rv > 0 && nv < 12) {
      const rg = c.createGain(); rg.gain.value = rv * vol;
      g.connect(rg).connect(this.reverb);
    }
    const t = c.currentTime + delay;
    src.start(t);
    if (opts.duration) {
      g.gain.setValueAtTime(vol, t + opts.duration * 0.7);
      g.gain.linearRampToValueAtTime(0, t + opts.duration);
      src.stop(t + opts.duration + 0.05);
    }
    return { src, gain: g };
  }

  // synthetic sub-bass thump that makes the phone speaker "push" (layer under sampled booms)
  thump(power = 1, opts = {}) {
    if (!this.ready || this.muted) return;
    if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos };
    const c = this.ctx;
    // thumps landing together merge into one (several at once just add sub that the speaker can't take)
    const now0 = c.currentTime;
    if (this._lastThump && now0 - this._lastThump < 0.1 && power <= this._lastThumpP) return;
    this._lastThump = now0; this._lastThumpP = power;
    let delay = opts.delay || 0, vol = Math.min(0.6, 0.32 * power);
    if (opts.pos) {
      const d = Math.hypot(opts.pos.x - this.listener.x, opts.pos.y - this.listener.y, opts.pos.z - this.listener.z);
      delay += d / SPEED_OF_SOUND;
      vol *= Math.min(1, 14 / Math.max(14, d)) ** 0.6;
    }
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = 'sine';
    const f0 = 95 - Math.min(40, power * 10);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.35 + power * 0.25);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6 + power * 0.5);
    // gentle saturation so small speakers reproduce some of it as harmonics
    const ws = c.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.5); }
    ws.curve = curve;
    o.connect(ws).connect(g).connect(this.master);
    o.start(t); o.stop(t + 1.4 + power * 0.5);
  }

  // shared noise: brown (deep rumble) and white (grains), made once
  _noise() {
    if (this._brown) return;
    const c = this.ctx, sr = c.sampleRate;
    this._brown = c.createBuffer(1, sr * 4, sr);
    const b = this._brown.getChannelData(0);
    let last = 0, peak = 0;
    for (let i = 0; i < b.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last; peak = Math.max(peak, Math.abs(last)); }
    for (let i = 0; i < b.length; i++) b[i] /= peak;
    this._white = c.createBuffer(1, sr, sr);
    const w = this._white.getChannelData(0);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
  }
  // where a positional synthetic layer starts, how loud it is and its pan: [delay, vol, pan]
  _spatial(opts, ref = 10) {
    let delay = opts.delay || 0, vol = 1, pan = 0;
    if (opts.pos) {
      const dx = opts.pos.x - this.listener.x, dy = opts.pos.y - this.listener.y, dz = opts.pos.z - this.listener.z;
      const d = Math.hypot(dx, dy, dz);
      delay += d / SPEED_OF_SOUND;
      vol = Math.min(1, ref / Math.max(ref, d)) ** 0.7;
      const rx = -this.listener.fz, rz = this.listener.fx;
      pan = Math.max(-0.7, Math.min(0.7, (dx * rx + dz * rz) / Math.max(1, d)));
    }
    return [delay, vol, pan];
  }
  _out(node, vol, pan, rv) {
    const c = this.ctx, g = c.createGain();
    g.gain.value = vol;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node.connect(p).connect(g); } else node.connect(g);
    g.connect(this.master);
    if (rv > 0) { const r = c.createGain(); r.gain.value = rv; g.connect(r).connect(this.reverb); }
    return g;
  }

  // a building (or a big piece of one) coming down: heavy and low, no screech. Layers, all synthetic:
  // sub thump + a deep brown-noise rumble that "rolls" (uneven swells) + a low crunch band + a shower of short
  // stone/concrete knocks (260 Hz–2 kHz) that thins out. power ~0.3 (a chunk of a wall) .. 2 (the whole house)
  collapse(power = 1, opts = {}) {
    if (!this.ready || this.muted) return;
    if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos };
    const c = this.ctx;
    // the phone can't take many of these at once: keep at most 3 running, close ones merge into the louder
    const now = c.currentTime;
    this._coll = (this._coll || []).filter(t => t > now);
    if (this._coll.length >= 3 || (this._lastColl && now - this._lastColl < 0.12 && power < 1)) { this.thump(Math.min(1, power * 0.6), opts); return; }
    this._lastColl = now;
    this._noise();
    const P = Math.max(0.2, Math.min(2, power));
    const [delay, sv, pan] = this._spatial(opts, 12);
    const vol = sv * (opts.vol != null ? opts.vol : 1);
    if (vol < 0.01) return;
    const t0 = now + delay, dur = 1.1 + P * 1.5;
    this._coll.push(t0 + dur);
    // sub
    this.thump(Math.min(1.3, 0.45 + P * 0.5), opts);
    // rumble: brown noise, two lowpasses, rolling swells
    const rs = c.createBufferSource(); rs.buffer = this._brown; rs.loop = true;
    const l1 = c.createBiquadFilter(); l1.type = 'lowpass'; l1.frequency.value = 260 + P * 60; l1.Q.value = 0.6;
    const l2 = c.createBiquadFilter(); l2.type = 'lowpass'; l2.frequency.value = 520; l2.Q.value = 0.5;
    const rg = c.createGain(); rg.gain.value = 0;
    rs.connect(l1).connect(l2).connect(rg);
    this._out(rg, vol * Math.min(1, 0.5 + P * 0.35), pan, 0.35);
    rg.gain.setValueAtTime(0.0001, t0);
    rg.gain.linearRampToValueAtTime(1, t0 + 0.06);
    for (let t = 0.12; t < dur; t += 0.1 + Math.random() * 0.16) {
      const env = Math.exp(-2.6 * t / dur);
      rg.gain.linearRampToValueAtTime(env * (0.45 + Math.random() * 0.55), t0 + t);
    }
    rg.gain.linearRampToValueAtTime(0, t0 + dur + 0.25);
    rs.start(t0, Math.random() * 3); rs.stop(t0 + dur + 0.4);
    // crunch: the mass breaking, a low band that dies sooner
    const cs = c.createBufferSource(); cs.buffer = this._brown; cs.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 330; bp.Q.value = 0.9;
    const cg = c.createGain(); cg.gain.value = 0;
    cs.connect(bp).connect(cg);
    this._out(cg, vol * 0.7, pan, 0.3);
    const cd = 0.5 + P * 0.45;
    cg.gain.setValueAtTime(0.0001, t0);
    cg.gain.linearRampToValueAtTime(1, t0 + 0.03);
    cg.gain.exponentialRampToValueAtTime(0.25, t0 + cd * 0.5);
    cg.gain.exponentialRampToValueAtTime(0.0001, t0 + cd);
    cs.start(t0, Math.random() * 3); cs.stop(t0 + cd + 0.05);
    // knocks: short filtered grains, dense at first, thinning out, lower and quieter as they go
    const n = Math.round(6 + 12 * Math.min(1.5, P));
    const kb = c.createGain(); kb.gain.value = 1;
    this._out(kb, vol * 0.8, pan, 0.45);
    for (let i = 0; i < n; i++) {
      const u = Math.random(), t = 0.02 + dur * 0.8 * Math.pow(u, 1.6);
      const len = 0.025 + Math.random() * 0.05;
      const s = c.createBufferSource(); s.buffer = this._white;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 260 + Math.random() * (1900 - 1100 * u); f.Q.value = 1.4;
      const g = c.createGain();
      const a = (0.35 + Math.random() * 0.65) * (1 - 0.6 * u);
      g.gain.setValueAtTime(0.0001, t0 + t);
      g.gain.exponentialRampToValueAtTime(a, t0 + t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + len);
      s.connect(f).connect(g).connect(kb);
      s.start(t0 + t, Math.random() * 0.9); s.stop(t0 + t + len + 0.02);
    }
  }

  // a structure straining before it gives way: a low groan (wood/concrete under load), no high creak
  groan(opts = {}) {
    if (!this.ready || this.muted) return;
    if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos };
    const c = this.ctx;
    this._noise();
    const [delay, sv, pan] = this._spatial(opts, 12);
    const vol = sv * (opts.vol != null ? opts.vol : 1);
    if (vol < 0.01) return;
    const t0 = c.currentTime + delay, dur = 1.4 + Math.random() * 0.8;
    // a rough low tone that bends down: sawtooth through a lowpass, wobbling
    const o = c.createOscillator(); o.type = 'sawtooth';
    const f0 = 70 + Math.random() * 30;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.linearRampToValueAtTime(f0 * 1.12, t0 + dur * 0.3);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t0 + dur);
    const lfo = c.createOscillator(); lfo.frequency.value = 5 + Math.random() * 4;
    const lg = c.createGain(); lg.gain.value = f0 * 0.04;
    lfo.connect(lg).connect(o.frequency);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2.5;
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.linearRampToValueAtTime(0.5, t0 + dur * 0.35);
    og.gain.linearRampToValueAtTime(0.3, t0 + dur * 0.75);
    og.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(lp).connect(og);
    this._out(og, vol * 0.6, pan, 0.4);
    // grit: brown noise in a low band, swelling with the groan
    const ns = c.createBufferSource(); ns.buffer = this._brown; ns.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 240; bp.Q.value = 1.2;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t0);
    ng.gain.linearRampToValueAtTime(0.8, t0 + dur * 0.5);
    ng.gain.linearRampToValueAtTime(0, t0 + dur);
    ns.connect(bp).connect(ng);
    this._out(ng, vol * 0.5, pan, 0.4);
    o.start(t0); lfo.start(t0); ns.start(t0, Math.random() * 3);
    o.stop(t0 + dur + 0.05); lfo.stop(t0 + dur + 0.05); ns.stop(t0 + dur + 0.05);
  }

  // rubber chicken squeak (galinha-bomba): a nasal tone that bends up and falls back
  squeak(opts = {}) {
    if (!this.ready || this.muted) return;
    if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos };
    const c = this.ctx, [delay, sv, pan] = this._spatial(opts, 6);
    const vol = sv * (opts.vol != null ? opts.vol : 0.5);
    if (vol < 0.01) return;
    const t0 = c.currentTime + delay, dur = opts.dur || (0.18 + Math.random() * 0.12), f = (opts.pitch || 1) * (520 + Math.random() * 120);
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(f * 1.9, t0 + dur * 0.35);
    o.frequency.exponentialRampToValueAtTime(f * 1.2, t0 + dur);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 2.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(1, t0 + 0.02);
    g.gain.setValueAtTime(1, t0 + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(bp).connect(g);
    this._out(g, vol, pan, 0.15);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  // electric discharge (Raio Tesla): mains-like buzz + crackle, mostly in the low mids
  // ---- chicken voice: a buzzy source through two vowel formants (F1/F2), like a cartoon hen ----
  // f0: [[t, Hz], ...] relative to t0; fm: [[t, F1, F2], ...]
  _voice(t0, dur, f0, fm, vol, out, opts = {}) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sawtooth';
    const o2 = c.createOscillator(); o2.type = 'square';
    o.frequency.setValueAtTime(f0[0][1], t0); o2.frequency.setValueAtTime(f0[0][1] * 1.01, t0);
    for (const [t, f] of f0.slice(1)) { o.frequency.linearRampToValueAtTime(f, t0 + t); o2.frequency.linearRampToValueAtTime(f * 1.01, t0 + t); }
    if (opts.vib) {
      const l = c.createOscillator(); l.frequency.value = opts.vib[0];
      const lg = c.createGain(); lg.gain.value = opts.vib[1];
      l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
      l.start(t0); l.stop(t0 + dur + 0.05);
    }
    const src = c.createGain(); src.gain.value = 0.5;
    const o2g = c.createGain(); o2g.gain.value = 0.35;
    o.connect(src); o2.connect(o2g).connect(src);
    const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 3.5;
    const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 5;
    f1.frequency.setValueAtTime(fm[0][1], t0); f2.frequency.setValueAtTime(fm[0][2], t0);
    for (const [t, a, b] of fm.slice(1)) { f1.frequency.linearRampToValueAtTime(a, t0 + t); f2.frequency.linearRampToValueAtTime(b, t0 + t); }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.2));
    g.gain.setValueAtTime(vol, t0 + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const f2g = c.createGain(); f2g.gain.value = 0.7;
    src.connect(f1).connect(g); src.connect(f2).connect(f2g).connect(g);
    // breath / rasp
    const n = c.createBufferSource(); n.buffer = this._white; n.loop = true;
    const nb = c.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 2800; nb.Q.value = 1.2;
    const ng = c.createGain(); ng.gain.value = opts.rasp != null ? opts.rasp : 0.12;
    n.connect(nb).connect(ng).connect(g);
    g.connect(out);
    o.start(t0); o2.start(t0); n.start(t0, Math.random() * 0.8);
    o.stop(t0 + dur + 0.03); o2.stop(t0 + dur + 0.03); n.stop(t0 + dur + 0.03);
  }
  // "buk buk buk… ba-GAWK!" — when the boss grabs the hen
  cluck(opts = {}) {
    if (!this.ready || this.muted) return;
    if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos };
    this._noise();
    const c = this.ctx, [delay, sv, pan] = this._spatial(opts, 6);
    const vol = sv * (opts.vol != null ? opts.vol : 0.6);
    if (vol < 0.01) return;
    const out = c.createGain(); out.gain.value = 1;
    this._out(out, vol, pan, 0.12);
    const p = opts.pitch || (0.95 + Math.random() * 0.12);
    let t = c.currentTime + delay;
    const nb = opts.short ? 1 : 2 + ((Math.random() * 2) | 0);
    for (let i = 0; i < nb; i++) {                       // buk
      const f = (430 + Math.random() * 60) * p, d = 0.07 + Math.random() * 0.03;
      this._voice(t, d, [[0, f], [d * 0.4, f * 1.25], [d, f * 0.9]], [[0, 650, 1700], [d, 800, 1900]], 0.6, out, { rasp: 0.08 });
      t += d + 0.06 + Math.random() * 0.05;
    }
    if (opts.short) return;
    t += 0.04;
    const fa = 520 * p;                                   // ba-
    this._voice(t, 0.08, [[0, fa], [0.08, fa * 1.15]], [[0, 700, 1800], [0.08, 900, 2000]], 0.7, out);
    t += 0.1;
    const fb = 640 * p, d = 0.32 + Math.random() * 0.1;   // GAWK!
    this._voice(t, d, [[0, fb], [d * 0.25, fb * 1.45], [d * 0.6, fb * 1.3], [d, fb * 0.8]], [[0, 800, 1900], [d * 0.3, 1250, 2500], [d, 900, 2100]], 0.9, out, { rasp: 0.18 });
  }
  // panicked "BRAAAAWK!" with vibrato and voice cracks — when the hen is thrown (and right before it pops)
  chickenScream(opts = {}) {
    if (!this.ready || this.muted) return;
    if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos };
    this._noise();
    const c = this.ctx, [delay, sv, pan] = this._spatial(opts, 8);
    const vol = sv * (opts.vol != null ? opts.vol : 0.8);
    if (vol < 0.01) return;
    const out = c.createGain(); out.gain.value = 1;
    this._out(out, vol, pan, 0.2);
    const p = opts.pitch || (0.95 + Math.random() * 0.15);
    const t0 = c.currentTime + delay, d = opts.dur || (0.9 + Math.random() * 0.25);
    const f = 700 * p;
    // the long scream, with a crack (pitch flip) in the middle
    const pts = [[0, f * 0.8], [0.08, f * 1.35], [d * 0.35, f * 1.5], [d * 0.36, f * 1.95], [d * 0.5, f * 1.85], [d * 0.51, f * 1.4], [d * 0.85, f * 1.3], [d, f * 0.85]];
    this._voice(t0, d, pts, [[0, 900, 2200], [0.1, 1300, 2700], [d * 0.8, 1200, 2600], [d, 900, 2200]], 0.85, out, { vib: [13, f * 0.07], rasp: 0.25 });
    // an extra "bwak-bwak!" if it's a long one
    if (!opts.dur) for (let i = 0; i < 2; i++) {
      const tt = t0 + d + 0.05 + i * 0.14, ff = f * (1.3 - i * 0.1);
      this._voice(tt, 0.1, [[0, ff], [0.04, ff * 1.3], [0.1, ff]], [[0, 1000, 2300], [0.1, 1200, 2500]], 0.7, out, { rasp: 0.2 });
    }
  }
  // tesla charging: mains hum + rising whine + irregular crackle. returns {set(charge), stop()}
  teslaCharge(opts = {}) {
    if (!this.ready || this.muted) return { set() {}, stop() {} };
    this._noise();
    const c = this.ctx, t0 = c.currentTime;
    const out = c.createGain(); out.gain.value = 0;
    out.gain.linearRampToValueAtTime((opts.vol || 0.5) * 0.7, t0 + 0.08);
    out.connect(this.master);
    const rv = c.createGain(); rv.gain.value = 0.2; out.connect(rv).connect(this.reverb);
    // hum: 100 Hz buzz, slightly distorted
    const h = c.createOscillator(); h.type = 'sawtooth'; h.frequency.value = 100;
    const h2 = c.createOscillator(); h2.type = 'square'; h2.frequency.value = 150;
    const hl = c.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 900; hl.Q.value = 2;
    const hg = c.createGain(); hg.gain.value = 0.18;
    const h2g = c.createGain(); h2g.gain.value = 0.08;
    h.connect(hl); h2.connect(h2g).connect(hl); hl.connect(hg).connect(out);
    // whine: rises with the charge, wobbling
    const w = c.createOscillator(); w.type = 'triangle'; w.frequency.value = 380;
    const wl = c.createOscillator(); wl.frequency.value = 9; const wlg = c.createGain(); wlg.gain.value = 18;
    wl.connect(wlg).connect(w.frequency);
    const wg = c.createGain(); wg.gain.value = 0.05;
    w.connect(wg).connect(out);
    // crackle: noise gated by two square LFOs of unrelated rates (irregular sparks)
    const n = c.createBufferSource(); n.buffer = this._white; n.loop = true;
    const nb = c.createBiquadFilter(); nb.type = 'highpass'; nb.frequency.value = 2500;
    const gate = c.createGain(); gate.gain.value = 0;
    const l1 = c.createOscillator(); l1.type = 'square'; l1.frequency.value = 23;
    const l2 = c.createOscillator(); l2.type = 'square'; l2.frequency.value = 37.3;
    // each square -> 0/1 through a step shaper, then multiplied (gain modulation): on only when both are on
    const step = new Float32Array(256); for (let i = 128; i < 256; i++) step[i] = 1;
    const s1 = c.createWaveShaper(); s1.curve = step; const s2 = c.createWaveShaper(); s2.curve = step;
    const mul = c.createGain(); mul.gain.value = 0;
    l1.connect(s1).connect(mul); l2.connect(s2).connect(mul.gain);
    const ng = c.createGain(); ng.gain.value = 0.0;
    mul.connect(gate.gain);
    n.connect(nb).connect(gate).connect(ng).connect(out);
    const all = [h, h2, w, wl, n, l1, l2];
    all.forEach(x => x.start(t0));
    return {
      set(k) {
        const t = c.currentTime;
        w.frequency.setTargetAtTime(380 + k * 2200, t, 0.06);
        wg.gain.setTargetAtTime(0.04 + k * 0.1, t, 0.06);
        hg.gain.setTargetAtTime(0.16 + k * 0.12, t, 0.06);
        hl.frequency.setTargetAtTime(700 + k * 1500, t, 0.06);
        ng.gain.setTargetAtTime(k * k * 0.16, t, 0.06);
        l1.frequency.setTargetAtTime(17 + k * 30, t, 0.1);
      },
      stop(fade = 0.06) {
        const t = c.currentTime;
        out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, fade / 3);
        all.forEach(x => { try { x.stop(t + fade + 0.1); } catch (e) {} });
      },
    };
  }
  // the bolt: a sharp crack, a buzzing jittery arc and a sizzle; big ones add a short thunder roll
  zap(power = 1, opts = {}) {
    if (!this.ready || this.muted) return;
    if (!opts.pos && this.ctxPos) opts = { ...opts, pos: this.ctxPos };
    const c = this.ctx, [delay, sv, pan] = this._spatial(opts, 8);
    const vol = sv * (opts.vol != null ? opts.vol : 0.8);
    if (vol < 0.01) return;
    this._noise();
    const t0 = c.currentTime + delay, P = Math.max(0.1, Math.min(1.2, power)), dur = 0.25 + P * 0.5;
    const out = c.createGain(); out.gain.value = 1;
    this._out(out, vol, pan, 0.35);
    // crack(s): very short bright noise bursts
    for (const [dt, a] of [[0, 1], [0.025 + Math.random() * 0.02, 0.6], [dur * 0.5, 0.4 * P]]) {
      const s = c.createBufferSource(); s.buffer = this._white;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
      const g = c.createGain(), t = t0 + dt;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a * 0.6, t + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      s.connect(hp).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + 0.05);
    }
    // arc: buzzing saw, frequency-jittered by two LFOs, distorted
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 95 + P * 40;
    const j1 = c.createOscillator(); j1.type = 'sawtooth'; j1.frequency.value = 7.3;
    const j2 = c.createOscillator(); j2.type = 'square'; j2.frequency.value = 31;
    const j1g = c.createGain(); j1g.gain.value = 40; const j2g = c.createGain(); j2g.gain.value = 25;
    j1.connect(j1g).connect(o.frequency); j2.connect(j2g).connect(o.frequency);
    const ws = c.createWaveShaper(); const cu = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cu[i] = Math.tanh(x * 4); }
    ws.curve = cu;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.6;
    const ag = c.createGain();
    ag.gain.setValueAtTime(0.0001, t0); ag.gain.exponentialRampToValueAtTime(0.55, t0 + 0.01);
    for (let t = 0.03; t < dur; t += 0.03 + Math.random() * 0.05) ag.gain.linearRampToValueAtTime((0.2 + Math.random() * 0.4) * (1 - t / dur), t0 + t);
    ag.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(ws).connect(bp).connect(ag).connect(out);
    [o, j1, j2].forEach(x => { x.start(t0); x.stop(t0 + dur + 0.05); });
    // sizzle: chopped high noise
    const s = c.createBufferSource(); s.buffer = this._white; s.loop = true;
    const sb = c.createBiquadFilter(); sb.type = 'bandpass'; sb.frequency.value = 5000; sb.Q.value = 0.7;
    const sg = c.createGain(); sg.gain.setValueAtTime(0, t0);
    for (let t = 0; t < dur * 1.3; t += 0.01 + Math.random() * 0.025) sg.gain.setValueAtTime(Math.random() < 0.6 ? (0.15 + Math.random() * 0.35) * (1 - t / (dur * 1.3)) : 0, t0 + t);
    sg.gain.setValueAtTime(0, t0 + dur * 1.3);
    s.connect(sb).connect(sg).connect(out); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur * 1.3 + 0.03);
    // thunder roll on strong bolts
    if (P > 0.5) {
      const r = c.createBufferSource(); r.buffer = this._brown; r.loop = true;
      const rl = c.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 380;
      const rg = c.createGain(), td = 0.6 + P * 0.6;
      rg.gain.setValueAtTime(0.0001, t0 + 0.02); rg.gain.exponentialRampToValueAtTime(0.7 * P, t0 + 0.08); rg.gain.exponentialRampToValueAtTime(0.0001, t0 + td);
      r.connect(rl).connect(rg).connect(out); r.start(t0, Math.random() * 3); r.stop(t0 + td + 0.05);
    }
  }
  // mini-nuke: an epic boom — crack, a huge roar that rolls on for seconds, the fireball's rising "fwoom",
  // and echoes coming back from the city
  nukeBoom(opts = {}) {
    if (!this.ready || this.muted) return;
    this._noise();
    const c = this.ctx, [delay, sv, pan] = this._spatial(opts, 40);
    const vol = sv * (opts.vol != null ? opts.vol : 1);
    const t0 = c.currentTime + delay;
    const pos = opts.pos;
    this._duckT = c.currentTime + 1.5; // the blast owns the mixer for a moment: lesser sounds wait
    this.play('explosion', { pos, vol: 1, rate: 0.55, reverb: 1, ref: 40, idx: 0 });
    this.play('cannon', { pos, vol: 0.9, rate: 0.42, reverb: 1, ref: 40, idx: 1 });
    this.thump(2.2, { pos });
    // roar: brown noise in a low band, a big swell that rolls for ~8 s
    const r = c.createBufferSource(); r.buffer = this._brown; r.loop = true;
    const l1 = c.createBiquadFilter(); l1.type = 'lowpass'; l1.frequency.value = 420; l1.Q.value = 0.7;
    const l2 = c.createBiquadFilter(); l2.type = 'lowpass'; l2.frequency.value = 900;
    const rg = c.createGain();
    rg.gain.setValueAtTime(0.0001, t0); rg.gain.linearRampToValueAtTime(1, t0 + 0.25);
    for (let t = 0.4; t < 8; t += 0.25 + Math.random() * 0.4) rg.gain.linearRampToValueAtTime(Math.exp(-t / 3.2) * (0.6 + Math.random() * 0.4), t0 + t);
    rg.gain.linearRampToValueAtTime(0, t0 + 8.5);
    l1.frequency.setValueAtTime(700, t0); l1.frequency.exponentialRampToValueAtTime(160, t0 + 6);
    r.connect(l1).connect(l2).connect(rg);
    this._out(rg, vol * 0.9, pan, 0.6);
    r.start(t0, Math.random() * 3); r.stop(t0 + 8.6);
    // the fireball rising: a filtered noise sweep "fwoooom"
    const f = c.createBufferSource(); f.buffer = this._white; f.loop = true;
    const fb = c.createBiquadFilter(); fb.type = 'bandpass'; fb.Q.value = 1.4;
    fb.frequency.setValueAtTime(180, t0 + 0.3); fb.frequency.exponentialRampToValueAtTime(1400, t0 + 3.5);
    const fg = c.createGain();
    fg.gain.setValueAtTime(0.0001, t0 + 0.3); fg.gain.exponentialRampToValueAtTime(0.35, t0 + 1.2); fg.gain.exponentialRampToValueAtTime(0.0001, t0 + 4);
    f.connect(fb).connect(fg);
    this._out(fg, vol * 0.7, pan, 0.5);
    f.start(t0 + 0.3, Math.random() * 0.5); f.stop(t0 + 4.1);
    // echoes from the buildings
    for (const [d, v, lp] of [[0.75, 0.45, 1600], [1.6, 0.3, 1000], [2.7, 0.18, 700]]) this.play('explosion', { pos, vol: v, rate: 0.6, delay: d, lowpass: lp, reverb: 0.9, ref: 40, keep: true });
    // debris raining down
    if (this.collapse) setTimeout(() => this.collapse(1.2, { pos, vol: 0.8 }), 900);
  }


  // cartoon falling whistle (bigorna): a soft tone gliding down for `dur` seconds
  whistle(dur = 1, opts = {}) {
    if (!this.ready || this.muted) return;
    const c = this.ctx, [delay, sv, pan] = this._spatial(opts, 14);
    const vol = sv * (opts.vol != null ? opts.vol : 0.35);
    if (vol < 0.01) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(1500, t0); o.frequency.exponentialRampToValueAtTime(380, t0 + dur);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(1, t0 + 0.15);
    g.gain.setValueAtTime(1, t0 + dur * 0.9); g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(lp).connect(g); this._out(g, vol, pan, 0.2);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  // filtered-noise hiss (fuse, rocket thrust). returns handle with stop()
  hiss(opts = {}) {
    if (!this.ready || this.muted) return { stop() {}, set() {} };
    const c = this.ctx;
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.002 ? 3 : 1);
    const src = c.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = opts.freq || 4500; f.Q.value = opts.q || 1.2;
    const g = c.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(opts.vol || 0.25, c.currentTime + 0.05);
    src.connect(f).connect(g).connect(this.master);
    src.start();
    return {
      set(freq, vol) {
        if (freq) f.frequency.setTargetAtTime(freq, c.currentTime, 0.05);
        if (vol != null) g.gain.setTargetAtTime(vol, c.currentTime, 0.05);
      },
      stop(fade = 0.08) {
        g.gain.setTargetAtTime(0, c.currentTime, fade / 3);
        src.stop(c.currentTime + fade + 0.1);
      },
    };
  }

  beep(freq = 1800, dur = 0.06, vol = 0.18) {
    if (!this.ready || this.muted) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'square'; o.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  loop(name, vol) {
    if (!this.ready) return;
    if (this.loops[name]) { this.loops[name].gain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.3); return; }
    const set = this.buffers[name];
    if (!set || !set.length) return;
    const src = this.ctx.createBufferSource();
    src.buffer = set[0]; src.loop = true;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(g).connect(this.master); src.start();
    this.loops[name] = { src, gain: g };
  }

  // positional burning loop; returns handle to update/stop
  positionalLoop(name, pos, vol) {
    if (!this.ready || this.muted) return null;
    const set = this.buffers[name];
    if (!set || !set.length || (this._ploops || 0) >= 5) return null;
    this._ploops = (this._ploops || 0) + 1;
    const c = this.ctx;
    const src = c.createBufferSource(); src.onended = () => { this._ploops--; };
    src.buffer = set[0]; src.loop = true;
    src.loopStart = 0; src.loopEnd = set[0].duration;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(g).connect(this.master);
    src.start(0, Math.random() * set[0].duration * 0.8);
    const self = this;
    return {
      update(p, v) {
        const d = Math.hypot(p.x - self.listener.x, p.y - self.listener.y, p.z - self.listener.z);
        g.gain.setTargetAtTime(v * Math.min(1, 5 / Math.max(5, d)), c.currentTime, 0.2);
      },
      stop() { g.gain.setTargetAtTime(0, c.currentTime, 0.3); src.stop(c.currentTime + 1.2); },
    };
  }
}

// Vibration (Android). Patterns in ms.
export const Haptics = {
  enabled: true,
  last: 0,
  pulse(pattern) {
    if (!this.enabled || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch (e) {}
  },
  // strength 0..1+ ; scaled single/double pulses
  impact(strength) {
    const now = performance.now();
    if (now - this.last < 40 && strength < 0.6) return;
    this.last = now;
    const s = Math.min(1.6, strength);
    if (s < 0.15) this.pulse(8);
    else if (s < 0.4) this.pulse(18);
    else if (s < 0.8) this.pulse([40, 30, 25]);
    else if (s < 1.2) this.pulse([90, 40, 60, 40, 30]);
    else this.pulse([160, 50, 120, 50, 90, 60, 50]);
  },
};
