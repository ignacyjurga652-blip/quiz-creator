/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — dźwięk podróży
   Muzyka: Scott Buckley (CC BY 4.0, www.scottbuckley.com.au), fragmenty dobrane do scen.
   Utwory przenikają się przy zmianie sceny. Głośność i barwa zależą od rozdziału i prędkości lotu.
   Do tego odgłosy miejsc (dudnienie, metro, ulica, wiatr) i reakcje na kliknięcia.
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const BASE = (document.currentScript.src || '').replace(/js\/podroz-dzwiek\.js.*$/, '') + 'audio/podroz/';
// [plik, od rozdziału, od miejsca w nim, tytuł]
const MUZ = [
  ['m1', 0, 0, 'Signal to Noise'], ['m2', 3, .90, 'Race The Sun'], ['m3', 5, .02, 'Passage Of Time'], ['m4', 7, 0, 'Omega'], ['m5', 10, 0, 'Celestial'],
  ['m6', 12, 0, 'Hiraeth'], ['m7', 13, .15, 'Aurora'], ['m8', 15, 0, 'Unraveling'], ['m9', 16, .05, 'Terminus'], ['m10', 18, .10, 'Aurora']
];
// energia rozdziału: 0 = szept, 1 = pełna moc
const EN = [.50, .62, .55, .66, .86, .74, .66, 1, .70, .84, .82, .66, .56, .66, .80, 1, .92, .90, .96, 1];
const CISZA = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
const FX = ['ulica', 'grzmot', 'swist', 'wybuch', 'fala', 'metal', 'szklo', 'klik'];

class Dzwiek {
  // trzeba utworzyć w chwili kliknięcia, inaczej przeglądarka nie pozwoli grać
  constructor() {
    const C = window.AudioContext || window.webkitAudioContext; this.c = new C(); this.c.resume(); this.on = true; this.cur = -1; this.pend = -1; this.wait = 0; this.level = 0; this.buf = {};
    const c = this.c, G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.cp = c.createDynamicsCompressor(); this.cp.threshold.value = -14; this.cp.ratio.value = 3; this.cp.connect(c.destination);
    this.master = G(0, this.cp); this.master.gain.linearRampToValueAtTime(1, c.currentTime + 1.2);
    this.an = c.createAnalyser(); this.an.fftSize = 256; this.an.smoothingTimeConstant = .72; this.fd = new Uint8Array(this.an.frequencyBinCount);
    this.mus = G(.8, this.master); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.lp.Q.value = .4; this.lp.connect(this.mus); this.lp.connect(this.an);
    // trzy odtwarzacze: gra, cichnie, czeka z następnym utworem
    this.pl = [0, 1, 2].map(() => { const a = new Audio(); a.preload = 'auto'; a.loop = true; a.src = CISZA; const p = a.play(); p && p.catch(() => {}); const g = G(0, this.lp); try { c.createMediaElementSource(a).connect(g); } catch (_) {} return { a, g, i: -1, st: 0 }; });
    // szumy: dudnienie w głębi, wiatr i pęd, tory metra
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .986 + (Math.random() * 2 - 1) * .014; d[i] = l * 9; }
    const noise = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = G(0, this.master); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(0, Math.random() * 3); return { b, g, s }; };
    this.deep = noise('lowpass', 95, .8); this.wind = noise('bandpass', 420, .7); this.rail = noise('bandpass', 180, 1.4);
    this.rlfo = c.createOscillator(); this.rlfo.type = 'square'; this.rlfo.frequency.value = 5.2; const rg = G(.35, this.rail.g.gain); rg.gain.value = 0; this.rg = rg; this.rlfo.connect(rg); this.rlfo.start();
    FX.forEach(f => fetch(BASE + 'fx-' + f + '.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => c.decodeAudioData(b, ok, no))).then(b => { this.buf[f] = b; }).catch(() => {}));
    this.vis = () => { if (document.hidden) this.pl.forEach(p => p.a.pause()); else if (this.on) this.pl.forEach(p => p.st && this.play(p)); }; document.addEventListener('visibilitychange', this.vis);
  }
  play(p) { const q = p.a.play(); q && q.catch(() => {}); }
  load(p, i) { p.i = i; p.st = 0; p.a.src = BASE + MUZ[i][0] + '.mp3'; p.a.load(); }
  idx(u, at) { let k = 0; for (let i = 0; i < MUZ.length; i++) if (u >= at(MUZ[i][1], MUZ[i][2])) k = i; return k; }
  swap(i) {
    const t = this.c.currentTime, fade = (p, v, s) => { p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(v, t, s); }, old = this.pl.find(p => p.st === 1); let p = this.pl.find(q => q.i === i);
    if (!p) { p = this.pl.find(q => q.st === 0) || this.pl.find(q => q !== old); this.load(p, i); }
    if (old && old !== p) { old.st = 2; fade(old, 0, 1.1); setTimeout(() => { if (old.st === 2) { old.st = 0; old.a.pause(); } }, 5200); }
    if (p.st !== 2) try { p.a.currentTime = 0; } catch (_) {} p.st = 1; this.play(p); fade(p, 1, old ? .9 : .5); this.cur = i;
  }
  // wywoływane w każdej klatce: miejsce na trasie, prędkość, otoczenie
  tick(u, vel, dt, at, chap, env) {
    if (!this.on) return; const c = this.c, t = c.currentTime, v = Math.min(1, Math.abs(vel) / 2.4), i = this.idx(u, at);
    if (i !== this.cur) { if (this.pend !== i) { this.pend = i; this.wait = 0; } this.wait += dt; if (this.wait > .35 || this.cur < 0) this.swap(i); }
    else { const n = MUZ[i + 1] && !this.pl.some(p => p.i === i + 1) && this.pl.find(p => p.st === 0); if (n && u > at(MUZ[i][1], MUZ[i][2]) + .8) this.load(n, i + 1); }
    const e = EN[chap] || .7, depth = u < at(3, .9) ? 1 - sm(at(0, .3), at(3, .85), u) : 0; this.en = (this.en || 0) + ((e + .22 * v) - (this.en || 0)) * (1 - Math.exp(-dt * 1.6));
    this.lp.frequency.setTargetAtTime(Math.min(19000, 700 * Math.pow(26, clamp(this.en - .32 * depth, .25, 1))), t, .4); this.mus.gain.setTargetAtTime(.42 + .46 * this.en, t, .5);
    this.deep.g.gain.setTargetAtTime(.75 * depth + .55 * (env.deep || 0) + .16 * v, t, .3); this.wind.g.gain.setTargetAtTime(.26 * v + .20 * (env.wind || 0), t, .25); this.wind.b.frequency.setTargetAtTime(300 + 1100 * v, t, .3);
    const r = env.rail || 0; this.rail.g.gain.setTargetAtTime(.55 * r, t, .12); this.rg.gain.setTargetAtTime(.30 * r, t, .12); this.loop('ulica', env.street || 0);
    this.an.getByteFrequencyData(this.fd); let b = 0; for (let k = 1; k < 7; k++) b += this.fd[k]; b /= 6 * 255; this.avg = this.avg === undefined ? b : this.avg + (b - this.avg) * (1 - Math.exp(-dt * .8)); b = clamp((b - this.avg) * 7, 0, 1); this.level += (b - this.level) * (1 - Math.exp(-dt * (b > this.level ? 16 : 5)));
  }
  loop(f, v) { if (!this.buf[f]) return; const c = this.c; let l = this.lps && this.lps[f]; if (!l) { if (v < .01) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[f]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.master); s.start(); l = (this.lps = this.lps || {})[f] = { g, s }; } l.g.gain.setTargetAtTime(v * .5, c.currentTime, .3); }
  fx(f, vol, rate) { const b = this.buf[f]; if (!this.on || !b) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate || 1; g.gain.value = vol === undefined ? .5 : vol; s.connect(g); g.connect(this.master); s.start(); }
  // miękki akord do reakcji scen
  chord(f, vol, len) { if (!this.on) return; const c = this.c, t = c.currentTime; f.forEach((q, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = q; g.gain.setValueAtTime(0, t + i * .06); g.gain.linearRampToValueAtTime(vol || .10, t + i * .06 + .03); g.gain.exponentialRampToValueAtTime(.0004, t + i * .06 + (len || 2)); o.connect(g); g.connect(this.master); o.start(t + i * .06); o.stop(t + i * .06 + (len || 2) + .1); }); }
  title() { return this.cur >= 0 ? MUZ[this.cur][3] : ''; }
  set(on) { this.on = on; const t = this.c.currentTime; this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(on ? 1 : 0, t, .15); if (on) { this.c.resume(); this.pl.forEach(p => p.st === 1 && this.play(p)); } else { this.level = 0; setTimeout(() => { if (!this.on) this.pl.forEach(p => p.a.pause()); }, 700); } }
  end() { this.on = false; document.removeEventListener('visibilitychange', this.vis); const t = this.c.currentTime; this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(0, t, .25); setTimeout(() => { this.pl.forEach(p => { p.a.pause(); p.a.removeAttribute('src'); p.a.load(); }); this.c.close(); }, 1300); }
}
window.ChronosDzwiek = { create() { try { return new Dzwiek(); } catch (e) { console.warn('[PODRÓŻ] dźwięk', e); return null; } }, MUZ };
})();
