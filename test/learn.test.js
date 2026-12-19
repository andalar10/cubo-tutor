// Pruebas del modo aprender (cruz: blanco abajo -> casar con el centro -> subir)
var S = require('../src/solver.js');
var N = +process.argv[2] || 500, seed = 7;
var rnd = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
var HOME = { F: 1, R: 0, B: 3, L: 2 };   // arista de la cruz -> índice de arista U?
function cen(st, f) { return st['URFDLB'.indexOf(f) * 9 + 4]; }
function crossSolved(st) {            // cuántas aristas de la cruz de arriba están en su sitio
  var out = [];
  Object.keys(HOME).forEach(function (side) {
    var e = S.EDGES_F[HOME[side]];
    if (st[e[0]] === cen(st, 'U') && st[e[1]] === cen(st, side)) out.push(side);
  });
  return out;
}
function whiteDown(st, c) {           // ¿la arista (U,c) está en la capa de abajo con el blanco en la cara D?
  for (var i = 27; i < 36; i++) if (st[i] === cen(st, 'U')) {
    var e = S.EDGES_F.findIndex(function (p) { return p[0] === i || p[1] === i; });
    if (e < 0) continue; var p = S.EDGES_F[e], o = p[0] === i ? p[1] : p[0];
    if (st[o] === c) return true;
  }
  return false;
}
var fail = 0, tricks = 0, lessons = 0, maxMoves = 0, tot = 0, fast = 0;
function bad(msg, extra) { fail++; if (fail < 8) console.log('FALLO:', msg, extra || ''); }
for (var n = 0; n < N; n++) {
  var sc = S.scramble(4 + ((rnd() * 26) | 0), rnd), r = S.solve(sc.state, { learn: true }), rf = S.solve(sc.state);
  if (!r.ok || !S.isSolved(r.finalState)) { bad('no resuelve', sc.alg.join(' ')); continue; }
  tot += r.totalMoves; fast += rf.totalMoves;
  var prev = crossSolved(sc.state);
  r.lessons.filter(function (l) { return l.stage === 1; }).forEach(function (l) {
    // cada lección reproduce su 'before' hasta el estado siguiente: comprobar invariantes por grupo
    if (!l.moves.length) return;
    lessons++; maxMoves = Math.max(maxMoves, l.moves.length);
    var st = l.before, labels = l.groups.map(function (g) { return g.label.split(' ')[0]; });
    if (labels[labels.length - 1] !== 'Sube' || l.groups[l.groups.length - 1].moves.length !== 1 || !/2$/.test(l.groups[l.groups.length - 1].moves[0])) bad('último grupo no es la subida', labels.join());
    var c = l.focus[0][1];                     // color lateral de la arista de la lección
    l.groups.forEach(function (g) {
      if (g.label.indexOf('Casa') === 0 || g.label.indexOf('Sube') === 0) {   // al llegar aquí: blanco abajo y la cruz anterior intacta
        if (!whiteDown(st, c) && g.label.indexOf('Casa') === 0) bad('antes de casar, el blanco no está abajo');
        if (g.label.indexOf('Casa') === 0) prev.forEach(function (s) { if (crossSolved(st).indexOf(s) < 0) bad('antes de casar, la cruz no está recuperada', s); });
      }
      g.moves.forEach(function (t) { st = S.applyMove(st, t); });
      if (g.label.indexOf('Casa') === 0) {      // al casar, el color lateral está bajo su centro
        var ok = ['F', 'R', 'B', 'L'].some(function (f) { var i = 'URFDLB'.indexOf(f) * 9; return st[i + 4] === c && whiteDown(st, c) && st[(f === 'F' ? 25 : f === 'R' ? 16 : f === 'B' ? 52 : 43)] === c; });
        if (!ok) bad('el color no quedó bajo su centro');
      }
    });
    var now = crossSolved(st);
    prev.forEach(function (s) { if (now.indexOf(s) < 0) bad('se rompió una arista ya colocada al acabar la lección', s); });
    if (now.length < prev.length + 1) bad('la lección no añadió una arista', now.join());
    prev = now;
    if (l.groups.some(function (g) { return g.label === 'Recupera la cruz'; })) tricks++;
  });
}
console.log(fail ? 'FALLOS: ' + fail : 'TODO OK', '| mezclas', N, '| lecciones de cruz', lessons, '| con truco:', tricks, '| máx. giros en una arista:', maxMoves, '| giros medios: aprender', (tot / N).toFixed(0), 'vs rápido', (fast / N).toFixed(0));
