/* Те же проверки, что на странице, но в node. Код выхода 1, если что-то разошлось. */
const s = p => require('../src/' + p);
global.BH = s('physics.js'); global.Holo = s('holo.js'); global.Hawk = s('hawk.js'); global.Tm = s('tm.js');
global.Cos = require('../cosmo/cosmo.js');
const res = s('checks.js').run().concat(require('../cosmo/checks.js').run()), bad = res.filter(x => !x.ok);
for (const x of bad) console.log('РАСХОДИТСЯ:', x.group, '|', x.name, '|', x.value, 'против', x.expect);
console.log(`Сошлось ${res.length - bad.length} из ${res.length}`);
process.exit(bad.length ? 1 : 0);
