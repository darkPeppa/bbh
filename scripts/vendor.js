/* Скачивает woff2 по vendor/fonts/google.css. Нужен только один раз: файлы лежат в vendor/. */
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'vendor', 'fonts'), KEEP = new Set(['cyrillic', 'cyrillic-ext', 'latin', 'latin-ext']);
(async () => {
  const css = fs.readFileSync(path.join(dir, 'google.css'), 'utf8'), blocks = css.split(/(?=\/\* [a-z-]+ \*\/)/).filter(b => b.startsWith('/*'));
  let out = '', n = 0;
  for (const b of blocks) {
    if (!KEEP.has(b.match(/\/\* ([a-z-]+) \*\//)[1])) continue;
    const url = b.match(/url\((https:[^)]+\.woff2)\)/)[1], name = path.basename(new URL(url).pathname), file = path.join(dir, name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, Buffer.from(await (await fetch(url)).arrayBuffer()));
    out += b.replace(url, name); n++;
  }
  fs.writeFileSync(path.join(dir, 'fonts.css'), out);
  console.log('шрифтов:', n);
})();
