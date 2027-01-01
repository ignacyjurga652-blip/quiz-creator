/* ═══════════════════════════════════════════════════════════
   CHRONOSFERA — obliczenia podstron (bez grafiki, działa też w Node)
   · zaćmienie 2 VIII 2027: elementy Bessela z efemerydy JPL (astropy), zgodne z nią do ok. 1 s
   · fazy Księżyca: Meeus, „Astronomical Algorithms”, rozdz. 47–49
   · przeloty ISS: elementy TLE + spłaszczenie Ziemi (J2), jak w widoku stacji
═══════════════════════════════════════════════════════════ */
(function (G) {
'use strict';
const R = Math.PI / 180, D = 180 / Math.PI, { sin, cos, tan, asin, acos, atan2, hypot, sqrt, abs, floor, PI } = Math;
const n360 = x => ((x % 360) + 360) % 360, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const jd = ms => ms / 864e5 + 2440587.5;

// ── Słońce nad horyzontem ─────────────────────────────────────
function sunEq(ms) {
  const n = jd(ms) - 2451545, g = (357.528 + 0.9856003 * n) * R, l = (280.460 + 0.9856474 * n + 1.915 * sin(g) + 0.020 * sin(2 * g)) * R, e = 23.439 * R;
  return { ra: atan2(cos(e) * sin(l), cos(l)), dec: asin(sin(e) * sin(l)), l: l * D };
}
const gst = ms => n360(280.46061837 + 360.98564736629 * (jd(ms) - 2451545));
function altAz(ra, dec, lat, lon, ms) {
  const H = (gst(ms) + lon) * R - ra, f = lat * R;
  return { alt: asin(clamp(sin(dec) * sin(f) + cos(dec) * cos(f) * cos(H), -1, 1)) * D, az: n360(atan2(-cos(dec) * sin(H), sin(dec) * cos(f) - cos(dec) * cos(H) * sin(f)) * D), q: atan2(sin(H), tan(f) * cos(dec) - sin(dec) * cos(H)) };
}
const sunAt = (ms, lat, lon) => { const s = sunEq(ms); return altAz(s.ra, s.dec, lat, lon, ms); };

// ── Zaćmienie 2 sierpnia 2027 ─────────────────────────────────
const B = { t0: Date.UTC(2027, 7, 2, 10), x: [-0.00883765613, 0.544700013, -4.48141246e-05, -9.2235225e-06], y: [0.155794987, -0.2111621, -0.000121818516, 3.75733227e-06],
  d: [0.310010386, -0.000177696205, -6.76935459e-08], m: [-0.551165692, 0.261835978], a: [0.530622408, 1.35408763e-05, -1.28293815e-05], b: [-0.0154579, 1.3473351e-05, -1.2765462e-05], f1: 0.004606451912, f2: 0.004583501752 };
const po = (c, h) => c.reduceRight((s, k) => s * h + k, 0);
// Stan w chwili ms: promień Słońca i Księżyca oraz przesunięcie Księżyca (w promieniach Słońca; u = wschód, v = północ)
function eclAt(ms, lat, lon) {
  const h = (ms - B.t0) / 36e5, d = po(B.d, h), H = po(B.m, h) + lon * R, e = 0.0818191908, f = lat * R, C = 1 / sqrt(1 - e * e * sin(f) * sin(f)), rc = C * cos(f), rs = C * (1 - e * e) * sin(f);
  const xi = rc * sin(H), et = rs * cos(d) - rc * cos(H) * sin(d), ze = rs * sin(d) + rc * cos(H) * cos(d);
  const u = po(B.x, h) - xi, v = po(B.y, h) - et, L1 = po(B.a, h) - ze * B.f1, L2 = po(B.b, h) - ze * B.f2, S = (L1 + L2) / 2, M = (L1 - L2) / 2, m = hypot(u, v), k = M / S, q = m / S;
  let ob = 0;
  if (q < 1 + k) ob = q <= abs(1 - k) ? (k >= 1 ? 1 : k * k) : (acos((q * q + 1 - k * k) / (2 * q)) + k * k * acos((q * q + k * k - 1) / (2 * q * k)) - .5 * sqrt((-q + 1 + k) * (q + 1 - k) * (q - 1 + k) * (q + 1 + k))) / PI;
  return { k, q, u: u / S, v: v / S, ob, tot: k >= 1 && q <= k - 1, par: atan2(rc * 0 + cos(f) * sin(H), sin(f) * cos(d) - cos(f) * sin(d) * cos(H)), alt: asin(clamp(ze, -1, 1)) * D };
}
function eclipse(lat, lon) {
  const a = B.t0 - 105 * 6e4, b = B.t0 + 150 * 6e4, out = { t1: 0, t4: 0, c2: 0, c3: 0 }, f = (t, g) => g(eclAt(t, lat, lon));
  const bis = (lo, hi, g) => { const s = f(lo, g) > 0; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if ((f(m, g) > 0) === s) lo = m; else hi = m; } return (lo + hi) / 2; };
  let T = a, q = 9; for (let t = a; t <= b; t += 3e4) { const e = eclAt(t, lat, lon); if (e.q < q) { q = e.q; T = t; } }
  let lo = T - 3e4, hi = T + 3e4; for (let i = 0; i < 40; i++) { const x = lo + (hi - lo) / 3, y = hi - (hi - lo) / 3; if (eclAt(x, lat, lon).q < eclAt(y, lat, lon).q) hi = y; else lo = x; } T = (lo + hi) / 2;
  const e = eclAt(T, lat, lon); out.max = T; out.ob = e.ob; out.mag = (1 + e.k - e.q) / 2; out.alt = e.alt; out.any = e.ob > 0;
  if (out.any) { const g = s => s.q - 1 - s.k; out.t1 = bis(T - 105 * 6e4, T, g); out.t4 = bis(T, T + 105 * 6e4, g); }
  if (e.tot) { const g = s => s.q - s.k + 1; out.c2 = bis(T - 3e5, T, g); out.c3 = bis(T, T + 3e5, g); }
  return out;
}

// ── Księżyc ───────────────────────────────────────────────────
function moon(ms) {
  const T = (jd(ms) + 69 / 86400 - 2451545) / 36525, s = x => sin(x * R), c = x => cos(x * R);
  const L = 218.3164477 + 481267.88123421 * T, d = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const lon = L + 6.288774 * s(m) + 1.274027 * s(2 * d - m) + .658314 * s(2 * d) + .213618 * s(2 * m) - .185116 * s(M) - .114332 * s(2 * F) + .058793 * s(2 * d - 2 * m) + .057066 * s(2 * d - M - m) + .053322 * s(2 * d + m) + .045758 * s(2 * d - M) - .040923 * s(M - m) - .034720 * s(d) - .030383 * s(M + m)
    + .015327 * s(2 * d - 2 * F) - .012528 * s(m + 2 * F) + .010980 * s(m - 2 * F) + .010675 * s(4 * d - m) + .010034 * s(3 * m) + .008548 * s(4 * d - 2 * m) - .007888 * s(2 * d + M - m) - .006766 * s(2 * d + M) - .005163 * s(d - m) + .004987 * s(d + M) + .004036 * s(2 * d - M + m) + .003994 * s(2 * d + 2 * m) + .003861 * s(4 * d) + .003665 * s(2 * d - 3 * m);
  const lat = 5.128122 * s(F) + .280602 * s(m + F) + .277693 * s(m - F) + .173237 * s(2 * d - F) + .055413 * s(2 * d - m + F) + .046271 * s(2 * d - m - F);
  const dist = 385000.56 - 20905.355 * c(m) - 3699.111 * c(2 * d - m) - 2955.968 * c(2 * d) - 569.925 * c(2 * m) + 48.888 * c(M) + 246.158 * c(2 * d - 2 * m) - 152.138 * c(2 * d - M - m) - 170.733 * c(2 * d + m) - 204.586 * c(2 * d - M);
  const g = M * R, sl = 280.46077 + 36000.76983 * T + 1.914602 * sin(g) + .019993 * sin(2 * g), el = n360(lon - sl), psi = acos(clamp(cos(lat * R) * cos(el * R), -1, 1));
  return { el, ill: (1 - cos(psi)) / 2, dist, age: el / 360 * 29.530588853 };
}
// Chwila fazy: q = 0 nów, 1 pierwsza kwadra, 2 pełnia, 3 ostatnia kwadra; pierwsza po ms
function phaseAfter(ms, q) {
  let t = ms + n360(q * 90 - moon(ms).el) / 360 * 29.530588853 * 864e5;
  for (let i = 0; i < 8; i++) { const e = ((moon(t).el - q * 90 + 540) % 360) - 180; t -= e / 360 * 29.530588853 * 864e5; }
  return t < ms - 6e4 ? phaseAfter(ms + 864e5, q) : t;
}
const PH = ['Nów', 'Przybywający sierp', 'Pierwsza kwadra', 'Przybywający garb', 'Pełnia', 'Ubywający garb', 'Ostatnia kwadra', 'Ubywający sierp'];
// Nazwa głównej fazy obowiązuje w dniu, w którym faza wypada (±12 h)
function phaseName(ms) { const e = moon(ms).el, w = 6.1; for (let i = 0; i < 4; i++) if (abs(((e - i * 90 + 540) % 360) - 180) <= w) return PH[i * 2]; return PH[floor(e / 90) * 2 + 1]; }

// ── ISS ───────────────────────────────────────────────────────
function parseTLE(a, b) {
  const y = +a.slice(18, 20), mm = +b.slice(52, 63), nS = mm * 2 * PI / 86400, A = Math.cbrt(398600.4418 / (nS * nS)), ec = +('0.' + b.slice(26, 33).trim()), I = +b.slice(8, 16) * R, pk = A * (1 - ec * ec), k = 1.5 * 1.08262668e-3 * (6378.137 / pk) ** 2 * mm * 2 * PI;
  return { ep: Date.UTC((y < 57 ? 2000 : 1900) + y, 0, 1) + (+a.slice(20, 32) - 1) * 864e5, mm, A, ec, I, O: +b.slice(17, 25) * R, w: +b.slice(34, 42) * R, M: +b.slice(43, 51) * R, nd: +a.slice(33, 43) || 0, dO: -k * cos(I), dw: k * (2 - 2.5 * sin(I) ** 2) };
}
function issEci(s, ms) {
  const d = (ms - s.ep) / 864e5, O = s.O + s.dO * d, w = s.w + s.dw * d, M = (s.M + (s.mm * d + s.nd * d * d) * 2 * PI) % (2 * PI); let E = M; for (let i = 0; i < 5; i++) E -= (E - s.ec * sin(E) - M) / (1 - s.ec * cos(E));
  const x = s.A * (cos(E) - s.ec), y = s.A * sqrt(1 - s.ec * s.ec) * sin(E), cO = cos(O), sO = sin(O), cI = cos(s.I), cw = cos(w), sw = sin(w);
  return [(cO * cw - sO * sw * cI) * x + (-cO * sw - sO * cw * cI) * y, (sO * cw + cO * sw * cI) * x + (-sO * sw + cO * cw * cI) * y, sw * sin(s.I) * x + cw * sin(s.I) * y];
}
const toEcef = (p, ms) => { const g = gst(ms) * R, c = cos(g), s = sin(g); return [c * p[0] + s * p[1], -s * p[0] + c * p[1], p[2]]; };
function issGeo(s, ms) { const p = toEcef(issEci(s, ms), ms), q = hypot(p[0], p[1]), e2 = .00669437999; let f = atan2(p[2], q * (1 - e2)), N = 6378.137; for (let i = 0; i < 4; i++) { N = 6378.137 / sqrt(1 - e2 * sin(f) ** 2); f = atan2(p[2] + e2 * N * sin(f), q); } return { lat: f * D, lon: atan2(p[1], p[0]) * D, alt: q / cos(f) - N }; }
function issLook(s, ms, lat, lon) {
  const e = issEci(s, ms), p = toEcef(e, ms), f = lat * R, l = lon * R, N = 6378.137 / sqrt(1 - .00669437999 * sin(f) ** 2), v = [p[0] - N * cos(f) * cos(l), p[1] - N * cos(f) * sin(l), p[2] - N * .99330562 * sin(f)];
  const E = -sin(l) * v[0] + cos(l) * v[1], n = -sin(f) * cos(l) * v[0] - sin(f) * sin(l) * v[1] + cos(f) * v[2], U = cos(f) * cos(l) * v[0] + cos(f) * sin(l) * v[1] + sin(f) * v[2], d = hypot(E, n, U);
  const S = sunEq(ms), u = [cos(S.dec) * cos(S.ra), cos(S.dec) * sin(S.ra), sin(S.dec)], a = e[0] * u[0] + e[1] * u[1] + e[2] * u[2], lit = a > 0 || hypot(e[0] - a * u[0], e[1] - a * u[1], e[2] - a * u[2]) > 6378 - 18 + a * -.0046;
  return { alt: asin(U / d) * D, az: n360(atan2(E, n) * D), d, lit };
}
// Widoczne przeloty: stacja ≥ 10° nad horyzontem, oświetlona Słońcem, a na ziemi ciemno (Słońce poniżej −6°)
function issPasses(s, from, days, lat, lon) {
  const out = [], end = from + days * 864e5; let t = from;
  while (t < end) {
    let a = issLook(s, t, lat, lon).alt;
    if (a < 10) { t += a < -25 ? 24e4 : 2e4; continue; }
    let best = null, A = null, Z = null;
    for (; ; t += 5e3) { const k = issLook(s, t, lat, lon); if (k.alt < 10) break; if (k.lit && sunAt(t, lat, lon).alt < -6) { k.t = t; A = A || k; Z = k; if (!best || k.alt > best.alt) best = k; } }
    if (best && Z.t - A.t >= 6e4) out.push({ a: A, m: best, z: Z, fade: issLook(s, Z.t + 5e3, lat, lon).alt >= 10 });
    t += 12e5;
  }
  return out;
}

// ── Rok szkolny ───────────────────────────────────────────────
// Koniec zajęć: najbliższy piątek po 20 czerwca; wakacje od następnego dnia
function lastBell(y) { const d = new Date(y, 5, 21); while (d.getDay() !== 5) d.setDate(d.getDate() + 1); return d; }

G.ChronosLicz = { eclAt, eclipse, moon, phaseAfter, phaseName, parseTLE, issGeo, issLook, issPasses, sunAt, sunEq, gst, lastBell, n360 };
if (typeof module !== 'undefined') module.exports = G.ChronosLicz;
})(typeof window !== 'undefined' ? window : globalThis);
