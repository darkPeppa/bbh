/* Раздел «Машина времени»: игра с поиском решений, допускающих замкнутые времениподобные кривые. */
const TM_GOALS = [
  { k: 'kerrHidden', t: 'Керр с горизонтом', h: 'Дыра со спином a < M: заведите щуп за кольцо, в r < 0.' },
  { k: 'kerrNaked', t: 'Голая сингулярность', h: 'Раскрутите дыру сверх a = M, горизонт исчезнет. Снова в r < 0.' },
  { k: 'string', t: 'Струна со спином', h: 'Подведите щуп ближе к оси.' },
  { k: 'cyl', t: 'Цилиндр ван Стокума', h: 'Наберите массу на единицу длины и найдите зону снаружи цилиндра.' },
  { k: 'godel', t: 'Вселенная Гёделя', h: 'Отойдите от наблюдателя достаточно далеко.' },
  { k: 'gott', t: 'Пара Готта', h: 'На арене разгоните две струны навстречу, но так, чтобы они не столкнулись.' },
  { k: 'worm', t: 'Кротовая нора', h: 'Сдвиг времени между устьями должен превысить расстояние между ними.' },
  { k: 'warp', t: 'Два варп-пузыря', h: 'Обратный пузырь запускается из движущейся системы. Найдите её скорость.' },
];
const TM_COST = {
  kerrHidden: ['да, вакуум', 'да', 'да', 'нет', 'Зона лежит за внутренним горизонтом, а он неустойчив. Обратно к нам оттуда не выйти.'],
  kerrNaked: ['да, вакуум', 'да', 'нет', 'нет', 'Нужна голая сингулярность. Гипотеза космической цензуры запрещает её образование, и как раскрутить дыру до a > M, неизвестно.'],
  string: ['нет данных', 'нет, бесконечная', 'нет', 'нет', 'Источник точечный и сингулярный. Механизма для такого спина нет.'],
  cyl: ['да, пыль', 'нет, бесконечный', 'да', 'нет', 'Цилиндр бесконечной длины, Gμ/c² > 1/8. Что будет с конечным, точно не решено; теорема Хокинга против.'],
  godel: ['нет, нужна Λ < 0', 'нет, вся Вселенная', 'да', 'нет', 'Вращается вся Вселенная и была такой всегда. Наша не вращается заметно, и Λ у неё положительная.'],
  gott: ['да', 'нет, бесконечные', 'да', 'нет', 'Импульс пары пространственноподобен: её нельзя получить из обычной системы (Кэрролл, Фархи, Гут).'],
  worm: ['нет, отрицательная энергия', 'да', 'да', 'неизвестно', 'Нужна экзотическая материя. Вакуумные флуктуации могут разрушить нору на горизонте хронологии (Хокинг).'],
  warp: ['нет, отрицательная энергия', 'да', 'да', 'нет', 'Энергия порядка −10⁶² кг. Изнутри пузыря нельзя управлять его передним краем (Красников).'],
};
const Found = new Set();
function tmLoad() { try { JSON.parse(localStorage.getItem('bh-tm-found') || '[]').forEach(k => Found.add(k)); } catch (e) {} }
function tmSave() { try { localStorage.setItem('bh-tm-found', JSON.stringify([...Found])); } catch (e) {} }
function tmRenderGoals() {
  const box = $('tmGoals'); box.textContent = '';
  for (const g of TM_GOALS) {
    const el = document.createElement('div'), on = Found.has(g.k); el.className = 'goal' + (on ? ' on' : '');
    const a = document.createElement('b'); a.textContent = (on ? '✓ ' : '○ ') + g.t; const b = document.createElement('span'); b.textContent = g.h; el.append(a, b); box.appendChild(el);
  }
  $('tmScore').textContent = `Найдено ${Found.size} из ${TM_GOALS.length}`;
  const tb = $('tmCost').tBodies[0]; tb.textContent = '';
  for (const g of TM_GOALS) {
    const tr = document.createElement('tr'), td = t => { const e = document.createElement('td'); e.textContent = t; tr.appendChild(e); }, on = Found.has(g.k), c = TM_COST[g.k];
    td(on ? g.t : '???'); if (on) c.forEach(td); else for (let i = 0; i < 5; i++) td('–'); tb.appendChild(tr);
  }
  $('tmFinal').textContent = Found.size === TM_GOALS.length
    ? 'Вы нашли все восемь решений. Посмотрите на таблицу: ни одно не проходит по всем столбцам. Хокинг (1992) показал, что машина, созданная в конечной области без сингулярностей, требует нарушения слабого энергетического условия. Гипотеза защиты хронологии идёт дальше и утверждает, что квантовые эффекты запрещают такие машины вообще; она не доказана.'
    : 'Девятая цель: машина без оговорок, то есть обычная материя, конечный размер, без голых сингулярностей и способ её создать. Такого решения никто не знает.';
}
function tmFind(k) {
  if (Found.has(k)) return; Found.add(k); tmSave(); tmRenderGoals();
  const g = TM_GOALS.find(x => x.k === k); $('tmToast').textContent = 'Найдено: ' + g.t + '. Цена этого решения появилась в таблице ниже.';
}

/* ---------- верстак метрик ---------- */
const TM_OBJ = {
  bh: { n: 'Заряженная дыра', range: [.15, 12], sliders: [{ id: 'q', l: 'Заряд Q/M', min: 0, max: .99, step: .01, v: .5 }], xl: 'r/M', L: () => S.M() * CC.rg, p: v => ({ q: v.q }),
    hor: p => { const d = Math.sqrt(1 - p.q * p.q); return [1 + d, 1 - d]; }, lead: 'Сферически-симметричные решения не вращаются и g_φφ = r² всегда положительна. Это контрольный образец: здесь времени замкнуть нечем.' },
  kerr: { n: 'Дыра Керра', range: [-4, 8], sliders: [{ id: 'a', l: 'Спин a/M (можно больше 1)', min: 0, max: 3, step: .01, v: .9 }], xl: 'r/M', ring: true, L: () => S.M() * CC.rg, p: v => ({ a: v.a }),
    hor: p => p.a < 1 ? [1 + Math.sqrt(1 - p.a * p.a), 1 - Math.sqrt(1 - p.a * p.a)] : [], goal: (p, r) => r < 0 ? (p.a <= 1 ? 'kerrHidden' : 'kerrNaked') : null,
    lead: 'Через кольцо r = 0 метрика продолжается в область r < 0, и рядом с кольцом круг по φ становится времениподобным.' },
  string: { n: 'Струна со спином', range: [.02, 3], sliders: [{ id: 'gm', l: 'Масса на длину Gμ/c²', min: 0, max: .24, step: .001, v: .05 }, { id: 'lj', l: 'Спин: log₁₀(4GJ/c³ в метрах)', min: -3, max: 9, step: .1, v: 3 }], xl: 'r/(4GJ/c³)', L: v => 10 ** v.lj, p: v => ({ gm: v.gm }), hor: () => [], goal: () => 'string',
    lead: 'Космическая струна с собственным моментом: пространство вокруг конус, а обход оси сдвигает время на 8πGJ/c⁴.' },
  cyl: { n: 'Цилиндр ван Стокума', range: [.05, 1e7], log: true, sliders: [{ id: 'gmu', l: 'Масса на длину Gμ/c²', min: 0, max: 1, step: .005, v: .1 }, { id: 'lr', l: 'Радиус: log₁₀(R в метрах)', min: 0, max: 12, step: .1, v: 6 }], xl: 'r/R', L: v => 10 ** v.lr, p: v => ({ gmu: v.gmu }), hor: () => [], goal: (p, r) => r > 1 ? 'cyl' : null, surface: 1,
    lead: 'Бесконечный вращающийся цилиндр пыли. Точное решение, материя обычная. Порог: Gμ/c² = 1/8, это масса Земли на 3.5 см длины.' },
  godel: { n: 'Вселенная Гёделя', range: [.01, 3], sliders: [{ id: 'rho', l: 'Плотность: log₁₀(ρ, кг/м³)', min: -30, max: -10, step: .1, v: -26 }], xl: 'R/(c/ω)', L: v => CC.c / Math.sqrt(4 * Math.PI * CC.G * 10 ** v.rho), p: () => ({}), hor: () => [], goal: () => 'godel',
    lead: 'Вся Вселенная вращается, ω² = 4πGρ = −Λ. Центра нет: зона строится вокруг любого наблюдателя.' },
};
function initBench() {
  const c = mkCanvas('cTm'), st = { kind: 'kerr', vals: {}, probe: .62 }, chips = $('tmObjs'), box = $('tmSliders'), prEl = $('tmProbe');
  for (const k in TM_OBJ) st.vals[k] = Object.fromEntries(TM_OBJ[k].sliders.map(s => [s.id, s.v]));
  const pG = new Plot('pTmG', { height: 240, y: [-3, 2], xname: 'r', ylabel: 'g_φφ / r²', aria: 'Компонента метрики по кругу', table: false });
  const O = () => TM_OBJ[st.kind], P = () => O().p(st.vals[st.kind]);
  const r0 = () => { const o = O(), [a, b] = o.range; let r = o.log ? Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * st.probe) : a + (b - a) * st.probe; if (o.ring && Math.abs(r) < .03) r = r < 0 ? -.03 : .03; return r; };
  const zonesOf = () => { const o = O(), p = P(), [a, b] = o.range; if (o.ring) return Tm.zones(st.kind, p, a, -.005).concat(Tm.zones(st.kind, p, .005, b)); return Tm.zones(st.kind, p, a, b, 3000, !!o.log); };
  function buildSliders() {
    box.textContent = ''; const o = O();
    for (const s of o.sliders) {
      const l = document.createElement('label'); l.className = 'ctl'; l.htmlFor = 'tmS' + s.id;
      const k = document.createElement('span'); k.className = 'ctl-k'; k.textContent = s.l + ' '; const v = document.createElement('span'); v.className = 'ctl-v'; v.id = 'tmV' + s.id; k.appendChild(v);
      const inp = document.createElement('input'); inp.type = 'range'; inp.id = 'tmS' + s.id; inp.min = s.min; inp.max = s.max; inp.step = s.step; inp.value = st.vals[st.kind][s.id];
      inp.addEventListener('input', () => { st.vals[st.kind][s.id] = +inp.value; refresh(); });
      l.append(k, inp); box.appendChild(l);
    }
    $('tmLead').textContent = o.lead;
  }
  function refresh() {
    const o = O(), p = P(), r = r0(), g = Tm.block(st.kind, p, r), cn = Tm.cone(g), zs = zonesOf(), L = o.L(st.vals[st.kind]), inZone = g.gpp < 0, hor = o.hor(p), [a, b] = o.range;
    for (const s of o.sliders) $('tmV' + s.id).textContent = (+st.vals[st.kind][s.id]).toFixed(s.step < .01 ? 3 : 2);
    $('tmProbev').textContent = fmtNum(r, 3) + ' · ' + o.xl;
    // картинка
    c.fit(); const G = c.g, W = c.W, H = c.H;
    if (W) {
      G.fillStyle = '#07080d'; G.fillRect(0, 0, W, H);
      const split = W < 560 ? W : W * .62, X = v => 12 + (split - 24) * (o.log ? (Math.log(v) - Math.log(a)) / (Math.log(b) - Math.log(a)) : (v - a) / (b - a)), Yc = H * (W < 560 ? .3 : .52);
      for (const z of zs) { G.fillStyle = 'rgba(255,138,76,.2)'; G.fillRect(X(z[0]), 0, X(z[1]) - X(z[0]), W < 560 ? H * .6 : H); }
      G.strokeStyle = PLATE.rule; G.lineWidth = 1; G.beginPath(); G.moveTo(12, Yc); G.lineTo(split - 12, Yc); G.stroke();
      G.font = '10.5px IBM Plex Sans, sans-serif'; G.textAlign = 'center';
      const vline = (x, col, label, dash) => { const px = X(x); G.strokeStyle = col; G.setLineDash(dash ? [4, 4] : []); G.lineWidth = 1.3; G.beginPath(); G.moveTo(px, 18); G.lineTo(px, W < 560 ? H * .58 : H - 12); G.stroke(); G.setLineDash([]); G.fillStyle = col; G.textBaseline = 'top'; if (label) G.fillText(label, px, 5); };
      hor.forEach((h, i) => { if (h > a && h < b) vline(h, PLATE.white, i ? 'r₋' : 'r₊', false); });
      if (o.ring) vline(0, PLATE.warm, 'кольцо', true);
      if (o.surface) vline(o.surface, PLATE.mut, 'поверхность', true);
      const drawCone = (cx, cy, g2, rr, len, big) => {
        const q = Tm.cone(g2); if (!q) { G.fillStyle = PLATE.mut; G.textBaseline = 'middle'; G.fillText('—', cx, cy); return; }
        const rho = Math.max(Math.abs(rr), .05), vec = v => { const dx = v.P * rho, dy = v.T, n = Math.hypot(dx, dy) || 1; return [cx + dx / n * len, cy - dy / n * len]; }, t = vec(q.tip), u = vec(q.other), past = q.tip.T < 0;
        G.fillStyle = past ? 'rgba(255,138,76,.5)' : 'rgba(242,193,78,.28)'; G.beginPath(); G.moveTo(cx, cy); G.lineTo(t[0], t[1]); G.lineTo(u[0], u[1]); G.closePath(); G.fill();
        G.strokeStyle = past ? PLATE.warm : PLATE.gold; G.lineWidth = big ? 2 : 1.2; G.beginPath(); G.moveTo(t[0], t[1]); G.lineTo(cx, cy); G.lineTo(u[0], u[1]); G.stroke();
      };
      for (let i = 0; i <= 12; i++) { const f = i / 12, rr = o.log ? Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * f) : a + (b - a) * f; if (Math.abs(rr) < .08 && o.ring) continue; drawCone(X(rr), Yc, Tm.block(st.kind, p, rr), rr, Math.min(20, (split - 24) / 30), false); }
      const px = X(r); G.strokeStyle = PLATE.cool; G.lineWidth = 2; G.beginPath(); G.moveTo(px, 18); G.lineTo(px, W < 560 ? H * .58 : H - 12); G.stroke();
      // большой конус
      const big = W < 560 ? { x: W / 2, y: H * .84, l: H * .13 } : { x: split + (W - split) / 2, y: H * .55, l: Math.min((W - split) * .38, H * .3) };
      G.strokeStyle = PLATE.mut; G.lineWidth = 1; G.beginPath(); G.moveTo(big.x - big.l * 1.15, big.y); G.lineTo(big.x + big.l * 1.15, big.y); G.moveTo(big.x, big.y - big.l * 1.15); G.lineTo(big.x, big.y + big.l * 1.15); G.stroke();
      G.fillStyle = PLATE.fg; G.font = '11px IBM Plex Sans, sans-serif'; G.textBaseline = 'middle'; G.textAlign = 'left'; G.fillText('φ', big.x + big.l * 1.18, big.y); G.textAlign = 'center'; G.fillText('t', big.x, big.y - big.l * 1.28);
      drawCone(big.x, big.y, g, r, big.l, true);
      G.font = '12px IBM Plex Sans, sans-serif'; G.fillStyle = inZone ? PLATE.warm : PLATE.fg; G.textBaseline = 'top';
      G.fillText(!cn ? 'Здесь время идёт вдоль r' : inZone ? 'Конус опрокинулся' : 'Конус стоит', big.x, big.y + big.l * 1.3);
      if (cn && inZone) { G.fillStyle = PLATE.fg; G.font = '11px IBM Plex Sans, sans-serif'; G.fillText('круг по φ внутри конуса', big.x, big.y + big.l * 1.3 + 16); }
    }
    // график и числа
    const pts = []; for (let i = 0; i <= 500; i++) { const f = i / 500, x = o.log ? Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * f) : a + (b - a) * f; if (o.ring && Math.abs(x) < .02) { pts.push([x, NaN]); continue; } pts.push([x, Tm.block(st.kind, p, x).gpp / (x * x)]); }
    pG.set({ xlog: !!o.log, x: [a, b], xlabel: o.xl, xname: o.xl, series: [{ name: 'g_φφ/r²', slot: 1, pts }], hlines: [{ y: 0, label: 'ниже нуля время замыкается', dash: true, left: true }], vlines: [{ x: r, strong: true }].concat(hor.filter(h => h > a && h < b).map(h => ({ x: h, dash: true }))), dots: [{ x: r, y: Math.max(-3, Math.min(2, g.gpp / (r * r))) }],
      after: (gc, pl) => { gc.fillStyle = 'rgba(235,104,52,.14)'; for (const z of zs) { const x0 = pl.X(z[0]), x1 = pl.X(z[1]); gc.fillRect(x0, pl.area.y0, x1 - x0, pl.area.y1 - pl.area.y0); } } });
    const zoneTxt = zs.length ? zs.slice(0, 2).map(z => `${fmtNum(z[0], 3)} … ${fmtNum(z[1], 3)}`).join('; ') : 'нет';
    let thr = '';
    if (st.kind === 'cyl') { const rc = Tm.ctcCyl(p.gmu); thr = rc === Infinity ? 'нужно Gμ/c² > 1/8' : 'начинается с r = ' + fmtNum(rc, 3) + ' R' + (rc > b ? ', щуп не дотянется: добавьте массы' : ''); }
    $('tmT').innerHTML = tileHTML([['Зона, ' + o.xl, zoneTxt], ['g_φφ в точке щупа', fmtNum(g.gpp, 3)], ['Сдвиг за оборот', cn && inZone ? fmtTime(Math.abs(cn.lapPerLoop) * L / CC.c) + ' в прошлое' : '–'], ['Масштаб длины', fmtLen(L)]].concat(thr ? [['Порог', thr]] : []));
    const v = $('tmVerdict');
    if (inZone) { v.textContent = '✓ Здесь возможно замкнутое путешествие во времени'; v.className = 'pill st-ok'; const gk = o.goal && o.goal(p, r); if (gk) tmFind(gk); }
    else if (zs.length) { v.textContent = 'Зона есть, щуп пока вне её'; v.className = 'pill'; }
    else { v.textContent = '✗ В этой конфигурации замкнутых кривых по φ нет'; v.className = 'pill'; }
  }
  chips.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.kind = b.dataset.k; [...chips.children].forEach(x => x.classList.toggle('on', x === b)); buildSliders(); refresh(); });
  for (const k in TM_OBJ) { const b = document.createElement('button'); b.dataset.k = k; b.textContent = TM_OBJ[k].n; if (k === st.kind) b.className = 'on'; chips.appendChild(b); }
  prEl.value = st.probe; prEl.addEventListener('input', () => { st.probe = +prEl.value; refresh(); });
  buildSliders(); new ResizeObserver(refresh).observe($('cTm')); onMass(refresh); refresh();
}

/* ---------- арена: струны в 2+1 ---------- */
function initArena() {
  const c = mkCanvas('cArena'), host = $('cArena'), A = { parts: [], sel: 0, t: 0, link: true, drag: null };
  const gEl = $('aGm'), yEl = $('aGamma');
  const pl = new Plot('pArena', { height: 250, xlog: true, ylog: true, x: [1e-7, .25], y: [1, 1e7], xname: 'Gμ/c²', xlabel: 'Gμ/c² каждой струны', ylabel: 'γ в системе центра масс', aria: 'Условие Готта', table: false,
    series: (() => { const pts = []; for (let e = -7; e <= -.62; e += .05) { const g = 10 ** e; pts.push([g, 1 / Math.sin(4 * Math.PI * Math.min(g, .124))]); } return [{ name: 'Порог Готта: γ sin(4πGμ/c²) = 1', slot: 1, pts }]; })() });
  const preset = (gm, gamma) => { A.parts = [{ x: -.75, y: -.12, gm, gamma, dir: 0 }, { x: .75, y: .12, gm, gamma, dir: Math.PI }]; A.sel = 0; A.t = 0; sync(); upd(); };
  const beta = p => Math.sqrt(1 - 1 / (p.gamma * p.gamma));
  const pos = (p, t) => [p.x + beta(p) * Math.cos(p.dir) * t, p.y + beta(p) * Math.sin(p.dir) * t];
  const impact = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y, ux = beta(a) * Math.cos(a.dir) - beta(b) * Math.cos(b.dir), uy = beta(a) * Math.sin(a.dir) - beta(b) * Math.sin(b.dir), u2 = ux * ux + uy * uy; if (u2 < 1e-9) return Math.hypot(dx, dy); return Math.abs(dx * uy - dy * ux) / Math.sqrt(u2); };
  function sync() { const p = A.parts[A.sel]; if (!p) return; gEl.value = Math.log10(p.gm); yEl.value = Math.log10(p.gamma); }
  function draw() {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const s = Math.min(W / 2.2, H / 1.5), cx = W / 2, cy = H / 2, PX = q => [cx + q[0] * s, cy - q[1] * s], an = Tm.analyse(A.parts);
    for (const q of an.pairs) if (q.gott) { const a = PX(pos(A.parts[q.i], A.t)), b = PX(pos(A.parts[q.j], A.t)); g.strokeStyle = PLATE.warm; g.lineWidth = 2.5; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); }
    A.parts.forEach((p, i) => {
      const q = PX(pos(p, A.t)), d = 8 * Math.PI * p.gm, wid = Math.max(d, .05), back = p.dir + Math.PI, R = 60;
      const a0 = PX([p.x - 2 * Math.cos(p.dir), p.y - 2 * Math.sin(p.dir)]), a1 = PX([p.x + 2 * Math.cos(p.dir), p.y + 2 * Math.sin(p.dir)]);
      g.strokeStyle = 'rgba(160,170,210,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.stroke();
      g.fillStyle = 'rgba(94,168,255,.22)'; g.beginPath(); g.moveTo(q[0], q[1]); g.arc(q[0], q[1], R, -back - wid / 2, -back + wid / 2); g.closePath(); g.fill();
      const b = beta(p), ax = q[0] + Math.cos(p.dir) * 46 * b, ay = q[1] - Math.sin(p.dir) * 46 * b; g.strokeStyle = PLATE.white; g.lineWidth = 2; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(ax, ay); g.stroke();
      g.fillStyle = i === A.sel ? PLATE.gold : PLATE.fg; g.beginPath(); g.arc(q[0], q[1], i === A.sel ? 7 : 5.5, 0, 7); g.fill();
      g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Mono, monospace'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('γ=' + fmtNum(p.gamma, 3), q[0] + 10, q[1] + 8);
    });
    g.fillStyle = PLATE.mut; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('клик: новая струна · тяните от струны: направление · голубой сектор: вырезанный угол 8πGμ/c²', 10, 8);
  }
  function upd() {
    const an = Tm.analyse(A.parts), sel = A.parts[A.sel];
    $('aGmv').textContent = sel ? fmtNum(sel.gm, 3) : '–'; $('aGammav').textContent = sel ? fmtNum(sel.gamma, 3) : '–';
    const best = an.pairs.slice().sort((a, b) => a.h - b.h)[0], v = $('aVerdict'); let dots = [], txt = 'Добавьте вторую струну.';
    if (best) {
      const a = A.parts[best.i], b = A.parts[best.j], Xi = Tm.relRapidity(a, b), gc = Math.cosh(Xi / 2), gmean = Math.sqrt(a.gm * b.gm), imp = impact(a, b);
      dots = [{ x: gmean, y: gc, slot: best.gott ? 2 : 3, label: 'ваша пара' }];
      if (best.gott && imp > .03) { txt = '✓ Пара Готта: вокруг неё есть замкнутые времениподобные кривые'; v.className = 'pill st-ok'; tmFind('gott'); }
      else if (best.gott) { txt = 'Условие выполнено, но струны столкнутся: разведите их'; v.className = 'pill'; }
      else { txt = '✗ Пока нет: нужно γ > ' + fmtNum(Tm.gottThreshold(Math.min(gmean, .124)), 3); v.className = 'pill'; }
      $('aT').innerHTML = tileHTML([['½ Tr голономии пары', fmtNum(best.h, 5)], ['Граница', '−1'], ['Вырезанный угол', (8 * Math.PI * gmean * 180 / Math.PI).toFixed(3) + '°'], ['Что это значит', best.h < -1 ? 'импульс пространственноподобен' : 'импульс времениподобен']].concat(an.closed ? [['Вселенная', 'сумма углов покоя ≥ 360°: пространство замкнулось']] : []));
    } else { v.className = 'pill'; $('aT').innerHTML = ''; }
    v.textContent = txt; pl.set({ dots }); draw();
  }
  const toW = e => { const r = host.getBoundingClientRect(), s = Math.min(r.width / 2.2, r.height / 1.5); return [(e.clientX - r.left - r.width / 2) / s, -(e.clientY - r.top - r.height / 2) / s]; };
  host.addEventListener('pointerdown', e => {
    const q = toW(e), s = A.parts.map((p, i) => [Math.hypot(...pos(p, A.t).map((v, k) => v - q[k])), i]).sort((a, b) => a[0] - b[0])[0];
    if (s && s[0] < .12) { A.sel = s[1]; A.drag = s[1]; sync(); host.setPointerCapture(e.pointerId); }
    else if (A.parts.length < 6) { const base = A.parts[A.sel]; A.parts.push({ x: q[0], y: q[1], gm: base ? base.gm : .02, gamma: 1.2, dir: 0 }); A.sel = A.parts.length - 1; A.t = 0; sync(); }
    upd();
  });
  host.addEventListener('pointermove', e => { if (A.drag === null) return; const p = A.parts[A.drag], q = toW(e), o = pos(p, A.t); if (Math.hypot(q[0] - o[0], q[1] - o[1]) > .03) { p.dir = Math.atan2(q[1] - o[1], q[0] - o[0]); upd(); } });
  host.addEventListener('pointerup', () => { A.drag = null; });
  gEl.addEventListener('input', () => { const p = A.parts[A.sel]; if (!p) return; p.gm = 10 ** +gEl.value; if ($('aLink').checked) A.parts.forEach(q => { q.gm = p.gm; }); upd(); });
  yEl.addEventListener('input', () => { const p = A.parts[A.sel]; if (!p) return; p.gamma = 10 ** +yEl.value; if ($('aLink').checked) A.parts.forEach(q => { q.gamma = p.gamma; }); upd(); });
  $('aPair').addEventListener('click', () => preset(.05, 1.2)); $('aReal').addEventListener('click', () => preset(1e-7, 1.2));
  $('aClear').addEventListener('click', () => { A.parts = []; A.sel = 0; upd(); });
  $('aDel').addEventListener('click', () => { A.parts.splice(A.sel, 1); A.sel = 0; sync(); upd(); });
  preset(.05, 1.2);
  addView(host, dt => { if (reduced) return; A.t += dt * .3; if (A.t > 1.5) A.t = 0; draw(); });
  new ResizeObserver(draw).observe(host);
}

/* ---------- диаграмма пространство-время: нора и варп ---------- */
function initDiagram() {
  const c = mkCanvas('cTT'), host = $('cTT'), st = { mode: 'worm' }, seg = $('ttMode');
  const v = () => ({ D: 10 ** +$('wD').value, vel: 1 - 10 ** (-+$('wV').value), T: 10 ** +$('wT').value, b: 10 ** +$('wB').value, vs: 10 ** +$('xV').value, beta: +$('xB').value });
  function worm() {
    const q = v(), w = Tm.wormhole(q.D, q.vel, q.T), g = c.g, W = c.W, H = c.H, tMax = Math.max(q.T * 1.5, q.D * 2.2, w.shift * 1.3), xMax = Math.max(q.D + q.vel * q.T / 2, q.D) * 1.15;
    const X = x => 44 + (W - 60) * x / xMax, Y = t => H - 26 - (H - 44) * t / tMax;
    g.strokeStyle = PLATE.rule; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(xMax), Y(0)); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(tMax)); g.stroke();
    // отождествление: одинаковое собственное время на устьях
    for (let i = 1; i <= 24; i++) {
      const tau = tMax * i / 24, tB = tau * w.g < q.T ? tau * w.g : tau + w.shift; if (tB > tMax) continue;
      const xb = w.xB(tB), timelike = tB - tau > xb; g.strokeStyle = timelike ? PLATE.warm : 'rgba(160,170,210,.3)'; g.lineWidth = timelike ? 1.8 : 1; g.setLineDash(timelike ? [] : [3, 4]); g.beginPath(); g.moveTo(X(0), Y(tau)); g.lineTo(X(xb), Y(tB)); g.stroke(); g.setLineDash([]);
    }
    g.strokeStyle = PLATE.white; g.lineWidth = 2.2; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(tMax)); g.stroke();
    g.strokeStyle = PLATE.cool; g.beginPath(); for (let i = 0; i <= 200; i++) { const t = tMax * i / 200, p = [X(w.xB(t)), Y(t)]; i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
    if (w.ctc) {
      const t0 = Math.max(q.T * 1.15, w.tH * 1.05), t1 = t0 - w.shift, t2 = t1 + q.D;
      if (t0 <= tMax && t1 >= 0) { g.strokeStyle = PLATE.gold; g.lineWidth = 2.6; g.beginPath(); g.moveTo(X(q.D), Y(t0)); g.lineTo(X(0), Y(t1)); g.lineTo(X(q.D), Y(t2)); g.stroke(); g.fillStyle = PLATE.gold; g.beginPath(); g.arc(X(q.D), Y(t2), 4.5, 0, 7); g.fill(); g.beginPath(); g.arc(X(q.D), Y(t0), 4.5, 0, 7); g.fill(); }
      if (isFinite(w.tH)) { g.strokeStyle = PLATE.warm; g.setLineDash([6, 4]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(0), Y(w.tH)); g.lineTo(X(xMax), Y(w.tH)); g.stroke(); g.setLineDash([]); g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText('машина заработала', X(xMax), Y(w.tH) - 2); }
    }
    g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('устье A', X(0) + 5, Y(tMax) + 2); g.fillText('устье B', X(q.D) + 5, Y(tMax) + 2);
    g.fillStyle = PLATE.mut; g.font = '10.5px IBM Plex Mono, monospace'; g.textBaseline = 'alphabetic'; g.textAlign = 'right'; g.fillText('x, св. лет', W - 6, H - 8); g.textAlign = 'left'; g.fillText('t, лет', 4, 14); g.textAlign = 'right'; g.fillText(fmtNum(xMax, 2), X(xMax), Y(0) + 13); g.fillText(fmtNum(tMax, 2), X(0) - 4, Y(tMax) + 8);
    const exo = -Math.PI / 2 * q.b * CC.c * CC.c / CC.G;
    $('wDv').textContent = fmtNum(q.D, 3) + ' св. лет'; $('wVv').textContent = q.vel.toFixed(4) + ' c, γ = ' + fmtNum(w.g, 3); $('wTv').textContent = fmtNum(q.T, 3) + ' лет'; $('wBv').textContent = fmtLen(q.b);
    $('ttT').innerHTML = tileHTML([['Сдвиг времени между устьями', fmtNum(w.shift, 3) + ' лет'], ['Нужно больше, чем', fmtNum(q.D, 3) + ' лет'], ['Вернётесь в прошлое на', w.ctc ? fmtNum(w.gain, 3) + ' лет' : '–'], ['Экзотическая масса', fmtNum(exo, 3) + ' кг, ' + fmtNum(Math.abs(exo) / 1.898e27, 2) + ' Юпитера']]);
    const out = $('ttVerdict'); if (w.ctc) { out.textContent = '✓ Нора работает как машина времени'; out.className = 'pill st-ok'; tmFind('worm'); } else { out.textContent = '✗ Пока нет: сигнал по обычному пространству успевает раньше'; out.className = 'pill'; }
  }
  function warp() {
    const q = v(), g = c.g, W = c.W, H = c.H, Tl = q.vs > 1 && q.beta * q.vs !== 1 ? Tm.warpLoop(q.vs, q.beta) : NaN, thr = Tm.warpThreshold(q.vs), ctc = q.vs > 1 && q.beta > thr;
    const span = Math.max(1.3, isFinite(Tl) ? Math.min(Math.abs(Tl) * 1.3, 8) : 1.3), X = x => 44 + (W - 80) * x / 1.1, Y = t => H / 2 - (H / 2 - 22) * t / span;
    g.strokeStyle = PLATE.rule; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(1.1), Y(0)); g.moveTo(X(0), 12); g.lineTo(X(0), H - 12); g.stroke();
    g.strokeStyle = 'rgba(242,193,78,.55)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(Math.min(1.1, span)), Y(Math.min(1.1, span))); g.stroke(); g.setLineDash([]);
    const t1 = 1 / q.vs; g.strokeStyle = PLATE.cool; g.lineWidth = 2.4; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(1), Y(t1)); g.stroke();
    if (isFinite(Tl)) { g.strokeStyle = ctc ? PLATE.warm : PLATE.white; g.beginPath(); g.moveTo(X(1), Y(t1)); g.lineTo(X(0), Y(Math.max(-span, Math.min(span, Tl)))); g.stroke(); g.fillStyle = ctc ? PLATE.warm : PLATE.white; g.beginPath(); g.arc(X(0), Y(Math.max(-span, Math.min(span, Tl))), 5, 0, 7); g.fill(); }
    g.fillStyle = PLATE.gold; g.beginPath(); g.arc(X(0), Y(0), 4.5, 0, 7); g.fill();
    g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText('старт', X(0) + 7, Y(0) - 3); g.textBaseline = 'top'; g.fillText('свет', X(Math.min(1.05, span * .8)) - 28, Y(Math.min(1.05, span * .8)) + 3);
    g.fillStyle = PLATE.mut; g.font = '10.5px IBM Plex Mono, monospace'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText('x/D', W - 6, Y(0) + 14); g.textAlign = 'left'; g.fillText('t/(D/c)', 4, 12);
    $('xVv').textContent = fmtNum(q.vs, 3) + ' c'; $('xBv').textContent = q.beta.toFixed(3) + ' c';
    $('ttT').innerHTML = tileHTML([['Полный круг занимает', isFinite(Tl) ? fmtNum(Tl, 3) + ' D/c' : '–'], ['Нужна скорость системы', q.vs > 1 ? '> ' + thr.toFixed(4) + ' c' : 'сначала быстрее света'], ['Энергия одного пузыря', '≈ ' + fmtNum(-6.2e62 * q.vs, 2) + ' кг'], ['Масса видимой Вселенной', '≈ 10⁵³ кг']]);
    const out = $('ttVerdict'); if (ctc) { out.textContent = '✓ Вернулись раньше старта'; out.className = 'pill st-ok'; tmFind('warp'); } else { out.textContent = '✗ Пока нет: вернулись позже старта'; out.className = 'pill'; }
  }
  function draw() { c.fit(); if (!c.W) return; c.g.fillStyle = '#07080d'; c.g.fillRect(0, 0, c.W, c.H); st.mode === 'worm' ? worm() : warp(); }
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.mode = b.dataset.k; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); $('ttWorm').hidden = st.mode !== 'worm'; $('ttWarp').hidden = st.mode !== 'warp'; draw(); });
  for (const id of ['wD', 'wV', 'wT', 'wB', 'xV', 'xB']) $(id).addEventListener('input', draw);
  new ResizeObserver(draw).observe(host); draw();
}
function initTm() {
  tmLoad(); tmRenderGoals(); initBench(); initArena(); initDiagram();
  $('tmReset').addEventListener('click', () => { Found.clear(); tmSave(); tmRenderGoals(); $('tmToast').textContent = 'Прогресс сброшен. Начинайте заново.'; });
}
