// Start screens: Laboratory or Duel, then a carousel of scenes with pictures.
// To add a scene: one line in SCENES, a 1200x556 picture in img/ and its name in sw.js.
const $ = id => document.getElementById(id);
export const SCENES = [
  { id: 'casa', name: 'Casa', text: 'Dois andares, garagem e carros na porta' },
  { id: 'posto', scene: 'posto', name: 'Posto', text: 'Bombas, loja e caminhão-tanque: tudo explode' },
  { id: 'vapor', scene: 'vapor', name: 'Mundo a Vapor', text: 'A locomotiva na fachada e a roda-gigante' },
  { id: 'sobrado', scene: 'sobrado', name: 'Casarão', text: 'Telhado colonial, quintal e piscina' },
  { id: 'porto', scene: 'porto', name: 'Porto', text: 'Um cargueiro para explorar, contêineres e o mar' },
  { id: 'castelo', scene: 'castelo', name: 'Castelo', text: 'Salão do trono, torres que tombam e catapulta' },
];
export class Menu {
  constructor(game) {
    this.game = game; this.i = Math.max(0, SCENES.findIndex(s => s.id === game.loadPref('scene', 'casa'))); this.dx = 0;
    const deck = $('sc-deck'), dots = $('sc-dots');
    this.cards = SCENES.map((s, k) => {
      const b = document.createElement('button'); b.className = 'sc-card'; b.type = 'button'; b.setAttribute('aria-label', s.name);
      const im = document.createElement('img'); im.src = `./img/${s.id}.webp`; im.alt = ''; im.draggable = false; im.decoding = 'async';
      const t = document.createElement('span'); t.className = 'sc-t'; const n = document.createElement('b'), d = document.createElement('i'); n.textContent = s.name; d.textContent = s.text; t.append(n, d); b.append(im, t); deck.append(b);
      b.addEventListener('click', () => { if (this.moved) return; if (k === this.i) this.play(); else this.go(k); }); return b;
    });
    this.dots = SCENES.map((s, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', s.name); b.addEventListener('click', () => this.go(k)); dots.append(b); return b; });
    $('sc-prev').addEventListener('click', () => this.go(this.i - 1)); $('sc-next').addEventListener('click', () => this.go(this.i + 1)); $('sc-play').addEventListener('click', () => this.play());
    $('m-lab').addEventListener('click', () => { game.goFullscreen(); this.show('scenes'); }); $('m-duel').addEventListener('click', () => { game.goFullscreen(); this.show('duel'); });
    for (const b of document.querySelectorAll('#start .back')) b.addEventListener('click', () => this.show('home'));
    $('m-help').addEventListener('click', () => $('start').classList.toggle('help')); $('tips').addEventListener('click', () => $('start').classList.remove('help'));
    // drag sideways to change
    let x0 = null; const end = e => { if (x0 === null) return; x0 = null; const w = this.cards[0].offsetWidth || 400, d = this.dx; this.dx = 0; deck.classList.remove('drag'); if (e.type !== 'pointercancel' && Math.abs(d) > Math.min(70, w * 0.14)) this.go(this.i - Math.sign(d)); else this.place(); setTimeout(() => { this.moved = false; }, 0); };
    deck.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    deck.addEventListener('pointerdown', e => { x0 = e.clientX; this.dx = 0; this.moved = false; });
    addEventListener('pointermove', e => { if (x0 === null) return; this.dx = e.clientX - x0; if (Math.abs(this.dx) > 8) { this.moved = true; deck.classList.add('drag'); this.place(); } }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    addEventListener('keydown', e => {
      if ($('start').style.display === 'none' || this.busy) return; const s = this.at;
      if (s === 'scenes') { if (e.key === 'ArrowLeft') this.go(this.i - 1); else if (e.key === 'ArrowRight') this.go(this.i + 1); else if (e.key === 'Enter' && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) this.play(); }
      if (e.key === 'Escape' && s !== 'home') this.show('home');
    });
    addEventListener('resize', () => this.place());
    this.place(); this.show('home');
  }
  show(at) { this.at = at; const s = $('start'); s.classList.remove('help'); s.dataset.at = at; this.busy = at === 'loading'; if (at === 'scenes') this.place(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
  go(k) { const n = SCENES.length; this.i = (k % n + n) % n; this.game.savePref('scene', SCENES[this.i].id); this.place(); }
  // the chosen one in front, its neighbours peeping out at the sides; the row goes round
  place() {
    const n = SCENES.length, w = this.cards[0].offsetWidth || 400, f = this.dx / w;
    this.cards.forEach((c, k) => {
      let o = k - this.i; if (o > n / 2) o -= n; if (o < -n / 2) o += n; if (n % 2 === 0 && Math.abs(o) === n / 2) o = (c._o || o) < 0 ? -n / 2 : n / 2; 
      const jump = c._o !== undefined && Math.abs(o - c._o) > 1.5; c._o = o; const p = o + f, a = Math.min(1, Math.abs(p)); c.style.transition = jump ? 'none' : '';
      c.style.transform = `translate(-50%, -50%) translateX(${p * 84}%) scale(${1 - 0.2 * a})`; c.style.zIndex = String(10 - Math.round(Math.abs(p) * 3)); c.style.opacity = Math.abs(p) > 1.6 ? '0' : '1'; c.style.setProperty('--dim', (0.55 * a).toFixed(2)); c.classList.toggle('on', k === this.i); c.tabIndex = k === this.i ? 0 : -1;
    });
    this.dots.forEach((d, k) => d.classList.toggle('on', k === this.i)); $('sc-bg').style.backgroundImage = `url(./img/${SCENES[this.i].id}.webp)`;
  }
  play() { if (this.busy) return; const s = SCENES[this.i]; this.game.savePref('scene', s.id); this.game.start('lab', s.scene ? { scene: s.scene } : {}); }
}
