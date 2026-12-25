/* Космологическая лаборатория: интерфейс. Графики — общий plot.js, физика — cosmo.js. */
const $ = id => document.getElementById(id);
const K = Cos.K, PI = Math.PI;
const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const PS = { de: '#9085e9', cdm: '#3987e5', bar: '#e0682f', nu: '#1fb387', gam: '#d29a12', nul: '#d55181' };
const PLATE = { fg: '#d9d9e2', mut: '#7d8094', rule: '#262a3b', warm: '#ff8a4c', cool: '#5ea8ff', gold: '#f2c14e', white: '#f4f3ee' };
const tileHTML = rows => rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('');
function mkCanvas(id) {
  const host = $(id), cv = document.createElement('canvas'); host.appendChild(cv);
  const o = { host, cv, g: cv.getContext('2d'), W: 0, H: 0, fit() { const W = host.clientWidth, H = host.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (W !== o.W || H !== o.H || d !== o.d) { o.W = W; o.H = H; o.d = d; cv.width = Math.round(W * d); cv.height = Math.round(H * d); o.g.setTransform(d, 0, 0, d, 0, 0); } return W > 0; } };
  return o;
}
const fmtG = mpc => fmtNum(mpc * K.GlyMpc, 3) + ' млрд св. лет';
const fmtGyr = g => g >= 1 ? fmtNum(g, 4) + ' млрд лет' : g >= 1e-3 ? fmtNum(g * 1e3, 3) + ' млн лет' : fmtNum(g * 1e9, 3) + ' лет';

/* ---------- состояние пульта ---------- */
const S = { H: 67.36, Om: .3152, OL: .6847, w: -1 };
let M = null; const listeners = []; let raf = 0;
const onModel = f => listeners.push(f);
function rebuild() { M = Cos.model({ h: S.H / 100, Om: S.Om, OL: S.OL, w: S.w }); }
function emit() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; rebuild(); bar(); listeners.forEach(f => f()); }); }
function bar() {
  $('cHv').textContent = S.H.toFixed(2); $('cOmv').textContent = S.Om.toFixed(3); $('cOLv').textContent = S.OL.toFixed(3); $('cWv').textContent = S.w.toFixed(2);
  const k = M.Ok, el = $('cOk'); el.textContent = 'Ω_k = ' + (Math.abs(k) < 5e-4 ? '0' : k.toFixed(3)) + (Math.abs(k) < 5e-4 ? ', плоская' : k > 0 ? ', открытая' : ', закрытая');
}
function initBar() {
  for (const [id, key] of [['cH', 'H'], ['cOm', 'Om'], ['cOL', 'OL'], ['cW', 'w']]) $(id).addEventListener('input', e => { S[key] = +e.target.value; emit(); });
  $('cReset').addEventListener('click', () => { Object.assign(S, { H: 67.36, Om: .3152, OL: 1 - .3152 - Cos.model().Or, w: -1 }); sync(); emit(); });
}
function sync() { $('cH').value = S.H; $('cOm').value = S.Om; $('cOL').value = S.OL; $('cW').value = S.w; }
const views = []; function addView(el, tick) { const v = { tick, vis: false }; views.push(v); new IntersectionObserver(es => { v.vis = es[0].isIntersecting; }, { threshold: .02 }).observe(el); }
let lastT = 0; function loop(t) { const dt = Math.min((t - lastT) / 1000, .1); lastT = t; for (const v of views) if (v.vis) v.tick(dt); requestAnimationFrame(loop); }

/* ---------- состав ---------- */
const BARYON_SPLIT = [['В галактиках: звёзды и газ', .07], ['Газ вокруг галактик', .05], ['Газ скоплений', .04], ['Холодный межгалактический газ (лес Лайман-α)', .28], ['Тёплый и горячий межгалактический газ', .25], ['Не найдено в 2012, найдено в 2020 по FRB', .31]];
function comps(m, a) {
  const NU = .22710731766, onu = m.Nm ? m.Nm * m.og * NU * Cos.FD(m.p.mnu / (1.67628e-4 * m.p.T / 2.7255) * a) / a ** 4 : 0;
  const c = [
    { k: 'de', n: 'Тёмная энергия', v: m.OL * Math.pow(a, -3 * (1 + m.w)), col: PS.de },
    { k: 'cdm', n: 'Тёмная материя', v: (m.Ocb - m.Ob) / a ** 3, col: PS.cdm },
    { k: 'bar', n: 'Барионы', v: m.Ob / a ** 3, col: PS.bar },
    { k: 'nu', n: 'Массивное нейтрино', v: onu, col: PS.nu },
    { k: 'gam', n: 'Реликтовые фотоны', v: m.og / a ** 4, col: PS.gam },
    { k: 'nul', n: 'Лёгкие нейтрино', v: m.og * NU * m.Nml / a ** 4, col: PS.nul },
  ];
  const tot = c.reduce((s, x) => s + Math.max(x.v, 0), 0); c.forEach(x => { x.f = Math.max(x.v, 0) / tot; }); return c;
}
function squarify(items, x, y, w, h, out) {   // простая полосовая раскладка по убыванию
  if (!items.length) return;
  const tot = items.reduce((s, i) => s + i.f, 0); if (tot <= 0) return;
  let row = [], best = Infinity, i = 0, side = Math.min(w, h);
  const worst = (r, s) => { const sum = r.reduce((a, b) => a + b.f, 0) / tot * w * h, mx = Math.max(...r.map(q => q.f / tot * w * h)), mn = Math.min(...r.map(q => q.f / tot * w * h)); return Math.max(side * side * mx / (sum * sum), sum * sum / (side * side * mn)); };
  for (; i < items.length; i++) { const r2 = row.concat([items[i]]), wv = worst(r2); if (row.length && wv > best) break; row = r2; best = wv; }
  const area = row.reduce((s, q) => s + q.f, 0) / tot * w * h;
  if (w >= h) { const cw = area / h; let yy = y; for (const q of row) { const hh = q.f / tot * w * h / cw; out.push({ q, x, y: yy, w: cw, h: hh }); yy += hh; } squarify(items.slice(i), x + cw, y, w - cw, h, out); }
  else { const ch = area / w; let xx = x; for (const q of row) { const ww = q.f / tot * w * h / ch; out.push({ q, x: xx, y, w: ww, h: ch }); xx += ww; } squarify(items.slice(i), x, y + ch, w, h - ch, out); }
}
function initComp() {
  const c = mkCanvas('cComp'), ep = $('cEpoch');
  function draw() {
    if (!c.fit()) return; const g = c.g, W = c.W, H = c.H, a = Math.pow(10, +ep.value), z = 1 / a - 1, cs = comps(M, a);
    g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    let items = cs.filter(x => x.f > 0).sort((p, q) => q.f - p.f);
    if (Math.abs(+ep.value) < .03) { const b = items.find(x => x.k === 'bar'); items = items.filter(x => x.k !== 'bar').concat(BARYON_SPLIT.map(([n, f], i) => ({ k: 'bar' + i, n, f: f * b.f, col: ['#ff8a4c', '#f07a3e', '#e0682f', '#c95a28', '#b04d22', '#7a3a1f'][i] }))).sort((p, q) => q.f - p.f); }
    const out = []; squarify(items, 0, 0, W, H, out);
    for (const r of out) {
      g.fillStyle = r.q.col; g.fillRect(r.x + 1, r.y + 1, Math.max(r.w - 2, 0), Math.max(r.h - 2, 0));
      if (r.w > 70 && r.h > 34) { g.fillStyle = '#0b0c12'; g.font = '600 13px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; const t = r.q.n; g.fillText(t.length * 7 > r.w - 12 ? t.slice(0, Math.floor((r.w - 12) / 7)) + '…' : t, r.x + 8, r.y + 7); g.font = '12px IBM Plex Mono, monospace'; g.fillText(pct(r.q.f), r.x + 8, r.y + 25); }
    }
    $('cEpochv').textContent = (z < .01 && z > -.01 ? 'сегодня' : z > 0 ? 'z = ' + fmtNum(z, 3) : 'a = ' + fmtNum(a, 3) + ', будущее') + ' · ' + fmtGyr(M.tOf(a) / K.Gyr) + ' от начала';
    $('compCap').textContent = Math.abs(+ep.value) < .03 ? 'Доли плотности энергии сегодня. Барионы раскрыты по тому, где они находятся.' : 'Доли плотности энергии в выбранную эпоху. Мелкие доли видны в списке ниже.';
    ledger(cs);
  }
  ep.addEventListener('input', draw); onModel(draw); new ResizeObserver(draw).observe(c.host); draw();
}
const pct = f => f >= .1 ? (f * 100).toFixed(1) + ' %' : f >= 1e-3 ? (f * 100).toFixed(2) + ' %' : fmtNum(f * 100, 2) + ' %';
function ledger(cs) {
  const box = $('ledger'); box.textContent = '';
  const V = 4 / 3 * PI * (M.particleHorizon * K.Mpc) ** 3, rc = M.rhoCrit;
  const a = Math.pow(10, +$('cEpoch').value);
  for (const x of cs) {
    const row = document.createElement('div'); row.className = 'lrow';
    const k = document.createElement('i'); k.className = 'key'; k.style.background = x.col; k.style.width = '12px'; k.style.height = '12px';
    const n = document.createElement('span'); n.className = 'ln'; n.appendChild(k); n.appendChild(document.createTextNode(x.n));
    const bw = document.createElement('span'); bw.className = 'lbar'; const b = document.createElement('i'); b.style.width = Math.max(0, (Math.log10(Math.max(x.f, 1e-7)) + 7) / 7 * 100) + '%'; b.style.background = x.col; bw.appendChild(b);
    const v = document.createElement('span'); v.className = 'lv'; v.textContent = pct(x.f);
    const m = document.createElement('span'); m.className = 'lv'; m.textContent = Math.abs(Math.log10(a)) < .03 ? fmtNum(x.v * rc * V, 2) + ' кг в видимой части' : '';
    row.append(n, bw, v, m); box.appendChild(row);
  }
}

/* ---------- числа ---------- */
function numbers() {
  const m = M, h = m.h, ng = 2 * 1.2020569 / PI ** 2 * (K.kB * m.p.T / (K.hbar * K.c)) ** 3, nb = m.Ob * m.rhoCrit / K.mp;
  const zs = 1089.92, rS = m.rsOf(1 / (1 + zs)), DMs = m.DM(zs), th = rS / DMs, zeq = m.Ocb / (m.og * (1 + .2271 * m.p.Neff)) - 1;
  const V = 4 / 3 * PI * (m.particleHorizon * K.Mpc) ** 3;
  const zL = solve(z => { const a = 1 / (1 + z); return m.OL * Math.pow(a, -3 * (1 + m.w)) - (m.Ocb + m.onu0) / a ** 3; }, 0, 10);
  const zA = solve(z => { const a = 1 / (1 + z); return m.OL * Math.pow(a, -3 * (1 + m.w)) * (1 + 3 * m.w) + m.Om / a ** 3; }, 0, 10);
  const rows = [
    ['Возраст Вселенной', 't_0=\\int_0^1\\frac{da}{aH}', fmtGyr(m.age), 'Planck 2018: 13.797 ± 0.023 млрд лет'],
    ['Хаббловское время', '1/H_0', fmtGyr(1 / m.H0 / K.Gyr), 'возраст был бы таким при постоянной скорости'],
    ['Хаббловский радиус', 'c/H_0', fmtG(m.dH), fmtNum(m.dH, 4) + ' Мпк'],
    ['Критическая плотность', '\\rho_c=3H_0^2/8\\pi G', fmtNum(m.rhoCrit, 4) + ' кг/м³', fmtNum(m.rhoCrit / K.mp, 3) + ' протона в кубометре'],
    ['Фотонов реликта', 'n_\\gamma=\\frac{2\\zeta(3)}{\\pi^2}\\big(\\frac{kT}{\\hbar c}\\big)^3', fmtNum(ng / 1e6, 4) + ' в см³', 'на миллиард фотонов ' + fmtNum(nb / ng * 1e9, 3) + ' бариона'],
    ['Барионов', 'n_b=\\Omega_b\\rho_c/m_p', fmtNum(nb, 3) + ' в м³', 'η = ' + fmtNum(nb / ng, 3)],
    ['Равенство вещества и излучения', '1+z_{\\rm eq}=\\Omega_m/\\Omega_r', 'z = ' + fmtNum(zeq, 4), 'Planck: 3402 ± 26; возраст ' + fmtGyr(m.tOf(1 / (1 + zeq)) / K.Gyr)],
    ['Рекомбинация', 'z_*', 'z = 1089.92', 'возраст ' + fmtGyr(m.tOf(1 / (1 + zs)) / K.Gyr) + ', T = ' + fmtNum(m.p.T * (1 + zs), 4) + ' К'],
    ['Звуковой горизонт', 'r_*=\\int c_s\\,dt/a', fmtNum(rS, 5) + ' Мпк', 'Planck: 144.43 ± 0.26'],
    ['Угол звукового горизонта', '\\theta_*=r_*/D_M(z_*)', fmtNum(th * 180 / PI, 4) + '°', '100θ* = ' + (100 * th).toFixed(5) + ', Planck 1.04110'],
    ['Вещество и тёмная энергия сравнялись', 'z_\\Lambda', isFinite(zL) ? 'z = ' + fmtNum(zL, 3) : '–', isFinite(zL) ? fmtGyr(m.age - m.tOf(1 / (1 + zL)) / K.Gyr) + ' назад' : ''],
    ['Начало ускорения', '\\ddot a=0', isFinite(zA) ? 'z = ' + fmtNum(zA, 3) : 'нет', isFinite(zA) ? fmtGyr(m.age - m.tOf(1 / (1 + zA)) / K.Gyr) + ' назад' : ''],
    ['Горизонт частиц', '\\chi_p=c\\int_0^1\\frac{da}{a^2H}', fmtG(m.particleHorizon), 'радиус наблюдаемой Вселенной сегодня'],
    ['Горизонт событий', '\\chi_e=c\\int_1^\\infty\\frac{da}{a^2H}', isFinite(m.eventHorizon) ? fmtG(m.eventHorizon) : 'нет', isFinite(m.eventHorizon) ? 'дальше свет, посланный сегодня, никогда не дойдёт' : ''],
    ['Достижимые галактики', '(\\chi_e/\\chi_p)^3', isFinite(m.eventHorizon) ? pct((m.eventHorizon / m.particleHorizon) ** 3) : '100 %', 'доля видимых сегодня, до которых ещё долетит сигнал'],
    ['Масса барионов в видимой части', '\\Omega_b\\rho_cV', fmtNum(m.Ob * m.rhoCrit * V, 3) + ' кг', fmtNum(m.Ob * m.rhoCrit * V / K.mp, 2) + ' барионов'],
    ['Масса тёмной материи там же', '\\Omega_{c}\\rho_cV', fmtNum((m.Ocb - m.Ob) * m.rhoCrit * V, 3) + ' кг', fmtNum((m.Ocb - m.Ob) / m.Ob, 3) + ' раза больше барионов'],
    ['Фотонов в видимой части', 'n_\\gamma V', fmtNum(ng * V, 3), 'энергия: ' + fmtNum(m.og * m.rhoCrit * V, 2) + ' кг'],
  ];
  const tb = $('numTable').tBodies[0]; tb.textContent = '';
  for (const r of rows) { const tr = document.createElement('tr'); r.forEach((v, i) => { const td = document.createElement('td'); if (i === 1) td.textContent = '\\(' + v + '\\)'; else td.textContent = v; if (i === 2) td.className = 'num'; if (i === 3) td.className = 'cmp'; tr.appendChild(td); }); tb.appendChild(tr); }
  if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([tb]).catch(() => {});
  $('heroT').innerHTML = tileHTML([['Возраст', fmtGyr(m.age)], ['Радиус видимой части', fmtG(m.particleHorizon)], ['Критическая плотность', fmtNum(m.rhoCrit / K.mp, 3) + ' протона/м³'], ['Горизонт событий', isFinite(m.eventHorizon) ? fmtG(m.eventHorizon) : 'нет']]);
}
function solve(f, a, b) { let fa = f(a), fb = f(b); if (!(fa * fb < 0)) return NaN; for (let i = 0; i < 80; i++) { const c = .5 * (a + b), fc = f(c); (fa * fc <= 0) ? (b = c, fb = fc) : (a = c, fa = fc); } return .5 * (a + b); }

/* ---------- теория ---------- */
let pFrac, pAt, pPlane, pGrowth;
function theoryCharts() {
  const m = M, A = []; for (let l = -6; l <= 1.0001; l += .02) A.push(Math.pow(10, l));
  const ser = { r: [], m: [], nu: [], de: [], k: [] };
  for (const a of A) { const cs = comps(m, a), E2 = m.E2(a); const fr = v => v / E2; ser.r.push([a, fr(cs[4].v + cs[5].v)]); ser.m.push([a, fr(cs[1].v + cs[2].v)]); ser.nu.push([a, fr(cs[3].v)]); ser.de.push([a, fr(cs[0].v)]); ser.k.push([a, fr(m.Ok / (a * a))]); }
  const s = [{ name: 'Излучение', slot: 4, pts: ser.r }, { name: 'Вещество', slot: 1, pts: ser.m }, { name: 'Тёмная энергия', slot: 7, pts: ser.de }, { name: 'Массивное ν', slot: 3, pts: ser.nu }];
  if (Math.abs(m.Ok) > 1e-3) s.push({ name: 'Кривизна', slot: 8, pts: ser.k, dash: true });
  pFrac.set({ series: s, vlines: [{ x: 1, label: 'сегодня', strong: true }, { x: m.Or / m.Ocb, label: 'равенство', dash: true }] });
  // a(t)
  const ty = 1 / m.H0 / K.Gyr, fate = Cos.fate({ Om: m.Om, OL: m.OL, Or: m.Or, w: m.w }), ref = Cos.fate({ Om: .3152, OL: .68472, Or: m.Or, w: -1 });
  const curve = f => { if (f.bad) return []; const age = isFinite(f.age) ? f.age : 0; return f.back.pts.slice().reverse().concat(f.fwd.pts).map(([t, a]) => [(t + age) * ty, a]); };
  const ser2 = [{ name: 'Planck 2018', slot: 7, pts: curve(ref), dash: true }, { name: 'Текущая модель', slot: 1, pts: curve(fate) }];
  pAt.set({ series: ser2, x: [0, 60], y: [0, 6], vlines: isFinite(fate.age) ? [{ x: fate.age * ty, label: 'сегодня', strong: true }] : [] });
  const endTxt = { forever: 'вечное расширение', crunch: 'Большое сжатие', rip: 'Большой разрыв', open: 'расширение' }[fate.fwd?.end] || '–';
  const startTxt = fate.noBang ? 'Большого взрыва не было: в прошлом отскок' : 'Большой взрыв ' + fmtGyr(fate.age * ty) + ' назад';
  const q0 = m.Om / 2 + m.Or + m.OL * (1 + 3 * m.w) / 2;
  $('fateT').innerHTML = tileHTML([['Начало', startTxt], ['Финал', endTxt + (fate.fwd && (fate.fwd.end === 'crunch' || fate.fwd.end === 'rip') ? ' через ' + fmtGyr(fate.fwd.t * ty) : '')], ['Замедление сегодня q₀', q0.toFixed(3) + (q0 < 0 ? ', ускоряется' : ', тормозит')]]);
  // плоскость
  pPlane.set({ dots: [{ x: S.Om, y: S.OL, slot: 2, label: 'модель' }, { x: .3152, y: .6847, slot: 1, r: 3.5 }] });
  // рост
  const gr = Cos.growth(m), D = [], F = [], aa = [];
  for (let i = 0; i < gr.La.length; i += 10) { const a = Math.exp(gr.La[i]); D.push([a, gr.Ds[i]]); F.push([a, gr.Fs[i]]); aa.push([a, a]); }
  pGrowth.set({ series: [{ name: 'D(a), нормировано на сегодня', slot: 1, pts: D }, { name: 'Без тёмной энергии: D = a', slot: 7, pts: aa, dash: true }, { name: 'Скорость роста f', slot: 3, pts: F }] });
}
function initTheory() {
  pFrac = new Plot('pFrac', { height: 250, xlog: true, x: [1e-6, 10], y: [0, 1.02], xname: 'a', xlabel: 'масштабный фактор a', ylabel: 'доля', aria: 'Доли компонентов от масштабного фактора', tx: v => 'a = ' + fmtNum(v, 3) + ', z = ' + fmtNum(1 / v - 1, 3) });
  pAt = new Plot('pAt', { height: 250, xname: 't, млрд лет', xlabel: 'время от начала, млрд лет', ylabel: 'a(t)', aria: 'Масштабный фактор от времени' });
  const lines = []; const om = []; for (let x = 0; x <= 3.001; x += .01) om.push(x);
  pPlane = new Plot('pPlane', { height: 300, x: [0, 3], y: [-1, 3], xname: 'Ω_m', yname: 'Ω_Λ', xlabel: 'Ω_m', ylabel: 'Ω_Λ', param: true, table: false, aria: 'Плоскость Ω_m, Ω_Λ',
    series: [
      { name: 'Плоская Вселенная', slot: 1, pts: om.map(x => [x, 1 - x]) },
      { name: 'Ускорение сегодня выше', slot: 3, pts: om.map(x => [x, x / 2]), dash: true },
      { name: 'Вечное расширение выше', slot: 2, pts: om.map(x => [x, Cos.foreverBoundary(Math.max(x, 1e-6))]) },
      { name: 'Без Большого взрыва выше', slot: 8, pts: om.filter(x => x > .005).map(x => [x, Cos.noBangBoundary(x)]).filter(p => p[1] < 3.2) },
    ],
    onClick: (x, y) => { S.Om = Math.max(.02, Math.min(2, x)); S.OL = Math.max(-.5, Math.min(2.5, y)); sync(); emit(); },
    after: (g, p) => { g.fillStyle = '#7d8094'; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.fillText('закрытая', p.X(1.9), p.Y(.4)); g.fillText('открытая', p.X(.15), p.Y(-.6)); g.fillText('отскок', p.X(.2), p.Y(2.6)); g.fillText('сжатие', p.X(2.4), p.Y(-.7)); } });
  pGrowth = new Plot('pGrowth', { height: 250, xlog: true, x: [1e-3, 1], y: [0, 1.05], xname: 'a', xlabel: 'масштабный фактор a', aria: 'Рост возмущений' });
  onModel(theoryCharts); theoryCharts();
}

/* ---------- горизонты ---------- */
function initCone() {
  const c = mkCanvas('cCone'), st = { mode: 'proper' }, gz = $('cGal');
  function draw() {
    if (!c.fit()) return; const g = c.g, W = c.W, H = c.H, m = M; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    if (!m.expandsForever) { g.fillStyle = PLATE.fg; g.font = '13px IBM Plex Sans, sans-serif'; g.fillText('Для сжимающейся Вселенной диаграмма не строится: выберите модель с вечным расширением.', 16, 24); return; }
    const Gly = K.GlyMpc, eta1 = m.etaOf(1), etaInf = isFinite(m.eventHorizon) ? eta1 + m.eventHorizon : Infinity, ageG = m.age;
    const aMax = Math.min(8, Math.exp(m.tab.lo + m.tab.dl * m.tab.N) * .99), A = []; for (let l = -3.5; l <= Math.log10(aMax); l += .005) A.push(Math.pow(10, l));
    const conf = st.mode === 'conformal', prop = st.mode === 'proper';
    const T = a => conf ? m.etaOf(a) * Gly : m.tOf(a) / K.Gyr, Xs = (a, chi) => (prop ? a * chi : chi) * Gly;
    const tMax = conf ? Math.min(etaInf * Gly * 1.02, T(aMax)) : Math.min(T(aMax), ageG * 3.2), xMax = prop ? 20 : conf ? Math.min(etaInf * Gly * 1.05, 75) : 70;
    const ml = 40, mr = 12, mt = 12, mb = 28, X = x => ml + (W - ml - mr) * (x + xMax) / (2 * xMax), Y = t => H - mb - (H - mt - mb) * t / tMax;
    g.strokeStyle = PLATE.rule; g.lineWidth = 1; g.fillStyle = PLATE.mut; g.font = '10.5px IBM Plex Mono, monospace'; g.textAlign = 'center'; g.textBaseline = 'top';
    const stepX = xMax > 40 ? 20 : 10; for (let x = -Math.floor(xMax / stepX) * stepX; x <= xMax; x += stepX) { g.beginPath(); g.moveTo(X(x), mt); g.lineTo(X(x), H - mb); g.stroke(); g.fillText(Math.abs(x), X(x), H - mb + 5); }
    g.textAlign = 'right'; g.textBaseline = 'middle'; const stepT = tMax > 40 ? 10 : 5; for (let t = 0; t <= tMax; t += stepT) { g.beginPath(); g.moveTo(ml, Y(t)); g.lineTo(W - mr, Y(t)); g.stroke(); g.fillText(t, ml - 5, Y(t)); }
    g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(prop ? 'собственное расстояние, млрд св. лет' : 'сопутствующее расстояние, млрд св. лет', W - mr, H - 2); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(conf ? 'конформное время, млрд лет' : 'время, млрд лет', ml + 4, mt);
    const line = (fn, col, lw, dash, label) => {
      for (const sgn of [-1, 1]) { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); let pen = false;
        for (const a of A) { const v = fn(a); if (v === null || !isFinite(v)) { pen = false; continue; } const t = T(a); if (t > tMax) break; const p = [X(sgn * v), Y(t)]; if (Math.abs(sgn * v) > xMax * 1.02) { pen = false; continue; } pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; } g.stroke(); g.setLineDash([]); }
      if (label) { const a = label[0], v = fn(a); if (v !== null && isFinite(v)) { g.fillStyle = col; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(label[1], X(Math.min(v, xMax * .8)) + 4, Y(T(a)) - 2); } }
    };
    // мировые линии галактик
    for (const z of [1, 3, 10, 1000]) { const chi = m.chi(z); line(a => Xs(a, chi), 'rgba(160,170,210,.28)', 1); }
    const zg = Math.pow(10, +gz.value), chiG = m.chi(zg);
    line(a => Xs(a, chiG), PLATE.cool, 2, null, [Math.min(aMax * .8, 3), 'галактика z = ' + fmtNum(zg, 3)]);
    line(a => a <= 1 ? Xs(a, eta1 - m.etaOf(a)) : null, PLATE.gold, 2.4, null, [.35, 'прошлый световой конус']);
    line(a => Xs(a, m.etaOf(a)), PLATE.white, 1.6, [6, 4], [aMax * .6, 'горизонт частиц']);
    if (isFinite(etaInf)) line(a => Xs(a, etaInf - m.etaOf(a)), PLATE.warm, 1.8, [3, 3], [aMax * .5, 'горизонт событий']);
    line(a => { const hub = m.dH / Math.sqrt(m.E2(a)); return prop ? hub * Gly : hub / a * Gly; }, '#9085e9', 1.6, [2, 3], [2, 'хаббловская сфера']);
    g.strokeStyle = PLATE.gold; g.setLineDash([2, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(ml, Y(T(1))); g.lineTo(W - mr, Y(T(1))); g.stroke(); g.setLineDash([]);
    g.fillStyle = PLATE.gold; g.beginPath(); g.arc(X(0), Y(T(1)), 4.5, 0, 7); g.fill(); g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText('мы, сегодня', X(0) + 7, Y(T(1)) - 3);
    // где свет от галактики был испущен
    const ae = 1 / (1 + zg); if (T(ae) <= tMax) { g.fillStyle = PLATE.cool; g.beginPath(); g.arc(X(Xs(ae, chiG)), Y(T(ae)), 4.5, 0, 7); g.fill(); g.beginPath(); g.arc(X(-Xs(ae, chiG)), Y(T(ae)), 4.5, 0, 7); g.fill(); }
    $('cGalv').textContent = fmtNum(zg, 3);
    const vNow = chiG / m.dH, vThen = Math.sqrt(m.E2(ae)) * ae * chiG / m.dH;
    $('coneT').innerHTML = tileHTML([['До неё сейчас', fmtG(chiG)], ['Когда свет вышел, было', fmtG(ae * chiG)], ['Свет летел', fmtGyr(m.age - m.tOf(ae) / K.Gyr)], ['Скорость удаления сейчас', fmtNum(vNow, 3) + ' c'], ['Тогда', fmtNum(vThen, 3) + ' c'], ['Хаббловская сфера сегодня', fmtG(m.dH)]]);
  }
  const seg = $('coneMode'); seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.mode = b.dataset.k; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); draw(); });
  gz.addEventListener('input', draw); onModel(draw); new ResizeObserver(draw).observe(c.host); draw();
}

/* ---------- геометрия ---------- */
const triAngle = (s, k) => k > 0 ? Math.acos(Math.cos(s) / (1 + Math.cos(s))) : k < 0 ? Math.acos(Math.cosh(s) / (1 + Math.cosh(s))) : PI / 3;
function initGeom() {
  const c = mkCanvas('cGeom'), el = $('cTri');
  function draw() {
    if (!c.fit()) return; const g = c.g, W = c.W, H = c.H, s = +el.value; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const pw = W / 3, R = Math.min(pw * .4, H * .33), cy = H * .46, cur = Math.abs(M.Ok) < 5e-4 ? 0 : M.Ok > 0 ? -1 : 1;
    const panel = (i, k, title) => {
      const cx = pw * (i + .5), A = triAngle(s, k), sum = 3 * A * 180 / PI;
      g.strokeStyle = cur === k ? PLATE.gold : PLATE.rule; g.lineWidth = cur === k ? 2 : 1;
      if (k > 0) { g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.strokeStyle = 'rgba(160,170,210,.25)'; g.beginPath(); g.ellipse(cx, cy, R, R * .3, 0, 0, 7); g.stroke(); }
      else if (k < 0) { g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); }
      else { g.strokeRect(cx - R, cy - R, 2 * R, 2 * R); }
      // вершины равностороннего треугольника
      const pts = [];
      if (k > 0) {      // на сфере: вершины на одинаковом угловом расстоянии s друг от друга, ортографическая проекция с наклоном
        const rho = Math.asin(Math.min(1, 2 / Math.sqrt(3) * Math.sin(s / 2))), V = [0, 1, 2].map(j => { const ph = j * 2 * PI / 3 + PI / 2; return [Math.sin(rho) * Math.cos(ph), Math.sin(rho) * Math.sin(ph), Math.cos(rho)]; });
        const pr = v => { const tilt = .5, y = v[1] * Math.cos(tilt) - v[2] * Math.sin(tilt); return [cx + R * v[0], cy - R * y]; };
        g.strokeStyle = PLATE.cool; g.lineWidth = 2; g.beginPath();
        for (let e = 0; e < 3; e++) { const a = V[e], b = V[(e + 1) % 3], om = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]); for (let t = 0; t <= 1.0001; t += .05) { const s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om), p = pr([s1 * a[0] + s2 * b[0], s1 * a[1] + s2 * b[1], s1 * a[2] + s2 * b[2]]); (e || t) ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } }
        g.stroke(); V.forEach(v => pts.push(pr(v)));
      } else if (k < 0) {   // диск Пуанкаре
        const rho = Math.asinh(2 / Math.sqrt(3) * Math.sinh(s / 2)), rd = Math.tanh(rho / 2), V = [0, 1, 2].map(j => { const ph = j * 2 * PI / 3 + PI / 2; return [rd * Math.cos(ph), rd * Math.sin(ph)]; });
        g.strokeStyle = PLATE.cool; g.lineWidth = 2; g.beginPath();
        for (let e = 0; e < 3; e++) { const a = V[e], b = V[(e + 1) % 3], det = 2 * (a[0] * b[1] - a[1] * b[0]), AA = a[0] ** 2 + a[1] ** 2 + 1, BB = b[0] ** 2 + b[1] ** 2 + 1, ox = (AA * b[1] - BB * a[1]) / det, oy = (a[0] * BB - b[0] * AA) / det, rr = Math.sqrt(ox * ox + oy * oy - 1);
          let t0 = Math.atan2(a[1] - oy, a[0] - ox), t1 = Math.atan2(b[1] - oy, b[0] - ox), dd = t1 - t0; while (dd > PI) dd -= 2 * PI; while (dd < -PI) dd += 2 * PI;
          for (let i2 = 0; i2 <= 30; i2++) { const t = t0 + dd * i2 / 30, x = cx + R * (ox + rr * Math.cos(t)), y = cy - R * (oy + rr * Math.sin(t)); (e || i2) ? g.lineTo(x, y) : g.moveTo(x, y); } }
        g.stroke(); V.forEach(v => pts.push([cx + R * v[0], cy - R * v[1]]));
      } else { const r = s / Math.sqrt(3) / 1.4 * R; [0, 1, 2].forEach(j => { const ph = j * 2 * PI / 3 + PI / 2; pts.push([cx + r * Math.cos(ph), cy - r * Math.sin(ph)]); }); g.strokeStyle = PLATE.cool; g.lineWidth = 2; g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke(); }
      g.fillStyle = PLATE.gold; pts.forEach(p => { g.beginPath(); g.arc(p[0], p[1], 3.5, 0, 7); g.fill(); });
      g.fillStyle = PLATE.fg; g.font = '12px IBM Plex Sans, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(title, cx, cy + R + 14);
      g.font = '13px IBM Plex Mono, monospace'; g.fillStyle = cur === k ? PLATE.gold : PLATE.fg; g.fillText('Σ углов = ' + sum.toFixed(1) + '°', cx, cy + R + 32);
    };
    panel(0, 1, 'Закрытая, Ω_k < 0'); panel(1, 0, 'Плоская, Ω_k = 0'); panel(2, -1, 'Открытая, Ω_k > 0');
    $('cTriv').textContent = s.toFixed(2);
  }
  el.addEventListener('input', draw); onModel(draw); new ResizeObserver(draw).observe(c.host); draw();
}
function initCmb() {
  const c = mkCanvas('cCmb'), n = 128, theta = 20 * PI / 180, r = Cos.rng(11), base = [new Float64Array(n * n), new Float64Array(n * n)];
  for (let i = 0; i < n * n; i++) base[0][i] = Cos.gauss(r);
  Cos.fft2(base[0], base[1], n, false);
  const cache = new Map();
  const field = l1 => { const key = Math.round(l1); if (cache.has(key)) return cache.get(key); const re = Float64Array.from(base[0]), im = Float64Array.from(base[1]), mp = l1 * theta / (2 * PI);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const kx = i <= n / 2 ? i : i - n, ky = j <= n / 2 ? j : j - n, k = Math.hypot(kx, ky), w = Math.exp(-(((k - mp) / (.38 * mp)) ** 2)) + .25 * Math.exp(-(((k - 2.4 * mp) / (.5 * mp)) ** 2)); re[j * n + i] *= w; im[j * n + i] *= w; }
    Cos.fft2(re, im, n, true); let v = 0; for (const x of re) v += x * x; const s = 1 / Math.sqrt(v / (n * n)); for (let i = 0; i < n * n; i++) re[i] *= s; cache.set(key, re); return re; };
  const l1For = Ok => { const m = Cos.model({ h: M.h, Om: .3152, OL: 1 - .3152 - Ok - M.Or }); const th = m.rsOf(1 / 1090.92) / m.DM(1089.92); return PI / th * (1 - .267); };
  function draw() {
    if (!c.fit()) return; const g = c.g, W = c.W, H = c.H; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const cases = [[-.1, 'закрытая, Ω_k = −0.1'], [0, 'плоская'], [.1, 'открытая, Ω_k = +0.1']], pw = W / 3, side = Math.min(pw - 24, H - 46), img = document.createElement('canvas');
    img.width = n; img.height = n; const ic = img.getContext('2d'), id = ic.createImageData(n, n);
    cases.forEach(([Ok, lab], k) => {
      const l1 = l1For(Ok), f = field(l1);
      for (let i = 0; i < n * n; i++) { const v = Math.max(-1, Math.min(1, f[i] / 2.2)), j = i * 4; id.data[j] = v > 0 ? 255 * (.55 + .45 * v) : 255 * (.55 + .55 * v) * .9; id.data[j + 1] = 255 * (.55 - .25 * Math.abs(v)); id.data[j + 2] = v < 0 ? 255 * (.6 + .4 * -v) : 255 * (.6 - .5 * v); id.data[j + 3] = 255; }
      ic.putImageData(id, 0, 0); g.imageSmoothingEnabled = true; const x0 = pw * k + (pw - side) / 2; g.drawImage(img, x0, 8, side, side);
      g.fillStyle = PLATE.fg; g.font = '12px IBM Plex Sans, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(lab + ' · ℓ₁ ≈ ' + Math.round(l1), pw * k + pw / 2, side + 14);
    });
  }
  new ResizeObserver(draw).observe(c.host); draw();
}

/* ---------- космическая паутина ---------- */
function initWeb() {
  const c = mkCanvas('cWeb'), el = $('cZw'), n = 256, L = 300, Z = Cos.zeldovich(n, L, .21, 5), grid = 400, dens = new Float32Array(grid * grid);
  let gr = Cos.growth(M), img = null;
  function draw() {
    if (!c.fit()) return; const g = c.g, W = c.W, H = c.H, z = Math.pow(10, 2.2 * +el.value) - 1, D = gr.D(1 / (1 + z)), amp = 2.6 * D, cell = L / n;
    dens.fill(0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const id = j * n + i; let x = (i + amp * Z.dx[id] / cell) / n, y = (j + amp * Z.dy[id] / cell) / n; x -= Math.floor(x); y -= Math.floor(y); dens[Math.floor(y * grid) * grid + Math.floor(x * grid)] += 1; }
    if (!img || img.width !== grid) { img = document.createElement('canvas'); img.width = grid; img.height = grid; }
    const ic = img.getContext('2d'), id = ic.createImageData(grid, grid), mean = n * n / (grid * grid);
    for (let k = 0; k < grid * grid; k++) { const v = Math.log1p(dens[k] / mean) / Math.log1p(12), t = Math.min(1, v), j = k * 4; id.data[j] = 255 * Math.min(1, t * t * 1.4); id.data[j + 1] = 255 * Math.min(1, .15 * t + t * t * .95); id.data[j + 2] = 255 * Math.min(1, .25 + .85 * t); id.data[j + 3] = 255; if (dens[k] === 0) { id.data[j] = 7; id.data[j + 1] = 8; id.data[j + 2] = 13; } }
    ic.putImageData(id, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(img, 0, 0, W, H);
    g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Mono, monospace'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(L + ' Мпк · D = ' + D.toFixed(3), 8, 8);
    $('cZwv').textContent = z < .005 ? '0, сегодня' : fmtNum(z, 3) + ' · ' + fmtGyr(M.tOf(1 / (1 + z)) / K.Gyr) + ' от начала';
  }
  el.addEventListener('input', draw); onModel(() => { gr = Cos.growth(M); draw(); }); new ResizeObserver(draw).observe(c.host); draw();
}

/* ---------- эксперимент ---------- */
const MEAS = [
  ['H₀', '67.36 ± 0.54 км/с/Мпк', 'реликт: температура, поляризация, линзирование', 'Planck 2018'],
  ['Ω_m', '0.3153 ± 0.0073', 'то же', 'Planck 2018'],
  ['Ω_b h²', '0.02237 ± 0.00015', 'высота акустических пиков', 'Planck 2018'],
  ['Ω_b h² по дейтерию', '0.02166 ± 0.00019', 'первичный нуклеосинтез, D/H в квазарных спектрах', 'Cooke и др. 2018'],
  ['Ω_c h²', '0.1200 ± 0.0012', 'реликт', 'Planck 2018'],
  ['100θ*', '1.04110 ± 0.00031', 'положения пиков', 'Planck 2018'],
  ['Возраст', '13.797 ± 0.023 млрд лет', 'вывод из модели ΛCDM', 'Planck 2018'],
  ['T реликта', '2.72548 ± 0.00057 К', 'спектр абсолютно чёрного тела, COBE/FIRAS', 'Fixsen 2009'],
  ['Ω_k', '0.0007 ± 0.0019', 'реликт + BAO', 'Planck 2018'],
  ['w тёмной энергии', '−1.03 ± 0.03', 'реликт + BAO + сверхновые', 'Planck 2018'],
  ['Σ m_ν', '< 0.12 эВ (95 %)', 'реликт + BAO', 'Planck 2018; DESI 2024: < 0.072 эВ'],
  ['N_eff', '2.99 ± 0.17', 'затухание на малых масштабах', 'Planck 2018'],
  ['σ₈', '0.811 ± 0.006', 'амплитуда скучивания', 'Planck 2018'],
  ['Ω_m (только BAO, плоская)', '0.295 ± 0.015', 'BAO DESI DR1', 'DESI 2024'],
  ['H₀ по цефеидам', '73.04 ± 1.04 км/с/Мпк', 'лестница расстояний: цефеиды и сверхновые Ia', 'Riess и др. 2022 (SH0ES)'],
];
const H0DATA = [
  ['Planck 2018 (реликт)', 67.36, .54, 'early'], ['ACT DR4 + WMAP', 67.6, 1.1, 'early'], ['DESI BAO + нуклеосинтез', 68.52, .62, 'early'],
  ['TRGB, Фридман и др. 2021', 69.8, 1.7, 'late'], ['Линзированные квазары H0LiCOW', 73.3, 1.8, 'late'], ['SH0ES, цефеиды', 73.04, 1.04, 'late'], ['GW170817, «стандартная сирена»', 70, 10, 'gw'],
];
let pBao, pConstr, pH0, pRot, pSN;
function baoUpdate() {
  const r = Cos.baoChi2(M.Om, M.OL); if (!r) { $('baoT').innerHTML = tileHTML([['Модель', 'не рассчитывается: нет Большого взрыва']]); return; }
  const s = r.s, zs = []; for (let z = .05; z <= 2.6; z += .02) zs.push(z);
  const norm = z => Math.pow(z, 2 / 3);
  pBao.set({ series: [{ name: 'D_M / r_d', slot: 1, pts: zs.map(z => [z, r.A * s.DM(z) / norm(z)]) }, { name: 'z·D_H / r_d', slot: 2, pts: zs.map(z => [z, r.A * z * s.DH(z) / norm(z)]) }, { name: 'D_V / r_d', slot: 3, pts: zs.map(z => [z, r.A * s.DV(z) / norm(z)]) }] });
  $('baoT').innerHTML = tileHTML([['χ² текущей модели', r.chi2.toFixed(2) + ' на 12 точек'], ['Подогнанное H₀r_d', fmtNum(K.ckm / r.A, 4) + ' км/с'], ['То же через h·r_d', fmtNum(K.ckm / r.A / 100, 4) + ' Мпк'], ['Плоский фит DESI в коде', 'Ω_m = ' + flatFit.Om.toFixed(3) + ', h·r_d = ' + flatFit.hrd.toFixed(1) + ' Мпк']]);
}
const flatFit = (() => { let b = { c: 1e9 }; for (let Om = .2; Om < .42; Om += .0005) { const r = Cos.baoChi2(Om, 1 - Om - 9.1e-5); if (r && r.chi2 < b.c) b = { c: r.chi2, Om, hrd: K.ckm / 100 / r.A }; } return b; })();
const grid = { done: false, N: 0 };
function computeGrid(cb) {
  const nx = 56, ny = 64, x0 = 0, x1 = 1, y0 = 0, y1 = 1.6, B = new Float64Array(nx * ny), Cc = new Float64Array(nx * ny); let j = 0;
  const step = () => {
    const t0 = performance.now();
    for (; j < ny && performance.now() - t0 < 40; j++) for (let i = 0; i < nx; i++) { const Om = x0 + (i + .5) * (x1 - x0) / nx, OL = y0 + (j + .5) * (y1 - y0) / ny, b = Cos.baoChi2(Om, OL), c = Cos.cmbChi2(Om, OL); B[j * nx + i] = b ? b.chi2 : NaN; Cc[j * nx + i] = c === null ? NaN : c; }
    if (j < ny) setTimeout(step, 0); else { Object.assign(grid, { done: true, nx, ny, x0, x1, y0, y1, B, C: Cc }); cb(); }
  };
  step();
}
function drawConstr() {
  if (!grid.done) return;
  const { nx, ny, x0, x1, y0, y1, B, C } = grid, mins = [B, C, B.map((v, i) => v + C[i])].map(arr => { let m = Infinity, im = 0; arr.forEach((v, i) => { if (v < m) { m = v; im = i; } }); return [m, im]; });
  const comb = B.map((v, i) => v + C[i]), bi = mins[2][1], bOm = x0 + (bi % nx + .5) * (x1 - x0) / nx, bOL = y0 + (Math.floor(bi / nx) + .5) * (y1 - y0) / ny;
  pConstr.set({ dots: [{ x: bOm, y: bOL, slot: 2, label: 'лучшее' }, { x: S.Om, y: S.OL, slot: 1, r: 3.5, label: 'модель' }], after: (g, p) => {
    const dx = (x1 - x0) / nx, dy = (y1 - y0) / ny;
    const paint = (arr, min, col1, col2) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const d = arr[j * nx + i] - min; if (!(d < 6.18)) continue; g.fillStyle = d < 2.3 ? col1 : col2; const xa = p.X(x0 + i * dx), xb = p.X(x0 + (i + 1) * dx), ya = p.Y(y0 + (j + 1) * dy), yb = p.Y(y0 + j * dy); g.fillRect(xa, ya, xb - xa + .6, yb - ya + .6); } };
    paint(B, mins[0][0], 'rgba(57,135,229,.45)', 'rgba(57,135,229,.2)'); paint(C, mins[1][0], 'rgba(224,104,47,.45)', 'rgba(224,104,47,.2)'); paint(comb, mins[2][0], 'rgba(31,179,135,.8)', 'rgba(31,179,135,.45)');
  } });
  $('constrT').innerHTML = tileHTML([['BAO + реликт: лучшее', 'Ω_m = ' + bOm.toFixed(3) + ', Ω_Λ = ' + bOL.toFixed(3)], ['Кривизна в лучшей точке', 'Ω_k = ' + (1 - bOm - bOL).toFixed(3)], ['Синее', 'только BAO DESI'], ['Оранжевое', 'только параметр сдвига реликта R'], ['Зелёное', 'вместе: 68 % и 95 %'], ['Разрешение сетки', ((x1 - x0) / nx).toFixed(3) + ' × ' + ((y1 - y0) / ny).toFixed(3)]]);
}
function rotUpdate() {
  const v = id => +$(id).value, Md = 10 ** v('rMd'), Rd = v('rRd'), Mb = 10 ** v('rMb'), Mh = 10 ** v('rMh'), c = v('rC'), halo = $('rHalo').checked, rc = M.rhoCrit * K.kpc ** 3 / K.Msun;
  const R = [], d = [], b = [], hh = [], tot = [], obs = [];
  for (let r = .2; r <= 30; r += .2) { const vd = Cos.vDisk(r, Md, Rd), vb = Cos.vBulge(r, Mb, .7), vh = halo ? Cos.vNFW(r, Mh, c, rc) : 0; d.push([r, vd]); b.push([r, vb]); hh.push([r, vh]); tot.push([r, Math.hypot(vd, vb, vh)]); }
  const ser = [{ name: 'Звёздный диск', slot: 2, pts: d }, { name: 'Балдж', slot: 4, pts: b }].concat(halo ? [{ name: 'Гало тёмной материи', slot: 7, pts: hh }] : []).concat([{ name: 'Всего', slot: 1, pts: tot, width: 2.6 }]);
  pRot.set({ series: ser });
  let dev = 0, n = 0; for (let r = 5; r <= 25; r += .5) { const vt = Math.hypot(Cos.vDisk(r, Md, Rd), Cos.vBulge(r, Mb, .7), halo ? Cos.vNFW(r, Mh, c, rc) : 0); dev += (vt - Cos.eilers(r)) ** 2; n++; }
  const rms = Math.sqrt(dev / n), mIn = (r => { const vt = Math.hypot(Cos.vDisk(r, Md, Rd), Cos.vBulge(r, Mb, .7), halo ? Cos.vNFW(r, Mh, c, rc) : 0); return vt * vt * r / (K.G * K.Msun / K.kpc / 1e6); })(20);
  $('rMdv').textContent = fmtNum(Md, 2) + ' M☉'; $('rRdv').textContent = Rd.toFixed(2) + ' кпк'; $('rMbv').textContent = fmtNum(Mb, 2) + ' M☉'; $('rMhv').textContent = fmtNum(Mh, 2) + ' M☉'; $('rCv').textContent = c.toFixed(1);
  $('rotT').innerHTML = tileHTML([['Среднее отклонение от Gaia, 5–25 кпк', rms.toFixed(1) + ' км/с'], ['Масса внутри 20 кпк', fmtNum(mIn, 3) + ' M☉'], ['Из неё видимого вещества', pct((Md + Mb) / mIn)], ['Барионная доля Вселенной', pct(M.Ob / M.Om)]]);
}
function snUpdate() {
  const zs = []; for (let z = .01; z <= 2; z += .01) zs.push(z);
  const mu = (Om, OL) => { const s = Cos.shapes(Om, OL, [2]); return s ? zs.map(z => [z, 5 * Math.log10((1 + z) * s.DM(z) / (z * (1 + z / 2)))]) : []; };
  pSN.set({ series: [{ name: 'Текущая модель', slot: 1, pts: mu(M.Om, M.OL) }, { name: 'Ω_m = 1, без Λ', slot: 2, pts: mu(1, 0), dash: true }, { name: 'Ω_m = 0.3, без Λ', slot: 4, pts: mu(.3, 0), dash: true }, { name: 'Пустая Вселенная', slot: 7, pts: zs.map(z => [z, 0]) }] });
}
function initExperiment() {
  const tb = $('measTable').tBodies[0]; for (const r of MEAS) { const tr = document.createElement('tr'); r.forEach((v, i) => { const td = document.createElement('td'); td.textContent = v; if (i === 1) td.className = 'num'; tr.appendChild(td); }); tb.appendChild(tr); }
  const errAfter = (g, p) => { const by = { DM: 1, DH: 2, DV: 3 }; for (const d of Cos.DESI) { const f = d.kind === 'DH' ? d.z : 1, nz = Math.pow(d.z, 2 / 3), y = d.v * f / nz, e = d.e * f / nz, x = p.X(d.z); g.strokeStyle = Theme.fg2; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, p.Y(y - e)); g.lineTo(x, p.Y(y + e)); g.stroke(); g.fillStyle = Theme.series[by[d.kind] - 1]; g.strokeStyle = Theme.surface; g.lineWidth = 2; g.beginPath(); g.arc(x, p.Y(y), 4.5, 0, 7); g.stroke(); g.fill(); } };
  pBao = new Plot('pBao', { height: 290, x: [0, 2.6], y: [8, 26], xname: 'z', xlabel: 'красное смещение z', ylabel: 'расстояние / (r_d · z^{2/3})', after: errAfter, aria: 'Данные DESI BAO и модель' });
  pConstr = new Plot('pConstr', { height: 330, x: [0, 1], y: [0, 1.6], xname: 'Ω_m', yname: 'Ω_Λ', xlabel: 'Ω_m', ylabel: 'Ω_Λ', param: true, table: false, aria: 'Ограничения на параметры',
    series: [{ name: 'Плоская', slot: 7, pts: [[0, 1], [1, 0]], dash: true }, { name: 'Ускорение сегодня выше', slot: 4, pts: [[0, 0], [1, .5]], dash: true }],
    onClick: (x, y) => { S.Om = x; S.OL = y; sync(); emit(); } });
  pH0 = new Plot('pH0', { height: 270, x: [60, 82], y: [-.5, H0DATA.length - .5], xname: 'H₀', xlabel: 'H₀, км/с/Мпк', fy: () => '', yTicks: 1, table: false, aria: 'Измерения постоянной Хаббла',
    after: (g, p) => {
      g.fillStyle = 'rgba(57,135,229,.12)'; g.fillRect(p.X(67.36 - .54), p.area.y0, p.X(67.36 + .54) - p.X(67.36 - .54), p.area.y1 - p.area.y0);
      g.fillStyle = 'rgba(224,104,47,.12)'; g.fillRect(p.X(73.04 - 1.04), p.area.y0, p.X(73.04 + 1.04) - p.X(73.04 - 1.04), p.area.y1 - p.area.y0);
      H0DATA.forEach(([n, v, e, kind], i) => { const y = p.Y(H0DATA.length - 1 - i), col = kind === 'early' ? Theme.series[0] : kind === 'late' ? Theme.series[1] : Theme.series[2];
        g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(p.X(Math.max(60, v - e)), y); g.lineTo(p.X(Math.min(82, v + e)), y); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(p.X(v), y, 5, 0, 7); g.fill();
        g.fillStyle = Theme.fg2; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = v < 71 ? 'left' : 'right'; g.textBaseline = 'bottom'; g.fillText(n + ': ' + v + ' ± ' + e, p.X(v) + (v < 71 ? 8 : -8), y - 4); });
      const sig = (73.04 - 67.36) / Math.hypot(1.04, .54); g.fillStyle = Theme.fg; g.font = '600 12px IBM Plex Sans, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('Planck против SH0ES: ' + sig.toFixed(1) + 'σ', p.area.x1 - 4, p.area.y0 + 2);
    } });
  pRot = new Plot('pRot', { height: 320, x: [0, 30], y: [0, 300], xname: 'R, кпк', xlabel: 'расстояние от центра Галактики, кпк', ylabel: 'v, км/с', aria: 'Кривая вращения Млечного Пути',
    after: (g, p) => { g.fillStyle = 'rgba(160,170,210,.22)'; g.beginPath(); for (let r = 5; r <= 25.01; r += .5) g.lineTo(p.X(r), p.Y(Cos.eilers(r) * 1.04)); for (let r = 25; r >= 4.99; r -= .5) g.lineTo(p.X(r), p.Y(Cos.eilers(r) * .96)); g.closePath(); g.fill(); g.fillStyle = Theme.fg2; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.fillText('Gaia, Эйлерс и др. 2019 (±4 %)', p.X(12), p.Y(Cos.eilers(12) * 1.04) - 6); } });
  for (const id of ['rMd', 'rRd', 'rMb', 'rMh', 'rC']) $(id).addEventListener('input', rotUpdate); $('rHalo').addEventListener('change', rotUpdate);
  pSN = new Plot('pSN', { height: 260, x: [0, 2], y: [-.9, .5], xname: 'z', xlabel: 'красное смещение z', ylabel: 'Δμ, зв. величины', hlines: [{ y: 0, dash: true }], aria: 'Модули расстояния сверхновых' });
  const all = () => { baoUpdate(); rotUpdate(); snUpdate(); drawConstr(); };
  onModel(all); all();
  let started = false; new IntersectionObserver(es => { if (es[0].isIntersecting && !started) { started = true; computeGrid(drawConstr); } }, { rootMargin: '600px' }).observe($('pConstr'));
}

/* ---------- за горизонтом ---------- */
function initBeyond() {
  const m = () => M;
  const tiers = [
    ['Установлено', 'good', ['Вселенная расширяется, и 13.8 млрд лет назад была горячей и плотной: реликт, нуклеосинтез, закон Хаббла.', 'Вещество распределено однородно на масштабах больше ~100 Мпк, это видно до горизонта.', 'Расширение сейчас ускоряется.']],
    ['Следует из модели', 'mid', ['За горизонтом частиц Вселенная продолжается такой же: нет причин, чтобы граница видимости совпала с границей мира.', 'Горизонт событий: галактики дальше {EH} мы уже никогда не достигнем.', 'Если Ω_k = 0 точно, пространство бесконечно. Измерения совместимы и с очень большим конечным.']],
    ['Гипотеза', 'hyp', ['Инфляция: короткая эпоха экспоненциального расширения. Объясняет плоскостность и спектр флуктуаций, предсказывает |Ω_k| ~ 10⁻⁵ и реликтовые гравитационные волны (пока не найдены, r < 0.036).', 'Нетривиальная топология, например трёхмерный тор: поиск повторяющихся кругов на реликтовом небе ничего не дал, размер ячейки больше диаметра последнего рассеяния.']],
    ['Спекуляция', 'spec', ['Вечная инфляция и мультивселенная пузырей с разными законами.', 'Циклические модели и отскоки вместо начала.', 'Это проверить наблюдениями сейчас нельзя.']],
  ];
  function draw() {
    const box = $('tiers'); box.textContent = '';
    for (const [t, cls, items] of tiers) { const d = document.createElement('div'); d.className = 'tier ' + cls; const h = document.createElement('b'); h.textContent = t; d.appendChild(h); const ul = document.createElement('ul'); for (const it of items) { const li = document.createElement('li'); li.textContent = it.replace('{EH}', isFinite(M.eventHorizon) ? fmtG(M.eventHorizon) : 'горизонта событий'); ul.appendChild(li); } d.appendChild(ul); box.appendChild(d); }
  }
  const pSize = new Plot('pSize', { height: 250, xlog: true, ylog: true, x: [1e-5, .3], xname: '|Ω_k|', xlabel: '|Ω_k| замкнутой Вселенной', ylabel: 'объёмов видимой части', aria: 'Минимальный размер замкнутой Вселенной' });
  const sizeUp = () => {
    const kb = Math.pow(10, +$('cKb').value), chi = M.particleHorizon, pts = [];
    for (let l = -5; l <= -.5; l += .05) { const k = Math.pow(10, l), R = M.dH / Math.sqrt(k); pts.push([k, 2 * PI * PI * R ** 3 / (4 / 3 * PI * chi ** 3)]); }
    const R = M.dH / Math.sqrt(kb), N = 2 * PI * PI * R ** 3 / (4 / 3 * PI * chi ** 3);
    pSize.set({ series: [{ name: 'N', slot: 1, pts }], vlines: [{ x: kb, strong: true }], dots: [{ x: kb, y: N }] });
    $('cKbv').textContent = fmtNum(kb, 2);
    $('sizeT').innerHTML = tileHTML([['Радиус кривизны не меньше', fmtG(R)], ['Объём не меньше', fmtNum(N, 3) + ' видимых Вселенных'], ['Длина «экватора» не меньше', fmtG(2 * PI * R)]]);
  };
  $('cKb').addEventListener('input', sizeUp);
  const pFut = new Plot('pFuture', { height: 270, x: [0, 70], y: [0, 8], xname: 't, млрд лет', xlabel: 'время от начала, млрд лет', ylabel: 'a', aria: 'Будущее Вселенной' });
  const futUp = () => {
    const ty = 1 / M.H0 / K.Gyr, sc = [['Λ, w = −1', { Om: .3152, OL: .6847, w: -1 }, 1], ['Квинтэссенция, w = −0.8', { Om: .3152, OL: .6847, w: -.8 }, 3], ['Фантом, w = −1.2', { Om: .3152, OL: .6847, w: -1.2 }, 2], ['Фантом, w = −1.5', { Om: .3152, OL: .6847, w: -1.5 }, 8], ['Λ < 0: Ω_m = 1.3, Ω_Λ = −0.3', { Om: 1.3, OL: -.3, w: -1 }, 4]];
    const ser = [], tb = $('futTable').tBodies[0]; tb.textContent = '';
    for (const [n, p, slot] of sc) {
      const f = Cos.fate({ ...p, Or: M.Or }); if (f.bad) continue; const age = f.age;
      ser.push({ name: n, slot, pts: f.back.pts.slice().reverse().concat(f.fwd.pts).map(([t, a]) => [(t + age) * ty, a]) });
      const end = { forever: 'вечное ускоренное расширение', crunch: 'Большое сжатие', rip: 'Большой разрыв' }[f.fwd.end] || 'расширение';
      const tr = document.createElement('tr'); [n, fmtGyr(age * ty), end, f.fwd.end === 'forever' ? '–' : fmtGyr(f.fwd.t * ty)].forEach((v, i) => { const td = document.createElement('td'); td.textContent = v; if (i === 1 || i === 3) td.className = 'num'; tr.appendChild(td); }); tb.appendChild(tr);
    }
    pFut.set({ series: ser });
  };
  onModel(() => { draw(); sizeUp(); futUp(); }); draw(); sizeUp(); futUp();
}

/* ---------- проверки ---------- */
function runChecks() {
  const res = CosChecks.run(), tb = $('chkTable').tBodies[0]; tb.textContent = ''; let group = '', ok = 0;
  for (const r of res) {
    if (r.group !== group) { group = r.group; const tr = document.createElement('tr'); tr.className = 'grp'; const td = document.createElement('td'); td.colSpan = 6; td.textContent = group; tr.appendChild(td); tb.appendChild(tr); }
    const tr = document.createElement('tr'), td = (t, cl) => { const e = document.createElement('td'); e.textContent = t; if (cl) e.className = cl; tr.appendChild(e); }, u = r.unit ? ' ' + r.unit : '';
    td(r.name + (r.note ? ' · ' + r.note : '')); td(fmtNum(r.value, 6) + u, 'num'); td(r.expect === null ? 'да' : fmtNum(r.expect, 6) + u, 'num');
    td(r.expect === null ? '–' : r.expect === 0 ? fmtNum(r.dev, 2) : fmtNum(r.dev * 100, 2) + ' %', 'num'); td(r.expect === null ? '–' : r.expect === 0 ? fmtNum(r.tol, 1) : fmtNum(r.tol * 100, 2) + ' %', 'num');
    td(r.ok ? '✓ сошлось' : '✗ расходится', r.ok ? 'st-ok' : 'st-bad'); if (r.ok) ok++; tb.appendChild(tr);
  }
  const all = ok === res.length; $('chkPill').textContent = `${all ? '✓' : '✗'} ${ok} из ${res.length} проверок сошлось`; $('chkPill').className = 'pill ' + (all ? 'st-ok' : 'st-bad');
  $('heroCheck').innerHTML = `${all ? '✓' : '✗'} ${ok} из ${res.length} проверок сошлось с Planck 2018, DESI и аналитикой: <a href="#proverki">таблица</a>`;
}

function boot() {
  Theme.read(); rebuild(); initBar(); bar();
  initComp(); numbers(); onModel(numbers);
  initTheory(); initCone(); initGeom(); initCmb(); initWeb(); initExperiment(); initBeyond();
  const retheme = () => { Theme.read(); AllPlots.forEach(p => p.draw()); };
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);
  new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  $('chkRun').addEventListener('click', () => { $('chkPill').textContent = 'Считается…'; setTimeout(runChecks, 30); });
  setTimeout(runChecks, 200);
  requestAnimationFrame(t => { lastT = t; loop(t); });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => AllPlots.forEach(p => p.draw()));
boot();
