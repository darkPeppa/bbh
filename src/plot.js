/* Лёгкие графики на canvas: линейные и логарифмические оси, перекрестие, подсказка, числа по запросу. */
const Theme = { series: [], read() {
  const cs = getComputedStyle(document.documentElement), g = k => cs.getPropertyValue(k).trim();
  this.bg = g('--bg'); this.surface = g('--surface'); this.rule = g('--rule'); this.fg = g('--fg'); this.fg2 = g('--fg-2'); this.fg3 = g('--fg-3'); this.accent = g('--accent');
  this.series = [1, 2, 3, 4, 5, 6, 7, 8].map(i => g('--s' + i));
} };
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = n => String(n).split('').map(c => SUP[c] ?? c).join('');
function fmtNum(v, d = 3) {
  if (v === 0) return '0'; if (!isFinite(v)) return v > 0 ? '∞' : '−∞';
  const a = Math.abs(v), neg = v < 0 ? '−' : '';
  if (a >= 1e4 || a < 1e-2) { const e = Math.floor(Math.log10(a)); let m = a / 10 ** e; let ms = m.toPrecision(d); if (parseFloat(ms) >= 10) { ms = (m / 10).toPrecision(d); return neg + ms + '·10' + sup(e + 1); } return neg + ms + '·10' + sup(e); }
  return neg + (+a.toPrecision(d)).toString();
}
const fmtPow = v => { const e = Math.round(Math.log10(v)); return '10' + sup(e); };
function niceTicks(a, b, n = 5) {
  const span = b - a, st0 = span / n, mag = 10 ** Math.floor(Math.log10(st0)), r = st0 / mag;
  const st = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag, out = [];
  for (let v = Math.ceil(a / st) * st; v <= b + st * 1e-6; v += st) out.push(Math.abs(v) < st * 1e-6 ? 0 : +v.toPrecision(10));
  return out;
}
function logTicks(a, b, n = 6) {
  const lo = Math.ceil(Math.log10(a) - 1e-9), hi = Math.floor(Math.log10(b) + 1e-9), st = Math.max(1, Math.ceil((hi - lo) / n)), out = [];
  for (let e = Math.ceil(lo / st) * st; e <= hi; e += st) out.push(10 ** e);
  return out;
}
const AllPlots = [];
class Plot {
  constructor(host, o = {}) {
    if (typeof host === 'string') host = document.getElementById(host);
    this.host = host; this.o = Object.assign({ height: 250, series: [], vlines: [], hlines: [], dots: [], bars: [] }, o);
    host.classList.add('plot');
    this.leg = document.createElement('div'); this.leg.className = 'plot-legend'; host.appendChild(this.leg);
    this.box = document.createElement('div'); this.box.className = 'plot-canvas'; this.box.style.setProperty('--ph', this.o.height + 'px'); host.appendChild(this.box);
    this.cv = document.createElement('canvas'); this.cv.tabIndex = 0; this.cv.setAttribute('role', 'img'); if (o.aria) this.cv.setAttribute('aria-label', o.aria); this.box.appendChild(this.cv);
    this.tip = document.createElement('div'); this.tip.className = 'plot-tip'; this.tip.hidden = true; this.box.appendChild(this.tip);
    if (o.table !== false) {
      this.det = document.createElement('details'); const sm = document.createElement('summary'); sm.textContent = 'Числа'; this.det.appendChild(sm);
      this.tw = document.createElement('div'); this.tw.className = 'wrap'; this.det.appendChild(this.tw); host.appendChild(this.det);
      this.det.addEventListener('toggle', () => { if (this.det.open) this.fillTable(); });
    }
    this.hx = null; AllPlots.push(this);
    new ResizeObserver(() => this.draw()).observe(this.box);
    const move = e => { const r = this.cv.getBoundingClientRect(); this.hover(e.clientX - r.left, e.clientY - r.top); };
    this.cv.addEventListener('pointermove', move);
    this.cv.addEventListener('pointerleave', () => { this.hx = null; this.tip.hidden = true; this.draw(); });
    this.cv.addEventListener('click', e => { if (!this.o.onClick) return; const r = this.cv.getBoundingClientRect(), p = this.unproject(e.clientX - r.left, e.clientY - r.top); this.o.onClick(p[0], p[1]); });
    this.cv.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
      const a = this.area; if (!a) return; const px = (this.hx ?? a.x0) + (e.key === 'ArrowLeft' ? -8 : 8); this.hover(Math.max(a.x0, Math.min(a.x1, px)), a.y0 + 8);
    });
    this.cv.addEventListener('blur', () => { this.hx = null; this.tip.hidden = true; this.draw(); });
  }
  set(o) { Object.assign(this.o, o); this.renderLegend(); this.draw(); if (this.det && this.det.open) this.fillTable(); }
  renderLegend() {
    const named = this.o.series.filter(s => s.name && !s.noLegend);
    const key = named.map(s => s.name + s.slot).join('|');
    if (key === this._lk) return; this._lk = key; this.leg.textContent = '';
    if (named.length < 2) return;
    for (const s of named) {
      const sp = document.createElement('span'), k = document.createElement('i'); k.className = 'key';
      k.style.background = `var(--s${s.slot})`; if (s.dots) { k.style.width = '8px'; k.style.height = '8px'; k.style.borderRadius = '50%'; }
      sp.appendChild(k); sp.appendChild(document.createTextNode(s.name)); this.leg.appendChild(sp);
    }
  }
  extent() {
    const o = this.o; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const s of o.series) for (const p of s.pts) { if (!isFinite(p[0]) || !isFinite(p[1])) continue; if (o.xlog && p[0] <= 0) continue; if (o.ylog && p[1] <= 0) continue; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    if (o.x) { x0 = o.x[0]; x1 = o.x[1]; }
    if (o.y) { y0 = o.y[0]; y1 = o.y[1]; } else if (y0 !== Infinity) { if (o.ylog) { y0 /= 1.5; y1 *= 1.5; } else { const d = (y1 - y0 || 1) * .06; y0 = o.zero ? Math.min(0, y0) : y0 - d; y1 += d; } }
    if (x0 === Infinity) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
    return [x0, x1, y0, y1];
  }
  draw() {
    const cv = this.cv, W = this.box.clientWidth, H = this.box.clientHeight; if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d'), o = this.o; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const T = Theme; if (!T.fg) T.read();
    const F = '11px ' + 'IBM Plex Mono, ui-monospace, Menlo, monospace';
    const [ex0, ex1, ey0, ey1] = this.extent();
    const yt = o.ylog ? logTicks(ey0, ey1, o.yTicks ?? 5) : niceTicks(ey0, ey1, o.yTicks ?? 5);
    const yf = o.fy || (o.ylog ? fmtPow : (v => fmtNum(v, 3)));
    g.font = F; let lw = 0; for (const t of yt) lw = Math.max(lw, g.measureText(yf(t)).width);
    const a = this.area = { x0: Math.ceil(lw) + 10, x1: W - 10, y0: 8, y1: H - (o.xlabel ? 34 : 20) };
    if (o.equal) {
      const sx = (a.x1 - a.x0) / (ex1 - ex0), sy = (a.y1 - a.y0) / (ey1 - ey0), s = Math.min(sx, sy), cx = (a.x0 + a.x1) / 2, cy = (a.y0 + a.y1) / 2;
      const wx = s * (ex1 - ex0) / 2, wy = s * (ey1 - ey0) / 2; a.x0 = cx - wx; a.x1 = cx + wx; a.y0 = cy - wy; a.y1 = cy + wy;
    }
    const X = this.X = v => { const f = o.xlog ? (Math.log(v) - Math.log(ex0)) / (Math.log(ex1) - Math.log(ex0)) : (v - ex0) / (ex1 - ex0); return a.x0 + f * (a.x1 - a.x0); };
    const Y = this.Y = v => { const f = o.ylog ? (Math.log(v) - Math.log(ey0)) / (Math.log(ey1) - Math.log(ey0)) : (v - ey0) / (ey1 - ey0); return a.y1 - f * (a.y1 - a.y0); };
    this.ext = [ex0, ex1, ey0, ey1];
    // сетка
    g.lineWidth = 1; g.strokeStyle = T.rule; g.fillStyle = T.fg3; g.textBaseline = 'middle'; g.textAlign = 'right';
    for (const t of yt) { const y = Math.round(Y(t)) + .5; g.beginPath(); g.moveTo(a.x0, y); g.lineTo(a.x1, y); g.stroke(); g.fillText(yf(t), a.x0 - 6, y); }
    const xt = o.xlog ? logTicks(ex0, ex1, o.xTicks ?? 6) : niceTicks(ex0, ex1, o.xTicks ?? 6), xf = o.fx || (o.xlog ? fmtPow : (v => fmtNum(v, 3)));
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const t of xt) { const x = X(t); g.fillText(xf(t), Math.max(a.x0 + 8, Math.min(a.x1 - 12, x)), a.y1 + 5); }
    g.beginPath(); g.moveTo(a.x0, a.y1 + .5); g.lineTo(a.x1, a.y1 + .5); g.stroke();
    if (o.xlabel) { g.fillStyle = T.fg2; g.font = '11px IBM Plex Sans, system-ui, sans-serif'; g.textAlign = 'right'; g.fillText(o.xlabel, a.x1, a.y1 + 20); }
    if (o.ylabel) { g.fillStyle = T.fg2; g.font = '11px IBM Plex Sans, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(o.ylabel, a.x0 + 4, a.y0); }
    g.font = F;
    g.save(); g.beginPath(); g.rect(a.x0, a.y0 - 2, a.x1 - a.x0, a.y1 - a.y0 + 2); g.clip();
    // опорные линии
    const lab = (t, x, y, al) => { g.font = '10.5px IBM Plex Sans, system-ui, sans-serif'; g.fillStyle = T.fg2; g.textAlign = al; g.fillText(t, x, y); g.font = F; };
    for (const l of o.vlines) {
      if (l.x < ex0 || l.x > ex1) continue; const x = X(l.x); g.strokeStyle = l.strong ? T.accent : T.fg3; g.lineWidth = l.strong ? 1.5 : 1; g.setLineDash(l.dash ? [4, 4] : []); g.beginPath(); g.moveTo(x, a.y0); g.lineTo(x, a.y1); g.stroke(); g.setLineDash([]);
      if (l.label) { g.textBaseline = 'top'; const al = x > (a.x0 + a.x1) / 2 ? 'right' : 'left'; lab(l.label, x + (al === 'left' ? 4 : -4), a.y0 + (l.row ?? 0) * 13 + 2, al); }
    }
    for (const l of o.hlines) {
      if (l.y < ey0 || l.y > ey1) continue; const y = Y(l.y); g.strokeStyle = T.fg3; g.lineWidth = 1; g.setLineDash(l.dash ? [4, 4] : []); g.beginPath(); g.moveTo(a.x0, y); g.lineTo(a.x1, y); g.stroke(); g.setLineDash([]);
      if (l.label) { g.textBaseline = 'bottom'; lab(l.label, l.left ? a.x0 + 4 : a.x1 - 4, y - 2, l.left ? 'left' : 'right'); }
    }
    // столбики
    if (o.bars.length) {
      for (const b of o.bars) {
        const x0 = X(b.x0) + 1, x1 = X(b.x1) - 1, y1 = Y(b.y), y0 = Y(o.ylog ? ey0 : 0), w = Math.max(1, x1 - x0); if (y0 - y1 < .5) continue;
        g.fillStyle = T.series[(b.slot ?? 1) - 1]; const r = Math.min(4, w / 2, y0 - y1);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1 + r); g.quadraticCurveTo(x0, y1, x0 + r, y1); g.lineTo(x1 - r, y1); g.quadraticCurveTo(x1, y1, x1, y1 + r); g.lineTo(x1, y0); g.closePath(); g.fill();
      }
    }
    // серии
    for (const s of o.series) {
      const col = T.series[(s.slot ?? 1) - 1]; g.strokeStyle = col; g.fillStyle = col;
      if (s.dots) { const r = s.r ?? 3; g.globalAlpha = s.alpha ?? .85; for (const p of s.pts) { if (!isFinite(p[1]) || (o.ylog && p[1] <= 0)) continue; g.beginPath(); g.arc(X(p[0]), Y(p[1]), r, 0, 7); g.fill(); } g.globalAlpha = 1; continue; }
      g.lineWidth = s.width ?? 2; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash(s.dash ? [5, 5] : []); g.beginPath(); let pen = false;
      for (const p of s.pts) {
        if (!isFinite(p[0]) || !isFinite(p[1]) || (o.ylog && p[1] <= 0) || (o.xlog && p[0] <= 0)) { pen = false; continue; }
        const x = X(p[0]), y = Math.max(-2000, Math.min(a.y1 + 2000, Y(p[1])));
        pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true;
      }
      g.stroke(); g.setLineDash([]);
    }
    // метки
    for (const d of o.dots) {
      if (!isFinite(d.x) || !isFinite(d.y)) continue; if (d.x < ex0 || d.x > ex1 || d.y < ey0 || d.y > ey1) continue;
      const x = X(d.x), y = Y(d.y), r = d.r ?? 4.5;
      g.fillStyle = T.surface; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill();
      g.fillStyle = d.slot ? T.series[d.slot - 1] : T.accent; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      if (d.label) { g.textBaseline = 'bottom'; lab(d.label, x + (x > (a.x0 + a.x1) / 2 ? -8 : 8), y - 5, x > (a.x0 + a.x1) / 2 ? 'right' : 'left'); }
    }
    if (o.after) o.after(g, this);
    if (this.hx !== null && !o.param) { g.strokeStyle = T.fg3; g.lineWidth = 1; g.beginPath(); g.moveTo(this.hx + .5, a.y0); g.lineTo(this.hx + .5, a.y1); g.stroke(); }
    g.restore();
  }
  unproject(px, py) {
    const a = this.area, [x0, x1, y0, y1] = this.ext, o = this.o, fx = (px - a.x0) / (a.x1 - a.x0), fy = (a.y1 - py) / (a.y1 - a.y0);
    return [o.xlog ? Math.exp(Math.log(x0) + fx * (Math.log(x1) - Math.log(x0))) : x0 + fx * (x1 - x0), o.ylog ? Math.exp(Math.log(y0) + fy * (Math.log(y1) - Math.log(y0))) : y0 + fy * (y1 - y0)];
  }
  valueAt(s, x) {
    const p = s.pts; if (!p.length) return NaN;
    if (s.dots) return NaN;
    let lo = 0, hi = p.length - 1; if (x < p[0][0] || x > p[hi][0]) return NaN;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; p[m][0] <= x ? lo = m : hi = m; }
    const f = (x - p[lo][0]) / ((p[hi][0] - p[lo][0]) || 1); return p[lo][1] * (1 - f) + p[hi][1] * f;
  }
  hover(px, py) {
    const a = this.area; if (!a || px < a.x0 || px > a.x1) { this.hx = null; this.tip.hidden = true; this.draw(); return; }
    const o = this.o, [x] = this.unproject(px, py), rows = [];
    let head = (o.xname ? o.xname + ' = ' : '') + (o.tx ? o.tx(x) : fmtNum(x, 3));
    if (o.param) {   // параметрическая кривая: ближайшая точка
      let best = null, bd = 1e9; for (const s of o.series) for (const p of s.pts) { const d = Math.hypot(this.X(p[0]) - px, this.Y(p[1]) - py); if (d < bd) { bd = d; best = [s, p]; } }
      if (!best || bd > 30) { this.tip.hidden = true; return; }
      head = best[0].name || ''; rows.push(['', (o.xname || 'x') + ' = ' + fmtNum(best[1][0], 3) + ', ' + (o.yname || 'y') + ' = ' + fmtNum(best[1][1], 3), best[0].slot]);
    } else {
      if (o.bars.length) { const b = o.bars.find(b => x >= b.x0 && x <= b.x1); if (b && b.tip) rows.push(['', b.tip, b.slot]); }
      for (const s of o.series) {
        if (s.dots) continue; const v = this.valueAt(s, x); if (!isFinite(v)) continue;
        rows.push([s.name || '', (o.ty ? o.ty(v) : fmtNum(v, 4)), s.slot]);
      }
    }
    this.hx = px; this.draw();
    if (!rows.length) { this.tip.hidden = true; return; }
    this.tip.textContent = '';
    const hd = document.createElement('div'); hd.className = 'hd'; hd.textContent = head; this.tip.appendChild(hd);
    for (const [n, v, sl] of rows) {
      const row = document.createElement('div'), k = document.createElement('i'); k.className = 'key'; k.style.background = `var(--s${sl ?? 1})`; row.appendChild(k);
      const b = document.createElement('b'); b.textContent = v; row.appendChild(b); if (n) row.appendChild(document.createTextNode(' ' + n)); this.tip.appendChild(row);
    }
    this.tip.hidden = false;
    const W = this.box.clientWidth, tw = this.tip.offsetWidth; this.tip.style.left = (px + 14 + tw > W ? px - tw - 12 : px + 14) + 'px'; this.tip.style.top = Math.max(0, Math.min(this.box.clientHeight - this.tip.offsetHeight, py - 24)) + 'px';
  }
  fillTable() {
    const o = this.o, ser = o.series.filter(s => !s.dots && s.pts.length), t = document.createElement('table');
    const [x0, x1] = this.ext || this.extent(), N = 9, tr0 = document.createElement('tr');
    const th = n => { const e = document.createElement('th'); e.textContent = n; tr0.appendChild(e); };
    th(o.xname || 'x'); ser.forEach(s => th(s.name || 'y')); t.appendChild(tr0);
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1), x = o.xlog ? Math.exp(Math.log(x0) + f * (Math.log(x1) - Math.log(x0))) : x0 + f * (x1 - x0);
      const tr = document.createElement('tr'), td = v => { const e = document.createElement('td'); e.textContent = v; tr.appendChild(e); };
      td(o.tx ? o.tx(x) : fmtNum(x, 3)); ser.forEach(s => { const v = this.valueAt(s, x); td(isFinite(v) ? (o.ty ? o.ty(v) : fmtNum(v, 4)) : '–'); }); t.appendChild(tr);
    }
    this.tw.textContent = ''; this.tw.appendChild(t);
  }
}
