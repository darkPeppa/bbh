/* Линзирование: таблица лучей при a = Q = 0 и фоновая трассировка Керра–Ньюмана в воркере. */
const Sky = { d: null, get() { return this.d || (this.d = BH.makeSky()); } };
const DISK_T = 5400, DISK_GAIN = .55;
const diskCache = new Map();
function diskFor(a, Q) { const k = a + '|' + Q; if (!diskCache.has(k)) { if (diskCache.size > 6) diskCache.clear(); diskCache.set(k, BH.diskTable(BH.spacetime(a, Q))); } return diskCache.get(k); }
const lutCache = { k: '', v: null };
function getLUT(ro, psiMax) {
  const k = ro + '|' + psiMax.toFixed(4);
  if (lutCache.k !== k) { lutCache.k = k; lutCache.v = BH.lensLUT(ro, psiMax, 1800); }
  return lutCache.v;
}
function workerSource() {
  const phys = $('physics-src').textContent;
  return phys + `
;let sky=null,job=0;
self.onmessage=e=>{const m=e.data;if(!sky)sky=BH.makeSky();run(m);};
function run(m){
  const s=BH.spacetime(m.a,m.Q),cam=BH.cameraKN(s,m.ro,m.incl),sc=BH.makeScene(m);
  const table=BH.diskTable(s),disk=m.disk?{rIn:table.rms,rOut:m.rOut,table,Tpeak:m.Tpeak,gain:m.gain}:null;
  const W=m.W,H=m.H,F=m.F,buf=new Uint8ClampedArray(W*H*4),out=[0,0,0];
  const ca=Math.cos(m.az),sa=Math.sin(m.az);
  for(const step of [6,3,1]){
    let last=Date.now();
    for(let y=0;y<H;y+=step){for(let x=0;x<W;x+=step){
      if(step!==6&&step!==3&&x%3===0&&y%3===0)continue;
      if(step===3&&x%6===0&&y%6===0)continue;
      const sx=(x+.5-W/2)/F,sy=(H/2-y-.5)/F,n=Math.hypot(1,sx,sy);
      const r=BH.traceKN(s,cam,-1/n,-sy/n,sx/n,disk,.07);
      if(r.fate===0){out[0]=out[1]=out[2]=0;}
      else if(r.fate===1){const st=Math.sin(r.th),ct=Math.cos(r.th),cp=Math.cos(r.phi),sp=Math.sin(r.phi);
        const X=st*cp,Y=st*sp;BH.sceneSky(sky,sc,X*ca-Y*sa,X*sa+Y*ca,ct,out);}
      else{const g=BH.gDisk(s,cam,r.r,r.xi);BH.diskColor(disk,r.r,g,m.rings,out);}
      const R=BH.toSRGB(out[0]),G=BH.toSRGB(out[1]),B=BH.toSRGB(out[2]);
      for(let dy=0;dy<step&&y+dy<H;dy++)for(let dx=0;dx<step&&x+dx<W;dx++){const i=((y+dy)*W+x+dx)*4;buf[i]=R;buf[i+1]=G;buf[i+2]=B;buf[i+3]=255;}
    }
    if(Date.now()-last>350){self.postMessage({buf:buf.slice(0),step,done:false,y});last=Date.now();}
    }
    self.postMessage({buf:buf.slice(0),step,done:step===1,y:H});
  }
}`;
}
let workerURL = null;
function newWorker() {
  try { if (!workerURL) workerURL = URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' })); return new Worker(workerURL); }
  catch (e) { return null; }
}

class LensView {
  constructor(host, o = {}) {
    this.host = typeof host === 'string' ? $(host) : host;
    this.p = Object.assign({ ro: 40, fov: 42, incl: 82, az: 0, rOut: 18, disk: true, rings: false, grid: false, shadow: false, src: false, beta: 0 }, o);
    this.c = mkCanvas(this.host); this.buf = document.createElement('canvas'); this.vis = false; this.dirty = true; this.onRay = o.onRay; this.onStatus = o.onStatus;
    new IntersectionObserver(es => { this.vis = es[0].isIntersecting; if (this.vis && this.dirty) this.render(false); }, { threshold: .01 }).observe(this.host);
    new ResizeObserver(() => { if (this.c.fit()) this.request(); }).observe(this.host);
    let drag = null;
    this.host.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, this.p.az, this.p.incl]; this.host.setPointerCapture(e.pointerId); this.host.style.cursor = 'grabbing'; });
    this.host.addEventListener('pointermove', e => {
      if (drag) {
        this.p.az = drag[2] - (e.clientX - drag[0]) * .25; this.p.incl = Math.max(2, Math.min(178, drag[3] - (e.clientY - drag[1]) * .25));
        if (o.onCam) o.onCam(this.p); this.render(true); this.request();
      } else this.probe(e);
    });
    const end = () => { drag = null; this.host.style.cursor = ''; };
    this.host.addEventListener('pointerup', end); this.host.addEventListener('pointercancel', end);
    onSpace(() => this.request());
  }
  request() { this.dirty = true; clearTimeout(this.tm); this.tm = setTimeout(() => { if (this.vis) this.render(false); }, 90); }
  size(q, cap = 980) {
    const cssW = this.c.W || this.host.clientWidth, cssH = this.c.H || this.host.clientHeight;
    const W = Math.max(60, Math.round(Math.min(cssW * Math.min(devicePixelRatio || 1, 1.5), cap) / q)), H = Math.max(40, Math.round(W * cssH / cssW));
    return { W, H };
  }
  render(quick) {
    this.c.fit(); if (!this.c.W) return;
    if (this.worker) { this.worker.terminate(); this.worker = null; }
    this.dirty = false;
    (S.a === 0 && S.Q === 0) ? this.renderLUT(quick) : this.renderKN(quick);
  }
  blit(img) {
    if (this.buf.width !== img.width || this.buf.height !== img.height) { this.buf.width = img.width; this.buf.height = img.height; }
    this.buf.getContext('2d').putImageData(img, 0, 0);
    this.paint();
  }
  paint() {
    const g = this.c.g; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(this.buf, 0, 0, this.c.W, this.c.H);
    if (this.p.shadow) this.drawShadow(g);
  }
  focal(W) { return (W / 2) / Math.tan(this.p.fov / 2 * Math.PI / 180); }
  drawShadow(g) {
    const s = S.st(), pts = BH.shadowCurve(s, this.p.incl * Math.PI / 180), ro = this.p.ro, f = 1 - 2 / ro + (s.a * s.a + s.Q * s.Q) / (ro * ro), F = this.focal(this.c.W);
    g.strokeStyle = 'rgba(120,235,190,.95)'; g.lineWidth = 1.4; g.beginPath();
    pts.forEach((q, i) => {
      const rho = Math.hypot(q[0], q[1]) || 1e-6, sn = Math.min(.999, rho * Math.sqrt(f) / ro), t = Math.tan(Math.asin(sn));
      const x = this.c.W / 2 + F * t * q[0] / rho, y = this.c.H / 2 - F * t * q[1] / rho; i ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.closePath(); g.stroke();
  }
  renderLUT(quick) {
    const p = this.p, { W, H } = this.size(quick ? 2.4 : 1), Fo = (W / 2) / Math.tan(p.fov / 2 * Math.PI / 180);
    const inc = p.incl * Math.PI / 180, az = p.az * Math.PI / 180;
    const sc = BH.makeScene({ incl: inc, az, src: p.src, beta: p.beta * Math.PI / 180, grid: p.grid });
    const corner = Math.hypot(W / 2, H / 2) / Fo, psiMax = Math.min(Math.atan(corner) * 1.01, 3.0);
    const lut = this.lut = getLUT(p.ro, psiMax), sky = Sky.get(), tb = diskFor(0, 0);
    const disk = p.disk ? { table: tb, Tpeak: DISK_T, gain: DISK_GAIN, rOut: p.rOut } : null;
    const c = sc.c, R = sc.right, Up = sc.up, n = [0, 0, 1], rIn = tb.rms, rOut = p.rOut, uo = 1 / p.ro, so = Math.sqrt(1 - 2 * uo);
    const img = new ImageData(W, H), d = img.data, o = [0, 0, 0], NR = lut.NR, NP = lut.NP, dphi = lut.dphi, U = lut.U, end = lut.end, fate = lut.fate, bs = lut.bs;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const sx = (x + .5 - W / 2) / Fo, sy = (H / 2 - y - .5) / Fo, rho = Math.hypot(sx, sy) || 1e-9, psi = Math.atan(rho);
      let idx = Math.floor(psi / psiMax * NR); if (idx >= NR) idx = NR - 1;
      const cx = sx / rho, cy = sy / rho, e2x = cx * R[0] + cy * Up[0], e2y = cx * R[1] + cy * Up[1], e2z = cx * R[2] + cy * Up[2], A = c[2], B = e2z;
      let hit = 0;
      if (disk) {
        let ph = Math.atan2(-A, B); if (ph <= 0) ph += Math.PI;
        const lim = end[idx], base = idx * NP;
        for (; ph < lim; ph += Math.PI) {
          const fi = ph / dphi, i0 = Math.floor(fi); if (i0 >= NP - 1) break;
          const f = fi - i0, u = U[base + i0] * (1 - f) + U[base + i0 + 1] * f; if (u <= 0) continue;
          const r = 1 / u;
          if (r >= rIn && r <= rOut) {
            const lz = -bs[idx] * (c[0] * e2y - c[1] * e2x), Om = Math.pow(r, -1.5), g = 1 / (so * (1 - Om * lz) / Math.sqrt(1 - 3 / r));
            BH.diskColor(disk, r, g, p.rings, o); hit = 1; break;
          }
        }
      }
      if (!hit) {
        if (fate[idx] === 0) { o[0] = o[1] = o[2] = 0; }
        else { const cp = Math.cos(end[idx]), sp = Math.sin(end[idx]); BH.sceneSky(sky, sc, cp * c[0] + sp * e2x, cp * c[1] + sp * e2y, cp * c[2] + sp * e2z, o); }
      }
      const i = (y * W + x) * 4; d[i] = BH.toSRGB(o[0]); d[i + 1] = BH.toSRGB(o[1]); d[i + 2] = BH.toSRGB(o[2]); d[i + 3] = 255;
    }
    this.blit(img);
    if (this.onStatus) this.onStatus('Таблица лучей, ' + W + '×' + H + ', a = Q = 0.');
    this.meta = { W, H, Fo, sc, psiMax };
    if (quick) { clearTimeout(this.tmq); this.tmq = setTimeout(() => this.render(false), 140); }
  }
  renderKN(quick) {
    const p = this.p, { W, H } = this.size(quick ? 2.6 : 1, 620), F = (W / 2) / Math.tan(p.fov / 2 * Math.PI / 180);
    const w = newWorker();
    if (!w) { if (this.onStatus) this.onStatus('Фоновые потоки недоступны в этом окружении, трассировка Керра выключена.'); return; }
    this.worker = w; const t0 = performance.now();
    w.onerror = () => { if (this.onStatus) this.onStatus('Браузер не дал запустить фоновый расчёт Керра. Попробуйте Chrome или Edge.'); };
    w.onmessage = e => {
      const m = e.data, img = new ImageData(m.buf, W, H); this.blit(img);
      if (this.onStatus) this.onStatus(m.done ? `Трассировка Керра–Ньюмана: ${W}×${H} за ${((performance.now() - t0) / 1000).toFixed(1)} с.` : 'Идёт трассировка лучей Керра–Ньюмана: сейчас шаг ' + m.step + ' пикс.');
      if (m.done) { w.terminate(); if (this.worker === w) this.worker = null; }
    };
    w.postMessage({ W, H, F, a: S.a, Q: S.Q, ro: p.ro, incl: p.incl * Math.PI / 180, az: p.az * Math.PI / 180, disk: p.disk, rOut: p.rOut, rings: p.rings, grid: p.grid, src: p.src, beta: p.beta * Math.PI / 180, Tpeak: DISK_T, gain: DISK_GAIN });
  }
  probe(e) {
    if (!this.onRay || !this.meta || !(S.a === 0 && S.Q === 0)) return;
    const r = this.host.getBoundingClientRect(), { W, H, Fo, psiMax } = this.meta, x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    const sx = (x - W / 2) / Fo, sy = (H / 2 - y) / Fo, psi = Math.atan(Math.hypot(sx, sy)), i = Math.min(this.lut.NR - 1, Math.floor(psi / psiMax * this.lut.NR));
    this.onRay(this.lut, i, psi);
  }
}

/* подробности луча */
function initRayPanel() {
  const c = mkCanvas('cRay'); let last = null;
  function draw() {
    if (!last) return; c.fit(); const g = c.g, W = c.W, H = c.H; if (!W) return;
    const { lut, i, psi } = last; g.fillStyle = '#07080d'; g.fillRect(0, 0, W, H);
    const base = i * lut.NP, n = Math.min(lut.NP, Math.ceil(lut.end[i] / lut.dphi) + 1), pts = [];
    let rmin = 1e9; for (let k = 0; k < n; k++) { const u = lut.U[base + k]; if (u <= 0) break; const r = 1 / u, ph = k * lut.dphi; rmin = Math.min(rmin, r); pts.push([r * Math.cos(ph), r * Math.sin(ph)]); }
    const view = Math.min(lut.ro * 1.05, 26), sc = Math.min(W, H) / 2 / view * .95, cx = W * .5, cy = H / 2;
    const circ = (r, col, dash) => { g.strokeStyle = col; g.lineWidth = 1; g.setLineDash(dash ? [3, 3] : []); g.beginPath(); g.arc(cx, cy, r * sc, 0, 7); g.stroke(); g.setLineDash([]); };
    g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, 2 * sc, 0, 7); g.fill(); circ(2, PLATE.white); circ(3, PLATE.gold, true); circ(6, PLATE.warm, true);
    g.strokeStyle = PLATE.cool; g.lineWidth = 1.6; g.beginPath(); pts.forEach((p, k) => { const x = cx + p[0] * sc, y = cy - p[1] * sc; k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    const b = lut.bs[i], cap = lut.fate[i] === 0, a = lut.end[i] - (Math.PI - psi);
    const rows = [['ψ', (psi * 180 / Math.PI).toFixed(2) + '°'], ['b', b.toFixed(3) + ' M'], ['b/b_c', (b / (3 * Math.sqrt(3))).toFixed(4)], ['r мин', rmin.toFixed(3) + ' M'], ['оборотов', (lut.end[i] / (2 * Math.PI)).toFixed(2)], [cap ? 'судьба' : 'α', cap ? 'в дыре' : a.toFixed(3) + ' рад']];
    $('rayRead').innerHTML = rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('');
  }
  const hint = () => { if (last) return; c.fit(); const g = c.g; if (!c.W) return; g.fillStyle = '#07080d'; g.fillRect(0, 0, c.W, c.H); g.fillStyle = PLATE.mut; g.font = '12px IBM Plex Sans, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Наведите курсор на картинку слева, при a = Q = 0', c.W / 2, c.H / 2); };
  new ResizeObserver(() => { hint(); draw(); }).observe($('cRay'));
  return (lut, i, psi) => { last = { lut, i, psi }; draw(); };
}

let lensMain, lensHero, pAlpha, pShadow;
function initLens() {
  const rayCb = initRayPanel();
  lensHero = new LensView('heroLens', { ro: 40, fov: 58, incl: 80 });
  const P = { ro: 40, fov: 58, incl: 80, rOut: 18 };
  lensMain = new LensView('cLens', { ...P, onRay: rayCb, onStatus: t => { $('lensCap').textContent = 'Тяните, чтобы облететь дыру. ' + t; }, onCam: p => { $('lInc').value = p.incl; sync(); } });
  const bind = (id, key, fmt) => { const el = $(id), upd = () => { lensMain.p[key] = +el.value; sync(); lensMain.render(true); }; el.addEventListener('input', upd); return () => { $(id + 'v').textContent = fmt(+el.value); }; };
  const fs = [bind('lRo', 'ro', v => v + ' M'), bind('lFov', 'fov', v => v + '°'), bind('lInc', 'incl', v => v + '°'), bind('lOut', 'rOut', v => v + ' M'), bind('lBeta', 'beta', v => v.toFixed(1) + '°')];
  function sync() { fs.forEach(f => f()); }
  for (const [id, k] of [['lDisk', 'disk'], ['lRings', 'rings'], ['lGrid', 'grid'], ['lShadow', 'shadow'], ['lSrc', 'src']]) $(id).addEventListener('change', e => { lensMain.p[k] = e.target.checked; lensMain.render(false); });
  $('lRing').addEventListener('click', () => {
    Object.assign(lensMain.p, { disk: false, src: true, beta: 0, ro: 60, fov: 40, grid: false }); $('lDisk').checked = false; $('lSrc').checked = true; $('lBeta').value = 0; $('lRo').value = 60; $('lFov').value = 40; sync(); lensMain.render(false);
  });
  $('lFace').addEventListener('click', () => { Object.assign(lensMain.p, { incl: 8, disk: true }); $('lDisk').checked = true; $('lInc').value = 8; sync(); lensMain.render(false); });
  sync();
  // α(b)
  const bc = 3 * Math.sqrt(3), exact = [], weak = [], strong = [];
  for (let k = 0; k < 170; k++) { const b = bc * (1 + 1e-4 * Math.pow(10, k / 34)); exact.push([b, BH.deflectionExact(b)]); weak.push([b, BH.deflectionWeak(b)]); if (b < 12) strong.push([b, BH.deflectionStrong(b)]); }
  pAlpha = new Plot('pAlpha', { height: 280, xlog: true, ylog: true, x: [5, 300], y: [.01, 12], xlabel: 'b/M', xname: 'b/M', ylabel: 'α, рад', series: [{ name: 'Точное (Дарвин)', slot: 1, pts: exact }, { name: 'Слабое поле', slot: 2, pts: weak, dash: true }, { name: 'Сильное поле', slot: 3, pts: strong, dash: true }], vlines: [{ x: bc, label: 'b_c = 3√3 M', dash: true, row: 1 }], aria: 'Угол отклонения от прицельного параметра' });
  // контур тени
  pShadow = new Plot('pShadow', { height: 280, equal: true, x: [-9, 9], y: [-7, 7], xname: 'α/M', yname: 'β/M', param: true, xlabel: 'α/M', ylabel: 'β/M', aria: 'Контур тени' });
  const refresh = () => {
    const s = S.st(), a90 = BH.shadowCurve(s, Math.PI / 2), base = BH.shadowCurve(BH.spacetime(0, 0), Math.PI / 2);
    pShadow.set({ series: [{ name: 'Шварцшильд', slot: 3, pts: base, dash: true }, { name: `a = ${S.a.toFixed(2)}, Q = ${S.Q.toFixed(2)}, θ = 90°`, slot: 1, pts: a90.concat([a90[0]]) }] });
  };
  onSpace(refresh); refresh();
}
