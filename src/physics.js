/* Физическое ядро. Без DOM: работает на странице, в воркере и в node.
   Единицы G = c = M = 1, если не сказано иное. Метрика Керра–Ньюмана (a, Q), экваториальная плоскость для частиц. */
const BH = (() => {
  const C = {
    G: 6.6743e-11, c: 299792458, hbar: 1.054571817e-34, kB: 1.380649e-23,
    GMsun: 1.32712440018e20, sigma: 5.670374419e-8, sigmaT: 6.6524587e-29,
    mp: 1.67262192369e-27, lP: 1.616255e-35, pc: 3.0856775814914e16, AU: 1.495978707e11,
    yr: 3.15576e7, Rsun: 6.957e8, Rearth: 6.371e6, g0: 9.80665,
  };
  C.Msun = C.GMsun / C.G;
  C.rg = C.GMsun / (C.c * C.c);       // GM☉/c², м
  C.tg = C.rg / C.c;                  // GM☉/c³, с

  /* ---------- пространство-время ---------- */
  function spacetime(a = 0, Q = 0) {
    const d = Math.max(1 - a * a - Q * Q, 1e-9), s = Math.sqrt(d);
    return { a, Q, rp: 1 + s, rm: 1 - s, rEnd: (a === 0 && Q === 0) ? 0.03 : Math.max(0.03, (1 - s) + 0.015), rErgo: 1 + Math.sqrt(Math.max(1 - Q * Q, 0)) };
  }
  const delta = (s, r) => r * r - 2 * r + s.a * s.a + s.Q * s.Q;
  const omegaH = s => s.a / (s.rp * s.rp + s.a * s.a);
  const areaH = s => 4 * Math.PI * (s.rp * s.rp + s.a * s.a);
  const kappaH = s => (s.rp - s.rm) / (2 * (s.rp * s.rp + s.a * s.a));

  function rstar(s, r) {            // ∫(r²+a²)/Δ dr
    const q2 = s.Q * s.Q, dp = s.rp - s.rm;
    const A = 2 * s.rp - q2, B = 2 * s.rm - q2;
    return r + (A * Math.log(Math.abs(r - s.rp) + 1e-300) - (B === 0 ? 0 : B * Math.log(Math.abs(r - s.rm) + 1e-300))) / dp;
  }
  function fphi(s, r) {             // φ̃ − φ_BL = ∫ a/Δ dr
    if (s.a === 0) return 0;
    return s.a / (s.rp - s.rm) * Math.log(Math.abs((r - s.rp) / (r - s.rm)) + 1e-300);
  }

  /* ---------- первые интегралы ---------- */
  function radial(s, p, r) {        // R(r) = r⁴ ṙ²
    const a = s.a, r2 = r * r, D = r2 - 2 * r + a * a + s.Q * s.Q;
    const P = p.E * (r2 + a * a) - a * p.L - p.e * s.Q * r, la = p.L - a * p.E;
    return P * P - D * (p.mu * p.mu * r2 + la * la);
  }
  function accel(s, p, r) {         // r̈ = ½ d(R/r⁴)/dr
    const a = s.a, r2 = r * r, r4 = r2 * r2, D = r2 - 2 * r + a * a + s.Q * s.Q, dD = 2 * r - 2;
    const P = p.E * (r2 + a * a) - a * p.L - p.e * s.Q * r, dP = 2 * p.E * r - p.e * s.Q;
    const la = p.L - a * p.E, m2 = p.mu * p.mu;
    const K = m2 * r2 + la * la, dK = 2 * m2 * r;
    const R = P * P - D * K, dR = 2 * P * dP - dD * K - D * dK;
    return 0.5 * (dR / r4 - 4 * R / (r4 * r));
  }
  /* скорости в ингоинг-координатах (φ̃, v): регулярны на горизонте */
  const _rate = [0, 0];
  function rates(s, p, r, pr) {
    const a = s.a, r2 = r * r, D = r2 - 2 * r + a * a + s.Q * s.Q;
    const P = p.E * (r2 + a * a) - a * p.L - p.e * s.Q * r, la = p.L - a * p.E;
    const K = p.mu * p.mu * r2 + la * la, q = r2 * pr;
    const X = pr < 0 ? K / (P - q) : (P + q) / D;
    _rate[0] = (la + a * X) / r2;
    _rate[1] = (a * la + (r2 + a * a) * X) / r2;
    return _rate;
  }
  function stepSize(s, p, r, pr, eta) {
    return eta * r / (Math.abs(pr) + (Math.abs(p.L) + Math.abs(p.e * s.Q)) / r + 1 / Math.sqrt(r) + 1e-6);
  }

  function makeParticle(s, o) {
    const p = { mu: o.mu ?? 1, e: o.e ?? 0, E: o.E, L: o.L, r: o.r, phi: (o.phi ?? 0), tau: 0, n: 0, fate: 'flight', crossed: false, hist: null };
    const F = radial(s, p, p.r) / p.r ** 4;
    p.pr = o.pr !== undefined ? o.pr : (o.dir ?? -1) * Math.sqrt(Math.max(F, 0));
    p.v = o.v ?? p.r;                         // T = v − r стартует с нуля
    p.t0 = p.v - rstar(s, p.r);
    p.rmin = p.r; p.phi0 = p.phi; p.r0 = p.r;
    return p;
  }

  function advance(s, p, eta = 0.02) {        // один шаг RK4 по собственному времени (аффинному параметру)
    const h = stepSize(s, p, p.r, p.pr, eta);
    const r = p.r, u = p.pr;
    const a1 = accel(s, p, r);
    let rt = rates(s, p, r, u); const f1 = rt[0], v1 = rt[1];
    const r2 = r + .5 * h * u, u2 = u + .5 * h * a1, a2 = accel(s, p, r2);
    rt = rates(s, p, r2, u2); const f2 = rt[0], v2 = rt[1];
    const r3 = r + .5 * h * u2, u3 = u + .5 * h * a2, a3 = accel(s, p, r3);
    rt = rates(s, p, r3, u3); const f3 = rt[0], v3 = rt[1];
    const r4 = r + h * u3, u4 = u + h * a3, a4 = accel(s, p, r4);
    rt = rates(s, p, r4, u4); const f4 = rt[0], v4 = rt[1];
    p.r = r + h / 6 * (u + 2 * u2 + 2 * u3 + u4);
    p.pr = u + h / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
    p.phi += h / 6 * (f1 + 2 * f2 + 2 * f3 + f4);
    p.v += h / 6 * (v1 + 2 * v2 + 2 * v3 + v4);
    p.tau += h; p.n++;
    if (p.r < p.rmin) p.rmin = p.r;
    if (!p.crossed && p.r < s.rp) { p.crossed = true; p.tauH = p.tau; p.vH = p.v; }
    if (p.r <= s.rEnd) p.fate = 'end';
    return h;
  }
  const phiBL = (s, p) => p.phi - fphi(s, p.r);
  const tBL = (s, p) => p.v - rstar(s, p.r) - p.t0;
  const tEF = p => p.v - p.r;

  /* ---------- запуски ---------- */
  function fromInfinity(s, o) {               // параллельный пучок: v∞, прицельный параметр b (знак = знак L)
    const R = o.R ?? 60, mu = o.mu ?? 1, e = o.e ?? 0, vinf = mu === 0 ? 1 : o.vinf;
    const gam = mu === 0 ? 1 : 1 / Math.sqrt(1 - vinf * vinf);
    const E = gam, pinf = mu === 0 ? 1 : gam * vinf, L = o.b * pinf;
    const ang = o.side ?? Math.PI;             // откуда летит: азимут оси пучка
    const phi = ang + Math.asin(Math.max(-1, Math.min(1, o.b / R)));
    return makeParticle(s, { mu, e, E, L, r: R, phi: phi + fphi(s, R), dir: -1 });
  }
  function zamo(s, r) {                        // экваториальный нулевой наблюдатель
    const a = s.a, q2 = s.Q * s.Q, D = delta(s, r), A = (r * r + a * a) ** 2 - a * a * D;
    return { alpha: Math.sqrt(Math.max(D * r * r / A, 0)), omega: a * (2 * r - q2) / A, gpp: A / (r * r), D };
  }
  function launchLocal(s, o) {                 // локальная скорость (v_r̂, v_φ̂) в рамке ZAMO → E, L
    const z = zamo(s, o.r), mu = o.mu ?? 1, e = o.e ?? 0;
    let vr = o.vr, vp = o.vphi, sp = Math.hypot(vr, vp);
    if (mu === 0) { if (sp === 0) { vr = 1; sp = 1; } vr /= sp; vp /= sp; sp = 1; }
    else if (sp > 0.999) { vr *= .999 / sp; vp *= .999 / sp; sp = .999; }
    const gam = mu === 0 ? 1 : 1 / Math.sqrt(1 - sp * sp);
    const L = gam * vp * Math.sqrt(z.gpp), E = z.alpha * gam + z.omega * L + e * s.Q / o.r;
    return makeParticle(s, { mu, e, E, L, r: o.r, phi: o.phi ?? 0, dir: vr >= 0 ? 1 : -1 });
  }

  /* ---------- эффективный потенциал: E = V₊(r; L, μ, e) ---------- */
  function Vplus(s, r, L, mu = 1, e = 0) {
    const a = s.a, r2 = r * r, D = delta(s, r), S = r2 + a * a, W = a * L + e * s.Q * r;
    const A = S * S - D * a * a, B = S * W - D * a * L, Cc = W * W - D * (mu * mu * r2 + L * L);
    return (B + Math.sqrt(Math.max(B * B - A * Cc, 0))) / A;
  }

  /* ---------- круговые орбиты нейтральной частицы ---------- */
  function circular(s, r, sgn = 1) {
    const a = s.a, q2 = s.Q * s.Q, x = r - q2;
    if (x <= 0) return null;
    const ss = Math.sqrt(x) / (r * r), Om = sgn * ss / (1 + sgn * a * ss);
    const w = 2 / r - q2 / (r * r), gtt = -(1 - w), gtp = -a * w, gpp = r * r + a * a + a * a * w;
    const den = -gtt - 2 * Om * gtp - Om * Om * gpp;
    if (den <= 0) return null;
    const ut = 1 / Math.sqrt(den);
    return { Om, ut, E: -(gtt + Om * gtp) * ut, L: (gtp + Om * gpp) * ut };
  }
  function photonOrbit(s, sgn = 1) {            // r² − 3r + 2Q² + 2σa√(r−Q²) = 0
    const a = s.a, q2 = s.Q * s.Q, f = r => r * r - 3 * r + 2 * q2 + 2 * sgn * a * Math.sqrt(Math.max(r - q2, 0));
    let lo = s.rp, hi = 5; if (f(lo) > 0) lo = s.rp; // корень внешний
    for (let i = 0; i < 80; i++) { const m = .5 * (lo + hi); (f(m) < 0) ? lo = m : hi = m; }
    return .5 * (lo + hi);
  }
  function isco(s, sgn = 1) {                    // dE/dr = 0 на круговых орбитах
    const dE = r => { const h = 1e-5 * r, A = circular(s, r + h, sgn), B = circular(s, r - h, sgn); return A && B ? (A.E - B.E) / (2 * h) : -1; };
    let lo = photonOrbit(s, sgn) * (1 + 1e-6) + 1e-6, hi = 12;
    for (let i = 0; i < 70; i++) { const m = .5 * (lo + hi); (dE(m) < 0) ? lo = m : hi = m; }
    return .5 * (lo + hi);
  }
  function marginallyBound(s, sgn = 1) {         // E = 1 на нестабильной круговой орбите
    let lo = photonOrbit(s, sgn) + 1e-6, hi = isco(s, sgn);
    for (let i = 0; i < 70; i++) { const m = .5 * (lo + hi), c = circular(s, m, sgn); (!c || c.E > 1) ? lo = m : hi = m; }
    return .5 * (lo + hi);
  }
  function iscoBardeen(a) {                      // a > 0 — проградная, a < 0 — ретроградная
    const z = Math.abs(a), sgn = a >= 0 ? 1 : -1;
    const Z1 = 1 + Math.cbrt(1 - z * z) * (Math.cbrt(1 + z) + Math.cbrt(1 - z)), Z2 = Math.sqrt(3 * z * z + Z1 * Z1);
    return 3 + Z2 - sgn * Math.sqrt((3 - Z1) * (3 + Z1 + 2 * Z2));
  }
  const photonKerr = a => 2 * (1 + Math.cos(2 / 3 * Math.acos(-a)));   // a > 0 — проград.

  /* ---------- захват ---------- */
  function minRadialOut(s, p, rStart) {          // минимум R на (r₊, rStart), с уточнением
    const N = 500, lo = Math.log(s.rp * (1 + 1e-7)), hi = Math.log(rStart);
    let best = Infinity, bi = 0;
    for (let i = 0; i <= N; i++) { const r = Math.exp(lo + (hi - lo) * i / N), R = radial(s, p, r) / (r * r * r * r); if (R < best) { best = R; bi = i; } }
    let A = lo + (hi - lo) * Math.max(bi - 1, 0) / N, B = lo + (hi - lo) * Math.min(bi + 1, N) / N;
    const g = .618033988749895;
    for (let i = 0; i < 70; i++) {
      const x1 = B - g * (B - A), x2 = A + g * (B - A);
      const r1 = Math.exp(x1), r2 = Math.exp(x2);
      if (radial(s, p, r1) / r1 ** 4 < radial(s, p, r2) / r2 ** 4) B = x2; else A = x1;
    }
    const r = Math.exp(.5 * (A + B));
    return Math.min(best, radial(s, p, r) / r ** 4);
  }
  function isCaptured(s, E, L, mu = 1, e = 0, rStart = 400) {
    return minRadialOut(s, { E, L, mu, e }, rStart) > 0;
  }
  function criticalB(s, vinf, sign = 1, mu = 1, e = 0) {
    if (vinf >= 1) mu = 0;
    const gam = mu === 0 ? 1 : 1 / Math.sqrt(1 - vinf * vinf), pinf = mu === 0 ? 1 : gam * vinf;
    let lo = 0, hi = 4 / Math.max(vinf, .02) + 30;
    for (let i = 0; i < 60; i++) {
      const m = .5 * (lo + hi);
      isCaptured(s, gam, sign * m * pinf, mu, e, Math.max(400, hi * 6)) ? lo = m : hi = m;
    }
    return .5 * (lo + hi);
  }
  function bCritSchwarzschild(vinf) {            // замкнутая параметризация: V_max = E²
    if (vinf >= 1) return 3 * Math.sqrt(3);
    const gam2 = 1 / (1 - vinf * vinf), E = Math.sqrt(gam2);
    // решаем E²(r) = (r−2)²/(r(r−3)) на нестабильной ветви 3 < r < 6
    let lo = 3 + 1e-12, hi = 6;
    for (let i = 0; i < 90; i++) { const r = .5 * (lo + hi), e2 = (r - 2) ** 2 / (r * (r - 3)); (e2 > gam2) ? lo = r : hi = r; }
    const r = .5 * (lo + hi), L = Math.sqrt(r * r / (r - 3));
    return L / Math.sqrt(E * E - 1);
  }

  /* ---------- отклонение луча в Шварцшильде: эллиптические интегралы Дарвина ---------- */
  function carlsonRF(x, y, z) {
    for (let n = 0; n < 40; n++) {
      const l = Math.sqrt(x * y) + Math.sqrt(y * z) + Math.sqrt(z * x);
      x = .25 * (x + l); y = .25 * (y + l); z = .25 * (z + l);
      const A = (x + y + z) / 3, dx = (A - x) / A, dy = (A - y) / A, dz = (A - z) / A;
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) < 1e-9) {
        const e2 = dx * dy - dz * dz, e3 = dx * dy * dz;
        return (1 - e2 / 10 + e3 / 14 + e2 * e2 / 24 - 3 * e2 * e3 / 44) / Math.sqrt(A);
      }
    }
    return 1 / Math.sqrt((x + y + z) / 3);
  }
  const ellF = (phi, k2) => { const s = Math.sin(phi), c = Math.cos(phi); return s * carlsonRF(c * c, 1 - k2 * s * s, 1); };
  function periapsis(b) { return 2 * b / Math.sqrt(3) * Math.cos(Math.acos(-3 * Math.sqrt(3) / b) / 3); }
  function deflectionExact(b) {                  // b > 3√3
    const P = periapsis(b), Qq = Math.sqrt((P - 2) * (P + 6));
    const k2 = (Qq - P + 6) / (2 * Qq), s2 = (Qq - P + 2) / (Qq - P + 6);
    return 4 * Math.sqrt(P / Qq) * (ellF(Math.PI / 2, k2) - ellF(Math.asin(Math.sqrt(s2)), k2)) - Math.PI;
  }
  const deflectionWeak = b => 4 / b + 15 * Math.PI / (4 * b * b);
  const deflectionStrong = b => -Math.log(b / (3 * Math.sqrt(3)) - 1) + Math.log(216 * (7 - 4 * Math.sqrt(3))) - Math.PI;
  function deflectionODE(b, mu2OverL2 = 0) {     // u'' = −u + 3u² + μ²/L²
    let u = 0, w = 1 / b, phi = 0; const h0 = 0.0015;
    const acc = u => -u + 3 * u * u + mu2OverL2;
    for (let i = 0; i < 400000; i++) {
      const h = h0;
      const a1 = acc(u), u2 = u + .5 * h * w, w2 = w + .5 * h * a1, a2 = acc(u2), u3 = u + .5 * h * w2, w3 = w + .5 * h * a2, a3 = acc(u3), u4 = u + h * w3, w4 = w + h * a3, a4 = acc(u4);
      const un = u + h / 6 * (w + 2 * w2 + 2 * w3 + w4), wn = w + h / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
      if (un <= 0 && i > 0) { const fr = u / (u - un); return phi + fr * h - Math.PI; }
      if (un > 0.5) return Infinity;
      u = un; w = wn; phi += h;
    }
    return Infinity;
  }
  function scatter(s, o) {                       // полный прогон частицы из бесконечности: угол в BL, судьба
    const R = o.R ?? 3000;
    const p = fromInfinity(s, { ...o, R, side: 0 });
    const eta = o.eta ?? .03;
    for (let i = 0; i < 80000; i++) {
      advance(s, p, eta);
      if (p.crossed) return { fate: 'captured', rmin: p.rmin, p };
      if (p.r > R && p.pr > 0) break;
    }
    const b = o.b, swept = phiBL(s, p) - (p.phi0 - fphi(s, p.r0));
    const sgnL = Math.sign(p.L) || 1;
    const ang = swept * sgnL + 2 * Math.asin(Math.min(1, Math.abs(b) / R)) - Math.PI;
    return { fate: 'scattered', rmin: p.rmin, angle: ang, p };
  }

  /* ---------- диск Пейджа–Торна (табличный, годится для любого a, Q) ---------- */
  function diskTable(s, rOut = 400) {
    const rms = isco(s, 1), N = 500, lo = Math.log(rms), hi = Math.log(rOut), dl = (hi - lo) / (N - 1);
    const lr = new Float64Array(N), F = new Float64Array(N), LInf = new Float64Array(N);
    let I = 0, prevG = 0, prevR = rms, cum = 0, prevDL = 0;
    const circ = r => circular(s, r, 1);
    for (let i = 0; i < N; i++) {
      const r = Math.exp(lo + dl * i); lr[i] = lo + dl * i;
      const h = 1e-4 * r, c = circ(r), cp = circ(r + h), cm = circ(Math.max(r - h, rms * (1 + 1e-6))) || c;
      const hh = (r + h) - Math.max(r - h, rms * (1 + 1e-6));
      const dL = (cp.L - cm.L) / hh, dOm = (cp.Om - cm.Om) / hh, EmOL = c.E - c.Om * c.L;
      const G = EmOL * dL;
      if (i > 0) { I += .5 * (G + prevG) * (r - prevR); }
      prevG = G; prevR = r;
      F[i] = Math.max(-dOm / (EmOL * EmOL) * I / (4 * Math.PI * r), 0);
      const dl_ = 4 * Math.PI * r * c.E * F[i];
      if (i > 0) { cum += .5 * (dl_ + prevDL) * (r - Math.exp(lo + dl * (i - 1))); }
      prevDL = dl_; LInf[i] = cum;
    }
    let Fmax = 0, rPeak = rms; for (let i = 0; i < N; i++) if (F[i] > Fmax) { Fmax = F[i]; rPeak = Math.exp(lr[i]); }
    const flux = r => {
      if (r < rms) return 0; const x = (Math.log(r) - lo) / dl;
      if (x >= N - 1) return F[N - 1] * (rOut / r) ** 3;
      const i = Math.floor(x), f = x - i; return F[i] * (1 - f) + F[i + 1] * f;
    };
    const cT = (1 - F[N - 1] * 8 * Math.PI * rOut ** 3 / 3) * Math.sqrt(rOut);
    return { rms, flux, Fmax, rPeak, F, lr, N, Lcum: LInf[N - 1] + 1.5 / rOut - cT / rOut ** 1.5 };
  }
  function fluxLuminet(r) {                       // замкнутая формула при a = Q = 0
    const x = Math.sqrt(r), s3 = Math.sqrt(3), s6 = Math.sqrt(6);
    return 3 / (8 * Math.PI) / ((r - 3) * r ** 2.5) * (x - s6 + s3 / 2 * Math.log((x + s3) * (s6 - s3) / ((x - s3) * (s6 + s3))));
  }

  /* ---------- контур тени Керра–Ньюмана (Бардин) ---------- */
  function shadowCurve(s, thetaO, n = 480) {
    const a = s.a, st = Math.sin(thetaO), ct = Math.cos(thetaO), pts = [];
    if (Math.abs(a) < 1e-4) {
      const rp = photonOrbit(s, 1), D = delta(s, rp), bc = rp * rp / Math.sqrt(D);
      for (let i = 0; i <= n; i++) { const t = 2 * Math.PI * i / n; pts.push([bc * Math.cos(t), bc * Math.sin(t)]); }
      return pts;
    }
    const r1 = photonOrbit(s, 1), r2 = photonOrbit(s, -1), up = [], lo = [];
    for (let i = 0; i <= n; i++) {
      const r = r1 + (r2 - r1) * (1 - Math.cos(Math.PI * i / n)) / 2, D = delta(s, r);
      const P = 2 * r * D / (r - 1), K = 4 * r * r * D / ((r - 1) * (r - 1));
      const xi = (r * r + a * a - P) / a, eta = K - (xi - a) * (xi - a);
      const b2 = eta + a * a * ct * ct - xi * xi * ct * ct / (st * st);
      if (b2 < -1e-7) continue;
      const bb = Math.sqrt(Math.max(b2, 0));
      up.push([-xi / st, bb]); lo.push([-xi / st, -bb]);
    }
    return up.concat(lo.reverse());
  }

  /* ---------- луч в Керре–Ньюмане: время Мино, второй порядок ---------- */
  function cameraKN(s, ro, thO) {
    const a = s.a, q2 = s.Q * s.Q, st = Math.sin(thO), ct = Math.cos(thO), Sig = ro * ro + a * a * ct * ct, D = delta(s, ro);
    const A = (ro * ro + a * a) ** 2 - D * a * a * st * st;
    return { ro, thO, st, ct, Sig, D, A, alpha: Math.sqrt(Sig * D / A), omega: a * (2 * ro - q2) / A, gpp: A * st * st / Sig };
  }
  function traceKN(s, cam, nr, nth, nph, disk, eps = .045) {
    /* Обратный ход луча по времени Мино. Радиус заменён на u = 1/r: u'² = u⁴R — многочлен,
       ошибка второго порядка не масштабируется как r⁴ и луч не «отражается» на больших r. */
    const a = s.a, Z = a * a + s.Q * s.Q;
    const Lreal = Math.sqrt(cam.gpp) * (-nph), E = cam.alpha + cam.omega * Lreal, xi = Lreal / E;
    const pth = Math.sqrt(cam.Sig) * (-nth) / E;
    const eta = pth * pth - cam.ct * cam.ct * (a * a - xi * xi / (cam.st * cam.st));
    const K = eta + (xi - a) * (xi - a), A0 = a * a - a * xi;
    const c1 = 2 * A0 - K, c3 = 2 * A0 * A0 - 2 * K * Z;
    let u = 1 / cam.ro, w = -u * u * Math.sqrt(cam.Sig * cam.D) * nr / E, th = cam.thO, vth = -pth, ph = 0;
    const accU = u => u * (c1 + 3 * K * u + c3 * u * u);    // ½ d(u⁴R)/du
    const accT = t => { const sn = Math.sin(t), cs = Math.cos(t), sn2 = Math.max(sn * sn, 1e-6); return -sn * cs * a * a + xi * xi * cs / (sn === 0 ? 1e-3 : sn) / sn2; };
    const phd = (u, t) => { const r = 1 / u, D = r * r - 2 * r + Z, P = r * r + A0, sn = Math.sin(t); return -(xi / Math.max(sn * sn, 1e-6) - a + a * P / D); };
    const uFar = 1 / Math.max(cam.ro * 1.2, 300), uCap = 1 / (s.rp * 1.003);
    let cPrev = Math.cos(th), steps = 0;
    for (; steps < 4000; steps++) {
      const pd0 = phd(u, th);
      const h = eps / (Math.abs(w) / u + Math.abs(vth) + Math.abs(pd0) + .6 * u);
      const k1v = accU(u), k1w = accT(th);
      const u2 = u + .5 * h * w, w2 = w + .5 * h * k1v, t2 = th + .5 * h * vth, y2 = vth + .5 * h * k1w;
      const k2v = accU(u2), k2w = accT(t2), k2p = phd(u2, t2);
      const u3 = u + .5 * h * w2, w3 = w + .5 * h * k2v, t3 = th + .5 * h * y2, y3 = vth + .5 * h * k2w;
      const k3v = accU(u3), k3w = accT(t3), k3p = phd(u3, t3);
      const u4 = u + h * w3, w4 = w + h * k3v, t4 = th + h * y3, y4 = vth + h * k3w;
      const k4v = accU(u4), k4w = accT(t4), k4p = phd(u4, t4);
      const nu = u + h / 6 * (w + 2 * w2 + 2 * w3 + w4);
      const nw = w + h / 6 * (k1v + 2 * k2v + 2 * k3v + k4v);
      const nt = th + h / 6 * (vth + 2 * y2 + 2 * y3 + y4);
      const ny = vth + h / 6 * (k1w + 2 * k2w + 2 * k3w + k4w);
      ph += h / 6 * (pd0 + 2 * k2p + 2 * k3p + k4p);
      const cNew = Math.cos(nt);
      if (disk && cPrev * cNew < 0) {
        const f = cPrev / (cPrev - cNew), rh = 1 / (u + (nu - u) * f);
        if (rh >= disk.rIn && rh <= disk.rOut) return { fate: 2, r: rh, xi, phi: ph, steps };
      }
      cPrev = cNew; u = nu; w = nw; th = nt; vth = ny;
      if (u > uCap) return { fate: 0, xi, steps };
      if (u <= uFar && w < 0) return { fate: 1, th, phi: ph, xi, steps };
    }
    return { fate: 0, xi, steps };
  }
  /* сдвиг частоты: излучение с круговой орбиты диска, приём нулевым наблюдателем в камере */
  function gDisk(s, cam, r, xi) {
    const c = circular(s, r, 1);
    if (!c) return 1;
    return (1 - cam.omega * xi) / cam.alpha / (c.ut * (1 - c.Om * xi));
  }

  /* ---------- таблица лучей Шварцшильда (для быстрой картинки) ---------- */
  function lensLUT(ro, psiMax, NR = 1800) {
    const NP = 576, dphi = Math.PI / 96, sub = 5;
    const U = new Float32Array(NR * NP), end = new Float32Array(NR), fate = new Uint8Array(NR), bs = new Float32Array(NR);
    const uo = 1 / ro, fo = 1 - 2 * uo;
    for (let i = 0; i < NR; i++) {
      const psi = psiMax * (i + .5) / NR, h = dphi / sub;
      bs[i] = ro * Math.sin(psi) / Math.sqrt(fo);
      let u = uo, w = uo * Math.sqrt(fo) / Math.tan(psi), j = 0, phi = 0, fin = 1, phiEnd = NP * dphi;
      U[i * NP] = u;
      outer: for (j = 1; j < NP; j++) {
        for (let k = 0; k < sub; k++) {
          const a1 = 3 * u * u - u, u2 = u + .5 * h * w, w2 = w + .5 * h * a1, a2 = 3 * u2 * u2 - u2, u3 = u + .5 * h * w2, w3 = w + .5 * h * a2, a3 = 3 * u3 * u3 - u3, u4 = u + h * w3, w4 = w + h * a3, a4 = 3 * u4 * u4 - u4;
          const un = u + h / 6 * (w + 2 * w2 + 2 * w3 + w4), wn = w + h / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
          if (un <= 0) { phiEnd = phi + h * u / (u - un); fin = 1; U[i * NP + j] = 0; break outer; }
          if (un >= .5) { phiEnd = phi + h * (.5 - u) / (un - u); fin = 0; U[i * NP + j] = .5; break outer; }
          u = un; w = wn; phi += h;
        }
        U[i * NP + j] = u;
        if (j === NP - 1) { fin = 0; }
      }
      end[i] = phiEnd; fate[i] = fin;
    }
    return { ro, psiMax, NR, NP, dphi, U, end, fate, bs };
  }

  /* ---------- небо и цвет (общие для главного потока и воркера) ---------- */
  function makeSky(W = 2048, H = 1024) {
    const px = new Float32Array(W * H * 3);
    let seed = 20261102;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let y = 0; y < H; y++) {                // рассеянная полоса Млечного Пути + слабый фон
      const lat = (y + .5) / H * Math.PI - Math.PI / 2;
      for (let x = 0; x < W; x++) {
        const lon = x / W * 2 * Math.PI, band = Math.exp(-(((lat - .35 * Math.sin(lon)) / .22) ** 2));
        const i = (y * W + x) * 3, n = .0012 + .012 * band * (.7 + .3 * Math.sin(3 * lon + 1.3) * Math.cos(5 * lat));
        px[i] = n * 1.05; px[i + 1] = n * .95; px[i + 2] = n * 1.15;
      }
    }
    const put = (x, y, r, g, b, sz) => {
      const R = Math.ceil(sz * 2.2);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const yy = y + dy; if (yy < 0 || yy >= H) continue; const xx = (x + dx + W) % W;
        const w = Math.exp(-(dx * dx + dy * dy) / (sz * sz)), i = (yy * W + xx) * 3;
        px[i] += r * w; px[i + 1] += g * w; px[i + 2] += b * w;
      }
    };
    for (let k = 0; k < 9000; k++) {
      const z = rnd() * 2 - 1, lat = Math.asin(z), lon = rnd() * 2 * Math.PI;
      const x = Math.floor(lon / (2 * Math.PI) * W), y = Math.floor((lat + Math.PI / 2) / Math.PI * H);
      const mag = rnd() ** 9, br = .06 + 1.5 * mag, tint = rnd();
      const stretch = 1 / Math.max(Math.cos(lat), .15);
      const rr = tint < .3 ? [1, .78, .6] : tint < .7 ? [1, 1, 1] : [.7, .82, 1];
      put(x, y, rr[0] * br, rr[1] * br, rr[2] * br, (.55 + .9 * mag) * Math.min(stretch, 1.6));
    }
    return { W, H, px };
  }
  function skySample(sky, x, y, z, grid, out) {  // направление → цвет (линейный)
    const W = sky.W, H = sky.H;
    const lon = Math.atan2(y, x), lat = Math.asin(Math.max(-1, Math.min(1, z)));
    const fx = (lon / (2 * Math.PI) + 1) * W - .5, fy = Math.max(0, Math.min(H - 1.001, (lat + Math.PI / 2) / Math.PI * H - .5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, a0 = ((x0 % W) + W) % W, a1 = (a0 + 1) % W, b0 = y0 * W, b1 = (y0 + 1) * W, px = sky.px;
    for (let c = 0; c < 3; c++) out[c] = (px[(b0 + a0) * 3 + c] * (1 - tx) + px[(b0 + a1) * 3 + c] * tx) * (1 - ty) + (px[(b1 + a0) * 3 + c] * (1 - tx) + px[(b1 + a1) * 3 + c] * tx) * ty;
    if (grid) {
      const a = Math.abs(((lon + 7 * Math.PI) % (Math.PI / 6)) - Math.PI / 12), b = Math.abs(((lat + 7 * Math.PI) % (Math.PI / 6)) - Math.PI / 12);
      const w = Math.PI / 12 - .006 / Math.max(Math.cos(lat), .08);
      if (a > w || b > Math.PI / 12 - .006) { out[0] += .34; out[1] += .42; out[2] += .55; }
    }
    return out;
  }
  function blackbodyRGB(T, out) {                // приближение Таннера Хелланда, линейные значения
    const t = Math.max(1000, Math.min(40000, T)) / 100;
    let r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
    let g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    let b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    const lin = v => { v = Math.max(0, Math.min(255, v)) / 255; return v * v; };
    out[0] = lin(r); out[1] = lin(g); out[2] = lin(b);
    return out;
  }
  function diskColor(disk, r, g, rings, out) {
    const f = disk.table.flux(r) / disk.table.Fmax;
    const Te = disk.Tpeak * Math.pow(Math.max(f, 1e-6), .25), I = disk.gain * Math.pow(f, .6) * g * g * g * g;
    blackbodyRGB(Te * g, out);
    let k = 1 - Math.exp(-I);
    if (disk.rOut) { const t = Math.max(0, Math.min(1, (disk.rOut - r) / (.35 * disk.rOut))); k *= t * t * (3 - 2 * t); }
    if (rings) { const d = r % 5; if (d < .06 || d > 4.94) k = Math.max(k, .35); }
    out[0] *= k; out[1] *= k; out[2] *= k;
    return out;
  }
  const toSRGB = v => { v = v <= 0 ? 0 : v >= 1 ? 1 : v; return 255 * Math.sqrt(v); };

  /* ---------- сцена: камера, небо, галактика-источник ---------- */
  function makeScene(o) {
    const st = Math.sin(o.incl), ct = Math.cos(o.incl), ca = Math.cos(o.az), sa = Math.sin(o.az);
    const c = [st * ca, st * sa, ct], right = [-sa, ca, 0], up = [-ct * ca, -ct * sa, st];
    let src = null;
    if (o.src) {
      const b = o.beta, cb = Math.cos(b), sb = Math.sin(b);
      const d = [-c[0] * cb + up[0] * sb, -c[1] * cb + up[1] * sb, -c[2] * cb + up[2] * sb];
      const t2 = [-c[0] * -sb + up[0] * cb, -c[1] * -sb + up[1] * cb, -c[2] * -sb + up[2] * cb];
      src = { d, t1: right, t2 };
    }
    return { c, right, up, src, grid: o.grid };
  }
  function sceneSky(sky, sc, x, y, z, out) {
    skySample(sky, x, y, z, sc.grid, out);
    if (sc.src) {
      const S = sc.src, dot = x * S.d[0] + y * S.d[1] + z * S.d[2];
      if (dot > .75) {
        const px = (x * S.t1[0] + y * S.t1[1] + z * S.t1[2]) / dot, py = (x * S.t2[0] + y * S.t2[1] + z * S.t2[2]) / dot;
        const w = .55 * Math.exp(-(px * px / .0022 + py * py / .0007));
        if (w > 1e-3) {                     // цветовой градиент показывает чётность изображения
          const t = Math.max(0, Math.min(1, .5 + px / .1));
          out[0] += w * (1.7 * (1 - t) + .35 * t); out[1] += w * (1.0); out[2] += w * (.35 * (1 - t) + 1.9 * t);
        }
      }
    }
    return out;
  }

  /* ---------- порядковые оценки в СИ ---------- */
  function estimates(Msol, a = 0, Q = 0, DistPc = null, mdot = 1) {
    const s = spacetime(a, Q), m = Msol * C.Msun, rg = Msol * C.rg, tg = Msol * C.tg, c = C.c;
    const rIn = isco(s, 1), rOutRetro = isco(s, -1), cc = circular(s, rIn, 1), eff = 1 - cc.E;
    const Ledd = 4 * Math.PI * C.G * m * C.mp * c / C.sigmaT, Mdot = mdot * Ledd / (eff * c * c);
    const table = diskTable(s), tP = Math.pow(table.Fmax * Mdot * c * c / (rg * rg) / C.sigma, .25);
    const hawkT0 = C.hbar * c * c * c / (8 * Math.PI * C.G * m * C.kB);
    const kappa = kappaH(s), TH = C.hbar * c * kappa / (2 * Math.PI * C.kB * rg);
    const area = areaH(s) * rg * rg, Power = C.hbar * c ** 6 / (15360 * Math.PI * C.G ** 2 * m * m);
    const tEvap = 5120 * Math.PI * C.G ** 2 * m ** 3 / (C.hbar * c ** 4);
    const rs = 2 * rg, tide = 2 * C.G * m * 2 / (rs * rs * rs);
    const qnm = (1.5251 - 1.1568 * Math.pow(1 - Math.min(Math.abs(a), .9999), 0.1292)) / (2 * Math.PI * tg);
    const rB = rs, rho = m / (4 / 3 * Math.PI * rB ** 3);
    const bc = shadowDiameter(s) / 2;
    return {
      s, m, rg, tg, rs, rp: s.rp * rg, rm: s.rm * rg, rph: photonOrbit(s, 1) * rg, rphR: photonOrbit(s, -1) * rg,
      rErgo: s.rErgo * rg, risco: rIn * rg, riscoR: rOutRetro * rg, rmb: marginallyBound(s, 1) * rg,
      Tisco: 2 * Math.PI / cc.Om * tg, eff, area, rho, tide, Ledd, Mdot, Tdisk: tP, rPeak: table.rPeak * rg,
      TH, hawkT0, S: area / (4 * C.lP * C.lP), Power, tEvap, qnm, tauH: Math.PI * tg, tauHinf: 4 / 3 * tg,
      bc, thetaShadow: DistPc ? 2 * bc * rg / (DistPc * C.pc) : null, table,
      massTide: null,
    };
  }
  function shadowDiameter(s) {
    if (Math.abs(s.a) < 1e-4) { const r = photonOrbit(s, 1); return 2 * r * r / Math.sqrt(delta(s, r)); }
    const c = shadowCurve(s, Math.PI / 2, 300); let m = 0;
    for (const p of c) m = Math.max(m, Math.abs(p[1]));
    return 2 * m;
  }

  return {
    C, spacetime, delta, omegaH, areaH, kappaH, rstar, fphi, radial, accel, rates, makeParticle, advance, phiBL, tBL, tEF,
    fromInfinity, zamo, launchLocal, Vplus, circular, photonOrbit, isco, marginallyBound, iscoBardeen, photonKerr,
    minRadialOut, isCaptured, criticalB, bCritSchwarzschild, periapsis, deflectionExact, deflectionWeak, deflectionStrong, deflectionODE, scatter,
    ellF, diskTable, fluxLuminet, shadowCurve, shadowDiameter, cameraKN, traceKN, gDisk, lensLUT, makeSky, skySample, blackbodyRGB, diskColor, toSRGB, estimates, makeScene, sceneSky,
  };
})();
if (typeof module !== 'undefined') module.exports = BH;
