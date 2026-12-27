/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — PODRÓŻ: od środka Ziemi po krańce Wszechświata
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
  ['wnetrze', 1.7, 'Jądro wewnętrzne'], ['wnetrze', 1.6, 'Jądro zewnętrzne'], ['wnetrze', 1.9, 'Płaszcz'], ['skorupa', 3.7, 'Skorupa'],
  ['miasto', 3.3, 'Miasto'], ['ziemia', 2.6, 'Orbita'], ['ziemia', 2.2, 'Księżyc'], ['slonce', 2.3, 'Słońce'], ['mars', 1.8, 'Mars'], ['jowisz', 1.9, 'Jowisz'], ['saturn', 2.3, 'Saturn'], ['neptun', 1.9, 'Neptun'],
  ['uklad', 2.4, 'Voyager 1'], ['gwiazdy', 2.6, 'Gwiazdy'], ['mglawica', 2.3, 'Mgławica Oriona'], ['czarna', 2.5, 'Czarna dziura'], ['galaktyka', 2.3, 'Droga Mleczna'], ['galaktyka', 1.9, 'Andromeda'], ['siec', 2.4, 'Kosmiczna sieć'], ['siec', 2.0, 'Wszechświat']
];
let acc = 0; const CHAP = CH.map(c => { const o = { sc: c[0], a: acc, b: acc + c[1], name: c[2] }; acc += c[1]; return o; }), TOTAL = acc;
const SCN = []; CHAP.forEach(c => { const l = SCN[SCN.length - 1]; if (l && l.id === c.sc) l.b = c.b; else SCN.push({ id: c.sc, a: c.a, b: c.b }); });
const at = (i, t) => mix(CHAP[i].a, CHAP[i].b, t);               // miejsce w rozdziale i → pozycja na osi

// ── Licznik: [pozycja, km]; ujemne = pod ziemią ───────────────
const KM = [
  [0, -6200], [at(0, 1), -5150], [at(1, 1), -2890], [at(2, .5), -1250], [at(2, .97), -60], [at(3, .04), -35], [at(3, .285), -12.262], [at(3, .40), -3.9], [at(3, .55), -2.21], [at(3, .82), -0.02], [at(3, .985), 0],
  [at(4, .30), 0.002], [at(4, .66), 0.31], [at(4, .94), 12], [at(5, .06), 400], [at(5, .5), 430], [at(5, .85), 12000], [at(6, .1), 60000], [at(6, .55), 384400], [at(6, .95), 1500000], [at(7, .1), 1.40e8], [at(7, .92), 1.49e8],
  [at(8, .08), 224000000], [at(8, .9), 226000000], [at(9, .1), 715000000], [at(9, .92), 718000000], [at(10, .08), 1425000000], [at(10, .94), 1433000000], [at(11, .1), 4.35e9], [at(11, .92), 4.36e9],
  [at(12, .1), 6e9], [at(12, .50), 25.9e9], [at(12, .84), 27e9], [at(12, .99), 0.4 * LY], [at(13, .14), 4.24 * LY], [at(13, .5), 60 * LY], [at(13, .95), 900 * LY], [at(14, .12), 1330 * LY], [at(14, .9), 1345 * LY], [at(15, .1), 26600 * LY], [at(15, .92), 26700 * LY],
  [at(16, .3), 38000 * LY], [at(16, .85), 130000 * LY], [at(17, .55), 2.5e6 * LY], [at(17, 1), 8e6 * LY], [at(18, .4), 2.6e8 * LY], [at(18, 1), 1.1e10 * LY], [at(19, .55), 4.65e10 * LY], [TOTAL, 4.65e10 * LY]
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
  [4, .36, .62, 'l', 'Miasto', '', 'Najwyższy budynek Unii Europejskiej, Varso Tower w Warszawie, ma 310 m. To dopiero początek drogi w górę.'],
  [4, .70, .93, 'r', 'Atmosfera', '', 'Samoloty latają na ok. 11 km. Umowna granica kosmosu to 100 km, czyli godzina jazdy samochodem.'],
  [5, .16, .46, 'l', 'Orbita', '', 'Stacja kosmiczna krąży ok. 400 km nad nami i okrąża Ziemię w półtorej godziny. Pod spodem świeci nocna Europa.'],
  [5, .62, .95, 'r', 'Dom', 'Każdy człowiek, o którym słyszałeś, żył właśnie tutaj.'],
  [6, .22, .80, 'l', 'Księżyc', '', 'Dalej ludzie jeszcze nie dotarli. W kwietniu 2026 załoga Artemis II oddaliła się od Ziemi na rekordowe 406 771 km.'],
  [7, .14, .48, 'l', 'Słońce', '', 'Zawiera 99,8% masy całego Układu Słonecznego. W środku ma ok. 15 mln stopni, na powierzchni ok. 5500.'],
  [7, .56, .90, 'r', 'Łuki plazmy', '', 'Pole magnetyczne unosi rozgrzany gaz w pętle tak wielkie, że Ziemia przeleciałaby przez nie bez dotykania brzegów.'],
  [8, .16, .84, 'r', 'Mars', '', 'Zimna pustynia z rdzawego pyłu. Łaziki czekają tu na polecenia z Ziemi od 3 do 22 minut, bo tyle leci do nich sygnał.'],
  [9, .16, .84, 'l', 'Jowisz', '', 'Zmieściłoby się w nim ponad 1300 Ziem. Wielka Czerwona Plama to burza szersza niż cała nasza planeta.'],
  [10, .12, .44, 'r', 'Saturn', 'Za chwilę przelecisz przez jego pierścienie.'],
  [10, .56, .92, 'l', 'Miliardy brył lodu', '', 'Pierścienie to kawałki lodu: od ziarenek po bryły wielkie jak dom. Są szerokie na setki tysięcy km, a grube zwykle na kilkadziesiąt metrów.'],
  [11, .16, .84, 'r', 'Neptun', '', 'Najdalsza planeta. Rok trwa tu 165 ziemskich lat, a wiatr przekracza 2000 km/h, najwięcej w całym Układzie Słonecznym.'],
  [12, .10, .42, 'l', 'Blada błękitna kropka', 'Tak widać stąd Ziemię.'],
  [12, .50, .88, 'r', 'Voyager 1', '', 'Najdalszy przedmiot zbudowany przez człowieka. 18 listopada 2026 minął jeden dzień świetlny od Ziemi: 25,9 mld km.'],
  [13, .08, .38, 'l', 'Najbliższa gwiazda', '', 'Proxima Centauri jest 4,2 roku świetlnego stąd. Voyager 1 leciałby tam ok. 75 tysięcy lat.'],
  [13, .52, .92, 'r', 'Gwiazdozbiory znikają', '', 'To prawdziwe położenia 15 tysięcy gwiazd. Orion rozpada się, bo jego gwiazdy leżą w zupełnie różnych odległościach.'],
  [14, .14, .50, 'l', 'Mgławica Oriona', '', 'Tu rodzą się gwiazdy. Widać ją z Ziemi gołym okiem jako mglistą plamkę pod pasem Oriona.'],
  [14, .58, .90, 'r', 'Kolory mgławicy', '', 'Czerwienią świeci wodór, a zielonym błękitem tlen. Pobudza je światło młodych, bardzo gorących gwiazd.'],
  [15, .12, .46, 'l', 'Sagittarius A*', '', 'Czarna dziura w środku Drogi Mlecznej. Waży ponad 4 mln Słońc, a zmieściłaby się wewnątrz orbity Merkurego.'],
  [15, .56, .90, 'r', 'Zakrzywione światło', '', 'Grawitacja ugina tu promienie. Dlatego widzisz tył dysku nad czarną dziurą i pod nią, choć powinna go zasłaniać.'],
  [16, .30, .92, 'l', 'Droga Mleczna', '', 'Ma od 100 do 400 miliardów gwiazd. Słońce okrąża jej środek raz na ok. 230 milionów lat.'],
  [17, .34, .90, 'r', 'Andromeda', '', 'Światło, które dziś od niej widzimy, wyruszyło 2,5 miliona lat temu, zanim na Ziemi pojawił się nasz gatunek.'],
  [18, .10, .42, 'l', 'Galaktyka za galaktyką', 'Każda z tych plamek to miliardy gwiazd.'],
  [18, .50, .95, 'r', 'Kosmiczna sieć', '', 'Galaktyki układają się w nici, a między nimi ciągną się pustki szerokie na setki milionów lat świetlnych.'],
  [19, .16, .58, 'l', 'Obserwowalny Wszechświat', '', 'Ma ok. 93 miliardy lat świetlnych średnicy. Dalej nie widzimy, bo światło stamtąd jeszcze do nas nie dotarło.'],
  [19, .72, 9, 'c big end', 'A wszystko zaczęło się w środku tej jednej kropki', '']
];

// ── Punkty z ciekawostkami: podpis w scenie → tekst po kliknięciu ─
const INFO = {
  'Najgłębszy odwiert świata': 'Wiercenie na Półwyspie Kolskim zaczęło się w 1970 roku. Przerwano je, bo na dole było 180°C i skała zamykała otwór jak plastelina.',
  'Najgłębsza kopalnia': 'Wydobywa się tu złoto. Skały na dole mają ok. 60°C, więc pod ziemię pompuje się lodową papkę, żeby dało się pracować.',
  'Najgłębsza poznana jaskinia': 'Leży w Abchazji, w górach Kaukazu. Zejście na dno i powrót zajmują grotołazom wiele dni.',
  'Amonity': 'Morskie zwierzęta spokrewnione z kałamarnicami. Pływały w oceanach ponad 300 mln lat, a wymarły 66 mln lat temu.',
  'Metro': 'Najstarsze metro świata działa w Londynie od 1863 roku. Pierwsze pociągi ciągnęły tam parowozy.',
  'Najwyższa wieża': 'Najwyższy budynek świata, Burdż Chalifa w Dubaju, ma 828 m. To i tak ponad dziesięć razy mniej niż wysokość lotu samolotu.',
  'Międzynarodowa Stacja Kosmiczna': 'Jest wielka jak boisko piłkarskie i pędzi 7,7 km na sekundę. Załoga widzi 16 wschodów Słońca na dobę.',
  'Plama słoneczna': 'Miejsce chłodniejsze od otoczenia o ok. 2000 stopni, dlatego wydaje się ciemne. Duże plamy są większe od Ziemi.',
  'Ziemia w tej skali': 'W poprzek tarczy Słońca zmieściłoby się 109 takich planet jak nasza, a w środku Słońca ponad milion.',
  'Fobos': 'Krąży tak nisko, że okrąża Marsa trzy razy na dobę. Za ok. 50 mln lat rozpadnie się albo spadnie na planetę.',
  'Io': 'Ma setki czynnych wulkanów. Rozgrzewa ją grawitacja Jowisza, która na zmianę ściska i rozciąga jej wnętrze.',
  'Europa': 'Pod lodem ma prawdopodobnie dwa razy więcej wody niż wszystkie ziemskie oceany. Leci tam sonda Europa Clipper.',
  'Tryton': 'Krąży w przeciwną stronę, niż obraca się Neptun. Ma ok. -235°C, a z powierzchni biją gejzery azotu.',
  'Proxima Centauri': 'Mały czerwony karzeł. Krąży przy nim planeta Proxima b, tylko trochę cięższa od Ziemi, w strefie, gdzie woda mogłaby być płynna.',
  'Syriusz': 'Świeci ok. 25 razy mocniej niż Słońce. Obok niego krąży biały karzeł, czyli wypalona gwiazda wielkości Ziemi.',
  'Betelgeza': 'Czerwony nadolbrzym pod koniec życia. Na miejscu Słońca pochłonąłby Marsa. Kiedyś wybuchnie jako supernowa.',
  'Rigel': 'Błękitny nadolbrzym. Świeci ok. 100 tysięcy razy mocniej niż Słońce.',
  'Trapez': 'Kilka młodych gwiazd w samym środku. To głównie ich światło sprawia, że cała mgławica świeci.',
  'Horyzont zdarzeń': 'Granica bez powrotu. Zza niej nie wydostanie się nic, nawet światło.',
  'Dysk gazu': 'Gaz spada po spirali, ociera się i rozgrzewa. Jaśniejsza jest ta strona, która pędzi w twoją stronę.',
  'Tu jesteś': 'Układ Słoneczny leży w ramieniu Oriona i pędzi wokół środka Galaktyki ok. 230 km na sekundę.',
  'Środek Galaktyki': 'Gwiazdy przy czarnej dziurze pędzą nawet kilka tysięcy km na sekundę. To po ich ruchu poznano, jak dużo waży.',
  'Andromeda': 'Ma ok. biliona gwiazd. Zbliża się do nas ok. 110 km na sekundę i za kilka miliardów lat może zderzyć się z Drogą Mleczną.'
};
// zachęta do kliknięcia, dźwięk reakcji
const TAP = {
  wnetrze: ['Kliknij wnętrze Ziemi, a ruszy fala sejsmiczna', 'wybuch', .5, .6], skorupa: ['Oświetlaj skały, przesuwając wskaźnik', 'metal', .35, .8], miasto: ['Kliknij miasto, a rozświetlą się okna', 'fala', .4, 1.2], ziemia: ['Kliknij Ziemię albo Księżyc, a uderzy meteor', 'swist', .5, .8],
  slonce: ['Kliknij Słońce, a wybuchnie rozbłysk', 'wybuch', .7, .8], mars: ['Kliknij Marsa, a wzbije się burza pyłowa', 'swist', .5, .6], jowisz: ['Kliknij Jowisza, a uderzy piorun', 'grzmot', .8, .8], saturn: ['Kliknij pierścienie, a poruszysz je falą', 'szklo', .5, .5], neptun: ['Kliknij Neptuna, a uderzy piorun', 'grzmot', .7, .65],
  uklad: ['Kliknij, a Voyager wyśle sygnał', 'fala', .35, 1.6], gwiazdy: ['Kliknij gwiazdę, a poznasz jej nazwę', 'szklo', .35, 1], mglawica: ['Kliknij mgławicę, a zapali się nowa gwiazda', 'szklo', .45, .7], czarna: ['Kliknij, a czarna dziura połknie gwiazdę', 'wybuch', .7, .5], galaktyka: ['Kliknij galaktykę, a wybuchnie supernowa', 'wybuch', .5, 1.2], siec: ['Kliknij, a przez sieć przejdzie fala', 'fala', .4, .5]
};

const SHIFT = { wnetrze: .10, ziemia: .13, slonce: .12, neptun: .13, czarna: .10, mars: .10, jowisz: .13, saturn: .12, gwiazdy: .13, galaktyka: .15, siec: .14 };

// ── Shadery końcowe ──────────────────────────────────────────
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DOWN = 'uniform sampler2D s;uniform vec2 p;uniform vec2 sc;uniform float th;varying vec2 v;vec3 g(vec2 o){return texture2D(s,clamp(v*sc+p*o,p*.5,sc-p*.5)).rgb;}void main(){vec3 a=g(vec2(0.))*4.;a+=g(vec2(-1.,-1.));a+=g(vec2(1.,-1.));a+=g(vec2(-1.,1.));a+=g(vec2(1.,1.));a/=8.;if(th>0.){a=min(a,vec3(30.));float l=max(a.r,max(a.g,a.b));a*=smoothstep(th*.5,th*1.6,l);}gl_FragColor=vec4(a,1.);}';
const UP = 'uniform sampler2D s;uniform sampler2D b;uniform vec2 p;uniform float k;varying vec2 v;void main(){vec3 a=texture2D(s,v+p*vec2(-1.,0.)).rgb*2.+texture2D(s,v+p*vec2(1.,0.)).rgb*2.+texture2D(s,v+p*vec2(0.,-1.)).rgb*2.+texture2D(s,v+p*vec2(0.,1.)).rgb*2.+texture2D(s,v+p*vec2(-1.,-1.)).rgb+texture2D(s,v+p*vec2(1.,-1.)).rgb+texture2D(s,v+p*vec2(-1.,1.)).rgb+texture2D(s,v+p*vec2(1.,1.)).rgb;gl_FragColor=vec4(texture2D(b,v).rgb+a/12.*k,1.);}';
const FIN = `uniform sampler2D A;uniform sampler2D B;uniform sampler2D bl;uniform float m;uniform float ea;uniform float eb;uniform float bk;uniform float w;uniform float t;uniform float vg;uniform float za;uniform float zb;uniform float ca;uniform vec2 sa;uniform vec2 sb;uniform vec2 hp;varying vec2 v;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 smp(sampler2D s,vec2 u,float z,vec2 k){vec2 c=(u-.5)*z+.5;return texture2D(s,clamp(c*k,hp,k-hp)).rgb;}
vec3 warp(sampler2D s,float z,vec2 k){if(w<.002){if(ca<=0.)return smp(s,v,z,k);vec2 c=v-.5;float o=ca*dot(c,c);vec3 m=smp(s,v,z,k);return vec3(smp(s,v,z*(1.+o),k).r,m.g,smp(s,v,z*(1.-o),k).b);}vec3 a=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);for(int i=0;i<7;i++){a+=smp(s,v,z*(1.-w*(float(i)+j)/7.),k);}return a/7.;}
void main(){vec2 c=v-.5;vec3 a=vec3(0.);
 if(m<.999)a+=warp(A,za,sa)*ea*(1.-m);if(m>.001)a+=warp(B,zb,sb)*eb*m;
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
    this.mD = M(DOWN, { s: { value: null }, p: V2(), sc: { value: new T.Vector2(1, 1) }, th: { value: 0 } }); this.mU = M(UP, { s: { value: null }, b: { value: null }, p: V2(), k: { value: 1 } });
    const n = v => ({ value: v }); this.mF = M(FIN, { A: n(null), B: n(null), bl: n(null), m: n(0), ea: n(1), eb: n(1), bk: n(1), w: n(0), t: n(0), vg: n(.6), za: n(1), zb: n(1), ca: n(this.lo ? 0 : .0035), sa: { value: new T.Vector2(1, 1) }, sb: { value: new T.Vector2(1, 1) }, hp: V2() });
    this.look = { x: 0, y: 0 }; this.ptr = { x: 0, y: 0 }; this.drag = { x: 0, y: 0, on: false }; this.beat = 0; this.done = {};
    this.base = (document.querySelector('script[src*="js/podroz.js"]').src || '').replace(/js\/podroz\.js.*$/, '') + 'img/podroz/';
    this.wait = this.all = 0; this.pend = {}; this.warm = {}; R.debug.checkShaderErrors = false;      // bez tej kontroli karta składa programy równolegle
    // ile plików czeka: łącznie i osobno dla każdej sceny
    this.track = p => { const id = this.making; this.wait++; this.all++; if (id) this.pend[id] = (this.pend[id] || 0) + 1; const end = () => setTimeout(() => { this.wait--; if (id) this.pend[id]--; }); p.then(end, end); return p; };
    this.G = { T, R, rs: 1, base: this.base, lo: this.lo, hi: this.hi, tex: (f, cb, o) => this.tex(f, cb, o), bin: f => this.track(fetch(this.base + f).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); })), at, clamp, mix, smooth, REDUCED, ly: u => kmAt(u) / LY, au: u => kmAt(u) / AU };
    this.cache = {}; this.resize(); this.ro = new ResizeObserver(() => { this.resize(); this.paint(); }); this.ro.observe(box);
    $('pdCanvas').addEventListener('webglcontextlost', e => { e.preventDefault(); if (!this.dead) this.fail(); });
  }
  tex(f, cb, o) {
    if (this.lo) f = f === 'skala.webp' ? 'skala-1k.webp' : f.replace(/^(chmury|ksiezyc|mars|jowisz|saturn|niebo)-4k/, '$1-2k');      // telefon: mniejsze tekstury
    o = o || {}; const T = this.T, got = t => { if (!t || this.dead) return; cb && cb(t); this.dirty = true; };
    if (this.cache[f]) { this.track(this.cache[f].then(got)); return this.cache[f]; }
    this.cache[f] = new Promise(res => new T.TextureLoader().load(this.base + f, t => {
      if (!o.linear) t.colorSpace = T.SRGBColorSpace; t.anisotropy = this.lo ? 4 : 8; if (o.rep) t.wrapS = t.wrapT = T.RepeatWrapping; if (o.repX) t.wrapS = T.RepeatWrapping;
      res(t);
    }, undefined, () => { console.warn('[PODRÓŻ] brak', f); res(null); })); this.track(this.cache[f].then(got)); return this.cache[f];
  }
  resize() {
    const W = this.W = this.box.clientWidth || innerWidth, H = this.H = this.box.clientHeight || innerHeight, T = this.T;
    let pr = Math.min(devicePixelRatio || 1, this.lo ? 1.75 : 2); const cap = this.lo ? 2.6e6 : 3840 * 2160; if (W * H * pr * pr > cap) pr = Math.sqrt(cap / (W * H));
    this.R.setPixelRatio(pr); this.R.setSize(W, H, false); const w = Math.max(2, Math.floor(W * pr)), h = Math.max(2, Math.floor(H * pr)); if (w === this.rw && h === this.rh) return; this.rw = w; this.rh = h;
    [this.A, this.B].concat(this.bd || [], this.bu || []).forEach(x => x && x.dispose());
    const rt = (w, h, o) => new T.WebGLRenderTarget(w, h, Object.assign({ type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }, o));
    this.A = rt(w, h, { depthBuffer: true, samples: this.lo ? 2 : 4 }); this.B = rt(w, h, { depthBuffer: true, samples: this.lo ? 2 : 4 });
    this.bd = []; this.bu = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bd.push(rt(a, b)); this.bu.push(rt(a, b)); }
    Object.values(this.sc).forEach(s => this.fit(s)); this.mob = W < 700; this.box.classList.toggle('mob', this.mob);
  }
  fit(s) { s.cam.aspect = this.W / this.H; if (s.fov) s.cam.fov = this.W < this.H ? Math.min(96, 2 * Math.atan(Math.tan(s.fov * Math.PI / 360) * Math.min(1.75, 1.18 / Math.max(.45, this.W / this.H) * .8)) * 180 / Math.PI) : s.fov; s.cam.updateProjectionMatrix(); s.port = this.W / this.H < 1; }
  get(id) { let s = this.sc[id]; if (!s) { this.making = id; s = this.sc[id] = window.PodrozSceny[id](this.G); this.making = null; s.id = id; s.labels = (s.labels || []).map(l => this.label(l)); this.fit(s); } return s; }
  label(l) { const e = document.createElement('div'), q = INFO[l.t]; e.className = 'pd-lab ' + (l.cls || '') + (q ? ' hot' : ''); e.innerHTML = '<i></i><span>' + (q ? '<button type="button" class="lg" aria-label="' + l.t + ': czytaj więcej"><span class="lg-fx"></span><em>+</em></button>' : '') + '<div><b>' + l.t + '</b>' + (l.s ? '<small>' + l.s + '</small>' : '') + '</div></span>'; if (q) e.querySelector('button').onclick = () => this.info(l.t, q); $('pdLabels').appendChild(e); l.el = e; l.on = false; l.v = new this.T.Vector3(); return l; }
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
  // Rozdzielczość zmienia się przez rysowanie w mniejszej części tych samych buforów, więc nic nie trzeba budować od nowa.
  // W chwili przenikania dwóch scen obraz i tak jest rozmyty ruchem, więc wtedy wystarczy go trochę mniej.
  view(m) { const e = this.q * (m === undefined ? 1 : 1 - (this.lo ? .34 : .28) * smooth(0, .10, m) * (1 - smooth(.90, 1, m))), w = Math.max(16, Math.round(this.rw * e)), h = Math.max(16, Math.round(this.rh * e)); [this.A, this.B].forEach(t => { t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = true; }); this.G.rs = h / this.rh; this.kx = w / this.rw; this.ky = h / this.rh; }
  draw(dt) {
    const sd = this.aside(this.u), W0 = this.W, H0 = this.H; this.shift = s => { const k = SHIFT[s.id]; if (!k) return; if (W0 < 700) s.cam.setViewOffset(W0, H0, 0, -Math.abs(sd) * k * .75 * H0, W0, H0); else s.cam.setViewOffset(W0, H0, -sd * k * W0, 0, W0, H0); };
    const u = this.u, [a, b, m0] = this.pair(u), m = b ? (m0 < .02 ? 0 : m0 > .98 ? 1 : (m0 - .02) / .96) : m0, R = this.R; this.view(b && m > 0 && m < 1 ? m : undefined); const F = this.mF.uniforms, run = (d, rt) => { const s = this.get(d.id); if (!this.warm[d.id]) this.warm[d.id] = 2; s.update(u, dt, this.time, this); const lk = s.look === undefined ? 1 : s.look; if (lk) { s.cam.rotateY(-this.look.x * lk); s.cam.rotateX(this.look.y * lk); } this.shift(s); s.cam.updateMatrixWorld(); if (s.post) s.post(this); R.setRenderTarget(rt); R.setClearColor(0, 1); R.clear(); R.render(s.scene, s.cam); return s; };
    this.mF.uniforms.sa.value.set(this.kx, this.ky); this.mF.uniforms.sb.value.set(this.kx, this.ky); this.mF.uniforms.hp.value.set(.5 / this.rw, .5 / this.rh); let sa = null, sb = null; if (m < .999) sa = run(a, this.A); if (b && m > .001) sb = run(b, this.B);
    // poświata
    const src = (sb && m > .5 ? this.B : sa ? this.A : this.B), D = this.mD.uniforms, U = this.mU.uniforms;
    const pre = src.texture; let s = pre, w = this.rw, h = this.rh;
    for (let i = 0; i < 6; i++) { D.s.value = s; D.p.value.set(1 / w, 1 / h); D.sc.value.set(i ? 1 : this.kx, i ? 1 : this.ky); D.th.value = i ? 0 : .85; this.pass(this.mD, this.bd[i]); s = this.bd[i].texture; w = this.bd[i].width; h = this.bd[i].height; }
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
      const x = (l.v.x + 1) / 2 * this.W, y = (1 - l.v.y) / 2 * this.H; l.on = true; if (!l.w || l.vw !== this.W) { l.w = l.el.lastElementChild.offsetWidth + 52; l.vw = this.W; } let lf = l.left !== undefined ? l.left : x > this.W * .62; if (lf && x < l.w && x + l.w < this.W) lf = false; else if (!lf && x + l.w > this.W && x > l.w) lf = true; l.el.classList.toggle('left', lf); l.el.style.opacity = o.toFixed(3); l.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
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
    const g = this.drag, lk = this.look, e = 1 - Math.exp(-dt * 5); if (!g.on) { const b = Math.exp(-dt * (Math.abs(this.vel) > .05 ? 2.2 : .35)); g.x *= b; g.y *= b; } const hp = REDUCED || this.lo ? 0 : 1; lk.x += (this.ptr.x * .050 * hp + g.x - lk.x) * e; lk.y += (-this.ptr.y * .034 * hp + g.y - lk.y) * e;
    this.draw(dt); this.ui(); this.ahead(ts); if (this.au) { this.au.tick(this.u, this.vel, dt, at, this.c, this.env()); this.beat = this.au.level; } if (this.inf && Math.abs(this.u - this.inf) > .45) this.info();
  }
  // odgłosy miejsca: ulica przy ziemi, tory metra, wiatr w chmurach
  env() { const u = this.u, m = this.sc.miasto, s = this.sc.skorupa; return { street: m ? (m.near || 0) * smooth(at(4, -.03), at(4, .06), u) * (1 - smooth(at(4, .55), at(4, .75), u)) : 0, wind: smooth(at(4, .5), at(4, .8), u) * (1 - smooth(at(4, .95), at(5, .1), u)), rail: s && u > at(3, .72) && u < at(4, 0) ? s.rail || 0 : 0, deep: smooth(at(7, 0), at(7, .2), u) * (1 - smooth(at(7, .9), at(8, 0), u)) + smooth(at(15, 0), at(15, .3), u) * (1 - smooth(at(15, .9), at(16, .05), u)) }; }
  active() { const [a, b, m] = this.pair(this.u); return this.sc[(b && m > .5 ? b : a).id]; }
  // kliknięcie w scenę
  tap(x, y) {
    const s = this.active(); if (!s || !s.tap || !this.ready) return; const T = this.T, n = new T.Vector2(x / this.W * 2 - 1, 1 - y / this.H * 2), r = new T.Raycaster(); r.setFromCamera(n, s.cam); const h = s.tap(r.ray, n, this.time, this); if (!h) return;
    const q = TAP[s.id]; this.done[s.id] = 1; if (this.au) { this.au.fx(q[1], q[2], q[3]); if (h.chord) this.au.chord(h.chord); } if (h.t) this.info(h.t, h.d); this.ripple(x, y);
  }
  ripple(x, y) { if (REDUCED) return; const e = document.createElement('i'); e.className = 'pd-rip'; e.style.left = x + 'px'; e.style.top = y + 'px'; $('pdUi').appendChild(e); setTimeout(() => e.remove(), 900); }
  info(t, d) { const b = $('pdInfo'); if (!t) { this.inf = 0; b.classList.remove('show'); return; } $('pdInfoT').textContent = t; $('pdInfoD').textContent = d; this.inf = this.u || .001; b.classList.add('show'); if (this.au) this.au.fx('klik', .35); if (window.ChronosGlass) ChronosGlass.scan(); }
  // następną scenę buduj zawczasu, gdy nic się nie dzieje
  // Zwykle wszystko jest gotowe od startu. Przy wolnym internecie reszta scen szykuje się tu, w spokojnych chwilach.
  ahead(ts) {
    if (this.full || ts < (this.nextBuild || 0) || this.busy) return; this.nextBuild = ts + 300; const i = SCN.findIndex(s => this.u < s.b), q = SCN.slice(i).concat(SCN.slice(0, i)).filter(s => this.warm[s.id] !== 1); if (!q.length) { this.full = true; return; }
    const n = q.find(s => !this.pend[s.id]); if (n && Math.abs(this.vel) < .9) { this.busy = true; this.heat(n.id).finally(() => { this.busy = false; }); }
  }
  // słabsza karta: trochę mniej pikseli, a gdy długo jest płynnie, ostrożny powrót do ostrzejszego obrazu
  adapt(ms) {
    if (ms > 140) return; this.slow = ms > 27 ? this.slow + 1 : Math.max(0, this.slow - .6); this.calm = ms > 24 ? 0 : (this.calm || 0) + ms;
    if (this.slow > 26 && this.q > .5) { if (this.up) { this.top = this.q * .9; this.up = 0; } this.q = Math.max(.5, this.q * .85); this.slow = 0; }
    else if (this.calm > 9000 && this.q < (this.top || 1)) { this.q = Math.min(this.top || 1, this.q * 1.12); this.up = 1; this.calm = 0; }
  }
  // Rozgrzewka sceny: programy cieni, tekstury i siatki trafiają do karty graficznej, zanim kamera tam doleci
  async heat(id) {
    const S = SCN.filter(s => s.id === id), s = this.get(id), R = this.R; if (this.warm[id] === 1) return; const mid = (S[0].a + S[S.length - 1].b) / 2;
    s.update(mid, 0, this.time, this); s.cam.updateMatrixWorld(); R.setRenderTarget(this.A);      // program zależy od bufora, do którego się rysuje
    try { if (!this.fast) await R.compileAsync(s.scene, s.cam); } catch (_) {} if (this.dead) return;
    const hid = [], cul = []; s.scene.traverse(o => { if (!o.isLight) { if (!o.visible) { hid.push(o); o.visible = true; } if (o.frustumCulled) { cul.push(o); o.frustumCulled = false; } } });
    const go = () => { this.view(); if (s.post) s.post(this); R.setRenderTarget(this.A); R.clear(); R.render(s.scene, s.cam); R.setRenderTarget(null); };
    go(); hid.forEach(o => { o.visible = false; }); cul.forEach(o => { o.frustumCulled = true; }); this.warm[id] = 1;
  }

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
    const sid = CHAP[c].sc, tq = TAP[sid]; const ts = u > .3 && u < at(19, .62) && !this.done[sid] && !this.inf && !this.tween && tq && !(sid === 'skorupa' && this.lo) && !(sid === 'ziemia' && u < at(5, .5)) && !(sid === 'miasto' && u < at(4, .34)); if (ts) set($('pdTapT'), tq[0]); $('pdTap').classList.toggle('show', !!ts);
    $('pdHint').classList.toggle('off', u > .12 || this.auto); $('pdBack').classList.toggle('show', u > at(19, .84) && !this.tween);
  }
  build() {
    const box = $('pdCaps'); box.innerHTML = '';
    this.caps = CAP.map(c => { const e = document.createElement('div'); e.className = 'pd-cap ' + c[3]; e.style.visibility = 'hidden'; e.innerHTML = '<h2>' + c[4] + '</h2>' + (c[5] ? '<p class="pd-sub">' + c[5] + '</p>' : '') + (c[6] ? '<div class="lg pd-card"><span class="lg-fx"></span><p>' + c[6] + '</p></div>' : ''); box.appendChild(e); return { el: e, a: at(c[0], c[1]), b: at(c[0], c[2]), on: false }; });
    $('pdRail').querySelectorAll('button').forEach(b => b.remove()); CHAP.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i><span>' + c.name + '</span>'; b.setAttribute('aria-label', c.name); b.onclick = () => this.go(at(i, i ? .4 : .02)); $('pdRail').appendChild(b); });
    $('pdLen').style.height = (TOTAL + 1) * 100 + '%'; if (window.ChronosGlass) ChronosGlass.scan();
  }
  fail() { this.box.classList.add('err'); $('pdLoadT').textContent = 'Nie udało się uruchomić podróży. Ta przeglądarka może nie obsługiwać grafiki 3D albo ma ją wyłączoną.'; }
  async start() {
    this.build(); $('pdScroll').scrollTop = 0; const ids = [...new Set(SCN.map(s => s.id))], nap = ms => new Promise(r => setTimeout(r, ms)), t0 = performance.now(), sec = () => (performance.now() - t0) / 1000; let pr = 0;
    const show = k => { pr = Math.max(pr, k); $('pdProg').style.transform = 'scaleX(' + pr.toFixed(3) + ')'; $('pdLoadP').textContent = Math.round(pr * 100) + '%'; };
    // 1. zbuduj sceny (od razu ruszają pobierania), 2. poczekaj na pliki, 3. wgraj wszystko do karty
    for (let i = 0; i < ids.length; i++) { this.get(ids[i]); show(.15 * (i + 1) / ids.length); await nap(8); if (this.dead) return; }
    const files = () => 1 - this.wait / Math.max(1, this.all), need = ids.slice(0, 4), T0 = 22;
    while (this.wait > 0 && (sec() < T0 || (need.some(i => this.pend[i]) && sec() < 60))) { show(.15 + .50 * files()); await nap(50); if (this.dead) return; }
    const ok = ids.filter(i => !this.pend[i] || need.includes(i)); for (let i = 0; i < ok.length; i++) { $('pdLoadT').textContent = 'Rozgrzewamy silniki…'; await this.heat(ok[i]); if (this.dead) return; show(.65 + .33 * (i + 1) / ok.length); await nap(8); if (this.dead) return; }
    this.full = ok.length === ids.length; const c = CHAP.findIndex(q => q.sc !== CHAP[0].sc); this.u = CHAP[c].a; this.draw(0); this.u = 0; this.draw(0); show(1);      // także przenikanie i poświata
    this.ready = true; this.ui(true); this.raf = requestAnimationFrame(t => this.frame(t)); this.box.classList.add('go'); $('pdScroll').focus({ preventScroll: true });
  }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); if (this.au) this.au.end(); $('pdInfo').classList.remove('show');
    Object.values(this.sc).forEach(s => { s.labels.forEach(l => l.el.remove()); s.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); }); });
    Object.values(this.cache).forEach(p => p.then && p.then(t => t.dispose && t.dispose())); [this.A, this.B].concat(this.bd, this.bu).forEach(x => x.dispose()); this.R.dispose(); this.R.forceContextLoss();
  }
}

const syncSnd = () => { const b = $('pdSnd'), on = !!(P && P.au && P.au.on); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.firstElementChild.textContent = on ? '🔊' : '🔇'; };

// ── Otwieranie i zamykanie ───────────────────────────────────
const load = src => new Promise((ok, no) => { if (document.querySelector('script[data-pd="' + src + '"]')) return ok(); const s = document.createElement('script'); s.src = src; s.dataset.pd = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.appendChild(s); });
async function open(withSound) {
  const box = $('podroz'); if (P) return; box.hidden = false; box.className = ''; $('pdLoadT').textContent = 'Zjeżdżamy do środka Ziemi…'; document.documentElement.classList.add('pd-open'); back = document.activeElement;
  try { if (audioCtx && audioCtx.state === 'running') { audioCtx.suspend(); amb = true; } } catch (_) {}   // dźwięki otoczenia strony milkną na czas podróży
  if (box.requestFullscreen) box.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  const au = withSound && window.ChronosDzwiek ? ChronosDzwiek.create() : null;   // dźwięk wolno włączyć tylko w chwili kliknięcia
  const root = document.querySelector('script[src*="js/podroz.js"]').src.replace(/podroz\.js.*$/, '');
  try {
    if (!window.THREE || !window.THREE.Data3DTexture) await load(root + 'three.min.js?v=170d'); if (!window.PodrozSceny) { await load(root + 'podroz-sceny.js?v=3'); await load(root + 'podroz-sceny2.js?v=2'); await load(root + 'podroz-miasto.js?v=1'); } if (box.hidden) { au && au.end(); return; }
    P = new Podroz(box); P.au = au; window.__podroz = P; syncSnd(); await P.start();
  } catch (e) { console.warn('[PODRÓŻ]', e); if (P) P.fail(); else { au && au.end(); box.classList.add('err'); $('pdLoadT').textContent = 'Nie udało się uruchomić podróży. Ta przeglądarka może nie obsługiwać grafiki 3D albo ma ją wyłączoną.'; } }
}
let back = null, amb = false;
function close() {
  const box = $('podroz'); if (box.hidden) return; if (amb) { amb = false; try { audioCtx.resume(); } catch (_) {} } box.hidden = true; document.documentElement.classList.remove('pd-open'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (P) { try { P.dispose(); } catch (e) { console.warn(e); } P = null; window.__podroz = null; $('pdCanvas').replaceWith($('pdCanvas').cloneNode()); } if (back && back.focus) back.focus({ preventScroll: true });
}
$('pdClose').onclick = close; $('pdSkip').onclick = close;
$('pdSnd').onclick = () => { if (!P) return; if (P.au) P.au.set(!P.au.on); else P.au = window.ChronosDzwiek ? ChronosDzwiek.create() : null; syncSnd(); };
$('pdAuto').onclick = () => { if (!P || !P.ready) return; P.tween = null; if (!P.auto && P.ut >= TOTAL - .05) P.setU(0, true); P.setAuto(!P.auto); $('pdScroll').focus({ preventScroll: true }); };
$('pdHome').onclick = () => P && P.go(at(5, .74), 15, () => $('podroz').classList.add('home')); $('pdAgain').onclick = () => { $('podroz').classList.remove('home'); P && P.setU(0, true); }; $('pdEnd').onclick = close; $('pdStay').onclick = () => $('podroz').classList.remove('home');
const stop = () => { if (P) { if (P.auto) P.setAuto(false); if (P.tween && !P.tween.done) P.tween = null; } };
$('pdScroll').addEventListener('wheel', stop, { passive: true });
// wskaźnik: ruch = lekkie rozglądanie, przeciąganie = obrót głowy, krótkie kliknięcie = reakcja sceny
{ const sc = $('pdScroll'); let d = null;
  sc.addEventListener('pointermove', e => { if (!P) return; if (e.pointerType === 'mouse' || d) { P.ptr.x = e.clientX / P.W * 2 - 1; P.ptr.y = e.clientY / P.H * 2 - 1; } if (!d || d.id !== e.pointerId) return; const x = e.clientX - d.x, y = e.clientY - d.y; if (!d.m && Math.hypot(x, y) > 9) d.m = e.pointerType === 'mouse' || Math.abs(x) > Math.abs(y) ? 1 : 2; if (d.m === 1) { P.drag.on = true; P.drag.x = clamp(d.gx + x / P.W * -1.7, -.8, .8); P.drag.y = clamp(d.gy + (e.pointerType === 'mouse' ? y / P.H : 0) * 1.0, -.45, .45); sc.classList.add('grab'); } else if (d.m === 2) stop(); });
  sc.addEventListener('pointerdown', e => { if (!P || !e.isPrimary || e.button) return; d = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, gx: P.drag.x, gy: P.drag.y, m: 0 }; if (e.pointerType === 'mouse') try { sc.setPointerCapture(e.pointerId); } catch (_) {} });
  const up = e => { if (!d || d.id !== e.pointerId) return; const q = d; d = null; sc.classList.remove('grab'); if (P) { P.drag.on = false; if (e.type === 'pointerup' && !q.m && e.timeStamp - q.t < 600) { const r = $('podroz').getBoundingClientRect(); P.tap(e.clientX - r.left, e.clientY - r.top); } } }; sc.addEventListener('pointerup', up); sc.addEventListener('pointercancel', up);
}
$('pdInfoX').onclick = () => { if (P) P.info(); $('pdScroll').focus({ preventScroll: true }); };
$('pdUi').addEventListener('wheel', e => { stop(); $('pdScroll').scrollTop += e.deltaMode ? e.deltaY * 34 : e.deltaY; }, { passive: true });
document.addEventListener('keydown', e => { if ($('podroz').hidden) return; if (e.key === 'Escape') close(); if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && P && P.ready) { const c = clamp(P.c + (e.key === 'ArrowRight' ? 1 : -1), 0, CHAP.length - 1); P.go(at(c, c ? .4 : .02)); } });
let fs = false; document.addEventListener('fullscreenchange', () => { const now = !!document.fullscreenElement; if (!now && fs && !$('podroz').hidden) close(); fs = now; });
window.ChronosPodroz = { open, close, CHAP, TOTAL, at };
})();
