/* Раздел «Голография»: объём против площади, RT в AdS, тензорная сеть, кривая Пейджа. */
const tileHTML = rows => rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('');

/* ---------- шар, который заполняют битами ---------- */
function initBall() {
  const c = mkCanvas('cBall'), host = $('cBall'), rEl = $('hR'), vEl = $('hN');
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const pts = []; while (pts.length < 1400) { const x = rnd() * 2 - 1, y = rnd() * 2 - 1; if (x * x + y * y < 1) pts.push([x, y, rnd() * 6.283]); }
  function draw() {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return;
    g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const R = 10 ** +rEl.value, Nv = Holo.volumeBits(R), n = 10 ** (+vEl.value * Math.log10(Nv)), nm = Holo.nMax(R), rs = 2 * n / R, col = rs >= R;
    const cx = W / 2, cy = H / 2, sc = Math.min(W, H) * .42 / Math.max(R, rs), Rp = R * sc, Rsp = rs * sc;
    const show = Math.min(pts.length, Math.round(n));
    if (col) {
      g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, Rsp, 0, 7); g.fill();
      g.strokeStyle = PLATE.white; g.lineWidth = 2; g.stroke();
      g.fillStyle = PLATE.gold; for (let i = 0; i < show; i += Math.max(1, Math.floor(show / 500))) { const t = pts[i][2]; g.beginPath(); g.arc(cx + Rsp * Math.cos(t), cy + Rsp * Math.sin(t), 1.7, 0, 7); g.fill(); }
      g.strokeStyle = PLATE.mut; g.setLineDash([3, 4]); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, Rp, 0, 7); g.stroke(); g.setLineDash([]);
    } else {
      g.strokeStyle = PLATE.fg; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, Rp, 0, 7); g.stroke();
      g.fillStyle = PLATE.gold; for (let i = 0; i < show; i++) { g.beginPath(); g.arc(cx + pts[i][0] * Rp, cy + pts[i][1] * Rp, 1.6, 0, 7); g.fill(); }
      g.strokeStyle = PLATE.warm; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); g.arc(cx, cy, Math.max(Rsp, 1), 0, 7); g.stroke(); g.setLineDash([]);
    }
    g.fillStyle = PLATE.fg; g.font = '12px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText(col ? 'Коллапс: шар под горизонтом, биты считаются на его площади' : 'Пунктир — радиус Шварцшильда содержимого', 12, 10);
    $('hRv').textContent = fmtNum(R, 3) + ' l_P'; $('hNv').textContent = fmtNum(n, 3) + ' бит';
    $('hBallT').innerHTML = tileHTML([['Ячеек Планка в объёме', fmtNum(Nv, 3)], ['Битов до коллапса, R²/2', fmtNum(nm, 3)], ['Площадь: A/(4 ln 2)', fmtNum(Math.PI * R * R / Math.LN2, 3)], ['r_s содержимого / R', fmtNum(rs / R, 3)]]);
  }
  rEl.addEventListener('input', draw); vEl.addEventListener('input', draw);
  $('hCollapse').addEventListener('click', () => { const R = 10 ** +rEl.value; vEl.value = Math.log10(Holo.nMax(R) * 1.02) / Math.log10(Holo.volumeBits(R)); draw(); });
  new ResizeObserver(draw).observe(host); draw();
}

/* ---------- горизонт из пикселей ---------- */
function initPixels() {
  const c = mkCanvas('cPix'), host = $('cPix'), mEl = $('hM'); host.style.touchAction = 'pan-y'; host.style.cursor = 'grab';
  let N = 0, yaw = .4, pitch = .35, drag = null, fall = null;
  const bit = i => ((Math.imul(i + 1, 2654435761) >>> 11) & 1);
  const setM = M => { N = Math.max(8, Math.round(4 * Math.PI * M * M / Math.LN2)); };
  function draw() {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const M = Math.sqrt(N * Math.LN2 / (4 * Math.PI)), cx = W / 2, cy = H / 2, Rp = Math.min(W, H) * .4 * (M / 12) ** .5;
    const cy_ = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), ga = Math.PI * (3 - Math.sqrt(5));
    const dot = Math.max(1.1, Rp * Math.sqrt(4 * Math.PI / N) * .42);
    g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, Rp, 0, 7); g.fill();
    for (let i = 0; i < N; i++) {
      const z = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - z * z), t = ga * i, x0 = r * Math.cos(t), y0 = r * Math.sin(t);
      const x = x0 * cy_ - y0 * sy, y1 = x0 * sy + y0 * cy_, y = y1 * cp - z * sp, d = y1 * sp + z * cp;
      if (d < 0) continue;
      g.globalAlpha = .35 + .65 * d; g.fillStyle = i >= N - 1 && fall === null ? PLATE.white : bit(i) ? PLATE.gold : PLATE.cool;
      g.beginPath(); g.arc(cx + x * Rp, cy + y * Rp, dot, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    if (fall !== null) { const f = fall * fall, X = cx + (W * .46) * (1 - f) + 0, Y = cy - (H * .4) * (1 - f); g.fillStyle = PLATE.white; g.beginPath(); g.arc(X, Y, 3.5, 0, 7); g.fill(); }
    $('hMv').textContent = M.toFixed(2) + ' m_P';
    const kg = M * Math.sqrt(CC.hbar * CC.c / CC.G), T = CC.hbar * CC.c ** 3 / (8 * Math.PI * CC.G * kg * CC.kB);
    $('hPixT').innerHTML = tileHTML([['Битов на горизонте', String(N)], ['Масса', fmtNum(kg, 3) + ' кг'], ['Радиус', (2 * M).toFixed(2) + ' l_P'], ['Температура Хокинга', fmtNum(T, 3) + ' К']]);
    const e = curE; if (e) $('hPixReal').textContent = `Для реальной дыры с пульта это ${fmtNum(e.S / Math.LN2, 3)} бит: по одному на ${fmtNum(4 * Math.LN2 * CC.lP * CC.lP, 3)} м² горизонта.`;
  }
  mEl.addEventListener('input', () => { setM(+mEl.value); draw(); });
  $('hAdd').addEventListener('click', () => { fall = 0; });
  $('hSub').addEventListener('click', () => { if (N > 8) { N--; draw(); } });
  host.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, yaw, pitch]; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', e => { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0]) * .008; pitch = Math.max(-1.3, Math.min(1.3, drag[3] + (e.clientY - drag[1]) * .006)); draw(); });
  host.addEventListener('pointerup', () => { drag = null; });
  setM(+mEl.value);
  addView(host, dt => { if (fall === null) return; fall += dt * 1.6; if (fall >= 1) { fall = null; N++; } draw(); });
  new ResizeObserver(draw).observe(host); onMass(draw); draw();
}

/* ---------- масштабы: объём, излучение, площадь ---------- */
const HOLO_OBJ = [
  { n: 'Литр воды', m: 1, R: .062, S: 2.8e26, note: '70 Дж/(моль·К)' },
  { n: 'Солнце', m: CC.Msun, R: CC.Rsun, S: 1e58, note: 'порядок' },
  { n: 'Наблюдаемая Вселенная', m: null, R: 4.4e26, S: 3.1e104, note: 'в основном дыры, Игэн и Лайнвивер (2010)' },
];
function initScale() {
  const vol = [], area = [], rad = [];
  for (let e = 0; e <= 62; e += 1) { const n = 10 ** e; vol.push([n, Holo.volumeBits(n) * Math.LN2]); area.push([n, Math.PI * n * n]); rad.push([n, Holo.radCoeff * n ** 1.5]); }
  const pl = new Plot('pHoloS', { height: 300, xlog: true, ylog: true, x: [1, 1e62], y: [1, 1e186], xname: 'R/l_P', xlabel: 'R / l_P', ylabel: 'S, в единицах k', xTicks: 6, yTicks: 6, aria: 'Энтропия против размера',
    series: [{ name: 'Один бит на объём Планка', slot: 2, pts: vol, dash: true }, { name: 'Площадь: A/4', slot: 1, pts: area }, { name: 'Излучение на пороге коллапса', slot: 3, pts: rad }] });
  const refresh = () => {
    const tb = $('holoTable').tBodies[0], dots = [], M = S.M(), rs = 2 * M * CC.rg, Sbh = Holo.sBH(M); tb.textContent = '';
    const rows = HOLO_OBJ.concat([{ n: 'Дыра с пульта, a = Q = 0', m: M * CC.Msun, R: rs, S: Sbh, note: 'закон площади' }]);
    for (const o of rows) {
      const area = Holo.areaBound(o.R), bek = o.m ? Holo.bekenstein(o.m, o.R) : null, tr = document.createElement('tr'), td = (t, cl) => { const e = document.createElement('td'); e.textContent = t; if (cl) e.className = cl; tr.appendChild(e); };
      td(o.n); td(fmtLen(o.R), 'num'); td(fmtNum(o.S, 2), 'num'); td(bek ? fmtNum(bek, 2) : 'не применим', 'num'); td(fmtNum(area, 2), 'num');
      td(o.S / area > .999 ? 'предел достигнут' : '10' + sup(Math.round(Math.log10(o.S / area))), 'num'); td(o.note, 'cmp'); tb.appendChild(tr);
      dots.push({ x: o.R / CC.lP, y: o.S, label: o.n.split(',')[0], slot: 4 });
    }
    pl.set({ dots });
  };
  onMass(refresh); refresh();
}

/* ---------- Рю–Такаянаги ---------- */
function initRT() {
  const c = mkCanvas('cRT'), host = $('cRT'), eps = 1e-3, st = { a1: .55, a2: 2.5, mode: 'vac', rp: 1 }, net3 = Holo.buildNet(3);
  let dragH = null;
  const rpEl = $('hRp');
  const pS = new Plot('pRT', { height: 280, x: [0, 2 * Math.PI], xname: 'ℓ, рад', xlabel: 'длина дуги A на границе, ℓ', ylabel: 'S/c', aria: 'Энтропия зацепления от длины дуги' });
  const ell = () => { let l = st.a2 - st.a1; while (l <= 0) l += 2 * Math.PI; while (l >= 2 * Math.PI) l -= 2 * Math.PI; return Math.max(.02, Math.min(2 * Math.PI - .02, l)); };
  function refreshChart() {
    const a = [], b = [], m = [];
    for (let i = 1; i < 240; i++) {
      const l = 2 * Math.PI * i / 240;
      if (st.mode === 'vac') a.push([l, Holo.vacLen(l, eps) / 6]);
      else { const r = Holo.rtBTZ(l, st.rp, eps); a.push([l, r.direct]); b.push([l, r.around]); m.push([l, r.S]); }
    }
    const series = st.mode === 'vac' ? [{ name: 'Калабрезе–Карди', slot: 1, pts: a }]
      : [{ name: 'Своя геодезическая', slot: 2, pts: a, dash: true }, { name: 'Чужая геодезическая + горизонт', slot: 3, pts: b, dash: true }, { name: 'Минимум = S_A', slot: 1, pts: m }];
    const y = st.mode === 'vac' ? [0, 3] : [0, Math.max(3, Holo.sBTZ(st.rp) + 2.6)];
    pS.set({ series, y, hlines: st.mode === 'vac' ? [] : [{ y: Holo.sBTZ(st.rp), label: 'S дыры / c', dash: true, left: true }] });
  }
  function draw() {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const Rd = Math.min(W, H) * .46, cx = W / 2, cy = H / 2, XY = (R, f) => [cx + Rd * R * Math.cos(f), cy - Rd * R * Math.sin(f)], btz = st.mode === 'btz', rp = st.rp;
    const map = rho => btz ? Holo.diskBTZ(rho, rp) : Holo.diskVac(rho), Rh = btz ? Holo.diskBTZ(0, rp) : 0;
    // фон: равные плитки в гиперболической метрике или кольца постоянного ρ
    g.lineWidth = 1; g.strokeStyle = 'rgba(150,160,205,.2)';
    if (!btz) { for (const t of net3.tiles) { g.beginPath(); t.v.forEach((v, k) => { const w = t.v[(k + 1) % 5]; Holo.geoArc(v, w, 6).forEach((q, j) => { const x = cx + Rd * q[0], y = cy - Rd * q[1]; (j || k) ? g.lineTo(x, y) : g.moveTo(x, y); }); }); g.stroke(); } }
    else { for (const rho of [.5, 1, 1.5, 2, 2.5, 3, 4]) { g.beginPath(); g.arc(cx, cy, Rd * map(rho), 0, 7); g.stroke(); } for (let k = 0; k < 24; k++) { const a = XY(Rh, k * Math.PI / 12), b = XY(1, k * Math.PI / 12); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
    const l = ell(), fc = st.a1 + l / 2;
    let path, center, half, branch = 1, res = null;
    if (btz) { res = Holo.rtBTZ(l, rp, eps); branch = res.branch; }
    if (!btz) { path = Holo.vacPath(l, eps); center = path.flip ? fc + Math.PI : fc; }
    else if (branch === 1) { path = Holo.btzPath(l, rp, eps); center = fc; }
    else { path = Holo.btzPath(2 * Math.PI - l, rp, eps); center = fc + Math.PI; }
    const curve = []; for (let i = path.pts.length - 1; i >= 0; i--) curve.push(XY(map(path.pts[i][0]), center - path.pts[i][1])); for (let i = 1; i < path.pts.length; i++) curve.push(XY(map(path.pts[i][0]), center + path.pts[i][1]));
    // клин: от кривой по границе вдоль A
    const around = (!btz && path.flip) || (btz && branch === 2);
    g.beginPath(); curve.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]));
    const NA = 120; for (let i = 0; i <= NA; i++) { const f = around ? fc - l / 2 + l * i / NA : fc + l / 2 - l * i / NA, q = XY(1, f); g.lineTo(q[0], q[1]); } g.closePath();
    if (btz && branch === 2) { g.moveTo(cx + Rd * Rh, cy); g.arc(cx, cy, Rd * Rh, 0, 7); }
    g.fillStyle = 'rgba(242,193,78,.14)'; g.fill('evenodd');
    if (btz) { g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, Rd * Rh, 0, 7); g.fill(); g.strokeStyle = branch === 2 ? PLATE.warm : PLATE.white; g.lineWidth = branch === 2 ? 3 : 1.5; g.stroke(); }
    g.strokeStyle = PLATE.warm; g.lineWidth = 2.6; g.beginPath(); curve.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke();
    g.strokeStyle = PLATE.mut; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, Rd, 0, 7); g.stroke();
    g.strokeStyle = PLATE.gold; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= NA; i++) { const q = XY(1, st.a1 + l * i / NA); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke();
    for (const f of [st.a1, st.a1 + l]) { const q = XY(1, f); g.fillStyle = '#07080d'; g.beginPath(); g.arc(q[0], q[1], 8.5, 0, 7); g.fill(); g.fillStyle = PLATE.gold; g.beginPath(); g.arc(q[0], q[1], 6, 0, 7); g.fill(); }
    g.fillStyle = PLATE.fg; g.font = '12px IBM Plex Sans, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const la = XY(.86, fc); g.fillText('A', la[0], la[1]);
    // числа
    const lenCurve = Holo.pathLength(path), Snum = (lenCurve + (btz && branch === 2 ? 2 * Math.PI * rp : 0)) / 6, Sana = btz ? res.S : Holo.vacLen(l, eps) / 6;
    $('hRTT').innerHTML = tileHTML([['Длина дуги ℓ', l.toFixed(3) + ' рад'], ['S/c по формуле', Sana.toFixed(4)], ['S/c из длины кривой', Snum.toFixed(4)], ['Вершина кривой, глубина ρ₀', path.rho0.toFixed(3)]].concat(btz ? [['Поверхность', branch === 1 ? 'геодезическая A' : 'чужая + горизонт'], ['S дыры / c = S Карди / c', Holo.sBTZ(rp).toFixed(3)]] : []));
    pS.set({ vlines: [{ x: l, strong: true }], dots: [{ x: l, y: Sana }] });
  }
  const seg = $('hRTMode');
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.mode = b.dataset.k; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); $('hRpW').hidden = st.mode !== 'btz'; refreshChart(); draw(); });
  rpEl.addEventListener('input', () => { st.rp = +rpEl.value; $('hRpv').textContent = st.rp.toFixed(2); refreshChart(); draw(); });
  $('hRpv').textContent = st.rp.toFixed(2);
  const angOf = e => { const r = host.getBoundingClientRect(); return Math.atan2(r.height / 2 - (e.clientY - r.top), e.clientX - r.left - r.width / 2); };
  const dA = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  host.addEventListener('pointerdown', e => { const f = angOf(e); dragH = dA(f, st.a1) < dA(f, st.a2) ? 'a1' : 'a2'; st[dragH] = f; host.setPointerCapture(e.pointerId); draw(); });
  host.addEventListener('pointermove', e => { if (!dragH) return; st[dragH] = angOf(e); draw(); });
  host.addEventListener('pointerup', () => { dragH = null; });
  refreshChart(); new ResizeObserver(draw).observe(host); draw();
}

/* ---------- тензорная сеть ---------- */
function initNet() {
  const c = mkCanvas('cNet'), host = $('cNet'), nets = {}, st = { depth: 3, i: 2, j: 0 };
  const pN = new Plot('pNet', { height: 280, xname: '|A|', xlabel: 'ног в интервале A, |A|', ylabel: 'разрез, связей', aria: 'Минимальный разрез от размера интервала' });
  const get = d => { if (!nets[d]) { const net = Holo.buildNet(d), curve = Holo.netCurveAvg(net), fit = Holo.fitLog(curve, net.legs.length); nets[d] = { net, curve, fit }; } return nets[d]; };
  function setChart() {
    const { net, curve, fit } = get(st.depth), N = net.legs.length, f = []; for (let n = 1; n < N; n++) f.push([n, fit.f(n)]);
    pN.set({ x: [0, N], series: [{ name: 'Минимальный разрез, среднее по началу', slot: 1, pts: curve }, { name: 'a·ln[(N/π) sin(πn/N)] + b', slot: 2, pts: f, dash: true }] });
  }
  function draw() {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const { net, fit } = get(st.depth), N = net.legs.length, Rd = Math.min(W, H) * .46, cx = W / 2, cy = H / 2, P = q => [cx + Rd * q[0], cy - Rd * q[1]];
    const len = ((st.j - st.i + N) % N) + 1, mask = Holo.arcMask(N, st.i, Math.min(len, N - 1)), cut = Holo.minCut(net, mask);
    // плитки части объёма, которая восстанавливается из A
    net.tiles.forEach((t, i) => {
      g.beginPath(); t.v.forEach((v, k) => { Holo.geoArc(v, t.v[(k + 1) % 5], 6).forEach((q, j) => { const p = P(q); (j || k) ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); }); g.closePath();
      if (cut.reach[i]) { g.fillStyle = 'rgba(242,193,78,.2)'; g.fill(); }
      g.strokeStyle = 'rgba(150,160,205,.22)'; g.lineWidth = 1; g.stroke();
    });
    g.strokeStyle = 'rgba(217,217,226,.42)'; g.lineWidth = 1; g.beginPath(); for (const l of net.links) { const a = P(net.tiles[l.a].c), b = P(net.tiles[l.b].c); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
    net.legs.forEach((leg, i) => { const a = P(net.tiles[leg.tile].c), b = P([Math.cos(leg.ang), Math.sin(leg.ang)]); g.strokeStyle = mask[i] ? PLATE.gold : 'rgba(150,160,205,.42)'; g.lineWidth = mask[i] ? 1.6 : 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
    for (const t of net.tiles) { const p = P(t.c); g.fillStyle = PLATE.fg; g.beginPath(); g.arc(p[0], p[1], Math.max(1.2, 3.4 * (1 - t.c[0] * t.c[0] - t.c[1] * t.c[1]) + .8), 0, 7); g.fill(); }
    // геодезическая с теми же концами, для сравнения
    const w = 2 * Math.PI / N, a0 = net.legs[st.i].ang - w / 2, a1 = net.legs[(st.i + len - 1) % N].ang + w / 2; let l = a1 - a0; while (l <= 0) l += 2 * Math.PI;
    const path = Holo.vacPath(Math.min(l, 2 * Math.PI - .02), 1e-3), fc = a0 + l / 2 + (path.flip ? Math.PI : 0);
    g.strokeStyle = PLATE.cool; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); const pts = []; for (let i = path.pts.length - 1; i >= 0; i--) pts.push([Holo.diskVac(path.pts[i][0]), fc - path.pts[i][1]]); for (let i = 1; i < path.pts.length; i++) pts.push([Holo.diskVac(path.pts[i][0]), fc + path.pts[i][1]]);
    pts.forEach((q, i) => { const p = P([q[0] * Math.cos(q[1]), q[0] * Math.sin(q[1])]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); g.setLineDash([]);
    // разрез
    g.strokeStyle = PLATE.warm; g.lineWidth = 3.2; g.beginPath(); for (const e of cut.cutLinks) Holo.geoArc(e.e0, e.e1, 8).forEach((q, j) => { const p = P(q); j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke();
    g.lineWidth = 2.4; g.beginPath(); for (const i of cut.cutLegs) { const leg = net.legs[i], a = P(net.tiles[leg.tile].c), b = P([Math.cos(leg.ang), Math.sin(leg.ang)]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
    const inWedge = net.tiles.reduce((s, _, i) => s + (cut.reach[i] ? 1 : 0), 0), comp = Holo.minCut(net, mask.map(v => !v)).value;
    $('hNetT').innerHTML = tileHTML([['Тензоров / ног на границе', net.tiles.length + ' / ' + N], ['Ног в A', String(len)], ['S(A), разрезано связей', String(cut.value)], ['S(дополнения A)', String(comp)], ['Тензоров в клине A', String(inWedge)], ['Подгонка: c = 3a', fmtNum(3 * fit.a, 3) + ', R² = ' + fit.r2.toFixed(3)]]);
    pN.set({ vlines: [{ x: len, strong: true }], dots: [{ x: len, y: cut.value, label: 'этот интервал' }] });
  }
  const seg = $('hNetD');
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.depth = +b.dataset.k; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); const N = get(st.depth).net.legs.length; st.i = Math.floor(N * .05); st.j = Math.floor(N * .3); setChart(); draw(); });
  const legAt = e => { const r = host.getBoundingClientRect(), f = Math.atan2(r.height / 2 - (e.clientY - r.top), e.clientX - r.left - r.width / 2), L = get(st.depth).net.legs; let bi = 0, bd = 9; L.forEach((q, i) => { const d = Math.abs(Math.atan2(Math.sin(q.ang - f), Math.cos(q.ang - f))); if (d < bd) { bd = d; bi = i; } }); return bi; };
  let dr = null; const dist = (a, b, N) => Math.min((a - b + N) % N, (b - a + N) % N);
  host.addEventListener('pointerdown', e => { const k = legAt(e), N = get(st.depth).net.legs.length; dr = dist(k, st.i, N) < dist(k, st.j, N) ? 'i' : 'j'; st[dr] = k; host.setPointerCapture(e.pointerId); draw(); });
  host.addEventListener('pointermove', e => { if (!dr) return; const k = legAt(e); if (k !== st[dr]) { st[dr] = k; draw(); } });
  host.addEventListener('pointerup', () => { dr = null; });
  const N0 = get(st.depth).net.legs.length; st.i = Math.floor(N0 * .05); st.j = Math.floor(N0 * .3);
  setChart(); new ResizeObserver(draw).observe(host); draw();
}

/* ---------- кривая Пейджа ---------- */
function initPage() {
  const el = $('hT'), b = [], r = [], p = [];
  for (let i = 0; i <= 300; i++) { const x = i / 300; b.push([x, Holo.sBHt(x)]); r.push([x, Holo.sRadT(x)]); p.push([x, Holo.pageT(x)]); }
  const pl = new Plot('pPage', { height: 280, x: [0, 1], y: [0, 1.4], xname: 't/t_ev', xlabel: 'время, доля времени испарения', ylabel: 'S / S₀', aria: 'Кривая Пейджа',
    series: [{ name: 'Дыра, S_BH', slot: 2, pts: b }, { name: 'Излучение по Хокингу', slot: 3, pts: r, dash: true }, { name: 'Кривая Пейджа', slot: 1, pts: p }], vlines: [{ x: Holo.tPage, label: 'время Пейджа', dash: true }] });
  const up = () => {
    const x = +el.value, e = curE; $('hTv').textContent = x.toFixed(3);
    pl.set({ vlines: [{ x: Holo.tPage, label: 'время Пейджа', dash: true }, { x, strong: true }], dots: [{ x, y: Holo.pageT(x) }] });
    if (!e) return;
    $('hPageT').innerHTML = tileHTML([['Начальная энтропия', fmtNum(Holo.sBH(S.M()), 3) + ' k'], ['Время испарения', fmtTime(e.tEvap)], ['Время Пейджа', fmtTime(e.tEvap * Holo.tPage)], ['Осталось массы к этому моменту', ((1 - Holo.tPage) ** (1 / 3) * 100).toFixed(1) + ' %']]);
  };
  el.addEventListener('input', up); onMass(up); up();
}
function initHolo() { initBall(); initPixels(); initScale(); initRT(); initNet(); initPage(); }
