/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — Międzynarodowa Stacja Kosmiczna na żywo w 3D
   Trzy kamery: cała Ziemia, przy stacji, z okna Kopuły. Suwak pokazuje następne 110 minut.
   · położenie: issPosAt() ze strony (elementy TLE + spłaszczenie Ziemi i opór powietrza)
   · Ziemia i niebo w układzie równikowym (jednostka 1000 km, +Y = biegun), stacja w metrach
   · model stacji: js/iss-model.js · gwiazdy, atmosfera, Słońce: js/podroz-sceny.js
   Zmienne ze strony: issPosAt, issPass, sunLat, sunLon, _issTLE
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const K = window.__chronos3D && window.__chronos3D.kit, $ = id => document.getElementById(id);
if (!K || !$('issView')) return;
const { View, clamp, mix, smooth, pl, setText, setHTML, RAD, TAU, REDUCED } = K, BASE = (document.currentScript.src || '').replace(/js\/iss\.js.*$/, ''), SPAN = 110, RE = 6.371, M1 = 1e-6;
const script = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = BASE + 'js/' + f; s.onload = ok; s.onerror = () => no(new Error('nie wczytano ' + f)); document.head.appendChild(s); });
const need = () => Promise.all([window.PodrozSceny || script('podroz-sceny.js?v=3'), window.ChronosISS || script('iss-model.js?v=1')]);

// ── Astronomia ──────────────────────────────────────────────
const gst = ms => { const d = ms / 86400000 + 2440587.5 - 2451545, T = d / 36525; return ((280.46061837 + 360.98564736629 * d + 0.000387933 * T * T) % 360) * RAD; };
function sunDir(ms, v) {
  const n = ms / 86400000 + 2440587.5 - 2451545, g = (357.528 + 0.9856003 * n) * RAD, l = (280.460 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = (23.439 - 4e-7 * n) * RAD;
  return v.set(Math.cos(l), Math.sin(e) * Math.sin(l), -Math.cos(e) * Math.sin(l));
}
// kierunek od środka Ziemi do punktu na mapie, obrócony razem z Ziemią
const dirAt = (la, lo, g, v) => { la *= RAD; lo = lo * RAD + g; return v.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)); };

const NOISE_E = `
uniform sampler2D day;uniform sampler2D nig;uniform sampler2D clo;uniform sampler2D sk;uniform vec3 L;uniform float cs;uniform float ck;uniform float gk;uniform float nk;uniform vec3 fp;uniform float fa;uniform float fk;uniform vec3 us;uniform float uk;uniform float ut;uniform float px;
varying vec2 q;varying vec3 w;varying vec3 n;varying vec3 o0;
float cl(vec2 a,float near,vec4 dt,vec4 d2){float c=texture2D(clo,a+(dt.rg-.5)*.0008*near+(d2.rg-.5)*.0010*near).r;return smoothstep(.10,.90,c+((dt.b-.5)*.26+(d2.b-.5)*.22)*near*smoothstep(.04,.35,c));}
void main(){
 vec3 N=normalize(n),V=normalize(cameraPosition-w);float d=dot(N,L),D=distance(cameraPosition,w);float near=1.-smoothstep(.7,4.5,D);
 vec3 Ea=normalize(vec3(N.z,0.,-N.x)),No=cross(N,Ea);float cl0=max(length(N.xz),.12);vec2 sl=vec2(dot(L,Ea)/(cl0*6.2832),dot(L,No)/3.1416)/max(d+.25,.22);
 vec4 dt=texture2D(sk,q*vec2(2.,1.)*64.),d2=texture2D(sk,q.yx*vec2(1.,2.)*17.+.31),d3=texture2D(sk,q*vec2(2.,1.)*260.);vec3 k=texture2D(day,q).rgb;
 float sea=smoothstep(.015,.085,k.b-k.r);k=pow(k,vec3(1.08))*(1.+(1.-sea)*near*((dt.b-.45)*.55+(d2.b-.45)*.35+(d3.b-.45)*.35));k=mix(k*vec3(1.14,1.05,.86),k*vec3(.62,.74,.66)+vec3(.001,.008,.014),sea);
 vec2 cu=q+vec2(cs,0.);float c=cl(cu,near,dt,d2)*ck,c1=cl(cu+sl*.0018,near,dt,d2)*ck,sh=texture2D(clo,cu+sl*.0011).r*ck;
 float l=smoothstep(-.10,.95,d)*1.04;vec3 sun=mix(vec3(1.,.40,.15),vec3(1.,.97,.92),smoothstep(-.03,.30,d));
 vec3 g=(1.-sea)*near*vec3((dt.rg-.5)*.5+(d3.rg-.5)*.35,0.);float rl=clamp(1.+dot(g.xy,vec2(dot(L,Ea),dot(L,No)))*2.2,.3,1.8);
 vec3 o=k*(1.-.60*sh*smoothstep(-.02,.2,d))*l*rl*sun*1.62;
 vec3 Nw=normalize(N+(Ea*(d3.r-.5)+No*(d3.g-.5))*.05*near+(Ea*(d2.r-.5)+No*(d2.g-.5))*.04);vec3 H=normalize(L+V);float hs=max(dot(Nw,H),0.);
 o+=sun*(pow(hs,420.)*1.5+pow(hs,70.)*.16+pow(hs,14.)*.018)*sea*(1.-c)*smoothstep(-.02,.2,d);
 float sf=clamp(.88-(c1-c)*.85+(dt.b-.5)*.24*near,.35,1.25);o=mix(o,vec3(1.)*l*sun*1.42*sf,c*.96);
 vec3 ci=texture2D(nig,q).rgb;float ld=max(ci.r-.012,0.);float n1=vn(vec3(q*vec2(44000.,22000.),2.)),n2=vn(vec3(q*vec2(15000.,7500.),5.)),n3=vn(vec3(q*vec2(90000.,45000.),8.));
 float gr=mix(1.,.05+15.*pow(n1,4.)*(.25+1.5*n2*n2)*(.35+1.3*n3),near*.92);float nt=1.-smoothstep(-.17,-.01,d);
 o+=pow(ld,1.42)*mix(vec3(1.,.56,.22),vec3(1.,.82,.58),smoothstep(.2,.8,ld*gr))*mix(5.2,2.7,near)*gr*nt*nk*(1.-.75*c);
 o+=(vec3(.0022,.0036,.0072)*(.6+k*5.)+vec3(.0085,.0115,.019)*c*sf)*(1.-smoothstep(-.2,.05,d));
 float f=pow(clamp(1.-dot(N,V),0.,1.),3.2);o=mix(o,mix(vec3(1.,.36,.12),vec3(.30,.55,1.),smoothstep(-.10,.24,d))*smoothstep(-.26,.16,d)*.90,f*mix(.42,.80,smoothstep(1.5,9.,D)));
 if(gk>0.){vec2 a=vec2(atan(-o0.z,o0.x),asin(clamp(normalize(o0).y,-1.,1.)))*57.29578/15.;vec2 e=abs(fract(a-.5)-.5),fw=vec2(px*D/(RE_*.2618));fw.x/=cl0;vec2 li=1.-smoothstep(fw*.6,fw*1.5,e);float eq=1.-smoothstep(fw.y*.8,fw.y*1.8,abs(a.y));o+=(vec3(.35,.60,1.)*max(li.x*step(.1,cl0),li.y)*.085+vec3(1.,.8,.4)*eq*.14)*gk;}
 if(fk>0.){float a=acos(clamp(dot(N,fp),-1.,1.)),fw=px*D/RE_*1.6;float r=smoothstep(fa+fw,fa,a);o+=vec3(.16,.95,.50)*(r*.006*(1.+1.5*a/fa)+(1.-smoothstep(fw*.7,fw*1.7,abs(a-fa)))*.34)*fk;}
 if(uk>0.){float a=acos(clamp(dot(N,us),-1.,1.)),fw=px*D/RE_;float ph=fract(ut*.4);float s=fw*mix(6.,26.,ph);o+=vec3(1.,.78,.32)*((1.-smoothstep(fw*4.,fw*5.2,a))*2.2+(1.-smoothstep(fw,fw*2.,abs(a-s)))*(1.-ph)*1.3)*uk;}
 gl_FragColor=vec4(o,1.);}`;

// ── Obraz końcowy: poświata i mapowanie tonów ───────────────
const VSQ = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DOWN = 'uniform sampler2D s;uniform vec2 p;uniform float th;varying vec2 v;vec3 g(vec2 o){return min(texture2D(s,v+p*o).rgb,vec3(30.));}void main(){vec3 a=(g(vec2(0.))*4.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))/8.;if(th>0.){float l=max(a.r,max(a.g,a.b));a*=smoothstep(th*.5,th*1.6,l);}gl_FragColor=vec4(a,1.);}';
const UP = 'uniform sampler2D s;uniform sampler2D b;uniform vec2 p;varying vec2 v;void main(){vec3 a=(texture2D(s,v+p*vec2(-1.,0.)).rgb+texture2D(s,v+p*vec2(1.,0.)).rgb+texture2D(s,v+p*vec2(0.,-1.)).rgb+texture2D(s,v+p*vec2(0.,1.)).rgb)*2.+texture2D(s,v+p*vec2(-1.,-1.)).rgb+texture2D(s,v+p*vec2(1.,-1.)).rgb+texture2D(s,v+p*vec2(-1.,1.)).rgb+texture2D(s,v+p*vec2(1.,1.)).rgb;gl_FragColor=vec4(texture2D(b,v).rgb+a/12.*.92,1.);}';
const FIN = `uniform sampler2D A;uniform sampler2D bl;uniform float bk;uniform float ex;uniform float vg;uniform float t;varying vec2 v;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 c=v-.5;vec3 a=texture2D(A,v).rgb*ex+texture2D(bl,v).rgb*bk*ex;a*=1.-vg*smoothstep(.12,.62,dot(c,c));a=aces(a*.82);a=mix(a*12.92,1.055*pow(max(a,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,a));
 a+=(fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;gl_FragColor=vec4(a,1.);}`;

function build(box) {
  const T = window.THREE, P = window.PodrozSceny._, lo = Math.min(innerWidth, innerHeight) < 620 || /Android|iPhone|iPad/i.test(navigator.userAgent), hi = !lo && (navigator.deviceMemory || 8) >= 8;
  const V3 = (x, y, z) => new T.Vector3(x || 0, y || 0, z || 0), v = x => ({ value: x });
  let mode = 'globe', fly = null, follow = true, touchAt = -1e9, off = 0, fast = false, names = true, clouds = true, grid = false, places = null, ready = false, scrub = false;
  const small = () => V.W < 700, port = () => Math.max(1, 1.25 / (V.W / V.H));
  const MODE = {
    globe: { fov: 40, th: 0, ph: .3, dist: 0, phMin: -1.45, phMax: 1.45, min: () => 8.4, max: () => 44, home: () => 20.5 * Math.min(1.75, port()) },
    station: { fov: 44, th: 2.45, ph: .24, dist: 0, phMin: -1.35, phMax: 1.45, min: () => 34, max: () => 420, home: () => 132 * Math.min(1.7, port()) },
    cupola: { fov: 66, th: -.16, ph: -.98, dist: 0, phMin: -1.5, phMax: -.12, min: () => 26, max: () => 84, home: () => small() ? 82 : 70 }
  };
  const V = new View(box, $('issCanvas'), $('issLabels'), {
    fov: 40, th: 0, ph: .3, phMin: -1.45, phMax: 1.45, far: 2400, minDist: () => MODE[mode].min(), maxDist: () => MODE[mode].max(),
    idleFps: () => mode === 'globe' ? 30 : 60, lift: () => fsOn() ? 40 : V && V.W < 700 ? 0 : 52, onResize: () => sizeRT(), onDrag: () => { touchAt = performance.now(); if (mode === 'globe' && follow) setFollow(false); hint(); }, update, late, click, hover
  });
  const R = V.renderer; R.toneMapping = T.NoToneMapping; R.autoClear = false; R.debug.checkShaderErrors = false;
  const scene = V.scene, cam = V.cam, ss = new T.Scene(), camS = new T.PerspectiveCamera(44, 1, .2, 900);

  // ── Tekstury ────────────────────────────────────────────────
  const tex = (f, cb, o) => new T.TextureLoader().load(BASE + 'img/podroz/' + (lo ? f === 'skala.webp' ? 'skala-1k.webp' : f.replace(/^(chmury|niebo)-4k/, '$1-2k') : f), t => { o = o || {}; if (!o.linear) t.colorSpace = T.SRGBColorSpace; t.anisotropy = lo ? 4 : 12; if (o.rep) t.wrapS = t.wrapT = T.RepeatWrapping; if (o.repX) t.wrapS = T.RepeatWrapping; R.initTexture(t); cb(t); V.wake(1); }, undefined, () => console.warn('[ISS] brak tekstury', f));
  const G = { T, R, rs: 1, lo, hi, tex, bin: f => fetch(BASE + 'img/podroz/' + f).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }), clamp, mix, smooth, REDUCED };

  // ── Ziemia, atmosfera, gwiazdy, Słońce ──────────────────────
  const blk = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blk.needsUpdate = true;
  const L = V3(1, 0, 0), eu = { day: v(blk), nig: v(blk), clo: v(blk), sk: v(blk), L: v(L), cs: v(0), ck: v(1), gk: v(0), nk: v(1), fp: v(V3(0, 1, 0)), fa: v(.3), fk: v(1), us: v(V3(0, 1, 0)), uk: v(0), ut: v(0), px: v(.001) };
  const earth = new T.Mesh(new T.SphereGeometry(RE, lo ? 200 : 400, lo ? 120 : 220), new T.ShaderMaterial({ defines: P.OCT(G), uniforms: eu, vertexShader: 'varying vec2 q;varying vec3 w;varying vec3 n;varying vec3 o0;void main(){q=uv;o0=position;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: P.NOISE + NOISE_E.replace(/RE_/g, RE.toFixed(3)) })); scene.add(earth);
  const at = P.atmosphere(G, scene, RE, { H: .030, day: '#3f86ff', set: '#ff6a24', k: 1.5, top: 1.10 }); at.u.L.value = L;
  tex('ziemia-4k.webp', t => { eu.day.value = t; ready = true; if (hi) setTimeout(() => tex('ziemia-8k.webp', b => { eu.day.value = b; t.dispose(); }), 2500); });
  tex('noc-4k.webp', t => { eu.nig.value = t; if (hi) setTimeout(() => tex('noc-8k.webp', b => { eu.nig.value = b; t.dispose(); }), 4500); });
  tex('chmury-4k.webp', t => { eu.clo.value = t; }, { linear: 1, repX: 1 }); tex('skala.webp', t => { eu.sk.value = t; }, { linear: 1, rep: 1 });
  const nb = P.sky(G, scene, 1500, .085), sun = P.sunStar(G, scene, 1200, .85);
  // zorza: kilka cienkich warstw nad kołem podbiegunowym, świeci tylko po nocnej stronie
  const auU = { t: v(0), L: v(L), k: v(1) }, auG = new T.Group(); scene.add(auG);
  for (let s = 0; s < 2; s++) for (let i = 0; i < (lo ? 7 : 14); i++) { const f = i / (lo ? 6 : 13), th0 = 13 * RAD, g = new T.SphereGeometry(RE + .098 + f * .17, 128, 14, 0, TAU, s ? Math.PI - th0 - 15 * RAD : th0, 15 * RAD); const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: Object.assign({ f: v(f), n: v(1 / (lo ? 7 : 14)) }, auU), side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, defines: P.OCT(G),
    vertexShader: 'varying vec3 p;varying vec3 w;void main(){p=normalize(position);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: P.NOISE + `uniform float t;uniform float f;uniform float n;uniform float k;uniform vec3 L;varying vec3 p;varying vec3 w;void main(){float d=dot(normalize(w),L);float nt=1.-smoothstep(-.28,-.10,d);if(nt<=0.)discard;float co=degrees(acos(clamp(abs(p.y)/max(length(p),.001),0.,1.))),lo=atan(p.z,p.x);
     float wv=(fbm(vec3(p.xz*5.,t*.05))-.5)*9.+sin(lo*3.+t*.05)*1.1;float a=exp(-pow((co-20.-wv)*1.5,2.))+.55*exp(-pow((co-22.6-wv*.7)*1.9,2.));float ry=.35+1.3*pow(vn(vec3(lo*70.+wv*3.,co*.5,t*.6)),2.);
     vec3 c=mix(vec3(.10,1.,.42),vec3(.75,.16,.55),smoothstep(.35,1.,f))*exp(-f*2.1);gl_FragColor=vec4(c*a*ry*nt*n*k*1.35*smoothstep(13.2,16.,co)*smoothstep(27.8,25.,co),1.);}` })); m.frustumCulled = false; auG.add(m); }
  auG.rotation.set(0, 0, 0); const magT = new T.Quaternion();

  // ── Linie o stałej grubości na ekranie ──────────────────────
  function ribbon(n, w, frag) {
    const g = new T.BufferGeometry(), A = (k, s) => { const a = new T.BufferAttribute(new Float32Array(n * 2 * s), s); g.setAttribute(k, a); return a.array; }, pos = A('position', 3), nx = A('b', 3), sd = A('s', 2), ix = [];
    for (let i = 0; i < n; i++) { for (let j = 0; j < 2; j++) { sd[(i * 2 + j) * 2] = j * 2 - 1; sd[(i * 2 + j) * 2 + 1] = i / (n - 1); } if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setIndex(ix);
    const u = { r: v(new T.Vector2(1, 1)), w: v(w), now: v(.3), k: v(1), L: v(L) }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec3 b;attribute vec2 s;uniform vec2 r;uniform float w;varying vec2 q;varying vec3 p;void main(){q=vec2(s.y,s.x);vec4 h=modelMatrix*vec4(position,1.);p=h.xyz;vec4 a=projectionMatrix*viewMatrix*h,c=projectionMatrix*modelViewMatrix*vec4(b,1.);vec2 d=(c.xy/c.w-a.xy/a.w)*r;d=normalize(d+1e-6);a.xy+=vec2(-d.y,d.x)*s.x*w/r*a.w;gl_Position=a;}', fragmentShader: frag })); m.frustumCulled = false;
    return { m, u, set(f) { for (let i = 0; i < n; i++) { const p = f(i), o = i ? null : null; [0, 1].forEach(j => { const k = (i * 2 + j) * 3; pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z; }); } for (let i = 0; i < n; i++) { const a = Math.min(i, n - 2), k = i * 6; for (let c = 0; c < 3; c++) { const dl = pos[(a + 1) * 6 + c] - pos[a * 6 + c]; nx[k + c] = nx[k + 3 + c] = pos[k + c] + dl; } } g.attributes.position.needsUpdate = g.attributes.b.needsUpdate = true; } };
  }
  const orbit = ribbon(240, 3.4, 'uniform float now;uniform float k;uniform vec3 L;varying vec2 q;varying vec3 p;void main(){float e=exp(-q.y*q.y*5.)*1.15+.18*(1.-abs(q.y));float a=q.x-now;float f=a<0.?.16+.84*exp(a*9.):mix(1.,.34,smoothstep(0.,.62,a));float r=length(p),c=dot(p/r,L);float lit=c>0.?1.:smoothstep(6.36,6.42,r*sqrt(1.-c*c));vec3 o=mix(vec3(.20,.42,1.),vec3(.42,1.,.66),lit);gl_FragColor=vec4(o*e*f*k*1.5*smoothstep(0.,.03,q.x)*smoothstep(1.,.97,q.x),1.);}'); scene.add(orbit.m);
  const track = ribbon(240, 1.9, 'uniform float k;varying vec2 q;varying vec3 p;void main(){float e=1.-smoothstep(.35,1.,abs(q.y));float d=smoothstep(.42,.5,abs(fract(q.x*95.)-.5)*2.);gl_FragColor=vec4(vec3(.95,.80,.42)*e*d*k*.62*(1.-.6*q.x),1.);}'); earth.add(track.m);

  // ── Stacja (osobna scena w metrach) ─────────────────────────
  const S = window.ChronosISS(T, lo); ss.add(S.root);
  const dl = new T.DirectionalLight('#ffffff', 4), hl = new T.HemisphereLight('#1a2030', '#8fb4ff', 1), fl = new T.DirectionalLight('#b4c6ff', .1); ss.add(dl, dl.target, hl, fl); fl.position.set(-30, 40, 60);
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; dl.castShadow = true; dl.shadow.mapSize.set(lo ? 1024 : 2048, lo ? 1024 : 2048); Object.assign(dl.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 260 }); dl.shadow.normalBias = .12; dl.shadow.bias = -.0006;
  const halo = P.sprite(G, scene, '#5dffa0', .5, 1, [.01, .5, 7], true); halo.renderOrder = 6;
  // światła pozycyjne: czerwone na lewej burcie, zielone na prawej, białe błyski
  const nav = [['#ff3020', 53, 0, 0], ['#20ff60', -53, 0, 0], ['#ffffff', 0, -4.6, -42.5]].map((q, i) => { const s = P.sprite(G, ss, q[0], 1, 1, [.10, .10, 9], true); s.position.set(q[1], q[2], q[3]); s.k0 = i; s.c0 = s.material.color.clone(); return s; });

  // ── Bufory obrazu ───────────────────────────────────────────
  const fs = new T.Scene(), fc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; fs.add(quad);
  const sm = (f, u) => new T.ShaderMaterial({ vertexShader: VSQ, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false }), v2 = () => v(new T.Vector2());
  const mD = sm(DOWN, { s: v(null), p: v2(), th: v(0) }), mU = sm(UP, { s: v(null), b: v(null), p: v2() }), mF = sm(FIN, { A: v(null), bl: v(null), bk: v(.05), ex: v(1), vg: v(.5), t: v(0) });
  const rt = (w, h, o) => new T.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), Object.assign({ type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false }, o)), A = rt(2, 2, { depthBuffer: true, samples: lo ? 2 : 4 }), bd = [], bu = []; for (let i = 0; i < 6; i++) { bd.push(rt(2, 2)); if (i < 5) bu.push(rt(2, 2)); }
  function sizeRT() { if (!A) return; const b = R.getDrawingBufferSize(new T.Vector2()); let w = b.x, h = b.y; A.setSize(w, h); for (let i = 0; i < 6; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); bd[i].setSize(w, h); if (i < 5) bu[i].setSize(w, h); } [orbit, track].forEach(o => o.u.r.value.set(V.W, V.H)); solids(); }
  // napisy nie wchodzą pod szklane panele
  function solids() { const b = box.getBoundingClientRect(); V.solid = ['issHud', 'issCams', 'issDock'].map(id => { const r = $(id).getBoundingClientRect(); return [r.left - b.left, r.top - b.top, r.right - b.left, r.bottom - b.top]; }); }
  const pass = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(fs, fc); };
  let globeK = 1, wantPx = 84;
  V.o.draw = () => {
    R.setRenderTarget(A); R.setClearColor(0, 1); R.clear(); R.render(scene, cam); if (S.root.visible) { R.clearDepth(); R.render(ss, camS); }
    const D = mD.uniforms, U = mU.uniforms; let s = A.texture, w = A.width, h = A.height;
    for (let i = 0; i < 6; i++) { D.s.value = s; D.p.value.set(1 / w, 1 / h); D.th.value = i ? 0 : .95; pass(mD, bd[i]); s = bd[i].texture; w = bd[i].width; h = bd[i].height; }
    let up = bd[5]; for (let i = 4; i >= 0; i--) { U.s.value = up.texture; U.b.value = bd[i].texture; U.p.value.set(1 / up.width, 1 / up.height); pass(mU, bu[i]); up = bu[i]; }
    const F = mF.uniforms; F.A.value = A.texture; F.bl.value = up.texture; F.bk.value = mix(.042, .032, globeK); F.vg.value = mix(.5, .28, globeK); F.t.value = REDUCED ? 0 : performance.now() / 1000; pass(mF, null);
  };

  // ── Stan w danej chwili ─────────────────────────────────────
  const at0 = ms => window.__issAt(ms), now = () => Date.now() + off * 60000, st = { P: V3(), U: V3(), F: V3(), X: V3(), B: new T.Quaternion(), g: 0, lit: 1, p: null };
  const m4 = new T.Matrix4(), t1 = V3(), t2 = V3(), t3 = V3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), white = new T.Color(1, 1, 1), c1 = new T.Color();
  const where = (ms, out) => { const p = at0(ms); dirAt(p.lat, p.lon, gst(ms), out).multiplyScalar(RE + p.alt / 1000); return p; };
  // ile Słońca dociera do stacji: promień może przejść przez atmosferę albo trafić w Ziemię
  const light = (p, l) => { const c = t3.copy(p).normalize().dot(l); if (c >= 0) return [1, 1]; const h = p.length() * Math.sqrt(1 - c * c) - RE; return [smooth(-.006, .030, h), smooth(.0, .075, h)]; };
  const litAt = ms => { where(ms, t1); return light(t1, sunDir(ms, t2))[0] > .5; };
  function state(ms) {
    st.p = where(ms, st.P); st.g = gst(ms); sunDir(ms, L); where(ms + 1000, t1); st.U.copy(st.P).normalize(); st.F.copy(t1).sub(st.P); st.F.addScaledVector(st.U, -st.F.dot(st.U)).normalize(); st.X.crossVectors(st.U, st.F); st.B.setFromRotationMatrix(m4.makeBasis(st.X, st.U, st.F)); st.Bi = q1.copy(st.B).invert().clone();
  }
  let orbAt = 0, orbKey = '';
  function lines(ms) {
    const key = Math.round(ms / 20000) + (window.__issKey ? window.__issKey() : ''); if (key === orbKey) return; orbKey = key; orbAt = ms; const A0 = -28, B0 = 64.5;       // jedno pełne okrążenie wokół chwili „teraz”
    orbit.u.now.value = -A0 / (B0 - A0); orbit.set(i => { where(ms + (A0 + (B0 - A0) * i / 239) * 60000, t1); return t1; });
    track.set(i => { const p = at0(ms + 95 * i / 239 * 60000); return dirAt(p.lat, p.lon, 0, t1).multiplyScalar(RE + .014); });
  }

  // ── Kamera ──────────────────────────────────────────────────
  const look = (d, up) => { t3.copy(d).negate(); q2.setFromRotationMatrix(m4.lookAt(t1.set(0, 0, 0), t3, up)); return q2; };      // kamera patrzy w stronę −d
  function pose(k, o) {
    const m = MODE[k], a = k === mode ? V : m, c = Math.cos(a.ph), s = Math.sin(a.ph);
    if (k === 'globe') { o.p.set(c * Math.sin(a.th), s, c * Math.cos(a.th)).multiplyScalar(a.dist); o.up.set(0, 1, 0); o.q.setFromRotationMatrix(m4.lookAt(o.p, t1.set(0, 0, 0), o.up)); o.r.copy(o.p).sub(st.P); }
    else if (k === 'station') { o.r.set(c * Math.sin(a.th), s, c * Math.cos(a.th)).multiplyScalar(a.dist).add(t1.set(0, -10 * (1 - smooth(160, 340, a.dist)), -3)); o.q.setFromRotationMatrix(m4.lookAt(o.r, t1, t2.set(0, 1, 0))); o.q.premultiply(st.B); o.r.applyQuaternion(st.B).multiplyScalar(M1); }
    else { t1.set(-Math.sin(a.th) * c, s, Math.cos(a.th) * c); o.q.setFromRotationMatrix(m4.lookAt(t2.set(0, 0, 0), t1, t3.set(0, 1, 0))); o.q.premultiply(st.B); o.r.copy(S.cupola).applyQuaternion(st.B).multiplyScalar(M1); }
    o.fov = k === 'cupola' ? a.dist : m.fov; return o;
  }
  const mk = () => ({ p: V3(), r: V3(), up: V3(), q: new T.Quaternion(), fov: 40 }), PA = mk(), PB = mk(), dA = V3(), dB = V3(), dC = V3(), qa = new T.Quaternion(), qb = new T.Quaternion(), rel = V3();
  function slerpDir(a, b, k, out) { const w = Math.acos(clamp(a.dot(b), -1, 1)); if (w < 1e-4 || w > 3.14) return out.copy(a).lerp(b, k).normalize(); const s = Math.sin(w); return out.copy(a).multiplyScalar(Math.sin((1 - k) * w) / s).addScaledVector(b, Math.sin(k * w) / s); }
  function put(r, q, fov) { rel.copy(r); cam.position.copy(st.P).add(r); cam.quaternion.copy(q); if (Math.abs(cam.fov - fov) > .001) { cam.fov = fov; } V.tan = Math.tan(fov * RAD / 2); }
  function late(dt) {
    let gk = mode === 'globe' ? 1 : 0;
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / fly.d); const k = smooth(0, 1, fly.t), a = pose(fly.from, PA), b = pose(mode, PB), la = a.r.length(), lb = b.r.length(); dA.copy(a.r).divideScalar(la); dB.copy(b.r).divideScalar(lb);
      const uA = t2.set(0, 1, 0).applyQuaternion(a.q).clone(), uB = t2.set(0, 1, 0).applyQuaternion(b.q).clone(); qa.copy(look(dA, uA)).invert().multiply(a.q); qb.copy(look(dB, uB)).invert().multiply(b.q); qa.slerp(qb, k);
      const kd = mode === 'station' ? smooth(0, 1, Math.pow(k, .8)) : k; slerpDir(dA, dB, kd, dC); slerpDir(uA, uB, kd, t2); const uu = t2.clone(); put(t1.copy(dC).multiplyScalar(Math.exp(mix(Math.log(la), Math.log(lb), k))).clone(), look(dC, uu).clone().multiply(qa), mix(a.fov, b.fov, k));
      gk = fly.from === 'globe' ? 1 - smooth(.15, .75, k) : mode === 'globe' ? smooth(.25, .85, k) : 0; if (fly.t >= 1) fly = null; V.wake(.3);
    } else { const a = pose(mode, PA); put(a.r, a.q, a.fov); }
    globeK = gk; const D = rel.length(), h = cam.position.length() - RE;
    cam.near = clamp(Math.min(D * .35, h * .3), .004, 1.2); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // z daleka stacja jest powiększona, żeby było ją widać, ale maleje razem z Ziemią przy oddalaniu
    const px = 108 * M1 * V.H / (2 * V.tan * D), want = wantPx = clamp((small() ? 54 : 84) * MODE.globe.home() / cam.position.length(), small() ? 26 : 34, small() ? 74 : 120), sc = Math.max(1, want / px), hid = hidden();
    camS.fov = cam.fov; camS.aspect = cam.aspect; camS.position.copy(rel).applyQuaternion(st.Bi).multiplyScalar(1 / (M1 * sc)); camS.quaternion.copy(st.Bi).multiply(cam.quaternion); const Ds = camS.position.length();
    camS.near = mode === 'cupola' && !fly ? .05 : Math.max(.3, Ds - 95); camS.far = Ds + 140; if (cam.view && cam.view.enabled) camS.view = cam.view; else camS.view = null; camS.updateProjectionMatrix(); camS.updateMatrixWorld();
    const inC = mode === 'cupola' && !(fade && !fade.done); S.cab.visible = inC; S.cup.visible = !inC; S.root.visible = !hid; nav.forEach(s => { s.visible = !hid; });
    halo.position.copy(st.P); halo.scale.setScalar(D * .13 * cam.fov / 40 * wantPx / 110); halo.visible = gk > .02 && !hid; halo.material.opacity = 1; halo.material.color.set('#5dffa0').multiplyScalar(.34 * gk);
    orbit.u.k.value = mix(.0, 1, gk); orbit.m.visible = gk > .01; track.u.k.value = gk; track.m.visible = gk > .01;
    eu.fk.value = gk; eu.gk.value = grid ? mix(.0, 1, gk) : 0; eu.px.value = 2 * V.tan / V.H; at.u.k.value = 1.5; nb.update(cam, P.pxr(G)); nb.m.color.setScalar(mix(.075, .11, gk)); sun.set(cam, L);
    dl.shadow.intensity = 1 - .75 * gk; labels(gk, hid); lateLit(sc);
  }
  // czy Ziemia zasłania stację
  function hidden() { const d = dC.copy(st.P).sub(cam.position), l = d.length(); d.divideScalar(l); const b = cam.position.dot(d), c = cam.position.lengthSq() - RE * RE * .9994, q = b * b - c; return q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < l - .002; }
  function lateLit(sc) { const t = performance.now() / 1000; nav.forEach((s, i) => { const on = i === 2 ? (t % 2 < .09 ? 1 : 0) : (t + i * .4) % 1.6 < .5 ? 1 : .12; s.scale.setScalar(i === 2 ? 9 : 5); s.material.color.copy(s.c0).multiplyScalar((REDUCED ? .5 : on) * (i === 2 ? 5 : 3) * (.35 + .65 * (1 - st.lit))); }); }

  // ── Podpisy ─────────────────────────────────────────────────
  const LI = V.label('ISS', 'pl iss'), LU = V.label('Twoja lokalizacja', 'pt'), cityL = [], modL = S.names.map(n => { const l = V.label('<b>' + n[0] + '</b><small>' + n[1] + '</small>', 'pl mod'); l.n = n; l.pri = 4; l.at = V3(n[2], n[3], n[4]); l.show = false; return l; });
  LI.pri = 9; LI.dy = -40; LU.pri = 8; LU.dy = -20; for (let i = 0; i < 14; i++) { const l = V.label('', 'pl city'); l.show = false; l.dy = 0; cityL.push(l); }
  const hasLoc = () => typeof sunLat !== 'undefined' && sunLat != null && typeof sunLon !== 'undefined' && sunLon != null;
  let cityAt = 0; const front = (p, cp) => p.dot(cp) > RE * RE * 1.0;
  function labels(gk, hid) {
    LI.pos.copy(st.P); LI.show = gk > .5 && !hid; LI.dy = -(wantPx * .42 + 12);
    if (hasLoc()) { dirAt(sunLat, sunLon, st.g, eu.us.value); LU.pos.copy(eu.us.value).multiplyScalar(RE); LU.show = names && mode !== 'cupola' && front(LU.pos, cam.position); eu.uk.value = mode === 'cupola' ? .7 : 1; } else { LU.show = false; eu.uk.value = 0; }
    modL.forEach(l => { l.show = names && mode === 'station' && !fly && V.dist < 260 && !(small() && ['Quest', 'Radiatory', 'Zaria', 'Columbus', 'Statek Dragon'].includes(l.n[0])); if (!l.show) return; l.pos.copy(l.at); if (l.n[5]) l.pos.set(50, 0, 0).add(t1.set(0, 24, 0).applyAxisAngle(t2.set(1, 0, 0), wingA)); l.pos.applyQuaternion(st.B).multiplyScalar(M1).add(st.P); });
    if (!places) return;
    const nowT = performance.now(); if (nowT - cityAt > 900) {        // miasta w zasięgu wzroku załogi, największe najpierw
      cityAt = nowT; const lim = mode === 'globe' ? Math.cos(eu.fa.value) : Math.cos(.24), n = !names || fly ? 0 : mode === 'globe' ? (small() ? 0 : 6) : small() ? 6 : 12; let i = 0;
      places.m.some(c => { if (i >= n) return true; dirAt(c[1], c[2], st.g, t1); if (t1.dot(st.U) < lim) return false; const l = cityL[i++]; V.relabel(l, '<i></i>' + c[0]); l.c = c; l.pri = 3 - i * .1; return false; }); cityL.forEach((l, j) => { l.on = j < i; });
    }
    cityL.forEach(l => { l.show = !!l.on; if (l.on) dirAt(l.c[1], l.c[2], st.g, l.pos).multiplyScalar(RE); });
  }

  // ── Co klatkę ───────────────────────────────────────────────
  const L0 = V3(9, 9, 9), Ls = V3(); let wingA = 0, hudAt = 0, lastMs = 0; const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function update(dt, ts) {
    if (fast && !scrub) { off += dt; if (off >= SPAN) { off = 0; setFast(false); } if (SL) SL.set(off); V.wake(.3); }
    const g0 = st.g, ms = now(); state(ms); lines(ms); eu.ut.value = REDUCED ? .5 : ts / 1000; auU.t.value = REDUCED ? 0 : ts / 1000; eu.cs.value = (ms / 1000 * .0000035) % 1; earth.rotation.y = st.g; auG.rotation.set(-.12, st.g - 1.25, .13, 'YXZ'); eu.fp.value.copy(st.U); eu.fa.value = Math.acos(RE / (RE + st.p.alt / 1000)); eu.ck.value += ((clouds ? 1 : 0) - eu.ck.value) * (1 - Math.exp(-dt * 6));
    // światło na stacji
    const [lit, warm] = light(st.P, L); st.lit = lit; Ls.copy(L).applyQuaternion(st.Bi); if (Ls.distanceTo(L0) > .012) { L0.copy(Ls); S.aim(Ls); wingA = Math.atan2(-Ls.y, Ls.z); dl.position.copy(Ls).multiplyScalar(130); dl.target.position.set(0, 0, 0); R.shadowMap.needsUpdate = true; }
    const day = smooth(-.12, .55, st.U.dot(L)); dl.color.setRGB(1, mix(.42, .96, warm), mix(.14, .90, warm)); dl.intensity = 3.9 * lit; S.env.sun.value.copy(dl.color).multiplyScalar(lit * 1.5); hl.intensity = 1; { const n = 1 - lit; hl.color.setRGB(.012 + .05 * n, .016 + .066 * n, .026 + .12 * n); hl.groundColor.setRGB(.66 * day + .010 + .075 * n, .80 * day + .013 + .07 * n, 1.05 * day + .021 + .085 * n); } fl.intensity = .12 + (mode === 'cupola' ? .16 : 1.05) * (1 - lit); S.env.earth.value.setRGB(.36 * day + .004, .48 * day + .006, .72 * day + .012);
    if (mode === 'globe') {
      if (first) { first = false; aimGlobe(1); V.dist = MODE.globe.home() * (REDUCED ? 1 : 1.7); V.distT = MODE.globe.home(); V.wake(3); }
      if (!follow && !V.dragging) { V.th += turn(g0, st.g); if (performance.now() - touchAt > 30000 && !scrub) setFollow(true); }
      if (follow && !V.dragging) aimGlobe(1 - Math.exp(-dt * (scrub || fast ? 9 : 2.4)));
    }
    if (ts - hudAt > 240) { hudAt = ts; hud(ms); }
  }
  const MODE0 = .24; let first = true; const goalV = V3(), goal = () => {        // kamera trochę z boku i z tyłu, żeby było widać łuk orbity i stację nad Ziemią
    const k = smooth(8, 19, mode === 'globe' ? V.dist : 99); goalV.copy(st.U).multiplyScalar(.90).addScaledVector(st.F, -.22 * k).addScaledVector(st.X, .36 * k).normalize(); return { th: Math.atan2(goalV.x, goalV.z), ph: clamp(Math.asin(goalV.y), -1.2, 1.2) }; };
  function aimGlobe(k) { const a = goal(); V.th += turn(V.th, a.th) * k; V.ph += (a.ph - V.ph) * k; if (k < 1) { V.vTh = V.vPh = 0; } }

  // ── Panel z danymi ──────────────────────────────────────────
  let evAt = 0, ev = null; const deg = (x, a, b) => Math.abs(x).toFixed(2).replace('.', ',') + '° ' + (x >= 0 ? a : b), hm = ms => new Date(ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  let gridP = null; const under = (la, lo) => { if (!places) return ''; if (!gridP) gridP = places.g.split('|'); const y = clamp(Math.floor((90 - la) * 2), 0, 359); if (typeof gridP[y] === 'string') gridP[y] = gridP[y].split(',').map(s => { const p = s.split(':'); return [parseInt(p[0], 36), p[1] ? parseInt(p[1], 36) : 1]; }); let x = Math.floor((lo + 180) * 2) % 720, r = gridP[y], i = 0; while (i < r.length - 1 && x >= r[i][1]) x -= r[i++][1]; return places.n[r[i][0]]; };
  function nearest(la, lo) { let b = null, bd = 9; dirAt(la, lo, 0, t1); places.m.forEach(c => { const d = Math.acos(clamp(dirAt(c[1], c[2], 0, t2).dot(t1), -1, 1)); if (d < bd) { bd = d; b = c; } }); return [b[0], bd * 6371]; }
  function hud(ms) {
    const p = st.p, la = p.lat, lo2 = p.lon; setText($('issOver'), under(la, lo2) || 'otwarte morze');
    if (places) { const c = nearest(la, lo2); setText($('issNear'), c[1] < 60 ? 'dokładnie nad: ' + c[0] : 'najbliżej: ' + c[0] + ', ' + pl(Math.round(c[1] / 10) * 10, 0) + ' km'); }
    setText($('issHPos'), deg(la, 'N', 'S') + ' · ' + deg(lo2, 'E', 'W')); setText($('issHAlt'), pl(p.alt, 0) + ' km'); setText($('issHVel'), pl(p.vel, 0) + ' km/h');
    if (Math.abs(ms - evAt) > 20000 || !ev || ms > ev.t) { evAt = ms; const l0 = litAt(ms); ev = { l0, t: 0 }; for (let s = 30; s < 5700; s += 30) if (litAt(ms + s * 1000) !== l0) { let a = s - 30, b = s; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (litAt(ms + m * 1000) === l0) a = m; else b = m; } ev.t = ms + b * 1000; break; } }
    const left = Math.max(0, ev.t - ms), mm = Math.floor(left / 60000), sx = String(Math.floor(left / 1000) % 60).padStart(2, '0');
    setText($('issHSun'), ev.l0 ? '☀️ w pełnym słońcu' : '🌑 w cieniu Ziemi'); setText($('issHNextL'), ev.l0 ? 'Zachód Słońca za' : 'Wschód Słońca za'); setText($('issHNext'), ev.t ? mm + ' min ' + sx + ' s' : 'dziś brak');
    const d = new Date(ms), h = ((d.getUTCHours() + d.getUTCMinutes() / 60 + lo2 / 15) % 24 + 24) % 24; setText($('issHLoc'), (st.U.dot(L) > 0 ? 'dzień' : 'noc') + ', ' + String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0'));
    const live = off < .02 && !fast; setText($('issWhen'), live ? 'Na żywo' : hm(ms)); setText($('issWhenS'), live ? 'położenie w tej chwili' : 'za ' + Math.round(off) + ' min'); $('issDock').classList.toggle('live', live); $('issLive').classList.toggle('on', live);
    setText($('fxGLoc'), hasLoc() ? '📍 Twoja lokalizacja: ' + Math.abs(sunLat).toFixed(2) + '°' + (sunLat >= 0 ? 'N' : 'S') + ' · ' + Math.abs(sunLon).toFixed(2) + '°' + (sunLon >= 0 ? 'E' : 'W') : '📍 Twoja lokalizacja: nie ustawiona');
    strip();
  }
  // pasek pod suwakiem: kiedy stacja będzie w słońcu, a kiedy w cieniu
  let stripAt = 0; function strip() {
    const t0 = Date.now(); if (t0 - stripAt < 30000) return; stripAt = t0; const g = []; let l = litAt(t0), a = 0; const col = x => x ? 'rgba(255,214,120,.95)' : 'rgba(74,104,190,.75)';
    for (let m = .5; m <= SPAN; m += .5) { const k = litAt(t0 + m * 60000); if (k !== l || m === SPAN) { const e = m / SPAN * 100; g.push(col(l) + ' ' + a.toFixed(2) + '%', col(l) + ' ' + e.toFixed(2) + '%'); a = e; l = k; } }
    $('issStrip').style.background = 'linear-gradient(90deg,' + g.join(',') + ')'; const pm = passMin(); $('issPassMark').hidden = pm == null; if (pm != null) $('issPassMark').style.left = (pm / SPAN * 100).toFixed(2) + '%';
  }
  const passMin = () => { const p = window.__issPass && window.__issPass(); if (!p) return null; const m = (p.t - Date.now()) / 60000; return m >= 0 && m <= SPAN ? m : null; };

  // ── Przyciski ───────────────────────────────────────────────
  const hint = () => { const h = $('issHint'); if (h && !h.dataset.off) { h.dataset.off = 1; h.style.opacity = 0; } };
  function setFollow(x) { follow = x; $('issFollow').classList.toggle('on', x); V.wake(2); }
  function setFast(x) { fast = x; $('issFast').classList.toggle('on', x); setHTML($('issFast'), x ? '⏸<span> Zatrzymaj</span>' : '⏩<span> Przyspiesz</span>'); if (x && off < .02) off = .02; V.wake(1); }
  const setOff = m => { off = m; orbKey = ''; ev = null; hudAt = 0; stripAt = Math.min(stripAt, Date.now() - 29000); V.wake(1.5); };
  let fade = null; const HINT = { globe: 'Przeciągnij, żeby obrócić · kliknij stację, żeby do niej podlecieć', station: 'Przeciągnij, żeby obejść stację dookoła · przybliż, żeby zobaczyć szczegóły', cupola: 'Rozejrzyj się: przeciągnij obraz w dowolną stronę' };
  function swap(k) { const o = MODE[mode]; o.th = V.th; o.ph = V.ph; o.dist = V.dist; mode = k; const n = MODE[k]; if (k === 'globe') { const a = goal(); n.th = a.th; n.ph = a.ph; n.dist = n.home(); } else if (!n.dist) n.dist = n.home(); if (k === 'station') { n.th = Math.atan2(Ls.x, Ls.z) + (st.lit > .3 ? .78 : 2.2); n.ph = MODE0; n.dist = n.home(); } V.th = n.th; V.ph = n.ph; V.dist = V.distT = n.dist; V.vTh = V.vPh = 0; V.o.phMin = n.phMin; V.o.phMax = n.phMax; cityAt = 0; }
  function go(k) {
    if (k === mode || (fade && !fade.done)) return; const from = mode; box.dataset.mode = k; document.querySelectorAll('#issCams [data-cam]').forEach(b => { b.classList.toggle('on', b.dataset.cam === k); b.setAttribute('aria-pressed', b.dataset.cam === k); });
    const h = $('issHint'); if (h) { h.textContent = HINT[k]; delete h.dataset.off; h.style.opacity = ''; clearTimeout(h.t); h.t = setTimeout(hint, 7000); }
    if (k === 'globe') setFollow(true);
    if (k === 'cupola' || from === 'cupola') { fade = { done: false }; const f = $('issFade'); f.classList.add('on'); setTimeout(() => { fly = null; swap(k); fade.done = true; V.wake(2); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on'))); }, REDUCED ? 0 : 260); }
    else { swap(k); fly = REDUCED ? null : { from, t: 0, d: 3.4 }; }
    V.wake(4);
  }
  document.querySelectorAll('#issCams [data-cam]').forEach(b => { b.onclick = () => go(b.dataset.cam); });
  const zoom0 = V.zoom.bind(V); V.zoom = f => { const n = MODE[mode]; if (!fly && f < 1 && mode === 'globe' && V.distT <= n.min() * 1.001) return go('station'); if (!fly && f > 1 && mode === 'station' && V.distT >= n.max() * .999) return go('globe'); zoom0(f); hint(); };
  $('issIn').onclick = () => V.zoom(.74); $('issOut').onclick = () => V.zoom(1.35);
  $('issFollow').onclick = () => { setFollow(!follow); if (follow) V.distT = MODE.globe.home(); touchAt = performance.now(); };
  const tog = (id, f) => { $(id).onclick = e => { const x = f(); e.currentTarget.classList.toggle('on', x); e.currentTarget.setAttribute('aria-pressed', x); V.wake(1.5); }; };
  tog('issClouds', () => clouds = !clouds); tog('issGrid', () => grid = !grid); tog('issNames', () => { cityAt = 0; return names = !names; });
  $('issFast').onclick = () => setFast(!fast); $('issLive').onclick = () => { setFast(false); setOff(0); SL.set(0); };
  $('issOverMe').onclick = () => { const m = passMin(); if (m == null) { if (window.showToast) showToast(hasLoc() ? 'ℹ️ W ciągu najbliższych 110 minut stacja nie zbliży się do Ciebie' : '📍 Najpierw udostępnij lokalizację'); return; } setFast(false); setOff(m); SL.set(m); if (mode === 'globe') setFollow(true); };
  const full = $('issFull'), fsOn = () => document.fullscreenElement === box; if (!box.requestFullscreen) full.remove(); else { full.onclick = () => fsOn() ? document.exitFullscreen() : box.requestFullscreen().catch(() => {}); document.addEventListener('fullscreenchange', () => { full.classList.toggle('on', fsOn()); setTimeout(() => V.resize(), 60); }); }
  const SL = window.ChronosGlass.slider($('issSlider'), { min: 0, max: SPAN, step: .5, value: 0, label: 'Podgląd położenia stacji w następnych 110 minutach', text: x => x < .3 ? 'na żywo' : 'za ' + Math.round(x) + ' minut', onStart: () => { scrub = true; setFast(false); }, onInput: x => setOff(x), onEnd: () => { scrub = false; } });
  const onISS = p => { if (!p || mode !== 'globe' || hidden()) return false; const s = V.project(st.P, { x: 0, y: 0, z: 0 }); return Math.hypot(p.x - s.x, p.y - s.y) < (p.touch ? 46 : 42); };
  let clickAt = 0; function click(p) { if (onISS(p)) return go('station'); const t = performance.now(); if (t - clickAt < 380 && mode === 'globe') { setFollow(true); V.distT = MODE.globe.home(); } clickAt = t; }
  function hover(p) { box.classList.toggle('hit', onISS(p)); }
  fetch(BASE + 'img/iss/miejsca.json?v=1').then(r => r.json()).then(j => { places = j; hudAt = 0; V.wake(.5); }).catch(() => {});
  setTimeout(hint, 9000); box.dataset.mode = mode;

  // wszystkie programy cieniujące powstają teraz, pod ekranem ładowania, a nie w trakcie lotu
  state(now()); [ss, scene].forEach(s => { S.cab.visible = true; R.setRenderTarget(A); R.compile(s, s === ss ? camS : cam); }); S.cab.visible = false; R.setRenderTarget(null);
  Object.assign(V, { go, setOff: m => { setOff(m); SL.set(m); }, st, S, dbg: { get mode() { return mode; }, get fly() { return fly; }, get off() { return off; }, eu, dl, hl, light, L, MODE } });
  return V.start();
}
K.lazy('issView', 'issViewMsg', box => need().then(() => build(box)));
})();
