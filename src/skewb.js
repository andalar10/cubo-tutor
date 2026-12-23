/* Cubo Tutor — Skewb: modelo y solucionador en tres pasos, con lecciones explicadas.
 * Capa blanca (intuitiva) → esquinas amarillas (un algoritmo de 4 giros) → centros (el mismo algoritmo, repetido).
 * Estado: 30 letras, caras URFDLB, 5 por cara: esquina arriba izq., arriba dcha., centro, abajo izq., abajo dcha.
 * Giros: cada letra es una esquina que arrastra medio cubo un tercio de vuelta. R y L, las de arriba delante; r y l, las de abajo delante; b, abajo detrás a la derecha.
 * Requiere CuboPuzzle. window.CuboSkewb / module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle.js'));
  else root.CuboSkewb = factory(root.CuboPuzzle);
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';
  var h = 0.5, mv = Object.assign({}, P.WHOLE), TURNS = { R: [1, 1, 1], L: [-1, 1, 1], r: [1, -1, 1], l: [-1, -1, 1], b: [1, -1, -1] };
  Object.keys(TURNS).forEach(function (k) { mv[k] = { axis: TURNS[k], deg: 120, min: 0 }; });
  var E = P.corners(P.make({
    faces: 'URFDLB', sides: 4, mid: [h, h], frames: P.CUBE_FRAMES, moves: mv,
    cells: [[[0, 0], [h, 0], [0, h]], [[h, 0], [1, 0], [1, h]], [[h, 0], [1, h], [h, 1], [0, h]], [[0, h], [h, 1], [0, 1]], [[1, h], [1, 1], [h, 1]]]
  }), [0, 1, 3, 4]);
  E.POLY = true;
  E.scramble = function (n, rnd) { return E.scrambleWith(['R', 'L', 'r', 'l'], n, rnd); };

  var ALG = { twist: "R' L R L'" }; ALG.three = ALG.twist + ' y2 ' + ALG.twist; ALG.pairs = [ALG.twist, ALG.twist, ALG.twist].join(' ');
  var Y = [[], ['y'], ["y'"], ['y2']], UNDO = { '': [], y: ["y'"], "y'": ['y'], y2: ['y2'] };
  function center(f) { return f * 5 + 2; }
  function name(S, id) { return P.CORNER_COL[id].map(function (c) { return S.nm(c); }).join('-'); }
  function centerPos(st, c) { for (var f = 0; f < 6; f++) if (st[center(f)] === c) return f; return -1; }
  function white(st, id) { var p = E.cornerPos(st, id); return E.CORNERS[p][E.cornerId(st, p)[1]]; } // pegatina blanca de una esquina
  function upSlot(p) { return E.CORNERS[p][0]; }

  /* --------------------------------- capa blanca: tablas de distancia por piezas */
  // La esquina de referencia se queda quieta arriba, detrás a la izquierda: R, r, l y b son los cuatro giros que no la tocan.
  var MOV = ['R', "R'", 'r', "r'", 'l', "l'", 'b', "b'"], TO = {}, ALL = E.PTS.map(function (_, i) { return i; }), tables = {};
  MOV.forEach(function (m) { TO[m] = E.track(ALL, m); });
  function table(goal) {
    var k = goal.join(); if (tables[k]) return tables[k];
    var d = {}, q = [goal], i = 0; d[k] = 0;
    while (i < q.length) { var a = q[i++], n = d[a.join()]; MOV.forEach(function (m) { var b = a.map(function (f) { return TO[m][f]; }), t = b.join(); if (!(t in d)) { d[t] = n + 1; q.push(b); } }); }
    return (tables[k] = d);
  }
  // el camino más corto; entre varios, el que abre con un giro y cierra con el contrario, que se entiende mejor
  function path(at, goal) {
    var T = table(goal), best = null;
    (function rec(a, seq) {
      var d = T[a.join()]; if (d === undefined) throw new Error('capa blanca');
      if (!d) { var n = seq.length, sc = (n > 2 && seq[n - 1] === E.invertToken(seq[0]) ? 4 : 0) - seq.filter(function (m) { return m[0] === 'b'; }).length; if (!best || sc > best.sc) best = { sc: sc, seq: seq }; return; }
      MOV.forEach(function (m) { var b = a.map(function (f) { return TO[m][f]; }); if (T[b.join()] === d - 1) rec(b, seq.concat(m)); });
    })(at, []);
    return best.seq;
  }
  var CW = [2, 3, 0, 1]; // huecos de arriba dando la vuelta desde el de referencia
  function layer(st, ref) { // piezas de la capa que faltan y adónde van; ref ya está en su sitio
    var g = [{ id: 'c', at: center(centerPos(st, 'U')), to: center(0) }];
    for (var k = 1; k < 4; k++) { var id = (ref + k) % 4; g.push({ id: id, at: white(st, id), to: upSlot(CW[k]) }); }
    return g;
  }
  function planLayer(st, ref) {
    var done = [], out = [], total = 0, left = layer(st, ref), ok = left.filter(function (p) { return p.at === p.to; }), first = ok.map(function (p) { return p.id; });
    done = ok.slice(); left = left.filter(function (p) { return p.at !== p.to; });
    while (left.length) {
      var best = null;
      left.forEach(function (p) {
        var set = done.concat(p).sort(function (a, b) { return a.to - b.to; }), s = path(set.map(function (x) { return x.at; }), set.map(function (x) { return x.to; }));
        if (!best || s.length + (p.id === 'c' ? -1 : 0) < best.sc) best = { p: p, seq: s, sc: s.length + (p.id === 'c' ? -1 : 0) };
      });
      var to = E.track(ALL, best.seq); [done, left].forEach(function (l) { l.forEach(function (x) { x.at = to[x.at]; }); });
      total += best.seq.length; out.push({ id: best.p.id, seq: best.seq }); done.push(best.p); left = left.filter(function (p) { return p !== best.p; });
      // lo que cae en su sitio de regalo cuenta como hecho
      var gift = left.filter(function (p) { return p.at === p.to; }); done = done.concat(gift); out[out.length - 1].gift = gift.map(function (p) { return p.id; }); left = left.filter(function (p) { return p.at !== p.to; });
    }
    return { steps: out, total: total, first: first };
  }
  function bestLayer(st) {
    var best = null;
    E.ROTS.forEach(function (r) {
      var t = E.applySrc(st, r.src), c = E.cornerId(t, 2); if (c[0] > 3 || c[1]) return;
      var pl = planLayer(t, c[0]), sc = pl.total * 3 + r.moves.length;
      if (!best || sc < best.sc) best = { sc: sc, ref: c[0], moves: r.moves, plan: pl };
    });
    return best;
  }

  /* --------------------------------------------------------------- validación */
  // con la capa blanca hecha y abajo: qué secuencias del algoritmo acaban el Skewb. Sirve también para saber si el Skewb es posible.
  function yellowUp(st) { return [0, 1, 2, 3].filter(function (p) { return st[upSlot(p)] === 'D'; }); }
  E.validate = function (st) {
    var e = E.count(st); if (e.length) return { ok: false, errors: e };
    var seen = {}, f; for (f = 0; f < 6; f++) seen[st[center(f)]] = 1;
    if (Object.keys(seen).length !== 6) e.push({ code: 'centersK' });
    e = e.concat(E.cornerErrors(st).filter(function (x) { return x.code !== 'twist'; })); if (e.length) return { ok: false, errors: e }; // el giro de las esquinas no sigue la regla del cubo: lo comprueba la propia solución
    var t; try { t = afterLayer(st); } catch (x) { return { ok: false, errors: [{ code: 'cornersK' }] }; }
    var s = orient(t); if (!s) return { ok: false, errors: [{ code: 'cornersK' }] };
    return centersPlan(s.state, true) ? { ok: true, errors: [] } : { ok: false, errors: [{ code: 'centersSwap' }] };
  };
  function afterLayer(st) { var b = bestLayer(st), s = E.applyAlg(st, b.moves); b.plan.steps.forEach(function (x) { s = E.applyAlg(s, x.seq); }); return E.applyAlg(s, 'x2'); }

  /* ------------------------------------------------- paso 2: esquinas amarillas */
  // postura de cada caso: sin amarillos arriba, las dos que se ven juntas a la derecha; con dos, la de delante a la izquierda con el amarillo a la izquierda
  function side(st, p) { return 'URFDLB'[(E.CORNERS[p].filter(function (i) { return st[i] === 'D'; })[0] / 5) | 0]; }
  function posture(st) {
    var n = yellowUp(st).length;
    return Y.filter(function (y) { var t = E.applyAlg(st, y); return n === 0 ? side(t, 0) === 'R' && side(t, 3) === 'R' : n === 2 && yellowUp(t).join() === '0,2' && side(t, 1) === 'L'; })[0];
  }
  function orient(st) {
    var out = [];
    while (yellowUp(st).length < 4) { var y = posture(st); if (!y || out.length > 2) return null; out.push(y); st = E.applyAlg(st, y.concat(E.parseAlg(ALG.twist))); }
    // las esquinas tienen que casar también por los lados con la capa de abajo
    for (var p = 0; p < 4; p++) { var c = E.cornerId(st, p), d = E.cornerId(st, p + 4); if (c[1] || P.CORNER_COL[c[0]].filter(function (x) { return P.CORNER_COL[d[0]].indexOf(x) >= 0; }).length !== 2) return null; }
    return { seq: out, state: st };
  }

  /* ------------------------------------------------------------ paso 3: centros */
  // sobre los colores de los centros: k → qué centro toca en cada cara según las esquinas
  function goalCenters(st) { return [0, 1, 2, 3, 4, 5].map(function (f) { var c = E.CORNERS[f === 3 ? 4 : 0].concat(E.CORNERS[2], E.CORNERS[4], E.CORNERS[6]).filter(function (i) { return ((i / 5) | 0) === f; })[0]; return st[c]; }); }
  function centersOf(st) { return [0, 1, 2, 3, 4, 5].map(function (f) { return st[center(f)]; }); }
  function centersPlan(st, learn) {
    var goal = goalCenters(st), gens = [], src = {}, seen = {}, fr;
    (learn ? ['three', 'pairs'] : ['twist']).forEach(function (g) { Y.forEach(function (y) { gens.push({ g: g, y: y, all: y.concat(E.parseAlg(ALG[g])) }); }); });
    if (!learn) { // camino corto: cadenas del algoritmo suelto que dejan también las esquinas como estaban
      fr = [{ st: st, seq: [] }]; seen[st.join('')] = 1;
      for (var d = 0; d < 8; d++) {
        for (var i = 0; i < fr.length; i++) if (E.isSolved(fr[i].st)) return fr[i].seq;
        var nx = []; fr.forEach(function (n) { gens.forEach(function (g) { var t = E.applyAlg(n.st, g.all), k = E.home(t).join(''); if (!seen[k]) { seen[k] = 1; nx.push({ st: t, seq: n.seq.concat(g) }); } }); }); fr = nx;
      }
      return null;
    }
    // para aprender: solo se mueven los centros, así que basta con seguir los seis. Coste: giros del algoritmo
    gens = gens.map(function (g) { var a = g.y.concat(E.parseAlg(ALG[g.g]), g.g === 'three' ? ['y2'] : [], UNDO[g.y.join('')]), s = E.compose(a); g.p = [0, 1, 2, 3, 4, 5].map(function (f) { return (s[center(f)] / 5) | 0; }); g.cost = g.g === 'three' ? 8 : 12; return g; });
    var q = [{ c: centersOf(st), seq: [], cost: 0 }], want = goal.join('');
    while (q.length) {
      q.sort(function (a, b) { return a.cost - b.cost || a.seq.length - b.seq.length; }); var n = q.shift(), key = n.c.join(''); if (seen[key]) continue; seen[key] = 1;
      if (key === want) { // la búsqueda vuelve cada vez a la misma postura; al hacerlo de verdad el cubo se queda girado, y se descuenta
        var now = 0, QT = [[], ['y'], ['y2'], ["y'"]];
        return n.seq.map(function (g) { var to = QT.findIndex(function (a) { return a.join() === g.y.join(); }), y = QT[(to - now + 4) % 4]; now = (to + (g.g === 'three' ? 2 : 0)) % 4; return { g: g.g, y: y }; });
      }
      gens.forEach(function (g) { q.push({ c: g.p.map(function (j) { return n.c[j]; }), seq: n.seq.concat(g), cost: n.cost + g.cost }); });
    }
    return null;
  }

  /* ---------------------------------------------------------------- lecciones */
  var FACE_ES = ['arriba', 'a la derecha', 'delante', 'abajo', 'a la izquierda', 'detrás'];
  function stage1(S) {
    var W = S.nm('U'), b = bestLayer(S.state), hl = E.CORNERS[E.cornerPos(S.state, b.ref)], n = b.plan.first.filter(function (x) { return x !== 'c'; }).length;
    b.plan.first.forEach(function (id) { hl = hl.concat(id === 'c' ? [center(centerPos(S.state, 'U'))] : E.CORNERS[E.cornerPos(S.state, id)]); });
    S.add(1, n || b.plan.first.length ? 'Lo que ya está bien' : 'Elige la primera esquina',
      'En el Skewb los centros se mueven, así que la referencia es una esquina: la ' + name(S, b.ref) + '. Ponla arriba, detrás a la izquierda, con el ' + W + ' mirando arriba, y no la muevas de ahí en todo el paso.' + (b.plan.first.length ? ' Ya tienes bien, sin hacer nada: ' + P.joinEs(b.plan.first.map(function (id) { return id === 'c' ? 'el centro ' + W : 'la esquina ' + name(S, id); })) + '.' : ''),
      [{ label: 'Gira el cubo entero para poner esa esquina en su sitio', alg: b.moves, why: 'Solo cambias cómo lo sujetas, no la mezcla.' }], hl);
    b.plan.steps.forEach(function (x) {
      var st = S.state, c = x.id === 'c', n = x.seq.length, open = n > 2 && x.seq[n - 1] === E.invertToken(x.seq[0]), p = c ? centerPos(st, 'U') : E.cornerPos(st, x.id), what = c ? 'el centro ' + W : 'la esquina ' + name(S, x.id);
      var text = c ? 'El centro ' + W + ' está ' + FACE_ES[p] + ' y tiene que ir arriba, junto al ' + W + ' de la esquina de referencia.'
        : 'La esquina ' + name(S, x.id) + ' está ' + P.CORNER_ES[p] + (p === CW[(x.id - b.ref + 4) % 4] ? '. Es su hueco, pero está girada.' : '. Su sitio es ' + P.CORNER_ES[CW[(x.id - b.ref + 4) % 4]] + ', con el ' + W + ' hacia arriba y los lados a juego con sus vecinas.');
      if (x.gift.length) text += ' De regalo, ' + P.joinEs(x.gift.map(function (id) { return id === 'c' ? 'el centro ' + W : 'la esquina ' + name(S, id); })) + (x.gift.length > 1 ? ' también quedan' : ' también queda') + ' en su sitio.';
      S.add(1, c ? 'Centro ' + W : 'Esquina ' + name(S, x.id), text, open ? [
        { label: 'Abre (' + x.seq[0] + ')', alg: [x.seq[0]], why: 'Apartas un momento parte de lo que ya tienes, para dejar paso.' },
        { label: 'Coloca ' + what + ' (' + x.seq.slice(1, -1).join(' ') + ')', alg: x.seq.slice(1, -1), why: 'Con la capa abierta, la pieza se pone en posición.' },
        { label: 'Cierra (' + x.seq[n - 1] + ')', alg: [x.seq[n - 1]], why: 'Es el primer giro al revés: lo que apartaste vuelve y la pieza ya va dentro.' }]
        : [{ label: 'Lleva ' + what + ' a su sitio', alg: x.seq, why: n === 1 ? 'Un solo giro y no estropea nada de lo que ya tienes.' : 'Sigue la pieza con la vista: cada giro la acerca un paso. Si algo bueno se va un momento, vuelve al final.' }],
        c ? [center(p)] : E.CORNERS[p]);
    });
    S.add(1, 'Voltea el cubo', 'La capa de color ' + W + ' está hecha. Voltea el cubo para que quede abajo: desde aquí solo se usa un algoritmo de cuatro giros.', [{ label: 'Voltea el cubo entero', alg: 'x2' }]);
  }
  function twistGroups(S, key, lab) {
    var m = E.parseAlg(ALG.twist);
    return S.isLearn(key) ? [
      { label: 'Ida (' + m.slice(0, 2).join(' ') + ')' + lab, alg: m.slice(0, 2), why: 'Las dos esquinas de arriba que tienes delante: la derecha al revés y la izquierda del derecho.' },
      { label: 'Vuelta (' + m.slice(2).join(' ') + ')' + lab, alg: m.slice(2), why: 'Los mismos dos giros, deshechos en el mismo orden: primero la derecha y luego la izquierda. La capa de abajo queda entera.' }]
      : [{ label: 'El algoritmo' + lab, alg: ALG.twist, why: 'La capa de abajo queda entera.' }];
  }
  function stage2(S) {
    var Yc = S.nm('D'), o = orient(S.state);
    o.seq.forEach(function (y, i) {
      var st = S.state, up = yellowUp(st), hl = [0, 1, 2, 3].map(function (p) { return E.CORNERS[p].filter(function (j) { return st[j] === 'D'; })[0]; });
      S.add(2, up.length ? 'Dos esquinas con el ' + Yc + ' arriba' : 'Ninguna esquina con el ' + Yc + ' arriba',
        (up.length ? 'Hay dos esquinas con el ' + Yc + ' arriba, en diagonal. Pon delante a la izquierda la esquina que tiene el ' + Yc + ' mirando a la izquierda. Después del algoritmo no quedará ninguna con el ' + Yc + ' arriba: es lo que toca, y con otra vez se arregla.'
          : 'Busca la cara en la que se ven dos ' + (Yc === 'amarillo' ? 'amarillos' : 'pegatinas de color ' + Yc) + ' juntos arriba y ponla a la derecha. Haz el algoritmo y las cuatro esquinas quedan con el ' + Yc + ' arriba.') + ' Mira solo las esquinas; los centros vienen después.',
        [{ label: up.length ? 'Gira el cubo: esa esquina, delante a la izquierda' : 'Gira el cubo: los dos juntos, a la derecha', alg: y }].concat(twistGroups(S, 's2', '')), hl);
    });
  }
  function stage3(S) {
    var learn = S.isLearn('s3'), plan = centersPlan(S.state, learn), i;
    if (!plan) throw new Error('centros');
    if (!learn) {
      if (plan.length) S.add(3, 'Centros, camino corto', 'El mismo algoritmo, ' + plan.length + ' veces, girando el cubo entre medias. Las esquinas se desordenan por el camino y al final vuelven.', plan.map(function (g, k) { return { label: 'Vez ' + (k + 1) + ' de ' + plan.length, alg: g.all, why: g.y.length ? 'Primero gira el cubo entero y luego haz R\' L R L\'.' : 'Sin girar el cubo.' }; }), wrong(S.state));
      return;
    }
    for (i = 0; i < plan.length; i++) {
      var g = plan[i], three = g.g === 'three', bad = wrong(S.state), t = E.applyAlg(S.state, g.y), last = i === plan.length - 1, go = goalCenters(t), upc = t[center(5)];
      S.add(3, three ? 'Rota tres centros' : 'Cambia dos parejas de centros',
        (bad.length === 1 ? '' : 'Hay ' + bad.length + ' centros que no son del color de sus esquinas. ') + (three
          ? 'Esta receta rota tres: el de detrás (' + S.nm(upc) + ') sube arriba, el de arriba (' + S.nm(t[center(0)]) + ') pasa delante y el de delante (' + S.nm(t[center(2)]) + ') va detrás. '
          : 'Con tres veces seguidas el algoritmo se cambian dos parejas a la vez: arriba con delante, y derecha con izquierda. ') + (last ? 'Con esto, el Skewb queda resuelto.' : 'Todavía no quedan todos: falta otra vuelta.'),
        [{ label: 'Coloca el cubo', alg: g.y, why: three ? (go[0] === upc ? 'Así el centro ' + S.nm(upc) + ' queda detrás, listo para subir.' : 'Los tres centros que se van a mover quedan arriba, delante y detrás.') : 'Las parejas que se cambian quedan una arriba y delante, y otra a los lados.' }].concat(
          twistGroups(S, 's3', ', 1ª vez'), three ? [{ label: 'Media vuelta al cubo entero (y2)', alg: 'y2', why: 'Ahora las esquinas se ven giradas. La segunda vez, desde el otro lado, las devuelve a su sitio.' }] : [],
          twistGroups(S, 's3', ', 2ª vez'), three ? [] : twistGroups(S, 's3', ', 3ª vez')), three ? [center(0), center(2), center(5)].map(function (f) { return E.track([f], UNDO[g.y.join('')])[0]; }) : bad);
    }
  }
  function wrong(st) { var g = goalCenters(st), out = []; g.forEach(function (c, f) { if (st[center(f)] !== c) out.push(center(f)); }); return out; }
  E.solve = function (state, opts) { return P.run(E, state, opts, [stage1, stage2, stage3]); };

  /* --------------------------------------------------------------- el curso */
  E.ALG = ALG; E.LAST = 3; E.LEVEL = { 2: 's2', 3: 's3' };
  E.yellowUp = yellowUp; E.wrongCenters = wrong; E.whiteDone = function (st) { return [4, 5, 6, 7].every(function (p) { return E.cornerId(st, p)[0] < 4 && E.cornerId(st, p)[1] === 0; }) && st[center(3)] === 'U'; };
  E.LABELS = {}; [['R', 0], ['L', 1], ['r', 4], ['l', 5], ['b', 7]].forEach(function (x) { E.CORNERS[x[1]].forEach(function (i) { E.LABELS[i] = x[0]; }); });
  E.VIEW = { rx: -26, ry: -38, scale: 0.5, dy: 0 };
  var ND = { R: 'de arriba a la derecha', L: 'de arriba a la izquierda', r: 'de abajo a la derecha', l: 'de abajo a la izquierda', b: 'de abajo a la derecha, por detrás' };
  E.moveHow = function (t) { return ND[t[0]] ? 'Coge la esquina ' + ND[t[0]] + (t[0] === 'b' ? '' : ', la que tienes delante,') + ' y gira ese medio cubo un tercio de vuelta, ' + (t[1] ? 'al revés que las agujas del reloj' : 'como las agujas del reloj') + ' mirando la esquina de frente.' : null; };
  E.moveShort = function (t) { return ND[t[0]] ? 'esquina ' + ND[t[0]] + (t[1] ? ', antihorario' : ', horario') : null; };
  E.NOTATION = ['R', "R'", 'L', "L'", 'r', "r'", 'l', "l'", 'b', "b'", 'x2', 'y', "y'", 'y2'];
  E.noteText = 'En el Skewb no giran caras, giran esquinas: cada una arrastra medio cubo un tercio de vuelta. R y L son las dos de arriba que tienes delante; en minúscula, r y l son las de abajo, y b la de abajo por detrás. Sin nada es como las agujas del reloj, mirando la esquina de frente. Con apóstrofo (R\'), al revés. Pulsa ABC para ver las letras en el cubo.';
  E.course = function (nm) {
    var W = nm('U'), D = nm('D');
    return [
      { n: 1, full: 'Capa blanca', short: 'Capa blanca', kind: { tag: 'Intuitivo', cls: 'int', line: 'Aquí no hay nada que memorizar: se razona con lo que ves.' }, memo: 'Mira una pieza, piensa adónde va y qué giro la lleva. Casi siempre es abrir, colocar y cerrar.',
        why: 'La capa son el centro ' + W + ' y sus cuatro esquinas. Cada giro mueve medio cubo, así que las piezas viajan mucho más que en un 3x3: por eso se deja quieta una esquina y se coloca todo mirando a ella.',
        how: ['Elige una esquina con ' + W + ', ponla arriba, detrás a la izquierda, y no la muevas.', 'Lleva arriba el centro ' + W + '.', 'Coloca las otras tres esquinas de una en una: el ' + W + ' arriba y los lados del mismo color que la vecina.', 'Muchas veces hay que abrir: giras algo bueno para dejar paso, colocas la pieza y deshaces el primer giro.'],
        check: 'La cara de arriba es toda de color ' + W + ' y en cada lado las dos esquinas de arriba son del mismo color.', goal: 'Completa la cara del ' + W + ' con los lados a juego.', algs: [], pics: [[['U', 'U', 'U', 'U', 'U'], 'La cara de arriba'], [['F', 'F', '-', '-', '-'], 'Cada lado, a juego']] },
      { n: 2, full: 'Esquinas amarillas', short: 'Esquinas', kind: { tag: 'Memorizar', cls: 'mem', line: 'El único algoritmo del Skewb, y son cuatro giros. Repítelo hasta hacerlo sin mirar.' }, memo: 'Memorizarlo: R\' L · R L\'. Derecha, izquierda, y las dos de vuelta. Es también la primera mitad del último algoritmo del Pyraminx.', chunks: [2, 2],
        why: 'Con la capa de abajo hecha, las cuatro esquinas de arriba ya están en su sitio: en el Skewb no pueden estar en otro. Solo les falta girar para poner el ' + D + ' arriba.',
        how: ['Cuenta las esquinas con el ' + D + ' arriba: solo puede haber 0, 2 o 4.', 'Si no hay ninguna, busca la cara donde se ven dos ' + D + ' juntos y ponla a la derecha. Haz el algoritmo una vez.', 'Si hay dos, pon delante a la izquierda la esquina con el ' + D + ' mirando a la izquierda y haz el algoritmo. Quedarán cero: sigue como en el caso anterior.'],
        check: 'Las cuatro esquinas de arriba tienen el ' + D + ' arriba. Los centros todavía pueden no coincidir.', goal: 'Gira las cuatro esquinas de arriba para que su ' + D + ' mire arriba.', algs: [['El algoritmo', ALG.twist, 'Solo mueve las dos esquinas de arriba que tienes delante.']], pics: [[['-', '-', '-', '-', '-'], 'Ninguna: una vez'], [['D', '-', '-', '-', 'D'], 'Dos: dos veces']] },
      { n: 3, full: 'Centros', short: 'Centros', kind: { tag: 'Entender', cls: 'und', line: 'No hay algoritmo nuevo: es el mismo, repetido de dos maneras.' }, memo: 'Entenderlo: una vez, y otra desde el lado contrario, rota tres centros. Tres veces seguidas cambia dos parejas. En los dos casos las esquinas vuelven a su sitio.', chunks: [2, 2, 1, 2, 2],
        why: 'El algoritmo gira las esquinas y además mueve centros. Si lo repites de forma que las esquinas acaben como estaban, lo único que cambia son los centros.',
        how: ['El color de cada cara lo dicen las esquinas: compara cada centro con ellas.', 'Si fallan tres centros, el de arriba y dos opuestos, pon esos dos delante y detrás y usa la receta de tres. Con y2 en medio, el de detrás sube arriba.', 'Si fallan arriba con uno de los lados y los otros dos entre sí, usa la receta de las parejas.', 'En otros casos hace falta encadenar dos o tres. Empieza por subir arriba el centro ' + D + '.'],
        check: 'Cada centro es del color de sus esquinas: el Skewb está resuelto.', goal: 'Lleva cada centro a la cara de su color sin tocar las esquinas.', algs: [['Rotar tres centros', ALG.three, 'Detrás → arriba → delante → detrás.'], ['Cambiar dos parejas', ALG.pairs, 'Arriba con delante, y derecha con izquierda.', [4, 4, 4]]] }
    ];
  };
  return E;
});
