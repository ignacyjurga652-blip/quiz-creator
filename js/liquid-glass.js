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

function start() {
  // połysk idzie za kursorem / palcem
  document.querySelectorAll('.lg').forEach(b => b.addEventListener('pointermove', e => {
    const r = b.getBoundingClientRect(); b.style.setProperty('--gx', (e.clientX - r.left).toFixed(0) + 'px'); b.style.setProperty('--gy', (e.clientY - r.top).toFixed(0) + 'px');
  }, { passive: true }));
  if (!chromium || calm || !('ResizeObserver' in window) || !CSS.supports('backdrop-filter', 'blur(1px)')) return;
  document.body.appendChild(defs);
  document.documentElement.classList.add('lg-refract');
  document.querySelectorAll('.lg > .lg-fx').forEach(el => {
    const b = el.parentNode, radius = b.classList.contains('tab-bar') ? 0 : parseFloat(getComputedStyle(b).borderTopLeftRadius) || 0;
    if (b.classList.contains('disc-box')) attach(el, { radius, bezel: 32, power: 46, before: 'blur(9px)', after: 'saturate(1.9) brightness(.74)' });
    else if (b.id === 'locBanner') attach(el, { radius, bezel: 26, power: 34, before: 'blur(9px)', after: 'saturate(1.7) brightness(.62)' });
    else attach(el, { radius, bezel: 20, power: 26, before: 'blur(4px)', after: 'saturate(1.8) brightness(.72)' });
  });
  const ink = document.querySelector('.fx-ink');
  if (ink) attach(ink, { bezel: 13, power: 9, before: '', after: 'brightness(1.12) saturate(1.2)' });
}
try { start(); } catch (e) { console.warn('[CHRONOS] liquid glass:', e); }
})();
