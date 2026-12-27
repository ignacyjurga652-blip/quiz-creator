/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — SYMULACJA LOTU PRZEZ UKŁAD SŁONECZNY (3D)
   · planety, Słońce i kamera: wspólne części z js/chronos-3d.js
   · planety stoją w jednym rzędzie. Kilometry i czas lotu są prawdziwe
     (odległości średnie od Słońca), a obraz jest ściśnięty: każdy odcinek
     trasy ma na ekranie podobną długość, więc nic nie ginie w pustce
   · tryb „Film": statek leci płynnie, a zegar przyspiesza.
     Tryb „1:1": sekunda na ekranie to sekunda lotu
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const K = window.__chronos3D && window.__chronos3D.kit, $ = id => document.getElementById(id);
if (!K || !$('c3Sim')) return;
const { View, lazy, loadTex, glowTexture, starField, sunBody, planetBody, BODY, FORMS, rng, clamp, mix, smooth, pl, setText, setHTML, RAD, TAU, REDUCED } = K;
let THREE = null;

const AU = 149597870.7, LIGHT = 1079252848.8;                  // km, km/h
// x, r = miejsce i promień w scenie; off = odległość mijania (w promieniach); up/side = z której strony trasy stoi planeta
const PL = [
  { n: 'Merkury', f: 'merkury', km: 57909000,   color: '#b9b2a8', x: 100, r: 2.2,  off: 2.3,  side: 1,  up: 0.15,
    fact: 'Prawie bez atmosfery. Temperatura od −180°C do +430°C. Rok trwa tu tylko 88 dni ziemskich.', moons: 'brak' },
  { n: 'Wenus',   f: 'wenus',   km: 108200000,  color: '#e8c860', x: 165, r: 3.6,  off: 2.0,  side: -1, up: 0.12,
    fact: 'Najgorętsza planeta (465°C). Gęsta atmosfera z CO₂ zasłania całą powierzchnię. Obrót wokół osi trwa dłużej niż rok.', moons: 'brak' },
  { n: 'Ziemia',  f: 'ziemia',  km: 149600000,  color: '#5b9cff', x: 230, r: 3.8,  off: 2.0,  side: 1,  up: -0.1,
    fact: 'Jedyna znana planeta z życiem. Oceany zajmują 71% powierzchni. Po nocnej stronie widać światła miast.', moons: '1' },
  { n: 'Mars',    f: 'mars',    km: 227900000,  color: '#e0674a', x: 295, r: 2.8,  off: 2.1,  side: -1, up: 0.15,
    fact: 'Ma największy wulkan w Układzie Słonecznym: Olympus Mons, wysoki na ok. 22 km.', moons: '2' },
  { n: 'Jowisz',  f: 'jowisz',  km: 778500000,  color: '#d8a878', x: 440, r: 12,   off: 1.75, side: 1,  up: -0.12,
    fact: 'Waży 2,5 raza więcej niż wszystkie pozostałe planety razem. Wielka Czerwona Plama szaleje od co najmniej 190 lat.', moons: '115' },
  { n: 'Saturn',  f: 'saturn',  km: 1432000000, color: '#e0c488', x: 570, r: 10,   off: 2.75, side: -1, up: 0.2,
    fact: 'Ma gęstość mniejszą niż woda. Główne pierścienie mają ok. 270 000 km średnicy, a grube są zwykle na kilkadziesiąt metrów.', moons: '292' },
  { n: 'Uran',    f: 'uran',    km: 2867000000, color: '#8fe0e6', x: 680, r: 6,    off: 2.2,  side: 1,  up: 0.1,
    fact: 'Leży na boku: jego oś jest przechylona o 98°. Zmierzono tu najniższą temperaturę atmosfery planety, −224°C.', moons: '29' },
  { n: 'Neptun',  f: 'neptun',  km: 4515000000, color: '#6f8cff', x: 780, r: 5.8,  off: 2.1,  side: -1, up: -0.1,
    fact: 'Wieją tu wiatry do 2100 km/h. Z bliska widziała go tylko jedna sonda, Voyager 2 w 1989 roku.', moons: '16' }
];
const SUN = -1, SUN_X = 36, SUN_R = 20;
const nameOf = i => i === SUN ? 'Słońce' : i < SUN ? 'Nowy kurs' : PL[i].n, genOf = i => i === SUN ? 'Słońca' : FORMS[PL[i].n];
const kmOf = i => i === SUN ? 0 : PL[i].km, xOf = i => i === SUN ? SUN_X : PL[i].x;
const KN = [[0, SUN_X]].concat(PL.map(p => [p.km, p.x]));       // węzły: kilometry ↔ miejsce w scenie
const interp = (v, a, b) => { let i = 1; while (i < KN.length - 1 && v > KN[i][a]) i++; const p = KN[i - 1], q = KN[i]; return p[b] + (q[b] - p[b]) * (v - p[a]) / (q[a] - p[a]); };
const xAt = km => interp(km, 0, 1), kmAt = x => interp(x, 1, 0);

const DRIVES = [
  ['auto', '🚗 Samochód · 130 km/h', 130, 'Samochód'], ['samolot', '✈️ Samolot · 900 km/h', 900, 'Samolot'],
  ['voyager', '🛰️ Voyager 1 · 61 200 km/h', 61200, 'Voyager 1'], ['parker', '☀️ Sonda Parker · 692 000 km/h', 692000, 'Sonda Parker (rekord)'],
  ['c10', '⚡ 10% prędkości światła', LIGHT * 0.1, '10% prędkości światła'], ['c', '💡 Prędkość światła', LIGHT, 'Światło']
];

// ── Napisy ───────────────────────────────────────────────────
const forma = (n, a, b, c) => n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? b : c;
const int = n => Math.floor(n).toLocaleString('pl-PL');
function fmtDist(km) {
  if (km >= 1e9) return pl(km / 1e9, 2) + ' mld km';
  if (km >= 1e6) return pl(km / 1e6, 1) + ' mln km';
  return int(km) + ' km';
}
function fmtTime(s, short) {
  if (s < 60) return pl(Math.floor(s * 10) / 10, 1) + ' s';
  const m = Math.floor(s / 60), h = Math.floor(s / 3600), d = Math.floor(s / 86400), y = Math.floor(d / 365.25);
  if (h < 1) return m + ' min ' + Math.floor(s % 60) + ' s';
  if (d < 1) return h + ' h ' + m % 60 + ' min';
  if (y < 1) return d + ' ' + forma(d, 'dzień', 'dni', 'dni') + (short ? '' : ' ' + h % 24 + ' h');
  const r = Math.floor(d - y * 365.25);
  return int(y) + ' ' + forma(y, 'rok', 'lata', 'lat') + (short || y > 999 ? '' : ' ' + r + ' ' + forma(r, 'dzień', 'dni', 'dni'));
}
const fmtSpeed = v => v >= LIGHT * 0.01 ? pl(v / LIGHT * 100, v / LIGHT > 0.9995 ? 0 : 1) + '% prędkości światła' : int(v) + ' km/h';
const ball = (f, cls) => '<span class="ball ' + (f === 'saturn' ? 'sat ' : '') + (cls || '') + '" style="--t:url(img/planety/mini/' + f + '.webp)"></span>';

// ── Prędkość (działa też bez widoku 3D) ─────────────────────
const drive = $('simDrive'), own = $('simOwn'), num = $('simSpeedInput'), unit = $('simUnitSel');
drive.innerHTML = DRIVES.map(d => '<option value="' + d[0] + '">' + d[1] + '</option>').join('') + '<option value="own">✏️ Własna prędkość</option>';
drive.value = 'voyager';
$('simFrom').innerHTML = [SUN].concat(PL.map((_, i) => i)).map(i => '<option value="' + i + '">' + nameOf(i) + '</option>').join('');
const UNITS = { kmh: 1, kms: 3600, mach: 1234.8, pct_c: LIGHT / 100 };
function speed() {
  const d = DRIVES.find(q => q[0] === drive.value); if (d) return d[2];
  const v = parseFloat(String(num.value).replace(',', '.')) * UNITS[unit.value];
  return v > 0 ? Math.min(v, LIGHT) : 50000;
}

// ── Karty pod symulacją ──────────────────────────────────────
function infoCards(from, to) {
  const p = PL[to], dist = Math.abs(kmOf(to) - kmOf(from)), v = speed();
  const rows = DRIVES.map(d => '<li' + (d[0] === drive.value ? ' class="on"' : '') + '><span>' + d[3] + '</span><b>' + fmtTime(dist / d[2] * 3600, true) + '</b></li>').join('') +
    (drive.value === 'own' ? '<li class="on"><span>Twoja prędkość</span><b>' + fmtTime(dist / v * 3600, true) + '</b></li>' : '');
  $('simInfoCards').innerHTML =
    '<div class="sim-info-card"><h4 class="sim-h">' + ball(p.f, 'on') + p.n + '</h4><p>' + p.fact + '</p><p class="sim-kv">Od Słońca: <strong>' + fmtDist(p.km) + '</strong><br>Światło leci tu ze Słońca: <strong>' + fmtTime(p.km / LIGHT * 3600) + '</strong><br>Znane księżyce: <strong>' + p.moons + '</strong></p></div>' +
    '<div class="sim-info-card"><h4 class="sim-h">Ile to potrwa? ' + nameOf(from) + ' → ' + p.n + '</h4>' +
      (dist ? '<ul class="sim-cmp">' + rows + '</ul><p class="sim-note">Odległość ' + fmtDist(dist) + ', gdy planety stoją w jednym rzędzie.</p>' : '<p>Już tu jesteś. Wybierz inną planetę.</p>') + '</div>' +
    '<div class="sim-info-card"><h4 class="sim-h">Sterowanie</h4><p><strong>Przeciągnij</strong> obraz, żeby się rozejrzeć.<br><strong>Kółko myszy</strong> albo dwa palce: przybliżenie.<br><strong>Suwak trasy</strong>: przewiń lot w dowolne miejsce.<br><strong>Film</strong> przyspiesza zegar, <strong>1:1</strong> pokazuje, jak wolno mija prawdziwa podróż.</p></div>';
}

// ═════════════════════════════════════════════════════════════
//  STATEK
// ═════════════════════════════════════════════════════════════
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.setAttribute('data-nohd', ''); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function buildShip(S) {
  const ship = new THREE.Group(), body = new THREE.Group(); ship.add(body); S.add(ship);       // dziób w stronę +X, długość ok. 1,3
  const std = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.15 }, o));
  const white = std('#e9edf3'), grey = std('#8b93a1'), dark = std('#2a2f3a', { roughness: 0.8 }), gold = std('#d9a23c', { roughness: 0.35, metalness: 0.45 });
  const add = (g, m, x, y, z, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); (parent || body).add(o); return o; };
  const alongX = g => { g.rotateZ(-Math.PI / 2); return g; };
  const lathe = (pts, n) => alongX(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[1], p[0])), n || 40));
  // kadłub z panelami i nazwą
  const skin = canvasTex(1024, 512, (x, w, h) => {
    x.fillStyle = '#eef1f5'; x.fillRect(0, 0, w, h);
    const R = rng(8); for (let i = 0; i < 90; i++) { x.fillStyle = 'rgba(40,52,74,' + (0.02 + R() * 0.07) + ')'; x.fillRect(((R() * 16) | 0) * 64, ((R() * 8) | 0) * 64, 64 * (1 + ((R() * 2) | 0)), 64); }
    x.strokeStyle = 'rgba(40,52,74,.35)'; x.lineWidth = 2; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); } for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); }
    x.fillStyle = '#c9a84c'; x.fillRect(0, 60, w, 14);
  });
  add(lathe([[-0.02, 0.105], [0.0, 0.115], [0.36, 0.115], [0.42, 0.108], [0.50, 0.082], [0.56, 0.05], [0.585, 0.02], [0.59, 0]]), std('#ffffff', { map: skin }), 0);
  add(lathe([[0.425, 0.1095], [0.43, 0.1075], [0.475, 0.0945], [0.48, 0.0925]]), std('#0d1524', { roughness: 0.15, metalness: 0.5 }), 0.0);          // okno kabiny
  const plate = canvasTex(768, 96, (x, w, h) => { x.fillStyle = '#0f1a33'; x.font = '700 78px "DM Sans",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; try { x.letterSpacing = '14px'; } catch (_) {} x.fillText('CHRONOSFERA', w / 2, h / 2 + 4); });
  [1, -1].forEach(s => { const m = add(new THREE.PlaneGeometry(0.33, 0.0413), new THREE.MeshStandardMaterial({ map: plate, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), 0.19, 0.03, s * 0.1125); if (s < 0) m.rotation.y = Math.PI; m.rotation.x = -s * 0.26; });
  // złota izolacja, kratownica, zbiorniki
  add(lathe([[-0.10, 0.07], [-0.09, 0.1], [-0.03, 0.105], [-0.02, 0.09]]), gold);
  add(alongX(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 10)), grey, -0.32);
  const bar = new THREE.CylinderGeometry(0.006, 0.006, 0.46, 5); alongX(bar);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + TAU / 8; add(bar, grey, -0.32, Math.cos(a) * 0.062, Math.sin(a) * 0.062); }
  const tank = new THREE.SphereGeometry(0.068, 24, 16);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; [-0.2, -0.33].forEach((x, k) => add(tank, k ? white : gold, x, Math.cos(a) * 0.098, Math.sin(a) * 0.098)); }
  // obracający się pierścień mieszkalny
  const ring = new THREE.Group(); ring.position.x = 0.1; body.add(ring);
  const tor = add(new THREE.TorusGeometry(0.33, 0.034, 14, 72), std('#e4e8ee', { roughness: 0.5 }), 0, 0, 0, ring); tor.rotation.y = Math.PI / 2;
  const lamp = new THREE.MeshBasicMaterial({ color: '#ffe2a0', toneMapped: false }), wg = new THREE.BoxGeometry(0.016, 0.01, 0.022);
  for (let i = 0; i < 40; i++) { if (i % 5 === 4) continue; const a = i / 40 * TAU; [-0.0325, 0.0325].forEach(x => { const w = add(wg, lamp, x, Math.cos(a) * 0.33, Math.sin(a) * 0.33, ring); w.rotation.x = a; }); }
  const spoke = new THREE.CylinderGeometry(0.012, 0.016, 0.24, 8);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, s = add(spoke, grey, 0, Math.cos(a) * 0.215, Math.sin(a) * 0.215, ring); s.rotation.x = a; }
  // panele słoneczne
  const cells = canvasTex(512, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#16306e'); g.addColorStop(0.5, '#2450a8'); g.addColorStop(1, '#142a60'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(190,215,255,.55)'; x.lineWidth = 2; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, h); x.stroke(); } for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * 32); x.lineTo(w, i * 32); x.stroke(); } });
  const pm = new THREE.MeshStandardMaterial({ map: cells, roughness: 0.28, metalness: 0.35, side: THREE.DoubleSide });
  [1, -1].forEach(s => {
    const arm = add(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 6), grey, -0.44, 0, s * 0.4); arm.rotation.x = Math.PI / 2;
    // skrzydła ustawione przodem do Słońca, lekko pochylone
    [0.3, 0.62].forEach(z => { const p = add(new THREE.PlaneGeometry(0.29, 0.21), pm, -0.44, 0, s * z); p.rotation.order = 'ZYX'; p.rotation.set(0, -Math.PI / 2, -0.38); });
  });
  // antena
  const dish = add(new THREE.LatheGeometry([[0, 0], [0.03, 0.004], [0.06, 0.018], [0.08, 0.034]].map(p => new THREE.Vector2(p[0], p[1])), 28), std('#f4f6fa', { side: THREE.DoubleSide }), -0.12, 0.2, 0); dish.rotation.z = 0.7;
  add(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 5), grey, -0.1, 0.145, 0);
  // silnik: osłona, dysza, płomień
  add(lathe([[-0.62, 0.075], [-0.6, 0.088], [-0.55, 0.088], [-0.53, 0.05]]), dark);
  const noz = std('#4a505e', { roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide });
  add(lathe([[-0.76, 0.1], [-0.72, 0.082], [-0.67, 0.058], [-0.62, 0.042]]), noz);
  const hot = new THREE.MeshBasicMaterial({ color: '#9fdcff', transparent: true, opacity: 0, toneMapped: false }), hotM = add(new THREE.CircleGeometry(0.07, 24), hot, -0.71); hotM.rotation.y = -Math.PI / 2;
  const fU = { t: { value: 0 }, p: { value: 0 } };
  const flame = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.012, 1, 28, 24, true).rotateZ(-Math.PI / 2).translate(-0.5, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: fU,
    vertexShader: 'varying float u;varying vec3 n;varying vec3 e;uniform float t;uniform float p;void main(){u=-position.x;vec3 q=position;float w=1.+.10*sin(u*34.-t*46.)*u+.05*sin(t*61.);q.yz*=w;q.x*=.25+p*1.05+.05*sin(t*37.);vec4 m=modelViewMatrix*vec4(q,1.);n=normalize(normalMatrix*vec3(0.,normal.yz));e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying float u;varying vec3 n;varying vec3 e;uniform float t;uniform float p;void main(){float c=pow(abs(dot(normalize(n),e)),1.6);float a=pow(1.-u,1.7)*c*(.85+.25*sin(u*46.-t*70.));vec3 k=mix(vec3(.75,.93,1.),vec3(.18,.42,1.),smoothstep(0.,.55,u));gl_FragColor=vec4(k*a*p*1.7,1.);}' }));
  flame.position.x = -0.735; flame.frustumCulled = false; body.add(flame);
  const spr = (c, s, x, y, z) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false })); o.scale.setScalar(s); o.position.set(x, y, z); body.add(o); return o; };
  const glow = glowTexture([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,.55)'], [0.5, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,0)']]);
  const g1 = spr('#8fd0ff', 0.62, -0.78, 0, 0), nav = [spr('#ff4a4a', 0.1, -0.44, 0, 0.775), spr('#4dff88', 0.1, -0.44, 0, -0.775), spr('#ffffff', 0.12, -0.12, 0.26, 0)];
  // własne światło: statek nie znika, gdy leci pod Słońce
  const fill = new THREE.PointLight(0xcfe0ff, 1.7, 7, 1); fill.position.set(-1.2, 1.4, 0.6); ship.add(fill);
  let thr = 0;
  return { root: ship, body, update(dt, ts, want) {
    thr += (want - thr) * (1 - Math.exp(-dt * 2.6)); const t = ts / 1000;
    fU.t.value = REDUCED ? 0 : t % 100; fU.p.value = thr; hot.opacity = 0.15 + thr * 0.85; g1.material.opacity = thr * (REDUCED ? 0.8 : 0.78 + 0.1 * Math.sin(t * 41)); g1.scale.setScalar(0.35 + thr * 0.4);
    if (!REDUCED) { ring.rotation.x += dt * 0.55; body.rotation.x = Math.sin(t * 0.5) * 0.05; body.position.y = Math.sin(t * 0.8) * 0.012; }
    const b = t % 1.6; nav[0].material.opacity = nav[1].material.opacity = 0.8; nav[2].material.opacity = b < 0.09 || (b > 0.2 && b < 0.29) ? 1 : 0;
    return thr;
  } };
}

// Ziemia: dzień, światła miast po nocnej stronie, chmury z cieniem i odbicie Słońca w oceanach
function earthMaterial() {
  const blank = new THREE.DataTexture(new Uint8Array([40, 80, 160, 255]), 1, 1), black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = black.needsUpdate = true;
  return new THREE.ShaderMaterial({ uniforms: { day: { value: blank }, nig: { value: black }, clo: { value: black }, t: { value: 0 } },
    vertexShader: 'varying vec2 u;varying vec3 n;varying vec3 w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D day;uniform sampler2D nig;uniform sampler2D clo;uniform float t;varying vec2 u;varying vec3 n;varying vec3 w;
      void main(){vec3 N=normalize(n);vec3 L=normalize(-w);vec3 E=normalize(cameraPosition-w);float d=dot(N,L);
        vec3 k=texture2D(day,u).rgb;float c=texture2D(clo,u+vec2(t,0.)).r;float s=texture2D(clo,u+vec2(t+.0035,.002)).r;
        float sea=smoothstep(.02,.09,k.b-k.r);float l=clamp(d*1.04+.04,0.,1.);
        vec3 q=k*(1.-.5*s)*l*1.55;
        q+=vec3(1.,.93,.8)*pow(max(dot(reflect(-L,N),E),0.),46.)*sea*.75*(1.-c)*step(0.,d);
        q=mix(q,vec3(1.25,1.27,1.32)*l,smoothstep(.04,.85,c)*.94);
        q+=pow(texture2D(nig,u).rgb,vec3(1.3))*vec3(1.,.74,.42)*2.6*(1.-smoothstep(-.2,.05,d))*(1.-.75*c);
        q+=k*.012;gl_FragColor=vec4(q,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

// ═════════════════════════════════════════════════════════════
//  WIDOK
// ═════════════════════════════════════════════════════════════
function buildSim(box) {
  THREE = window.THREE;
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const PHI0 = -1.25;                                          // postój zaczyna się nad oświetloną stroną planety
  // stan lotu
  const st = { mode: 'orbit', run: false, body: 2, from: 2, to: 5, phi: PHI0, dir: 1, x: xOf(2), km: kmOf(2), km0: kmOf(2), x0: xOf(2), sec: 0, w: 1, warp: 0, delta: new THREE.Vector3(), log: [], film: '1' };
  const pos = new THREE.Vector3(), prev = new THREE.Vector3(), head = new THREE.Vector3(1, 0, 0);
  let cam = 'ship', tw = null, userAt = -1e9, side = 0, home = 2, scrub = false, wasRun = false, bias = 0.4;

  const dock = $('simDock'), hint = $('simHint');
  const V = new View(box, $('simCanvas'), $('simLabels'), {
    fov: 42, far: 6000, th: -Math.PI / 2 - 0.9, ph: 0.24, phMin: -1.3, phMax: 1.45,
    idleFps: () => cam === 'route' && !st.run ? 24 : 40,
    lift: () => dock ? Math.round((dock.offsetHeight + 16) / 2 * (V && V.W < 700 ? 0.62 : 0.8)) : 0,
    minDist: () => cam === 'eye' ? 0.06 : cam === 'planet' ? bodyR() * 1.45 : cam === 'route' ? 40 : 1.15,
    maxDist: () => cam === 'eye' ? 0.06 : cam === 'route' ? 2200 : cam === 'planet' ? bodyR() * 24 : 60,
    onResize: () => { if (V && V.ready) V.distT = distFor(); }, onDrag: () => { userAt = performance.now(); if (hint) hint.style.opacity = '0'; },
    update, late, click: m => { const i = pick(m); if (i >= 0) choose(i); }, hover: m => box.classList.toggle('hit', !!m && pick(m) >= 0)
  });
  const S = V.scene; S.background = new THREE.Color('#010309');
  const portrait = () => clamp(1.15 / (V.W / V.H), 1, 1.75);

  // Niebo: Droga Mleczna (Gaia) i gwiazdy — zawsze wokół kamery
  const sky = new THREE.Group(); S.add(sky);
  const mwMat = new THREE.MeshBasicMaterial({ color: '#000', side: THREE.BackSide, depthWrite: false, toneMapped: false });
  const mw = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), mwMat); mw.quaternion.setFromUnitVectors(Y, tmp.set(-0.09, 0.49, 0.87).normalize()); mw.rotateY(2.2); mw.renderOrder = -10; sky.add(mw);
  loadTex(V, 'duze/droga-mleczna.webp', t => { mwMat.map = t; mwMat.color.set('#a6abbd'); mwMat.needsUpdate = true; });
  const stars = starField(V, 4200, false); sky.add(stars);

  // Słońce i światło
  const sun = sunBody(V, SUN_R); sun.mat.uniforms.warm.value = 1;
  S.add(new THREE.PointLight(0xfff3df, 3.5, 0, 0)); S.add(new THREE.AmbientLight(0x8fa6d8, 0.16));

  // Planety
  const earthMat = earthMaterial();
  const list = PL.map((p, i) => {
    const o = new THREE.Vector3(0, p.up, p.side).normalize(), off = p.off * p.r;          // o: od trasy do środka planety
    const P = Object.assign(planetBody(V, p.n, p.r, p.color, { tex: ['uran', 'neptun'].includes(p.f) ? p.f + '.webp' : 'duze/' + p.f + '.webp', ringTex: 'duze/pierscienie.webp', lazy: true, turn: i * 1.7, mat: p.n === 'Ziemia' ? earthMat : null }),
      { p, i, o, off, pos: new THREE.Vector3(p.x, 0, 0).addScaledVector(o, off), s: { x: 0, y: 0, z: 0 }, px: 0, scale: 1 });
    P.root.position.copy(P.pos);
    // orbita: cienki okrąg wokół Słońca
    const R = Math.hypot(P.pos.x, P.pos.z), a = new Float32Array(1080); for (let k = 0; k < 360; k++) { const t = k / 360 * TAU; a[k * 3] = R * Math.cos(t); a[k * 3 + 1] = P.pos.y; a[k * 3 + 2] = R * Math.sin(t); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    P.orbit = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: p.color, transparent: true, opacity: 0.42, depthWrite: false })); P.orbit.frustumCulled = false; S.add(P.orbit);
    P.L = V.label(p.n, 'pl', p.color); P.L.pri = 10 - i * 0.1;
    return P;
  });
  const E = list[2], load0 = E.load; E.load = () => {
    if (E.ld) return; E.ld = 1; load0();
    loadTex(V, 'duze/ziemia.webp', t => { t.wrapS = THREE.RepeatWrapping; earthMat.uniforms.day.value = t; });
    loadTex(V, 'duze/miasta.webp', t => { earthMat.uniforms.nig.value = t; });
    loadTex(V, 'duze/chmury.webp', t => { t.colorSpace = ''; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; earthMat.uniforms.clo.value = t; });
  };
  { // cienkie pierścienie Urana
    const U = list[6], m = new THREE.Mesh(new THREE.RingGeometry(PL[6].r * 1.94, PL[6].r * 2.0, 128), new THREE.MeshBasicMaterial({ color: '#b9d6dc', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; U.tilt.add(m);
  }
  // Księżyce: [planeta, tekstura, promień, odległość w promieniach planety, wysokość, faza, tempo]
  const moons = [[2, 'ksiezyc.webp', 1.0, 3.1, 1.6, 0.9, 0.012, 'Księżyc'], [4, 'duze/io.webp', 0.75, 1.42, 1.2, 2.4, 0.03, 'Io'], [4, 'duze/europa.webp', 0.66, 2.2, 5, 5.2, 0.02, 'Europa'], [4, 'duze/ganimedes.webp', 1.1, 2.7, -6, 0.4, 0.014, 'Ganimedes'], [4, 'duze/kallisto.webp', 1.0, 3.3, 7, 3.6, 0.01, 'Kallisto'],
    [5, 'duze/tytan.webp', 1.1, 3.3, 6, 0.8, 0.012, 'Tytan'], [7, 'duze/tryton.webp', 0.8, 2.9, 4, 2.0, -0.015, 'Tryton']].map(q => {
    const mat = new THREE.MeshStandardMaterial({ color: '#a8a49c', roughness: 1 }), m = new THREE.Mesh(V.ball, mat); m.scale.setScalar(q[2]); S.add(m);
    const L = V.label(q[7], 'dim'); L.pri = 1;
    return { m, q, L, load() { if (this.ld) return; this.ld = 1; loadTex(V, q[1], t => { mat.map = t; mat.color.set('#fff'); mat.needsUpdate = true; }); } };
  });

  // Pas planetoid między Marsem a Jowiszem
  const belt = (() => {
    const R = rng(17), grp = new THREE.Group(), n = V.W < 700 ? 110 : 190, rocks = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), mats = [];
    for (let k = 0; k < 3; k++) {
      const g = new THREE.IcosahedronGeometry(1, 3), a = g.attributes.position, f = [R() * 9, R() * 9, R() * 9];
      for (let i = 0; i < a.count; i++) { tmp.fromBufferAttribute(a, i); const d = 0.78 + 0.2 * Math.sin(tmp.x * 2.7 + f[0]) * Math.cos(tmp.y * 3.1 + f[1]) + 0.13 * Math.sin(tmp.z * 5.3 + f[2] + tmp.x * 3) + 0.05 * Math.sin(tmp.y * 13 + tmp.x * 9); a.setXYZ(i, tmp.x * d * 1.25, tmp.y * d * 0.85, tmp.z * d); }
      g.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ color: ['#6f675d', '#5f5f63', '#7d6f5c'][k], roughness: 1 }); mats.push(mat);
      const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; grp.add(m);
      for (let i = 0; i < n; i++) {
        const t = R() * TAU, r = 3.2 + Math.pow(R(), 0.6) * 46, near = r < 10;
        rocks.push({ m, i, p: new THREE.Vector3(318 + R() * 92, Math.sin(t) * r * 0.42, Math.cos(t) * r), ax: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), a: R() * TAU, w: (R() - 0.5) * 0.9, s: (0.1 + Math.pow(R(), 3) * (near ? 0.45 : 1.5)) });
      }
    }
    S.add(grp); let ld = 0, done = 0;
    return { near(x) { return x > 210 && x < 480; }, update(dt, on, far) {
      grp.visible = on || far; if (!grp.visible) return;
      if (!ld) { ld = 1; loadTex(V, 'ksiezyc.webp', t => mats.forEach(m => { m.map = t; m.needsUpdate = true; })); }
      if (!on && done) return; done = 1;
      rocks.forEach(o => { if (!REDUCED) o.a += o.w * dt; q.setFromAxisAngle(o.ax, o.a); o.m.setMatrixAt(o.i, M.compose(o.p, q, s.setScalar(o.s))); });
      grp.children.forEach(m => { m.instanceMatrix.needsUpdate = true; });
    } };
  })();

  // Pył: krótkie smugi mijające statek — po nich widać prędkość
  const dustU = { sh: { value: new THREE.Vector3() }, h: { value: new THREE.Vector3(1, 0, 0) }, l: { value: 0 }, k: { value: 0 } };
  const dust = (() => {
    const R = rng(4), n = V.W < 700 ? 260 : 460, a = new Float32Array(n * 6), e = new Float32Array(n * 2), B = 44;
    for (let i = 0; i < n; i++) { const v = [R() * B, R() * B, R() * B]; a.set(v, i * 6); a.set(v, i * 6 + 3); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: dustU,
      vertexShader: 'attribute float aE;uniform vec3 sh;uniform vec3 h;uniform float l;varying float o;void main(){vec3 q=mod(position-sh,44.)-22.;float r=length(q-h*dot(q,h));o=smoothstep(.8,2.4,r)*(1.-smoothstep(13.,21.,length(q)))*(1.-aE*.85);gl_Position=projectionMatrix*viewMatrix*vec4(sh+q-h*l*aE,1.);}',
      fragmentShader: 'uniform float k;varying float o;void main(){gl_FragColor=vec4(vec3(.62,.76,1.)*o*k,1.);}' }));
    m.frustumCulled = false; S.add(m); return m;
  })();

  // Ślad lotu i linia dalszej trasy
  const TN = 1400, tp = new Float32Array(TN * 3), tg = new THREE.BufferGeometry(), ti = new Float32Array(TN).map((_, i) => i), tU = { n: { value: 1 } }; let tn = 0;
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('aI', new THREE.BufferAttribute(ti, 1));
  const trail = new THREE.Line(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: tU, vertexShader: 'attribute float aI;uniform float n;varying float a;varying float b;void main(){a=aI/max(n,1.);b=n-aI;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;varying float b;void main(){gl_FragColor=vec4(vec3(.35,.68,1.)*(.10+.7*a*a)*smoothstep(2.,14.,b),1.);}' }));
  trail.frustumCulled = false; S.add(trail);
  const trailAdd = p => { if (tn && Math.hypot(tp[tn * 3 - 3] - p.x, tp[tn * 3 - 2] - p.y, tp[tn * 3 - 1] - p.z) < 0.7) return; if (tn === TN) { tp.copyWithin(0, 300); tn -= 100; } p.toArray(tp, tn * 3); tn++; tg.setDrawRange(0, tn); tU.n.value = tn; tg.attributes.position.needsUpdate = true; };
  const trailClear = () => { tn = 0; tg.setDrawRange(0, 0); };
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const path = new THREE.Line(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { sc: { value: 1 } }, vertexShader: 'varying float x;void main(){x=position.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float x;uniform float sc;void main(){if(fract(x/sc)>.5)discard;gl_FragColor=vec4(1.,.88,.6,.5);}' }));
  path.frustumCulled = false; S.add(path);

  const ship = buildShip(S), shipL = V.label('TWÓJ STATEK', 'now'); shipL.pri = 20; shipL.dy = -20;

  // ── Suwak trasy ─────────────────────────────────────────────
  const bar = window.ChronosGlass.slider($('simBar'), { min: 0, max: 1000, step: 1, value: 0, label: 'Postęp lotu',
    text: () => fmtTime(st.sec) + ' lotu, do celu ' + fmtDist(Math.abs(kmOf(st.to) - st.km)),
    onStart: () => { scrub = true; wasRun = st.run; if (st.mode !== 'fly') { if (st.to === st.body) return; begin(true); wasRun = false; } },
    onInput: v => { if (st.mode === 'fly') { st.x = mix(st.x0, xOf(st.to), v / 1000); st.km = kmAt(st.x); st.sec = Math.abs(st.km - st.km0) / speed() * 3600; relog(); V.wake(0.6); hudAt = 0; } },
    onEnd: () => { scrub = false; st.run = wasRun; if (st.mode === 'fly' && Math.abs(st.x - xOf(st.to)) < 0.5) arrive(); sync(); } });
  function marks() {
    const a = st.x0, b = xOf(st.to), h = [];
    if (a !== b) PL.forEach((p, i) => { const f = (p.x - a) / (b - a); if (f > 0.001 && f < 0.999) h.push('<i style="--f:' + f.toFixed(4) + '" title="' + p.n + '">' + ball(p.f) + '</i>'); });
    bar.marks(h.join('')); setText($('simBarA'), nameOf(st.from)); setText($('simBarB'), PL[st.to].n);
  }

  // ── Lot ─────────────────────────────────────────────────────
  function orbitPos(phi, out) {
    if (st.body === SUN) return out.set(SUN_X, 0, 0);
    const P = list[st.body]; return out.copy(P.pos).addScaledVector(P.o, -P.off * Math.cos(phi)).addScaledVector(X, st.dir * P.off * Math.sin(phi));
  }
  function start() {
    if (st.mode === 'fly') { st.run = !st.run; sync(); return; }
    if (st.mode === 'leave') return;
    if (st.to === st.body) { say('Już tu jesteś', 'Wybierz na dole inną planetę i leć dalej.', 3500); return; }
    hideCard(); st.from = st.body; st.km0 = kmOf(st.from); st.x0 = xOf(st.from); st.sec = 0; st.log = []; drawLog();
    const d = kmOf(st.to) > st.km0 ? 1 : -1;
    if (st.body === SUN) { st.dir = 1; begin(); }
    else { // dokończ okrążenie do miejsca, z którego wychodzi się w stronę celu
      const goal = d === st.dir ? 0 : Math.PI; let k = goal; while (k < st.phi - 0.08) k += TAU; st.exit = k; st.next = d; st.mode = 'leave'; st.run = true; st.w = 2.2;
    }
    if (cam === 'planet') setCam('ship'); sync();
  }
  function begin(jump) {
    if (jump) { st.from = st.body; st.km0 = kmOf(st.from); st.x0 = xOf(st.from); st.sec = 0; st.log = []; drawLog(); hideCard(); st.next = kmOf(st.to) > st.km0 ? 1 : -1; if (cam === 'planet') setCam('ship'); }
    orbitPos(st.phi, tmp); if (st.next) st.dir = st.next; st.next = 0;
    st.x = st.x0; st.km = st.km0; st.delta.copy(tmp).sub(tmp2.set(st.x, 0, 0)); if (jump) st.delta.set(0, 0, 0);
    st.mode = 'fly'; st.run = !jump; st.go = 0; marks(); sync();
  }
  function arrive() {
    const p = PL[st.to]; st.mode = 'orbit'; st.run = false; st.body = st.to; st.x = p.x; st.km = p.km; st.phi = 0; st.w = 2.2; st.sec = Math.max(st.sec, 0);
    st.log.unshift({ i: st.to, t: st.sec, end: 1 }); drawLog(); $('simFrom').value = String(st.body);
    const b = speed() / LIGHT, ship2 = b >= 0.1 ? (b >= 0.9999 ? '' : ' Na statku minęło ' + fmtTime(st.sec * Math.sqrt(1 - b * b)) + '.') : '';
    say('Witaj na orbicie ' + FORMS[p.n], 'Lot trwał ' + fmtTime(st.sec) + '.' + ship2 + ' ' + p.fact, 12000);
    if (cam === 'ship') setCam('planet'); bar.set(1000); sync();
  }
  function relog() { const lo = Math.min(st.km0, st.km), hi = Math.max(st.km0, st.km); st.log = PL.map((p, i) => ({ i, t: Math.abs(p.km - st.km0) / speed() * 3600, k: p.km })).filter(e => e.k > lo && e.k < hi && e.i !== st.to && e.i !== st.from).sort((a, b) => b.t - a.t); drawLog(); }
  function step(dt) {
    if (st.mode === 'leave') {
      const r = list[st.body].off; st.w = Math.min(16, st.w + dt * 7); st.phi += st.w / r * dt;
      if (st.phi >= st.exit) { st.phi = st.exit; const w = st.w; begin(); st.v = w; }
    } else if (st.mode === 'orbit') { if (st.body !== SUN && !REDUCED) { st.w += (1 - st.w) * (1 - Math.exp(-dt * 0.5)); st.phi = (st.phi + st.w / list[st.body].off * dt) % TAU; } }
    else if (st.run && !scrub) {
      const goal = xOf(st.to), v = speed(), km1 = st.km;
      if (st.film === 'real') { st.km = clamp(st.km + st.dir * v / 3600 * dt, 0, 4.6e9); st.x = xAt(st.km); st.warp = 1; }
      else {
        let slow = 1; list.forEach(P => { if (P.i !== st.from || Math.abs(st.x - st.x0) > 30) slow = Math.min(slow, 1 - 0.62 * Math.exp(-Math.pow((st.x - P.p.x) / (P.p.r * 2.2 + 5), 2))); });
        const left = Math.abs(goal - st.x), k = +st.film, want = Math.max(2.2, 19 * k * slow * smooth(-6, 34 * Math.sqrt(k), left));
        st.v = (st.v || 2.2) + (want - (st.v || 2.2)) * (1 - Math.exp(-dt * 1.8)); if (left < 12) st.v = Math.min(st.v, Math.max(2.2, left * 1.2 + 2));
        st.x += st.dir * st.v * dt; if (st.dir * (st.x - goal) > 0) st.x = goal; st.km = kmAt(st.x); st.warp = Math.abs(st.km - km1) / v * 3600 / dt;
      }
      if (st.dir * (st.km - kmOf(st.to)) >= 0) { st.km = kmOf(st.to); st.x = goal; }
      st.sec += Math.abs(st.km - km1) / v * 3600;
      PL.forEach((p, i) => { if (i !== st.from && i !== st.to && (km1 - p.km) * (st.km - p.km) <= 0 && km1 !== st.km && !st.log.some(e => e.i === i)) { st.log.unshift({ i, t: st.sec - Math.abs(st.km - p.km) / v * 3600 }); drawLog(); } });
      if (st.km === kmOf(st.to)) arrive();
    }
    if (st.mode === 'fly') pos.set(st.x, 0, 0).addScaledVector(st.delta, 1 - smooth(0, 42, Math.abs(st.x - st.x0))); else orbitPos(st.phi, pos);
    // dziób patrzy tam, dokąd leci statek
    tmp.copy(pos).sub(prev); const m = tmp.length();
    if (scrub || m > 25 || m < 1e-4) { if (st.mode === 'fly') tmp.set(st.dir, 0, 0); else if (st.body === SUN) tmp.set(1, 0, 0); else tmp.copy(head); } else tmp.divideScalar(m);
    if (m > 25) { trailClear(); head.copy(tmp); } else { if (tmp.dot(head) < -0.9) head.z += 0.1; head.lerp(tmp, 1 - Math.exp(-dt * (st.mode === 'fly' ? 4 : 9))).normalize(); }
    prev.copy(pos);
  }

  // ── Kamera ──────────────────────────────────────────────────
  const camBody = () => st.mode === 'fly' ? st.to : st.body;
  function bodyR() { const b = camBody(); return b === SUN ? SUN_R : PL[b].r; }
  function goalAt(out) {
    if (cam === 'eye') return out.copy(pos).addScaledVector(head, 0.95);
    if (cam === 'planet') { const b = camBody(); return b === SUN ? out.set(0, 0, 0) : out.copy(list[b].pos); }
    if (cam === 'route') { const a = Math.min(st.x0, xOf(st.to)), b = Math.max(st.x0, xOf(st.to)); return out.set((a + b) / 2, 0, 0); }
    return out.copy(pos).addScaledVector(Y, 0.1);
  }
  function distFor() {
    if (cam === 'eye') return 0.06;
    if (cam === 'planet') { const b = camBody(); return bodyR() * (b === SUN ? 4.6 : b === 5 ? 8 : 6.6) * Math.min(1.5, portrait()); }
    if (cam === 'route') { const w = Math.abs(xOf(st.to) - st.x0) / 2 + 26, t = Math.tan(21 * RAD); return Math.max(w / (t * V.W / V.H), 40 / t) * 1.06; }
    return 3.3 * portrait();
  }
  function autoTh() {
    if (cam === 'route') return 0;
    if (cam === 'planet') { const b = camBody(); if (b === SUN) return -0.9; const p = list[b].pos; return Math.atan2(-p.x, -p.z) - 0.75 * PL[b].side; }
    const base = Math.atan2(-head.x, -head.z); if (cam === 'eye') return base;
    if (st.mode === 'orbit' && st.body !== SUN) { const c = list[st.body].pos, out = Math.atan2(pos.x - c.x, pos.z - c.z); return out + turn(out, base) * 0.3; }
    return base - side * bias * Math.sign(head.x || 1);
  }
  const autoPh = () => cam === 'route' ? 0.62 : cam === 'planet' ? 0.26 : cam === 'eye' ? 0.02 : 0.2;
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function setCam(c) {
    cam = c; tw = { t: 0, from: V.target.clone(), th: V.th, ph: V.ph }; V.distT = distFor(); V.vTh = V.vPh = 0; userAt = -1e9;
    document.querySelectorAll('#simCams [data-cam]').forEach(b => b.classList.toggle('on', b.dataset.cam === c)); V.wake(3);
  }
  document.querySelectorAll('#simCams [data-cam]').forEach(b => { b.onclick = () => setCam(b.dataset.cam); });
  $('simIn').onclick = () => V.zoom(0.72); $('simOut').onclick = () => V.zoom(1.38);
  const full = $('simFull'), fsOn = () => document.fullscreenElement === box;
  if (!box.requestFullscreen) full.remove(); else { full.onclick = () => fsOn() ? document.exitFullscreen() : box.requestFullscreen().catch(() => {}); document.addEventListener('fullscreenchange', () => { full.classList.toggle('on', fsOn()); setTimeout(() => V.resize(), 60); }); }

  function camera(dt) {
    goalAt(tmp2);
    // z której strony wypada najbliższa planeta przed dziobem: kamera odchyla się tak, żeby było ją widać
    let s = 0, near = 0; const fwd = Math.sign(head.x) || 1;
    if (st.mode === 'fly') list.forEach(P => { const d = (P.p.x - pos.x) * fwd; if (d > -P.p.r * 1.6 && d < 90) { const w = 1 - clamp(d, 0, 90) / 90; if (w > near) { near = w; s = P.p.side; } } });
    else if (st.body !== SUN) { const P = list[st.body]; tmp.copy(P.pos).sub(pos); s = Math.sign(tmp.z * head.x - tmp.x * head.z) * fwd || 1; near = 0.9; }
    side += (s - side) * (1 - Math.exp(-dt * 1.1)); bias += ((0.34 + 0.5 * near * near) - bias) * (1 - Math.exp(-dt * 1.2));
    if (tw) {
      tw.t = REDUCED ? 1 : Math.min(1, tw.t + dt / 1.7); const k = tw.t * tw.t * (3 - 2 * tw.t);
      V.target.lerpVectors(tw.from, tmp2, k);
      if (!V.dragging) { V.th = tw.th + turn(tw.th, autoTh()) * k; V.ph = mix(tw.ph, autoPh(), k); }
      if (tw.t >= 1) tw = null; V.wake(0.2); return;
    }
    V.target.copy(tmp2);
    if (V.dragging) { userAt = performance.now(); return; }
    if (cam === 'planet') { if (performance.now() - userAt > 4000 && !REDUCED) V.th += dt * 0.05; return; }
    if (cam === 'route') return;
    if (performance.now() - userAt > 5000) { const f = 1 - Math.exp(-dt * 1.6); V.th += turn(V.th, autoTh()) * f; V.ph += (autoPh() - V.ph) * f; }
  }

  // ── Klatka ──────────────────────────────────────────────────
  function update(dt, ts) {
    if (!V.ready) { orbitPos(st.phi - 0.01, prev); V.ready = true; V.target.copy(prev); V.dist = distFor() * (REDUCED ? 1 : 3.2); V.distT = distFor(); }
    step(dt); camera(dt);
    ship.root.position.copy(pos); tmp.crossVectors(head, Y).normalize(); tmp2.crossVectors(tmp, head); basis.makeBasis(head, tmp2, tmp); ship.root.quaternion.setFromRotationMatrix(basis);
    ship.root.visible = cam !== 'eye' || (tw && tw.t < 0.8);
    const run = (st.mode === 'fly' && (st.run || scrub)) || st.mode === 'leave', thr = ship.update(dt, ts, run ? 1 : 0);
    if (cam !== 'route' || st.mode === 'fly') trailAdd(pos);
    if (run) V.wake(0.3);
    sun.mat.uniforms.t.value = REDUCED ? 0 : ts / 1000; earthMat.uniforms.t.value = REDUCED ? 0 : (ts / 1e6) % 1;
    list.forEach(P => {
      if (!REDUCED) P.mesh.rotation.y += BODY[P.p.n].spin * dt * 0.14;
      if (!P.asked && (Math.abs(P.p.x - pos.x) < 140 || P.i === st.to || cam === 'route')) { P.asked = 1; P.load(); }
    });
    moons.forEach(o => {
      const q = o.q, P = list[q[0]], a = q[5] + (REDUCED ? 0 : ts / 1000 * q[6]), R = PL[q[0]].r * q[3];
      o.m.position.set(P.pos.x + Math.cos(a) * R, P.pos.y + q[4], P.pos.z + Math.sin(a) * R); const d = Math.abs(P.p.x - pos.x) < 110; if (d) o.load(); o.m.visible = d || cam === 'planet';
    });
    belt.update(dt, belt.near(pos.x) && cam !== 'route' && cam !== 'planet', cam === 'route');
    dustU.sh.value.copy(pos); dustU.h.value.copy(head); const vis = st.mode === 'leave' ? st.w : st.film === 'real' ? 0.6 : (st.v || 0);
    dustU.l.value = 0.05 + (run ? vis * 0.085 : 0); dustU.k.value = (cam === 'route' || cam === 'planet' ? 0 : 0.3 + 0.7 * thr);
    path.visible = cam === 'route' || st.mode === 'fly'; const a = pg.attributes.position.array; a[0] = st.mode === 'fly' ? pos.x : xOf(st.body); a[3] = xOf(st.to); pg.attributes.position.needsUpdate = true; path.material.uniforms.sc.value = cam === 'route' ? 8 : 2;
    hud(ts);
  }
  const basis = new THREE.Matrix4(), hs = { x: 0, y: 0, z: 0 };
  function late() {
    sky.position.copy(V.cam.position); V.starPx.value = V.renderer.getPixelRatio();
    const small = V.W < 700;
    list.forEach(P => {
      const k = V.pxPerUnit(P.pos), r = P.p.r; P.scale = clamp((small ? 2.6 : 3.2) * Math.sqrt(r / 3) / (r * k), 1, cam === 'route' ? 5 : 3);
      P.root.scale.setScalar(P.scale); P.root.updateMatrixWorld(); P.px = r * P.scale * k; V.project(P.pos, P.s);
      if (P.ring) { P.ring.uniforms.c.value.copy(P.pos); P.ring.uniforms.k.value = P.scale; }
      P.orbit.visible = cam === 'route';
    });
    const covered = (p, self) => { const s = V.project(p, hs), d = V.cam.position.distanceTo(p); return list.some(q => q !== self && q.s.z < 1 && q.px > 4 && Math.hypot(s.x - q.s.x, s.y - q.s.y) < q.px * 0.95 && V.cam.position.distanceTo(q.pos) < d); };
    list.forEach(P => {
      const aim = P.i === st.to && st.mode !== 'orbit'; P.L.pos.copy(P.pos); P.L.dy = Math.min(P.px * (P.ring ? 1.5 : 1) + 15, V.H * 0.36); P.L.pri = aim ? 15 : 10 - P.i * 0.1;
      const d = Math.abs(P.p.km - st.km); P.L.show = !covered(P.pos, P) && P.px < V.H * 0.27;
      if (labelAt) V.relabel(P.L, P.p.n + (aim ? '<small>' + fmtDist(d) + '</small>' : '')); P.L.el.classList.toggle('aim', aim);
    });
    labelAt = false;
    moons.forEach(o => { o.L.pos.copy(o.m.position); o.L.dy = o.q[2] * V.pxPerUnit(o.m.position) + 10; o.L.show = o.m.visible && cam !== 'route' && o.q[2] * V.pxPerUnit(o.m.position) > 3.5 && !covered(o.m.position, null); });
    V.solid = list.filter(P => P.s.z < 1 && P.px > 5 && P.px < V.H * 0.3).map(P => { const r = P.px * 0.7; return [P.s.x - r, P.s.y - r, P.s.x + r, P.s.y + r, P.L]; });
    shipL.pos.copy(pos); shipL.show = cam === 'route' || (cam === 'planet' && 0.6 * V.pxPerUnit(pos) < 7);
  }
  function pick(m) { let b = -1, bd = 1e9; list.forEach(P => { if (P.s.z >= 1) return; const d = Math.hypot(P.s.x - m.x, P.s.y - m.y); if (d < Math.max(P.px, 5) + (m.touch ? 16 : 9) && d < bd) { bd = d; b = P.i; } }); return b; }

  // ── Panele ──────────────────────────────────────────────────
  let hudAt = 0, labelAt = true, hudSlow = 0;
  function hud(ts) {
    if (ts - hudAt < 90) return; hudAt = ts;
    const v = speed(), left = Math.abs(kmOf(st.to) - st.km), fly = st.mode === 'fly';
    setText($('simDistSun'), st.km > 0 ? fmtDist(st.km) : 'przy Słońcu'); setText($('simDistTarget'), fmtDist(left)); setText($('simTime'), fmtTime(st.sec));
    if (fly && !scrub) bar.set(Math.abs((st.x - st.x0) / (xOf(st.to) - st.x0 || 1)) * 1000); else if (st.mode === 'leave' || (st.mode === 'orbit' && st.body !== st.to)) bar.set(0);
    if (ts - hudSlow < 260) return; hudSlow = ts; labelAt = true;
    setText($('simStatus'), st.mode === 'leave' ? 'Opuszczam orbitę ' + genOf(st.body) : st.mode === 'orbit' ? (st.body === SUN ? 'Gotowy do startu przy Słońcu' : 'Na orbicie ' + genOf(st.body)) : (st.run ? 'W drodze do ' : 'Pauza · cel: ') + (st.run ? genOf(st.to) : PL[st.to].n));
    setText($('simSpeedHud'), fmtSpeed(v)); setText($('simSignal'), fmtTime(Math.abs(st.km - PL[2].km) / LIGHT * 3600));
    const n = st.warp, mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1));
    setText($('simWarp'), !fly || !st.run ? '—' : st.film === 'real' ? 'czas rzeczywisty' : '×' + int(Math.round(n / mag) * mag));
  }
  function drawLog() { $('simLog').innerHTML = st.log.slice(0, V.W < 700 ? 3 : 7).map(e => '<li' + (e.end ? ' class="end"' : '') + '>' + ball(PL[e.i].f) + '<span>' + (e.end ? 'Cel: ' : '') + PL[e.i].n + '<b>' + fmtTime(e.t) + '</b></span></li>').join(''); $('simLogBox').classList.toggle('has', st.log.length > 0); }
  let cardT = 0; const card = $('simCard');
  function say(h, t, ms) { setText($('simCardH'), h); setText($('simCardT'), t); card.classList.add('show'); clearTimeout(cardT); cardT = setTimeout(hideCard, ms); }
  function hideCard() { clearTimeout(cardT); card.classList.remove('show'); }
  $('simCardX').onclick = hideCard;
  const btn = $('simStartBtn');
  function sync() {
    const run = st.run; btn.classList.toggle('run', run);
    setText(btn, st.mode === 'leave' ? '⏳ Start…' : st.mode === 'fly' ? (run ? '⏸ Pauza' : '▶ Leć') : st.body === st.to ? '▶ Leć dalej' : '▶ Start');
    document.querySelectorAll('#simPlanetBtns button').forEach((b, i) => { b.classList.toggle('active', i === st.to); b.setAttribute('aria-pressed', i === st.to); });
    const strip = $('simPlanetBtns'), a = strip.children[st.to]; if (strip.scrollWidth > strip.clientWidth + 4) strip.scrollTo({ left: a.offsetLeft - strip.offsetLeft - (strip.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
    hudAt = hudSlow = 0; V.wake(1);
  }
  function choose(i) {
    if (st.mode === 'leave') return; if (st.mode === 'orbit' && i === st.body) { st.to = i; marks(); infoCards(st.body, i); sync(); return; }
    st.to = i; hideCard();
    if (st.mode === 'fly') { // zmiana celu w trakcie lotu: liczymy trasę od miejsca, w którym jest statek
      const d = PL[i].km > st.km ? 1 : -1; if (d !== st.dir) { st.dir = d; st.x0 = st.x; st.km0 = st.km; st.sec = 0; st.log = []; st.from = -2; drawLog(); }
    } else { st.x0 = xOf(st.body); st.from = st.body; st.km0 = kmOf(st.body); st.sec = 0; }
    if (cam === 'route' || cam === 'planet') setCam(cam); marks(); infoCards(st.from === -2 ? home : st.from, i); sync();
  }
  // przeniesienie statku w inne miejsce: krótkie ściemnienie zamiast przeskoku
  function place(i) {
    const f = $('simFade'); f.classList.add('on');
    setTimeout(() => {
      home = i; Object.assign(st, { mode: 'orbit', run: false, body: i, from: i, phi: i === 5 ? -2.15 : PHI0, w: 1, dir: 1, x: xOf(i), km: kmOf(i), x0: xOf(i), km0: kmOf(i), sec: 0, log: [], v: 0, warp: 0 }); st.delta.set(0, 0, 0);
      if (st.to === i) st.to = i >= 5 ? 2 : 5;
      orbitPos(st.phi - 0.01, prev); orbitPos(st.phi, head).sub(prev); if (head.length() < 1e-6) head.set(1, 0, 0); head.normalize(); trailClear(); hideCard(); drawLog(); marks(); infoCards(i, st.to); $('simFrom').value = String(i); bar.set(0); orbitPos(st.phi, pos);
      step(0.001); if (cam === 'planet') cam = 'ship'; setCam(cam); tw = null; V.th = autoTh(); V.ph = autoPh(); V.dist = V.distT; goalAt(V.target); sync(); f.classList.remove('on');
    }, REDUCED ? 0 : 260);
  }
  btn.onclick = start; $('simResetBtn').onclick = () => place(home); $('simFrom').onchange = e => place(+e.target.value);
  $('simTempo').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.film = b.dataset.k; $('simTempo').querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b));
    if (st.film === 'real' && st.mode === 'fly') { const p = PL.filter(q => st.dir * (q.km - st.km) > 0).sort((a, c) => st.dir * (a.km - c.km))[0]; if (p) say('Czas rzeczywisty', 'Sekunda na ekranie to sekunda lotu. Do orbity ' + FORMS[p.n] + ' zostało ' + fmtTime(Math.abs(p.km - st.km) / speed() * 3600) + '.', 7000); } });
  const newSpeed = () => { own.hidden = drive.value !== 'own'; if (drive.value === 'own' && parseFloat(num.value) * UNITS[unit.value] > LIGHT * 1.0001) { num.value = unit.value === 'pct_c' ? 100 : Math.floor(LIGHT / UNITS[unit.value]); say('Szybciej się nie da', 'Nic nie leci szybciej niż światło w próżni: 299 792 km/s.', 5000); } infoCards(st.from === -2 ? home : st.mode === 'fly' ? st.from : st.body, st.to); hudAt = hudSlow = 0; V.resize(); };
  drive.onchange = newSpeed; num.onchange = newSpeed; unit.onchange = newSpeed;
  $('simPlanetBtns').onclick = e => { const b = e.target.closest('button'); if (b) choose(+b.dataset.i); };

  $('simFrom').value = '2'; marks(); infoCards(2, st.to); sync(); orbitPos(0, pos);
  Object.assign(V, { st, choose, launch: start, setCam, place, list }); return V.start();
}

$('simPlanetBtns').innerHTML = PL.map((p, i) => '<button type="button" data-i="' + i + '">' + ball(p.f) + '<span>' + p.n + '</span></button>').join('');
infoCards(2, 5);
lazy('c3Sim', 'c3SimMsg', buildSim);
})();
