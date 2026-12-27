/* ═══════════════════════════════════════════════════════════
   LIQUID GLASS — załamanie światła na krawędziach szkła
   Wygląd szkła (rozmycie, połysk, krawędź) robi CSS w index.html.
   Ten plik dokłada prawdziwą refrakcję: tło przy brzegu wygina się jak
   w soczewce, z lekkim rozszczepieniem barw. Potrzebny jest do tego filtr
   SVG w backdrop-filter, który dziś obsługuje tylko silnik Chromium
   (Chrome, Edge, Opera, Android). Safari i Firefox zostają przy wersji z CSS.
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const ua = navigator.userAgent, NS = 'http://www.w3.org/2000/svg';
const chromium = /Chrom(e|ium)\//.test(ua) && 'chrome' in window || (navigator.userAgentData && navigator.userAgentData.brands || []).some(b => b.brand === 'Chromium');
const calm = window.matchMedia && matchMedia('(prefers-reduced-transparency: reduce)').matches;

const defs = document.createElementNS(NS, 'svg');
defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.setAttribute('aria-hidden', 'true');
defs.style.cssText = 'position:absolute;pointer-events:none';
const node = (tag, at, parent) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); parent.appendChild(n); return n; };

// Mapa przesunięć dla zaokrąglonego prostokąta: R = przesunięcie w poziomie, G = w pionie, 128 = brak.
// Przy brzegu (szer. „bezel") szkło jest wypukłe, więc widać przez nie tło bliższe środka.
function displacementMap(w, h, r, bezel) {
  const c = document.createElement('canvas'); c.setAttribute('data-nohd', ''); c.width = w; c.height = h;
  const x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, hx = w / 2 - r, hy = h / 2 - r;
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) {
    const px = k + 0.5 - w / 2, py = j + 0.5 - h / 2, qx = Math.abs(px) - hx, qy = Math.abs(py) - hy;
    let nx = 0, ny = 0, sd;                                   // sd: odległość od brzegu (ujemna w środku), n: normalna na zewnątrz
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = qx / l; ny = qy / l; sd = l - r; }
    else if (qx > qy) { nx = 1; sd = qx - r; } else { ny = 1; sd = qy - r; }
    const t = Math.min(1, Math.max(0, -sd) / bezel), m = Math.pow(1 - t, 2.4);
    d[i] = 128 - nx * Math.sign(px) * m * 127; d[i + 1] = 128 - ny * Math.sign(py) * m * 127; d[i + 2] = 128; d[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c.toDataURL();
}

let uid = 0;
function attach(el, o) {
  const id = 'lg' + (++uid);
  const f = node('filter', { id, x: 0, y: 0, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defs);
  const img = node('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'map' }, f);
  // trzy kanały załamane minimalnie inaczej = delikatna tęcza na krawędzi
  const ch = [['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', 1], ['0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', 0.92], ['0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0', 0.84]];
  ch.forEach((c, i) => {
    node('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (o.power * 2 * c[1]).toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + i }, f);
    node('feColorMatrix', { in: 'd' + i, type: 'matrix', values: c[0], result: 'c' + i }, f);
  });
  node('feBlend', { in: 'c0', in2: 'c1', mode: 'screen', result: 'rg' }, f);
  node('feBlend', { in: 'rg', in2: 'c2', mode: 'screen' }, f);
  let W = 0, H = 0, late = 0;
  const size = (w, h) => { [f, img].forEach(n => { n.setAttribute('width', w); n.setAttribute('height', h); }); };
  const draw = () => { const r = Math.min(o.radius || H / 2, H / 2, W / 2); img.setAttribute('href', displacementMap(W, H, r, Math.min(o.bezel, H / 2))); };
  const fit = () => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (w < 8 || h < 8 || (w === W && h === H)) return;
    const first = !W; W = w; H = h; size(w, h);
    // w ruchu mapa się tylko rozciąga; ostra przelicza się po zatrzymaniu
    clearTimeout(late); if (first) draw(); else late = setTimeout(draw, 90);
  };
  fit(); new ResizeObserver(fit).observe(el);
  el.style.backdropFilter = o.before + ' url(#' + id + ') ' + o.after;
}

let on = false;
// Podłącz szkło do wszystkich nowych elementów .lg (można wołać wiele razy, np. po dobudowaniu widoku)
function scan() {
  // połysk idzie za kursorem / palcem
  document.querySelectorAll('.lg:not([data-lg])').forEach(b => {
    b.dataset.lg = '';
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect(); b.style.setProperty('--gx', (e.clientX - r.left).toFixed(0) + 'px'); b.style.setProperty('--gy', (e.clientY - r.top).toFixed(0) + 'px');
    }, { passive: true });
  });
  if (!on) return;
  document.querySelectorAll('.lg > .lg-fx:not([data-lg])').forEach(el => {
    el.dataset.lg = '';
    const b = el.parentNode, is = c => b.classList.contains(c), radius = is('tab-bar') || is('gl-cap') ? 0 : parseFloat(getComputedStyle(b).borderTopLeftRadius) || 0;
    if (is('disc-box')) attach(el, { radius, bezel: 32, power: 46, before: 'blur(9px)', after: 'saturate(1.9) brightness(.74)' });
    else if (b.id === 'locBanner') attach(el, { radius, bezel: 26, power: 34, before: 'blur(9px)', after: 'saturate(1.7) brightness(.62)' });
    else if (is('gl-dock') || is('gl-panel')) attach(el, { radius, bezel: 24, power: 38, before: 'blur(5px)', after: 'saturate(1.7) brightness(.7)' });
    else attach(el, { radius, bezel: 20, power: 26, before: 'blur(4px)', after: 'saturate(1.8) brightness(.72)' });
  });
  document.querySelectorAll('.gls-lens:not([data-lg])').forEach(el => { el.dataset.lg = ''; attach(el, { bezel: 13, power: 12, before: '', after: 'brightness(1.15) saturate(1.25)' }); });
}

// ── Suwak ze szkła ───────────────────────────────────────────
// W spoczynku gałka jest biała, a pod palcem zamienia się w soczewkę (jak w iPhonie).
// Klawiatura i czytniki ekranu używają zwykłego <input type="range"> ukrytego w środku.
function slider(el, o) {
  el.classList.add('gls');
  el.innerHTML = '<div class="gls-track"><div class="gls-fill"></div></div><div class="gls-marks"></div><div class="gls-thumb"><span class="gls-lens"></span></div>';
  const inp = document.createElement('input'), marks = el.querySelector('.gls-marks'); let val = o.value || 0, down = null, last = 0, calmT = 0;
  Object.assign(inp, { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: val }); inp.setAttribute('aria-label', o.label || ''); el.appendChild(inp);
  const show = () => { el.style.setProperty('--p', ((val - o.min) / (o.max - o.min)).toFixed(5)); };
  const aria = () => { if (o.text) inp.setAttribute('aria-valuetext', o.text(val)); };
  const at = x => { const r = el.getBoundingClientRect(), t = el.querySelector('.gls-thumb').offsetWidth, k = Math.min(1, Math.max(0, (x - r.left - t / 2) / (r.width - t))), s = o.step || 1; return Math.round((o.min + k * (o.max - o.min)) / s) * s; };
  const put = (v, x) => {
    // rozciąganie kropli w kierunku ruchu
    const now = performance.now(), sp = down && down.x !== undefined ? Math.min(0.3, Math.abs(x - down.x) / Math.max(8, now - last) * 0.16) : 0; if (down) down.x = x; last = now;
    el.style.setProperty('--sq', sp.toFixed(3)); clearTimeout(calmT); calmT = setTimeout(() => el.style.setProperty('--sq', 0), 70);
    if (v === val) return; val = v; inp.value = v; show(); if (o.onInput) o.onInput(v); aria();
  };
  const grab = e => { down.on = true; el.classList.add('act'); try { el.setPointerCapture(e.pointerId); } catch (_) {} if (o.onStart) o.onStart(); put(at(e.clientX), e.clientX); };
  el.addEventListener('pointerdown', e => { if (e.button) return; down = { id: e.pointerId, sx: e.clientX, sy: e.clientY }; if (e.pointerType === 'mouse') { e.preventDefault(); grab(e); } });
  el.addEventListener('pointermove', e => {
    if (!down || e.pointerId !== down.id) return;
    if (!down.on) { if (Math.abs(e.clientX - down.sx) > 4 && Math.abs(e.clientX - down.sx) > Math.abs(e.clientY - down.sy)) grab(e); return; }      // palec w pionie = przewijanie strony
    put(at(e.clientX), e.clientX);
  });
  const end = e => { if (!down || e.pointerId !== down.id) return; if (!down.on && e.type === 'pointerup') grab(e); const was = down.on; down = null; el.classList.remove('act'); if (was && o.onEnd) o.onEnd(val); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  inp.addEventListener('input', () => { if (o.onStart) o.onStart(); val = +inp.value; show(); if (o.onInput) o.onInput(val); if (o.onEnd) o.onEnd(val); aria(); });
  show(); aria(); scan();
  return { set(v) { if (down && down.on) return; v = Math.min(o.max, Math.max(o.min, v)); if (v === val) return; val = v; inp.value = v; show(); }, get: () => val, marks(h) { marks.innerHTML = h; }, busy: () => !!(down && down.on) };
}
window.ChronosGlass = { scan, slider };

function start() {
  if (chromium && !calm && 'ResizeObserver' in window && CSS.supports('backdrop-filter', 'blur(1px)')) {
    on = true; document.body.appendChild(defs); document.documentElement.classList.add('lg-refract');
  }
  scan();
  const seen = new Set(), io = 'IntersectionObserver' in window && new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); document.documentElement.classList.toggle('dock-on', seen.size > 0);
  }, { threshold: 0.25 });
  if (io) document.querySelectorAll('.gl-dock').forEach(d => io.observe(d));
  if (!on) return;
  const ink = document.querySelector('.fx-ink');
  if (ink) attach(ink, { bezel: 13, power: 9, before: '', after: 'brightness(1.12) saturate(1.2)' });
}
try { start(); } catch (e) { console.warn('[CHRONOSFERA] liquid glass:', e); }
})();
