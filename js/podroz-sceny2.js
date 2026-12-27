/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — sceny podróży, część 2: Słońce, Neptun, Mgławica Oriona, czarna dziura
   Mgławica i czarna dziura to obrazy liczone promień po promieniu (w mniejszej rozdzielczości, potem nakładane).
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const S = window.PodrozSceny, { RAD, TAU, rng, NOISE, mat, base, loc, sky, sprite, planetMat, atmosphere, sunStar, starPoints, pxr, hitBall, OCT } = S._;

// Obraz liczony na całym kadrze w mniejszym buforze i wklejany do sceny (kolor + przezroczystość)
function volume(G, scene, frag, uniforms, k, order) {
  const T = G.T, u = Object.assign({ IP: { value: new T.Matrix4() }, CW: { value: new T.Matrix4() }, cp: { value: new T.Vector3() }, t: { value: 0 } }, uniforms);
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new T.PlaneGeometry(2, 2);
  const m = new T.Mesh(q, new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'uniform mat4 IP;uniform mat4 CW;varying vec3 rd;void main(){vec4 a=IP*vec4(position.xy,1.,1.);rd=mat3(CW)*(a.xyz/a.w);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag })); m.frustumCulled = false; sc.add(m);
  const o = new T.Mesh(q, new T.ShaderMaterial({ uniforms: { s: { value: rt.texture }, k: { value: new T.Vector2(1, 1) } }, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D s;uniform vec2 k;varying vec2 v;void main(){gl_FragColor=texture2D(s,min(v*k,k-.5/vec2(textureSize(s,0))));}' })); o.frustumCulled = false; o.renderOrder = order; scene.add(o);
  q.addEventListener('dispose', () => rt.dispose());
  return { u, o, render(P, c, t) { const w = Math.max(16, Math.round(P.rw * k)), h = Math.max(16, Math.round(P.rh * k)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); const a = Math.max(8, Math.round(w * P.G.rs)), b = Math.max(8, Math.round(h * P.G.rs)); rt.viewport.set(0, 0, a, b); o.material.uniforms.k.value.set(a / w, b / h); u.IP.value.copy(c.projectionMatrixInverse); u.CW.value.copy(c.matrixWorld); u.cp.value.setFromMatrixPosition(c.matrixWorld); u.t.value = t; P.R.setRenderTarget(rt); P.R.render(sc, cam); } };
}
// trójwymiarowy szum w teksturze: karta graficzna sama wygładza go między punktami
let n3 = null;
function noise3(G) { const T = G.T, n = 32, R = rng(77), d = new Uint8Array(n * n * n * 4); for (let i = 0; i < d.length; i++) d[i] = R() * 256; const t = new T.Data3DTexture(d, n, n, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; }

// ═════════════════════════════════════════════════════════════
//  SŁOŃCE — promień = 10
// ═════════════════════════════════════════════════════════════
S.slonce = G => {
  const T = G.T, s = base(G, 48, .05, 2500), { scene, cam } = s, { at, mix, smooth } = G, R = 10, v0 = x => ({ value: x }); s.bloom = .20; s.vg = .62; const nb = sky(G, scene, 1600, .05);
  const sp = [[.62, .30, .72, .085], [.70, .22, .68, .055], [-.35, -.28, .89, .10], [-.24, -.33, .91, .05], [.1, .42, .90, .06], [-.80, .25, .54, .07], [.9, -.25, -.35, .09]].map(q => { const v = new T.Vector3(q[0], q[1], q[2]).normalize(); return new T.Vector4 ? new T.Vector4(v.x, v.y, v.z, q[3]) : v; });
  const su = { t: v0(0), sp: v0(sp), fp: v0(new T.Vector3(0, 0, 1)), fa: v0(99) };
  const sun = new T.Mesh(new T.SphereGeometry(R, 192, 128), mat(G, { uniforms: su, vertexShader: 'varying vec3 o;varying vec3 w;void main(){o=normalize(position);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: NOISE + `uniform float t;uniform vec4 sp[7];uniform vec3 fp;uniform float fa;varying vec3 o;varying vec3 w;
    vec2 cell(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z);vec3 c=i+g;vec3 r=g+.5+.42*sin(6.283*vec3(h3(c),h3(c+17.3),h3(c+41.7))+t*.55)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
    void main(){vec3 V=normalize(cameraPosition-w);float D=distance(cameraPosition,w);float mu=max(dot(normalize(w),V),0.);
     vec3 q=o+.05*(vec3(vn(o*5.+t*.02),vn(o*5.+9.),vn(o*5.+21.-t*.02))-.5);
     float big=fbm(q*4.+vec3(0.,t*.012,0.)),mid=fbm(q*13.-vec3(t*.02,0.,0.)),fil=1.-abs(2.*fbm(q*7.+mid*.9)-1.);
     float near=1.-smoothstep(10.,34.,D);float gr=.5;if(near>.01){vec2 c=cell(q*118.+mid*1.5);vec2 c2=cell(q*31.+big);gr=mix(.5,smoothstep(.0,.42,c.y-c.x)*(.92-.5*c.x)*.72+.28*smoothstep(0.,.5,c2.y-c2.x),near);}
     float sm=0.,um=0.,pl=0.;for(int i=0;i<7;i++){float d=distance(q,sp[i].xyz)/sp[i].w;float ang=vn(q*90.)*.22+mid*.55-.3;sm=max(sm,1.-smoothstep(.72,1.05,d+ang));um=max(um,1.-smoothstep(.34,.52,d+ang*.8));pl+=exp(-d*d*.16);}
     float h=.40+.62*(big-.5)+.66*(mid-.5)+.30*(gr-.5);h-=.30*pow(1.-abs(2.*fbm(q*9.+31.)-1.),9.)*smoothstep(.45,.6,big);h+=.26*pow(fil,6.)*(.3+big);h+=.42*pl*pow(clamp(mid*1.45,0.,1.),2.5);
     float fib=.5+.5*sin(atan(q.y,q.x)*160.+mid*30.);h=mix(h,.26+.16*fib,sm*.85);h=mix(h,.035,um);
     vec3 c=mix(vec3(.55,.055,.004),vec3(1.,.32,.035),smoothstep(.05,.50,h));c=mix(c,vec3(1.,.70,.26),smoothstep(.48,.90,h));c=mix(c,vec3(1.,.93,.72),smoothstep(.92,1.5,h));c=mix(vec3(.30,.022,.001),c,smoothstep(-.05,.34,h));c*=.10+1.28*h;
     c*=.40+.72*pow(mu,.55);float rim=pow(1.-mu,4.);c+=vec3(1.,.24,.03)*rim*(.9+1.5*vn(o*26.+t*.1));
     float fd=distance(o,fp);if(fa<9.){float a=exp(-fa*.55);c+=vec3(1.,.80,.52)*4.2*a*exp(-fd*fd*420./(1.+fa*1.2))*(.6+.8*mid);float rr=fa*.16;c+=vec3(1.,.55,.2)*2.2*a*exp(-pow((fd-rr)*26.,2.))*(.5+mid);}
     gl_FragColor=vec4(max(c,vec3(0.)),1.);}` })); scene.add(sun);
  // korona: promienie rozchodzące się od tarczy
  const cu = { t: v0(0), k: v0(1) }, cor = new T.Mesh(new T.PlaneGeometry(1, 1), mat(G, { uniforms: cu, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 p;void main(){p=position.xy*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `uniform float t;uniform float k;varying vec2 p;void main(){float r=length(p)*6.;if(r>6.||r<.90)discard;float h=max(r-1.,0.);vec2 d=normalize(p);vec3 a=vec3(d*2.2,t*.03);float n=fbm(a+vec3(0.,0.,h*.25)),n2=fbm(vec3(d*8.,h*.8-t*.05)),n3=vn(vec3(d*26.,h*2.-t*.18));
     float st=.35+1.5*pow(n,1.6)+.5*(n2-.5);float g=exp(-h*3.6)*.42+exp(-h*1.15/st)*.13*st;g+=exp(-h*16.)*(.6+1.2*n3)*.75;g*=1.-smoothstep(3.6,6.,r);vec3 c=mix(vec3(1.,.72,.42),vec3(1.,.28,.05),exp(-h*7.));gl_FragColor=vec4(c*g*k,1.);}` })); cor.scale.setScalar(R * 12); cor.renderOrder = -1; scene.add(cor);
  // pętle plazmy
  const pu = { t: v0(0), k: v0(1) }, pm = mat(G, { uniforms: pu, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 q;varying vec3 n;varying vec3 w;attribute float a;varying float s;void main(){q=uv;s=a;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: NOISE + `uniform float t;uniform float k;varying vec2 q;varying vec3 n;varying vec3 w;varying float s;void main(){float e=abs(dot(normalize(n),normalize(cameraPosition-w)));float f=vn(vec3(q.x*16.+t*(.8+.5*s),s*31.,t*.12))*.65+.35*vn(vec3(q.x*52.+t*1.9,s*17.,1.));float b=pow(e,1.6)*(.12+2.1*pow(f,2.6));float top=sin(q.x*3.14159);vec3 c=mix(vec3(1.,.46,.13),vec3(1.,.10,.025),top*.8);gl_FragColor=vec4(c*b*k*(.55+.9*(1.-top)),1.);}` });
  const loops = []; { const Q = rng(31), pos = [], nor = [], uv = [], sd = [], ix = []; const bunch = (dir, ax, wd, ht, n, tw) => { dir = dir.clone().normalize(); ax = ax.clone().addScaledVector(dir, -ax.dot(dir)).normalize(); const bi = new T.Vector3().crossVectors(dir, ax);
      for (let j = 0; j < n; j++) { const w = wd * (.55 + Q() * .6), h = ht * (.5 + Q() * .62), sk = (Q() - .5) * .5, off = (Q() - .5) * wd * .55 * tw, P = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, p = dir.clone().multiplyScalar(R * .985); p.addScaledVector(ax, -Math.cos(a) * w * (1 + .18 * Math.sin(a))).addScaledVector(dir, Math.pow(Math.sin(a), .8) * h).addScaledVector(bi, off * (.35 + .8 * Math.sin(a)) + sk * Math.sin(a) * h * .5); const l = p.length(); if (i < 2 || i > 14) p.multiplyScalar(R * .99 / l); P.push(p); }
        const g = new T.TubeGeometry(new T.CatmullRomCurve3(P), 54, .022 + Q() * .055, 6), o = pos.length / 3, A = g.attributes, sq = Q(); pos.push(...A.position.array); nor.push(...A.normal.array); uv.push(...A.uv.array); for (let i = 0; i < A.position.count; i++) sd.push(sq); for (const i of g.index.array) ix.push(i + o); g.dispose(); } };
    const V = (x, y, z) => new T.Vector3(x, y, z), K = G.lo ? .5 : 1; bunch(V(.98, .20, .08), V(0, .4, 1), 2.2, 3.4, 30 * K, 1); bunch(V(.86, -.5, .15), V(.3, .2, 1), 1.1, 1.7, 16 * K, 1.2); bunch(V(-.35, -.28, .89), V(1, .3, 0), 1.2, 1.5, 16 * K, 1.4); bunch(V(.64, .28, .72), V(0, 1, .2), 1.0, 1.3, 16 * K, 1.4); bunch(V(-.62, .72, .3), V(1, .6, 0), 1.9, 2.6, 20 * K, 1); bunch(V(.30, .94, .12), V(1, 0, .4), 1.6, 1.9, 18 * K, 1.1); bunch(V(.9, -.05, -.42), V(0, 1, .3), 1.4, 2.6, 18 * K, 1);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('a', new T.Float32BufferAttribute(sd, 1)); g.setIndex(ix); const m = new T.Mesh(g, pm); m.frustumCulled = false; scene.add(m); loops.push(m); }
  // wyrzut plazmy po kliknięciu
  const eN = G.lo ? 700 : 2200, eg = new T.BufferGeometry(), eR = rng(5), ea = new Float32Array(eN * 4); for (let i = 0; i < ea.length; i++) ea[i] = eR(); eg.setAttribute('position', new T.BufferAttribute(new Float32Array(eN * 3), 3)); eg.setAttribute('q', new T.BufferAttribute(ea, 4)); const eu = { p: v0(new T.Vector3()), a: v0(99), px: v0(1) };
  const ej = new T.Points(eg, new T.ShaderMaterial({ uniforms: eu, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 q;uniform vec3 p;uniform float a;uniform float px;varying float k;void main(){vec3 n=normalize(p),x=normalize(cross(n,vec3(.3,1.,.2))),y=cross(n,x);float h=6.283*q.x,s=pow(q.y,.6)*.55,v=2.2+4.*q.z;float T=max(a-q.w*.7,0.);vec3 d=normalize(n+(x*cos(h)+y*sin(h))*s);vec3 r=p+d*v*T-n*T*T*(.50+.5*q.y);vec4 e=viewMatrix*vec4(r,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp(px*(60.+120.*q.z)/-e.z,1.5,16.*px);k=step(.001,T)*exp(-T*.62)*step(10.,length(r));}', fragmentShader: 'varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.22,.04),vec3(1.,.74,.38),k)*k*3.2*exp(-r*r*5.),1.);}' })); ej.frustumCulled = false; scene.add(ej);
  // Ziemia dla porównania
  const em = planetMat(G, { k: 1.1, rim: '#79b4ff', rk: 1.4 }), ea1 = new T.Mesh(new T.SphereGeometry(R / 109, 48, 32), em); G.tex('../planety/ziemia.webp', t => { em.u.map.value = t; }); scene.add(ea1);
  s.labels = [{ a: at(7, .50), b: at(7, .92), t: 'Ziemia w tej skali', p: v => v.copy(ea1.position), left: true }, { a: at(7, .18), b: at(7, .52), t: 'Plama słoneczna', p: new T.Vector3(-.35, -.28, .89).normalize().multiplyScalar(R * 1.002) }];
  const pa = new T.CatmullRomCurve3([[-30, 16, 78], [-11, 3, 27], [-4, -.5, 17.2], [7, 1.6, 15.2], [15.5, 4.0, 8.6], [23, 8, 8], [44, 18, 22]].map(q => new T.Vector3(...q))), ta = new T.CatmullRomCurve3([[0, 0, 0], [0, 0, 0], [-1.5, -1.4, 2], [6, .8, 3], [9.6, 2.2, .6], [7.4, 1.6, 0], [2, 0, 0]].map(q => new T.Vector3(...q))), v = new T.Vector3(); let t0 = -99, now = 0;
  s.update = (u, dt, t, P) => {
    now = t; const k = loc(u, at(7, -.07), at(7, 1.07)); pa.getPoint(k, cam.position); cam.up.set(.16 * Math.sin(k * 3), 1, 0); cam.lookAt(ta.getPoint(k, v)); if (s.port) cam.position.multiplyScalar(1.12); su.t.value = cu.t.value = pu.t.value = t; su.fa.value = eu.a.value = Math.max(0, t - t0); eu.px.value = pxr(G); cor.quaternion.copy(cam.quaternion); cor.position.copy(cam.position).normalize().multiplyScalar(R * .0); cu.k.value = 1 + .25 * ((P && P.beat) || 0); pu.k.value = 1.25 + .6 * ((P && P.beat) || 0);
    ea1.position.copy(cam.position).add(v.sub(cam.position).normalize().multiplyScalar(5.2)); const f = loc(k, .5, .9); v.crossVectors(cam.up, v).normalize(); ea1.position.addScaledVector(v, mix(1.9, -1.4, f) * (s.port ? .45 : 1)).addScaledVector(cam.up, mix(1.15, .7, f)); ea1.visible = k > .42 && k < .97; em.u.L.value.copy(cam.position).sub(ea1.position).normalize().multiplyScalar(.8).addScaledVector(cam.up, .5).normalize(); ea1.rotation.y = t * .1; nb.update(cam, pxr(G));
  };
  s.tap = ray => { const h = hitBall(ray, R); if (!h) return null; su.fp.value.copy(h).normalize(); eu.p.value.copy(h); t0 = now; return { chord: [73.4, 110, 220] }; };
  return s;
};

// ═════════════════════════════════════════════════════════════
//  NEPTUN I TRYTON — promień Neptuna = 10
// ═════════════════════════════════════════════════════════════
S.neptun = G => {
  const T = G.T, s = base(G, 46, .02, 1500), { scene, cam } = s, { at, mix, smooth } = G, R = 10, v0 = x => ({ value: x }), L = new T.Vector3(.62, .20, .76).normalize(); s.bloom = .15; const nb = sky(G, scene, 1000);
  const u = { t: v0(0), L: v0(L), pp: v0(new T.Vector3()), pt: v0(99) }, H = new T.Group(); H.rotation.z = -.49; scene.add(H);
  const o = new T.Mesh(new T.SphereGeometry(R, 200, 140), mat(G, { uniforms: u, vertexShader: 'varying vec3 o;varying vec3 w;varying vec3 n;void main(){o=normalize(position);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: NOISE + `uniform float t;uniform vec3 L;uniform vec3 pp;uniform float pt;varying vec3 o;varying vec3 w;varying vec3 n;
    vec3 rot(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
    void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);float y=o.y;float jet=.16*y*y-.05;vec3 q=rot(o,jet*t*.05);
     vec2 sc=vec2(atan(q.z,q.x),asin(clamp(q.y,-1.,1.)));vec2 dv=(sc-vec2(1.05,-.36))/vec2(.34,.155);dv.x=mod(dv.x+9.24,18.48)-9.24;float sp=dot(dv,dv);float sw=exp(-sp*.55);float an=sw*2.6;vec3 qs=q+vec3(0.,sw*.05*dv.x,0.);
     vec3 wv=vec3(fbm(qs*vec3(3.,9.,3.)+t*.006),0.,fbm(qs*vec3(3.,9.,3.)+7.3))-.5;float b1=fbm(vec3(qs.x*1.1,qs.y*9.,qs.z*1.1)+wv*1.6),b2=fbm(vec3(qs.x*3.4,qs.y*26.,qs.z*3.4)+wv*4.+3.);
     vec3 c=mix(vec3(.022,.075,.30),vec3(.075,.20,.58),smoothstep(.25,.78,b1));c=mix(c,vec3(.16,.34,.74),.30*smoothstep(.48,.88,b2));c*=.86+.22*sin(y*15.+b1*3.);c=mix(c,vec3(.10,.20,.42),smoothstep(.62,.95,abs(y))*.55);
     float ds=1.-smoothstep(.55,1.25,sp+(b1-.5)*.9);c=mix(c,vec3(.020,.055,.20),ds*.82);
     float ci=fbm(vec3(qs.x*5.,qs.y*46.,qs.z*5.)+wv*7.+vec3(t*.012,0.,0.));float lat=exp(-pow((y+.52)*9.,2.))+.8*exp(-pow((y-.34)*10.,2.))+.55*exp(-pow((y+.10)*14.,2.))+1.5*exp(-pow((sp-1.35)*2.2,2.))*step(dv.y,.2);float cl=smoothstep(.56,.80,ci)*clamp(lat,0.,1.)*smoothstep(.42,.62,fbm(qs*3.2+4.));
     float nl=dot(N,L);float l=smoothstep(-.10,1.,nl);l*=l*(1.6-.6*l);float sh=smoothstep(.55,.8,fbm(vec3(qs.x*5.+L.x*.10,qs.y*46.,qs.z*5.)+wv*7.+vec3(t*.012,0.,0.)));c*=1.-.35*sh*clamp(lat,0.,1.);c=mix(c,vec3(.92,.96,1.),cl*.88);vec3 k=c*l*1.75;
     float f=pow(clamp(1.-dot(N,V),0.,1.),2.6);k+=vec3(.20,.50,1.)*f*smoothstep(-.22,.5,nl)*.75;
     float d=distance(w,pp);if(pt<5.){float fl=step(.42,fract(sin(floor(pt*17.)*12.9)*4375.5))*exp(-pt*1.5);k+=vec3(.55,.75,1.)*fl*(exp(-d*d*.55)*.9+exp(-d*d*4.)*8.*pow(vn(o*70.+floor(pt*17.)),3.));}
     gl_FragColor=vec4(k,1.);}` })); o.scale.y = .983; H.add(o); const a = atmosphere(G, scene, R, { H: .07, day: '#4f9bff', set: '#7fb8ff', k: .85, top: 1.1 }); a.u.L.value.copy(L);
  // cienkie, ciemne pierścienie
  const rg = new T.RingGeometry(R * 1.62, R * 2.56, 256, 1).rotateX(-Math.PI / 2), rr = new T.Mesh(rg, mat(G, { uniforms: { L: v0(L), R: v0(R) }, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 p;varying vec3 w;void main(){p=position.xz;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: NOISE + `uniform vec3 L;uniform float R;varying vec2 p;varying vec3 w;void main(){float r=length(p)/R;float a=atan(p.y,p.x);float e=fwidth(r)*1.2;float b=0.;b+=exp(-pow((r-1.70)/(.012+e),2.))*.5;b+=exp(-pow((r-2.15)/(.004+e),2.))*.004/(.004+e)*1.2;b+=smoothstep(2.15,2.17,r)*(1.-smoothstep(2.30,2.33,r))*.10;float arc=smoothstep(.62,.8,vn(vec3(a*2.6,1.,3.)));b+=exp(-pow((r-2.53)/(.005+e),2.))*.005/(.005+e)*(1.+4.5*arc);float s=dot(w,L);float sh=s<0.?smoothstep(R*.97,R*1.01,length(w-L*s)):1.;gl_FragColor=vec4(vec3(.62,.60,.58)*b*.16*sh,1.);}` })); H.add(rr);
  const tm = planetMat(G, { bump: 5, det: .42, dk: 9, k: 1.35, rim: '#ffd8d0', rk: .10 }), tr = new T.Mesh(new T.SphereGeometry(1.5, 140, 90), tm); tm.u.L.value.copy(L); tm.u.px.value = 1 / 512; scene.add(tr); G.tex('../planety/duze/tryton.webp', t => { tm.u.map.value = t; }); G.tex('skala.webp', t => { tm.u.sk.value = t; }, { linear: 1, rep: 1 });
  const sun = sunStar(G, scene, 900, .10); s.labels = [{ a: at(11, .12), b: at(11, .72), t: 'Tryton', s: 'największy księżyc', p: v => v.copy(tr.position), cls: 'up' }]; let t0 = -99, now = 0;
  const pa = new T.CatmullRomCurve3([[-34, 7, 60], [-17, 4.4, 30], [-3, 2.2, 19.5], [12, -1.2, 18.4], [27, -5, 30]].map(q => new T.Vector3(...q))), ta = new T.CatmullRomCurve3([[0, 0, 0], [0, .4, 0], [.8, -.6, 0], [0, -.2, 0], [0, 0, 0]].map(q => new T.Vector3(...q))), v = new T.Vector3();
  s.update = (u0, dt, t) => { now = t; const k = loc(u0, at(11, -.06), at(11, 1.06)); pa.getPoint(k, cam.position); cam.up.set(-.14, 1, 0); cam.lookAt(ta.getPoint(k, v)); u.t.value = t; u.pt.value = Math.max(0, t - t0); o.rotation.y = .55 + t * .008 + k * .5; tr.position.set(mix(-13.5, 12, k), mix(4.4, 5.6, k), mix(20, 11, k)); tr.rotation.y = 2 + t * .02; nb.update(cam, pxr(G)); sun.set(cam, L); };
  s.tap = ray => { const h = hitBall(ray, R); if (!h) return null; u.pp.value.copy(h); t0 = now; return {}; }; return s;
};

// ═════════════════════════════════════════════════════════════
//  MGŁAWICA ORIONA — obłok gazu liczony w trzech wymiarach
// ═════════════════════════════════════════════════════════════
S.mglawica = G => {
  const T = G.T, s = base(G, 58, .05, 4000), { scene, cam } = s, { at, mix, smooth } = G, v0 = x => ({ value: x }); s.bloom = .19; s.vg = .72; const nb = sky(G, scene, 2500, .05); const NW = [];
  const nu = { n3: v0(noise3(G)), nw: v0([0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0, 0))), beat: v0(0) };
  const vol = volume(G, scene, `precision highp sampler3D;uniform sampler3D n3;uniform vec3 cp;uniform float t;uniform vec4 nw[4];uniform float beat;varying vec3 rd;
    vec3 n4(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(n3,(i+f+.5)/32.).rgb;}float n(vec3 p){return n4(p).r;}
    float map(vec3 p,out float du){vec3 q=p+(n4(p*.26)-.5)*4.6;q+=(n4(q*.9+4.)-.5)*1.1;float r0=length(p-vec3(0.,0.,1.6));float a=n(q*.36),b=n(q*.78+7.),c=n(q*1.7+3.),e=n(q*3.7+9.),g=n(q*7.9+1.);
     float f=(a*.5+b*.27+c*.14+e*.07+g*.035)/1.015;float r1=1.-abs(2.*(b*.55+c*.3+e*.15)-1.),r2=1.-abs(2.*(c*.6+e*.27+g*.13)-1.);r1*=r1;r1*=r1;r2*=r2;r2*=r2;
     float R1=5.4+6.5*(f-.5);float wall=exp(-pow((r0-R1)/(1.5+1.6*a),2.));float open=smoothstep(5.2,-2.,p.z+4.*(a-.5));float d=wall*open*(max(f*2.6-1.02,0.)*1.1+r1*1.0+r2*.42);
     float out1=smoothstep(R1-.5,R1+3.,r0)*smoothstep(15.,8.,r0);d+=out1*(max(f*2.3-1.05,0.)*.55+r1*.12)*(.25+.75*open);
     du=smoothstep(.46,.62,b*.6+a*.4)*smoothstep(R1-1.5,R1+1.,r0)*(.35+.65*smoothstep(.35,.7,c));d+=du*out1*.55;return d;}
    void main(){vec3 v=normalize(rd);vec3 p0=cp;float b=dot(p0,v),c=dot(p0,p0)-14.5*14.5,h=b*b-c;if(h<0.){gl_FragColor=vec4(0.);return;}h=sqrt(h);float a0=max(-b-h,.05),a1=-b+h;if(a1<0.){gl_FragColor=vec4(0.);return;}
     float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float st=(a1-a0)/float(NS);float s=a0+st*j;vec3 col=vec3(0.);float tr=1.;
     for(int i=0;i<NS;i++){vec3 p=p0+v*s;float du;float d=map(p,du);if(d>.006){float r2=dot(p,p),rr=sqrt(r2);vec3 ld=p/max(rr,.1);vec3 qq=p-ld*.8;qq+=(n4(qq*.26)-.5)*4.6;float occ=n(qq*.78+7.)*.6+n(qq*1.7+3.)*.4;float sh=mix(.22,1.35,smoothstep(.66,.34,occ));
       float L=sh*(7.5/(1.+r2*.16)+.10);vec3 em=mix(vec3(.10,.62,.66),vec3(1.,.30,.20),smoothstep(2.6,6.0,rr+1.6*(d-.5)));em=mix(em,vec3(.95,.10,.20),smoothstep(6.,9.5,rr));em=mix(em,vec3(1.,.62,.34),.55*smoothstep(.55,1.5,d)*smoothstep(8.,4.,rr));em=mix(em,vec3(.18,.20,.95),.60*smoothstep(9.,13.,rr));vec3 k=em*L*(1.+.35*beat);
       for(int q=0;q<4;q++){vec3 z=p-nw[q].xyz;k+=vec3(.55,.75,1.)*nw[q].w*5./(1.+dot(z,z)*3.2);}
       float al=1.-exp(-d*st*(.95+2.6*du));col+=tr*al*k*mix(1.,.06,du);tr*=1.-al;if(tr<.02)break;}
      s+=st;}
     gl_FragColor=vec4(col*.62,1.-tr);}`.replace(/NS/g, G.lo ? '44' : '84'), nu, G.lo ? .42 : .5, 0);
  // młode gwiazdy
  const N = G.lo ? 900 : 2600, R = rng(41), ps = new Float32Array(N * 3), q = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const far = R() < .5, r = far ? 5 + R() * 26 : Math.pow(R(), 1.5) * 7, z = R() * 2 - 1, a = R() * TAU, m = Math.sqrt(1 - z * z); ps.set([Math.cos(a) * m * r, z * r, Math.sin(a) * m * r], i * 3); q.set([Math.pow(R(), 7), R()], i * 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(ps, 3)); g.setAttribute('q', new T.BufferAttribute(q, 2)); const pu = { px: v0(1), t: v0(0) };
  const st = new T.Points(g, new T.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec2 q;uniform float px;uniform float t;varying vec3 c;void main(){vec4 e=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;float d=-e.z;float s=(14.+90.*q.x)*px/d;gl_PointSize=clamp(s*2.4,2.2*px,42.*px);float f=min(1.,s*s/(px*px*1.2));c=mix(vec3(1.,.62,.36),vec3(.62,.78,1.),smoothstep(.2,.7,q.y))*(.5+5.*q.x)*f*(.86+.14*sin(t*(1.+q.y*3.)+q.y*40.))*smoothstep(.1,1.2,d);}', fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(exp(-r*r*22.)*2.+.10*exp(-r*r*3.)*(1.-min(r,1.))),1.);}' })); st.frustumCulled = false; st.renderOrder = 1; scene.add(st);
  const trz = [[0, 0, 0, 1], [.42, .16, .1, .75], [-.30, .30, -.12, .7], [.10, -.40, .16, .62], [-.95, -.5, .3, .4], [1.5, -.9, -.2, .5]].map(p => { const o = sprite(G, scene, '#cfe2ff', 30 * p[3], .95 * p[3] + .35, [.05, .10, 13], false); o.position.set(p[0], p[1], p[2]); o.renderOrder = 2; return o; });
  const born = [0, 1, 2, 3].map(() => { const o = sprite(G, scene, '#dbe8ff', 26, 1, [.06, .16, 10], false); o.visible = false; o.renderOrder = 2; return { o, t: -99 }; }); let bi = 0, now = 0;
  s.labels = [{ a: at(14, .20), b: at(14, .74), t: 'Trapez', s: 'młode gwiazdy', p: new T.Vector3(.1, .05, 0), left: false }];
  const pa = new T.CatmullRomCurve3([[-22, 12, 66], [-15, 8, 39], [-9, 4, 29], [2, 1, 24.5], [12, .5, 20], [18, 2.5, 11], [23, 6, -4]].map(p => new T.Vector3(...p))), ta = new T.CatmullRomCurve3([[0, 0, 0], [0, 0, 0], [0, -.2, 0], [0, -.2, 0], [0, -.2, 0], [1, 0, -1], [6, 1, -8]].map(p => new T.Vector3(...p))), v = new T.Vector3();
  s.update = (u, dt, t, P) => { now = t; const k = loc(u, at(14, -.07), at(14, 1.07)); pa.getPoint(k, cam.position); cam.up.set(.12 * Math.sin(k * 4), 1, 0); cam.lookAt(ta.getPoint(k, v)); pu.px.value = pxr(G); pu.t.value = t; nu.beat.value = (P && P.beat) || 0; nb.update(cam, pxr(G)); born.forEach((b, i) => { const a = t - b.t, w = a < 40 ? smooth(0, .7, a) * (1 + 2.2 * Math.exp(-a * 2.2)) * (1 - smooth(30, 40, a)) : 0; b.o.visible = w > .001; b.o.scale.setScalar(1.6 * Math.min(1.8, w) + .001); nu.nw.value[i].set(b.o.position.x, b.o.position.y, b.o.position.z, w * .9); }); };
  s.post = P => vol.render(P, cam, now); s.tap = ray => { const b = born[bi++ % 4], d = Math.max(4, cam.position.length() * .9); b.o.position.copy(ray.origin).addScaledVector(ray.direction, d); b.t = now; return { chord: [523, 784, 1047, 1568] }; }; return s;
};

// ═════════════════════════════════════════════════════════════
//  CZARNA DZIURA — jednostka: promień horyzontu. Tor każdego promienia światła liczony w zakrzywionej przestrzeni
// ═════════════════════════════════════════════════════════════
S.czarna = G => {
  const T = G.T, s = base(G, 50, .05, 4000), { scene, cam } = s, { at, mix, smooth } = G, v0 = x => ({ value: x }); s.bloom = .19; s.vg = .6; s.warp = .6;
  const u = { n3: v0(noise3(G)), sky: v0(null), on: v0(0), fa: v0(99), beat: v0(0), fz: v0(0) }; G.tex('niebo-4k.webp', t => { u.sky.value = t; u.on.value = 1; });
  const vol = volume(G, scene, `precision highp sampler3D;uniform sampler3D n3;uniform sampler2D sky;uniform float on;uniform vec3 cp;uniform float t;uniform float fa;uniform float fz;uniform float beat;varying vec3 rd;
    float n(vec3 p){return texture(n3,(p+.5)/32.).r;}float hs(vec3 p){p=fract(p*.3183099+vec3(.11,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    vec3 stars(vec3 d){vec3 c=vec3(0.);for(int k=0;k<3;k++){float z=42.+38.*float(k);vec3 p=d*z,i=floor(p);float h=hs(i+float(k)*31.);if(h>.80){vec3 o=vec3(hs(i+3.1),hs(i+7.7),hs(i+13.3))*.6+.2;float r=length(p-i-o);float m=pow(hs(i+21.),6.);c+=mix(vec3(1.,.70,.45),vec3(.72,.84,1.),hs(i+5.))*exp(-r*r*(190.-110.*m))*(.35+5.*m);}}return c;}
    vec3 bg(vec3 d){vec2 q=vec2(atan(d.z,d.x)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5);vec2 dx=dFdx(q),dy=dFdy(q);dx.x=fract(dx.x+.5)-.5;dy.x=fract(dy.x+.5)-.5;vec3 m=textureGrad(sky,q,dx,dy).rgb;return m*m*.42*on+vec3(.004,.003,.004)+stars(d)*.9;}
    vec4 disk(vec3 h,vec3 v){float r=length(h.xz);if(r<2.65||r>15.)return vec4(0.);float a=atan(h.z,h.x);float om=2.6*pow(r,-1.5);
     // dwa przesunięte w czasie wzory, płynnie zamieniane, żeby gaz się nie „nawijał" bez końca
     vec3 e=vec3(0.);float den=0.;for(int k=0;k<2;k++){float ph=fract(t*.045+.5*float(k));float w=1.-abs(2.*ph-1.);float b=a-om*(ph*22.)+float(k)*2.;vec2 c=vec2(cos(b),sin(b));float f=n(vec3(c*3.2+9.,r*1.5))*.45+n(vec3(c*7.+4.,r*4.6+7.))*.33+n(vec3(c*15.+19.,r*13.+3.))*.22;den+=w*f;}
     float ed=smoothstep(2.65,3.5,r)*(1.-smoothstep(7.5,15.,r));float str=.55+.45*sin(r*9.+n(vec3(r*2.,1.,1.))*6.);den=smoothstep(.22,.86,den)*(.55+.6*str)*ed;
     float be=sqrt(.5/(r-1.));vec3 tg=normalize(vec3(-h.z,0.,h.x));float D=sqrt(1.-be*be)/(1.+be*dot(tg,normalize(v)));float g=D*sqrt(1.-1./r);
     float T0=pow(3./r,.85)*g;vec3 c=mix(vec3(.75,.085,.012),vec3(1.,.42,.10),smoothstep(.18,.55,T0));c=mix(c,vec3(1.,.80,.50),smoothstep(.5,.95,T0));c=mix(c,vec3(.80,.90,1.),smoothstep(1.,1.7,T0));float I=2.9*pow(T0,1.8)*g*g*(1.+.5*beat);
     float hot=0.;if(fa<9.){float q=clamp(fa/6.5,0.,1.);float rs=mix(13.5,2.8,q*q*(1.6-.6*q)),as=-1.2+fa*.55+26.*pow(q,2.6);for(int k=0;k<9;k++){float z=float(k)*.11*(1.+q*1.6);vec2 x=vec2(cos(as-z),sin(as-z))*(rs+z*.55);float d2=dot(h.xz-x,h.xz-x);hot+=exp(-d2*(2.6-.18*float(k)))*(1.-float(k)*.09);}hot*=(1.-smoothstep(6.3,7.6,fa))*smoothstep(0.,.25,fa);}
     return vec4(c*I*den+vec3(.72,.86,1.)*hot*7.*g*g,clamp(den*1.15+hot,0.,.96));}
    void main(){vec3 v=normalize(rd),p=cp;float r=length(p);vec3 col=vec3(0.);float tr=1.;bool in1=false;
     // dolot prostą do granicy obszaru, w którym zakrzywienie ma znaczenie
     float b=dot(p,v),R0=24.;if(r>R0){float q=b*b-dot(p,p)+R0*R0;if(q>0.&&b<0.)p+=v*(-b-sqrt(q));else{gl_FragColor=vec4(bg(normalize(v-1.*normalize(p+v*(-b))*2./max(length(p+v*(-b)),R0))),1.);return;}}
     vec3 hh=cross(p,v);float h2=dot(hh,hh);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float gl=0.;
     for(int i=0;i<NS;i++){float r2=dot(p,p);r=sqrt(r2);if(r<1.01){in1=true;break;}if(r>R0+.5&&dot(p,v)>0.)break;float dt=clamp((r-.92)*.155,.025,1.6)*(i==0?.6+.4*j:1.);vec3 a=-1.5*h2*p/(r2*r2*r);vec3 vm=v+a*dt*.5;vec3 pn=p+vm*dt;float rn2=dot(pn,pn);vec3 a2=-1.5*h2*pn/(rn2*rn2*sqrt(rn2));
       if(p.y*pn.y<0.){float s=p.y/(p.y-pn.y);vec3 h=mix(p,pn,s);vec4 d=disk(h,vm);col+=tr*d.rgb;tr*=1.-d.a;if(tr<.02)break;}
       gl+=exp(-abs(p.y)*5.)*smoothstep(13.,3.,r)*smoothstep(1.6,3.,r)*dt*.012;v=vm+a2*dt*.5;p=pn;}
     col+=vec3(1.,.42,.14)*gl;if(!in1)col+=tr*bg(normalize(v));gl_FragColor=vec4(col*(1.-fz),1.);}`.replace(/NS/g, G.lo ? '90' : '150'), u, G.lo ? .5 : .66, 0);
  s.labels = [{ a: at(15, .14), b: at(15, .60), t: 'Horyzont zdarzeń', p: new T.Vector3(0, 0, 0) }, { a: at(15, .34), b: at(15, .82), t: 'Dysk gazu', p: v => v.set(7.6, .0, 4.6) }]; let t0 = -99, now = 0; const v = new T.Vector3(), up = new T.Vector3();
  s.update = (u0, dt, t, P) => { now = t; const k = loc(u0, at(15, -.07), at(15, 1.07)), d = k < .82 ? Math.exp(mix(Math.log(64), Math.log(11.5), smooth(0, .82, k) * .55 + k / .82 * .45)) : mix(11.5, 3.2, Math.pow((k - .82) / .18, 1.6)), el = mix(17, 3.4, smooth(.05, .62, k)) + 9 * smooth(.72, 1, k), az = mix(.6, 2.7, k) + t * .004; cam.position.set(Math.cos(el * RAD) * Math.sin(az), Math.sin(el * RAD), Math.cos(el * RAD) * Math.cos(az)).multiplyScalar(d * (s.port ? 1.25 : 1)); up.set(Math.sin(.22 - k * .35), 1, 0); cam.up.copy(up); cam.lookAt(0, 0, 0); u.fa.value = Math.max(0, t - t0); u.beat.value = (P && P.beat) || 0; u.fz.value = smooth(.93, 1, k); };
  s.post = P => vol.render(P, cam, now); s.tap = () => { t0 = now; return { chord: [55, 82.4, 110] }; }; return s;
};
})();
