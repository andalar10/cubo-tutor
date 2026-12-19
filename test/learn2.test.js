// Modo aprender, pasos 2-7: mismos movimientos que el camino corto pero en bloques; invariantes de las explicaciones
var S = require('../src/solver.js');
var N = +process.argv[2] || 500, seed = 11, fail = 0;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function bad(m, x) { fail++; if (fail < 15) console.log('FALLO:', m, x || ''); }
function upUp(st) { var n = 0; [1, 3, 5, 7].forEach(function (i) { if (st[i] === st[4]) n++; }); return n; }
function cls(st) { var n = upUp(st), Y = st[4]; if (n === 4) return 3; if (n === 0) return 0; if (n === 2) return ((st[1] === Y && st[7] === Y) || (st[3] === Y && st[5] === Y)) ? 2 : 1; return 0; }
var sandw = 0, cyc = 0, halves = 0, shapes = 0;
for (var i = 0; i < N; i++) {
  var sc = S.scramble(25, rnd), a = S.solve(sc.state, { learn: true });
  if (!a.ok) { bad('learn no resuelve', JSON.stringify(a.errors)); continue; }
  a.lessons.forEach(function (l) {
    if (l.stage < 2) return;
    var cat = [].concat.apply([], l.groups.map(function (g) { return g.moves; }));
    if (cat.join(' ') !== l.moves.join(' ')) bad('los grupos no suman los movimientos de la lección', l.title);
    l.groups.forEach(function (g) {
      if (!g.moves.length) bad('grupo vacío', l.title + ': ' + g.label);
      if (/Ciclo/.test(g.label)) { cyc++; if (g.moves.join(' ') !== "R' D' R D") bad('ciclo distinto', g.moves.join(' ')); }
      if (/mitad/.test(g.label)) halves++;
      if (/undefined|null|NaN/.test((g.why || '') + g.label + l.text)) bad('texto con undefined', l.title + ' ' + g.label);
    });
    if (l.stage === 2 || l.stage === 7) {
      var cs = l.groups.filter(function (g) { return /Ciclo/.test(g.label); });
      cs.forEach(function (g, k) { if (g.label.indexOf('Ciclo ' + (k + 1) + ' de ' + cs.length) !== 0) bad('numeración de ciclos', g.label); });
    }
    if (l.stage === 2 && l.groups.some(function (g) { return /^Baja la arista/.test(g.label); })) {
      sandw++;
      var lb = l.groups.map(function (g) { return g.label.split(' ')[0]; });
      if (lb[lb.length - 1] !== 'Sube' || lb.indexOf('Baja') < 0) bad('orden del método de esquinas', lb.join());
      var mm = l.groups.filter(function (g) { return /^(Baja|Sube)/.test(g.label); });
      if (mm.length !== 2 || mm[0].moves.length !== 1 || mm[1].moves.length !== 1 || S.invertToken(mm[0].moves[0]) !== mm[1].moves[0]) bad('bajar y subir no son inversos', mm.map(function (g) { return g.moves; }).join('|'));
    }
    if (l.stage === 4) {
      var after = l.before; l.moves.forEach(function (t) { after = S.applyMove(after, t); });
      if (cls(after) !== cls(l.before) + 1 && cls(after) !== 3) bad('la cruz de arriba no avanza una forma', cls(l.before) + '→' + cls(after));
      else shapes++;
    }
  });
}
// niveles mezclados por paso: siempre se resuelve
var mixBad = 0;
for (var q = 0; q < Math.min(N, 600); q++) {
  var st0 = S.scramble(25, rnd).state, lv = {};
  for (var k = 1; k <= 7; k++) lv[k] = rnd() < 0.5 ? 'fast' : 'learn';
  var rr = S.solve(st0, { levels: lv });
  if (!rr.ok || !S.isSolved(rr.finalState)) mixBad++;
}
if (mixBad) bad('niveles mezclados sin resolver', mixBad);
console.log(fail ? 'FALLOS: ' + fail : 'TODO OK', '| mezclas', N, '| ciclos', cyc, '| mitades', halves, '| formas de cruz', shapes, '| esquinas con método de la cruz', sandw);
process.exit(fail ? 1 : 0);
