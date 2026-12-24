/* Cubo Tutor — Axis Cube: un 3x3 cortado en diagonal, que cambia de forma al mezclarlo.
 * Por dentro es un 3x3, así que se resuelve con sus 7 pasos (los movimientos salen de CuboSolver); lo que cambia es cómo se reconoce cada pieza,
 * y al final hay un paso más: los centros, que aquí también tienen que quedar bien girados.
 * Requiere CuboPuzzle, CuboShape y CuboSolver. window.CuboAxis / module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle.js'), require('./shape.js'), require('./solver.js'));
  else root.CuboAxis = factory(root.CuboPuzzle, root.CuboShape, root.CuboSolver);
})(typeof self !== 'undefined' ? self : this, function (P, SH, CS) {
  'use strict';
  // celdas por cara del cubo interior: las 8 de fuera y el centro partido en 4 triángulos, para saber cómo está girado
  var h = 1 / 3, a = h, b = 2 * h, OUT = [0, 1, 2, 3, 5, 6, 7, 8], AX = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  var cells = OUT.map(function (k) { var x = (k % 3) * h, y = ((k / 3) | 0) * h; return [[x, y], [x + h, y], [x + h, y + h], [x, y + h]]; }).concat([[[a, a], [b, a]], [[b, a], [b, b]], [[b, b], [a, b]], [[a, b], [a, a]]].map(function (e) { return e.concat([[0.5, 0.5]]); }));
  var mv = Object.assign({}, P.WHOLE); Object.keys(AX).forEach(function (f) { mv[f] = { axis: AX[f], deg: 90, min: 0.34 }; });
  // la forma: un cubo girado 60º alrededor de la diagonal de la esquina blanco-rojo-verde
  function pl(n, c) { return { n: n.map(function (v) { return v / 3; }), d: 1, c: c }; }
  var SHAPE = [pl([2, -1, 2], 'R'), pl([-2, 1, -2], 'L'), pl([2, 2, -1], 'U'), pl([-2, -2, 1], 'D'), pl([-1, 2, 2], 'F'), pl([1, -2, -2], 'B')];
  var SLOTS = []; [1, 0, -1].forEach(function (y) { [1, 0, -1].forEach(function (z) { [-1, 0, 1].forEach(function (x) { if (x || y || z) SLOTS.push([x, y, z]); }); }); });
  var E = SH.make(P.make({ faces: 'URFDLB', cells: cells, sides: 4, mid: [0.5, 0.5], frames: P.CUBE_FRAMES, moves: mv }), SHAPE, SLOTS, h);
  E.POLY = true; E.NAMES = Object.assign({}, CS.NAMES_DEFAULT);
  E.scramble = function (n, rnd) { var alg = E.scrambleWith(['U', 'R', 'F', 'D', 'L', 'B'], n, rnd).alg; return { state: E.applyAlg(E.solvedState(), alg), alg: alg }; };

  /* ---------------------------------------------------------- estado ↔ 3x3 */
  function faceOf(k) { return E.FACES[(k / 12) | 0]; }
  function to3(st) { var o = []; for (var f = 0; f < 6; f++) { OUT.forEach(function (k, j) { o[f * 9 + k] = faceOf(E.homeSticker(st[f * 12 + j])); }); o[f * 9 + 4] = faceOf(E.homeSticker(st[f * 12 + 8])); } return o; }
  // giro de cada centro en cuartos horarios, por la cara en la que está
  function twists(st) { var H = E.home(st), o = {}; E.FACES.split('').forEach(function (f, i) { o[f] = (4 - (E.homeSticker(H[i * 12 + 8]) % 12 - 8)) % 4; }); return o; }
  E.home = function (st) { for (var i = 0; i < 24; i++) { var s = E.ROT24[i].src; if (faceOf(E.homeSticker(st[s[8]])) === 'U' && faceOf(E.homeSticker(st[s[32]])) === 'F') return E.applySrc(st, s); } return st.slice(); };
  E.start = E.home;
  E.validate = function (st) {
    if (!E.known(st)) return { ok: false, errors: [{ code: 'shape' }] };
    var H = E.home(st), v = CS.validate(to3(H)), e = v.errors.slice(), t = twists(H), sum = 0; Object.keys(t).forEach(function (f) { sum += t[f]; });
    if (!e.length) { // los cuartos de vuelta de los centros van a la par con el orden de las esquinas
      var ids = E.CORN.map(function (s) { return E.CORN.indexOf(E.pieceAt(H, s)); }), odd = 0; ids.forEach(function (x, i) { ids.slice(i + 1).forEach(function (y) { if (x > y) odd++; }); });
      if ((sum + odd) % 2) e.push({ code: 'centerTwist' });
    }
    return { ok: !e.length, errors: e };
  };
  E.CORN = SLOTS.map(function (s, i) { return E.PIECES[i].kind === 3 ? i : -1; }).filter(function (i) { return i >= 0; });
  E.autoFixRotations = function () { return []; };

  /* ------------------------------------------------------- nombre de las piezas */
  // colores por fuera; las de un solo color se distinguen por la forma
  var FEM = { blanco: 'blanca', amarillo: 'amarilla', rojo: 'roja', morado: 'morada' };
  function pname(nm, id) {
    var p = E.PIECES[id], c = p.colors.map(nm);
    if (p.kind === 1) return 'centro ' + c.join('-');
    if (p.kind === 2) return c.length === 1 ? 'arista grande ' + (FEM[c[0]] || c[0]) : 'arista ' + c.join('-');
    return c.length === 1 ? 'esquina ' + (FEM[c[0]] || c[0]) + ' (triángulo)' : 'esquina ' + c.join('-');
  }
  E.pieceName = pname;
  var BYKEY = {}; E.PIECES.forEach(function (p, i) { BYKEY[p.slot.map(function (v, k) { return v ? 'RUF LDB'[k + (v < 0 ? 4 : 0)] : ''; }).join('').split('').sort().join('')] = i; });
  function pieceBy(letters) { return BYKEY[letters.slice().sort().join('')]; }
  function slotOf(st, id) { return E.layout(st).filter(function (l) { return l.id === id; })[0].slot; }

  /* ---------------------------------------------------------------- lecciones */
  var ALG = Object.assign({}, CS.ALG, { half: "R L U2 R' L' U R L U2 R' L' U", pair: "F B' L R' U D' F' U' D L' R F' B U" });
  var FIT = 'Está bien si comparte un color con cada centro que toca. Ojo: si un centro está girado, habrá un escalón con él. No importa, los centros se arreglan al final.';
  function halves(m, sizes) { var o = [], i = 0; sizes.forEach(function (n) { o.push(m.slice(i, i + n)); i += n; }); return o; }
  var FIT2 = 'Está bien cuando queda lisa con las piezas de al lado, sin escalón. Con los centros no compares: pueden estar girados y se arreglan al final.';
  // las lecciones del 3x3, con los mismos giros y las palabras del Axis
  function lessons3(S) {
    var r = CS.solve(to3(S.state), { levels: { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false } }), cnt = {}, tot = {};
    if (!r.ok) throw new Error('3x3: ' + (r.errors[0].message || r.errors[0].code));
    r.lessons.forEach(function (l) { tot[l.stage] = (tot[l.stage] || 0) + 1; });
    r.lessons.forEach(function (l) {
      cnt[l.stage] = (cnt[l.stage] || 0) + 1;
      var st = S.state, id = l.focus.length === 1 ? pieceBy(l.focus[0]) : null, at = id === null || id === undefined ? null : slotOf(st, id), nmP = id === null || id === undefined ? '' : pname(function (c) { return S.nm(c); }, id);
      var hl = at === null ? [] : E.STK[at].slice(), title = l.title, text = '', learn = S.isLearn(l.stage), n = cnt[l.stage], whole = l.moves.length > 0 && l.moves.every(function (m) { return /^[xyz]/.test(m); });
      var top = function (f) { return E.SLOTS.map(function (s, i) { return s[1] === 1 && E.PIECES[i].kind === f ? i : -1; }).filter(function (i) { return i >= 0; }); };
      if (l.stage === 1 && !l.moves.length) { title = 'Aristas que ya están bien'; var ids = l.focus.map(pieceBy); text = 'Ya tienes en su sitio ' + P.joinEs(ids.map(function (i) { return 'la ' + pname(function (c) { return S.nm(c); }, i); })) + '. Las respetaremos.'; ids.forEach(function (i) { hl = hl.concat(E.STK[slotOf(st, i)]); }); }
      else if (l.stage === 1) { title = cap(nmP); text = 'La ' + nmP + ' está ' + SH.where(E.SLOTS[at]) + '. Su sitio es ' + SH.where(E.PIECES[id].slot) + '. ' + FIT; }
      else if (l.stage === 2) { title = cap(nmP); text = 'La ' + nmP + ' está ' + SH.where(E.SLOTS[at]) + '. Se pone justo debajo de su hueco y se sube repitiendo R\' D\' R D. ' + FIT2; }
      else if (l.stage === 3 && !whole) { title = cap(nmP); text = 'La ' + nmP + ' está ' + SH.where(E.SLOTS[at]) + '. Va en la capa del medio: se coloca abajo y se mete hacia un lado con el algoritmo del 3x3. ' + FIT2; }
      else if (l.stage === 3) { text = 'Las dos primeras capas están hechas: ya solo pueden sobresalir los centros. Voltéalo para trabajar en la última capa. Arriba queda el centro ' + S.nm('D') + '-' + S.nm('B') + '.'; title = 'Voltea el cubo'; }
      else if (l.stage === 4) {
        var good = goodTop(st), k = good.length, sh = k === 0 ? 'punto' : k === 2 && E.SLOTS[good[0]][0] === -E.SLOTS[good[1]][0] && E.SLOTS[good[0]][2] === -E.SLOTS[good[1]][2] ? 'raya' : 'L';
        title = 'Cruz de arriba: ' + sh; hl = flat(good);
        text = (k ? 'Hay dos aristas de arriba bien orientadas, las que están resaltadas: forman una ' + sh + '. ' : 'Ninguna arista de arriba está bien orientada: es el punto. ') + 'En el Axis no se ve una cruz de un color, porque las piezas son distintas: fíjate en si la arista enseña hacia arriba ' + S.nm('D') + ' o ' + S.nm('B') + ', los dos colores del centro. ' + (k ? 'Coloca la ' + (sh === 'L' ? 'L detrás a la izquierda' : 'raya en horizontal') + ' y haz el algoritmo.' : 'Haz el algoritmo desde cualquier lado.');
      } else if (l.stage === 5) { hl = flat(top(2)); var only = l.moves.length === 1; title = only ? 'Alinea la capa de arriba' : 'Aristas de arriba en su sitio'; text = only ? 'Las cuatro aristas ya van en orden: gira la capa de arriba hasta que cada una comparta color con el centro que tiene debajo.' : (n > 1 ? 'Todavía no están las cuatro. ' : 'Las aristas de arriba tienen que quedar junto a los centros de sus colores. ') + 'Coloca la capa de arriba como en el 3D y haz el algoritmo.'; }
      else if (l.stage === 6) { hl = flat(top(3).filter(function (s) { return inPlace(st, s); })); title = 'Esquinas de arriba en su sitio'; text = (hl.length ? 'La esquina resaltada ya está en su sitio, aunque esté girada. Ponla delante a la derecha y haz el algoritmo: rotan las otras tres.' : 'Ninguna esquina está en su sitio. Haz el algoritmo una vez desde cualquier lado y vuelve a mirar.') + ' Para saber cuál es el sitio de cada una, mira los colores de los tres centros que toca.'; }
      else if (l.stage === 7) { var last = /ajuste/.test(l.title); hl = last ? [] : E.STK[E.SLOTS.findIndex(function (s) { return s.join() === '1,1,1'; })]; title = last ? 'Último ajuste' : 'Esquina ' + n + ' de 4' + (l.moves.length === 1 ? ' (ya orientada)' : ''); text = last ? 'Solo falta alinear las capas.' : l.moves.length === 1 ? 'Esta ya encaja: pasa a la siguiente girando solo la capa de arriba.' : (n === 1 ? 'La esquina que se arregla es siempre la de arriba, delante a la derecha. ' : 'Sigue con la siguiente. ') + 'Repite R\' D\' R D hasta que su cara de arriba quede lisa con las dos aristas de al lado. Después gira solo la capa de arriba. IMPORTANTE: no gires el cubo entero.'; }
      var gs = [];
      l.groups.forEach(function (g) {
        var m = g.moves, s = m.join(' '), label = g.label, why = '';
        if (/^[xyz]/.test(m[0]) && m.length === 1) { gs.push({ label: m[0] === 'x2' ? 'Voltea el cubo entero' : l.stage === 6 ? 'Gira el cubo: la esquina buena, delante a la derecha' : label.replace(/ y .*/, ''), alg: m, why: 'Cambia cómo lo sujetas, no la mezcla.' }); return; }
        if (m.length === 1 && /^[UD]/.test(m[0]) && l.stage > 1) { gs.push({ label: l.stage === 3 ? 'Gira la capa de abajo: la arista, debajo del centro que lleva su color' : label, alg: m, why: l.stage === 3 ? 'Compara la arista con los centros de los lados: tiene que compartir color con el que le toca.' : '' }); return; }
        if (l.stage === 1) { gs.push({ label: 'Lleva la arista a su sitio', alg: m, why: 'Si otra arista sale un momento, es normal: los últimos giros la devuelven.' }); return; }
        if ((l.stage === 2 || l.stage === 7) && m.length % 4 === 0) {
          var c = m.length / 4, out = /Sácala/.test(label);
          if (out) { gs.push({ label: 'Sácala de arriba (' + ALG.cornerIn + ')', alg: m, why: 'Está arriba, pero mal puesta. Se baja para poder colocarla debajo de su hueco.' }); return; }
          if (!learn) { gs.push({ label: 'Repite R\' D\' R D ' + c + (c === 1 ? ' vez' : ' veces'), alg: m, why: 'No te pares a mitad.' }); return; }
          for (var q = 0; q < c; q++) gs.push({ label: 'Ciclo ' + (q + 1) + ' de ' + c + ": R' D' R D", alg: m.slice(0, 4), why: q === c - 1 ? 'Al acabar, la esquina queda lisa con las aristas de al lado.' : (q ? '' : (l.stage === 2 ? 'La esquina sube, vuelve a bajar y gira un poco cada vez. ' : 'La esquina gira sobre sí misma. La forma de abajo se descoloca un momento: es normal. ')) + 'Todavía sobresale: haz otro ciclo.' }); return;
        }
        var parts = !learn ? [m] : m.length === 8 ? halves(m, [4, 4]) : m.length === 6 ? halves(m, [1, 4, 1]) : [m], NM = { 3: 'Algoritmo de la capa del medio', 4: 'Algoritmo de la cruz', 5: 'Algoritmo de las aristas', 6: 'Algoritmo de las esquinas' }[l.stage] || label;
        if (/Sácala/.test(label)) { gs.push({ label: 'Sácala de la capa del medio', alg: m, why: 'Está en el medio, pero mal puesta. El mismo algoritmo la saca porque mete otra en su lugar.' }); return; }
        parts.forEach(function (x, i) { gs.push({ label: NM + (parts.length > 1 ? ', parte ' + (i + 1) + ' de ' + parts.length : '') + ' (' + x.join(' ') + ')', alg: x, why: i ? '' : 'Es el mismo del 3x3, giro a giro. A mitad la forma se ve muy rara: no pares.' }); });
      });
      S.add(l.stage, title, text, gs, hl);
    });
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function flat(slots) { return [].concat.apply([], slots.map(function (s) { return E.STK[s]; })); }
  // aristas de arriba bien orientadas (con el cubo ya volteado): enseñan hacia arriba la cara que les toca
  function goodTop(st) { var t = to3(st), y = t[4]; return [[1, [0, 1, -1]], [3, [-1, 1, 0]], [5, [1, 1, 0]], [7, [0, 1, 1]]].filter(function (e) { return t[e[0]] === y; }).map(function (e) { return E.SLOTS.findIndex(function (s) { return s.join() === e[1].join(); }); }); }
  function inPlace(st, slot) { // los centros que toca son los de su casa
    var s = E.SLOTS[slot], id = E.pieceAt(st, slot), c = s.map(function (v, k) { var q = [0, 0, 0]; q[k] = v; return E.PIECES[E.pieceAt(st, E.SLOTS.findIndex(function (z) { return z.join() === q.join(); }))].slot; });
    return E.PIECES[id].slot.join() === [0, 1, 2].map(function (k) { return c[0][k] + c[1][k] + c[2][k]; }).join();
  }

  /* --------------------------------------------------- paso 8: girar los centros */
  // half gira el centro de arriba media vuelta; pair gira el de arriba un cuarto a la derecha y el de delante un cuarto a la izquierda.
  var FL = 'URFDLB', PLAN = null;
  function plans() { // mejor camino desde cualquier combinación hasta todo a cero, en giros
    if (PLAN) return PLAN;
    var ops = [], dist = {}, B = [['000000']], b, i;
    FL.split('').forEach(function (u) { ops.push({ up: u, t: 'half', cost: 12 }); FL.split('').forEach(function (f) { if (f !== u && Math.abs(FL.indexOf(f) - FL.indexOf(u)) !== 3) ops.push({ up: u, fr: f, t: 'pair', cost: 14 }); }); });
    PLAN = {}; dist['000000'] = 0;
    for (b = 0; b < B.length; b++) for (i = 0; B[b] && i < B[b].length; i++) {
      var k = B[b][i]; if (dist[k] < b) continue;
      ops.forEach(function (o) { // estado anterior: el que con esta operación llega a k
        var v = k.split('').map(Number), u = FL.indexOf(o.up); if (o.t === 'half') v[u] = (v[u] + 2) % 4; else { v[u] = (v[u] + 3) % 4; v[FL.indexOf(o.fr)] = (v[FL.indexOf(o.fr)] + 1) % 4; }
        var q = v.join(''), d = b + o.cost; if (dist[q] === undefined || d < dist[q]) { dist[q] = d; PLAN[q] = o; (B[d] = B[d] || []).push(q); }
      });
    }
    return PLAN;
  }
  function stage8(S) {
    var first = true;
    for (var g = 0; g < 8 && !E.isSolved(S.state); g++) {
      var H = E.home(S.state), t = twists(H), o = plans()[FL.split('').map(function (f) { return t[f]; }).join('')], rot = null; if (!o) throw new Error('centros');
      E.ROT24.forEach(function (r) { var s = E.applySrc(S.state, r.src); if (faceOf(E.homeSticker(s[8])) === o.up && (o.t === 'half' || faceOf(E.homeSticker(s[32])) === o.fr) && (!rot || r.moves.length < rot.length)) rot = r.moves; });
      var cn = function (f) { return pname(function (c) { return S.nm(c); }, E.PIECES.findIndex(function (p) { return p.kind === 1 && p.slot.join() === AX[f].join(); })); };
      var st = E.applyAlg(S.state, rot), U = E.STK[E.SLOTS.findIndex(function (s) { return s.join() === '0,1,0'; })], F = E.STK[E.SLOTS.findIndex(function (s) { return s.join() === '0,0,1'; })], hl = E.track(o.t === 'half' ? U : U.concat(F), E.invertAlg(rot)), m = E.parseAlg(ALG[o.t]), learn = S.isLearn('a8');
      var gs = [{ label: 'Sujeta el cubo: el ' + cn(o.up) + ', arriba' + (o.t === 'pair' ? ', y el ' + cn(o.fr) + ', delante' : ''), alg: rot, why: 'Solo cambias cómo lo sujetas.' }];
      if (o.t === 'half') gs = gs.concat(learn ? [0, 1].map(function (i) { return { label: (i ? 'Repite lo mismo' : 'Primera vuelta') + " (R L U2 R' L' U)", alg: m.slice(i * 6, i * 6 + 6), why: i ? 'Con la segunda vuelta todo vuelve a su sitio, y el centro queda girado media vuelta.' : 'Derecha e izquierda abren, arriba da media vuelta, cierran y un giro de arriba. A mitad parece mezclado: sigue.' }; }) : [{ label: 'Media vuelta al centro de arriba', alg: m }]);
      else gs = gs.concat(learn ? halves(m, [6, 1, 6, 1]).map(function (x, i) { return { label: ['Coloca (', 'Gira (', 'Descoloca (', 'Cierra ('][i] + x.join(' ') + ')', alg: x, why: ['Tres parejas de caras opuestas. Cada pareja mueve en realidad la capa del medio, y así un centro cambia de sitio.', 'Este giro es el que gira el centro.', 'Las mismas tres parejas, al revés y en orden contrario.', 'El último giro lo compensa todo: solo quedan girados dos centros.'][i] }; }) : [{ label: 'Gira dos centros', alg: m }]);
      S.add(8, o.t === 'half' ? 'Media vuelta a un centro' : 'Un cuarto de vuelta a dos centros', (first ? 'Todas las piezas están en su sitio, pero hay centros girados y sobresalen. En un 3x3 normal también pasa y no se nota, porque son de un solo color. ' : 'Quedan más centros por girar. ') + (o.t === 'half' ? 'El ' + cn(o.up) + ' necesita media vuelta. Ponlo arriba.' : 'El ' + cn(o.up) + ' va arriba: girará un cuarto a la derecha. El ' + cn(o.fr) + ' va delante: girará un cuarto a la izquierda.'), gs, hl);
      first = false; if (st.length !== 72) throw new Error('estado');
    }
  }
  E.solve = function (state, opts) { return P.run(E, state, opts, [function (S) { if (!CS.isSolved(to3(S.state))) lessons3(S); }, stage8]); };

  /* --------------------------------------------------------------- el curso */
  E.ALG = ALG; E.LAST = 8; E.LEVEL = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 'a8' }; // comparte «Ya lo domino» con el 3x3
  E.NOTATION = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'", 'R2', 'x2', 'y'];
  E.noteText = 'Son las letras del 3x3. Cada una es una capa: la que tiene ese centro en medio, aunque por fuera se vea inclinada. Sin nada: un cuarto de vuelta en sentido horario, mirando ese centro de frente. Con apóstrofo (R\'): al revés. Con 2 (R2): media vuelta.';
  E.VIEW = { rx: -26, ry: -38, scale: 0.47, dy: 0 };
  E.hold = function (nm) { return 'Sujeta el cubo con la esquina ' + nm('U') + '-' + nm('F') + '-' + nm('R') + ' hacia ti y busca los dos centros: el ' + nm('U') + '-' + nm('F') + ' va arriba y el ' + nm('R') + '-' + nm('F') + ' delante. Los centros son las piezas que no se mueven al girar una capa.'; };
  E.course = function (nm) {
    var U = nm('U') + '-' + nm('F'), D = nm('D') + '-' + nm('B'), UND = function (l) { return { tag: 'Entender', cls: 'und', line: l }; }, MEM = function (l) { return { tag: 'Memorizar', cls: 'mem', line: l }; };
    var pid = function (k, n) { return E.PIECES.filter(function (p) { return p.kind === k && p.colors.length === n; }).map(function (p) { return p.id; }); };
    return [
      { n: 1, full: 'Cruz del centro ' + U, short: 'Cruz', kind: { tag: 'Intuitivo', cls: 'int', line: 'Es la cruz del 3x3. Lo nuevo es reconocer las piezas.' }, memo: 'Primero aprende a distinguir centros, aristas y esquinas. Lo demás ya te lo sabes.',
        why: 'El Axis es un 3x3 por dentro, con los cortes en diagonal. Tiene los mismos 6 centros, 12 aristas y 8 esquinas, y se mueven igual. Solo cambia la forma: en lugar de fijarte solo en los colores, buscas piezas que quedan lisas unas con otras.',
        how: ['Gira una capa: la pieza del medio, que solo da vueltas, es el centro. Cada centro lleva dos colores.', 'Las aristas son las que están entre dos centros. Hay seis de dos colores y seis grandes de un solo color.', 'Las esquinas son las otras: dos de tres colores y seis triángulos de un solo color.', 'Pon el centro ' + U + ' arriba y coloca a su alrededor las cuatro aristas que le tocan.'],
        check: 'Las cuatro aristas de arriba comparten un color con el centro de arriba y otro con el del lado. Si un centro está girado, habrá un escalón: se arregla en el último paso.', goal: 'Coloca las cuatro aristas alrededor del centro ' + U + '.', algs: [], pieces: [[pid(1, 2)[0], 'Centro'], [pid(2, 1)[0], 'Arista de un color'], [pid(2, 2)[0], 'Arista de dos colores'], [pid(3, 1)[0], 'Esquina de un color'], [pid(3, 3)[0], 'Esquina de tres colores']] },
      { n: 2, full: 'Esquinas de la primera capa', short: 'Esquinas', kind: UND('El paso 2 del 3x3, con los mismos giros.'), memo: 'Entenderlo: el ciclo R\' D\' R D sube la esquina a su hueco y la va girando.', chunks: [4],
        why: 'Las esquinas se suben igual que en el 3x3. Como cada una tiene una forma distinta, solo encaja bien en su hueco y en una posición.', how: ['Busca una esquina que vaya arriba y ponla justo debajo de su hueco.', 'Repite R\' D\' R D hasta que quede lisa con lo que tiene al lado (1, 3 o 5 veces).', 'Si está arriba pero sobresale, sácala con un ciclo y vuelve a subirla.'],
        check: 'La capa de arriba tiene la forma del cubo resuelto. Solo puede sobresalir su centro.', goal: 'Completa la primera capa.', algs: [['Subir la esquina', ALG.cornerIn, 'Repítelo hasta que encaje.']] },
      { n: 3, full: 'Capa del medio', short: 'Medio', kind: UND('El paso 3 del 3x3, con sus dos versiones.'), memo: 'Entenderlo: una mitad abre el hueco y la otra mete la arista.', chunks: [4, 4],
        why: 'Faltan las cuatro aristas del medio. Se reconocen porque sus colores están en los dos centros entre los que van.', how: ['Busca abajo una arista que vaya en el medio.', 'Gira la capa de abajo hasta ponerla debajo de uno de sus dos centros.', 'Métela a la derecha o a la izquierda con el algoritmo.', 'Si dudas de cuál es, mira la pieza marcada en el 3D: la forma no engaña.'],
        check: 'Las dos primeras capas son lisas, salvo quizá los centros.', goal: 'Coloca las cuatro aristas de la capa del medio.', algs: [['A la derecha', ALG.midRight, ''], ['A la izquierda', ALG.midLeft, '']] },
      { n: 4, full: 'Cruz de arriba', short: 'Cruz final', kind: MEM('Tu algoritmo de la cruz amarilla.'), memo: 'Memorizarlo en tres trozos: F · R U R\' U\' · F\'.', chunks: [1, 4, 1],
        why: 'Es la cruz amarilla del 3x3, pero aquí no hay una cara de un solo color. Una arista está bien orientada si enseña hacia arriba uno de los dos colores del centro de arriba (' + D + ').', how: ['Cuenta cuántas aristas de arriba están bien orientadas: 0, 2 o 4.', 'Con dos juntas (L), ponlas detrás y a la izquierda. Con dos enfrentadas (raya), en horizontal.', 'Haz el algoritmo: punto, L, raya y cruz, como siempre.'],
        check: 'Las cuatro aristas de arriba enseñan hacia arriba ' + nm('D') + ' o ' + nm('B') + '.', goal: 'Orienta las cuatro aristas de arriba.', algs: [['Cruz', ALG.yellowCross, 'El mismo del 3x3.']] },
      { n: 5, full: 'Aristas de arriba: su sitio', short: 'Aristas', kind: MEM('Tu algoritmo de las aristas.'), memo: 'Memorizarlo en dos mitades de 4 giros.', chunks: [4, 4],
        why: 'Las aristas ya miran arriba, y ahora van junto a los centros de sus colores.', how: ['Gira la capa de arriba y mira cuántas aristas comparten color con el centro de su lado.', 'Haz el algoritmo y vuelve a mirar.'], check: 'Cada arista de arriba comparte color con el centro de su lado.', goal: 'Lleva cada arista de arriba a su sitio.', algs: [['Aristas', ALG.yellowEdges, 'El mismo del 3x3.']] },
      { n: 6, full: 'Esquinas de arriba: su sitio', short: 'Esquinas (sitio)', kind: MEM('Tu algoritmo de las esquinas.'), memo: 'Memorizarlo en dos mitades. La segunda es la primera con los giros de R y de L al revés.', chunks: [4, 4],
        why: 'Primero cada esquina en su hueco, aunque sobresalga, y luego se giran.', how: ['Mira los colores de cada esquina y los de los tres centros que toca.', 'Pon la que esté en su sitio delante a la derecha.', 'Haz el algoritmo hasta que estén las cuatro.'], check: 'Cada esquina de arriba está en su hueco, aunque sobresalga.', goal: 'Lleva cada esquina de arriba a su hueco.', algs: [['Esquinas de sitio', ALG.yellowCorners, 'El mismo del 3x3.']] },
      { n: 7, full: 'Esquinas de arriba: su giro', short: 'Esquinas (giro)', kind: UND('El paso 7 del 3x3, igual.'), memo: 'Entenderlo: R\' D\' R D gira la esquina sobre sí misma. Se repite hasta que quede lisa.', chunks: [4],
        why: 'El ciclo gira una esquina y descoloca lo de abajo un momento. Al acabar la última, todo vuelve.', how: ['Trabaja siempre en la esquina de arriba, delante a la derecha.', 'Repite el ciclo hasta que quede lisa con las dos aristas de al lado.', 'Gira SOLO la capa de arriba para traer la siguiente.'], check: 'El cubo tiene su forma. Si algún centro sobresale, queda un paso.', goal: 'Gira cada esquina hasta que encaje.', algs: [['Orientar esquina', ALG.yellowTwist, 'Repítelo y luego gira solo U.']] },
      { n: 8, full: 'Centros', short: 'Centros', kind: MEM('Lo único que no está en el 3x3. A veces no hace falta.'), memo: 'Dos algoritmos con ritmo: uno es lo mismo dos veces y el otro es ir y volver.', chunks: [6, 6],
        why: 'En un 3x3 los centros también acaban girados, pero son lisos y de un color y no se nota. En el Axis cada centro lleva dos colores y una forma, así que hay que dejarlo derecho.', how: ['Mira qué centros sobresalen.', 'Si uno está al revés del todo, ponlo arriba y haz el de media vuelta.', 'Si hay dos que necesitan un cuarto, uno a cada lado, pon arriba el que gira a la derecha y delante el que gira a la izquierda.'],
        check: 'El Axis está resuelto: las seis caras son lisas y de un solo color.', goal: 'Endereza los centros que han quedado girados.', algs: [['Media vuelta a un centro', ALG.half, 'Lo mismo dos veces. No mueve nada más.', [6, 6]], ['Un cuarto a dos centros', ALG.pair, 'El de arriba gira a la derecha y el de delante a la izquierda.', [6, 1, 6, 1]]] }
    ];
  };
  return E;
});
