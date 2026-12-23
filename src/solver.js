/* Cubo Tutor — modelo de cubo 3x3 + solver por capas (método de 7 pasos) con lecciones explicadas.
 * Sin dependencias. Funciona en navegador (window.CuboSolver) y en Node (module.exports).
 *
 * Estado: array de 54 letras (colores) en orden de facelets Kociemba: U(0-8) R(9-17) F(18-26) D(27-35) L(36-44) B(45-53).
 * Un cubo resuelto es 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'.
 * Los colores se nombran por la letra del centro que tenían en la foto inicial.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CuboSolver = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FACES = 'URFDLB';
  var NAMES_DEFAULT = { U: 'blanco', R: 'rojo', F: 'verde', D: 'amarillo', L: 'naranja', B: 'azul' };

  /* ---------------------------------------------------------------- geometría */
  function geom(i) {
    var f = (i / 9) | 0, k = i % 9, r = (k / 3) | 0, c = k % 3, pos, n;
    switch (f) {
      case 0: n = [0, 1, 0]; pos = [c - 1, 1, r - 1]; break;
      case 1: n = [1, 0, 0]; pos = [1, 1 - r, 1 - c]; break;
      case 2: n = [0, 0, 1]; pos = [c - 1, 1 - r, 1]; break;
      case 3: n = [0, -1, 0]; pos = [c - 1, -1, 1 - r]; break;
      case 4: n = [-1, 0, 0]; pos = [-1, 1 - r, c - 1]; break;
      default: n = [0, 0, -1]; pos = [1 - c, 1 - r, -1]; break;
    }
    return { pos: pos, n: n };
  }
  var POS = [], NRM = [], KEY = {};
  function keyOf(p, n) { return (p[0] + 0) + ',' + (p[1] + 0) + ',' + (p[2] + 0) + '|' + (n[0] + 0) + ',' + (n[1] + 0) + ',' + (n[2] + 0); }
  (function () {
    for (var i = 0; i < 54; i++) { var g = geom(i); POS[i] = g.pos; NRM[i] = g.n; KEY[keyOf(g.pos, g.n)] = i; }
  })();

  // giro de -90º alrededor de a (sentido horario visto desde la punta de a)
  function rotCW(a, v) {
    var cx = a[1] * v[2] - a[2] * v[1], cy = a[2] * v[0] - a[0] * v[2], cz = a[0] * v[1] - a[1] * v[0];
    var d = a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
    return [-cx + a[0] * d, -cy + a[1] * d, -cz + a[2] * d];
  }
  var AXES = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  var PERMS = {};
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function buildPerm(axis, inLayer) {
    var perm = new Array(54);
    for (var i = 0; i < 54; i++) {
      if (inLayer(POS[i])) {
        var p = rotCW(axis, POS[i]), n = rotCW(axis, NRM[i]);
        var j = KEY[keyOf(p, n)];
        if (j === undefined) throw new Error('geometry');
        perm[i] = j;
      } else perm[i] = i;
    }
    return perm;
  }
  function addPerm(name, perm) {
    PERMS[name] = perm;
    var inv = new Array(54), p2 = new Array(54), i;
    for (i = 0; i < 54; i++) { inv[perm[i]] = i; p2[i] = perm[perm[i]]; }
    PERMS[name + "'"] = inv;
    PERMS[name + '2'] = p2;
  }
  'URFDLB'.split('').forEach(function (f) { addPerm(f, buildPerm(AXES[f], function (p) { return dot(p, AXES[f]) === 1; })); });
  addPerm('x', buildPerm(AXES.R, function () { return true; }));
  addPerm('y', buildPerm(AXES.U, function () { return true; }));
  addPerm('z', buildPerm(AXES.F, function () { return true; }));

  function parseAlg(s) { return Array.isArray(s) ? s.slice() : String(s).trim().split(/\s+/).filter(Boolean); }
  function applyMove(state, mv) {
    var p = PERMS[mv];
    if (!p) throw new Error('movimiento desconocido: ' + mv);
    var out = state.slice();
    for (var i = 0; i < 54; i++) out[p[i]] = state[i];
    return out;
  }
  function applyAlg(state, alg) {
    var t = parseAlg(alg), s = state;
    for (var i = 0; i < t.length; i++) s = applyMove(s, t[i]);
    return s;
  }
  function invertToken(t) { return t.slice(-1) === "'" ? t.slice(0, -1) : (t.slice(-1) === '2' ? t : t + "'"); }
  function invertAlg(alg) { return parseAlg(alg).reverse().map(invertToken); }
  function solvedState() { var s = []; for (var i = 0; i < 54; i++) s.push(FACES[(i / 9) | 0]); return s; }
  function isSolved(st) {
    for (var f = 0; f < 6; f++) { var c = st[f * 9 + 4]; for (var k = 0; k < 9; k++) if (st[f * 9 + k] !== c) return false; }
    return true;
  }
  function fromString(s) { return s.split(''); }
  function toString(st) { return st.join(''); }

  /* -------------------------------------------------------- piezas (Kociemba) */
  var CORNERS_F = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  var CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
  var EDGES_F = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  var EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
  var CORNER_COLORS = [['U', 'R', 'F'], ['U', 'F', 'L'], ['U', 'L', 'B'], ['U', 'B', 'R'], ['D', 'F', 'R'], ['D', 'L', 'F'], ['D', 'B', 'L'], ['D', 'R', 'B']];
  var EDGE_COLORS = [['U', 'R'], ['U', 'F'], ['U', 'L'], ['U', 'B'], ['D', 'R'], ['D', 'F'], ['D', 'L'], ['D', 'B'], ['F', 'R'], ['F', 'L'], ['B', 'L'], ['B', 'R']];

  function faceOf(f) { return FACES[(f / 9) | 0]; }
  function cen(st, face) { return st[4 + 9 * FACES.indexOf(face)]; }
  function homeColorsOf(st, facelets) { return facelets.map(function (f) { return st[4 + 9 * ((f / 9) | 0)]; }); }
  function sortedKey(a) { return a.slice().sort().join(''); }
  function cornerHome(st, p) { return homeColorsOf(st, CORNERS_F[p]); }
  function edgeHome(st, e) { return homeColorsOf(st, EDGES_F[e]); }
  function cornerSolved(st, p) { var f = CORNERS_F[p]; for (var i = 0; i < 3; i++) if (st[f[i]] !== st[4 + 9 * ((f[i] / 9) | 0)]) return false; return true; }
  function edgeSolved(st, e) { var f = EDGES_F[e]; for (var i = 0; i < 2; i++) if (st[f[i]] !== st[4 + 9 * ((f[i] / 9) | 0)]) return false; return true; }
  function findCorner(st, colors) {
    var k = sortedKey(colors);
    for (var p = 0; p < 8; p++) if (sortedKey(CORNERS_F[p].map(function (f) { return st[f]; })) === k) return p;
    return -1;
  }
  function findEdge(st, colors) {
    var k = sortedKey(colors);
    for (var e = 0; e < 12; e++) if (sortedKey(EDGES_F[e].map(function (f) { return st[f]; })) === k) return e;
    return -1;
  }

  /* ------------------------------------------------------------- validación */
  function parity(p) { var s = 0, i, j; for (i = 0; i < p.length; i++) for (j = i + 1; j < p.length; j++) if (p[i] > p[j]) s++; return s & 1; }
  function validate(st) {
    var errors = [], i, j;
    var counts = {}; FACES.split('').forEach(function (c) { counts[c] = 0; });
    for (i = 0; i < 54; i++) counts[st[i]] = (counts[st[i]] || 0) + 1;
    for (i = 0; i < 6; i++) if (counts[FACES[i]] !== 9) errors.push({ code: 'count', color: FACES[i], n: counts[FACES[i]] });
    for (i = 0; i < 6; i++) if (st[4 + 9 * i] !== FACES[i]) errors.push({ code: 'center', face: FACES[i] });
    if (errors.length) return { ok: false, errors: errors };
    var cp = [], co = 0, ep = [], eo = 0, ok = true;
    for (i = 0; i < 8; i++) {
      var fac = CORNERS_F[i], ori;
      for (ori = 0; ori < 3; ori++) if (st[fac[ori]] === 'U' || st[fac[ori]] === 'D') break;
      if (ori === 3) { ok = false; break; }
      var c1 = st[fac[(ori + 1) % 3]], c2 = st[fac[(ori + 2) % 3]], found = -1;
      for (j = 0; j < 8; j++) if (c1 === CORNER_COLORS[j][1] && c2 === CORNER_COLORS[j][2] && st[fac[ori]] === CORNER_COLORS[j][0]) found = j;
      if (found < 0) { ok = false; break; }
      cp.push(found); co += ori;
    }
    if (!ok) return { ok: false, errors: [{ code: 'impossible' }] };
    for (i = 0; i < 12; i++) {
      var found2 = -1;
      for (j = 0; j < 12; j++) {
        if (st[EDGES_F[i][0]] === EDGE_COLORS[j][0] && st[EDGES_F[i][1]] === EDGE_COLORS[j][1]) { found2 = j; break; }
        if (st[EDGES_F[i][0]] === EDGE_COLORS[j][1] && st[EDGES_F[i][1]] === EDGE_COLORS[j][0]) { found2 = j; eo++; break; }
      }
      if (found2 < 0) { ok = false; break; }
      ep.push(found2);
    }
    if (!ok) return { ok: false, errors: [{ code: 'impossible' }] };
    var sc = {}, se = {};
    cp.forEach(function (v) { sc[v] = 1; }); ep.forEach(function (v) { se[v] = 1; });
    if (Object.keys(sc).length !== 8 || Object.keys(se).length !== 12) return { ok: false, errors: [{ code: 'duplicate' }] };
    if (co % 3 !== 0) errors.push({ code: 'twist' });
    if (eo % 2 !== 0) errors.push({ code: 'flip' });
    if (parity(cp) !== parity(ep)) errors.push({ code: 'parity' });
    return { ok: errors.length === 0, errors: errors };
  }

  // gira el bloque de 9 pegatinas de una cara 90º horario (en la imagen)
  var ROT90 = [6, 3, 0, 7, 4, 1, 8, 5, 2];
  function rotateFaceBlock(st, face, times) {
    var out = st.slice(), base = face * 9;
    for (var t = 0; t < times; t++) {
      var cur = out.slice();
      for (var i = 0; i < 9; i++) out[base + i] = cur[base + ROT90[i]];
    }
    return out;
  }
  // prueba las 4^6 rotaciones de foto y devuelve las que dan un cubo válido
  function autoFixRotations(st) {
    var res = [], a = [0, 0, 0, 0, 0, 0];
    (function rec(face, cur, rots, cost) {
      if (face === 6) { var v = validate(cur); if (v.ok) res.push({ state: cur, rots: rots.slice(), cost: cost }); return; }
      for (var t = 0; t < 4; t++) { rots[face] = t; rec(face + 1, rotateFaceBlock(cur, face, t), rots, cost + (t === 3 ? 1 : t)); }
      rots[face] = 0;
    })(0, st, a, 0);
    res.sort(function (x, y) { return x.cost - y.cost; });
    return res;
  }

  // Versión tolerante: cuenta cuántas piezas (esquinas y aristas) distintas y posibles hay.
  // Sirve para acertar los giros de las fotos aunque alguna pegatina se haya leído mal.
  function pieceScore(st) {
    var i, j, seenC = {}, seenE = {}, sc = 0;
    for (i = 0; i < 8; i++) {
      var fac = CORNERS_F[i], ori;
      for (ori = 0; ori < 3; ori++) if (st[fac[ori]] === 'U' || st[fac[ori]] === 'D') break;
      if (ori === 3) continue;
      var c1 = st[fac[(ori + 1) % 3]], c2 = st[fac[(ori + 2) % 3]];
      for (j = 0; j < 8; j++) if (!seenC[j] && c1 === CORNER_COLORS[j][1] && c2 === CORNER_COLORS[j][2] && st[fac[ori]] === CORNER_COLORS[j][0]) { seenC[j] = 1; sc++; break; }
    }
    for (i = 0; i < 12; i++) {
      var a = st[EDGES_F[i][0]], b = st[EDGES_F[i][1]];
      for (j = 0; j < 12; j++) if (!seenE[j] && ((a === EDGE_COLORS[j][0] && b === EDGE_COLORS[j][1]) || (a === EDGE_COLORS[j][1] && b === EDGE_COLORS[j][0]))) { seenE[j] = 1; sc++; break; }
    }
    return sc;
  }
  // Devuelve la mejor combinación de giros de las 6 fotos: {state, rots, score, exact}
  function autoFixBest(st) {
    var best = null, a = [0, 0, 0, 0, 0, 0];
    (function rec(face, cur, rots, cost) {
      if (face === 6) {
        var sc = pieceScore(cur), exact = false;
        if (sc === 20 && validate(cur).ok) { sc = 21; exact = true; }
        if (!best || sc > best.score || (sc === best.score && cost < best.cost)) best = { state: cur, rots: rots.slice(), score: sc, cost: cost, exact: exact };
        return;
      }
      for (var t = 0; t < 4; t++) { rots[face] = t; rec(face + 1, rotateFaceBlock(cur, face, t), rots, cost + (t === 3 ? 1 : t)); }
      rots[face] = 0;
    })(0, st, a, 0);
    return best;
  }

  /* ------------------------------------------- tablas de cruz (BFS por subconjuntos) */
  var MOVES18 = ['R', "R'", 'R2', 'U', "U'", 'U2', 'F', "F'", 'F2', 'L', "L'", 'L2', 'D', "D'", 'D2', 'B', "B'", 'B2'];
  var EF = [], LOCOF = {};
  EDGES_F.forEach(function (pair, e) { EF[2 * e] = pair[0]; EF[2 * e + 1] = pair[1]; LOCOF[pair[0]] = 2 * e; LOCOF[pair[1]] = 2 * e + 1; });
  var EMT = {};
  MOVES18.forEach(function (m) { EMT[m] = EF.map(function (f) { return LOCOF[PERMS[m][f]]; }); });
  var EMT_LIST = MOVES18.map(function (m) { return EMT[m]; });
  var crossTables = {};
  function crossTable(goal) {
    var key = goal.join(',');
    if (crossTables[key]) return crossTables[key];
    var k = goal.length, size = Math.pow(24, k), dist = new Int8Array(size).fill(-1);
    function enc(a) { var v = 0; for (var j = k - 1; j >= 0; j--) v = v * 24 + a[j]; return v; }
    var q = new Int32Array(Math.min(size, 400000)), head = 0, tail = 0;
    var s0 = enc(goal); dist[s0] = 0; q[tail++] = s0;
    var a = new Array(k), b = new Array(k);
    while (head < tail) {
      var v = q[head++], w = v, j;
      for (j = 0; j < k; j++) { a[j] = w % 24; w = (w / 24) | 0; }
      for (var m = 0; m < 18; m++) {
        var t = EMT_LIST[m], e = 0;
        for (j = k - 1; j >= 0; j--) e = e * 24 + t[a[j]];
        if (dist[e] < 0) { dist[e] = dist[v] + 1; q[tail++] = e; }
      }
    }
    return (crossTables[key] = { dist: dist, enc: enc, k: k });
  }
  function crossPath(locs, goal) {
    var T = crossTable(goal), cur = locs.slice(), path = [];
    var d = T.dist[T.enc(cur)];
    if (d < 0) return null;
    while (d > 0) {
      var moved = false;
      for (var m = 0; m < 18; m++) {
        var nx = cur.map(function (l) { return EMT_LIST[m][l]; });
        if (T.dist[T.enc(nx)] === d - 1) { path.push(MOVES18[m]); cur = nx; d--; moved = true; break; }
      }
      if (!moved) return null;
    }
    return path;
  }

  /* ----------------------------------------------------------------- textos */
  var SIDE_ES = { F: 'delante', B: 'detrás', R: 'derecha', L: 'izquierda' };
  function whereES(name) {
    var layer = name[0] === 'U' ? 'la capa de arriba' : name[0] === 'D' ? 'la capa de abajo' : 'la capa del medio';
    var sides = name.split('').filter(function (c) { return SIDE_ES[c]; }).map(function (c) { return SIDE_ES[c]; });
    return layer + ' (' + sides.join('-') + ')';
  }

  /* ------------------------------------------------------------------ sesión */
  function Session(state, names) {
    this.state = state.slice();
    this.names = names || NAMES_DEFAULT;
    this.lessons = [];
    this.levels = null; this.allLearn = false;
  }
  Session.prototype.isLearn = function (n) { return this.levels ? this.levels[n] !== false && this.levels[n] !== 'fast' : this.allLearn; };
  Session.prototype.nm = function (c) { return this.names[c] || c; };
  Session.prototype.add = function (stage, title, text, groups, focus) {
    var before = this.state.slice(), moves = [], gs = [], self = this;
    groups.forEach(function (g) {
      var toks = parseAlg(g.alg);
      if (!toks.length) return;
      toks.forEach(function (t) { self.state = applyMove(self.state, t); });
      moves = moves.concat(toks);
      gs.push({ label: g.label, why: g.why || '', moves: toks });
    });
    this.lessons.push({ stage: stage, title: title, text: text, groups: gs, moves: moves, focus: focus || [], before: before });
  };

  // algoritmos del vídeo
  var ALG = {
    cornerIn: "R' D' R D",            // paso 2 (y paso 7)
    midRight: "D' R' D R D F D' F'",  // paso 3 derecha
    midLeft: "D L D' L' D' F' D F",   // paso 3 izquierda
    yellowCross: "F R U R' U' F'",    // paso 4
    yellowEdges: "R' U' R U' R' U2 R U'", // paso 5
    yellowCorners: "U R U' L' U R' U' L", // paso 6
    yellowTwist: "R' D' R D"          // paso 7
  };
  var Y_TO_URF = { URF: [], UBR: ['y'], ULB: ['y2'], UFL: ["y'"] };  // gira el cubo para llevar esa esquina de arriba a delante-derecha
  var Y_TO_FR = { FR: [], BR: ['y'], BL: ['y2'], FL: ["y'"] };       // idem para aristas del medio
  var D_OPTS = [[], ['D'], ['D2'], ["D'"]];
  var U_OPTS = [[], ['U'], ['U2'], ["U'"]];

  /* ============================================================ PASO 1: cruz */
  function stage1(S) {
    var st = S.state, W = cen(st, 'U');
    var HOMES = [1, 0, 3, 2]; // UF, UR, UB, UL
    var SIDE = { 1: 'F', 0: 'R', 3: 'B', 2: 'L' };
    function locOf(state, h) {
      var colors = [cen(state, 'U'), cen(state, SIDE[h])];
      var e = findEdge(state, colors);
      var k = state[EDGES_F[e][0]] === colors[0] ? 0 : 1;
      return 2 * e + k;
    }
    var solved = HOMES.filter(function (h) { return locOf(st, h) === 2 * h; });
    var remaining = HOMES.filter(function (h) { return solved.indexOf(h) < 0; });
    function pathFor(state, set) {
      var s = set.slice().sort(function (a, b) { return a - b; });
      return crossPath(s.map(function (h) { return locOf(state, h); }), s.map(function (h) { return 2 * h; }));
    }
    if (solved.length) {
      var names = solved.map(function (h) { return S.nm(W) + '-' + S.nm(cen(st, SIDE[h])); });
      S.add(1, 'Aristas que ya están bien', 'Ya tienes bien colocada' + (solved.length > 1 ? 's las aristas ' : ' la arista ') + names.join(' y ') + '. Las respetaremos.', [], solved.map(function (h) { return [W, cen(st, SIDE[h])]; }));
    }
    while (remaining.length) {
      var best = null;
      remaining.forEach(function (h) {
        var p = pathFor(S.state, solved.concat([h]));
        if (!best || p.length < best.p.length) best = { h: h, p: p };
      });
      var side = cen(S.state, SIDE[best.h]);
      var e = findEdge(S.state, [W, side]);
      var text = 'La arista ' + S.nm(W) + '-' + S.nm(side) + ' está en ' + whereES(EDGE_NAMES[e]) + '. Su sitio es arriba, entre el centro ' + S.nm(W) + ' y el centro ' + S.nm(side) + ', con el ' + S.nm(W) + ' mirando hacia arriba.';
      S.add(1, 'Cruz: arista ' + S.nm(W) + '-' + S.nm(side), text,
        [{ label: 'Lleva la arista a su sitio sin romper las que ya tienes', alg: best.p, why: 'Estos giros colocan la arista en la cruz. Si ves que otra arista sale un momento, es normal: los últimos giros la devuelven a su sitio.' }],
        [[W, side]]);
      solved.push(best.h);
      remaining = remaining.filter(function (h) { return h !== best.h; });
    }
  }

  /* ====================== PASO 1 (modo aprender): blanco abajo, casar con el centro, subir */
  // Tablas: distancia (en giros) hasta "arista objetivo abajo con el blanco hacia abajo" sin romper las ya colocadas.
  var D_WHITE_LOCS = [];
  EF.forEach(function (f, l) { if (f >= 27 && f < 36) D_WHITE_LOCS.push(l); });
  var learnTables = {};
  function learnTable(homes) {
    var key = homes.join(',');
    if (learnTables[key]) return learnTables[key];
    var k = homes.length + 1, size = Math.pow(24, k), dist = new Int8Array(size).fill(-1);
    function enc(a) { var v = 0; for (var j = k - 1; j >= 0; j--) v = v * 24 + a[j]; return v; }
    var q = new Int32Array(size), head = 0, tail = 0, a = new Array(k);
    D_WHITE_LOCS.forEach(function (d) { var v = enc([d].concat(homes.map(function (x) { return 2 * x; }))); dist[v] = 0; q[tail++] = v; });
    while (head < tail) {
      var v = q[head++], w = v, j;
      for (j = 0; j < k; j++) { a[j] = w % 24; w = (w / 24) | 0; }
      for (var m = 0; m < 18; m++) {
        var t = EMT_LIST[m], e = 0;
        for (j = k - 1; j >= 0; j--) e = e * 24 + t[a[j]];
        if (dist[e] < 0) { dist[e] = dist[v] + 1; q[tail++] = e; }
      }
    }
    return (learnTables[key] = { dist: dist, enc: enc });
  }
  // Giros más cortos que dejan la arista abajo con el blanco hacia abajo y las ya colocadas en su sitio.
  function learnPath(targetLoc, homes) {
    var T = learnTable(homes), cur = [targetLoc].concat(homes.map(function (x) { return 2 * x; })), path = [];
    var d = T.dist[T.enc(cur)];
    if (d < 0) return null;
    while (d > 0) {
      var moved = false;
      for (var m = 0; m < 18; m++) {
        var nx = cur.map(function (l) { return EMT_LIST[m][l]; });
        if (T.dist[T.enc(nx)] === d - 1) { path.push(MOVES18[m]); cur = nx; d--; moved = true; break; }
      }
      if (!moved) return null;
    }
    return path;
  }
  var DOWN_RING = ['F', 'R', 'B', 'L'];     // un giro D lleva delante -> derecha -> detrás -> izquierda
  var FACE_ES_ART = { F: 'delante', B: 'detrás', R: 'la derecha', L: 'la izquierda', U: 'arriba', D: 'abajo' };

  function stage1Learn(S) {
    var st0 = S.state, W = cen(st0, 'U');
    var HOMES = [1, 0, 3, 2], SIDE = { 1: 'F', 0: 'R', 3: 'B', 2: 'L' };
    function sideColor(h) { return cen(st0, SIDE[h]); }
    function locOf(state, h) {
      var colors = [W, sideColor(h)], e = findEdge(state, colors);
      return 2 * e + (state[EDGES_F[e][0]] === colors[0] ? 0 : 1);
    }
    var solved = HOMES.filter(function (h) { return locOf(st0, h) === 2 * h; });
    var remaining = HOMES.filter(function (h) { return solved.indexOf(h) < 0; });
    if (solved.length) {
      var names = solved.map(function (h) { return S.nm(W) + '-' + S.nm(sideColor(h)); });
      S.add(1, 'Aristas que ya están bien', 'Ya tienes bien colocada' + (solved.length > 1 ? 's las aristas ' : ' la arista ') + names.join(' y ') + '. Las respetaremos.', [], solved.map(function (h) { return [W, sideColor(h)]; }));
    }
    function plan(state, h) {
      var C = sideColor(h), e = findEdge(state, [W, C]);
      var wIdx = state[EDGES_F[e][0]] === W ? EDGES_F[e][0] : EDGES_F[e][1];
      var path = learnPath(locOf(state, h), solved);
      if (!path) throw new Error('sin plan para la cruz');
      var s1 = applyAlg(state, path), e1 = findEdge(s1, [W, C]);
      var cIdx = s1[EDGES_F[e1][0]] === C ? EDGES_F[e1][0] : EDGES_F[e1][1];
      var from = FACES[(cIdx / 9) | 0], to = SIDE[h], k = (DOWN_RING.indexOf(to) - DOWN_RING.indexOf(from) + 4) % 4;
      var match = [[], ['D'], ['D2'], ["D'"]][k];
      return { h: h, C: C, e: e, wFace: FACES[(wIdx / 9) | 0], path: path, match: match, lift: [to + '2'], total: path.length + match.length + 1, from: from, to: to };
    }
    while (remaining.length) {
      var best = null;
      remaining.forEach(function (h) { var p = plan(S.state, h); if (!best || p.total < best.total) best = p; });
      var C = best.C, nW = S.nm(W), nC = S.nm(C), name = EDGE_NAMES[best.e];
      var wDir = best.wFace === 'U' ? 'hacia arriba' : best.wFace === 'D' ? 'hacia abajo' : 'hacia ' + FACE_ES_ART[best.wFace];
      var layer = name[0] === 'U' ? 'arriba' : name[0] === 'D' ? 'abajo' : 'medio';
      var extra;
      if (!best.path.length) extra = 'El ' + nW + ' ya mira hacia abajo, así que empezamos directamente por casar el color con su centro.';
      else if (layer === 'arriba') extra = best.wFace === 'U' ? 'Está arriba, pero en otro hueco: hay que bajarla y volver a subirla en su sitio.' : 'Está arriba, pero mal puesta: hay que bajarla y volver a subirla bien.';
      else if (layer === 'medio') extra = 'Está en la capa del medio: primero hay que bajarla, cuidando de no romper la cruz.';
      else extra = 'Está abajo, pero con el ' + nW + ' de lado: hay que darle la vuelta para que el ' + nW + ' mire hacia abajo.';
      // grupos de la bajada: se explica qué hace cada giro (aparta, baja, recupera la cruz)
      function joinEs(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
      function crossNames(hs) { return joinEs(hs.map(function (h2) { return nW + '-' + S.nm(sideColor(h2)); })); }
      var downGroups = [], cur = S.state, prevBroken = [];
      best.path.forEach(function (t) {
        var nxt = applyMove(cur, t), moved = locOf(cur, best.h) !== locOf(nxt, best.h);
        var brokenNow = solved.filter(function (h2) { return locOf(nxt, h2) !== 2 * h2; });
        var newly = brokenNow.filter(function (h2) { return prevBroken.indexOf(h2) < 0; });
        var role, label, why;
        if (prevBroken.length && !brokenNow.length) {
          role = 'restore'; label = 'Recupera la cruz';
          why = 'Este giro deshace el que descolocó la cruz: ' + crossNames(prevBroken) + ' vuelve' + (prevBroken.length > 1 ? 'n' : '') + ' a su sitio, y la arista que bajamos se queda abajo con el ' + nW + ' hacia abajo.';
        } else if (newly.length && moved) {
          role = 'damage-move'; label = 'Baja la arista (la cruz se descoloca un momento)';
          why = 'Para bajar la arista hay que girar esta cara, y arrastra consigo ' + crossNames(newly) + '. No pasa nada: más adelante la recuperamos.';
        } else if (newly.length) {
          role = 'damage-aside'; label = 'Aparta la cruz de en medio';
          why = 'Giramos esta capa para quitar de en medio ' + crossNames(newly) + '. Se descolocan un momento, pero lo deshacemos después y vuelven a su sitio.';
        } else if (prevBroken.length && moved) {
          role = 'aside-edge'; label = 'Aparta la arista';
          why = 'Giramos la capa de abajo para llevar la arista lejos de la zona que vamos a deshacer. Así el siguiente giro recupera la cruz sin llevársela con él.';
        } else {
          role = 'down'; label = 'Lleva el ' + nW + ' abajo';
          why = prevBroken.length ? 'Con la cruz apartada, este giro baja la arista sin romper nada más.' : 'Estos giros bajan la arista sin tocar las que ya tienes arriba.';
        }
        var last = downGroups[downGroups.length - 1];
        if (last && last.role === role) last.alg.push(t); else downGroups.push({ role: role, label: label, alg: [t], why: why });
        cur = nxt; prevBroken = brokenNow;
      });
      var brokenAny = downGroups.some(function (g) { return g.role !== 'down'; });
      var text = 'La arista ' + nW + '-' + nC + ' está en ' + whereES(name) + ', con el ' + nW + ' mirando ' + wDir + '. ' + extra + ' Plan en tres tiempos: 1) el ' + nW + ' abajo, 2) casar el ' + nC + ' con su centro, 3) subirla con medio giro.';
      // por casualidad otra arista puede quedar colocada: se cuenta como ya hecha
      var fin = applyAlg(S.state, best.path.concat(best.match, best.lift));
      var extras = remaining.filter(function (h2) { return h2 !== best.h && locOf(fin, h2) === 2 * h2; });
      if (extras.length) text += ' De regalo, ' + (extras.length > 1 ? 'las aristas ' : 'la arista ') + extras.map(function (h2) { return nW + '-' + S.nm(sideColor(h2)); }).join(' y ') + ' también ' + (extras.length > 1 ? 'quedan' : 'queda') + ' en su sitio.';
      var matchWhy = best.match.length
        ? 'Gira solo la capa de abajo hasta que el color ' + nC + ' de la arista quede justo debajo del centro ' + nC + '. Fíjate en el color del lado, no en el ' + nW + '.'
        : '';
      if (brokenAny) text = text.replace('Plan en tres tiempos:', 'Para bajarla hay que descolocar la cruz un momento y recuperarla. Plan en tres tiempos:');
      S.add(1, 'Cruz: arista ' + nW + '-' + nC, text, downGroups.map(function (g) { return { label: g.label, alg: g.alg, why: g.why }; }).concat([
        { label: 'Casa el ' + nC + ' con su centro', alg: best.match, why: matchWhy },
        { label: 'Sube la arista a la cruz', alg: best.lift, why: 'Medio giro de la cara ' + nC + ' sube la arista a su sitio: el ' + nW + ' pasa de abajo a arriba. No rompe nada, porque el hueco de arriba de esa cara estaba libre (la arista que le tocaba ya había bajado).' }
      ]), [[W, C]]);
      solved.push(best.h);
      extras.forEach(function (h2) { solved.push(h2); });
      remaining = remaining.filter(function (h) { return h !== best.h && extras.indexOf(h) < 0; });
    }
  }


  /* ============ modo aprender en los pasos 2-7: mismos movimientos, divididos en bloques con su porqué */
  var FACE_HACIA = { F: 'hacia delante', B: 'hacia detrás', R: 'hacia la derecha', L: 'hacia la izquierda', U: 'hacia arriba', D: 'hacia abajo' };
  function cornerSticker(st, p, col) {            // cara hacia la que mira el color col de la esquina en la posición p
    var f = CORNERS_F[p];
    for (var i = 0; i < 3; i++) if (st[f[i]] === col) return faceOf(f[i]);
    return null;
  }
  function splitAlg(alg, sizes) {                  // parte un algoritmo en trozos de esos tamaños
    var t = parseAlg(alg), out = [], i = 0;
    sizes.forEach(function (n) { out.push(t.slice(i, i + n)); i += n; });
    return out;
  }

  /* Paso 2 en modo aprender: "guarda la esquina, baja la arista de la cruz, mete la esquina, sube la cruz" (D^a M D^b M') */
  var CORNER_OUT = { URF: ["R'", "D'", 'R', 'D'], UBR: ["B'", "D'", 'B', 'D'], ULB: ["L'", "D'", 'L', 'D'], UFL: ["F'", "D'", 'F', 'D'] };
  var FACE_COLORS_SIDE = ['F', 'R', 'B', 'L'];
  function cornerSandwich(S, st, pick, colors, W) {
    var base = st, pre = null;
    if (pick.p < 4) { pre = CORNER_OUT[CORNER_NAMES[pick.p]]; base = applyAlg(st, pre.join(' ')); }
    var okBefore = [0, 1, 2, 3].filter(function (t) { return cornerSolved(st, t); });
    function keepsAll(s2) {
      for (var e = 0; e < 4; e++) if (!edgeSolved(s2, e)) return false;
      for (var i = 0; i < okBefore.length; i++) if (!cornerSolved(s2, okBefore[i])) return false;
      return true;
    }
    // si el blanco de la esquina mira al suelo, primero se orienta: cara, capa de abajo, cara al revés
    var orient = null, pb = findCorner(base, colors);
    if (pb >= 4 && cornerSticker(base, pb, W) === 'D') {
      outer: for (var fi = 0; fi < 4; fi++) for (var mi = 0; mi < 2; mi++) for (var di = 0; di < 3; di++) {
        var Fc = FACE_COLORS_SIDE[fi], Mo = Fc + (mi ? "'" : ''), Mn = Fc + (mi ? '' : "'"), Dd = ['D', "D'", 'D2'][di];
        var s3 = applyAlg(base, [Mo, Dd, Mn].join(' ')), p3 = findCorner(s3, colors);
        if (p3 >= 4 && cornerSticker(s3, p3, W) !== 'D' && keepsAll(s3)) { orient = { alg: [Mo, Dd, Mn], F: Fc }; base = s3; break outer; }
      }
      if (!orient) return null;
    }
    var Dm = [[], ['D'], ['D2'], ["D'"]], qAlg = Dm, best = null;
    function qn(alg) { return ({ D: 1, D2: 2, "D'": 3 })[alg[0]] || 0; }
    FACE_COLORS_SIDE.forEach(function (F) {
      ['', "'"].forEach(function (m) {
        var M = F + m, Mi = F + (m ? '' : "'");
        Dm.forEach(function (a) { Dm.forEach(function (b) {
          var pa = findCorner(applyAlg(base, a.join(' ')), colors);    // la esquina debe quedar guardada, lejos de la cara que se gira
          if (CORNER_NAMES[pa].indexOf(F) >= 0) return;
          var s2 = applyAlg(base, a.concat([M], b, [Mi]).join(' '));
          if (!cornerSolved(s2, pick.t) || !keepsAll(s2)) return;
          // casar: D hasta dejar la esquina junto a esa cara; después guardarla con el resto del giro
          var tot = qn(a);
          for (var ci = 0; ci < 4; ci++) {
            var sc = applyAlg(base, qAlg[ci].join(' ')), pc2 = findCorner(sc, colors);
            if (CORNER_NAMES[pc2].indexOf(F) < 0) continue;
            var onFace = cornerSticker(sc, pc2, cen(st, F)) === F, gi2 = ((tot - ci) % 4 + 4) % 4;
            var score = (onFace ? 0 : 1000) + (ci === 2 ? 40 : 0) + (gi2 === 2 ? 40 : 0) + (qn(b) === 2 ? 10 : 0) + (b.length ? 5 : 0) + (ci ? 5 : 0) + Math.min(ci, 4 - ci);
            if (!best || score < best.score) best = { score: score, F: F, M: M, Mi: Mi, a: a, b: b, ci: ci, gi: gi2, onFace: onFace };
          }
        }); });
      });
    });
    if (!best) return null;
    var fc = S.nm(cen(st, best.F)), nmc = colors.map(function (c) { return S.nm(c); }).join('-'), g = [];
    if (orient) g.splice(g.length, 0, { label: 'Orienta la esquina: pon el ' + S.nm(W) + ' de lado (' + orient.alg.join(' ') + ')', alg: orient.alg, why: 'Ahora el ' + S.nm(W) + ' de la esquina mira hacia abajo, y así el método no funciona. Este giro rápido (una cara, la capa de abajo y la cara al revés) la deja con el ' + S.nm(W) + ' de lado y no rompe tu cruz. Después ya se hace como siempre.' });
    if (pre) g.unshift({ label: 'Sácala de arriba: baja a la capa de abajo', alg: pre, why: 'La esquina está arriba pero mal puesta. Este ciclo la baja a la capa de abajo sin tocar tu cruz, para poder prepararla.' });
    var cBest = { ci: best.ci, onFace: best.onFace }, gi = best.gi;
    if (cBest.ci) g.push({ label: 'Casa la esquina con el centro ' + fc + ' (' + qAlg[cBest.ci].join(' ') + ')', alg: qAlg[cBest.ci], why: 'Gira solo la capa de abajo para dejar la esquina ' + nmc + ' junto al centro ' + fc + (cBest.onFace ? ', con su ' + fc + ' mirando a ese centro' : '') + '. Esa es la cara que vas a girar después.' });
    g.push({ label: 'Guárdala: aléjala del centro ' + fc + ' (' + qAlg[gi].join(' ') + ')', alg: qAlg[gi], why: 'Gira la capa de abajo para apartar la esquina de la cara ' + fc + ': así no le molesta cuando giremos esa cara, y no se pierde.' + (cBest.ci && (cBest.ci + gi) % 4 === 0 ? ' Aquí la esquina vuelve a donde estaba: se casa siempre primero para saber qué cara vas a girar, aunque sobren giros.' : '') });
    g.push({ label: 'Baja la arista ' + S.nm(W) + '-' + fc + ' de la cruz (' + best.M + ')', alg: [best.M], why: 'Giras la cara ' + fc + ' un cuarto de vuelta: la arista ' + S.nm(W) + '-' + fc + ' sale de la cruz un momento (queda en el medio) y deja libre el hueco. No pasa nada: la recuperas al final.' });
    if (best.b.length) g.push({ label: 'Mete la esquina ' + nmc + ' (' + best.b.join(' ') + ')', alg: best.b, why: 'Gira solo la capa de abajo para colocar la esquina que guardaste justo en el sitio desde el que el siguiente giro la sube a su hueco.' });
    g.push({ label: 'Sube la cruz con la esquina colocada (' + best.Mi + ')', alg: [best.Mi], why: 'El giro inverso devuelve la arista ' + S.nm(W) + '-' + fc + ' a la cruz y sube la esquina a su hueco, con el ' + S.nm(W) + ' arriba. Comprueba que los otros dos colores coinciden con los centros de los lados.' });
    return g;
  }
  /* ===================================================== PASO 2: esquinas 1ª capa */
  function stage2(S) {
    var W = cen(S.state, 'U'), guard = 0;
    while (guard++ < 30) {
      var st = S.state, unsolved = [];
      for (var t = 0; t < 4; t++) if (!cornerSolved(st, t)) unsolved.push(t);
      if (!unsolved.length) break;
      var pick = null;
      unsolved.forEach(function (t) {
        var p = findCorner(st, cornerHome(st, t));
        if (!pick || (p >= 4 && pick.p < 4)) pick = { t: t, p: p };
      });
      var colors = cornerHome(st, pick.t), groups = [], sim = st.slice();
      var nmc = colors.map(function (c) { return S.nm(c); }).join('-');
      if (S.isLearn(2)) {
        var sw = cornerSandwich(S, st, pick, colors, W);
        if (sw) {
          S.add(2, 'Esquina ' + nmc, 'La esquina ' + nmc + ' está en ' + whereES(CORNER_NAMES[pick.p]) + '. Su sitio es el hueco de arriba entre los centros ' + colors.map(function (c) { return S.nm(c); }).join(', ') + ', con el ' + S.nm(W) + ' mirando arriba. Se hace como la cruz, apoyándote en la arista de la cruz que está al lado del hueco: guardas la esquina abajo, bajas esa arista, metes la esquina y subes la cruz con la esquina ya colocada.', sw, [colors]);
          continue;
        }
      }
      var text = 'La esquina ' + nmc + ' está en ' + whereES(CORNER_NAMES[pick.p]) + '. Su sitio es el hueco de arriba entre los centros ' + colors.map(function (c) { return S.nm(c); }).join(', ') + ', con el ' + S.nm(W) + ' mirando arriba.';
      var p = pick.p, rot;
      if (p < 4) {
        rot = Y_TO_URF[CORNER_NAMES[p]];
        if (rot.length) { groups.push({ label: 'Gira el cubo: pon la esquina arriba, delante a la derecha', alg: rot }); sim = applyAlg(sim, rot); }
        groups.push({ label: 'Sácala de arriba para poder colocarla bien', alg: ALG.cornerIn, why: 'La esquina está arriba, pero mal puesta. La bajamos a la capa de abajo para poder colocarla debajo de su hueco.' }); sim = applyAlg(sim, ALG.cornerIn);
        text += ' Primero hay que sacarla de la capa de arriba.';
      }
      var tpos = -1;
      for (var q = 0; q < 4; q++) if (sortedKey(cornerHome(sim, q)) === sortedKey(colors)) tpos = q;
      rot = Y_TO_URF[CORNER_NAMES[tpos]];
      if (rot.length) { groups.push({ label: 'Gira el cubo: su hueco debe quedar arriba, delante a la derecha', alg: rot }); sim = applyAlg(sim, rot); }
      var opt = null;
      D_OPTS.forEach(function (o) { if (!opt && findCorner(applyAlg(sim, o), colors) === 4) opt = o; });
      if (!opt) throw new Error('stage2: no alinea D');
      if (opt.length) { groups.push({ label: 'Gira la capa de abajo: la esquina justo debajo de su hueco', alg: opt }); sim = applyAlg(sim, opt); }
      var reps = [], n = 0, simL = sim.slice(), cyc = [];
      while (!cornerSolved(sim, 0) && n < 6) { reps = reps.concat(parseAlg(ALG.cornerIn)); sim = applyAlg(sim, ALG.cornerIn); n++; cyc.push(sim); }
      if (!cornerSolved(sim, 0)) throw new Error('stage2: no resuelve');
      if (S.isLearn(2)) {
        var w0 = cornerSticker(simL, 4, W);
        var intro2 = 'Mira la esquina bajo su hueco: el ' + S.nm(W) + ' mira ' + FACE_HACIA[w0] + '. Eso decide cuántas veces hay que repetir (aquí ' + n + '). Cada ciclo es R\' D\' R D y lo importante es no parar a mitad: la esquina sube, vuelve a bajar y gira un poco cada vez.';
        cyc.forEach(function (stc, k) {
          var last = k === cyc.length - 1, pp = findCorner(stc, colors), wf = cornerSticker(stc, pp, W);
          groups.push({
            label: 'Ciclo ' + (k + 1) + ' de ' + n + ": R' D' R D",
            alg: parseAlg(ALG.cornerIn),
            why: (k === 0 ? intro2 + ' ' : '') + (last ? 'Al acabar, la esquina está en su hueco con el ' + S.nm(W) + ' arriba. Comprueba que los otros dos colores coinciden con los centros de los lados.' : 'Tras este ciclo la esquina está en ' + whereES(CORNER_NAMES[pp]) + ' con el ' + S.nm(W) + ' mirando ' + FACE_HACIA[wf] + '. Aún no está arriba: haz otro ciclo sin cambiar nada.')
          });
        });
      } else
      groups.push({ label: 'Repite R\' D\' R D ' + n + (n === 1 ? ' vez' : ' veces') + ' hasta que quede bien', alg: reps, why: 'Este ciclo de 4 movimientos sube la esquina a su hueco y la va girando. Por el camino mueve otras piezas, pero las devuelve. No te pares a mitad: repítelo hasta que el color de arriba esté bien (1, 3 o 5 veces según cómo estuviera).' });
      S.add(2, 'Esquina ' + nmc, text, groups, [colors]);
    }
    for (var c = 0; c < 4; c++) if (!cornerSolved(S.state, c)) throw new Error('stage2 incompleto');
  }

  /* ===================================================== PASO 3: capa del medio */
  function stage3(S) {
    var guard = 0, MID = [8, 9, 10, 11];
    while (guard++ < 30) {
      var st = S.state, unsolved = MID.filter(function (e) { return !edgeSolved(st, e); });
      if (!unsolved.length) break;
      var pick = null;
      unsolved.forEach(function (e) {
        var p = findEdge(st, edgeHome(st, e));
        if (!pick || (p >= 4 && p < 8 && pick.p >= 8)) pick = { e: e, p: p };
      });
      var colors = edgeHome(st, pick.e), groups = [], sim = st.slice();
      var nmc = colors.map(function (c) { return S.nm(c); }).join('-');
      var text = 'La arista ' + nmc + ' está en ' + whereES(EDGE_NAMES[pick.p]) + '. Su sitio está en la capa del medio, entre los centros ' + S.nm(colors[0]) + ' y ' + S.nm(colors[1]) + '.';
      var p = pick.p, rot;
      if (p >= 8) {
        rot = Y_TO_FR[EDGE_NAMES[p]];
        if (rot.length) { groups.push({ label: 'Gira el cubo: la arista mal puesta queda delante a la derecha', alg: rot }); sim = applyAlg(sim, rot); }
        groups.push({ label: 'Sácala de la capa del medio', alg: ALG.midRight, why: 'Este algoritmo mete una arista de abajo en el medio y la pieza que estorba sale hacia abajo. Así la capa del medio queda libre para colocar bien la arista que toca.' }); sim = applyAlg(sim, ALG.midRight);
        text += ' Está en el medio pero mal colocada: primero se saca.';
      }
      // alinear en D: el color lateral debe coincidir con el centro de su cara
      var found = null;
      D_OPTS.forEach(function (o) {
        if (found) return;
        var s2 = applyAlg(sim, o);
        for (var e = 4; e < 8; e++) {
          var f = EDGES_F[e];
          if (sortedKey([s2[f[0]], s2[f[1]]]) !== sortedKey(colors)) continue;
          // f[0] = pegatina de la cara D, f[1] = pegatina lateral
          if (s2[f[1]] === s2[4 + 9 * ((f[1] / 9) | 0)]) found = { o: o, e: e, side: faceOf(f[1]) };
        }
      });
      if (!found) throw new Error('stage3: no alinea');
      if (found.o.length) { groups.push({ label: 'Gira la capa de abajo: el color lateral de la arista coincide con su centro', alg: found.o }); sim = applyAlg(sim, found.o); }
      var yrot = { F: [], R: ['y'], B: ['y2'], L: ["y'"] }[found.side];
      if (yrot.length) { groups.push({ label: 'Gira el cubo: esa cara pasa a ser la de delante', alg: yrot }); sim = applyAlg(sim, yrot); }
      var f2 = EDGES_F[5], dcol = sim[f2[0]];
      var alg, dir;
      if (dcol === cen(sim, 'R')) { alg = ALG.midRight; dir = 'derecha'; } else if (dcol === cen(sim, 'L')) { alg = ALG.midLeft; dir = 'izquierda'; } else throw new Error('stage3: lado');
      if (S.isLearn(3)) {
        var hs = splitAlg(alg, [4, 4]), sd = dir === 'derecha' ? ['R', 'F'] : ['L', 'F'];
        groups.push({ label: 'Abre el hueco de la ' + dir + ' (' + hs[0].join(' ') + ')', alg: hs[0], why: 'El color de abajo de la arista (' + S.nm(dcol) + ') es el del centro de la ' + dir + ': por eso va a la ' + dir + '. Esta primera mitad aparta lo que haya en el hueco para que la arista pueda entrar. La capa de abajo se mueve, pero las dos primeras capas buenas no se rompen.' });
        groups.push({ label: 'Mete la arista en su hueco (' + hs[1].join(' ') + ')', alg: hs[1], why: 'La segunda mitad empuja la arista hacia su hueco, entre ' + S.nm(colors[0]) + ' y ' + S.nm(colors[1]) + '. Al acabar, sus dos colores coinciden con los centros de las dos caras.' });
      } else
      groups.push({ label: 'Mándala hacia la ' + dir, alg: alg, why: 'Mete la arista en su hueco de la capa del medio, hacia la ' + dir + '. Los primeros giros abren sitio y los últimos lo cierran, sin deshacer la primera capa.' + (dir === 'derecha' ? '' : ' Es el espejo del de la derecha.') });
      sim = applyAlg(sim, alg);
      if (!edgeSolved(sim, 8) && !edgeSolved(sim, 9)) throw new Error('stage3: no resuelve');
      text += ' Colócala delante de su centro y mándala a la ' + dir + '.';
      S.add(3, 'Arista del medio ' + nmc, text, groups, [colors]);
    }
    MID.forEach(function (e) { if (!edgeSolved(S.state, e)) throw new Error('stage3 incompleto'); });
    S.add(3, 'Voltea el cubo', 'Las dos primeras capas están hechas. Ahora voltea el cubo para que el color ' + S.nm(cen(S.state, 'D')) + ' quede arriba: es la última capa.',
      [{ label: 'Voltea el cubo entero', alg: ['x2'] }], []);
  }

  /* ===================================================== PASO 4: cruz de arriba */
  function upEdgesUp(st) { var Y = st[4], n = 0; [1, 3, 5, 7].forEach(function (i) { if (st[i] === Y) n++; }); return n; }
  function crossClass(st) {
    var Y = st[4], n = upEdgesUp(st);
    if (n === 4) return 3; if (n === 0) return 0;
    if (n === 2) { var opp = (st[1] === Y && st[7] === Y) || (st[3] === Y && st[5] === Y); return opp ? 2 : 1; }
    return 0;
  }
  function topMask(st) { var Y = st[4]; return st.slice(0, 9).map(function (c) { return c === Y; }); }
  function stage4(S) {
    var Y = cen(S.state, 'U'), guard = 0;
    while (upEdgesUp(S.state) !== 4 && guard++ < 8) {
      var cls = crossClass(S.state), best = null;
      // Colocación fija, la que se enseña: la L en el rincón de atrás a la izquierda
      // (aristas de detrás e izquierda) y la raya en horizontal (izquierda y derecha).
      // Con el punto da igual. Así la forma siempre crece: punto → L → raya → cruz.
      U_OPTS.forEach(function (o) {
        if (best) return;
        var t = applyAlg(S.state, o);
        if (cls === 0 || (cls === 1 && t[1] === Y && t[3] === Y) || (cls === 2 && t[3] === Y && t[5] === Y)) best = { o: o };
      });
      if (!best) throw new Error('stage4: sin colocación');
      var shape = cls === 0 ? 'un punto (solo el centro)' : cls === 1 ? 'una L' : 'una raya';
      var after = applyAlg(S.state, best.o), where = [];
      [[1, 'detrás'], [3, 'izquierda'], [5, 'derecha'], [7, 'delante']].forEach(function (q) { if (after[q[0]] === Y) where.push(q[1]); });
      var text = cls === 0 ? 'Arriba ves un punto: con el punto da igual cómo lo mires. Aplica el algoritmo y saldrá una L.'
        : 'Arriba ves ' + shape + ': colócala ' + (cls === 1 ? 'en el rincón de atrás a la izquierda' : 'en horizontal, de izquierda a derecha') + ' antes de aplicar el algoritmo. ' + (best.o.length ? 'Para eso gira solo la capa de arriba (primer bloque): las aristas de color ' + S.nm(Y) + ' deben quedar ' + where.map(function (w) { return w === 'detrás' ? 'detrás' : 'a la ' + w; }).join(' y ') + '.' : 'Ya está así, no hace falta girar.') + ' Siempre se coloca igual: es lo que hace que la forma crezca.';
      var groups = [];
      if (best.o.length) groups.push({ label: 'Gira la capa de arriba para colocar la ' + (cls === 1 ? 'L' : 'raya'), alg: best.o });
      if (S.isLearn(4)) {
        var nextShape = cls === 0 ? 'una L' : cls === 1 ? 'una raya' : 'la cruz completa';
        var c4 = splitAlg(ALG.yellowCross, [1, 4, 1]);
        groups.push({ label: 'Pon la cara de delante como apoyo (F)', alg: c4[0], why: 'Hoy ves ' + shape + '. Con este algoritmo la forma va creciendo: punto → L → raya → cruz. Ahora mismo tras aplicarlo debería salir ' + nextShape + '. F gira la cara de delante para que el movimiento del medio trabaje sobre las aristas de la capa de arriba.' });
        groups.push({ label: "Movimiento del medio (R U R' U')", alg: c4[1], why: 'Es el movimiento que mueve las piezas de arriba. En este punto el cubo se ve algo desordenado en la capa de arriba: es normal.' });
        groups.push({ label: 'Cierra la cara de delante (F\')', alg: c4[2], why: 'F\' devuelve la cara de delante a su sitio. Comprueba arriba: ahora debes ver ' + nextShape + (cls === 2 ? '' : '. Si aún no es la cruz, vuelve a mirar la forma y repite') + '. Las dos primeras capas siguen intactas.' });
      } else
      groups.push({ label: 'Algoritmo de la cruz', alg: ALG.yellowCross, why: 'Cada vez que lo haces aparecen más piezas de color arriba: punto → L → raya → cruz. No toca las dos primeras capas.' });
      S.add(4, 'Cruz de la última capa', text, groups, []);
      // dibujo de la cara de arriba: cómo lo ves y cómo lo colocas
      S.lessons[S.lessons.length - 1].top = { shape: ['punto', 'L', 'raya'][cls], now: topMask(S.lessons[S.lessons.length - 1].before), placed: topMask(after) };
    }
    if (upEdgesUp(S.state) !== 4) throw new Error('stage4 incompleto');
  }

  /* ===================================================== PASO 5: aristas alineadas */
  function edgeMatches(st) {
    var n = 0;
    if (st[19] === st[22]) n++; if (st[10] === st[13]) n++; if (st[46] === st[49]) n++; if (st[37] === st[40]) n++;
    return n;
  }
  function bestAUF(st) {
    var best = { k: 0, n: -1 };
    for (var k = 0; k < 4; k++) { var n = edgeMatches(applyAlg(st, U_OPTS[k])); if (n > best.n) best = { k: k, n: n }; }
    return best;
  }
  function stage5(S) {
    var Y = cen(S.state, 'U');
    function done(st) { return bestAUF(st).n === 4; }
    var seq = null;
    if (!done(S.state)) {
      // BFS de 1 a 3 aplicaciones de [giro de U + algoritmo]
      var frontier = [{ st: S.state, seq: [] }];
      for (var depth = 1; depth <= 3 && !seq; depth++) {
        var next = [];
        for (var i = 0; i < frontier.length && !seq; i++) {
          for (var o = 0; o < 4; o++) {
            var pre = U_OPTS[o], st2 = applyAlg(frontier[i].st, pre.concat(parseAlg(ALG.yellowEdges)));
            var s2 = frontier[i].seq.concat([pre]);
            if (done(st2)) { seq = s2; break; }
            next.push({ st: st2, seq: s2 });
          }
        }
        frontier = next;
      }
      if (!seq) throw new Error('stage5: sin solución');
    } else seq = [];
    var bm = bestAUF(S.state), m0 = edgeMatches(S.state);
    if (!seq.length) {
      if (bestAUF(S.state).k === 0 && m0 === 4) return;
      S.add(5, 'Alinea las aristas de arriba', 'Gira la capa de arriba hasta que las 4 aristas coincidan con el color de su centro lateral.', [{ label: 'Gira la capa de arriba', alg: U_OPTS[bm.k] }], []);
      return;
    }
    seq.forEach(function (pre, idx) {
      var st = S.state, text, groups = [];
      var b = bestAUF(st);
      var aligned = edgeMatches(applyAlg(st, U_OPTS[b.k]));
      var after5 = applyAlg(st, pre), m5 = [];
      [[19, 22, 'delante'], [10, 13, 'derecha'], [46, 49, 'detrás'], [37, 40, 'izquierda']].forEach(function (q) { if (after5[q[0]] === after5[q[1]]) m5.push(q[2]); });
      text = (idx === 0 ?
        'Mira los lados: el color lateral de cada arista de color ' + S.nm(Y) + ' debe ser el del centro de su cara. Como mucho coinciden ' + aligned + ' a la vez. ' :
        'Todavía no coinciden las 4. ') +
        (m5.length ? 'Gira la capa de arriba hasta que coincidan las de ' + m5.join(' y ') + (pre.length ? ' (es el primer movimiento de abajo)' : ' (ya está así)') + ' y aplica el algoritmo.' : 'Aplica el algoritmo.');
      if (pre.length) groups.push({ label: 'Gira la capa de arriba para colocar bien las aristas', alg: pre });
      if (S.isLearn(5)) {
        var a5 = applyAlg(after5, ALG.yellowEdges), quiet = '';
        for (var e5 = 0; e5 < 4; e5++) { var f5 = EDGES_F[e5]; if (after5[f5[0]] === a5[f5[0]] && after5[f5[1]] === a5[f5[1]]) quiet = ['la derecha', 'delante', 'la izquierda', 'detrás'][e5]; }
        var h5 = splitAlg(ALG.yellowEdges, [4, 4]);
        groups.push({ label: 'Primera mitad (' + h5[0].join(' ') + ')', alg: h5[0], why: 'Este algoritmo cambia de sitio tres aristas de arriba y deja una quieta' + (quiet ? ' (la de ' + quiet + ')' : '') + '. Si ya tienes alguna arista bien alineada, déjala en esa posición antes de empezar. A mitad se ve desorden: sigue.' });
        groups.push({ label: 'Segunda mitad (' + h5[1].join(' ') + ')', alg: h5[1], why: 'Termina el cambio de tres aristas. Después gira la capa de arriba, si hace falta, y comprueba cuántas aristas coinciden con el color de su centro. No deshace las dos primeras capas.' });
      } else
      groups.push({ label: 'Algoritmo de las aristas', alg: ALG.yellowEdges, why: 'Cambia de sitio tres aristas de arriba y deja una quieta. No deshace las dos primeras capas.' });
      S.add(5, 'Aristas de arriba en su sitio', text, groups, []);
    });
    var b2 = bestAUF(S.state);
    if (b2.n !== 4) throw new Error('stage5 incompleto');
    if (b2.k) S.add(5, 'Alinea la capa de arriba', 'Gira la capa de arriba hasta que todas las aristas coincidan con sus centros.', [{ label: 'Gira la capa de arriba', alg: U_OPTS[b2.k] }], []);
  }

  /* ===================================================== PASO 6: esquinas de arriba en su sitio */
  function cornersPlaced(st) {
    var n = 0;
    for (var p = 0; p < 4; p++) if (sortedKey(CORNERS_F[p].map(function (f) { return st[f]; })) === sortedKey(cornerHome(st, p))) n++;
    return n;
  }
  var Y_OPTS = [[], ['y'], ['y2'], ["y'"]];
  function stage6(S) {
    var Y = cen(S.state, 'U');
    if (cornersPlaced(S.state) === 4) return;
    var frontier = [{ st: S.state, seq: [] }], seq = null;
    for (var depth = 1; depth <= 3 && !seq; depth++) {
      var next = [];
      for (var i = 0; i < frontier.length && !seq; i++) {
        for (var o = 0; o < 4; o++) {
          var pre = Y_OPTS[o], st2 = applyAlg(frontier[i].st, pre.concat(parseAlg(ALG.yellowCorners)));
          var s2 = frontier[i].seq.concat([pre]);
          if (cornersPlaced(st2) === 4) { seq = s2; break; }
          next.push({ st: st2, seq: s2 });
        }
      }
      frontier = next;
    }
    if (!seq) throw new Error('stage6: sin solución');
    seq.forEach(function (pre, idx) {
      var st = S.state, n = cornersPlaced(st), groups = [];
      var after6 = applyAlg(st, pre), okPos = '';
      for (var q6 = 0; q6 < 4; q6++) if (sortedKey(CORNERS_F[q6].map(function (f) { return after6[f]; })) === sortedKey(cornerHome(after6, q6))) okPos = { 0: 'delante-derecha', 1: 'delante-izquierda', 2: 'detrás-izquierda', 3: 'detrás-derecha' }[q6];
      var text = n === 0 ?
        'Ninguna esquina de arriba está en su sitio (el sitio, no la orientación: una esquina está bien si sus 3 colores son los de los 3 centros que la rodean). Aplica el algoritmo una vez desde cualquier posición.' :
        n === 1 ? 'Una esquina ya está en su sitio. ' + (pre.length ? 'Gira el cubo (primer movimiento de abajo) para que esa esquina quede arriba, ' + okPos + ', y aplica el algoritmo: las otras tres rotan hasta quedar bien.' : 'Déjala arriba, ' + okPos + ', y aplica el algoritmo: las otras tres rotan hasta quedar bien.') :
          'Repite el algoritmo para terminar de colocar las esquinas.';
      if (pre.length) groups.push({ label: 'Gira el cubo para poner la esquina buena en su posición', alg: pre });
      if (S.isLearn(6)) {
        var h6 = splitAlg(ALG.yellowCorners, [4, 4]);
        groups.push({ label: 'Primera mitad (' + h6[0].join(' ') + ')', alg: h6[0], why: 'Aquí solo importa el sitio de cada esquina, no su orientación: una esquina está bien si sus 3 colores son los de los 3 centros que la rodean.' + (n === 1 ? ' La esquina buena debe estar arriba, ' + (okPos || 'delante-derecha') + ': es la que no se mueve.' : '') + ' Este algoritmo rota 3 esquinas de arriba y deja una fija, sin tocar las aristas.' });
        groups.push({ label: 'Segunda mitad (' + h6[1].join(' ') + ')', alg: h6[1], why: 'Completa la rotación de las tres esquinas. Al terminar mira cuántas esquinas están en su sitio: si son las 4, pasas al último paso; si no, repite desde la posición indicada.' });
      } else
      groups.push({ label: 'Algoritmo de las esquinas', alg: ALG.yellowCorners, why: 'Rota 3 esquinas de arriba dejando una fija y sin tocar las aristas.' });
      S.add(6, 'Esquinas de arriba en su sitio', text, groups, []);
    });
    if (cornersPlaced(S.state) !== 4) throw new Error('stage6 incompleto');
  }

  /* ===================================================== PASO 7: orientar esquinas */
  function stage7(S) {
    var Y = cen(S.state, 'U');
    var groups = [], text, total = 0, i;
    var sim = S.state.slice();
    var intro = 'Último paso. Lleva una esquina sin orientar a la posición arriba-delante-derecha (usando solo la capa de arriba) y repite R\' D\' R D hasta que su ' + S.nm(Y) + ' mire arriba. Después gira solo la capa de arriba (U) para traer la siguiente. IMPORTANTE: mientras lo haces las dos capas de abajo parecerán desordenadas; es normal y se arreglan solas al terminar.';
    for (i = 0; i < 4; i++) {
      var reps = [], n = 0, cyc7 = [];
      while (sim[8] !== Y && n < 6) { reps = reps.concat(parseAlg(ALG.yellowTwist)); sim = applyAlg(sim, ALG.yellowTwist); n++; cyc7.push(sim); }
      if (sim[8] !== Y) throw new Error('stage7: no orienta');
      var g = [];
      if (n && S.isLearn(7)) {
        cyc7.forEach(function (stc, k) {
          var last = k === cyc7.length - 1;
          g.push({
            label: 'Ciclo ' + (k + 1) + ' de ' + n + ": R' D' R D",
            alg: parseAlg(ALG.yellowTwist),
            why: (k === 0 ? 'Esta esquina gira sobre sí misma con cada ciclo, hasta que su ' + S.nm(Y) + ' mire arriba (aquí ' + n + (n === 1 ? ' vez' : ' veces') + '). No cambies de esquina hasta terminarla; las capas de abajo parecerán desordenadas y es normal. ' : '') +
              (last ? 'Su ' + S.nm(Y) + ' ya mira arriba. Esta esquina está lista.' : 'Arriba, en esa esquina, todavía no ves el ' + S.nm(Y) + ': haz otro ciclo.')
          });
        });
      } else
      if (n) g.push({ label: 'Repite R\' D\' R D ' + n + (n === 1 ? ' vez' : ' veces') + ' hasta que el ' + S.nm(Y) + ' mire arriba', alg: reps, why: 'Gira esta esquina sobre sí misma; no cambies de esquina hasta terminarla.' });
      g.push({ label: 'Gira solo la capa de arriba para traer la siguiente esquina', alg: ['U'] });
      sim = applyAlg(sim, 'U');
      groups.push({ title: n ? ('Esquina ' + (i + 1) + ' de 4') : ('Esquina ' + (i + 1) + ' de 4 (ya orientada)'), g: g });
    }
    // alineación final
    var fin = null;
    U_OPTS.forEach(function (u) { D_OPTS.forEach(function (d) { if (!fin && isSolved(applyAlg(sim, u.concat(d)))) fin = { u: u, d: d }; }); });
    if (!fin) throw new Error('stage7: no queda resuelto');
    // lecciones: una por esquina
    groups.forEach(function (gr, idx) {
      S.add(7, gr.title, idx === 0 ? intro : (gr.g.length > 1 ? 'Sigue con la siguiente esquina sin orientar; no gires el cubo entero.' : 'Esta ya está orientada: solo pasa a la siguiente con U.'), gr.g, []);
    });
    var fg = [];
    if (fin.u.length) fg.push({ label: 'Gira la capa de arriba para alinear', alg: fin.u });
    if (fin.d.length) fg.push({ label: 'Gira la capa de abajo para alinear', alg: fin.d });
    if (fg.length) S.add(7, 'Último ajuste', 'Las capas ya están en su sitio, solo falta alinearlas con un giro final.', fg, []);
  }

  /* ================================================================== API */
  function solve(state, opts) {
    opts = opts || {};
    var v = validate(state);
    if (!v.ok) return { ok: false, errors: v.errors };
    var S = new Session(state, opts.names || NAMES_DEFAULT); S.allLearn = !!opts.learn; S.levels = opts.levels || null;
    try {
      if (!isSolved(state)) {
        (S.isLearn(1) ? stage1Learn : stage1)(S); stage2(S); stage3(S); stage4(S); stage5(S); stage6(S); stage7(S);
      }
    } catch (e) { return { ok: false, errors: [{ code: 'internal', message: String(e && e.message || e) }], partial: S.lessons }; }
    if (!isSolved(S.state)) return { ok: false, errors: [{ code: 'internal', message: 'no queda resuelto' }], partial: S.lessons };
    var total = 0; S.lessons.forEach(function (l) { total += l.moves.filter(function (m) { return !/^[xyz]/.test(m); }).length; });
    return { ok: true, lessons: S.lessons, totalMoves: total, finalState: S.state };
  }

  // Tramo de pasos (de from a to) sin validar el cubo entero: lo usa el 4x4, que puede llegar a la última capa con paridad.
  function solveSteps(state, opts, from, to) {
    var S = new Session(state, opts.names || NAMES_DEFAULT); S.allLearn = !!opts.learn; S.levels = opts.levels || null;
    [S.isLearn(1) ? stage1Learn : stage1, stage2, stage3, stage4, stage5, stage6, stage7].slice(from - 1, to).forEach(function (f) { f(S); });
    return { lessons: S.lessons, state: S.state };
  }

  function scramble(n, rnd) {
    rnd = rnd || Math.random;
    var s = solvedState(), alg = [], last = '', faces = ['U', 'R', 'F', 'D', 'L', 'B'], mods = ['', "'", '2'];
    for (var i = 0; i < n; i++) {
      var f; do { f = faces[(rnd() * 6) | 0]; } while (f === last);
      last = f; var t = f + mods[(rnd() * 3) | 0]; alg.push(t); s = applyMove(s, t);
    }
    return { state: s, alg: alg };
  }

  return {
    FACES: FACES, NAMES_DEFAULT: NAMES_DEFAULT, PERMS: PERMS, ALG: ALG,
    CORNERS_F: CORNERS_F, EDGES_F: EDGES_F, CORNER_NAMES: CORNER_NAMES, EDGE_NAMES: EDGE_NAMES,
    POS: POS, NRM: NRM, KEY: KEY,
    applyMove: applyMove, applyAlg: applyAlg, parseAlg: parseAlg, invertAlg: invertAlg, invertToken: invertToken,
    solvedState: solvedState, isSolved: isSolved, fromString: fromString, toString: toString,
    validate: validate, autoFixRotations: autoFixRotations, autoFixBest: autoFixBest, pieceScore: pieceScore, rotateFaceBlock: rotateFaceBlock,
    solve: solve, solveSteps: solveSteps, cornersPlaced: cornersPlaced, upEdgesUp: upEdgesUp, topMask: topMask, scramble: scramble, whereES: whereES
  };
});
