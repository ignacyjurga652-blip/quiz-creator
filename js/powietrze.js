/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — jakość powietrza, na żywo i na 3 dni do przodu
   · dane: Open-Meteo (model Copernicus CAMS), odświeżane same co 15 minut i po powrocie na stronę
   · skala: Europejski Indeks Jakości Powietrza; porównanie z zaleceniami WHO z 2021 r. (średnie dobowe)
   · miasto: jeden trójkąt WebGL2; gęstość mgły i pyłu zależy od PM2,5 i PM10 z wybranej godziny
═══════════════════════════════════════════════════════════ */
(function () {
'use strict';
const $ = id => document.getElementById(id), box = $('pwView'); if (!box) return;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, pl = (x, d) => x.toLocaleString('pl-PL', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }), txt = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; }, H = 36e5, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const home = () => { try { if (typeof sunLat !== 'undefined' && sunLat != null) return { la: +sunLat, lo: +sunLon, me: true }; } catch (e) {} return { la: 52.23, lo: 21.01, me: false }; };
const LV = [[20, 'Dobra', '#4fd89a', 'Oddychaj śmiało. To dobry moment na spacer, bieganie i wietrzenie mieszkania.'], [40, 'Zadowalająca', '#b5dd62', 'Możesz normalnie spędzać czas na dworze. Tylko bardzo wrażliwe osoby mogą coś odczuć.'], [60, 'Umiarkowana', '#ffd256', 'Dzieci, starsi i osoby z astmą niech skrócą długi wysiłek na dworze.'], [80, 'Zła', '#ff9448', 'Odpuść bieganie i długie spacery. Przewietrz mieszkanie później, gdy będzie lepiej.'], [100, 'Bardzo zła', '#f25b56', 'Zostań w domu, jeśli możesz, i nie otwieraj okien. Na dworze pomaga maska FFP2.'], [1e9, 'Skrajnie zła', '#b76be6', 'Nie wychodź bez potrzeby i nie otwieraj okien. Przy duszności skontaktuj się z lekarzem.']];
const lv = a => LV.find(l => a <= l[0]) || LV[5];
// nazwa, pole, norma dobowa WHO [µg/m³], miejsca po przecinku, skąd się bierze
const PO = [['PM2,5', 'pm2_5', 15, 1, 'najdrobniejszy pył, głównie z pieców i spalin'], ['PM10', 'pm10', 45, 0, 'grubszy pył z pieców, dróg i budów'], ['NO₂', 'nitrogen_dioxide', 25, 0, 'dwutlenek azotu, głównie z samochodów'], ['O₃', 'ozone', 100, 0, 'ozon, powstaje w słońcu i upale'], ['SO₂', 'sulphur_dioxide', 40, 0, 'dwutlenek siarki, głównie z węgla'], ['CO', 'carbon_monoxide', 4000, 0, 'czad, z niepełnego spalania']];
const PY = [['olsza', 'alder_pollen'], ['brzoza', 'birch_pollen'], ['trawy', 'grass_pollen'], ['bylica', 'mugwort_pollen'], ['ambrozja', 'ragweed_pollen']];
const S = { h: null, at: 0, off: 0, live: true, err: 0, key: '' }; let timer = 0, busy = false, GL = null; const KEY = 'chronosfera_powietrze', EVERY = 15 * 6e4;

// ── Dane ─────────────────────────────────────────────────────
async function load() {
  if (busy) return; busy = true; clearTimeout(timer); timer = 0; const w = home(), key = w.la.toFixed(2) + ',' + w.lo.toFixed(2); state();
  try { const f = ['european_aqi'].concat(PO.map(p => p[1]), S.min ? [] : PY.map(p => p[1]).concat('uv_index')).join(','), r = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${w.la.toFixed(3)}&longitude=${w.lo.toFixed(3)}&hourly=${f}&past_days=1&forecast_days=4&timeformat=unixtime`); if (!r.ok) { if (r.status === 400) S.min = true; throw new Error('HTTP ' + r.status); }   // 400: pytaj bez pyłków i UV
    const j = await r.json(); if (!j.hourly || !j.hourly.time || !j.hourly.time.length) throw new Error('brak danych'); S.err = 0; take(j.hourly, Date.now(), key); try { localStorage.setItem(KEY, JSON.stringify({ k: key, at: S.at, h: j.hourly })); } catch (e) {} }
  catch (e) { S.err++; if (!S.h) { let c = null; try { c = JSON.parse(localStorage.getItem(KEY)); } catch (_) {} if (c && c.k === key && Date.now() - c.at < 12 * H) take(c.h, c.at, key); } }
  busy = false; state(); paint(); timer = setTimeout(() => { timer = 0; if (shown()) load(); }, S.err ? Math.min(3e5, 1e4 * Math.pow(2, S.err - 1)) : EVERY);
}
const shown = () => box.offsetParent !== null && !document.hidden;
function take(h, at, key) { S.h = h; S.at = at; S.key = key; S.t = h.time.map(x => x * 1e3); strip(); }
function val(f, t) { const a = S.h && S.h[f]; if (!a) return null; const x = (t - S.t[0]) / H, i = clamp(Math.floor(x), 0, a.length - 1), j = Math.min(a.length - 1, i + 1); if (a[i] == null) return a[j] == null ? null : a[j]; return a[j] == null ? a[i] : mix(a[i], a[j], clamp(x - i, 0, 1)); }
const when = () => Date.now() + S.off * H;

// ── Napisy ───────────────────────────────────────────────────
function state() { const s = Math.round((Date.now() - S.at) / 1e3), e = $('pwState'); e.className = 'sj-state' + (S.err ? ' err' : ''); const a = s < 60 ? 'przed chwilą' : s < 3600 ? Math.round(s / 60) + ' min temu' : Math.round(s / 3600) + ' godz. temu'; txt('pwStateT', !S.at ? (S.err ? 'Brak połączenia, próbuję dalej' : 'Pobieram dane') : (S.err ? 'Brak połączenia, dane pobrane ' : 'Zaktualizowano ') + a); }
const day = t => { const d = new Date(t), n = new Date(), k = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); return (k === 0 ? 'dziś' : k === 1 ? 'jutro' : k === -1 ? 'wczoraj' : d.toLocaleDateString('pl-PL', { weekday: 'long' })) + ', ' + d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); };
function paint() {
  const w = home(); txt('pwWhere', w.me ? 'Twoja okolica' : 'Warszawa, bo nie znam Twojego miejsca'); txt('pwWhen', S.live ? 'teraz' : day(when())); const a = S.h ? val('european_aqi', when()) : null;
  if (a == null) { txt('pwName', S.err && !S.at ? 'Brak danych' : '—'); txt('pwIdx', '—'); txt('pwTip', S.err ? 'Nie udało się pobrać pomiarów. Strona sama spróbuje ponownie.' : ''); if (GL) GL.set(null); return; }
  const l = lv(a), t = when(); $('pwWrap').style.setProperty('--ac', l[2]); txt('pwName', l[1]); txt('pwIdx', pl(Math.round(a))); txt('pwTip', l[3]);
  $('pwNums').innerHTML = PO.map(p => { const v = val(p[1], t); if (v == null) return ''; const k = v / p[2]; return `<div><b>${pl(v, v < 10 ? p[3] : 0)}<i>µg/m³</i></b><h4>${p[0]}</h4><div class="pw-b"><i style="width:${Math.min(100, k * 50).toFixed(1)}%;background:${k <= .5 ? '#4fd89a' : k <= 1 ? '#b5dd62' : k <= 2 ? '#ffd256' : k <= 4 ? '#ff9448' : '#f25b56'}"></i></div><p>${k < .01 ? 'mniej niż 1' : pl(Math.round(k * 100))}% normy WHO</p><small>${p[4]}</small></div>`; }).join('');
  // najlepsza i najgorsza godzina w ciągu doby
  const N = []; for (let i = 0; i < S.t.length; i++) if (S.t[i] > Date.now() && S.t[i] < Date.now() + 24 * H && S.h.european_aqi[i] != null) N.push([S.h.european_aqi[i], S.t[i]]);
  if (N.length > 3) { const q = N.map(x => x[0]); N.forEach((x, i) => { const w = q.slice(Math.max(0, i - 1), i + 2); x[0] = w.reduce((u, v) => u + v, 0) / w.length; }); const dn = N.filter(x => { const h = new Date(x[1]).getHours(); return h >= 6 && h < 23; }), b = (dn.length ? dn : N).reduce((x, y) => y[0] < x[0] ? y : x), c = N.reduce((x, y) => y[0] > x[0] ? y : x); txt('pwBest', c[0] - b[0] < 4 ? 'Przez najbliższą dobę powietrze prawie się nie zmieni.' : 'Najlepiej wietrzyć: ' + day(b[1]) + '. Najgorzej będzie: ' + day(c[1]) + '.'); } else txt('pwBest', '');
  const P = PY.map(p => [p[0], val(p[1], t)]).filter(p => p[1] != null && p[1] >= 1).sort((x, y) => y[1] - x[1]), known = PY.some(p => val(p[1], t) != null); $('pwPy').hidden = !known; txt('pwPyT', P.length ? 'Pyli: ' + P.map(p => p[0] + ' (' + pl(Math.round(p[1])) + ')').join(', ') + '. Liczba ziaren w metrze sześciennym powietrza.' : 'Żadna z pięciu najczęstszych roślin uczulających teraz nie pyli.');
  const uv = val('uv_index', t); $('pwUv').hidden = uv == null; if (uv != null) txt('pwUvT', uv < .5 ? 'Słońce teraz nie opala, indeks UV wynosi 0.' : 'Indeks UV ' + pl(Math.round(uv)) + '. ' + (uv < 3 ? 'Krem nie jest potrzebny.' : uv < 6 ? 'Przyda się krem z filtrem i czapka.' : uv < 8 ? 'Posmaruj się kremem i szukaj cienia w południe.' : 'W południe lepiej nie wychodź na słońce.'));
  if (GL) GL.set({ pm: val('pm2_5', t) || 0, p10: val('pm10', t) || 0, t, la: w.la, lo: w.lo, c: l[2] });
}
// pasek kolorów pod suwakiem: od wczoraj do za 3 dni
const A0 = -24, A1 = 72;
function strip() { const now = Date.now(), c = []; for (let i = 0; i <= 96; i++) { const a = val('european_aqi', now + (A0 + i) * H); c.push((a == null ? 'rgba(255,255,255,.12)' : lv(a)[2]) + ' ' + `calc(23px + (100% - 46px)*${(i / 96).toFixed(4)})`); } $('pwWrap').style.setProperty('--str', 'linear-gradient(90deg,' + c.join(',') + ')'); ticks(); }
function ticks() { const n = new Date(), m = []; for (let k = -1; k <= 3; k++) { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + k, 12), f = ((d - n) / H - A0) / (A1 - A0); if (f > .03 && f < .97) m.push(`<span style="--f:${f.toFixed(3)}">${k === 0 ? 'dziś' : k === 1 ? 'jutro' : k === -1 ? 'wczoraj' : d.toLocaleDateString('pl-PL', { weekday: 'short' })}</span>`); } $('pwScale').innerHTML = m.join(''); }
const SL = ChronosGlass.slider($('pwSl'), { min: A0, max: A1, step: .5, value: 0, label: 'Godzina', text: () => S.live ? 'teraz' : day(when()), onInput: v => { S.off = v; live(Math.abs(v) < .5); paint(); } });
function live(x) { S.live = x; if (x) S.off = 0; $('pwLive').classList.toggle('on', x); $('pwLive').setAttribute('aria-pressed', x); } $('pwLive').onclick = () => { live(true); SL.set(0); paint(); };
ticks(); paint(); state();
setInterval(() => { if (!shown()) return; state(); const w = home(), k = w.la.toFixed(2) + ',' + w.lo.toFixed(2); if (S.key && k !== S.key && !busy) { S.h = null; S.at = 0; load(); return; } if (!busy && !timer) load(); }, 1000); setInterval(() => { if (shown()) { paint(); ticks(); } }, 6e4);
document.addEventListener('visibilitychange', () => { if (shown() && S.at && Date.now() - S.at > EVERY) load(); });
let started = false; const begin = () => { if (started) return; started = true; if (!busy && !timer) load(); try { GL = city(); paint(); } catch (e) { console.warn('[CHRONOSFERA powietrze]', e); } };
if ('IntersectionObserver' in window) new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting) begin(); }, { rootMargin: '800px' }).observe(box); else begin();
window.__powietrze = { S, load, take, paint, val, lv };

// ═════════════════════════════════════════════════════════════
//  MIASTO
// ═════════════════════════════════════════════════════════════
function city() {
  const cv = $('pwCanvas'), g = cv.getContext('webgl2', { antialias: false, alpha: false }); if (!g) { box.classList.add('nogl'); return null; }
  const FS = `#version 300 es
  precision highp float;uniform vec2 R;uniform float T,pm,p10,al,px;uniform vec3 zen,hor,sun,sd;out vec4 o;
  float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){return n2(p)*.5+n2(p*2.1+3.)*.27+n2(p*4.3+9.)*.15+n2(p*8.7+1.)*.08;}
  float nt;
  vec3 sky(vec2 p){float y=clamp(p.y,0.,1.);vec3 c=mix(hor,zen,pow(y,.55));vec2 s=p-sd.xy;float d=length(s);c+=sun*(exp(-d*d*9.)*.34+exp(-d*2.2)*.22)*sd.z;float dk=exp(-max(d-.045,0.)*90.)*smoothstep(-2.,1.,al)*exp(-pm*.030);c+=sun*dk*1.2;
   vec2 q=vec2(p.x*1.1+T*.006,p.y*2.6);float k=smoothstep(.50,.78,fb(q*1.7));vec3 cc=mix(hor*1.06,zen*.8+.12*hor,.25);c=mix(c,mix(cc,sun*.55+hor*.5,.35*sd.z),k*.55*smoothstep(.05,.35,y));
   if(nt>0.){vec2 g=floor(p*260.);float st=step(.9965,h2(g));c+=nt*st*vec3(.8,.9,1.)*(.25+.75*h2(g+5.))*exp(-pm*.06)*smoothstep(.2,.5,y)*(1.-k);}return c;}
  // dom w rzędzie: x w „domach”, zwraca wysokość dachu; id i położenie w id, f
  float house(float x,float s,out float id,out float f,out float w){id=floor(x);f=fract(x);float h=h1(id+s);w=h;float ro=h1(id*1.7+s+3.);float top=.42+.58*h;float gable=ro>.45?(1.-abs(f-.5)*2.)*(.16+.14*ro):0.;return top+gable*step(.03,f)*step(f,.97);}
  void main(){vec2 uv=gl_FragCoord.xy/R,p=vec2((gl_FragCoord.x-.5*R.x)/R.y,uv.y);nt=smoothstep(-4.,-11.,al);float day=smoothstep(-5.,12.,al);
   vec3 c=sky(p);float ex=.06+.030*pm;vec3 air=mix(hor,mix(vec3(.36,.31,.25),vec3(.62,.55,.44),day)*(.25+.9*day),clamp(pm/90.,0.,.62));air+=sun*exp(-length(p-sd.xy)*2.6)*.16*sd.z;air+=nt*vec3(.16,.10,.045)*min(1.4,.5+pm*.02);
   c=mix(c,air,(1.-exp(-ex*9.*exp(-uv.y*3.1)))*.96);
   float D[6]=float[6](7.,4.2,2.5,1.45,.8,.38),Sx[6]=float[6](15.,11.5,8.6,6.2,4.4,2.9),Hh[6]=float[6](.085,.115,.15,.20,.265,.36),Y0[6]=float[6](.315,.29,.262,.228,.18,.09);
   for(int i=0;i<6;i++){float s=float(i)*37.+2.,x=p.x*Sx[i]+s*3.1+T*.0,id,f,w;float hh=Hh[i]*house(x,s,id,f,w),y=p.y-Y0[i];float aa=1.2/R.y;vec3 base=mix(vec3(.19,.17,.18),vec3(.30,.245,.21),h1(id+s+9.))*(.75+.5*h1(id*3.+s));bool roof=y>Hh[i]*(.42+.58*w);if(roof)base=mix(vec3(.30,.13,.09),vec3(.17,.16,.18),step(.55,h1(id*5.+s)));
    float chx=.25+.5*h1(id*2.3+s),ch=step(abs(f-chx),.035)*step(.35,h1(id*4.1+s))*step(y,hh+.0+Hh[i]*.10);
    // wieża kościoła i komin elektrociepłowni
    float tw=0.;if(i==2){float q=abs(p.x+.52*min(1.,R.x/R.y*.55))*14.;float t=.235*(1.-smoothstep(.34,.36,q))+ .10*max(0.,1.-q*2.4);tw=t>.0?max(0.,t):0.;if(q<.36||tw>.15){hh=max(hh,tw);base=vec3(.28,.20,.17);if(y>.235)base=vec3(.13,.22,.19);}}
    if(i==1){float X=p.x-.60*min(1.,R.x/R.y*.55);float q=abs(X);float t=q<.0105-.003*clamp(y/.30,0.,1.)?.30:0.;if(t>0.){hh=max(hh,t);base=mix(vec3(.62,.60,.58),vec3(.62,.16,.12),step(.5,fract(y*22.))*step(.20,y));}
      float sx=X-max(y-.30,0.)*.9-.02*sin(y*30.-T*.5)*smoothstep(.3,.5,y),sw=.008+max(y-.30,0.)*.28;float sm=exp(-sx*sx/(sw*sw))*step(.298,y)*fb(vec2(X*9.-T*.10,y*13.-T*.22))*1.9*exp(-(y-.30)*3.6);c=mix(c,mix(air*1.1,vec3(.85)*(.18+.9*day),.45),clamp(sm,0.,.85));}
    // dym z pieców: tym więcej, im gorsze powietrze
    if(i>=2&&i<5){float rt=Hh[i]*(.42+.58*w),top=rt+Hh[i]*.14,X=f-chx-max(y-top,0.)*Sx[i]*.45-.05*sin(y*55.-T*.9+id);float sw=.03+max(y-top,0.)*Sx[i]*.34;float sm=exp(-X*X/(sw*sw))*step(top,y)*step(.35,h1(id*4.1+s))*smoothstep(.0,.12,f)*smoothstep(1.,.72,f)*exp(-(y-top)*13.)*fb(vec2(X*5.,y*26.-T*.7+id))*2.*smoothstep(6.,45.,pm);c=mix(c,mix(air,vec3(.62)*(.16+.9*day),.5),clamp(sm,0.,.72));}
    float m=max(smoothstep(hh+aa,hh-aa,y),ch);
    if(m>0.){float L=.30+.70*day;vec3 b=base*(hor*.55+zen*.5+sun*.50*sd.z*(.55+.45*step(f,.5)))*1.05;b*=mix(.72,1.,clamp(y/Hh[i],0.,1.));
     if(!roof&&ch<.5&&tw<.01){vec2 wn=vec2(f*(4.+floor(h1(id+s+1.)*3.)),y/Hh[i]*(7.+float(i)));vec2 wi=floor(wn),wf=fract(wn);float win=step(.26,wf.x)*step(wf.x,.74)*step(.22,wf.y)*step(wf.y,.78)*step(.08,f)*step(f,.92)*smoothstep(.0,.02,y);float on=step(.55,h2(wi+id*7.+s));float e=smoothstep(3.,-5.,al);b=mix(b,b*.55+zen*.14,win*.8);b+=win*on*e*mix(vec3(1.,.62,.26),vec3(1.,.82,.55),h2(wi+id))*(.95-.07*float(5-i));}
     float fo=1.-exp(-ex*D[i]*1.25);c=mix(c,mix(b,air,fo),m);}
   }
   // ziemia, drzewa na pierwszym planie
   {float g=.085+.014*sin(p.x*5.)+.006*n2(vec2(p.x*60.,2.));float tr=0.;for(int k=0;k<3;k++){float fk=float(k),X=p.x*(4.3+fk*1.1)+fk*7.3,id=floor(X),f=fract(X)-.5;float r=.055+.075*h1(id+fk*9.);vec2 q=vec2(f/(4.3+fk*1.1),p.y-.085-r*.95);float a=atan(q.y,q.x);float R0=r*(.78+.22*n2(vec2(a*3.+id*5.,id))+.14*n2(q*95.+id));tr=max(tr,step(.56,h1(id*3.3+fk))*max(smoothstep(R0,R0-.008,length(q*vec2(1.25,1.))),step(abs(q.x),.0045)*step(q.y,0.)));}
    float m=max(smoothstep(g+.002,g-.002,p.y),tr);vec3 b=mix(vec3(.045,.075,.045),vec3(.09,.13,.07),n2(p*90.))*(hor*.6+zen*.55+sun*.35*sd.z);c=mix(c,mix(b,air,1.-exp(-ex*.22)),m);}
   // warstwy mgły przesuwające się nad miastem i drobinki pyłu
   float fg=fb(vec2(p.x*2.2-T*.016,p.y*5.5+T*.004));c=mix(c,air*1.03,clamp((fg-.34)*1.7,0.,1.)*(1.-exp(-pm*.017))*smoothstep(.75,.12,uv.y)*.8);
   float du=0.;for(int k=0;k<4;k++){float s=11.+float(k)*8.;vec2 q=p*s+vec2(T*(.10+.05*float(k)),T*.045*(1.+float(k)*.4)+sin(T*.2+float(k))*.25);vec2 i2=floor(q),f2=fract(q)-.5;float h=h2(i2+float(k)*31.);vec2 of=(vec2(h2(i2+3.),h2(i2+7.))-.5)*.66;float r=length(f2-of),sz=(.018+.034*h2(i2+11.))*(1.-.12*float(k));du+=step(h,clamp((p10-12.)/150.,0.,.62))*smoothstep(sz,sz*.25,r)*(.30+.5*h2(i2+5.));}
   c+=du*(mix(vec3(.9,.8,.62),vec3(1.),.35)*(hor*.55+sun*.28*sd.z)+.018)*.50;c=mix(c,c*c*(3.-2.*c),.18);c+=(h2(gl_FragCoord.xy+fract(T))-.5)/255.;o=vec4(pow(clamp(c,0.,1.),vec3(.96)),1.);}`;
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; }, P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}')); g.attachShader(P, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(P)); g.useProgram(P);
  const U = {}, u = (n, ...v) => g['uniform' + v.length + 'f'](U[n] || (U[n] = g.getUniformLocation(P, n)), ...v), hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  // wysokość Słońca → kolor nieba, horyzontu i światła
  const KEYS = [[-16, '#050916', '#101a33', '#000000'], [-8, '#0a1533', '#2a3760', '#1a1420'], [-3, '#253d70', '#c07a62', '#7a3a1e'], [2, '#4a6ea6', '#f0b07a', '#ff9a50'], [9, '#4f86c6', '#e2dccb', '#ffcf96'], [25, '#3f83cf', '#c4dcec', '#fff0d2'], [55, '#3579cc', '#b9d8ee', '#fff8e8']].map(k => [k[0], hex(k[1]), hex(k[2]), hex(k[3])]);
  const now = { pm: 0, p10: 0, al: 10, az: 180 }, to = { pm: 8, p10: 14, al: 10, az: 180 }; let have = false, raf = 0, last = 0, vis = false, q = 1, slow = 0, tt = 20, wait = 0;
  const C3 = window.__chronos3D;
  function size() { const d = Math.min(devicePixelRatio || 1, 1.75) * q, W = Math.round(cv.clientWidth * d), Hh = Math.round(cv.clientHeight * d); if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; g.viewport(0, 0, W, Hh); } }
  function frame(ts) {
    raf = 0; if (!vis || document.hidden) { last = 0; return; } raf = requestAnimationFrame(frame); const mov = Math.abs(now.pm - to.pm) + Math.abs(now.al - to.al) > .3; if (last && ts - last < (mov ? 15 : 31)) return; const dt = last ? Math.min(.1, (ts - last) / 1e3) : .016; if (last && mov) { slow = ts - last > 34 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24 && q > .5) { q *= .8; slow = 0; } } last = ts; if (CALM && !mov && wait++ > 3) { cancelAnimationFrame(raf); raf = 0; return; }
    const k = CALM || !have ? 1 : 1 - Math.exp(-dt * 4); for (const n in now) now[n] += (to[n] - now[n]) * k; tt += CALM ? 0 : dt; size(); draw();
  }
  function draw() { let i = 0; const a = now.al; while (i < KEYS.length - 2 && a > KEYS[i + 1][0]) i++; const A = KEYS[i], B = KEYS[i + 1], t = clamp((a - A[0]) / (B[0] - A[0]), 0, 1), m = n => A[n].map((x, j) => mix(x, B[n][j], t)); u('R', cv.width, cv.height); u('T', tt); u('pm', now.pm); u('p10', now.p10); u('al', a); u('zen', ...m(1)); u('hor', ...m(2)); u('sun', ...m(3)); const as = Math.max(1, cv.width / cv.height); u('sd', clamp((now.az - 200) / 130, -1, 1) * as * .48, .30 + clamp(a / 60, -.12, .62), clamp((a + 7) / 9, 0, 1)); g.drawArrays(g.TRIANGLES, 0, 3); }
  const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }; new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; if (vis) kick(); }).observe(cv); new ResizeObserver(() => { if (vis) kick(); }).observe(cv); document.addEventListener('visibilitychange', () => { if (vis) kick(); }); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); vis = false; }); cv.addEventListener('webglcontextrestored', () => { box.classList.add('nogl'); });
  return { set(d) { if (d) { to.pm = clamp(d.pm, 0, 160); to.p10 = clamp(d.p10, 0, 220); if (C3) { const s = C3.sunAltAz(d.t, d.la, d.lo); to.al = s.alt; to.az = s.az; } } else if (C3) { const w = home(), s = C3.sunAltAz(Date.now(), w.la, w.lo); to.al = s.alt; to.az = s.az; } if (!have) { Object.assign(now, to); have = true; } wait = 0; if (vis) kick(); }, now, to };
}
})();
