// Inserta CSS, solver y app en un único index.html (sin minificar) y genera sw.js con la versión.
var fs = require('fs'), path = require('path');
var r = function (f) { return fs.readFileSync(path.join(__dirname, 'src', f), 'utf8'); };
var out = r('index.template.html')
  .replace('/*__CSS__*/', function () { return r('style.css'); })
  .replace('/*__INSTALL__*/', function () { return r('install-prompt.js'); })
  .replace('/*__SOLVER__*/', function () { return r('solver.js'); })
  .replace('/*__SOLVER4__*/', function () { return r('solver4.js'); })
  .replace('/*__SOLVER5__*/', function () { return r('solver5.js'); })
  .replace('/*__PUZZLE__*/', function () { return r('puzzle.js'); })
  .replace('/*__SOLVER2__*/', function () { return r('solver2.js'); })
  .replace('/*__PYRAMINX__*/', function () { return r('pyraminx.js'); })
  .replace('/*__SKEWB__*/', function () { return r('skewb.js'); })
  .replace('/*__APP__*/', function () { return r('app.js'); });
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
var ver = require('crypto').createHash('sha1').update(out).digest('hex').slice(0, 10);
fs.writeFileSync(path.join(__dirname, 'sw.js'), r('sw.template.js').split('__VERSION__').join(ver));
console.log('index.html', out.length, 'bytes · sw.js versión', ver);
