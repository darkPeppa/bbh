/* Раздел «Системы отсчёта»: вид из разных камер, река пространства, одно падение в четырёх координатах. */
const Ob = { mode: 'fall', r: 6, yaw: 0, pitch: 0, fov: 100, disk: true, shift: true, incl: 80 };
const obLUTs = new Map();
function obLUT(mode, r) {
  const k = mode + '|' + r.toFixed(3);
  if (!obLUTs.has(k)) { if (obLUTs.size > 12) obLUTs.clear(); obLUTs.set(k, Hawk.frameLUT(mode === 'orbit' ? 'static' : mode, r, 1800)); }
  return obLUTs.get(k);
}
let obC, obBuf = document.createElement('canvas'), obTm = null, pObShadow;
function obRange(mode) { return mode === 'static' ? 2.03 : mode === 'orbit' ? 3.05 : .35; }
function obRender(quick) {
  const c = obC; c.fit(); if (!c.W) return;
  const r = Math.max(Ob.r, obRange(Ob.mode)), mode = Ob.mode, W = Math.max(60, Math.round(Math.min(c.W * Math.min(devicePixelRatio || 1, 1.5), 860) / (quick ? 2.4 : 1))), H = Math.max(40, Math.round(W * c.H / c.W));
  const Fo = (W / 2) / Math.tan(Ob.fov / 2 * Math.PI / 180), sc = BH.makeScene({ incl: Ob.incl * Math.PI / 180, az: 0, src: false, beta: 0, grid: false }), lut = obLUT(mode, r), sky = Sky.get(), tb = diskFor(0, 0);
  const cc = sc.c, R = sc.right, Up = sc.up, cy = Math.cos(Ob.yaw), sy = Math.sin(Ob.yaw), cp = Math.cos(Ob.pitch), sp = Math.sin(Ob.pitch);
  const fw0 = [-cc[0], -cc[1], -cc[2]];
  const fw1 = [fw0[0] * cy + R[0] * sy, fw0[1] * cy + R[1] * sy, fw0[2] * cy + R[2] * sy], rx = [R[0] * cy - fw0[0] * sy, R[1] * cy - fw0[1] * sy, R[2] * cy - fw0[2] * sy];
  const fw = [fw1[0] * cp + Up[0] * sp, fw1[1] * cp + Up[1] * sp, fw1[2] * cp + Up[2] * sp], uy = [Up[0] * cp - fw1[0] * sp, Up[1] * cp - fw1[1] * sp, Up[2] * cp - fw1[2] * sp];
  const beta = mode === 'orbit' ? 1 / Math.sqrt(r - 2) : 0, gam = beta ? 1 / Math.sqrt(1 - beta * beta) : 1, sf = r > 2 ? Math.sqrt(1 - 2 / r) : 0;
  const img = new ImageData(W, H), d = img.data, o = [0, 0, 0], { NR, NP, dphi, U, end, fate, bs, gs, psiMax } = lut;
  const disk = Ob.disk ? { table: tb, Tpeak: DISK_T, gain: DISK_GAIN, rOut: 18 } : null, rIn = tb.rms, rOut = 18;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = (x + .5 - W / 2) / Fo, sxy = (H / 2 - y - .5) / Fo;
    let nx = fw[0] + sx * rx[0] + sxy * uy[0], ny = fw[1] + sx * rx[1] + sxy * uy[1], nz = fw[2] + sx * rx[2] + sxy * uy[2]; const ln = Math.hypot(nx, ny, nz); nx /= ln; ny /= ln; nz /= ln;
    let gc;
    if (mode === 'orbit') { const q = Hawk.boostDir(nx, ny, nz, R[0], R[1], R[2], -beta); nx = q[0]; ny = q[1]; nz = q[2]; gc = gam * (1 + beta * (nx * R[0] + ny * R[1] + nz * R[2])) / sf; }
    const ca = -(nx * cc[0] + ny * cc[1] + nz * cc[2]), psi = Math.acos(Math.max(-1, Math.min(1, ca)));
    let idx = Math.floor(psi / psiMax * NR); if (idx >= NR) idx = NR - 1;
    if (mode !== 'orbit') gc = gs[idx];
    let ex = nx + ca * cc[0], ey = ny + ca * cc[1], ez = nz + ca * cc[2]; const le = Math.hypot(ex, ey, ez) || 1; ex /= le; ey /= le; ez /= le;
    let hit = 0;
    if (disk) {
      let ph = Math.atan2(-cc[2], ez); if (ph <= 0) ph += Math.PI;
      const lim = end[idx], base = idx * NP;
      for (; ph < lim; ph += Math.PI) {
        const fi = ph / dphi, i0 = Math.floor(fi); if (i0 >= NP - 1) break;
        const f = fi - i0, u = U[base + i0] * (1 - f) + U[base + i0 + 1] * f; if (u <= 0) continue;
        const rr = 1 / u;
        if (rr >= rIn && rr <= rOut) {
          const lz = -bs[idx] * (cc[0] * ey - cc[1] * ex), Om = Math.pow(rr, -1.5), g = gc * Math.sqrt(1 - 3 / rr) / (1 - Om * lz);
          BH.diskColor(disk, rr, Ob.shift ? g : 1, false, o); hit = 1; break;
        }
      }
    }
    if (!hit) {
      if (fate[idx] === 0) { o[0] = o[1] = o[2] = 0; }
      else {
        const cs = Math.cos(end[idx]), sn = Math.sin(end[idx]); BH.sceneSky(sky, sc, cs * cc[0] + sn * ex, cs * cc[1] + sn * ey, cs * cc[2] + sn * ez, o);
        if (Ob.shift) { const k = Math.min(gc * gc * gc, 30), t = Math.max(.25, Math.min(4, gc)); o[0] *= k / Math.sqrt(t); o[1] *= k; o[2] *= k * Math.sqrt(t); }
      }
    }
    const i = (y * W + x) * 4; d[i] = BH.toSRGB(o[0]); d[i + 1] = BH.toSRGB(o[1]); d[i + 2] = BH.toSRGB(o[2]); d[i + 3] = 255;
  }
  if (obBuf.width !== W || obBuf.height !== H) { obBuf.width = W; obBuf.height = H; }
  obBuf.getContext('2d').putImageData(img, 0, 0);
  const g = c.g; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(obBuf, 0, 0, c.W, c.H);
  if (quick) { clearTimeout(obTm); obTm = setTimeout(() => obRender(false), 130); }
}
function obRefresh() {
  const r = Math.max(Ob.r, obRange(Ob.mode)), m = Ob.mode, M = S.M();
  const sAng = m === 'orbit' ? null : Hawk.shadowAngle(m === 'fall' ? 'fall' : 'static', r);
  const speed = m === 'static' ? '0' : m === 'orbit' ? (1 / Math.sqrt(r - 2)).toFixed(3) + ' c' : r > 2 ? Math.sqrt(2 / r).toFixed(3) + ' c' : 'неподвижных нет';
  const rate = m === 'static' ? Math.sqrt(1 - 2 / r) : m === 'orbit' ? Math.sqrt(1 - 3 / r) : r > 2 ? 1 - 2 / r : null;
  $('obRv').textContent = r.toFixed(2) + ' M';
  $('obT').innerHTML = tileHTML([['Скорость относительно неподвижных', speed], ['Радиус тени на небе', sAng ? (sAng * 180 / Math.PI).toFixed(1) + '°' : 'несимметрична'], ['Тень занимает неба', sAng ? ((1 - Math.cos(sAng)) / 2 * 100).toFixed(1) + ' %' : '–'], ['Часы, dτ/dt', rate === null ? 't не определено' : rate.toFixed(3)], ['Реальное расстояние', fmtLen(r * M * CC.rg)]]);
  const st = [], fa = []; for (let q = .35; q < 40; q *= 1.03) { fa.push([q, Hawk.shadowAngle('fall', q) * 180 / Math.PI]); if (q > 2.005) st.push([q, Hawk.shadowAngle('static', q) * 180 / Math.PI]); }
  pObShadow.set({ series: [{ name: 'Неподвижный', slot: 2, pts: st }, { name: 'Падающий', slot: 1, pts: fa }], vlines: [{ x: 2, label: 'горизонт', dash: true }, { x: r, strong: true }], dots: sAng ? [{ x: r, y: sAng * 180 / Math.PI, slot: m === 'fall' ? 1 : 2 }] : [] });
}
function initObserver() {
  obC = mkCanvas('cObs'); const host = $('cObs');
  pObShadow = new Plot('pObShadow', { height: 240, xlog: true, y: [0, 180], xname: 'r/M', xlabel: 'r/M', ylabel: 'радиус тени, °', aria: 'Угловой радиус тени' });
  const seg = $('obMode'), rEl = $('obR'), upd = q => { obRefresh(); obRender(q); };
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Ob.mode = b.dataset.k; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); if (Ob.r < obRange(Ob.mode)) { Ob.r = obRange(Ob.mode); rEl.value = Math.log10(Ob.r); } upd(false); });
  rEl.addEventListener('input', () => { Ob.r = 10 ** +rEl.value; if (Ob.r < obRange(Ob.mode)) Ob.r = obRange(Ob.mode); upd(true); });
  $('obFov').addEventListener('input', e => { Ob.fov = +e.target.value; $('obFovv').textContent = Ob.fov + '°'; upd(true); }); $('obFovv').textContent = Ob.fov + '°';
  $('obDisk').addEventListener('change', e => { Ob.disk = e.target.checked; upd(false); });
  $('obShift').addEventListener('change', e => { Ob.shift = e.target.checked; upd(false); });
  $('obBack').addEventListener('click', () => { Ob.yaw = Ob.yaw === 0 ? Math.PI : 0; Ob.pitch = 0; upd(false); });
  document.querySelectorAll('#obStops button').forEach(b => b.addEventListener('click', () => { Ob.r = Math.max(+b.dataset.r, obRange(Ob.mode)); rEl.value = Math.log10(Ob.r); upd(false); }));
  let dr = null;
  host.addEventListener('pointerdown', e => { dr = [e.clientX, e.clientY, Ob.yaw, Ob.pitch]; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', e => { if (!dr) return; Ob.yaw = dr[2] - (e.clientX - dr[0]) * .005; Ob.pitch = Math.max(-1.45, Math.min(1.45, dr[3] + (e.clientY - dr[1]) * .005)); obRender(true); });
  host.addEventListener('pointerup', () => { dr = null; });
  rEl.value = Math.log10(Ob.r); obRefresh();
  let seen = false;
  new IntersectionObserver(es => { if (es[0].isIntersecting && !seen) { seen = true; obRender(false); } }, { threshold: .01 }).observe(host);
  new ResizeObserver(() => { if (seen && obC.fit()) obRender(false); }).observe(host);
  onMass(obRefresh);
}

/* ---------- река пространства ---------- */
function initRiver() {
  const c = mkCanvas('cRiver'), host = $('cRiver'), sch = BH.spacetime(0, 0), view = 12;
  let T = 0, seed = 11, flashes = [], auto = 0; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const dust = Array.from({ length: 170 }, () => ({ a: rnd() * 6.283, r3: (rnd() * view ** 1.5) }));
  const flash = (r, a) => {
    if (r < .35 || r > view) return; const rays = [], v = Math.sqrt(2 / r), N = 120;
    for (let i = 0; i < N; i++) {
      const al = 2 * Math.PI * i / N, E = 1 - v * Math.cos(al), L = r * Math.sin(al), dir = Math.cos(al) - v >= 0 ? 1 : -1;
      const vv = T + r - 2 * Math.sqrt(2 * r) + 4 * Math.log(Math.sqrt(r / 2) + 1), p = BH.makeParticle(sch, { mu: 0, E, L, r, phi: a, dir, v: vv });
      p.done = false; rays.push(p);
    }
    flashes.push({ rays, born: T, r0: r, a0: a });
    if (flashes.length > 6) flashes.shift();
  };
  const toXY = (W, H, r, a) => { const s = Math.min(W, H) / 2 / view; return [W / 2 + r * s * Math.cos(a), H / 2 - r * s * Math.sin(a)]; };
  function tick(dt) {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const adv = reduced ? 0 : dt * 5; T += adv; auto += adv;
    if (auto > 14) { auto = 0; flash(5.5, .7); flash(2.6, 2.6); flash(1.3, 4.4); }
    const s = Math.min(W, H) / 2 / view, cx = W / 2, cy = H / 2;
    g.fillStyle = 'rgba(255,255,255,.03)'; g.beginPath(); g.arc(cx, cy, 2 * s, 0, 7); g.fill(); g.strokeStyle = PLATE.white; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#7f86a8';
    for (const d of dust) { d.r3 -= 3 / Math.SQRT2 * adv; if (d.r3 < .05) d.r3 = view ** 1.5 * 1.05; const r = Math.cbrt(d.r3 * d.r3), q = toXY(W, H, r, d.a); g.beginPath(); g.arc(q[0], q[1], 1.3, 0, 7); g.fill(); }
    for (const f of flashes) {
      const pts = [];
      for (const p of f.rays) {
        // шагаем за момент T и возвращаемся к нему интерполяцией: иначе лучи стоят на разных шагах и фронт зубчатый
        if (!p.done) { let n = 0; while (Hawk.tPG(p.v, p.r) < T && n++ < 2500) { p.r0p = p.r; p.f0p = p.phi; p.t0p = Hawk.tPG(p.v, p.r); BH.advance(sch, p, .02); if (p.r < .12 || p.fate === 'end' || p.r > view * 1.6) { p.done = true; break; } } }
        if (p.done) { pts.push(null); continue; }
        const t1 = Hawk.tPG(p.v, p.r), w = p.t0p !== undefined && t1 > p.t0p ? Math.max(0, Math.min(1, (T - p.t0p) / (t1 - p.t0p))) : 1;
        pts.push(toXY(W, H, p.r0p === undefined ? p.r : p.r0p + (p.r - p.r0p) * w, p.f0p === undefined ? p.phi : p.f0p + (p.phi - p.f0p) * w));
      }
      // соседние лучи могут сильно разойтись: там рвём линию, а не тянем прямую поперёк
      const gap = Math.min(W, H) * .07; g.strokeStyle = PLATE.gold; g.lineWidth = 1.7; g.lineJoin = 'round'; g.beginPath(); let pen = false, last = null;
      pts.concat([pts[0]]).forEach(q => { if (!q) { pen = false; last = null; return; } if (pen && last && Math.hypot(q[0] - last[0], q[1] - last[1]) > gap) pen = false; pen ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); pen = true; last = q; }); g.stroke();
      const o = toXY(W, H, f.r0, f.a0); g.fillStyle = PLATE.warm; g.beginPath(); g.arc(o[0], o[1], 2.6, 0, 7); g.fill();
    }
    g.fillStyle = PLATE.fg; g.font = '11px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('серое — пространство течёт со скоростью √(2M/r); жёлтое — фронт вспышки', 10, 8);
  }
  host.style.cursor = 'crosshair'; host.style.touchAction = 'manipulation';
  host.addEventListener('click', e => { const q = host.getBoundingClientRect(), s = Math.min(q.width, q.height) / 2 / view, x = (e.clientX - q.left - q.width / 2) / s, y = -(e.clientY - q.top - q.height / 2) / s; flash(Math.hypot(x, y), Math.atan2(y, x)); });
  flash(5.5, .7); flash(2.6, 2.6); flash(1.3, 4.4); for (let i = 0; i < 6; i++) tick(.05);
  addView(host, tick); new ResizeObserver(() => tick(0)).observe(host);
}

/* ---------- одно падение в четырёх координатах ---------- */
function coordPath() {
  const s = BH.spacetime(0, 0), r0 = 22, p = BH.makeParticle(s, { E: 1, L: 0, r: r0, v: BH.rstar(s, r0), dir: -1 }), P = { tau: [], r: [], v: [], t: [], T: [], PG: [] };
  const pg0 = Hawk.tPG(p.v, p.r);
  for (let i = 0; i < 40000; i++) {
    if (i % 3 === 0) { P.tau.push(p.tau); P.r.push(p.r); P.v.push(p.v); P.t.push(BH.tBL(s, p)); P.T.push(BH.tEF(p)); P.PG.push(Hawk.tPG(p.v, p.r) - pg0); }
    BH.advance(s, p, .006); if (p.fate === 'end') break;
  }
  P.tauH = p.tauH; P.vH = p.vH; P.n = P.r.length; P.end = p.tau; P.r0 = r0;
  return P;
}
function initCoords() {
  const c = mkCanvas('cCoords'), host = $('cCoords'), P = coordPath(), el = $('obTau');
  const kShift = P.vH - 4 * Math.log(1.6);               // сдвиг t — изометрия: вход под горизонт около V ≈ 1.6
  const krus = i => { const v = P.v[i] - kShift, r = P.r[i], V = Math.exp(v / 4), U = -(r / 2 - 1) * Math.exp(r / 2) * Math.exp(-v / 4); return [(V - U) / 2, (V + U) / 2]; };
  const panels = [
    { n: 'Шварцшильд (t, r)', x: [0, 14], y: [0, 95], X: i => P.r[i], Y: i => P.t[i], hor: 2, cone: (r) => { const f = 1 - 2 / r; return f > 0 ? [[f, 1], [-f, 1]] : [[-1, 1 / -f], [-1, -1 / -f]]; }, xl: 'r/M', yl: 't/M' },
    { n: 'Эддингтон–Финкельштейн (T = v − r, r)', x: [0, 14], y: [0, 95], X: i => P.r[i], Y: i => P.T[i], hor: 2, cone: (r) => { const f = 1 - 2 / r; return [[f / (2 - f), 1], [-1, 1]]; }, xl: 'r/M', yl: 'T/M' },
    { n: 'Пенлеве–Гулльстранд (T = τ, r)', x: [0, 14], y: [0, 95], X: i => P.r[i], Y: i => P.PG[i], hor: 2, cone: (r) => { const v = Math.sqrt(2 / r); return [[1 - v, 1], [-1 - v, 1]]; }, xl: 'r/M', yl: 'T/M' },
    { n: 'Крускал (X, T)', x: [-1.5, 7], y: [-1.2, 4.6], X: i => krus(i)[0], Y: i => krus(i)[1], kr: true, cone: () => [[1, 1], [-1, 1]], xl: 'X', yl: 'T' },
  ];
  function draw() {
    c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const cols = W < 560 ? 1 : 2, rows = 4 / cols, pw = W / cols, ph = H / rows, tau = +el.value * P.end;
    let idx = 0, lo = 0, hi = P.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; P.tau[m] <= tau ? lo = m : hi = m; } idx = lo;
    panels.forEach((p, k) => {
      const ox = (k % cols) * pw, oy = Math.floor(k / cols) * ph, l = ox + 30, r = ox + pw - 10, t = oy + 24, b = oy + ph - 20;
      const X = v => l + (v - p.x[0]) / (p.x[1] - p.x[0]) * (r - l), Y = v => b - (v - p.y[0]) / (p.y[1] - p.y[0]) * (b - t);
      g.save(); g.beginPath(); g.rect(l, t, r - l, b - t); g.clip();
      if (p.kr) {
        g.strokeStyle = 'rgba(160,170,210,.22)'; g.lineWidth = 1;
        for (const rr of [2.5, 3, 4, 6]) { const c0 = (rr / 2 - 1) * Math.exp(rr / 2); g.beginPath(); for (let i = 0; i <= 80; i++) { const T0 = -4.6 + 9.2 * i / 80, x0 = Math.sqrt(c0 + T0 * T0), q = [X(x0), Y(T0)]; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); }
        g.strokeStyle = PLATE.white; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(4.6), Y(4.6)); g.stroke();
        g.strokeStyle = PLATE.warm; g.lineWidth = 2.4; g.setLineDash([6, 4]); g.beginPath(); for (let i = 0; i <= 80; i++) { const x0 = -1.5 + 8.5 * i / 80, T0 = Math.sqrt(1 + x0 * x0), q = [X(x0), Y(T0)]; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); g.setLineDash([]);
      } else {
        g.fillStyle = 'rgba(255,138,76,.07)'; g.fillRect(X(0), t, X(2) - X(0), b - t);
        g.strokeStyle = PLATE.white; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(2), t); g.lineTo(X(2), b); g.stroke();
        g.strokeStyle = PLATE.warm; g.lineWidth = 2.4; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(X(0), t); g.lineTo(X(0), b); g.stroke(); g.setLineDash([]);
      }
      // мировая линия
      g.strokeStyle = PLATE.gold; g.lineWidth = 2; g.beginPath(); let pen = false;
      for (let i = 0; i < P.n; i += 2) { const a = p.X(i), bb = p.Y(i); if (!isFinite(a) || !isFinite(bb) || Math.abs(bb) > 4000) { pen = false; continue; } const q = [X(a), Y(bb)]; pen ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); pen = true; }
      g.stroke();
      // конус и событие
      const xE = p.X(idx), yE = p.Y(idx), rE = P.r[idx];
      if (isFinite(yE) && yE >= p.y[0] - 1e-6 && yE <= p.y[1]) {
        const ex = X(xE), ey = Y(yE), sx = (r - l) / (p.x[1] - p.x[0]), sy = (b - t) / (p.y[1] - p.y[0]);
        const rays = p.cone(rE).map(d => { let dx = d[0] * sx, dy = -d[1] * sy; const L = Math.hypot(dx, dy) || 1; return [ex + dx / L * 34, ey + dy / L * 34]; });
        g.fillStyle = 'rgba(94,168,255,.28)'; g.beginPath(); g.moveTo(ex, ey); g.lineTo(rays[0][0], rays[0][1]); g.lineTo(rays[1][0], rays[1][1]); g.closePath(); g.fill();
        g.strokeStyle = PLATE.cool; g.lineWidth = 1.5; g.beginPath(); g.moveTo(rays[0][0], rays[0][1]); g.lineTo(ex, ey); g.lineTo(rays[1][0], rays[1][1]); g.stroke();
        g.fillStyle = '#07080d'; g.beginPath(); g.arc(ex, ey, 6.5, 0, 7); g.fill(); g.fillStyle = PLATE.gold; g.beginPath(); g.arc(ex, ey, 4.2, 0, 7); g.fill();
      } else {
        g.fillStyle = PLATE.warm; g.font = '12px IBM Plex Sans, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('событие за краем карты', r - 6, t + 6);
      }
      g.restore();
      g.strokeStyle = PLATE.rule; g.lineWidth = 1; g.strokeRect(l + .5, t + .5, r - l - 1, b - t - 1);
      g.fillStyle = PLATE.fg; g.font = '12px IBM Plex Sans, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(p.n, l, oy + 17);
      g.fillStyle = PLATE.mut; g.font = '10.5px IBM Plex Mono, monospace'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(p.xl, r, b + 5); g.textAlign = 'left'; g.fillText(p.yl, ox + 4, t);
    });
    const r = P.r[idx], M = S.M();
    $('obTauv').textContent = tau.toFixed(2) + ' M';
    $('obCT').innerHTML = tileHTML([['r', r.toFixed(3) + ' M'], ['τ падающего', fmtTime(tau * M * CC.tg)], ['t удалённого', r > 2 ? fmtTime(P.t[idx] * M * CC.tg) : 'нет такого времени'], ['T Пенлеве − τ', Math.abs(P.PG[idx] - P.tau[idx]).toExponential(1) + ' M']]);
  }
  el.addEventListener('input', draw); new ResizeObserver(draw).observe(host); onMass(draw); draw();
}

/* ---------- что видит каждый; температура и часы ---------- */
function initLocal() {
  const P = coordPath(), s = BH.spacetime(0, 0), far = 1000, rf = BH.rstar(s, far), seen = [], freq = [], ana = [];
  const t0 = P.v[0] - rf;
  for (let i = 1; i < P.n; i += 4) { seen.push([P.tau[i], P.v[i] - rf - t0]); const j = Math.min(P.n - 1, i + 4), dv = (P.v[j] - P.v[i]) / (P.tau[j] - P.tau[i] || 1); if (j > i) { freq.push([P.tau[i], dv]); ana.push([P.tau[i], 1 / (1 + Math.sqrt(2 / P.r[i]))]); } }
  new Plot('pObFreq', { height: 220, x: [0, P.end], y: [0, 1.02], xname: 'τ/M', xlabel: 'собственное время падающего τ/M', ylabel: 'ν/ν∞', series: [{ name: 'Численно: dv/dτ', slot: 1, pts: freq }, { name: '1/(1 + √(2M/r))', slot: 2, pts: ana, dash: true }], vlines: [{ x: P.tauH, label: 'горизонт', dash: true }], aria: 'Частота приходящего извне света' });
  const pS = new Plot('pObSeen', { height: 220, x: [0, P.end], xname: 'τ/M', xlabel: 'собственное время падающего τ/M', ylabel: 't извне, M', series: [{ name: 'Сколько истории снаружи уже видно', slot: 3, pts: seen }], vlines: [{ x: P.tauH, label: 'горизонт', dash: true }], aria: 'История внешнего мира' });
  const up = () => { const M = S.M(), last = seen[seen.length - 1][1]; $('obSeenN').textContent = `За всё падение видно ${fmtTime(last * M * CC.tg)} истории внешнего наблюдателя, считая от старта на r = 22M, а самому падать ${fmtTime(P.end * M * CC.tg)}. Вся дальнейшая история Вселенной останется невиданной.`; };
  onMass(up); up();
  const cl = [[], [], []], tk = [[], []];
  for (let r = 2.002; r < 40; r *= 1.02) { cl[0].push([r, Math.sqrt(1 - 2 / r)]); if (r > 3.001) cl[1].push([r, Math.sqrt(1 - 3 / r)]); cl[2].push([r, 1 - 2 / r]); tk[0].push([r, Hawk.tolman(r) / Hawk.tH]); tk[1].push([r, Hawk.unruh(r) / Hawk.tH]); }
  new Plot('pObClock', { height: 220, xlog: true, y: [0, 1.04], xname: 'r/M', xlabel: 'r/M', ylabel: 'dτ/dt', series: [{ name: 'Неподвижный', slot: 2, pts: cl[0] }, { name: 'На круговой орбите', slot: 3, pts: cl[1] }, { name: 'Падающий с покоя на ∞', slot: 1, pts: cl[2] }], vlines: [{ x: 3, label: '3M', dash: true }, { x: 6, label: 'ISCO', dash: true }], aria: 'Темп часов' });
  new Plot('pObT', { height: 220, xlog: true, ylog: true, x: [2.002, 40], xname: 'r/M', xlabel: 'r/M', ylabel: 'T / T_H', series: [{ name: 'Толман: T_H/√f', slot: 1, pts: tk[0] }, { name: 'Унру: a/2π', slot: 2, pts: tk[1], dash: true }], hlines: [{ y: 1, label: 'T_H на бесконечности', dash: true, left: true }], aria: 'Температура для неподвижного наблюдателя' });
}
function initFrames() { initObserver(); initRiver(); initCoords(); initLocal(); }
