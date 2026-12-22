/* Cubo Tutor — cubo 5x5: modelo y solucionador por reducción, con lecciones explicadas.
 * Centros → aristas → paridad (si toca) → se resuelve como un 3x3 con el mismo método de solver.js.
 * Requiere CuboSolver. Funciona en navegador (window.CuboSolver5) y en Node (module.exports).
 *
 * Estado: array de 150 letras, mismas caras y orden que el 3x3 (URFDLB), 25 por cara (fila*5 + columna).
 * Movimientos: los del 3x3, más Rw, Lw, Uw… (dos capas a la vez) y 3Rw (tres capas).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./solver.js'));
  else root.CuboSolver5 = factory(root.CuboSolver);
})(typeof self !== 'undefined' ? self : this, function (CS) {
  'use strict';

  var FACES = CS.FACES, N = 5, NF = 25, NN = 150;

  /* ---------------------------------------------------------------- geometría */
  var POS = [], NRM = [], KEY = {};
  function keyOf(p, n) { return p.map(function (v) { return v + 0; }).join() + '|' + n.map(function (v) { return v + 0; }).join(); }
  (function () {
    for (var i = 0; i < NN; i++) {
      var r = ((i % NF) / N) | 0, c = i % N, g;
      switch ((i / NF) | 0) {
        case 0: g = [[c - 2, 2, r - 2], [0, 1, 0]]; break;
        case 1: g = [[2, 2 - r, 2 - c], [1, 0, 0]]; break;
        case 2: g = [[c - 2, 2 - r, 2], [0, 0, 1]]; break;
        case 3: g = [[c - 2, -2, 2 - r], [0, -1, 0]]; break;
        case 4: g = [[-2, 2 - r, c - 2], [-1, 0, 0]]; break;
        default: g = [[2 - c, 2 - r, -2], [0, 0, -1]];
      }
      POS[i] = g[0]; NRM[i] = g[1]; KEY[keyOf(g[0], g[1])] = i;
    }
  })();
  var AXES = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function rotCW(a, v) {
    var x = [a[1] * v[2] - a[2] * v[1], a[2] * v[0] - a[0] * v[2], a[0] * v[1] - a[1] * v[0]], d = dot(a, v);
    return [-x[0] + a[0] * d, -x[1] + a[1] * d, -x[2] + a[2] * d];
  }
  // SRC[mov][i] = de qué posición viene lo que queda en i
  var SRC = {};
  function after(a, b) { var o = new Uint8Array(NN); for (var i = 0; i < NN; i++) o[i] = a[b[i]]; return o; } // primero a, luego b
  function addMove(name, axis, min) {
    var s = new Uint8Array(NN), i;
    for (i = 0; i < NN; i++) if (dot(POS[i], axis) >= min) s[KEY[keyOf(rotCW(axis, POS[i]), rotCW(axis, NRM[i]))]] = i; else s[i] = i;
    SRC[name] = s; SRC[name + '2'] = after(s, s); SRC[name + "'"] = after(after(s, s), s);
  }
  'URFDLB'.split('').forEach(function (f) { addMove(f, AXES[f], 2); addMove(f + 'w', AXES[f], 1); addMove('3' + f + 'w', AXES[f], 0); });
  'xyz'.split('').forEach(function (f) { addMove(f, AXES[f], -9); });

  var parseAlg = CS.parseAlg, invertToken = CS.invertToken;
  function compose(alg) {
    var t = parseAlg(alg), s = new Uint8Array(NN), i;
    for (i = 0; i < NN; i++) s[i] = i;
    t.forEach(function (m) { if (!SRC[m]) throw new Error('movimiento desconocido: ' + m); s = after(s, SRC[m]); });
    return s;
  }
  function applySrc(st, s) { var o = new Array(NN); for (var i = 0; i < NN; i++) o[i] = st[s[i]]; return o; }
  function applyMove(st, m) { if (!SRC[m]) throw new Error('movimiento desconocido: ' + m); return applySrc(st, SRC[m]); }
  function applyAlg(st, alg) { return applySrc(st, compose(alg)); }
  // adónde han ido unas pegatinas tras unos movimientos (para resaltar las piezas mientras se mueven)
  function track(facelets, alg) {
    var s = compose(alg), to = {}; for (var i = 0; i < NN; i++) to[s[i]] = i;
    return facelets.map(function (f) { return to[f]; });
  }
  function solvedState() { var s = []; for (var i = 0; i < NN; i++) s.push(FACES[(i / NF) | 0]); return s; }
  function isSolved(st) { for (var i = 0; i < NN; i++) if (st[i] !== st[((i / NF) | 0) * NF + 12]) return false; return true; }

  /* ------------------------------------------------------------------- piezas */
  var CEN = [6, 7, 8, 11, 13, 16, 17, 18];         // centros móviles de una cara; impares = cruz (+), pares = esquinas (x)
  // el 3x3 «de dentro»: esquinas, centro de cada arista y centro fijo
  var TO3 = []; (function () { for (var f = 0; f < 6; f++) [0, 2, 4, 10, 12, 14, 20, 22, 24].forEach(function (k) { TO3.push(f * NF + k); }); })();
  function reduce(st) { return TO3.map(function (i) { return st[i]; }); }
  // SLOTS[e] = [ala, centro, ala], cada una con sus dos pegatinas en el mismo orden de caras que EDGES_F
  var FR = 8; // delante-derecha: donde se juntan las aristas
  var SLOTS = CS.EDGES_F.map(function (e) {
    var a = TO3[e[0]], b = TO3[e[1]], pa = POS[a], ax = pa[0] === 0 ? 0 : pa[1] === 0 ? 1 : 2;
    return [-1, 0, 1].map(function (t) { var p = pa.slice(); p[ax] = t; return [KEY[keyOf(p, NRM[a])], KEY[keyOf(p, NRM[b])]]; });
  });
  var JOINS = []; // [ala a, ala b, centro a, centro b, arista, ala]
  SLOTS.forEach(function (s, e) { [0, 2].forEach(function (w) { JOINS.push([s[w][0], s[w][1], s[1][0], s[1][1], e, w]); }); });
  // las 24 alas en un orden de pegatinas que los giros conservan: un ala nunca se da la vuelta en su sitio
  var WINGS = (function () {
    var seen = {}, q = [SLOTS[0][0].slice()], out = []; seen[q[0].join()] = 1;
    while (q.length) {
      var w = q.shift(); out.push(w);
      ['U', 'R', 'F', 'D', 'L', 'B', 'Uw', 'Rw', 'Fw'].forEach(function (m) {
        var n = track(w, m), k = n.join(); if (!seen[k]) { seen[k] = 1; q.push(n); }
      });
    }
    return out;
  })();
  function joinOk(st, j) { return st[j[0]] === st[j[2]] && st[j[1]] === st[j[3]]; }
  function countJoins(st) { var n = 0; for (var i = 0; i < 24; i++) if (joinOk(st, JOINS[i])) n++; return n; }
  function centerCount(st, f) { var c = st[f * NF + 12], n = 0; CEN.forEach(function (k) { if (st[f * NF + k] === c) n++; }); return n; }
  function faceOfCenter(st, c) { for (var f = 0; f < 6; f++) if (st[f * NF + 12] === c) return f; return -1; }
  function centersDone(st) { for (var f = 0; f < 6; f++) if (centerCount(st, f) !== 8) return false; return true; }

  /* --------------------------------------------------------------- validación */
  function validate(st) {
    var errors = [], cnt = {}, i, f;
    FACES.split('').forEach(function (c) { cnt[c] = 0; });
    for (i = 0; i < NN; i++) cnt[st[i]] = (cnt[st[i]] || 0) + 1;
    for (i = 0; i < 6; i++) if (cnt[FACES[i]] !== NF) errors.push({ code: 'count', color: FACES[i], n: cnt[FACES[i]] });
    if (errors.length) return { ok: false, errors: errors };
    var cp = {}, cx = {};
    for (f = 0; f < 6; f++) CEN.forEach(function (k) { var o = k % 2 ? cp : cx, c = st[f * NF + k]; o[c] = (o[c] || 0) + 1; });
    for (i = 0; i < 6; i++) if (cp[FACES[i]] !== 4 || cx[FACES[i]] !== 4) { errors.push({ code: 'centers5' }); break; }
    var r = reduce(st), c3 = {}, bad3 = false;
    r.forEach(function (c) { c3[c] = (c3[c] || 0) + 1; });
    for (i = 0; i < 6; i++) if (c3[FACES[i]] !== 9) bad3 = true;
    if (bad3) errors.push({ code: 'impossible' }); else errors = errors.concat(CS.validate(r).errors);
    var have = {}, home = {}, wok = true;
    WINGS.forEach(function (w) { have[st[w[0]] + st[w[1]]] = 1; home[FACES[(w[0] / NF) | 0] + FACES[(w[1] / NF) | 0]] = 1; });
    Object.keys(home).forEach(function (k) { if (!have[k]) wok = false; });
    if (!wok) errors.push({ code: 'wings5' });
    return { ok: errors.length === 0, errors: errors };
  }

  function rotateFaceBlock(st, face, times) {
    var out = st.slice(), base = face * NF, t, r, c;
    for (t = 0; t < times; t++) { var cur = out.slice(); for (r = 0; r < N; r++) for (c = 0; c < N; c++) out[base + r * N + c] = cur[base + (N - 1 - c) * N + r]; }
    return out;
  }
  function applyRots(st, rots) { for (var f = 0; f < 6; f++) if (rots[f]) st = rotateFaceBlock(st, f, rots[f]); return st; }
  // los giros de las fotos se deducen del 3x3 de dentro y se confirman con las alas
  function autoFixRotations(st) {
    return CS.autoFixRotations(reduce(st)).map(function (r) { return { state: applyRots(st, r.rots), rots: r.rots, cost: r.cost }; })
      .filter(function (r) { return validate(r.state).ok; });
  }
  function autoFixBest(st) {
    var ok = autoFixRotations(st);
    if (ok.length) return { state: ok[0].state, rots: ok[0].rots, exact: true };
    var b = CS.autoFixBest(reduce(st));
    return { state: applyRots(st, b.rots), rots: b.rots, exact: false };
  }

  /* -------------------------------------------------------------- algoritmos */
  var ALG = {
    trio: "Rw U2 Rw'",                         // cambia la columna derecha de delante por una de arriba
    one: "Rw U Rw' U Rw U2 Rw'",               // cambia una sola esquina de centro
    store: "R U' R'",                          // guarda la arista de delante-derecha arriba
    flip: "R U R' F R' F' R",                  // voltea la arista de delante-derecha
    parity: "Rw U2 x Rw U2 Rw U2 3Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'"
  };
  function opts(f) { return [[], [f], [f + '2'], [f + "'"]]; }
  function product(lists) { return lists.reduce(function (acc, l) { var o = []; acc.forEach(function (a) { l.forEach(function (b) { o.push(a.concat(b)); }); }); return o; }, [[]]); }
  function moveCost(ts) { return ts.reduce(function (n, t) { return n + (/^[xyz]/.test(t) ? 0.5 : /^B/.test(t) ? 1.6 : 1); }, 0); }

  // jugadas de centros: [preparación] + trío o + algoritmo de una pieza, desde la cara de delante o la de abajo
  var centerPlays = null;
  function getCenterPlays() {
    if (centerPlays) return centerPlays;
    var trios = [ALG.trio, "Rw U Rw'", "Rw U' Rw'"], out = [];
    function add(pre, kind, alg, below) {
      var core = parseAlg(alg); if (below) core = core.map(function (t) { return t[0] === 'R' ? 'Rw2' : t; });
      pre.forEach(function (p) { var m = p.concat(core); out.push({ pre: p, core: core, kind: kind, below: below, moves: m, cost: moveCost(m) + (below ? 0.7 : 0), src: compose(m) }); });
    }
    [false, true].forEach(function (below) {
      var pre = product(below ? [opts('D'), opts('U')] : [opts('y'), opts('F'), opts('U')]);
      trios.forEach(function (t) { add(pre, 'trio', t, below); });
      add(pre, 'one', ALG.one, below);
    });
    return (centerPlays = out);
  }
  // jugadas de aristas: preparar con giros de fuera + rebanar + (guardar | voltear) + deshacer la rebanada
  var edgeData = null;
  function getEdgeData() {
    if (edgeData) return edgeData;
    var outer = [], setups = [[]], n2, plays = [];
    ['U', 'D', 'R', 'L', 'F', 'B'].forEach(function (f) { outer.push(f, f + "'", f + '2'); });
    outer.forEach(function (a) { setups.push([a]); });
    outer.forEach(function (a) { outer.forEach(function (b) { if (a[0] !== b[0]) setups.push([a, b]); }); });
    n2 = setups.length;
    outer.forEach(function (a) { outer.forEach(function (b) { if (a[0] !== b[0]) outer.forEach(function (c) { if (b[0] !== c[0] && a[0] !== c[0]) setups.push([a, b, c]); }); }); });
    ['Uw', "Uw'", 'Uw2', 'Dw', "Dw'", 'Dw2'].forEach(function (s) {
      [ALG.store, "R U R'", "R U2 R'", ALG.flip].forEach(function (r) {
        var rep = parseAlg(r), m = [s].concat(rep, [invertToken(s)]);
        plays.push({ slice: s, rep: rep, flip: r === ALG.flip, moves: m, cost: m.length, src: compose(m) });
      });
    });
    return (edgeData = { setups: setups.map(function (m) { return { moves: m, cost: moveCost(m), src: null }; }), n2: n2, plays: plays });
  }
  function setupSrc(s) { return s.src || (s.src = compose(s.moves)); }

  // azar repetible: el mismo cubo da siempre las mismas lecciones
  function rng(st) {
    var a = 2166136261; st.forEach(function (c) { a = Math.imul(a ^ c.charCodeAt(0), 16777619); });
    return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ------------------------------------------------------------------ centros */
  var CENTER_ORDER = ['U', 'D', 'F', 'R', 'B', 'L']; // los dos últimos son vecinos: el último sale solo
  var TO_TOP = [[], ["z'"], ['x'], ['x2'], ['z'], ["x'"]];
  function planCenters(st, jitter, rnd) {
    var plays = getCenterPlays(), plan = [], total = 0;
    for (var ci = 0; ci < 6; ci++) {
      var c = CENTER_ORDER[ci], turn = TO_TOP[faceOfCenter(st, c)], steps = [];
      if (centerCount(st, faceOfCenter(st, c)) === 8) { plan.push({ color: c, turn: [], steps: [] }); continue; }
      st = applyAlg(st, turn); total += turn.length;
      while (centerCount(st, 0) < 8) {
        var p0 = 0, x0 = 0, i, k, f, best = null, full = [];
        for (i = 0; i < 8; i++) if (st[CEN[i]] === c) { if (CEN[i] % 2) p0++; else x0++; }
        for (f = 1; f < 6; f++) full[f] = centerCount(st, f) === 8;
        for (i = 0; i < plays.length; i++) {
          var q = plays[i], s = q.src, p = 0, x = 0;
          for (k = 0; k < 8; k++) if (st[s[CEN[k]]] === c) { if (CEN[k] % 2) p++; else x++; }
          // primero la cruz del centro; las esquinas solo cuentan si la cruz no empeora
          if (p < p0 || (p === p0 && x <= x0)) continue;
          var score = q.cost / Math.max(0.4, (p - p0) * 2 + x - x0) * (1 + jitter * rnd());
          if (best && score >= best.score) continue;
          var ok = true;
          for (f = 1; f < 6 && ok; f++) {
            var o = (s[f * NF + 12] / NF) | 0;
            if (full[o]) for (k = 0; k < 8; k++) if (st[s[f * NF + CEN[k]]] !== st[o * NF + 12]) { ok = false; break; }
          }
          if (ok) best = { score: score, q: q, dp: p - p0, dx: x - x0 };
        }
        if (!best) return null;
        steps.push(best); total += best.q.moves.length; st = applySrc(st, best.q.src);
      }
      plan.push({ color: c, turn: turn, steps: steps });
    }
    return { plan: plan, total: total };
  }

  /* ------------------------------------------------------------------ aristas */
  function edgesPending(st) { var b = {}; JOINS.forEach(function (j) { if (!joinOk(st, j)) b[j[4]] = 1; }); return Object.keys(b).map(Number); }
  function isParity(st) { return countJoins(st) === 22 && edgesPending(st).length === 1; }
  // visible: la pareja se tiene que ver junta delante a la derecha tras rebanar, y no se puede separar ninguna ya hecha
  function joinsInFront(st, as, pl) {
    var cut = SRC[pl.slice], w = SLOTS[FR][pl.slice[0] === 'U' ? 2 : 0], m = SLOTS[FR][1];
    return st[as[cut[w[0]]]] === st[as[m[0]]] && st[as[cut[w[1]]]] === st[as[m[1]]];
  }
  function findEdgePlay(st, from, to, jitter, rnd, minGain, accept, visible) {
    var D = getEdgeData(), had = JOINS.map(function (j) { return joinOk(st, j); }), base = had.filter(Boolean).length, best = null;
    for (var i = from; i < to; i++) {
      var a = D.setups[i], as = setupSrc(a);
      for (var m = 0; m < D.plays.length; m++) {
        var pl = D.plays[m], s = pl.src, n = 0;
        for (var j = 0; j < 24; j++) { var J = JOINS[j]; if (st[as[s[J[0]]]] === st[as[s[J[2]]]] && st[as[s[J[1]]]] === st[as[s[J[3]]]]) n++; }
        if (n - base < minGain) continue;
        var score = (a.cost + pl.cost) / Math.max(0.5, n - base) * (1 + jitter * rnd());
        if (best && score >= best.score) continue;
        if (visible && !joinsInFront(st, as, pl)) continue;
        if (accept && !accept(applySrc(applySrc(st, as), s))) continue;
        best = { score: score, setup: a, play: pl, gain: n - base };
      }
    }
    return best;
  }
  function planEdges(st, jitter, rnd) {
    var D = getEdgeData(), steps = [], total = 0;
    while (countJoins(st) < 24 && !isParity(st)) {
      if (steps.length > 40) return null;
      var b = findEdgePlay(st, 0, D.n2, jitter, rnd, 1, null, true) || findEdgePlay(st, D.n2, D.setups.length, jitter, rnd, 1, null, true);
      // ninguna jugada suma: una de transición que deja la paridad a la vista o permite sumar en la siguiente
      if (!b) b = findEdgePlay(st, 0, D.n2, 0, rnd, 0, isParity) ||
        findEdgePlay(st, 0, D.n2, 0, rnd, -1, function (s2) { return !!findEdgePlay(s2, 0, D.n2, 0, rnd, countJoins(st) - countJoins(s2) + 1); });
      if (!b) return null;
      steps.push(b); total += b.setup.moves.length + b.play.moves.length;
      st = applySrc(applySrc(st, setupSrc(b.setup)), b.play.src);
    }
    return { steps: steps, total: total };
  }

  /* ---------------------------------------------------------------- lecciones */
  function Session(state, names) { this.state = state.slice(); this.names = names; this.lessons = []; }
  Session.prototype.nm = function (c) { return this.names[c] || c; };
  Session.prototype.add = function (stage, title, text, groups, hl) {
    var before = this.state, moves = [], gs = [];
    groups.forEach(function (g) { var t = parseAlg(g.alg); if (!t.length) return; moves = moves.concat(t); gs.push({ label: g.label, why: g.why || '', moves: t }); });
    this.state = applyAlg(before, moves);
    this.lessons.push({ stage: stage, title: title, text: text, groups: gs, moves: moves, focus: [], hl: hl || [], before: before });
  };
  function pieces(n) { return n === 1 ? '1 pieza' : n + ' piezas'; }

  function lessonsCenters(S, plan) {
    plan.forEach(function (cp, ci) {
      var stage = Math.min(3, ci + 1), C = S.nm(cp.color);
      if (!cp.steps.length) {
        var f0 = faceOfCenter(S.state, cp.color);
        S.add(stage, 'Centro ' + C + ': ya está', 'El centro ' + C + ' ya tiene sus 9 pegatinas' + (ci === 5 ? ': al terminar los otros cinco, el último sale solo.' : '. No hay que hacer nada.'), [], CEN.map(function (k) { return f0 * NF + k; }));
        return;
      }
      cp.steps.forEach(function (b, si) {
        var q = b.q, groups = [], first = si === 0, inCross = b.dp > 0, below = q.below, from = below ? 'abajo' : 'delante';
        var turn = first ? cp.turn : [], st0 = applyAlg(S.state, turn), src = compose(turn.concat(q.moves)), hl = [];
        // piezas que entran: arriba al terminar y que antes no estaban en esa cara
        CEN.forEach(function (k) { var s = q.src[k]; if (s >= NF && st0[s] === cp.color) hl.push(src[k]); });
        if (turn.length) groups.push({ label: 'Pon arriba el centro ' + C, alg: turn, why: 'El centro que estás haciendo se trabaja siempre arriba, así la receta es siempre la misma.' });
        q.pre.forEach(function (t) {
          if (t[0] === 'y') groups.push({ label: 'Gira el cubo: pon delante la cara con ' + C, alg: [t], why: 'Buscamos las piezas de color ' + C + ' en las caras de los lados y ponemos esa cara delante.' });
          else if (t[0] === 'F' || t[0] === 'D') groups.push({ label: 'Gira la cara de ' + from + ' para preparar la pieza', alg: [t], why: q.kind === 'one' ? 'La pieza ' + C + ' tiene que quedar en la columna derecha del centro de ' + from + ', en la esquina ' + (below ? 'más cercana a ti' : 'de arriba') + '.' : 'Lo que va a subir es la columna derecha del centro de ' + from + ' (la segunda desde el borde). Girar una cara no estropea ningún centro.' });
          else groups.push({ label: 'Gira la capa de arriba para preparar el hueco', alg: [t], why: q.kind === 'one' ? 'El hueco que quieres rellenar debe quedar detrás a la izquierda.' : 'Así, lo que baje a cambio será lo que sobra y no las piezas ' + C + ' que ya tienes.' });
        });
        var gain = b.dp + b.dx, text;
        if (q.kind === 'trio') {
          var u = q.core[1];
          groups.push({ label: 'Sube la columna', alg: [q.core[0]], why: 'Giras dos capas a la vez. La columna derecha del centro de ' + from + ' sube a la cara de arriba con ' + (hl.length === 1 ? 'la pieza ' : 'las piezas ') + C + '. Los demás centros se abren un momento: es normal.' });
          groups.push({ label: 'Aparta lo que has subido', alg: [u], why: 'Al girar la capa de arriba, las piezas nuevas se apartan y en la columna derecha queda lo que va a bajar.' });
          groups.push({ label: 'Baja la columna', alg: [q.core[2]], why: 'Es el primer giro al revés. Todos los centros se cierran otra vez y las piezas nuevas se quedan arriba.' });
          text = (inCross ? 'Rellena la cruz del centro ' + C + ' con ' : 'Rellena las esquinas del centro ' + C + ' con ') + pieces(hl.length) + (hl.length === 1 ? ' que brilla' : ' que brillan') + ' en la cara de ' + from + '. Es el trío de siempre: subir, apartar y bajar.' +
            (b.dx < 0 && inCross ? ' Al hacerlo puede bajar alguna esquina de centro que ya estaba: no importa, las esquinas se rellenan después.' : '');
        } else {
          groups.push({ label: 'Primer trío (' + q.core.slice(0, 3).join(' ') + ')', alg: q.core.slice(0, 3), why: 'Sube la columna, gira arriba y baja. Con este algoritmo solo se cambia una pieza de sitio; el resto vuelve.' });
          groups.push({ label: 'Segunda parte (' + q.core.slice(3).join(' ') + ')', alg: q.core.slice(3), why: 'Otro trío, ahora con media vuelta. Al acabar, la pieza ' + C + ' está en el hueco y lo demás sigue igual.' });
          text = 'Falta alguna esquina del centro ' + C + ' y el trío normal se llevaría otra buena. Usa el algoritmo de una sola pieza: cambia la esquina que brilla por el hueco de detrás a la izquierda.';
        }
        S.add(stage, 'Centro ' + C + ': ' + (inCross ? 'cruz' : 'esquinas') + (gain > 0 ? ' (+' + gain + ')' : ''), text, groups, hl);
      });
    });
  }

  // giros del cubo entero (como mucho dos) para volver a blanco arriba y verde delante
  function homeTurn(st) {
    var rots = [[]], one = []; 'xyz'.split('').forEach(function (r) { one.push(r, r + "'", r + '2'); });
    one.forEach(function (a) { rots.push([a]); }); one.forEach(function (a) { one.forEach(function (b) { if (a[0] !== b[0]) rots.push([a, b]); }); });
    for (var i = 0; i < rots.length; i++) { var t = applyAlg(st, rots[i]); if (t[12] === 'U' && t[2 * NF + 12] === 'F') return rots[i]; }
    throw new Error('orientación');
  }
  function edgeName(S, a, b) { return S.nm(a) + '-' + S.nm(b); }
  var WHERE = ['arriba a la derecha', 'arriba delante', 'arriba a la izquierda', 'arriba detrás', 'abajo a la derecha', 'abajo delante', 'abajo a la izquierda', 'abajo detrás', 'delante a la derecha', 'delante a la izquierda', 'detrás a la izquierda', 'detrás a la derecha'];

  function lessonsEdges(S, plan) {
    var turn = homeTurn(S.state);
    if (turn.length) S.add(4, 'Coloca el cubo', 'Los seis centros están hechos. Pon ' + S.nm('U') + ' arriba y ' + S.nm('F') + ' delante para empezar con las aristas.', [{ label: 'Gira el cubo entero', alg: turn, why: 'En las aristas ya no hace falta girar el cubo entero: todas se juntan delante a la derecha.' }], []);
    plan.steps.forEach(function (b) {
      var pl = b.play, st = S.state, st1 = applyAlg(st, b.setup.moves), up = pl.slice[0] === 'U', wi = up ? 2 : 0;
      // en delante-derecha la rebanada trae un ala: ¿de dónde y de qué arista?
      var slot = SLOTS[FR], cut = SRC[pl.slice], wing = slot[wi].map(function (f) { return cut[f]; }), mid = slot[1];
      if (POS[slot[2][0]][1] !== 1) throw new Error('orden de alas');
      var good = st1[wing[0]] === st1[mid[0]] && st1[wing[1]] === st1[mid[1]];
      var name = edgeName(S, st1[mid[0]], st1[mid[1]]), fromE = -1;
      SLOTS.forEach(function (s, e) { s.forEach(function (w) { if (w.indexOf(wing[0]) >= 0) fromE = e; }); });
      var groups = [], back = invertToken(pl.slice), capa = up ? 'arriba' : 'abajo';
      if (b.setup.moves.length) groups.push({ label: 'Prepara: ' + (good ? 'el centro delante a la derecha y su ala ' + WHERE[fromE] : 'coloca las dos aristas'), alg: b.setup.moves, why: 'Solo giras caras de fuera: así no se rompe ningún centro ni ninguna arista ya hecha.' });
      groups.push({ label: 'Rebana: ' + (good ? 'junta el ala con su centro' : 'mueve el ala'), alg: [pl.slice], why: 'Giras dos capas a la vez, contando desde ' + capa + '. ' + (good ? 'Mira delante a la derecha: el ala ' + name + ' se junta con el centro de su arista. ' : '') + 'Los centros de los lados se abren: es normal.' });
      if (pl.flip) {
        groups.push({ label: 'Voltea la arista: primera parte', alg: pl.rep.slice(0, 3), why: 'Con pocas aristas pendientes no conviene guardar esta arriba. Se le da la vuelta en su sitio para que la pareja no se separe al volver.' });
        groups.push({ label: 'Voltea la arista: segunda parte', alg: pl.rep.slice(3), why: 'La arista vuelve a delante a la derecha, pero del revés.' });
      } else groups.push({ label: 'Guarda la pareja arriba', alg: pl.rep, why: 'La pareja se va a la capa de arriba, donde la rebanada no la toca, y baja en su lugar una arista que aún no está hecha.' });
      groups.push({ label: 'Deshaz la rebanada', alg: [back], why: 'Es la rebanada al revés: los centros se cierran y la pareja sigue junta.' });
      var hl = good ? [0, 1].map(function (i) { return wing[i]; }).concat(mid) : [], s0 = compose(b.setup.moves);
      hl = hl.map(function (f) { return s0[f]; });
      var before = countJoins(st), text;
      if (b.gain > 0) text = 'Busca el centro de la arista ' + name + ' y un ala con los mismos dos colores: son las que brillan. ' + (pl.flip ? 'Rebana, voltea y deshaz la rebanada.' : 'Rebana, guarda y deshaz la rebanada.') + ' Llevas ' + before + ' de 24 alas en su sitio y al acabar tendrás ' + (before + b.gain) + '.' + (b.gain > 1 ? ' Verás que de paso encaja alguna más.' : '');
      else text = 'Aquí ninguna jugada suma alas directamente. Esta cambia las que están cruzadas y deja el cubo listo para el siguiente paso.';
      S.add(4, b.gain > 0 ? 'Arista ' + name + (b.gain > 1 ? ' (+' + b.gain + ' alas)' : '') : 'Descruza las últimas aristas', text, groups, hl);
    });
    if (!plan.steps.length) S.add(4, 'Aristas: ya están', 'Las aristas ya están juntas. No hay que hacer nada en este paso.', [], []);
  }

  function lessonsParity(S) {
    if (countJoins(S.state) === 24) return;
    var e = edgesPending(S.state)[0], s = SLOTS[e], hl = s[0].concat(s[1], s[2]), name = edgeName(S, S.state[s[1][0]], S.state[s[1][1]]);
    var D = getEdgeData(), par = compose(ALG.parity), setup = null;
    for (var i = 0; i < D.n2; i++) { var t = applySrc(applySrc(S.state, setupSrc(D.setups[i])), par); if (countJoins(t) === 24 && centersDone(t)) { setup = D.setups[i].moves; break; } }
    if (!setup) throw new Error('paridad');
    var a = parseAlg(ALG.parity), groups = [];
    if (setup.length) groups.push({ label: 'Lleva la arista arriba delante', alg: setup, why: 'El algoritmo siempre arregla la arista que está arriba delante.' });
    groups.push({ label: 'Parte 1 (' + a.slice(0, 7).join(' ') + ')', alg: a.slice(0, 7), why: 'Fíjate en el ritmo: un giro de dos capas a la derecha y luego U2, siempre alternados. La x gira el cubo entero.' });
    groups.push({ label: 'Parte 2 (' + a.slice(7, 11).join(' ') + ')', alg: a.slice(7, 11), why: "3Rw' gira tres capas desde la derecha. Después, Lw es el único giro de la izquierda. Es la parte que más se olvida: repítela despacio." });
    groups.push({ label: 'Parte 3 (' + a.slice(11).join(' ') + ')', alg: a.slice(11), why: "Vuelve el ritmo fácil: Rw' y Rw alternados, con U2 en medio." });
    var h = homeTurn(applyAlg(S.state, setup.concat(a)));
    if (h.length) groups.push({ label: 'Vuelve a poner ' + S.nm('U') + ' arriba y ' + S.nm('F') + ' delante', alg: h });
    S.add(5, 'Paridad: arista ' + name, 'Solo queda la arista ' + name + ', con las dos alas cambiadas entre sí. Esto no pasa en el 3x3 y tiene su propio algoritmo. No has hecho nada mal: sale más o menos la mitad de las veces.', groups, hl);
  }

  // piezas del 3x3 (por colores) → pegatinas del 5x5
  function focusFacelets(st, focus) {
    var out = [], key = function (a) { return a.slice().sort().join(''); };
    (focus || []).forEach(function (cols) {
      var k = key(cols);
      if (cols.length === 2) SLOTS.forEach(function (s) { if (key(s[1].map(function (f) { return st[f]; })) === k) out = out.concat(s[0], s[1], s[2]); });
      else CS.CORNERS_F.forEach(function (c) { var f5 = c.map(function (f) { return TO3[f]; }); if (key(f5.map(function (f) { return st[f]; })) === k) out = out.concat(f5); });
    });
    return out;
  }

  /* ---------------------------------------------------------------------- API */
  var BASE = 5; // los pasos 6 a 12 son los pasos 1 a 7 del 3x3
  var lastPlan = null;
  function reduction(state, names) {
    var key = state.join('') + JSON.stringify(names);
    if (lastPlan && lastPlan.key === key) return lastPlan;
    var S = new Session(state, names), rnd = rng(state), best = null, i, p;
    if (!centersDone(state)) {
      for (i = 0; i < 25; i++) { p = planCenters(state, i ? 0.6 : 0, rnd); if (p && (!best || p.total < best.total)) best = p; }
      if (!best) throw new Error('centros');
      lessonsCenters(S, best.plan);
    } else ['U', 'D', 'F'].forEach(function (c, k) { S.add(k + 1, k < 2 ? 'Centro ' + S.nm(c) + ': ya está' : 'Centros de los lados: ya están', 'No hay que hacer nada en este paso.', [], []); });
    if (!centersDone(S.state)) throw new Error('centros incompletos');
    var ready = applyAlg(S.state, homeTurn(S.state)); best = null;
    for (i = 0; i < 4; i++) { p = planEdges(ready, i ? 0.4 : 0, rnd); if (p && (!best || p.total < best.total)) best = p; }
    if (!best) throw new Error('aristas');
    lessonsEdges(S, best);
    lessonsParity(S);
    if (countJoins(S.state) !== 24 || !centersDone(S.state)) throw new Error('reducción incompleta');
    return (lastPlan = { key: key, lessons: S.lessons, state: S.state });
  }
  // opts.levels: niveles de los 7 pasos del 3x3, igual que en CuboSolver.solve
  function solve(state, o) {
    o = o || {};
    var names = o.names || CS.NAMES_DEFAULT, v = validate(state);
    if (!v.ok) return { ok: false, errors: v.errors };
    if (isSolved(state)) return { ok: true, lessons: [], totalMoves: 0, finalState: state.slice() };
    var red, r3;
    try { red = reduction(state, names); } catch (e) { return { ok: false, errors: [{ code: 'internal', message: String(e && e.message || e) }] }; }
    r3 = CS.solve(reduce(red.state), { names: names, levels: o.levels, learn: o.learn });
    if (!r3.ok) return r3;
    var st = red.state, lessons = red.lessons.slice();
    r3.lessons.forEach(function (l) {
      var c = {}; Object.keys(l).forEach(function (k) { c[k] = l[k]; });
      c.stage = l.stage + BASE; c.before = st; c.hl = focusFacelets(st, l.focus);
      st = applyAlg(st, l.moves); lessons.push(c);
    });
    if (!isSolved(st)) return { ok: false, errors: [{ code: 'internal', message: 'no queda resuelto' }] };
    var total = 0; lessons.forEach(function (l) { l.moves.forEach(function (m) { if (!/^[xyz]/.test(m)) total++; }); });
    return { ok: true, lessons: lessons, totalMoves: total, finalState: st };
  }
  function scramble(n, rnd) {
    rnd = rnd || Math.random;
    var alg = [], last = '', f, t, w = ['', 'w'], mods = ['', "'", '2'];
    for (var i = 0; i < n; i++) { do { f = FACES[(rnd() * 6) | 0]; } while (f === last); last = f; t = f + w[(rnd() * 2) | 0] + mods[(rnd() * 3) | 0]; alg.push(t); }
    return { state: applyAlg(solvedState(), alg), alg: alg };
  }

  return {
    N: N, BASE: BASE, FACES: FACES, NAMES_DEFAULT: CS.NAMES_DEFAULT, ALG: ALG, POS: POS, NRM: NRM, SLOTS: SLOTS, WINGS: WINGS,
    applyMove: applyMove, applyAlg: applyAlg, parseAlg: parseAlg, invertToken: invertToken, track: track,
    solvedState: solvedState, isSolved: isSolved, validate: validate, reduce: reduce, countJoins: countJoins, centerCount: centerCount, centersDone: centersDone, faceOfCenter: faceOfCenter,
    rotateFaceBlock: rotateFaceBlock, autoFixRotations: autoFixRotations, autoFixBest: autoFixBest,
    solve: solve, scramble: scramble
  };
});
