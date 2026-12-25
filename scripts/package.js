/* Складывает архив для передачи: dist/black-hole-lab-windows.zip. Нужна утилита zip (macOS, Linux). */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), work = path.join(root, 'dist', 'pkg'), dest = path.join(work, 'black-hole-lab'), zip = path.join(root, 'dist', 'black-hole-lab-windows.zip');
fs.rmSync(work, { recursive: true, force: true }); fs.rmSync(zip, { force: true }); fs.mkdirSync(path.join(dest, 'licenses'), { recursive: true });
fs.copyFileSync(path.join(root, 'dist', 'index.html'), path.join(dest, 'index.html'));
fs.copyFileSync(path.join(root, 'dist', 'cosmology.html'), path.join(dest, 'cosmology.html'));
const txt = fs.readFileSync(path.join(root, 'scripts', 'README-for-user.txt'), 'utf8').replace(/\r?\n/g, '\r\n');
fs.writeFileSync(path.join(dest, 'README.txt'), '﻿' + txt);         // BOM и CRLF: чтобы Блокнот показал кириллицу
for (const f of fs.readdirSync(path.join(root, 'licenses'))) fs.copyFileSync(path.join(root, 'licenses', f), path.join(dest, 'licenses', f));
execFileSync('zip', ['-X', '-q', '-r', zip, 'black-hole-lab'], { cwd: work });
fs.rmSync(work, { recursive: true, force: true });
console.log(zip, (fs.statSync(zip).size / 1048576).toFixed(2), 'МБ');
