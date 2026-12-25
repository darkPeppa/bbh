/* Машины времени: чистые расчёты без DOM. Замкнутая времениподобная кривая по φ существует там, где g_φφ < 0. */
const Tm = (() => {
  const PI = Math.PI;
  /* ---------- метрики: блок (t, φ) в единицах, где длина задаётся объектом ---------- */
  const OBJ = {
    bh(p, r) { const f = 1 - 2 / r + p.q * p.q / (r * r); return { gtt: -f, gtp: 0, gpp: r * r }; },
    kerr(p, r) { const a = p.a; return { gtt: -(1 - 2 / r), gtp: -2 * a / r, gpp: r * r + a * a + 2 * a * a / r }; },
    string(p, r) { const al = 1 - 4 * p.gm; return { gtt: -1, gtp: -1, gpp: al * al * r * r - 1 }; },   // длина в единицах 4GJ/c³
    godel(p, x) { const s = Math.sinh(x / Math.SQRT2), s2 = s * s; return { gtt: -1, gtp: 2 * s2, gpp: 2 * s2 * (1 - s2) }; },   // длина в единицах c/ω
    cyl(p, r) {                                                 // длина в единицах R, aR = √(2Gμ/c²)
      const a = Math.sqrt(2 * p.gmu);
      if (r <= 1) return { gtt: -1, gtp: a * r * r, gpp: r * r * (1 - a * a * r * r) };
      const lg = Math.log(r), k = 4 * a * a - 1;
      if (Math.abs(k) < 1e-10) return { gtt: -r * (1 - lg), gtp: r * (1 + lg) / 2, gpp: r * (3 + lg) / 4 };
      if (k > 0) { const b = Math.atan(Math.sqrt(k)), th = Math.tan(b) * lg; return { gtt: -r * Math.sin(b - th) / Math.sin(b), gtp: r * Math.sin(b + th) / Math.sin(2 * b), gpp: r * Math.sin(3 * b + th) / (2 * Math.sin(2 * b) * Math.cos(b)) }; }
      const b = Math.atanh(Math.sqrt(-k)), th = Math.tanh(b) * lg;
      return { gtt: -r * Math.sinh(b - th) / Math.sinh(b), gtp: r * Math.sinh(b + th) / Math.sinh(2 * b), gpp: r * Math.sinh(3 * b + th) / (2 * Math.sinh(2 * b) * Math.cosh(b)) };
    },
  };
  const block = (kind, p, r) => OBJ[kind](p, r);
  /* Две светоподобные прямые в плоскости (φ, t), ориентированные непрерывно: опрокидывается «попутный» луч. */
  function cone(g) {
    const D2 = g.gtp * g.gtp - g.gtt * g.gpp;
    if (D2 < 0) return null;                                    // в этой плоскости времени нет: под горизонтом время — это r
    const D = Math.sqrt(D2), sg = g.gtp === 0 ? -1 : Math.sign(g.gtp);
    return {
      tip: { T: g.gpp, P: -g.gtp - sg * D },                    // T < 0: идя вдоль вращения, луч уходит в прошлое
      other: { T: Math.abs(g.gtp) + D, P: -sg * g.gtt },
      lapPerLoop: 2 * PI * g.gpp / (Math.abs(g.gtp) + D),       // время на оборот по этому лучу, отрицательно в зоне
    };
  }
  /* Зоны g_φφ < 0 на сетке с уточнением границ. */
  function zones(kind, p, lo, hi, N = 3000, logScale = false) {
    const out = [], X = i => logScale ? Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * i / N) : lo + (hi - lo) * i / N;
    const neg = x => block(kind, p, x).gpp < 0;
    let prev = neg(X(0)), start = prev ? X(0) : null;
    const refine = (a, b) => { const fa = neg(a); for (let i = 0; i < 60; i++) { const m = .5 * (a + b); neg(m) === fa ? a = m : b = m; } return .5 * (a + b); };
    for (let i = 1; i <= N; i++) { const x = X(i), cur = neg(x); if (cur !== prev) { const e = refine(X(i - 1), x); if (cur) start = e; else { out.push([start, e]); start = null; } prev = cur; } }
    if (prev) out.push([start, hi]);
    return out;
  }
  /* Аналитические границы для сверки. */
  const ctcString = gm => 1 / (1 - 4 * gm);                     // r/(4GJ)
  const ctcGodel = () => Math.SQRT2 * Math.log(1 + Math.SQRT2); // в c/ω
  function ctcKerr(a) {                                          // отрицательный корень r³ + a²r + 2a² = 0
    let lo = -Math.max(3, 2 * a + 3), hi = -1e-12; const f = r => r * r * r + a * a * r + 2 * a * a;
    for (let i = 0; i < 200; i++) { const m = .5 * (lo + hi); f(m) < 0 ? lo = m : hi = m; }
    return .5 * (lo + hi);
  }
  function ctcCyl(gmu) {                                         // первая граница зоны, в единицах R
    const A = Math.sqrt(2 * gmu);
    if (A > 1) return 1 / A;
    if (A <= .5) return Infinity;
    const b = Math.atan(Math.sqrt(4 * A * A - 1));
    return Math.exp((PI - 3 * b) / Math.tan(b));
  }

  /* ---------- 2+1: струны и голономия в SL(2,R) ---------- */
  const mul = (A, B) => [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]];
  function holonomy(pt) {                                        // pt: { gm, gamma, dir }
    const d = 8 * PI * pt.gm, c = Math.cos(d / 2), s = Math.sin(d / 2), R = [c, s, -s, c], xi = Math.acosh(Math.max(pt.gamma, 1));
    const ch = Math.cosh(xi / 2), sh = Math.sinh(xi / 2), cd = Math.cos(pt.dir), sd = Math.sin(pt.dir);
    const B = [ch + sh * cd, sh * sd, sh * sd, ch - sh * cd], Bi = [ch - sh * cd, -sh * sd, -sh * sd, ch + sh * cd];
    return mul(mul(B, R), Bi);
  }
  const halfTrace = list => { let g = [1, 0, 0, 1]; for (const p of list) g = mul(g, holonomy(p)); return (g[0] + g[3]) / 2; };
  const gottThreshold = gm => 1 / Math.sin(4 * PI * gm);         // γ в системе центра масс для равных струн
  /* Быстрота относительного движения двух струн. */
  function relRapidity(a, b) {
    const ga = Math.max(a.gamma, 1), gb = Math.max(b.gamma, 1), ua = Math.sqrt(ga * ga - 1), ub = Math.sqrt(gb * gb - 1);
    return Math.acosh(Math.max(1, ga * gb - ua * ub * Math.cos(a.dir - b.dir)));
  }
  /* Все пары и вся система. Пара Готта: ½Tr < −1. */
  function analyse(pts) {
    const pairs = [];
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const h = halfTrace([pts[i], pts[j]]); pairs.push({ i, j, h, gott: h < -1 });
    }
    let sum = 0; for (const p of pts) sum += 8 * PI * p.gm;      // только покоящиеся углы: у разогнанной пары Готта нет корректной суммарной энергии
    const tot = pts.length ? halfTrace(pts) : 1;
    return { pairs, total: tot, gott: pairs.some(q => q.gott), closed: sum >= 2 * PI, tachyonicTotal: tot < -1 };
  }

  /* ---------- кротовая нора: сдвиг времени между устьями (Моррис, Торн, Юртсевер) ---------- */
  function wormhole(D, v, T) {                                   // c = 1: устье A в x = 0, устье B стартует с x = D, летит и возвращается к t = T
    const g = 1 / Math.sqrt(1 - v * v), shift = T * (1 - 1 / g), xB = t => t < T / 2 ? D + v * t : t < T ? D + v * (T - t) : D, shiftAt = t => t < T ? t * (1 - 1 / g) : shift;
    let tH = Infinity; const N = 4000, tMax = Math.max(T, 1) * 1.01;
    for (let i = 0; i <= N; i++) { const t = tMax * i / N; if (shiftAt(t) > xB(t)) { tH = t; break; } }
    return { g, shift, gain: shift - D, ctc: shift > D, tH, xB, shiftAt };
  }
  /* Экзотическая масса Эллиса: ∫ρ dV при ρ = −b²/[8π(l²+b²)²], dV = 4π(l²+b²)dl. Точно −πb/2. */
  function ellisExotic(b, N = 200000) {
    let s = 0; for (let i = 0; i < N; i++) { const t = -PI / 2 + PI * (i + .5) / N, l = b * Math.tan(t), dl = b / (Math.cos(t) ** 2) * PI / N; s += -b * b / (8 * PI * (l * l + b * b) ** 2) * 4 * PI * (l * l + b * b) * dl; }
    return s;
  }
  /* ---------- два сверхсветовых пузыря (Эверетт): туда в системе S, обратно в системе, движущейся со скоростью β ---------- */
  function warpLoop(v, beta) {                                   // T/D для полного круга
    const u = (beta - v) / (1 - beta * v);                       // скорость обратного пузыря в S по формуле сложения
    return 1 / v - 1 / u;
  }
  const warpThreshold = v => 2 * v / (1 + v * v);
  /* То же честно через преобразования Лоренца: обратный путь задан в движущейся системе. */
  function warpLoopLorentz(v, beta) {
    const D = 1, t1 = D / v, g = 1 / Math.sqrt(1 - beta * beta), xp = g * (D - beta * t1), tp = g * (t1 - beta * D);
    // в S′ движемся назад со скоростью v; нужно вернуться к x = 0 в S: x = γ(x′ + βt′) = 0
    const dt = (xp + beta * tp) / (v - beta), t2p = tp + dt, x2p = xp - v * dt;
    return g * (t2p + beta * x2p);
  }
  return { block, cone, zones, ctcString, ctcGodel, ctcKerr, ctcCyl, mul, holonomy, halfTrace, gottThreshold, relRapidity, analyse, wormhole, ellisExotic, warpLoop, warpThreshold, warpLoopLorentz };
})();
if (typeof module !== 'undefined') module.exports = Tm;
