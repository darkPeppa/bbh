/* Раздел «Излучение Хокинга». */
const SPIN = { 0: 'Скаляр', .5: 'Нейтрино', 1: 'Фотон', 2: 'Гравитон' };
const SPINS = [0, .5, 1, 2], SPINSLOT = { 0: 7, .5: 3, 1: 4, 2: 1 };
function heat(w) {      // цвет кванта по энергии: от красного к голубому, шкала — температура Хокинга
  const t = Math.max(0, Math.min(1, w / .5)); const o = [0, 0, 0]; BH.blackbodyRGB(1800 + 14000 * t, o);
  return `rgb(${BH.toSRGB(o[0]) | 0},${BH.toSRGB(o[1]) | 0},${BH.toSRGB(o[2]) | 0})`;
}
const K = { s: 1, l: 1, q: [], tried: 0, pass: 0, sumW: 0, hist: null, rate: 60, acc: 0, smp: null };
let kC, pKV, pKG, pKSig, pKD;
function kReset() {
  const tb = Hawk.spinTable(K.s); K.tried = 0; K.pass = 0; K.sumW = 0; K.q = []; K.hist = new Float64Array(tb.W.length); K.smp = Hawk.sampler(K.s);
  if (K.l < Hawk.lmin(K.s)) K.l = Hawk.lmin(K.s);
}
function kShoot(n) {
  for (let i = 0; i < n; i++) {
    const e = K.smp(Math.random); K.tried++;
    if (e.pass) { K.pass++; K.sumW += e.w; K.hist[e.i]++; }
    if (K.q.length < 260) K.q.push({ r: 2.02, a: Math.random() * 6.283, w: e.w, pass: e.pass, dir: 1 });
  }
}
function kDraw(dt) {
  const c = kC; c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, view = 11, sc = Math.min(W, H) / 2 / view;
  g.strokeStyle = PLATE.gold; g.setLineDash([3, 4]); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 3 * sc, 0, 7); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, 2 * sc, 0, 7); g.fill(); g.strokeStyle = PLATE.white; g.lineWidth = 1.5; g.stroke();
  const next = [];
  for (const q of K.q) {
    q.r += q.dir * dt * 5.5;
    if (q.dir > 0 && !q.pass && q.r >= 3) q.dir = -1;
    if ((q.dir < 0 && q.r <= 2) || q.r > view * 1.5) continue;
    const x = cx + q.r * sc * Math.cos(q.a), y = cy + q.r * sc * Math.sin(q.a);
    g.globalAlpha = q.pass ? 1 : .35; g.fillStyle = q.pass ? heat(q.w) : '#8a8ea8'; g.beginPath(); g.arc(x, y, q.pass ? 2.8 : 1.7, 0, 7); g.fill(); g.globalAlpha = 1;
    next.push(q);
  }
  K.q = next;
  g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText('барьер, r ≈ 3M', cx, cy - 3 * sc - 3);
  g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = PLATE.mut; g.fillText('цветные прошли барьер, серые отражены', 10, 10);
}
function kStats() {
  const tb = Hawk.spinTable(K.s), M = S.M(), tg = M * CC.tg, m = K.pass ? K.sumW / K.pass : NaN;
  const eV = CC.hbar / tg / 1.602176634e-19, active = kActive(M);
  let P = 0, N = 0; for (const a of active) { const t = Hawk.spinTable(a.s); P += a.n * t.P; N += a.n * t.N; }
  const toW = (CC.c ** 5 / CC.G) * (CC.hbar * CC.G / CC.c ** 5) / (tg * tg) ; // ħ/t_g² в ваттах
  const Pw = P * toW, tLife = (M * CC.Msun * CC.c * CC.c) / Pw / 3;
  $('kT').innerHTML = tileHTML([
    ['Попыток / прошло', K.tried + ' / ' + K.pass], ['Средняя энергия, опыт / расчёт', (isFinite(m) ? m.toFixed(3) : '–') + ' / ' + tb.mean.toFixed(3) + ' /M'], ['Температура Хокинга', fmtNum(1 / (8 * Math.PI * M * CC.tg) * CC.hbar / CC.kB, 3) + ' К'],
    ['Типичный квант этого спина', fmtNum(tb.mean * eV, 3) + ' эВ'], ['Излучает всего', fmtNum(Pw, 3) + ' Вт'], ['Один квант раз в', fmtTime(tg / N)], ['Время жизни при этих видах', fmtTime(tLife)],
  ]);
  kSpecies(M, active);
  const w = tb.W, bars = [], bin = 3;
  let total = 0; for (const v of K.hist) total += v;
  const norm = total ? tb.N / total : 0;
  for (let i = 0; i + bin < w.length; i += bin) { let c = 0; for (let k = i; k < i + bin; k++) c += K.hist[k]; const dw = w[i + bin] - w[i], y = c * norm / dw; if (w[i] > 1e-3) bars.push({ x0: w[i], x1: w[i + bin], y: y > 0 ? y : 0, slot: 2, tip: 'опыт: ' + fmtNum(y, 3) }); }
  pKD.set({ bars });
}
const SPECIES = [
  { n: 'Фотон', s: 1, c: 1, mc2: 0 }, { n: 'Гравитон', s: 2, c: 1, mc2: 0 }, { n: 'Нейтрино, 6 состояний', s: .5, c: 6, mc2: .05 },
  { n: 'Электрон и позитрон', s: .5, c: 4, mc2: 5.11e5 }, { n: 'Мюоны', s: .5, c: 4, mc2: 1.057e8 }, { n: 'Кварки и глюоны', s: null, c: 0, mc2: 2e8 },
];
function kActive(M) {
  const kT = CC.hbar / (8 * Math.PI * M * CC.tg) / 1.602176634e-19, out = [];
  for (const sp of SPECIES) if (sp.s !== null && kT >= sp.mc2) out.push({ s: sp.s, n: sp.c });
  return out;
}
function kSpecies(M) {
  const tb = $('kSpec').tBodies[0], kT = CC.hbar / (8 * Math.PI * M * CC.tg) / 1.602176634e-19; tb.textContent = '';
  const toW = CC.hbar / (M * CC.tg) ** 2;
  for (const sp of SPECIES) {
    const tr = document.createElement('tr'), td = (t, cl) => { const e = document.createElement('td'); e.textContent = t; if (cl) e.className = cl; tr.appendChild(e); };
    const on = kT >= sp.mc2, t = sp.s === null ? null : Hawk.spinTable(sp.s);
    td(sp.n); td(sp.s === null ? '½, 1' : String(sp.s).replace('0.5', '½'), 'num'); td(sp.mc2 ? fmtNum(sp.mc2, 2) + ' эВ' : '0', 'num');
    td(on ? (sp.s === null ? 'да, но не учтены' : 'да') : 'нет, kT мало'); td(t ? fmtNum(sp.c * t.P, 3) : '–', 'num'); td(t && on ? fmtNum(sp.c * t.P * toW, 3) + ' Вт' : '–', 'num');
    tb.appendChild(tr);
  }
}
function kPlots() {
  const s = K.s, l = K.l, vp = [], tb = Hawk.spinTable(s), ser = [];
  for (let x = -18; x <= 30; x += .2) { let r = 2.0001, lo = 2.0000001, hi = 200; for (let i = 0; i < 60; i++) { r = .5 * (lo + hi); Hawk.rs(r) < x ? lo = r : hi = r; } vp.push([x, Hawk.potential(s, l, r)]); }
  const peak = Math.max(...vp.map(q => q[1]));
  pKV.set({ series: [{ name: SPIN[s] + ', l = ' + String(l).replace('0.5', '½'), slot: SPINSLOT[s], pts: vp }], y: [Math.min(0, ...vp.map(q => q[1])) * 1.1, peak * 1.2], hlines: [{ y: tb.mean * tb.mean, label: 'ω² среднего кванта', dash: true }] });
  tb.ls.slice(0, 5).forEach((L, k) => ser.push({ name: 'l = ' + String(L).replace('0.5', '½').replace('1.5', '3/2').replace('2.5', '5/2').replace('3.5', '7/2').replace('4.5', '9/2'), slot: k + 1, pts: tb.W.map((w, i) => [w, tb.G[k][i]]).filter(q => q[0] >= .01) }));
  pKG.set({ series: ser });
  const bb = tb.W.map(w => [w, Hawk.hel(s) * (w * w * 27 * Math.PI / Math.PI) / (2 * Math.PI) / (Math.exp(8 * Math.PI * w) + Hawk.stat(s))]);
  pKD.set({ series: [{ name: 'Расчёт: тепловой спектр × Γ', slot: 1, pts: tb.W.map((w, i) => [w, tb.dN[i]]) }, { name: 'Чёрное тело площади 27πM²', slot: 3, pts: bb, dash: true }], x: [0, .9] });
}
function initHawk() {
  kC = mkCanvas('cHawk');
  pKV = new Plot('pKV', { height: 230, xname: 'r*/M', xlabel: 'черепашья координата r*/M', ylabel: 'V·M²', aria: 'Потенциальный барьер' });
  pKG = new Plot('pKG', { height: 230, xlog: true, ylog: true, x: [.01, 1.25], y: [1e-8, 1.5], xname: 'Mω', xlabel: 'Mω', ylabel: 'Γ', aria: 'Коэффициент прохождения' });
  pKSig = new Plot('pKSig', { height: 230, xlog: true, x: [.02, 1.25], y: [0, 2.1], xname: 'Mω', xlabel: 'Mω', ylabel: 'σ / 27πM²', aria: 'Сечение поглощения',
    series: SPINS.map(s => { const t = Hawk.spinTable(s); return { name: SPIN[s], slot: SPINSLOT[s], pts: t.W.map((w, i) => [w, t.sigma[i] / (27 * Math.PI)]).filter(q => q[0] >= .02) }; }), hlines: [{ y: 1, label: 'геометрия: 27πM²', dash: true, left: true }, { y: 16 / 27, label: '16π: площадь горизонта', dash: true, left: true }] });
  pKD = new Plot('pKD', { height: 230, xname: 'Mω', xlabel: 'Mω', ylabel: 'dN/dω·dt', aria: 'Спектр числа квантов' });
  // откуда берётся температура
  const chirp = [], Om = 40; for (let i = 0; i <= 1600; i++) { const u = i / 1600 * 36; chirp.push([u, Math.cos(Om * Math.exp(-u / 4))]); }
  new Plot('pKChirp', { height: 210, x: [0, 36], y: [-1.2, 1.2], xname: 'u/M', xlabel: 'время удалённого наблюдателя u/M', series: [{ name: 'Re e^{−iΩU(u)}', slot: 1, pts: chirp, width: 1.2 }], aria: 'Растяжение волны', table: false });
  const eps = .05, d = Math.atan(eps), slope = -2 * Math.PI, num = [], line = [];
  for (let i = 1; i <= 12; i++) { const nu = .2 * i, R = Hawk.bogoRatio(nu, 1, eps) * (Math.PI / (Math.PI - 2 * d)); num.push([nu, R]); line.push([nu, slope * nu]); }
  const lsq = num.reduce((a, q) => [a[0] + q[0] * q[1], a[1] + q[0] * q[0]], [0, 0]), Tfit = -1 / (lsq[0] / lsq[1]) / 4;
  new Plot('pKBogo', { height: 210, x: [0, 2.5], xname: 'ω/κ', xlabel: 'ω/κ', ylabel: 'ln |β/α|²', series: [{ name: 'Закон e^{−2πω/κ}', slot: 3, pts: line, dash: true }, { name: 'Численный Фурье', slot: 2, pts: num, dots: true, r: 4 }], aria: 'Отношение коэффициентов Боголюбова' });
  $('kBogoT').textContent = `Наклон даёт T = κ/2π с точностью ${Math.abs(Tfit * 8 * Math.PI - 1) * 100 < .01 ? 'лучше 0.01' : (Math.abs(Tfit * 8 * Math.PI - 1) * 100).toFixed(2)} %. При M = 1 это T = ${Tfit.toFixed(5)}, а 1/8π = ${(1 / (8 * Math.PI)).toFixed(5)}.`;
  const seg = $('kSpin');
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; K.s = +b.dataset.k; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); K.l = Hawk.lmin(K.s); $('kL').value = 0; kLab(); kReset(); kPrefill(); kPlots(); kStats(); });
  const kLab = () => { $('kLv').textContent = String(K.l).replace('0.5', '½').replace('1.5', '3/2').replace('2.5', '5/2').replace('3.5', '7/2'); };
  $('kL').addEventListener('input', e => { K.l = Hawk.lmin(K.s) + +e.target.value; kLab(); kPlots(); });
  $('kRate').addEventListener('input', e => { K.rate = +e.target.value; $('kRatev').textContent = K.rate; }); $('kRatev').textContent = K.rate;
  $('kBurst').addEventListener('click', () => { kShoot(20000); kStats(); });
  const kPrefill = () => { const sv = K.q; kShoot(6000); K.q = sv; };
  kReset(); kPrefill(); kLab(); kPlots(); kStats();
  let acc = 0;
  addView($('cHawk'), dt => {
    if (!reduced) { K.acc += dt * K.rate; const n = Math.floor(K.acc); K.acc -= n; if (n) kShoot(n); }
    kDraw(reduced ? 0 : dt); acc += dt; if (acc > .5) { acc = 0; kStats(); }
  });
  onMass(kStats);
  new ResizeObserver(() => kDraw(0)).observe($('cHawk')); kShoot(40); for (let i = 0; i < 12; i++) kDraw(.05);
}
