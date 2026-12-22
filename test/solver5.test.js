// Pruebas del 5x5: node test/solver5.test.js [mezclas]
var C5 = require('../src/solver5.js'), CS = require('../src/solver.js');
var N = +process.argv[2] || 200, fails = 0;
function ok(name, c, extra) { if (!c) { fails++; console.log('FALLO', name, extra || ''); } else if (!ok.q) console.log('ok  ', name); }
function rng(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
var rnd = rng(+process.argv[3] || 7), S = C5.solvedState();
// movimientos: orden 4 y coherencia con el 3x3 de dentro
var mv = []; 'URFDLB'.split('').forEach(function (f) { mv.push(f, f + 'w', '3' + f + 'w'); }); mv.push('x', 'y', 'z');
var m0 = C5.scramble(60, rnd).state;
ok('cada giro repetido 4 veces no hace nada', mv.every(function (m) { return C5.applyAlg(m0, [m, m, m, m]).join('') === m0.join(''); }));
ok("X, X' y X2 coherentes", mv.every(function (m) { return C5.applyAlg(m0, [m, m + "'"]).join('') === m0.join('') && C5.applyAlg(m0, [m, m]).join('') === C5.applyMove(m0, m + '2').join(''); }));
ok('los giros de fuera mueven el 3x3 de dentro igual que en el 3x3', 'URFDLBxyz'.split('').every(function (m) { return C5.reduce(C5.applyMove(m0, m)).join('') === CS.applyMove(C5.reduce(m0), m).join(''); }));
ok('24 alas y 12 aristas', C5.WINGS.length === 24 && C5.SLOTS.length === 12);
ok("3Rw = Rw + capa central: 3Rw 3Lw' = x", C5.applyAlg(m0, ['3Rw', "Lw'"]).join('') === C5.applyMove(m0, 'x').join(''));
// validación
ok('cubo resuelto válido', C5.validate(S).ok);
var b = m0.slice(), i1 = 6, i2 = b.findIndex(function (c, i) { return i > 24 && [6, 8, 16, 18].indexOf(i % 25) >= 0 && c !== b[i1]; }), t = b[i1]; b[i1] = b[i2]; b[i2] = t;
ok('cambiar dos centros iguales de tipo sigue siendo válido', C5.validate(b).ok);
b = m0.slice(); var w = C5.WINGS[0]; t = b[w[0]]; b[w[0]] = b[w[1]]; b[w[1]] = t;
ok('un ala dada la vuelta se detecta', !C5.validate(b).ok);
b = m0.slice(); b[7] = b[7] === 'U' ? 'R' : 'U'; ok('un color de más se detecta', C5.validate(b).errors[0].code === 'count');
// giros de fotos
ok.q = true;
for (var r = 0; r < 4; r++) { var s0 = C5.scramble(60, rnd).state, s1 = s0; for (var f = 0; f < 6; f++) s1 = C5.rotateFaceBlock(s1, f, (rnd() * 4) | 0); var fx = C5.autoFixBest(s1); ok('fotos giradas', fx.exact && fx.state.join('') === s0.join('')); }
// mezclas
var tot = 0, max = 0, par = 0, les = 0, tr = 0, t0 = Date.now(), red = 0;
for (var n = 0; n < N; n++) {
  var sc = C5.scramble(n < 20 ? n % 5 + 1 : 60, rnd), res = C5.solve(sc.state, n % 2 ? { learn: true } : {}), st = sc.state;
  if (!res.ok) { ok('resuelve', false, sc.alg.join(' ') + ' ' + JSON.stringify(res.errors)); continue; }
  var stage = 0, joins = -1, hasPar = false;
  res.lessons.forEach(function (l) {
    ok('estado inicial de la lección', l.before.join('') === st.join(''));
    ok('orden de pasos', l.stage >= stage && l.stage >= 1 && l.stage <= 12);
    // al empezar las aristas los centros están hechos; al empezar el 3x3, todo está agrupado
    if (l.stage >= 4) ok('centros intactos', C5.centersDone(st));
    if (l.stage >= 6) ok('aristas intactas', C5.countJoins(st) === 24);
    if (l.stage === 5) hasPar = true;
    // los centros acabados no se rompen
    if (l.stage === 2) ok('blanco intacto', C5.centerCount(st, C5.faceOfCenter(st, 'U')) === 8);
    if (l.stage === 3) ok('blanco y amarillo intactos', ['U', 'D'].every(function (c) { return C5.centerCount(st, C5.faceOfCenter(st, c)) === 8; }));
    ok('grupos = movimientos', [].concat.apply([], l.groups.map(function (g) { return g.moves; })).join(' ') === l.moves.join(' '));
    ok('textos completos', !/undefined|NaN|null/.test(l.title + l.text + l.groups.map(function (g) { return g.label + g.why; }).join('')));
    if (l.stage === 4 && /^Arista .*-/.test(l.title)) ok('piezas resaltadas en aristas', l.hl.length === 4 && l.hl[0] !== undefined, l.title);
    if (l.stage <= 3 && l.moves.length) ok('piezas resaltadas en centros', l.hl.length > 0 && l.hl.every(function (x) { return st[x] === st[l.hl[0]]; }));
    if (l.stage === 4 && l.moves.length && !/^Coloca/.test(l.title)) { var j2 = C5.countJoins(C5.applyAlg(st, l.moves)); if (/^Arista /.test(l.title)) ok('suma alas', j2 > C5.countJoins(st)); }
    st = C5.applyAlg(st, l.moves); stage = l.stage;
    if (l.stage <= 5) red += l.moves.length;
  });
  ok('termina resuelto', C5.isSolved(st));
  if (hasPar) par++;
  tot += res.totalMoves; max = Math.max(max, res.totalMoves); les += res.lessons.length;
  tr += res.lessons.filter(function (l) { return /Descruza/.test(l.title); }).length;
}
// mismo cubo, mismas lecciones
var z = C5.scramble(60, rnd).state, l1 = JSON.stringify(C5.solve(z).lessons); C5.solve(S.slice()); C5.solve(m0); ok('repetible', JSON.stringify(C5.solve(z).lessons) === l1);
console.log(fails ? fails + ' FALLOS' : 'TODO OK', '| mezclas', N, '| media', Math.round(tot / N), 'giros, máx.', max, '| hasta el 3x3', Math.round(red / N), '| lecciones', Math.round(les / N), '| con paridad', par, '| descruces', tr, '|', Math.round((Date.now() - t0) / N), 'ms/cubo');
process.exit(fails ? 1 : 0);
