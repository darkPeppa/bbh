/* Собирает страницу: dist/index.html — один файл без внешних зависимостей, dist/artifact.html — с CDN для публикации. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), r = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const MATHJAX_CONFIG = `window.MathJax = { tex: { inlineMath: [['\\\\(', '\\\\)']], displayMath: [['\\\\[', '\\\\]']] }, svg: { fontCache: 'global' }, options: { enableMenu: false } };`;
const content = () => `${r('body.html')}
<script>
${MATHJAX_CONFIG}
</script>
<script id="physics-src">
${r('physics.js')}
${r('holo.js')}
${r('hawk.js')}
${r('tm.js')}
${r('checks.js')}
</script>
<script>
${r('plot.js')}
${r('app-core.js')}
${r('app-lens.js')}
${r('app-sims.js')}
${r('app-holo.js')}
${r('app-frames.js')}
${r('app-hawk.js')}
${r('app-tm.js')}
${r('app-main.js')}
</script>`;
const TITLE = '<title>Лаборатория чёрной дыры</title>';
const links = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'links.json'), 'utf8')); } catch (e) { return {}; } })();
const rc = f => fs.readFileSync(path.join(root, 'cosmo', f), 'utf8');
const cosmoContent = () => `${rc('body.html')}
<script>
${MATHJAX_CONFIG}
</script>
<script>
${rc('cosmo.js')}
${rc('checks.js')}
${r('plot.js')}
${rc('app.js')}
</script>`;
const C_TITLE = '<title>Космологическая лаборатория</title>';
// ссылки между страницами: в архиве — соседний файл, в публикации — адрес артефакта
const linkify = (html, mode) => {
  const toC = mode === 'offline' ? 'cosmology.html' : links.cosmo, toB = mode === 'offline' ? 'index.html' : links.bh;
  html = html.replace('<span class="bh-to-cosmo"></span>', toC ? '<a class="nav-out" href="' + toC + '" target="' + (mode === 'offline' ? '_self' : '_blank') + '">Космология →</a>' : '');
  html = html.replace('<a id="toBH" class="nav-out" href="index.html">Чёрные дыры →</a>', toB ? '<a id="toBH" class="nav-out" href="' + toB + '" target="' + (mode === 'offline' ? '_self' : '_blank') + '">Чёрные дыры →</a>' : '');
  return html;
};
function offlineFonts() {
  const dir = path.join(root, 'vendor', 'fonts');
  return fs.readFileSync(path.join(dir, 'fonts.css'), 'utf8').replace(/url\(([^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')})`);
}
function inlineScript(file) {   // браузер не должен принять текст библиотеки за конец тега
  return fs.readFileSync(file, 'utf8').replace(/<\/script/gi, () => '<\\/script').replace(/<!--/g, () => '<\\!--');
}
const offline = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${TITLE}
<style>
${offlineFonts()}
body { margin: 0; } img { max-width: 100%; }
${r('style.css')}
</style>
</head>
<body>
${content()}
<script>
${inlineScript(path.join(root, 'vendor', 'mathjax', 'tex-svg.min.js'))}
</script>
</body>
</html>
`;
const artifact = `${TITLE}
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Piazzolla:opsz,wght@8..30,400;8..30,600;8..30,650;8..30,700&display=swap">
<style>
${r('style.css')}
</style>
${content()}
<script async src="https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-svg.min.js"></script>
`;
const cssC = r('style.css') + '\n' + rc('style.css');
const cosmoOffline = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${C_TITLE}
<style>
${offlineFonts()}
body { margin: 0; } img { max-width: 100%; }
${cssC}
</style>
</head>
<body>
${cosmoContent()}
<script>
${inlineScript(path.join(root, 'vendor', 'mathjax', 'tex-svg.min.js'))}
</script>
</body>
</html>
`;
const cosmoArtifact = `${C_TITLE}
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Piazzolla:opsz,wght@8..30,400;8..30,600;8..30,650;8..30,700&display=swap">
<style>
${cssC}
</style>
${cosmoContent()}
<script async src="https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-svg.min.js"></script>
`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'cosmology.html'), linkify(cosmoOffline, 'offline'));
fs.writeFileSync(path.join(root, 'dist', 'cosmology-artifact.html'), linkify(cosmoArtifact, 'artifact'));
fs.writeFileSync(path.join(root, 'dist', 'index.html'), linkify(offline, 'offline'));
fs.writeFileSync(path.join(root, 'dist', 'artifact.html'), linkify(artifact, 'artifact'));
console.log('dist/cosmology.html', (cosmoOffline.length / 1048576).toFixed(2), 'МБ;', 'dist/index.html', (offline.length / 1048576).toFixed(2), 'МБ символов; dist/artifact.html', (artifact.length / 1048576).toFixed(2));
