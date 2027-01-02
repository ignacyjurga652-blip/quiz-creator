/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — „Twoja kosmiczna podróż”: ile przeleciałeś od otwarcia strony
   Prędkości składane są jak strzałki (wektory), z prawdziwymi kierunkami na dziś:
   · Ziemia dookoła Słońca: z położenia planety (planetPos), więc zmienia się w ciągu roku
   · Słońce względem centrum Galaktyki i tła kosmicznego: Planck 2018, tabela 3 (A&A 641, A1)
   · obrót Ziemi: na szerokości geograficznej odwiedzającego
   Scena 3D pokazuje ten sam ruch: kierunki i położenia planet są prawdziwe, odległości i tempo skrócone.
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const C3 = window.__chronos3D, K = C3 && C3.kit, $ = id => document.getElementById(id), box = $('kpView'); if (!box) return;
const RAD = Math.PI / 180, AU = 149597870.7, clamp = (x, a, b) => x < a ? a : x > b ? b : x, EPS = 23.4393 * RAD, OPEN = Date.now(), P0 = performance.now();
const nf = [0, 1, 2].map(d => new Intl.NumberFormat('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' })), num = (x, d) => nf[d || 0].format(x), txt = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };

// ── Prędkości w układzie ekliptyki (x: punkt równonocy, z: biegun ekliptyki), km/s ──
const sph = (l, b) => [Math.cos(b * RAD) * Math.cos(l * RAD), Math.cos(b * RAD) * Math.sin(l * RAD), Math.sin(b * RAD)], add = (a, b) => a.map((x, i) => x + b[i]), mul = (a, k) => a.map(x => x * k), len = a => Math.hypot(...a), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const gx = sph(266.405, -28.936), gz = sph(192.859, 27.128), gy = cross(gz, gx), eq2ec = v => [v[0], v[1] * Math.cos(EPS) + v[2] * Math.sin(EPS), -v[1] * Math.sin(EPS) + v[2] * Math.cos(EPS)], gal = (l, b, k) => { const g = mul(sph(l, b), k); return eq2ec([0, 1, 2].map(i => gx[i] * g[0] + gy[i] * g[1] + gz[i] * g[2])); };
const SUN = { slonce: [0, 0, 0], galaktyka: add(gal(90, 0, 239), gal(48, 23, 17.9)), kosmos: gal(264.021, 48.253, 369.82) };
const earthV = ms => { const h = 36e5, a = C3.planetPos('Ziemia', ms - h), b = C3.planetPos('Ziemia', ms + h); return [b.x - a.x, b.y - a.y, b.z - a.z].map(x => x * AU / 7200); };
const where = () => { try { if (typeof sunLat !== 'undefined' && sunLat != null) return [sunLat, sunLon]; } catch (e) {} return null; };
const spinV = ms => { const w = where() || [0, 0], g = (280.46062 + 360.98564737 * (ms / 864e5 + 2440587.5 - 2451545) + w[1]) * RAD, k = 0.46510 * Math.cos(w[0] * RAD); return eq2ec([-Math.sin(g) * k, Math.cos(g) * k, 0]); };
const V = { ziemia: 29.78, obrot: 0.4651, galaktyka: len(SUN.galaktyka), iss: 7.66, voyager: 16.9, swiatlo: 299792.458 }, ME = { slonce: 29.8, galaktyka: 250, kosmos: 370 };
function speeds() { const ms = Date.now(), e = C3 ? earthV(ms) : [0, 29.78, 0], s = spinV(ms), loc = where(); V.ziemia = len(e); V.obrot = len(s); Object.keys(ME).forEach(k => { ME[k] = len(add(add(SUN[k], e), s)); });
  try { const p = window.__issAt && window.__issAt(ms); if (p && p.vel > 20000) V.iss = p.vel / 3600; } catch (x) {}
  txt('kpS_ziemia', num(V.ziemia, 2) + ' km/s' + (V.ziemia > 30.2 ? ', prawie najszybciej w roku' : V.ziemia < 29.36 ? ', prawie najwolniej w roku' : '')); txt('kpS_obrot', num(V.obrot * 3600) + ' km/h ' + (loc ? 'tam, gdzie jesteś' : 'na równiku')); txt('kpS_galaktyka', num(V.galaktyka) + ' km/s'); txt('kpS_iss', num(V.iss, 2) + ' km/s'); txt('kpS_voyager', num(V.voyager, 1) + ' km/s względem Słońca'); txt('kpS_swiatlo', num(V.swiatlo) + ' km/s'); speedLine(); }

// ── Przystanki ──────────────────────────────────────────────
const STOP = [[100, 'granica kosmosu, 100 km'], [649, 'cała Polska z północy na południe'], [3474.8, 'średnica Księżyca'], [12756, 'średnica Ziemi'], [40075, 'dookoła Ziemi'], [142984, 'średnica Jowisza'], [384400, 'Księżyc'], [1392700, 'średnica Słońca'], [4375000, 'dookoła Słońca'], [16e6, 'tyle przeleciał Apollo 11 ×10'], [41.4e6, 'Wenus, gdy jest najbliżej'], [55.7e6, 'Mars, gdy jest najbliżej'], [AU, 'Słońce'], [628.7e6, 'Jowisz, gdy jest najbliżej'], [1.277e9, 'Saturn, gdy jest najbliżej'], [4.5e9, 'Neptun'], [25.9e9, 'Voyager 1']].filter(s => !/Apollo/.test(s[1]));
const like = km => km >= AU ? num(km / AU, km / AU < 100 ? 1 : 0) + ' × droga do Słońca' : km >= 384400 ? num(km / 384400, km < 384400e2 ? 1 : 0) + ' × droga do Księżyca' : km >= 40075 ? num(km / 40075, 1) + ' × dookoła Ziemi' : km >= 649 ? num(km / 649, 1) + ' × długość Polski' : num(km / 6.49, km < 65 ? 1 : 0) + '% długości Polski';
const span = s => { const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, q = Math.floor(s) % 60, p = x => String(x).padStart(2, '0'); return d ? d + (d === 1 ? ' dzień ' : ' dni ') + h + ' godz.' : h ? h + ' godz. ' + p(m) + ' min' : m ? m + ' min ' + p(q) + ' s' : q + ' s'; };
let ref = 'galaktyka'; const REF = { slonce: 'względem Słońca', galaktyka: 'względem centrum Galaktyki', kosmos: 'względem całego Wszechświata' };
const WHY = { slonce: 'Tak widać nas ze Słońca: Ziemia krąży dookoła niego i co rok wraca w to samo miejsce.', galaktyka: 'Słońce też leci, a planety razem z nim. Dlatego ich droga przez Galaktykę to spirala.', kosmos: 'Punktem odniesienia jest poświata po Wielkim Wybuchu, czyli najstarsze światło, jakie widać.' };
function speedLine() { txt('kpSpeed', num(ME[ref], 1) + ' km/s'); txt('kpSpeedH', num(ME[ref] * 3600) + ' km/h ' + REF[ref]); txt('kpWhy', WHY[ref]); }
// cyfry w równych komórkach, żeby liczba nie drgała
const host = $('kpNum'), cells = []; function big(s) { while (cells.length < s.length) { const i = document.createElement('i'); i.appendChild(document.createTextNode('')); host.appendChild(i); cells.push(i); } for (let i = 0; i < cells.length; i++) { const c = s[i] || '', e = cells[i]; if (e.firstChild.nodeValue !== c) { e.firstChild.nodeValue = c; const k = !c ? 'x' : c === ',' ? 'p' : /\d/.test(c) ? '' : 's'; if (e.className !== k) e.className = k; } } }

let seen = true, raf = 0, slowAt = -1e9, tileAt = 0, spAt = -1e9;
function tick(ts) {
  raf = 0; if (document.hidden || !seen || !box.offsetParent) return; raf = requestAnimationFrame(tick);
  if (ts - spAt > 20000) { spAt = ts; speeds(); } const s = (performance.now() - P0) / 1000, km = ME[ref] * s; big(num(km, km < 1e7 ? 1 : 0));
  if (ts - tileAt > 66) { tileAt = ts; ['ziemia', 'obrot', 'galaktyka', 'iss', 'voyager', 'swiatlo'].forEach(k => { const d = V[k] * s; txt('kpV_' + k, num(d, d < 1e5 ? 1 : 0)); }); }
  if (ts - slowAt > 200) { slowAt = ts; txt('kpUp', [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':'));
    const i = STOP.findIndex(x => x[0] > km), n = STOP[i], p = i > 0 ? STOP[i - 1] : [0, 'start']; if (n) { txt('kpNext', n[1]); txt('kpLeft', span((n[0] - km) / ME[ref])); txt('kpPrev', i > 0 ? p[1] : 'start'); $('kpFill').style.transform = 'scaleX(' + clamp((km - p[0]) / (n[0] - p[0]), 0, 1).toFixed(4) + ')'; } else { txt('kpNext', 'dalej niż Voyager 1'); txt('kpLeft', ''); }
    ['ziemia', 'obrot', 'galaktyka', 'iss', 'voyager', 'swiatlo'].forEach(k => txt('kpE_' + k, like(V[k] * s)));
    const y = new Date(), y0 = new Date(y.getFullYear(), 0, 1); txt('kpYear', 'W ' + y.getFullYear() + ' roku masz już za sobą ' + big2(ME[ref] * (y - y0) / 1000)); }
}
const big2 = km => km >= 1e9 ? num(km / 1e9, 2) + '\u00a0mld\u00a0km' : km >= 1e6 ? num(km / 1e6, 1) + '\u00a0mln\u00a0km' : num(km) + ' km', kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
if ('IntersectionObserver' in window) new IntersectionObserver(e => { seen = e.some(x => x.isIntersecting); if (seen) kick(); }, { rootMargin: '120px' }).observe($('kpWrap')); document.addEventListener('visibilitychange', kick); setInterval(kick, 1000);
let onRef = () => {}; document.querySelectorAll('#kpRef button').forEach(b => { b.onclick = () => { ref = b.dataset.r; document.querySelectorAll('#kpRef button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); speedLine(); slowAt = -1e9; onRef(); kick(); }; });
speeds(); kick();

// ── Scena 3D ────────────────────────────────────────────────
if (!K) return;
K.lazy('kpView', 'kpMsg', () => {
  const T = window.THREE, { View, sunBody, planetBody, glowTexture, mix, smooth, REDUCED } = K, lo = Math.min(innerWidth, innerHeight) < 620, V3 = (x, y, z) => new T.Vector3(x, y, z), DAY = 5.2;       // tyle dni mija w scenie w jedną sekundę
  const W = new View(box, $('kpCanvas'), $('kpLabels'), { fov: 38, th: .30, ph: .26, phMin: -1.2, phMax: 1.3, far: 900, minDist: () => 9, maxDist: () => 60, idleFps: () => 60, onResize: shift, update, onDrag: () => { const h = $('kpHint'); if (h) h.style.opacity = 0; } });
  const S = W.scene, G = new T.Group(); S.add(G); const light = new T.PointLight('#fff1dc', 3.1, 0, 0), amb = new T.AmbientLight('#9fb4e6', .35), fill = new T.DirectionalLight('#bcd0ff', .95); S.add(light, amb, fill, fill.target); W.dist = W.distT = W.W < 700 ? 31 : 23.5;
  function shift() { const c = W && W.cam; if (!c) return; const w = W.W, h = W.H, d = w < 700 ? [w * .015, -h * .11] : [-w * .15, h * .02]; c.setViewOffset(w, h, d[0], d[1], w, h); }
  // tło: prawdziwa Droga Mleczna, obrócona razem z kierunkiem lotu
  const sky = new T.Mesh(new T.SphereGeometry(600, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { m: { value: null }, k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D m;uniform float k;varying vec2 u;void main(){vec3 c=texture2D(m,u).rgb;c=c*c*(.35+.65*c);gl_FragColor=vec4(c*vec3(.72,.86,1.25)*k+vec3(.0012,.0018,.0050),1.);}' })); S.add(sky); K.loadTex(W, '../podroz/niebo-2k.webp', t => { sky.material.uniforms.m.value = t; sky.material.uniforms.k.value = .26; W.wake(1); }); { const f = V3(-.02, -.10, -1).normalize(), u = V3(.62, .78, 0), z = V3(0, 0, 0).crossVectors(f, u).normalize(); u.crossVectors(z, f).normalize(); sky.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(f, u, z)); }
  const sun = sunBody(W, .95);
  const ORB = [['Merkury', 1.85, .16, 87.97, '#d8c4ae'], ['Wenus', 2.75, .28, 224.7, '#ffcf7a'], ['Ziemia', 3.95, .42, 365.26, '#4fa2ff'], ['Mars', 5.3, .25, 686.98, '#ff7648'], ['Jowisz', 7.3, .70, 4332.6, '#e8b98a']];
  const now = Date.now(), vis = { v: V3(0, 0, 0), k: 0 }, goal = { v: V3(0, 0, 0) };
  const ribbonV = `attribute vec2 s;uniform float R;uniform float w;uniform float a0;uniform float T;uniform vec3 D;uniform vec2 r;uniform float px;varying vec2 q;
    vec3 at(float u){float d=u*T,a=a0-w*d;return vec3(cos(a)*R,0.,-sin(a)*R)-D*d;}
    void main(){q=s;vec4 a=projectionMatrix*modelViewMatrix*vec4(at(s.x),1.),b=projectionMatrix*modelViewMatrix*vec4(at(s.x+.004),1.);vec2 e=(b.xy/b.w-a.xy/a.w)*r;e=normalize(e+1e-6);a.xy+=vec2(-e.y,e.x)*s.y*px*(1.-.55*s.x)/r*a.w;gl_Position=a;}`;
  const LEN = 860, N = lo ? 380 : 700, sg = new T.BufferGeometry(), sa = new Float32Array((N + 1) * 4), si = []; for (let i = 0; i <= N; i++) { sa.set([i / N, -1, i / N, 1], i * 4); if (i < N) si.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } sg.setAttribute('s', new T.BufferAttribute(sa, 2)); sg.setAttribute('position', new T.BufferAttribute(new Float32Array((N + 1) * 6), 3)); sg.setIndex(si);
  const ribs = [], ribbon = (R, per, col, len, px, k) => { const m = new T.Mesh(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { R: { value: R }, w: { value: per ? 2 * Math.PI / per : 0 }, a0: { value: 0 }, T: { value: len }, D: { value: vis.v }, r: { value: new T.Vector2(1, 1) }, px: { value: px }, c: { value: new T.Color(col) }, k: { value: k } }, vertexShader: ribbonV,
    fragmentShader: 'uniform vec3 c;uniform float k;varying vec2 q;void main(){float e=exp(-q.y*q.y*5.5)*1.25+.16*(1.-abs(q.y));gl_FragColor=vec4(mix(c,vec3(1.),.35*exp(-q.x*14.)*exp(-q.y*q.y*9.))*e*k*pow(1.-q.x,1.35),1.);}' })); m.frustumCulled = false; G.add(m); ribs.push(m.material.uniforms); return m.material.uniforms; };
  ribbon(0, 0, '#ffae42', LEN, 15, .42); ribbon(0, 0, '#ffe2a6', LEN, 4.5, 1.0);
  const pl = ORB.map((o, i) => { const P = planetBody(W, o[0], o[2], o[4]), p = C3.planetPos(o[0], now); G.add(P.root); P.a = Math.atan2(p.y, p.x); P.o = o; P.u = ribbon(o[1], o[3], o[4], LEN, o[0] === 'Ziemia' ? 5 : 3, o[0] === 'Ziemia' ? 1.5 : .8); P.u2 = ribbon(o[1], o[3], o[4], LEN, o[0] === 'Ziemia' ? 17 : 10, o[0] === 'Ziemia' ? .30 : .13); P.L = W.label(o[0] === 'Ziemia' ? '<b>Ziemia</b>, tu jesteś' : o[0], o[0] === 'Ziemia' ? 'pl me' : 'pl'); P.L.pri = o[0] === 'Ziemia' ? 9 : 5 - i * .1; P.L.dy = -18; return P; });
  const sL = W.label('Słońce', 'pl'); sL.pri = 7; sL.dy = 30;
  // gwiezdny pył mijany po drodze
  const dn = lo ? 500 : 1100, dg = new T.BufferGeometry(), dp = new Float32Array(dn * 3); for (let i = 0; i < dn * 3; i++) dp[i] = (Math.random() - .5) * 90; dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  const du = { o: { value: V3(0, 0, 0) }, p: { value: 1 }, k: { value: 0 } }, dust = new T.Points(dg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: du, vertexShader: 'uniform vec3 o;uniform float p;varying float f;void main(){vec3 q=mod(position+o+45.,90.)-45.;vec4 e=modelViewMatrix*vec4(q,1.);f=smoothstep(45.,24.,length(q))*smoothstep(1.,7.,-e.z);gl_Position=projectionMatrix*e;gl_PointSize=clamp(p*44./-e.z,1.4,6.*p);}', fragmentShader: 'uniform float k;varying float f;void main(){vec2 c=gl_PointCoord-.5;gl_FragColor=vec4(vec3(.72,.84,1.)*exp(-dot(c,c)*18.)*f*k,1.);}' })); dust.frustumCulled = false; S.add(dust);
  // kierunek lotu w układzie sceny: (x, y, z) ekliptyki → (x, z, −y)
  const toS = v => V3(v[0], v[2], -v[1]), SCR = V3(-.74, .55, .34).normalize(), qT = new T.Quaternion(), q0 = new T.Quaternion(), tmp = V3(0, 0, 0), UP = V3(0, 1, 0);
  function aim(hard) { const v = SUN[ref], L = Math.hypot(...v); if (L < 1) { goal.v.set(0, 0, 0); qT.setFromUnitVectors(UP, V3(-.18, .90, .40).normalize()); } else { const d = toS(v).normalize(); goal.v.copy(d).multiplyScalar(ref === 'kosmos' ? .050 : .034); qT.setFromUnitVectors(d, SCR); } if (hard) { vis.v.copy(goal.v); G.quaternion.copy(qT); } W.wake(3); }
  onRef = () => aim(REDUCED); aim(true); shift();
  let t = 0; function update(dt) {
    if (!REDUCED) t += dt * DAY; const e = 1 - Math.exp(-dt * 1.7); vis.v.lerp(goal.v, e); G.quaternion.slerp(qT, e); const pr = W.renderer.getPixelRatio(), fl = smooth(.002, .03, vis.v.length()); du.p.value = pr;
    pl.forEach(P => { const a = P.a + t * 2 * Math.PI / P.o[3]; P.u.a0.value = P.u2.a0.value = a; P.u.T.value = P.u2.T.value = mix(Math.min(LEN, P.o[3] * .97), LEN, fl); P.root.position.set(Math.cos(a) * P.o[1], 0, -Math.sin(a) * P.o[1]); P.mesh.rotation.y += dt * .5; P.root.getWorldPosition(P.L.pos); P.L.show = W.W > 700 || ['Ziemia', 'Jowisz', 'Mars', 'Wenus'].includes(P.o[0]); P.L.dy = -(W.pxPerUnit ? W.pxPerUnit(P.L.pos) * P.o[2] : 10) - 14; });
    ribs.forEach(u => u.r.value.set(W.W, W.H)); tmp.copy(vis.v).applyQuaternion(G.quaternion); if (!REDUCED) du.o.value.addScaledVector(tmp, -dt * DAY * 5); ['x', 'y', 'z'].forEach(k => { du.o.value[k] %= 90; }); fill.position.copy(W.cam.position); du.k.value = clamp(tmp.length() / .034, 0, 1) * 1.5; sun.mat.uniforms.t.value += dt; sL.pos.set(0, 0, 0); sL.dy = (W.pxPerUnit ? W.pxPerUnit(sL.pos) * .95 : 30) + 14; { W.project(sL.pos, sp); const r = W.pxPerUnit(sL.pos) * .82; disc[0] = sp.x - r; disc[1] = sp.y - r; disc[2] = sp.x + r; disc[3] = sp.y + r; } if (!REDUCED) W.wake(.2);
  }
  const disc = [0, 0, 0, 0, sL], sp = { x: 0, y: 0, z: 0 }; function solids() { const b = box.getBoundingClientRect(); W.solid = [...box.querySelectorAll('.kp-top,.kp-stop,.kp-refs')].map(e => { const r = e.getBoundingClientRect(); return [r.left - b.left, r.top - b.top, r.right - b.left, r.bottom - b.top]; }); W.solid.push(disc); } setInterval(() => { if (seen) solids(); }, 1500); setTimeout(solids, 50);
  W.dbg = { G, vis, pl }; return W.start();
});
window.__kosmos = { V, ME, SUN, speeds, like, span, STOP, earthV };
})();
