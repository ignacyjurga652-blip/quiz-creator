/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA 3D — mapa Układu Słonecznego i Słońce nad horyzontem
   · silnik: three.js (js/three.min.js), wczytywany dopiero, gdy widok pojawi się na ekranie
   · mapa: elementy orbitalne JPL (Standish, 1800–2050) + równanie Keplera
   · Słońce i Księżyc nad horyzontem: wzory Almanachu Astronomicznego / Meeusa
   Zmienne ze strony: ssDate, SS_PLANETS, SS_AU, sunLat, sunLon, sunData
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';

const BASE = ((document.currentScript && document.currentScript.src) || 'js/chronos-3d.js').replace(/[^/]*$/, '');
const TEX = BASE + '../img/planety/';
const RAD = Math.PI / 180, DEG = 180 / Math.PI, TAU = Math.PI * 2;
const $ = id => document.getElementById(id);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const norm360 = x => ((x % 360) + 360) % 360;
const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const pl = (x, d) => x.toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
const hhmm = ms => new Date(ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
const setText = (el, t) => { if (el && el.__t !== t) { el.__t = t; el.textContent = t; } };
const setHTML = (el, t) => { if (el && el.__t !== t) { el.__t = t; el.innerHTML = t; } };
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

// ═════════════════════════════════════════════════════════════
//  ASTRONOMIA (bez grafiki — da się testować osobno)
// ═════════════════════════════════════════════════════════════
const j2000Days = ms => ms / 86400000 + 2440587.5 - 2451545;

// a [AU], e, i, L, ϖ, Ω [°] — wartość na J2000 i zmiana na stulecie
const ELEM = {
  Merkury: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  Wenus:   [0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  Ziemia:  [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
  Mars:    [1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  Jowisz:  [5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  Saturn:  [9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
  Uran:    [19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.95427630, 0.40805281, 74.01692503, 0.04240589],
  Neptun:  [30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664]
};
function elements(name, ms) {
  const k = ELEM[name], T = j2000Days(ms) / 36525;
  const v = i => k[i] + k[i + 1] * T;
  return { a: v(0), e: v(2), i: v(4) * RAD, L: v(6), w: v(8), O: v(10) };
}
// Punkt orbity dla anomalii mimośrodowej E → ekliptyka J2000 [AU]
function orbitPoint(el, E) {
  const xp = el.a * (Math.cos(E) - el.e), yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  const w = (el.w - el.O) * RAD, O = el.O * RAD, ci = Math.cos(el.i), si = Math.sin(el.i);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O);
  return { x: (cw * cO - sw * sO * ci) * xp + (-sw * cO - cw * sO * ci) * yp,
           y: (cw * sO + sw * cO * ci) * xp + (-sw * sO + cw * cO * ci) * yp,
           z: sw * si * xp + cw * si * yp };
}
function planetPos(name, ms) {
  const el = elements(name, ms), M = (norm360(el.L - el.w + 180) - 180) * RAD;
  let E = M + el.e * Math.sin(M);
  for (let i = 0; i < 8; i++) E -= (E - el.e * Math.sin(E) - M) / (1 - el.e * Math.cos(E));
  const p = orbitPoint(el, E);
  p.r = Math.hypot(p.x, p.y, p.z); p.E = E; p.el = el;
  return p;
}
// Prędkość orbitalna z równania vis-viva [km/s]
const orbitSpeed = p => 29.784692 * Math.sqrt(2 / p.r - 1 / p.el.a);

// Słońce: rektascensja, deklinacja, długość ekliptyczna [rad]
function sunEq(ms) {
  const n = j2000Days(ms), g = (357.528 + 0.9856003 * n) * RAD;
  const lam = (280.460 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 4e-7 * n) * RAD;
  return { ra: Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec: Math.asin(Math.sin(eps) * Math.sin(lam)), lam };
}
function moonEq(ms) {
  const T = j2000Days(ms) / 36525, s = x => Math.sin(x * RAD);
  const Lp = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T;
  const Mp = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const lam = (Lp + 6.289 * s(Mp) + 1.274 * s(2 * D - Mp) + 0.658 * s(2 * D) + 0.214 * s(2 * Mp) - 0.186 * s(M) - 0.114 * s(2 * F)) * RAD;
  const bet = (5.128 * s(F) + 0.281 * s(Mp + F) + 0.278 * s(Mp - F) + 0.173 * s(2 * D - F)) * RAD, eps = 23.4393 * RAD;
  return { ra: Math.atan2(Math.sin(lam) * Math.cos(eps) - Math.tan(bet) * Math.sin(eps), Math.cos(lam)),
           dec: Math.asin(Math.sin(bet) * Math.cos(eps) + Math.cos(bet) * Math.sin(eps) * Math.sin(lam)), lam };
}
// Równik → horyzont: wysokość i azymut [°] (azymut od północy, zgodnie z zegarem)
function altAz(eq, lat, lon, ms) {
  const H = (280.46061837 + 360.98564736629 * j2000Days(ms) + lon) * RAD - eq.ra, f = lat * RAD;
  const sd = Math.sin(eq.dec), cd = Math.cos(eq.dec);
  const alt = Math.asin(clamp(sd * Math.sin(f) + cd * Math.cos(f) * Math.cos(H), -1, 1));
  const az = Math.atan2(-cd * Math.sin(H), sd * Math.cos(f) - cd * Math.cos(H) * Math.sin(f));
  return { alt: alt * DEG, az: norm360(az * DEG) };
}
const sunAltAz = (ms, lat, lon) => altAz(sunEq(ms), lat, lon, ms);
// Wschód/zachód: przejście środka tarczy przez −0,833° (refrakcja + promień tarczy)
function sunCrossings(t0, t1, lat, lon) {
  const f = t => sunAltAz(t, lat, lon).alt + 0.8333, out = {};
  let a = t0, fa = f(a);
  for (let t = t0 + 600000; t <= t1; t += 600000) {
    const fb = f(t);
    if ((fa < 0) !== (fb < 0)) {
      let lo = a, hi = t;
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if ((f(m) < 0) === (fa < 0)) lo = m; else hi = m; }
      out[fa < 0 ? 'rise' : 'set'] = (lo + hi) / 2;
    }
    a = t; fa = fb;
  }
  return out;
}
window.__chronos3D = { planetPos, orbitSpeed, sunAltAz, sunCrossings, moonAltAz: (ms, la, lo) => altAz(moonEq(ms), la, lo, ms), views: {} };

// ═════════════════════════════════════════════════════════════
//  WSPÓLNE: wczytanie silnika, kamera, sterowanie, pętla, napisy
// ═════════════════════════════════════════════════════════════
let THREE = null, engineP = null;
function loadEngine() {
  if (engineP) return engineP;
  engineP = new Promise((res, rej) => {
    if (window.THREE) return res(window.THREE);
    const s = document.createElement('script');
    s.src = BASE + 'three.min.js?v=170d';
    s.onload = () => window.THREE ? res(window.THREE) : rej(new Error('brak THREE'));
    s.onerror = () => { engineP = null; rej(new Error('nie wczytano three.min.js')); };
    document.head.appendChild(s);
  }).then(t => (THREE = t));
  return engineP;
}
function loadTex(view, file, onReady) {
  new THREE.TextureLoader().load(TEX + file, t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    onReady(t); view.wake(2);
  }, undefined, () => console.warn('[CHRONOSFERA 3D] brak tekstury', file));   // zostaje jednolity kolor
}
function glowTexture(stops) {
  const c = document.createElement('canvas'); c.setAttribute('data-nohd', ''); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(s => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

class View {
  constructor(box, canvas, labels, o) {
    this.box = box; this.canvas = canvas; this.labelBox = labels; this.o = o;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(o.fov, 1, 0.05, o.far || 900);
    this.target = new THREE.Vector3();
    this.th = o.th; this.ph = o.ph; this.dist = this.distT = 50;
    this.vTh = 0; this.vPh = 0; this.labels = []; this.awakeUntil = 0; this.visible = false; this.raf = 0; this.last = 0;
    this.q = 1; this.slow = 0; this.touched = false; this.v = new THREE.Vector3();
    this.W = box.clientWidth || 800; this.H = box.clientHeight || 500; this.first = true;
  }
  // dopiero gdy scena jest zbudowana
  start() {
    const box = this.box, canvas = this.canvas;
    this.resize(); this.controls();
    if ('ResizeObserver' in window) new ResizeObserver(() => this.resize()).observe(box);
    else addEventListener('resize', () => this.resize());
    if ('IntersectionObserver' in window)
      new IntersectionObserver(es => { this.visible = es[es.length - 1].isIntersecting; this.kick(); }, { threshold: 0.01 }).observe(box);
    else this.visible = true;
    document.addEventListener('visibilitychange', () => this.kick());
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.wake(1); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this.labels.forEach(L => { L.w = 0; }); this.wake(0.3); });
    this.wake(3); return this;
  }
  resize() {
    const W = this.box.clientWidth, H = this.box.clientHeight; if (!W || !H) return;
    const first = this.first; this.first = false; this.W = W; this.H = H;
    const small = W < 700;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 2.5 : 2) * this.q);
    this.renderer.setSize(W, H, false);
    this.cam.aspect = W / H;
    const up = this.o.lift ? this.o.lift() : 0;              // pasek sterowania zasłania dół: przesuń środek obrazu w górę
    if (up) this.cam.setViewOffset(W, H, 0, up, W, H); else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
    this.tan = Math.tan(this.o.fov * RAD / 2);
    if (this.o.onResize) this.o.onResize(first);
    this.wake(0.5);
  }
  // „obudź" = rysuj w pełnym tempie przez chwilę; w spoczynku wystarcza mniej klatek
  wake(sec) { this.awakeUntil = Math.max(this.awakeUntil, performance.now() + sec * 1000); this.kick(); }
  running() { return this.visible && !document.hidden && !this.lost && this.W > 0; }
  kick() { if (!this.raf && this.running()) this.raf = requestAnimationFrame(t => this.frame(t)); }
  frame(ts) {
    this.raf = 0; if (!this.running()) { this.last = 0; return; }
    this.raf = requestAnimationFrame(t => this.frame(t));
    const busy = this.dragging || ts < this.awakeUntil || Math.abs(this.distT - this.dist) > this.dist * 0.002;
    const gap = 1000 / (busy ? 60 : this.o.idleFps());
    if (this.last && ts - this.last < gap - 6) return;
    const raw = this.last ? ts - this.last : 16, dt = Math.min(0.1, raw / 1000); this.last = ts;
    if (busy) this.adapt(raw);
    if (!this.dragging) {
      this.th += this.vTh * dt; this.ph = clamp(this.ph + this.vPh * dt, this.o.phMin, this.o.phMax);
      const k = Math.exp(-dt * 4); this.vTh *= k; this.vPh *= k;
      if (Math.abs(this.vTh) + Math.abs(this.vPh) > 0.01) this.wake(0.1);
    }
    this.dist += (this.distT - this.dist) * (REDUCED ? 1 : 1 - Math.exp(-dt * 5));
    this.o.update(dt, ts);
    const cp = Math.cos(this.ph), t = this.target;
    this.cam.position.set(t.x + this.dist * cp * Math.sin(this.th), t.y + this.dist * Math.sin(this.ph), t.z + this.dist * cp * Math.cos(this.th));
    this.cam.lookAt(t); this.cam.updateMatrixWorld();
    if (this.o.late) this.o.late(dt);
    this.placeLabels();
    if (this.o.draw) this.o.draw(); else this.renderer.render(this.scene, this.cam);
  }
  // Słabszy sprzęt: zmniejsz rozdzielczość zamiast gubić klatki
  adapt(ms) {
    this.slow = ms > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 30 && this.q > 0.55) { this.q *= 0.8; this.slow = 0; this.resize(); }
  }
  // Rzut na ekran [px]; z > 1 = za kamerą
  project(p, out) {
    const v = this.v.copy(p).project(this.cam);
    out.x = (v.x + 1) / 2 * this.W; out.y = (1 - v.y) / 2 * this.H; out.z = v.z; return out;
  }
  pxPerUnit(p) { return this.H / (2 * this.tan * Math.max(0.01, this.cam.position.distanceTo(p))); }
  label(html, cls, color) {
    const el = document.createElement('div'); el.className = 'c3-l ' + cls + ' off'; el.innerHTML = html; if (color) el.style.color = color;
    this.labelBox.appendChild(el);
    const L = { el, pos: new THREE.Vector3(), dy: 0, show: true, pri: 0, s: { x: 0, y: 0, z: 0 }, off: true };
    this.labels.push(L); return L;
  }
  relabel(L, html) { if (L.html !== html) { L.html = html; L.el.innerHTML = html; L.w = 0; } }
  placeLabels() {
    const boxes = [], solid = this.solid || [];              // solid: tarcze Słońca i planet — cudzy napis na nie nie wchodzi
    this.labels.slice().sort((a, b) => b.pri - a.pri).forEach(L => {
      let vis = L.show;
      if (vis) {
        const s = this.project(L.pos, L.s);
        if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
        const x = s.x - L.w / 2; let y = s.y + L.dy - L.h / 2;
        const hit = b => b[4] !== L && x < b[2] && x + L.w > b[0] && y < b[3] && y + L.h > b[1], free = () => !boxes.some(hit) && !solid.some(hit);
        vis = s.z < 1 && x > -L.w && x < this.W && y > -L.h && y < this.H;
        if (vis && !free()) { y = s.y - L.dy - L.h / 2; vis = free(); }       // zajęte: druga strona, a jak i tam ciasno — ukryj
        if (vis) { boxes.push([x - 3, y - 1, x + L.w + 3, y + L.h + 1]); L.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
      }
      if (L.off === vis) { L.off = !vis; L.el.classList.toggle('off', !vis); }
    });
  }
  zoom(f) { this.distT = clamp(this.distT * f, this.o.minDist(), this.o.maxDist()); this.touched = true; this.wake(1); }
  controls() {
    const c = this.canvas, P = new Map(); let lx = 0, ly = 0, lt = 0, moved = 0, pinch = null;
    const start = e => { this.dragging = true; lx = e.x; ly = e.y; lt = performance.now(); this.vTh = this.vPh = 0; this.box.classList.add('drag'); };
    c.addEventListener('pointerdown', e => {
      P.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { c.setPointerCapture(e.pointerId); } catch (_) {}
      this.touched = true;
      if (P.size === 1) { moved = 0; start({ x: e.clientX, y: e.clientY }); }
      else if (P.size === 2) { const v = [...P.values()]; pinch = { d: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) || 1, z: this.distT }; this.dragging = false; moved = 99; }
      this.wake(1);
    });
    c.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) { if (e.pointerType === 'mouse' && this.o.hover) this.o.hover(this.local(e)); return; }
      P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && P.size >= 2) {
        const v = [...P.values()], d = Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) || 1;
        this.distT = clamp(pinch.z * pinch.d / d, this.o.minDist(), this.o.maxDist()); this.wake(0.6); return;
      }
      if (!this.dragging) return;
      const now = performance.now(), dt = Math.max(1, now - lt) / 1000, k = 3.6 / Math.max(420, this.H);
      const dx = (e.clientX - lx) * k, dy = (e.clientY - ly) * k; moved += Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly);
      this.th -= dx; this.ph = clamp(this.ph + dy, this.o.phMin, this.o.phMax);
      this.vTh = clamp(-dx / dt, -4, 4); this.vPh = clamp(dy / dt, -4, 4);
      lx = e.clientX; ly = e.clientY; lt = now;
      if (moved > 6 && this.o.onDrag) this.o.onDrag();
      this.wake(0.6);
    });
    const end = e => {
      if (!P.delete(e.pointerId)) return;
      if (P.size < 2) pinch = null;
      if (P.size === 1) { const v = [...P.values()][0]; start(v); }
      if (!P.size) {
        if (performance.now() - lt > 90) this.vTh = this.vPh = 0;
        this.dragging = false; this.box.classList.remove('drag');
        if (e.type === 'pointerup' && moved < 7 && this.o.click) this.o.click(this.local(e));
      }
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => c.addEventListener(n, end));
    c.addEventListener('pointerleave', () => { if (this.o.hover) this.o.hover(null); });
    c.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 0.5 : 0.0014), -0.5, 0.5)));
      if (this.o.onDrag) this.o.onDrag();
    }, { passive: false });
  }
  local(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, touch: e.pointerType !== 'mouse' }; }
}

// Uruchom widok, gdy jego ramka zbliży się do ekranu
function lazy(boxId, msgId, build) {
  const box = $(boxId), msg = $(msgId); if (!box) return;
  let started = false;
  const go = () => {
    if (started) return; started = true;
    loadEngine().then(() => build(box)).then(v => { window.__chronos3D.views[boxId] = v; if (msg) { msg.classList.add('gone'); setTimeout(() => msg.remove(), 900); } })
      .catch(e => {
        console.warn('[CHRONOSFERA 3D]', e);
        if (msg) msg.innerHTML = 'Nie udało się uruchomić widoku 3D.<br>Ta przeglądarka może nie obsługiwać WebGL albo ma go wyłączonego.<br>Pozostałe dane na stronie działają normalnie.';
        box.querySelectorAll('.fx-g-ctrl,.fx-g-hint,.fx-g-hud,.gl-dock,.gl-panel').forEach(x => { x.style.display = 'none'; });
      });
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '400px 0px' });
    io.observe(box);
  } else go();
}

// ═════════════════════════════════════════════════════════════
//  1. MAPA UKŁADU SŁONECZNEGO
// ═════════════════════════════════════════════════════════════
// Rozmiary na mapie [jedn.], bieguny osi obrotu (RA, Dec wg IAU), min. promień na ekranie [px]
const BODY = {
  Merkury: { r: 0.55, tex: 'merkury.webp', pole: [281.01, 61.41], px: 3.2, spin: 0.10 },
  Wenus:   { r: 0.85, tex: 'wenus.webp',   pole: [272.76, 67.16], px: 4.2, spin: -0.06, atm: '#ffd9a0' },
  Ziemia:  { r: 0.90, tex: 'ziemia.webp',  pole: [0, 90],         px: 4.6, spin: 0.30, atm: '#6fb2ff' },
  Mars:    { r: 0.68, tex: 'mars.webp',    pole: [317.68, 52.89], px: 3.8, spin: 0.29 },
  Jowisz:  { r: 2.30, tex: 'jowisz.webp',  pole: [268.06, 64.50], px: 8.0, spin: 0.42 },
  Saturn:  { r: 1.90, tex: 'saturn.webp',  pole: [40.59, 83.54],  px: 6.5, spin: 0.40 },
  Uran:    { r: 1.35, tex: 'uran.webp',    pole: [257.31, -15.18], px: 5.4, spin: -0.26, atm: '#a5eef2' },
  Neptun:  { r: 1.30, tex: 'neptun.webp',  pole: [299.36, 43.46], px: 5.2, spin: 0.27, atm: '#6f96ff' }
};
const FORMS = { Merkury: 'Merkurego', Wenus: 'Wenus', Ziemia: 'Ziemi', Mars: 'Marsa', Jowisz: 'Jowisza', Saturn: 'Saturna', Uran: 'Urana', Neptun: 'Neptuna' };
const mapR = au => 10 * Math.sqrt(au);        // ściśnięta skala: Merkury ~6, Ziemia 10, Neptun ~55
const SUN_R = 2.9;

// Gwiazdy + smuga Drogi Mlecznej
function starField(V, rad, band) {
    const R = rng(11), free = band ? 1100 : 2600, n = band ? 4200 : 2600, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), siz = new Float32Array(n);
    const gp = new THREE.Vector3(-0.09, 0.49, 0.87).normalize(), a = new THREE.Vector3(1, 0, 0).cross(gp).normalize(), b = gp.clone().cross(a), v = new THREE.Vector3();
    const tint = [[1, .92, .8], [.8, .88, 1], [1, 1, 1], [1, .84, .68]];
    for (let i = 0; i < n; i++) {
      if (i < free) { const z = R() * 2 - 1, t = R() * TAU, q = Math.sqrt(1 - z * z); v.set(q * Math.cos(t), z, q * Math.sin(t)); }
      else { const t = R() * TAU; v.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)).addScaledVector(gp, (R() + R() + R() - 1.5) * 0.3).normalize(); }
      v.multiplyScalar(rad).toArray(pos, i * 3);
      const l = Math.pow(R(), 2.4) * 0.78 + 0.22, c = tint[(R() * 4) | 0], m = i < free ? 1.25 : 0.85;
      col[i * 3] = c[0] * l * m; col[i * 3 + 1] = c[1] * l * m; col[i * 3 + 2] = c[2] * l * m; siz[i] = 1.25 + l * (i < free ? 2.2 : 0.7);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(col, 3)); g.setAttribute('aS', new THREE.BufferAttribute(siz, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uP: { value: 1 } },
      vertexShader: 'attribute vec3 aC;attribute float aS;varying vec3 c;uniform float uP;void main(){c=aC;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=aS*uP;}',
      fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*(1.-smoothstep(.1,.5,d)),1.);}' });
    const stars = new THREE.Points(g, m); stars.frustumCulled = false; V.scene.add(stars);
    V.starPx = m.uniforms.uP;
  return stars;
}

// Słońce: ruchoma powierzchnia + poświata
function sunBody(V, SUN_R) {
  const S = new THREE.Group(); V.scene.add(S);
  const sunMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, map: { value: null }, on: { value: 0 }, warm: { value: 0 } },
    vertexShader: 'varying vec2 u;varying vec3 n;varying vec3 e;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform sampler2D map;uniform float t;uniform float on;uniform float warm;varying vec2 u;varying vec3 n;varying vec3 e;
      void main(){float w=t*.006;vec3 a=texture2D(map,u+vec2(w,sin(u.x*12.+t*.3)*.004)).rgb;vec3 b=texture2D(map,vec2(1.-u.x+w*.7,u.y+.13)).rgb;
      vec3 c=mix(vec3(1.,.66,.2),a*.75+b*.45,on);float f=clamp(dot(n,e),0.,1.);
      c=c*(.75+.75*f)+vec3(1.,.62,.2)*(.28+.35*pow(1.-f,2.));c=mix(c,c*vec3(1.,.80,.42)+vec3(.20,.13,.10)*f*f,warm);gl_FragColor=vec4(c,1.);}` });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 48, 32), sunMat); S.add(sun);
  loadTex(V, 'slonce.webp', t => { t.wrapS = THREE.RepeatWrapping; t.colorSpace = ''; sunMat.uniforms.map.value = t; sunMat.uniforms.on.value = 1; });
  const spr = (tex, size, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op, toneMapped: false })); s.scale.setScalar(size); S.add(s); return s; };
  const g1 = spr(glowTexture([[0, 'rgba(255,214,130,1)'], [0.28, 'rgba(255,170,70,.55)'], [0.5, 'rgba(255,120,30,.16)'], [1, 'rgba(255,90,10,0)']]), SUN_R * 5.2, 0.75);
  spr(glowTexture([[0, 'rgba(255,180,90,.5)'], [0.4, 'rgba(255,130,50,.12)'], [1, 'rgba(255,90,10,0)']]), SUN_R * 14, 0.5);
  return { root: S, mesh: sun, mat: sunMat, glow: g1 };
}

// Planeta: kula z teksturą, nachylona oś, atmosfera, pierścienie Saturna. Światło pada ze Słońca w punkcie (0,0,0).
function planetBody(V, name, r, color, o) {
  const b = BODY[name], P = {}, eps = 23.4393 * RAD, up = new THREE.Vector3(0, 1, 0), geo = (V.ball = V.ball || new THREE.SphereGeometry(1, 72, 48));
  P.root = new THREE.Group(); P.tilt = new THREE.Group(); P.root.add(P.tilt); V.scene.add(P.root);
  const ra = b.pole[0] * RAD, de = b.pole[1] * RAD, x = Math.cos(de) * Math.cos(ra), y = Math.cos(de) * Math.sin(ra), z = Math.sin(de);
  const pole = new THREE.Vector3(x, -y * Math.sin(eps) + z * Math.cos(eps), -(y * Math.cos(eps) + z * Math.sin(eps))).normalize();
  P.tilt.quaternion.setFromUnitVectors(up, pole);
  const mat = (o && o.mat) || new THREE.MeshStandardMaterial({ color: color, roughness: name === 'Ziemia' ? 0.75 : 1, metalness: 0 });
  P.mesh = new THREE.Mesh(geo, mat); P.mesh.scale.setScalar(r); P.mesh.rotation.y = (o && o.turn) || 0; P.tilt.add(P.mesh);
  const jobs = [];
  if (!(o && o.mat)) jobs.push(() => loadTex(V, (o && o.tex) || b.tex, t => { mat.map = t; mat.color.set('#ffffff'); mat.needsUpdate = true; }));
  if (b.atm) {
    const am = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { c: { value: new THREE.Color(b.atm) }, s: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 n;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: 'uniform vec3 c;varying vec3 n;varying vec3 w;void main(){vec3 e=normalize(cameraPosition-w);float f=1.-clamp(dot(n,e),0.,1.);float l=smoothstep(-.25,.6,dot(n,normalize(-w)));gl_FragColor=vec4(c*pow(f,2.6)*l*(1.-smoothstep(.86,1.,f))*1.5,1.);}' });
    const a = new THREE.Mesh(geo, am); a.scale.setScalar(r * 1.055); P.tilt.add(a);
  }
  if (name === 'Saturn') {
    const R0 = r * 1.241, R1 = r * 2.274;
    const rm = P.ring = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: { map: { value: null }, on: { value: 0 }, c: { value: new THREE.Vector3() }, k: { value: 1 }, R: { value: r }, a: { value: R0 }, b: { value: R1 } },
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      // cień Saturna na pierścieniach: czy odcinek do Słońca (0,0,0) przecina kulę planety
      fragmentShader: `uniform sampler2D map;uniform float on;uniform vec3 c;uniform float k;uniform float R;uniform float a;uniform float b;varying vec3 w;
        void main(){vec3 q=w-c;float r=length(q)/k;float u=(r-a)/(b-a);if(u<0.||u>1.)discard;vec4 t=mix(vec4(.8,.7,.5,.6),texture2D(map,vec2(u,.5)),on);
        vec3 L=normalize(-w);float h=dot(q,L);float d=length(q-L*h);float sh=h<0.?smoothstep(R*k*.97,R*k*1.03,d):1.;
        gl_FragColor=vec4(pow(t.rgb,vec3(1.15))*(.09+.95*sh),t.a);}` });
    const ring = new THREE.Mesh(new THREE.RingGeometry(R0, R1, 128, 1), rm); ring.rotation.x = -Math.PI / 2; P.tilt.add(ring);
    jobs.push(() => loadTex(V, (o && o.ringTex) || 'pierscienie.webp', t => { t.colorSpace = ''; rm.uniforms.map.value = t; rm.uniforms.on.value = 1; }));
  }
  P.mat = mat; P.load = () => { while (jobs.length) jobs.pop()(); };      // o.lazy: tekstury dopiero na żądanie
  if (!(o && o.lazy)) P.load();
  return P;
}

function buildSolar(box) {
  let focus = null, hover = null, names = true, tween = null, homeDist = 100, lastLon = null;
  const now = () => (typeof ssDate !== 'undefined' ? ssDate.getTime() : Date.now());
  const V = new View(box, $('ssCanvas'), $('c3SolarLabels'), {
    fov: 32, th: 0.6, ph: 0.56, phMin: -1.45, phMax: 1.5,
    idleFps: () => 30,
    minDist: () => focus ? focus.b.r * (focus.name === 'Saturn' ? 5.2 : 3.8) : 9, maxDist: () => 420,
    lift: () => { const d = $('ssDock'); return d ? Math.round(d.offsetHeight * 0.45) : 0; },
    onResize: first => { homeDist = fit(V.W < 700 ? 34 : 58) * 1.12; if (first) V.dist = V.distT = homeDist * (REDUCED ? 1 : 1.5), V.distT = homeDist; else if (!focus && !V.touched) V.distT = homeDist; },
    onDrag: hideHint, update, late, click, hover: onHover
  });
  function fit(R) { const t = Math.tan(16 * RAD); return Math.max(R / (t * V.W / V.H) * 1.05, R * 0.56 / t) + R * 0.3; }
  const S = V.scene; S.background = new THREE.Color('#02040d');
  const toV = (p, out) => { const k = mapR(p.r) / p.r; return out.set(p.x * k, p.z * k, -p.y * k); };   // ekliptyka → scena (Y = północ)

  starField(V, 480, true);
  const SunB = sunBody(V, SUN_R), sun = SunB.mesh, sunMat = SunB.mat, g1 = SunB.glow;
  S.add(new THREE.PointLight(0xfff3df, 4.4, 0, 0)); S.add(new THREE.AmbientLight(0x8fa6d8, 0.32));

  // Planety
  const geo = V.ball = new THREE.SphereGeometry(1, 56, 36);
  const list = SS_PLANETS.map((d, idx) => {
    const b = BODY[d.name], P = Object.assign(planetBody(V, d.name, b.r, d.color, { turn: idx * 1.7 }), { name: d.name, d, b, idx, pos: new THREE.Vector3(), scale: 1, s: { x: 0, y: 0, z: 0 } });
    // Orbita: jaśniejszy „warkocz" tuż za planetą
    const N = 360, op = new Float32Array(N * 3), oa = new Float32Array(N), el = elements(d.name, now()), v = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const E = i / N * TAU, p = orbitPoint(el, E); p.r = Math.hypot(p.x, p.y, p.z); toV(p, v).toArray(op, i * 3); oa[i] = i / N; }
    const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.BufferAttribute(op, 3)); og.setAttribute('aT', new THREE.BufferAttribute(oa, 1));
    P.om = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { u: { value: 0 }, c: { value: new THREE.Color(d.color).convertLinearToSRGB() }, hi: { value: 0 } },
      vertexShader: 'attribute float aT;varying float t;void main(){t=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float u;uniform vec3 c;uniform float hi;varying float t;void main(){float d=fract(u-t);gl_FragColor=vec4(mix(c,vec3(1.),.15),.16+.2*hi+.7*pow(1.-d,4.));}' });
    const line = new THREE.LineLoop(og, P.om); line.frustumCulled = false; S.add(line);
    P.L = V.label(d.name, 'pl', d.color); P.L.pri = [2, 4, 9, 3, 8, 7, 6, 5][idx];
    return P;
  });
  const earth = list[2];
  const moon = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#b9b6b0', roughness: 1 })); S.add(moon);
  loadTex(V, 'ksiezyc.webp', t => { moon.material.map = t; moon.material.color.set('#fff'); moon.material.needsUpdate = true; });
  const moonL = V.label('Księżyc', 'dim'); moonL.show = false;
  const sunL = V.label('Słońce', 'pl', '#ffd97a'); sunL.pri = 1;

  // Pas planetoid (2,1–3,3 AU) — każda skała krąży we własnym tempie
  const beltMat = (() => {
    const R = rng(5), n = V.W < 700 ? 1100 : 2000, a = new Float32Array(n * 4), z = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const au = 2.15 + (R() + R()) * 0.58; a[i * 4] = au; a[i * 4 + 1] = R() * TAU; a[i * 4 + 2] = (R() + R() - 1) * 0.16; a[i * 4 + 3] = 0.35 + R() * 0.65; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(z, 3)); g.setAttribute('aA', new THREE.BufferAttribute(a, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { d: { value: 0 }, p: { value: 1 } },
      vertexShader: 'attribute vec4 aA;uniform float d;uniform float p;varying float o;void main(){float n=.01720209895/(aA.x*sqrt(aA.x));float t=aA.y+d*n;float r=10.*sqrt(aA.x);vec4 q=modelViewMatrix*vec4(r*cos(t),r*aA.z,-r*sin(t),1.);o=aA.w;gl_Position=projectionMatrix*q;gl_PointSize=clamp(p*aA.w*90./-q.z,1.,p*3.5);}',
      fragmentShader: 'varying float o;void main(){float e=length(gl_PointCoord-.5);if(e>.5)discard;gl_FragColor=vec4(.72,.66,.58,o*.62);}' });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; S.add(pts); return m;
  })();

  function hideHint() { const h = $('c3SolarHint'); if (h) h.style.opacity = '0'; }
  const centre = () => tmp.set(Math.sin(V.th), 0, Math.cos(V.th)).multiplyScalar(V.dist * 0.055 * Math.cos(V.ph) * Math.sign(V.ph || 1));
  function setFocus(P) {
    focus = P; lastLon = null; V.touched = true;
    document.querySelectorAll('#ssLegend .ss-leg').forEach(b => b.classList.toggle('on', !!P && b.dataset.planet === P.name));
    $('c3SolarHome').classList.toggle('on', !P);
    list.forEach(q => q.L.el.classList.toggle('on', q === P));
    tween = { t: 0, from: V.target.clone() };
    if (P) {
      hideHint();
      // podejście od strony oświetlonej: ~50° od kierunku Słońca
      const want = Math.atan2(-P.pos.x, -P.pos.z) + 0.7;
      tween.th0 = V.th; tween.dth = Math.atan2(Math.sin(want - V.th), Math.cos(want - V.th)); tween.ph0 = V.ph; tween.ph1 = 0.3;
      V.distT = P.b.r * (P.name === 'Saturn' ? 11.5 : 7.2) * Math.max(1, 1.15 / (V.W / V.H));
      V.vTh = V.vPh = 0;
    } else { tween.th0 = V.th; tween.dth = 0; tween.ph0 = V.ph; tween.ph1 = 0.56; V.distT = Math.max(homeDist, fit(58) * 1.12); }
    V.wake(3); infoAt = 0;
  }
  function pick(m) {
    let best = null, bd = 1e9;
    list.forEach(P => { if (P.s.z >= 1) return; const d = Math.hypot(P.s.x - m.x, P.s.y - m.y), lim = Math.max(P.px * 1.15, 6) + (m.touch ? 16 : 9); if (d < lim && d - P.px < bd) { bd = d - P.px; best = P; } });
    return best;
  }
  function click(m) { const P = pick(m); if (P) setFocus(P === focus ? null : P); }
  const tip = $('ssTip');
  function onHover(m) {
    hover = m ? pick(m) : null; box.classList.toggle('hit', !!hover);
    if (!hover || hover === focus) { tip.style.display = 'none'; return; }
    const p = hover.p, lt = Math.round(p.r * SS_AU / 299792.458);
    setHTML(tip, '<strong>' + hover.name + '</strong> · ' + pl(p.r, 3) + ' AU · ' + pl(p.r * SS_AU / 1e6, 1) + ' mln km<br>Światło ze Słońca: ' + light(lt) + ' · rok: ' + pl(hover.d.period, 0) + ' dni');
    tip.style.display = 'block';
    tip.style.left = clamp(m.x + 16, 4, V.W - tip.offsetWidth - 4) + 'px'; tip.style.top = clamp(m.y - 14, 4, V.H - tip.offsetHeight - 4) + 'px';
  }
  const light = s => s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s';

  let infoAt = 0; const info = $('c3SolarInfo');
  function drawInfo(ts) {
    if (ts - infoAt < 250) return; infoAt = ts;
    if (!focus) { setHTML(info, ''); return; }
    const p = focus.p, e = earth.p, row = (k, v) => '<span>' + k + ' <b>' + v + '</b></span>';
    const dE = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
    setHTML(info, '<strong>' + focus.name + '</strong>' +
      row('Od Słońca', pl(p.r * SS_AU / 1e6, 2) + ' mln km') +
      (focus === earth ? '' : row('Od Ziemi', pl(dE * SS_AU / 1e6, 2) + ' mln km')) +
      row('Światło ze Słońca', light(Math.round(p.r * SS_AU / 299792.458))) +
      row('Prędkość', pl(orbitSpeed(p), 2) + ' km/s'));
  }

  const tmp = new THREE.Vector3();
  function update(dt, ts) {
    const ms = now();
    list.forEach(P => {
      const p = P.p = planetPos(P.name, ms); toV(p, P.pos); P.root.position.copy(P.pos);
      P.om.uniforms.u.value = ((p.E / TAU) % 1 + 1) % 1; P.om.uniforms.hi.value = P === focus || P === hover ? 1 : 0;
      P.mesh.rotation.y += P.b.spin * dt * (REDUCED ? 0 : 0.35);
    });
    sunMat.uniforms.t.value = REDUCED ? 0 : ts / 1000; g1.material.opacity = 0.75 + (REDUCED ? 0 : Math.sin(ts / 1700) * 0.05);
    beltMat.uniforms.d.value = j2000Days(ms);
    beltMat.uniforms.p.value = V.starPx.value = V.renderer.getPixelRatio();
    // kamera
    if (tween) {
      tween.t = REDUCED ? 1 : Math.min(1, tween.t + dt / 1.5); const k = tween.t * tween.t * (3 - 2 * tween.t);
      V.target.lerpVectors(tween.from, focus ? focus.pos : centre(), k);
      if (!V.dragging) { V.th = tween.th0 + tween.dth * k; V.ph = tween.ph0 + (tween.ph1 - tween.ph0) * k; }
      if (tween.t >= 1) tween = null;
    } else V.target.copy(focus ? focus.pos : centre());
    if (focus) {                                          // kamera obiega Słońce razem z planetą
      const lon = Math.atan2(focus.pos.x, focus.pos.z);
      if (lastLon !== null) { const dl = Math.atan2(Math.sin(lon - lastLon), Math.cos(lon - lastLon)); V.th += dl; if (tween) tween.th0 += dl; }
      lastLon = lon;
    } else if (!V.touched && !REDUCED) V.th += dt * 0.018; // spokojny obrót, dopóki nikt nie dotknie mapy
    drawInfo(ts);
  }
  // czy punkt chowa się za Słońcem albo za inną planetą
  const sunS = { x: 0, y: 0, z: 0 }, hs = { x: 0, y: 0, z: 0 };
  function hidden(pos, self) {
    const s = V.project(pos, hs), d = V.cam.position.distanceTo(pos), o = V.cam.position.length();
    if (d > o && Math.hypot(s.x - sunS.x, s.y - sunS.y) < sunS.r) return true;
    return list.some(q => q !== self && q.s.z < 1 && Math.hypot(s.x - q.s.x, s.y - q.s.y) < q.px * 0.95 && V.cam.position.distanceTo(q.pos) < d);
  }
  function late() {
    V.project(sun.position, sunS); sunS.r = SUN_R * V.pxPerUnit(sun.position);
    list.forEach(P => {
      const k = V.pxPerUnit(P.pos), want = P.b.px * (V.W < 700 ? 0.85 : 1);
      const goal = P === focus ? 1 : focus ? clamp(want / (P.b.r * k), 0.4, 4.5) : clamp(want / (P.b.r * k), 1, 4.5);
      P.scale = P.sc0 ? P.scale + (goal - P.scale) * 0.12 : goal; P.sc0 = 1;      // z daleka planety nie maleją do kropki, a przy zbliżeniu sąsiednie nie dominują
      P.root.scale.setScalar(P.scale); P.px = P.b.r * P.scale * k; V.project(P.pos, P.s);
      P.root.updateMatrixWorld();
      if (P.ring) { P.ring.uniforms.c.value.copy(P.pos); P.ring.uniforms.k.value = P.scale; }
      P.L.pos.copy(P.pos); P.L.dy = P.px * (P.ring ? 1.5 : 1) + 13; P.L.show = names && P !== focus;
    });
    const sq = (c, r, L) => { r *= 0.75; return [c.x - r, c.y - r, c.x + r, c.y + r, L]; };
    V.solid = list.filter(P => P.s.z < 1).map(P => sq(P.s, P.px, P.L)); if (sunS.z < 1) V.solid.push(sq(sunS, sunS.r, sunL));
    list.forEach(P => { if (P.L.show && hidden(P.pos, P)) P.L.show = false; });
    // Księżyc: prawdziwy kierunek względem Ziemi (odległość i rozmiar umowne)
    const L = moonEq(now()).lam, r = earth.b.r * earth.scale;
    moon.position.set(Math.cos(L), 0, -Math.sin(L)).multiplyScalar(r * 2.7).add(earth.pos); moon.scale.setScalar(r * 0.27);
    moon.visible = focus === earth || r * V.pxPerUnit(earth.pos) > 9;
    moonL.show = names && focus === earth && !hidden(moon.position, null); moonL.pos.copy(moon.position); moonL.dy = r * 0.27 * V.pxPerUnit(moon.position) + 10;
    sunL.show = names; sunL.pos.set(0, 0, 0); sunL.dy = -(SUN_R * V.pxPerUnit(sunL.pos) + 12);
  }

  $('c3SolarHome').onclick = () => { V.touched = true; setFocus(null); };
  $('c3SolarNames').onclick = e => { names = !names; e.currentTarget.classList.toggle('on', names); V.wake(0.5); };
  $('c3SolarIn').onclick = () => V.zoom(0.75); $('c3SolarOut').onclick = () => V.zoom(1.33);
  const lg = $('ssLegend');
  if (lg) lg.addEventListener('click', e => {
    const b = e.target.closest('.ss-leg'); if (!b) return;
    const P = list.find(q => q.name === b.dataset.planet); if (P) setFocus(P === focus ? null : P);
  });
  if (V.W < 700) $('c3SolarHome').classList.remove('on');      // telefon startuje bliżej (do Saturna), żeby planety były czytelne
  V.focusOn = n => setFocus(list.find(q => q.name === n) || null); V.list = list;
  return V.start();
}

// ═════════════════════════════════════════════════════════════
//  2. SŁOŃCE NAD HORYZONTEM
// ═════════════════════════════════════════════════════════════
const DOME = 10;                                    // promień kopuły nieba w makiecie
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const skyPhase = a => a > 6 ? 'Dzień' : a > -0.833 ? 'Złota godzina' : a > -6 ? 'Zmierzch cywilny' : a > -12 ? 'Zmierzch żeglarski' : a > -18 ? 'Zmierzch astronomiczny' : 'Noc';

function buildSunSky(box) {
  const place = () => (typeof sunLat !== 'undefined' && sunLat !== null) ? { lat: sunLat, lon: sunLon, own: true } : { lat: 52.2297, lon: 21.0122, own: false };
  let P = place(), dayKey = '', play = null, home = 26, hudAt = 0, far = 1, low = 0;
  const V = new View(box, $('sunCanvas'), $('c3SunLabels'), {
    fov: 34, th: P.lat >= 0 ? Math.PI : 0, ph: 0.34, phMin: -0.12, phMax: 1.5,
    idleFps: () => play ? 60 : 12,
    minDist: () => 9, maxDist: () => 60,
    onResize: first => { const t = Math.tan(17 * RAD); home = Math.max((V.W < 700 ? 14 : 11.6) / (t * V.W / V.H), 8.8 / t) + 2; if (first || !V.touched) { V.dist = first ? home * (REDUCED ? 1 : 1.25) : V.dist; V.distT = home * far; } },
    update
  });
  const baseTh = () => P.lat >= 0 ? Math.PI : 0;    // patrzymy w stronę, po której Słońce wędruje
  const S = V.scene, C = c => new THREE.Color(c);
  V.target.set(0, 2.5, 0);
  const dir = (h, out) => { const a = h.alt * RAD, z = h.az * RAD; return out.set(Math.sin(z) * Math.cos(a), Math.sin(a), -Math.cos(z) * Math.cos(a)); };

  // Niebo
  const skyU = { sun: { value: new THREE.Vector3(0, 1, 0) }, day: { value: 1 }, dusk: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 sun;uniform float day;uniform float dusk;varying vec3 d;
      void main(){vec3 v=normalize(d);float h=v.y;float up=smoothstep(-.12,.55,h);
        vec3 D=mix(vec3(.50,.70,.90),vec3(.10,.27,.62),up);vec3 N=mix(vec3(.030,.048,.115),vec3(.008,.012,.040),up);
        vec3 c=mix(N,D,day);
        float a=max(0.,dot(normalize(vec3(v.x,0.,v.z)+1e-5),normalize(vec3(sun.x,0.,sun.z)+1e-5)));
        float band=exp(-pow((h+.02)*4.2,2.));
        c+=dusk*band*mix(vec3(.30,.13,.22),vec3(1.05,.42,.12),pow(a,2.5))*(.35+.65*a);
        c+=dusk*vec3(.20,.10,.24)*exp(-pow((h-.28)*3.,2.))*.5;
        float s=max(0.,dot(v,sun));c+=(day*.55+dusk*.5)*vec3(1.,.82,.55)*(pow(s,18.)*.28+pow(s,160.)*.5);
        c=mix(c,c*.5+vec3(.006,.010,.024),1.-smoothstep(-.42,-.05,h));
        gl_FragColor=vec4(c,1.);
      }` }));
  sky.renderOrder = -10; S.add(sky);
  const starMat = new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  (() => { const R = rng(3), a = []; for (let i = 0; i < 900; i++) { const y = R() * 1.15 - 0.15, t = R() * TAU, q = Math.sqrt(Math.max(0, 1 - y * y)); a.push(380 * q * Math.cos(t), 380 * y, 380 * q * Math.sin(t)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); S.add(new THREE.Points(g, starMat)); })();

  // Światła
  const R3 = V.renderer; R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFSoftShadowMap;
  const sunLight = new THREE.DirectionalLight(0xffffff, 0); sunLight.castShadow = true;
  const sm = V.W < 700 ? 1024 : 2048; sunLight.shadow.mapSize.set(sm, sm); sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.03;
  Object.assign(sunLight.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 60 }); S.add(sunLight, sunLight.target);
  const moonLight = new THREE.DirectionalLight(0x9db8ff, 0); S.add(moonLight);
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x4a4438, 1); S.add(hemi);

  // ── Wyspa z krajobrazem ─────────────────────────────────────
  const ISLE = 7.4, LAKE = { x: 2.7, z: 1.5, r: 1.75 };
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(X, Y), hash(X + 1, Y), a), mix(hash(X, Y + 1), hash(X + 1, Y + 1), a), b); };
  const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1 + 7, y * 2.1) * 0.28 + vn(x * 4.3, y * 4.3 + 3) * 0.17;
  const ground = (x, z) => {
    const r = Math.hypot(x, z), hills = smooth(2.2, 6.2, r) * (1 - 0.55 * smooth(6.3, ISLE, r));
    let y = (fbm(x * 0.5 + 9, z * 0.5 + 4) - 0.28) * 2.5 * hills + (fbm(x * 1.4, z * 1.4) - 0.5) * 0.12;
    const l = Math.hypot(x - LAKE.x, z - LAKE.z) / LAKE.r; y = mix(-0.42, y, smooth(0.62, 1.25, l));
    return y;
  };
  (() => {
    const A = 132, RN = 46, SK = 12, pos = [], col = [], idx = [], c = C('#000');
    const grass = [C('#5f8f42'), C('#84a653'), C('#4d7f48')], rock = C('#8b8174'), sand = C('#c2ad7c'), soil = [C('#6b4a2f'), C('#4c3828'), C('#332a25')];
    for (let i = 0; i <= RN; i++) for (let j = 0; j < A; j++) {
      const wob = 1 + (vn(j / A * 14, 2) - 0.5) * 0.1 * smooth(0.6, 1, i / RN), r = ISLE * i / RN * (j / A > 0.93 ? mix(wob, 1 + (vn(0, 2) - 0.5) * 0.1 * smooth(0.6, 1, i / RN), (j / A - 0.93) / 0.07) : wob);
      const t = j / A * TAU, x = r * Math.cos(t), z = r * Math.sin(t), y = ground(x, z); pos.push(x, y, z);
      const n = fbm(x * 1.7 + 3, z * 1.7), l = Math.hypot(x - LAKE.x, z - LAKE.z) / LAKE.r;
      c.copy(grass[0]).lerp(grass[1], n).lerp(grass[2], smooth(0.55, 0.8, vn(x * 0.9, z * 0.9 + 20)) * 0.7).lerp(rock, smooth(0.95, 1.5, y + n * 0.3)).lerp(sand, 1 - smooth(1.0, 1.18, l));
      col.push(c.r, c.g, c.b);
    }
    for (let k = 1; k <= SK; k++) for (let j = 0; j < A; j++) {
      const f = k / SK, b = (RN * A + j) * 3, bx = pos[b], by = pos[b + 1], bz = pos[b + 2], jag = vn(j / A * 40 * (j / A > 0.96 ? 0 : 1), k * 0.9);
      const s = 1 - Math.pow(f, 1.7) * 0.97 + (jag - 0.5) * 0.12 * Math.sin(f * Math.PI); pos.push(bx * s, by - (Math.pow(f, 0.75) * 2.7 + jag * 0.35 * Math.sin(f * Math.PI)), bz * s);
      c.copy(f < 0.12 ? grass[2] : soil[0]).lerp(soil[1], smooth(0.1, 0.5, f)).lerp(soil[2], smooth(0.5, 1, f)); const q = 0.85 + jag * 0.3; col.push(c.r * q, c.g * q, c.b * q);
    }
    for (let i = 0; i < RN + SK; i++) for (let j = 0; j < A; j++) { const a = i * A + j, b = i * A + (j + 1) % A; idx.push(a, b, a + A, b, b + A, a + A); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide })); m.receiveShadow = m.castShadow = true; S.add(m);
  })();
  const water = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r * 1.12, 48), new THREE.MeshPhongMaterial({ color: '#2c6d93', specular: '#ffffff', shininess: 90, transparent: true, opacity: 0.93 }));
  water.rotation.x = -Math.PI / 2; water.position.set(LAKE.x, -0.13, LAKE.z); water.receiveShadow = true; S.add(water);

  // Drzewa
  (() => {
    const R = rng(21), T = []; let guard = 0;
    while (T.length < 150 && guard++ < 4000) {
      const r = Math.sqrt(R()) * 6.8, t = R() * TAU, x = r * Math.cos(t), z = r * Math.sin(t);
      if (r < 1.7 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r * 1.3 || vn(x * 0.8 + 40, z * 0.8) < 0.46 || ground(x, z) > 1.25) continue;
      if (T.some(q => Math.hypot(q.x - x, q.z - z) < 0.3)) continue;
      T.push({ x, z, s: 0.55 + R() * 0.6, r: R() * TAU, c: R() });
    }
    const mk = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.receiveShadow = true; S.add(m); return m; };
    const trunk = mk(new THREE.CylinderGeometry(0.035, 0.05, 0.3, 5), new THREE.MeshStandardMaterial({ color: '#5d432d', roughness: 1 }), T.length);
    const crown = [0, 1, 2].map(k => mk(new THREE.ConeGeometry(0.3 - k * 0.065, 0.46 - k * 0.05, 7), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), T.length));
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = C('#fff');
    T.forEach((t, i) => {
      const y = ground(t.x, t.z); q.setFromEuler(e.set(0, t.r, 0)); s.setScalar(t.s);
      trunk.setMatrixAt(i, M.compose(p.set(t.x, y + 0.12 * t.s, t.z), q, s));
      crown.forEach((m, k) => { m.setMatrixAt(i, M.compose(p.set(t.x, y + (0.42 + k * 0.23) * t.s, t.z), q, s)); m.setColorAt(i, c.setHSL(0.235 + t.c * 0.075, 0.42, 0.25 + t.c * 0.08 + k * 0.022)); });
    });
  })();

  // Domek pośrodku = Twoje miejsce
  const glass = new THREE.MeshStandardMaterial({ color: '#2b3a4a', emissive: '#ffb347', emissiveIntensity: 0, roughness: 0.3 });
  (() => {
    const h = new THREE.Group(), std = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true });
    const add = (g, m, x, y, z, ry) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; o.castShadow = m !== glass; o.receiveShadow = true; h.add(o); return o; };
    add(new THREE.BoxGeometry(1.15, 0.62, 0.85), std('#e6dcc8'), 0, 0.31, 0);
    const rg = new THREE.BufferGeometry(), w = 0.7, d = 0.55, t = 0.5;      // dach dwuspadowy
    const v = [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d], [-w, t, 0], [w, t, 0]], f = [[0, 4, 5], [0, 5, 1], [3, 2, 5], [3, 5, 4], [0, 3, 4], [1, 5, 2], [0, 1, 2], [0, 2, 3]];
    rg.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap(i => v[i]), 3)); rg.computeVertexNormals();
    const roof = std('#a5492f'); roof.side = THREE.DoubleSide; add(rg, roof, 0, 0.6, 0);
    add(new THREE.BoxGeometry(0.14, 0.42, 0.14), std('#8a5a48'), 0.34, 0.98, 0.16);
    const win = new THREE.BoxGeometry(0.2, 0.2, 0.02), side = new THREE.BoxGeometry(0.02, 0.2, 0.2);
    [-1, 1].forEach(s => { [-0.33, 0.33].forEach(x => add(win, glass, x, 0.35, s * 0.43)); add(side, glass, s * 0.58, 0.35, 0); add(new THREE.BoxGeometry(0.18, 0.34, 0.02), std('#6b4a35'), 0, 0.17, s * 0.43); });
    h.position.set(0, ground(0, 0) - 0.03, 0); h.rotation.y = -0.35; S.add(h);
  })();

  // ── Horyzont: pierścień z podziałką i kierunkami ────────────
  const lineMat = (c, o) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false });
  (() => {
    const a = [], b = [];
    for (let i = 0; i < 180; i++) { const t = i / 180 * TAU; a.push(DOME * Math.cos(t), 0, DOME * Math.sin(t)); }
    for (let d = 0; d < 360; d += 10) { const t = d * RAD, l = d % 90 === 0 ? 0.75 : d % 30 === 0 ? 0.42 : 0.2; b.push(DOME * Math.sin(t), 0, -DOME * Math.cos(t), (DOME + l) * Math.sin(t), 0, -(DOME + l) * Math.cos(t)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); S.add(new THREE.LineLoop(g, lineMat('#ffffff', 0.5)));
    const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(b, 3)); S.add(new THREE.LineSegments(k, lineMat('#ffffff', 0.45)));
    const disc = new THREE.Mesh(new THREE.RingGeometry(ISLE * 0.99, DOME, 96), new THREE.MeshBasicMaterial({ color: '#8fb4ff', transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    disc.rotation.x = -Math.PI / 2; S.add(disc);
    [['północ', 0], ['wschód', 90], ['południe', 180], ['zachód', 270]].forEach(d => { const L = V.label(d[0], 'dir'); dir({ alt: 0, az: d[1] }, L.pos).multiplyScalar(DOME + 1.5); L.pri = 4; });
  })();

  // ── Droga Słońca ────────────────────────────────────────────
  let pathObjs = [];
  const drop = o => { S.remove(o); o.geometry.dispose(); o.material.dispose(); };
  const Lr = V.label('', 'pt'), Ln = V.label('', 'pt'), Ls = V.label('', 'pt'), Lnow = V.label('TERAZ', 'now');
  const Lsum = V.label('21 czerwca', 'dim'), Lwin = V.label('21 grudnia', 'dim'), Lmoon = V.label('Księżyc', 'dim');
  Lnow.pri = 9; Lr.pri = Ls.pri = 7; Ln.pri = 6; Lmoon.pri = 3; Lsum.pri = Lwin.pri = 1;
  Lr.dy = Ls.dy = 22; Ln.dy = -22; Lnow.dy = -30; Lsum.dy = Lwin.dy = -10; Lmoon.dy = 15;
  const midnight = ms => { const d = new Date(ms); return [new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()]; };
  const colAt = a => a > 6 ? C('#ffd45e') : a > -0.9 ? C('#ff9a3d') : C('#8a7bd8');

  function buildPath(ms) {
    pathObjs.forEach(drop); pathObjs = [];
    const [t0, t1] = midnight(ms), at = t => sunAltAz(t, P.lat, P.lon), v = new THREE.Vector3();
    V.day = [t0, t1];
    const cr = sunCrossings(t0, t1, P.lat, P.lon);
    // odcinek nad horyzontem: rurka z kolorem zależnym od wysokości
    const seg = (a, b) => {
      const pts = [], N = 96; for (let i = 0; i <= N; i++) pts.push(dir(at(a + (b - a) * i / N), new THREE.Vector3()).multiplyScalar(DOME));
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.05, 6), n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const k = Math.floor(i / 7) / 160, c = colAt(at(a + (b - a) * k).alt); c.toArray(col, i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.95 })); S.add(m); pathObjs.push(m);
    };
    const upAllDay = !cr.rise && !cr.set && at((t0 + t1) / 2).alt > -0.8333;
    if (upAllDay) seg(t0, t1);
    else if (cr.rise && cr.set && cr.rise < cr.set) seg(cr.rise, cr.set);
    else { if (cr.set) seg(t0, cr.set); if (cr.rise) seg(cr.rise, t1); }
    // pod horyzontem: kropki co 10 minut; nad horyzontem: punkt co pełną godzinę
    const below = [], hours = [];
    for (let t = t0; t < t1; t += 600000) { const h = at(t); if (h.alt < -0.9) dir(h, v).multiplyScalar(DOME).toArray(below, below.length); }
    for (let t = t0; t < t1; t += 3600000) { const h = at(t); if (h.alt > 0) dir(h, v).multiplyScalar(DOME).toArray(hours, hours.length); }
    const dots = (arr, c, size, o) => { if (!arr.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      const m = new THREE.Points(g, new THREE.PointsMaterial({ color: c, size, map: dotTex, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); S.add(m); pathObjs.push(m); };
    dots(below, '#a79eff', 0.27, 0.85); dots(hours, '#fff6d8', 0.36, 1);
    // dla porównania: najdłuższy i najkrótszy dzień roku
    const Y = new Date(ms).getFullYear();
    [[Y, 5, 21, Lsum], [Y, 11, 21, Lwin]].forEach(q => {
      const a = new Date(q[0], q[1], q[2]).getTime(), arr = []; let top = { alt: -90 };
      for (let i = 0; i < 288; i++) { const h = at(a + i * 300000), h2 = at(a + (i + 1) * 300000); if (h.alt > top.alt) top = h; if (h.alt > 0 && h2.alt > 0) { dir(h, v).multiplyScalar(DOME).toArray(arr, arr.length); dir(h2, v).multiplyScalar(DOME).toArray(arr, arr.length); } }
      if (arr.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const m = new THREE.LineSegments(g, lineMat('#ffffff', 0.26)); S.add(m); pathObjs.push(m); }
      const mine = Math.abs(sunEq(ms).dec - sunEq(a + 43200000).dec) * DEG < 2.5;       // dziś ≈ przesilenie: bez drugiego napisu
      q[3].show = arr.length > 0 && !mine; dir(top, q[3].pos).multiplyScalar(DOME);
    });
    // wschód, południe, zachód — godziny te same co w kafelkach pod widokiem
    const own = P.own && typeof sunData !== 'undefined' && sunData, tile = (id, t) => { const e = own && $(id); return e && /^\d/.test(e.textContent) ? e.textContent.trim() : hhmm(t); };
    let noon = (t0 + t1) / 2, bestA = -90; for (let t = t0; t < t1; t += 60000 * 4) { const a = at(t).alt; if (a > bestA) { bestA = a; noon = t; } }
    Lr.show = !!cr.rise; if (cr.rise) { dir(at(cr.rise), Lr.pos).multiplyScalar(DOME); V.relabel(Lr, '<small>wschód Słońca</small>' + tile('st_rise', cr.rise)); }
    Ls.show = !!cr.set; if (cr.set) { dir(at(cr.set), Ls.pos).multiplyScalar(DOME); V.relabel(Ls, '<small>zachód Słońca</small>' + tile('st_set', cr.set)); }
    Ln.show = bestA > 0; dir(at(noon), Ln.pos).multiplyScalar(DOME); V.relabel(Ln, '<small>najwyżej ' + pl(bestA, 1) + '°</small>' + tile('st_noon', noon));
  }
  const dotTex = glowTexture([[0, '#fff'], [0.55, '#fff'], [0.75, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0)']]);

  // Słońce, promień wysokości, Księżyc
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, toneMapped: false })); S.add(ball);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,240,200,1)'], [0.2, 'rgba(255,214,130,.7)'], [0.5, 'rgba(255,170,80,.18)'], [1, 'rgba(255,140,60,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); S.add(halo);
  const rayG = new THREE.BufferGeometry(); rayG.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  const ray = new THREE.LineSegments(rayG, lineMat('#ffd97a', 0.5)); ray.frustumCulled = false; S.add(ray);
  const mU = { s: { value: new THREE.Vector3(1, 0, 0) }, map: { value: null }, on: { value: 0 }, o: { value: 1 } };
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), new THREE.ShaderMaterial({ uniforms: mU, transparent: true,
    vertexShader: 'varying vec3 n;varying vec2 u;void main(){n=normalize(mat3(modelMatrix)*normal);u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D map;uniform vec3 s;uniform float on;uniform float o;varying vec3 n;varying vec2 u;void main(){vec3 t=mix(vec3(.75),texture2D(map,u).rgb,on);float l=smoothstep(-.06,.25,dot(n,s));gl_FragColor=vec4(t*(.1+1.35*l),o);}' })); S.add(moon);
  loadTex(V, 'ksiezyc.webp', t => { t.colorSpace = ''; mU.map.value = t; mU.on.value = 1; });

  const sd = new THREE.Vector3(), md = new THREE.Vector3(), warm = C('#ff9348'), white = C('#fff4e2'), c1 = C('#fff');
  const hud = $('c3SunHud'), clock = $('c3SunClock'), mode = $('c3SunMode'), btn = $('c3SunDay');
  function stop() { play = null; btn.textContent = '▶ Cały dzień'; btn.classList.remove('on'); hudAt = 0; V.wake(0.5); }
  btn.onclick = () => { if (play) return stop(); play = { t: 0 }; btn.textContent = '⏹ Teraz'; btn.classList.add('on'); V.wake(1); };
  $('c3SunHome').onclick = () => { V.touched = false; V.vTh = V.vPh = 0; V.th = baseTh() + (V.th - baseTh()) % TAU; goHome = true; V.distT = home * far; V.wake(2); };
  $('c3SunIn').onclick = () => V.zoom(0.8); $('c3SunOut').onclick = () => V.zoom(1.25);
  let goHome = false;

  function update(dt, ts) {
    const real = Date.now(), pl0 = place();
    if (pl0.lat !== P.lat || pl0.lon !== P.lon || pl0.own !== P.own) { const flip = (pl0.lat >= 0) !== (P.lat >= 0); P = pl0; dayKey = ''; if (flip) V.th += Math.PI; }
    const k = new Date(real).toDateString() + (P.own && typeof sunData !== 'undefined' && sunData ? 1 : 0); if (k !== dayKey) { dayKey = k; buildPath(real); }
    let ms = real;
    if (play) { play.t += dt / 16; if (play.t >= 1) stop(); else ms = V.day[0] + (V.day[1] - V.day[0]) * play.t; }
    if (goHome) { const f = REDUCED ? 1 : 1 - Math.exp(-dt * 6); V.th += (baseTh() - V.th) * f; V.ph += (0.34 - V.ph) * f; if (V.touched || Math.abs(baseTh() - V.th) + Math.abs(0.34 - V.ph) < 0.002) goHome = false; else V.wake(0.2); }

    const h = sunAltAz(ms, P.lat, P.lon), m = altAz(moonEq(ms), P.lat, P.lon, ms);
    dir(h, sd); dir(m, md);
    const day = smooth(-7, 9, h.alt), dusk = Math.exp(-Math.pow((h.alt + 1) / 6.5, 2)), night = 1 - smooth(-10, -2, h.alt), lift = smooth(-1.6, 4.5, h.alt);
    skyU.sun.value.copy(sd); skyU.day.value = day; skyU.dusk.value = dusk; starMat.opacity = night * 0.9;
    c1.copy(warm).lerp(white, smooth(1, 22, h.alt));
    sunLight.color.copy(c1); sunLight.intensity = 3.4 * lift; sunLight.position.copy(sd).multiplyScalar(30); sunLight.castShadow = lift > 0.01;
    const mUp = smooth(-1, 8, m.alt), ill = (1 - sd.dot(md)) / 2; moonLight.position.copy(md).multiplyScalar(30); moonLight.intensity = night * mUp * ill * 0.9;
    hemi.intensity = mix(0.95, 2.0, day) + dusk * 0.9; hemi.color.set('#7f95d6').lerp(C('#dbe8ff'), day); hemi.groundColor.set('#2b3150').lerp(C('#7d7258'), day);
    R3.toneMappingExposure = 1.05; glass.emissiveIntensity = 2.6 * (1 - smooth(-5, 3, h.alt)); water.material.color.set('#0e2036').lerp(C('#3580ab'), day);
    // Słońce głęboko pod horyzontem: kadr schodzi niżej i dalej, żeby było je widać
    const l0 = smooth(-3, -34, h.alt); low = V.booted ? low + (l0 - low) * (1 - Math.exp(-dt * 3)) : l0; V.booted = true;
    V.target.y = mix(2.4, -1.5, low); far = mix(1, 1.32, low); if (!V.touched) V.distT = home * far;
    // tarcza
    const vis = smooth(-1.4, 0.2, h.alt);
    ball.position.copy(sd).multiplyScalar(DOME); halo.position.copy(ball.position);
    ball.material.color.set('#c9622e').lerp(C('#ff9b3d'), vis).lerp(C('#fff0b8'), smooth(2, 16, h.alt)); ball.material.opacity = mix(0.55, 1, vis);
    halo.scale.setScalar(mix(2.2, 5.2, vis)); halo.material.opacity = mix(0.16, 0.95, vis);
    const a = rayG.attributes.position, g = dir({ alt: 0, az: h.az }, V.v).multiplyScalar(DOME);   // pion: Słońce → horyzont, i kierunek po ziemi
    a.setXYZ(0, ball.position.x, ball.position.y, ball.position.z); a.setXYZ(1, g.x, 0, g.z); a.setXYZ(2, g.x, 0, g.z); a.setXYZ(3, g.x * 0.76, 0, g.z * 0.76); a.needsUpdate = true;
    Lnow.pos.copy(ball.position); V.relabel(Lnow, play ? hhmm(ms) : 'teraz');
    moon.position.copy(md).multiplyScalar(DOME); moon.lookAt(0, 0, 0); moon.rotateY(-Math.PI / 2); mU.s.value.copy(sd); mU.o.value = mix(0.5, 1, night) * (m.alt < -1 ? 0.35 : 1);
    Lmoon.show = m.alt > 0; Lmoon.pos.copy(moon.position);
    if (ts - hudAt > (play ? 90 : 400)) {
      hudAt = ts;
      setText(mode, play ? 'Przebieg dnia' : 'Słońce na żywo'); setText(clock, '· ' + (play ? hhmm(ms) : new Date(ms).toLocaleTimeString('pl-PL')) + (P.own ? '' : ' · Warszawa'));
      setHTML(hud, '<b>' + skyPhase(h.alt) + '</b><br>Wysokość <b>' + (h.alt < 0 ? '−' : '') + pl(Math.abs(h.alt), 1) + '°</b><br>Azymut <b>' + Math.round(h.az) % 360 + '° ' + COMPASS[Math.round(h.az / 22.5) % 16] + '</b>');
    }
  }
  V.play = f => { play = { t: f }; }; V.sunTest = { stop };
  return V.start();
}

// Części wspólne dla js/symulacja.js
window.__chronos3D.kit = { View, lazy, loadTex, glowTexture, starField, sunBody, planetBody, BODY, FORMS, rng, clamp, mix, smooth, pl, setText, setHTML, RAD, TAU, REDUCED };

lazy('c3Solar', 'c3SolarMsg', buildSolar);
lazy('c3Sun', 'c3SunMsg', buildSunSky);
})();
