/* Cubo Tutor — cubo 4x4: modelo y solucionador por reducción, con lecciones explicadas.
 * Centros → aristas → se resuelve como un 3x3 con el mismo método de solver.js, parando en las dos paridades
 * en el momento en que se ven: la de la cruz de arriba y la de las esquinas.
 * Requiere CuboSolver. Funciona en navegador (window.CuboSolver4) y en Node (module.exports).
 *
 * Estado: array de 96 letras, mismas caras y orden que el 3x3 (URFDLB), 16 por cara (fila*4 + columna).
 * El 4x4 no tiene centros fijos. La postura «de casa» se define por una esquina: la U-R-F arriba, delante a la derecha.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./solver.js'));
  else root.CuboSolver4 = factory(root.CuboSolver);
})(typeof self !== 'undefined' ? self : this, function (CS) {
  'use strict';

  var FACES = CS.FACES, N = 4, NF = 16, NN = 96, H = 1.5;

  /* ---------------------------------------------------------------- geometría */
  var POS = [], NRM = [], KEY = {};
  function keyOf(p, n) { return p.map(function (v) { return v + 0; }).join() + '|' + n.map(function (v) { return v + 0; }).join(); }
  (function () {
    for (var i = 0; i < NN; i++) {
      var r = (((i % NF) / N) | 0) - H, c = i % N - H, g;
      switch ((i / NF) | 0) {
        case 0: g = [[c, H, r], [0, 1, 0]]; break;
        case 1: g = [[H, -r, -c], [1, 0, 0]]; break;
        case 2: g = [[c, -r, H], [0, 0, 1]]; break;
        case 3: g = [[c, -H, -r], [0, -1, 0]]; break;
        case 4: g = [[-H, -r, c], [-1, 0, 0]]; break;
        default: g = [[-c, -r, -H], [0, 0, -1]];
      }
      POS[i] = g[0]; NRM[i] = g[1]; KEY[keyOf(g[0], g[1])] = i;
    }
  })();
  var AXES = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function rotCW(a, v) { var x = cross(a, v), d = dot(a, v); return [-x[0] + a[0] * d, -x[1] + a[1] * d, -x[2] + a[2] * d]; }
  // SRC[mov][i] = de qué posición viene lo que queda en i
  var SRC = {};
  function after(a, b) { var o = new Uint8Array(NN); for (var i = 0; i < NN; i++) o[i] = a[b[i]]; return o; } // primero a, luego b
  function addMove(name, axis, min) {
    var s = new Uint8Array(NN), i;
    for (i = 0; i < NN; i++) if (dot(POS[i], axis) >= min) s[KEY[keyOf(rotCW(axis, POS[i]), rotCW(axis, NRM[i]))]] = i; else s[i] = i;
    SRC[name] = s; SRC[name + '2'] = after(s, s); SRC[name + "'"] = after(after(s, s), s);
  }
  'URFDLB'.split('').forEach(function (f) { addMove(f, AXES[f], 1.5); addMove(f + 'w', AXES[f], 0.5); });
  'xyz'.split('').forEach(function (f) { addMove(f, AXES[f], -9); });

  var parseAlg = CS.parseAlg, invertToken = CS.invertToken;
  function compose(alg) {
    var s = new Uint8Array(NN), i;
    for (i = 0; i < NN; i++) s[i] = i;
    parseAlg(alg).forEach(function (m) { if (!SRC[m]) throw new Error('movimiento desconocido: ' + m); s = after(s, SRC[m]); });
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
  function isSolved(st) { for (var i = 0; i < NN; i++) if (st[i] !== st[((i / NF) | 0) * NF]) return false; return true; }

  /* ------------------------------------------------------------------- piezas */
  var CEN = [5, 6, 9, 10]; // las 4 piezas de centro de cada cara, todas móviles
  // SLOTS[e] = las dos piezas de cada arista, con sus pegatinas en el mismo orden de caras que EDGES_F. En delante-derecha: [abajo, arriba]
  var FR = 8; // delante-derecha: donde se juntan las aristas
  function big(p) { return p.map(function (v) { return v * H; }); }
  var SLOTS = CS.EDGES_F.map(function (e) {
    var p = CS.POS[e[0]], ax = p.findIndex(function (v) { return !v; });
    return [-0.5, 0.5].map(function (t) { var q = big(p); q[ax] = t; return e.map(function (f) { return KEY[keyOf(q, CS.NRM[f])]; }); });
  });
  var CORNERS = CS.CORNERS_F.map(function (c) { return c.map(function (f) { return KEY[keyOf(big(CS.POS[f]), CS.NRM[f])]; }); });
  // el 3x3 «de dentro»: esquinas, una pieza de cada arista y una de cada centro (solo tiene sentido con todo agrupado)
  var TO3 = [];
  CS.CORNERS_F.forEach(function (c, i) { c.forEach(function (f, k) { TO3[f] = CORNERS[i][k]; }); });
  CS.EDGES_F.forEach(function (e, i) { e.forEach(function (f, k) { TO3[f] = SLOTS[i][0][k]; }); });
  for (var fc = 0; fc < 6; fc++) TO3[fc * 9 + 4] = fc * NF + CEN[0];
  function reduce(st) { return TO3.map(function (i) { return st[i]; }); }
  // las 24 piezas de arista en un orden de pegatinas que los giros conservan: ninguna se da la vuelta en su sitio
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
  function pairOk(st, s) { return st[s[0][0]] === st[s[1][0]] && st[s[0][1]] === st[s[1][1]]; }
  function countPairs(st) { var n = 0; for (var e = 0; e < 12; e++) if (pairOk(st, SLOTS[e])) n++; return n; }
  function countAt(st, f, c) { var n = 0; for (var k = 0; k < 4; k++) if (st[f * NF + CEN[k]] === c) n++; return n; }
  function centerCount(st, f) { return countAt(st, f, st[f * NF + CEN[0]]); }
  function faceOfNormal(n) { for (var f = 0; f < 6; f++) if (dot(NRM[f * NF], n) === 1) return f; return -1; }
  function opposite(f) { return (f + 3) % 6; }
  // dado dónde están el blanco y el verde, dónde va cada color: el orden de los colores no se puede elegir
  function scheme(u, f) {
    var r = faceOfNormal(cross(NRM[u * NF], NRM[f * NF]));
    return { U: u, F: f, R: r, D: opposite(u), B: opposite(f), L: opposite(r) };
  }
  function centersDone(st) {
    var at = {}, f;
    for (f = 0; f < 6; f++) { if (centerCount(st, f) !== 4) return false; at[st[f * NF + CEN[0]]] = f; }
    if (Object.keys(at).length !== 6 || at.D !== opposite(at.U) || at.F === opposite(at.U)) return false;
    var s = scheme(at.U, at.F);
    return FACES.split('').every(function (c) { return s[c] === at[c]; });
  }
  // las 24 posturas del cubo, como mucho dos giros
  var ROTS = (function () {
    var seen = {}, out = [], one = [[]]; 'xyz'.split('').forEach(function (r) { one.push([r], [r + "'"], [r + '2']); });
    one.concat([].concat.apply([], one.slice(1).map(function (a) { return one.slice(1).map(function (b) { return a.concat(b); }); })))
      .forEach(function (m) { var s = compose(m), k = s.join(); if (!seen[k]) { seen[k] = 1; out.push({ moves: m, src: s }); } });
    return out;
  })();
  // postura de casa: la esquina U-R-F (blanco-rojo-verde) arriba, delante a la derecha, con el blanco arriba
  function home(st) {
    var c = CORNERS[0];
    for (var i = 0; i < ROTS.length; i++) { var s = ROTS[i].src; if (st[s[c[0]]] === 'U' && st[s[c[1]]] === 'R' && st[s[c[2]]] === 'F') return applySrc(st, s); }
    return st.slice();
  }
  // con los centros hechos: giros para tener el blanco arriba y el verde delante
  function homeTurn(st) {
    for (var i = 0; i < ROTS.length; i++) { var s = ROTS[i].src; if (st[s[CEN[0]]] === 'U' && st[s[2 * NF + CEN[0]]] === 'F') return ROTS[i].moves; }
    throw new Error('orientación');
  }

  /* --------------------------------------------------------------- validación */
  // esquina con sus tres colores en el orden de giro correcto → [cuál es, cuánto está girada]
  var CID = {}, WID = {};
  CS.CORNERS_F.forEach(function (c, i) {
    var k = c.map(function (f) { return FACES[(f / 9) | 0]; });
    for (var o = 0; o < 3; o++) CID[k[(3 - o) % 3] + k[(4 - o) % 3] + k[(5 - o) % 3]] = [i, o];
  });
  WINGS.forEach(function (w) { WID[FACES[(w[0] / NF) | 0] + FACES[(w[1] / NF) | 0]] = 1; });
  function cornerId(st, i) { var c = CORNERS[i]; return CID[st[c[0]] + st[c[1]] + st[c[2]]]; }
  function countCorners(st) { var seen = {}, n = 0; for (var i = 0; i < 8; i++) { var c = cornerId(st, i); if (c && !seen[c[0]]) { seen[c[0]] = 1; n++; } } return n; }
  function countWings(st) { var seen = {}, n = 0; for (var i = 0; i < 24; i++) { var w = WINGS[i], k = st[w[0]] + st[w[1]]; if (WID[k] && !seen[k]) { seen[k] = 1; n++; } } return n; }
  function validate(st) {
    var errors = [], cnt = {}, cc = {}, i, f;
    FACES.split('').forEach(function (c) { cnt[c] = 0; cc[c] = 0; });
    for (i = 0; i < NN; i++) cnt[st[i]] = (cnt[st[i]] || 0) + 1;
    for (i = 0; i < 6; i++) if (cnt[FACES[i]] !== NF) errors.push({ code: 'count', color: FACES[i], n: cnt[FACES[i]] });
    if (errors.length) return { ok: false, errors: errors };
    for (f = 0; f < 6; f++) CEN.forEach(function (k) { cc[st[f * NF + k]]++; });
    if (FACES.split('').some(function (c) { return cc[c] !== 4; })) errors.push({ code: 'centers4' });
    var seen = {}, tw = 0, bad = false, dup = false;
    for (i = 0; i < 8; i++) { var c = cornerId(st, i); if (!c) { bad = true; continue; } if (seen[c[0]]) dup = true; seen[c[0]] = 1; tw += c[1]; }
    if (bad) errors.push({ code: 'corners4' }); else if (dup) errors.push({ code: 'duplicate' }); else if (tw % 3) errors.push({ code: 'twist' });
    if (countWings(st) !== 24) errors.push({ code: 'wings4' });
    return { ok: errors.length === 0, errors: errors };
  }

  function rotateFaceBlock(st, face, times) {
    var out = st.slice(), base = face * NF, t, r, c;
    for (t = 0; t < times; t++) { var cur = out.slice(); for (r = 0; r < N; r++) for (c = 0; c < N; c++) out[base + r * N + c] = cur[base + (N - 1 - c) * N + r]; }
    return out;
  }
  // Busca cómo encajan 6 caras sueltas. perms: qué cara de entrada va en cada hueco; first: giros que se prueban en el hueco de arriba.
  // Sin centros fijos solo ayudan las piezas: esquinas primero y, si pintan bien, también las aristas.
  // strict: descarta en cuanto una esquina completa es imposible (rápido cuando los colores están bien leídos).
  var CLOSED = [[], [], [], [], [], []]; CORNERS.forEach(function (c, i) { CLOSED[Math.max.apply(null, c.map(function (f) { return (f / NF) | 0; }))].push(i); });
  function fit(st, perms, first, strict) {
    var best = -1, out = [], blocks = [], f, t, i, cur = new Array(NN), rots = [0, 0, 0, 0, 0, 0];
    for (f = 0; f < 6; f++) { blocks[f] = []; for (t = 0; t < 4; t++) blocks[f][t] = rotateFaceBlock(st, f, t).slice(f * NF, f * NF + NF); }
    perms.forEach(function (pm) {
      (function rec(s) {
        if (s === 6) {
          var c = countCorners(cur); if (c + 24 < best) return; // ni con todas las aristas bien llegaría
          var sc = c + countWings(cur); if (sc < best) return;
          var cost = rots.reduce(function (a, r) { return a + (r === 3 ? 1 : r); }, 0), cand = { state: cur.slice(), rots: rots.slice(), score: sc, cost: cost };
          if (sc > best) { best = sc; out = []; }
          out.push(cand); return;
        }
        for (var r = 0; r < (s ? 4 : first); r++) { rots[s] = r; var b = blocks[pm[s]][r]; for (i = 0; i < NF; i++) cur[s * NF + i] = b[i]; if (!strict || CLOSED[s].every(function (k) { return cornerId(cur, k); })) rec(s + 1); }
      })(0);
    });
    return out;
  }
  function autoFixRotations(st) {
    return fit(st, [[0, 1, 2, 3, 4, 5]], 4, true).filter(function (r) { return r.score === 32 && validate(r.state).ok; }).sort(function (a, b) { return a.cost - b.cost; });
  }
  // 6 fotos en cualquier orden y giro → el cubo en su postura de casa. dup: dos fotos son la misma cara.
  function arrange(st) {
    var perms = [];
    (function rec(p, left) { if (!left.length) { perms.push(p); return; } left.forEach(function (v) { rec(p.concat(v), left.filter(function (w) { return w !== v; })); }); })([0], [1, 2, 3, 4, 5]);
    var good = fit(st, perms, 1, true).filter(function (r) { return validate(r.state).ok; }), asIs = home(st).join('');
    if (!good.length) { // dos caras de un cubo poco mezclado pueden ser iguales: solo es un error si nada encaja
      var i, j, t, f, faces = [];
      for (f = 0; f < 6; f++) faces.push([0, 1, 2, 3].map(function (r) { return rotateFaceBlock(st, f, r).slice(f * NF, f * NF + NF).join(''); }));
      for (i = 0; i < 6; i++) for (j = i + 1; j < 6; j++) for (t = 0; t < 4; t++) if (faces[i][0] === faces[j][t]) return { dup: [i, j] };
    }
    // si más de una combinación encaja, gana la que respeta el orden en que se hicieron las fotos
    var pick = good.filter(function (r) { return home(r.state).join('') === asIs; })[0] || good[0] || fit(st, perms, 1)[0];
    return { state: home(pick.state), exact: good.length > 0 };
  }
  function autoFixBest(st) { var r = autoFixRotations(st)[0]; return r ? { state: r.state, exact: true } : { state: st, exact: false }; }

  /* -------------------------------------------------------------- algoritmos */
  var ALG = {
    trio: "Rw U2 Rw'",                         // cambia la columna derecha de delante por una de arriba
    one: "Rw U Rw' U Rw U2 Rw'",               // cambia una sola pieza de centro
    store: "R U' R'",                          // guarda la arista de delante-derecha arriba
    flip: "R U R' F R' F' R",                  // voltea la arista de delante-derecha
    parityCross: "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'", // da la vuelta a la arista de arriba delante
    parityCorners: "Rw2 F2 U2 Rw2 R2 U2 F2 Rw2" // cambia entre sí las aristas de arriba delante y arriba detrás
  };
  function opts(f) { return [[], [f], [f + '2'], [f + "'"]]; }
  function product(lists) { return lists.reduce(function (acc, l) { var o = []; acc.forEach(function (a) { l.forEach(function (b) { o.push(a.concat(b)); }); }); return o; }, [[]]); }
  function moveCost(ts) { return ts.reduce(function (n, t) { return n + (/^[xyz]/.test(t) ? 0.5 : /^B/.test(t) ? 1.6 : 1); }, 0); }
  // a qué cara va cada cara con los giros del cubo entero que haya en la lista
  function turnFaces(moves) {
    var s = compose(moves.filter(function (m) { return /^[xyz]/.test(m); })), to = [];
    for (var i = 0; i < 6; i++) to[(s[i * NF] / NF) | 0] = i;
    return to;
  }

  // jugadas de centros: [preparación] + trío o + algoritmo de una pieza, desde la cara de delante o la de abajo
  var centerPlays = null;
  function getCenterPlays() {
    if (centerPlays) return centerPlays;
    var out = [];
    function add(pre, kind, alg, below) {
      var core = parseAlg(alg); if (below) core = core.map(function (t) { return t[0] === 'R' ? 'Rw2' : t; });
      pre.forEach(function (p) { var m = p.concat(core); out.push({ pre: p, core: core, kind: kind, below: below, moves: m, cost: moveCost(m) + (below ? 0.7 : 0), src: compose(m), to: turnFaces(p) }); });
    }
    [false, true].forEach(function (below) {
      var pre = product(below ? [opts('D'), opts('U')] : [opts('y'), opts('F'), opts('U')]);
      [ALG.trio, "Rw U Rw'", "Rw U' Rw'"].forEach(function (t) { add(pre, 'trio', t, below); });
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
    // siempre se rebana por arriba: con dos piezas por arista no hace falta más, y es una cosa menos que recordar
    ['Uw', "Uw'", 'Uw2'].forEach(function (s) {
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
    var plays = getCenterPlays(), plan = [], total = 0, at = {}; // at: en qué cara va cada color ya decidido
    function richest(c, faces) {
      var best = -1, bf = 0; faces.forEach(function (f) { var n = countAt(st, f, c) + (jitter ? 1.2 : 0.01) * rnd(); if (countAt(st, f, c) === 4) n = 9; if (n > best) { best = n; bf = f; } }); return bf;
    }
    function moveAt(to) { Object.keys(at).forEach(function (c) { at[c] = to[at[c]]; }); }
    for (var ci = 0; ci < 6; ci++) {
      var c = CENTER_ORDER[ci], steps = [];
      if (ci === 0) at.U = richest(c, [0, 1, 2, 3, 4, 5]);
      else if (ci === 1) at.D = opposite(at.U);
      else if (ci === 2) at = scheme(at.U, richest(c, [0, 1, 2, 3, 4, 5].filter(function (f) { return f !== at.U && f !== at.D; })));
      if (countAt(st, at[c], c) === 4) { plan.push({ color: c, turn: [], steps: [], face: at[c] }); continue; }
      var turn = TO_TOP[at[c]];
      st = applyAlg(st, turn); moveAt(turnFaces(turn)); total += turn.length;
      while (countAt(st, 0, c) < 4) {
        var x0 = countAt(st, 0, c), best = null, full = Object.keys(at).filter(function (d) { return d !== c && countAt(st, at[d], d) === 4; });
        for (var i = 0; i < plays.length; i++) {
          var q = plays[i], s = q.src, x = 0, k;
          for (k = 0; k < 4; k++) if (st[s[CEN[k]]] === c) x++;
          if (x <= x0) continue;
          var score = q.cost / (x - x0) * (1 + jitter * rnd());
          if (best && score >= best.score) continue;
          var ok = full.every(function (d) { return CEN.every(function (k2) { return st[s[q.to[at[d]] * NF + k2]] === d; }); });
          if (ok) best = { score: score, q: q, gain: x - x0, have: x };
        }
        if (!best) return null;
        steps.push(best); total += best.q.moves.length; st = applySrc(st, best.q.src); moveAt(best.q.to);
      }
      plan.push({ color: c, turn: turn, steps: steps });
    }
    return { plan: plan, total: total };
  }

  /* ------------------------------------------------------------------ aristas */
  // Mientras queden más de dos aristas se rebana y se guarda, y la pareja se tiene que ver junta delante a la derecha tras rebanar.
  // Con las dos últimas (last) no queda ninguna arista suelta que bajar: se rebana, se voltea y se deshace, y encajan las dos a la vez.
  function pairInFront(st, as, pl) {
    var cut = SRC[pl.slice], lo = SLOTS[FR][0], up = SLOTS[FR][1];
    return st[as[cut[up[0]]]] === st[as[lo[0]]] && st[as[cut[up[1]]]] === st[as[lo[1]]];
  }
  function findEdgePlay(st, from, to, jitter, rnd, last) {
    var D = getEdgeData(), base = countPairs(st), best = null;
    for (var i = from; i < to; i++) {
      var a = D.setups[i], as = setupSrc(a);
      for (var m = 0; m < D.plays.length; m++) {
        var pl = D.plays[m], s = pl.src, n = 0;
        if (pl.flip !== last || (!last && !pairInFront(st, as, pl))) continue;
        for (var e = 0; e < 12; e++) { var S = SLOTS[e]; if (st[as[s[S[0][0]]]] === st[as[s[S[1][0]]]] && st[as[s[S[0][1]]]] === st[as[s[S[1][1]]]]) n++; }
        if (n - base < (last ? 2 : 1)) continue;
        var score = (a.cost + pl.cost) / Math.max(0.5, n - base) * (1 + jitter * rnd());
        if (best && score >= best.score) continue;
        best = { score: score, setup: a, play: pl, gain: n - base };
      }
    }
    return best;
  }
  function planEdges(st, jitter, rnd) {
    var D = getEdgeData(), steps = [], total = 0;
    while (countPairs(st) < 12) {
      if (steps.length > 30) return null;
      var last = countPairs(st) === 10;
      var b = findEdgePlay(st, 0, D.n2, jitter, rnd, last) || findEdgePlay(st, D.n2, D.setups.length, jitter, rnd, last);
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
    var l = { stage: stage, title: title, text: text, groups: gs, moves: moves, focus: [], hl: hl || [], before: before };
    this.lessons.push(l); return l;
  };

  function centerPlace(S, c) {
    var W = S.nm('U'), G = S.nm('F'), R = S.nm('R');
    return {
      U: 'El 4x4 no tiene un centro fijo que te diga de qué color es cada cara: lo decides tú. Usamos la cara que ya tiene más ' + W + '.',
      D: 'El ' + S.nm('D') + ' va siempre en la cara de enfrente del ' + W + '.',
      F: 'El ' + G + ' puede ir en cualquiera de los cuatro lados: usamos el que ya tiene más.',
      R: 'Este ya no se elige: con el ' + W + ' arriba y el ' + G + ' delante, el ' + R + ' va a la derecha. Si lo pones en otro lado, el cubo no se puede terminar.',
      B: 'El ' + S.nm('B') + ' va enfrente del ' + G + '.',
      L: 'El ' + S.nm('L') + ' va enfrente del ' + R + '.'
    }[c];
  }
  function lessonsCenters(S, plan) {
    plan.forEach(function (cp, ci) {
      var stage = Math.min(3, ci + 1), C = S.nm(cp.color), place = centerPlace(S, cp.color);
      if (!cp.steps.length) {
        S.add(stage, 'Centro ' + C + ': ya está', 'El centro ' + C + ' ya tiene sus 4 piezas' + (ci === 5 ? ': al terminar los otros cinco, el último sale solo.' : '. No hay que hacer nada. ' + place), [], CEN.map(function (k) { return cp.face * NF + k; }));
        return;
      }
      cp.steps.forEach(function (b, si) {
        var q = b.q, groups = [], first = si === 0, below = q.below, from = below ? 'abajo' : 'delante';
        var turn = first ? cp.turn : [], st0 = applyAlg(S.state, turn), src = compose(turn.concat(q.moves)), hl = [];
        // piezas que entran: arriba al terminar y que antes no estaban en esa cara
        CEN.forEach(function (k) { var s = q.src[k]; if (s >= NF && st0[s] === cp.color) hl.push(src[k]); });
        if (turn.length) groups.push({ label: 'Pon arriba la cara del centro ' + C, alg: turn, why: place + ' El centro que estás haciendo se trabaja siempre arriba, así la receta es siempre la misma.' });
        q.pre.forEach(function (t) {
          if (t[0] === 'y') groups.push({ label: 'Gira el cubo: pon delante la cara con ' + C, alg: [t], why: 'Buscamos las piezas de color ' + C + ' en las caras de los lados y ponemos esa cara delante.' });
          else if (t[0] === 'F' || t[0] === 'D') groups.push({ label: 'Gira la cara de ' + from + ' para preparar la pieza', alg: [t], why: q.kind === 'one' ? 'La pieza ' + C + ' tiene que quedar en la columna derecha del centro de ' + from + ', en la esquina ' + (below ? 'más cercana a ti' : 'de arriba') + '.' : 'Lo que va a subir es la columna derecha del centro de ' + from + ' (la segunda desde el borde). Girar una cara no estropea ningún centro.' });
          else groups.push({ label: 'Gira la capa de arriba para preparar el hueco', alg: [t], why: q.kind === 'one' ? 'El hueco que quieres rellenar debe quedar detrás a la izquierda.' : 'Así, lo que baje a cambio será lo que sobra y no las piezas ' + C + ' que ya tienes.' });
        });
        var text;
        if (q.kind === 'trio') {
          groups.push({ label: 'Sube la columna', alg: [q.core[0]], why: 'Giras dos capas a la vez. La columna derecha del centro de ' + from + ' sube a la cara de arriba con ' + (hl.length === 1 ? 'la pieza ' : 'las piezas ') + C + '. Los demás centros se abren un momento: es normal.' });
          groups.push({ label: 'Aparta lo que has subido', alg: [q.core[1]], why: 'Al girar la capa de arriba, las piezas nuevas se apartan y en la columna derecha queda lo que va a bajar.' });
          groups.push({ label: 'Baja la columna', alg: [q.core[2]], why: 'Es el primer giro al revés. Todos los centros se cierran otra vez y las piezas nuevas se quedan arriba.' });
          text = 'Sube al centro ' + C + ' ' + (hl.length === 1 ? 'la pieza que brilla' : 'la pareja que brilla') + ' en la cara de ' + from + '. Es el trío de siempre: subir, apartar y bajar.' + (hl.length > b.gain ? ' A cambio baja una pieza ' + C + ' que ya estaba, pero sales ganando.' : '');
        } else {
          groups.push({ label: 'Primer trío (' + q.core.slice(0, 3).join(' ') + ')', alg: q.core.slice(0, 3), why: 'Sube la columna, gira arriba y baja. Con este algoritmo solo se cambia una pieza de sitio; el resto vuelve.' });
          groups.push({ label: 'Segunda parte (' + q.core.slice(3).join(' ') + ')', alg: q.core.slice(3), why: 'Otro trío, ahora con media vuelta. Al acabar, la pieza ' + C + ' está en el hueco y lo demás sigue igual.' });
          text = 'Aquí el trío normal se llevaría otra pieza buena. Usa el algoritmo de una sola pieza: cambia la que brilla por el hueco de detrás a la izquierda.';
        }
        if (first) text += ' ' + place;
        S.add(stage, 'Centro ' + C + ': ' + b.have + ' de 4', text, groups, hl);
      });
    });
  }

  function edgeName(S, a, b) { return S.nm(a) + '-' + S.nm(b); }
  var WHERE = ['arriba a la derecha', 'arriba delante', 'arriba a la izquierda', 'arriba detrás', 'abajo a la derecha', 'abajo delante', 'abajo a la izquierda', 'abajo detrás', 'delante a la derecha', 'delante a la izquierda', 'detrás a la izquierda', 'detrás a la derecha'];

  function lessonsEdges(S, plan) {
    var turn = homeTurn(S.state), W = S.nm('U'), G = S.nm('F');
    if (turn.length) S.add(4, 'Coloca el cubo', 'Los seis centros están hechos. Pon ' + W + ' arriba y ' + G + ' delante para empezar con las aristas.', [{ label: 'Gira el cubo entero', alg: turn, why: 'En las aristas ya no hace falta girar el cubo entero: todas se juntan delante a la derecha.' }], []);
    plan.steps.forEach(function (b) {
      var pl = b.play, st = S.state, st1 = applyAlg(st, b.setup.moves), lo = SLOTS[FR][0], cut = SRC[pl.slice], back = [invertToken(pl.slice)];
      // la rebanada trae la pieza de arriba de delante-derecha: ¿de qué arista?
      var wing = SLOTS[FR][1].map(function (f) { return cut[f]; }), fromE = -1, s0 = compose(b.setup.moves), groups = [], before = countPairs(st);
      SLOTS.forEach(function (s, e) { s.forEach(function (w) { if (w.indexOf(wing[0]) >= 0) fromE = e; }); });
      var name = edgeName(S, st1[lo[0]], st1[lo[1]]), outside = 'Solo giras caras de fuera: así no se rompe ningún centro ni ninguna arista ya hecha.';
      if (pl.flip) {
        var up = SLOTS[FR][1], name2 = edgeName(S, st1[up[0]], st1[up[1]]);
        if (b.setup.moves.length) groups.push({ label: 'Prepara: una delante a la derecha y la otra ' + WHERE[fromE], alg: b.setup.moves, why: outside + ' Fíjate en la altura: las dos piezas ' + name + ' tienen que quedar abajo y las dos ' + name2 + ', arriba.' });
        groups.push({ label: 'Rebana', alg: [pl.slice], why: 'Giras dos capas a la vez, contando desde arriba. Las piezas de arriba de las dos aristas se cambian de sitio. Todavía no encaja nada: falta voltear.' });
        groups.push({ label: 'Voltea la arista: primera parte', alg: pl.rep.slice(0, 3), why: 'Ya no queda ninguna arista suelta que bajar, así que no se puede guardar. Se le da la vuelta a la de delante a la derecha en su sitio.' });
        groups.push({ label: 'Voltea la arista: segunda parte', alg: pl.rep.slice(3), why: 'La arista vuelve a delante a la derecha, pero del revés: lo que estaba arriba ahora está abajo.' });
        groups.push({ label: 'Deshaz la rebanada', alg: back, why: 'Las piezas de arriba se vuelven a cambiar y ahora encajan las dos aristas a la vez. Los centros se cierran.' });
        S.add(4, 'Las dos últimas: ' + name + ' y ' + name2, 'Solo quedan dos aristas, ' + name + ' y ' + name2 + ', con las piezas cruzadas: son las que brillan. Rebana, voltea y deshaz la rebanada: se arreglan las dos de golpe y tendrás las 12.', groups,
          [].concat.apply([], SLOTS[FR].concat(SLOTS[fromE])).map(function (f) { return s0[f]; }));
        return;
      }
      if (b.setup.moves.length) groups.push({ label: 'Prepara: una pieza delante a la derecha, abajo; su pareja ' + WHERE[fromE] + ', arriba', alg: b.setup.moves, why: outside });
      groups.push({ label: 'Rebana: junta la pareja', alg: [pl.slice], why: 'Giras dos capas a la vez, contando desde arriba. Mira delante a la derecha: las dos piezas ' + name + ' se han juntado. Los centros de los lados se abren: es normal.' });
      groups.push({ label: 'Guarda la pareja arriba', alg: pl.rep, why: 'La pareja se va a la capa de arriba, donde la rebanada no la separa, y baja en su lugar una arista que aún no está hecha.' });
      groups.push({ label: 'Deshaz la rebanada', alg: back, why: 'Es la rebanada al revés: los centros se cierran y la pareja sigue junta.' });
      S.add(4, 'Arista ' + name + (b.gain > 1 ? ' (+' + b.gain + ' aristas)' : ''), 'Busca las dos piezas ' + name + ': son las que brillan. Rebana, guarda y deshaz la rebanada. Llevas ' + before + ' de 12 aristas y al acabar tendrás ' + (before + b.gain) + '.' + (b.gain > 1 ? ' Verás que de paso se junta alguna más.' : ''), groups, wing.concat(lo).map(function (f) { return s0[f]; }));
    });
    if (!plan.steps.length) S.add(4, 'Aristas: ya están', 'Las aristas ya están juntas. No hay que hacer nada en este paso.', [], []);
  }

  // Paridad de la cruz: arriba hay 1 o 3 aristas bien orientadas, algo imposible en un 3x3
  function lessonCrossParity(S) {
    var r = reduce(S.state), n = CS.upEdgesUp(r), Y = S.nm('D');
    if (n % 2 === 0) return;
    var pre = opts('U').filter(function (o) { return reduce(applyAlg(S.state, o))[7] !== 'D'; })[0], placed = applyAlg(S.state, pre), a = parseAlg(ALG.parityCross), groups = [];
    var s0 = compose(pre), hl = SLOTS[1][0].concat(SLOTS[1][1]).map(function (f) { return s0[f]; });
    if (pre.length) groups.push({ label: 'Pon delante la arista del revés', alg: pre, why: 'El algoritmo da la vuelta a la arista que está arriba delante.' + (n === 1 ? ' Hay tres del revés: vale cualquiera de ellas.' : '') });
    groups.push({ label: 'Parte 1 (' + a.slice(0, 7).join(' ') + ')', alg: a.slice(0, 7), why: 'Fíjate en el ritmo: un giro de dos capas a la derecha y luego U2, siempre alternados. La x gira el cubo entero.' });
    groups.push({ label: 'Parte 2 (' + a.slice(7, 11).join(' ') + ')', alg: a.slice(7, 11), why: "Aquí cambia el ritmo: Rw' y después Lw, el único giro de la izquierda. Es la parte que más se olvida: repítela despacio." });
    groups.push({ label: 'Parte 3 (' + a.slice(11).join(' ') + ')', alg: a.slice(11), why: "Vuelve el ritmo fácil: Rw' y Rw alternados, con U2 en medio." });
    var l = S.add(8, 'Paridad de la cruz', 'Arriba hay ' + (n === 1 ? 'una sola arista' : 'tres aristas') + ' con el ' + Y + ' hacia arriba, y en un 3x3 siempre son 0, 2 o 4. Pasa porque una arista del 4x4 son dos piezas y han quedado juntas del revés. No has hecho nada mal: sale la mitad de las veces y tiene su propio algoritmo.', groups, hl);
    l.top = { shape: n === 1 ? 'una sola' : 'tres', now: CS.topMask(r), placed: CS.topMask(reduce(placed)) };
    if (CS.upEdgesUp(reduce(S.state)) % 2) throw new Error('paridad de la cruz');
  }

  // Paridad de las esquinas: con las aristas en su sitio hay dos esquinas cambiadas (o las cuatro en rueda)
  function cornersOdd(st) {
    var r = reduce(st), key = function (a) { return a.slice().sort().join(''); }, p = [0, 1, 2, 3].map(function (i) {
      var k = key(CS.CORNERS_F[i].map(function (f) { return r[f]; }));
      return [0, 1, 2, 3].filter(function (j) { return key(CS.CORNERS_F[j].map(function (f) { return r[4 + 9 * ((f / 9) | 0)]; })) === k; })[0];
    }), n = 0;
    for (var i = 0; i < 4; i++) for (var j = i + 1; j < 4; j++) if (p[i] > p[j]) n++;
    return n % 2 === 1;
  }
  function lessonsCornerParity(S, o) {
    if (!cornersOdd(S.state)) return;
    var ca = parseAlg(CS.ALG.yellowCorners), a = parseAlg(ALG.parityCorners);
    if (CS.cornersPlaced(reduce(S.state)) !== 2) {
      var seqs = [[]], seq = null;
      for (var d = 0; d < 2 && !seq; d++) {
        seqs = [].concat.apply([], seqs.map(function (q) { return opts('y').map(function (y) { return q.concat([y]); }); }));
        seq = seqs.filter(function (q) { return CS.cornersPlaced(reduce(q.reduce(function (t, y) { return applyAlg(t, y.concat(ca)); }, S.state))) === 2; })[0];
      }
      if (!seq) throw new Error('paridad de esquinas: no se ve');
      seq.forEach(function (pre, k) {
        var seen = k === seq.length - 1;
        S.add(11, 'Mira las esquinas', k ? 'Sigue sin haber ninguna esquina en su sitio. Repite el algoritmo de las esquinas y vuelve a mirar.' : 'Ninguna esquina de arriba está en su sitio. Haz como en el 3x3: aplica el algoritmo de las esquinas y vuelve a mirar. Si aparece una buena, todo es normal; si aparecen dos, es paridad.', [
          { label: 'Gira el cubo', alg: pre, why: 'Desde aquí, el algoritmo deja antes la paridad a la vista.' },
          { label: 'Primera mitad (' + ca.slice(0, 4).join(' ') + ')', alg: ca.slice(0, 4), why: 'Es tu algoritmo de las esquinas de siempre: mueve tres y deja una quieta.' },
          { label: 'Segunda mitad (' + ca.slice(4).join(' ') + ')', alg: ca.slice(4), why: 'Cuenta ahora las esquinas que están en su sitio, aunque estén giradas: ' + (seen ? 'hay dos.' : 'todavía ninguna.') }]);
      });
    }
    S.add(11, 'Paridad de las esquinas', 'Hay justo dos esquinas en su sitio y las otras dos están cambiadas entre sí. En un 3x3 es imposible: siempre hay 0, 1 o 4 bien puestas. Se arregla con un algoritmo corto, todo de medias vueltas, que cambia dos aristas de arriba; después las vuelves a colocar y el cubo ya es un 3x3 normal.', [
      { label: 'Ida (' + a.slice(0, 3).join(' ') + ')', alg: a.slice(0, 3), why: 'Son todo medias vueltas, así que da igual el sentido. Da igual también qué cara tengas delante, con el ' + S.nm('D') + ' arriba.' },
      { label: 'Centro (' + a.slice(3, 5).join(' ') + ')', alg: a.slice(3, 5), why: 'Rw2 y R2 seguidos: la cara de fuera vuelve a su sitio y en realidad solo gira la capa de dentro. Esa es la clave del algoritmo.' },
      { label: 'Vuelta (' + a.slice(5).join(' ') + ')', alg: a.slice(5), why: 'Es la ida leída al revés. Al acabar, la arista de arriba delante y la de arriba detrás se han cambiado; lo demás sigue igual.' }], SLOTS[1][0].concat(SLOTS[1][1], SLOTS[3][0], SLOTS[3][1]));
    take(S, CS.solveSteps(reduce(S.state), o, 5, 5).lessons, function () { return 11; }, function (l) {
      l.title = 'Recoloca las aristas'; l.text = 'Es otra vez el paso de las aristas de arriba, con el mismo algoritmo. ' + l.text;
    });
    if (cornersOdd(S.state)) throw new Error('paridad de esquinas');
  }

  // piezas del 3x3 (por colores) → pegatinas del 4x4
  function focusFacelets(st, focus) {
    var out = [], key = function (a) { return a.slice().sort().join(''); };
    (focus || []).forEach(function (cols) {
      var k = key(cols);
      if (cols.length === 2) SLOTS.forEach(function (s) { if (key(s[0].map(function (f) { return st[f]; })) === k) out = out.concat(s[0], s[1]); });
      else CORNERS.forEach(function (c) { if (key(c.map(function (f) { return st[f]; })) === k) out = out.concat(c); });
    });
    return out;
  }
  // añade lecciones del 3x3 al curso del 4x4
  function take(S, lessons, stageOf, edit) {
    lessons.forEach(function (l) {
      var c = Object.assign({}, l, { stage: stageOf(l.stage), before: S.state, hl: focusFacelets(S.state, l.focus) });
      if (edit) edit(c);
      S.state = applyAlg(S.state, l.moves); S.lessons.push(c);
    });
  }

  /* ---------------------------------------------------------------------- API */
  // BASE: pasos propios antes del 3x3. STEP3: qué paso del 3x3 es cada paso (el 8 y el 11 son las paridades).
  var BASE = 4, LAST = 13, STEP3 = { 5: 1, 6: 2, 7: 3, 9: 4, 10: 5, 12: 6, 13: 7 }, FROM3 = {};
  Object.keys(STEP3).forEach(function (k) { FROM3[STEP3[k]] = +k; });
  var lastPlan = null;
  function reduction(state, names) {
    var key = state.join('') + JSON.stringify(names);
    if (lastPlan && lastPlan.key === key) return lastPlan;
    var S = new Session(state, names), rnd = rng(state), best = null, i, p;
    if (!centersDone(state)) {
      for (i = 0; i < 40; i++) { p = planCenters(state, i ? 0.6 : 0, rnd); if (p && (!best || p.total < best.total)) best = p; }
      if (!best) throw new Error('centros');
      lessonsCenters(S, best.plan);
    } else ['U', 'D', 'F'].forEach(function (c, k) { S.add(k + 1, k < 2 ? 'Centro ' + S.nm(c) + ': ya está' : 'Centros de los lados: ya están', 'No hay que hacer nada en este paso.', [], []); });
    if (!centersDone(S.state)) throw new Error('centros incompletos');
    var ready = applyAlg(S.state, homeTurn(S.state)); best = null;
    for (i = 0; i < 6; i++) { p = planEdges(ready, i ? 0.4 : 0, rnd); if (p && (!best || p.total < best.total)) best = p; }
    if (!best) throw new Error('aristas');
    lessonsEdges(S, best);
    if (countPairs(S.state) !== 12 || !centersDone(S.state)) throw new Error('reducción incompleta');
    return (lastPlan = { key: key, lessons: S.lessons, state: S.state });
  }
  // opts.levels: niveles de los 7 pasos del 3x3, igual que en CuboSolver.solve
  function solve(state, o) {
    o = o || {};
    var names = o.names || CS.NAMES_DEFAULT, v = validate(state), o3 = { names: names, levels: o.levels, learn: o.learn };
    if (!v.ok) return { ok: false, errors: v.errors };
    if (isSolved(state)) return { ok: true, lessons: [], totalMoves: 0, finalState: state.slice() };
    var S = new Session(state, names), from3 = function (n) { return FROM3[n]; };
    try {
      var red = reduction(state, names);
      S.lessons = red.lessons.slice(); S.state = red.state;
      if (!isSolved(S.state)) {
        take(S, CS.solveSteps(reduce(S.state), o3, 1, 3).lessons, from3);
        lessonCrossParity(S);
        take(S, CS.solveSteps(reduce(S.state), o3, 4, 5).lessons, from3);
        lessonsCornerParity(S, o3);
        take(S, CS.solveSteps(reduce(S.state), o3, 6, 7).lessons, from3);
      }
    } catch (e) { return { ok: false, errors: [{ code: 'internal', message: String(e && e.message || e) }] }; }
    if (!isSolved(S.state)) return { ok: false, errors: [{ code: 'internal', message: 'no queda resuelto' }] };
    var total = 0; S.lessons.forEach(function (l) { l.moves.forEach(function (m) { if (!/^[xyz]/.test(m)) total++; }); });
    return { ok: true, lessons: S.lessons, totalMoves: total, finalState: S.state };
  }
  function scramble(n, rnd) {
    rnd = rnd || Math.random;
    var alg = [], last = '', f, w = ['', 'w'], mods = ['', "'", '2'];
    for (var i = 0; i < n; i++) { do { f = FACES[(rnd() * 6) | 0]; } while (f === last); last = f; alg.push(f + w[(rnd() * 2) | 0] + mods[(rnd() * 3) | 0]); }
    return { state: home(applyAlg(solvedState(), alg)), alg: alg };
  }

  return {
    N: N, BASE: BASE, LAST: LAST, STEP3: STEP3, FACES: FACES, NAMES_DEFAULT: CS.NAMES_DEFAULT, ALG: ALG, POS: POS, NRM: NRM, SLOTS: SLOTS, WINGS: WINGS,
    applyMove: applyMove, applyAlg: applyAlg, parseAlg: parseAlg, invertToken: invertToken, track: track,
    solvedState: solvedState, isSolved: isSolved, validate: validate, reduce: reduce, countPairs: countPairs, countAt: countAt, centersDone: centersDone, home: home,
    rotateFaceBlock: rotateFaceBlock, autoFixRotations: autoFixRotations, autoFixBest: autoFixBest, arrange: arrange,
    solve: solve, scramble: scramble
  };
});
