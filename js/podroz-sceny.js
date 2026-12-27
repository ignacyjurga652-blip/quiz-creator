/* ═══════════════════════════════════════════════════════════
   CHRONOS — sceny podróży (silnik: js/podroz.js)
   Każda scena: { scene, cam, fov, exp, bloom, labels, update(u, dt, czas) }
   Kolory są liniowe (HDR). Mapowanie tonów i poświatę dokłada silnik.
   Układ w scenach kosmicznych: równikowy J2000, oś Y = biegun północny,
   więc gwiazdy, Droga Mleczna i Ziemia są ustawione względem siebie prawdziwie.
═══════════════════════════════════════════════════════════ */
window.PodrozSceny = (function () {
'use strict';
const RAD = Math.PI / 180, TAU = Math.PI * 2;
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+vec3(.11,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,v=0.;for(int i=0;i<OCT;i++){v+=a*vn(p);p=p.yzx*2.03+vec3(1.7,9.2,3.1);a*=.5;}return v;}
`;
const OCT = G => ({ OCT: G.lo ? 3 : 5 });
const mat = (G, o) => new G.T.ShaderMaterial(Object.assign({ defines: OCT(G) }, o));
const base = (G, fov, near, far) => ({ scene: new G.T.Scene(), cam: new G.T.PerspectiveCamera(fov, 1, near, far), fov, exp: 1, bloom: .16, labels: [] });
const loc = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));

// ── Gwiazdy z katalogu HYG ───────────────────────────────────
let starP = null, starG = null;
function stars(G, cb) { starP = starP || G.bin('gwiazdy.bin').then(b => new Float32Array(b)); starP.then(cb).catch(() => { starP = null; }); }
function starGeo(G, a) {
  const T = G.T, n = a.length / 5, p = new Float32Array(n * 3 + 3), m = new Float32Array(n * 2 + 2);
  for (let i = 0; i < n; i++) { p[i * 3] = a[i * 5]; p[i * 3 + 1] = a[i * 5 + 1]; p[i * 3 + 2] = a[i * 5 + 2]; m[i * 2] = a[i * 5 + 3]; m[i * 2 + 1] = a[i * 5 + 4]; }
  m[n * 2] = 4.83; m[n * 2 + 1] = .65;                              // ostatnia gwiazda: Słońce w punkcie (0,0,0)
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('m', new T.BufferAttribute(m, 2)); return g;
}
const STAR_V = `attribute vec2 m;uniform float px;uniform float inf;uniform float gain;varying vec3 c;varying float s;
vec3 bv(float t){return t<.4?mix(vec3(.58,.72,1.),vec3(.97,.97,1.),clamp((t+.3)/.7,0.,1.)):t<.9?mix(vec3(.97,.97,1.),vec3(1.,.86,.62),(t-.4)/.5):mix(vec3(1.,.86,.62),vec3(1.,.56,.30),clamp((t-.9)/.9,0.,1.));}
void main(){vec3 q=position;float d=max(inf>.5?length(q):distance(q,cameraPosition),.02);float a=m.x+5.*log(d/32.616)/2.302585;float f=pow(10.,-.4*(a-3.2))*gain;
 vec4 e=inf>.5?viewMatrix*vec4(normalize(q+1e-5),0.):viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*vec4(e.xyz*(inf>.5?900.:1.),1.);
 float r=clamp(1.15+1.15*pow(f,.34),1.15,15.);s=r;gl_PointSize=r*px*2.4;c=bv(m.y)*min(f*3.2/(r*r)*2.2+.02*min(f*6.,1.),22.);if(inf>.5&&d<.03)c=vec3(0.);}`;
const STAR_F = 'varying vec3 c;varying float s;void main(){float r=length(gl_PointCoord-.5)*2.;float k=exp(-r*r*7.)+.10*exp(-r*r*1.8)*(1.-r);if(r>1.)discard;gl_FragColor=vec4(c*k,1.);}';
function starPoints(G, scene, inf, gain) {
  const T = G.T, u = { px: { value: 1 }, inf: { value: inf ? 1 : 0 }, gain: { value: gain || 1 } };
  const o = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: u, vertexShader: STAR_V, fragmentShader: STAR_F, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); o.frustumCulled = false; o.renderOrder = -5; scene.add(o);
  stars(G, a => { o.geometry = starGeo(G, a); }); o.u = u; return o;
}
// Niebo widziane ze środka Galaktyki: zdjęcie Drogi Mlecznej (Gaia) + katalog gwiazd
function sky(G, scene, far, mw) {
  const T = G.T, g = new T.Group(); scene.add(g);
  const m = new T.MeshBasicMaterial({ color: 0, side: T.BackSide, depthWrite: false, depthTest: false }), o = new T.Mesh(new T.SphereGeometry(far, 40, 20), m); o.renderOrder = -10; o.frustumCulled = false; g.add(o);
  const dir = (ra, de) => { ra *= RAD; de *= RAD; return new T.Vector3(Math.cos(de) * Math.cos(ra), Math.sin(de), -Math.cos(de) * Math.sin(ra)); };
  const X = dir(266.405, -28.936), Y = dir(192.859, 27.128), Z = new T.Vector3().crossVectors(X, Y).multiplyScalar(-1); const M = new T.Matrix4().makeBasis(X, Y, Z); o.matrixAutoUpdate = false; o.matrix.copy(M);
  G.tex('niebo-4k.webp', t => { m.map = t; m.color.setScalar(mw === undefined ? .11 : mw); m.needsUpdate = true; });
  const s = starPoints(G, scene, true, 1); return { g, s, m, update(cam, px) { g.position.copy(cam.position); s.u.px.value = px; } };
}
const pxr = G => G.R.getPixelRatio() * Math.max(.8, Math.min(1.6, G.R.domElement.clientHeight / 950));
function glowTex(G, st) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); st.forEach(s => g.addColorStop(s[0], 'rgba(255,255,255,' + s[1] + ')')); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new G.T.CanvasTexture(c); return t; }
// Świetlista plamka: [promień jądra, jasność poświaty, ostrość poświaty]. Liczona wzorem, więc bez schodków
function sprite(G, scene, col, k, size, st, dt) {
  const T = G.T, q = st || [.05, .12, 9], m = new T.SpriteMaterial({ map: glowTex(G, [[0, 1], [1, 1]]), color: new T.Color(col).multiplyScalar(k), transparent: true, depthWrite: false, depthTest: dt !== false, blending: T.AdditiveBlending });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'float sr=length(vMapUv-.5)*2.;float sg=1.-smoothstep(' + (q[0] * .55).toFixed(4) + ',' + (q[0] * 1.25).toFixed(4) + ',sr);sg+=' + q[1].toFixed(4) + '*(exp(-sr*sr*' + q[2].toFixed(2) + ')*.6+.4*exp(-sr*' + (q[2] * .9).toFixed(2) + '))*(1.-smoothstep(.55,1.,sr));diffuseColor.rgb*=sg;'); }; m.customProgramCacheKey = () => 'sp' + q.join();
  const o = new T.Sprite(m); o.scale.setScalar(size); scene.add(o); return o;
}

// ── Planeta: mapa + relief z jasności mapy + drobny detal skał ─
function planetMat(G, o) {
  const T = G.T, one = new T.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1); one.needsUpdate = true; const v = x => ({ value: x });
  const u = { map: v(one), sk: v(one), L: v(new T.Vector3(1, 0, 0)), bump: v(o.bump || 0), det: v(o.det || 0), dk: v(o.dk || 40), rim: v(new T.Color(o.rim || '#000')), rk: v(o.rk || 0), flow: v(o.flow || 0), t: v(0), k: v(o.k || 1), px: v(1 / 4096), ring: v(null), rs: v(0), C: v(new T.Vector3()), soft: v(o.soft || 0) };
  const m = mat(G, { uniforms: u,
    vertexShader: 'varying vec2 q;varying vec3 n;varying vec3 w;varying vec3 ty;void main(){q=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);ty=normalize(mat3(modelMatrix)*vec3(0.,1.,0.));gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: NOISE + `uniform sampler2D map;uniform sampler2D sk;uniform sampler2D ring;uniform vec3 L;uniform float bump;uniform float det;uniform float dk;uniform vec3 rim;uniform float rk;uniform float flow;uniform float t;uniform float k;uniform float px;uniform float rs;uniform vec3 C;uniform float soft;
    varying vec2 q;varying vec3 n;varying vec3 w;varying vec3 ty;float lum(vec2 a){vec3 c=texture2D(map,a).rgb;return dot(c,vec3(.35,.45,.2));}
    void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w),X=normalize(cross(ty,N)),Y=cross(N,X);vec2 a=q;
     if(flow>0.){float la=(q.y-.5)*3.14159;float jet=sin(la*17.)*.6+sin(la*31.+1.)*.4;a.x+=jet*t*.0009*flow;vec3 p=vec3(cos(a.x*6.2832)*cos(la),sin(la),sin(a.x*6.2832)*cos(la));a+=flow*vec2(fbm(p*vec3(9.,34.,9.)+t*.02)-.5,(fbm(p*vec3(13.,30.,13.)+7.-t*.015)-.5)*.42)*.0052;}
     vec3 c=texture2D(map,a).rgb;vec2 g=vec2(0.);
     if(bump>0.){float e=px*1.3;g=vec2(lum(a+vec2(e,0.))-lum(a-vec2(e,0.)),lum(a+vec2(0.,e))-lum(a-vec2(0.,e)))*bump;}
     if(det>0.){float near=1.-smoothstep(2.,26.,length(cameraPosition-w)*dk*.02);vec4 d=texture2D(sk,q*vec2(2.,1.)*dk);vec4 d2=texture2D(sk,q.yx*vec2(1.,2.)*dk*.27+.3);g+=((d.rg-.5)*.9*near+(d2.rg-.5)*.7)*-det;c*=1.+det*((d.b-.45)*.8*near+(d2.b-.45)*.7);}
     vec3 B=normalize(N-X*g.x-Y*g.y);float nl=dot(N,L);float l=max(dot(B,L),0.)*smoothstep(-.06-soft,.10+soft,nl);l=mix(l,smoothstep(-soft,1.,nl),soft*.6);
     if(rs>0.){vec3 h=w-C;float s=-dot(h,ty)/dot(L,ty);if(s>0.){vec3 r=h+L*s;float R=length(r)/rs;float x=(R-1.236)/(2.327-1.236);if(x>0.&&x<1.)l*=1.-.82*texture2D(ring,vec2(x,.5)).a;}}
     vec3 o=c*l*k;float f=pow(clamp(1.-dot(N,V),0.,1.),3.2);o+=rim*f*rk*smoothstep(-.25,.5,nl);gl_FragColor=vec4(o,1.);}` });
  m.u = u; return m;
}
// Poświata atmosfery nad krawędzią planety: liczona z wysokości, na jakiej promień mija powierzchnię
function atmosphere(G, scene, R, o) {
  const T = G.T, v = x => ({ value: x }), u = { L: v(new T.Vector3(1, 0, 0)), R: v(R), H: v(o.H), day: v(new T.Color(o.day)), set: v(new T.Color(o.set)), k: v(o.k), C: v(new T.Vector3()) };
  const m = new T.Mesh(new T.SphereGeometry(R * (o.top || 1.07), 96, 64), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform vec3 L;uniform float R;uniform float H;uniform vec3 day;uniform vec3 set;uniform float k;uniform vec3 C;varying vec3 w;
    void main(){vec3 o=cameraPosition-C,d=normalize(w-cameraPosition);float s=max(-dot(o,d),0.);vec3 q=o+d*s;float b=length(q);float h=max(b-R,0.);float e=exp(-h/H)+.18*exp(-h/(H*3.2));float c=dot(q/b,L);
    float m=max(dot(d,L),0.);float hu=clamp(smoothstep(-.06,.24,c)+smoothstep(H*.35,H*2.4,h)*.95,0.,1.);vec3 z=mix(mix(set,vec3(.95,.72,.50),smoothstep(0.,.42,hu)),day,smoothstep(.34,.95,hu));z*=smoothstep(-.34,.10,c)*(1.+3.5*pow(m,10.)+9.*pow(m,90.));z+=vec3(.05,.22,.10)*.10*exp(-pow((h-H*3.4)/(H*.55),2.));gl_FragColor=vec4(z*e*k,1.);}` }));
  m.u = u; scene.add(m); return m;
}
const sunStar = (G, scene, far, size) => { const a = sprite(G, scene, '#fff1d8', 60, far * .055 * size, [.12, .03, 8]), b = sprite(G, scene, '#ffd9a0', .55, far * .75 * size, [.01, .75, 11]); return { set(cam, L) { [a, b].forEach(s => s.position.copy(cam.position).addScaledVector(L, far)); }, a, b }; };
const S = {};

// ═════════════════════════════════════════════════════════════
//  1. WNĘTRZE ZIEMI — wycięty klin, promień Ziemi = 100
// ═════════════════════════════════════════════════════════════
S.wnetrze = G => {
  const T = G.T, s = base(G, 50, .3, 900), { scene, cam } = s, { at, mix, smooth } = G, W = 40 * RAD; s.bloom = .20; s.vg = .75;
  const u = { t: { value: 0 }, sk: { value: null }, cz: { value: 30 } };
  const wall = mat(G, { uniforms: u, side: T.DoubleSide,
    vertexShader: 'varying vec2 p;varying vec3 w;void main(){p=position.xy;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: NOISE + `uniform float t;uniform sampler2D sk;uniform float cz;varying vec2 p;varying vec3 w;
    void main(){float r=length(p);if(r>100.)discard;float a=atan(p.y,p.x);vec3 e=vec3(p*.055,0.);float side=sign(w.x)*3.7;
     vec3 q=vec3(p*.045,side+t*.035);vec2 wa=vec2(fbm(q),fbm(q+vec3(5.2,1.3,0.)))-.5;float f=fbm(vec3(p*.075+wa*2.6,side*2.+t*.05));float f2=fbm(vec3(p*.24+wa*5.,side-t*.08));
     float in1=smoothstep(54.6,19.,r);vec3 oc=mix(vec3(.62,.05,.004),vec3(1.,.34,.035),smoothstep(.28,.72,f));oc=mix(oc,vec3(1.,.62,.16),smoothstep(.56,.92,f*.6+f2*.5+in1*.06));
     float vein=1.-abs(2.*f2-1.);oc*=.34+1.25*pow(vein,3.)+.35*in1;oc*=.62+.75*pow(in1,3.);oc*=vec3(.95,.60,.34)*.85;
     vec2 uv=vec2(a*6.5+side,r*.052)+wa*.10;vec4 k=texture2D(sk,uv);vec4 k2=texture2D(sk,uv*3.1+.37);float m=clamp((r-54.6)/44.6,0.,1.);
     float pl=fbm(vec3(a*7.+wa.x*3.,r*.045-t*.018,side));float col=smoothstep(.50,.74,pl);
     vec3 al=mix(vec3(.34,.10,.05),vec3(.25,.16,.11),smoothstep(.0,.45,m));al=mix(al,vec3(.17,.20,.15),smoothstep(.55,.86,m));al*=.45+1.1*k.b;al*=.7+.6*k2.b;
     vec2 d=p/max(r,.01);vec3 n=normalize(vec3((k.rg-.5)*2.6+(k2.rg-.5)*1.5,1.));float nl=max(dot(n,normalize(vec3(-.95,0.,.42))),0.);float fall=1./(1.+pow(max(r-50.,0.)/17.,2.));
     vec3 mc=al*(vec3(1.,.42,.13)*nl*3.6*fall+vec3(.22,.30,.42)*max(dot(n,normalize(vec3(.4,.3,.85))),0.)*.75);
     float crack=smoothstep(.40,.16,k.b)*smoothstep(1.,.0,m*1.35);mc+=vec3(1.,.22,.03)*(crack*2.6+pow(col,2.)*(1.-m)*1.7*(.4+k.b));mc+=vec3(1.,.30,.05)*col*smoothstep(.95,.3,m)*.35;
     mc+=vec3(.5,.35,.2)*.35*(exp(-pow((r-89.6)*2.,2.))+exp(-pow((r-93.6)*2.,2.)))*(.4+k.b);
     float edge=smoothstep(54.2,55.2,r+(f-.5)*2.6);vec3 c=mix(oc,mc,edge);c+=vec3(1.,.34,.05)*1.5*exp(-pow((r-54.4+(f-.5)*2.6)*.9,2.));
     vec3 cr=vec3(.09,.075,.06)*(.4+k.b);c=mix(c,cr,smoothstep(99.25,99.4,r));gl_FragColor=vec4(c,1.);}` });
  const g = new T.PlaneGeometry(101, 202); g.translate(50.5, 0, 0);
  [-1, 1].forEach(d => { const m = new T.Mesh(g, wall); m.rotation.y = -Math.PI / 2 + d * W; scene.add(m); });
  // jądro wewnętrzne: kryształy żelaza rozgrzane do białości
  const cu = { t: { value: 0 }, sk: { value: null } }, core = new T.Mesh(new T.SphereGeometry(19.15, 128, 96), mat(G, { uniforms: cu,
    vertexShader: 'varying vec3 o;varying vec3 n;varying vec3 w;void main(){o=normal;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: NOISE + `uniform float t;uniform sampler2D sk;varying vec3 o;varying vec3 n;varying vec3 w;void main(){vec3 V=normalize(cameraPosition-w);vec3 b=pow(abs(o),vec3(5.));b/=b.x+b.y+b.z;vec4 k=texture2D(sk,o.yz*1.3)*b.x+texture2D(sk,o.zx*1.3)*b.y+texture2D(sk,o.xy*1.3)*b.z;vec4 k2=texture2D(sk,o.yz*4.1)*b.x+texture2D(sk,o.zx*4.1)*b.y+texture2D(sk,o.xy*4.1)*b.z;
     float f=fbm(o*3.+vec3(0.,t*.03,0.));float e=max(dot(normalize(n),V),0.);vec3 q=normalize(n+vec3(k.rg-.5,0.)*.9+vec3(k2.rg-.5,0.)*.5);float sp=pow(max(dot(q,V),0.),6.);
     float h=.30+.75*k.b*(.6+.7*k2.b)+.5*sp+.5*(f-.5);vec3 c=mix(vec3(1.,.27,.03),vec3(1.,.74,.32),smoothstep(.35,1.25,h));c*=.25+2.7*h*h;c+=vec3(1.,.40,.08)*pow(max(1.-e,0.),2.5)*2.4;gl_FragColor=vec4(c,1.);}`, depthTest: false })); core.renderOrder = 1; scene.add(core);
  const halo = sprite(G, scene, '#ff6a14', .10, 120, [.01, 1, 5], false);
  // iskry unoszone konwekcją
  const N = G.lo ? 500 : 1400, R = rng(5), a = new Float32Array(N * 4); for (let i = 0; i < N; i++) { a[i * 4] = R(); a[i * 4 + 1] = R(); a[i * 4 + 2] = R(); a[i * 4 + 3] = R(); }
  const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); eg.setAttribute('q', new T.BufferAttribute(a, 4)); const eu = { t: { value: 0 }, px: { value: 1 } };
  const em = new T.Points(eg, new T.ShaderMaterial({ uniforms: eu, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec4 q;uniform float t;uniform float px;varying float a;void main(){float l=fract(q.x+t*(.012+.02*q.w));float r=20.+l*72.;float z=(q.y-.5)*1.2;float y=(q.z-.5)*r*1.5+sin(t*.4+q.w*40.)*1.2;vec3 p=vec3(sin(z)*r+sin(t*.7+q.w*60.)*.8,y,cos(z)*r);vec4 e=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;float d=-e.z;a=smoothstep(0.,.1,l)*(1.-l)*smoothstep(1.2,5.,d)*(.4+q.w);gl_PointSize=min(px*(30.+90.*q.w*q.w)/d*2.,26.*px);}',
    fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.42,.09)*3.4*exp(-r*r*5.)*a,1.);}' })); em.frustumCulled = false; scene.add(em);
  G.tex('skala.webp', t => { u.sk.value = t; cu.sk.value = t; }, { linear: 1, rep: 1 });
  const on = r => v => { const a = -W, q = r; v.set(Math.sin(a) * q, q * .12, Math.cos(a) * q); };
  s.labels = [
    { a: at(1, .3), b: at(1, 1.0), t: 'Granica jądra', s: 'głębokość 2890 km', p: v => v.set(Math.sin(W) * 54.6, 3, Math.cos(W) * 54.6), left: false }, { a: at(2, .42), b: at(2, .98), t: '660 km', s: 'koniec dolnego płaszcza', p: v => v.set(Math.sin(W) * 89.6, 3, Math.cos(W) * 89.6), left: false }
  ];
  s.update = (u0, dt, t) => {
    u.t.value = cu.t.value = t; eu.t.value = t; eu.px.value = pxr(G); const k = loc(u0, at(0, 0), at(2, 1)), e0 = loc(u0, 0, at(0, 1)), e1 = loc(u0, at(1, 0), at(1, 1)), e2 = loc(u0, at(2, 0), at(2, 1));
    const r = 28 + 14 * smooth(0, 1, e0) + 30 * e1 + 32 * smooth(0, 1.15, e2) * 1.0; const sw = Math.sin(k * 5.2) * .20;
    cam.position.set(Math.sin(sw) * r * .7, mix(-3, 16, k) + Math.sin(t * .22) * .3, Math.cos(sw * .6) * r); cam.up.set(Math.sin(k * 3.1 - .5) * .16, 1, 0);
    cam.lookAt(mix(5, 0, smooth(0, .3, k)) + Math.sin(k * 6.3) * 8, mix(4, -10, k), 0);
    core.rotation.y = t * .025; halo.material.opacity = mix(.2, 1, smooth(.15, .6, k)); s.exp = mix(.50, .72, smooth(0, .7, k));
  };
  return s;
};

// ═════════════════════════════════════════════════════════════
//  2. SKORUPA — lot w górę wzdłuż przekroju skał
// ═════════════════════════════════════════════════════════════
S.skorupa = G => {
  const T = G.T, s = base(G, 50, .1, 260), { scene, cam } = s, { at, mix, smooth } = G, TOP = 152; s.bloom = .17; s.vg = .8;
  // wnęki w skale: x, y, promień x, promień y, głębokość
  const HO = [[-9, 62, 5.6, 3.6, 9], [7.5, 86, 8, 6.2, 11], [0, 128, 60, 4.1, 8]], R = rng(9);
  const hN = (x, y) => Math.sin(x * .31 + 1.3 * Math.sin(y * .17)) * .8 + Math.sin(y * .43 + x * .12) * .7 + Math.sin(x * .9 + y * .6) * .28 + Math.sin(x * 2.1 - y * 1.7) * .13;
  const depth = (x, y) => { let z = hN(x, y) * .75; HO.forEach(h => { const w = 1 + .10 * Math.sin(Math.atan2(y - h[1], x - h[0]) * 5 + h[0]), d = Math.hypot((x - h[0]) / h[2], (y - h[1]) / h[3]) / w; if (d < 1.12) z -= h[4] * G.smooth(1.12, .72, d) * (h[2] > 20 ? 1 : .55 + .45 * Math.sqrt(Math.max(0, 1 - d * d * .8))); }); return z; };
  const g = new T.PlaneGeometry(78, TOP + 34, G.lo ? 170 : 300, G.lo ? 400 : 720), P = g.attributes.position; g.translate(0, (TOP + 34) / 2 - 34, 0);
  for (let i = 0; i < P.count; i++) P.setZ(i, depth(P.getX(i), P.getY(i))); g.computeVertexNormals();
  // barwy warstw od dołu do góry
  const bc = document.createElement('canvas'); bc.width = 4; bc.height = 1024; const bx = bc.getContext('2d'), gr = bx.createLinearGradient(0, 1024, 0, 0);
  [[0, '#2a211d'], [.14, '#38302b'], [.22, '#57483f'], [.30, '#6e5a50'], [.38, '#8a7264'], [.46, '#6d6660'], [.52, '#7c6f63'], [.58, '#a39079'], [.64, '#8f8572'], [.70, '#c2b492'], [.75, '#a8976f'], [.80, '#8b6f4e'], [.85, '#9c7a52'], [.90, '#6b5138'], [.95, '#4a3626'], [1, '#2b2018']].forEach(q => gr.addColorStop(q[0], q[1])); bx.fillStyle = gr; bx.fillRect(0, 0, 4, 1024);
  for (let i = 0; i < 230; i++) { const y = R() * 1024, l = y < 700; bx.fillStyle = 'rgba(' + (R() < .5 ? '20,14,10' : '225,205,170') + ',' + (R() * .22 * (l ? 1 : .5)).toFixed(3) + ')'; bx.fillRect(0, y, 4, 1 + R() * 7); }
  const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 8;
  const rock = o => { const m = new T.MeshStandardMaterial(Object.assign({ color: '#fff', roughness: .92, metalness: 0 }, o)); m.defines = Object.assign(m.defines || {}, OCT(G)); m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ru); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + 'varying vec3 vW;varying vec3 vN;uniform sampler2D sk;uniform sampler2D band;uniform float tm;vec4 tri(float s){vec3 b=pow(abs(vN),vec3(4.));b/=b.x+b.y+b.z;return texture2D(sk,vW.zy*s)*b.x+texture2D(sk,vW.xz*s)*b.y+texture2D(sk,vW.xy*s)*b.z;}')
      .replace('#include <map_fragment>', `vec4 k1=tri(.045),k2=tri(.19);float ho=max(0.,-vW.z-1.6);float yy=vW.y+(k1.b-.5)*3.4+sin(vW.x*.13+1.)*2.2+sin(vW.x*.047)*3.;vec3 bn=texture2D(band,vec2(.5,clamp(yy/152.,.004,.996))).rgb;float th=vW.y+(k1.b-.5)*2.;float str=smoothstep(.35,.65,fract(yy*.62+k2.b*.35))*smoothstep(70.,90.,vW.y)*(1.-smoothstep(136.,142.,vW.y));bn*=1.-.24*str;
        diffuseColor.rgb*=bn*(.42+1.05*k1.b)*(.62+.72*k2.b)*(1.-.5*smoothstep(0.,7.,ho));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.55,smoothstep(.55,.9,k2.b)*(1.-smoothstep(120.,140.,vW.y)));')
      .replace('#include <normal_fragment_maps>', 'vec3 dn=vec3((k1.rg-.5)*2.5+(k2.rg-.5)*1.7,0.);normal=normalize(normal+(viewMatrix*vec4(dn,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', `float mg=1.-smoothstep(-6.,30.,vW.y+(fbm(vW*.12)-.5)*26.);float cr=smoothstep(.46,.20,k1.b)*mg;float hm=fbm(vec3(vW.xy*.11,tm*.05));totalEmissiveRadiance+=vec3(1.,.20,.022)*(cr*7.+pow(mg,3.)*3.2*smoothstep(.36,.72,hm)+mg*.10);
        float gv=smoothstep(.035,.0,abs(fbm(vec3(vW.xy*.21,3.))-.5+(k1.b-.5)*.05))*smoothstep(12.,6.,distance(vW.xy,vec2(-9.,62.)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.68,.20),gv*.85);totalEmissiveRadiance+=vec3(1.,.55,.12)*gv*.10;`); }; return m; };
  const ru = { sk: { value: null }, band: { value: bt }, tm: { value: 0 } }; G.tex('skala.webp', t => { ru.sk.value = t; }, { linear: 1, rep: 1 });
  const wm = rock(); scene.add(new T.Mesh(g, wm));
  // światła
  const pt = (c, k, d, x, y, z) => { const l = new T.PointLight(c, k, d, 1.6); l.position.set(x, y, z); scene.add(l); return l; };
  const lamp = pt('#ffe9cf', 190, 62, 0, 0, 0), lava = pt('#ff5a18', 420, 60, -4, -6, 9); scene.add(new T.AmbientLight('#6d7fa8', .16));
  const std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .6, metalness: .3 }, o)), add = (geo, m, x, y, z, p) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); (p || scene).add(o); return o; };
  // odwiert Kola
  const steel = std('#a9b4c2', { roughness: .32, metalness: .85 }), px = 9.6, pz = 2.4; add(new T.CylinderGeometry(.16, .16, 110, 14), steel, px, 46 + 55, pz); for (let y = 48; y < 152; y += 5.2) add(new T.CylinderGeometry(.25, .25, .7, 14), steel, px, y, pz);
  const bit = new T.Group(); bit.position.set(px, 45.4, pz); scene.add(bit); add(new T.ConeGeometry(.55, 1.2, 9).rotateX(Math.PI), std('#e0b45a', { roughness: .3, metalness: .8 }), 0, 0, 0, bit); for (let i = 0; i < 3; i++) { const c = add(new T.SphereGeometry(.24, 10, 8), steel, Math.cos(i * 2.1) * .32, -.35, Math.sin(i * 2.1) * .32, bit); c.scale.y = 1.3; }
  const bitL = pt('#ffd08a', 26, 13, px - 1, 44.5, pz + 2.6);
  // kopalnia złota
  const wood = std('#5d4a38', { roughness: .95, metalness: 0 }); [-13, -9.2, -5.4].forEach(x => { add(new T.BoxGeometry(.42, 6, .42), wood, x, 61.6, -2.2); add(new T.BoxGeometry(.42, 6, .42), wood, x, 61.6, -5.4); }); add(new T.BoxGeometry(9.4, .45, .5), wood, -9.2, 64.4, -2.2);
  const lampM = new T.MeshBasicMaterial({ color: new T.Color('#ffd9a0').multiplyScalar(9) }); [[-11, 63.7, -2.6], [-7.3, 63.7, -2.6]].forEach(q => add(new T.SphereGeometry(.16, 12, 8), lampM, q[0], q[1], q[2])); pt('#ffb56a', 60, 15, -9, 62.9, -2.2);
  [-1, 1].forEach(d => { const r = add(new T.BoxGeometry(11, .12, .12), steel, -9, 59.35, -3.3 + d * .55); r.rotation.y = .03; }); const cart = new T.Group(); cart.position.set(-10.2, 60, -3.3); scene.add(cart); add(new T.BoxGeometry(1.7, .9, 1.2), std('#6b7078', { roughness: .5, metalness: .7 }), 0, .1, 0, cart); for (let i = 0; i < 12; i++) add(new T.IcosahedronGeometry(.2 + R() * .14, 0), std('#e6b04a', { roughness: .35, metalness: .9 }), (R() - .5) * 1.3, .62 + R() * .2, (R() - .5) * .8, cart);
  // jaskinia z kryształami
  const cN = G.lo ? 60 : 130, cg = new T.CylinderGeometry(.0, .5, 1, 6, 1); cg.translate(0, .5, 0); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < .9) {} } const cry = new T.CylinderGeometry(.42, .5, .78, 6, 1).translate(0, .39, 0), tip = new T.ConeGeometry(.42, .3, 6).translate(0, .93, 0);
  const cm = new T.MeshStandardMaterial({ color: '#c9a8ff', roughness: .08, metalness: .15, emissive: '#5a1cff', emissiveIntensity: 1, flatShading: true }), _c = (cm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float cy;varying vec3 cw;').replace('#include <begin_vertex>', '#include <begin_vertex>\ncy=position.y;cw=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float cy;varying vec3 cw;').replace('#include <emissivemap_fragment>', 'float ce=pow(clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),2.2);totalEmissiveRadiance=mix(vec3(.05,.01,.22),vec3(.42,.16,1.),smoothstep(0.,1.05,cy))*(.25+1.1*cy*cy)+vec3(.75,.6,1.)*ce*.55;diffuseColor.rgb*=.35+.65*fract(sin(floor(cw.y*9.+cw.x*7.))*43.7);'); }), I1 = new T.InstancedMesh(cry, cm, cN), I2 = new T.InstancedMesh(tip, cm, cN), M = new T.Matrix4(), Q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), sc = new T.Vector3(), ps = new T.Vector3(), col = new T.Color();
  for (let i = 0; i < cN; i++) { const a = R() * TAU, k = .62 + R() * .36, x = 7.5 + Math.cos(a) * 8 * k, y = 86 + Math.sin(a) * 6.2 * k; ps.set(x, y, depth(x, y) - .2); v.set(7.5 - x + (R() - .5) * 4, 86 - y + (R() - .5) * 4, 4 + R() * 5).normalize(); Q.setFromUnitVectors(up, v); const h = (.7 + Math.pow(R(), 2.2) * 3.6), w = .22 + h * .13; sc.set(w, h, w); M.compose(ps, Q, sc); I1.setMatrixAt(i, M); I2.setMatrixAt(i, M); col.setHSL(.70 + R() * .16, .8, .62 + R() * .2); I1.setColorAt(i, col); I2.setColorAt(i, col); } scene.add(I1, I2);
  const caveL = pt('#8a5cff', 70, 17, 7.5, 86, -2.4); pt('#38e0d0', 40, 13, 7, 81.6, -3);
  const pool = add(new T.CircleGeometry(5.4, 40).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#0d5a66', roughness: .05, metalness: .3, emissive: '#0fb9b0', emissiveIntensity: .35 }), 7.2, 80.9, -4.9); pool.scale.set(.82, 1, .5);
  // amonity: zwinięte muszle w wapieniu
  const amm = (r0, seed) => { const nU = 260, nV = 16, turns = 3.4, vt = [], ix = []; for (let i = 0; i <= nU; i++) { const a = i / nU * turns * TAU, gR = Math.exp(.165 * (a - turns * TAU)), cr = r0 * gR, tr = cr * .30 * (1 + .09 * Math.sin(a * 15)); for (let j = 0; j <= nV; j++) { const b = j / nV * TAU; vt.push((cr - tr * .9 + tr * Math.cos(b)) * Math.cos(a), (cr - tr * .9 + tr * Math.cos(b)) * Math.sin(a), tr * .85 * Math.sin(b)); } } for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) { const a = i * (nV + 1) + j, b = a + nV + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(vt, 3)); q.setIndex(ix); q.computeVertexNormals(); return q; };
  const am = std('#cdb58a', { roughness: .55, metalness: .05, side: T.DoubleSide }); [[-7.6, 103, 2.5], [-2.6, 107.2, 1.35], [5.4, 104, 1.8], [-11.5, 108.6, 1.1], [1.6, 100.4, .9]].forEach((q, i) => { const o = add(amm(q[2], i), am, q[0], q[1], depth(q[0], q[1]) + .1); o.rotation.set((R() - .5) * .5, (R() - .5) * .5, R() * TAU); }); const fosL = pt('#ffe2b0', 50, 17, -4, 105.5, 6);
  // metro
  [-1, 1].forEach(d => add(new T.BoxGeometry(80, .14, .14), steel, 0, 125.0, -4.1 + d * .7)); const slab = add(new T.BoxGeometry(80, .3, 3.6), std('#5b6068', { roughness: .95, metalness: 0 }), 0, 124.75, -4.1);
  const train = new T.Group(); train.position.set(0, 126.6, -4.1); scene.add(train); const winM = new T.MeshBasicMaterial({ color: new T.Color('#ffeec8').multiplyScalar(3.2) }), carM = std('#d7dde6', { roughness: .3, metalness: .5 }), red = std('#c8242f', { roughness: .4 });
  for (let i = 0; i < 4; i++) { const x = i * 11.2; add(new T.BoxGeometry(10.8, 3, 2.7), carM, x, 0, 0, train); add(new T.BoxGeometry(10.82, .5, 2.74), red, x, -1.05, 0, train); for (let k = 0; k < 6; k++) add(new T.PlaneGeometry(1.15, 1.05), winM, x - 4.4 + k * 1.76, .35, 1.36, train); }
  const headL = pt('#ffeccc', 90, 22, 0, 127, -1.6); const lm = new T.MeshBasicMaterial({ color: new T.Color('#cfe4ff').multiplyScalar(4) }); for (let x = -36; x < 40; x += 8) add(new T.BoxGeometry(1.4, .12, .16), lm, x, 130.0, -3.2); pt('#bcd6ff', 40, 20, 5, 129, -1);
  // rury i korzenie tuż pod ulicą
  const tube = (a, r, m) => { const c = new T.CatmullRomCurve3(a.map(q => new T.Vector3(...q))); scene.add(new T.Mesh(new T.TubeGeometry(c, 48, r, 8), m)); }; tube([[-40, 141, 1.2], [-10, 141.4, 1.5], [12, 140.8, 1.4], [40, 141.2, 1.3]], .55, std('#3c6fae', { roughness: .45, metalness: .5 })); tube([[-40, 143.6, .9], [0, 143.3, 1.3], [40, 143.8, 1]], .28, std('#d8a03a', { roughness: .5, metalness: .4 }));
  for (let i = 0; i < 26; i++) { let x = (R() - .5) * 40, y = TOP, a = []; for (let k = 0; k < 6; k++) { a.push([x, y, depth(x, Math.min(y, 150)) + .35]); x += (R() - .5) * 2.6; y -= .7 + R() * 1.7; } tube(a, .05 + R() * .11, wood); }
  const street = pt('#ffcf8f', 260, 34, 0, TOP + 5, 11);
  // drobiny w powietrzu
  const N = G.lo ? 200 : 520, da = new Float32Array(N * 3); for (let i = 0; i < N; i++) { da[i * 3] = (R() - .5) * 26; da[i * 3 + 1] = R() * 40; da[i * 3 + 2] = 2 + R() * 14; } const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(da, 3)); const du = { y: { value: 0 }, t: { value: 0 }, px: { value: 1 }, c: { value: new T.Color() } };
  const dust = new T.Points(dg, new T.ShaderMaterial({ uniforms: du, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'uniform float y;uniform float t;uniform float px;varying float a;void main(){vec3 p=position;p.y=mod(p.y+t*.25,40.)+floor((y-p.y)/40.+.5)*40.;p.x+=sin(t*.3+p.y)*.4;vec4 e=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;a=smoothstep(.5,3.,-e.z);gl_PointSize=min(px*26./-e.z,9.*px);}', fragmentShader: 'varying float a;uniform vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*exp(-r*r*4.)*a,1.);}' })); dust.frustumCulled = false; scene.add(dust);
  s.labels = [
    { a: at(3, .20), b: at(3, .37), t: 'Najgłębszy odwiert świata', s: 'Kola, 12 262 m', p: new T.Vector3(px, 45, pz) }, { a: at(3, .33), b: at(3, .47), t: 'Najgłębsza kopalnia', s: 'Mponeng (RPA), ok. 4 km', p: new T.Vector3(-9, 62.4, -1.5) },
    { a: at(3, .47), b: at(3, .62), t: 'Najgłębsza poznana jaskinia', s: 'Weriowkina, ponad 2,2 km', p: new T.Vector3(5.5, 87.5, -1), left: true }, { a: at(3, .60), b: at(3, .73), t: 'Amonity', s: 'wymarły razem z dinozaurami', p: new T.Vector3(-7.6, 103, 1) }, { a: at(3, .755), b: at(3, .89), t: 'Metro', s: 'kilkanaście metrów pod ulicą', p: new T.Vector3(-4, 128, -2) }
  ];
  const fogC = new T.Color(); s.scene.fog = new T.FogExp2(0x0a0605, .016);
  s.update = (u0, dt, t) => {
    const k = loc(u0, at(3, 0), at(3, 1)), y = mix(-2, TOP + 3, k), pr = s.port ? 1.0 : 0; ru.tm.value = t;
    // kamera zbliża się do kolejnych miejsc
    const cx = [[0, 0], [.27, 5.5], [.395, -6.5], [.55, 6], [.67, -4], [.81, 0], [1, 0]]; let i = 1; while (i < cx.length - 1 && k > cx[i][0]) i++; const f = smooth(cx[i - 1][0], cx[i][0], k), x = mix(cx[i - 1][1], cx[i][1], f) * (1 + pr * .35);
    cam.position.set(x * .55 + Math.sin(t * .17) * .25, y - 1.5, 15.6 - 2 * Math.sin(k * 9) + pr * 5); cam.up.set(Math.sin(k * 7) * .05, 1, 0); cam.lookAt(x * 1.05, y + mix(1.8, 5, smooth(.86, 1, k)), 0);
    lamp.position.set(x * .6 + 3, y + 5, 13); lamp.intensity = mix(120, 230, smooth(.08, .3, k)); lava.intensity = 420 * (.85 + .15 * Math.sin(t * 2.1) * Math.sin(t * 1.3)); bit.rotation.y = t * 5; bitL.intensity = 24 + 6 * Math.sin(t * 13);
    const tr = loc(k, .74, .99); train.position.x = mix(34, -52, tr); headL.position.x = train.position.x - 6; caveL.intensity = 72 + 14 * Math.sin(t * .9);
    [bitL, caveL, fosL, headL, street].forEach(l => { l.visible = Math.abs(l.position.y - y) < 34; }); du.y.value = y; du.t.value = t; du.px.value = pxr(G); du.c.value.set(k < .2 ? '#ff7a30' : '#cdbb9c').multiplyScalar(k < .2 ? .9 : .22);
    fogC.set('#2a0c04').lerp(new T.Color('#07070b'), smooth(.05, .3, k)); scene.fog.color.copy(fogC); scene.background = fogC;
  };
  return s;
};

// ═════════════════════════════════════════════════════════════
//  3. MIASTO — z ulicy ponad chmury. 1 jednostka = 1 metr
// ═════════════════════════════════════════════════════════════
S.miasto = G => {
  const T = G.T, s = base(G, 60, .5, 60000), { scene, cam } = s, { at, mix, smooth } = G, R = rng(21), PITCH = 92; s.bloom = .20;
  const HZ = `uniform vec3 fog;uniform float fd;vec3 haze(vec3 c,vec3 w){float d=distance(w,cameraPosition);float h=exp(-max(w.y,0.)/420.);float f=1.-exp(-d*fd*(.25+.75*h));return mix(c,fog,clamp(f,0.,1.));}`;
  const fu = { fog: { value: new T.Color() }, fd: { value: .0002 }, t: { value: 0 } };
  // dalej od centrum ulice wyginają się i skręcają, a przez miasto płynie rzeka
  const wx = (x, z) => 135 * smooth(420, 2100, Math.hypot(x, z)) * (Math.sin(z * .0021 + 1) + .6 * Math.sin(x * .0031 + z * .0013)), wz = (x, z) => 135 * smooth(420, 2100, Math.hypot(x, z)) * (Math.sin(x * .0019 + 2) + .6 * Math.sin(z * .0029 - x * .0017)), river = (x, z) => Math.abs(x - 760 - 260 * Math.sin(z * .0011) - z * .16);
  const WARP = 'vec2 bend(vec2 p){float a=135.*smoothstep(420.,2100.,length(p));return a*vec2(sin(p.y*.0021+1.)+.6*sin(p.x*.0031+p.y*.0013),sin(p.x*.0019+2.)+.6*sin(p.y*.0029-p.x*.0017));}float river(vec2 p){return abs(p.x-760.-260.*sin(p.y*.0011)-p.y*.16);}';
  // budynki
  const bs = [], n = G.lo ? 22 : 34; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const cx = (i + .5) * PITCH, cz = (j + .5) * PITCH, d = Math.hypot(cx, cz * .8); if (d > n * PITCH) continue; const core = Math.exp(-Math.pow(d / 560, 2)), mid = Math.exp(-Math.pow(d / 1500, 2)), park = R() < .05 + .45 * smooth(1500, 3100, d) && d > 250; if (park || river(cx, cz) < 150) continue;
    const m = R() < .35 + .3 * core ? 1 : R() < .5 ? 2 : 4; for (let k = 0; k < m; k++) {
      const w = m === 1 ? 44 + R() * 18 : 27 + R() * 5, z = m === 4 ? 27 + R() * 5 : 44 + R() * 18, ox = m === 1 ? 0 : (k % 2 ? 1 : -1) * 17, oz = m === 4 ? (k > 1 ? 1 : -1) * 17 : 0; let h = 9 + R() * 15 + mid * Math.pow(R(), 3.2) * 105 + core * (30 + Math.pow(R(), 1.6) * 210); if (d < 130) h = Math.max(h, 95 + R() * 90);
      const X = cx + ox + wx(cx, cz), Z = cz + oz + wz(cx, cz); bs.push([X, 0, Z, w, h, z]); if (h > 90 && R() < .7) { const q = .55 + R() * .25; bs.push([X, h, Z, w * q, h * (.12 + R() * .28), z * q]); }
    } }
  // najwyższa wieża z iglicą
  const tx = 1.5 * PITCH, tz = -3.5 * PITCH; for (let i = bs.length - 1; i >= 0; i--) if (Math.hypot(bs[i][0] - tx, bs[i][2] - tz) < 50) bs.splice(i, 1); [[52, 190, 52, 0], [42, 40, 42, 190], [28, 16, 28, 230], [5, 34, 5, 246], [1.6, 30, 1.6, 280]].forEach(q => bs.push([tx, q[3], tz, q[0], q[1], q[2]]));
  const bg = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), bm = mat(G, { uniforms: fu, vertexShader: 'varying vec3 w;flat varying vec3 n;flat varying vec3 b;flat varying float h;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;n=normal;b=instanceMatrix[3].xyz;h=instanceMatrix[1][1];gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: NOISE + HZ + `uniform float t;varying vec3 w;flat varying vec3 n;flat varying vec3 b;flat varying float h;float r2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){float sd=r2(b.xz*.13+b.y);vec3 V=normalize(cameraPosition-w);vec3 c;float dist=distance(w,cameraPosition);
     if(abs(n.y)>.5){vec2 rf=abs(fract(w.xz/9.)-.5);c=vec3(.020,.020,.026)*(.5+.9*vn(w*.3))*(1.-.4*step(.44,max(rf.x,rf.y)));c+=vec3(1.,.6,.3)*.10*step(.80,r2(floor(w.xz/9.)+sd))*(1.-smoothstep(.05,.4,length(rf)));}else{float x=abs(n.x)>.5?w.z:w.x;float fw=mix(2.2,4.2,step(.5,sd)),fh=3.6;vec2 g=vec2(x/fw,(w.y)/fh);vec2 id=floor(g),f=fract(g);float glass=step(.42,sd);
      vec2 fwd=fwidth(g);float far=clamp(max(fwd.x,fwd.y)*1.3,0.,1.);vec2 mg=mix(vec2(.20,.26),vec2(.045,.09),glass);vec2 e=max(fwd*.8,vec2(.02));float win=smoothstep(mg.x-e.x,mg.x+e.x,f.x)*smoothstep(mg.x-e.x,mg.x+e.x,1.-f.x)*smoothstep(mg.y-e.y,mg.y+e.y,f.y)*smoothstep(.06-e.y,.06+e.y,1.-f.y);
      float cell=r2(id+floor(b.xz)*1.7+n.xz*31.);float fl=r2(vec2(id.y,sd*91.));float occ=mix(.18,.52,r2(vec2(sd,3.1)));float lit=step(1.-occ*(.45+1.1*step(.62,fl)),cell);
      vec3 warm=mix(vec3(1.,.56,.22),vec3(1.,.80,.52),r2(id*1.3+7.));warm=mix(warm,vec3(.62,.80,1.),step(.80,r2(vec2(sd*17.,2.)))*.85);float inside=.45+.75*r2(id+.5)+.5*(1.-f.y);
      vec3 wall=mix(vec3(.055,.048,.044),vec3(.016,.020,.028),glass)*(.7+.6*sd)*(.72+.56*vn(vec3(x*.55,w.y*.55,sd*9.)))*(1.-.35*step(.93,fract(w.y/3.6)));float st=exp(-w.y/16.);wall+=vec3(1.,.55,.22)*st*.085*(1.-glass*.4);float fr=pow(clamp(1.-dot(n,V),0.,1.),4.);vec3 refl=mix(vec3(.050,.036,.034),vec3(.012,.021,.048),smoothstep(-.1,.45,reflect(-V,n).y));
      {vec2 z=(f-mg)/max(1.-2.*mg,vec2(.01));float bl=r2(id*2.7+3.);float drop=step(.45,bl)*bl*.75;vec3 rm=warm*(.30+.85*smoothstep(0.,.95,z.y))*(.55+.45*smoothstep(.0,.22,z.x)*smoothstep(.0,.22,1.-z.x));rm+=warm*1.6*exp(-pow(length((z-vec2(.2+.6*r2(id+4.),.88))*vec2(2.6,5.)),2.)*3.);float fu=step(z.y,.16+.34*r2(vec2(floor(z.x*5.),id.x+id.y*3.)))*step(.35,r2(vec2(floor(z.x*5.),id.y+id.x*5.)));rm*=1.-.72*fu;rm=mix(rm,warm*.62*(.85+.15*step(.5,fract(z.y*16.))),step(1.-drop,z.y));inside=mix(inside,1.,1.);warm=mix(rm,warm,far)*.95;win*=1.-(1.-glass)*(1.-smoothstep(.02,.035,abs(z.x-.5)))*(1.-far);}
      vec3 off=mix(vec3(.010,.012,.017),refl*(.35+1.6*fr),.4+.6*glass);vec3 on=warm*inside*1.25;vec3 near=mix(wall,mix(off,on,lit),win);vec3 avg=mix(wall,mix(off,warm*.80,occ*.60*(.5+step(.62,fl)*.8)),mix(.42,.78,glass));c=mix(near,avg,far);
      float shop=1.-smoothstep(3.6,4.6,w.y);if(b.y<1.)c=mix(c,mix(vec3(1.,.72,.42),vec3(.5,.8,1.),step(.6,r2(vec2(floor(x/9.),sd))))*(.35+1.5*step(.35,r2(vec2(floor(x/9.),sd+2.))))*smoothstep(.02,.08,fract(x/9.))*smoothstep(.3,.9,w.y),shop*.8);
      float top=smoothstep(h+b.y-1.6,h+b.y-.6,w.y);c=mix(c,vec3(.03,.03,.035)+step(.72,sd)*vec3(.25,.6,1.)*1.6,top*step(60.,h));}
     gl_FragColor=vec4(haze(c,w),1.);}` });
  const im = new T.InstancedMesh(bg, bm, bs.length), M = new T.Matrix4(); bs.forEach((q, i) => im.setMatrixAt(i, M.makeScale(q[3], q[4], q[5]).setPosition(q[0], q[1], q[2]))); im.frustumCulled = false; scene.add(im);
  // ziemia: ulice, chodniki, kałuże światła latarni
  const gr = new T.Mesh(new T.PlaneGeometry(52000, 52000).rotateX(-Math.PI / 2), mat(G, { uniforms: fu, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: NOISE + HZ + WARP + `varying vec3 w;void main(){float d=distance(w,cameraPosition);vec2 wp=w.xz-bend(w.xz);vec2 g=wp/92.;vec2 f=abs(fract(g+.5)-.5)*92.;float rv=river(wp);float wet=1.-smoothstep(118.,132.,rv);vec2 fw=fwidth(w.xz)*1.2;float rx=1.-smoothstep(9.-fw.x,9.+fw.x,f.x),rz=1.-smoothstep(9.-fw.y,9.+fw.y,f.y);float road=max(rx,rz);float city=1.-smoothstep(2300.,3300.,length(w.xz));
     vec3 c=mix(vec3(.030,.029,.030),vec3(.0105,.011,.013),road)*(.7+.6*vn(vec3(w.xz*.9,1.)));float cross=rx*rz;vec2 l=abs(fract(wp/12.)-.5);float dash=(step(l.y,.25)*(1.-smoothstep(.12,.2+fw.x,f.x))*(1.-rz)+step(l.x,.25)*(1.-smoothstep(.12,.2+fw.y,f.y))*(1.-rx));c+=vec3(.16)*dash*(1.-cross)*(1.-smoothstep(150.,600.,d));
     vec2 a=abs(fract(wp/23.)-.5)*23.;float lx=exp(-(pow(f.x-10.5,2.)+pow(a.y,2.))/38.),lz=exp(-(pow(f.y-10.5,2.)+pow(a.x,2.))/38.);c+=vec3(1.,.55,.20)*mix(.34,1.9,max(rx*step(abs(fract(floor(g.x+.5)*.25)),.01),rz*step(abs(fract(floor(g.y+.5)*.25)),.01)))*(.05+mix(lx,.20,smoothstep(200.,1200.,d))*.42*step(f.x,24.)+mix(lz,.20,smoothstep(200.,1200.,d))*.42*step(f.y,24.))*city*(.5+road*1.5)*(.55+.9*vn(vec3(floor(g+.5)*1.7,2.)));c+=vec3(1.,.50,.18)*.035*city*(.5+vn(vec3(w.xz*.004,7.)));float bridge=rz*step(.5,fract(floor(g.y+.5)*.25)*4.*.5)*step(fract(floor(g.y+.5)*.25),.01);vec3 rc=vec3(.006,.010,.018)+vec3(1.,.55,.22)*.16*pow(vn(vec3(w.x*.05,w.z*.42,1.)),3.)*exp(-(130.-min(rv,130.))/38.);c=mix(c,rc,wet*(1.-bridge));c+=vec3(1.,.6,.28)*.5*exp(-pow((rv-136.)/5.,2.))*step(a.y,4.)*city;
     float suburb=smoothstep(.52,.75,vn(vec3(w.xz*.0011,4.)))*(1.-smoothstep(3000.,21000.,length(w.xz)))*(1.-city);c+=vec3(1.,.55,.22)*suburb*.035;gl_FragColor=vec4(haze(c,w),1.);}` })); scene.add(gr);
  // światła: samochody, latarnie, przedmieścia, lampy ostrzegawcze
  const pts = (N, fill, vs, extra) => { const a = new Float32Array(N * 4), c = new Float32Array(N * 3); for (let i = 0; i < N; i++) fill(i, a, c); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('q', new T.BufferAttribute(a, 4)); g.setAttribute('c', new T.BufferAttribute(c, 3)); const uu = Object.assign({ px: { value: 1 } }, fu, extra); const o = new T.Points(g, new T.ShaderMaterial({ uniforms: uu, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 q;attribute vec3 c;uniform float t;uniform float px;uniform float fd;varying vec3 k;' + WARP + vs, fragmentShader: 'varying vec3 k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k*(exp(-r*r*9.)+.16*exp(-r*r*2.)*(1.-min(r,1.))),1.);}' })); o.frustumCulled = false; o.uu = uu; scene.add(o); return o; };
  const END = 'vec4 e=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;float d=length(e.xyz);float z=S*px*1000./d;gl_PointSize=clamp(z,1.9*px,46.*px);k=c*min(1.,z/(1.9*px)*1.9+.10)*exp(-d*fd*.55)*smoothstep(1.,7.,d);}', road = () => Math.round((R() + R() + R() - 1.5) * 1.33 * n) * PITCH;
  const cars = pts(G.lo ? 2200 : 6500, (i, a, c) => { const pair = i % 2, ref = i - pair; if (!pair) { a[i * 4] = R() < .20 ? 0 : R() < .7 ? Math.round((R() - .5) * n / 2) * 4 * PITCH : road(); a[i * 4 + 1] = (R() - .5) * 2 * n * PITCH; a[i * 4 + 2] = (R() < .5 ? -1 : 1) * (9 + R() * 9); a[i * 4 + 3] = a[i * 4] === 0 && R() < .8 ? 0 : R() < .5 ? 0 : 1; if (a[i * 4] === 0) a[i * 4 + 1] *= .32; } else for (let k = 0; k < 4; k++) a[i * 4 + k] = a[ref * 4 + k]; if (pair) c.set([2.4, .10, .05], i * 3); else c.set([3.0, 2.6, 2.0], i * 3); },
    'void main(){float L=' + (2 * n * PITCH).toFixed(1) + ';float x=(q.x==0.?mod(q.y+q.z*t+1000.,2000.)-1000.:mod(q.y+q.z*t+L*.5,L)-L*.5);float lane=sign(q.z)*(3.+fract(q.y*.37)*3.2);bool rear=c.r>c.g*3.;x+=sign(q.z)*(rear?-2.2:2.2);vec3 p=q.w<.5?vec3(q.x+lane,.8,x):vec3(x,.8,q.x-lane);p.xz+=bend(p.xz);vec3 to=normalize(cameraPosition-p);vec3 dr=q.w<.5?vec3(0.,0.,sign(q.z)):vec3(sign(q.z),0.,0.);float fc=dot(to,dr)*(rear?-1.:1.);float S=river(p.xz-bend(p.xz))<128.?0.:1.9*(.40+.60*smoothstep(-.1,.7,fc));' + END);
  const lamps = pts(G.lo ? 2600 : 9000, (i, a, c) => { if (i < 260) { a[i * 4] = (i & 1 ? -1 : 1) * 10.5; a[i * 4 + 1] = ((i >> 1) - 65) * 23; a[i * 4 + 3] = 0; c.set([2.6, 1.45, .55], i * 3); return; } const r = road(), z = Math.round((R() - .5) * 2 * n * PITCH / 23) * 23; a[i * 4] = r + (R() < .5 ? -1 : 1) * 10.5; a[i * 4 + 1] = z; a[i * 4 + 3] = R() < .5 ? 0 : 1; c.set(R() < .8 ? [2.6, 1.45, .55] : [1.7, 1.9, 2.3], i * 3); }, 'void main(){vec3 p=q.w<.5?vec3(q.x,7.5,q.y):vec3(q.y,7.5,q.x);float S=river(p.xz)<128.?0.:2.4;p.xz+=bend(p.xz);' + END);
  const sub = pts(G.lo ? 7000 : 26000, (i, a, c) => { const th = R() * TAU, ray = R() < .16, an = ray ? Math.round(th / TAU * 9) / 9 * TAU + .21 + (R() - .5) * .012 : th, r = 2800 + Math.pow(R(), 1.7) * 21000; let x = Math.cos(an) * r, z = Math.sin(an) * r; if (!ray) { const cl = Math.floor(R() * 60), q = rng(cl + 3), ca = q() * TAU, cr = 4000 + q() * 18000; if (R() < .7) { x = Math.cos(ca) * cr + (R() + R() - 1) * 1100; z = Math.sin(ca) * cr + (R() + R() - 1) * 1100; } } a[i * 4] = x; a[i * 4 + 1] = z; const b = .5 + R() * 1.1; c.set(R() < .85 ? [2.2 * b, 1.2 * b, .45 * b] : [1.5 * b, 1.7 * b, 2 * b], i * 3); }, 'void main(){vec3 p=vec3(q.x,6.,q.y);float S=5.;' + END);
  const tall = bs.filter(q => q[1] + q[4] > 120); const red = pts(tall.length, (i, a, c) => { const q = tall[i]; a[i * 4] = q[0]; a[i * 4 + 1] = q[2]; a[i * 4 + 2] = q[1] + q[4] + 1.5; a[i * 4 + 3] = R(); c.set([5, .25, .15], i * 3); }, 'void main(){vec3 p=vec3(q.x,q.z,q.y);float S=2.6*(.35+.65*smoothstep(.2,.9,sin(t*2.4+q.w*1.5)));' + END);
  // niebo i chmury
  const dome = new T.Mesh(new T.SphereGeometry(50000, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { hi: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}', fragmentShader: 'varying vec3 d;uniform float hi;void main(){float y=normalize(d).y;vec3 c=mix(vec3(.055,.034,.034),vec3(.007,.011,.028),smoothstep(-.02,.32,y));c=mix(c,vec3(.0012,.0022,.007)+vec3(.010,.022,.05)*exp(-abs(y)*9.),hi);gl_FragColor=vec4(c,1.);}' })); dome.renderOrder = -20; dome.frustumCulled = false; scene.add(dome);
  const st = starPoints(G, scene, true, .5); const cN = G.lo ? 90 : 240, cg = new T.InstancedBufferGeometry(); const pl = new T.PlaneGeometry(1, 1); cg.index = pl.index; cg.setAttribute('position', pl.attributes.position); cg.setAttribute('uv', pl.attributes.uv); const cp = new Float32Array(cN * 4), cr = new Float32Array(cN); const L = [];
  for (let i = 0; i < cN; i++) { const r = Math.pow(R(), .62) * 15000, a = R() * TAU; L.push([Math.cos(a) * r, 2300 + (R() - .5) * 900 + r * .02, Math.sin(a) * r, 1400 + R() * 2600]); } L.sort((a, b) => a[1] - b[1]); L.forEach((q, i) => { cp.set(q, i * 4); cr[i] = R(); }); cg.setAttribute('q', new T.InstancedBufferAttribute(cp, 4)); cg.setAttribute('r', new T.InstancedBufferAttribute(cr, 1)); cg.instanceCount = cN;
  const cu = { map: { value: null }, o: { value: 1 }, on: { value: 0 } }, cl = new T.Mesh(cg, new T.ShaderMaterial({ uniforms: cu, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 q;attribute float r;varying vec2 v;varying float al;varying float up;void main(){float f=floor(r*4.);v=(uv+vec2(mod(f,2.),floor(f/2.)))*.5;vec4 e=viewMatrix*vec4(q.xyz,1.);float a=(r*7.3)*6.283;vec2 p=position.xy;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;e.xy+=p*q.w;gl_Position=projectionMatrix*e;float d=length(e.xyz);al=smoothstep(120.,900.,d)*(1.-smoothstep(9000.,17000.,d));up=smoothstep(-300.,500.,cameraPosition.y-q.y);}', fragmentShader: 'uniform sampler2D map;uniform float o;uniform float on;varying vec2 v;varying float al;varying float up;void main(){vec4 c=texture2D(map,v);vec3 k=mix(vec3(.10,.060,.042)*(1.6-c.r),vec3(.035,.050,.085)*(.25+1.5*c.r)+vec3(.030,.016,.008),up);gl_FragColor=vec4(k,c.a*al*o*on*.82);}' })); cl.frustumCulled = false; cl.renderOrder = 5; scene.add(cl); G.tex('oblok.webp', t => { cu.map.value = t; cu.on.value = 1; });
  s.update = (u0, dt, t) => {
    const k = loc(u0, at(4, 0), at(4, 1)), px0 = pxr(G); const h = k < .1 ? mix(1.6, 5, k / .1) : k < .55 ? Math.exp(mix(Math.log(5), Math.log(330), smooth(.1, .55, k) * .5 + (k - .1) / .45 * .5)) : Math.exp(mix(Math.log(330), Math.log(12500), Math.pow((k - .55) / .45, 1.05)));
    const pitch = k < .5 ? mix(34, -14, smooth(.02, .5, k)) : mix(-14, -78, smooth(.5, .96, k)); const yaw = mix(-.04, .5, smooth(.05, .75, k)) + smooth(.75, 1, k) * .5;
    cam.position.set(1.5 + smooth(.15, .6, k) * 34, h, mix(90, -40, smooth(0, .5, k)) - smooth(.4, 1, k) * 100); cam.rotation.order = 'YXZ'; cam.rotation.set(pitch * RAD, yaw, Math.sin(k * 6) * .02); cam.near = Math.max(.5, h * .02); cam.updateProjectionMatrix();
    const hi = smooth(1500, 6000, h); fu.t.value = t; fu.fd.value = mix(.00042, .00006, smooth(100, 3500, h)); fu.fog.value.set('#241d25').lerp(new T.Color('#05070f'), hi).multiplyScalar(1); dome.material.uniforms.hi.value = hi; st.u.px.value = px0; st.u.gain.value = mix(.12, 1, hi); [cars, lamps, sub, red].forEach(o => { o.uu.px.value = px0; }); sub.visible = h > 40; cl.visible = h > 60;
  };
  return s;
};

// ═════════════════════════════════════════════════════════════
//  4. ZIEMIA I KSIĘŻYC — 1 jednostka = 1000 km
// ═════════════════════════════════════════════════════════════
function iss(G) {
  const T = G.T, g = new T.Group(), std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .5, metalness: .25 }, o)), add = (geo, m, x, y, z, p) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); (p || g).add(o); return o; };
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const cell = cv(256, 1024, (x, w, h) => { x.fillStyle = '#8a4a12'; x.fillRect(0, 0, w, h); for (let j = 0; j < 32; j++) for (let i = 0; i < 8; i++) { x.fillStyle = 'hsl(' + (22 + (i * 7 + j * 3) % 9) + ',72%,' + (24 + (i * 5 + j * 11) % 8) + '%)'; x.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29); } x.fillStyle = '#d9c49a'; x.fillRect(w / 2 - 3, 0, 6, h); });
  const skin = cv(512, 256, (x, w, h) => { x.fillStyle = '#e4e6ea'; x.fillRect(0, 0, w, h); const R = rng(4); for (let i = 0; i < 160; i++) { x.fillStyle = 'rgba(60,70,90,' + R() * .16 + ')'; x.fillRect((R() * 16 | 0) * 32, (R() * 8 | 0) * 32, 32, 32); } x.strokeStyle = 'rgba(40,50,70,.35)'; for (let i = 0; i < 17; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, h); x.stroke(); } });
  const wm = std('#ffffff', { map: skin }), gm = std('#aeb4be', { metalness: .6, roughness: .4 }), pm = std('#ffffff', { map: cell, side: T.DoubleSide, roughness: .22, metalness: .55, emissive: '#3a1804', emissiveIntensity: .25 }), rm = std('#f1f3f6', { roughness: .7, side: T.DoubleSide }), dk = std('#2b3038');
  // kratownica
  const n = 44, L = 9.6; const rail = new T.BoxGeometry(L, .035, .035); [[.17, .17], [.17, -.17], [-.17, .17], [-.17, -.17]].forEach(q => add(rail, gm, 0, q[0], q[1])); const br = new T.CylinderGeometry(.012, .012, .5, 5), bi = new T.InstancedMesh(br, gm, n * 4), M = new T.Matrix4(), e = new T.Euler(), Q = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const x = -L / 2 + (i + .5) * L / n, a = (i % 2 ? 1 : -1) * .66; e.set(k > 1 ? Math.PI / 2 : 0, 0, k > 1 ? 0 : a); Q.setFromEuler(e); if (k > 1) { e.set(Math.PI / 2, 0, 0); Q.setFromEuler(e); } M.compose(new T.Vector3(x, k > 1 ? (k === 2 ? .17 : -.17) : 0, k > 1 ? 0 : (k ? .17 : -.17)), Q, k > 1 ? new T.Vector3(1, .7, 1) : one); bi.setMatrixAt(i * 4 + k, M); } g.add(bi);
  add(new T.BoxGeometry(L * .92, .16, .16), dk);
  // osiem skrzydeł słonecznych
  [-4.55, -3.35, 3.35, 4.55].forEach(x => { [-1, 1].forEach(d => { const w = new T.Group(); w.position.set(x, 0, 0); w.rotation.x = .55; g.add(w); add(new T.CylinderGeometry(.03, .03, 3.4, 8), gm, 0, d * 1.9, 0, w); [-.27, .27].forEach(q => add(new T.PlaneGeometry(.48, 3.1), pm, q, d * 2.0, 0, w)); add(new T.BoxGeometry(1.1, .07, .07), gm, 0, d * .42, 0, w); add(new T.BoxGeometry(1.1, .06, .06), gm, 0, d * 3.58, 0, w); }); });
  // radiatory
  [-1.35, 1.35].forEach(x => { for (let i = -1; i < 2; i++) { const p = add(new T.PlaneGeometry(.42, 1.7), rm, x + i * .45, -.25, -1.15); p.rotation.x = 1.25; } });
  // moduły
  const cyl = (r, l, m) => new T.CylinderGeometry(r, r, l, 28), mod = (r, l, x, y, z, ax, m) => { const o = add(cyl(r, l), m || wm, x, y, z); if (ax === 'z') o.rotation.x = Math.PI / 2; if (ax === 'x') o.rotation.z = Math.PI / 2; [-1, 1].forEach(d => { const c = add(new T.CylinderGeometry(r * .6, r, r * .4, 28), gm, x, y, z); if (ax === 'z') { c.rotation.x = d * Math.PI / 2; c.position.z = z + d * (l / 2 + r * .2); } else if (ax === 'x') { c.rotation.z = -d * Math.PI / 2; c.position.x = x + d * (l / 2 + r * .2); } else { if (d < 0) c.rotation.x = Math.PI; c.position.y = y + d * (l / 2 + r * .2); } }); return o; };
  mod(.23, .95, 0, -.45, .35, 'z'); mod(.23, .75, 0, -.45, 1.45, 'z'); mod(.24, 1.2, .78, -.45, 1.5, 'x'); mod(.24, 1.6, -.95, -.45, 1.5, 'x'); mod(.2, .6, 0, -1.0, .35, 'y'); mod(.23, 1.1, 0, -.45, -.85, 'z'); mod(.22, 1.5, 0, -.45, -2.3, 'z'); mod(.17, .8, 0, -.95, -2.6, 'y', std('#c9ceb9', { roughness: .7 })); mod(.2, .6, .62, -.45, .35, 'x'); mod(.2, .6, -.62, -.45, .35, 'x');
  const cup = add(new T.CylinderGeometry(.11, .16, .12, 6), dk, -.62, -.72, .35); [-1, 1].forEach(d => { const p = add(new T.PlaneGeometry(1.5, .36), pm, d * 1.05, -.45, -2.3); p.rotation.x = -1.1; });
  add(new T.SphereGeometry(.17, 20, 14), wm, 0, -.45, -3.25); const cap = add(new T.ConeGeometry(.2, .4, 24), wm, 0, -.45, 2.15); cap.rotation.x = Math.PI / 2;
  return g;
}
S.ziemia = G => {
  const T = G.T, s = base(G, 48, .004, 2400), { scene, cam } = s, { at, mix, smooth } = G, R = 6.371, v = x => ({ value: x }); s.bloom = .15; s.vg = .55;
  const nb = sky(G, scene, 1500), llp = (la, lo) => { la *= RAD; lo *= RAD; return new T.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)); };
  const Pn = llp(51.6, 18.5), Ea = new T.Vector3(-Math.sin(18.5 * RAD), 0, -Math.cos(18.5 * RAD)), No = new T.Vector3().crossVectors(Pn, Ea), L = new T.Vector3();
  const bl = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); bl.needsUpdate = true;
  const eu = { day: v(bl), nig: v(bl), clo: v(bl), sk: v(bl), L: v(L), t: v(0), nk: v(1) };
  const em = mat(G, { uniforms: eu, vertexShader: 'varying vec2 q;varying vec3 w;varying vec3 n;void main(){q=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: NOISE + `uniform sampler2D day;uniform sampler2D nig;uniform sampler2D clo;uniform sampler2D sk;uniform vec3 L;uniform float t;uniform float nk;varying vec2 q;varying vec3 w;varying vec3 n;
    void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);float d=dot(N,L),D=distance(cameraPosition,w);vec3 k=texture2D(day,q).rgb;float near=1.-smoothstep(.5,3.2,D);
     vec2 cu=q+vec2(t*.00006,0.);vec4 dt=texture2D(sk,q*vec2(2.,1.)*70.);float c=texture2D(clo,cu+(dt.rg-.5)*.0011*near).r;c=smoothstep(.10,.92,c+(dt.b-.5)*.30*near*smoothstep(.05,.4,c));float sh=texture2D(clo,cu+vec2(.0011,.0007)).r;
     float sea=smoothstep(.02,.09,k.b-k.r);k=mix(k*vec3(1.12,1.04,.86),k*.55+vec3(.0,.006,.018),sea);float l=smoothstep(-.09,1.,d)*1.05;vec3 sun=mix(vec3(1.,.42,.16),vec3(1.,.97,.92),smoothstep(-.02,.30,d));
     vec3 o=k*(1.-.55*sh)*l*sun*1.62;vec3 H=normalize(L+V);o+=sun*(pow(max(dot(N,H),0.),190.)*.55+pow(max(dot(N,H),0.),30.)*.035)*sea*(1.-c)*smoothstep(0.,.2,d);o=mix(o,vec3(1.)*l*sun*1.45*(.82+.3*dt.b*near),c*.95);
     vec3 ci=texture2D(nig,q).rgb;float ld=max(ci.r-.012,0.);float n1=vn(vec3(q*vec2(44000.,22000.),2.)),n2=vn(vec3(q*vec2(15000.,7500.),5.)),n3=vn(vec3(q*vec2(90000.,45000.),8.));float gr=mix(1.,.04+15.*pow(n1,4.)*(.25+1.5*n2*n2)*(.35+1.3*n3),near*.92);float nt=1.-smoothstep(-.16,-.01,d);o+=pow(ld,1.45)*mix(vec3(1.,.56,.22),vec3(1.,.80,.55),smoothstep(.2,.8,ld*gr))*mix(5.,3.4,near)*gr*nt*nk*(1.-.75*c);o+=(vec3(.0016,.0026,.0052)*(.4+k*3.)+vec3(.005,.0065,.010)*c)*(1.-smoothstep(-.2,.05,d));
     float f=pow(clamp(1.-dot(N,V),0.,1.),3.4);o+=mix(vec3(1.,.36,.12),vec3(.20,.46,1.),smoothstep(-.10,.24,d))*f*smoothstep(-.26,.16,d)*mix(.16,1.2,smoothstep(1.5,9.,D));gl_FragColor=vec4(o,1.);}` });
  const earth = new T.Mesh(new T.SphereGeometry(R, G.lo ? 160 : 288, G.lo ? 100 : 180), em); scene.add(earth); const at1 = atmosphere(G, scene, R, { H: .030, day: '#3f86ff', set: '#ff6a24', k: 1.5, top: 1.10 }); at1.u.L.value = L;
  G.tex('ziemia-4k.webp', t => { eu.day.value = t; }); G.tex(G.hi ? 'noc-8k.webp' : 'noc-4k.webp', t => { eu.nig.value = t; }); G.tex('chmury-4k.webp', t => { eu.clo.value = t; }, { linear: 1, repX: 1 }); G.tex('skala.webp', t => { eu.sk.value = t; mm.u.sk.value = t; }, { linear: 1, rep: 1 });
  // Księżyc (na ekranie bliżej niż naprawdę, żeby było widać oba globy naraz)
  const Dc = Ea.clone().multiplyScalar(.60).addScaledVector(Pn, .74).addScaledVector(No, -.28).normalize(), MR = 1.737, mp = Dc.clone().multiplyScalar(74), mm = planetMat(G, { bump: 5.5, det: .5, dk: 26, k: 1.12 }); mm.u.L.value = L; const moon = new T.Mesh(new T.SphereGeometry(MR, 160, 100), mm); moon.position.copy(mp); moon.rotation.y = 2.2; scene.add(moon); G.tex('ksiezyc-4k.webp', t => { mm.u.map.value = t; });
  const sun = sunStar(G, scene, 1200, .85), st = iss(G), stH = new T.Group(); stH.add(st); st.scale.setScalar(.0142); scene.add(stH); const dl = new T.DirectionalLight('#fff0dc', 4.4), hl = new T.HemisphereLight('#8fb0e8', '#3a4a6a', 1.0), dl2 = new T.DirectionalLight('#cfe0ff', 1.5); scene.add(dl, hl, dl2);
  s.labels = [{ a: at(5, .17), b: at(5, .47), t: 'Międzynarodowa Stacja Kosmiczna', p: v => v.copy(stH.position).addScaledVector(Pn, .012) }, { a: at(6, .50), b: at(6, .98), t: 'Ziemia', p: new T.Vector3(0, 0, 0), cls: 'up' }];
  const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), up = new T.Vector3(), q0 = new T.Vector3(), sideM = Ea.clone().addScaledVector(Dc, -Ea.dot(Dc)).normalize(), upM = new T.Vector3().crossVectors(sideM, Dc);
  const p1 = Dc.clone().multiplyScalar(20.4), path = new T.CatmullRomCurve3([p1, Dc.clone().multiplyScalar(44).addScaledVector(sideM, 7).addScaledVector(upM, 2), mp.clone().addScaledVector(sideM, 5.4).addScaledVector(upM, 1.4), mp.clone().addScaledVector(Dc, 4.0).addScaledVector(sideM, 1.2).addScaledVector(upM, 1.75), mp.clone().addScaledVector(Dc, 9).addScaledVector(sideM, -.5).addScaledVector(upM, 3.4)]);
  s.update = (u0, dt, t) => {
    const k = loc(u0, at(5, 0), at(5, 1)), m = loc(u0, at(6, 0), at(6, 1)); eu.t.value = t;
    const dep = mix(44, 11, smooth(.05, .52, k)) * RAD; L.copy(Ea).multiplyScalar(Math.cos(dep)).addScaledVector(No, -.24).addScaledVector(Pn, -Math.sin(dep)).normalize(); if (k > .5) { B.copy(Ea).multiplyScalar(.93).addScaledVector(No, -.42).addScaledVector(Pn, .08).normalize(); L.lerp(B, smooth(.5, 1, k)).normalize(); }
    if (m > 0) L.lerp(B.copy(sideM).addScaledVector(Dc, .22).normalize(), smooth(0, .35, m)).normalize();
    if (m <= 0) {
      const o = smooth(.50, 1, k), alt = Math.exp(mix(Math.log(mix(.62, .42, smooth(0, .3, k))), Math.log(14), Math.pow(o, 1.15))); A.copy(Pn).addScaledVector(Ea, -.10 + .13 * Math.min(k / .5, 1)).addScaledVector(No, -.05).normalize().lerp(Dc, smooth(0, .9, o)).normalize();
      cam.position.copy(A).multiplyScalar(R + alt); const hz = smooth(.04, .34, k) * (1 - o); B.copy(Ea).addScaledVector(No, -.16).normalize(); const pit = mix(-86, -19.5, smooth(.04, .36, k)) * RAD; C.copy(B).multiplyScalar(Math.cos(pit)).addScaledVector(A, Math.sin(pit)).normalize(); q0.copy(cam.position).multiplyScalar(-1).normalize(); C.lerp(q0, smooth(.0, .55, o)).normalize();
      up.copy(A).lerp(B, 1 - smooth(.0, .3, k)).lerp(No, smooth(.1, .8, o)).normalize(); cam.up.copy(up); cam.lookAt(q0.copy(cam.position).add(C));
      // stacja przelatuje obok kamery
      const f = loc(k, .10, .56); stH.visible = f > 0 && f < 1; B.crossVectors(C, up).normalize(); stH.position.copy(cam.position).addScaledVector(C, mix(.30, .17, f)).addScaledVector(B, (f < .80 ? mix(.20, .045, smooth(0, .8, f) * .5 + f / .8 * .5) : mix(.045, -.26, Math.pow((f - .8) / .2, 1.6))) * (s.port ? .55 : 1)).addScaledVector(up, mix(.050, .020, f)); stH.up.copy(A); q0.copy(stH.position).addScaledVector(B, -1).addScaledVector(C, .9); stH.lookAt(q0); st.rotation.set(.12, .55 + f * .5, .10);
    } else {
      stH.visible = false; const e = smooth(0, 1, m) * .35 + m * .65; path.getPoint(e, cam.position); C.set(0, 0, 0); q0.copy(mp).addScaledVector(Dc, -MR * .2); A.lerpVectors(C, q0, smooth(.02, .25, m) * (1 - smooth(.50, .80, m) * .42)); cam.up.copy(No).lerp(upM, smooth(0, .4, m)).normalize(); cam.lookAt(A);
    }
    dl.position.copy(L).multiplyScalar(10); dl2.position.copy(cam.position).normalize().multiplyScalar(6).addScaledVector(Ea, -8).addScaledVector(No, 4); cam.near = m > 0 ? .02 : .004; cam.updateProjectionMatrix(); nb.update(cam, pxr(G)); sun.set(cam, L); nb.m.color.setScalar(.10); s.exp = 1;
  };
  return s;
};

// ═════════════════════════════════════════════════════════════
//  5. PLANETY
// ═════════════════════════════════════════════════════════════
function rocks(G, n, seed, mt) { G.tex('../planety/ksiezyc.webp', t => { mt.map = mt.bumpMap = t; mt.bumpScale = 3; mt.needsUpdate = true; }); const T = G.T, g = n > 9 ? new T.SphereGeometry(1, G.lo ? 9 : 13, G.lo ? 7 : 10) : new T.SphereGeometry(1, 72, 54), a = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const d = .74 + .22 * Math.sin(v.x * 2.9 + seed) * Math.cos(v.y * 3.3) + .12 * Math.sin(v.z * 5.7 + v.x * 3) + .05 * Math.sin(v.y * 13 + v.x * 9); a.setXYZ(i, v.x * d * 1.2, v.y * d * .85, v.z * d); } g.computeVertexNormals(); return new T.InstancedMesh(g, mt, n); }
S.mars = G => {
  const T = G.T, s = base(G, 50, .01, 900), { scene, cam } = s, { at, mix, smooth } = G, R = 3.39, L = new T.Vector3(.86, .34, .12).normalize(); s.bloom = .13; const nb = sky(G, scene, 600);
  const m = planetMat(G, { bump: 4, det: .34, dk: 34, k: 1.28, rim: '#ffb27a', rk: .32 }), o = new T.Mesh(new T.SphereGeometry(R, G.lo ? 160 : 256, 160), m); m.u.L.value.copy(L); scene.add(o); G.tex(G.hi ? 'mars-8k.webp' : 'mars-4k.webp', t => { m.u.map.value = t; m.u.px.value = G.hi ? 1 / 8192 : 1 / 4096; }); G.tex('skala.webp', t => { m.u.sk.value = t; }, { linear: 1, rep: 1 });
  const a = atmosphere(G, scene, R, { H: .022, day: '#e08a5c', set: '#7fb4ff', k: .75, top: 1.09 }); a.u.L.value.copy(L);
  const pm = new T.MeshStandardMaterial({ color: '#8d7f72', roughness: 1 }), ph = rocks(G, 1, 2.2, pm); ph.setMatrixAt(0, new T.Matrix4()); ph.frustumCulled = false; scene.add(ph); const d = new T.DirectionalLight('#fff', 3.4); d.position.copy(L); scene.add(d, new T.AmbientLight('#604030', .25)); G.tex('../planety/ksiezyc.webp', t => { pm.map = t; pm.needsUpdate = true; });
  const sun = sunStar(G, scene, 500, .5); o.rotation.y = 1.15; s.labels = [{ a: at(7, .42), b: at(7, .80), t: 'Fobos', s: 'księżyc Marsa, ok. 22 km', p: v => v.copy(ph.position) }];
  const pa = new T.CatmullRomCurve3([[-5, 4.2, 15], [-2.6, 1.7, 6.2], [-.4, .62, 3.98], [2.7, .75, 3.9], [6.5, 2.6, 6.8]].map(q => new T.Vector3(...q))), ta = new T.CatmullRomCurve3([[0, 0, 0], [0, .1, 0], [2.6, .1, 1.8], [3.6, -.7, -2.4], [1.5, -.4, -1]].map(q => new T.Vector3(...q))), v = new T.Vector3();
  s.update = (u, dt, t) => { const k = loc(u, at(7, -.06), at(7, 1.06)); pa.getPoint(k, cam.position); cam.up.set(-.25 * Math.sin(k * 3.1), 1, 0); cam.lookAt(ta.getPoint(k, v)); o.rotation.y = 1.15 + t * .004; const f = loc(k, .34, .80); ph.position.copy(cam.position).add(v.sub(cam.position).normalize().multiplyScalar(mix(1.5, .9, f))); v.crossVectors(cam.up, v).normalize(); ph.position.addScaledVector(v, mix(-.95, .62, f) * (s.port ? .5 : 1)).addScaledVector(cam.up, .22); ph.scale.setScalar(.075); ph.rotation.set(t * .05, t * .11, .4); nb.update(cam, pxr(G)); sun.set(cam, L); }; return s;
};
S.jowisz = G => {
  const T = G.T, s = base(G, 46, .05, 1500), { scene, cam } = s, { at, mix, smooth } = G, L = new T.Vector3(-.55, .16, .82).normalize(); s.bloom = .13; const nb = sky(G, scene, 1000);
  const m = planetMat(G, { k: 1.22, flow: 1, rim: '#ffcf9a', rk: .16, soft: .12 }), h = new T.Group(), o = new T.Mesh(new T.SphereGeometry(10, 200, 140), m); o.scale.y = .935; m.u.L.value.copy(L); h.add(o); h.rotation.z = -.054; scene.add(h); G.tex('jowisz-4k.webp', t => { m.u.map.value = t; }, { repX: 1 });
  const mk = (f, r, k) => { const q = planetMat(G, { bump: 3, k: k || 1.8 }); q.u.L.value.copy(L); q.u.px.value = 1 / 512; const e = new T.Mesh(new T.SphereGeometry(r, 72, 48), q); scene.add(e); G.tex('../planety/duze/' + f + '.webp', t => { q.u.map.value = t; }); return e; }, io = mk('io', .55, 2.1), eu = mk('europa', .47, 1.9), sun = sunStar(G, scene, 900, .34);
  s.labels = [{ a: at(8, .10), b: at(8, .62), t: 'Io', s: 'najbardziej wulkaniczny świat', p: v => v.copy(io.position), cls: 'up' }, { a: at(8, .58), b: at(8, .97), t: 'Europa', s: 'ocean pod lodem', p: v => v.copy(eu.position), cls: 'up' }];
  const pa = new T.CatmullRomCurve3([[-20, 9, 48], [-11, 2.5, 25], [2, -3.2, 17.4], [15, -1, 17], [27, 5, 24]].map(q => new T.Vector3(...q))), ta = new T.CatmullRomCurve3([[0, 0, 0], [0, -1, 0], [2.2, -3, 0], [1, -1, 0], [0, 0, 0]].map(q => new T.Vector3(...q))), v = new T.Vector3();
  s.update = (u, dt, t) => { const k = loc(u, at(8, -.06), at(8, 1.06)); pa.getPoint(k, cam.position); cam.up.set(.12, 1, 0); cam.lookAt(ta.getPoint(k, v)); m.u.t.value = t; o.rotation.y = -.55 + t * .010 + k * .35; io.position.set(mix(-9, 3.4, k), mix(3.4, 2.2, k), mix(15, 13, k)); eu.position.set(mix(30, 11.5, k), mix(-2, -2.4, k), mix(4, 13.5, k)); io.rotation.y = t * .03; nb.update(cam, pxr(G)); sun.set(cam, L); }; return s;
};
S.saturn = G => {
  const T = G.T, s = base(G, 48, .01, 1800), { scene, cam } = s, { at, mix, smooth } = G, L = new T.Vector3(.70, .33, .63).normalize(), R = 10; s.bloom = .15; const nb = sky(G, scene, 1200);
  const m = planetMat(G, { k: .64, rim: '#ffe0b0', rk: .18, soft: .14 }), o = new T.Mesh(new T.SphereGeometry(R, 200, 140), m); o.scale.y = .902; m.u.L.value.copy(L); scene.add(o); G.tex('saturn-4k.webp', t => { m.u.map.value = t; });
  const v0 = x => ({ value: x }), ru = { map: v0(null), on: v0(0), L: v0(L), R: v0(R), sk: v0(null), t: v0(0) }, rg = new T.RingGeometry(R * 1.236, R * 2.327, 360, 6); rg.rotateX(-Math.PI / 2);
  const ring = new T.Mesh(rg, mat(G, { uniforms: ru, side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: NOISE + `uniform sampler2D map;uniform sampler2D sk;uniform float on;uniform vec3 L;uniform float R;varying vec3 w;void main(){float r=length(w.xz)/R;float x=(r-1.236)/(2.327-1.236);vec4 c=texture2D(map,vec2(x,.5));float D=distance(w,cameraPosition);
     float g1=vn(vec3(r*900.,1.,1.)),g2=vn(vec3(r*3600.,2.,1.)),g3=vn(vec3(r*160.,5.,1.));float ne=1.-smoothstep(1.,14.,D);float fine=.62+.5*g3*.6+.34*g1+.26*g2*ne;float a=atan(w.z,w.x);
     float bl=1.;if(ne>.0){vec4 k=texture2D(sk,w.xz*.55);vec4 k2=texture2D(sk,w.xz*2.7+.2);bl=mix(1.,.35+1.0*k.b*(.4+1.3*k2.b),ne*.8);}
     float al=c.a*clamp(.62+.55*fine,0.,1.);float b=dot(w,L);float dd=length(w-L*b);float sh=b<0.?smoothstep(R*.955,R*1.015,dd):1.;float same=step(0.,cameraPosition.y*L.y);vec3 V=normalize(cameraPosition-w);float fw=pow(max(dot(-V,L),0.),5.);
     vec3 k=c.rgb*vec3(1.05,.98,.88)*fine*bl*(mix(.62,1.75,same)+fw*3.2);gl_FragColor=vec4(k*(.012+sh),al*on*mix(1.,.90,ne));}` })); scene.add(ring);
  G.tex('../planety/duze/pierscienie.webp', t => { ru.map.value = t; ru.on.value = 1; m.u.ring.value = t; m.u.rs.value = R; }); G.tex('skala.webp', t => { ru.sk.value = t; }, { linear: 1, rep: 1 });
  // bryły lodu tam, gdzie kamera przecina pierścień
  const X0 = new T.Vector3(15.2, 0, 8.6), n = G.lo ? 700 : 2600, im = rocks(G, n, 1.1, new T.MeshStandardMaterial({ color: '#ffffff', roughness: .8 })), Q = rng(8), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), ps = new T.Vector3(), sc = new T.Vector3(); for (let i = 0; i < n; i++) { const r = Math.pow(Q(), .55) * 5.2, a = Q() * TAU; ps.set(X0.x + Math.cos(a) * r, (Q() + Q() + Q() - 1.5) * .20, X0.z + Math.sin(a) * r); e.set(Q() * 6, Q() * 6, Q() * 6); q.setFromEuler(e); sc.setScalar(.004 + Math.pow(Q(), 5) * .040); im.setMatrixAt(i, M.compose(ps, q, sc)); } im.frustumCulled = false; scene.add(im);
  const dl = new T.DirectionalLight('#fff4e2', 3.6); dl.position.copy(L); scene.add(dl, new T.AmbientLight('#b9c6e6', .75)); const sun = sunStar(G, scene, 1100, .24); scene.rotation.set(0, 0, 0);
  const pa = new T.CatmullRomCurve3([[-34, 22, 58], [-6, 12, 40], [10, 4.2, 20], [14.4, .85, 10.6], [15.6, -.42, 7.4], [19, -5, -4], [24, -9, -24], [10, -13, -44]].map(p => new T.Vector3(...p))), ta = new T.CatmullRomCurve3([[0, 0, 0], [0, 0, 0], [2, .4, 0], [6, -.1, -2], [5, .4, -4], [0, .6, 0], [0, 0, 0], [0, 0, 0]].map(p => new T.Vector3(...p))), v = new T.Vector3();
  s.update = (u, dt, t) => { const k = loc(u, at(9, -.05), at(9, 1.05)); pa.getPoint(k, cam.position); cam.up.set(.42 - .3 * k, 1, 0); cam.lookAt(ta.getPoint(k, v)); o.rotation.y = t * .012; im.rotation.y = 0; const nr = Math.abs(cam.position.y) < 5; im.visible = nr; nb.update(cam, pxr(G)); sun.set(cam, L); }; return s;
};

// ═════════════════════════════════════════════════════════════
//  6. KRAŃCE UKŁADU SŁONECZNEGO — jednostka: AU
// ═════════════════════════════════════════════════════════════
const ORI = [.075, -.005, -.997];                                  // kierunek na Oriona; kamera cofa się w przeciwną stronę
function voyager(G) {
  const T = G.T, g = new T.Group(), std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .5, metalness: .3 }, o)), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; }, tr = (a, b, r, m) => { const d = new T.Vector3(...b).sub(new T.Vector3(...a)), o = add(new T.CylinderGeometry(r, r, d.length(), 6), m); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return o; };
  const w = std('#eceae4', { side: T.DoubleSide, roughness: .65 }), gy = std('#9aa0aa', { metalness: .6 }), bk = std('#23252b', { roughness: .8 }), au = std('#e0a93f', { metalness: .85, roughness: .28 });
  add(new T.LatheGeometry([[0, 0], [.25, .02], [.5, .075], [.75, .17], [1, .30], [1.02, .31]].map(p => new T.Vector2(p[0], p[1])), 64), w); add(new T.ConeGeometry(.17, .2, 24), w, 0, .62, 0); [0, 1, 2].forEach(i => { const a = i * TAU / 3; tr([Math.cos(a) * .72, .16, Math.sin(a) * .72], [Math.cos(a) * .13, .56, Math.sin(a) * .13], .014, gy); });
  const b = add(new T.CylinderGeometry(.48, .48, .27, 10), bk, 0, -.24, 0); b.rotation.y = .3; for (let i = 0; i < 10; i++) { const a = (i + .5) * TAU / 10 + .3; const p = add(new T.BoxGeometry(.2, .2, .02), i % 3 ? gy : w, Math.sin(a) * .465, -.24, Math.cos(a) * .465); p.rotation.y = a; }
  const rec = add(new T.CylinderGeometry(.15, .15, .02, 40), au, Math.sin(.3 + TAU * .55) * .50, -.24, Math.cos(.3 + TAU * .55) * .50); rec.rotation.set(Math.PI / 2, 0, 0); rec.rotation.order = 'YXZ'; rec.rotation.y = .3 + TAU * .55;
  // wysięgniki: magnetometr, RTG, kamery, anteny
  const boom = (dx, dy, dz, n, l, r) => { for (let i = 0; i < n; i++) { const p = i / n, q = (i + 1) / n, o = [[r, 0], [-r * .5, r * .86], [-r * .5, -r * .86]]; o.forEach((c, k) => { tr([dx * l * p, dy * l * p + c[0] - .3, dz * l * p + c[1]], [dx * l * q, dy * l * q + c[0] - .3, dz * l * q + c[1]], .006, gy); const e = o[(k + 1) % 3]; tr([dx * l * p, dy * l * p + c[0] - .3, dz * l * p + c[1]], [dx * l * q, dy * l * q + e[0] - .3, dz * l * q + e[1]], .004, gy); }); } };
  boom(.97, -.12, .2, 22, 4.4, .045); boom(-.96, -.25, .1, 5, 1.1, .05); [1.2, 1.5, 1.8].forEach(d => { const o = add(new T.CylinderGeometry(.11, .11, .25, 18), bk, -d * .96, -.3 - d * .25, d * .1); o.rotation.z = 1.32; }); boom(-.2, -.2, .95, 5, 1.05, .05); add(new T.BoxGeometry(.3, .24, .26), w, -.25, -.55, 1.12); const c1 = add(new T.CylinderGeometry(.07, .07, .34, 18), bk, -.33, -.72, 1.16); c1.rotation.x = 1.2; tr([0, -.35, -.3], [1.9, -1.9, -2.2], .008, gy); tr([0, -.35, -.3], [-1.9, -1.9, -2.2], .008, gy); return g;
}
S.uklad = G => {
  const T = G.T, s = base(G, 44, .02, 90000), { scene, cam } = s, { at, mix, smooth } = G, nb = sky(G, scene, 60000), D = new T.Vector3(...ORI).multiplyScalar(-1); s.bloom = .20; s.warp = 1;
  const sg = sprite(G, scene, '#ffe7bd', 26, 1, [.055, .035, 14], false), tilt = new T.Group(); tilt.rotation.x = 23.4 * RAD; scene.add(tilt);
  const PL = [['Merkury', .39, '#b9b2a8', 1], ['Wenus', .72, '#f3dca0', 4], ['Ziemia', 1, '#7db4ff', 2.2], ['Mars', 1.52, '#ff8a5c', 2], ['Jowisz', 5.2, '#e8c39a', .6], ['Saturn', 9.54, '#f0d9a0', 2.6], ['Uran', 19.2, '#9be8ee', 4.4], ['Neptun', 30.1, '#7f9bff', 5.6]], ob = [], lab = [];
  PL.forEach((p, i) => { const a = new Float32Array(1536); for (let k = 0; k < 512; k++) { const t = k / 512 * TAU; a[k * 3] = Math.cos(t) * p[1]; a[k * 3 + 2] = Math.sin(t) * p[1]; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); const l = new T.LineLoop(g, new T.LineBasicMaterial({ color: p[2], transparent: true, blending: T.AdditiveBlending, depthWrite: false })); l.frustumCulled = false; tilt.add(l); const d = sprite(G, tilt, p[2], 5, 1, [.26, .10, 7], false); d.position.set(Math.cos(p[3]) * p[1], 0, Math.sin(p[3]) * p[1]); ob.push([l, d, i]); });
  const ear = new T.Vector3(); const vg = voyager(G), vh = new T.Group(); vh.add(vg); scene.add(vh); const dl = new T.DirectionalLight('#fff2dd', 3.4); scene.add(dl, new T.AmbientLight('#7f93c4', .35)); const tg = new T.Object3D(); scene.add(tg); dl.target = tg;
  s.labels = [{ a: at(10, .06), b: at(10, .46), t: 'Ziemia', s: 'tu są wszyscy, których znasz', p: v => v.copy(ear) }, { a: at(10, .10), b: at(10, .40), t: 'Neptun', p: v => ob[7][1].getWorldPosition(v), cls: 'dim' }, { a: at(10, .46), b: at(10, .80), t: 'Słońce', p: new T.Vector3(0, 0, 0), cls: 'dim' }];
  const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  s.update = (u, dt, t) => {
    const k = loc(u, at(10, -.12), at(10, 1.12)), d = Math.max(15, Math.min(6e4, Math.exp(mix(Math.log(17), Math.log(120), smooth(0, .55, k)) + Math.max(0, k - .55) / .45 * 5.6))); A.set(.35, .62, .70).normalize().lerp(D, smooth(.05, .85, k)).normalize(); cam.position.copy(A).multiplyScalar(d); cam.up.copy(up); cam.lookAt(0, 0, 0); cam.near = d * .002; cam.updateProjectionMatrix();
    const px = d / (G.R.domElement.clientHeight || 900) * .82; sg.scale.setScalar(px * mix(330, 170, smooth(.1, 1, k))); ob.forEach(o => { const r = PL[o[2]][1] / px, vis = smooth(3, 26, r); o[0].material.opacity = .30 * vis; o[1].scale.setScalar(px * (o[2] === 2 ? 26 : 19)); o[1].material.opacity = vis; }); ob[2][1].getWorldPosition(ear);
    const f = loc(k, .40, .90); vh.visible = f > 0 && f < 1; C.set(0, 0, 0).sub(cam.position).normalize(); B.crossVectors(C, up).normalize(); const z = d * .02, w = (f < .3 ? mix(1.5, -.34, smooth(0, .3, f)) : f < .82 ? mix(-.34, -.52, (f - .3) / .52) : mix(-.52, -1.9, Math.pow((f - .82) / .18, 1.5))) * (s.port ? .30 : 1); vh.scale.setScalar(z * .27); vh.position.copy(cam.position).addScaledVector(C, z * 1.55).addScaledVector(B, z * w).addScaledVector(up, z * mix(-.22, .10, f)); vg.rotation.set(.75 + f * .35, .4 + f * 1.2, -.55); tg.position.copy(vh.position); dl.position.copy(vh.position).addScaledVector(C, -z * 1.0).addScaledVector(B, z * 1.1).addScaledVector(up, z * 1.3);
    nb.update(cam, pxr(G)); s.exp = 1;
  }; return s;
};

// ═════════════════════════════════════════════════════════════
//  7. GWIAZDY — prawdziwe położenia, jednostka: rok świetlny
// ═════════════════════════════════════════════════════════════
S.gwiazdy = G => {
  const T = G.T, s = base(G, 50, .01, 90000), { scene, cam } = s, { at, mix, smooth } = G; s.bloom = .22; const sp = starPoints(G, scene, false, 1.5); sp.renderOrder = 0; const mw = sky(G, scene, 60000, .15); mw.s.visible = false;
  const O = { be: [10.4, 64.19, -493.68], bl: [38.03, 27.92, -248], mi: [84.37, -3.61, -687.31], al: [204.74, -41.46, -1965.63], ak: [61.7, -24.96, -733.23], sa: [34.06, -108.7, -637.03], ri: [168.3, -123.09, -837.27] }, seg = [['be', 'bl'], ['bl', 'mi'], ['mi', 'al'], ['al', 'ak'], ['ak', 'be'], ['ak', 'sa'], ['sa', 'ri'], ['ri', 'mi']], a = []; seg.forEach(q => a.push(...O[q[0]], ...O[q[1]]));
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(a, 3)); const li = new T.LineSegments(lg, new T.LineBasicMaterial({ color: new T.Color('#7fb0ff').multiplyScalar(1.1), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); li.frustumCulled = false; scene.add(li);
  const V = q => new T.Vector3(...q), D = new T.Vector3(...ORI).multiplyScalar(-1), lat = new T.Vector3(1, 0, 0), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), g = new T.Vector3();
  s.labels = [{ a: at(11, .02), b: at(11, .92), t: 'Słońce', p: new T.Vector3(0, 0, 0) }, { a: at(11, .16), b: at(11, .46), t: 'Proxima Centauri', s: '4,2 roku świetlnego', p: V([-1.54, -3.75, 1.18]) }, { a: at(11, .18), b: at(11, .56), t: 'Syriusz', s: 'najjaśniejsza gwiazda nocy', p: V([-1.61, -2.47, -8.08]), left: true }, { a: at(11, .44), b: at(11, .97), t: 'Betelgeza', p: V(O.be), cls: 'dim' }, { a: at(11, .44), b: at(11, .97), t: 'Rigel', p: V(O.ri), cls: 'dim' }];
  s.update = (u, dt, t) => {
    const k = loc(u, at(11, -.12), at(11, 1.12)), d = k < .22 ? Math.exp(mix(Math.log(.35), Math.log(9), k / .22)) : Math.exp(mix(Math.log(9), Math.log(1500), Math.pow((k - .22) / .78, 1.25))); const sw = smooth(.35, 1, k); v.copy(D).multiplyScalar(1 - .45 * sw).addScaledVector(lat, -.95 * sw).addScaledVector(up, .35 * sw).normalize(); cam.position.copy(v).multiplyScalar(d); cam.up.copy(up); g.set(60, -20, -500).multiplyScalar(smooth(.35, .8, k) * .8); cam.lookAt(g); cam.near = Math.max(.01, d * .002); cam.updateProjectionMatrix();
    sp.u.px.value = pxr(G); sp.u.gain.value = 4.5 + 26 * smooth(.42, 1, k); li.material.opacity = smooth(.02, .16, k) * (1 - smooth(.80, .97, k)) * .75; mw.update(cam, 1); mw.m.color.setScalar(mix(.15, .11, k));
  }; return s;
};

// ═════════════════════════════════════════════════════════════
//  8. DROGA MLECZNA I ANDROMEDA — jednostka: 1000 lat świetlnych
// ═════════════════════════════════════════════════════════════
function galaxy(G, o) {
  const T = G.T, g = new T.Group(), n = o.n, R = rng(o.seed), a = new Float32Array(n * 3), b = new Float32Array(n), u = { map: { value: null }, on: { value: 0 }, px: { value: 1 }, S: { value: o.R }, k: { value: 1 }, dk: { value: 1 } };
  for (let i = 0; i < n; i++) { const bul = R() < .10, th = R() * TAU, cz = R() * 2 - 1, r3 = Math.pow(R(), 1.5) * .17, r = bul ? r3 * Math.sqrt(1 - cz * cz) : Math.min(.97, -Math.log(1 - R() * .985) * .235), z = bul ? r3 * cz * .62 : (R() + R() + R() + R() - 2) * (.0075 + .006 * r) * 1.7; a[i * 3] = Math.cos(th) * r; a[i * 3 + 1] = z; a[i * 3 + 2] = Math.sin(th) * r; b[i] = R(); }
  const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(a, 3)); q.setAttribute('r', new T.BufferAttribute(b, 1));
  const p = new T.Points(q, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float r;uniform sampler2D map;uniform float on;uniform float px;uniform float S;uniform float k;varying vec3 c;void main(){vec4 e=modelViewMatrix*vec4(position*S,1.);gl_Position=projectionMatrix*e;float d=-e.z;vec3 t=texture2D(map,position.xz*.5+.5).rgb;float big=pow(r,24.);float s=(.10+.55*big)*px*620./d;float z=clamp(s,1.15*px,30.*px);gl_PointSize=z;float f=min(1.,s*s/(z*z)+.06);c=(t*1.7+vec3(.012,.012,.02))*mix(vec3(1.),mix(vec3(1.4,.75,.5),vec3(.65,.85,1.5),fract(r*7.)),.5)*(.35+5.*big)*f*on*k*smoothstep(.05,1.2,d);}', fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*exp(-r*r*4.5),1.);}' })); p.frustumCulled = false; g.add(p);
  // kilka cienkich warstw obrazu daje grubość dysku
  const du = { map: u.map, on: u.on, k: u.dk, f: { value: 1 } }, pg = new T.PlaneGeometry(2 * o.R, 2 * o.R, 1, 1).rotateX(-Math.PI / 2); [0, .55, -.55, 1.1, -1.1].forEach((y, i) => { const m = new T.Mesh(pg, new T.ShaderMaterial({ uniforms: Object.assign({ w: { value: i ? (i < 3 ? .20 : .10) : .42 }, bi: { value: i * .9 } }, du), side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 q;varying vec3 e;void main(){q=vec2(uv.x,1.-uv.y);vec4 m=modelViewMatrix*vec4(position,1.);e=m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform sampler2D map;uniform float on;uniform float k;uniform float w;uniform float bi;varying vec2 q;varying vec3 e;void main(){vec3 c=texture2D(map,q,bi).rgb;gl_FragColor=vec4(c*c*1.75*w*k*on*smoothstep(1.,16.,length(e)),1.);}' })); m.position.y = y * o.R / 60 * .8; m.frustumCulled = false; g.add(m); });
  const bs = new T.Sprite(new T.SpriteMaterial({ map: glowTex(G, [[0, 1], [.1, .6], [.3, .18], [.6, .04], [1, 0]]), color: new T.Color('#ffd7a0').multiplyScalar(.20), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); bs.scale.set(o.R * .62, o.R * .42, 1); g.add(bs); g.u = u; g.bs = bs; G.tex(o.map, t => { u.map.value = t; u.on.value = 1; }, {}); return g;
}
S.galaktyka = G => {
  const T = G.T, s = base(G, 50, .02, 60000), { scene, cam } = s, { at, mix, smooth } = G; s.bloom = .17; s.vg = .7;
  const mw = galaxy(G, { n: G.lo ? 70000 : 210000, seed: 3, R: 58, map: G.lo ? 'galaktyka-2k.webp' : 'galaktyka-4k.webp' }); scene.add(mw); const Sn = new T.Vector3(21.5, 0, 15);
  const Mp = new T.Vector3(-1250, 760, -1980), an = galaxy(G, { n: G.lo ? 30000 : 90000, seed: 7, R: 105, map: 'andromeda.webp' }); an.position.copy(Mp); an.rotation.set(.95, .4, -.55); scene.add(an);
  // tło: dalekie galaktyki i małe galaktyki Grupy Lokalnej
  const n = G.lo ? 900 : 2800, R = rng(12), a = new Float32Array(n * 3), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const z = R() * 2 - 1, t = R() * TAU, r = Math.sqrt(1 - z * z), D = 30000; a.set([Math.cos(t) * r * D, z * D, Math.sin(t) * r * D], i * 3); b.set([R() * 16 | 0, R() * TAU, .5 + Math.pow(R(), 9) * 5], i * 3); } const sat = [[46, -14, 26, 13, .7, 7], [58, -22, 18, 14, 2, 4], [-1050, 700, -1700, 5, 1, 34], [-1180, 690, -2050, 12, 1, 9]], nn = n + sat.length, A = new Float32Array(nn * 3), B = new Float32Array(nn * 3), C = new Float32Array(nn); A.set(a); B.set(b); sat.forEach((q, i) => { A.set(q.slice(0, 3), (n + i) * 3); B.set(q.slice(3), (n + i) * 3); C[n + i] = 1; });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setAttribute('q', new T.BufferAttribute(B, 3)); g.setAttribute('w', new T.BufferAttribute(C, 1)); const gu = { map: { value: null }, on: { value: 0 }, px: { value: 1 }, k: { value: 0 }, H: { value: 900 } }; const bgp = new T.Points(g, new T.ShaderMaterial({ uniforms: gu, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec3 q;attribute float w;uniform float px;uniform float H;varying vec2 o;varying float r;varying float f;void main(){vec4 e=w>.5?viewMatrix*vec4(position,1.):vec4(mat3(viewMatrix)*position,1.);gl_Position=projectionMatrix*e;gl_PointSize=min(w>.5?q.z*2.*H*px/-e.z:q.z*px*11.,220.*px);f=w>.5?1.6*smoothstep(4.,30.,-e.z):1.5;o=vec2(mod(q.x,4.),floor(q.x/4.));r=q.y;}', fragmentShader: 'uniform sampler2D map;uniform float on;uniform float k;varying vec2 o;varying float r;varying float f;void main(){vec2 p=gl_PointCoord-.5;p=mat2(cos(r),sin(r),-sin(r),cos(r))*p;if(max(abs(p.x),abs(p.y))>.5)discard;vec3 c=texture2D(map,(p+.5+o)*.25).rgb;gl_FragColor=vec4(c*c*2.4*f*on*k,1.);}' })); bgp.frustumCulled = false; scene.add(bgp); G.tex('galaktyki.webp', t => { gu.map.value = t; gu.on.value = 1; });
  const mark = sprite(G, scene, '#9fd0ff', 5, 1, [.16, .10, 6], false); mark.position.copy(Sn);
  s.labels = [{ a: at(12, .20), b: at(12, 1.0), t: 'Tu jesteś', s: '26 tys. lat świetlnych od środka', p: Sn.clone(), cls: 'you', left: false }, { a: at(12, .50), b: at(12, .96), t: 'Środek Galaktyki', s: 'czarna dziura Sagittarius A*', p: new T.Vector3(0, 0, 0), cls: 'dim', left: true }, { a: at(13, .16), b: at(13, .62), t: 'Andromeda', s: '2,5 mln lat świetlnych', p: Mp.clone() }, { a: at(13, .66), b: at(13, 1.0), t: 'Droga Mleczna', s: 'cały nasz dom', p: new T.Vector3(0, 0, 0) }];
  const v = new T.Vector3(), g0 = new T.Vector3(), up = new T.Vector3(0, 1, 0), dA = Mp.clone().normalize(), O2 = Mp.clone().add(new T.Vector3(150, 95, 235)), O3 = Mp.clone().add(new T.Vector3(-330, 200, -260)), E = new T.Vector3(), pth = new T.CatmullRomCurve3([]);
  const c0 = k => { const d = k < .30 ? Math.exp(mix(Math.log(1.2), Math.log(9), k / .30)) : Math.exp(mix(Math.log(9), Math.log(118), smooth(.30, .95, k) * .6 + loc(k, .30, .95) * .4)), el = mix(7, 52, smooth(.08, .85, k)) * RAD, az = mix(.75, 2.3, smooth(0, 1, k)); return v.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(d).addScaledVector(Sn, 1 - smooth(.25, .9, k)); };
  const e1 = c0(1).clone(); pth.points = [e1.clone().multiplyScalar(.9), e1, e1.clone().multiplyScalar(2.1).addScaledVector(dA, 260), Mp.clone().multiplyScalar(.62).add(new T.Vector3(190, 190, 90)), O2, Mp.clone().add(new T.Vector3(-60, 175, 60)), O3, Mp.clone().multiplyScalar(1.5)];
  s.update = (u, dt, t) => {
    const k = loc(u, at(12, -.14), at(12, 1)), m = loc(u, at(13, 0), at(13, 1.16)); const H = G.R.domElement.clientHeight || 900;
    if (m <= 0) { cam.position.copy(c0(k)); g0.copy(Sn).multiplyScalar(1 - smooth(.15, .75, k)); if (k < .2) g0.lerp(E.set(0, 0, 0), .55); cam.up.copy(up); cam.lookAt(g0); }
    else { const e = m < .5 ? (smooth(0, .5, m) * .6 + m / .5 * .4) * .56 : mix(.56, .845, loc(m, .5, 1)); pth.getPoint(1 / 7 + e * 6 / 7 * .98, cam.position); g0.set(0, 0, 0).lerp(Mp, smooth(.06, .34, m)); g0.lerp(E.copy(Mp).multiplyScalar(.955), smooth(.62, .88, m)); cam.up.copy(up); cam.lookAt(g0); }
    const d = cam.position.length(), dy = Math.abs(cam.position.y); mw.u.px.value = an.u.px.value = pxr(G) * H / 950; mw.u.dk.value = mix(.03, .82, smooth(1.2, 16, dy)); mw.u.k.value = mix(.42, .62, smooth(10, 90, d)) ; an.u.k.value = .6; mw.bs.material.opacity = mix(.55, 1, smooth(4, 40, dy)); an.visible = d > 60; mw.rotation.y = t * .0025; gu.px.value = pxr(G); gu.H.value = H * 1.07; gu.k.value = smooth(6, 80, d); mark.scale.setScalar(cam.position.distanceTo(Sn) * .030 * (1 + .16 * Math.sin(t * 3))); mark.material.opacity = smooth(.12, .3, k) * (1 - smooth(.02, .25, m)); cam.near = Math.max(.02, Math.min(d, cam.position.distanceTo(Mp)) * .004); cam.updateProjectionMatrix();
  }; return s;
};

// ═════════════════════════════════════════════════════════════
//  9. KOSMICZNA SIEĆ — 1 = promień obserwowalnego Wszechświata
// ═════════════════════════════════════════════════════════════
S.siec = G => {
  const T = G.T, s = base(G, 50, .00002, 40), { scene, cam } = s, { at, mix, smooth } = G; s.bloom = .22; s.vg = .7;
  const wu = { px: { value: 1 }, k: { value: 1 }, d: { value: 1 } }, web = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: wu, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 q;uniform float px;uniform float k;varying vec3 c;void main(){vec3 p=q.xyz/32000.;float w=q.w/32000.;vec4 e=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;float d=-e.z;float s=(.8+2.2*w*w)*px*2.1/max(d,.004);float z=clamp(s,1.25*px,9.*px);gl_PointSize=z;c=mix(mix(vec3(.16,.13,.62),vec3(.62,.22,.80),smoothstep(.15,.5,w)),mix(vec3(1.,.42,.40),vec3(1.,.90,.66),smoothstep(.68,.95,w)),smoothstep(.42,.75,w))*(.03+1.9*w*w*w)*k*min(1.,s*s/(z*z)*1.4+.15)*smoothstep(.0,.03,d);}', fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*exp(-r*r*4.),1.);}' })); web.frustumCulled = false; scene.add(web);
  G.bin('siec.bin').then(b => { const a = new Int16Array(b), n = G.lo ? 70000 : a.length / 4, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('q', new T.BufferAttribute(a.subarray(0, n * 4), 4)); web.geometry = g; }).catch(e => console.warn(e));
  const lu = { k: { value: 1 } }, ln = new T.LineSegments(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: lu, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 q;uniform float k;varying vec3 c;void main(){vec4 e=viewMatrix*vec4(q.xyz/32000.,1.);gl_Position=projectionMatrix*e;float w=q.w/32000.;c=mix(vec3(.20,.10,.62),vec3(.95,.36,.62),w)*w*k*smoothstep(.01,.14,-e.z);}', fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}' })); ln.frustumCulled = false; scene.add(ln);
  G.bin('nici.bin').then(b => { const a = new Int16Array(b), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(a.length / 4 * 3), 3)); g.setAttribute('q', new T.BufferAttribute(a, 4)); ln.geometry = g; }).catch(e => console.warn(e));
  // pojedyncze galaktyki wokół nas (rozłożone logarytmicznie, żeby zawsze jakieś mijały kamerę)
  const n = G.lo ? 1800 : 5200, R = rng(31), A = new Float32Array(n * 3), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const z = R() * 2 - 1, t = R() * TAU, q = Math.sqrt(1 - z * z), r = Math.exp(mix(Math.log(.00035), Math.log(.11), R())); A.set([Math.cos(t) * q * r, z * r, Math.sin(t) * q * r], i * 3); B.set([R() * 16 | 0, R() * TAU, r * (.012 + Math.pow(R(), 3) * .05), .5 + R()], i * 4); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setAttribute('q', new T.BufferAttribute(B, 4)); const gu = { map: { value: null }, on: { value: 0 }, px: { value: 1 }, H: { value: 900 }, k: { value: 1 } }, gs = new T.Points(g, new T.ShaderMaterial({ uniforms: gu, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 q;uniform float px;uniform float H;varying vec2 o;varying float r;varying float f;void main(){vec4 e=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;float s=q.z*2.*H*px/-e.z;gl_PointSize=clamp(s,2.*px,260.*px);f=q.w*smoothstep(.10,.55,length(position)/length(cameraPosition))*min(1.,s*s/(4.*px*px)+.12)*(1.-smoothstep(200.*px,420.*px,s));o=vec2(mod(q.x,4.),floor(q.x/4.));r=q.y;}', fragmentShader: 'uniform sampler2D map;uniform float on;uniform float k;varying vec2 o;varying float r;varying float f;void main(){vec2 p=gl_PointCoord-.5;p=mat2(cos(r),sin(r),-sin(r),cos(r))*p;if(max(abs(p.x),abs(p.y))>.5)discard;vec3 c=texture2D(map,(p+.5+o)*.25).rgb;gl_FragColor=vec4(c*c*2.6*f*on*k,1.);}' })); gs.frustumCulled = false; scene.add(gs); G.tex('galaktyki.webp', t => { gu.map.value = t; gu.on.value = 1; });
  // najstarsze światło: mikrofalowe promieniowanie tła na granicy tego, co widać
  const su = { o: { value: 0 }, t: { value: 0 } }, sh = new T.Mesh(new T.SphereGeometry(1.02, 160, 110), mat(G, { uniforms: su, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec3 o0;varying vec3 n;varying vec3 w;void main(){o0=position;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: NOISE + 'uniform float o;varying vec3 o0;varying vec3 n;varying vec3 w;void main(){vec3 V=normalize(cameraPosition-w);float f=max(0.,1.-abs(dot(normalize(n),V)));float a=fbm(o0*9.)*.6+fbm(o0*26.+4.)*.4;vec3 c=mix(vec3(.05,.20,.85),vec3(1.,.42,.10),smoothstep(.40,.60,a));c*=.35+1.5*abs(a-.5)*2.;gl_FragColor=vec4(c*(.022+1.15*pow(f,3.6))*o*(gl_FrontFacing?1.:.35),1.);}' })); scene.add(sh);
  const mark = sprite(G, scene, '#9fd0ff', 5, 1, [.16, .10, 6], false);
  s.labels = [{ a: at(14, .02), b: at(14, .46), t: 'Droga Mleczna', p: new T.Vector3(0, 0, 0), cls: 'you' }, { a: at(15, .10), b: at(15, .74), t: 'Tu jesteś', p: new T.Vector3(0, 0, 0), cls: 'you' }, { a: at(15, .34), b: at(15, .72), t: 'Najstarsze światło', s: 'sprzed 13,8 mld lat', p: new T.Vector3(.62, .81, 0), cls: 'dim' }];
  const v = new T.Vector3(), tg = new T.Vector3();
  s.update = (u, dt, t) => {
    const k = loc(u, at(14, -.14), at(14, 1)), m = loc(u, at(15, 0), at(15, 1)), d = m <= 0 ? Math.exp(mix(Math.log(.00055), Math.log(.42), Math.pow(k, .92))) : Math.exp(mix(Math.log(.42), Math.log(s.port ? 4.6 : 3.35), smooth(0, .62, m) * .7 + loc(m, 0, .62) * .3)); const az = .6 + k * 1.1 + m * .7 + t * .008, el = mix(.22, .34, k);
    v.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(d); cam.position.copy(v); tg.set(0, -.52 * smooth(.45, .9, m) * (s.port ? .6 : 1), 0); cam.up.set(0, 1, 0); cam.lookAt(tg); cam.near = d * .01; cam.updateProjectionMatrix(); const H = G.R.domElement.clientHeight || 900;
    wu.px.value = pxr(G) * H / 950; lu.k.value = mix(.10, .30, smooth(.05, .5, d)) * mix(1, .55, smooth(1.2, 3, d)); wu.k.value = mix(.25, 1.25, smooth(.02, .5, d)) * mix(1, .85, smooth(1, 3, d)); gu.px.value = pxr(G); gu.H.value = H * 1.07; gu.k.value = 1 - smooth(.10, .40, d); su.o.value = smooth(.75, 1.6, d); mark.scale.setScalar(d * .028 * (1 + .16 * Math.sin(t * 3))); mark.material.opacity = 1;
  }; return s;
};
return S;
})();
