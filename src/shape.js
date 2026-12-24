/* Cubo Tutor — base de los puzles que cambian de forma: un cubo por dentro con otra forma por fuera.
 * Las piezas son poliedros: la forma exterior cortada por las capas del cubo interior. El estado dice qué pieza hay en cada sitio y cómo está girada:
 * una letra propia por pegatina interior (celda), así que las permutaciones son las de CuboPuzzle.
 * Requiere CuboPuzzle. window.CuboShape / module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle.js'));
  else root.CuboShape = factory(root.CuboPuzzle);
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';
  var dot = P.dot, cross = P.cross;
  // parte de un polígono 3D que cumple n·p <= d
  function clip(poly, n, d) {
    var o = [];
    poly.forEach(function (a, i) {
      var b = poly[(i + 1) % poly.length], x = dot(a, n) - d, y = dot(b, n) - d;
      if (x <= 1e-9) o.push(a);
      if ((x < -1e-9 && y > 1e-9) || (x > 1e-9 && y < -1e-9)) { var t = x / (x - y); o.push(a.map(function (v, j) { return v + (b[j] - v) * t; })); }
    });
    return o;
  }
  function area(p) { var s = [0, 0, 0]; for (var i = 1; i + 1 < p.length; i++) { var c = cross(p[i].map(function (v, j) { return v - p[0][j]; }), p[i + 1].map(function (v, j) { return v - p[0][j]; })); s = s.map(function (v, j) { return v + c[j] / 2; }); } return Math.sqrt(dot(s, s)); }
  // poliedro convexo dado por planos { n, d, c }: sus caras, vistas desde fuera en sentido antihorario
  function solid(planes) {
    var out = [];
    planes.forEach(function (pl, i) {
      var u = P.unit(cross(pl.n, Math.abs(pl.n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(pl.n, u);
      var q = [[9, 9], [-9, 9], [-9, -9], [9, -9]].map(function (k) { return pl.n.map(function (x, j) { return x * pl.d + u[j] * k[0] + v[j] * k[1]; }); });
      planes.forEach(function (o, j) { if (j !== i && q.length) q = clip(q, o.n, o.d); });
      if (q.length > 2 && area(q) > 1e-5) out.push({ poly: q, n: pl.n, c: pl.c || null });
    });
    return out;
  }
  function apply(m, v) { return m.map(function (r) { return dot(r, v); }); }

  /* E: puzle hecho con P.make y giros x y z. shape: planos de la forma por fuera, en los ejes del cubo interior.
   * slots: vector de cada pieza (−1, 0, 1 por eje). cut: a qué distancia del centro cortan las capas. */
  function make(E, shape, slots, cut) {
    var CH = E.PTS.map(function (_, k) { return String.fromCharCode(0xC0 + k); }), ID = {}; CH.forEach(function (c, k) { ID[c] = k; });
    var ROTS = E.postures(['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2']).map(function (r) { // cada postura, también como matriz
      var m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(function (v) { r.moves.forEach(function (t) { var w = E.MOVES[t]; v = P.turn(w.axis, w.deg, v); }); return v.map(Math.round); });
      var to = []; r.src.forEach(function (j, k) { to[j] = k; });
      return { moves: r.moves, src: r.src, to: to, m: [0, 1, 2].map(function (i) { return m.map(function (c) { return c[i]; }); }) };
    });
    function vecOf(k) { return E.PTS[k].map(function (v) { return v > cut ? 1 : v < -cut ? -1 : 0; }); }
    var SLOT = {}; slots.forEach(function (s, i) { SLOT[s.join()] = i; });
    var STK = slots.map(function () { return []; }), OWNER = E.PTS.map(function (_, k) { var i = SLOT[vecOf(k).join()]; STK[i].push(k); return i; });
    var PIECES = slots.map(function (s, i) {
      var pl = shape.slice(), pts = 0, mid = [0, 0, 0];
      s.forEach(function (q, a) { var n = [0, 0, 0], o = [0, 0, 0]; n[a] = 1; o[a] = -1; if (q > 0) pl.push({ n: o, d: -cut }); else if (q < 0) pl.push({ n: n, d: -cut }); else pl.push({ n: n, d: cut }, { n: o, d: cut }); });
      var f = solid(pl); f.forEach(function (x) { x.poly.forEach(function (p) { pts++; mid = mid.map(function (v, j) { return v + p[j]; }); }); });
      return { id: i, slot: s, kind: s.filter(Boolean).length, faces: f, mid: mid.map(function (v) { return v / pts; }), colors: f.filter(function (x) { return x.c; }).sort(function (a, b) { return area(b.poly) - area(a.poly); }).map(function (x) { return x.c; }) };
    });
    var solved = {}; ROTS.forEach(function (r) { solved[r.src.map(function (j) { return CH[j]; }).join('')] = 1; });
    E.SHAPE = true; E.ROT24 = ROTS; E.PIECES = PIECES; E.STK = STK; E.OWNER = OWNER; E.SLOTS = slots; E.CUT = cut;
    E.solvedState = function () { return CH.slice(); };
    E.isSolved = function (st) { return !!solved[st.join('')]; };
    E.count = function () { return []; };
    E.known = function (st) { return st.length === CH.length && st.every(function (c) { return ID[c] !== undefined; }); };
    // qué pieza hay en cada sitio y con qué giro (índice de ROT24): lo que necesita el dibujo
    E.layout = function (st) {
      return STK.map(function (ks, slot) {
        var id = OWNER[ID[st[ks[0]]]], home = STK[id];
        for (var r = 0; r < 24; r++) if (home.every(function (h) { return st[ROTS[r].to[h]] === CH[h]; })) return { id: id, rot: r, slot: slot };
        return null;
      });
    };
    // pone la pieza id en el sitio slot con el giro n (0, 1, 2…) y manda a su sitio la que había
    // en orden horario mirando el sitio de frente, para que «Girar la pieza» avance siempre lo mismo
    E.rotsFor = function (id, slot) {
      var rs = range24().filter(function (r) { return STK[id].every(function (h) { return OWNER[ROTS[r].to[h]] === slot; }); }), a = slots[slot], A = ROTS[rs[0]].m;
      function angle(r) { // de A a r, alrededor del eje que sale del sitio
        var M = ROTS[r].m, R = M.map(function (row) { return A.map(function (q) { return row[0] * q[0] + row[1] * q[1] + row[2] * q[2]; }); });
        var sin = (R[2][1] - R[1][2]) * a[0] + (R[0][2] - R[2][0]) * a[1] + (R[1][0] - R[0][1]) * a[2], t = Math.atan2(sin / Math.hypot(a[0], a[1], a[2]), R[0][0] + R[1][1] + R[2][2] - 1);
        return t > 1e-6 ? 2 * Math.PI - t : Math.abs(t);
      }
      return rs.sort(function (x, y) { return angle(x) - angle(y); });
    };
    function range24() { var a = []; for (var i = 0; i < 24; i++) a.push(i); return a; }
    function write(st, id, rot) { STK[id].forEach(function (h) { st[ROTS[rot].to[h]] = CH[h]; }); }
    E.put = function (st, slot, id, rot) {
      var out = st.slice(), lay = E.layout(st), cur = lay[slot], from = lay.filter(function (l) { return l.id === id; })[0];
      if (cur.id !== id) write(out, cur.id, E.rotsFor(cur.id, from.slot)[0]);
      write(out, id, rot === undefined ? E.rotsFor(id, slot)[0] : rot); return out;
    };
    E.spin = function (st, slot) { var l = E.layout(st)[slot], rs = E.rotsFor(l.id, slot); return E.put(st, slot, l.id, rs[(rs.indexOf(l.rot) + 1) % rs.length]); };
    E.pieceAt = function (st, slot) { return OWNER[ID[st[STK[slot][0]]]]; };
    E.homeSticker = function (c) { return ID[c]; };
    E.letterOf = function (k) { return CH[k]; };
    return E;
  }
  function where(s) { // sitio en palabras, a partir de su vector
    var y = s[1] > 0 ? 'arriba' : s[1] < 0 ? 'abajo' : 'en la capa del medio', z = s[2] > 0 ? 'delante' : s[2] < 0 ? 'detrás' : '', x = s[0] > 0 ? 'a la derecha' : s[0] < 0 ? 'a la izquierda' : '';
    return y + (z || x ? ', ' : '') + [z, x].filter(Boolean).join(' ');
  }
  return { make: make, solid: solid, apply: apply, where: where };
});
