/* Голография: чистые расчёты без DOM. Планковские единицы G = ħ = c = k = 1, если не сказано иное.
   В блоке AdS: радиус AdS = 1, граница — окружность длины 2π, ε = 1/r_∞. */
const Holo = (() => {
  const C = BH.C, PI = Math.PI;
  /* ---------- законы площади ---------- */
  const sBH = Msol => { const m = Msol * C.Msun; return 4 * PI * C.G * m * m / (C.hbar * C.c); };
  const bekenstein = (m, R) => 2 * PI * m * C.c * R / C.hbar;
  const areaBound = R => PI * R * R / (C.lP * C.lP);
  const volumeBits = n => 4 / 3 * PI * n * n * n;          // n = R/l_P, один бит на l_P³
  const radCoeff = (2 / 3) * Math.pow(8 * PI * PI * PI / 45, .25);
  function radiationSI(R) {                                // излучение при пороге коллапса, в единицах k
    const a = 4 * C.sigma / C.c, E = R * C.c ** 4 / (2 * C.G), T = Math.pow(E / (a * 4 / 3 * PI * R ** 3), .25);
    return 4 / 3 * E / (T * C.kB);
  }
  const nMax = n => n * n / 2;                             // битов с λ ~ R до коллапса

  /* ---------- геодезические RT ---------- */
  const vacLen = (l, eps) => 2 * Math.log(2 / eps * Math.sin(l / 2));
  const btzLen = (l, rp, eps) => 2 * Math.log(2 / (eps * rp) * Math.sinh(rp * l / 2));
  /* Половина кривой: точки (ρ, φ) от вершины до обрезания, φ отсчитан от центра дуги. Длина считается по метрике. */
  function vacPath(l, eps, N = 500) {
    const ll = l > PI ? 2 * PI - l : l, t0 = Math.cos(ll / 2), rho0 = Math.atanh(Math.min(t0, 1 - 1e-15)), rc = Math.asinh(1 / eps), pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N, rho = rho0 + (rc - rho0) * t * t, ph = Math.acos(Math.min(1, t0 / Math.max(Math.tanh(rho), 1e-12))); pts.push([rho, ph]); }
    return { pts, rho0, flip: l > PI, g: r => Math.sinh(r) ** 2 };
  }
  function btzPath(l, rp, eps, N = 500) {
    const X = rp * l / 2, cX = Math.cosh(X), rho0 = Math.atanh(1 / cX), rc = Math.acosh(Math.max(1 / (eps * rp), 1 + 1e-9)), pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N, rho = rho0 + (rc - rho0) * t * t, ph = Math.acosh(Math.max(1, Math.tanh(rho) * cX)) / rp; pts.push([rho, ph]); }
    return { pts, rho0, flip: false, g: r => (rp * Math.cosh(r)) ** 2 };
  }
  function pathLength(path) {
    let L = 0; const p = path.pts;
    for (let i = 1; i < p.length; i++) { const dr = p[i][0] - p[i - 1][0], df = p[i][1] - p[i - 1][1], rm = .5 * (p[i][0] + p[i - 1][0]); L += Math.sqrt(dr * dr + path.g(rm) * df * df); }
    return 2 * L;
  }
  /* S/c = L/6, потому что c = 3/(2G) и S = L/(4G) */
  function rtBTZ(l, rp, eps) {
    const direct = btzLen(l, rp, eps), around = btzLen(2 * PI - l, rp, eps) + 2 * PI * rp;
    return { direct: direct / 6, around: around / 6, S: Math.min(direct, around) / 6, branch: direct <= around ? 1 : 2 };
  }
  const sBTZ = rp => 2 * PI * rp / 6;                      // S/c всей границы: площадь горизонта / 4G
  const cardy = rp => PI / 3 * (rp / (2 * PI)) * 2 * PI;   // (πc/3)·T·L, T = r₊/2π, L = 2π
  /* R(ρ) на картинке: конформно, поэтому геодезические подходят к границе под прямым углом */
  const diskVac = rho => Math.tanh(rho / 2);
  const gd = rho => 2 * Math.atan(Math.tanh(rho / 2));
  const diskBTZ = (rho, rp) => Math.exp((gd(rho) - PI / 2) / rp);

  /* ---------- мозаика {5,4} и тензорная сеть ---------- */
  function reflectFn(a, b) {
    const det = 2 * (a[0] * b[1] - a[1] * b[0]);
    if (Math.abs(det) < 1e-10) {                           // диаметр: зеркало-прямая
      const n = Math.hypot(a[0] - b[0], a[1] - b[1]), ux = (a[0] - b[0]) / n, uy = (a[1] - b[1]) / n;
      return z => { const d = z[0] * ux + z[1] * uy; return [2 * d * ux - z[0], 2 * d * uy - z[1]]; };
    }
    const A = a[0] * a[0] + a[1] * a[1] + 1, B = b[0] * b[0] + b[1] * b[1] + 1;
    const cx = (A * b[1] - B * a[1]) / det, cy = (a[0] * B - b[0] * A) / det, r2 = cx * cx + cy * cy - 1;
    return z => { const dx = z[0] - cx, dy = z[1] - cy, d2 = dx * dx + dy * dy; return [cx + r2 * dx / d2, cy + r2 * dy / d2]; };
  }
  function geoArc(a, b, n = 10) {                          // точки геодезической между a и b внутри диска
    const det = 2 * (a[0] * b[1] - a[1] * b[0]);
    if (Math.abs(det) < 1e-10) return [a, b];
    const A = a[0] * a[0] + a[1] * a[1] + 1, B = b[0] * b[0] + b[1] * b[1] + 1;
    const cx = (A * b[1] - B * a[1]) / det, cy = (a[0] * B - b[0] * A) / det, r = Math.sqrt(cx * cx + cy * cy - 1);
    const t0 = Math.atan2(a[1] - cy, a[0] - cx); let t1 = Math.atan2(b[1] - cy, b[0] - cx), d = t1 - t0;
    while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
    const out = []; for (let i = 0; i <= n; i++) { const t = t0 + d * i / n; out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
    return out;
  }
  function buildNet(depth, p = 5, q = 4) {
    const Rc = Math.acosh(1 / (Math.tan(PI / p) * Math.tan(PI / q))), r = Math.tanh(Rc / 2);
    const v0 = []; for (let k = 0; k < p; k++) { const t = 2 * PI * k / p + PI / 2; v0.push([r * Math.cos(t), r * Math.sin(t)]); }
    const key = z => Math.round(z[0] * 2e5) + ',' + Math.round(z[1] * 2e5);
    const tiles = [{ c: [0, 0], v: v0, d: 0 }], map = new Map([[key([0, 0]), 0]]);
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i]; if (t.d >= depth) continue;
      for (let k = 0; k < p; k++) {
        const a = t.v[k], b = t.v[(k + 1) % p], f = reflectFn(a, b), c = f(t.c), kk = key(c);
        if (!map.has(kk)) { map.set(kk, tiles.length); tiles.push({ c, v: t.v.map(f).reverse(), d: t.d + 1 }); }
      }
    }
    const links = [], seen = new Set(), legs = [];
    tiles.forEach((t, i) => {
      for (let k = 0; k < p; k++) {
        const a = t.v[k], b = t.v[(k + 1) % p], c = reflectFn(a, b)(t.c), j = map.get(key(c));
        if (j === undefined) { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; legs.push({ tile: i, ang: Math.atan2(my, mx), mid: [mx, my] }); }
        else if (i < j) { const lk = i + '_' + j; if (!seen.has(lk)) { seen.add(lk); links.push({ a: i, b: j, e0: a, e1: b }); } }
      }
    });
    legs.sort((x, y) => x.ang - y.ang);
    return { tiles, links, legs, depth };
  }
  /* Минимальный разрез: максимальный поток с единичными пропускными способностями */
  function minCut(net, inA) {
    const n = net.tiles.length, S = n, T = n + 1, head = Array.from({ length: n + 2 }, () => []), to = [], cap = [];
    const add = (u, v, c, rc) => { head[u].push(to.length); to.push(v); cap.push(c); head[v].push(to.length); to.push(u); cap.push(rc); };
    for (const l of net.links) add(l.a, l.b, 1, 1);
    net.legs.forEach((leg, i) => { inA[i] ? add(S, leg.tile, 1, 0) : add(leg.tile, T, 1, 0); });
    let flow = 0;
    const prev = new Int32Array(n + 2);
    for (;;) {
      prev.fill(-1); prev[S] = -2; const q = [S];
      for (let h = 0; h < q.length && prev[T] === -1; h++) { const u = q[h]; for (const e of head[u]) if (cap[e] > 0 && prev[to[e]] === -1) { prev[to[e]] = e; q.push(to[e]); } }
      if (prev[T] === -1) break;
      for (let v = T; v !== S;) { const e = prev[v]; cap[e]--; cap[e ^ 1]++; v = to[e ^ 1]; }
      flow++;
    }
    const reach = new Uint8Array(n + 2); reach[S] = 1; const st = [S];
    while (st.length) { const u = st.pop(); for (const e of head[u]) if (cap[e] > 0 && !reach[to[e]]) { reach[to[e]] = 1; st.push(to[e]); } }
    const cutLinks = net.links.filter(l => reach[l.a] !== reach[l.b]);
    const cutLegs = []; net.legs.forEach((leg, i) => { if (inA[i] ? !reach[leg.tile] : reach[leg.tile]) cutLegs.push(i); });
    return { value: flow, reach, cutLinks, cutLegs };
  }
  const arcMask = (N, start, len) => { const m = new Array(N).fill(false); for (let i = 0; i < len; i++) m[(start + i) % N] = true; return m; };
  function netCurve(net, start = 0) {
    const N = net.legs.length, pts = [];
    for (let n = 1; n < N; n++) pts.push([n, minCut(net, arcMask(N, start, n)).value]);
    return pts;
  }
  function netCurveAvg(net, starts = 10) {               // сеть неоднородна: усредняем по началу интервала
    const N = net.legs.length, pts = [], st = []; for (let i = 0; i < starts; i++) st.push(Math.floor(i * N / starts));
    for (let n = 1; n < N; n++) { let t = 0; for (const a of st) t += minCut(net, arcMask(N, a, n)).value; pts.push([n, t / starts]); }
    return pts;
  }
  function fitLog(pts, N) {                                // S = a·ln[(N/π) sin(πn/N)] + b
    let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0, m = 0;
    for (const [n, y] of pts) { const x = Math.log(N / PI * Math.sin(PI * n / N)); sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y; m++; }
    const a = (m * sxy - sx * sy) / (m * sxx - sx * sx), b = (sy - a * sx) / m;
    const r2 = (m * sxy - sx * sy) ** 2 / ((m * sxx - sx * sx) * (m * syy - sy * sy));
    return { a, b, r2, f: n => a * Math.log(N / PI * Math.sin(PI * n / N)) + b };
  }

  /* ---------- кривая Пейджа ---------- */
  const sBHt = x => Math.pow(Math.max(1 - x, 0), 2 / 3);   // S/S₀ при t/t_ev = x
  const sRadT = x => 4 / 3 * (1 - sBHt(x));                // энтропия излучения абсолютно чёрного тела
  const pageT = x => Math.min(sBHt(x), sRadT(x));
  const tPage = 1 - Math.pow(4 / 7, 1.5);
  function evapODE(M0) {                                   // dM/dt = −1/(15360π M²), считаем до M → 0
    let M = M0, t = 0; const k = 1 / (15360 * PI);
    for (let i = 0; i < 400000 && M > M0 * 1e-3; i++) {
      const h = 2e-3 * M / (k / (M * M)), f = m => -k / (m * m);
      const k1 = f(M), k2 = f(M + .5 * h * k1), k3 = f(M + .5 * h * k2), k4 = f(M + h * k3);
      M += h / 6 * (k1 + 2 * k2 + 2 * k3 + k4); t += h;
    }
    return { t: t + 5120 * PI * M * M * M, M };            // хвост аналитически
  }
  return { sBH, bekenstein, areaBound, volumeBits, radCoeff, radiationSI, nMax, vacLen, btzLen, vacPath, btzPath, pathLength, rtBTZ, sBTZ, cardy, diskVac, diskBTZ, reflectFn, geoArc, buildNet, minCut, arcMask, netCurve, netCurveAvg, fitLog, sBHt, sRadT, pageT, tPage, evapODE };
})();
if (typeof module !== 'undefined') module.exports = Holo;
