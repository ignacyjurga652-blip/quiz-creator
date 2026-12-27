/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — model Międzynarodowej Stacji Kosmicznej (używa go js/iss.js)
   Jednostka: metr. +Z = kierunek lotu, +Y = w górę (od Ziemi), +X = lewa burta.
   Części z tego samego materiału są sklejone w jedną siatkę, więc całość to kilkanaście wywołań rysowania.
═══════════════════════════════════════════════════════════ */
window.ChronosISS = function (T, lo) {
'use strict';
const PI = Math.PI, HP = PI / 2;
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const root = new T.Group(), bins = {}, V3 = (x, y, z) => new T.Vector3(x, y, z);

// ── Tekstury rysowane w kodzie ──────────────────────────────
const cv = (w, h, f, lin) => { const c = document.createElement('canvas'); c.setAttribute('data-nohd', ''); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (!lin) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
// poszycie: osłony przeciwmeteorytowe, łączenia, śruby, poręcze (1 kafel = 4 × 4 m)
const plates = []; { const N = 6; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) plates.push([i / N, j / N, 1 / N, 1 / N, rnd(), rnd()]); }
const skinDraw = (tone, bump) => (x, w, h) => {
  x.fillStyle = bump ? '#9a9a9a' : tone[0]; x.fillRect(0, 0, w, h);
  plates.forEach(p => { const X = p[0] * w, Y = p[1] * h, W = p[2] * w, H = p[3] * h;
    if (bump) { x.fillStyle = 'rgb(' + [0, 0, 0].map(() => 135 + p[4] * 40 | 0) + ')'; x.fillRect(X, Y, W, H); x.strokeStyle = '#3c3c3c'; x.lineWidth = 2.4; x.strokeRect(X, Y, W, H); }
    else { x.fillStyle = p[4] > .84 ? tone[1] : 'rgba(48,54,70,' + (p[4] * .30).toFixed(3) + ')'; x.fillRect(X, Y, W, H); x.strokeStyle = 'rgba(22,27,38,.72)'; x.lineWidth = 2.4; x.strokeRect(X, Y, W, H); }
    x.fillStyle = bump ? '#5c5c5c' : 'rgba(30,36,48,.4)'; for (let k = 0; k < 5; k++) { x.fillRect(X + 5 + k * (W - 12) / 4, Y + 5, 2, 2); x.fillRect(X + 5 + k * (W - 12) / 4, Y + H - 7, 2, 2); } });
  for (let i = 0; i < 26; i++) { const X = rnd() * w, Y = rnd() * h, W = 10 + rnd() * 46, H = 8 + rnd() * 26, l = rnd(); x.fillStyle = bump ? (l > .5 ? '#d8d8d8' : '#6e6e6e') : l > .8 ? 'rgba(196,164,92,.8)' : l > .45 ? 'rgba(250,251,253,.85)' : 'rgba(74,82,98,.6)'; x.fillRect(X, Y, W, H); }
  x.fillStyle = bump ? '#ffffff' : '#c8a550'; [.17, .5, .83].forEach(k => { for (let j = 0; j < 4; j++) x.fillRect(k * w - 1.5, (j + .15) / 4 * h, 3, h / 4 * .7); });       // poręcze
};
const S = lo ? 512 : 1024, bumpT = cv(S, S, (x, w, h) => { seed = 21; skinDraw(null, 1)(x, w, h); }, 1);
const skin = (a, b) => cv(S, S, (x, w, h) => { seed = 21; skinDraw([a, b])(x, w, h); });
const cells = cv(lo ? 256 : 512, 1024, (x, w, h) => {
  x.fillStyle = '#c4c0b6'; x.fillRect(0, 0, w, h); const nx = 8, ny = 16, cw = w / nx, ch = h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const l = 120 + rnd() * 34 | 0; x.fillStyle = 'rgb(' + l + ',' + (l * .97 | 0) + ',' + l + ')'; const X = i * cw + 1.6, Y = j * ch + 1.6, W = cw - 3.2, H = ch - 3.2, c = 6; x.beginPath(); x.moveTo(X + c, Y); x.lineTo(X + W - c, Y); x.lineTo(X + W, Y + c); x.lineTo(X + W, Y + H - c); x.lineTo(X + W - c, Y + H); x.lineTo(X + c, Y + H); x.lineTo(X, Y + H - c); x.lineTo(X, Y + c); x.fill(); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(X, Y + H * .33, W, 1.2); x.fillRect(X, Y + H * .66, W, 1.2); }
  x.fillStyle = 'rgba(40,34,26,.55)'; for (let j = 0; j <= ny; j += 4) x.fillRect(0, j * ch - 1.5, w, 3);
});
const radT = cv(256, 512, (x, w, h) => { x.fillStyle = '#f3f4f6'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(90,100,120,.45)'; x.lineWidth = 2; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(0, i * h / 8); x.lineTo(w, i * h / 8); x.stroke(); } x.strokeStyle = 'rgba(90,100,120,.16)'; x.lineWidth = 1; for (let i = 0; i < 22; i++) { x.beginPath(); x.moveTo(i * w / 22, 0); x.lineTo(i * w / 22, h); x.stroke(); } });

// ── Materiały: do zwykłego światła dochodzi odbicie Ziemi z dołu i czerni nieba z góry ──
const env = { earth: { value: new T.Color(.2, .3, .5) }, sun: { value: new T.Color(1, 1, 1) } };
function std(o, refl, twoTone) {
  const m = new T.MeshStandardMaterial(Object.assign({ roughness: .55, metalness: .1 }, o));
  m.onBeforeCompile = sh => {
    sh.uniforms.uEarth = env.earth; sh.uniforms.uSun = env.sun;
    sh.fragmentShader = 'uniform vec3 uEarth;uniform vec3 uSun;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      { vec3 vN=normalize(normal), vV=normalize(vViewPosition); vec3 rw=inverseTransformDirection(reflect(-vV,vN),viewMatrix);
        float fr=${refl.toFixed(2)}*(.35+.65*pow(1.-clamp(dot(vN,vV),0.,1.),4.)); float dn=smoothstep(.12,-.30,rw.y);
        outgoingLight+=uEarth*dn*fr*mix(vec3(1.),diffuseColor.rgb*1.6,${(o.metalness || .1).toFixed(2)})${twoTone ? '*(gl_FrontFacing?1.:.16)' : ''};${twoTone && twoTone[2] ? 'if(!gl_FrontFacing)outgoingLight+=uSun*diffuseColor.rgb*' + twoTone[2] + ';' : ''} outgoingLight=clamp(outgoingLight,vec3(0.),vec3(30.)); }
      #include <opaque_fragment>`);
    if (twoTone) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=gl_FrontFacing?vec3(' + twoTone[0] + '):vec3(' + twoTone[1] + ');');
  };
  m.customProgramCacheKey = () => 'iss' + refl + (twoTone || '') + (o.metalness || 0); return m;
}
const M = {
  us: std({ map: skin('#d3d6da', '#a4a9b2'), bumpMap: bumpT, bumpScale: 2.2 }, .35),
  ru: std({ map: skin('#b7b5a0', '#8b8a74'), bumpMap: bumpT, bumpScale: 3, roughness: .8 }, .12),
  metal: std({ color: '#b9bec7', metalness: .55, roughness: .38 }, .9),
  dark: std({ color: '#23272e', roughness: .6, metalness: .3 }, .35),
  gold: std({ color: '#c89a45', metalness: .75, roughness: .34 }, 1.1),
  white: std({ color: '#d2d5da', roughness: .5 }, .25),
  rad: std({ map: radT, side: T.DoubleSide, roughness: .62 }, .25),
  cell: std({ map: cells, side: T.DoubleSide, roughness: .26, metalness: .35 }, .85, ['.11,.13,.29', '1.0,.52,.17', '.52']),
  rosa: std({ map: cells, side: T.DoubleSide, roughness: .2, metalness: .3 }, .8, ['.05,.08,.20', '.46,.38,.27', '.16']),
  ruc: std({ map: cells, side: T.DoubleSide, roughness: .3, metalness: .3 }, .7, ['.13,.13,.26', '.36,.35,.32']),
  win: new T.MeshBasicMaterial({ color: '#ffd9a0' })
};

// ── Sklejanie siatek ────────────────────────────────────────
const E = new T.Euler(), Q = new T.Quaternion(), MX = new T.Matrix4();
function put(bin, mat, geo, p, r, tile, s) {
  E.set(...(r || [0, 0, 0])); Q.setFromEuler(E); MX.compose(V3(...p), Q, V3(...(s || [1, 1, 1])));
  let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (tile) { const u = g.attributes.uv.array; for (let i = 0; i < u.length; i += 2) { u[i] *= tile[0]; u[i + 1] *= tile[1]; } }
  g.applyMatrix4(MX); const b = bins[bin] = bins[bin] || {}; (b[mat] = b[mat] || []).push(g); geo.dispose();
}
function weld(bin, parent) {
  const out = []; Object.keys(bins[bin] || {}).forEach(k => {
    const L = bins[bin][k], n = L.reduce((a, g) => a + g.attributes.position.count, 0), g = new T.BufferGeometry();
    [['position', 3], ['normal', 3], ['uv', 2]].forEach(a => { const arr = new Float32Array(n * a[1]); let o = 0; L.forEach(q => { arr.set(q.attributes[a[0]].array, o); o += q.attributes[a[0]].array.length; }); g.setAttribute(a[0], new T.BufferAttribute(arr, a[1])); });
    const m = new T.Mesh(g, M[k]); m.castShadow = k !== 'win'; m.receiveShadow = true; m.frustumCulled = false; parent.add(m); out.push(m); L.forEach(q => q.dispose());
  }); return out;
}
const seg = lo ? 20 : 36, box = (x, y, z) => new T.BoxGeometry(x, y, z), cyl = (a, b, l, s, open) => new T.CylinderGeometry(a, b, l, s || seg, 1, !!open);
const AX = { z: [HP, 0, 0], x: [0, 0, HP], y: [0, 0, 0] }, dirV = (a, d) => a === 'x' ? [-d, 0, 0] : a === 'y' ? [0, d, 0] : [0, 0, d];
const off = (p, a, d) => { const v = dirV(a, d); return [p[0] + v[0], p[1] + v[1], p[2] + v[2]]; };
// belka od punktu do punktu
function rod(bin, mat, a, b, r, s) { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length(); const q = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), e = new T.Euler().setFromQuaternion(q), c = A.add(B).multiplyScalar(.5); put(bin, mat, cyl(r, r, L, s || 5), [c.x, c.y, c.z], [e.x, e.y, e.z]); }
// moduł: walec ze stożkami, obręczami i pierścieniami dokującymi
function mod(mat, p, a, R, L, o) {
  o = o || {}; const cap = o.cap === undefined ? R * .42 : o.cap, r2 = o.r2 || R * .62; put('hull', mat, cyl(R, R, L, 0, true), p, AX[a], [Math.round(2 * PI * R / 4), L / 4]);
  [-1, 1].forEach(d => { const r = AX[a].slice(); if (d < 0) { if (a === 'x') r[2] = -HP; else r[0] += PI; } put('hull', o.capM || mat, cyl(r2, R, cap), off(p, a, d * (L / 2 + cap / 2)), r, [4, .4]); put('hull', 'metal', cyl(r2 * 1.02, r2 * 1.02, .22), off(p, a, d * (L / 2 + cap + .05)), AX[a]); });
  const n = o.rings === undefined ? Math.max(2, Math.round(L / 2.2)) : o.rings; for (let i = 0; i < n; i++) put('hull', o.ringM || 'white', cyl(R * 1.018, R * 1.018, .11, 0), off(p, a, (i / (n - 1 || 1) - .5) * (L - .15)), AX[a]);
}
// drobny osprzęt na poszyciu
function greeble(p, a, R, L, n, mats) { for (let i = 0; i < n; i++) { const t = rnd() * 2 * PI, l = (rnd() - .5) * L * .9, s = [.25 + rnd() * .7, .12 + rnd() * .3, .25 + rnd() * 1.0], c = off(p, a, l), k = R + s[1] * .35, m = mats[rnd() * mats.length | 0]; if (a === 'z') put('hull', m, box(...s), [c[0] + Math.cos(t) * k, c[1] + Math.sin(t) * k, c[2]], [0, 0, t - HP]); else if (a === 'x') put('hull', m, box(s[2], s[1], s[0]), [c[0], c[1] + Math.cos(t) * k, c[2] + Math.sin(t) * k], [t, 0, 0]); else put('hull', m, box(s[0], s[2], s[1]), [c[0] + Math.sin(t) * k, c[1], c[2] + Math.cos(t) * k], [0, t, 0]); } }
const win = (p, r, rot) => { put('hull', 'win', new T.CircleGeometry(r, 14), p, rot); put('hull', 'metal', new T.TorusGeometry(r * 1.18, r * .22, 6, 16), p, rot); };

// ── Część amerykańska, europejska i japońska ────────────────
const Y0 = -4.6;
mod('us', [0, Y0, 0], 'z', 2.15, 7.6); greeble([0, Y0, 0], 'z', 2.15, 7.4, 26, ['white', 'metal', 'dark']);                      // Destiny
mod('us', [0, Y0, -7.6], 'z', 2.2, 4.0); greeble([0, Y0, -7.6], 'z', 2.2, 4, 12, ['white', 'metal']);                             // Unity
mod('us', [0, Y0, 8.6], 'z', 2.2, 5.9); greeble([0, Y0, 8.6], 'z', 2.2, 5.6, 16, ['white', 'metal']);                             // Harmony
mod('us', [-6.6, Y0, 9.1], 'x', 2.24, 5.6, { rings: 4 }); greeble([-6.6, Y0, 9.1], 'x', 2.24, 5.4, 12, ['white', 'gold']);        // Columbus
mod('us', [8.9, Y0, 9.1], 'x', 2.2, 9.6, { rings: 5 }); greeble([8.9, Y0, 9.1], 'x', 2.2, 9.4, 20, ['white', 'metal']);           // Kibo
mod('us', [8.0, Y0 + 4.5, 9.1], 'y', 2.2, 3.2, { rings: 2 });
put('hull', 'white', box(5.4, .5, 4.9), [17.8, Y0 - 1.2, 9.1]); put('hull', 'us', box(4.4, 3, 1.4), [16.9, Y0 - .6, 9.1], 0, [1, 1]);                                          // platforma zewnętrzna Kibo
[[-1.6, 1.8], [0, 1.9], [1.6, 1.8], [-1.6, -1.8], [0.1, -1.9], [1.6, -1.8]].forEach((q, i) => put('hull', i % 3 === 1 ? 'gold' : i % 2 ? 'white' : 'us', box(1.25, 1.5 + rnd() * .5, 1.05), [18.2 + q[0], Y0 - .2, 9.1 + q[1]]));
rod('hull', 'white', [14.2, Y0 + 1.5, 10.4], [18.5, Y0 + 3.4, 12.2], .12, 8); rod('hull', 'white', [18.5, Y0 + 3.4, 12.2], [21.6, Y0 + 1.9, 10.2], .1, 8);
mod('us', [5.9, Y0, -7.6], 'x', 2.2, 5.0); greeble([5.9, Y0, -7.6], 'x', 2.2, 5, 12, ['white', 'metal']);                         // Tranquility
mod('us', [6.6, Y0, -1.6], 'z', 2.2, 4.9, { rings: 3 });                                                                          // Leonardo
put('hull', 'white', new T.SphereGeometry(1.6, seg, 16), [6.6, Y0, -12.7], [HP, 0, 0], [3, 1], [1, 1.25, 1]); put('hull', 'metal', cyl(.8, 1.1, 1), [6.6, Y0, -10.6], AX.z);     // BEAM
mod('us', [-5.4, Y0, -7.6], 'x', 1.95, 2.9, { rings: 3, r2: .95 }); mod('us', [-8.3, Y0, -7.6], 'x', 1.0, 1.4, { rings: 2, cap: .2 }); // Quest
[[-5.2, 1.7], [-5.2, -1.7]].forEach(q => [.7, -.7].forEach(d => put('hull', 'white', new T.SphereGeometry(.55, 16, 10), [q[0] + d, Y0 + 1.7, -7.6 + q[1]])));
put('hull', 'dark', cyl(1.0, 1.3, 2.0), [0, Y0, 13.7], AX.z); put('hull', 'dark', cyl(.95, 1.35, 2.2), [0, Y0, -11.4], [-HP, 0, 0]); // adaptery PMA
put('hull', 'us', box(3.4, 2.2, 3.4), [0, Y0 + 3.5, -7.6], 0, [1, 1]);                                                           // kratownica Z1
put('hull', 'white', new T.SphereGeometry(1.05, 24, 8, 0, 2 * PI, 0, 1.05), [-1.4, 3.6, -9.6], [2.6, .3, 0]); rod('hull', 'metal', [-1.4, 0, -8.6], [-1.4, 3.1, -9.2], .09); // antena Ku
for (let i = 0; i < 5; i++) win([(i - 2) * 1.35 + 8.9, Y0 + .5, 11.34], .16, [0, 0, 0]); win([0, Y0 - 2.2, .6], .28, [HP, 0, 0]);
// kapsuły Dragon: z przodu i na górze Harmony
const dragon = (p, a) => { const r = a === 'z' ? AX.z : AX.y; put('hull', 'white', cyl(.75, 1.95, 3.0), off(p, a, -1.4), [a === 'z' ? -HP : PI, 0, 0]); put('hull', 'dark', cyl(1.98, 1.98, .35), off(p, a, .3), r); put('hull', 'white', cyl(1.85, 1.85, 2.9), off(p, a, 1.95), r); put('hull', 'ruc', cyl(1.875, 1.875, 2.7, seg, true), off(p, a, 1.95), r, [2, .5]); for (let i = 0; i < 4; i++) { const t = i * HP + .78; put('hull', 'white', a === 'z' ? box(.09, 1.0, 1.7) : box(.09, 1.7, 1.0), a === 'z' ? [p[0] + Math.cos(t) * 2.3, p[1] + Math.sin(t) * 2.3, p[2] + 2.4] : [p[0] + Math.sin(t) * 2.3, p[1] + 2.4, p[2] + Math.cos(t) * 2.3], a === 'z' ? [0, 0, t - HP] : [0, t, 0]); } };
dragon([0, Y0, 18.0], 'z'); dragon([0, Y0 + 6.0, 8.6], 'y');

// ── Część rosyjska ──────────────────────────────────────────
mod('ru', [0, Y0, -17.6], 'z', 2.05, 7.0, { ringM: 'ru', rings: 4 }); mod('ru', [0, Y0, -23.1], 'z', 1.45, 2.8, { ringM: 'ru', rings: 2, cap: .5 }); greeble([0, Y0, -18], 'z', 2.05, 8, 34, ['ru', 'metal', 'dark', 'gold']);  // Zaria
mod('ru', [0, Y0, -27.0], 'z', 1.45, 2.2, { ringM: 'ru', rings: 2, cap: .5 }); mod('ru', [0, Y0, -33.0], 'z', 2.08, 7.2, { ringM: 'ru', rings: 4 }); greeble([0, Y0, -32], 'z', 2.08, 8.5, 34, ['ru', 'metal', 'dark', 'gold']);  // Zwiezda
[-1, 1].forEach(d => { put('hull', 'ruc', new T.PlaneGeometry(11.2, 3.2), [d * 8.4, Y0 + .3, -33.6], [-HP + .12, 0, 0], [3, 1]); rod('hull', 'metal', [d * 2, Y0 + .3, -33.6], [d * 14, Y0 + .3, -33.6], .08);
  put('hull', 'ru', box(.7, 3.1, 1.7), [d * 2.9, Y0 + .1, -19.4]); });
mod('ru', [0, Y0 + 4.2, -26.2], 'y', 1.25, 2.6, { ringM: 'ru', rings: 2 });                                                       // Poisk
mod('ru', [0, Y0 - 5.0, -15.6], 'y', 1.15, 4.2, { ringM: 'ru', rings: 3 });                                                       // Rassviet
mod('ru', [0, Y0 - 5.6, -26.6], 'y', 1.35, 3.0, { ringM: 'ru', rings: 2 }); mod('ru', [0, Y0 - 11.3, -26.6], 'y', 2.05, 6.4, { ringM: 'ru', rings: 4 }); greeble([0, Y0 - 10.6, -26.6], 'y', 2.05, 7, 26, ['ru', 'metal', 'dark', 'gold']); // Nauka
[-1, 1].forEach(d => { put('hull', 'ruc', new T.PlaneGeometry(10.4, 3.0), [d * 7.9, Y0 - 13, -26.6], [0, .5, 0], [3, 1]); rod('hull', 'metal', [d * 2, Y0 - 13, -26.6], [d * 13, Y0 - 13, -26.6], .07); });
put('hull', 'ru', new T.SphereGeometry(1.7, seg, 20), [0, Y0 - 17.6, -26.6], 0, [3, 1.5]);                                         // Priczał
const soyuz = (p, a, d) => { const f = (k, r1, r2, l, m) => { const r = AX[a].slice(); if (d < 0) r[0] += PI; put('hull', m, cyl(r2, r1, l), off(p, a, d * k), r, [3, .7]); }; put('hull', 'ru', new T.SphereGeometry(1.15, 24, 16), p, 0, [2, 1]); f(1.9, .75, 1.1, 1.9, 'ru'); f(3.9, 1.1, 1.36, 2.3, 'ru'); f(5.2, 1.36, 1.36, .5, 'dark'); [-1, 1].forEach(e => { const c = off(p, a, d * 4.1); put('hull', 'ruc', a === 'z' ? new T.PlaneGeometry(3.7, 1.35) : new T.PlaneGeometry(3.7, 1.35), [c[0] + e * 3.3, c[1], c[2]], a === 'z' ? [-HP, 0, 0] : [0, 0, 0], [1, .4]); }); };
soyuz([0, Y0 - 9.2, -15.6], 'y', -1); soyuz([0, Y0, -39.2], 'z', -1);

// ── Kratownica: 94 m belek i osprzętu ───────────────────────
function truss(bin, x0, x1, hy, hz, step) {
  const n = Math.max(1, Math.round((x1 - x0) / step)), dx = (x1 - x0) / n, C = [[hy, hz], [hy, -hz], [-hy, -hz], [-hy, hz]];
  C.forEach(c => put(bin, 'metal', box(x1 - x0, .2, .2), [(x0 + x1) / 2, c[0], c[1]]));
  for (let i = 0; i <= n; i++) { const x = x0 + i * dx; C.forEach((c, k) => { const e = C[(k + 1) % 4]; rod(bin, 'metal', [x, c[0], c[1]], [x, e[0], e[1]], .075); if (i < n) rod(bin, 'metal', i % 2 ? [x, c[0], c[1]] : [x, e[0], e[1]], i % 2 ? [x + dx, e[0], e[1]] : [x + dx, c[0], c[1]], .055); }); }
}
truss('hull', -17.5, 17.5, 1.7, 1.9, 2.5); put('hull', 'us', box(9, 2.3, 2.5), [0, 0, 0], 0, [2, 1]);
for (let i = 0; i < 46; i++) { const x = (rnd() - .5) * 33, m = ['white', 'white', 'metal', 'gold', 'dark', 'us'][rnd() * 6 | 0]; put('hull', m, box(.7 + rnd() * 1.5, .6 + rnd() * 1.1, .6 + rnd() * 1.2), [x, (rnd() - .5) * 2, (rnd() - .5) * 2.6]); }
put('hull', 'metal', box(34, .08, .5), [0, 1.75, 1.95]); put('hull', 'white', box(3.2, .9, 2.4), [-7.5, 0, 3.2]);                 // szyny i wózek ramienia
[[-12.5, 2.6], [-15.4, -2.6], [13.2, -2.6]].forEach(q => { put('hull', 'white', box(3.8, .25, 2.9), [q[0], q[1], 0]); for (let i = 0; i < 6; i++) put('hull', ['white', 'gold', 'us', 'dark'][rnd() * 4 | 0], box(.95, .8 + rnd() * .7, .9), [q[0] - 1.25 + (i % 3) * 1.25, q[1] + Math.sign(q[1]) * .6, i < 3 ? -.75 : .75]); });
put('hull', 'us', cyl(1.3, 1.3, 2.4), [-14.6, 3.6, -.4], [.4, 0, 0]);                                                            // detektor AMS-02
// główne radiatory: dwa zestawy po trzy harmonijki
[-1, 1].forEach(d => { for (let i = -1; i < 2; i++) { for (let k = 0; k < 7; k++) put('hull', 'rad', new T.PlaneGeometry(3.3, 3.12), [d * 11.2 + i * 3.7, -.9 - Math.sin(.42) * (3.2 + k * 3.12) + (k % 2 ? .06 : -.06), -2.2 - Math.cos(.42) * (3.2 + k * 3.12)], [-HP - .42 + (k % 2 ? .05 : -.05), 0, 0]); [-1.72, 1.72].forEach(e => rod('hull', 'metal', [d * 11.2 + i * 3.7 + e, -1, -2.4], [d * 11.2 + i * 3.7 + e, -1 - Math.sin(.42) * 24.8, -2.4 - Math.cos(.42) * 24.8], .05)); } put('hull', 'white', box(11.4, 1.2, 1.4), [d * 11.2, -.8, -3]); });
// ramię Canadarm2
{ const J = [[-7.5, .6, 4.4], [-7.5, 3.0, 5.2], [-3.4, 6.4, 11.8], [2.2, 2.6, 15.6], [2.8, 1.2, 15.9]]; for (let i = 0; i < 4; i++) rod('hull', 'white', J[i], J[i + 1], i === 1 || i === 2 ? .19 : .24, 12); J.forEach(j => put('hull', 'metal', cyl(.33, .33, .8, 14), j, [0, 0, HP])); put('hull', 'dark', cyl(.32, .32, .7, 14), [2.9, .7, 16], [.2, 0, 0]); }
// Kopuła z zewnątrz (znika, gdy patrzymy z jej wnętrza)
const CU = [5.9, Y0 - 2.2 - .9, -7.6]; put('cup', 'us', cyl(1.45, 1.3, .8), [CU[0], CU[1] + .5, CU[2]], 0, [2, .3]); put('cup', 'white', cyl(1.45, .72, .95, 6), [CU[0], CU[1] - .35, CU[2]]); put('cup', 'win', new T.CircleGeometry(.42, 24), [CU[0], CU[1] - .84, CU[2]], [HP, 0, 0]);
for (let i = 0; i < 6; i++) { const a = (i + .5) * PI / 3; put('cup', 'win', box(.72, .5, .04), [CU[0] + Math.sin(a) * .98, CU[1] - .37, CU[2] + Math.cos(a) * .98], [.66, a, 0]); }

// ── Skrzydła słoneczne: obracają się jak naprawdę (przegub SARJ + obrót skrzydła) ──
const wings = [];
[-1, 1].forEach(d => {
  const g = new T.Group(); root.add(g); const id = 'arm' + d; seed = 77 + d;
  truss(id, Math.min(d * 20, d * 31), Math.max(d * 20, d * 31), 1.35, 1.35, 2.75); truss(id, Math.min(d * 39, d * 47), Math.max(d * 39, d * 47), 1.1, 1.1, 2.6);
  put(id, 'metal', cyl(1.9, 1.9, 1.2), [d * 18.9, 0, 0], AX.x); put(id, 'dark', cyl(1.55, 1.55, 1.7), [d * 18.6, 0, 0], AX.x);
  for (let i = 0; i < 16; i++) put(id, ['white', 'us', 'gold', 'dark'][rnd() * 4 | 0], box(.8 + rnd(), .6 + rnd() * .8, .6 + rnd()), [d * (21 + rnd() * 9), (rnd() - .5) * 1.8, (rnd() - .5) * 1.8]);
  [35, 50].forEach((x, wi) => {
    put(id, 'us', box(4.2, 2.1, 2.3), [d * x, 0, 0], 0, [1, .6]); put(id, 'white', cyl(1.05, 1.05, 3.2), [d * x, 0, 0], AX.y);
    for (let k = 0; k < 5; k++) put(id, 'rad', new T.PlaneGeometry(3.3, 2.5), [d * (x - 2.6), 0, -(2 + k * 2.55)], [-HP, 0, 0]);          // radiator zasilania
    [-1, 1].forEach(s => {
      const w = new T.Group(); w.position.x = d * x; g.add(w); const wb = 'w' + d + wi + s, Y = s * 1;
      put(wb, 'metal', cyl(.3, .3, 35, 8), [0, Y * 19.5, 0]); [2.0, 36.6].forEach(y => put(wb, 'metal', box(11.8, .5, .42), [0, Y * y, 0]));
      for (let k = 0; k < 14; k++) rod(wb, 'metal', [k % 2 ? -.5 : .5, Y * (2.4 + k * 2.44), 0], [k % 2 ? .5 : -.5, Y * (2.4 + (k + 1) * 2.44), 0], .05);
      [-3.25, 3.25].forEach(q => put(wb, 'cell', new T.PlaneGeometry(4.65, 34), [q, Y * 19.3, .05], 0, [1, 4]));
      if (!(wi === 0 && d === 1 && s === 1)) { put(wb, 'rosa', new T.PlaneGeometry(5.9, 18.6), [0, Y * 13.6, 1.9 + .0], [-Y * .13, 0, 0], [1, 2]); [-2.98, 2.98].forEach(q => rod(wb, 'metal', [q, Y * 4.3, .7], [q, Y * 22.8, 3.1], .1)); put(wb, 'white', cyl(.22, .22, 6.2, 10), [0, Y * 4.4, .7], [0, 0, HP]); put(wb, 'white', cyl(.12, .12, 6.2, 8), [0, Y * 22.8, 3.1], [0, 0, HP]); }
      weld(wb, w); wings.push(w);
    });
  });
  weld(id, g); wings.push(g); g.arm = 1;
});
weld('hull', root); const cup = new T.Group(); root.add(cup); weld('cup', cup);

// ── Wnętrze Kopuły: sześć okien dookoła i okrągłe pośrodku ──
const cab = new T.Group(); cab.position.set(CU[0], CU[1], CU[2]); cab.visible = false; root.add(cab);
{ const inM = std({ color: '#b4b8be', roughness: .6, metalness: .1 }, .5), dk = std({ color: '#3b4048', roughness: .7, metalness: .2 }, .3), r1 = 1.46, y1 = .12, r2 = .66, y2 = -.88, ap = Math.cos(PI / 6), add = (g, m, p) => { const o = new T.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; if (p) o.position.set(...p); cab.add(o); return o; };
  const hex = r => { const s = []; for (let i = 0; i < 6; i++) s.push([Math.sin(i * PI / 3) * r, Math.cos(i * PI / 3) * r]); return s; };
  const shape = (pts, C) => { const s = new C(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath(); return s; }, round = (pts, r) => { const s = new T.Path(), n = pts.length; for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], u = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * r / l, p[1] + (q[1] - p[1]) * r / l]; }, p1 = u(b, a), p2 = u(b, c); if (i) s.lineTo(...p1); else s.moveTo(...p1); s.quadraticCurveTo(b[0], b[1], p2[0], p2[1]); } s.closePath(); return s; };
  const ex = { depth: .07, bevelEnabled: true, bevelThickness: .022, bevelSize: .022, bevelSegments: 3, curveSegments: 40 };
  const bot = shape(hex(r2 + .05), T.Shape), h = new T.Path(); h.absarc(0, 0, .43, 0, 2 * PI, true); bot.holes.push(h); const bg = new T.ExtrudeGeometry(bot, ex); bg.rotateX(HP); add(bg, inM, [0, y2 + .02, 0]);
  const ring = new T.TorusGeometry(.445, .026, 12, 64); ring.rotateX(HP); add(ring, dk, [0, y2 + .06, 0]);
  const w1 = r1, w2 = r2, slope = Math.hypot((r1 - r2) * ap, y1 - y2), t = Math.atan2((r1 - r2) * ap, y1 - y2);
  for (let i = 0; i < 6; i++) { const a = (i + .5) * PI / 3, s = shape([[-w2 / 2, 0], [w2 / 2, 0], [w1 / 2, slope], [-w1 / 2, slope]], T.Shape); s.holes.push(round([[-w2 / 2 + .055, .09], [-w1 / 2 + .13, slope - .13], [w1 / 2 - .13, slope - .13], [w2 / 2 - .055, .09]], .09)); const g = new T.ExtrudeGeometry(s, ex); g.translate(0, 0, -.035); g.rotateX(t); g.rotateY(a); add(g, inM, [Math.sin(a) * r2 * ap, y2, Math.cos(a) * r2 * ap]);
    const e = i * PI / 3, A = V3(Math.sin(e) * r2, y2, Math.cos(e) * r2), B = V3(Math.sin(e) * r1, y1, Math.cos(e) * r1), L = A.distanceTo(B), bar = add(new T.CylinderGeometry(.042, .034, L, 10), dk); bar.position.copy(A).add(B).multiplyScalar(.5); bar.quaternion.setFromUnitVectors(V3(0, 1, 0), B.sub(A).normalize()); }
  const wall = add(new T.CylinderGeometry(1.42, 1.5, 1.5, 48, 1, true), new T.MeshStandardMaterial({ color: '#777c85', roughness: .8, side: T.BackSide }), [0, y1 + .74, 0]); wall.receiveShadow = true;
  const rail = new T.TorusGeometry(1.36, .024, 10, 80); rail.rotateX(HP); add(rail, std({ color: '#3a6fb8', roughness: .4 }, .6), [0, y1 + .16, 0]);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + .3, b = add(new T.BoxGeometry(.26 + (i % 3) * .1, .16, .09), i % 2 ? dk : inM, [Math.sin(a) * 1.38, y1 + .42 + (i % 2) * .16, Math.cos(a) * 1.38]); b.rotation.y = a; } }

// Obrót paneli: s = kierunek Słońca w układzie stacji
function aim(s) {
  const arm = Math.atan2(-s.y, s.z);                 // skrzydło prostopadle do rzutu Słońca na płaszczyznę YZ
  wings.forEach(w => { if (w.arm) w.rotation.x = arm; });
  const zz = Math.hypot(s.y, s.z), be = Math.atan2(s.x, zz); wings.forEach(w => { if (!w.arm) w.rotation.y = be; });
}
// podpisy modułów
const names = [['Destiny', 'laboratorium USA', 0, Y0 - 2.6, 1], ['Kibo', 'laboratorium Japonii', 10, Y0 + 2.6, 9.1], ['Columbus', 'laboratorium Europy', -7, Y0 - 2.4, 9.1], ['Kopuła', 'okno na Ziemię', CU[0], CU[1] - 1.2, CU[2]], ['Zwiezda', 'najstarsza część mieszkalna', 0, Y0 + 2.5, -34], ['Zaria', 'pierwszy moduł, 1998', 0, Y0 + 2.4, -18], ['Nauka', 'laboratorium Rosji', 0, Y0 - 12, -26.6], ['Canadarm2', 'ramię robota, 17,6 m', -3.4, 7.2, 11.8], ['Panele słoneczne', 'każdy ma 35 m', 50, 0, 0, 1], ['Radiatory', 'oddają ciepło w kosmos', -11.2, -7, -18], ['Quest', 'śluza na spacery', -8.4, Y0 - 1.8, -7.6], ['Statek Dragon', 'transport załogi', 0, Y0 + 1.6, 21]];
return { root, cup, cab, aim, env, names, M, cupola: V3(CU[0], CU[1] + .02, CU[2]) };
};
