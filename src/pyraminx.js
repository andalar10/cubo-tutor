/* Cubo Tutor — Pyraminx: modelo y solucionador por capas, con lecciones explicadas.
 * Puntas → centros de la base → aristas de la base → aristas de arriba en su sitio → aristas de arriba giradas.
 * Estado: 36 letras, caras F (delante), L (izquierda), R (derecha) y D (abajo), 9 por cara de arriba abajo y de izquierda a derecha.
 * Giros: U, L, R, B = la punta de arriba, izquierda, derecha y detrás con su capa; en minúscula, solo la puntita.
 * Requiere CuboPuzzle. window.CuboPyraminx / module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle.js'));
  else root.CuboPyraminx = factory(root.CuboPuzzle);
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';
  var q = Math.sqrt(2 / 3), r2 = Math.SQRT2 / 3;
  var V = { U: [0, 1, 0], L: [-q, -1 / 3, r2], R: [q, -1 / 3, r2], B: [0, -1 / 3, -2 * r2] };
  var FV = [['U', 'L', 'R'], ['U', 'B', 'L'], ['U', 'R', 'B'], ['B', 'R', 'L']]; // F L R D: vértices de arriba, izquierda y derecha de cada cara
  var HT = Math.sqrt(3) / 2, OY = (1 - HT) / 2;
  function pt(row, i) { return [0.5 + (i - row / 2) / 3, OY + row * HT / 3]; } // vértice i de la fila row de la malla
  var cells = [];
  [0, 1, 2].forEach(function (r) { for (var i = 0; i <= r; i++) { cells.push([pt(r, i), pt(r + 1, i + 1), pt(r + 1, i)]); if (i < r) cells.push([pt(r, i), pt(r, i + 1), pt(r + 1, i + 1)]); } });
  function sub(a, b) { return a.map(function (v, k) { return v - b[k]; }); }
  function add(a, b, k) { return a.map(function (v, i) { return v + b[i] * k; }); }
  var frames = FV.map(function (f) {
    var u = sub(V[f[2]], V[f[1]]), mid = add(V[f[1]], u, 0.5), v = sub(mid, V[f[0]]).map(function (x) { return x / HT; });
    return { o: add(add(V[f[0]], u, -0.5), v, -OY), u: u, v: v };
  });
  var mv = { y: { axis: V.U, deg: 120, min: -9 }, w: { axis: V.L, deg: 120, min: -9 } }; // w solo se usa por dentro, para probar posturas
  'ULRB'.split('').forEach(function (k) { mv[k] = { axis: V[k], deg: 120, min: 1 / 9 }; mv[k.toLowerCase()] = { axis: V[k], deg: 120, min: 5 / 9 }; });
  var E = P.make({ faces: 'FLRD', cells: cells, sides: 3, mid: [0.5, OY + HT * 2 / 3], frames: frames, moves: mv });
  E.POLY = true; E.NAMES = { F: 'verde', L: 'rojo', R: 'azul', D: 'amarillo' };
  E.scramble = function (n, rnd) {
    var s = E.scrambleWith(['U', 'L', 'R', 'B'], n, rnd), t = E.scrambleWith(['u', 'l', 'r', 'b'], 4, rnd).alg;
    return { state: E.applyAlg(s.state, t), alg: s.alg.concat(t) };
  };

  /* ------------------------------------------------------------------- piezas */
  // vértices, cada uno con sus tres pegatinas en sentido horario: la puntita y su centro
  var VN = ['U', 'L', 'R', 'B'], CELL_TIP = [0, 4, 8], CELL_AX = [2, 5, 7], TIPS = {}, AXIAL = {};
  VN.forEach(function (n) {
    var m0 = null; FV.forEach(function (f, i) { if (!m0 && f.indexOf(n) >= 0) m0 = [i, f.indexOf(n)]; });
    var t = m0[0] * 9 + CELL_TIP[m0[1]], a = m0[0] * 9 + CELL_AX[m0[1]], T = [t], X = [a], k = n.toLowerCase();
    T.push(E.track([t], k)[0]); T.push(E.track([T[1]], k)[0]); X.push(E.track([a], n)[0]); X.push(E.track([X[1]], n)[0]);
    TIPS[n] = T; AXIAL[n] = X;
  });
  function face(i) { return E.FACES[(i / 9) | 0]; }
  // aristas: FL y FR y LR arriba; las tres de la base
  var EDGES = {}, EN = ['UL', 'UR', 'UB', 'LR', 'RB', 'LB'];
  EN.forEach(function (n) {
    var out = [];
    FV.forEach(function (f, i) { var a = f.indexOf(n[0]), b = f.indexOf(n[1]); if (a >= 0 && b >= 0) out.push(i * 9 + { 1: 1, 2: 3, 3: 6 }[a + b]); });
    EDGES[n] = out;
  });
  var ECOL = {}, ECOLK = {}; EN.forEach(function (n) { ECOL[n] = EDGES[n].map(face); ECOLK[ECOL[n].slice().sort().join('')] = n; });
  function edgeAt(st, n) { return ECOLK[EDGES[n].map(function (i) { return st[i]; }).sort().join('')]; }
  function edgeOk(st, n) { return st[EDGES[n][0]] === ECOL[n][0] && st[EDGES[n][1]] === ECOL[n][1]; }
  function findEdge(st, id) { return EN.filter(function (n) { return edgeAt(st, n) === id; })[0]; }
  // colores de un vértice en sentido horario, sin importar por cuál se empieza
  function cyc(a) { var s = a.join('') + a.join(''), b = [s.slice(0, 3), s.slice(1, 4), s.slice(2, 5)].sort(); return b[0]; }
  var VCOL = {}; VN.forEach(function (n) { VCOL[cyc(AXIAL[n].map(face))] = n; });
  function axialAt(st, n) { return VCOL[cyc(AXIAL[n].map(function (i) { return st[i]; }))]; }
  function tipOk(st, n) { return st[TIPS[n][0]] === st[AXIAL[n][0]]; }

  var POST = E.postures(['y', 'w']);
  // postura de casa: arriba la punta sin amarillo y detrás la que no tiene verde
  E.home = function (st) {
    for (var i = 0; i < POST.length; i++) { var t = E.applySrc(st, POST[i].src); if (axialAt(t, 'U') === 'U' && axialAt(t, 'B') === 'B') return t; }
    return st.slice();
  };
  E.start = E.home;
  function parity(a) { var s = 0; a.forEach(function (x, i) { a.slice(i + 1).forEach(function (y) { if (x > y) s++; }); }); return s % 2; }
  E.validate = function (st0) {
    var e = E.count(st0); if (e.length) return { ok: false, errors: e };
    var st = E.home(st0), seen = {}, ids, flips = 0;
    if (VN.some(function (n) { return axialAt(st, n) !== n; })) e.push({ code: 'axialP' });
    if (VN.some(function (n) { return cyc(TIPS[n].map(function (i) { return st[i]; })) !== cyc(AXIAL[n].map(function (i) { return st[i]; })); })) e.push({ code: 'tipP' });
    ids = EN.map(function (n) { var id = edgeAt(st, n); if (id) seen[id] = 1; return id; });
    if (Object.keys(seen).length !== 6) e.push({ code: 'edgeP' });
    else {
      EN.forEach(function (n, k) { if (st[EDGES[n][0]] !== ECOL[ids[k]][0]) flips++; });
      if (flips % 2) e.push({ code: 'flip' });
      if (parity(ids.map(function (n) { return EN.indexOf(n); }))) e.push({ code: 'parity' });
    }
    return { ok: !e.length, errors: e };
  };
  function score(st) {
    var h = E.home(st), n = 0, seen = {};
    VN.forEach(function (v) { if (axialAt(h, v) === v) n++; if (axialAt(h, v) && cyc(TIPS[v].map(function (i) { return h[i]; })) === cyc(AXIAL[v].map(function (i) { return h[i]; }))) n++; });
    EN.forEach(function (x) { var id = edgeAt(h, x); if (id && !seen[id]) { seen[id] = 1; n++; } });
    return n;
  }
  // Algunos Pyraminx llevan los colores en espejo. mirror cambia las letras de izquierda y derecha: el mismo puzle con los nombres al revés.
  E.mirror = function (st) { return st.map(function (c) { return c === 'L' ? 'R' : c === 'R' ? 'L' : c; }); };
  // 4 fotos en cualquier orden y giro → puzle
  E.arrange = function (st0) {
    var best = null, homes = {};
    [st0, E.mirror(st0)].forEach(function (st, mir) {
      var faces = [0, 1, 2, 3].map(function (f) { return [0, 1, 2].map(function (t) { return E.rotateFaceBlock(st, f, t).slice(f * 9, f * 9 + 9); }); });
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
  var ALG = { cycle: "R' U' R U' R' U' R", cycle2: "R' U R U R' U R", flip: "R' L R L' U L' U' L" };
  var VES = { U: 'la de arriba', L: 'la de la izquierda', R: 'la de la derecha', B: 'la de detrás' };
  var T3 = [[], [''], ["'"]], WHERE = { UL: 'arriba, delante a la izquierda', UR: 'arriba, delante a la derecha', UB: 'arriba, detrás', LR: 'en la base, delante', RB: 'en la base, a la derecha', LB: 'en la base, a la izquierda' };
  function t3(k) { return T3.map(function (m) { return m.length ? [k + m[0]] : []; }); }
  function eName(S, id) { return ECOL[id].map(function (c) { return S.nm(c); }).join('-'); }

  function stage1(S) { // puntas
    var g = [], hl = [];
    VN.forEach(function (n) {
      if (tipOk(S.state, n)) return;
      var k = n.toLowerCase(), a = t3(k).filter(function (m) { return tipOk(E.applyAlg(S.state, m), n); })[0];
      hl = hl.concat(TIPS[n]); g.push({ label: 'Punta: ' + VES[n], alg: a, why: 'Gira solo la puntita, sin mover la capa de debajo, hasta que sus tres colores coincidan con los de la pieza que tiene pegada.' });
    });
    S.add(1, g.length ? 'Casa las puntas' : 'Las puntas ya están bien', 'Sujeta el Pyraminx con la punta que no tiene ' + S.nm('D') + ' arriba y la que no tiene ' + S.nm('F') + ' detrás. ' + (g.length ? 'Las puntas giran solas y no afectan a nada más: se dejan a juego y te olvidas de ellas.' : 'Las cuatro puntas coinciden con la pieza que tienen pegada.'), g, hl);
  }
  function stage2(S) { // centros de la base
    var g = [], hl = [];
    ['L', 'R', 'B'].forEach(function (n) {
      var low = AXIAL[n].filter(function (i) { return i >= 27; })[0];
      var a = t3(n).filter(function (m) { return E.applyAlg(S.state, m)[low] === 'D'; })[0];
      if (a.length) { g.push({ label: 'Gira ' + VES[n].replace('la de', 'la punta de'), alg: a, why: 'Gira la punta con toda su capa hasta que su ' + S.nm('D') + ' mire abajo.' }); hl = hl.concat(AXIAL[n]); }
    });
    S.add(2, g.length ? 'Pon el ' + S.nm('D') + ' abajo' : 'La base ya tiene sus centros', g.length ? 'Las tres puntas de abajo tienen un ' + S.nm('D') + ' cada una. Gíralas hasta que los tres miren abajo. Los otros colores quedan bien solos: cada cara ya sabe cuál es el suyo.' : 'Los tres centros ya tienen el ' + S.nm('D') + ' mirando abajo.', g, hl);
  }
  // sube el hueco, mete la arista, baja. slot delante (entre L y R)
  function trio(st, id) {
    var best = null;
    t3('U').forEach(function (u) { ['R', 'L'].forEach(function (X) { ['', "'"].forEach(function (x) { ['', "'"].forEach(function (m) {
      var a = u.concat(X + x, 'U' + m, X + (x ? '' : "'")), t = E.applyAlg(st, a);
      if (edgeAt(t, 'LR') !== id || !frontOk(t)) return;
      if (!best || a.length < best.all.length) best = { u: u, up: [X + x], mid: ['U' + m], down: [X + (x ? '' : "'")], all: a, X: X };
    }); }); }); });
    return best;
  }
  // la arista de delante de la base está bien si sus colores son los de los centros que toca
  function frontOk(st) { return st[EDGES.LR[0]] === st[AXIAL.L.filter(function (i) { return i < 9; })[0]] && st[EDGES.LR[1]] === 'D'; }
  var TO_FRONT = { LR: [], RB: ['y'], LB: ["y'"] };
  function baseIdOf(st) { return [st[AXIAL.L.filter(function (i) { return i < 9; })[0]], 'D'].sort().join(''); } // la arista que va delante
  function stage3(S) {
    for (var guard = 0; guard < 10; guard++) {
      var st = S.state, cand = [];
      Object.keys(TO_FRONT).forEach(function (slot) {
        var t = E.applyAlg(st, TO_FRONT[slot]); if (frontOk(t)) return;
        var id = ECOLK[baseIdOf(t)], at = findEdge(t, id), g = [], c = TO_FRONT[slot].length, sim = t;
        if (at[0] !== 'U') { // está en la base, mal puesta: primero se saca
          var y2 = TO_FRONT[at]; sim = E.applyAlg(t, y2); sim = E.applyAlg(sim, "R U R'"); var back = y2.length ? [y2[0] === 'y' ? "y'" : 'y'] : []; sim = E.applyAlg(sim, back);
          g.push({ slot: at, y: y2, back: back }); c += 6;
        }
        var tr = trio(sim, id); if (!tr) return;
        cand.push({ slot: slot, id: id, at: at, out: g[0], tr: tr, cost: c + tr.all.length });
      });
      if (!cand.length) break;
      var b = cand.sort(function (x, y) { return x.cost - y.cost; })[0], nm = eName(S, b.id), D = S.nm('D'), gs = [];
      gs.push({ label: 'Gira el Pyraminx: el hueco de la arista queda delante', alg: TO_FRONT[b.slot], why: 'La base sigue abajo. Solo cambia la cara que miras.' });
      if (b.out) {
        gs.push({ label: 'Pon delante la arista mal puesta', alg: b.out.y });
        gs.push({ label: "Sácala de la base (R U R')", alg: "R U R'", why: 'El mismo truco sirve para sacarla: sube el hueco, entra otra arista y ella se queda arriba.' });
        gs.push({ label: 'Vuelve a poner el hueco delante', alg: b.out.back });
      }
      if (S.isLearn('p3')) {
        gs.push({ label: 'Coloca la arista con la capa de arriba (' + b.tr.u.join(' ') + ')', alg: b.tr.u, why: 'Déjala donde la capa de arriba pueda meterla en el hueco cuando lo subas.' });
        gs.push({ label: 'Sube el hueco (' + b.tr.up[0] + ')', alg: b.tr.up, why: 'La punta de la ' + (b.tr.X === 'R' ? 'derecha' : 'izquierda') + ' gira y lleva el hueco de delante a la capa de arriba. La base se abre un momento.' });
        gs.push({ label: 'Mete la arista (' + b.tr.mid[0] + ')', alg: b.tr.mid, why: 'La capa de arriba lleva la arista justo al hueco que has subido.' });
        gs.push({ label: 'Baja (' + b.tr.down[0] + ')', alg: b.tr.down, why: 'Es el primer giro al revés: la base se cierra con la arista ya dentro y con el ' + D + ' abajo.' });
      } else gs.push({ label: 'Coloca, sube, mete y baja', alg: b.tr.all, why: 'El último giro deshace el de subir.' });
      S.add(3, 'Arista ' + nm, 'La arista ' + nm + ' está ' + WHERE[findEdge(st, b.id)] + '. Su sitio es la base, entre las dos puntas que tienen esos colores. ' + (b.out ? 'Está mal puesta: primero se saca y luego se mete bien.' : 'Se mete en tres tiempos: subir el hueco, meter la arista y bajar.'), gs, EDGES[findEdge(st, b.id)]);
    }
    if (['', 'y', "y'"].some(function (y) { return !frontOk(E.applyAlg(S.state, y)); })) throw new Error('base');
  }
  function topPlaced(st) { return ['UL', 'UR', 'UB'].filter(function (n) { return topId(st, n) === edgeAt(st, n); }); }
  function topId(st, n) { // la arista que toca en ese hueco, mirando los centros de las dos caras
    return ECOLK[EDGES[n].map(function (i) { var f = (i / 9) | 0; return st[f * 9 + 5]; }).sort().join('')];
  }
  function topFlipped(st) { return ['UL', 'UR', 'UB'].filter(function (n) { var i = EDGES[n][0]; return st[i] !== st[((i / 9) | 0) * 9 + 5]; }); }
  function stage4(S) {
    var a = t3('U').filter(function (m) { var t = E.applyAlg(S.state, m); return t[2] === t[5]; })[0];
    if (a.length) S.add(4, 'Alinea la punta de arriba', 'Gira la capa de arriba hasta que el centro de la punta tenga en cada cara el mismo color que los centros de abajo. Así ya puedes comparar las aristas.', [{ label: 'Gira la capa de arriba', alg: a, why: 'Ahora cada cara tiene sus tres centros del mismo color.' }], AXIAL.U);
    if (topPlaced(S.state).length === 3) return;
    var one = topPlaced(E.applyAlg(S.state, ALG.cycle)).length === 3, learn = S.isLearn('p4'), n = one || !learn ? 1 : 2, i;
    for (i = 0; i < n; i++) {
      var alg = !one && !learn ? ALG.cycle2 : ALG.cycle, m = E.parseAlg(alg), hl = EDGES.UL.concat(EDGES.UR, EDGES.UB);
      S.add(4, n === 2 ? 'Rota las aristas (' + (i + 1) + ' de 2)' : 'Rota las tres aristas', i ? 'Todavía no: las aristas han dado un paso y necesitan otro. Haz el mismo algoritmo otra vez, sin cambiar de cara.'
        : 'Ninguna arista de arriba está en su sitio: sus dos colores no son los de las dos caras que toca. Las tres tienen que rotar.' + (n === 2 ? ' Aquí hacen falta dos vueltas: si te gusta más hacer una sola, márcalo con «Ya lo domino» y verás la versión al revés.' : ' Con una vez basta.'),
        learn ? [
          { label: 'Primera parte (' + m.slice(0, 3).join(' ') + ')', alg: m.slice(0, 3), why: 'R se abre y se cierra, y en medio gira la capa de arriba. La base se abre un momento.' },
          { label: 'Segunda parte (' + m.slice(3).join(' ') + ')', alg: m.slice(3), why: 'Sigue el mismo ritmo: entre cada giro de R siempre va un U\'. Al acabar, la base vuelve a estar entera y las tres aristas de arriba han cambiado de sitio.' }]
          : [{ label: 'Rota las aristas', alg: alg, why: one ? 'R alterna y siempre U\'.' : 'El mismo algoritmo con los giros de arriba al revés: rota hacia el otro lado.' }], hl);
    }
    if (topPlaced(S.state).length !== 3) throw new Error('rotar');
  }
  function stage5(S) {
    if (E.isSolved(S.state)) return;
    var y = [[], ['y'], ["y'"]].filter(function (m) { return topFlipped(E.applyAlg(S.state, m)).join() === 'UL,UR'; })[0], m = E.parseAlg(ALG.flip), hl = [];
    if (!y) throw new Error('voltear');
    topFlipped(S.state).forEach(function (n) { hl = hl.concat(EDGES[n]); });
    S.add(5, 'Voltea las dos aristas', 'Hay dos aristas en su sitio pero del revés: los colores están cambiados de cara. Ponlas las dos delante, una a cada lado, con la buena detrás, y haz el algoritmo.', [{ label: 'Gira el Pyraminx: la arista buena, detrás', alg: y, why: 'Las dos del revés quedan en la cara que miras.' }].concat(S.isLearn('p5') ? [
      { label: 'Primera mitad (' + m.slice(0, 4).join(' ') + ')', alg: m.slice(0, 4), why: 'Derecha, izquierda, y las dos de vuelta. La base se desordena: es normal.' },
      { label: 'Segunda mitad (' + m.slice(4).join(' ') + ')', alg: m.slice(4), why: 'Arriba, izquierda, y las dos de vuelta. Con el último giro todo encaja y el Pyraminx queda resuelto.' }]
      : [{ label: 'Voltea las dos', alg: ALG.flip, why: 'No mueve nada más.' }]), hl);
  }
  E.solve = function (state, opts) { return P.run(E, state, opts, [stage1, stage2, stage3, stage4, stage5]); };

  /* --------------------------------------------------------------- el curso */
  E.ALG = ALG; E.LAST = 5; E.LEVEL = { 3: 'p3', 4: 'p4', 5: 'p5' };
  E.PARTS = { TIPS: TIPS, AXIAL: AXIAL, EDGES: EDGES, frontOk: frontOk };
  E.LABELS = (function () { var o = {}; VN.forEach(function (n) { AXIAL[n].forEach(function (i) { o[i] = n; }); }); return o; })();
  E.VIEW = { rx: -22, ry: -50, scale: 0.74, dy: 0.2 };
  var ND = { U: 'la punta de arriba', L: 'la punta de la izquierda', R: 'la punta de la derecha', B: 'la punta de detrás' };
  E.moveHow = function (t) {
    var b = t[0], inv = t[1] === "'", d = inv ? 'al revés que las agujas del reloj' : 'como las agujas del reloj';
    if (b === 'y') return 'Gira el Pyraminx entero, con la base abajo, hacia la ' + (inv ? 'derecha' : 'izquierda') + ': otra cara pasa a estar delante. No cambia la mezcla.';
    return b === b.toLowerCase() ? 'Gira solo ' + ND[b.toUpperCase()].replace('punta', 'puntita') + ', ' + d + ' mirándola de frente. La capa de debajo no se mueve.'
      : 'Gira ' + ND[b] + ' con su capa, un tercio de vuelta ' + d + ', mirando esa punta de frente.';
  };
  E.moveShort = function (t) {
    if (t[0] === 'y') return 'todo el Pyraminx hacia la ' + (t[1] ? 'derecha' : 'izquierda');
    var low = t[0] === t[0].toLowerCase(); return ND[t[0].toUpperCase()].replace('la punta', low ? 'solo la puntita' : 'la punta') + (low ? '' : ' con su capa') + (t[1] ? ', antihorario' : ', horario');
  };
  E.NOTATION = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'", 'u', 'y', "y'"];
  E.noteText = 'Cada letra es una punta: U arriba, L izquierda, R derecha y B detrás. En mayúscula giras la punta con su capa; en minúscula, solo la puntita. Sin nada es como las agujas del reloj, mirando la punta de frente. Con apóstrofo (R\'), al revés. Cada giro es un tercio de vuelta.';
  E.course = function (nm) {
    var D = nm('D');
    var tip = function (ok) { return ['F', 'F', 'F', 'F', '-', '-', '-', '-', '-'].map(function (x, i) { return i === 0 ? (ok ? 'F' : 'R') : i === 2 ? 'F' : '-'; }); };
    return [
      { n: 1, full: 'Puntas', short: 'Puntas', kind: { tag: 'Intuitivo', cls: 'int', line: 'Aquí no hay nada que memorizar: se razona con lo que ves.' }, memo: 'Cada punta gira sola. No puedes estropear nada.',
        why: 'Las cuatro puntitas giran sin mover el resto, así que se arreglan al principio y ya no hay que mirarlas.', how: ['Mira una punta y la pieza que tiene pegada debajo.', 'Gira solo la puntita hasta que los colores coincidan en las tres caras.', 'Repite con las cuatro.'],
        check: 'Las cuatro puntas tienen los mismos colores que la pieza que tienen pegada.', goal: 'Pon las cuatro puntas a juego con la pieza de al lado.', algs: [], pics: [[tip(false), 'Punta sin casar'], [tip(true), 'Punta casada']] },
      { n: 2, full: 'Centros de la base', short: 'Centros', kind: { tag: 'Intuitivo', cls: 'int', line: 'Como mucho, un giro por cada punta de abajo.' }, memo: 'Gira cada punta de abajo hasta que su ' + D + ' mire al suelo.',
        why: 'Las piezas pegadas a las puntas nunca cambian de sitio, solo giran. Son la referencia, como los centros del cubo: dicen de qué color es cada cara.', how: ['Sujeta el Pyraminx con la punta que no tiene ' + D + ' arriba.', 'Gira cada una de las otras tres puntas, con su capa, hasta que su ' + D + ' mire abajo.'],
        check: 'En la base se ven tres centros de color ' + D + '.', goal: 'Pon los tres centros de color ' + D + ' en la base.', algs: [], pics: [[['-', '-', 'D', '-', '-', 'D', '-', 'D', '-'], 'La base, vista desde abajo']] },
      { n: 3, full: 'Aristas de la base', short: 'Aristas base', kind: { tag: 'Entender', cls: 'und', line: 'Subir el hueco, meter la arista y bajar. Si entiendes el porqué, no se olvida.' }, memo: 'Entenderlo: subes el hueco, metes la arista girando arriba y lo bajas. El tercer giro es el primero al revés, y por eso la base se cierra.', chunks: [3],
        why: 'La base tiene tres aristas con ' + D + '. Se meten desde la capa de arriba sin estropear las que ya están.', how: ['Busca arriba una arista con ' + D + ' y mira su otro color.', 'Pon delante el hueco que le toca: el de la cara de ese color.', 'Sube el hueco girando la punta de la derecha o la de la izquierda.', 'Gira la capa de arriba para meter la arista y baja el hueco.', 'Si la arista está en la base pero mal puesta, el mismo truco la saca.'],
        check: 'La base es toda de color ' + D + ' y en cada cara la fila de abajo es de un solo color.', goal: 'Completa la base con sus tres aristas.', algs: [['Subir, meter, bajar', "R U' R'", 'Puede ser con R o con L, y el giro de arriba en un sentido o en otro, según dónde esté la arista.']] },
      { n: 4, full: 'Aristas de arriba: su sitio', short: 'Aristas (sitio)', kind: { tag: 'Memorizar', cls: 'mem', line: 'Este hay que aprenderlo de memoria, pero tiene ritmo: entre cada R, siempre un U\'.' }, memo: 'Memorizarlo por el ritmo: R\' · U\' · R · U\' · R\' · U\' · R. Los giros de R se alternan y el de arriba es siempre el mismo.', chunks: [3, 4],
        why: 'Con la base hecha solo quedan las tres aristas de arriba. Igual que en la última capa del cubo: primero cada pieza en su sitio y después se giran.', how: ['Gira la capa de arriba hasta que el centro de la punta coincida con los colores de las caras.', 'Mira las tres aristas de arriba: cada una debe tener los colores de las dos caras que toca, aunque estén del revés.', 'Si no están, haz el algoritmo una vez y mira otra vez. Como mucho, dos.'],
        check: 'Cada arista de arriba tiene los colores de las dos caras que toca, aunque estén del revés.', goal: 'Lleva las tres aristas de arriba a su sitio, aunque queden del revés.', algs: [['Rotar tres aristas', ALG.cycle, 'La base se abre y se cierra sola.']] },
      { n: 5, full: 'Aristas de arriba: su giro', short: 'Aristas (giro)', kind: { tag: 'Memorizar', cls: 'mem', line: 'Dos mitades de cuatro giros. Se hace una sola vez.' }, memo: 'Memorizarlo en dos mitades: R\' L R L\' (derecha, izquierda y de vuelta) y U L\' U\' L (arriba, izquierda y de vuelta).', chunks: [4, 4],
        why: 'Nunca hay una sola arista del revés: siempre son dos, o ninguna. El algoritmo da la vuelta a las dos a la vez.', how: ['Busca la arista que está bien y ponla detrás.', 'Las otras dos quedan delante, una a cada lado.', 'Haz el algoritmo una vez.'],
        check: 'El Pyraminx está resuelto.', goal: 'Da la vuelta a las dos aristas que están del revés.', algs: [['Voltear dos aristas', ALG.flip, 'No mueve nada más.']], pics: [[['-', 'L', 'F', 'R', '-', 'F', '-', 'F', '-'], 'Las dos del revés, delante']] }
    ];
  };
  return E;
});
