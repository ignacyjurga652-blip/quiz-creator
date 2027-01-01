/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — podstrony: liczniki, sceny 3D i tabele na żywo
   Każda strona ma <body data-s="...">; treść jest w HTML, skrypt tylko ją ożywia.
   Sceny: jeden trójkąt WebGL2 i cieniowanie kuli w pikselach. Rysują się tylko wtedy, gdy coś się zmienia.
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const L = window.ChronosLicz, $ = id => document.getElementById(id), S = document.body.dataset.s, R = Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, pl = (x, d) => x.toLocaleString('pl-PL', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const txt = (id, t) => { const e = typeof id === 'string' ? $(id) : id; if (e && e.textContent !== t) e.textContent = t; }, WAW = 'Europe/Warsaw';
const hm = t => new Date(t).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', timeZone: WAW }), dm = (t, o) => new Date(t).toLocaleDateString('pl-PL', Object.assign({ day: 'numeric', month: 'long', timeZone: WAW }, o));
const odm = (n, a, b, c) => { n = Math.abs(n); return n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c; };
const dni = n => pl(n) + ' ' + (n === 1 ? 'dzień' : 'dni');
{ const a = document.querySelector('.top [aria-current]'), n = a && a.parentNode; if (n && n.scrollWidth > n.clientWidth) n.scrollLeft = Math.max(0, a.offsetLeft + a.offsetWidth + 24 - n.clientWidth); }
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Licznik ───────────────────────────────────────────────────
function counter(box, to, done) {
  const b = [...box.querySelectorAll('b')], w = [...box.querySelectorAll('span')], n = [['dzień', 'dni', 'dni'], ['godzina', 'godziny', 'godzin'], ['minuta', 'minuty', 'minut'], ['sekunda', 'sekundy', 'sekund']];
  const tick = () => { const s = Math.max(0, Math.ceil((to() - Date.now()) / 1000)), v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; v.forEach((x, i) => { txt(b[i], i ? String(x).padStart(2, '0') : pl(x)); txt(w[i], odm(x, ...n[i])); }); if (!s && done) done(); };
  tick(); setInterval(tick, 250);
}

// ── Scena WebGL2 ──────────────────────────────────────────────
function scene(cv, frag, tex, set) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!g) { cv.remove(); const n = document.createElement('div'); n.className = 'sc-no'; n.textContent = 'Ta przeglądarka nie pokaże widoku 3D, ale wszystkie godziny i liczby poniżej działają.'; $('sc').prepend(n); return { draw() {} }; }
  const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
  const P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, 'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}')); g.attachShader(P, sh(g.FRAGMENT_SHADER, frag)); g.linkProgram(P); g.useProgram(P);
  const U = {}, u = (n, ...v) => { const l = U[n] !== undefined ? U[n] : (U[n] = g.getUniformLocation(P, n)); g['uniform' + v.length + 'f'](l, ...v); };
  let q = 0, on = true; const draw = () => { if (!q) q = requestAnimationFrame(() => { q = 0; if (!on) return; const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } g.viewport(0, 0, W, H); u('R', W, H); set(u, W / d, H / d); g.drawArrays(g.TRIANGLES, 0, 3); }); };
  const ex = g.getExtension('EXT_texture_filter_anisotropic');
  tex.forEach((s, i) => { const t = g.createTexture(), im = new Image(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([60, 60, 62, 255])); g.uniform1i(g.getUniformLocation(P, 'T' + i), i);
    im.onload = () => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); if (ex) g.texParameteri(g.TEXTURE_2D, ex.TEXTURE_MAX_ANISOTROPY_EXT, 8); draw(); }; im.src = '/img/' + s; });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); on = false; }); cv.addEventListener('webglcontextrestored', () => location.reload());
  new ResizeObserver(draw).observe(cv); draw(); return { draw };
}
const KULA = `uniform vec2 R;out vec4 o;const float PI=3.14159265;
  vec4 eq(sampler2D t,vec3 n){vec2 u=vec2(atan(n.x,n.z)/(2.*PI)+.5,asin(clamp(n.y,-1.,1.))/PI+.5);vec2 a=dFdx(u),b=dFdy(u);if(abs(a.x)>.5)a.x-=sign(a.x);if(abs(b.x)>.5)b.x-=sign(b.x);return textureGrad(t,u,a,b);}
  float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;

// ═════════════════════════════════════════════════════════════
//  ZAĆMIENIE
// ═════════════════════════════════════════════════════════════
if (S === 'zacmienie') {
  const sel = $('city'), A = Date.UTC(2027, 7, 2, 7, 30), Z = Date.UTC(2027, 7, 2, 11, 35); let pos, E, t = Date.UTC(2027, 7, 2, 9, 22), a0 = A, z0 = Z, play = 0;
  const F = KULA + `uniform sampler2D T0,T1;uniform vec2 m;uniform float k,z,ob,c,bt;
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 p=(gl_FragCoord.xy-vec2(.5,.5+bt)*R)/R.y*2.*z;float r=length(p),aa=2.5*z/R.y;vec3 C=vec3(0);
   float st=step(.9965,hs(floor(gl_FragCoord.xy/2.)));C+=st*hs(floor(gl_FragCoord.xy/2.)+7.)*.55*c;
   if(c>0.){vec2 d=p/max(r,.001);float a=atan(p.y,p.x);float s=0.,w=.5;vec2 q=d*2.3+4.;for(int i=0;i<5;i++){s+=w*ns(q+r*.18);q*=2.1;w*=.55;}
     float eqt=.55+.45*pow(abs(cos(a-.35)),1.6);float in0=pow(max(r,1.),-5.5)*1.15,ou=pow(max(r,1.),-2.1)*.55*eqt*smoothstep(.25,.85,s);
     float fil=.82+.18*ns(vec2(a*34.,r*1.5))*1.6;C+=c*(in0+ou)*fil*vec3(.93,.96,1.05);
     float pr=pow(ns(vec2(a*5.+2.,3.)),7.)*3.2;C+=c*pr*smoothstep(1.085,1.01,r)*vec3(1.,.22,.3);}
   if(r<1.){float mu=sqrt(1.-r*r);vec3 n=vec3(p,mu);vec3 s=eq(T0,n).rgb;float lu=dot(s,vec3(.4,.4,.2));vec3 b=mix(vec3(1.,.62,.2),vec3(1.,.93,.72),.35+.65*mu)*(.72+.5*lu);b*=.42+.58*pow(mu,.5);C=mix(C,b*1.12,smoothstep(1.,1.-aa,r));}
   else C+=vec3(1.,.55,.18)*(exp(-(r-1.)*7.)*.20+exp(-(r-1.)*2.2)*.05)*(1.-c)*(1.-.8*ob);
   vec2 q=p-m;float mr=length(q)/k;if(mr<1.03){float mu=sqrt(max(0.,1.-mr*mr));vec3 n=vec3(q/k,mu);float l=dot(eq(T1,n).rgb,vec3(.33));vec3 M=vec3(.62,.74,1.)*l*(.040+.035*c)*(.5+.5*mu)+vec3(.006,.007,.011);C=mix(C,M,smoothstep(1.+aa/k,1.-aa/k,mr));}
   float B=smoothstep(.955,.999,ob)*(1.-c);if(B>0.){vec2 h=p+normalize(m+vec2(1e-5))*1.;float d=length(h);float ry=pow(abs(cos(atan(h.y,h.x)*3.+.5)),26.);C+=B*vec3(1.,.95,.85)*(1.4*exp(-d*7.)+.30*exp(-d*1.9)+ry*.55*exp(-d*3.2));C+=B*.5*pow(max(r,1.),-7.)*vec3(.9,.95,1.)*step(1.,r);}
   C+=(hs(gl_FragCoord.xy)-.5)/255.;o=vec4(C/(1.+max(C-1.,0.)*.5),1.);}`;
  let st = null; const V = scene($('cv'), F, ['planety/slonce.webp', 'podroz/ksiezyc-2k.webp'], (u, W, H) => {
    const c = Math.cos(st.par), s = Math.sin(st.par), k = sm(.985, 1, st.ob), port = W < H;      // obrót: góra obrazu = zenit (u rośnie na wschód, czyli w lewo)
    u('m', -(st.u * c - st.v * s), st.v * c + st.u * s); u('k', st.k); u('ob', st.ob); u('c', st.tot ? 1 : 0); u('z', (1.95 + .85 * k) * (port ? 1.3 : 1)); u('bt', port ? .09 : .1); });
  const CMAX = () => pl(E.ob * 100, E.ob > .999 ? 0 : 1) + '%';
  function upd() {
    st = L.eclAt(t, pos[0], pos[1]); txt('tTime', hm(t)); txt('tOb', st.ob >= 1 ? '100%' : pl(st.ob * 100, st.ob > .99 ? 1 : 0) + '%');
    txt('tSt', st.tot ? 'całkowite zaćmienie, widać koronę' : st.ob <= 0 ? (t < E.max ? 'zaćmienie jeszcze się nie zaczęło' : 'zaćmienie już się skończyło') : 'tarczy Słońca zasłonięte'); V.draw();
  }
  const SL = ChronosGlass.slider($('sl'), { min: 0, max: 1000, step: 1, value: 0, label: 'Godzina zaćmienia', text: () => hm(t), onStart: () => run(false), onInput: v => { t = a0 + (z0 - a0) * v / 1000; upd(); } });
  const put = () => SL.set(Math.round((t - a0) / (z0 - a0) * 1000));
  function run(x) { play = x ? performance.now() : 0; $('pl').classList.toggle('run', x); txt('pl', x ? 'Zatrzymaj' : 'Odtwórz'); if (x) { if (t >= E.t4) t = a0; requestAnimationFrame(step); } }
  function step(n) { if (!play) return; const d = Math.min(60, n - play); play = n; const c2 = E.c2 && t > E.c2 - 5e4 && t < E.c3 + 4e4; t += d * (c2 ? 34 : 620); if (t >= z0) { t = z0; run(false); } put(); upd(); if (play) requestAnimationFrame(step); }
  function pick(la, lo, name) {
    pos = [la, lo]; E = L.eclipse(la, lo); a0 = E.t1 - 6e5; z0 = E.t4 + 6e5; t = E.max; put(); const f = x => (x - a0) / (z0 - a0);
    SLm.innerHTML = [[E.t1, 'początek'], [E.max, 'maksimum'], [E.t4, 'koniec']].map(x => `<span style="--f:${f(x[0]).toFixed(4)}">${x[1]} ${hm(x[0])}</span>`).join('');
    txt('rName', name); txt('r1', hm(E.t1)); txt('r2', hm(E.max)); txt('r4', hm(E.t4)); txt('rOb', CMAX()); txt('rAlt', Math.round(E.alt) + '°');
    txt('rTot', E.c2 ? 'Całkowite zaćmienie potrwa tu ' + Math.floor((E.c3 - E.c2) / 6e4) + ' min ' + Math.round((E.c3 - E.c2) / 1e3 % 60) + ' s. Kliknij „Odtwórz”, żeby zobaczyć koronę.' : 'Na tej stronie wszystkie godziny są w czasie polskim.'); upd();
  }
  const SLm = $('slm'), ch = () => { const o = sel.selectedOptions[0], p = o.dataset.p.split(','); pick(+p[0], +p[1], o.textContent); };
  sel.onchange = () => { run(false); ch(); }; $('pl').onclick = () => run(!play); ch();
  $('me').onclick = () => navigator.geolocation && navigator.geolocation.getCurrentPosition(p => { run(false); const e = L.eclipse(p.coords.latitude, p.coords.longitude); if (!e.any) { txt('me', 'U Ciebie go nie widać'); return; } let o = $('mine'); if (!o) { o = document.createElement('option'); o.id = 'mine'; o.textContent = 'Twoje miejsce'; sel.prepend(o); } o.dataset.p = p.coords.latitude + ',' + p.coords.longitude; o.selected = true; ch(); }, () => txt('me', 'Brak zgody na lokalizację'), { timeout: 9000 });
  counter($('cnt'), () => L.eclipse(52.23, 21.01).t1, () => txt('cntT', Date.now() < Date.UTC(2027, 7, 2, 10, 20) ? 'Zaćmienie właśnie trwa' : 'To zaćmienie już za nami'));
}

// ═════════════════════════════════════════════════════════════
//  KSIĘŻYC
// ═════════════════════════════════════════════════════════════
if (S === 'ksiezyc') {
  const F = KULA + `uniform sampler2D T0;uniform vec3 s;uniform float bt;void main(){vec2 p=(gl_FragCoord.xy-vec2(.5,.5+bt)*R)/min(R.y,R.x*1.28)*2.95;float r=length(p),aa=4./min(R.y,R.x*1.28);vec3 C=vec3(0);
   vec2 g=floor(gl_FragCoord.xy/2.);C+=step(.9972,hs(g))*hs(g+7.)*.6;
   C+=vec3(.55,.65,.9)*exp(-max(r-1.,0.)*3.2)*.075*clamp(.5+.5*s.z,0.,1.);
   if(r<1.02){vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));vec3 x=eq(T0,n).rgb;float l=dot(x,vec3(.33));vec2 e=vec2(.004,0.);float hx=dot(eq(T0,normalize(n+e.xyy)).rgb-eq(T0,normalize(n-e.xyy)).rgb,vec3(.33));
     float d=dot(n,s);d-=hx*s.x*.9*smoothstep(.55,0.,abs(d));float li=smoothstep(-.02,.30,d)*pow(clamp(d,0.,1.),.30);C=mix(C,pow(x,vec3(1.12))*vec3(1.06,1.03,.97)*1.32*li+vec3(.5,.62,.9)*l*.022,smoothstep(1.,1.-aa,r));}
   C+=(hs(gl_FragCoord.xy)-.5)/255.;o=vec4(C,1.);}`;
  let off = 0, t = Date.now(); const V = scene($('cv'), F, ['podroz/ksiezyc-4k.webp'], (u, W, H) => { const e = L.moon(t).el * R; u('s', Math.sin(e), 0, -Math.cos(e)); u('bt', W < H ? .06 : .09); });
  // godziny faz z tabeli (efemeryda JPL), dalej w przyszłość ze wzorów
  const TAB = [...document.querySelectorAll('[data-f]')].map(e => { const a = e.dataset.f.split(','); return { q: +a[0], t: +a[1], e }; }), next = (ms, q) => { const x = TAB.find(a => a.q === q && a.t > ms); return x ? x.t : L.phaseAfter(ms, q); };
  function upd() {
    t = Date.now() + off * 864e5; const m = L.moon(t); txt('tDay', off ? dm(t, { weekday: 'long' }) : 'dziś'); txt('tName', L.phaseName(t)); txt('tIll', pl(m.ill * 100) + '%'); V.draw();
    if (!off) { txt('rN', L.phaseName(t)); txt('rI', pl(m.ill * 100, 1) + '%'); txt('rA', pl(m.age, 1)); txt('rD', pl(Math.round(m.dist / 100) * 100) + ' km');
      const f = next(t, 2), n = next(t, 0), d = x => { const a = new Date(new Date(x).toLocaleDateString('en-CA', { timeZone: WAW })), b = new Date(new Date(t).toLocaleDateString('en-CA', { timeZone: WAW })); return Math.round((a - b) / 864e5); }, w = k => k ? k === 1 ? 'jutro' : 'za ' + dni(k) : 'dziś';
      txt('rF', dm(f)); txt('rFd', 'następna pełnia, ' + w(d(f)) + ' o ' + hm(f)); txt('rW', dm(n)); txt('rWd', 'następny nów, ' + w(d(n)) + ' o ' + hm(n)); txt('now', `Dziś, ${dm(t, { year: 'numeric' })}: ${L.phaseName(t).toLowerCase()}, oświetlone ${pl(m.ill * 100)}% tarczy. Następna pełnia ${dm(f)} o ${hm(f)}.`); }
  }
  const SL = ChronosGlass.slider($('sl'), { min: 0, max: 30, step: .25, value: 0, label: 'Dzień', text: () => dm(t), onInput: v => { off = v; upd(); } });
  $('td').onclick = () => { off = 0; SL.set(0); upd(); }; upd(); setInterval(() => { if (!off) upd(); }, 6e4);
  TAB.forEach(a => { if (a.t < Date.now()) a.e.classList.add('old'); }); const nx = TAB.find(a => a.t > Date.now()); if (nx) nx.e.classList.add('hi');
}

// ═════════════════════════════════════════════════════════════
//  ISS NAD POLSKĄ
// ═════════════════════════════════════════════════════════════
if (S === 'iss') {
  const F = KULA + `uniform sampler2D T0,T1,T2;uniform mat3 m;uniform vec3 s;uniform float z,bt,cl;void main(){vec2 p=(gl_FragCoord.xy-vec2(.5,.5+bt)*R)/R.y*2.*z;float r=length(p),aa=2.5*z/R.y;vec3 C=vec3(0);
   vec2 g=floor(gl_FragCoord.xy/2.);C+=step(.997,hs(g))*hs(g+7.)*.6;vec3 n=vec3(p,sqrt(max(0.,1.-r*r))),w=m*n;float d=dot(w,s);
   vec3 e=normalize(m*vec3(p/max(r,1e-4),0.));C+=vec3(.25,.5,1.)*exp(-max(r-1.,0.)*26.)*.55*smoothstep(-.35,.4,dot(e,s));
   if(r<1.){vec3 D=eq(T0,w).rgb,N=eq(T1,w).rgb;float c=eq(T2,w).r;float k=smoothstep(-.08,.22,d);D=mix(pow(D,vec3(1.05))*1.25,vec3(1.02),c*.82*cl);vec3 X=D*(.10+.95*clamp(d*1.1,0.,1.))*k+N*N*1.9*(1.-smoothstep(-.14,.06,d))*(1.-.55*c*cl)+(vec3(.010,.017,.038)+D*vec3(.07,.10,.17))*(1.-k);
     X+=vec3(.28,.52,1.)*pow(1.-n.z,3.)*.75*smoothstep(-.2,.45,d);C=mix(C,X,smoothstep(1.,1.-aa,r));}
   C+=(hs(gl_FragCoord.xy)-.5)/255.;o=vec4(C,1.);}`;
  const sel = $('city'), cv2 = $('cv2'), x = cv2.getContext('2d'); let T = null, geo = null, cam = [52, 19], mode = 'st', pos = [52.23, 21.01], P = [], sun = [1, 0, 0];
  const vec = (la, lo, k) => { const c = Math.cos(la * R) * (k || 1); return [c * Math.sin(lo * R), Math.sin(la * R) * (k || 1), c * Math.cos(lo * R)]; }, view = { z: 1.06, bt: .05 };
  let M = null; const basis = () => { const f = vec(cam[0], cam[1]), r = [Math.cos(cam[1] * R), 0, -Math.sin(cam[1] * R)], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]]; M = [r, u, f]; };
  const scr = (v, W, H) => { const d = M.map(a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]); return [W / 2 + d[0] * H / 2 / view.z, H * (.5 - view.bt) - d[1] * H / 2 / view.z, d[2] > 0 || Math.hypot(d[0], d[1]) > 1.001]; };
  const V = scene($('cv'), F, ['podroz/ziemia-4k.webp', 'podroz/noc-4k.webp', 'podroz/chmury-2k.webp'], (u, W, H) => { view.z = W < H ? 1.06 * H / W * .92 : 1.02; view.bt = W < H ? .07 : .06; u('z', view.z); u('bt', view.bt); u('cl', .8); u('s', ...sun); mat(); over(W, H); });
  function mat() { const g = $('cv').getContext('webgl2'); if (g) g.uniformMatrix3fv(g.getUniformLocation(g.getParameter(g.CURRENT_PROGRAM), 'm'), false, [...M[0], ...M[1], ...M[2]]); }
  function over(W, H) {
    const d = Math.min(devicePixelRatio || 1, 2); cv2.width = W * d; cv2.height = H * d; x.scale(d, d); x.lineCap = 'round';
    const c = scr(vec(...pos), W, H); if (c[2]) { x.fillStyle = '#ffd76e'; x.beginPath(); x.arc(c[0], c[1], 4.5, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 3.5; x.font = '500 14px "DM Sans",sans-serif'; x.fillStyle = '#fff'; x.lineJoin = 'round'; const n = sel.selectedOptions[0].textContent; x.strokeText(n, c[0] + 9, c[1] + 5); x.fillText(n, c[0] + 9, c[1] + 5); }
    if (!T) return; const now = Date.now(); let a = null;
    for (let m = -22; m <= 46; m += .5) { const g = L.issGeo(T, now + m * 6e4), b = scr(vec(g.lat, g.lon, 1 + g.alt / 6371), W, H); if (a && a[2] && b[2]) { x.strokeStyle = m > 0 ? `rgba(255,225,154,${.95 - m / 56})` : `rgba(255,255,255,${.5 + m / 50})`; x.lineWidth = m > 0 ? 2.4 : 1.6; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } a = b; }
    const s = scr(vec(geo.lat, geo.lon, 1 + geo.alt / 6371), W, H); if (s[2]) { const G = x.createRadialGradient(s[0], s[1], 0, s[0], s[1], 24); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(.18, 'rgba(255,240,205,.95)'); G.addColorStop(.35, 'rgba(255,220,150,.32)'); G.addColorStop(1, 'rgba(255,200,110,0)'); x.fillStyle = G; x.fillRect(s[0] - 24, s[1] - 24, 48, 48); x.font = '600 14px "DM Sans",sans-serif'; x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 3.5; x.strokeText('ISS', s[0] + 15, s[1] - 9); x.fillText('ISS', s[0] + 15, s[1] - 9); }
  }
  const KIER = ['północ', 'północny wschód', 'wschód', 'południowy wschód', 'południe', 'południowy zachód', 'zachód', 'północny zachód'], kier = a => KIER[Math.round(a / 45) % 8];
  const dist = (a, b) => 12742 * Math.asin(Math.min(1, Math.sqrt(Math.sin((b[0] - a[0]) * R / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin((b[1] - a[1]) * R / 2) ** 2)));
  function frame() {
    const ms = Date.now(), s = L.sunEq(ms), lo = (s.ra / R - L.gst(ms)) * R, c = Math.cos(s.dec); sun = [c * Math.sin(lo), Math.sin(s.dec), c * Math.cos(lo)];
    if (T) { geo = L.issGeo(T, ms); txt('tKm', pl(Math.round(dist(pos, [geo.lat, geo.lon]))) + ' km'); const e = L.issLook(T, ms, ...pos); txt('tS', e.alt > 0 ? 'od Ciebie, teraz nad horyzontem' : 'od wybranego miasta'); txt('tAlt', pl(Math.round(geo.alt)) + ' km'); }
    const to = mode === 'pl' || !geo ? [51, 19] : [clamp(geo.lat, -60, 60), geo.lon], k = CALM ? 1 : .07; cam[0] += (to[0] - cam[0]) * k; cam[1] += ((((to[1] - cam[1]) % 360) + 540) % 360 - 180) * k; basis(); V.draw();
  }
  function list() {
    const b = $('pass'); if (!T) return; P = L.issPasses(T, Date.now() - 36e4, 7, ...pos).filter(p => p.z.t > Date.now()); const day = t => dm(t, { weekday: 'short', month: 'short' });
    b.innerHTML = P.length ? P.slice(0, 14).map((p, i) => `<tr class="${i ? '' : 'hi'}"><td>${day(p.a.t)}</td><td>${hm(p.a.t)}</td><td>${kier(p.a.az)}</td><td class="n">${Math.round(p.m.alt)}°</td><td>${kier(p.m.az)}</td><td>${hm(p.z.t)}${p.fade ? ', znika w cieniu' : ''}</td></tr>`).join('') : '<tr><td colspan="6" class="wr">W najbliższych 7 dniach nie będzie tu widocznego przelotu: stacja przelatuje nad Polską w dzień albo w cieniu Ziemi. Takie przerwy trwają zwykle do kilkunastu dni.</td></tr>';
    $('cnt').hidden = !P.length; txt('cntT', P.length ? `Najbliższy widoczny przelot: ${dm(P[0].a.t, { weekday: 'long' })}, ${hm(P[0].a.t)}. Patrz na ${kier(P[0].a.az)}, najwyżej ${Math.round(P[0].m.alt)}° nad horyzontem.` : 'W najbliższym tygodniu stacji nie będzie tu widać gołym okiem.');
  }
  const ch = () => { pos = sel.selectedOptions[0].dataset.p.split(',').map(Number); list(); frame(); };
  sel.onchange = ch; document.querySelectorAll('#md button').forEach(b => b.onclick = () => { mode = b.dataset.m; document.querySelectorAll('#md button').forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', c === b); }); });
  basis(); frame(); counter($('cnt'), () => P.length ? P[0].a.t : Date.now(), () => { if (P.length && Date.now() > P[0].z.t) list(); });
  let vis = true; new IntersectionObserver(e => vis = e[0].isIntersecting).observe($('sc')); let k = 0; const loop = () => { if (vis && !document.hidden && ++k % 2) frame(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  const KEY = 'chronosfera_tle', bad = () => { if (!T) { $('pass').innerHTML = '<tr><td colspan="6" class="wr">Nie udało się pobrać aktualnej orbity stacji. Odśwież stronę za chwilę.</td></tr>'; txt('cntT', 'Nie udało się pobrać aktualnej orbity stacji.'); $('cnt').hidden = true; txt('tKm', '–'); } };
  const use = d => { T = L.parseTLE(d.a, d.b); list(); frame(); }; let c = null; try { c = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (c && Date.now() - c.t < 72e5) use(c);
  else fetch('https://tle.ivanstanojevic.me/api/tle/25544').then(r => r.json()).then(d => { const o = { a: d.line1, b: d.line2, t: Date.now() }; use(o); try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }).catch(() => { if (c && Date.now() - c.t < 3 * 864e5) use(c); else bad(); });
}

// ═════════════════════════════════════════════════════════════
//  WAKACJE
// ═════════════════════════════════════════════════════════════
if (S === 'wakacje') {
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()), now = () => new Date(), add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), diff = (a, b) => Math.round((day(b) - day(a)) / 864e5);
  const Y = () => { const n = now(); return n >= new Date(n.getFullYear(), 8, 1) ? n.getFullYear() + 1 : n.getFullYear(); }, start = () => add(L.lastBell(Y()), 1), on = () => now() >= start(), end = () => new Date(Y(), 8, 1);
  // dni bez lekcji w roku szkolnym 2026/2027: kalendarz MEN i święta
  const d = s => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); }, WOLNE = [['2026-12-23', '2027-01-01'], ['2027-01-06', '2027-01-06'], ['2027-03-25', '2027-03-30'], ['2027-05-03', '2027-05-03'], ['2027-05-27', '2027-05-27']], FER = [['2027-01-18', '2027-01-31'], ['2027-02-01', '2027-02-14'], ['2027-02-15', '2027-02-28']], sel = $('woj');
  const free = (x, f) => x.getDay() % 6 === 0 || WOLNE.concat([f]).some(r => x >= d(r[0]) && x <= d(r[1]));
  function upd() {
    const s = start(), n = now(); if (on()) { txt('ttl', 'Wakacje trwają. Do końca zostało'); txt('cntT', 'Rok szkolny zaczyna się 1 września.'); }
    const k = diff(n, on() ? end() : s); txt('rD', dni(k)); txt('rT', pl(k / 7, 1)); txt('rP', pl(clamp((n - new Date(Y() - 1, 8, 1)) / (s - new Date(Y() - 1, 8, 1)), 0, 1) * 100, 1) + '%');
    const f = FER[+sel.value]; let c = 0; for (let x = day(n); x < d('2027-06-26'); x = add(x, 1)) if (!free(x, f)) c++; const ok = Y() === 2027 && !on(); $('les').hidden = !ok; if (ok) { txt('rL', pl(c)); txt('rLt', odm(c, 'dzień lekcyjny został', 'dni lekcyjne zostały', 'dni lekcyjnych zostało') + ' do 25 czerwca'); }
    txt('now', on() ? '' : k === 1 ? 'Wakacje zaczynają się jutro!' : `Dziś jest ${dm(n, { year: 'numeric' })}. Do wakacji zostało ${dni(k)}.`);
    const fs = d(f[0]), fe = d(f[1]); txt('rF', n > add(fe, 1) ? 'już były' : n >= fs ? 'trwają' : 'za ' + dni(diff(n, fs))); txt('rFt', 'ferie zimowe: ' + dm(+fs + 432e5) + ' do ' + dm(+fe + 432e5));
  }
  try { const v = localStorage.getItem('chronosfera_woj'); if (v) [...sel.options].forEach(o => { if (o.textContent === v) o.selected = true; }); } catch (e) {}
  sel.onchange = () => { try { localStorage.setItem('chronosfera_woj', sel.selectedOptions[0].textContent); } catch (e) {} upd(); };
  upd(); setInterval(upd, 3e4); counter($('cnt'), () => +(on() ? end() : start()));
}
})();
