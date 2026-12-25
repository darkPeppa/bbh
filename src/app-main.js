/* Сборка страницы. */
/* Проверки и спектры Хокинга считаются в фоне, чтобы страница не замирала при загрузке. */
let hawkReady = false, chkWorker = null;
function onComputed(res, tables) {
  showChecks(res);
  if (!hawkReady) { hawkReady = true; if (tables) Hawk.inject(tables); initHawk(); }
}
function runChecks() {
  const sync = () => setTimeout(() => { const r = BHChecks.run(); onComputed(r, null); }, 30);
  let w = null;
  try { w = new Worker(URL.createObjectURL(new Blob([$('physics-src').textContent + ';self.onmessage=()=>{const res=BHChecks.run();self.postMessage({res,tables:[0,.5,1,2].map(s=>Hawk.spinTable(s))});};'], { type: 'text/javascript' }))); }
  catch (e) { sync(); return; }
  chkWorker = w;
  w.onmessage = e => { w.terminate(); onComputed(e.data.res, e.data.tables); };
  w.onerror = () => { w.terminate(); sync(); };
  w.postMessage(1);
}
function showChecks(res) {
  const tb = $('chkTable').tBodies[0]; tb.textContent = '';
  let group = '', okN = 0;
  for (const r of res) {
    if (r.group !== group) { group = r.group; const tr = document.createElement('tr'); tr.className = 'grp'; const td = document.createElement('td'); td.colSpan = 6; td.textContent = group; tr.appendChild(td); tb.appendChild(tr); }
    const tr = document.createElement('tr'), td = (t, cl) => { const e = document.createElement('td'); e.textContent = t; if (cl) e.className = cl; tr.appendChild(e); return e; };
    td(r.name + (r.note ? ' · ' + r.note : ''));
    const u = r.unit ? ' ' + r.unit : '';
    td(fmtNum(r.value, 6) + u, 'num');
    td(r.expect === null ? '> 0' : fmtNum(r.expect, 6) + u, 'num');
    td(r.expect === null ? '–' : (r.expect === 0 ? fmtNum(r.dev, 2) : fmtNum(r.dev * 100, 2) + ' %'), 'num');
    td(r.expect === null ? '–' : (r.expect === 0 ? fmtNum(r.tol, 1) : fmtNum(r.tol * 100, 2) + ' %'), 'num');
    td(r.ok ? '✓ сошлось' : '✗ расходится', r.ok ? 'st-ok' : 'st-bad');
    if (r.ok) okN++; tb.appendChild(tr);
  }
  const all = okN === res.length, pill = $('chkPill');
  pill.textContent = `${all ? '✓' : '✗'} ${okN} из ${res.length} проверок сошлось`;
  pill.className = 'pill ' + (all ? 'st-ok' : 'st-bad');
  $('heroCheck').innerHTML = `${all ? '✓' : '✗'} ${okN} из ${res.length} численных проверок сошлось с аналитикой и наблюдениями: <a href="#proverki">таблица</a>`;
}

function boot() {
  Theme.read();
  initBar(); initEstTable();
  // оценки
  pDisk = new Plot('pDisk', { height: 240, xlog: true, ylog: true, x: [1, 400], xname: 'r/M', xlabel: 'r/M', ylabel: 'T, К', aria: 'Температура диска' });
  pSpin = new Plot('pSpin', { height: 240, x: [0, .998], y: [0, 9.6], xname: 'a/M', xlabel: 'a/M', ylabel: 'r/M', aria: 'Радиусы от спина' });
  pMetric = new Plot('pMetric', { height: 240, x: [0, 12], y: [-4, 6], xname: 'r/M', xlabel: 'r/M', aria: 'Компоненты метрики' });
  pKret = new Plot('pKretsch', { height: 240, xlog: true, ylog: true, xname: 'r/M', xlabel: 'r/M', ylabel: 'K, м⁻⁴', aria: 'Кривизна Кречмана' });
  initMassPlots();
  const dEl = $('estD'), mEl = $('estMd');
  dEl.value = S.logD;
  dEl.addEventListener('input', () => { S.logD = +dEl.value; emit('mass'); });
  mEl.addEventListener('input', () => { S.mdot = 10 ** (+mEl.value); emit('mass'); });
  const mass = () => { refreshEst(); refreshMassPlots(); refreshDisk(); refreshMetricPlots(); };
  onMass(mass); mass();
  const space = () => { refreshSpin(); };
  onSpace(space); space();
  initFlamm(); initCones();
  initOrbit(); initFall(); initFire(); initLens(); initFrames(); initHolo(); initTm();
  $('kT').innerHTML = '<div><dt>Спектр</dt><dd>считается…</dd></div>';
  // тема
  const retheme = () => { Theme.read(); AllPlots.forEach(p => p.draw()); };
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);
  new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  $('chkRun').addEventListener('click', () => { $('chkPill').textContent = 'Считается…'; runChecks(); });
  setTimeout(runChecks, 60);
  requestAnimationFrame(t => { lastT = t; loop(t); });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => AllPlots.forEach(p => p.draw()));
boot();
