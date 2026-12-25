/* Общий пульт, планировщик кадров, форматирование, таблица оценок, разделы про метрику. */
const $ = id => document.getElementById(id);
const CC = BH.C;
const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

const PRESETS = [
  { n: 'Sgr A*, 4.3·10⁶ M☉', m: 4.3e6, D: 8.28e3, a: 0 },
  { n: 'M87*, 6.5·10⁹ M☉', m: 6.5e9, D: 16.8e6, a: 0 },
  { n: 'TON 618, 4·10¹⁰ M☉', m: 4e10, D: 3e9, a: 0 },
  { n: 'GW150914, 62 M☉', m: 62, D: 4.1e8, a: .67 },
  { n: 'Лебедь X-1, 21 M☉', m: 21.2, D: 2.22e3, a: .95 },
  { n: 'Масса Солнца', m: 1, D: 10, a: 0 },
  { n: 'Масса Земли', m: 5.97217e24 / CC.Msun, D: 1, a: 0 },
  { n: 'Первичная, испаряется сейчас', m: 1.73e11 / CC.Msun, D: 1, a: 0 },
];
const S = { logM: Math.log10(4.3e6), a: 0, Q: 0, logD: Math.log10(8.28e3), mdot: 1 };
S.M = () => 10 ** S.logM; S.st = () => BH.spacetime(S.a, S.Q);
const listeners = { mass: [], space: [] };
const onMass = f => listeners.mass.push(f), onSpace = f => listeners.space.push(f);
let pendMass = false, pendSpace = false, pendRaf = 0;
function emit(kind) {
  if (kind === 'space') pendSpace = true; pendMass = true;
  if (pendRaf) return;
  pendRaf = requestAnimationFrame(() => { pendRaf = 0; const a = pendSpace, b = pendMass; pendSpace = pendMass = false; if (a) listeners.space.forEach(f => f()); if (b) listeners.mass.forEach(f => f()); });
}

/* планировщик: тикают только видимые симуляторы */
const Views = [];
function addView(el, tick) { const v = { el, tick, vis: false }; Views.push(v); new IntersectionObserver(es => { v.vis = es[0].isIntersecting; }, { threshold: .02 }).observe(el); return v; }
let lastT = 0;
function loop(t) { const dt = Math.min((t - lastT) / 1000, .1); lastT = t; for (const v of Views) if (v.vis) v.tick(dt, t); requestAnimationFrame(loop); }

/* холст с учётом плотности пикселей */
function mkCanvas(host, id) {
  if (typeof host === 'string') host = $(host);
  const cv = document.createElement('canvas'); if (id) cv.id = id; host.appendChild(cv);
  const o = { cv, g: cv.getContext('2d'), W: 0, H: 0, dpr: 1, fit() {
    const W = host.clientWidth, H = host.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (W !== o.W || H !== o.H || d !== o.dpr) { o.W = W; o.H = H; o.dpr = d; cv.width = Math.round(W * d); cv.height = Math.round(H * d); o.g.setTransform(d, 0, 0, d, 0, 0); return true; }
    return false;
  } };
  return o;
}
const PLATE = { mut: '#7d8094', fg: '#d9d9e2', rule: '#262a3b', cool: '#5ea8ff', warm: '#ff8a4c', gold: '#f2c14e', white: '#f4f3ee', green: '#3ec79a' };

/* ---------- единицы ---------- */
const pow10str = (v, d = 3) => fmtNum(v, d);
function fmtLen(m) {
  const a = Math.abs(m);
  if (a < 1e-12) return pow10str(m) + ' м';
  if (a < 1e-3) return fmtNum(m * 1e6, 3) + ' мкм';
  if (a < 1) return fmtNum(m * 1e3, 3) + ' мм';
  if (a < 1e3) return fmtNum(m, 3) + ' м';
  if (a < 1e9) return fmtNum(m / 1e3, 3) + ' км';
  if (a < 3e15) return fmtNum(m / CC.AU, 3) + ' а.е.';
  return fmtNum(m / CC.pc, 3) + ' пк';
}
function fmtTime(s) {
  const a = Math.abs(s);
  if (a < 1e-9) return fmtNum(s, 3) + ' с';
  if (a < 1e-6) return fmtNum(s * 1e9, 3) + ' нс';
  if (a < 1e-3) return fmtNum(s * 1e6, 3) + ' мкс';
  if (a < 1) return fmtNum(s * 1e3, 3) + ' мс';
  if (a < 120) return fmtNum(s, 3) + ' с';
  if (a < 7200) return fmtNum(s / 60, 3) + ' мин';
  if (a < 172800) return fmtNum(s / 3600, 3) + ' ч';
  if (a < 2 * CC.yr) return fmtNum(s / 86400, 3) + ' сут';
  return fmtNum(s / CC.yr, 3) + ' лет';
}
const fmtFreq = f => f >= 1e6 ? fmtNum(f / 1e6, 3) + ' МГц' : f >= 1e3 ? fmtNum(f / 1e3, 3) + ' кГц' : f >= 1 ? fmtNum(f, 3) + ' Гц' : fmtNum(f * 1e3, 3) + ' мГц';
const fmtAngle = rad => { const u = rad * 180 / Math.PI * 3600 * 1e6; return u < 1e3 ? fmtNum(u, 3) + ' мкс дуги' : u < 1e6 ? fmtNum(u / 1e3, 3) + ' мс дуги' : fmtNum(u / 1e6, 3) + '″'; };
function ladder(v, rows) {            // ближайший знакомый масштаб
  let best = rows[0], bd = Infinity;
  for (const r of rows) { const d = Math.abs(Math.log(v / r[0])); if (d < bd) { bd = d; best = r; } }
  return fmtNum(v / best[0], 2) + ' × ' + best[1];
}
const L_LEN = [[8.4e-16, 'радиус протона'], [5.3e-11, 'радиус Бора'], [7e-6, 'эритроцит'], [1e-4, 'толщина волоса'], [.02, 'монета'], [1.75, 'рост человека'], [100, 'футбольное поле'], [8849, 'Эверест'], [6.371e6, 'радиус Земли'], [6.957e8, 'радиус Солнца'], [CC.AU, 'орбита Земли'], [4.5e12, 'орбита Нептуна'], [9.46e15, 'световой год']];
const L_TIME = [[1e-15, 'период света'], [1e-9, 'наносекунда'], [3.3e-6, 'свет проходит 1 км'], [.3, 'моргание'], [60, 'минута'], [3600, 'час'], [86400, 'сутки'], [CC.yr, 'год'], [100 * CC.yr, 'век'], [4.35e17, 'возраст Вселенной']];
const L_DENS = [[1.2, 'воздух'], [1000, 'вода'], [1.9e4, 'золото'], [1.5e5, 'ядро Солнца'], [2.3e17, 'ядерная плотность']];
const L_TEMP = [[2.725, 'реликтовый фон'], [300, 'комната'], [5772, 'поверхность Солнца'], [1.57e7, 'ядро Солнца']];
const L_POW = [[100, 'лампочка'], [1e9, 'энергоблок АЭС'], [1.74e17, 'Солнце на Земле'], [3.828e26, 'Солнце'], [1e37, 'Млечный Путь']];

/* ---------- пульт ---------- */
function refreshBar() {
  $('gMv').textContent = fmtNum(S.M(), 3) + ' M☉';
  $('gav').textContent = S.a.toFixed(3); $('gQv').textContent = S.Q.toFixed(2);
}
function clampSpace(changed) {
  const lim = .9995;
  if (S.a * S.a + S.Q * S.Q > lim) {
    if (changed === 'a') S.Q = Math.sqrt(Math.max(lim - S.a * S.a, 0)); else S.a = Math.sqrt(Math.max(lim - S.Q * S.Q, 0));
    $('ga').value = S.a; $('gQ').value = S.Q;
  }
}
function setSpace(a, Q) { S.a = a; S.Q = Q; $('ga').value = a; $('gQ').value = Q; refreshBar(); emit('space'); }
function initBar() {
  $('gM').value = S.logM;
  const sel = $('gP'); PRESETS.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p.n; sel.appendChild(o); });
  const cu = document.createElement('option'); cu.value = 'x'; cu.textContent = 'Своя масса'; sel.appendChild(cu);
  sel.addEventListener('change', () => {
    const p = PRESETS[+sel.value]; if (!p) return;
    S.logM = Math.log10(p.m); $('gM').value = S.logM; S.logD = Math.log10(p.D); $('estD').value = S.logD;
    if (p.a !== S.a) { S.a = p.a; S.Q = 0; $('ga').value = p.a; $('gQ').value = 0; emit('space'); } else emit('mass');
    refreshBar();
  });
  $('gM').addEventListener('input', e => { S.logM = +e.target.value; sel.value = 'x'; refreshBar(); emit('mass'); });
  $('ga').addEventListener('input', e => { S.a = +e.target.value; clampSpace('a'); refreshBar(); emit('space'); });
  $('gQ').addEventListener('input', e => { S.Q = +e.target.value; clampSpace('Q'); refreshBar(); emit('space'); });
  refreshBar();
}

/* ---------- таблица оценок ---------- */
const EST_ROWS = [
  { g: 'Геометрия' },
  { k: 'rs', n: 'Радиус Шварцшильда', tex: 'r_s=2GM/c^2', v: e => fmtLen(e.rs), c: e => ladder(e.rs, L_LEN) },
  { k: 'rp', n: 'Горизонт при текущих a, Q', tex: 'r_+=M+\\sqrt{M^2-a^2-Q^2}', v: e => fmtLen(e.rp), c: e => fmtNum(e.rp / e.rg, 4) + ' GM/c²' },
  { k: 'rph', n: 'Фотонная орбита, по вращению', tex: 'r_{\\rm ph}=3M\\ (a=0)', v: e => fmtLen(e.rph), c: e => fmtNum(e.rph / e.rg, 4) + ' GM/c²' },
  { k: 'isco', n: 'ISCO, по вращению', tex: 'r_{\\rm ISCO}=6M\\ (a=0)', v: e => fmtLen(e.risco), c: e => fmtNum(e.risco / e.rg, 4) + ' GM/c²' },
  { k: 'rho', n: 'Средняя плотность под r_s', tex: '\\bar\\rho=\\tfrac{3c^6}{32\\pi G^3M^2}', v: e => fmtNum(e.rho, 3) + ' кг/м³', c: e => ladder(e.rho, L_DENS) },
  { g: 'Время' },
  { k: 'tg', n: 'Световое время', tex: 't_g=GM/c^3', v: e => fmtTime(e.tg), c: e => ladder(e.tg, L_TIME) },
  { k: 'tisco', n: 'Период на ISCO', tex: 'T=2\\pi/\\Omega_{\\rm ISCO}', v: e => fmtTime(e.Tisco), c: e => ladder(e.Tisco, L_TIME) },
  { k: 'tau', n: 'Самый долгий путь под горизонтом', tex: '\\tau_{\\max}=\\pi GM/c^3', v: e => fmtTime(e.tauH), c: e => ladder(e.tauH, L_TIME) },
  { k: 'qnm', n: 'Частота звона, ℓ = m = 2', tex: 'f\\simeq\\frac{c^3}{2\\pi GM}[1.53-1.16(1-a_*)^{0.13}]', v: e => fmtFreq(e.qnm), c: e => e.qnm > 20 && e.qnm < 2e4 ? 'в слышимом диапазоне' : e.qnm > 2e4 ? 'выше слуха' : 'ниже слуха' },
  { g: 'Приливы' },
  { k: 'tide', n: 'Прилив на теле 2 м у r_s', tex: '\\Delta a=c^6h/(4G^2M^2)', v: e => fmtNum(e.tide, 3) + ' м/с²', c: e => fmtNum(e.tide / CC.g0, 3) + ' g, ' + (e.tide > 100 * CC.g0 ? 'смертельно снаружи горизонта' : 'горизонт пройдёте живым') },
  { g: 'Термодинамика' },
  { k: 'TH', n: 'Температура Хокинга', tex: 'T_H=\\hbar\\kappa/(2\\pi k_Bc)', v: e => fmtNum(e.TH, 3) + ' К', c: e => (e.TH < 2.725 ? 'холоднее реликтового фона: растёт' : 'горячее реликтового фона: испаряется') },
  { k: 'S', n: 'Энтропия', tex: 'S=k_BA/(4l_P^2)', v: e => fmtNum(e.S, 3) + ' k', c: () => 'на единицу постоянной Больцмана' },
  { k: 'PH', n: 'Мощность излучения Хокинга', tex: 'P=\\hbar c^6/(15360\\pi G^2M^2)', v: e => fmtNum(e.Power, 3) + ' Вт', c: e => ladder(e.Power, L_POW) },
  { k: 'tev', n: 'Время испарения', tex: 't=5120\\pi G^2M^3/(\\hbar c^4)', v: e => fmtTime(e.tEvap), c: e => ladder(e.tEvap, L_TIME) },
  { g: 'Аккреция и наблюдения' },
  { k: 'eta', n: 'КПД диска', tex: '\\eta=1-E_{\\rm ISCO}', v: e => (e.eff * 100).toFixed(2) + ' %', c: () => 'термояд даёт 0.7 %' },
  { k: 'Ledd', n: 'Предел Эддингтона', tex: 'L_{\\rm Edd}=4\\pi GMm_pc/\\sigma_T', v: e => fmtNum(e.Ledd, 3) + ' Вт', c: e => ladder(e.Ledd, L_POW) },
  { k: 'Mdot', n: 'Темп аккреции', tex: '\\dot M=\\dot m\\,L_{\\rm Edd}/(\\eta c^2)', v: e => fmtNum(e.Mdot * CC.yr / CC.Msun, 3) + ' M☉/год', c: () => 'при выбранной доле Эддингтона' },
  { k: 'Tdisk', n: 'Пик температуры диска', tex: '\\sigma T^4=F_{\\max}\\dot Mc^2/r_g^2', v: e => fmtNum(e.Tdisk, 3) + ' К', c: e => e.Tdisk > 1e6 ? 'рентген' : e.Tdisk > 1e4 ? 'ультрафиолет' : e.Tdisk > 3e3 ? 'видимый свет' : 'инфракрасный' },
  { k: 'shadow', n: 'Угловой размер тени', tex: '\\theta=2b_cGM/(c^2D)', v: e => e.thetaShadow ? fmtAngle(e.thetaShadow) : '–', c: e => 'при ' + fmtDist(10 ** S.logD) + '; разрешение EHT ≈ 20 мкс дуги' },
];
function fmtDist(pc) { return pc < 1e3 ? fmtNum(pc, 3) + ' пк' : pc < 1e6 ? fmtNum(pc / 1e3, 3) + ' кпк' : fmtNum(pc / 1e6, 3) + ' Мпк'; }
function initEstTable() {
  const tb = $('estTable').tBodies[0];
  for (const r of EST_ROWS) {
    const tr = document.createElement('tr');
    if (r.g) { tr.className = 'grp'; const td = document.createElement('td'); td.colSpan = 4; td.textContent = r.g; tr.appendChild(td); tb.appendChild(tr); continue; }
    const a = document.createElement('td'); a.textContent = r.n;
    const f = document.createElement('td'); f.textContent = '\\(' + r.tex + '\\)';
    const v = document.createElement('td'); v.className = 'num'; v.id = 'ev-' + r.k;
    const c = document.createElement('td'); c.className = 'cmp'; c.id = 'ec-' + r.k;
    tr.append(a, f, v, c); tb.appendChild(tr);
  }
}
let curE = null;
function refreshEst() {
  const e = curE = BH.estimates(S.M(), S.a, S.Q, 10 ** S.logD, S.mdot);
  for (const r of EST_ROWS) { if (r.g) continue; $('ev-' + r.k).textContent = r.v(e); $('ec-' + r.k).textContent = r.c(e); }
  $('estDv').textContent = fmtDist(10 ** S.logD); $('estMdv').textContent = S.mdot >= .01 ? S.mdot.toFixed(2) : fmtNum(S.mdot, 2);
  const tile = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  $('heroTiles').innerHTML = tile('Горизонт r₊', fmtLen(e.rp)) + tile('Период на ISCO', fmtTime(e.Tisco)) + tile('Прилив на 2 м у r_s', fmtNum(e.tide / CC.g0, 3) + ' g') + tile('Температура Хокинга', fmtNum(e.TH, 3) + ' К');
  return e;
}

/* ---------- зависимости от массы ---------- */
const massPlots = [];
function initMassPlots() {
  const host = $('massPlots');
  const Ms = []; for (let l = -20; l <= 11.001; l += .25) Ms.push(10 ** l);
  const defs = [
    { t: 'Радиус Шварцшильда, м', f: m => 2 * m * CC.rg, h: [[CC.Rearth, 'Земля'], [1.75, 'человек']] },
    { t: 'Средняя плотность под r_s, кг/м³', f: m => BH.estimates(m).rho, h: [[1000, 'вода'], [2.3e17, 'ядро атома']] },
    { t: 'Прилив на теле 2 м у r_s, м/с²', f: m => BH.estimates(m).tide, h: [[100 * CC.g0, '100 g']] },
    { t: 'Температура Хокинга, К', f: m => BH.estimates(m).TH, h: [[2.725, 'реликтовый фон']] },
    { t: 'Время испарения, лет', f: m => BH.estimates(m).tEvap / CC.yr, h: [[1.38e10, 'возраст Вселенной']] },
    { t: 'Пик температуры диска при L_Edd, К', f: m => BH.estimates(m).Tdisk, h: [[5772, 'Солнце']] },
  ];
  for (const d of defs) {
    const w = document.createElement('div'), h = document.createElement('h4'); h.textContent = d.t; w.appendChild(h);
    const p = document.createElement('div'); w.appendChild(p); host.appendChild(w);
    const pts = Ms.map(m => [m, d.f(m)]);
    const pl = new Plot(p, { height: 170, xlog: true, ylog: true, x: [1e-20, 1e11], xname: 'M/M☉', xlabel: 'M/M☉', xTicks: 4, yTicks: 4, series: [{ name: d.t, slot: 1, pts }], hlines: d.h.map(x => ({ y: x[0], label: x[1], dash: true, left: true })), onClick: x => { S.logM = Math.log10(x); $('gM').value = S.logM; $('gP').value = 'x'; refreshBar(); emit('mass'); }, aria: d.t });
    massPlots.push({ pl, f: d.f });
  }
}
function refreshMassPlots() {
  const M = S.M();
  for (const m of massPlots) m.pl.set({ vlines: [{ x: M, strong: true }], dots: [{ x: M, y: m.f(M), r: 4 }] });
}
let pDisk, pSpin, pMetric, pKret;
function refreshDisk() {
  const e = curE; if (!e) return;
  const t = e.table, pts = [], pk = [];
  const K = e.Mdot * CC.c * CC.c / (e.rg * e.rg) / CC.sigma;
  for (let r = t.rms * 1.002; r < 400; r *= 1.03) pts.push([r, Math.pow(t.flux(r) * K, .25)]);
  pDisk.set({ series: [{ name: 'T(r)', slot: 2, pts }], vlines: [{ x: t.rms, label: 'ISCO', dash: true }, { x: t.rPeak, label: 'пик', row: 1 }], dots: [{ x: t.rPeak, y: e.Tdisk }], ty: v => fmtNum(v, 3) + ' К' });
}
function refreshSpin() {
  const as = [], pp = [], pr = [], ph = [], pm = [], hz = [];
  for (let i = 0; i <= 80; i++) {
    const a = .998 * i / 80; as.push(a);
    const s = BH.spacetime(a, 0);
    hz.push([a, s.rp]); pp.push([a, BH.iscoBardeen(a)]); pr.push([a, BH.iscoBardeen(-a)]); ph.push([a, BH.photonKerr(a)]); pm.push([a, BH.photonKerr(-a)]);
  }
  const s = S.st();
  pSpin.set({ series: [
    { name: 'ISCO ретроград.', slot: 2, pts: pr }, { name: 'Фотон ретроград.', slot: 4, pts: pm }, { name: 'ISCO проград.', slot: 1, pts: pp }, { name: 'Фотон проград.', slot: 3, pts: ph }, { name: 'Горизонт', slot: 7, pts: hz },
  ], vlines: [{ x: S.a, strong: true }], dots: [{ x: S.a, y: BH.iscoBardeen(S.a), slot: 1 }] });
}
function refreshMetricPlots() {
  const s = S.st(), a = s.a, q2 = s.Q * s.Q, gtt = [], grr = [], gpp = [];
  for (let r = Math.max(s.rm * 1.0 + .02, .2); r <= 12; r += .02) {
    const D = BH.delta(s, r), w = (2 * r - q2) / (r * r);
    gtt.push([r, -(1 - w)]); const v = r * r / D; grr.push([r, Math.abs(D) < 1e-3 ? NaN : v]);
  }
  pMetric.set({ series: [{ name: 'g_tt на экваторе', slot: 1, pts: gtt }, { name: 'g_rr', slot: 2, pts: grr }], vlines: [{ x: s.rp, label: 'r₊', dash: true }].concat(s.rm > .03 ? [{ x: s.rm, label: 'r₋', dash: true, row: 1 }] : []).concat(a > 0 ? [{ x: s.rErgo, label: 'эрго', row: 2 }] : []) });
  const k = [];
  const M = S.M(), rg = M * CC.rg;
  for (let r = .5; r <= 20; r *= 1.04) k.push([r, 48 * rg * rg / (r * rg) ** 6]);
  pKret.set({ series: [{ name: 'K', slot: 7, pts: k }], vlines: [{ x: 2, label: 'r_s', dash: true }], dots: [{ x: 2, y: 48 * rg * rg / (2 * rg) ** 6, label: fmtNum(48 * rg * rg / (2 * rg) ** 6, 2) + ' м⁻⁴' }], ty: v => fmtNum(v, 3) + ' м⁻⁴' });
}

/* ---------- параболоид Фламма ---------- */
function initFlamm() {
  const c = mkCanvas('cFlamm'); let yaw = .6, pitch = .55, drag = null;
  const host = $('cFlamm'); host.style.touchAction = 'pan-y'; host.style.cursor = 'grab';
  function draw() {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const s = BH.spacetime(0, S.Q), rp = s.rp, zOf = [], Rmax = 16, N = 180;
    let z = 0; const rs = [], zs = [];
    for (let i = 0; i <= N; i++) {
      const r = rp + (Rmax - rp) * (i / N) ** 2; if (i) { const r0 = rs[i - 1], rm = .5 * (r + r0), f = BH.delta(s, rm) / (rm * rm), dz = Math.sqrt(Math.max(1 / f - 1, 0)) * (r - r0); z += dz; }
      rs.push(r); zs.push(z);
    }
    const sc = Math.min(W, H) / 34, zMid = zs[N] * .55, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const proj = (x, y, z) => { const X = x * cy - y * sy, Y = x * sy + y * cy, Z = z - zMid; return [W / 2 + sc * X, H / 2 + sc * (Y * sp - Z * cp) + 6]; };
    g.lineWidth = 1; g.strokeStyle = 'rgba(150,160,200,.28)';
    for (let k = 0; k < 28; k++) { const t = k / 28 * 2 * Math.PI, ct = Math.cos(t), st = Math.sin(t); g.beginPath(); for (let i = 0; i <= N; i += 4) { const p = proj(rs[i] * ct, rs[i] * st, zs[i]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); }
    for (let i = 0; i <= N; i += 15) { g.beginPath(); for (let k = 0; k <= 72; k++) { const t = k / 72 * 2 * Math.PI, p = proj(rs[i] * Math.cos(t), rs[i] * Math.sin(t), zs[i]); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); }
    const ring = (r, col, lab) => {
      if (r < rp || r > Rmax) return; let i = 0; while (i < N && rs[i] < r) i++;
      g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 96; k++) { const t = k / 96 * 2 * Math.PI, p = proj(r * Math.cos(t), r * Math.sin(t), zs[i]); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
      const p = proj(r * Math.cos(.35), r * Math.sin(.35), zs[i]); g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(lab, p[0] + 5, p[1]);
    };
    ring(rp, PLATE.white, 'горизонт ' + rp.toFixed(2) + 'M'); ring(BH.photonOrbit(s, 1), PLATE.gold, 'фотонная сфера'); ring(BH.isco(s, 1), PLATE.warm, 'ISCO');
  }
  host.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, yaw, pitch]; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', e => { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0]) * .008; pitch = Math.max(.1, Math.min(1.45, drag[3] + (e.clientY - drag[1]) * .006)); draw(); });
  host.addEventListener('pointerup', () => { drag = null; });
  new ResizeObserver(draw).observe(host); onSpace(draw); draw();
}

/* ---------- конусы ---------- */
function initCones() {
  const c = mkCanvas('cCones'), host = $('cCones'); let P = { r: 3.2, T: 6 };
  function draw() {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const s = BH.spacetime(0, S.Q), Rm = 9, Tm = 14, m = { l: 34, r: 10, t: 10, b: 26 };
    const X = r => m.l + (W - m.l - m.r) * r / Rm, Y = T => H - m.b - (H - m.t - m.b) * T / Tm;
    const dr = r => { const f = BH.delta(s, r) / (r * r); return f / (2 - f); };
    // оси и горизонт
    g.strokeStyle = PLATE.rule; g.lineWidth = 1; g.fillStyle = PLATE.mut; g.font = '11px IBM Plex Mono, monospace'; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let r = 0; r <= Rm; r += 2) { g.beginPath(); g.moveTo(X(r), Y(0)); g.lineTo(X(r), Y(Tm)); g.stroke(); g.fillText(r + 'M', X(r), H - m.b + 6); }
    g.textAlign = 'right'; g.textBaseline = 'middle'; for (let T = 0; T <= Tm; T += 4) g.fillText(T, m.l - 6, Y(T));
    g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(X(0), Y(Tm), X(s.rp) - X(0), Y(0) - Y(Tm));
    g.strokeStyle = PLATE.white; g.lineWidth = 2; g.beginPath(); g.moveTo(X(s.rp), Y(0)); g.lineTo(X(s.rp), Y(Tm)); g.stroke();
    g.fillStyle = PLATE.fg; g.textAlign = 'left'; g.textBaseline = 'top'; g.font = '11px IBM Plex Sans, sans-serif'; g.fillText('горизонт', X(s.rp) + 5, Y(Tm) + 3);
    if (s.rm > .05) { g.setLineDash([4, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(X(s.rm), Y(0)); g.lineTo(X(s.rm), Y(Tm)); g.stroke(); g.setLineDash([]); }
    // выходящие лучи
    g.lineWidth = 1; g.strokeStyle = 'rgba(94,168,255,.55)';
    const rays = [[s.rp + .03, 0], [s.rp + .15, 0], [s.rp + .5, 0], [s.rp + 1.2, 0], [s.rp + 2.4, 0], [s.rp + 4, 0], [s.rp + .03, 5], [s.rp + .15, 5], [s.rp + .5, 5], [s.rp + 1.2, 5], [s.rp + 2.4, 5], [s.rp - .03, 2], [s.rp - .03, 8], [s.rp - .4, 0], [s.rp - .4, 5], [s.rp - .8, 3], [s.rp - .8, 9], [s.rp - .03, 12]];
    for (const [r0, T0] of rays) {
      if (r0 <= .03) continue; let r = r0, T = T0; g.beginPath(); g.moveTo(X(r), Y(T));
      for (let i = 0; i < 700 && T < Tm && r > .03 && r < Rm; i++) { const h = .025, v = dr(r); r += v * h; T += h; g.lineTo(X(r), Y(T)); } g.stroke();
    }
    for (let k = 0; k < 24; k += 1.5) { g.strokeStyle = 'rgba(255,138,76,.28)'; g.beginPath(); g.moveTo(X(Rm), Y(k)); g.lineTo(X(Math.max(Rm - (Tm - k), 0)), Y(Math.min(Tm, k + Rm))); g.stroke(); }
    // конус
    const cone = (r, T, big) => {
      const L = big ? 1.6 : .75, vOut = dr(r);
      const a = [X(r + vOut * L), Y(T + L)], b = [X(r - L), Y(T + L)];
      g.fillStyle = big ? 'rgba(242,193,78,.34)' : 'rgba(242,193,78,.16)'; g.beginPath(); g.moveTo(X(r), Y(T)); g.lineTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.closePath(); g.fill();
      g.strokeStyle = PLATE.gold; g.lineWidth = big ? 1.5 : 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(X(r), Y(T)); g.lineTo(b[0], b[1]); g.stroke();
    };
    for (const r of [.7, 1.3, 2.6, 4, 6, 8]) for (const T of [3, 10]) cone(r, T, false);
    cone(P.r, P.T, true);
    g.fillStyle = PLATE.fg; g.font = '12px IBM Plex Mono, monospace'; g.textAlign = 'left'; g.textBaseline = 'bottom';
    const v = dr(P.r), xp = Math.min(X(P.r) + 8, W - 170);
    g.fillText(`dr/dT вых. = ${v.toFixed(3)}`, xp, Y(P.T) - 2);
  }
  host.addEventListener('pointermove', e => {
    const r = host.getBoundingClientRect(), m = { l: 34, r: 10, t: 10, b: 26 };
    P = { r: Math.max(.15, Math.min(8.8, (e.clientX - r.left - m.l) / (r.width - m.l - m.r) * 9)), T: Math.max(0, Math.min(12, (r.height - m.b - (e.clientY - r.top)) / (r.height - m.t - m.b) * 14)) };
    draw();
  });
  new ResizeObserver(draw).observe(host); onSpace(draw); draw();
}
