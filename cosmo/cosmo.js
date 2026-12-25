/* Космология: чистые расчёты без DOM. Метрика FLRW, уравнения Фридмана, расстояния, горизонты, рост структуры. */
const Cos = (() => {
  const PI = Math.PI;
  const K = {
    c: 299792458, G: 6.6743e-11, hbar: 1.054571817e-34, kB: 1.380649e-23, sigma: 5.670374419e-8, mp: 1.67262192369e-27,
    Mpc: 3.0856775814913673e22, ly: 9.4607304725808e15, Gyr: 3.15576e16, Msun: 1.98847e30, kpc: 3.0856775814913673e19, eV: 1.602176634e-19,
  };
  K.ckm = K.c / 1e3; K.GlyMpc = K.Mpc / (K.ly * 1e9);
  const PLANCK = { h: .6736, obh2: .02237, och2: .1200, mnu: .06, Neff: 3.046, T: 2.7255, w: -1 };

  /* ---------- массивное нейтрино: отношение плотности к безмассовому виду F(y), y = m a / kT_ν ---------- */
  const FD = (() => {
    const q = [], N = 2400; for (let i = 0; i < N; i++) q.push((i + .5) * 40 / N);
    const dq = 40 / N, den = q.reduce((s, x) => s + x * x * x / (Math.exp(x) + 1), 0) * dq;
    const ys = [], Fs = []; for (let k = 0; k <= 700; k++) { const y = Math.pow(10, -4 + 9 * k / 700); let s = 0; for (const x of q) s += x * x * Math.sqrt(x * x + y * y) / (Math.exp(x) + 1); ys.push(Math.log(y)); Fs.push(s * dq / den); }
    return y => { if (y <= 1e-4) return 1; const l = Math.log(y); if (l >= ys[700]) return Fs[700] * y / Math.exp(ys[700]); const t = (l - ys[0]) / (ys[1] - ys[0]), i = Math.floor(t), f = t - i; return Fs[i] * (1 - f) + Fs[i + 1] * f; };
  })();
  const kTnu = 1.67628e-4;                                    // эВ: (4/11)^{1/3}·kT_CMB при T = 2.7255 К
  const NU = .22710731766;                                    // (7/8)(4/11)^{4/3}

  /* ---------- модель ---------- */
  function model(p0 = {}) {
    const p = Object.assign({}, PLANCK, p0), h = p.h, H0 = 100 * h / (K.Mpc / 1e3);   // 1/с
    const rhoCrit = 3 * H0 * H0 / (8 * PI * K.G);
    const aRad = 4 * K.sigma / K.c, rhoGam = aRad * p.T ** 4 / (K.c * K.c), og = rhoGam / rhoCrit;
    const Nm = p.mnu > 0 ? 1.0153 : 0, Nml = p.Neff - Nm, y0 = p.mnu / (kTnu * p.T / 2.7255);
    const onu0 = Nm * og * NU * FD(y0);
    const Or = og * (1 + NU * Nml);
    const Om = p.Om !== undefined ? p.Om : (p.obh2 + p.och2) / (h * h) + onu0;
    const Ob = p.obh2 / (h * h), Ocb = Om - onu0;
    const OL = p.OL !== undefined ? p.OL : 1 - Om - Or;
    const Ok = 1 - Om - OL - Or, w = p.w;
    const E2 = a => Ocb / (a * a * a) + Or / (a * a * a * a) + (Nm ? Nm * og * NU * FD(y0 * a) / (a * a * a * a) : 0) + OL * Math.pow(a, -3 * (1 + w)) + Ok / (a * a);
    const m = { p, h, H0, rhoCrit, og, Or, Om, Ob, Ocb, onu0, OL, Ok, w, E2, Nml, Nm };
    m.Hz = z => H0 * Math.sqrt(E2(1 / (1 + z)));
    m.dH = K.ckm / (100 * h);                                 // c/H0, Мпк
    build(m);
    return m;
  }
  /* Накопленные интегралы на сетке ln a: время, конформное расстояние, звуковой горизонт. */
  function build(m) {
    const lo = Math.log(1e-9), hi = Math.log(1e3), N = 9000, dl = (hi - lo) / N;
    const la = new Float64Array(N + 1), t = new Float64Array(N + 1), eta = new Float64Array(N + 1), rs = new Float64Array(N + 1);
    const R0 = 3 * m.Ob / (4 * m.og);                         // R = 3ρ_b/4ρ_γ = R0·a
    let ok = true, maxA = Math.exp(hi);
    const f = l => { const a = Math.exp(l), E2 = m.E2(a); if (!(E2 > 0)) return null; const E = Math.sqrt(E2); return [1 / E, 1 / (a * E), 1 / (a * E) / Math.sqrt(3 * (1 + R0 * a))]; };
    // начальные значения в эпоху излучения: E ≈ √Or/a²
    const a0 = Math.exp(lo), sr = Math.sqrt(m.Or);
    t[0] = a0 * a0 / (2 * sr); eta[0] = a0 / sr; rs[0] = eta[0] / Math.sqrt(3); la[0] = lo;
    let prev = f(lo);
    for (let i = 1; i <= N; i++) {
      const l = lo + dl * i, mid = f(l - dl / 2), cur = f(l); la[i] = l;
      if (!prev || !mid || !cur) { ok = false; maxA = Math.exp(l - dl); for (let j = i; j <= N; j++) { la[j] = lo + dl * j; t[j] = NaN; eta[j] = NaN; rs[j] = NaN; } break; }
      t[i] = t[i - 1] + dl / 6 * (prev[0] + 4 * mid[0] + cur[0]);
      eta[i] = eta[i - 1] + dl / 6 * (prev[1] + 4 * mid[1] + cur[1]);
      rs[i] = rs[i - 1] + dl / 6 * (prev[2] + 4 * mid[2] + cur[2]);
      prev = cur;
    }
    const at = (arr, a) => { const x = (Math.log(a) - lo) / dl, i = Math.max(0, Math.min(N - 1, Math.floor(x))), fr = x - i; return arr[i] * (1 - fr) + arr[i + 1] * fr; };
    m.tab = { la, t, eta, rs, lo, dl, N };
    m.tOf = a => at(t, a) / m.H0;                              // с
    m.etaOf = a => at(eta, a) * m.dH;                          // Мпк (сопутствующее c∫dt/a)
    m.rsOf = a => at(rs, a) * m.dH;
    m.expandsForever = ok;
    m.age = m.tOf(1) / K.Gyr;
    m.chi = z => m.etaOf(1) - m.etaOf(1 / (1 + z));
    m.DM = z => { const x = m.chi(z); if (Math.abs(m.Ok) < 1e-8) return x; const R = m.dH / Math.sqrt(Math.abs(m.Ok)); return m.Ok > 0 ? R * Math.sinh(x / R) : R * Math.sin(x / R); };
    m.DH = z => K.ckm / (m.Hz(z) * K.Mpc / 1e3);
    m.DV = z => Math.cbrt(z * m.DM(z) ** 2 * m.DH(z));
    m.DL = z => (1 + z) * m.DM(z);
    m.DA = z => m.DM(z) / (1 + z);
    m.particleHorizon = m.etaOf(1);
    if (ok && m.OL > 0 && m.w < -1 / 3) {
      const aM = Math.exp(hi), H = Math.sqrt(m.E2(aM)), w = m.w;
      const tail = m.dH / (aM * H) / (-(1 + 3 * w) / 2);          // ∫ da/(a²E) при E ∝ a^{-3(1+w)/2}
      m.eventHorizon = m.etaOf(aM) + tail - m.etaOf(1);
    } else m.eventHorizon = Infinity;
    return m;
  }

  /* ---------- рекомбинация и эпоха отрыва: подгонки Ху–Сугиямы и Айзенштейна–Ху ---------- */
  function zStar(obh2, omh2) {
    const g1 = .0783 * Math.pow(obh2, -.238) / (1 + 39.5 * Math.pow(obh2, .763)), g2 = .560 / (1 + 21.1 * Math.pow(obh2, 1.81));
    return 1048 * (1 + .00124 * Math.pow(obh2, -.738)) * (1 + g1 * Math.pow(omh2, g2));
  }
  function zDrag(obh2, omh2) {
    const b1 = .313 * Math.pow(omh2, -.419) * (1 + .607 * Math.pow(omh2, .674)), b2 = .238 * Math.pow(omh2, .223);
    return 1291 * Math.pow(omh2, .251) / (1 + .659 * Math.pow(omh2, .828)) * (1 + b1 * Math.pow(obh2, b2));
  }

  /* ---------- рост возмущений: D″ + (2 + dlnH/dlna) D′ − (3/2) Ω_m(a) D = 0 по ln a ---------- */
  function growth(m, noRad = false) {
    const lo = Math.log(1e-3), hi = Math.log(1), N = 3000, dl = (hi - lo) / N;
    const E2 = noRad ? (a => (m.Ocb + m.onu0) / (a * a * a) + m.OL * Math.pow(a, -3 * (1 + m.w)) + (1 - m.Om - m.OL) / (a * a)) : m.E2, Ocb = noRad ? m.Om : m.Ocb;
    const dlnH = l => { const e = 1e-4; return (Math.log(E2(Math.exp(l + e))) - Math.log(E2(Math.exp(l - e)))) / (4 * e); };
    const Omf = l => { const a = Math.exp(l); return Ocb / (a * a * a) / E2(a); };
    const rhs = (l, D, V) => [V, -(2 + dlnH(l)) * V + 1.5 * Omf(l) * D];
    let D = Math.exp(lo), V = D; const La = [lo], Ds = [D], Fs = [1];
    for (let i = 0; i < N; i++) {
      const l = lo + dl * i, k1 = rhs(l, D, V), k2 = rhs(l + dl / 2, D + dl / 2 * k1[0], V + dl / 2 * k1[1]), k3 = rhs(l + dl / 2, D + dl / 2 * k2[0], V + dl / 2 * k2[1]), k4 = rhs(l + dl, D + dl * k3[0], V + dl * k3[1]);
      D += dl / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); V += dl / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      La.push(l + dl); Ds.push(D); Fs.push(V / D);
    }
    const D1 = Ds[N];
    return { D: a => { const x = (Math.log(a) - lo) / dl; if (x <= 0) return a / D1; const i = Math.min(N - 1, Math.floor(x)), f = x - i; return (Ds[i] * (1 - f) + Ds[i + 1] * f) / D1; }, f0: Fs[N], g0: D1, La, Ds: Ds.map(d => d / D1), Fs };
  }
  const cptGrowth = (Om, OL) => 2.5 * Om / (Math.pow(Om, 4 / 7) - OL + (1 + Om / 2) * (1 + OL / 70));   // Кэрролл–Пресс–Тёрнер

  /* ---------- судьба: ä/a = −(H0²/2) Σ Ω_i (1+3w_i) a^{−3(1+w_i)}, интегрируем назад и вперёд ---------- */
  function fate(p) {                                         // p: { Om, OL, Or, w } без размерностей, время в 1/H0
    const Om = p.Om, OL = p.OL, Or = p.Or || 0, w = p.w ?? -1, Ok = 1 - Om - OL - Or;
    const acc = a => -.5 * (Om / (a * a) + 2 * Or / (a * a * a) + OL * (1 + 3 * w) * Math.pow(a, -2 - 3 * w));
    const E2 = a => Om / (a * a * a) + Or / (a ** 4) + OL * Math.pow(a, -3 * (1 + w)) + Ok / (a * a);
    const run = dir => {
      let a = 1, v = 1, t = 0, end = 'open'; const pts = [[0, 1]];
      for (let i = 0; i < 400000; i++) {
        const h = dir * Math.min(.002, .002 * a / Math.max(Math.abs(v), 1e-3));
        const k1a = v, k1v = acc(a), k2a = v + h / 2 * k1v, k2v = acc(a + h / 2 * k1a), k3a = v + h / 2 * k2v, k3v = acc(a + h / 2 * k2a), k4a = v + h * k3v, k4v = acc(a + h * k3a);
        a += h / 6 * (k1a + 2 * k2a + 2 * k3a + k4a); v += h / 6 * (k1v + 2 * k2v + 2 * k3v + k4v); t += h;
        if (i % 20 === 0) pts.push([t, a]);
        if (a <= 1e-3) { end = dir < 0 ? 'bang' : 'crunch'; pts.push([t, Math.max(a, 0)]); break; }
        if (w < -1 && OL > 0 && a > 1e4 && dir > 0) { t += 2 / (3 * Math.abs(1 + w)) * a / v; end = 'rip'; pts.push([t, a]); break; }   // остаток до разрыва при доминировании энергии
        if (dir < 0 && v < 0) { end = 'bounce'; pts.push([t, a]); break; }
        if (Math.abs(t) > 12 || a > 1e8) { end = dir < 0 ? 'open' : 'forever'; break; }
      }
      return { pts, end, t };
    };
    if (E2(1) <= 0) return { bad: true };
    const back = run(-1), fwd = run(1);
    // строгие признаки по уравнению энергии: где E² обращается в ноль, там поворот
    const noBang = (() => { for (let a = 1; a > 1e-4; a *= .995) if (E2(a) <= 0) return true; return false; })();
    const recollapse = (() => { for (let a = 1; a < 1e5; a *= 1.005) if (E2(a) <= 0) return true; return false; })();
    return { back, fwd, noBang, recollapse, age: noBang ? Infinity : -back.t };
  }
  /* Классические границы на плоскости (Ω_m, Ω_Λ) при Ω_r = 0. */
  function foreverBoundary(Om) {                              // выше — расширение навсегда
    if (Om <= 1) return 0;
    return 4 * Om * Math.pow(Math.cos(Math.acos((1 - Om) / Om) / 3 + 4 * PI / 3), 3);
  }
  function noBangBoundary(Om) {                               // выше — нет Большого взрыва (отскок)
    const x = (1 - Om) / Om;
    if (Om <= .5) return 4 * Om * Math.pow(Math.cosh(Math.acosh(x) / 3), 3);
    return 4 * Om * Math.pow(Math.cos(Math.acos(x) / 3), 3);
  }

  /* ---------- данные DESI DR1 BAO (2024) ---------- */
  const DESI = [
    { n: 'BGS', z: .295, kind: 'DV', v: 7.93, e: .15 },
    { n: 'LRG1', z: .510, kind: 'DM', v: 13.62, e: .25 }, { n: 'LRG1', z: .510, kind: 'DH', v: 20.98, e: .61 },
    { n: 'LRG2', z: .706, kind: 'DM', v: 16.85, e: .32 }, { n: 'LRG2', z: .706, kind: 'DH', v: 20.08, e: .60 },
    { n: 'LRG+ELG', z: .930, kind: 'DM', v: 21.71, e: .28 }, { n: 'LRG+ELG', z: .930, kind: 'DH', v: 17.88, e: .35 },
    { n: 'ELG', z: 1.317, kind: 'DM', v: 27.79, e: .69 }, { n: 'ELG', z: 1.317, kind: 'DH', v: 13.82, e: .42 },
    { n: 'QSO', z: 1.491, kind: 'DV', v: 26.07, e: .67 },
    { n: 'Lyα', z: 2.330, kind: 'DM', v: 39.71, e: .94 }, { n: 'Lyα', z: 2.330, kind: 'DH', v: 8.52, e: .17 },
  ];
  /* Безразмерные D/(c/H0) для модели без радиации: быстрый расчёт для сетки. */
  function shapes(Om, OL, zs, zStarV = 1089.92, Or = 9.1e-5) {
    const Ok = 1 - Om - OL - Or, zmax = Math.max(...zs, zStarV), N = 4000, out = {};
    const E = z => { const a = 1 + z, e2 = Om * a * a * a + Or * a ** 4 + OL + Ok * a * a; return e2 > 0 ? Math.sqrt(e2) : NaN; };
    const u = s => Math.expm1(s * Math.log1p(zmax));        // неравномерная сетка: гуще при малых z
    let chi = 0, zp = 0; const tab = [[0, 0]];
    for (let i = 1; i <= N; i++) { const z = u(i / N), zm = .5 * (z + zp); const e = E(zm); if (!(e > 0)) return null; chi += (z - zp) / e; tab.push([z, chi]); zp = z; }
    const chiAt = z => { let lo = 0, hi = N; while (hi - lo > 1) { const mid = (lo + hi) >> 1; tab[mid][0] <= z ? lo = mid : hi = mid; } const f = (z - tab[lo][0]) / (tab[hi][0] - tab[lo][0]); return tab[lo][1] * (1 - f) + tab[hi][1] * f; };
    const DM = z => { const x = chiAt(z); if (Math.abs(Ok) < 1e-8) return x; const s = Math.sqrt(Math.abs(Ok)); return Ok > 0 ? Math.sinh(s * x) / s : Math.sin(s * x) / s; };
    return { DM, DH: z => 1 / E(z), DV: z => Math.cbrt(z * DM(z) ** 2 / E(z)), R: Math.sqrt(Om) * DM(zStarV), Ok };
  }
  /* χ² BAO с профилированием по A = c/(H0 r_d), который входит линейно. */
  function baoChi2(Om, OL, data = DESI) {
    const s = shapes(Om, OL, data.map(d => d.z)); if (!s) return null;
    let sff = 0, sfd = 0, sdd = 0; const f = data.map(d => s[d.kind](d.z));
    if (f.some(v => !isFinite(v))) return null;
    data.forEach((d, i) => { const w = 1 / (d.e * d.e); sff += w * f[i] * f[i]; sfd += w * f[i] * d.v; sdd += w * d.v * d.v; });
    const A = sfd / sff; return { chi2: sdd - sfd * sfd / sff, A, s };
  }
  const CMB_R = { v: 1.7502, e: .0046 };                      // сжатое правдоподобие Planck 2018
  function cmbChi2(Om, OL) { const s = shapes(Om, OL, [1]); if (!s || !isFinite(s.R)) return null; return ((s.R - CMB_R.v) / CMB_R.e) ** 2; }

  /* ---------- кривые вращения: экспоненциальный диск Фримена, балдж Хернквиста, гало NFW ---------- */
  function besselI0(x) { const t = x / 3.75; if (x < 3.75) { const y = t * t; return 1 + y * (3.5156229 + y * (3.0899424 + y * (1.2067492 + y * (.2659732 + y * (.0360768 + y * .0045813))))); } const y = 3.75 / x; return Math.exp(x) / Math.sqrt(x) * (.39894228 + y * (.01328592 + y * (.00225319 + y * (-.00157565 + y * (.00916281 + y * (-.02057706 + y * (.02635537 + y * (-.01647633 + y * .00392377)))))))); }
  function besselI1(x) { const t = x / 3.75; if (x < 3.75) { const y = t * t; return x * (.5 + y * (.87890594 + y * (.51498869 + y * (.15084934 + y * (.02658733 + y * (.00301532 + y * .00032411)))))); } const y = 3.75 / x; return Math.exp(x) / Math.sqrt(x) * (.39894228 + y * (-.03988024 + y * (-.00362018 + y * (.00163801 + y * (-.01031555 + y * (.02282967 + y * (-.02895312 + y * (.01787654 - y * .00420059)))))))); }
  function besselK0(x) { if (x <= 2) { const y = x * x / 4; return -Math.log(x / 2) * besselI0(x) + (-.57721566 + y * (.42278420 + y * (.23069756 + y * (.03488590 + y * (.00262698 + y * (.00010750 + y * .0000074)))))); } const y = 2 / x; return Math.exp(-x) / Math.sqrt(x) * (1.25331414 + y * (-.07832358 + y * (.02189568 + y * (-.01062446 + y * (.00587872 + y * (-.00251540 + y * .00053208)))))); }
  function besselK1(x) { if (x <= 2) { const y = x * x / 4; return Math.log(x / 2) * besselI1(x) + (1 / x) * (1 + y * (.15443144 + y * (-.67278579 + y * (-.18156897 + y * (-.01919402 + y * (-.00110404 - y * .00004686)))))); } const y = 2 / x; return Math.exp(-x) / Math.sqrt(x) * (1.25331414 + y * (.23498619 + y * (-.03655620 + y * (.01504268 + y * (-.00780353 + y * (.00325614 - y * .00068245)))))); }
  const Gk = K.G * K.Msun / K.kpc / 1e6;                      // G в (км/с)²·кпк/M☉
  function vDisk(R, Md, Rd) { const y = R / (2 * Rd); if (y < 1e-6) return 0; return Math.sqrt(Math.max(0, 2 * Gk * Md / Rd * y * y * (besselI0(y) * besselK0(y) - besselI1(y) * besselK1(y)))); }
  const vBulge = (R, Mb, ab) => Math.sqrt(Gk * Mb * R / ((R + ab) ** 2));
  function vNFW(R, M200, c, rhoCrit) {                        // rhoCrit в M☉/кпк³
    const r200 = Math.cbrt(3 * M200 / (4 * PI * 200 * rhoCrit)), x = R / r200, mu = t => Math.log(1 + t) - t / (1 + t);
    return Math.sqrt(Gk * M200 / R * mu(c * x) / mu(c));
  }
  const eilers = R => 229.0 - 1.7 * (R - 8.122);              // Эйлерс и др. (2019), 5–25 кпк

  /* ---------- двумерное БПФ ---------- */
  function fft1(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = 2 * PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  function fft2(re, im, n, inv) {
    const r = new Float64Array(n), c = new Float64Array(n);
    for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) { r[x] = re[y * n + x]; c[x] = im[y * n + x]; } fft1(r, c, inv); for (let x = 0; x < n; x++) { re[y * n + x] = r[x]; im[y * n + x] = c[x]; } }
    for (let x = 0; x < n; x++) { for (let y = 0; y < n; y++) { r[y] = re[y * n + x]; c[y] = im[y * n + x]; } fft1(r, c, inv); for (let y = 0; y < n; y++) { re[y * n + x] = r[y]; im[y * n + x] = c[y]; } }
  }
  function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function gauss(r) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * PI * v); }
  const bbks = q => Math.log(1 + 2.34 * q) / (2.34 * q) * Math.pow(1 + 3.89 * q + (16.1 * q) ** 2 + (5.46 * q) ** 3 + (6.71 * q) ** 4, -.25);
  /* Гауссово поле на квадрате L×L Мпк: двумерная игрушка со спектром P(k) ∝ k·T²(k). Возвращает δ и смещения Зельдовича. */
  function zeldovich(n, L, Gam, seed = 7) {
    const re = new Float64Array(n * n), im = new Float64Array(n * n), r = rng(seed);
    for (let i = 0; i < n * n; i++) re[i] = gauss(r);
    fft2(re, im, n, false);
    const sx = [new Float64Array(n * n), new Float64Array(n * n)], sy = [new Float64Array(n * n), new Float64Array(n * n)], dr = new Float64Array(n * n), di = new Float64Array(n * n);
    const kf = 2 * PI / L;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const kx = (i <= n / 2 ? i : i - n) * kf, ky = (j <= n / 2 ? j : j - n) * kf, k = Math.hypot(kx, ky), id = j * n + i;
      if (k === 0) continue;
      const T = bbks(k / Gam), amp = Math.sqrt(k * T * T) * Math.exp(-((k * 1.2) ** 2) / 2);
      const a = re[id] * amp, b = im[id] * amp; dr[id] = a; di[id] = b;
      // s_k = i k δ_k / k²
      sx[0][id] = -kx / (k * k) * b; sx[1][id] = kx / (k * k) * a; sy[0][id] = -ky / (k * k) * b; sy[1][id] = ky / (k * k) * a;
    }
    fft2(dr, di, n, true); fft2(sx[0], sx[1], n, true); fft2(sy[0], sy[1], n, true);
    let v = 0; for (let i = 0; i < n * n; i++) v += dr[i] * dr[i]; const s = 1 / Math.sqrt(v / (n * n));
    for (let i = 0; i < n * n; i++) { dr[i] *= s; sx[0][i] *= s; sy[0][i] *= s; }
    return { n, L, delta: dr, dx: sx[0], dy: sy[0] };
  }

  return { K, PLANCK, FD, model, zStar, zDrag, growth, cptGrowth, fate, foreverBoundary, noBangBoundary, DESI, shapes, baoChi2, CMB_R, cmbChi2, vDisk, vBulge, vNFW, eilers, besselI0, besselK0, fft1, fft2, rng, gauss, bbks, zeldovich };
})();
if (typeof module !== 'undefined') module.exports = Cos;
