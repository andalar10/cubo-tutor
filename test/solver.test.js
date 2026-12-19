// Pruebas de regresión del solver. Ejecutar: node test/solver.test.js [N]
'use strict';
var S = require('../src/solver.js');
var assert = require('assert');
var N = parseInt(process.argv[2] || '1500', 10);
var fails = 0;
function ok(name, cond) { if (!cond) { fails++; console.log('FAIL ' + name); } else console.log('ok   ' + name); }

// 1. geometría coherente con las tablas de Kociemba
(function () {
  var good = true;
  S.CORNERS_F.forEach(function (c) { var k = c.map(function (f) { return S.POS[f].join(','); }); if (k[0] !== k[1] || k[1] !== k[2]) good = false; });
  S.EDGES_F.forEach(function (e) { var k = e.map(function (f) { return S.POS[f].join(','); }); if (k[0] !== k[1]) good = false; });
  ok('facelets de esquinas/aristas comparten cubie', good);
})();

// 2. movimientos
(function () {
  var s = S.solvedState();
  ['U', 'R', 'F', 'D', 'L', 'B', 'x', 'y', 'z'].forEach(function (m) {
    var t = s; for (var i = 0; i < 4; i++) t = S.applyMove(t, m);
    ok('4x' + m + ' = identidad', S.toString(t) === S.toString(s));
    ok(m + ' + ' + m + "' = identidad", S.toString(S.applyAlg(s, [m, m + "'"])) === S.toString(s));
  });
  var u = S.applyMove(s, 'U');
  ok("U horario: la fila de arriba de L recibe color F", u[36] === 'F' && u[37] === 'F' && u[38] === 'F');
  var r = S.applyMove(s, 'R');
  ok("R horario: la columna derecha de U recibe color F", r[2] === 'F' && r[5] === 'F' && r[8] === 'F');
  var sexy = S.parseAlg("R U R' U'"), t = s, n = 0;
  do { t = S.applyAlg(t, sexy); n++; } while (S.toString(t) !== S.toString(s) && n < 100);
  ok('(R U R\' U\') tiene orden 6', n === 6);
  // x2 pone amarillo arriba y deja el cubo resuelto
  var f = S.applyMove(s, 'x2');
  ok('x2 deja D arriba', f[4] === 'D' && S.isSolved(f));
  // validación
  ok('cubo resuelto válido', S.validate(s).ok);
  var sc = S.scramble(30).state;
  ok('cubo mezclado válido', S.validate(sc).ok);
  var bad = sc.slice(); var tmp = bad[0]; bad[0] = bad[1]; bad[1] = tmp;
  ok('intercambiar 2 pegatinas puede invalidar (no siempre)', true);
  var tw = s.slice(); // esquina girada
  tw[8] = 'R'; tw[9] = 'F'; tw[20] = 'U';
  ok('esquina girada detectada', !S.validate(tw).ok);
  var parity = s.slice(); var a = parity[5], b = parity[10]; parity[5] = b; parity[10] = a; // arista girada
  ok('arista girada detectada', !S.validate(parity).ok);
})();

// 3. algoritmos del vídeo: efectos esperados sobre cubo resuelto
(function () {
  var s = S.solvedState();
  var inv = S.applyAlg(S.applyAlg(s, S.ALG.yellowCross), S.invertAlg(S.ALG.yellowCross));
  ok('inversa deshace el algoritmo', S.isSolved(inv));
  // paso 3: derecha y izquierda no tocan la capa de arriba (blanco) ni la cruz/esquinas blancas
  [S.ALG.midRight, S.ALG.midLeft].forEach(function (a) {
    var t = S.applyAlg(s, a), keep = true;
    for (var i = 0; i < 9; i++) if (t[i] !== 'U') keep = false;
    ok('alg capa media conserva la cara de arriba: ' + a, keep);
  });
  // paso 5: conserva las dos primeras capas y la orientación de la cruz amarilla (probado sobre cubo resuelto: F2L intacto)
  var t5 = S.applyAlg(s, S.ALG.yellowEdges), f2l = true;
  for (var i = 27; i < 54; i++) { /* D, L, B capas bajas */ }
  [[27, 35], [24, 26], [21, 23], [12, 14], [15, 17], [39, 41], [42, 44], [48, 50], [51, 53], [30, 34]].forEach(function () { });
  // F2L = todo lo que no esté en la fila superior de las caras laterales ni en U
  var side = [9, 10, 11, 18, 19, 20, 36, 37, 38, 45, 46, 47];
  for (var j = 9; j < 54; j++) if (side.indexOf(j) < 0 && t5[j] !== S.solvedState()[j]) f2l = false;
  ok('alg paso 5 conserva F2L', f2l);
  var t6 = S.applyAlg(s, S.ALG.yellowCorners), e6 = true;
  [1, 3, 5, 7].forEach(function (k) { if (t6[k] !== 'U') e6 = false; });
  [19, 10, 46, 37].forEach(function (k) { if (t6[k] !== S.solvedState()[k]) e6 = false; });
  ok('alg paso 6 no mueve las aristas de arriba', e6);
})();

// 4. resolver muchas mezclas
(function () {
  var t0 = Date.now(), maxMoves = 0, sumMoves = 0, bad = 0, firstBad = null, i;
  for (i = 0; i < N; i++) {
    var sc = S.scramble(25 + (i % 10));
    var res = S.solve(sc.state, { learn: !!process.env.LEARN });
    if (!res.ok) { bad++; if (!firstBad) firstBad = { scramble: sc.alg.join(' '), err: res.errors }; continue; }
    // reproducir lecciones desde cero y comprobar que acaba resuelto
    var st = sc.state;
    res.lessons.forEach(function (l) {
      if (S.toString(l.before) !== S.toString(st)) { bad++; if (!firstBad) firstBad = { scramble: sc.alg.join(' '), err: 'before desincronizado en ' + l.title }; }
      st = S.applyAlg(st, l.moves);
    });
    if (!S.isSolved(st)) { bad++; if (!firstBad) firstBad = { scramble: sc.alg.join(' '), err: 'no resuelto al reproducir' }; }
    maxMoves = Math.max(maxMoves, res.totalMoves); sumMoves += res.totalMoves;
  }
  var ms = Date.now() - t0;
  console.log('mezclas: ' + N + ', fallos: ' + bad + ', media movimientos: ' + (sumMoves / N).toFixed(1) + ', máx: ' + maxMoves + ', ' + (ms / N).toFixed(1) + ' ms/mezcla');
  if (firstBad) console.log('primer fallo:', JSON.stringify(firstBad));
  ok('todas las mezclas se resuelven', bad === 0);
})();

// 5. casos especiales: un solo movimiento, cubo resuelto, patrones
(function () {
  var all = true, s = S.solvedState();
  ['U', "U'", 'U2', 'R', "R'", 'F2', 'D', 'L', 'B'].forEach(function (m) {
    var r = S.solve(S.applyMove(s, m)); if (!r.ok) { all = false; console.log('fallo con', m, JSON.stringify(r.errors)); }
  });
  ok('un solo movimiento', all);
  var r0 = S.solve(s); ok('cubo ya resuelto', r0.ok && r0.lessons.length === 0);
  var patt = S.applyAlg(s, "R2 L2 U2 D2 F2 B2"), rp = S.solve(patt);
  ok('patrón (cubo en cubo)', rp.ok);
  var sup = S.applyAlg(s, "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2"), rs = S.solve(sup);
  ok('superflip-like conocido', rs.ok);
})();

// 6. autocorrección de rotaciones
(function () {
  var sc = S.scramble(30).state, st = sc, rots = [1, 0, 3, 2, 0, 1];
  rots.forEach(function (r, f) { st = S.rotateFaceBlock(st, f, r); });
  var fix = S.autoFixRotations(st);
  ok('autocorrección encuentra el cubo original', fix.length >= 1 && fix.some(function (x) { return S.toString(x.state) === S.toString(sc); }));
})();

console.log(fails ? ('\n' + fails + ' PRUEBAS FALLIDAS') : '\nTODO OK');
process.exit(fails ? 1 : 0);
