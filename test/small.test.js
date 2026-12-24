// 2x2, Pyraminx, Skewb, Megaminx, Axis Cube y Pyraminx Duo: se resuelven siempre, las lecciones encadenan, se puede retomar a mitad,
// los errores se detectan y las fotos barajadas y giradas se colocan bien.
// node test/small.test.js [mezclas] [2x2|pyraminx|skewb|megaminx|axis|duo ...]
var ENG = { '2x2': require('../src/solver2.js'), pyraminx: require('../src/pyraminx.js'), skewb: require('../src/skewb.js'), megaminx: require('../src/megaminx.js'), axis: require('../src/axis.js'), duo: require('../src/duo.js') };
var N = +process.argv[2] || 300, which = process.argv.slice(3), fails = 0;
var MAX = { '2x2': 140, pyraminx: 55, skewb: 70, megaminx: 400, axis: 300, duo: 8 }; // giros: aviso si un cambio alarga la guía
function ok(what, good, extra) { if (!good && fails++ < 20) console.log('FALLO', what, extra === undefined ? '' : JSON.stringify(extra)); }
function eq(a, b) { return a.join('') === b.join(''); }
function shuffle(n) { var o = []; for (var i = 0; i < n; i++) o.push(i); for (i = n - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; } return o; }

(which.length ? which : Object.keys(ENG)).forEach(function (name) {
  var E = ENG[name], t0 = Date.now(), tot = 0, max = 0, wrong = 0, many = 0, P = Math.min(N, 150);
  for (var k = 0; k < N; k++) {
    var s = E.scramble(k < 20 ? k % 4 + 1 : E.MEGA ? 60 : 20).state, learn = k % 2, r = E.solve(s, { learn: learn });
    ok(name + ': mezcla válida', E.validate(s).ok);
    ok(name + ': se resuelve', r.ok, r.errors); if (!r.ok) continue;
    var st = r.lessons[0].before, stage = 0;
    r.lessons.forEach(function (l) {
      ok(name + ': cada lección empieza donde acaba la anterior', eq(st, l.before), l.title);
      ok(name + ': pasos en orden', l.stage >= stage, l.title); stage = l.stage;
      ok(name + ': título y texto completos', l.title && l.text && !/undefined|NaN|null/.test(JSON.stringify([l.title, l.text, l.groups])), l.title);
      ok(name + ': los bloques suman los movimientos', [].concat.apply([], l.groups.map(function (g) { return g.moves; })).join(' ') === l.moves.join(' '), l.title);
      st = E.applyAlg(st, l.moves.join(' '));
    });
    ok(name + ': termina resuelto', E.isSolved(st));
    tot += r.totalMoves; max = Math.max(max, r.totalMoves);
    if (k % 10 === 0) r.lessons.forEach(function (l) { ok(name + ': se puede retomar desde cualquier lección', E.solve(E.home(l.before), { learn: learn }).ok, l.title); });
    // una pegatina cambiada nunca se da por buena
    var bad = s.slice(), i = k % bad.length; bad[i] = E.FACES[(E.FACES.indexOf(bad[i]) + 1) % E.FACES.length]; ok(name + ': un color de más se detecta', !E.validate(bad).ok);
  }
  ok(name + ': no se alarga', max <= MAX[name], max);
  if (E.SHAPE) { // no hay fotos: se copia pieza a pieza
    for (k = 0; k < P; k++) {
      s = E.scramble(25).state; var c = E.solvedState();
      E.layout(s).slice().reverse().forEach(function (l) { c = E.put(c, l.slot, l.id, l.rot); });
      ok(name + ': copiar pieza a pieza llega al mismo estado', eq(c, s));
      var q = s.slice(), sl = k % E.SLOTS.length; ok(name + ': girar una sola pieza se detecta', !E.validate(E.spin(q, sl)).ok || E.PIECES[E.pieceAt(q, sl)].invisible, sl);
    }
    console.log(name, '| mezclas', N, '| media', Math.round(tot / N), 'giros, máx.', max, '|', Date.now() - t0, 'ms'); return;
  }
  var s0 = E.scramble(1).state, F = E.FACES.length, per = s0.length / F, turns = E.SIDES === 3 ? 3 : E.MEGA ? 5 : 4;
  for (k = 0; k < P; k++) {
    s = E.scramble(20).state;
    var a = E.arrange([].concat.apply([], shuffle(F).map(function (f) { return E.rotateFaceBlock(s, f, Math.floor(Math.random() * turns)).slice(f * per, f * per + per); })));
    if (a.many) many++;
    if (!eq(a.state, E.home(s))) { wrong++; ok(name + ': si se equivoca con las fotos, avisa', a.many); }
  }
  ok(name + ': fotos barajadas', wrong <= P * (name === 'duo' ? 0.35 : 0.08), wrong);
  console.log(name, '| mezclas', N, '| media', Math.round(tot / N), 'giros, máx.', max, '| fotos dudosas', many, 'mal', wrong, 'de', P, '|', Date.now() - t0, 'ms');
});
console.log(fails ? fails + ' FALLOS' : 'TODO OK'); process.exit(fails ? 1 : 0);
