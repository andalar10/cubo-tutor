/* Cubo Tutor — cubo 2x2: es un 3x3 que solo tiene esquinas, así que se resuelve con los tres pasos de esquinas del 3x3 y sus mismos algoritmos.
 * No tiene centros: la referencia es la primera esquina blanca y, en la última capa, la capa de abajo ya hecha.
 * Estado: 24 letras, caras URFDLB, 4 por cara (fila*2 + columna). Requiere CuboPuzzle. window.CuboSolver2 / module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle.js'), require('./solver.js'));
  else root.CuboSolver2 = factory(root.CuboPuzzle, root.CuboSolver);
})(typeof self !== 'undefined' ? self : this, function (P, CS) {
  'use strict';
  var h = 0.5, mv = Object.assign({}, P.WHOLE), AX = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  Object.keys(AX).forEach(function (f) { mv[f] = { axis: AX[f], deg: 90, min: 0 }; });
  function sq(x, y) { return [[x, y], [x + h, y], [x + h, y + h], [x, y + h]]; }
  var E = P.corners(P.make({ faces: 'URFDLB', cells: [sq(0, 0), sq(h, 0), sq(0, h), sq(h, h)], sides: 4, mid: [h, h], frames: P.CUBE_FRAMES, moves: mv }), [0, 1, 2, 3]);
  // para el cubo 3D de siempre: centro de cada piececita y cara de cada pegatina
  E.N = 2;
  E.NRM = E.PTS.map(function (_, i) { return AX['URFDLB'[(i / 4) | 0]]; });
  E.POS = E.PTS.map(function (p) { return p.map(function (v) { return v < 0 ? -h : h; }); });
  E.scramble = function (n, rnd) { return E.scrambleWith(['U', 'R', 'F'], n, rnd); };
  E.validate = function (st) { var e = E.count(st); if (!e.length) e = E.cornerErrors(st); return { ok: !e.length, errors: e }; };

  var ALG = { cornerIn: CS.ALG.cornerIn, corners: CS.ALG.yellowCorners, twist: CS.ALG.yellowTwist };
  var Y = [[], ['y'], ['y2'], ["y'"]], U = [[], ['U'], ['U2'], ["U'"]], D = [[], ['D'], ['D2'], ["D'"]];
  var UP = ['delante a la derecha', 'delante a la izquierda', 'detrás a la izquierda', 'detrás a la derecha'];
  function name(S, id) { return P.CORNER_COL[id].map(function (c) { return S.nm(c); }).join('-'); }
  function facelets(st, id) { return E.CORNERS[E.cornerPos(st, id)]; }
  function good(st, p) { var c = E.cornerId(st, p); return c[0] < 4 && c[1] === 0; }
  // esquinas blancas bien puestas respecto a la de referencia, que está arriba con el blanco arriba
  function slotOf(st, ref, id) { return (E.cornerPos(st, ref) + id - ref + 8) % 4; }
  function placed(st, ref) { return [0, 1, 2, 3].filter(function (id) { var p = E.cornerPos(st, id); return p === slotOf(st, ref, id) && good(st, p); }); }

  /* ------------------------------------------------ paso 1: la capa blanca */
  function stage1(S) {
    var W = S.nm('U'), best = null;
    E.ROTS.forEach(function (r) {
      var t = E.applySrc(S.state, r.src);
      for (var p = 0; p < 4; p++) if (good(t, p)) {
        var ref = E.cornerId(t, p)[0], n = placed(t, ref).length, sc = n * 10 - r.moves.length * 2 - (p ? 1 : 0);
        if (!best || sc > best.sc) best = { sc: sc, n: n, ref: ref, moves: r.moves };
      }
    });
    var ref = best.ref, t0 = E.applyAlg(S.state, best.moves), ok = placed(t0, ref), hl = [];
    ok.forEach(function (id) { hl = hl.concat(facelets(S.state, id)); });
    S.add(1, ok.length > 1 ? 'Esquinas que ya están bien' : 'Elige la primera esquina',
      (ok.length > 1 ? 'Ya tienes ' + ok.length + ' esquinas blancas bien puestas entre sí: ' + P.joinEs(ok.map(function (id) { return name(S, id); })) + '. Las respetaremos. '
        : 'En el 2x2 no hay centros, así que la primera esquina manda: la ' + name(S, ref) + ' ya está bien por definición y las demás se colocan mirando a ella. ') +
      (best.moves.length ? 'Sujeta el cubo con su ' + W + ' mirando arriba.' : 'Ya la tienes con el ' + W + ' arriba.'),
      [{ label: 'Gira el cubo entero: el ' + W + ' de esa esquina, arriba', alg: best.moves, why: 'Solo cambias cómo lo sujetas, no la mezcla.' }], hl);
    for (var guard = 0; guard < 12; guard++) {
      var st = S.state, okNow = placed(st, ref), todo = [0, 1, 2, 3].filter(function (id) { return okNow.indexOf(id) < 0; });
      if (!todo.length) break;
      // primero las que están abajo; entre ellas, la que menos ciclos necesita
      var plans = todo.map(function (id) { return plan(S, st, ref, id); }).sort(function (a, b) { return a.cost - b.cost; });
      S.add(1, 'Esquina ' + name(S, plans[0].id), plans[0].text, plans[0].groups, facelets(st, plans[0].id));
    }
    S.add(1, 'Voltea el cubo', 'La capa ' + (W === 'blanco' ? 'blanca' : 'de color ' + W) + ' está hecha. Voltea el cubo para trabajar en la otra: el ' + S.nm('D') + ' queda arriba.', [{ label: 'Voltea el cubo entero', alg: 'x2' }]);
  }
  function plan(S, st, ref, id) {
    var W = S.nm('U'), nmc = name(S, id), groups = [], p = E.cornerPos(st, id), sim = st, cost = p < 4 ? 20 : 0;
    function push(label, alg, why) { if (alg.length) { groups.push({ label: label, alg: alg, why: why }); sim = E.applyAlg(sim, alg); } }
    var text = 'La esquina ' + nmc + ' está ' + P.CORNER_ES[p] + '. ';
    if (p < 4) {
      text += p === slotOf(st, ref, id) ? 'Es su hueco, pero está girada: primero se saca. ' : 'No es su hueco: primero se saca. ';
      push('Gira el cubo: pon la esquina arriba, delante a la derecha', Y.filter(function (y) { return E.cornerPos(E.applyAlg(sim, y), id) === 0; })[0]);
      push('Sácala de arriba', CS.parseAlg(ALG.cornerIn), 'La bajamos a la capa de abajo para poder colocarla debajo de su hueco.');
    }
    push('Gira el cubo: su hueco debe quedar arriba, delante a la derecha', Y.filter(function (y) { return slotOf(E.applyAlg(sim, y), ref, id) === 0; })[0], 'Su hueco se encuentra mirando los colores de las esquinas que ya están bien: los lados que se tocan tienen que ser del mismo color.');
    push('Gira la capa de abajo: la esquina justo debajo de su hueco', D.filter(function (d) { return E.cornerPos(E.applyAlg(sim, d), id) === 4; })[0]);
    var side = { 0: 'abajo', 1: 'hacia delante', 2: 'a la derecha' }[E.cornerId(sim, 4)[1]], n = 0, cyc = [];
    while (!(E.cornerPos(sim, id) === 0 && good(sim, 0))) { if (++n > 5) throw new Error('capa blanca'); sim = E.applyAlg(sim, ALG.cornerIn); cyc.push(sim); }
    text += 'Se pone justo debajo de su hueco y se sube repitiendo R\' D\' R D' + (n > 1 ? ' (aquí ' + n + ' veces)' : '') + ', hasta que el ' + W + ' mire arriba.';
    if (S.isLearn(2)) cyc.forEach(function (s, k) {
      groups.push({ label: 'Ciclo ' + (k + 1) + ' de ' + n + ": R' D' R D", alg: ALG.cornerIn, why: (k ? '' : 'Bajo su hueco, el ' + W + ' mira ' + side + '. Eso decide cuántas veces se repite. ') + (k === n - 1 ? 'Al acabar, la esquina está en su hueco con el ' + W + ' arriba. Comprueba que los colores de los lados son iguales a los de sus vecinas.' : 'La esquina ha quedado ' + P.CORNER_ES[E.cornerPos(s, id)] + '. Aún no está bien: haz otro ciclo sin cambiar nada.') });
    });
    else groups.push({ label: "Repite R' D' R D " + n + (n === 1 ? ' vez' : ' veces'), alg: cyc.map(function () { return ALG.cornerIn; }).join(' '), why: 'El ciclo sube la esquina a su hueco y la va girando. No te pares a mitad.' });
    return { id: id, text: text, groups: groups, cost: cost + n * 4 + groups.length };
  }

  /* ------------------------------ paso 2: esquinas de arriba en su sitio */
  function inPlace(st, p) { // la de arriba comparte los dos colores de los lados con la que tiene debajo
    var a = P.CORNER_COL[E.cornerId(st, p)[0]], b = P.CORNER_COL[E.cornerId(st, p + 4)[0]];
    return a.filter(function (c) { return b.indexOf(c) >= 0; }).length === 2;
  }
  function inPlaceList(st) { return [0, 1, 2, 3].filter(function (p) { return inPlace(st, p); }); }
  function stage2(S) {
    var opts = [], fr = [{ st: S.state, seq: [] }], seq = null, i, d;
    U.forEach(function (u) { Y.forEach(function (y) { opts.push({ u: u, y: y, all: u.concat(y) }); }); });
    opts.sort(function (a, b) { return a.all.length - b.all.length || a.u.length - b.u.length; });
    var direct = U.filter(function (u) { return inPlaceList(E.applyAlg(S.state, u)).length === 4; })[0];
    if (direct) {
      if (direct.length) S.add(2, 'Alinea la capa de arriba', 'Las cuatro esquinas de arriba ya van en buen orden: solo hay que girar la capa hasta que cada una coincida con la que tiene debajo.', [{ label: 'Gira la capa de arriba', alg: direct }], topStickers());
      return;
    }
    for (d = 1; d <= 2 && !seq; d++) {
      var nx = [];
      for (i = 0; i < fr.length && !seq; i++) for (var o = 0; o < opts.length; o++) {
        var t = E.applyAlg(fr[i].st, opts[o].all.concat(CS.parseAlg(ALG.corners))), s = fr[i].seq.concat(opts[o]);
        if (inPlaceList(t).length === 4) { seq = s; break; }
        nx.push({ st: t, seq: s });
      }
      fr = nx;
    }
    if (!seq) throw new Error('esquinas: sin solución');
    seq.forEach(function (pre, idx) {
      var st = S.state, n0 = inPlaceList(st).length, s1 = E.applyAlg(st, pre.u), ok = inPlaceList(s1), s2 = E.applyAlg(s1, pre.y), pos = inPlaceList(s2), hl = [], groups = [];
      if (ok.length === 1) hl = E.track(E.CORNERS[ok[0]], CS.invertAlg(pre.u));
      var text = (idx ? 'Todavía no están las cuatro. ' : 'Una esquina está en su sitio si sus dos colores de los lados son los de la esquina que tiene justo debajo, aunque esté girada. ') +
        (ok.length === 1 ? (n0 === 1 && !pre.u.length ? 'Ahora mismo solo hay una en su sitio, que es lo que buscas.' : 'Gira la capa de arriba hasta que haya solo una en su sitio.') + ' Ponla arriba, ' + UP[pos[0]] + ', y haz el algoritmo: las otras tres rotan.'
          : 'Por mucho que gires la capa de arriba, nunca hay solo una en su sitio. Haz el algoritmo una vez desde cualquier lado y vuelve a mirar.');
      groups.push({ label: 'Gira la capa de arriba: solo una esquina en su sitio', alg: pre.u, why: 'Si hay dos en su sitio, no sirve: sigue girando. En el 2x2 no hay centros que fijen la capa de arriba, por eso este giro va antes que el algoritmo.' });
      groups.push({ label: 'Gira el cubo: la esquina buena, ' + (pos.length === 1 ? UP[pos[0]] : 'a su posición'), alg: pre.y });
      if (S.isLearn(6)) {
        var m = CS.parseAlg(ALG.corners);
        groups.push({ label: 'Primera mitad (' + m.slice(0, 4).join(' ') + ')', alg: m.slice(0, 4), why: 'Es el mismo algoritmo que en el 3x3: rota tres esquinas y deja una fija.' + (ok.length === 1 ? ' La fija es la buena, la de ' + UP[pos[0]] + '.' : '') });
        groups.push({ label: 'Segunda mitad (' + m.slice(4).join(' ') + ')', alg: m.slice(4), why: 'Es la primera mitad con los giros de R y de L al revés. Al terminar, vuelve a mirar cuántas esquinas están en su sitio.' });
      } else groups.push({ label: 'Algoritmo de las esquinas', alg: ALG.corners, why: 'Rota tres esquinas y deja fija la de ' + (pos.length === 1 ? UP[pos[0]] : 'su posición') + '.' });
      S.add(2, 'Esquinas de arriba en su sitio', text, groups, hl);
    });
  }
  function topStickers() { return [0, 1, 2, 3]; }

  /* ------------------------------------- paso 3: girar las esquinas de arriba */
  function stage3(S) {
    var Yc = S.nm('D'), sim = S.state, les = [], i;
    if (E.isSolved(sim)) return;
    for (i = 0; i < 4; i++) {
      var g = [], n = 0, cyc = [];
      while (sim[3] !== 'D') { if (++n > 5) throw new Error('giro'); sim = E.applyAlg(sim, ALG.twist); cyc.push(1); }
      if (n && S.isLearn(7)) cyc.forEach(function (_, k) {
        g.push({ label: 'Ciclo ' + (k + 1) + ' de ' + n + ": R' D' R D", alg: ALG.twist, why: (k ? '' : 'La esquina gira sobre sí misma con cada ciclo (aquí ' + n + (n === 1 ? ' vez' : ' veces') + '). La capa de abajo se desordena: es normal. ') + (k === n - 1 ? 'Su ' + Yc + ' ya mira arriba. Esta esquina está lista.' : 'Su ' + Yc + ' todavía no mira arriba: haz otro ciclo.') });
      });
      else if (n) g.push({ label: "Repite R' D' R D " + n + (n === 1 ? ' vez' : ' veces') + ' hasta que el ' + Yc + ' mire arriba', alg: cyc.map(function () { return ALG.twist; }).join(' '), why: 'No cambies de esquina hasta terminarla.' });
      g.push({ label: 'Gira solo la capa de arriba para traer la siguiente esquina', alg: 'U' }); sim = E.applyAlg(sim, 'U');
      les.push({ n: n, g: g });
    }
    les.forEach(function (l, k) {
      S.add(3, 'Esquina ' + (k + 1) + ' de 4' + (l.n ? '' : ' (ya orientada)'), k === 0
        ? 'Último paso. La esquina que se arregla es siempre la de arriba, delante a la derecha: repite R\' D\' R D hasta que su ' + Yc + ' mire arriba. Después gira solo la capa de arriba para traer la siguiente. IMPORTANTE: no gires el cubo entero. La capa de abajo se verá desordenada y se arregla sola al terminar.'
        : l.n ? 'Sigue con la siguiente esquina. No gires el cubo entero.' : 'Esta ya está orientada: pasa a la siguiente girando la capa de arriba.', l.g, E.CORNERS[0]);
    });
    if (!E.isSolved(S.state)) {
      var fin = null; U.forEach(function (u) { D.forEach(function (d) { if (!fin && E.isSolved(E.applyAlg(S.state, u.concat(d)))) fin = [u, d]; }); });
      if (!fin) throw new Error('ajuste final');
      S.add(3, 'Último ajuste', 'Las piezas ya están bien: solo falta alinear las capas.', [{ label: 'Gira la capa de arriba', alg: fin[0] }, { label: 'Gira la capa de abajo', alg: fin[1] }]);
    }
  }
  E.solve = function (state, opts) { return P.run(E, state, opts, [stage1, stage2, stage3]); };

  /* --------------------------------------------------------------- el curso */
  E.ALG = ALG; E.LAST = 3; E.LEVEL = { 1: 2, 2: 6, 3: 7 }; // qué paso del 3x3 es cada uno: comparten «Ya lo domino»
  E.inPlaceList = inPlaceList;
  E.course = function (nm) {
    var W = nm('U'), Yc = nm('D');
    return [
      { n: 1, full: 'Capa blanca', short: 'Capa blanca', kind: { tag: 'Entender', cls: 'und', line: 'El paso 2 del 3x3. Una receta corta que se repite.' }, memo: 'Entenderlo: el ciclo R\' D\' R D sube la esquina a su hueco y la va girando.', chunks: [4],
        why: 'El 2x2 es un 3x3 sin centros ni aristas: solo tiene las 8 esquinas. Sin centros no hay un sitio fijo para cada color, así que la primera esquina que eliges marca dónde va todo lo demás.',
        how: ['Elige una esquina con ' + W + ' y sujeta el cubo con ese ' + W + ' arriba. Esa ya está bien.', 'Busca otra esquina con ' + W + '. Su hueco está al lado de la que comparte color con ella: los lados que se tocan son del mismo color.', 'Ponla justo debajo de su hueco, delante a la derecha.', 'Repite R\' D\' R D hasta que el ' + W + ' mire arriba (1, 3 o 5 veces).'],
        check: 'La cara de arriba es toda de color ' + W + ' y en cada lado las dos pegatinas de arriba son iguales.', goal: 'Completa la capa del ' + W + ': las 4 esquinas, con los lados a juego.', algs: [['Subir la esquina', ALG.cornerIn, 'Repítelo hasta que el ' + W + ' mire arriba.']] },
      { n: 2, full: 'Esquinas de arriba: su sitio', short: 'Esquinas (sitio)', kind: { tag: 'Memorizar', cls: 'mem', line: 'El mismo algoritmo del paso 6 del 3x3. Si ya te lo sabes, no hay nada nuevo que memorizar.' }, memo: 'Memorizarlo en dos mitades de 4 giros. La segunda es la primera con los giros de R y de L al revés.', chunks: [4, 4],
        why: 'Primero cada esquina en su hueco, aunque esté girada, y luego se giran. Es lo mismo que en el 3x3, con una diferencia: como no hay centros, la capa de arriba puede estar girada y hay que buscar tú su posición buena.',
        how: ['Mira cada esquina de arriba y la que tiene debajo: está en su sitio si los dos colores de los lados son los mismos, aunque estén en otro orden.', 'Gira la capa de arriba hasta que haya solo una en su sitio.', 'Pon esa esquina arriba, delante a la derecha, y haz el algoritmo.', 'Si nunca hay solo una, haz el algoritmo una vez y vuelve a mirar.'],
        check: 'Las 4 esquinas de arriba comparten los colores de los lados con la que tienen debajo.', goal: 'Lleva cada esquina de arriba a su sitio, aunque aún esté girada.', algs: [['Esquinas de sitio', ALG.corners, 'Rota 3 esquinas y deja una fija.']] },
      { n: 3, full: 'Esquinas de arriba: su giro', short: 'Esquinas (giro)', kind: { tag: 'Entender', cls: 'und', line: 'El paso 7 del 3x3, igual. Es el ciclo del paso 1 otra vez.' }, memo: 'Entenderlo: R\' D\' R D gira una esquina sobre sí misma. Se repite hasta que el ' + Yc + ' mire arriba.', chunks: [4],
        why: 'Solo queda girar cada esquina. El ciclo gira una y desordena la capa de abajo un momento: al acabar la última, todo vuelve a su sitio.',
        how: ['La esquina que se arregla es siempre la de arriba, delante a la derecha.', 'Repite el ciclo hasta que su ' + Yc + ' mire arriba.', 'Gira SOLO la capa de arriba para traer la siguiente. No gires el cubo entero.', 'Al terminar la cuarta, un último giro alinea las capas.'],
        check: 'Las 4 esquinas tienen el ' + Yc + ' arriba y el cubo está resuelto.', goal: 'Gira cada esquina hasta que su ' + Yc + ' mire arriba.', algs: [['Orientar esquina', ALG.twist, 'Repítelo hasta que el ' + Yc + ' mire arriba; luego gira solo U.']] }
    ];
  };
  return E;
});
