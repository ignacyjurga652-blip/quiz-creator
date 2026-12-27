/* ═══════════════════════════════════════════════════════════
   CHRONOS — PODRÓŻ: od środka Ziemi po krańce Wszechświata
   Scroll prowadzi kamerę. Ten plik: przewijanie, dwa bufory obrazu z przenikaniem,
   poświata (bloom), licznik odległości, napisy, dźwięk. Sceny: js/podroz-sceny.js
   Wszystko wczytuje się dopiero po kliknięciu „Zacznij podróż".
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const $ = id => document.getElementById(id), clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LY = 9460730472580.8, AU = 149597870.7;                    // km

// ── Rozdziały: [scena, długość w ekranach, nazwa] ─────────────
const CH = [
  ['wnetrze', 1.7, 'Jądro wewnętrzne'], ['wnetrze', 1.6, 'Jądro zewnętrzne'], ['wnetrze', 1.9, 'Płaszcz'], ['skorupa', 3.6, 'Skorupa'],
  ['miasto', 2.4, 'Miasto'], ['ziemia', 2.6, 'Orbita'], ['ziemia', 2.2, 'Księżyc'], ['mars', 1.8, 'Mars'], ['jowisz', 1.9, 'Jowisz'], ['saturn', 2.3, 'Saturn'],
  ['uklad', 2.4, 'Voyager 1'], ['gwiazdy', 2.6, 'Gwiazdy'], ['galaktyka', 2.4, 'Droga Mleczna'], ['galaktyka', 1.9, 'Andromeda'], ['siec', 2.4, 'Kosmiczna sieć'], ['siec', 2.0, 'Wszechświat']
];
let acc = 0; const CHAP = CH.map(c => { const o = { sc: c[0], a: acc, b: acc + c[1], name: c[2] }; acc += c[1]; return o; }), TOTAL = acc;
const SCN = []; CHAP.forEach(c => { const l = SCN[SCN.length - 1]; if (l && l.id === c.sc) l.b = c.b; else SCN.push({ id: c.sc, a: c.a, b: c.b }); });
const at = (i, t) => mix(CHAP[i].a, CHAP[i].b, t);               // miejsce w rozdziale i → pozycja na osi

// ── Licznik: [pozycja, km]; ujemne = pod ziemią ───────────────
const KM = [
  [0, -6200], [at(0, 1), -5150], [at(1, 1), -2890], [at(2, .5), -1250], [at(2, .97), -60], [at(3, .04), -35], [at(3, .285), -12.262], [at(3, .40), -3.9], [at(3, .55), -2.21], [at(3, .82), -0.02], [at(3, .985), 0],
  [at(4, .10), 0.002], [at(4, .55), 0.31], [at(4, .92), 12], [at(5, .06), 400], [at(5, .5), 430], [at(5, .85), 12000], [at(6, .1), 60000], [at(6, .55), 384400], [at(6, .95), 1500000],
  [at(7, .08), 224000000], [at(7, .9), 226000000], [at(8, .1), 715000000], [at(8, .92), 718000000], [at(9, .08), 1425000000], [at(9, .94), 1433000000],
  [at(10, .1), 6e9], [at(10, .50), 25.9e9], [at(10, .84), 27e9], [at(10, .99), 0.4 * LY], [at(11, .14), 4.24 * LY], [at(11, .5), 60 * LY], [at(11, .95), 1500 * LY],
  [at(12, .3), 9000 * LY], [at(12, .85), 130000 * LY], [at(13, .55), 2.5e6 * LY], [at(13, 1), 8e6 * LY], [at(14, .4), 2.6e8 * LY], [at(14, 1), 1.1e10 * LY], [at(15, .55), 4.65e10 * LY], [TOTAL, 4.65e10 * LY]
];
function kmAt(u) {
  let i = 1; while (i < KM.length - 1 && u > KM[i][0]) i++;
  const p = KM[i - 1], q = KM[i], t = clamp((u - p[0]) / (q[0] - p[0]), 0, 1);
  if (p[1] > 0 && q[1] > 0) return Math.exp(mix(Math.log(p[1]), Math.log(q[1]), t));
  if (p[1] < 0 && q[1] < 0 && p[1] > -100 && p[1] / q[1] > 2) return -Math.exp(mix(Math.log(-p[1]), Math.log(-q[1]), t));
  return mix(p[1], q[1], t);
}
const num = (x, d) => x.toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d }), sig = x => num(x, x < 10 ? 2 : x < 100 ? 1 : 0);
const odm = (n, a, b, c) => n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
function dist(km) {                                              // → [liczba, jednostka]
  const k = Math.abs(km), ly = k / LY;
  if (k < 1) return [num(Math.round(k * 1000), 0), 'm']; if (k < 100) return [num(k, k < 20 ? 1 : 0), 'km']; if (k < 1e6) return [num(Math.round(k / (k > 1e4 ? 100 : 1)) * (k > 1e4 ? 100 : 1), 0), 'km'];
  if (k < 1e9) return [sig(k / 1e6), 'mln km']; if (ly < 0.1) return [sig(k / 1e9), k < 1e12 ? 'mld km' : 'mld km'];
  if (ly < 1e6) { const n = ly < 100 ? sig(ly) : num(Math.round(ly / (ly > 1e4 ? 100 : 1)) * (ly > 1e4 ? 100 : 1), 0); return [n, ly < 100 ? 'roku świetlnego' : 'lat świetlnych']; }
  return ly < 1e9 ? [sig(ly / 1e6), 'mln lat świetlnych'] : [sig(ly / 1e9), 'mld lat świetlnych'];
}
function light(km) {
  const s = Math.abs(km) / 299792.458, y = Math.abs(km) / LY;
  if (s < 0.01) return ''; const f = s < 1 ? num(s, 2) + ' s' : s < 60 ? num(s, 1) + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : s < 86400 * 2 ? num(s / 3600, 1) + ' h' : y < 1 ? (n => n + ' ' + odm(n, 'dzień', 'dni', 'dni'))(Math.round(s / 86400)) : null;
  return f ? 'Światło leci tu z Ziemi ' + f : y < 2e4 ? 'Światło leci tu z Ziemi ' + dist(km)[0] + ' ' + (y < 100 ? 'roku' : 'lat') : '';
}

// ── Napisy: rozdział, od, do, miejsce (l/r/c), nagłówek, zdanie, karta ze szkła ─
const CAP = [
  [0, -.2, .50, 'c big', 'Środek Ziemi', 'Zaczynasz ponad 6000 km pod powierzchnią.'],
  [0, .52, 1.02, 'l', 'Jądro wewnętrzne', '', 'Kula z żelaza i niklu, gorąca na ok. 5200°C. Nie topi się, bo ściska ją ciśnienie ponad 3 mln razy większe niż na powierzchni.'],
  [1, .12, .92, 'r', 'Ocean metalu', '', 'Jądro zewnętrzne jest płynne. Ruch żelaza wytwarza tu pole magnetyczne, które osłania nas przed wiatrem słonecznym.'],
  [2, .10, .86, 'l', 'Płaszcz', '', 'To aż 84% objętości Ziemi. Skała jest twarda, a mimo to przez miliony lat płynie i przesuwa kontynenty.'],
  [3, .03, .22, 'r', 'Skorupa', '', 'Pod kontynentami ma średnio ok. 35 km. W skali jabłka byłaby cieńsza niż jego skórka.'],
  [3, .925, 1.05, 'c big', 'Powierzchnia', ''],
  [4, .16, .52, 'l', 'Miasto', '', 'Najwyższy budynek Unii Europejskiej, Varso Tower w Warszawie, ma 310 m. To dopiero początek drogi w górę.'],
  [4, .60, .90, 'r', 'Atmosfera', '', 'Samoloty latają na ok. 11 km. Umowna granica kosmosu to 100 km, czyli godzina jazdy samochodem.'],
  [5, .16, .46, 'l', 'Orbita', '', 'Stacja kosmiczna krąży ok. 400 km nad nami i okrąża Ziemię w półtorej godziny. Pod spodem świeci nocna Europa.'],
  [5, .62, .95, 'r', 'Dom', 'Każdy człowiek, o którym słyszałeś, żył właśnie tutaj.'],
  [6, .22, .80, 'l', 'Księżyc', '', 'Dalej ludzie jeszcze nie dotarli. W kwietniu 2026 załoga Artemis II oddaliła się od Ziemi na rekordowe 406 771 km.'],
  [7, .16, .84, 'r', 'Mars', '', 'Zimna pustynia z rdzawego pyłu. Łaziki czekają tu na polecenia z Ziemi od 3 do 22 minut, bo tyle leci do nich sygnał.'],
  [8, .16, .84, 'l', 'Jowisz', '', 'Zmieściłoby się w nim ponad 1300 Ziem. Wielka Czerwona Plama to burza szersza niż cała nasza planeta.'],
  [9, .12, .44, 'r', 'Saturn', 'Za chwilę przelecisz przez jego pierścienie.'],
  [9, .56, .92, 'l', 'Miliardy brył lodu', '', 'Pierścienie to kawałki lodu: od ziarenek po bryły wielkie jak dom. Są szerokie na setki tysięcy km, a grube zwykle na kilkadziesiąt metrów.'],
  [10, .10, .42, 'l', 'Blada błękitna kropka', 'Tak widać stąd Ziemię.'],
  [10, .50, .88, 'r', 'Voyager 1', '', 'Najdalszy przedmiot zbudowany przez człowieka. 18 listopada 2026 minął jeden dzień świetlny od Ziemi: 25,9 mld km.'],
  [11, .08, .38, 'l', 'Najbliższa gwiazda', '', 'Proxima Centauri jest 4,2 roku świetlnego stąd. Voyager 1 leciałby tam ok. 75 tysięcy lat.'],
  [11, .52, .92, 'r', 'Gwiazdozbiory znikają', '', 'To prawdziwe położenia 15 tysięcy gwiazd. Orion rozpada się, bo jego gwiazdy leżą w zupełnie różnych odległościach.'],
  [12, .30, .92, 'l', 'Droga Mleczna', '', 'Ma od 100 do 400 miliardów gwiazd. Słońce okrąża jej środek raz na ok. 230 milionów lat.'],
  [13, .34, .90, 'r', 'Andromeda', '', 'Światło, które dziś od niej widzimy, wyruszyło 2,5 miliona lat temu, zanim na Ziemi pojawił się nasz gatunek.'],
  [14, .10, .42, 'l', 'Galaktyka za galaktyką', 'Każda z tych plamek to miliardy gwiazd.'],
  [14, .50, .95, 'r', 'Kosmiczna sieć', '', 'Galaktyki układają się w nici, a między nimi ciągną się pustki szerokie na setki milionów lat świetlnych.'],
  [15, .16, .58, 'l', 'Obserwowalny Wszechświat', '', 'Ma ok. 93 miliardy lat świetlnych średnicy. Dalej nie widzimy, bo światło stamtąd jeszcze do nas nie dotarło.'],
  [15, .72, 9, 'c big end', 'A wszystko zaczęło się w środku tej jednej kropki', '']
];

const SHIFT = { wnetrze: .10, ziemia: .13, mars: .10, jowisz: .13, saturn: .12, gwiazdy: .13, galaktyka: .15, siec: .14 };

// ── Shadery końcowe ──────────────────────────────────────────
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DOWN = 'uniform sampler2D s;uniform vec2 p;uniform float th;varying vec2 v;void main(){vec3 a=texture2D(s,v).rgb*4.;a+=texture2D(s,v+p*vec2(-1.,-1.)).rgb;a+=texture2D(s,v+p*vec2(1.,-1.)).rgb;a+=texture2D(s,v+p*vec2(-1.,1.)).rgb;a+=texture2D(s,v+p*vec2(1.,1.)).rgb;a/=8.;if(th>0.){a=min(a,vec3(30.));float l=max(a.r,max(a.g,a.b));a*=smoothstep(th*.5,th*1.6,l);}gl_FragColor=vec4(a,1.);}';
const UP = 'uniform sampler2D s;uniform sampler2D b;uniform vec2 p;uniform float k;varying vec2 v;void main(){vec3 a=texture2D(s,v+p*vec2(-1.,0.)).rgb*2.+texture2D(s,v+p*vec2(1.,0.)).rgb*2.+texture2D(s,v+p*vec2(0.,-1.)).rgb*2.+texture2D(s,v+p*vec2(0.,1.)).rgb*2.+texture2D(s,v+p*vec2(-1.,-1.)).rgb+texture2D(s,v+p*vec2(1.,-1.)).rgb+texture2D(s,v+p*vec2(-1.,1.)).rgb+texture2D(s,v+p*vec2(1.,1.)).rgb;gl_FragColor=vec4(texture2D(b,v).rgb+a/12.*k,1.);}';
const FIN = `uniform sampler2D A;uniform sampler2D B;uniform sampler2D bl;uniform float m;uniform float ea;uniform float eb;uniform float bk;uniform float w;uniform float t;uniform float vg;uniform float za;uniform float zb;varying vec2 v;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 smp(sampler2D s,vec2 u,float z){vec2 c=(u-.5)*z;return texture2D(s,c+.5).rgb;}
vec3 warp(sampler2D s,float z){if(w<.002)return smp(s,v,z);vec3 a=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);for(int i=0;i<7;i++){a+=smp(s,v,z*(1.-w*(float(i)+j)/7.));}return a/7.;}
void main(){vec2 c=v-.5;vec3 a=vec3(0.);
 if(m<.999)a+=warp(A,za)*ea*(1.-m);if(m>.001)a+=warp(B,zb)*eb*m;
 a+=texture2D(bl,v).rgb*bk;float r=dot(c,c);a*=1.-vg*smoothstep(.10,.62,r);
 a=aces(a*.82);a=mix(a*12.92,1.055*pow(max(a,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,a));
 float n=fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;a+=n*.016;gl_FragColor=vec4(a,1.);}`;

let P = null;                                                     // aktywna podróż
class Podroz {
  constructor(box) {
    this.box = box; this.u = this.ut = 0; this.sc = {}; this.vel = 0; this.q = 1; this.slow = 0; this.auto = false; this.tween = null; this.dead = false; this.last = 0; this.time = 0;
    const T = this.T = window.THREE, R = this.R = new T.WebGLRenderer({ canvas: $('pdCanvas'), antialias: false, powerPreference: 'high-performance', stencil: false });
    R.toneMapping = T.NoToneMapping; R.autoClear = false; R.info.autoReset = true;
    this.lo = Math.min(innerWidth, innerHeight) < 620 || /Android|iPhone|iPad/i.test(navigator.userAgent);
    this.hi = !this.lo && R.capabilities.maxTextureSize >= 8192 && (navigator.deviceMemory || 8) >= 8;
    this.fs = new T.Scene(); this.fc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.fs.add(this.quad);
    const M = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false }), V2 = () => ({ value: new T.Vector2() });
    this.mD = M(DOWN, { s: { value: null }, p: V2(), th: { value: 0 } }); this.mU = M(UP, { s: { value: null }, b: { value: null }, p: V2(), k: { value: 1 } });
    const n = v => ({ value: v }); this.mF = M(FIN, { A: n(null), B: n(null), bl: n(null), m: n(0), ea: n(1), eb: n(1), bk: n(1), w: n(0), t: n(0), vg: n(.6), za: n(1), zb: n(1) });
    this.G = { T, R, lo: this.lo, hi: this.hi, tex: (f, cb, o) => this.tex(f, cb, o), bin: f => { this.wait = (this.wait || 0) + 1; return fetch(this.base + f).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }).finally(() => { this.wait--; }); }, at, clamp, mix, smooth, REDUCED, ly: u => kmAt(u) / LY, au: u => kmAt(u) / AU };
    this.base = (document.querySelector('script[src*="js/podroz.js"]').src || '').replace(/js\/podroz\.js.*$/, '') + 'img/podroz/';
    this.cache = {}; this.resize(); this.ro = new ResizeObserver(() => { this.resize(); this.paint(); }); this.ro.observe(box);
    $('pdCanvas').addEventListener('webglcontextlost', e => { e.preventDefault(); if (!this.dead) this.fail(); });
  }
  tex(f, cb, o) {
    if (this.lo) f = f === 'skala.webp' ? 'skala-1k.webp' : f.replace(/^(chmury|ksiezyc|mars|jowisz|saturn|niebo)-4k/, '$1-2k');      // telefon: mniejsze tekstury
    o = o || {}; const T = this.T, got = t => { cb && cb(t); this.dirty = true; };
    if (this.cache[f]) { this.cache[f].then(got); return this.cache[f]; }
    this.wait = (this.wait || 0) + 1;
    return this.cache[f] = new Promise(res => new T.TextureLoader().load(this.base + f, t => {
      if (!o.linear) t.colorSpace = T.SRGBColorSpace; t.anisotropy = this.lo ? 4 : 8; if (o.rep) t.wrapS = t.wrapT = T.RepeatWrapping; if (o.repX) t.wrapS = T.RepeatWrapping;
      this.wait--; if (!this.dead) { got(t); } res(t);
    }, undefined, () => { this.wait--; console.warn('[PODRÓŻ] brak', f); }));
  }
  resize() {
    const W = this.W = this.box.clientWidth || innerWidth, H = this.H = this.box.clientHeight || innerHeight, T = this.T;
    let pr = Math.min(devicePixelRatio || 1, this.lo ? 1.75 : 2) * this.q; const cap = this.lo ? 2.6e6 : 3840 * 2160; if (W * H * pr * pr > cap) pr = Math.sqrt(cap / (W * H));
    this.R.setPixelRatio(pr); this.R.setSize(W, H, false); const w = Math.max(2, Math.floor(W * pr)), h = Math.max(2, Math.floor(H * pr)); if (w === this.rw && h === this.rh) return; this.rw = w; this.rh = h;
    [this.A, this.B].concat(this.bd || [], this.bu || []).forEach(x => x && x.dispose());
    const rt = (w, h, o) => new T.WebGLRenderTarget(w, h, Object.assign({ type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }, o));
    this.A = rt(w, h, { depthBuffer: true, samples: this.lo ? 2 : 4 }); this.B = rt(w, h, { depthBuffer: true, samples: this.lo ? 2 : 4 });
    this.bd = []; this.bu = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bd.push(rt(a, b)); this.bu.push(rt(a, b)); }
    Object.values(this.sc).forEach(s => this.fit(s)); this.mob = W < 700; this.box.classList.toggle('mob', this.mob);
  }
  fit(s) { s.cam.aspect = this.W / this.H; if (s.fov) s.cam.fov = this.W < this.H ? Math.min(96, 2 * Math.atan(Math.tan(s.fov * Math.PI / 360) * Math.min(1.75, 1.18 / Math.max(.45, this.W / this.H) * .8)) * 180 / Math.PI) : s.fov; s.cam.updateProjectionMatrix(); s.port = this.W / this.H < 1; }
  get(id) { let s = this.sc[id]; if (!s) { s = this.sc[id] = window.PodrozSceny[id](this.G); s.id = id; s.labels = (s.labels || []).map(l => this.label(l)); this.fit(s); } return s; }
  label(l) { const e = document.createElement('div'); e.className = 'pd-lab ' + (l.cls || ''); e.innerHTML = '<i></i><span><b>' + l.t + '</b>' + (l.s ? '<small>' + l.s + '</small>' : '') + '</span>'; $('pdLabels').appendChild(e); l.el = e; l.on = false; l.v = new this.T.Vector3(); return l; }
  pass(m, to) { this.quad.material = m; this.R.setRenderTarget(to || null); this.R.render(this.fs, this.fc); }

  // które sceny są widoczne: w okienku przejścia dwie naraz
  pair(u) {
    let i = SCN.findIndex(s => u < s.b); if (i < 0) i = SCN.length - 1;
    const s = SCN[i], X = .34, n = SCN[i + 1], p = SCN[i - 1];
    if (n && u > s.b - X) return [s, n, .5 * smooth(s.b - X, s.b + X, u) * 2]; if (p && u < s.a + X) return [p, s, smooth(s.a - X, s.a + X, u)];
    return [s, null, 0];
  }
  // obiekt w kadrze ustępuje miejsca napisom: na komputerze w bok, na telefonie w dół
  aside(u) { let x = 0; for (const c of CAP) if (!/c|u/.test(c[3][0])) { const a = at(c[0], c[1]), b = at(c[0], c[2]); x += (c[3][0] === 'l' ? 1 : -1) * smooth(a - .30, a + .30, u) * (1 - smooth(b - .30, b + .30, u)) * (c[6] ? 1 : .8); } return clamp(x, -1, 1); }
  draw(dt) {
    const sd = this.aside(this.u), W0 = this.W, H0 = this.H; this.shift = s => { const k = SHIFT[s.id]; if (!k) return; if (W0 < 700) s.cam.setViewOffset(W0, H0, 0, -Math.abs(sd) * k * .75 * H0, W0, H0); else s.cam.setViewOffset(W0, H0, -sd * k * W0, 0, W0, H0); };
    const u = this.u, [a, b, m] = this.pair(u), R = this.R, F = this.mF.uniforms, run = (d, rt) => { const s = this.get(d.id); s.update(u, dt, this.time, this); this.shift(s); R.setRenderTarget(rt); R.setClearColor(0, 1); R.clear(); R.render(s.scene, s.cam); return s; };
    let sa = null, sb = null; if (m < .999) sa = run(a, this.A); if (b && m > .001) sb = run(b, this.B);
    // poświata
    const src = (sb && m > .5 ? this.B : sa ? this.A : this.B), D = this.mD.uniforms, U = this.mU.uniforms;
    const pre = src.texture; let s = pre, w = this.rw, h = this.rh;
    for (let i = 0; i < 6; i++) { D.s.value = s; D.p.value.set(1 / w, 1 / h); D.th.value = i ? 0 : .85; this.pass(this.mD, this.bd[i]); s = this.bd[i].texture; w = this.bd[i].width; h = this.bd[i].height; }
    let up = this.bd[5]; for (let i = 4; i >= 0; i--) { U.s.value = up.texture; U.b.value = this.bd[i].texture; U.p.value.set(1 / up.width, 1 / up.height); U.k.value = .92; this.pass(this.mU, this.bu[i]); up = this.bu[i]; }
    F.A.value = this.A.texture; F.B.value = this.B.texture; F.bl.value = up.texture; F.m.value = sb ? (sa ? m : 1) : 0; F.ea.value = sa ? sa.exp || 1 : 1; F.eb.value = sb ? sb.exp || 1 : 1;
    const k = sb && m > .5 ? sb : sa || sb, dip = b && m > .001 && m < .999 ? Math.abs(m - .5) * 2 : 1; F.bk.value = (k.bloom === undefined ? .16 : k.bloom) * .30 * (k.exp || 1) * mix(.25, 1, dip);
    // przejście „potęgi dziesiątki": stary obraz kurczy się, a nowy domyka się wokół niego
    F.za.value = b && sa ? 1 + .30 * m : 1; F.zb.value = b ? mix(.78, 1, m) : 1;
    F.w.value = REDUCED ? 0 : clamp(Math.abs(this.vel) * .055 - .03, 0, .16) * (k.warp === undefined ? 1 : k.warp) + (b ? .10 * Math.sin(m * Math.PI) : 0); F.t.value = this.time; F.vg.value = k.vg === undefined ? .62 : k.vg;
    this.pass(this.mF, null); this.place(m > .5 && sb ? sb : sa || sb, b ? Math.abs(m - .5) * 2 : 1);
  }
  // napisy przypięte do miejsc w scenie
  place(s, k) {
    Object.values(this.sc).forEach(q => { if (q !== s) q.labels.forEach(l => { if (l.on) { l.on = false; l.el.style.opacity = 0; } }); });
    s.labels.forEach(l => {
      const o = smooth(l.a, l.a + .12, this.u) * (1 - smooth(l.b - .12, l.b, this.u)) * smooth(.3, 1, k); let ok = o > .01;
      if (ok) { (typeof l.p === 'function' ? l.p(l.v) : l.v.copy(l.p)); l.v.project(s.cam); ok = l.v.z < 1 && Math.abs(l.v.x) < 1.05 && Math.abs(l.v.y) < 1.05; }
      if (!ok) { if (l.on) { l.on = false; l.el.style.opacity = 0; } return; }
      const x = (l.v.x + 1) / 2 * this.W, y = (1 - l.v.y) / 2 * this.H; l.on = true; l.el.classList.toggle('left', l.left !== undefined ? l.left : x > this.W * .62); l.el.style.opacity = o.toFixed(3); l.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
  }
  paint() { if (this.ready && !this.dead) this.draw(0); }

  // ── Pętla i przewijanie ─────────────────────────────────────
  scrollMax() { const s = $('pdScroll'); return Math.max(1, s.scrollHeight - s.clientHeight); }
  setU(u, hard) { u = clamp(u, 0, TOTAL); $('pdScroll').scrollTop = u / TOTAL * this.scrollMax(); this.ut = u; if (hard) this.u = u; }
  go(u, sec, done) { this.tween = { a: this.u, b: u, t: 0, sec: REDUCED ? .01 : sec || clamp(Math.abs(u - this.u) * .55, 1.2, 5), done }; this.setAuto(false); }
  setAuto(on) { this.auto = on; const b = $('pdAuto'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.firstElementChild.textContent = on ? '⏸' : '▶'; }
  frame(ts) {
    if (this.dead) return; this.raf = requestAnimationFrame(t => this.frame(t)); if (document.hidden || !this.ready) { this.last = 0; return; }
    const raw = this.last ? ts - this.last : 16, dt = Math.min(.12, raw / 1000); this.last = ts; this.time += dt; this.adapt(raw);
    const u0 = this.u;
    if (this.tween) {
      const w = this.tween; w.t = Math.min(1, w.t + dt / w.sec); const k = w.t < .5 ? 4 * w.t ** 3 : 1 - Math.pow(-2 * w.t + 2, 3) / 2; this.u = mix(w.a, w.b, k); this.setU(this.u); if (w.t >= 1) { this.tween = null; w.done && w.done(); }
    } else {
      if (this.auto) { const v = .30; this.setU(this.ut + v * dt); if (this.ut >= TOTAL - .001) this.setAuto(false); } else this.ut = $('pdScroll').scrollTop / this.scrollMax() * TOTAL;
      this.u += (this.ut - this.u) * (REDUCED ? 1 : 1 - Math.exp(-dt * 3.4)); if (Math.abs(this.ut - this.u) < 1e-4) this.u = this.ut;
    }
    const v = (this.u - u0) / Math.max(dt, .008); this.vel += (v - this.vel) * (1 - Math.exp(-dt * 6));
    this.draw(dt); this.ui(); this.ahead(ts); if (this.snd) this.snd(this.u, this.vel, dt);
  }
  // następną scenę buduj zawczasu, gdy nic się nie dzieje
  ahead(ts) {
    if (ts < (this.nextBuild || 0)) return; this.nextBuild = ts + 350; const i = SCN.findIndex(s => this.u < s.b), n = [SCN[i + 1], SCN[i + 2]].find(s => s && !this.sc[s.id]) || (this.time > 12 && SCN.find(s => !this.sc[s.id]));
    if (n && Math.abs(this.vel) < 1.6) { const s = this.get(n.id); s.update(n.a, 0, this.time, this); this.R.compile(s.scene, s.cam); }
  }
  adapt(ms) { this.slow = ms > 27 ? this.slow + 1 : Math.max(0, this.slow - .6); if (this.slow > 26 && this.q > .5) { this.q *= .82; this.slow = 0; this.resize(); } }

  // ── Interfejs ───────────────────────────────────────────────
  ui(force) {
    const u = this.u, km = kmAt(u), d = dist(km), set = (e, t) => { if (e.__t !== t) { e.__t = t; e.textContent = t; } };
    set($('pdNum'), d[0]); set($('pdUnit'), d[1]); set($('pdWhere'), km < -.0005 ? 'Pod powierzchnią Ziemi' : km < .5 ? 'Nad ziemią' : 'Odległość od Ziemi'); set($('pdLight'), km > 1000 ? light(km) : '');
    let c = CHAP.findIndex(q => u < q.b); if (c < 0) c = CHAP.length - 1;
    if (c !== this.c || force) { this.c = c; [...$('pdRail').querySelectorAll('button')].forEach((b, i) => { b.classList.toggle('on', i === c); b.setAttribute('aria-current', i === c); }); }
    $('pdBar').style.transform = 'scaleX(' + (u / TOTAL).toFixed(4) + ')';
    this.caps.forEach(q => {
      const w = .16, i = smooth(q.a, q.a + w, u), o = 1 - smooth(q.b - w, q.b, u), k = i * o; if (k < .004) { if (q.on) { q.on = false; q.el.style.visibility = 'hidden'; } return; }
      if (!q.on) { q.on = true; q.el.style.visibility = 'visible'; } q.el.style.setProperty('--o', k.toFixed(3)); q.el.style.transform = REDUCED ? '' : 'translate3d(0,' + ((1 - i) * 46 - (1 - o) * 46).toFixed(1) + 'px,0)';
    });
    $('pdHint').classList.toggle('off', u > .12 || this.auto); $('pdBack').classList.toggle('show', u > at(15, .84) && !this.tween);
  }
  build() {
    const box = $('pdCaps'); box.innerHTML = '';
    this.caps = CAP.map(c => { const e = document.createElement('div'); e.className = 'pd-cap ' + c[3]; e.style.visibility = 'hidden'; e.innerHTML = '<h2>' + c[4] + '</h2>' + (c[5] ? '<p class="pd-sub">' + c[5] + '</p>' : '') + (c[6] ? '<div class="lg pd-card"><span class="lg-fx"></span><p>' + c[6] + '</p></div>' : ''); box.appendChild(e); return { el: e, a: at(c[0], c[1]), b: at(c[0], c[2]), on: false }; });
    $('pdRail').querySelectorAll('button').forEach(b => b.remove()); CHAP.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i><span>' + c.name + '</span>'; b.setAttribute('aria-label', c.name); b.onclick = () => this.go(at(i, i ? .4 : .02)); $('pdRail').appendChild(b); });
    $('pdLen').style.height = (TOTAL + 1) * 100 + '%'; if (window.ChronosGlass) ChronosGlass.scan();
  }
  fail() { this.box.classList.add('err'); $('pdLoadT').textContent = 'Nie udało się uruchomić podróży. Ta przeglądarka może nie obsługiwać grafiki 3D albo ma ją wyłączoną.'; }
  async start() {
    this.build(); $('pdScroll').scrollTop = 0; const s = this.get(SCN[0].id); s.update(0, 0, 0, this); this.R.compile(s.scene, s.cam);
    const s2 = this.get(SCN[1].id); s2.update(SCN[1].a, 0, 0, this); this.R.compile(s2.scene, s2.cam); const t0 = performance.now(); while (this.wait > 0 && performance.now() - t0 < 9000 && !this.dead) await new Promise(r => setTimeout(r, 60));
    if (this.dead) return; this.ready = true; this.ui(true); this.raf = requestAnimationFrame(t => this.frame(t)); this.box.classList.add('go'); $('pdScroll').focus({ preventScroll: true });
  }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); if (this.sndOff) this.sndOff();
    Object.values(this.sc).forEach(s => { s.labels.forEach(l => l.el.remove()); s.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); }); });
    Object.values(this.cache).forEach(p => p.then && p.then(t => t.dispose && t.dispose())); [this.A, this.B].concat(this.bd, this.bu).forEach(x => x.dispose()); this.R.dispose(); this.R.forceContextLoss();
  }
}

// ── Dźwięk: tło liczone na żywo, bez plików ──────────────────
function sound(p) {
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = p.ac = p.ac || new C(); c.resume();
  const out = c.createGain(), f = c.createBiquadFilter(), cp = c.createDynamicsCompressor(); out.gain.value = 0; out.gain.linearRampToValueAtTime(.32, c.currentTime + 3); f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = .6; f.connect(out); out.connect(cp); cp.connect(c.destination);
  const dl = c.createDelay(2), fb = c.createGain(), wet = c.createGain(); dl.delayTime.value = .61; fb.gain.value = .55; wet.gain.value = .5; f.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out);
  const V = [0, 1, 2, 3].map(i => { const g = c.createGain(); g.gain.value = [.34, .2, .15, .1][i]; g.connect(f); return [-1, 1].map(s => { const o = c.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.detune.value = s * (4 + i * 2); o.connect(g); o.start(); return o; }); });
  const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .985 + (Math.random() * 2 - 1) * .015; d[i] = l * 9; } n.buffer = b; n.loop = true; const nf = c.createBiquadFilter(), ng = c.createGain(); nf.type = 'bandpass'; nf.frequency.value = 300; ng.gain.value = .05; n.connect(nf); nf.connect(ng); ng.connect(out); n.start();
  const A = [[33, 49, 65.4, 77.8], [36.7, 55, 73.4, 110], [43.65, 65.4, 110, 164.8], [49, 73.4, 123.5, 146.8], [41.2, 61.7, 103.8, 155.6], [36.7, 73.4, 110, 185], [32.7, 65.4, 98, 196]]; let cur = -1;
  p.snd = (u, v) => { const t = c.currentTime, i = Math.min(A.length - 1, Math.floor(u / TOTAL * A.length)), s = Math.min(1, Math.abs(v) / 2.2); if (i !== cur) { cur = i; V.forEach((o, k) => o.forEach(q => q.frequency.setTargetAtTime(A[i][k], t, 1.1))); } f.frequency.setTargetAtTime(240 + 900 * s + 420 * u / TOTAL, t, .35); ng.gain.setTargetAtTime(.04 + .5 * s, t, .2); nf.frequency.setTargetAtTime(220 + 900 * s, t, .3); };
  p.sndOff = () => { out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(0, c.currentTime, .25); setTimeout(() => { V.flat().forEach(o => o.stop()); n.stop(); out.disconnect(); if (p.dead) c.close(); }, 1200); p.snd = p.sndOff = null; };
}
const syncSnd = () => { const b = $('pdSnd'), on = !!(P && P.snd); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.firstElementChild.textContent = on ? '🔊' : '🔇'; };

// ── Otwieranie i zamykanie ───────────────────────────────────
const load = src => new Promise((ok, no) => { if (document.querySelector('script[data-pd="' + src + '"]')) return ok(); const s = document.createElement('script'); s.src = src; s.dataset.pd = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.appendChild(s); });
async function open(withSound) {
  const box = $('podroz'); if (P) return; box.hidden = false; box.className = ''; $('pdLoadT').textContent = 'Zjeżdżamy do środka Ziemi…'; document.documentElement.classList.add('pd-open'); back = document.activeElement;
  if (box.requestFullscreen) box.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  let ac = null; if (withSound) try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (_) {}   // dźwięk wolno włączyć tylko w chwili kliknięcia
  const root = document.querySelector('script[src*="js/podroz.js"]').src.replace(/podroz\.js.*$/, '');
  try {
    if (!window.THREE || !window.THREE.WebGLRenderTarget) await load(root + 'three.min.js?v=170c'); if (!window.PodrozSceny) await load(root + 'podroz-sceny.js?v=1'); if (box.hidden) return;
    P = new Podroz(box); P.ac = ac; window.__podroz = P; if (withSound) sound(P); syncSnd(); await P.start();
  } catch (e) { console.warn('[PODRÓŻ]', e); if (P) P.fail(); else { box.classList.add('err'); $('pdLoadT').textContent = 'Nie udało się uruchomić podróży. Ta przeglądarka może nie obsługiwać grafiki 3D albo ma ją wyłączoną.'; } }
}
let back = null;
function close() {
  const box = $('podroz'); if (box.hidden) return; box.hidden = true; document.documentElement.classList.remove('pd-open'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (P) { try { P.dispose(); } catch (e) { console.warn(e); } P = null; window.__podroz = null; $('pdCanvas').replaceWith($('pdCanvas').cloneNode()); } if (back && back.focus) back.focus({ preventScroll: true });
}
$('pdClose').onclick = close; $('pdSkip').onclick = close;
$('pdSnd').onclick = () => { if (!P) return; if (P.snd) P.sndOff(); else sound(P); syncSnd(); };
$('pdAuto').onclick = () => { if (!P || !P.ready) return; P.tween = null; if (!P.auto && P.ut >= TOTAL - .05) P.setU(0, true); P.setAuto(!P.auto); $('pdScroll').focus({ preventScroll: true }); };
$('pdHome').onclick = () => P && P.go(at(5, .74), 15, () => $('podroz').classList.add('home')); $('pdAgain').onclick = () => { $('podroz').classList.remove('home'); P && P.setU(0, true); }; $('pdEnd').onclick = close; $('pdStay').onclick = () => $('podroz').classList.remove('home');
['wheel', 'touchstart', 'pointerdown'].forEach(n => $('pdScroll').addEventListener(n, () => { if (P) { if (P.auto) P.setAuto(false); if (P.tween && n !== 'pointerdown' && !P.tween.done) P.tween = null; } }, { passive: true }));
$('pdUi').addEventListener('wheel', e => { $('pdScroll').scrollTop += e.deltaMode ? e.deltaY * 34 : e.deltaY; }, { passive: true });
document.addEventListener('keydown', e => { if ($('podroz').hidden) return; if (e.key === 'Escape') close(); if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && P && P.ready) { const c = clamp(P.c + (e.key === 'ArrowRight' ? 1 : -1), 0, CHAP.length - 1); P.go(at(c, c ? .4 : .02)); } });
let fs = false; document.addEventListener('fullscreenchange', () => { const now = !!document.fullscreenElement; if (!now && fs && !$('podroz').hidden) close(); fs = now; });
window.ChronosPodroz = { open, close, CHAP, TOTAL, at };
})();
