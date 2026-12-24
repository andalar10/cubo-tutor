/* Cubo Tutor — Pyraminx Duo: modelo y solucionador en dos pasos, con lecciones explicadas.
 * Puntas (intuitivo) → centros (un solo algoritmo de cuatro giros, una vez como mucho).
 * Estado: 16 letras, caras F (delante), L (izquierda), R (derecha) y D (abajo), 4 por cara: arriba, abajo izq., centro, abajo dcha.
 * Giros: U, L, R, B = una punta con los tres centros que la rodean, un tercio de vuelta. Las puntas nunca cambian de sitio.
 * Requiere CuboPuzzle y CuboPyraminx (comparte la geometría). window.CuboDuo / module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle.js'), require('./pyraminx.js'));
  else root.CuboDuo = factory(root.CuboPuzzle, root.CuboPyraminx);
})(typeof self !== 'undefined' ? self : this, function (P, PX) {
  'use strict';
  var HT = Math.sqrt(3) / 2, OY = (1 - HT) / 2, VN = ['U', 'L', 'R', 'B'], mv = { y: PX.MOVES.y, w: PX.MOVES.w };
  function pt(row, i) { return [0.5 + (i - row / 2) / 2, OY + row * HT / 2]; }
  VN.forEach(function (k) { mv[k] = { axis: PX.MOVES[k].axis, deg: 120, min: 0 }; });
  var E = P.make({ faces: 'FLRD', sides: 3, mid: PX.MID, frames: PX.FRAMES, moves: mv,
    cells: [[pt(0, 0), pt(1, 1), pt(1, 0)], [pt(1, 0), pt(2, 1), pt(2, 0)], [pt(1, 0), pt(1, 1), pt(2, 1)], [pt(1, 1), pt(2, 2), pt(2, 1)]] });
  E.POLY = true; E.NAMES = PX.NAMES; E.mirror = PX.mirror;
  E.scramble = function (n, rnd) { var s; do { s = E.scrambleWith(VN, n, rnd); } while (E.isSolved(s.state)); return s; };

  /* ------------------------------------------------------------------- piezas */
  // las tres pegatinas de cada punta, en sentido horario
  var CORNER = {}, FIRST = { U: 0, L: 1, R: 3, B: 5 }, CENTER = [2, 6, 10, 14], POST = E.postures(['y', 'w']);
  VN.forEach(function (n) { var a = FIRST[n], b = E.track([a], n)[0]; CORNER[n] = [a, b, E.track([b], n)[0]]; });
  function face(i) { return E.FACES[(i / 4) | 0]; }
  function cyc(a) { var s = a.join('') + a.join(''); return [s.slice(0, 3), s.slice(1, 4), s.slice(2, 5)].sort()[0]; }
  function colors(st, n) { return CORNER[n].map(function (i) { return st[i]; }); }
  var VCOL = {}; VN.forEach(function (n) { VCOL[cyc(CORNER[n].map(face))] = n; });
  function cornerAt(st, n) { return VCOL[cyc(colors(st, n))]; }
  function twist(st, n) { return CORNER[n].map(face).indexOf(st[CORNER[n][0]]); } // giros horarios que lleva dados la punta
  // postura de casa: arriba la punta sin amarillo y detrás la que no tiene verde
  E.home = function (st) {
    for (var i = 0; i < POST.length; i++) { var t = E.applySrc(st, POST[i].src); if (cornerAt(t, 'U') === 'U' && cornerAt(t, 'B') === 'B') return t; }
    return st.slice();
  };
  E.start = E.home;
  function untwist(st) { var out = []; VN.forEach(function (n) { var k = twist(st, n); if (k) out.push({ n: n, m: turnBack(st, n) }); }); return out; }
  function turnBack(st, n) { return st[CORNER[n][0]] === face(CORNER[n][1]) ? n : n + "'"; } // la pegatina que va una cara más allá llega con un giro horario
  function swapY(st) { return [[], ['y'], ["y'"]].filter(function (y) { return E.isSolved(E.applyAlg(E.applyAlg(st, y), ALG.swap)); })[0]; }
  E.validate = function (st0) {
    var e = E.count(st0); if (e.length) return { ok: false, errors: e };
    var st = E.home(st0), seen = {};
    if (VN.some(function (n) { return cornerAt(st, n) !== n; })) e.push({ code: 'axialP' });
    CENTER.forEach(function (i) { seen[st[i]] = 1; }); if (Object.keys(seen).length !== 4) e.push({ code: 'centersD' });
    if (!e.length) { untwist(st).forEach(function (x) { st = E.applyAlg(st, x.m); }); if (!E.isSolved(st) && !swapY(st)) e.push({ code: 'centersDswap' }); }
    return { ok: !e.length, errors: e };
  };
  function score(st) { var h = E.home(st), s = {}; CENTER.forEach(function (i) { s[h[i]] = 1; }); return Object.keys(s).length + 2 * VN.filter(function (n) { return cornerAt(h, n) === n; }).length; }
  // 4 fotos en cualquier orden y giro → puzle
  E.arrange = function (st0) {
    var best = null, homes = {};
    [st0, E.mirror(st0)].forEach(function (st, mir) {
      var faces = [0, 1, 2, 3].map(function (f) { return [0, 1, 2].map(function (t) { return E.rotateFaceBlock(st, f, t).slice(f * 4, f * 4 + 4); }); });
      [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]].forEach(function (o, oi) {
        for (var t = 0; t < 27; t++) {
          var ts = [t % 3, ((t / 3) | 0) % 3, (t / 9) | 0], s = faces[0][0]; o.forEach(function (f, k) { s = s.concat(faces[f][ts[k]]); });
          var ok = E.validate(s).ok, sc = ok ? 99 : score(s), cost = (oi ? 2 : 0) + ts.filter(Boolean).length + mir * 0.5;
          if (ok) homes[E.home(s).join('') + mir] = 1;
          if (!best || sc > best.sc || (sc === best.sc && cost < best.cost)) best = { sc: sc, cost: cost, state: s, exact: ok, mirror: !!mir };
        }
      });
    });
    best.state = E.home(best.state); best.many = Object.keys(homes).length > 1; return best;
  };

  /* ---------------------------------------------------------------- lecciones */
  var ALG = { swap: "R' L R L'" }, VES = { U: 'la de arriba', L: 'la de la izquierda', R: 'la de la derecha', B: 'la de detrás' };
  function stage1(S) {
    var D = S.nm('D'), todo = untwist(S.state);
    ['L', 'R', 'B', 'U'].forEach(function (n) {
      var x = todo.filter(function (t) { return t.n === n; })[0]; if (!x) return;
      S.add(1, 'Punta: ' + VES[n], n === 'U' ? 'La punta de arriba no tiene ' + D + '. Gírala hasta que cada uno de sus tres colores coincida con las puntas de abajo de esa cara.'
        : 'La punta' + VES[n].slice(2) + ' tiene que girar hasta que su ' + D + ' mire al suelo.',
        [{ label: 'Gira la punta' + VES[n].slice(2) + ' (' + x.m + ')', alg: x.m, why: 'Con la punta giran también los tres centros de alrededor. No importa: los centros vienen después. Las otras tres puntas no se mueven.' }], CORNER[n]);
    });
  }
  function stage2(S) {
    if (E.isSolved(S.state)) return;
    var y = swapY(S.state), m = E.parseAlg(ALG.swap), base = S.state[14]; if (!y) throw new Error('centros');
    S.add(2, 'Cambia los centros por parejas', 'Los cuatro centros están cambiados de dos en dos. Mira el centro de la base: es de color ' + S.nm(base) + '. Pon delante la cara que tiene las puntas de color ' + S.nm(base) + ' y haz el algoritmo una vez.',
      [{ label: 'Gira el Pyraminx Duo: las puntas de color ' + S.nm(base) + ', delante', alg: y, why: 'Así las parejas quedan en su sitio: delante con la base, y derecha con izquierda.' }].concat(S.isLearn('d2') ? [
        { label: 'Ida (' + m.slice(0, 2).join(' ') + ')', alg: m.slice(0, 2), why: 'La derecha al revés y la izquierda del derecho. Las puntas se desordenan un momento.' },
        { label: 'Vuelta (' + m.slice(2).join(' ') + ')', alg: m.slice(2), why: 'Los mismos dos giros, deshechos en el mismo orden. Las puntas vuelven a su sitio y los centros quedan cambiados.' }]
        : [{ label: 'El algoritmo', alg: ALG.swap, why: 'Las puntas vuelven a su sitio.' }]), CENTER);
  }
  E.solve = function (state, opts) { return P.run(E, state, opts, [stage1, stage2]); };

  /* --------------------------------------------------------------- el curso */
  E.ALG = ALG; E.LAST = 2; E.LEVEL = { 2: 'd2' }; E.PARTS = { CORNER: CORNER, CENTER: CENTER };
  E.LABELS = (function () { var o = {}; VN.forEach(function (n) { CORNER[n].forEach(function (i) { o[i] = n; }); }); return o; })();
  E.VIEW = { rx: -22, ry: -50, scale: 0.74, dy: 0.2 };
  var ND = { U: 'la punta de arriba', L: 'la punta de la izquierda', R: 'la punta de la derecha', B: 'la punta de detrás' };
  E.moveHow = function (t) {
    var inv = t[1] === "'";
    if (t[0] === 'y') return 'Gira el Pyraminx Duo entero, con la base abajo, hacia la ' + (inv ? 'derecha' : 'izquierda') + ': otra cara pasa a estar delante. No cambia la mezcla.';
    return 'Gira ' + ND[t[0]] + ', con los tres centros que la rodean, un tercio de vuelta ' + (inv ? 'al revés que las agujas del reloj' : 'como las agujas del reloj') + ', mirando esa punta de frente.';
  };
  E.moveShort = function (t) { return t[0] === 'y' ? 'todo el Pyraminx Duo hacia la ' + (t[1] ? 'derecha' : 'izquierda') : ND[t[0]] + (t[1] ? ', antihorario' : ', horario'); };
  E.NOTATION = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'", 'y', "y'"];
  E.noteText = 'Cada letra es una punta: U arriba, L izquierda, R derecha y B detrás. Al girarla se mueven también los tres centros que la rodean. Sin nada es como las agujas del reloj, mirando la punta de frente. Con apóstrofo (R\'), al revés. Cada giro es un tercio de vuelta.';
  E.wholeText = 'La y en cursiva gira el Pyraminx Duo entero: cambia la cara que miras, pero no la mezcla.';
  E.course = function (nm) {
    var D = nm('D');
    return [
      { n: 1, full: 'Puntas', short: 'Puntas', kind: { tag: 'Intuitivo', cls: 'int', line: 'Como mucho, un giro por cada punta.' }, memo: 'Las puntas solo giran sobre sí mismas. No puedes estropear una al girar otra.',
        why: 'Las cuatro puntas nunca cambian de sitio, solo giran. Son la referencia, como los centros del cubo: dicen de qué color es cada cara.',
        how: ['Sujétalo con la punta que no tiene ' + D + ' arriba.', 'Gira cada una de las tres puntas de abajo hasta que su ' + D + ' mire al suelo.', 'Gira la de arriba hasta que sus colores coincidan con los de las puntas de abajo en cada cara.'],
        check: 'En cada cara, las tres puntas son del mismo color. Los centros todavía pueden no coincidir.', goal: 'Gira las cuatro puntas hasta que cada cara tenga las tres del mismo color.', algs: [], pics: [[['F', 'F', '-', 'F'], 'Cada cara, así']] },
      { n: 2, full: 'Centros', short: 'Centros', kind: { tag: 'Memorizar', cls: 'mem', line: 'El único algoritmo, y son cuatro giros. Se hace una sola vez.' }, memo: 'Memorizarlo: R\' L · R L\'. Derecha, izquierda, y las dos de vuelta. Es el mismo del Skewb y la primera mitad del último del Pyraminx.', chunks: [2, 2],
        why: 'Con las puntas bien, los centros o están todos bien o están cambiados de dos en dos. No hay más casos, y por eso basta con un algoritmo.',
        how: ['Si los centros coinciden con sus puntas, ya está resuelto.', 'Si no, mira de qué color es el centro de la base.', 'Pon delante la cara que tiene las puntas de ese color.', 'Haz el algoritmo una vez.'],
        check: 'Cada cara es de un solo color: el Pyraminx Duo está resuelto.', goal: 'Cambia los centros de sitio sin mover las puntas.', algs: [['Cambiar dos parejas', ALG.swap, 'Delante con la base, y derecha con izquierda.']], pics: [[['F', 'F', 'D', 'F'], 'Delante'], [['D', 'D', 'F', 'D'], 'La base']] }
    ];
  };
  return E;
});
