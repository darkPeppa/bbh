/* Проверки космологической страницы: код против Planck 2018, DESI 2024 и аналитики. */
const CosChecks = (() => {
  const C = (typeof Cos !== 'undefined') ? Cos : require('./cosmo.js'), K = C.K, PI = Math.PI;
  function run() {
    const out = [];
    const add = (group, name, value, expect, tol, unit, note) => { const dev = expect === 0 ? Math.abs(value) : Math.abs(value - expect) / Math.abs(expect); out.push({ group, name, value, expect, tol, unit: unit || '', note: note || '', dev, ok: dev <= tol }); };
    const flag = (group, name, ok, note) => out.push({ group, name, value: ok ? 1 : 0, expect: null, tol: 0, unit: '', note: note || '', dev: 0, ok });
    const m = C.model(), h2 = m.h * m.h;

    let g = 'Planck 2018';
    add(g, 'Возраст Вселенной', m.age, 13.797, .023 / 13.797, 'млрд лет', 'допуск — ошибка Planck');
    const zS = 1089.92, rS = m.rsOf(1 / (1 + zS));
    add(g, 'Звуковой горизонт на рекомбинации r*', rS, 144.43, .26 / 144.43, 'Мпк');
    add(g, '100θ* = 100 r*/D_M(z*)', 100 * rS / m.DM(zS), 1.04110, .00031 / 1.0411, '');
    add(g, 'Звуковой горизонт отрыва r_drag', m.rsOf(1 / 1060.94), 147.09, .26 / 147.09, 'Мпк');
    add(g, 'Равенство вещества и излучения z_eq', m.Ocb / (m.og * (1 + .2271 * 3.046)) - 1, 3402, 26 / 3402, '', 'все нейтрино ещё релятивистские');
    add(g, 'Параметр сдвига R = √Ω_m D_M(z*) H₀/c', Math.sqrt(m.Om) * m.DM(zS) / m.dH, C.CMB_R.v, C.CMB_R.e / C.CMB_R.v, '', 'сжатое правдоподобие');
    add(g, 'Ω_m с массивным нейтрино', m.Om, .3153, .0073 / .3153, '');
    add(g, 'z* по подгонке Ху–Сугиямы', C.zStar(.02237, .02237 + .12 + m.onu0 * h2), zS, .003, '', 'точность подгонки ~0.3 %');
    add(g, 'Первый акустический пик ℓ₁ = ℓ_A(1 − φ₁)', PI / (rS / m.DM(zS)) * (1 - .267), 220.0, .01, '', 'Доран–Лилли; измерено ≈ 220');

    g = 'Содержимое';
    add(g, 'Ω_γ h² из T = 2.7255 К', m.og * h2, 2.4728e-5, 1e-3, '');
    add(g, 'Плотность фотонов реликта', 2 * 1.2020569 / PI ** 2 * (K.kB * 2.7255 / (K.hbar * K.c)) ** 3 / 1e6, 410.7, 1e-3, 'см⁻³');
    const ng = 2 * 1.2020569 / PI ** 2 * (K.kB * 2.7255 / (K.hbar * K.c)) ** 3, nb = m.Ob * m.rhoCrit / K.mp;
    add(g, 'η = n_b/n_γ против 273.9·10⁻¹⁰ Ω_b h²', nb / ng, 273.9e-10 * .02237, 2e-3, '', 'Стейгман');
    add(g, 'Критическая плотность ρ_c/h²', m.rhoCrit / h2, 1.87834e-26, 1e-4, 'кг/м³');
    add(g, 'Ω_ν h² = Σm/93.14 эВ из интеграла Ферми–Дирака', m.onu0 * h2, .06 / 93.14, .01, '', 'масса 0.06 эВ');
    add(g, 'F(y) → 0.3173·y для нерелятивистских нейтрино', C.FD(3000) / 3000, 1.5 * 1.2020569 / (7 * PI ** 4 / 120), 1e-3, '', '3ζ(3)/2 ÷ 7π⁴/120');
    add(g, 'F(0) = 1 для безмассовых', C.FD(1e-5), 1, 1e-6, '');
    add(g, 'Доля барионов f_b = Ω_b/Ω_m', m.Ob / m.Om, .157, .02, '', 'газ в скоплениях: ≈ 0.13–0.16');

    g = 'DESI 2024';
    let best = { c: 1e9 }; for (let Om = .2; Om < .42; Om += .0005) { const r = C.baoChi2(Om, 1 - Om - 9.1e-5); if (r && r.chi2 < best.c) best = { c: r.chi2, Om, A: r.A }; }
    add(g, 'Плоский фит BAO: Ω_m', best.Om, .295, .015 / .295, '', 'допуск — ошибка DESI; корреляции не учтены');
    add(g, 'Плоский фит BAO: h·r_d', K.ckm / 100 / best.A, 101.8, 1.3 / 101.8, 'Мпк');
    flag(g, 'χ² лучшей точки разумен для 12 измерений', best.c > 3 && best.c < 25, 'χ² = ' + best.c.toFixed(1));
    { const r = C.baoChi2(m.Om, m.OL), rd = m.rsOf(1 / 1060.94), A = K.ckm / (100 * m.h) / rd; add(g, 'Модель Planck: подогнанное c/(H₀r_d) против вычисленного', r.A, A, .02, '', 'ранняя и поздняя Вселенная согласны'); }

    g = 'Динамика';
    const f = C.fate({ Om: m.Om, OL: m.OL, Or: m.Or });
    add(g, 'Возраст: ОДУ для a(t) против интеграла ∫da/(aH)', f.age, m.age * K.Gyr * m.H0, 1e-4, '1/H₀', 'два независимых способа');
    add(g, 'Большой разрыв, чистая фантомная энергия w = −1.5', C.fate({ Om: 0, OL: 1, w: -1.5 }).fwd.t, 2 / (3 * .5), 1e-4, '1/H₀', '2/(3|1+w|H₀)');
    for (const [Om, d] of [[2, -.01], [2, .01], [3, -.01], [3, .01]]) { const OL = C.foreverBoundary(Om) + d, ff = C.fate({ Om, OL }); flag(g, `Ω_m = ${Om}, Ω_Λ на ${d > 0 ? '0.01 выше' : '0.01 ниже'} границы вечного расширения`, ff.recollapse === (d < 0), ff.recollapse ? 'сжатие' : 'вечно'); }
    for (const [Om, d] of [[.3, -.01], [.3, .01], [.1, .01], [.8, .01]]) { const OL = C.noBangBoundary(Om) + d, ff = C.fate({ Om, OL }); flag(g, `Ω_m = ${Om}, Ω_Λ на ${d > 0 ? '0.01 выше' : '0.01 ниже'} границы отскока`, ff.noBang === (d > 0), ff.noBang ? 'отскок' : 'Большой взрыв'); }
    { const zA = (() => { let a = 0, b = 5; const q = z => { const x = 1 + z; return m.Om * x ** 3 / 2 - m.OL; }; for (let i = 0; i < 80; i++) { const c = (a + b) / 2; q(c) < 0 ? a = c : b = c; } return (a + b) / 2; })();
      add(g, 'Начало ускорения z_acc против (2Ω_Λ/Ω_m)^{1/3} − 1', zA, Math.cbrt(2 * m.OL / m.Om) - 1, 1e-8, ''); }

    g = 'Рост структуры';
    add(g, 'Эйнштейн–де Ситтер: D(a) = a', C.growth(C.model({ Om: 1, OL: 0 }), true).g0, 1, 1e-4, '');
    const gr = C.growth(m, true);
    add(g, 'Подавление роста против формулы Кэррола–Пресса–Тёрнера', gr.g0, C.cptGrowth(m.Om, m.OL), .005, '', 'без излучения');
    add(g, 'Скорость роста f₀ против Ω_m^{0.55}', gr.f0, Math.pow(m.Om, .55), .01, '', 'Линдер');
    { const n = 32, re = new Float64Array(n * n), im = new Float64Array(n * n), r = C.rng(3); for (let i = 0; i < n * n; i++) re[i] = C.gauss(r); const keep = Float64Array.from(re); C.fft2(re, im, n, false); C.fft2(re, im, n, true); let e = 0; for (let i = 0; i < n * n; i++) e = Math.max(e, Math.abs(re[i] - keep[i])); add(g, 'БПФ туда и обратно', e, 0, 1e-10, ''); }
    { const z = C.zeldovich(64, 200, .2, 3), n = 64, cell = 200 / n; let num = 0, a2 = 0, b2 = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const id = j * n + i, div = ((z.dx[j * n + (i + 1) % n] - z.dx[j * n + (i - 1 + n) % n]) + (z.dy[((j + 1) % n) * n + i] - z.dy[((j - 1 + n) % n) * n + i])) / (2 * cell); num += div * z.delta[id]; a2 += div * div; b2 += z.delta[id] ** 2; }
      add(g, 'Смещение Зельдовича: ∇·s = −δ, корреляция', num / Math.sqrt(a2 * b2), -1, .05, '', 'конечные разности'); }

    g = 'Галактика и геометрия';
    { let mx = 0, ym = 0; for (let y = .2; y < 3; y += .0005) { const v = C.vDisk(2 * y, 1e10, 1); if (v > mx) { mx = v; ym = 2 * y; } } add(g, 'Пик кривой диска Фримена', ym, 2.15, 3e-3, 'R_d'); }
    { const rc = m.rhoCrit * K.kpc ** 3 / K.Msun, M200 = 1e12, r200 = Math.cbrt(3 * M200 / (4 * PI * 200 * rc)); add(g, 'NFW: на r₂₀₀ скорость равна √(GM₂₀₀/r₂₀₀)', C.vNFW(r200, M200, 12, rc), Math.sqrt(K.G * K.Msun / K.kpc / 1e6 * M200 / r200), 1e-10, 'км/с'); }
    flag(g, 'Без гало скорость на 25 кпк ниже наблюдаемой более чем на 30 %', Math.hypot(C.vDisk(25, 5e10, 2.6), C.vBulge(25, 1e10, .7)) < .7 * C.eilers(25), 'кеплеровский спад');
    { const s = .9, A = Math.acos(Math.cos(s) / (1 + Math.cos(s))), rho = Math.asin(2 / Math.sqrt(3) * Math.sin(s / 2)), V = [0, 1, 2].map(j => { const ph = j * 2 * PI / 3; return [Math.sin(rho) * Math.cos(ph), Math.sin(rho) * Math.sin(ph), Math.cos(rho)]; });
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], tang = (p, q) => { const d = dot(p, q), t = [q[0] - d * p[0], q[1] - d * p[1], q[2] - d * p[2]], n = Math.sqrt(dot(t, t)); return t.map(x => x / n); };
      add(g, 'Сфера: сторона треугольника равна s', Math.acos(dot(V[0], V[1])), s, 1e-10, 'R');
      add(g, 'Сфера: угол между касательными против cos A = cos s/(1 + cos s)', Math.acos(dot(tang(V[0], V[1]), tang(V[0], V[2]))), A, 1e-10, 'рад');
      const area = (() => { let S = 0; const N = 300; for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const tri = [[i, j], [i + 1, j], [i, j + 1]].concat(j + i + 1 < N ? [[i + 1, j], [i + 1, j + 1], [i, j + 1]] : []);
          for (let k = 0; k < tri.length; k += 3) { const P = tri.slice(k, k + 3).map(([u, v]) => { const w = N - u - v, x = [0, 1, 2].map(c => (u * V[1][c] + v * V[2][c] + w * V[0][c])), n = Math.sqrt(dot(x, x)); return x.map(c => c / n); });
            const num = Math.abs(dot(P[0], [P[1][1] * P[2][2] - P[1][2] * P[2][1], P[1][2] * P[2][0] - P[1][0] * P[2][2], P[1][0] * P[2][1] - P[1][1] * P[2][0]])), den = 1 + dot(P[0], P[1]) + dot(P[1], P[2]) + dot(P[2], P[0]); S += 2 * Math.atan2(num, den); } } return S; })();
      add(g, 'Теорема Жирара: избыток углов = площадь треугольника', 3 * A - PI, area, 1e-6, 'R²', 'площадь — численно'); }
    { const s = .9; add(g, 'Гиперболическая плоскость: сумма углов меньше π', 3 * Math.acos(Math.cosh(s) / (1 + Math.cosh(s))) < PI ? 1 : 0, 1, 0, ''); }

    g = 'Горизонты';
    add(g, 'Горизонт частиц', m.particleHorizon * K.GlyMpc, 46, .015, 'млрд св. лет', 'популярное округлённое значение');
    add(g, 'Горизонт событий', m.eventHorizon * K.GlyMpc, 16.7, .02, 'млрд св. лет', 'популярное округлённое значение');
    { const dS = C.model({ Om: 1e-9, OL: 1 - 1e-9 - C.model().Or }); add(g, 'Почти де Ситтер: горизонт событий = c/H₀', dS.eventHorizon, dS.dH, 2e-3, 'Мпк'); }
    { const eds = C.model({ Om: 1, OL: 0 }); add(g, 'Вещество + излучение: горизонт частиц = 2(√(1+Ω_r) − √Ω_r) c/H₀', eds.particleHorizon, 2 * (Math.sqrt(1 + eds.Or) - Math.sqrt(eds.Or)) * eds.dH, 1e-3, 'Мпк', 'точная формула'); add(g, 'Эйнштейн–де Ситтер: возраст = 2/(3H₀)', eds.age, 2 / 3 / eds.H0 / K.Gyr, 2e-3, 'млрд лет'); }
    return out;
  }
  return { run };
})();
if (typeof module !== 'undefined') module.exports = CosChecks;
