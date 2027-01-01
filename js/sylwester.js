/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — licznik na Nowy Rok
   Od 29 grudnia odlicza do północy (czas lokalny odwiedzającego, z milisekundami), od 1 do 5 stycznia składa życzenia.
   Rok liczy się sam, więc za rok nic nie trzeba zmieniać. Poza tym okresem licznika nie ma.
   · scena: WebGL2, fajerwerki liczone w całości na karcie graficznej (tor lotu = wzór, bez pamięci cząstek)
   · ostatnie 10 sekund przejmuje cały ekran, o północy rusza pokaz
   · test: chronosNY.proba() w konsoli albo przycisk „Próba pokazu”
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const $ = id => document.getElementById(id), box = $('nyBox'), H = document.documentElement; if (!box || !H.classList.contains('sylwester')) return;
const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), LOW = Math.min(innerWidth, innerHeight) < 620, clamp = (x, a, b) => x < a ? a : x > b ? b : x, R = (a, b) => a + Math.random() * (b - a), pad = (x, n) => String(x).padStart(n, '0');

// ── Czas ────────────────────────────────────────────────────
let shift = 0, trial = false; const now = () => Date.now() + shift;
const START = new Date(Date.now()), YEAR = START.getMonth() === 0 ? START.getFullYear() : START.getFullYear() + 1, T0 = new Date(YEAR, 0, 1).getTime();
$('nyYear').textContent = YEAR; box.querySelectorAll('.ny-y').forEach(e => { e.textContent = YEAR; });

// cyfry: każda w swojej komórce, więc nic nie skacze przy zmianie
const cell = (id, n) => { const e = $(id); e.innerHTML = '<i>0</i>'.repeat(n); return [...e.children].map(c => c.firstChild); }, D = { d: cell('nyD', 2), h: cell('nyH', 2), m: cell('nyM', 2), s: cell('nyS', 2), z: cell('nyZ', 3) };
const put = (a, v) => { const t = pad(v, a.length); for (let i = 0; i < a.length; i++) if (a[i].nodeValue !== t[t.length - a.length + i]) a[i].nodeValue = t[t.length - a.length + i]; };
let lastA = 0; function digits(ms) {
  const a = Math.abs(ms), d = Math.floor(a / 864e5), h = Math.floor(a / 36e5) % 24, m = Math.floor(a / 6e4) % 60, s = Math.floor(a / 1e3) % 60;
  box.classList.toggle('dni', d > 0); put(D.d, Math.min(d, 99)); box.classList.toggle('d1', d < 10); $('nyDL').textContent = d === 1 ? 'dzień' : 'dni'; put(D.h, h); put(D.m, m); put(D.s, s); put(D.z, Math.floor(a % 1e3));
  const t = performance.now(); if (t - lastA > 30000) { lastA = t; $('nyClock').setAttribute('aria-label', (d ? d + ' dni, ' : '') + h + ' godzin i ' + m + ' minut'); }
}

// ── Północ na świecie ───────────────────────────────────────
const CITY = [['Kiribati', 'Pacific/Kiritimati'], ['Auckland', 'Pacific/Auckland'], ['Sydney', 'Australia/Sydney'], ['Tokio', 'Asia/Tokyo'], ['Pekin', 'Asia/Shanghai'], ['Bangkok', 'Asia/Bangkok'], ['Delhi', 'Asia/Kolkata'], ['Dubaj', 'Asia/Dubai'], ['Stambuł', 'Europe/Istanbul'], ['Ateny', 'Europe/Athens'], ['Warszawa', 'Europe/Warsaw'], ['Londyn', 'Europe/London'], ['Reykjavik', 'Atlantic/Reykjavik'], ['Rio de Janeiro', 'America/Sao_Paulo'], ['Nowy Jork', 'America/New_York'], ['Chicago', 'America/Chicago'], ['Los Angeles', 'America/Los_Angeles'], ['Honolulu', 'Pacific/Honolulu']];
function midnight(tz) { const g = Date.UTC(YEAR, 0, 1), p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(g)).forEach(x => { p[x.type] = +x.value; }); return g - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - g); }
CITY.forEach(c => { try { c.t = midnight(c[1]); } catch (e) { c.t = NaN; } }); const LIST = CITY.filter(c => !isNaN(c.t)).sort((a, b) => a.t - b.t);
let wKey = ''; function world(ms) {
  const past = LIST.filter(c => c.t <= ms), next = LIST.find(c => c.t > ms), left = next ? next.t - ms : 0, k = past.length + '|' + Math.floor(left / 1000); if (k === wKey) return; wKey = k;
  $('nyDone').textContent = !next ? 'cały świat' : past.length ? past.slice(-3).reverse().map(c => c[0]).join(', ') : 'jeszcze nigdzie'; $('nyNextRow').hidden = !next;
  if (next) { const h = Math.floor(left / 36e5), m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60; $('nyNextC').textContent = next[0]; $('nyNextT').textContent = h > 47 ? 'za ' + Math.floor(h / 24) + ' dni' : (h ? h + ':' + pad(m, 2) : m) + ':' + pad(s, 2); }
}

// ── Scena ───────────────────────────────────────────────────
const cv = $('nyCanvas'); let gl = null; try { gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); } catch (e) {}
const half = gl && gl.getExtension('EXT_color_buffer_float') || gl && gl.getExtension('EXT_color_buffer_half_float');
const VQ = '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
// y=0 to linia wody, jednostka = wysokość kadru
const VP = `#version 300 es
in vec2 p;in vec2 g;uniform vec2 o;uniform float a;uniform float L;uniform float S;uniform float sd;uniform float ty;uniform float asp;uniform float hy;uniform vec3 c1;uniform vec3 c2;uniform float px;uniform float gn;out vec2 q;out vec3 c;
float h(float n){return fract(sin(n*12.9898+sd*78.233)*43758.5453);}
vec2 at(float t,vec3 d,float r,float k,float G){t=max(t,0.);float e=1.-exp(-k*t);return o+d.xy*r*e*(1.+d.z*.10)-vec2(0.,G/k*(t-e/k));}
void main(){float id=float(gl_InstanceID),r1=h(id+1.),r2=h(id+7.3),r3=h(id+19.1),r4=h(id+31.7);q=vec2(p.y,p.x);c=vec3(0.);gl_Position=vec4(9.,9.,0.,1.);
 if(gl_InstanceID==0&&ty<5.5){float f=exp(-a*12.)*S*3.;vec2 w=o+vec2(p.x*2.-1.,p.y)*S*.42;q=vec2(p.y,p.x*2.-1.);c=mix(c1,vec3(1.),.35)*f*2.0*gn;gl_Position=vec4(w.x*2./asp,(w.y+hy)*2.-1.,0.,1.);q+=100.;return;}
 float z=r1*2.-1.,an=r2*6.28318,s=sqrt(max(0.,1.-z*z));vec3 d=vec3(cos(an)*s,z,sin(an)*s);float r=S,k=2.6,G=.055,tau=.16,li=L*(.72+.42*r3),wd=1.35;vec3 col=mix(c1,c2,step(.62,r4));float fl=1.;
 if(ty<.5){r*=mix(.86,1.,r3);col=mix(col,vec3(1.,.95,.82),exp(-a*5.));}
 else if(ty<1.5){k=1.55;G=.10;tau=.62;r*=mix(.55,1.,r3);wd=1.1;col=mix(vec3(1.,.74,.34),c1,.25);}
 else if(ty<2.5){if(r3<.55){float b=r2*6.28318;vec3 u=vec3(cos(b),sin(b)*.32,sin(b));float t=sd*3.;d=vec3(u.x*cos(t)-u.y*sin(t),u.x*sin(t)+u.y*cos(t),u.z);r*=1.18;col=c2;}else{r*=.62;col=c1;}li=L*(.8+.3*r4);}
 else if(ty<3.5){r*=mix(.7,1.,r3);tau=.22;fl=a>L*.42?step(.45,fract(sin(floor(a*22.)*7.1+id*3.7)*917.))*2.4:1.;col=mix(col,vec3(1.,.93,.75),smoothstep(L*.35,L*.5,a));G=.07;}
 else if(ty<4.5){float n=floor(r2*11.);float b=n/11.*6.28318+sd;d=normalize(vec3(cos(b)+(r1-.5)*.13,sin(b)*.92+.18+(r4-.5)*.13,0.));k=1.9;G=.13;r*=mix(.35,1.05,r3);tau=.42;wd=1.9;}
 vec2 A,B;float t1=a,t0=a-tau*min(1.,a*2.2+.25);t0=max(t0,0.);float br;
 if(ty<4.6){float u=mix(t1,t0,p.x);A=at(u,d,r,k,G);B=at(u+.012,d,r,k,G);br=pow(clamp(1.-a/li,0.,1.),1.25);}
 else if(ty<5.6){return;}
 else if(ty<6.6){vec2 m=g*S;float e=1.-exp(-3.2*max(a-r3*.12,0.)),ho=max(a-L*.52,0.);float u=mix(0.,.03,p.x);vec2 j=vec2(sin(a*3.+id),cos(a*2.6+id*1.7))*.0016;A=o+m*e*(1.-p.x*.05*(1.-e))+j-vec2(0.,ho*ho*.05*(.4+r1)+u*(.2+ho*1.4));B=A+vec2(.0001,.01);br=clamp(1.-ho/(L*.48),0.,1.)*(.62+.6*step(.5,fract(sin(floor(a*9.)+id*1.3)*431.)));col=mix(c1,c2,smoothstep(-.4,.4,g.x+(r4-.5)*.35));wd=1.5;}
 else{float e=1.-pow(1.-clamp(a/L,0.,1.),2.2);float y=id/40.;float u=clamp(a-y*.34,0.,L);float f=1.-pow(1.-u/L,2.2);vec2 b0=vec2(o.x+S*(1.-f)*.18+sin(f*9.+sd)*.0016,o.y*f);b0+=vec2(r1-.5,r2-.9)*.010*y;A=b0+vec2(0.,p.x*-.008);B=b0+vec2(0.,.01);br=(1.-y)*.55*step(a,L+.2);col=vec3(1.,.72,.38);wd=1.1;}
 if(br<=0.)return;vec2 t=B-A;t=length(t)>1e-7?normalize(t):vec2(0.,1.);vec2 n=vec2(-t.y,t.x);float taper=1.-.82*p.x;float w=wd*px*(1.+.25*r4);A+=n*p.y*w*taper;if(p.x<.01)A+=t*w*.6;
 if(A.y<.002)br*=smoothstep(-.01,.002,A.y);c=col*br*fl*(1.-p.x)*(1.-.35*p.x)*2.0*gn;gl_Position=vec4(A.x*2./asp,(A.y+hy)*2.-1.,0.,1.);}`;
const FP = '#version 300 es\nprecision highp float;in vec2 q;in vec3 c;out vec4 O;void main(){if(q.x>50.){vec2 s=q-100.;float r=dot(s,s);O=vec4(c*exp(-r*5.)*max(0.,1.-r),1.);return;}O=vec4(c*exp(-q.x*q.x*2.6),1.);}';
const FC = `#version 300 es
precision highp float;in vec2 v;out vec4 O;uniform sampler2D A;uniform sampler2D C;uniform float t;uniform float asp;uniform float hy;uniform float fl;uniform float gl;uniform vec4 mask;uniform float dk;uniform float ex;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 b1(vec2 u,float l,float r){vec2 o=exp2(l)*r/vec2(textureSize(A,0));return(textureLod(A,u+o*vec2(.92,.38),l).rgb+textureLod(A,u+o*vec2(-.38,.92),l).rgb+textureLod(A,u+o*vec2(-.92,-.38),l).rgb+textureLod(A,u+o*vec2(.38,-.92),l).rgb+textureLod(A,u,l).rgb)*.2;}
vec3 bl(vec2 u){return b1(u,2.,.9)*.20+b1(u,3.,1.)*.17+b1(u,4.,1.05)*.16+b1(u,5.,1.1)*.15+(b1(u,6.,.62)+b1(u,6.,1.45))*.10;}
vec3 scene(vec2 u,float sharp){float y=u.y-hy;vec2 p=vec2((u.x-.5)*asp,y);
 vec3 o=mix(vec3(.030,.024,.062),vec3(.0035,.0055,.020),smoothstep(0.,.62,y));o+=vec3(.20,.085,.045)*exp(-y*9.)*.55+vec3(.07,.03,.09)*exp(-y*3.4)*.35;
 vec2 g=p*170.;vec2 i=floor(g);float s=h(i);if(s>.984&&sharp>.5){vec2 f=fract(g)-.5-(vec2(h(i+3.),h(i+9.))-.5)*.6;o+=vec3(.75,.85,1.)*exp(-dot(f,f)*46.)*(s-.984)*46.*smoothstep(.10,.5,y)*(.7+.3*sin(t*(1.+s*3.)+s*900.));}
 vec3 w=bl(u);float sm=n(p*4.+vec2(t*.03,-t*.012))*.6+n(p*9.+vec2(t*.05,3.))*.4;o+=w*(.75+1.1*sm)*gl;o+=textureLod(A,u,0.).rgb*sharp*gl;
 vec2 cu=vec2(p.x/1.05/2.4+.5,y/.30);if(cu.y<1.&&cu.y>=0.){vec4 k=texture(C,vec2(cu.x,cu.y));vec3 b=vec3(.006,.007,.016)+w*.16*(.5+cu.y)*gl+vec3(.05,.022,.014)*exp(-cu.y*5.)+k.rgb*k.rgb*1.05;o=mix(o,b,k.a);}
 return o;}
void main(){vec3 o;float y=v.y-hy;if(y>=0.)o=scene(v,1.);else{float d=-y/hy;float ri=(n(vec2(v.x*asp*26.,d*64./(d+.22)-t*.9))-.5)*.020*(d+.12)+(n(vec2(v.x*asp*90.,d*150./(d+.3)+t*1.4))-.5)*.008;
  vec2 r=vec2(v.x+ri,hy-y*2.4+ri*1.6);vec3 a=scene(r,.0)*.45+scene(r+vec2(0.,.012*(1.+d*3.)),.0)*.28;vec3 q=textureLod(A,r,1.2).rgb*.55*gl;o=(a+q)*mix(.86,.34,d)*vec3(.82,.92,1.08)+vec3(.0015,.003,.008);o+=vec3(1.,.72,.42)*exp(-d*24.)*.030;}
 // przyciemnienie pod cyframi, żeby zawsze było je widać
 vec2 m=(v-mask.xy)/mask.zw;o*=1.-dk*exp(-pow(dot(m,m),1.5)*1.1);
 o+=vec3(1.,.93,.82)*fl;o*=ex;vec2 e=v-.5;o*=1.-.42*smoothstep(.18,.62,dot(e,e)*vec2(1.,1.).x);
 o=clamp((o*(2.51*o+.03))/(o*(2.43*o+.59)+.14),0.,1.);o=mix(o*12.92,1.055*pow(max(o,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,o));o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;O=vec4(o,1.);}`;
let P = null, G = null, U1 = null, U2 = null, quad, vq, vp, gb, fbo, rtx, ctx, W = 0, HH = 0, ok = false, dpr = 1, q = 1;
function prog(a, b, at) { const p = gl.createProgram(); [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]].forEach(k => { const s = gl.createShader(k[0]); gl.shaderSource(s, k[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('[CHRONOSFERA] sylwester:', gl.getShaderInfoLog(s)); gl.attachShader(p, s); }); at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}, c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < c; i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return [p, u]; }
// panorama miasta rysowana raz: dwa plany budynków, okna, wieża z iglicą, most
function city() {
  const c = document.createElement('canvas'), w = 2048, h = 256; c.width = w; c.height = h; c.setAttribute('data-nohd', ''); const x = c.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const house = (X, w0, h0, tone, lit) => { x.fillStyle = tone; x.fillRect(X, h - h0, w0, h0); const t = r(); if (t < .25) x.fillRect(X + w0 * .3, h - h0 - 7, w0 * .4, 8); else if (t < .4) { x.beginPath(); x.moveTo(X, h - h0 + 1); x.lineTo(X + w0 / 2, h - h0 - 13); x.lineTo(X + w0, h - h0 + 1); x.fill(); } else if (t < .52) x.fillRect(X + w0 / 2 - .8, h - h0 - 20, 1.6, 20);
    for (let yy = h - h0 + 5; yy < h - 6; yy += 6) for (let xx = X + 3; xx < X + w0 - 4; xx += 5) if (r() < lit) { const k = r(); x.fillStyle = k < .72 ? 'rgba(255,' + (176 + r() * 50 | 0) + ',104,' + (.35 + r() * .6).toFixed(2) + ')' : k < .9 ? 'rgba(255,236,206,' + (.3 + r() * .5).toFixed(2) + ')' : 'rgba(140,190,255,' + (.3 + r() * .5).toFixed(2) + ')'; x.fillRect(xx, yy, 2.2, 2.8); } };
  for (let X = -10; X < w;) { const d = 1 - Math.abs(X - w * .5) / (w * .5), w0 = 24 + r() * 40, h0 = 26 + r() * 44 + d * 46; house(X, w0, h0, '#0c0b18', .10); X += w0 * (.85 + r() * .3); }
  for (let X = -10; X < w;) { const d = Math.pow(1 - Math.abs(X - w * .5) / (w * .5), 1.5), w0 = 22 + r() * 46, tall = r() < .16 + d * .22, h0 = 16 + r() * 28 + (tall ? 40 + r() * 86 * (0.3 + d) : 0); house(X, w0, h0, '#050510', .24); X += w0 + r() * 14; }
  const T = w * .335, bl = (X, a, b) => { x.fillStyle = '#07071a'; x.fillRect(X - a / 2, h - b, a, b); for (let yy = h - b + 6; yy < h - 5; yy += 6) for (let xx = X - a / 2 + 3; xx < X + a / 2 - 3; xx += 5) { x.fillStyle = 'rgba(255,' + (188 + r() * 40 | 0) + ',128,' + (r() < .62 ? .55 + r() * .4 : .1).toFixed(2) + ')'; x.fillRect(xx, yy, 2, 3); } }; bl(T, 96, 56); bl(T, 62, 92); bl(T, 40, 172); bl(T, 24, 194); x.fillStyle = '#0a0a1e'; x.fillRect(T - 5, h - 212, 10, 20); x.fillRect(T - 1.2, h - 250, 2.4, 40); x.fillStyle = '#ff5a4a'; x.fillRect(T - 1.6, h - 252, 3.2, 3.2);
  return c;
}
function init() {
  if (!gl) return; [P, U1] = prog(VP, FP, ['p', 'g']); [G, U2] = prog(VQ, FC, ['p']); if (!gl.getProgramParameter(P, gl.LINK_STATUS) || !gl.getProgramParameter(G, gl.LINK_STATUS)) return;
  quad = gl.createBuffer(); vq = gl.createVertexArray(); gl.bindVertexArray(vq); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const N = 9, st = []; for (let i = 0; i < N; i++) st.push(i / (N - 1), -1, i / (N - 1), 1); vp = gl.createVertexArray(); gl.bindVertexArray(vp); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(st), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // punkty układające się w cyfry roku
  const c = document.createElement('canvas'); c.setAttribute('data-nohd', ''); c.width = 520; c.height = 200; const x = c.getContext('2d'); x.font = '700 200px "DM Sans",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(String(YEAR), 260, 108); const im = x.getImageData(0, 0, 520, 200).data, all = []; for (let yy = 0; yy < 200; yy += 5) for (let xx = 0; xx < 520; xx += 5) if (im[(yy * 520 + xx) * 4 + 3] > 128) all.push([(xx - 260) / 520 + R(-.002, .002), (100 - yy) / 520 + R(-.002, .002)]);
  all.sort(() => Math.random() - .5); numN = Math.min(1500, all.length); const a = new Float32Array(1600 * 2); all.slice(0, 1600).forEach((k, i) => { a[i * 2] = k[0]; a[i * 2 + 1] = k[1]; }); gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
  ctx = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ctx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, city()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  rtx = gl.createTexture(); fbo = gl.createFramebuffer(); ok = true; size();
}
let numN = 0, asp = 2, HY = .2;
function size() {
  if (!ok) return; const r = box.getBoundingClientRect(); if (r.width < 4) return; dpr = Math.min(devicePixelRatio || 1, LOW ? 1.6 : 1.75); const cap = LOW ? 1.1e6 : 2.7e6; if (r.width * r.height * dpr * dpr > cap) dpr = Math.sqrt(cap / (r.width * r.height)); dpr *= q; W = Math.max(2, Math.round(r.width * dpr)); HH = Math.max(2, Math.round(r.height * dpr)); asp = W / HH; HY = asp < 1 ? .15 : .19;
  if (cv.width !== W || cv.height !== HH) { cv.width = W; cv.height = HH; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rtx); gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, W, HH, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k[0], k[1])); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rtx, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  const c = $('nyMain').getBoundingClientRect(); mask = [(c.left + c.width / 2 - r.left) / r.width, 1 - (c.top + c.height / 2 - r.top) / r.height, Math.max(.05, c.width / r.width * .62), Math.max(.05, c.height / r.height * .72)];
}
let mask = [.5, .6, .4, .25];

// ── Fajerwerki ──────────────────────────────────────────────
const PAL = [[[1, .72, .30], [1, .93, .72]], [[1, .25, .34], [1, .80, .45]], [[.30, .62, 1], [.86, .93, 1]], [[.28, 1, .58], [1, .92, .55]], [[.78, .42, 1], [1, .62, .86]], [[1, .42, .74], [.55, .78, 1]], [[.40, .95, 1], [1, 1, .95]], [[1, .52, .18], [.62, .48, 1]]];
const F = []; let flash = 0, scT = 0, nextAt = 1.2, show = 0;        // show: sekundy od północy
function shell(o) { o = o || {}; const wide = Math.min(asp * .5 * .88, 1.25), x = o.x === undefined ? R(-wide, wide) : o.x, y = o.y || R(.40, .72) * (1 - HY) + .02, up = o.up === undefined ? R(.85, 1.15) : o.up, c = o.c || PAL[Math.random() * PAL.length | 0], ty = o.ty === undefined ? [0, 0, 0, 1, 2, 3, 4][Math.random() * 7 | 0] : o.ty, S = (o.S || R(.15, .27)) * (asp < 1 ? .78 : 1), t = scT + (o.d || 0);
  if (up > 0) F.push({ ty: 7, x, y, t, L: up, S: R(-1, 1), sd: Math.random(), n: 40, c });
  F.push({ ty, x, y, t: t + up, L: o.L || (ty === 1 ? 3.2 : ty === 4 ? 2.5 : R(1.7, 2.3)), S: ty === 1 ? S * 1.15 : S, sd: Math.random(), n: ty === 6 ? numN : (LOW ? 150 : 250) * (ty === 1 ? .8 : 1) | 0, c, g: o.g || 1 }); if (F.length > 90) F.splice(0, F.length - 90); }
const DIG = 0; function barrage(s) { // reżyseria pokazu: s = sekunda po północy
  if (s < .05) return; const w = asp * .5;
  const tall0 = asp < 1; if (show < .06 && s >= .06) { flash = .5; for (let i = 0; i < 7; i++) shell({ x: (i - 3) / 3 * w * .8, y: (tall0 ? .52 : .34) + (tall0 ? .16 : .30) * Math.cos((i - 3) * .42), up: 0, d: Math.abs(i - 3) * .09, ty: 0, S: tall0 ? .20 : .26, g: tall0 ? .8 : 1, c: PAL[i % 8] }); }
  const tall = asp < 1, every = (s < 14 ? .42 : s < 45 ? .5 : 1.25) * (tall ? 1.7 : 1); if (Math.floor(s / every) !== Math.floor(show / every)) { const n = s < 14 ? 2 : 1; for (let i = 0; i < n; i++) shell(tall ? { S: R(.13, .22), y: R(.50, .74), g: .72 } : { S: R(.17, .32), y: R(.44, .74) }); }
  [2.4, 15, 31, 52, 85].forEach(k => { if (show < k && s >= k) shell({ x: 0, y: 1 - HY - Math.min(asp * .74, .92) * .19 - (asp < 1 ? .13 : .05), up: .9, ty: 6, S: Math.min(asp * .74, .92) / (asp < 1 ? .78 : 1), L: 5.2, g: tall ? .42 : .9, c: [[1, .58, .20], [1, .90, .58]] }); });
  [9, 24, 40, 62].forEach(k => { if (show < k && s >= k) for (let i = 0, k = tall ? 5 : 9; i < k; i++) shell({ x: ((i + .5) / k * 2 - 1) * w * .92, y: (tall ? .56 : .47) + .07 * Math.sin(i * 1.7), up: .9, d: i * .13, ty: i % 2 ? 1 : 4, S: tall ? .17 : .24, g: tall ? .75 : .85, c: PAL[(i * 3) % 8] }); });
}
function draw(dt, left) {
  scT += dt; flash *= Math.exp(-dt * 4.5); const quiet = left > 0 && left < 10500;
  if (!calm) { if (left <= 0) { const s = -left / 1000; if (s < 100) { if (s - show > 2 || s < show) show = Math.max(0, s - .02); barrage(s); show = s; } else if (scT > nextAt) { shell(); if (Math.random() < .35) shell({ d: .4 }); nextAt = scT + R(.9, 2); } }
    else { show = 0; if (!quiet && scT > nextAt) { const hour = left < 36e5, e = asp * .5; shell(asp < 1 ? { S: R(.10, .17), y: R(.30, .44), g: .85 } : { x: (Math.random() < .5 ? -1 : 1) * R(e * .56, e * .90), S: R(.15, .24), g: .9 }); nextAt = scT + (hour ? R(1.0, 2.2) : R(1.9, 3.8)); } } }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, HH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(P); gl.bindVertexArray(vp); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(U1.asp, asp); gl.uniform1f(U1.hy, HY); gl.uniform1f(U1.px, Math.max(1.15, HH / 620) / HH);
  for (let i = F.length - 1; i >= 0; i--) { const f = F[i], a = scT - f.t; if (a < 0) continue; if (a > f.L * 1.2 + .5) { F.splice(i, 1); continue; } gl.uniform2f(U1.o, f.x, f.y); gl.uniform1f(U1.a, a); gl.uniform1f(U1.L, f.L); gl.uniform1f(U1.S, f.S); gl.uniform1f(U1.sd, f.sd); gl.uniform1f(U1.ty, f.ty); gl.uniform3fv(U1.c1, f.c[0]); gl.uniform3fv(U1.c2, f.c[1]); gl.uniform1f(U1.gn, f.g || 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 18, f.n); }
  gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rtx); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(G); gl.bindVertexArray(vq); gl.uniform1i(U2.A, 0); gl.uniform1i(U2.C, 1); gl.uniform1f(U2.t, calm ? 0 : scT); gl.uniform1f(U2.asp, asp); gl.uniform1f(U2.hy, HY); gl.uniform1f(U2.fl, flash); gl.uniform1f(U2.gl, 1); gl.uniform1f(U2.ex, 1.05); gl.uniform4fv(U2.mask, mask); gl.uniform1f(U2.dk, state === 'przed' ? .66 : state === 'po' ? (asp < 1 ? .72 : .58) : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
}

// ── Stany: odliczanie → ostatnie 10 s → życzenia ────────────
let state = '', big = false, dismissed = false, hold = null, home = null, wake = null, n10 = -1;
const other = () => (document.fullscreenElement && document.fullscreenElement !== box) || H.classList.contains('pd-open') || H.classList.contains('wstep');
function setBig(x) {
  if (x === big) return; if (x) { hold = document.createElement('div'); hold.className = 'ny-hold'; hold.style.height = box.offsetHeight + 'px'; home = box.parentNode; home.insertBefore(hold, box); document.body.appendChild(box); } else if (hold) { home.insertBefore(box, hold); hold.remove(); hold = null; }
  big = x; box.classList.toggle('big', x); H.classList.toggle('ny-big', x); $('nyClose').hidden = !x; size(); requestAnimationFrame(size); if (window.ChronosGlass) ChronosGlass.scan();
}
function setState(s) { if (s === state) return; state = s; box.dataset.s = s; $('nyWish').hidden = s !== 'po'; $('nyClock').setAttribute('aria-hidden', s === 'po'); $('nyClose').textContent = trial ? 'Zakończ próbę' : 'Zamknij'; $('nyHead').firstChild.nodeValue = s === 'po' ? '' : 'Do Nowego Roku '; $('nyUnder').textContent = s === 'po' ? 'Tyle trwa już nowy rok' : 'do północy, ' + new Date(T0 - 1).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }); size(); requestAnimationFrame(size); }
function tick() {
  const ms = now(), left = T0 - ms; setState(left <= 0 ? 'po' : left <= 10000 ? 'dziesiec' : 'przed'); digits(left > 0 ? left : -left); if (!trial) world(ms);
  if (state === 'dziesiec') { const n = Math.ceil(left / 1000); if (n !== n10) { n10 = n; const e = $('nyTen'); e.textContent = n; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } } else n10 = -1;
  if (!dismissed && !big && !other() && left < 10300 && left > -4000 && !document.fullscreenElement) setBig(true);
  if (big && !trial && left < -75000) setBig(false); if (left > 12000) dismissed = false;
  if (trial && left < -20000) endTrial(); return left;
}
function endTrial() { trial = false; shift = 0; show = 0; state = ''; F.length = 0; dismissed = true; setBig(false); $('nyTry').disabled = false; box.classList.remove('proba'); }
function tryOut() { if (trial) return; trial = true; dismissed = false; box.classList.add('proba'); shift = T0 - 10200 - Date.now(); F.length = 0; show = 0; $('nyTry').disabled = true; if (!document.fullscreenElement) setBig(true); kick(); }
$('nyTry').onclick = tryOut; $('nyClose').onclick = () => { if (trial) return endTrial(); dismissed = true; setBig(false); }; addEventListener('keydown', e => { if (e.key === 'Escape' && big) $('nyClose').click(); });
const fb = $('nyFull'); if (!box.requestFullscreen) fb.remove(); else { fb.onclick = () => document.fullscreenElement === box ? document.exitFullscreen() : box.requestFullscreen().catch(() => {}); document.addEventListener('fullscreenchange', async () => { const on = document.fullscreenElement === box; box.classList.toggle('full', on); fb.querySelector('b').textContent = on ? 'Zamknij pełny ekran' : 'Pełny ekran'; setTimeout(size, 80); try { if (on && navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); else if (wake) { wake.release(); wake = null; } } catch (e) {} }); }

// ── Pętla: cyfry i scena tylko wtedy, gdy licznik widać ─────
let raf = 0, last = 0, seen = true, slow = 0; const kick = () => { if (!raf) raf = requestAnimationFrame(loop); }, visible = () => big || document.fullscreenElement === box || (seen && box.offsetParent !== null && !other());
function loop(ts) {
  raf = 0; if (document.hidden) { last = 0; return; } if (!visible()) { last = 0; return; } kick(); const raw = last ? ts - last : 16, dt = Math.min(.1, raw / 1000), left = tick(); last = ts;
  if (!ok || (calm && ts - drawn < 1000)) return; drawn = ts; if (raw < 400) { slow = raw > 36 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24 && q > .5) { q *= .8; slow = 0; size(); } } draw(dt, left);
}
let drawn = -1e9;
if ('IntersectionObserver' in window) new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) kick(); }, { rootMargin: '80px' }).observe(box);
if ('ResizeObserver' in window) new ResizeObserver(() => { size(); kick(); }).observe(box); addEventListener('resize', size, { passive: true });
document.addEventListener('visibilitychange', kick); setInterval(() => { if (document.hidden) return; const l = T0 - now(); if (!raf || !visible()) { if (l < 10300 && l > -4000) tick(); kick(); } }, 250);       // pilnuje północy także w innej zakładce
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; box.classList.add('bez3d'); });
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => { try { init(); } catch (e) { console.warn('[CHRONOSFERA] sylwester:', e); ok = false; } if (!ok) box.classList.add('bez3d'); tick(); size(); kick(); });
window.chronosNY = { proba: tryOut, koniec: endTrial, F, shell, tick, draw, size, get ok() { return ok; }, get stan() { return state; }, set shift(x) { shift = x; }, T0, stop() { cancelAnimationFrame(raf); raf = 1; }, LIST };
})();
