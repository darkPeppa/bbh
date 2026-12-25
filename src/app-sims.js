/* Симуляторы: песочница частиц, радиальное падение, обстрел. */
const PS = ['#3987e5', '#e0682f', '#1fb387', '#d29a12', '#d55181', '#46a546', '#9085e9', '#e66767'];

/* ---------- кольца на пластинке ---------- */
function drawRings(g, s, cx, cy, sc, lbl = true) {
  const ring = (r, col, dash, name, ang) => {
    if (r * sc < 1.2) return; g.strokeStyle = col; g.lineWidth = 1; g.setLineDash(dash ? [3, 4] : []); g.beginPath(); g.arc(cx, cy, r * sc, 0, 7); g.stroke(); g.setLineDash([]);
    if (lbl && name) { g.fillStyle = PLATE.mut; g.font = '10.5px IBM Plex Sans, sans-serif'; g.textAlign = 'center'; g.textBaseline = ang > 0 ? 'bottom' : 'top'; g.fillText(name, cx + r * sc * Math.cos(ang), cy - r * sc * Math.sin(ang) + (ang > 0 ? -2 : 2)); }
  };
  g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, s.rp * sc, 0, 7); g.fill();
  ring(s.rp, PLATE.white, false, null);
  if (s.rm > .05) ring(s.rm, PLATE.mut, true, null);
  if (s.a > .01) ring(s.rErgo, '#6f7390', true, null);
  const rp1 = BH.photonOrbit(s, 1), rp2 = BH.photonOrbit(s, -1), i1 = BH.isco(s, 1), i2 = BH.isco(s, -1);
  ring(rp1, PLATE.gold, true, s.a > .01 ? null : 'фотонная', -1.5708);
  if (s.a > .01) ring(rp2, PLATE.gold, true, null);
  ring(i1, PLATE.warm, true, 'ISCO', 1.5708);
  if (s.a > .01) ring(i2, PLATE.warm, true, 'ISCO ретр.', -1.5708);
  if (s.a > .01) { const r = s.rp * sc + 1; g.strokeStyle = PLATE.white; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r * .55, -.4, -2.4, true); g.stroke(); const ax = cx + r * .55 * Math.cos(-2.4), ay = cy + r * .55 * Math.sin(-2.4); g.beginPath(); g.moveTo(ax - 4, ay + 2); g.lineTo(ax, ay); g.lineTo(ax + 1, ay + 5); g.stroke(); }
}
function scaleBar(g, W, H, sc, M) {
  const opts = [1, 2, 5, 10, 20, 50, 100, 200]; let L = opts.find(v => v * sc > 60) || 200;
  g.strokeStyle = PLATE.fg; g.lineWidth = 1.5; g.beginPath(); g.moveTo(14, H - 16); g.lineTo(14 + L * sc, H - 16); g.stroke();
  g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Mono, monospace'; g.textAlign = 'left'; g.textBaseline = 'bottom';
  g.fillText(L + 'M = ' + fmtLen(L * M * CC.rg), 14, H - 20);
}

/* ---------- песочница ---------- */
const O = { parts: [], T: 0, paused: false, clock: 'ef', view: 28, kind: 'massive', drag: null, nextId: 1, eta: .012 };
const oStep = (s, p) => {
  let eta = O.eta;
  if (O.clock === 't' && p.pr < 0 && p.r > s.rp) eta = Math.min(eta, .3 * (p.r - s.rp) / p.r);
  BH.advance(s, p, eta);
};
const oClock = (s, p) => O.clock === 't' ? BH.tBL(s, p) : (O.clock === 'tau' && p.mu > 0) ? p.tau : BH.tEF(p);
function oSpawn(mk, label) {
  const s = S.st(), used = new Set(O.parts.map(q => q.slot));
  let slot = [1, 2, 3, 4, 5, 6, 7, 8].find(i => !used.has(i));
  if (!slot) { const old = O.parts.shift(); slot = old.slot; }
  const p = mk(s);
  p.mk = mk; p.label = label; p.slot = slot; p.birth = O.T; p.tr = [p.r * Math.cos(p.phi), p.r * Math.sin(p.phi)]; p.state = 'flight';
  O.parts.push(p); oLast = p;
  const L = $('oL'); L.value = Math.max(-12, Math.min(12, p.L)); $('oLv').textContent = (+L.value).toFixed(2);
  return p;
}
let oLast = null;
function oAdvanceAll() {
  const s = S.st(), lim = 8000;
  for (const p of O.parts) {
    if (p.state !== 'flight') continue;
    let n = 0; const minD = O.view / 700;
    while (oClock(s, p) - p.c0 + p.birth < O.T && n++ < lim) {
      oStep(s, p);
      const L = p.tr.length, x = p.r * Math.cos(p.phi), y = p.r * Math.sin(p.phi);
      if (L < 18000 && Math.hypot(x - p.tr[L - 2], y - p.tr[L - 1]) > minD) p.tr.push(x, y);
      if (p.fate === 'end') { p.state = 'end'; break; }
      if (p.r > 900 && p.pr > 0) { p.state = 'gone'; break; }
    }
  }
}
function oDraw() {
  const c = oC; c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return;
  g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
  const s = S.st(), cx = W / 2, cy = H / 2, sc = Math.min(W, H) / 2 / O.view;
  drawRings(g, s, cx, cy, sc);
  for (const p of O.parts) {
    const col = PS[p.slot - 1], t = p.tr; g.strokeStyle = col; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath();
    for (let i = 0; i < t.length; i += 2) { const x = cx + t[i] * sc, y = cy - t[i + 1] * sc; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    const hx = cx + p.r * Math.cos(p.phi) * sc, hy = cy - p.r * Math.sin(p.phi) * sc;
    g.fillStyle = '#07080d'; g.beginPath(); g.arc(hx, hy, 5.5, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(hx, hy, 3.5, 0, 7); g.fill();
  }
  if (O.drag) {
    const d = O.drag; g.strokeStyle = PLATE.white; g.lineWidth = 1.5; g.beginPath(); g.moveTo(d.x0, d.y0); g.lineTo(d.x1, d.y1); g.stroke(); g.fillStyle = PLATE.white; g.beginPath(); g.arc(d.x0, d.y0, 3, 0, 7); g.fill();
    g.font = '12px IBM Plex Mono, monospace'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillStyle = PLATE.fg;
    const v = O.kind === 'photon' ? 1 : Math.min(.99, Math.hypot(d.x1 - d.x0, d.y1 - d.y0) / 150);
    g.fillText('v = ' + v.toFixed(2) + ' c', Math.min(d.x1 + 8, W - 90), d.y1 - 4);
  }
  scaleBar(g, W, H, sc, S.M());
}
function oTable() {
  const tb = $('oTable').tBodies[0], s = S.st(), M = S.M(); tb.textContent = '';
  for (const p of O.parts) {
    const tr = document.createElement('tr'), td = (t, cl) => { const e = document.createElement('td'); e.textContent = t; if (cl) e.className = cl; tr.appendChild(e); return e; };
    const a = td(''), k = document.createElement('i'); k.className = 'key'; k.style.background = PS[p.slot - 1]; a.appendChild(k); a.appendChild(document.createTextNode(p.label));
    td(p.E.toFixed(4), 'num'); td(p.L.toFixed(3), 'num'); td(p.r.toFixed(3), 'num'); td(p.rmin.toFixed(3), 'num');
    td(p.mu === 0 ? '–' : fmtTime(p.tau * M * CC.tg), 'num');
    const F = BH.radial(s, p, p.r) / p.r ** 4; td(fmtNum(Math.abs(p.pr * p.pr - F), 2), 'num');
    const st = p.state === 'end' ? (s.rm < .05 ? 'дошла до r = 0' : 'дошла до r₋') : p.state === 'gone' ? 'улетела' : p.crossed ? 'под горизонтом' : p.pr > 0 && p.r > 3 * O.view ? 'уходит' : 'в полёте';
    td(st);
    tb.appendChild(tr);
  }
}
let pV = null, oC = null;
function refreshV() {
  if (!pV) return;
  const s = S.st(), p = oLast, L = +$('oL').value, mu = p ? p.mu : (O.kind === 'photon' ? 0 : 1), e = p ? p.e : 0, pts = [], rMax = Math.max(O.view * 1.1, 20);
  for (let r = s.rp * 1.0005; r <= rMax; r *= 1.012) pts.push([r, BH.Vplus(s, r, L, mu, e)]);
  let hi = 0; for (const q of pts) hi = Math.max(hi, q[1]); const eDot = p ? p.E : 1;
  const yMax = Math.min(Math.max(1.25, hi * 1.08, eDot * 1.15), 6), yMin = Math.min(mu === 0 ? 0 : .6, eDot * .9);
  const dots = p ? [{ x: Math.min(Math.max(p.r, s.rp), rMax), y: p.E, slot: p.slot }] : [];
  pV.set({ x: [s.rp, rMax], y: [yMin, yMax], series: [{ name: 'V₊(r)', slot: 1, pts }], hlines: p ? [{ y: p.E, label: 'E = ' + p.E.toFixed(3), dash: true, left: true }] : [], vlines: [{ x: BH.photonOrbit(s, 1), label: 'фотонная', dash: true }, { x: BH.isco(s, 1), label: 'ISCO', dash: true, row: 1 }], dots });
}
const specKind = () => ({ mu: O.kind === 'photon' ? 0 : 1, e: O.kind === 'charged' ? +$('oQm').value : 0 });
function oRestart() { const old = O.parts; O.parts = []; O.T = 0; for (const p of old) { oSpawn(p.mk, p.label); } for (const p of O.parts) p.c0 = oClock(S.st(), p); }
function oAdd(mk, label) { const p = oSpawn(mk, label); p.c0 = oClock(S.st(), p); return p; }
const OPRESETS = [
  ['Прецессия', () => oAdd(s => BH.launchLocal(s, { r: 24, vr: 0, vphi: .17, phi: 0 }), 'Связанная орбита')],
  ['Зум-вирл', () => {
    const s = S.st(), ra = 24; let lo = 2, hi = 8;
    for (let i = 0; i < 70; i++) { const L = .5 * (lo + hi), E = BH.Vplus(s, ra, L); BH.isCaptured(s, E, L, 1, 0, ra * .98) ? lo = L : hi = L; }
    const L = hi * (1 + 3e-7); oAdd(s2 => BH.makeParticle(s2, { E: BH.Vplus(s2, ra, L), L, r: ra, pr: 0 }), 'Зум-вирл');
  }],
  ['Пыль падает', () => { for (const L of [0, 3, 3.9]) oAdd(s => BH.makeParticle(s, { E: 1, L, r: 26, phi: 2.4, dir: -1 }), 'Пыль, L = ' + L); }],
  ['Фотоны у b_c', () => { const s0 = S.st(), bc = BH.criticalB(s0, 1, 1); [.97, .999, 1.001, 1.05, 1.5].forEach(f => oAdd(s => BH.fromInfinity(s, { mu: 0, b: bc * f, R: 40 }), 'Фотон, b = ' + f + ' b_c')); }],
  ['Фотон на орбите', () => { const s0 = S.st(), r = BH.photonOrbit(s0, 1), b = BH.criticalB(s0, 1, 1); oAdd(s => BH.makeParticle(s, { mu: 0, E: 1, L: b, r, pr: 0 }), 'Фотонная орбита'); }],
  ['Нейтрино и фотон', () => { const b = 7.2; oAdd(s => BH.fromInfinity(s, { mu: 0, b, R: 40 }), 'Фотон'); oAdd(s => BH.fromInfinity(s, { mu: 1, vinf: Math.sqrt(1 - 1 / 9e4), b, R: 40 }), 'Нейтрино, E = 300m'); }],
  ['Протон и фотон', () => { const b = 9; oAdd(s => BH.fromInfinity(s, { mu: 0, b, R: 40 }), 'Фотон'); oAdd(s => BH.fromInfinity(s, { mu: 1, vinf: .9, b, R: 40 }), 'Протон, v∞ = 0.9c'); oAdd(s => BH.fromInfinity(s, { mu: 1, vinf: .6, b, R: 40 }), 'Протон, v∞ = 0.6c'); }],
  ['Заряды ±', () => {
    if (S.Q < .3) setSpace(Math.min(S.a, .75), .6);
    for (const e of [.8, 0, -.8]) oAdd(s => BH.launchLocal(s, { r: 15, vr: -.05, vphi: .33, phi: 1, e }), 'q/m = ' + e);
  }],
  ['Срыв с ISCO', () => { const s0 = S.st(), r = BH.isco(s0, 1), c = BH.circular(s0, r, 1); oAdd(s => BH.makeParticle(s, { E: c.E, L: c.L, r: r * .995, pr: -1e-4 }), 'С ISCO'); }],
];
function initOrbit() {
  oC = mkCanvas('cOrbit');
  const host = $('cOrbit'), chips = $('oPresets');
  for (const [n, f] of OPRESETS) { const b = document.createElement('button'); b.textContent = n; b.addEventListener('click', () => { f(); oAdvanceAll(); oDraw(); refreshV(); oTable(); }); chips.appendChild(b); }
  $('oKind').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; O.kind = b.dataset.k; [...$('oKind').children].forEach(x => x.classList.toggle('on', x === b));
    $('oQmWrap').hidden = O.kind !== 'charged'; if (O.kind === 'charged' && S.Q < .1) setSpace(S.a, Math.min(.5, Math.sqrt(.99 - S.a * S.a)));
  });
  const q = $('oQm'), qv = () => { $('oQmv').textContent = (+q.value).toFixed(2); }; q.addEventListener('input', qv); qv();
  const sp = $('oSpeed'), spv = () => { $('oSpeedv').textContent = fmtNum(10 ** (+sp.value), 2) + ' M/с'; }; sp.addEventListener('input', spv); spv();
  const zm = $('oZoom'), zv = () => { O.view = +zm.value; $('oZoomv').textContent = '±' + O.view + ' M'; oDraw(); refreshV(); }; zm.addEventListener('input', zv);
  $('oClock').addEventListener('change', e => { O.clock = e.target.value; oRestart(); });
  $('oPause').addEventListener('click', e => { O.paused = !O.paused; e.target.textContent = O.paused ? 'Пуск' : 'Пауза'; });
  $('oClear').addEventListener('click', () => { O.parts = []; oLast = null; O.T = 0; oDraw(); oTable(); refreshV(); });
  const lEl = $('oL'); lEl.addEventListener('input', () => { $('oLv').textContent = (+lEl.value).toFixed(2); refreshV(); });
  const toM = (x, y) => { const sc = Math.min(oC.W, oC.H) / 2 / O.view; return [(x - oC.W / 2) / sc, -(y - oC.H / 2) / sc]; };
  host.addEventListener('pointerdown', e => { const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; O.drag = { x0: x, y0: y, x1: x, y1: y }; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', e => { if (!O.drag) return; const r = host.getBoundingClientRect(); O.drag.x1 = e.clientX - r.left; O.drag.y1 = e.clientY - r.top; if (O.paused) oDraw(); });
  host.addEventListener('pointerup', () => {
    const d = O.drag; O.drag = null; if (!d) return;
    const [X, Y] = toM(d.x0, d.y0), r = Math.hypot(X, Y), s = S.st(); if (r < s.rp * 1.03) return;
    const dx = d.x1 - d.x0, dy = -(d.y1 - d.y0), v = Math.min(.99, Math.hypot(dx, dy) / 150), phi = Math.atan2(Y, X), cp = Math.cos(phi), sp2 = Math.sin(phi);
    const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, kk = specKind(), pv = kk.mu === 0 ? 1 : v;
    const vr = pv * (ux * cp + uy * sp2), vphi = pv * (-ux * sp2 + uy * cp);
    const label = kk.mu === 0 ? 'Фотон' : kk.e ? 'Заряд q/m = ' + kk.e : 'Массивная, v = ' + v.toFixed(2) + 'c';
    oAdd(s2 => BH.launchLocal(s2, { r, phi, vr, vphi, mu: kk.mu, e: kk.e }), label); refreshV(); oTable();
  });
  pV = new Plot('pV', { height: 240, xlog: true, xlabel: 'r/M', xname: 'r/M', ylabel: 'E/m', aria: 'Эффективный потенциал', table: false, onClick: (r, E) => {
    const s = S.st(), L = +$('oL').value, kk = specKind(), V = BH.Vplus(s, r, L, kk.mu, kk.e); if (r <= s.rp * 1.002) return;
    const En = Math.max(E, V + 1e-7);
    oAdd(s2 => BH.makeParticle(s2, { mu: kk.mu, e: kk.e, E: En, L, r, dir: -1 }), 'Из графика, E = ' + En.toFixed(3)); refreshV(); oTable();
  } });
  onSpace(() => { oRestart(); refreshV(); oDraw(); oTable(); });
  // стартовая картинка: орбита уже идёт
  OPRESETS[0][1](); OPRESETS[1][1](); oAdd(s => BH.fromInfinity(s, { mu: 0, b: 6.5, R: 40 }), 'Фотон, b = 6.5M');
  O.T = 130; oAdvanceAll(); oDraw(); oTable(); refreshV(); zv();
  let acc = 0;
  addView(host, dt => {
    if (!O.paused && !reduced) { O.T += dt * 10 ** (+sp.value); oAdvanceAll(); }
    oDraw(); acc += dt; if (acc > .3) { acc = 0; oTable(); refreshV(); }
  });
  new ResizeObserver(oDraw).observe(host);
}

/* ---------- падение ---------- */
const F = { r0: 8, frac: .75, playing: false, path: null };
function fallPath(r0) {
  const s = BH.spacetime(0, 0), E = Math.sqrt(1 - 2 / r0), p = BH.makeParticle(s, { E, L: 0, r: r0, pr: 0, v: BH.rstar(s, r0) });
  const T = [], R = [], V = [], Tb = [], Xr = [], Xt = [];
  let xr = 1, vr = 0, xt = 1, vt = 0, prev = 0, last = -1;
  for (let i = 0; i < 200000; i++) {
    const r = p.r;
    if (i % 2 === 0 || r < 2.2) { T.push(p.tau); R.push(r); V.push(p.v); Tb.push(BH.tBL(s, p)); Xr.push(xr); Xt.push(xt); }
    const tau0 = p.tau; BH.advance(s, p, .006); const h = p.tau - tau0, rm = .5 * (r + p.r), k = 1 / (rm * rm * rm);
    vr += .5 * h * 2 * k * xr; xr += h * vr; vr += .5 * h * 2 * k * xr;
    vt -= .5 * h * k * xt; xt += h * vt; vt -= .5 * h * k * xt;
    if (p.fate === 'end') { T.push(p.tau); R.push(p.r); V.push(p.v); Tb.push(BH.tBL(s, p)); Xr.push(xr); Xt.push(xt); break; }
  }
  return { r0, E, T, R, V, Tb, Xr, Xt, tauEnd: T[T.length - 1], tauH: p.tauH, n: T.length, s };
}
function pathAt(path, frac) {
  const tau = frac * path.tauEnd; let lo = 0, hi = path.n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; path.T[m] <= tau ? lo = m : hi = m; }
  return { i: lo, tau, r: path.R[lo], v: path.V[lo], t: path.Tb[lo], xr: path.Xr[lo], xt: path.Xt[lo] };
}
let fPen, fTid, pClocks, pTide, pShell, pRed;
function refreshFallStatic() {
  const P = F.path, M = S.M(), r0 = P.r0, s = P.s;
  const step = Math.max(1, Math.floor(P.n / 400)), rt = [], rb = [], rv = [], red = [], redA = [];
  const v0 = P.V[0], u0 = P.Tb[0] - BH.rstar(s, r0);
  for (let i = 0; i < P.n; i += step) {
    const r = P.R[i]; rt.push([P.T[i], r]); rv.push([P.V[i] - v0, r]);
    if (r > 2.0002) {
      rb.push([P.Tb[i], r]);
      const f = 1 - 2 / r, g = f / (P.E + Math.sqrt(Math.max(P.E * P.E - f, 0)));
      red.push([P.Tb[i] - BH.rstar(s, r) - u0, g]);
    }
  }
  const tMax = P.tauEnd * 1.75;
  const lastR = red[red.length - 1];
  for (let u = Math.max(lastR[0] - 22, 0); u <= lastR[0]; u += .5) redA.push([u, lastR[1] * Math.exp(-(u - lastR[0]) / 4)]);
  pClocks.set({ x: [0, tMax], y: [0, r0 * 1.04], series: [{ name: 'собственное τ', slot: 1, pts: rt }, { name: 'удалённое t', slot: 2, pts: rb }, { name: 'опережающее v', slot: 3, pts: rv }], hlines: [{ y: 2, label: 'горизонт', dash: true }] });
  const td = [], sh = [];
  const rg = M * CC.rg;
  for (let r = Math.max(.2, .03); r <= Math.max(r0, 3); r *= 1.03) td.push([r, 2 * (M * CC.GMsun) * 2 / (r * rg) ** 3]);
  for (let r = 2.0002; r <= r0; r += (r0 - 2) / 160) sh.push([r, Math.sqrt(Math.max(1 - (1 - 2 / r) / (1 - 2 / r0), 0))]);
  pTide.set({ series: [{ name: 'Δa(r)', slot: 2, pts: td }], hlines: [{ y: 100 * CC.g0, label: '100 g', dash: true, left: true }], ty: v => fmtNum(v, 3) + ' м/с²' });
  pShell.set({ x: [2, r0], y: [0, 1.02], series: [{ name: 'v/c', slot: 1, pts: sh }] });
  pRed.set({ series: [{ name: 'ν∞/ν_em', slot: 4, pts: red }, { name: '∝ e^(−u/4M)', slot: 7, pts: redA, dash: true }], ty: v => fmtNum(v, 3) });
}
function refreshFallLive() {
  const P = F.path, at = pathAt(P, F.frac), M = S.M(), rg = M * CC.rg, r = at.r, inside = r < 2;
  $('fR0v').textContent = P.r0.toFixed(1) + ' M'; $('fTauv').textContent = at.tau.toFixed(2) + ' M';
  const tide = 2 * (M * CC.GMsun) * 2 / (r * rg) ** 3;
  const tile = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  $('fTiles').innerHTML = tile('Радиус', r.toFixed(3) + ' M, ' + fmtLen(r * rg)) + tile('На своих часах', fmtTime(at.tau * M * CC.tg)) + tile('У удалённого', inside ? 'не определено' : fmtTime(at.t * M * CC.tg))
    + tile('Прилив на 2 м', fmtNum(tide / CC.g0, 3) + ' g') + tile('Растяжение облака', fmtNum(at.xr, 3) + ' раз') + tile('До r = 0', fmtTime((P.tauEnd - at.tau) * M * CC.tg));
  const onCurve = (arr, ix) => arr[ix];
  pClocks.set({ dots: [{ x: at.tau, y: r, slot: 1 }].concat(!inside ? [{ x: at.t, y: r, slot: 2 }] : []) });
  pTide.set({ dots: [{ x: r, y: tide }], vlines: [{ x: 2, label: 'r_s', dash: true }] });
  pShell.set({ dots: !inside ? [{ x: r, y: Math.sqrt(Math.max(1 - (1 - 2 / r) / (1 - 2 / P.r0), 0)) }] : [] });
  drawPenrose(at); drawTide(at);
}
function drawPenrose(at) {
  const c = fPen; c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
  const pi2 = Math.PI / 2, sc = Math.min(W / (2 * Math.PI + .25), H / (Math.PI + .3)), cx = W / 2, cy = H / 2;
  const cf = x => Math.atan(Math.asinh(x) / 2);
  const PT = (Ut, Vt) => [cx + sc * (Vt - Ut), cy - sc * (Vt + Ut)];
  const singTop = []; for (let k = -60; k <= 60; k++) { const U = Math.exp(k / 4); singTop.push([cf(U), cf(1 / U)]); }
  const poly = (pts, fill, stroke, lw) => { g.beginPath(); pts.forEach((p, i) => { const q = PT(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } };
  poly([[0, 0], [-pi2, 0], [-pi2, pi2], [0, pi2]], 'rgba(120,130,170,.08)', PLATE.rule);
  poly([[0, 0], [0, pi2]].concat(singTop).concat([[pi2, 0]]), 'rgba(255,138,76,.11)', PLATE.rule);
  poly([[0, 0], [0, -pi2], [pi2, -pi2], [pi2, 0]], 'rgba(120,130,170,.03)', PLATE.rule);
  poly([[0, 0], [-pi2, 0]].concat(singTop.map(q => [-q[1], -q[0]])).concat([[0, -pi2]]), 'rgba(120,130,170,.03)', PLATE.rule);
  const curve = (fn, col) => { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); let pen = false; for (let i = 0; i <= 200; i++) { const q = fn(i / 200); if (!q) { pen = false; continue; } const p = PT(q[0], q[1]); pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; } g.stroke(); };
  for (const r of [2.5, 3, 4, 6, 10, 20]) {
    const c0 = (r / 2 - 1) * Math.exp(r / 2);
    curve(f => { const V = Math.exp(-14 + 28 * f), U = -c0 / V; return [cf(U), cf(V)]; }, 'rgba(160,170,210,.25)');
  }
  for (const r of [.5, 1, 1.5]) {
    const c0 = (1 - r / 2) * Math.exp(r / 2);
    curve(f => { const V = Math.exp(-14 + 28 * f), U = c0 / V; return [cf(U), cf(V)]; }, 'rgba(255,170,120,.25)');
  }
  const seg = (a, b, col, lw) => { const p = PT(a[0], a[1]), q = PT(b[0], b[1]); g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); };
  seg([0, 0], [0, pi2], PLATE.white, 2); seg([0, 0], [pi2, 0], PLATE.mut, 1);
  g.strokeStyle = PLATE.warm; g.lineWidth = 3; g.setLineDash([6, 4]); g.beginPath(); singTop.forEach((q, i) => { const p = PT(q[0], q[1]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); g.setLineDash([]);
  // клин будущего
  const P = F.path, v = at.v, r = at.r, Vk = Math.exp(v / 4), Uk = -(r / 2 - 1) * Math.exp(r / 2) * Math.exp(-v / 4), Ut = cf(Uk), Vt = cf(Vk);
  const wedge = [[Ut, Vt]];
  const U1 = Math.max(Uk, 1e-12), U2 = 1 / Vk;           // отрезок сингулярности, куда попадает конус
  if (Uk < 0) wedge.push([Ut, pi2], [0, pi2]); else wedge.push([Ut, cf(1 / Uk)]);
  for (let k = 0; k <= 60; k++) { const U = Math.exp(Math.log(U1) + (Math.log(U2) - Math.log(U1)) * k / 60); wedge.push([cf(U), cf(1 / U)]); }
  wedge.push([cf(U2), Vt]);
  poly(wedge, 'rgba(94,168,255,.26)', PLATE.cool, 1);
  // мировая линия
  g.strokeStyle = PLATE.gold; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i < P.n; i += Math.max(1, Math.floor(P.n / 500))) { const V = Math.exp(P.V[i] / 4), U = -(P.R[i] / 2 - 1) * Math.exp(P.R[i] / 2) * Math.exp(-P.V[i] / 4), q = PT(cf(U), cf(V)); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }
  g.stroke();
  const h = PT(Ut, Vt); g.fillStyle = '#07080d'; g.beginPath(); g.arc(h[0], h[1], 7, 0, 7); g.fill(); g.fillStyle = PLATE.gold; g.beginPath(); g.arc(h[0], h[1], 4.5, 0, 7); g.fill();
  g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Sans, sans-serif'; g.textBaseline = 'bottom'; g.textAlign = 'center';
  const top = PT(cf(1), cf(1)); g.fillText('сингулярность r = 0', top[0], top[1] - 14);
  g.textBaseline = 'middle'; const out = PT(-pi2 * .5, pi2 * .28); g.fillText('снаружи', out[0], out[1] + 14);
  const hl = PT(0, pi2 * .45); g.textAlign = 'left'; g.fillText('горизонт', hl[0] + 8, hl[1] + 10);
  const inn = PT(cf(.5), cf(.5)); g.textAlign = 'center'; g.fillText('внутри', inn[0], inn[1]);
}
function drawTide(at) {
  const c = fTid; c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, R0 = Math.min(W, H) * .17, xr = at.xr, xt = at.xt, ymax = H / 2 - 10, xmax = W / 2 - 10;
  // стрелка к дыре
  g.strokeStyle = PLATE.rule; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, 8); g.lineTo(cx, H - 8); g.moveTo(8, cy); g.lineTo(W - 8, cy); g.stroke();
  g.strokeStyle = 'rgba(160,170,210,.5)'; g.setLineDash([3, 3]); g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.stroke(); g.setLineDash([]);
  const Y = Math.min(R0 * xr, ymax), X = Math.max(R0 * Math.abs(xt), 1), xp = Math.min(X, xmax);
  g.fillStyle = 'rgba(242,193,78,.14)'; g.beginPath(); g.ellipse(cx, cy, xp, Y, 0, 0, 7); g.fill(); g.strokeStyle = PLATE.gold; g.lineWidth = 2; g.stroke();
  g.fillStyle = PLATE.gold;
  for (let i = 0; i < 28; i++) { const t = i / 28 * 2 * Math.PI, rr = [1, .66, .33][i % 3]; g.beginPath(); g.arc(cx + xp * rr * Math.cos(t), cy + Y * rr * Math.sin(t), 2.2, 0, 7); g.fill(); }
  g.fillStyle = PLATE.fg; g.font = '12px IBM Plex Mono, monospace'; g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillText('ξ_r / ξ₀ = ' + fmtNum(xr, 3), 12, 10); g.fillText('ξ_⊥ / ξ₀ = ' + fmtNum(xt, 3), 12, 26); g.fillText('объём = ' + fmtNum(xr * xt * xt, 3), 12, 42);
  g.font = '11px IBM Plex Sans, sans-serif'; g.fillStyle = PLATE.mut; g.fillText('к дыре ↓', cx + 6, H - 20);
  if (R0 * xr > ymax) { g.fillStyle = PLATE.warm; g.fillText('длиннее кадра', cx + 6, 10); }
}
function initFall() {
  fPen = mkCanvas('cPenrose'); fTid = mkCanvas('cTide');
  pClocks = new Plot('pClocks', { height: 260, xname: 'время/M', xlabel: 'время / M', ylabel: 'r/M', aria: 'Радиус от времени по трём часам' });
  pTide = new Plot('pTide', { height: 260, xlog: true, ylog: true, xname: 'r/M', xlabel: 'r/M', aria: 'Приливное ускорение от радиуса' });
  pShell = new Plot('pShell', { height: 220, xname: 'r/M', xlabel: 'r/M', aria: 'Скорость относительно неподвижных' });
  pRed = new Plot('pRed', { height: 220, ylog: true, xname: 'u/M', xlabel: 'запаздывающее время u = t − r* (в M)', aria: 'Частотный фактор сигнала' });
  const rebuild = () => { F.path = fallPath(F.r0); refreshFallStatic(); refreshFallLive(); };
  $('fR0').addEventListener('input', e => { F.r0 = +e.target.value; rebuild(); });
  $('fTau').addEventListener('input', e => { F.frac = +e.target.value; refreshFallLive(); });
  const play = $('fPlay');
  play.addEventListener('click', () => { F.playing = !F.playing; if (F.playing && F.frac >= .999) { F.frac = 0; } play.textContent = F.playing ? 'Пауза' : 'Пуск'; });
  rebuild();
  let acc = 0;
  addView($('cPenrose'), dt => {
    if (!F.playing) return; F.frac = Math.min(1, F.frac + dt * .07); $('fTau').value = F.frac;
    acc += dt; if (acc > .05) { acc = 0; refreshFallLive(); }
    if (F.frac >= 1) { F.playing = false; play.textContent = 'Пуск'; refreshFallLive(); }
  });
  onMass(() => { refreshFallStatic(); refreshFallLive(); });
  new ResizeObserver(() => refreshFallLive()).observe($('cPenrose'));
}

/* ---------- обстрел ---------- */
const X = { kind: 'massive', v: .6, bMax: 1, parts: [], T: 0, fired: 0, cap: 0, esc: 0, on: true, acc: 0, sumE: 0, sumL: 0, minEO: Infinity, bins: [], dotsP: [], dotsR: [], bPlus: 0, bMinus: 0, sPlusLo: Infinity, sMinusLo: Infinity };
let xC, xLayer, pHist, pAngle, pSigma, xTheory = null;
function xReset() { Object.assign(X, { parts: [], fired: 0, cap: 0, esc: 0, sumE: 0, sumL: 0, minEO: Infinity, dotsP: [], dotsR: [], bPlus: 0, bMinus: 0, sPlusLo: Infinity, sMinusLo: Infinity, flash: [] }); X.bins = Array.from({ length: 30 }, () => ({ n: 0, c: 0 })); if (xLayer) { xLayer.g.fillStyle = '#07080d'; xLayer.g.fillRect(0, 0, xLayer.W, xLayer.H); } }
function xComputeTheory() {
  const s = S.st(), v = X.kind === 'photon' ? 1 : X.v, mu = v >= 1 ? 0 : 1;
  const bp = BH.criticalB(s, v, 1, mu), bm = BH.criticalB(s, v, -1, mu);
  X.bp = bp; X.bm = bm; X.bMax = Math.max(bp, bm) * +$('fBm').value; X.R = Math.max(40, X.bMax * 1.6);
  const sig = Math.PI * ((bp + bm) / 2) ** 2;
  // теоретический угол рассеяния
  const pro = [], ret = [];
  const curve = (sign, bc, out) => { for (let i = 0; i < 46; i++) { const b = bc * (1 + 1e-3 * 10 ** (i / 46 * 3.1)); const r = BH.scatter(s, { mu, vinf: v, b: sign * b, R: 3000, eta: .04 }); if (r.fate === 'scattered' && isFinite(r.angle) && r.angle > 0) out.push([b, r.angle]); } };
  curve(1, bp, pro); if (s.a > .01) curve(-1, bm, ret);
  xTheory = { pro, ret, sig };
  // сечение от скорости
  const vs = [], schw = [], cur = [];
  for (let i = 0; i <= 22; i++) { const vv = .12 + (.995 - .12) * i / 22; schw.push([vv, BH.bCritSchwarzschild(vv) ** 2]); }
  schw.push([1, 27]);
  if (s.a > .01 || s.Q > .01) { for (let i = 0; i <= 12; i++) { const vv = .12 + (.995 - .12) * i / 12, a = BH.criticalB(s, vv, 1, 1), b = BH.criticalB(s, vv, -1, 1); cur.push([vv, ((a + b) / 2) ** 2]); } cur.push([1, ((BH.criticalB(s, 1, 1) + BH.criticalB(s, 1, -1)) / 2) ** 2]); }
  xTheory.schw = schw; xTheory.cur = cur;
}
function xFire(n) {
  const s = S.st(), v = X.kind === 'photon' ? 1 : X.v, mu = v >= 1 ? 0 : 1;
  for (let i = 0; i < n; i++) {
    if (X.parts.length > 600) break;
    const b = (Math.random() * 2 - 1) * X.bMax;
    const p = BH.fromInfinity(s, { mu, vinf: v, b, R: X.R, side: Math.PI });
    p.b = b; p.birth = X.T - Math.random() * .3; p.c0 = BH.tEF(p); p.x = p.r * Math.cos(p.phi); p.y = p.r * Math.sin(p.phi);
    X.parts.push(p); X.fired++;
  }
}
function xStep(dt) {
  const s = S.st(), g = xLayer.g, W = xLayer.W, H = xLayer.H, cx = W / 2, cy = H / 2, sc = Math.min(W, H) / 2 / (X.R * .9);
  X.T += dt;
  X.frame = (X.frame || 0) + 1; if (X.frame % 3 === 0) { g.fillStyle = 'rgba(7,8,13,.055)'; g.fillRect(0, 0, W, H); }
  g.lineWidth = 1;
  const next = [];
  for (const p of X.parts) {
    let n = 0, ended = false; const x0 = p.x, y0 = p.y; let cap = false;
    while (BH.tEF(p) - p.c0 + p.birth < X.T && n++ < 1200) {
      BH.advance(s, p, .03);
      if (p.crossed) { cap = true; break; }
      if (p.pr > 0 && !p.turned) { p.turned = true; xFate(p, s, false); }
      if (p.r > X.R * 1.25 && p.pr > 0) { ended = true; break; }
    }
    const x1 = p.r * Math.cos(p.phi), y1 = p.r * Math.sin(p.phi);
    g.strokeStyle = cap ? 'rgba(255,138,76,.9)' : (p.pr > 0 ? 'rgba(94,168,255,.8)' : 'rgba(255,190,130,.7)');
    g.beginPath(); g.moveTo(cx + x0 * sc, cy - y0 * sc); g.lineTo(cx + x1 * sc, cy - y1 * sc); g.stroke();
    p.x = x1; p.y = y1;
    if (cap) xFate(p, s, true);
    else if (ended) xAngle(p, s);
    else next.push(p);
  }
  X.parts = next;
}
function xFate(p, s, cap) {      // судьба ясна: захват на горизонте или разворот наружу (за барьером возврата нет)
  const bin = X.bins[Math.min(29, Math.max(0, Math.floor((p.b + X.bMax) / (2 * X.bMax) * 30)))]; bin.n++; if (cap) bin.c++;
  const ab = Math.abs(p.b), pro = p.b > 0;
  if (cap) {
    X.cap++; X.sumE += p.E; X.sumL += p.L; X.minEO = Math.min(X.minEO, p.E - BH.omegaH(s) * p.L);
    if (pro) X.bPlus = Math.max(X.bPlus, ab); else X.bMinus = Math.max(X.bMinus, ab);
  } else {
    X.esc++;
    if (pro) X.sPlusLo = Math.min(X.sPlusLo, ab); else X.sMinusLo = Math.min(X.sMinusLo, ab);
  }
}
function xAngle(p, s) {
  const ab = Math.abs(p.b), pro = p.b > 0;
  const swept = (BH.phiBL(s, p) - (p.phi0 - BH.fphi(s, p.r0))) * Math.sign(p.L);
  const ang = swept + Math.asin(Math.min(1, ab / X.R)) + Math.asin(Math.min(1, ab / p.r)) - Math.PI;
  if (ang > 0) (pro ? X.dotsP : X.dotsR).push([ab, ang]);
  if (X.dotsP.length > 500) X.dotsP.shift(); if (X.dotsR.length > 500) X.dotsR.shift();
}
function xDraw() {
  const c = xC; c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return;
  if (xLayer.cv.width !== Math.round(W * c.dpr)) { xLayer.fitTo(W, H, c.dpr); }
  g.drawImage(xLayer.cv, 0, 0, W, H);
  const s = S.st(), cx = W / 2, cy = H / 2, sc = Math.min(W, H) / 2 / (X.R * .9);
  drawRings(g, s, cx, cy, sc, sc > 5);
  g.strokeStyle = 'rgba(240,240,250,.55)'; g.lineWidth = 1; g.setLineDash([5, 5]); g.beginPath();
  g.moveTo(0, cy + X.bp * sc); g.lineTo(cx, cy + X.bp * sc); g.moveTo(0, cy - X.bm * sc); g.lineTo(cx, cy - X.bm * sc); g.stroke(); g.setLineDash([]);
  g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Mono, monospace'; g.textAlign = 'left'; g.textBaseline = 'bottom';
  g.fillText('+b_c по вращению', 10, cy + X.bp * sc - 3); g.textBaseline = 'top'; g.fillText('−b_c против', 10, cy - X.bm * sc + 3);
  scaleBar(g, W, H, sc, S.M());
}
function xStats() {
  const v = X.kind === 'photon' ? 1 : X.v, s = S.st(), M = S.M(), rg = M * CC.rg;
  const est = (lo, hi) => (lo > 0 && hi < Infinity) ? fmtNum(.5 * (lo + hi), 4) : '–';
  const width = X.cap + X.esc > 0 ? X.cap / (X.cap + X.esc) * 2 * X.bMax : 0, sMeas = (width / 2) ** 2, sTh = ((X.bp + X.bm) / 2) ** 2;
  const rows = [['Выпущено / в полёте', X.fired + ' / ' + X.parts.length], ['Захвачено / рассеяно', X.cap + ' / ' + X.esc],
    ['b_c по вращению: стрельба / теория', est(X.bPlus, X.sPlusLo) + ' / ' + fmtNum(X.bp, 4)], ['b_c против: стрельба / теория', est(X.bMinus, X.sMinusLo) + ' / ' + fmtNum(X.bm, 4)],
    ['σ/(πM²): стрельба / теория', (sMeas ? fmtNum(sMeas, 3) : '–') + ' / ' + fmtNum(sTh, 3)], ['σ в СИ', fmtNum(Math.PI * sTh * rg * rg, 3) + ' м²']];
  const tb = $('fStats'); tb.textContent = ''; for (const r of rows) { const tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td'); a.textContent = r[0]; b.textContent = r[1]; tr.append(a, b); tb.appendChild(tr); }
  // графики
  pHist.set({ x: [-X.bMax, X.bMax], y: [0, 1.05], bars: X.bins.map((b, i) => { const w = 2 * X.bMax / 30, x0 = -X.bMax + i * w; return { x0, x1: x0 + w, y: b.n ? b.c / b.n : 0, slot: 2, tip: b.n ? `${b.c} из ${b.n}` : 'нет данных' }; }), vlines: [{ x: X.bp, label: 'b₊', dash: true }, { x: -X.bm, label: 'b₋', dash: true }] });
  pAngle.set({ series: [{ name: 'Теория, по вращению', slot: 1, pts: xTheory.pro }].concat(xTheory.ret.length ? [{ name: 'Теория, против', slot: 3, pts: xTheory.ret }] : []).concat([{ name: 'Стрельба', slot: 2, pts: X.dotsP.concat(X.dotsR), dots: true, r: 2.2 }]) });
  const dots = sMeas ? [{ x: v, y: sMeas, slot: 2, label: 'стрельба' }] : [];
  pSigma.set({ series: [{ name: 'Шварцшильд', slot: 1, pts: xTheory.schw }].concat(xTheory.cur.length ? [{ name: 'Текущие a, Q (экватор)', slot: 3, pts: xTheory.cur }] : []), dots, vlines: [{ x: v, strong: true }], hlines: [{ y: 27, label: '27', dash: true, left: true }] });
  // кормление
  const eps = 1e-3, M1 = 1 + eps * X.sumE, J1 = s.a + eps * X.sumL, Q2 = s.Q * s.Q, a1 = J1 / M1, d = M1 * M1 - a1 * a1 - Q2;
  const tile = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  if (d <= 0) { $('fFeed').innerHTML = tile('Масса M/M₀', M1.toFixed(4)) + tile('Спин', 'предел'); return; }
  const rp1 = M1 + Math.sqrt(d), A1 = 4 * Math.PI * (rp1 * rp1 + a1 * a1), A0 = BH.areaH(s), kap = BH.kappaH(s);
  const pred = 8 * Math.PI / kap * (eps * X.sumE - BH.omegaH(s) * eps * X.sumL);
  $('fFeed').innerHTML = tile('Масса M/M₀', M1.toFixed(4)) + tile('Спин a/M', (J1 / (M1 * M1)).toFixed(4)) + tile('Площадь A/A₀', (A1 / A0).toFixed(4)) + tile('δA / первое начало', X.cap ? fmtNum(A1 - A0, 4) + ' / ' + fmtNum(pred, 4) : '–') + tile('min (E − Ω_H L)', isFinite(X.minEO) ? X.minEO.toFixed(4) + (X.minEO > 0 ? ' ✓' : ' ✗') : '–');
}
function initFire() {
  xC = mkCanvas('cFire');
  const off = document.createElement('canvas');
  xLayer = { cv: off, g: off.getContext('2d'), W: 0, H: 0, fitTo(W, H, d) { off.width = Math.round(W * d); off.height = Math.round(H * d); this.W = W; this.H = H; this.g.setTransform(d, 0, 0, d, 0, 0); this.g.fillStyle = '#07080d'; this.g.fillRect(0, 0, W, H); } };
  pHist = new Plot('pHist', { height: 220, xname: 'b/M', xlabel: 'b/M', ylabel: 'доля', aria: 'Вероятность захвата от прицельного параметра' });
  pAngle = new Plot('pAngle', { height: 220, xlog: true, ylog: true, xname: 'b/M', xlabel: '|b|/M', ylabel: 'α, рад', aria: 'Угол рассеяния' });
  pSigma = new Plot('pSigma', { height: 220, ylog: true, x: [.1, 1], xname: 'v∞/c', xlabel: 'v∞/c', ylabel: 'σ/(πM²)', aria: 'Сечение от скорости' });
  const redo = () => { xComputeTheory(); xReset(); xFire(160); for (let i = 0; i < 520; i++) xStep(.5); xStats(); xDraw(); };
  $('fKind').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; X.kind = b.dataset.k; [...$('fKind').children].forEach(x => x.classList.toggle('on', x === b)); $('fVw').hidden = X.kind === 'photon'; redo(); });
  const vEl = $('fV'), bmEl = $('fBm'), rEl = $('fRate');
  const labels = () => { $('fVv').textContent = (+vEl.value).toFixed(3); $('fBmv').textContent = (+bmEl.value).toFixed(2); $('fRatev').textContent = rEl.value; };
  vEl.addEventListener('input', () => { X.v = +vEl.value; labels(); redo(); });
  bmEl.addEventListener('input', () => { labels(); redo(); });
  rEl.addEventListener('input', labels);
  $('fFire').addEventListener('click', e => { X.on = !X.on; e.target.textContent = X.on ? 'Остановить' : 'Стрелять'; });
  $('fSalvo').addEventListener('click', () => xFire(200));
  $('fReset').addEventListener('click', redo);
  labels();
  xC.fit(); xLayer.fitTo(xC.W || 600, xC.H || 460, xC.dpr);
  redo();
  // стартовый кадр: залп уже прошёл
  xDraw(); xStats();
  let acc = 0;
  addView($('cFire'), dt => {
    if (!reduced) {
      if (X.on) { X.acc += dt * +rEl.value; const n = Math.floor(X.acc); X.acc -= n; if (n) xFire(n); }
      xStep(dt * 26);
    }
    xDraw(); acc += dt; if (acc > .4) { acc = 0; xStats(); }
  });
  onSpace(redo);
  new ResizeObserver(() => { xC.fit(); xDraw(); }).observe($('cFire'));
}
