/* Sanity-проверки: численный код против аналитики и против опубликованных чисел. */
const BHChecks = (() => {
  const B = (typeof BH !== 'undefined') ? BH : require('./physics.js');
  const { C } = B;
  const sch = B.spacetime(0, 0);

  function fallFrom(r0, rStop, s = sch) {        // падение из покоя
    const c0 = Math.sqrt(1 - 2 / r0), p = B.makeParticle(s, { E: c0, L: 0, r: r0, pr: 0 });
    let pv = { r: p.r, tau: 0, t: 0 };
    for (let i = 0; i < 400000 && p.r > rStop; i++) {
      pv = { r: p.r, tau: p.tau, t: B.tBL(s, p) };
      B.advance(s, p, .004);
    }
    const f = (rStop - pv.r) / (p.r - pv.r), t = B.tBL(s, p);
    return { tau: pv.tau + f * (p.tau - pv.tau), t: pv.t + f * (t - pv.t) };
  }
  function cycloid(r0, r) {                      // MTW 31.10
    const eta = Math.acos(2 * r / r0 - 1), k = Math.sqrt(r0 / 2 - 1), tq = Math.tan(eta / 2);
    return {
      tau: r0 / 2 * Math.sqrt(r0 / 2) * (eta + Math.sin(eta)),
      t: 2 * Math.log(Math.abs((k + tq) / (k - tq))) + 2 * k * (eta + r0 / 4 * (eta + Math.sin(eta))),
    };
  }
  function measureOmega(s, r, sgn, turns = 3) {
    const c = B.circular(s, r, sgn), p = B.makeParticle(s, { E: c.E, L: c.L, r, pr: 0, phi: 0 });
    const f0 = B.phiBL(s, p), T = turns * 2 * Math.PI / Math.abs(c.Om);
    let dr = 0;
    while (B.tBL(s, p) < T) { B.advance(s, p, .01); dr = Math.max(dr, Math.abs(p.r - r)); }
    return { Om: (B.phiBL(s, p) - f0) / B.tBL(s, p), dr };
  }
  function precession(pp, e) {
    const L = pp / Math.sqrt(pp - 3 - e * e), E = Math.sqrt(((pp - 2) ** 2 - 4 * e * e) / (pp * (pp - 3 - e * e)));
    const rp = pp / (1 + e), p = B.makeParticle(sch, { E, L, r: rp, pr: 0, phi: 0 });
    let prev = 0, phiPrev = 0, started = false;
    for (let i = 0; i < 2000000; i++) {
      prev = p.pr; phiPrev = p.phi;
      B.advance(sch, p, .006);
      if (p.pr > 0) started = true;
      if (started && prev < 0 && p.pr >= 0) {
        const f = -prev / (p.pr - prev);
        return phiPrev + f * (p.phi - phiPrev) - 2 * Math.PI;
      }
    }
    return NaN;
  }
  function bisectCaptureIntegrated(E, mu, lo, hi) {   // честный прогон геодезических, а не анализ R(r)
    for (let i = 0; i < 26; i++) {
      const m = .5 * (lo + hi);
      const p = B.makeParticle(sch, { mu, E, L: m, r: 60, dir: -1 });
      let cap = false;
      for (let k = 0; k < 60000; k++) { B.advance(sch, p, .006); if (p.crossed) { cap = true; break; } if (p.pr > 0 && p.r > 30) break; }
      cap ? lo = m : hi = m;
    }
    return .5 * (lo + hi);
  }
  function shadowEdgeTraced(s, ro, thO, side) {       // граница тени вдоль β = 0 прямой трассировкой
    const cam = B.cameraKN(s, ro, thO);
    let lo = 1e-3, hi = .03;                          // sx в радианах плоскости экрана
    // ищем: lo — захват, hi — вылет
    const cap = sx => { const n = Math.hypot(1, sx), res = B.traceKN(s, cam, -1 / n, 0, side * sx / n, null, .012); return res.fate === 0; };
    hi = 20 / ro; lo = 1 / ro;
    for (let i = 0; i < 34; i++) { const m = .5 * (lo + hi); cap(m) ? lo = m : hi = m; }
    return .5 * (lo + hi);
  }

  function run() {
    const out = [];
    const add = (group, name, value, expect, tol, unit, note, fmt) => {
      const dev = expect === 0 ? Math.abs(value) : Math.abs(value - expect) / Math.abs(expect);
      out.push({ group, name, value, expect, tol, unit: unit || '', note: note || '', dev, ok: dev <= tol, fmt });
    };

    /* --- Падение --- */
    let g = 'Падение';
    let rf = fallFrom(10, 2.0), cy = cycloid(10, 2.0 + 1e-9);
    add(g, 'τ(10M → 2M), интегратор против циклоиды', rf.tau, cy.tau, 2e-6, 'M', 'r = (r₀/2)(1+cos η)');
    rf = fallFrom(10, 2.5); cy = cycloid(10, 2.5);
    add(g, 't(10M → 2.5M), интегратор против MTW (31.10)', rf.t, cy.t, 2e-5, 'M', 'координатное время удалённого наблюдателя');
    rf = fallFrom(10, 0.05); cy = cycloid(10, 0);
    add(g, 'τ(10M → 0), полное время падения', rf.tau + 2 / 3 * .05 ** 1.5 / Math.sqrt(2), Math.PI / 2 * 10 * Math.sqrt(5), 2e-4, 'M', 'π/2 · r₀ √(r₀/2M)');
    {
      const s = sch, r0 = 2 - 1e-7, p = B.makeParticle(s, { E: 0, L: 0, r: r0, dir: -1 });
      while (p.r > .03) B.advance(s, p, .002);
      const rest = 2 / 3 * p.r ** 1.5 / Math.sqrt(2);
      add(g, 'Самый долгий путь под горизонтом, E = 0', p.tau + rest, Math.PI, 2e-3, 'M', 'τ_max = πM');
    }
    {
      const p = B.makeParticle(sch, { E: 1, L: 0, r: 40, dir: -1 });
      while (!p.crossed) B.advance(sch, p, .003);
      const t0 = p.tau, r0 = p.r; while (p.r > .03) B.advance(sch, p, .003);
      add(g, 'От горизонта до центра при падении из ∞', (p.tau - t0) + 2 / 3 * p.r ** 1.5 / Math.sqrt(2) - (2 - r0) / Math.sqrt(2 / 2), 4 / 3, 3e-3, 'M', '(2/3)·r_s^{3/2}/√(2M)');
    }

    /* --- Орбиты --- */
    g = 'Орбиты';
    let c6 = B.circular(sch, 6, 1);
    add(g, 'Энергия на ISCO, a = 0', c6.E, Math.sqrt(8 / 9), 1e-12, '', 'E = √(8/9)');
    add(g, 'Момент на ISCO, a = 0', c6.L, Math.sqrt(12), 1e-12, 'M', 'L = √12 M');
    add(g, 'ISCO численно (dE/dr = 0), a = 0', B.isco(sch, 1), 6, 1e-5, 'M');
    let om = measureOmega(sch, 10, 1);
    add(g, 'Ω на r = 10M по интегратору', om.Om, 10 ** -1.5, 1e-7, '1/M', 'Ω² = M/r³ точно в координатном времени');
    {
      const pp = 10, e = 1e-3, d = precession(pp, e);
      add(g, 'Почти круговая орбита r = 10M: эпициклическая частота', d, 2 * Math.PI * (1 / Math.sqrt(1 - 6 / pp) - 1), 2e-4, 'рад/оборот', 'κ = Ω√(1 − 6M/r)');
    }
    {
      const d0 = 1e-9, p = B.makeParticle(sch, { mu: 0, E: 1, L: 3 * Math.sqrt(3), r: 3 + d0, pr: 0 });
      let f1 = 0, d1 = 0, f2 = 0, d2 = 0;
      while (Math.abs(p.r - 3) < 1e-3) { B.advance(sch, p, .004); if (!f1 && Math.abs(p.r - 3) > 1e-6) { f1 = p.phi; d1 = Math.abs(p.r - 3); } f2 = p.phi; d2 = Math.abs(p.r - 3); }
      add(g, 'Фотонная сфера: показатель Ляпунова на радиан', Math.log(d2 / d1) / (f2 - f1), 1, 2e-3, '1/рад', 'δu″ = (6Mu − 1) δu = δu при r = 3M');
    }
    {
      const pp = 100, e = .2, d = precession(pp, e), kk = 4 * e / (pp - 6 + 2 * e);
      add(g, 'Прецессия перицентра: p = 100M, e = 0.2', d, 4 * Math.sqrt(pp / (pp - 6 + 2 * e)) * B.ellF(Math.PI / 2, kk) - 2 * Math.PI, 1e-5, 'рад/оборот', 'точный эллиптический интеграл; ≈ 6πM/p');
    }
    {
      const s = sch, pp = 12, e = .3, L = pp / Math.sqrt(pp - 3 - e * e), E = Math.sqrt(((pp - 2) ** 2 - 4 * e * e) / (pp * (pp - 3 - e * e)));
      const p = B.makeParticle(s, { E, L, r: pp / (1 + e), pr: 0 });
      for (let i = 0; i < 40000; i++) B.advance(s, p, .02);
      const F = B.radial(s, p, p.r) / p.r ** 4;
      add(g, 'Сохранение связи ṙ² = R/r⁴ за 40000 шагов', Math.abs(p.pr * p.pr - F), 0, 1e-6, '', 'нормировка 4-скорости на шаге', 'exp');
    }

    /* --- Захват --- */
    g = 'Захват';
    add(g, 'b_c фотона прямыми прогонами геодезических', bisectCaptureIntegrated(1, 0, 4, 7), 3 * Math.sqrt(3), 2e-3, 'M', '3√3 M');
    add(g, 'b_c фотона по барьеру R(r)', B.criticalB(sch, 1, 1), 3 * Math.sqrt(3), 1e-6, 'M');
    add(g, 'L_крит. пыли (E = 1) прямыми прогонами', bisectCaptureIntegrated(1, 1, 3, 5), 4, 2e-3, 'M', 'r = 4M, L = 4M');
    {
      const v = .1, b = B.criticalB(sch, v, 1), ana = B.bCritSchwarzschild(v);
      add(g, 'b_c при v∞ = 0.1c: барьер против параметризации', b, ana, 1e-5, 'M', '≈ 4M/v при v ≪ c');
    }
    {
      const s = B.spacetime(.9999, 0);
      add(g, 'Почти экстремальный Керр: b_c проградный', B.criticalB(s, 1, 1), 2, .02, 'M', 'a → M: b₊ = 2M');
      add(g, 'Почти экстремальный Керр: b_c ретроградный', B.criticalB(s, 1, -1), 7, .001, 'M', 'a → M: b₋ = 7M');
    }
    {
      const s = B.spacetime(.9, 0), Om = B.omegaH(s); let worst = Infinity;
      for (let i = 0; i < 400; i++) {
        const E = 1 + 1.5 * (i / 400), L = -12 + 24 * ((i * 37 % 400) / 400);
        if (B.isCaptured(s, E, L)) worst = Math.min(worst, E - Om * L);
      }
      out.push({ group: g, name: 'Второе начало: E − Ω_H L > 0 у всех захваченных (a = 0.9)', value: worst, expect: null, tol: 0, unit: '', note: 'площадь не убывает', dev: 0, ok: worst > 0 });
    }

    /* --- Линзирование --- */
    g = 'Линзирование';
    add(g, 'α(b = 6M): эллиптика Дарвина против ОДУ Бине', B.deflectionExact(6), B.deflectionODE(6), 1e-3, 'рад');
    add(g, 'α(b = 2000M): слабое поле', B.deflectionExact(2000), B.deflectionWeak(2000), 2e-4, 'рад', '4M/b + 15πM²/(4b²)');
    {
      const b = 3 * Math.sqrt(3) * (1 + 1e-5);
      add(g, 'α(b → b_c): сильное поле', B.deflectionExact(b), B.deflectionStrong(b), 2e-2, 'рад', '−ln(b/b_c − 1) + ln[216(7−4√3)] − π');
    }
    {
      const ro = 1e4, lut = B.lensLUT(ro, .15, 2500); let best = 1e9, psi = 0;
      for (let i = 0; i < lut.NR; i++) if (lut.fate[i] === 1) {
        const d = Math.abs(lut.end[i] - Math.PI); if (d < best) { best = d; psi = lut.psiMax * (i + .5) / lut.NR; }
      }
      add(g, 'Кольцо Эйнштейна, камера на 10⁴ M', psi, Math.sqrt(4 / ro), 1e-2, 'рад', 'θ_E = √(4M/D) для источника на ∞');
    }
    {
      const ro = 40, psiC = Math.asin(3 * Math.sqrt(3) * Math.sqrt(1 - 2 / ro) / ro), lut = B.lensLUT(ro, .35, 1800); let psi = 0;
      for (let i = 0; i < lut.NR; i++) if (lut.fate[i] === 1) { psi = lut.psiMax * (i + .5) / lut.NR; break; }
      add(g, 'Край тени из таблицы лучей, камера на 40M', psi, psiC, 1.5e-3, 'рад', 'sin ψ = b_c √f(r_o) / r_o');
    }
    {
      const s = B.spacetime(.9, 0), ro = 20000, curve = B.shadowCurve(s, Math.PI / 2);
      let aMax = -1e9, aMin = 1e9; for (const q of curve) { aMax = Math.max(aMax, q[0]); aMin = Math.min(aMin, q[0]); }
      const eR = shadowEdgeTraced(s, ro, Math.PI / 2, 1) * ro, eL = shadowEdgeTraced(s, ro, Math.PI / 2, -1) * ro;
      add(g, 'Тень Керра a = 0.9: правый край, трассировка против Бардина', eR, aMax, 1e-3, 'M');
      add(g, 'Тень Керра a = 0.9: левый край, трассировка против Бардина', eL, -aMin, 1e-3, 'M');
    }

    /* --- Керр, Рейсснер–Нордстрём --- */
    g = 'Керр и Рейсснер–Нордстрём';
    for (const a of [.5, .9, .998]) {
      const s = B.spacetime(a, 0);
      add(g, `ISCO a = ${a}: dE/dr = 0 против формулы Бардина`, B.isco(s, 1), B.iscoBardeen(a), 1e-4, 'M');
    }
    add(g, 'ISCO ретроградная, a = 0.998', B.isco(B.spacetime(.998, 0), -1), B.iscoBardeen(-.998), 1e-4, 'M', '→ 9M при a → M');
    add(g, 'Фотонная орбита проградная, a = 0.9', B.photonOrbit(B.spacetime(.9, 0), 1), B.photonKerr(.9), 1e-8, 'M');
    add(g, 'Фотонная орбита ретроградная, a = 0.9', B.photonOrbit(B.spacetime(.9, 0), -1), B.photonKerr(-.9), 1e-8, 'M');
    {
      const s = B.spacetime(.9, 0), r = 6, a = measureOmega(s, r, 1);
      add(g, 'Ω в Керре по интегратору, a = 0.9, r = 6M', a.Om, 1 / (r ** 1.5 + .9), 1e-6, '1/M', 'Ω = √M/(r^{3/2} + a√M)');
      const b = measureOmega(s, r, -1), cc = 1 / (r ** 1.5 - .9);
      add(g, 'То же, ретроградная орбита', b.Om, -cc, 1e-6, '1/M');
    }
    {
      const Qv = .9, s = B.spacetime(0, Qv);
      add(g, 'Горизонт РН, Q = 0.9M', s.rp, 1 + Math.sqrt(1 - Qv * Qv), 1e-12, 'M');
      add(g, 'Фотонная сфера РН, Q = 0.9M', B.photonOrbit(s, 1), (3 + Math.sqrt(9 - 8 * Qv * Qv)) / 2, 1e-8, 'M');
      add(g, 'ISCO почти экстремального РН, Q → M', B.isco(B.spacetime(0, .99999), 1), 4, 2e-3, 'M', 'r = 4M при Q = M');
    }

    /* --- Диск --- */
    g = 'Аккреционный диск';
    const t0 = B.diskTable(sch);
    add(g, 'Поток F(10M): квадратура Пейджа–Торна против формулы Люмине', t0.flux(10), B.fluxLuminet(10), 1e-3, 'Ṁ/M²');
    add(g, 'Баланс энергии: ∫L∞ dr = 1 − E_ISCO, a = 0', t0.Lcum, 1 - Math.sqrt(8 / 9), 5e-3, 'Ṁ', 'η = 5.72 %');
    add(g, 'КПД a = 0.998', 1 - B.circular(B.spacetime(.998, 0), B.iscoBardeen(.998), 1).E, .321, 2e-3, '', 'η ≈ 32 % (Торн 1974)');

    /* --- Числа в СИ --- */
    g = 'Эталонные числа';
    const E1 = B.estimates(1);
    add(g, 'r_s Солнца', E1.rs / 1e3, 2.953, 1e-3, 'км');
    add(g, 'r_s Земли', B.estimates(5.97217e24 / C.Msun).rs * 1e3, 8.87, 2e-3, 'мм');
    add(g, 'Средняя плотность под r_s, M☉', E1.rho, 1.85e19, 5e-3, 'кг/м³');
    add(g, 'T Хокинга, M☉', E1.TH, 6.17e-8, 2e-3, 'К', 'ħc³/(8πGMk)');
    add(g, 'Энтропия, M☉', E1.S, 1.05e77, 5e-3, 'k', 'A/(4l_P²)');
    add(g, 'Время испарения, M☉', E1.tEvap / C.yr, 2.1e67, 5e-3, 'лет', 'только фотоны, без серого тела');
    add(g, 'L Эддингтона, M☉', E1.Ledd, 1.26e31, 5e-3, 'Вт');
    add(g, 'τ_max под горизонтом, M☉', E1.tauH * 1e6, 15.47, 2e-3, 'мкс', 'πGM/c³');
    const sgr = B.estimates(4.3e6, 0, 0, 8.28e3), m87 = B.estimates(6.5e9, 0, 0, 16.8e6);
    const uas = 180 / Math.PI * 3600 * 1e6;
    add(g, 'Тень Sgr A* против EHT 2022 (48.7 ± 7 мкс дуги)', sgr.thetaShadow * uas, 48.7, 7 / 48.7, 'мкс дуги', 'допуск — ошибка EHT');
    add(g, 'Тень M87* против EHT 2019 (кольцо 42 ± 3 мкс дуги)', m87.thetaShadow * uas, 42, 3 / 42 + .03, 'мкс дуги', 'кольцо чуть шире тени');
    add(g, 'Период на ISCO, Sgr A*', sgr.Tisco / 60, 2 * Math.PI * 6 ** 1.5 * 4.3e6 * 4.925491e-6 / 60, 1e-5, 'мин', '2π·6^{3/2} GM/c³');
    const gw = B.estimates(62 * 1.09, .67);
    add(g, 'Частота звона GW150914 (M = 62·1.09 M☉, a = 0.67)', gw.qnm, 251, .03, 'Гц', 'наблюдение ≈ 250 Гц, подгонка Берти');
    add(g, 'Отклонение света у края Солнца', 4 * C.rg / C.Rsun * 180 / Math.PI * 3600, 1.75, 2e-3, '″', 'затмение 1919');
    {
      const a = 5.7909e10, e = .2056, P = 87.969, dphi = 6 * Math.PI * C.rg / (a * (1 - e * e));
      add(g, 'Перигелий Меркурия за век', dphi * 180 / Math.PI * 3600 * 36525 / P, 42.98, 2e-3, '″');
    }
    /* --- Голография --- */
    if (typeof Holo !== 'undefined') {
      g = 'Голография';
      const lP = C.lP, PI = Math.PI, M0 = 1;
      add(g, 'Предел Бекенштейна на дыре M☉ = S = A/(4l_P²)', Holo.bekenstein(M0 * C.Msun, 2 * M0 * C.rg), Holo.sBH(M0), 1e-3, 'k', 'дыра насыщает предел');
      const nP = 1e6, Rm = nP * lP;
      add(g, 'Излучение на пороге коллапса: СИ против планковской формулы', Holo.radiationSI(Rm), Holo.radCoeff * nP ** 1.5, 1e-3, 'k', 'S ≈ 1.02 (R/l_P)^{3/2}');
      add(g, 'Коэффициент излучения', Holo.radCoeff, 1.021, 1e-3, '');
      const eps = 1e-4;
      add(g, 'RT, вакуум: длина кривой по метрике против Калабрезе–Карди', Holo.pathLength(Holo.vacPath(1.3, eps, 40000)) / 6, Holo.vacLen(1.3, eps) / 6, 2e-5, 'c', '(1/3) ln[(2/ε) sin(ℓ/2)]');
      add(g, 'RT, вакуум: дуга больше π даёт ту же энтропию, что дополнение', Holo.pathLength(Holo.vacPath(4.7, eps, 40000)) / 6, Holo.vacLen(2 * PI - 4.7, eps) / 6, 2e-5, 'c', 'чистое состояние: S(A) = S(Ā)');
      add(g, 'RT, BTZ: длина кривой по метрике против формулы', Holo.pathLength(Holo.btzPath(1.3, 1, eps, 40000)) / 6, Holo.btzLen(1.3, 1, eps) / 6, 2e-5, 'c', '(1/3) ln[(2/εr₊) sinh(r₊ℓ/2)]');
      {
        const rp = 4, l1 = 1.2, l2 = 1.8, dS = (Holo.btzLen(l2, rp, eps) - Holo.btzLen(l1, rp, eps)) / 6 / (l2 - l1);
        add(g, 'Большая дуга BTZ: dS/dℓ против тепловой (πc/3)T', dS, PI / 3 * rp / (2 * PI), 2e-2, 'c', 'T = r₊/2π');
      }
      {
        const rp = 1.5, h = 1e-5, f = r => r * r - rp * rp, T = (f(rp + h) - f(rp - h)) / (2 * h) / (4 * PI);
        add(g, 'Температура BTZ из f′(r₊)/4π', T, rp / (2 * PI), 1e-8, '');
        const G = 1.5, Mf = r => r * r / (8 * G), Sf = r => 2 * PI * r / (4 * G), dM = (Mf(rp + h) - Mf(rp - h)), dSS = (Sf(rp + h) - Sf(rp - h));
        add(g, 'Первое начало BTZ: dM = T dS', dM, T * dSS, 1e-8, '');
        add(g, 'Энтропия BTZ = формула Карди', Holo.sBTZ(rp), Holo.cardy(rp), 1e-12, 'c', 'площадь/4G = (πc/3)TL');
      }
      {
        const rp = 2, l = 6.1, r1 = Holo.rtBTZ(l, rp, eps), r2 = Holo.rtBTZ(2 * PI - l, rp, eps);
        out.push({ group: g, name: 'BTZ: при дуге 6.1 рад выбрана вторая ветвь', value: r1.branch, expect: 2, tol: 0, unit: '', note: '', dev: Math.abs(r1.branch - 2), ok: r1.branch === 2 });
        add(g, 'BTZ, вторая ветвь: S_A − S_Ā = S дыры', r1.S - r2.S, Holo.sBTZ(rp), 1e-9, 'c', 'неравенство Араки–Либа насыщено');
      }
      {
        const net = Holo.buildNet(3), N = net.legs.length; let sym = 0, sub = 0, ssa = 0, count = 0;
        const S0 = (a, n) => n <= 0 || n >= N ? 0 : Holo.minCut(net, Holo.arcMask(N, a, n)).value;
        for (let k = 0; k < 60; k++) {
          const a = (k * 37) % N, n1 = 1 + (k * 13) % Math.floor(N / 3), n2 = 1 + (k * 7) % Math.floor(N / 3), n3 = 1 + (k * 11) % Math.floor(N / 4);
          if (S0(a, n1) !== S0(a + n1, N - n1)) sym++;
          if (S0(a, n1) + S0(a + n1, n2) < S0(a, n1 + n2)) sub++;
          if (S0(a, n1 + n2) + S0(a + n1, n2 + n3) < S0(a, n1 + n2 + n3) + S0(a + n1, n2)) ssa++;
          count++;
        }
        add(g, 'Сеть: нарушений S(A) = S(Ā) из ' + count, sym, 0, 0, '', '', 'exp');
        add(g, 'Сеть: нарушений субаддитивности из ' + count, sub, 0, 0, '');
        add(g, 'Сеть: нарушений сильной субаддитивности из ' + count, ssa, 0, 0, '', 'свойство минимальных разрезов');
        const fit = Holo.fitLog(Holo.netCurveAvg(net), N);
        out.push({ group: g, name: 'Сеть: минимальный разрез ложится на логарифм, R²', value: fit.r2, expect: null, tol: 0, unit: '', note: 'среднее по началу интервала; a·ln[(N/π) sin(πn/N)] + b, нужно R² > 0.8', dev: 0, ok: fit.r2 > .8 });
      }
      add(g, 'Испарение: численное ОДУ против 5120π M³', Holo.evapODE(3).t, 5120 * PI * 27, 1e-5, 't_P');
      {
        const lo = [0, 1]; for (let i = 0; i < 80; i++) { const m = .5 * (lo[0] + lo[1]); Holo.sRadT(m) < Holo.sBHt(m) ? lo[0] = m : lo[1] = m; }
        add(g, 'Время Пейджа: пересечение кривых против 1 − (4/7)^{3/2}', .5 * (lo[0] + lo[1]), Holo.tPage, 1e-10, 't_ev');
        add(g, 'Итог по Хокингу: излучение несёт 4/3 начальной энтропии', Holo.sRadT(1), 4 / 3, 1e-12, 'S₀');
        add(g, 'Кривая Пейджа кончается в нуле: чистое состояние', Holo.pageT(1), 0, 1e-12, 'S₀');
      }
    }
    /* --- Хокинг --- */
    if (typeof Hawk !== 'undefined') {
      g = 'Излучение Хокинга';
      const PI = Math.PI, page = [[0, 'скаляр', 7.44e-5], [.5, 'нейтрино, одно состояние', 4.09e-5], [1, 'фотон', 3.37e-5], [2, 'гравитон', 3.8e-6]];
      for (const [sp, nm, ref] of page) add(g, 'Мощность P·M²: ' + nm + ' против таблиц Пейджа', Hawk.spinTable(sp).P, ref, .015, '', 'Page (1976)');
      for (const [sp, l, w] of [[0, 0, .1], [1, 1, .2], [2, 2, .3], [.5, .5, .2]]) add(g, 'Поток |A|² − |B|² = 1, s = ' + sp, Hawk.greybody(sp, l, w).flux, 0, 1e-3, '', 'сохранение вероятности', 'exp');
      // формулы — пределы ω → 0: на конечной частоте есть поправка порядка 2πMω, снимаем её экстраполяцией Ричардсона
      const lim = (sp, l, law) => { const q = w => Hawk.greybody(sp, l, w).T / law(w); return 2 * q(.001) - q(.002); };
      add(g, 'Скаляр при ω → 0: Γ/(16M²ω²)', lim(0, 0, w => 16 * w * w), 1, .005, '', 'сечение = площадь горизонта');
      add(g, 'Фотон при ω → 0: Γ/(64ω⁴/9)', lim(1, 1, w => 64 * w ** 4 / 9), 1, .005, '', 'Старобинский–Чурилов');
      add(g, 'Гравитон при ω → 0: Γ/(256ω⁶/225)', lim(2, 2, w => 256 * w ** 6 / 225), 1, .005, '', 'Старобинский–Чурилов');
      add(g, 'Нейтрино при ω → 0: σ = 2πM²', 2 * PI * lim(.5, .5, w => w * w), 2 * PI, .005, 'M²', 'Унру (1976)');
      {
        const t = Hawk.spinTable(0); let h = 0, n = 0; t.W.forEach((w, i) => { if (w > .6) { h += t.sigma[i]; n++; } });
        add(g, 'Скаляр при больших ω: σ против тени 27πM²', h / n, 27 * PI, .01, 'M²', 'геометрическая оптика');
      }
      {
        const eps = .05, d = Math.atan(eps); let sxy = 0, sxx = 0;
        for (let i = 1; i <= 12; i++) { const nu = .2 * i; sxy += nu * Hawk.bogoRatio(nu, 1, eps); sxx += nu * nu; }
        add(g, 'Численный Фурье: T = κ/2π из наклона ln|β/α|²', 2 * PI / (-(sxy / sxx) * (PI / (PI - 2 * d))), 1, .005, 'κ/2π', 'из разложения, без подстановки Планка');
      }
      {
        const smp = Hawk.sampler(1); let seed = 5, cnt = 0, sum = 0; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
        for (let i = 0; i < 400000; i++) { const e = smp(rnd); if (e.pass) { cnt++; sum += e.w; } }
        add(g, 'Средняя энергия фотона: выборка отбором против интеграла', sum / cnt, Hawk.spinTable(1).mean, .005, '1/M', cnt + ' прошедших квантов');
      }
      add(g, 'Унру = Толман у горизонта, r = 2.00001M', Hawk.unruh(2.00001), Hawk.tolman(2.00001), 1e-4, '', 'T_U → T_H/√f');
      add(g, 'Солнце: доля мощности (γ + g) от оценки чёрным телом', (Hawk.spinTable(1).P + Hawk.spinTable(2).P) * 15360 * PI, 1.81, .02, '', 'время жизни в 1.8 раза короче');
    }
    /* --- Наблюдатели --- */
    if (typeof Hawk !== 'undefined') {
      g = 'Системы отсчёта';
      const PI = Math.PI;
      for (const r of [10, 4, 2.5, 2.05]) {
        const st = Hawk.shadowAngle('static', r), v = Math.sqrt(2 / r), ab = Math.acos((Math.cos(st) + v) / (1 + v * Math.cos(st)));
        add(g, 'Тень падающего: тетрада Пенлеве против буста, r = ' + r, Hawk.shadowAngle('fall', r), ab, 1e-6, 'рад', 'две независимые дороги');
      }
      {
        const L = Hawk.frameLUT('fall', 4, 2200); let lc = 0; for (let i = 0; i < L.NR; i++) if (L.fate[i] === 1) { lc = PI * (i + .5) / L.NR; break; }
        add(g, 'Край тени падающего, r = 4M: трассировка лучей против барьера', lc, Hawk.shadowAngle('fall', 4), 3e-3, 'рад');
      }
      add(g, 'Неподвижный на r = 3M видит тень ровно в полнеба', Hawk.shadowAngle('static', 3), PI / 2, 1e-9, 'рад');
      {
        const s = BH.spacetime(0, 0), r0 = 22, p = BH.makeParticle(s, { E: 1, L: 0, r: r0, v: BH.rstar(s, r0), dir: -1 }), t0 = Hawk.tPG(p.v, p.r); let d = 0;
        while (p.r > .05) { BH.advance(s, p, .006); d = Math.max(d, Math.abs(Hawk.tPG(p.v, p.r) - t0 - p.tau)); }
        add(g, 'T Пенлеве = τ падающего, включая под горизонтом: дрейф', d, 0, 2e-3, 'M', 'частица с E = 1', 'exp');
      }
      {
        const s = BH.spacetime(0, 0), p = BH.makeParticle(s, { E: 1, L: 0, r: 8, v: BH.rstar(s, 8), dir: -1 }); let r1 = 0, v1 = 0, t1 = 0;
        while (p.r > 2) { r1 = p.r; v1 = p.v; t1 = p.tau; BH.advance(s, p, .002); }
        add(g, 'На горизонте падающий видит внешний свет с ν/ν∞ = 1/2', (p.v - v1) / (p.tau - t1), .5, 3e-3, '', 'dv/dτ = 1/(1 + √(2M/r))');
      }
      {
        const q = Hawk.rayInit('fall', 1.3, 1.1), lhs = q.w * q.w + q.u * q.u * (1 - 2 * q.u), rhs = 1 / (q.b * q.b);
        add(g, 'Начальные данные луча под горизонтом на связи Бине', lhs, rhs, 1e-12, '', 'u′² + u²f = 1/b²');
      }
      add(g, 'Скорость на ISCO относительно неподвижного', 1 / Math.sqrt(6 - 2), .5, 1e-12, 'c');
      const nb = Hawk.boostDir(.6, .8, 0, 1, 0, 0, .5);
      add(g, 'Буст сохраняет единичную длину направления', Math.hypot(nb[0], nb[1], nb[2]), 1, 1e-12, '');
    }
    /* --- Машины времени --- */
    if (typeof Tm !== 'undefined') {
      g = 'Машины времени';
      const PI = Math.PI;
      for (const a of [.3, .9, 2]) add(g, 'Керр a = ' + a + ': граница зоны, сканирование g_φφ против корня кубики', Tm.zones('kerr', { a }, -6, -.001)[0][0], Tm.ctcKerr(a), 1e-8, 'M', 'r³ + a²r + 2Ma² = 0');
      add(g, 'Керр, малый спин a = 10⁻⁵: r ≈ −(2Ma²)^{1/3}', Tm.ctcKerr(1e-5), -Math.cbrt(2e-10), 2e-3, 'M', 'поправка ∝ a^{2/3}');
      out.push({ group: g, name: 'Керр: при r > 0 зоны нет ни при каком спине', value: [.5, 1, 3].reduce((s, a) => s + Tm.zones('kerr', { a }, .01, 50).length, 0), expect: 0, tol: 0, unit: '', note: 'g_φφ положительна снаружи кольца', dev: 0, ok: [.5, 1, 3].every(a => !Tm.zones('kerr', { a }, .01, 50).length) });
      { const r = 3.7, a = .9, q = Tm.block('kerr', { a }, r); add(g, 'Керр: определитель блока равен Δ', q.gtp * q.gtp - q.gtt * q.gpp, r * r - 2 * r + a * a, 1e-12, ''); }
      out.push({ group: g, name: 'Заряженная дыра: зон нет', value: Tm.zones('bh', { q: .9 }, .05, 50).length, expect: 0, tol: 0, unit: '', note: 'контрольный образец', dev: 0, ok: Tm.zones('bh', { q: .9 }, .05, 50).length === 0 });
      add(g, 'Струна: граница зоны против 4GJ/(1 − 4Gμ)', Tm.zones('string', { gm: .1 }, .01, 5)[0][1], Tm.ctcString(.1), 1e-8, '4GJ');
      add(g, 'Струна: сдвиг за оборот на оси = 8πGJ', Math.abs(Tm.cone(Tm.block('string', { gm: .1 }, 1e-9)).lapPerLoop), 2 * PI, 1e-8, '4GJ', 'время Дезера–Джекива–т Хоофта');
      add(g, 'Гёдель: граница зоны против √2 ln(1 + √2)', Tm.zones('godel', {}, .01, 3)[0][0], Tm.ctcGodel(), 1e-8, 'c/ω');
      add(g, 'Гёдель: коэффициент радиуса', Tm.ctcGodel(), 1.2465, 1e-4, 'c/ω');
      for (const gmu of [.2, .3, .49]) add(g, 'Цилиндр Gμ/c² = ' + gmu + ': зона против R exp[(π − 3β)/tan β]', Tm.zones('cyl', { gmu }, 1.0000001, 1e6, 6000, true)[0][0], Tm.ctcCyl(gmu), 1e-6, 'R');
      out.push({ group: g, name: 'Цилиндр: ниже порога 1/8 зоны нет', value: Tm.zones('cyl', { gmu: .12 }, .01, 1e8, 6000, true).length, expect: 0, tol: 0, unit: '', note: 'Gμ/c² = 0.12', dev: 0, ok: Tm.zones('cyl', { gmu: .12 }, .01, 1e8, 6000, true).length === 0 });
      for (const gmu of [.05, .125, .3]) {
        const h = 1e-6, p = { gmu }, a = Math.sqrt(2 * gmu);
        const qo = Tm.block('cyl', p, 1 + 1e-9), qi = Tm.block('cyl', p, 1);
        add(g, 'Цилиндр Gμ/c² = ' + gmu + ': g_φφ непрерывна на поверхности', qo.gpp, qi.gpp, 1e-7, '');
        const dO = (Tm.block('cyl', p, 1 + 2 * h).gpp - Tm.block('cyl', p, 1 + h).gpp) / h, dI = (Tm.block('cyl', p, 1).gpp - Tm.block('cyl', p, 1 - h).gpp) / h;
        add(g, 'Цилиндр Gμ/c² = ' + gmu + ': производная g_φφ непрерывна', dO, dI, 1e-3, '', 'сшивка решений');
        const q = Tm.block('cyl', p, 7); add(g, 'Цилиндр Gμ/c² = ' + gmu + ': определитель блока снаружи = r²', q.gtp * q.gtp - q.gtt * q.gpp, 49, 1e-7, 'R²');
      }
      add(g, 'Порог цилиндра в СИ', C.c * C.c / (8 * C.G), 1.68e26, 3e-3, 'кг/м', 'масса Земли на 3.5 см');
      { const eq = (gm, ga) => Tm.halfTrace([{ gm, gamma: ga, dir: 0 }, { gm, gamma: ga, dir: PI }]); const gm = .03, ga = 4, d = 8 * PI * gm;
        add(g, 'Голономия равной пары против формулы 1 − 2 sin²(δ/2) cosh²ξ', eq(gm, ga), 1 - 2 * Math.sin(d / 2) ** 2 * ga * ga, 1e-10, '');
        let lo = 1, hi = 1e4; for (let i = 0; i < 80; i++) { const m = Math.sqrt(lo * hi); eq(gm, m) < -1 ? hi = m : lo = m; }
        add(g, 'Порог Готта бисекцией по следу против 1/sin(4πGμ)', Math.sqrt(lo * hi), Tm.gottThreshold(gm), 1e-8, 'γ');
        const A = { gm: .02, gamma: 3, dir: .7 }, B = { gm: .05, gamma: 2, dir: 2.9 }, d1 = 8 * PI * A.gm, d2 = 8 * PI * B.gm;
        add(g, 'Неравные струны под углом: след против относительной быстроты', Tm.halfTrace([A, B]), Math.cos(d1 / 2) * Math.cos(d2 / 2) - Math.sin(d1 / 2) * Math.sin(d2 / 2) * Math.cosh(Tm.relRapidity(A, B)), 1e-10, '');
        const H = Tm.holonomy(A); add(g, 'Голономия лежит в SL(2,R): det = 1', H[0] * H[3] - H[1] * H[2], 1, 1e-10, '');
        add(g, 'Две покоящиеся струны: углы складываются', 2 * Math.acos(Tm.halfTrace([{ gm: .02, gamma: 1, dir: 0 }, { gm: .05, gamma: 1, dir: 0 }])), 8 * PI * .07, 1e-10, 'рад', 'энергия аддитивна'); }
      { const b = 2.7; add(g, 'Экзотическая масса Эллиса: квадратура против −πb/2', Tm.ellisExotic(b), -PI * b / 2, 1e-6, 'M');
        add(g, 'Горловина 1 м в массах Юпитера', PI / 2 * C.c * C.c / C.G / 1.898e27, 1.11, 5e-3, '', 'Висcер: порядка массы Юпитера');
        const w = Tm.wormhole(1, .9, 10); add(g, 'Нора: сдвиг времени T(1 − 1/γ)', w.shift, 10 * (1 - Math.sqrt(1 - .81)), 1e-12, 'лет');
        out.push({ group: g, name: 'Нора: машина включается ровно при S > D', value: +(Tm.wormhole(4.5, .9, 8).ctc) + 2 * +(Tm.wormhole(4.6, .9, 8).ctc), expect: 1, tol: 0, unit: '', note: 'S = 4.513 лет', dev: 0, ok: Tm.wormhole(4.5, .9, 8).ctc && !Tm.wormhole(4.6, .9, 8).ctc }); }
      for (const [v, be] of [[3, .4], [3, .7], [10, .5], [1.5, .99]]) add(g, 'Варп v = ' + v + ', β = ' + be + ': сложение скоростей против Лоренца', Tm.warpLoop(v, be), Tm.warpLoopLorentz(v, be), 1e-9, 'D/c');
      { const v = 3, th = Tm.warpThreshold(v); add(g, 'Варп: на пороге β = 2v/(1 + v²) круг занимает ноль', Tm.warpLoop(v, th), 0, 1e-12, 'D/c', '', 'exp');
        out.push({ group: g, name: 'Варп: чуть выше порога прибытие раньше старта', value: Tm.warpLoop(v, th + .01), expect: null, tol: 0, unit: 'D/c', note: 'должно быть меньше нуля', dev: 0, ok: Tm.warpLoop(v, th + .01) < 0 && Tm.warpLoop(v, th - .01) > 0 }); }
      { let worst = 0, flips = true;
        for (const [kind, p, r] of [['kerr', { a: .9 }, 5], ['kerr', { a: 2 }, -.4], ['kerr', { a: 2 }, 3], ['string', { gm: .1 }, .5], ['string', { gm: .1 }, 3], ['godel', {}, .5], ['godel', {}, 2], ['cyl', { gmu: .3 }, 2], ['cyl', { gmu: .3 }, 40]]) {
          const q = Tm.block(kind, p, r), c = Tm.cone(q); if (!c) continue;
          for (const v of [c.tip, c.other]) { const n = Math.hypot(v.T, v.P) ** 2 || 1, res = (q.gtt * v.T * v.T + 2 * q.gtp * v.T * v.P + q.gpp * v.P * v.P) / n; worst = Math.max(worst, Math.abs(res)); }
          if ((c.tip.T < 0) !== (q.gpp < 0)) flips = false;
        }
        add(g, 'Лучи конуса лежат на нуль-конусе метрики: невязка', worst, 0, 1e-9, '', '', 'exp');
        out.push({ group: g, name: 'Конус опрокидывается ровно там, где g_φφ < 0', value: flips ? 1 : 0, expect: 1, tol: 0, unit: '', note: 'детектор и картинка согласованы', dev: flips ? 0 : 1, ok: flips }); }
    }
    return out;
  }
  return { run };
})();
if (typeof module !== 'undefined') module.exports = BHChecks;
