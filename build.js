// Inserta CSS, solver y app en un único index.html (sin minificar), genera sw.js con la versión
// y escribe en vercel.json la política de seguridad (CSP) con la huella de cada <script> de index.html.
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
  .replace('/*__DUO__*/', function () { return r('duo.js'); })
  .replace('/*__MEGAMINX__*/', function () { return r('megaminx.js'); })
  .replace('/*__SHAPE__*/', function () { return r('shape.js'); })
  .replace('/*__AXIS__*/', function () { return r('axis.js'); })
  .replace('/*__APP__*/', function () { return r('app.js'); });
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
var ver = require('crypto').createHash('sha1').update(out).digest('hex').slice(0, 10);
fs.writeFileSync(path.join(__dirname, 'sw.js'), r('sw.template.js').split('__VERSION__').join(ver));
console.log('index.html', out.length, 'bytes · sw.js versión', ver);

// CSP: solo se ejecutan los scripts de este build y solo se carga lo propio. Si cambia un script y no se
// relanza el build, el navegador lo bloquea: index.html y vercel.json se suben siempre juntos.
var hashes = [], re = /<script>([\s\S]*?)<\/script>/g, m;
while ((m = re.exec(out))) hashes.push("'sha256-" + require('crypto').createHash('sha256').update(m[1], 'utf8').digest('base64') + "'");
var csp = ["default-src 'none'", 'script-src ' + hashes.join(' '), "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
  "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join('; ');
var vf = path.join(__dirname, 'vercel.json'), conf = JSON.parse(fs.readFileSync(vf, 'utf8'));
conf.headers.forEach(function (b) { b.headers.forEach(function (x) { if (x.key === 'Content-Security-Policy') x.value = csp; }); });
fs.writeFileSync(vf, JSON.stringify(conf, null, 2) + '\n');
console.log('vercel.json CSP con', hashes.length, 'scripts');
