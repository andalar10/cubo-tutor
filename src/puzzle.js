/* Cubo Tutor — base común de los puzles pequeños (2x2, Pyraminx y Skewb): geometría, giros, seguimiento de pegatinas y lecciones.
 * Cada puzle describe sus caras en 2D (celdas en un cuadrado de lado 1) y sus giros (eje, ángulo y profundidad); de ahí sale todo:
 * las permutaciones, el dibujo de las caras y el puzle en 3D. Requiere CuboSolver.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./solver.js'));
  else root.CuboPuzzle = factory(root.CuboSolver);
})(typeof self !== 'undefined' ? self : this, function (CS) {
  'use strict';

  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { var n = Math.sqrt(dot(a, a)); return a.map(function (v) { return v / n; }); }
  // giro de deg grados en sentido horario visto desde la punta del eje (unitario)
  function turn(ax, deg, v) {
    var t = -deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), x = cross(ax, v), d = dot(ax, v);
    return v.map(function (q, i) { return q * c + x[i] * s + ax[i] * d * (1 - c); });
  }
  function key(p) { return p.map(function (v) { return Math.round(v * 200); }).join(); }
  function centroid(poly) { var x = 0, y = 0; poly.forEach(function (p) { x += p[0] / poly.length; y += p[1] / poly.length; }); return [x, y]; }

  /* spec: { faces: letras, cells: polígonos 2D de una cara, sides: lados de la cara (3 o 4), mid: centro 2D de la cara,
   *         frames: por cara { o: esquina 3D del cuadrado, u: eje x, v: eje y }, moves: { nombre: { axis, deg, min } } } */
  function make(spec) {
    var FACES = spec.faces, NF = spec.cells.length, NN = NF * FACES.length, PTS = [], KEY = {}, SRC = {}, MOVES = {}, E, i;
    function at(f, p) { var g = spec.frames[f]; return g.o.map(function (o, k) { return o + g.u[k] * p[0] + g.v[k] * p[1]; }); }
    for (i = 0; i < NN; i++) { PTS[i] = at((i / NF) | 0, centroid(spec.cells[i % NF])); KEY[key(PTS[i])] = i; }
    // SRC[mov][i] = de qué posición viene lo que queda en i
    function after(a, b) { return b.map(function (j) { return a[j]; }); } // primero a, luego b
    function addMove(name, m) {
      var ax = unit(m.axis), s = [], k;
      for (k = 0; k < NN; k++) s[k] = k;
      for (k = 0; k < NN; k++) if (dot(PTS[k], ax) > m.min) { var j = KEY[key(turn(ax, m.deg, PTS[k]))]; if (j === undefined) throw new Error('geometría ' + name); s[j] = k; }
      SRC[name] = s; MOVES[name] = { axis: ax, deg: m.deg, min: m.min };
      if (m.deg === 180) return; // media vuelta: es su propia inversa
      if (m.deg === 72) { // quintos de vuelta (Megaminx): X, X2, X2' y X'
        var s2 = after(s, s); SRC[name + '2'] = s2; SRC[name + "2'"] = after(s2, s); SRC[name + "'"] = after(s2, s2);
        MOVES[name + '2'] = { axis: ax, deg: 144, min: m.min }; MOVES[name + "2'"] = { axis: ax, deg: -144, min: m.min };
      } else if (m.deg === 90) {
        SRC[name + '2'] = after(s, s); MOVES[name + '2'] = { axis: ax, deg: 180, min: m.min }; SRC[name + "'"] = after(after(s, s), s);
      } else SRC[name + "'"] = after(s, s);
      MOVES[name + "'"] = { axis: ax, deg: -m.deg, min: m.min };
    }
    Object.keys(spec.moves).forEach(function (k) { addMove(k, spec.moves[k]); });

    function compose(alg) {
      var s = []; for (var k = 0; k < NN; k++) s[k] = k;
      CS.parseAlg(alg).forEach(function (m) { if (!SRC[m]) throw new Error('movimiento desconocido: ' + m); s = after(s, SRC[m]); });
      return s;
    }
    function applySrc(st, s) { return s.map(function (j) { return st[j]; }); }
    // adónde han ido unas pegatinas tras unos movimientos
    function track(facelets, alg) { var s = compose(alg), to = []; s.forEach(function (j, k) { to[j] = k; }); return facelets.map(function (f) { return to[f]; }); }
    function solvedState() { return PTS.map(function (_, k) { return FACES[(k / NF) | 0]; }); }
    // giro de una cara suelta (la foto): celda → celda
    var ROT = (function () {
      var a = 2 * Math.PI / spec.sides, m = spec.mid, cs = spec.cells.map(centroid);
      return cs.map(function (c) { // de dónde viene lo que queda en c al girar en sentido horario
        var x = c[0] - m[0], y = c[1] - m[1], p = [m[0] + x * Math.cos(a) + y * Math.sin(a), m[1] - x * Math.sin(a) + y * Math.cos(a)];
        return cs.findIndex(function (q) { return Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) < 0.02; });
      });
    })();
    function rotateFaceBlock(st, face, times) {
      var out = st.slice(), base = face * NF;
      for (var t = 0; t < times; t++) { var cur = out.slice(); ROT.forEach(function (j, k) { out[base + k] = cur[base + j]; }); }
      return out;
    }
    // posturas: todas las formas de sujetar el puzle, con los giros del cubo entero que llevan a cada una
    function postures(names) {
      var seen = {}, out = [], q = [[]];
      while (q.length) {
        var m = q.shift(), s = compose(m), k = s.join(); if (seen[k]) continue;
        seen[k] = 1; out.push({ moves: m, src: s }); names.forEach(function (n) { q.push(m.concat(n)); });
      }
      return out;
    }

    E = {
      SRC: SRC, FACES: FACES, NF: NF, NN: NN, CELLS: spec.cells, SIDES: spec.sides, MID: spec.mid, FRAMES: spec.frames, PTS: PTS, MOVES: MOVES,
      compose: compose, applySrc: applySrc, track: track, solvedState: solvedState, rotateFaceBlock: rotateFaceBlock, postures: postures, at: at,
      parseAlg: CS.parseAlg, invertToken: CS.invertToken, invertAlg: CS.invertAlg,
      applyMove: function (st, m) { if (!SRC[m]) throw new Error('movimiento desconocido: ' + m); return applySrc(st, SRC[m]); },
      applyAlg: function (st, alg) { return applySrc(st, compose(alg)); },
      isSolved: function (st) { return st.every(function (c, k) { return c === st[((k / NF) | 0) * NF]; }); },
      count: function (st) {
        var cnt = {}, err = []; FACES.split('').forEach(function (c) { cnt[c] = 0; }); st.forEach(function (c) { cnt[c]++; });
        FACES.split('').forEach(function (c) { if (cnt[c] !== NF) err.push({ code: 'count', color: c, n: cnt[c] }); });
        return err;
      },
      // giros de caras que dan un puzle válido, primero los más sencillos
      autoFixRotations: function (st) {
        var res = [], S = spec.sides;
        (function rec(f, cur, cost) {
          if (f === FACES.length) { if (E.validate(cur).ok) res.push({ state: cur, cost: cost }); return; }
          for (var t = 0; t < S; t++) rec(f + 1, rotateFaceBlock(cur, f, t), cost + Math.min(t, S - t));
        })(0, st, 0);
        return res.sort(function (a, b) { return a.cost - b.cost; });
      },
      scrambleWith: function (names, n, rnd) {
        rnd = rnd || Math.random;
        var alg = [], last = '', mods = SRC[names[0] + '2'] ? ['', "'", '2'] : ['', "'"], m;
        while (alg.length < n) { m = names[(rnd() * names.length) | 0]; if (m === last) continue; last = m; alg.push(m + mods[(rnd() * mods.length) | 0]); }
        return { state: E.applyAlg(solvedState(), alg), alg: alg };
      }
    };
    return E;
  }

  /* ---------------------------------------------------------------- lecciones */
  function Session(E, state, opts) { this.E = E; this.state = state.slice(); this.names = opts.names || {}; this.levels = opts.levels || null; this.all = !!opts.learn; this.lessons = []; }
  Session.prototype.isLearn = function (k) { return this.levels ? this.levels[k] !== false : this.all; };
  Session.prototype.nm = function (c) { return this.names[c] || c; };
  Session.prototype.add = function (stage, title, text, groups, hl) {
    var before = this.state.slice(), moves = [], gs = [], E = this.E;
    groups.forEach(function (g) { var t = E.parseAlg(g.alg); if (t.length) { moves = moves.concat(t); gs.push({ label: g.label, why: g.why || '', moves: t }); } });
    this.state = E.applyAlg(before, moves);
    this.lessons.push({ stage: stage, title: title, text: text, groups: gs, moves: moves, focus: [], hl: hl || [], before: before });
  };
  // ejecuta los pasos y devuelve lo mismo que CuboSolver.solve
  function run(E, state, opts, steps) {
    opts = opts || {};
    var v = E.validate(state); if (!v.ok) return { ok: false, errors: v.errors };
    var S = new Session(E, E.start ? E.start(state) : state, opts);
    try { if (!E.isSolved(state)) steps.forEach(function (f) { f(S); }); } catch (e) { return { ok: false, errors: [{ code: 'internal', message: String(e && e.message || e) }] }; }
    if (!E.isSolved(S.state)) return { ok: false, errors: [{ code: 'internal', message: 'no queda resuelto' }] };
    var total = 0; S.lessons.forEach(function (l) { total += l.moves.filter(function (m) { return !/^[xyz]/.test(m); }).length; });
    return { ok: true, lessons: S.lessons, totalMoves: total, finalState: S.state };
  }

  /* ------------------------------------------------- puzles con forma de cubo */
  var CUBE_FRAMES = [ // U R F D L B, vistas desde fuera; el cubo mide 2
    { o: [-1, 1, -1], u: [2, 0, 0], v: [0, 0, 2] }, { o: [1, 1, 1], u: [0, 0, -2], v: [0, -2, 0] }, { o: [-1, 1, 1], u: [2, 0, 0], v: [0, -2, 0] },
    { o: [-1, -1, 1], u: [2, 0, 0], v: [0, 0, -2] }, { o: [-1, 1, -1], u: [0, 0, 2], v: [0, -2, 0] }, { o: [1, 1, -1], u: [-2, 0, 0], v: [0, -2, 0] }
  ];
  var WHOLE = { x: { axis: [1, 0, 0], deg: 90, min: -9 }, y: { axis: [0, 1, 0], deg: 90, min: -9 }, z: { axis: [0, 0, 1], deg: 90, min: -9 } };
  var ROT_NAMES = ['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2'];
  // añade a un puzle cúbico sus esquinas. slot: celda de cada esquina de la cara (arriba izq., arriba dcha., abajo izq., abajo dcha.)
  function corners(E, slot) {
    var K = { 0: 0, 2: 1, 6: 2, 8: 3 }, CID = {};
    E.CORNERS = CS.CORNERS_F.map(function (c) { return c.map(function (f) { return ((f / 9) | 0) * E.NF + slot[K[f % 9]]; }); });
    CS.CORNERS_F.forEach(function (c, i) {
      var k = c.map(function (f) { return E.FACES[(f / 9) | 0]; });
      for (var o = 0; o < 3; o++) CID[k[(3 - o) % 3] + k[(4 - o) % 3] + k[(5 - o) % 3]] = [i, o];
    });
    // [qué esquina hay en el hueco i, cuánto está girada], o undefined si sus colores no pueden ir juntos
    E.cornerId = function (st, i) { var c = E.CORNERS[i]; return CID[st[c[0]] + st[c[1]] + st[c[2]]]; };
    E.cornerPos = function (st, id) { for (var i = 0; i < 8; i++) if (E.cornerId(st, i)[0] === id) return i; return -1; };
    E.ROTS = E.postures(ROT_NAMES);
    // postura de casa: la esquina U-R-F (blanco-rojo-verde) arriba, delante a la derecha, con el blanco arriba
    E.home = function (st) {
      for (var i = 0; i < E.ROTS.length; i++) { var t = E.applySrc(st, E.ROTS[i].src), c = E.cornerId(t, 0); if (c && c[0] === 0 && c[1] === 0) return t; }
      return st.slice();
    };
    E.cornerErrors = function (st) {
      var seen = {}, bad = false, dup = false, tw = 0, i;
      for (i = 0; i < 8; i++) { var c = E.cornerId(st, i); if (!c) { bad = true; continue; } if (seen[c[0]]) dup = true; seen[c[0]] = 1; tw += c[1]; }
      return bad ? [{ code: 'corners4' }] : dup ? [{ code: 'duplicate' }] : tw % 3 ? [{ code: 'twist' }] : [];
    };
    // 6 caras sueltas en cualquier orden y giro → puzle. Sin centros fijos solo ayudan las esquinas: se prueban todas las combinaciones.
    E.arrange = function (st) {
      var L = E.FACES, code = {}, tab = new Int8Array(216).fill(-1), faces = [], best = -1, found = [], homes = {}, order, f, t, i;
      L.split('').forEach(function (c, k) { code[c] = k; });
      Object.keys(CID).forEach(function (k) { tab[code[k[0]] * 36 + code[k[1]] * 6 + code[k[2]]] = CID[k][0]; });
      for (f = 0; f < 6; f++) { faces[f] = []; for (t = 0; t < 4; t++) faces[f][t] = E.rotateFaceBlock(st, f, t).slice(f * E.NF, (f + 1) * E.NF); }
      var enc = faces.map(function (r) { return r.map(function (a) { return a.map(function (c) { return code[c]; }); }); });
      var cs = E.CORNERS.map(function (c) { return c.map(function (x) { return [(x / E.NF) | 0, x % E.NF]; }); });
      var closed = [[], [], [], [], [], []]; cs.forEach(function (c) { closed[Math.max(c[0][0], c[1][0], c[2][0])].push(c); });
      var cur = [], pick = [], used = [];
      (function rec(s, mask, sc, cost) {
        if (s === 6) {
          if (sc < best) return; if (sc > best) { best = sc; found = []; homes = {}; }
          var out = []; pick.forEach(function (p) { out = out.concat(faces[p[0]][p[1]]); });
          var ok = E.validate(out).ok; found.push({ state: out, ok: ok, cost: cost }); return;
        }
        for (var a = 0; a < 6; a++) {
          if (used[a] || (!s && a)) continue; // la primera cara se deja quieta: girar el puzle entero no cuenta
          used[a] = true;
          for (var r = 0; r < (s ? 4 : 1); r++) {
            cur[s] = enc[a][r]; pick[s] = [a, r]; var m = mask, n = sc;
            closed[s].forEach(function (c) { var id = tab[cur[c[0][0]][c[0][1]] * 36 + cur[c[1][0]][c[1][1]] * 6 + cur[c[2][0]][c[2][1]]]; if (id >= 0 && !(m >> id & 1)) { m |= 1 << id; n++; } });
            var left = 0; for (i = s + 1; i < 6; i++) left += closed[i].length;
            if (n + left >= best && (n + left > best || found.length < 400)) rec(s + 1, m, n, cost + (a === s ? 0 : 2) + Math.min(r, 4 - r));
          }
          used[a] = false;
        }
      })(0, 0, 0, 0);
      found.sort(function (a, b) { return (b.ok - a.ok) || a.cost - b.cost; });
      found.forEach(function (x) { if (x.ok) homes[E.home(x.state).join('')] = 1; });
      return { state: found[0].ok ? E.home(found[0].state) : found[0].state, exact: found[0].ok, many: Object.keys(homes).length > 1 };
    };
    return E;
  }

  var CORNER_ES = ['arriba, delante a la derecha', 'arriba, delante a la izquierda', 'arriba, detrás a la izquierda', 'arriba, detrás a la derecha', 'abajo, delante a la derecha', 'abajo, delante a la izquierda', 'abajo, detrás a la izquierda', 'abajo, detrás a la derecha'];
  var CORNER_COL = CS.CORNERS_F.map(function (c) { return c.map(function (f) { return CS.FACES[(f / 9) | 0]; }); });
  function joinEs(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }

  return { make: make, run: run, corners: corners, CUBE_FRAMES: CUBE_FRAMES, WHOLE: WHOLE, CORNER_ES: CORNER_ES, CORNER_COL: CORNER_COL, centroid: centroid, dot: dot, cross: cross, unit: unit, turn: turn, joinEs: joinEs };
});
