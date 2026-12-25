/* Излучение Хокинга и системы отсчёта: чистые расчёты без DOM. G = ħ = c = k = M = 1. */
const Hawk = (() => {
  const PI = Math.PI;
  /* ---------- потенциалы Редже–Уилера и Чандрасекара–Детвайлера ---------- */
  function potential(s, l, r) {
    const f = 1 - 2 / r;
    if (s === .5) { const lam = l + .5, sf = Math.sqrt(Math.max(f, 0)); return lam * lam * f / (r * r) + lam * sf * (3 / (r * r * r) - 1 / (r * r)); }
    return f * (l * (l + 1) / (r * r) + (1 - s * s) * 2 / (r * r * r));
  }
  const nuOf = (s, l) => s === .5 ? l - .5 : l;            // порядок центробежного хвоста ν(ν+1)/r²
  const rs = r => r + 2 * Math.log(Math.abs(r / 2 - 1));
  /* Коэффициент прохождения: волна уходит в горизонт с единичной амплитудой, сшивка с асимптотикой Ханкеля. */
  function greybody(s, l, w) {
    const nu = nuOf(s, l), rFar = Math.max(300, (40 * (nu + 1) * (nu + 1) + 40) / w);
    let r = 2 * (1 + 1e-7), x = rs(r), n = 0;
    /* У горизонта V ∝ e^{p r*}: p = 1/2, для спина ½ p = 1/4 (V ∝ √f). Без поправки первого порядка
       ψ = e^{−iωr*}(1 + C e^{p r*}) начальное условие портит малые частоты: нейтрино давало σ на 0.9 % выше предела. */
    const p0 = s === .5 ? .25 : .5, V0 = potential(s, l, r), den = p0 * p0 * p0 * p0 + 4 * w * w * p0 * p0, Cr = V0 * p0 * p0 / den, Ci = V0 * 2 * w * p0 / den;
    const cs = Math.cos(w * x), sn = Math.sin(w * x), e1r = 1 + Cr, e1i = Ci, dr0 = w * e1i + p0 * Cr, di0 = -w * e1r + p0 * Ci;   // скобки ψ и ψ′
    let a = cs * e1r + sn * e1i, b = cs * e1i - sn * e1r, da = cs * dr0 + sn * di0, db = cs * di0 - sn * dr0;
    const ac = rr => potential(s, l, rr) - w * w, fr = rr => 1 - 2 / rr;
    while (r < rFar && n++ < 400000) {
      const h = Math.min(.08 / w, .1 * Math.max(1, (r - 2) * .6));
      const k1r = fr(r), q1 = ac(r);
      const r2 = r + .5 * h * k1r, q2 = ac(r2), k2r = fr(r2);
      const a2 = a + .5 * h * da, b2 = b + .5 * h * db, da2 = da + .5 * h * q1 * a, db2 = db + .5 * h * q1 * b;
      const r3 = r + .5 * h * k2r, q3 = ac(r3), k3r = fr(r3);
      const a3 = a + .5 * h * da2, b3 = b + .5 * h * db2, da3 = da + .5 * h * q2 * a2, db3 = db + .5 * h * q2 * b2;
      const r4 = r + h * k3r, q4 = ac(r4), k4r = fr(r4);
      const a4 = a + h * da3, b4 = b + h * db3, da4 = da + h * q3 * a3, db4 = db + h * q3 * b3;
      const a0 = a, b0 = b;
      a = a0 + h / 6 * (da + 2 * da2 + 2 * da3 + da4); b = b0 + h / 6 * (db + 2 * db2 + 2 * db3 + db4);
      da += h / 6 * (q1 * a0 + 2 * q2 * a2 + 2 * q3 * a3 + q4 * a4);
      db += h / 6 * (q1 * b0 + 2 * q2 * b2 + 2 * q3 * b3 + q4 * b4);
      r += h / 6 * (k1r + 2 * k2r + 2 * k3r + k4r); x += h;
    }
    return match(a, b, da, db, x, w, nu);
  }
  function match(a, b, da, db, x, w, nu) {
    // u⁺ = e^{iy} Σ c_k (i/2y)^k, y = ωx
    const y = w * x; let sr = 0, si = 0, dr = 0, di = 0, ck = 1, tr = 1, ti = 0;
    for (let k = 0; k <= 6; k++) {
      sr += ck * tr; si += ck * ti;
      dr += ck * tr * (-k / y); di += ck * ti * (-k / y);        // d/dy (i/2y)^k = −k/y · (i/2y)^k
      const nr = -ti / (2 * y), ni = tr / (2 * y); tr = nr; ti = ni;
      ck *= (nu * (nu + 1) - k * (k + 1)) / (k + 1);
    }
    const ce = Math.cos(y), se = Math.sin(y);
    const ur = ce * sr - se * si, ui = ce * si + se * sr;             // u⁺
    const pr = dr - si, pi = di + sr;                                 // S' + iS
    const upr = w * (ce * pr - se * pi), upi = w * (ce * pi + se * pr); // du⁺/dx
    // ψ = A u⁻ + B u⁺, W(u⁻,u⁺) = u⁻u⁺' − u⁻'u⁺
    const WI = 2 * (ur * upi - ui * upr);                             // W чисто мнимая
    const Anr = a * upr - b * upi - (da * ur - db * ui), Ani = a * upi + b * upr - (da * ui + db * ur);
    const Bnr = ur * da + ui * db - (upr * a + upi * b), Bni = ur * db - ui * da - (upr * b - upi * a);
    const A2 = (Anr * Anr + Ani * Ani) / (WI * WI), B2 = (Bnr * Bnr + Bni * Bni) / (WI * WI);
    return { T: 1 / A2, A2, B2, flux: A2 - B2 - 1 };
  }

  /* ---------- таблицы по спинам ---------- */
  const lmin = s => s === .5 ? .5 : s;
  const hel = s => (s === 1 || s === 2) ? 2 : 1;           // спиральности; нейтрино считаем на одно состояние
  const stat = s => (s === .5 ? 1 : -1);                   // +1 Ферми, −1 Бозе
  const cache = new Map();
  function spinTable(s) {
    if (cache.has(s)) return cache.get(s);
    const W = []; for (let w = .005; w <= 1.25; w *= 1.05) W.push(w);
    const ls = []; for (let i = 0, l = lmin(s); i < 9; i++, l++) ls.push(l);
    const G = ls.map(l => W.map(w => greybody(s, l, w).T));
    const dN = W.map((w, i) => { let t = 0; ls.forEach((l, k) => { t += (2 * l + 1) * G[k][i]; }); return hel(s) * t / (Math.exp(8 * PI * w) + stat(s)) / (2 * PI); });
    let P = 0, N = 0, Eav = 0;
    for (let i = 1; i < W.length; i++) { const dw = W[i] - W[i - 1]; N += .5 * (dN[i] + dN[i - 1]) * dw; P += .5 * (dN[i] * W[i] + dN[i - 1] * W[i - 1]) * dw; }
    const sigma = W.map((w, i) => { let t = 0; ls.forEach((l, k) => { t += (2 * l + 1) * G[k][i]; }); return PI * t / (w * w); });
    const tb = { s, W, ls, G, dN, P, N, sigma, mean: P / N };
    cache.set(s, tb); return tb;
  }
  /* Выборка кванта отбором с весами. Предложение ∝ n(ω)(2l+1) g(ω) dω, принятие Γ_l/g(ω), где g = max Γ_l при этой частоте.
     Произведение равно n(ω)(2l+1)Γ_l dω, то есть точно dN/dω: моды, которые почти не проходят, лишь прорежены, чтобы не тратить попытки.
     Веса dω — те же трапеции, что в интеграле P и N; моды l ≳ 3√3 Mω + 1 отброшены (там Γ ≪ 1). */
  function sampler(s) {
    const t = spinTable(s), nL = t.ls.length, W = t.W, nW = W.length;
    const kMax = w => Math.min(nL - 1, Math.ceil(3 * Math.sqrt(3) * w) + 1);
    const wsum = [], gmax = [], cdf = []; let c = 0;
    for (let i = 0; i < nW; i++) {
      const km = kMax(W[i]); let v = 0, g = 1e-300; for (let k = 0; k <= km; k++) { v += 2 * t.ls[k] + 1; g = Math.max(g, t.G[k][i]); }
      wsum.push(v); gmax.push(g);
      const dw = ((i < nW - 1 ? W[i + 1] : W[i]) - (i ? W[i - 1] : W[i])) / 2;
      c += dw * v * g / (Math.exp(8 * PI * W[i]) + stat(s)); cdf.push(c);
    }
    return rnd => {
      const u = rnd() * c; let lo = 0, hi = nW - 1; while (lo < hi) { const m = (lo + hi) >> 1; cdf[m] < u ? lo = m + 1 : hi = m; }
      let v = rnd() * wsum[lo], k = 0; const km = kMax(W[lo]); while (k < km && v > 2 * t.ls[k] + 1) { v -= 2 * t.ls[k] + 1; k++; }
      return { w: W[lo], l: t.ls[k], pass: rnd() < t.G[k][lo] / gmax[lo], i: lo };
    };
  }

  /* ---------- Боголюбов из экспоненциального растяжения ---------- */
  /* I(ν) = ∫₀^∞ dx x^{η+iν−1} e^{(iΩ−ε)x}. Отношение |I(ν)/I(−ν)|² = exp[−2ν(π − 2δ)], δ = arctg(ε/Ω). */
  function bogoI(nu, Om = 1, eps = .05, eta = .1) {
    let re = 0, im = 0;
    const add = (x, wt) => { const lx = Math.log(x), mag = wt * Math.pow(x, eta - 1) * Math.exp(-eps * x), ph = nu * lx + Om * x; re += mag * Math.cos(ph); im += mag * Math.sin(ph); };
    const tMin = -90, N1 = 9000, dt = (0 - tMin) / N1;       // x < 1: равномерно по ln x, dx = x dt
    for (let i = 0; i <= N1; i++) { const x = Math.exp(tMin + dt * i); add(x, x * dt * (i === 0 || i === N1 ? 1 : (i % 2 ? 4 : 2)) / 3); }
    const X = 40 / eps, N2 = 2 * Math.ceil(X * 15 * Om), dx = (X - 1) / N2;   // x > 1: равномерно по x
    for (let i = 0; i <= N2; i++) add(1 + dx * i, dx * (i === 0 || i === N2 ? 1 : (i % 2 ? 4 : 2)) / 3);
    return re * re + im * im;
  }
  function bogoRatio(nu, Om, eps) { return Math.log(bogoI(nu, Om, eps) / bogoI(-nu, Om, eps)); }

  /* ---------- камеры ---------- */
  /* Начальные данные луча (u, u′) по углу ψ между направлением взгляда и направлением на дыру. */
  function rayInit(mode, r, psi) {
    const u = 1 / r, f = 1 - 2 * u, c = Math.cos(psi), sn = Math.max(Math.sin(psi), 1e-9);
    if (mode === 'static') return { u, w: u * Math.sqrt(f) * c / sn, b: r * sn / Math.sqrt(f), g: 1 / Math.sqrt(f), E: 1 };
    const v = Math.sqrt(2 * u), E = 1 - v * c;               // свободное падение из покоя на ∞: тетрада Пенлеве–Гулльстранда
    return { u, w: u * (c - v) / sn, b: r * sn / Math.abs(E), g: 1 / Math.abs(E), E };
  }
  function frameLUT(mode, r, NR = 2200) {
    const NP = 576, dphi = PI / 96, sub = 5, psiMax = PI;
    const U = new Float32Array(NR * NP), end = new Float32Array(NR), fate = new Uint8Array(NR), bs = new Float32Array(NR), gs = new Float32Array(NR);
    for (let i = 0; i < NR; i++) {
      const psi = psiMax * (i + .5) / NR, ini = rayInit(mode, r, psi); bs[i] = ini.b; gs[i] = ini.g;
      let u = ini.u, w = ini.w, phi = 0, fin = 1, phiEnd = NP * dphi; const h = dphi / sub;
      U[i * NP] = u;
      if (ini.E <= 0) { fate[i] = 0; end[i] = 0; continue; }   // под горизонтом E < 0: луч пришёл не из нашей вселенной
      outer: for (let j = 1; j < NP; j++) {
        for (let k = 0; k < sub; k++) {
          const a1 = 3 * u * u - u, u2 = u + .5 * h * w, w2 = w + .5 * h * a1, a2 = 3 * u2 * u2 - u2, u3 = u + .5 * h * w2, w3 = w + .5 * h * a2, a3 = 3 * u3 * u3 - u3, u4 = u + h * w3, w4 = w + h * a3, a4 = 3 * u4 * u4 - u4;
          const un = u + h / 6 * (w + 2 * w2 + 2 * w3 + w4), wn = w + h / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
          if (un <= 0) { phiEnd = phi + h * u / (u - un); fin = 1; U[i * NP + j] = 0; break outer; }
          if (un >= .5 && wn > 0) { phiEnd = phi + h; fin = 0; U[i * NP + j] = un; break outer; }
          if (un > 5) { phiEnd = phi + h; fin = 0; break outer; }
          u = un; w = wn; phi += h;
        }
        U[i * NP + j] = u;
        if (j === NP - 1) fin = 0;
      }
      end[i] = phiEnd; fate[i] = fin;
    }
    return { mode, ro: r, psiMax, NR, NP, dphi, U, end, fate, bs, gs };
  }
  /* Угловой радиус тени: граница между лучами, упирающимися в дыру, и лучами с неба. */
  function shadowAngle(mode, r) {
    const b0 = 3 * Math.sqrt(3);
    if (mode === 'static') { const s = b0 * Math.sqrt(1 - 2 / r) / r; return r >= 3 ? Math.asin(Math.min(s, 1)) : PI - Math.asin(Math.min(s, 1)); }
    const dark = psi => {
      const q = rayInit(mode, r, psi);
      if (q.E <= 0) return true;                             // под горизонтом: пришёл не из нашей вселенной
      if (r > 3) return q.w > 0 && q.b < b0;                 // снаружи сферы: тьма только за барьером
      return q.w > 0 || q.b > b0;                            // внутри сферы: назад к дыре или отражён барьером
    };
    let lo = 1e-4, hi = PI - 1e-4;
    for (let i = 0; i < 80; i++) { const m = .5 * (lo + hi); dark(m) ? lo = m : hi = m; }
    return .5 * (lo + hi);
  }
  /* Лоренцев буст: направление взгляда n′ в рамке, движущейся со скоростью β вдоль единичного e, → направление в покоящейся рамке. */
  function boostDir(nx, ny, nz, ex, ey, ez, beta) {
    const g = 1 / Math.sqrt(1 - beta * beta), d = nx * ex + ny * ey + nz * ez, den = 1 + beta * d;
    const k = ((d + beta) / den - d / (den * g)), s = 1 / (den * g);
    return [s * nx + k * ex, s * ny + k * ey, s * nz + k * ez];
  }
  /* Время Пенлеве–Гулльстранда: регулярно на горизонте. */
  const tPG = (v, r) => v - r + 2 * Math.sqrt(2 * r) - 4 * Math.log(Math.sqrt(r / 2) + 1);
  /* Температура: локальная по Толману и Унру для неподвижного наблюдателя. */
  const tH = 1 / (8 * PI);
  const tolman = r => tH / Math.sqrt(1 - 2 / r);
  const unruh = r => (1 / (r * r * Math.sqrt(1 - 2 / r))) / (2 * PI);
  const inject = tables => { for (const t of tables) cache.set(t.s, t); };
  return { inject, potential, greybody, spinTable, sampler, lmin, hel, stat, bogoI, bogoRatio, rayInit, frameLUT, shadowAngle, boostDir, tPG, tH, tolman, unruh, rs };
})();
if (typeof module !== 'undefined') module.exports = Hawk;
