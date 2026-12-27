/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — tło strony i animacja wejścia
   Krawędź Ziemi nocą, wschód Słońca pod tytułem i prawdziwe niebo.
   · czysty WebGL2, bez bibliotek: jeden prostokąt (Ziemia, atmosfera, Droga Mleczna) i jedna porcja gwiazd
   · gwiazdy z katalogu HYG stoją tak, jak teraz nad miejscem, w którym jest odwiedzający (strona wschodnia)
   · po przewinięciu Ziemia znika pod ekranem i zostaje samo, dużo lżejsze niebo
   Wczytywany zaraz po #fxSplash, żeby pierwsza klatka pojawiła się przed resztą strony.
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const H = document.documentElement, $ = id => document.getElementById(id), RAD = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, eOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), BASE = (document.currentScript.src || '').replace(/js\/niebo\.js.*$/, '');
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const LOW = Math.min(innerWidth, innerHeight) < 620 || /Android|iPhone|iPad/i.test(navigator.userAgent);

const cv = document.createElement('canvas'); cv.id = 'niebo'; cv.setAttribute('aria-hidden', 'true'); cv.setAttribute('data-nohd', '');
const splash = $('fxSplash'); splash.parentNode.insertBefore(cv, splash);
let gl = null; try { gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) {}
const plain = () => { H.classList.remove('niebo', 'wstep', 'wstep-ui', 'wstep-okna'); H.classList.add('niebo-brak'); cv.remove(); };       // bez WebGL: zostają dawne gwiazdy
if (!gl) { plain(); return; }

// ── Programy ────────────────────────────────────────────────
const VQ = `#version 300 es
in vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}`;
const FQ = `#version 300 es
precision highp float;in vec2 v;out vec4 O;
uniform vec2 T;uniform vec2 P;uniform vec2 E;uniform vec2 yw;uniform float h;uniform float ek;uniform vec3 L;uniform float sv;uniform float mw;uniform float k;uniform float t;uniform float px;uniform mat3 G;uniform mat3 C;uniform float dim;uniform float nd;uniform float ui;uniform float yb;
uniform sampler2D nig;uniform sampler2D clo;uniform sampler2D mil;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec3 turn(vec3 c,vec2 a){return vec3(c.x,c.y*a.x+c.z*a.y,-c.y*a.y+c.z*a.x);}
vec3 yaw(vec3 c,vec2 a){return vec3(c.x*a.x+c.z*a.y,c.y,-c.x*a.y+c.z*a.x);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec3 c=normalize(vec3(v*T,1.)),d=yaw(turn(c,P),yw),o=vec3(0.);
 // Droga Mleczna i delikatna barwa głębi
 vec3 g=G*d;vec2 mu=vec2(.5+atan(-g.z,g.x)*.15915494,.5+asin(clamp(g.y,-1.,1.))*.31830989);vec2 z1=vec2(.0011,.0022);vec3 m=(textureLod(mil,mu,0.).rgb*2.+textureLod(mil,mu+z1,0.).rgb+textureLod(mil,mu-z1,0.).rgb+textureLod(mil,mu+vec2(z1.x,-z1.y),0.).rgb+textureLod(mil,mu-vec2(z1.x,-z1.y),0.).rgb)/6.;m*=m;
 vec3 bg=vec3(.0018,.0025,.0062)+vec3(.0028,.0052,.0150)*smoothstep(-.9,.9,v.y+.35*v.x)+vec3(.0085,.0035,.0145)*pow(clamp(.5-.42*v.y+.38*v.x,0.,1.),3.);
 o=(bg+m*mw)*dim;
 if(ek>0.){
  vec3 e=yaw(turn(c,E),yw);vec3 s=vec3(0.,1.+h,0.);float b=dot(s,e);vec3 q=s-e*b;float r=length(q),a=r-1.,ds=max(-b,.02),w=px*ds;
  float cov=b<0.?clamp(.5-a/w,0.,1.):0.;float mu0=dot(e,L);float fw=max(mu0,0.);vec3 qn=q/r;float cl=dot(qn,L);
  // poświata nad krawędzią
  if(b<0.){float A=max(a,0.),H=.0088;float x=exp(-A/H)+.20*exp(-A/(H*3.1));float hu=clamp(smoothstep(-.07,.20,cl)+smoothstep(H*.30,H*2.3,A),0.,1.);
   vec3 z=mix(mix(vec3(1.,.30,.07),vec3(1.,.70,.42),smoothstep(0.,.42,hu)),vec3(.20,.47,1.),smoothstep(.32,.92,hu));
   float az=smoothstep(-.30,.06,cl)*(.22+.55*smoothstep(.2,1.,fw)+3.2*pow(fw,14.)+7.*pow(fw,120.));z=z*az*k;z+=(vec3(.05,.20,.12)*.045+vec3(.03,.06,.15)*.10)*(exp(-pow((A-H*2.7)/(H*.65),2.))+x*.7);o=o*(1.-.85*x*smoothstep(0.,.6,az*k))+z*x*(1.-cov);}
  if(cov>0.){
   float dd=max(b*b-((1.+h)*(1.+h)-1.),0.);vec3 N=normalize(s+e*(-b-sqrt(dd)));vec3 n=C*N;vec2 u=vec2(.5+atan(-n.z,n.x)*.15915494,.5+asin(clamp(n.y,-1.,1.))*.31830989);
   float dn=dot(N,L),D=-b-sqrt(dd),gz=clamp(-dot(N,e),0.,1.);vec2 ux=u*vec2(2.,1.);
   float cloud=textureLod(clo,u+vec2(t*.000004,0.),0.).r;float n1=vn(ux*900.),n2=vn(ux*2600.);cloud=smoothstep(.12,.95,cloud+(n1-.5)*.22+(n2-.5)*.13);
   float ci=textureLod(nig,u,0.).r;float f1=vn(ux*9000.),f2=vn(ux*3300.),nr=1.-smoothstep(.5,1.5,D);float gr=mix(1.,.22+3.4*pow(f1,3.)*(.35+1.3*f2),nr*.8);float rd=1.-ui*.90*smoothstep(yb,yb-.26,v.y);
   vec3 p=vec3(.0010,.0017,.0042)+vec3(.0040,.0056,.0110)*cloud;p+=pow(ci,1.6)*mix(vec3(1.,.52,.20),vec3(1.,.78,.52),smoothstep(.3,.9,ci))*gr*1.55*rd*(1.-.7*cloud)*(1.-smoothstep(-.12,.02,dn))*smoothstep(.03,.22,gz);
   float day=smoothstep(-.055,.16,dn);vec3 sc=mix(vec3(1.,.34,.10),vec3(1.,.86,.72),smoothstep(-.02,.20,dn));p+=sc*day*(vec3(.010,.022,.055)+cloud*.62*(.6+.8*n1))*k;
   float f=pow(1.-gz,5.);p+=mix(vec3(1.,.33,.09),vec3(.24,.48,1.),smoothstep(-.06,.16,dn))*f*smoothstep(-.20,.10,dn)*(.35+.9*pow(fw,20.))*k*1.1;p+=vec3(.020,.040,.095)*f*.30;
   o=mix(o,p,cov);}
  // Słońce: tarcza, poświata i cienka smuga wzdłuż horyzontu
  float an=acos(clamp(mu0,-1.,1.));float disc=smoothstep(.0118,.0098,an)*(1.-cov);o+=vec3(1.,.90,.74)*disc*26.*k;
  vec2 pd=vec2(e.x/max(e.z,.05)-L.x/max(L.z,.05),e.y/max(e.z,.05)-L.y/max(L.z,.05));float gl0=exp(-an*46.)*1.5+exp(-an*13.)*.26+exp(-an*4.4)*.036;
  float st=exp(-abs(pd.y)*150.)*exp(-abs(pd.x)*3.4)*.42;float ry=pow(.5+.5*cos(atan(pd.y,pd.x)*6.+.6),40.)*exp(-an*15.)*.13;o+=(vec3(1.,.76,.48)*gl0+vec3(.75,.80,1.)*st+vec3(1.,.86,.68)*ry)*sv;
 }
 o=aces(o*1.02);o=mix(o*12.92,1.055*pow(max(o,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,o));
 o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453+nd)-.5)*.012;O=vec4(o,1.);}`;
const VS = `#version 300 es
in vec2 p;in vec3 a;in vec3 b;uniform mat3 S;uniform vec2 T;uniform vec2 P;uniform vec2 E;uniform vec2 yw;uniform float h;uniform float ek;uniform float D0;uniform float D1;uniform vec2 rs;uniform float dp;uniform float t;uniform float gain;uniform float px;out vec2 q;out vec3 c;out float ln;
vec3 view(vec3 w,vec2 A){vec3 y=vec3(w.x*yw.x-w.z*yw.y,w.y,w.x*yw.y+w.z*yw.x);return vec3(y.x,y.y*A.x-y.z*A.y,y.y*A.y+y.z*A.x);}
vec3 bv(float x){return x<.4?mix(vec3(.60,.73,1.),vec3(.97,.97,1.),clamp((x+.3)/.7,0.,1.)):x<.9?mix(vec3(.97,.97,1.),vec3(1.,.86,.62),(x-.4)/.5):mix(vec3(1.,.86,.62),vec3(1.,.58,.32),clamp((x-.9)/.9,0.,1.));}
void main(){float d=exp2(b.x/2000.);vec3 w=S*(a*d);vec3 fd=vec3(0.,.42,.9075);vec3 w0=w+fd*D0,w1=w+fd*D1;float r0=max(length(w0),.05);vec3 u=w0/r0,V0=view(u,P),V1=view(normalize(w1),P);
 float m=b.y/1000.+5.*log(r0/32.616)/2.302585;float f=pow(10.,-.4*(m-3.35))*gain;float sy=step(3500.,b.z);if(sy>.5)f*=smoothstep(1.,60.,D0)*smoothstep(0.,26.,D1-D0+18.);float al=u.y;f*=1.+.16*sin(t*(1.7+fract(float(gl_InstanceID)*.618)*2.6)+float(gl_InstanceID)*2.4)*smoothstep(.95,.1,al);
 gl_Position=vec4(9.,9.,0.,1.);q=p;c=vec3(0.);ln=0.;if(V0.z<.05||V1.z<.05)return;
 if(ek>0.){vec3 y=vec3(V0.x,V0.y*E.x+V0.z*E.y,-V0.y*E.y+V0.z*E.x);float bb=(1.+h)*y.y;if(bb<0.){float rr=length(vec3(0.,1.+h,0.)-y*bb)-1.;if(rr<.002)return;f*=smoothstep(.002,.030,rr);}}
 vec2 s0=V0.xy/V0.z/T,s1=V1.xy/V1.z/T;vec2 e=(s0-s1)*rs*.5;float l=length(e);float r=clamp(.98+.80*pow(f,.34),.98,3.3)*dp;vec2 ax=l>.5?e/l:vec2(1.,0.),ay=vec2(-ax.y,ax.x);l=min(l,rs.y*.42);ln=l/r;
 vec2 o=ax*(p.x*r*1.9+(p.x<0.?-l:0.))+ay*p.y*r*1.9;q=vec2(p.x<0.?p.x*(1.+l/(r*1.9)):p.x,p.y);gl_Position=vec4(s0+o/(rs*.5),0.,1.);c=(sy>.5?vec3(.72,.84,1.):bv(b.z/1000.))*min(f*1.5/(1.+r*r/dp/dp*.35),5.)/(1.+ln*.10)*mix(.42,1.,smoothstep(.5,.75,gain));}`;
const FS = `#version 300 es
precision highp float;in vec2 q;in vec3 c;in float ln;out vec4 O;void main(){float x=q.x>0.?q.x:min(0.,q.x+ln/1.9);float r=x*x+q.y*q.y;float tail=q.x<0.?mix(1.,clamp(1.+q.x/(1.+ln/1.9),0.,1.),step(.4,ln)):1.;float k=exp(-r*7.5)+.16*exp(-r*2.2)*max(1.-sqrt(r),0.);O=vec4(min(c*k*tail,vec3(1.)),1.);}`;
const mkP = (a, b) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]].forEach(q => { const s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(p, s); p.s = (p.s || []).concat(s); }); gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'a'); gl.bindAttribLocation(p, 2, 'b'); gl.linkProgram(p); return p; };
const pq = mkP(VQ, FQ), ps = mkP(VS, FS); let U = null, W = null;
const names = p => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[CHRONOSFERA] niebo:', p.s.map(s => gl.getShaderInfoLog(s)).join(' ')); return null; } const o = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; o[k] = gl.getUniformLocation(p, k); } return o; };
const quad = gl.createBuffer(), va = gl.createVertexArray(), vs = gl.createVertexArray(), sb = gl.createBuffer(); let count = 0;
gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.bindVertexArray(vs); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.SHORT, true, 12, 0); gl.vertexAttribDivisor(1, 1); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.SHORT, false, 12, 6); gl.vertexAttribDivisor(2, 1); gl.bindVertexArray(null);

// ── Pliki ───────────────────────────────────────────────────
const need = {}; const tex = (i, f, one) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(q => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]));
  need[f] = new Promise(ok => { const im = new Image(); im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { if (gl.isContextLost()) return ok(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); if (one) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); wake(1); ok(); }); }; im.onerror = () => ok(); im.src = BASE + f; }); };
let base = null;
need.stars = fetch(BASE + 'img/tlo/gwiazdy.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => { base = new Int16Array(b); starData(); }).catch(() => {});
// planety dokładamy do tej samej porcji co gwiazdy
let plan = [], dust = new Int16Array(0); function starData() { if (!base) return; const a = new Int16Array(base.length + (plan.length + dust.length / 6) * 6); a.set(base); a.set(dust, base.length + plan.length * 6); plan.forEach((p, i) => { const l = 13.3; a.set([p.v[0] * 32767, p.v[1] * 32767, p.v[2] * 32767, l * 2000, (p.m - 5 * Math.log10(Math.pow(2, l) / 32.616)) * 1000, p.c * 1000], base.length + i * 6); }); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); count = a.length / 6; wake(1); }

// ── Gdzie i kiedy: układ horyzontu odwiedzającego ───────────
let me = [52.23, 21.01]; try { const o = JSON.parse(store('chronos_location_v1') || 'null'); if (o && isFinite(o.lat) && isFinite(o.lon)) me = [o.lat, o.lon]; } catch (e) {}
const SM = new Float32Array(9), GM = new Float32Array(9), CM = new Float32Array(9), gst = ms => ((280.46061837 + 360.98564736629 * (ms / 86400000 + 2440587.5 - 2451545)) % 360) * RAD;
const up = (la, lo) => { la *= RAD; return [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const frame = (la, lo) => { const u = up(la, lo), e = [-Math.sin(lo), 0, -Math.cos(lo)], n = cross(u, e); return { u, e, s: n.map(x => -x) }; };       // prawo = południe, góra = zenit, przód = wschód
const dir = (ra, de) => up(de, ra * RAD), GX = dir(266.405, -28.936), GY = dir(192.859, 27.128), GZ = cross(GX, GY).map(x => -x);
let F = null, skyAt = -1e9; function place() {
  try { if (typeof sunLat !== 'undefined' && sunLat != null) me = [sunLat, sunLon]; } catch (e) {}
  F = frame(me[0], me[1] * RAD + gst(Date.now())); const r = [F.s, F.u, F.e]; for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) SM[c * 3 + i] = r[i][c];
  [GX, GY, GZ].forEach((g, i) => { r.forEach((b, c) => { GM[c * 3 + i] = g[0] * b[0] + g[1] * b[1] + g[2] * b[2]; }); });
}
// kamera nad Ziemią stoi na zachód od odwiedzającego, więc jego okolica leży przed nami
function ground(t) { const f = frame(clamp(me[0], -62, 62) - 1.5, (me[1] - 13 + 5 * Math.sin(t / 95)) * RAD); [f.s, f.u, f.e].forEach((b, c) => { for (let i = 0; i < 3; i++) CM[c * 3 + i] = b[i]; }); }
const altAz = v => { const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x = -d(v, F.s), y = d(v, F.e); return [Math.asin(clamp(d(v, F.u), -1, 1)) / RAD, Math.atan2(y, x) / RAD]; };
const BRIGHT = [['Syriusz', 101.29, -16.72, -1.4], ['Kanopus', 95.99, -52.7, -.7], ['Arktur', 213.92, 19.18, 0], ['Wega', 279.23, 38.78, 0], ['Kapella', 79.17, 46, .1], ['Rigel', 78.63, -8.2, .1], ['Procjon', 114.83, 5.22, .4], ['Betelgeza', 88.79, 7.41, .5], ['Achernar', 24.43, -57.24, .5], ['Altair', 297.7, 8.87, .8], ['Aldebaran', 68.98, 16.51, .9], ['Antares', 247.35, -26.43, 1], ['Spika', 201.3, -11.16, 1], ['Polluks', 116.33, 28.03, 1.1], ['Fomalhaut', 344.41, -29.62, 1.2], ['Deneb', 310.36, 45.28, 1.25], ['Regulus', 152.09, 11.97, 1.4], ['Kastor', 113.65, 31.89, 1.6], ['Plejady', 56.75, 24.12, 1.3], ['Dubhe', 165.93, 61.75, 1.8], ['Alkaid', 206.89, 49.31, 1.9], ['Alfard', 141.9, -8.66, 2], ['Denebola', 177.26, 14.57, 2.1], ['Algieba', 154.99, 19.84, 2.2]];
function planets() {
  const f = window.__chronos3D && window.__chronos3D.planetPos; if (!f) return; const ms = Date.now(), z = f('Ziemia', ms), e = 23.4393 * RAD; plan = [];
  [['Wenus', -4.4, .3], ['Mars', -1.52, 1.3], ['Jowisz', -9.4, .6], ['Saturn', -8.9, .8]].forEach(q => { const p = f(q[0], ms), x = p.x - z.x, y = p.y - z.y, w = p.z - z.z, r = Math.hypot(x, y, w), Y = y * Math.cos(e) - w * Math.sin(e), Z = y * Math.sin(e) + w * Math.cos(e); plan.push({ n: q[0], v: [x / r, Z / r, -Y / r], m: q[1] + 5 * Math.log10(p.r * r) + (q[0] === 'Wenus' ? .6 : 0), c: q[2] }); }); starData();
}
function caption() {
  const el = $('nieboOpis'); if (!el || !F) return; const L = BRIGHT.map(b => ({ n: b[0], v: dir(b[1], b[2]), m: b[3] })).concat(plan).map(s => { const a = altAz(s.v); s.a = a[0]; s.z = (a[1] + 360) % 360; return s; }).filter(s => s.a > 1.5 && s.a < 24 && Math.abs(s.z - 90) < (innerWidth > innerHeight ? 36 : 16) && s.m < 2.3).sort((a, b) => a.m - b.m).slice(0, 3).map(s => s.n);
  el.textContent = 'Gwiazdy w tle są tam, gdzie teraz na niebie nad Tobą' + (L.length ? '. Na wschodzie: ' + L.join(', ') : '');
}

// ── Kadr ────────────────────────────────────────────────────
const HGT = .235, DIP = Math.acos(1 / (1 + HGT)); let wd = 1, hg = 1, dpr = 1, q = 1, tan = .47, homeY = 300, mx = 0, my = 0, sx = 0, sy = 0;
function size() {
  wd = innerWidth; hg = innerHeight; dpr = Math.min(devicePixelRatio || 1, LOW ? 1.6 : 1.75); const cap = LOW ? 1.15e6 : 2.9e6; if (wd * hg * dpr * dpr > cap) dpr = Math.sqrt(cap / (wd * hg)); dpr *= q;
  const w = Math.round(wd * dpr), h = Math.round(hg * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } tan = Math.tan((wd > hg ? 25 : 30) * RAD); measure(); wake(.5);
}
function measure() { const h = document.querySelector('header'); homeY = h ? clamp(h.getBoundingClientRect().bottom + scrollY - Math.min(34, hg * .04), hg * .25, hg * .72) : hg * .5; }
// ── Animacja wejścia ────────────────────────────────────────
// a: czas [s]; pełna przy pierwszej wizycie, potem krótka (sam wschód Słońca)
const Q = { on: false, a: 0, full: false, end: 4.6, sp: 1, ui: false, okna: false }; let sunK = 1, lit = 1, uiK = 1; const PATH = 420;
// gwiezdny pył na drodze lotu: istnieje tylko w czasie pełnej animacji
function dusty(on) { if (!on || !F) { if (dust.length) { dust = new Int16Array(0); starData(); } return; } const n = LOW ? 900 : 1700; dust = new Int16Array(n * 6);
  for (let i = 0; i < n; i++) { const an = Math.random() * TAU, r = 5 + 62 * Math.sqrt(Math.random()), f = -PATH * 1.02 + Math.random() * PATH * 1.25, c = [Math.cos(an) * r, Math.sin(an) * r * .9075 + f * .42, f * .9075 - Math.sin(an) * r * .42], v = [0, 1, 2].map(k => F.s[k] * c[0] + F.u[k] * c[1] + F.e[k] * c[2]), d = Math.hypot(...v); dust.set([v[0] / d * 32767, v[1] / d * 32767, v[2] / d * 32767, Math.log2(d) * 2000, 1600 + Math.random() * 2600, 4000], i * 6); } starData(); }
function intro(full) { dusty(full); uiK = 0; Q.t0 = performance.now(); Q.on = true; Q.full = full; Q.a = full ? 0 : 2.35; Q.sp = full ? 1 : 1.35; Q.ui = Q.okna = false; H.classList.remove('wstep-koniec'); H.classList.add('wstep', 'wstep-ui', 'wstep-okna'); setLit(0); $('nieboPomin') && ($('nieboPomin').hidden = !full); wake(9); }
function skip() { if (!Q.on || Q.sp > 4) return; Q.sp = 6; }
function setLit(x) { lit = x; H.style.setProperty('--lit', x.toFixed(3)); }
function stepIntro(dt) {
  if (!Q.on) return; Q.a += dt * Q.sp; if (performance.now() - Q.t0 > 8000) Q.a = Math.max(Q.a, Q.end);      // bardzo słaby sprzęt: nie trzymaj strony w animacji
  setLit(smooth(2.7, 3.7, Q.a)); const el = splash; if (el.isConnected && Q.a > .05) { el.classList.add('out'); }
  if (!Q.ui && Q.a > 3.5) { Q.ui = true; H.classList.add('wstep-koniec'); H.classList.remove('wstep-ui'); setTimeout(() => H.classList.remove('wstep-koniec'), 1500); }
  if (Q.a >= Q.end) { Q.on = false; setLit(1); dusty(false); H.classList.remove('wstep'); const b = $('nieboPomin'); if (b) b.hidden = true; setTimeout(() => { H.classList.remove('wstep-okna'); }, Q.full ? 900 : 200); if (el.isConnected) el.remove(); }
}

// ── Rysowanie ───────────────────────────────────────────────
let raf = 0, last = 0, awake = 0, slow = 0, ok = false, T0 = performance.now(), dead = false;
const wake = s => { awake = Math.max(awake, performance.now() + s * 1000); kick(); }, open = () => H.classList.contains('pd-open') || !!document.fullscreenElement, kick = () => { if (!raf && ok && !document.hidden && !dead) raf = requestAnimationFrame(loop); };
function loop(ts) {
  raf = 0; if (document.hidden || dead) { last = 0; return; } raf = requestAnimationFrame(loop); if (open()) { last = 0; return; }
  const y = scrollY, hero = y < hg * 1.1, busy = Q.on || ts < awake, gap = calm ? 900 : busy ? 0 : hero ? 32 : 66; if (last && ts - last < gap - 4) return;
  const raw = last ? ts - last : 16, dt = Math.min(.1, raw / 1000); last = ts;
  if (busy && raw < 400) { slow = raw > 34 ? slow + 1 : Math.max(0, slow - .4); if (slow > 14 && q > .5) { q *= .78; slow = 0; size(); } }
  draw(dt, ts, y);
}
function draw(dt, ts, y) {
  const t = (ts - T0) / 1000; stepIntro(dt); if (ts - skyAt > 30000) { skyAt = ts; place(); } ground(calm ? 0 : t); const e = 1 - Math.exp(-dt * 3); sx += (mx - sx) * e; sy += (my - sy) * e;
  const a = Q.on ? Q.a : 99, rise = eOut((a - (Q.full ? 1.0 : 1.6)) / 2.7), s = y / hg, fl = Q.full && Q.on ? Math.pow(1 - clamp((a - .1) / 2.6, 0, 1), 3) * PATH : 0;
  // krawędź Ziemi na ekranie: przy tytule, a po przewinięciu odpływa pod dolny brzeg
  const Y = mix(hg * 1.45, homeY, rise) + (y > 0 ? Math.pow(s, 1.05) * (hg * 1.25 - homeY) / .95 : 0), ey = (1 - 2 * Y / hg) * tan, ek = Y < hg * 1.22 ? 1 : 0, ps0 = -Math.atan(ey) - sy * .012 + (ek ? 0 : (s - .95) * .055), pt = Math.min(ps0, 1.25), pe = pt - DIP, yw = sx * .016;
  uiK += ((Q.on && !Q.ui ? 0 : 1) - uiK) * (1 - Math.exp(-dt * 2.2)); if (!Q.on && !dt) uiK = 1;
  sunK = smooth(2.3, 4.2, a); const alt = mix(-.115, .0065, sunK) - Math.min(s, 1) * .26, LA = -DIP + alt, L = [0, Math.sin(LA), Math.cos(LA)], sv = smooth(-.013, .008, alt), k = (smooth(-.10, .004, alt) * .92 + .08) * (1 - .55 * smooth(.05, .4, s));
  gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(pq); gl.bindVertexArray(va); gl.disable(gl.BLEND); const asp = wd / hg, tx = tan * asp, black = Q.on && Q.full ? smooth(0, .5, a) : 1;
  gl.uniform2f(U.T, tx, tan); gl.uniform2f(U.P, Math.cos(pt), Math.sin(pt)); gl.uniform2f(U.E, Math.cos(pe), Math.sin(pe)); gl.uniform2f(U.yw, Math.cos(yw), Math.sin(yw)); gl.uniform1f(U.h, HGT); gl.uniform1f(U.ek, ek); gl.uniform3fv(U.L, L); gl.uniform1f(U.sv, sv); gl.uniform1f(U.k, k); gl.uniform1f(U.t, calm ? 0 : t); gl.uniform1f(U.px, 2 * tan / cv.height);
  const far = smooth(.35, 1.2, s); gl.uniform1f(U.ui, uiK); gl.uniform1f(U.yb, 1 - 2 * (Y + 40) / hg); gl.uniform1f(U.mw, .62 * (1 - .58 * far) * (fl > 2 ? 1 - smooth(2, 40, fl) * .6 : 1)); gl.uniform1f(U.dim, black); gl.uniform1f(U.nd, calm ? 0 : t % 1); gl.uniformMatrix3fv(U.G, false, GM); gl.uniformMatrix3fv(U.C, false, CM); gl.uniform1i(U.nig, 0); gl.uniform1i(U.clo, 1); gl.uniform1i(U.mil, 2); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (count) {
    gl.useProgram(ps); gl.bindVertexArray(vs); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform2f(W.T, tx, tan); gl.uniform2f(W.P, Math.cos(pt), Math.sin(pt)); const dp = DIP; gl.uniform2f(W.E, Math.cos(-dp), Math.sin(-dp)); if (W.yw) gl.uniform2f(W.yw, Math.cos(yw), Math.sin(yw));
    gl.uniform2f(W.E, Math.cos(pe), Math.sin(pe)); gl.uniform1f(W.h, HGT); gl.uniform1f(W.ek, ek); gl.uniform1f(W.D0, fl); gl.uniform1f(W.D1, fl > .01 ? fl + Math.min(26, PATH * 3 / 2.6 * Math.pow(1 - clamp((a - .1) / 2.6, 0, 1), 2) * .055) : fl); gl.uniform2f(W.rs, cv.width, cv.height); gl.uniform1f(W.dp, cv.width / wd * (wd < 700 ? .92 : 1)); gl.uniform1f(W.t, calm ? 0 : t); gl.uniform1f(W.gain, black * (1 - .42 * far) * (1 - .25 * sv)); gl.uniformMatrix3fv(W.S, false, SM); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }
  gl.bindVertexArray(null);
}

// ── Start ───────────────────────────────────────────────────
tex(0, 'img/tlo/miasta.webp', 1); tex(1, 'img/tlo/chmury.webp', 1); tex(2, 'img/podroz/niebo-2k.webp');
const first = !store('chronosfera_wstep'), top = () => scrollY < 60;
H.classList.add('niebo'); if (!calm) { H.classList.add('wstep', 'wstep-ui', 'wstep-okna'); setLit(0); }
const limit = new Promise(r => setTimeout(r, 2600)), dom = new Promise(r => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r) : r()), fonts = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))]) : 0;
Promise.all([dom, fonts, Promise.race([Promise.all(Object.values(need)), limit])]).then(() => {
  U = names(pq); W = names(ps); if (!U || !W) { dead = true; return plain(); }
  ok = true; place(); size(); planets(); caption(); if (calm || !top()) { H.classList.remove('wstep', 'wstep-ui', 'wstep-okna'); setLit(1); splash.classList.add('out'); setTimeout(() => splash.remove(), 700); wake(1); }
  else { intro(first); store('chronosfera_wstep', '1'); }
  const h1 = document.querySelector('header h1'); if (h1 && !calm) { h1.title = 'Kliknij, żeby zobaczyć wschód Słońca jeszcze raz'; h1.style.cursor = 'pointer'; h1.addEventListener('click', () => { if (!Q.on) { scrollTo({ top: 0, behavior: 'instant' }); intro(true); } }); }
  const b = $('nieboPomin'); if (b) b.onclick = skip; addEventListener('keydown', () => Q.on && skip()); addEventListener('wheel', () => Q.on && skip(), { passive: true }); addEventListener('touchmove', () => Q.on && skip(), { passive: true });
  if ('ResizeObserver' in window) { const o = document.querySelector('header'); if (o) new ResizeObserver(() => { measure(); wake(.3); }).observe(o); }
  setInterval(() => { place(); caption(); wake(.1); }, 60000); setTimeout(() => { place(); planets(); caption(); }, 4000);
});
addEventListener('resize', size, { passive: true }); addEventListener('scroll', () => wake(.4), { passive: true }); document.addEventListener('visibilitychange', () => { last = 0; kick(); });
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !calm) addEventListener('pointermove', e => { mx = e.clientX / wd * 2 - 1; my = e.clientY / hg * 2 - 1; wake(.6); }, { passive: true });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; plain(); });
window.__niebo = { intro, skip, draw, Q, get q() { return q; }, stop() { dead = true; cancelAnimationFrame(raf); raf = 0; }, get homeY() { return homeY; }, get plan() { return plan; } };
})();
