// Pruebas del 4x4: node test/solver4.test.js [mezclas] [semilla]
var C4 = require('../src/solver4.js'), CS = require('../src/solver.js');
var N = +process.argv[2] || 300, fails = 0;
function ok(name, c, extra) { if (!c) { fails++; if (fails < 20) console.log('FALLO', name, extra || ''); } else if (!ok.q) console.log('ok  ', name); }
function rng(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
var rnd = rng(+process.argv[3] || 7), S = C4.solvedState(), FACES = 'URFDLB'.split('');
function raw(n) { return C4.applyAlg(S, C4.scramble(n, rnd).alg); } // sin poner en postura de casa
// movimientos
var mv = []; FACES.forEach(function (f) { mv.push(f, f + 'w'); }); mv.push('x', 'y', 'z');
var m0 = raw(60);
ok('cada giro repetido 4 veces no hace nada', mv.every(function (m) { return C4.applyAlg(m0, [m, m, m, m]).join('') === m0.join(''); }));
ok("X, X' y X2 coherentes", mv.every(function (m) { return C4.applyAlg(m0, [m, m + "'"]).join('') === m0.join('') && C4.applyAlg(m0, [m, m]).join('') === C4.applyMove(m0, m + '2').join(''); }));
ok("Rw Lw' = x", C4.applyAlg(m0, "Rw Lw'").join('') === C4.applyMove(m0, 'x').join(''));
ok('los giros de fuera mueven el 3x3 de dentro igual que en el 3x3', 'URFDLBxyz'.split('').every(function (m) { var a = C4.applyAlg(S, "R U F' L2 D B'"); return C4.reduce(C4.applyMove(a, m)).join('') === CS.applyMove(C4.reduce(a), m).join(''); }));
ok('24 piezas de arista y 12 aristas', C4.WINGS.length === 24 && C4.SLOTS.length === 12);
// algoritmos: qué tocan exactamente
var pc = C4.applyAlg(S, C4.ALG.parityCorners), dif = []; pc.forEach(function (c, i) { if (c !== S[i]) dif.push(i); });
ok('la paridad de las esquinas solo cambia dos aristas de arriba', dif.join() === [33, 34, 81, 82].join(), dif);
var px = C4.applyAlg(S, 'x2 ' + C4.ALG.parityCross), rx = C4.reduce(px);
ok('la paridad de la cruz da la vuelta a una arista y respeta las dos primeras capas', C4.centersDone(px) && C4.countPairs(px) === 12 && CS.upEdgesUp(rx) === 3 && rx[7] !== rx[4] && rx.every(function (c, i) { var f = (i / 9) | 0, k = i % 9; return f === 0 || (f !== 3 && k < 3) || c === rx[f * 9 + 4]; }));
// validación
ok('cubo resuelto válido', C4.validate(S).ok);
ok('válido en cualquier postura', ['x', 'y', 'z', 'x2', 'z y'].every(function (r) { return C4.validate(C4.applyAlg(m0, r)).ok; }));
ok('la postura de casa no depende de cómo se sujete', ['x', 'y2', "z'", 'x y'].every(function (r) { return C4.home(C4.applyAlg(m0, r)).join('') === C4.home(m0).join(''); }));
function swap(st, a, b) { var o = st.slice(), t = o[a]; o[a] = o[b]; o[b] = t; return o; }
var w = C4.WINGS[0]; ok('una arista dada la vuelta se detecta', C4.validate(swap(m0, w[0], w[1])).errors.some(function (e) { return e.code === 'wings4'; }));
ok('una esquina girada se detecta', (function () { var c = [15, 16, 35], o = m0.slice(); o[15] = m0[16]; o[16] = m0[35]; o[35] = m0[15]; return !C4.validate(o).ok; })());
var b = m0.slice(); b[5] = b[5] === 'U' ? 'R' : 'U'; ok('un color de más se detecta', C4.validate(b).errors[0].code === 'count');
// centros enteros pero en mal orden: no cuentan como hechos
var bad = S.map(function (c, i) { return [5, 6, 9, 10].indexOf(i % 16) >= 0 ? ({ F: 'R', R: 'F' })[c] || c : c; });
ok('dos centros cambiados no cuentan como hechos', C4.validate(bad).ok && !C4.centersDone(bad) && C4.solve(bad).ok);
ok.q = true;
// fotos: barajadas y giradas
var r, f;
for (r = 0; r < 60; r++) {
  var s0 = C4.home(raw(r < 20 ? r % 5 + 2 : 60)), o = [0, 1, 2, 3, 4, 5].sort(function () { return rnd() - 0.5; }), s1 = [].concat.apply([], o.map(function (q) { return s0.slice(q * 16, q * 16 + 16); }));
  for (f = 0; f < 6; f++) s1 = C4.rotateFaceBlock(s1, f, (rnd() * 4) | 0);
  var ar = C4.arrange(s1); ok('fotos barajadas y giradas dan un cubo válido', ar.exact && C4.validate(ar.state).ok);
  if (r >= 20) ok('y es el mismo cubo', ar.state.join('') === s0.join(''));
}
var s3 = C4.home(raw(60)); ok('en orden y sin girar se quedan igual', C4.arrange(s3).state.join('') === s3.join(''));
ok('foto repetida', !!C4.arrange(s3.slice(0, 80).concat(C4.rotateFaceBlock(s3, 1, 1).slice(16, 32))).dup);
var s4 = swap(s3, 0, s3.findIndex(function (c, i) { return i > 40 && c !== s3[0]; })), a4 = C4.arrange(C4.rotateFaceBlock(s4, 2, 1)), same = 0;
a4.state.forEach(function (c, i) { if (c === s3[i]) same++; }); ok('con un color mal leído coloca bien las caras', !a4.exact && same >= 90, same);
// mezclas
var tot = 0, max = 0, les = 0, par = { 8: 0, 11: 0 }, t0 = Date.now(), red = 0;
for (var n = 0; n < N; n++) {
  var st0 = n % 3 ? raw(n < 20 ? n % 5 + 1 : 60) : C4.home(raw(60)), res = C4.solve(st0, n % 2 ? { learn: true } : {}), st = st0;
  if (!res.ok) { ok('resuelve', false, JSON.stringify(res.errors)); continue; }
  var stage = 0, has = {};
  res.lessons.forEach(function (l, li) {
    var end = C4.applyAlg(st, l.moves), stay = end, nxt = res.lessons[li + 1];
    ok('estado inicial de la lección', l.before.join('') === st.join(''));
    ok('orden de pasos', l.stage >= stage && l.stage >= 1 && l.stage <= C4.LAST);
    if (l.stage >= 4) ok('centros hechos y en orden', C4.centersDone(st));
    if (l.stage >= 5) ok('aristas juntas', C4.countPairs(st) === 12);
    ok('grupos = movimientos', [].concat.apply([], l.groups.map(function (g) { return g.moves; })).join(' ') === l.moves.join(' '));
    ok('textos completos', !/undefined|NaN|null/.test(l.title + l.text + l.groups.map(function (g) { return g.label + g.why; }).join('')), l.title);
    if (l.stage <= 3 && l.moves.length) {
      var col = st[l.hl[0]], have = +/(\d) de 4/.exec(l.title)[1];
      ok('brillan piezas del color que toca', l.hl.length > 0 && l.hl.every(function (x) { return st[x] === col; }));
      ok('el centro va arriba y tiene las piezas que dice', C4.countAt(end, 0, col) === have, l.title);
      ok('las piezas que brillan acaban arriba', C4.track(l.hl, l.moves).every(function (x) { return x < 16; }));
    }
    if (l.stage === 2) ok('blanco intacto', FACES.some(function (_, q) { return C4.countAt(end, q, 'U') === 4; }));
    if (l.stage === 3) ok('blanco y amarillo intactos', ['U', 'D'].every(function (c) { return FACES.some(function (_, q) { return C4.countAt(end, q, c) === 4; }); }));
    if (l.stage === 4 && /^Arista /.test(l.title)) {
      ok('dos piezas iguales resaltadas', l.hl.length === 4 && st[l.hl[0]] === st[l.hl[2]] && st[l.hl[1]] === st[l.hl[3]]);
      ok('suma aristas', C4.countPairs(end) > C4.countPairs(st));
    }
    if (/^Las dos últimas/.test(l.title)) {
      ok('las dos últimas: de 10 a 12', C4.countPairs(st) === 10 && C4.countPairs(end) === 12);
      var g0 = l.groups[0].moves[0].slice(0, 2) === 'Uw' ? [] : l.groups[0].moves, p = C4.applyAlg(st, g0), h = C4.track(l.hl, g0); // [abajo, arriba] de cada arista
var two = function (i) { return [p[h[i]], p[h[i + 1]]].sort().join(''); };
      ok('sus parejas están a la misma altura', two(0) === two(4) && two(2) === two(6));
    }
    if (l.title === 'Paridad de la cruz') ok('solo sale con 1 o 3 aristas arriba', CS.upEdgesUp(C4.reduce(st)) % 2 === 1 && CS.upEdgesUp(C4.reduce(end)) % 2 === 0);
    if (l.title === 'Paridad de las esquinas') ok('solo sale con dos esquinas en su sitio', CS.cornersPlaced(C4.reduce(st)) === 2);
    if (l.stage === 12 && l.moves.length) ok('después no quedan paridades', CS.validate(C4.reduce(C4.applyAlg(st, 'x2'))).ok || CS.cornersPlaced(C4.reduce(st)) !== 2);
    has[l.stage] = 1; st = end; stage = l.stage; if (l.stage <= 4) red += l.moves.length;
  });
  ok('termina resuelto', C4.isSolved(st));
  if (has[8]) par[8]++; if (has[11]) par[11]++;
  tot += res.totalMoves; max = Math.max(max, res.totalMoves); les += res.lessons.length;
}
// mismo cubo, mismas lecciones; y a mitad de la guía se puede volver a empezar desde donde estás
var z = C4.home(raw(60)), l0 = C4.solve(z).lessons, l1 = JSON.stringify(l0); C4.solve(m0); ok('repetible', JSON.stringify(C4.solve(z).lessons) === l1);
l0.forEach(function (l) { var q = C4.solve(C4.home(l.before)); ok('se puede retomar desde cualquier lección', q.ok, l.title); if (l.stage > 4) ok('sin rehacer centros ni aristas', q.lessons.every(function (x) { return x.stage > 4 || !x.moves.length || x.title === 'Coloca el cubo'; })); });
console.log(fails ? fails + ' FALLOS' : 'TODO OK', '| mezclas', N, '| media', Math.round(tot / N), 'giros, máx.', max, '| hasta el 3x3', Math.round(red / N), '| lecciones', Math.round(les / N), '| paridad cruz', par[8], 'esquinas', par[11], '|', Math.round((Date.now() - t0) / N), 'ms/cubo');
process.exit(fails ? 1 : 0);
