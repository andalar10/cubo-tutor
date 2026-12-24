/* Cubo Tutor — Megaminx: modelo y solucionador por capas, con lecciones explicadas.
 * Estrella → esquinas → capa del medio → caras de los lados (dos pasos) → última cara con los cuatro pasos de la última capa del 3x3.
 * Estado: 132 letras, 12 caras × 11 pegatinas: centro, 5 aristas y 5 esquinas. Letras de cara en FACES; los giros llevan los nombres de NAME.
 * En los pasos de los lados cada pieza se coloca con una búsqueda corta en la que lo ya hecho vuelve siempre a su sitio.
 * Requiere CuboPuzzle y CuboSolver. window.CuboMegaminx / module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle.js'), require('./solver.js'));
  else root.CuboMegaminx = factory(root.CuboPuzzle, root.CuboSolver);
})(typeof self !== 'undefined' ? self : this, function (P, CS) {
  'use strict';
  /* ---------------------------------------------------------------- geometría */
  // U arriba; F R G H L alrededor (G y H, detrás); D abajo y a b c d e alrededor de ella, empezando por delante a la derecha
  var FACES = 'UFRGHLDabcde', RING = 'FRGHL', LOW = 'abcde';
  var NAME = { U: 'U', F: 'F', R: 'R', G: 'BR', H: 'BL', L: 'L', D: 'D', a: 'DR', b: 'DBR', c: 'DB', d: 'DBL', e: 'DL' };
  var rad = Math.PI / 180, EL = Math.atan(0.5), N = { U: [0, 1, 0], D: [0, -1, 0] }, i;
  function dir(az, el) { return [Math.sin(az * rad) * Math.cos(el), Math.sin(el), Math.cos(az * rad) * Math.cos(el)]; }
  for (i = 0; i < 5; i++) { N[RING[i]] = dir(72 * i, EL); N[LOW[i]] = dir(36 + 72 * i, -EL); }
  function neg(v) { return v.map(function (x) { return -x; }); }
  // una cara en 2D: pentágono con una punta arriba. Aristas entre los vértices i e i+1; esquinas en el vértice i
  var CR = 0.52, CY = 0.53, T = 0.36, V5 = [0, 1, 2, 3, 4].map(function (k) { var a = (72 * k - 90) * rad; return [0.5 + CR * Math.cos(a), CY + CR * Math.sin(a)]; });
  function on(k, t) { var a = V5[k % 5], b = V5[(k + 1) % 5]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  var inner = V5.map(function (v, k) { var a = on(k, T), b = on(k + 4, 1 - T); return [a[0] + b[0] - v[0], a[1] + b[1] - v[1]]; }); // esquinas del pentágono central
  var cells = [inner];
  for (i = 0; i < 5; i++) cells.push([on(i, T), on(i, 1 - T), inner[(i + 1) % 5], inner[i]]);
  for (i = 0; i < 5; i++) cells.push([V5[i], on(i, T), inner[i], on(i + 4, 1 - T)]);
  // radio de la cara cuando está a distancia 1 del centro
  var R5 = Math.tan((180 - 2 * Math.atan((1 + Math.sqrt(5)) / 2) / rad) / 2 * rad) / Math.cos(36 * rad), k5 = R5 / CR;
  var frames = FACES.split('').map(function (f) {
    var n = N[f], up = f === 'U' ? neg(N.F) : f === 'D' ? neg(N.a) : RING.indexOf(f) >= 0 ? [0, -1, 0] : [0, 1, 0], d = P.dot(up, n);
    up = P.unit(up.map(function (x, j) { return x - n[j] * d; }));
    var u = P.cross(up, n).map(function (x) { return x * k5; }), v = up.map(function (x) { return -x * k5; });
    return { o: n.map(function (x, j) { return x - u[j] * 0.5 - v[j] * CY; }), u: u, v: v };
  });
  // el corte de una capa pasa por donde acaban las pegatinas de la cara vecina
  var MIN = (function () { var g = frames[1], p = on(2, T); p = [on(1, 1 - T), on(3, T)][0]; return P.dot(N.U, g.o.map(function (o, j) { return o + g.u[j] * p[0] + g.v[j] * p[1]; })); })();
  var mv = { y: { axis: N.U, deg: 72, min: -9 }, x2: { axis: dir(18, 0), deg: 180, min: -9 }, w: { axis: N.F, deg: 72, min: -9 } }; // w solo se usa por dentro, para probar posturas
  FACES.split('').forEach(function (f) { mv[NAME[f]] = { axis: N[f], deg: 72, min: MIN }; });
  var E = P.make({ faces: FACES, cells: cells, sides: 5, mid: [0.5, CY], frames: frames, moves: mv }), SRC = E.SRC;
  E.POLY = true; E.MEGA = true;
  E.NAMES = { U: 'blanco', F: 'verde', R: 'rojo', G: 'azul', H: 'amarillo', L: 'morado', D: 'gris', a: 'crema', b: 'rosa', c: 'lima', d: 'naranja', e: 'celeste' };
  E.invertToken = function (t) { return t === 'x2' ? t : t.slice(-1) === "'" ? t.slice(0, -1) : t + "'"; };
  E.invertAlg = function (a) { return E.parseAlg(a).reverse().map(E.invertToken); };
  var TURN = ['', '2', "2'", "'"];
  E.scramble = function (n, rnd) {
    rnd = rnd || Math.random; var alg = [], last = ''; n = n * 2;
    while (alg.length < n) { var m = NAME[FACES[(rnd() * 12) | 0]]; if (m === last) continue; last = m; alg.push(m + TURN[(rnd() * 4) | 0]); }
    return { state: E.applyAlg(E.solvedState(), alg), alg: alg };
  };

  /* ------------------------------------------------------------------- piezas */
  // cada pieza es la lista de sus pegatinas, en sentido horario; se saca de la geometría: pegatinas que siempre viajan juntas
  function faceI(s) { return (s / 11) | 0; }
  function letter(s) { return FACES[faceI(s)]; }
  var EDGES = [], CORNERS = [], AT = [];
  (function () {
    var sig = {}, names = Object.keys(NAME).map(function (f) { return NAME[f]; });
    for (var s = 0; s < 132; s++) { if (s % 11 === 0) continue; var k = (s % 11 < 6 ? 'e' : 'c') + names.map(function (m) { return SRC[m][s] !== s ? 1 : 0; }).join(''); (sig[k] = sig[k] || []).push(s); }
    Object.keys(sig).forEach(function (k) {
      var p = sig[k];
      if (p.length === 3) { var a = N[letter(p[0])], b = N[letter(p[1])], c = N[letter(p[2])]; if (P.dot(P.cross(a, b), c) > 0) p = [p[0], p[2], p[1]]; }
      (p.length === 2 ? EDGES : CORNERS).push(p); p.forEach(function (x) { AT[x] = p; });
    });
  })();
  var PIECES = EDGES.concat(CORNERS), SLOT = {}, HOMEOF = {};
  PIECES.forEach(function (p) { p.forEach(function (_, r) { var q = p.slice(r).concat(p.slice(0, r)); HOMEOF[q.map(letter).join('')] = q; }); SLOT[p.map(letter).sort().join('')] = p; });
  function slot(l) { return SLOT[l.split('').sort().join('')]; }
  // pieza que hay en unas pegatinas: devuelve su hueco de casa en el mismo orden, o undefined si esos colores no pueden ir juntos
  function idAt(st, p) { return HOMEOF[p.map(function (x) { return st[x]; }).join('')]; }
  E.PARTS = { EDGES: EDGES, CORNERS: CORNERS, slot: slot, idAt: idAt };

  var POST = E.postures(['y', 'w']);
  function centers(st) { var o = ''; for (var f = 0; f < 12; f++) o += st[f * 11]; return o; }
  E.home = function (st) { for (var j = 0; j < POST.length; j++) { var s = POST[j].src; if (st[s[0]] === 'U' && st[s[11]] === 'F') return E.applySrc(st, s); } return st.slice(); };
  E.start = E.home;
  function parity(a) { var s = 0; a.forEach(function (x, j) { for (var k = j + 1; k < a.length; k++) if (x > a[k]) s++; }); return s % 2; }
  E.validate = function (st0) {
    var e = E.count(st0); if (e.length) return { ok: false, errors: e };
    var st = E.home(st0); if (centers(st) !== FACES) return { ok: false, errors: [{ code: 'centersM' }] };
    var seen = {}, bad = 0, dup = 0, flip = 0, tw = 0, ep = [], cp = [];
    PIECES.forEach(function (p) {
      var q = idAt(st, p); if (!q) { bad++; return; }
      var h = AT[q[0]], ix = PIECES.indexOf(h); if (seen[ix]) dup++; seen[ix] = 1;
      if (p.length === 2) { ep.push(ix); if (q[0] !== h[0]) flip++; } else { cp.push(ix); tw += h.indexOf(q[0]); }
    });
    if (bad) e.push({ code: 'pieceM' }); else if (dup) e.push({ code: 'duplicate' });
    else { if (flip % 2) e.push({ code: 'flip' }); if (tw % 3) e.push({ code: 'twist' }); if (parity(ep) || parity(cp)) e.push({ code: 'parity' }); }
    return { ok: !e.length, errors: e };
  };
  // giros de caras sueltas que hacen encajar las piezas: se colocan de una en una, cada cara junto a otra ya puesta
  // primero exigiendo que encajen todas (rápido y seguro) y, si algún color está mal leído, buscando la que más encaja
  function fitRotations(st) { return fit(st, true) || fit(st, false); }
  function fit(st, strict) {
    var order = [0, 1, 2, 5, 3, 4, 7, 11, 8, 10, 9, 6], best = null, budget = strict ? 40000 : 150000, rots = order.map(function (f) { return [0, 1, 2, 3, 4].map(function (t) { return E.rotateFaceBlock(st, f, t).slice(f * 11, f * 11 + 11); }); });
    var closed = order.map(function () { return []; }), left = []; PIECES.forEach(function (p) { closed[Math.max.apply(null, p.map(function (x) { return order.indexOf(faceI(x)); }))].push(p); });
    for (var s = 11, n = 0; s >= 0; s--) { left[s] = n; n += closed[s].length; }
    var cur = st.slice();
    (function rec(k, sc, used, cost) {
      if (budget-- < 0) return;
      if (k === 12) { if (!best || sc > best.sc || (sc === best.sc && cost < best.cost)) best = { sc: sc, cost: cost, state: cur.slice() }; return; }
      var f = order[k], opt = [];
      for (var t = 0; t < 5; t++) {
        rots[k][t].forEach(function (c, j) { cur[f * 11 + j] = c; });
        var add = 0, u = null; closed[k].forEach(function (p) { var q = idAt(cur, p); if (!q) return; var h = AT[q[0]][0]; if (used[h] || (u && u[h])) return; (u = u || {})[h] = 1; add++; });
        opt.push({ t: t, add: add, u: u });
      }
      opt.sort(function (a, b) { return b.add - a.add || Math.min(a.t, 5 - a.t) - Math.min(b.t, 5 - b.t); });
      opt.forEach(function (o) {
        if (strict && (best || o.add < closed[k].length)) return;
        if (best && (sc + o.add + left[k] < best.sc || (best.sc === 50 && sc + o.add + left[k] < 50))) return;
        rots[k][o.t].forEach(function (c, j) { cur[f * 11 + j] = c; }); rec(k + 1, sc + o.add, Object.assign({}, used, o.u), cost + Math.min(o.t, 5 - o.t));
      });
    })(0, 0, {}, 0);
    return best;
  }
  E.autoFixRotations = function (st) { var b = fitRotations(st); return b && E.validate(b.state).ok ? [b] : []; };
  // 12 caras ya en su sitio (por el color del centro), con cualquier giro → puzle
  E.arrange = function (st) {
    var out = new Array(132); for (var f = 0; f < 12; f++) { var to = FACES.indexOf(st[f * 11]); for (var j = 0; j < 11; j++) out[to * 11 + j] = st[f * 11 + j]; }
    var b = fitRotations(out); return { state: b.state, exact: E.validate(b.state).ok, many: false };
  };

  /* ------------------------------------------------- buscador de maniobras */
  // Una maniobra es un giro suelto de una cara libre, o «abre, gira, cierra» (A B A'). Solo se usan las que dejan en su sitio lo ya hecho.
  var FAR = { U: 0, F: 0, R: 0, DR: 0.2, L: 0.2, DL: 0.4, BR: 0.6, BL: 0.8, D: 1, DBR: 1.4, DBL: 1.6, DB: 2 };
  var MACROS = null, ALLF = FACES.split('').map(function (f) { return NAME[f]; });
  function destOf(src) { var d = []; src.forEach(function (j, k) { d[j] = k; }); return d; }
  function macros() {
    if (MACROS) return MACROS; MACROS = [];
    ALLF.forEach(function (a) {
      TURN.forEach(function (t) { MACROS.push({ alg: [a + t], cost: 1 + FAR[a] + (t.length && t !== "'" ? 0.2 : 0), src: SRC[a + t] }); });
      ALLF.forEach(function (b) {
        var fa = a === b ? null : ALLF.indexOf(b); if (fa === null || P.dot(N[FACES[ALLF.indexOf(a)]], N[FACES[fa]]) < 0) return; // solo caras que se tocan
        TURN.forEach(function (t) { TURN.forEach(function (u) {
          var alg = [a + t, b + u, E.invertToken(a + t)]; MACROS.push({ alg: alg, cost: 3.6 + 2 * FAR[a] + FAR[b] + (t.length > 1 || t === '2' ? 0.8 : 0) + (u.length > 1 || u === '2' ? 0.2 : 0), src: E.compose(alg) });
        }); });
      });
    });
    // las del 3x3, en cualquier rincón: el ciclo de las esquinas (X' Z' X Z) y el de las aristas del medio (Z' X' Z X Z Y Z' Y' y su espejo)
    ALLF.forEach(function (x, i) { ALLF.forEach(function (z, j) {
      if (i === j || P.dot(N[FACES[i]], N[FACES[j]]) < 0) return;
      [["'", ''], ['', "'"]].forEach(function (s) { [["'", ''], ['', "'"]].forEach(function (r) {
        var alg = [x + s[0], z + r[0], x + s[1], z + r[1]]; MACROS.push({ alg: alg, cost: 5.5 + 2 * FAR[x] + 2 * FAR[z], src: E.compose(alg), kind: 'cycle' });
      }); });
      ALLF.forEach(function (y, k) {
        if (k === i || k === j || P.dot(N[FACES[k]], N[FACES[j]]) < 0 || P.dot(N[FACES[k]], N[FACES[i]]) < 0) return;
        var cw = P.dot(P.cross(N[FACES[i]], N[FACES[k]]), N[FACES[j]]) > 0, p = cw ? "'" : '', q = cw ? '' : "'";
        var alg = [z + p, x + p, z + q, x + q, z + q, y + q, z + p, y + p]; MACROS.push({ alg: alg, cost: 10 + 2 * (FAR[x] + FAR[y] + FAR[z]), src: E.compose(alg), kind: 'edge' });
      });
    }); });
    MACROS.forEach(function (m) { m.to = destOf(m.src); });
    return MACROS;
  }
  // Lleva las pegatinas from (una, o dos si viajan en pareja) a alguno de los destinos goals sin descolocar las pegatinas lock. Dijkstra con cubetas de décimas.
  function search(from, goals, lock) {
    var ms = macros().filter(function (m) { for (var k = 0; k < lock.length; k++) if (m.src[lock[k]] !== lock[k]) return false; return true; });
    var two = from.length > 1, enc = function (a) { return two ? a[0] * 132 + a[1] : a[0]; }, G = {}, dist = {}, prev = {}, done = {}, B = [[enc(from)]], b, i, j;
    goals.forEach(function (g) { G[enc(g)] = 1; }); dist[enc(from)] = 0;
    for (b = 0; b < B.length; b++) for (i = 0; B[b] && i < B[b].length; i++) {
      var c = B[b][i]; if (done[c]) continue; done[c] = 1;
      if (G[c]) { var out = []; while (prev[c]) { out.unshift(prev[c].m); c = prev[c].p; } return { ms: out, cost: b / 10 }; }
      var x = two ? (c / 132) | 0 : c, y = c % 132;
      for (j = 0; j < ms.length; j++) {
        var m = ms[j], t = two ? m.to[x] * 132 + m.to[y] : m.to[x], d = b + Math.round(m.cost * 10);
        if (t !== c && !done[t] && (dist[t] === undefined || d < dist[t])) { dist[t] = d; prev[t] = { p: c, m: m }; (B[d] = B[d] || []).push(t); }
      }
    }
    return null;
  }

  /* ---------------------------------------------------------------- lecciones */
  var ALG = { cornerIn: "R' DR' R DR", midRight: "DR' R' DR R DR F DR' F'", midLeft: "DR F DR' F' DR' R' DR R", cross: "F R U R' U' F'", edges: "R' U' R U' R' U2 R", corners: "U2 R U2' L' U2 R' U2' L", twist: "R' DR' R DR" };
  var ES = { U: 'la cara de arriba', F: 'la cara de delante', R: 'la cara de la derecha', L: 'la cara de la izquierda', BR: 'la cara de detrás a la derecha', BL: 'la cara de detrás a la izquierda',
    DR: 'la cara de abajo a la derecha', DL: 'la cara de abajo a la izquierda', D: 'la cara de abajo del todo', DBR: 'la cara de abajo, detrás a la derecha', DBL: 'la cara de abajo, detrás a la izquierda', DB: 'la cara de abajo, detrás' };
  var Y = [[], ['y'], ['y2'], ["y2'"], ["y'"]], U = [[], ['U'], ['U2'], ["U2'"], ["U'"]];
  function flat(a) { return [].concat.apply([], a); }
  function cyc5(i) { return ((i % 5) + 5) % 5; }
  // pegatinas del hueco cuyas caras son esas letras, en ese orden
  function at(l) { return l.split('').map(function (c) { return slot(l).filter(function (s) { return letter(s) === c; })[0]; }); }
  function want(st, l) { return at(l).map(function (s) { return st[faceI(s) * 11]; }); } // colores que van en ese hueco
  function find(st, cols) {
    for (var j = 0; j < PIECES.length; j++) { var p = PIECES[j]; if (p.length !== cols.length) continue; var o = cols.map(function (c) { return p.filter(function (s) { return st[s] === c; })[0]; }); if (o.indexOf(undefined) < 0) return o; }
  }
  function good(st, l) { return at(l).every(function (s) { return st[s] === st[faceI(s) * 11]; }); }
  function turnAz(l, k) { return l.split('').map(function (f) { var a = RING.indexOf(f), b = LOW.indexOf(f); return a >= 0 ? RING[cyc5(a + k)] : b >= 0 ? LOW[cyc5(b + k)] : f; }).join(''); }
  function allAround(l) { return [0, 1, 2, 3, 4].map(function (k) { return turnAz(l, k); }); }
  function names(S, cols) { return cols.map(function (c) { return S.nm(c); }).join('-'); }
  function whereEs(p) { // dónde está una pieza, por las caras que toca
    var fs = p.map(letter), up = fs.indexOf('U') >= 0, dn = fs.indexOf('D') >= 0, z = 0, x = 0; fs.forEach(function (f) { z += N[f][2]; x += N[f][0]; });
    var lo = fs.filter(function (f) { return LOW.indexOf(f) >= 0; }).length, h = up ? 'arriba' : dn ? 'abajo del todo' : lo > 1 ? 'por debajo de la mitad' : lo ? 'a media altura' : 'justo debajo de la cara de arriba';
    return h + ', ' + (z > 0.35 ? 'delante' : z < -0.35 ? 'detrás' : 'en un lado') + (x > 0.35 ? ' a la derecha' : x < -0.35 ? ' a la izquierda' : '');
  }
  // maniobras → bloques con su porqué. Los giros sueltos seguidos van en un solo bloque
  function blocks(ms, what) {
    var out = [];
    ms.forEach(function (m) {
      var last = out[out.length - 1], a = m.alg;
      if (a.length === 1) {
        if (last && last.one) { last.alg = last.alg.concat(a); last.label = 'Acerca ' + what + ' (' + last.alg.join(' ') + ')'; return; }
        out.push({ one: true, alg: a.slice(), label: 'Acerca ' + what + ' (' + a[0] + ')', why: 'Aquí giras caras que todavía no tienen nada hecho, así que no puedes estropear nada.' }); return;
      }
      if (a.length === 3) out.push({ alg: a, label: 'Abre, gira y cierra (' + a.join(' ') + ')', why: a[0] + ' abre: mueve algo que ya tenías hecho, y es normal. ' + a[1] + ' lleva ' + what + ' por el hueco. ' + a[2] + ' es el primer giro al revés: cierra y deja lo hecho como estaba.' });
      else if (a.length === 4) out.push({ alg: a, label: 'Ciclo de cuatro giros (' + a.join(' ') + ')', why: 'Es el ciclo de las esquinas del paso 2, hecho en otras dos caras: dos giros y los mismos dos al revés. Gira y mueve solo unas pocas piezas.' });
      else { out.push({ alg: a.slice(0, 4), label: 'Algoritmo de las aristas, primera mitad (' + a.slice(0, 4).join(' ') + ')', why: 'Es el mismo del paso 3, hecho en este rincón. La primera mitad abre el hueco.' }); out.push({ alg: a.slice(4), label: 'Algoritmo de las aristas, segunda mitad (' + a.slice(4).join(' ') + ')', why: 'La segunda mitad mete la arista y cierra. No pares entre las dos mitades.' }); }
    });
    return out.map(function (b) { return { label: b.label, alg: b.alg, why: b.why }; });
  }
  // de los cinco huecos iguales que hay alrededor, el que menos giros necesita, ya puesto delante a la derecha
  function pick(S, l, pair, lockOf) {
    var best = null;
    Y.forEach(function (y) {
      var st = E.applyAlg(S.state, y); if (good(st, l) && (!pair || good(st, pair))) return;
      var p = find(st, want(st, l)), q = pair && find(st, want(st, pair)), from = [p[0]], to = [at(l)[0]]; if (pair) { from.push(q[0]); to.push(at(pair)[0]); }
      var r = search(from, [to], lockOf(st)); if (!r) return;
      var c = r.cost + (y.length ? 0.7 : 0); if (!best || c < best.c) best = { c: c, y: y, st: st, ms: r.ms, p: p, q: q };
    });
    return best;
  }
  function lockGood(st, ls) { return flat(ls.filter(function (l) { return good(st, l); }).map(at)); }
  function back(y) { return E.invertAlg(y); }
  var YWHY = 'Solo cambia la cara que miras. La cara de arriba sigue arriba.';

  var STAR = allAround('UF'), TOPC = allAround('UFR'), MIDE = allAround('FR'); // con el blanco arriba
  function stage1(S) {
    var W = S.nm('U'), ok = STAR.filter(function (l) { return good(S.state, l); }), g;
    if (ok.length) S.add(1, 'Aristas que ya están bien', 'Ya tienes en su sitio ' + (ok.length > 1 ? 'las aristas ' : 'la arista ') + P.joinEs(ok.map(function (l) { return names(S, want(S.state, l)); })) + '. Las respetaremos.', [], flat(ok.map(at)));
    for (g = 0; g < 6; g++) {
      var b = pick(S, 'UF', null, function (st) { return lockGood(st, STAR); }); if (!b) break;
      var nm = names(S, want(b.st, 'UF')), p0 = E.track(b.p, back(b.y));
      S.add(1, 'Estrella: arista ' + nm, 'La arista ' + nm + ' está ' + whereEs(b.p) + '. Su sitio es arriba, delante, pegada al centro ' + S.nm(b.st[11]) + ' y con el ' + W + ' mirando arriba.',
        [{ label: 'Gira el Megaminx: el centro ' + S.nm(b.st[11]) + ', delante', alg: b.y, why: YWHY }].concat(blocks(b.ms, 'la arista')), p0);
    }
    if (!STAR.every(function (l) { return good(S.state, l); })) throw new Error('estrella');
  }
  function stage2(S) {
    var W = S.nm('U'), learn = S.isLearn('m2');
    for (var g = 0; g < 8; g++) {
      var best = null;
      Y.forEach(function (y) {
        var st = E.applyAlg(S.state, y); if (good(st, 'UFR')) return;
        var p = find(st, want(st, 'UFR')), r = search([p[0]], at('aFR').map(function (x) { return [x]; }), lockGood(st, STAR.concat(TOPC)));
        var sim = E.applyAlg(st, flat(r.ms.map(function (m) { return m.alg; }))), n = 0; while (!good(sim, 'UFR')) { sim = E.applyAlg(sim, ALG.cornerIn); if (++n > 6) throw new Error('esquina'); }
        var c = r.cost + n * 3 + y.length; if (!best || c < best.c) best = { c: c, y: y, st: st, p: p, ms: r.ms, n: n };
      });
      if (!best) break;
      var n = best.n, nm = names(S, want(best.st, 'UFR')), gs = [{ label: 'Gira el Megaminx: el hueco, arriba delante a la derecha', alg: best.y, why: YWHY }].concat(blocks(best.ms, 'la esquina'));
      if (learn) for (var k = 0; k < n; k++) gs.push({ label: 'Ciclo ' + (k + 1) + ' de ' + n + ': ' + ALG.cornerIn, alg: ALG.cornerIn, why: k ? (k === n - 1 ? 'Al acabar, la esquina está en su hueco con el ' + W + ' arriba.' : 'Todavía no está bien: haz otro ciclo sin cambiar nada.') : 'La esquina está justo debajo de su hueco. Es tu ciclo R\' D\' R D del 3x3: aquí la cara de abajo se llama DR, la que toca a la vez a F y a R.' + (n > 1 ? ' La esquina sube, baja y va girando.' : ' Con una vez basta.') });
      else gs.push({ label: 'Repite ' + ALG.cornerIn + ' ' + n + (n === 1 ? ' vez' : ' veces'), alg: flat(Array.apply(null, Array(n)).map(function () { return E.parseAlg(ALG.cornerIn); })), why: 'No te pares a mitad: repite hasta que el ' + W + ' mire arriba.' });
      S.add(2, 'Esquina ' + nm, 'La esquina ' + nm + ' está ' + whereEs(best.p) + '. Se lleva justo debajo de su hueco, y se sube repitiendo el ciclo ' + ALG.cornerIn + (n > 1 ? ' (aquí ' + n + ' veces)' : '') + '.', gs, E.track(best.p, back(best.y)));
    }
    if (!TOPC.every(function (l) { return good(S.state, l); })) throw new Error('esquinas blancas');
  }
  function stage3(S) {
    var learn = S.isLearn('m3');
    for (var g = 0; g < 8; g++) {
      var best = null;
      Y.forEach(function (y) {
        var st = E.applyAlg(S.state, y); if (good(st, 'FR')) return;
        var p = find(st, want(st, 'FR')), lock = lockGood(st, STAR.concat(TOPC, MIDE)), r = search(p, [at('aR'), at('Fa')], lock), out = null; // p: [verde, rojo]
        // está metida en su hueco del revés: primero se saca
        if (!r || r.ms.some(function (m) { return m.kind === 'edge'; })) { var s2 = E.applyAlg(st, ALG.midRight), p2 = find(s2, want(st, 'FR')), r2 = search(p2, [at('aR'), at('Fa')], lock); if (r2 && (!r || r2.cost + 10 < r.cost)) { r = r2; out = true; } }
        if (!r) return;
        var sim = E.applyAlg(E.applyAlg(st, out ? ALG.midRight : []), flat(r.ms.map(function (m) { return m.alg; }))), right = good(E.applyAlg(sim, ALG.midRight), 'FR'), alg = right ? ALG.midRight : ALG.midLeft;
        if (!good(E.applyAlg(sim, alg), 'FR')) return;
        var c = r.cost + (out ? 10 : 0) + y.length; if (!best || c < best.c) best = { c: c, y: y, st: st, p: p, ms: r.ms, out: out, alg: E.parseAlg(alg), right: right };
      });
      if (!best) break;
      var nm = names(S, want(best.st, 'FR')), gs = [{ label: 'Gira el Megaminx: el hueco, delante a la derecha', alg: best.y, why: YWHY }];
      if (best.out) gs.push({ label: 'Sácala de la capa del medio', alg: ALG.midRight, why: 'Está en su hueco, pero del revés. El mismo algoritmo la saca porque mete otra pieza en su lugar.' });
      gs = gs.concat(blocks(best.ms, 'la arista'));
      var F = S.nm(best.st[11]), R = S.nm(best.st[22]);
      if (learn) gs.push({ label: 'Abre el hueco (' + best.alg.slice(0, 4).join(' ') + ')', alg: best.alg.slice(0, 4), why: 'La arista está en la cara DR y su color de fuera ya coincide con el centro ' + (best.right ? F : R) + '. La primera mitad aparta lo que hay en el hueco.' }, { label: 'Mete la arista (' + best.alg.slice(4).join(' ') + ')', alg: best.alg.slice(4), why: 'La segunda mitad la mete entre el ' + F + ' y el ' + R + ' y vuelve a cerrar la capa del ' + S.nm('U') + '.' });
      else gs.push({ label: 'Métela en su hueco', alg: best.alg, why: 'Es el algoritmo del paso 3 del 3x3, con DR en lugar de D.' });
      S.add(3, 'Arista ' + nm, 'La arista ' + nm + ' está ' + whereEs(best.p) + '. Va entre los centros ' + F + ' y ' + R + '. Se prepara en la cara DR, junto al centro de su color, y se mete con el algoritmo de la capa del medio.', gs, E.track(best.p, back(best.y)));
    }
    if (!MIDE.every(function (l) { return good(S.state, l); })) throw new Error('capa del medio');
    S.add(3, 'Voltea el Megaminx', 'La parte del ' + S.nm('U') + ' está hecha. Voltea el Megaminx: el ' + S.nm('U') + ' queda abajo y el ' + S.nm('D') + ' arriba. Desde aquí se sube cara a cara.', [{ label: 'Voltea el Megaminx entero', alg: 'x2', why: 'A partir de ahora el ' + S.nm('D') + ' siempre arriba.' }]);
  }
  // con el blanco abajo
  var BASE = allAround('Da').concat(allAround('Dab'), allAround('ab')), VA = allAround('Fa'), VE = allAround('Fe'), VC = allAround('Fae'), UC = allAround('FRa'), UE = allAround('FR');
  function pairText(S, b, a, c) { return 'Son la esquina ' + names(S, want(b.st, a)) + ' (' + whereEs(b.p) + ') y la arista ' + names(S, want(b.st, c)) + ' (' + whereEs(b.q) + '). '; }
  function stage4(S) {
    for (var g = 0; g < 12; g++) {
      var lock = function (st) { // caras con la V completa y, de la que está a medias, su primera arista
        return flat(BASE.map(at)).concat(flat(VC.map(function (v, k) { return good(st, v) && good(st, VA[k]) && good(st, VE[k]) ? at(v).concat(at(VA[k]), at(VE[k])) : k === 0 && good(st, VA[0]) ? at(VA[0]) : []; })));
      };
      // primero se acaba la V empezada (la de delante); si no hay, se empieza la más barata
      var full = good(S.state, 'Fae') && good(S.state, 'Fe') && good(S.state, 'Fa'), b;
      if (!full && good(S.state, 'Fa')) {
        var st = S.state, p = find(st, want(st, 'Fae')), q = find(st, want(st, 'Fe')), r = search([p[0], q[0]], [[at('Fae')[0], at('Fe')[0]]], lock(st)); if (!r) throw new Error('V');
        b = { st: st, p: p, q: q, ms: r.ms };
        S.add(4, 'V del centro ' + S.nm(st[11]) + ': esquina y otra arista', pairText(S, b, 'Fae', 'Fe') + 'Se llevan juntas a la punta de abajo de la cara de delante, al lado de la arista que ya has puesto.', blocks(b.ms, 'la pareja'), p.concat(q)); continue;
      }
      var best = null;
      Y.forEach(function (y) {
        var s = E.applyAlg(S.state, y); if (good(s, 'Fae') && good(s, 'Fe') && good(s, 'Fa')) return;
        var pp = find(s, want(s, 'Fa')), rr = search([pp[0]], [[at('Fa')[0]]], lock(s)); if (!rr) return;
        var c = rr.cost + (y.length ? 0.7 : 0); if (!best || c < best.c) best = { c: c, y: y, st: s, p: pp, ms: rr.ms };
      });
      if (!best) break;
      var nm = names(S, want(best.st, 'Fa')), C = S.nm(best.st[11]);
      S.add(4, 'V del centro ' + C + ': primera arista', (best.ms.length ? 'La arista ' + nm + ' está ' + whereEs(best.p) + '. ' : 'La arista ' + nm + ' ya está en su sitio. ') + 'Va en la cara de delante, en el lado de abajo a la derecha: entre el centro ' + C + ' y el centro ' + S.nm(best.st[77]) + '.',
        [{ label: 'Gira el Megaminx: el centro ' + C + ', delante', alg: best.y, why: YWHY }].concat(blocks(best.ms, 'la arista')), E.track(best.p, back(best.y)));
    }
  }
  function stage5(S) {
    var lock = function (st) { return flat(BASE.concat(VA, VE, VC).map(at)).concat(flat(UC.map(function (c, k) { return good(st, c) && good(st, UE[k]) ? at(c).concat(at(UE[k])) : []; }))); };
    for (var g = 0; g < 8; g++) {
      var b = pick(S, 'FRa', 'FR', lock); if (!b) break;
      var F = S.nm(b.st[11]), R = S.nm(b.st[22]);
      S.add(5, 'Pareja ' + F + '-' + R, pairText(S, b, 'FRa', 'FR') + 'Van una encima de otra entre los centros ' + F + ' y ' + R + '. Mientras las llevas solo se abre un hueco cada vez.', [{ label: 'Gira el Megaminx: el hueco, delante a la derecha', alg: b.y, why: YWHY }].concat(blocks(b.ms, 'la pareja')), E.track(b.p.concat(b.q), back(b.y)));
    }
    if (!BASE.concat(VA, VE, VC, UC, UE).every(function (l) { return good(S.state, l); })) throw new Error('lados');
  }

  /* ------------------------------------------------------------- última cara */
  var UED = allAround('UF'), UCO = allAround('UFR'), TOPS = UED.map(function (l) { return at(l)[0]; }), POSN = ['delante', 'a la derecha', 'detrás a la derecha', 'detrás a la izquierda', 'a la izquierda'];
  function las(a) { return P.joinEs(a.map(function (x) { return x.replace(/^a la/, 'la'); })); }
  // cómo se coloca cada dibujo antes del algoritmo de la cruz: siempre igual, para que crezca (aristas buenas: delante, dcha., detrás dcha., detrás izda., izda.)
  var PICS = [['00010', 'Una: detrás a la izquierda'], ['00111', 'Tres seguidas: las dos de detrás y la izquierda'], ['01011', 'Dos y una suelta: la suelta, a la derecha']];
  function upMask(st) { return TOPS.map(function (s) { return st[s] === st[0] ? 1 : 0; }).join(''); }
  // búsqueda en anchura: giro previo + algoritmo, hasta que done
  function reps(st, pres, alg, done, max, allow) {
    var fr = [{ st: st, seq: [] }], a = E.compose(alg);
    for (var d = 1; d <= max; d++) {
      var nx = []; for (var j = 0; j < fr.length; j++) for (var k = 0; k < pres.length; k++) { if (allow && !allow(E.applyAlg(fr[j].st, pres[k]))) continue; var t = E.applySrc(E.applyAlg(fr[j].st, pres[k]), a), s = fr[j].seq.concat([pres[k]]); if (done(t)) return s; nx.push({ st: t, seq: s }); }
      fr = nx;
    }
    throw new Error('última cara: sin solución');
  }
  function stage6(S) {
    var Yc = S.nm('D'), full = function (t) { return upMask(t) === '11111'; }; if (full(S.state)) return;
    reps(S.state, U, ALG.cross, full, 3, function (t) { return PICS.some(function (p) { return p[0] === upMask(t); }); }).forEach(function (u) {
      var st = S.state, n = upMask(st).split('1').length - 1, t = E.applyAlg(st, u), m = upMask(t), w = POSN.filter(function (_, k) { return m[k] === '1'; }), end = upMask(E.applyAlg(t, ALG.cross)).split('1').length - 1, a = E.parseAlg(ALG.cross);
      var gs = [{ label: 'Gira la cara de arriba para colocar el dibujo', alg: u, why: 'Con el dibujo así, cada vez salen más aristas de color ' + Yc + '.' }];
      if (S.isLearn('m6')) gs.push({ label: 'Abre con la cara de delante (F)', alg: a.slice(0, 1), why: 'Igual que en el 3x3: F mete las aristas de arriba en la zona donde trabaja el movimiento del medio.' }, { label: "Movimiento del medio (R U R' U')", alg: a.slice(1, 5), why: 'Da la vuelta a dos aristas de arriba.' }, { label: "Cierra (F')", alg: a.slice(5), why: 'Mira arriba: ahora tiene que haber ' + end + ' aristas con el ' + Yc + ' arriba' + (end === 5 ? ', la estrella completa.' : '. Vuelve a colocar el dibujo y repite.') });
      else gs.push({ label: 'Algoritmo de la cruz', alg: ALG.cross, why: 'Da la vuelta a dos aristas de arriba cada vez.' });
      S.add(6, 'Estrella de arriba', 'Arriba hay ' + n + (n === 1 ? ' arista' : ' aristas') + ' con el ' + Yc + ' mirando arriba. ' + (u.length ? 'Gira la cara de arriba' : 'Déjala como está') + ': ' + (w.length === 1 ? 'la buena tiene que quedar ' : 'las buenas tienen que quedar ') + P.joinEs(w) + '. Después, el algoritmo de la cruz del 3x3.', gs, TOPS);
    });
  }
  function edgeFit(st) { return UED.filter(function (l) { return good(st, l); }).length; }
  function stage7(S) {
    var fix = function (t) { return U.filter(function (u) { return edgeFit(E.applyAlg(t, u)) === 5; })[0]; }, u0 = fix(S.state), hl = flat(UED.map(at));
    if (!u0) reps(S.state, U, ALG.edges, fix, 3).forEach(function (u, idx) {
      var st = E.applyAlg(S.state, u), ok = UED.map(function (l, k) { return good(st, l) ? POSN[k] : null; }).filter(Boolean), a = E.parseAlg(ALG.edges), gs = [{ label: 'Gira la cara de arriba', alg: u, why: ok.length ? 'Las aristas que coinciden con su centro tienen que quedar ' + P.joinEs(ok) + '.' : 'Desde aquí el algoritmo deja las aristas más cerca de su orden.' }];
      if (S.isLearn('m7')) gs.push({ label: 'Primera parte (' + a.slice(0, 4).join(' ') + ')', alg: a.slice(0, 4), why: 'Es tu algoritmo de las aristas del 3x3. Cambia de sitio tres aristas (delante, derecha e izquierda) y no toca las dos de detrás.' }, { label: 'Segunda parte (' + a.slice(4).join(' ') + ')', alg: a.slice(4), why: 'Ojo: U2 son dos quintos de vuelta, no media vuelta. Al acabar, las caras de los lados vuelven a estar hechas.' });
      else gs.push({ label: 'Algoritmo de las aristas', alg: ALG.edges, why: 'Rota tres aristas de arriba: las de delante, la derecha y la izquierda.' });
      S.add(7, 'Aristas de arriba en su sitio', (idx ? 'Todavía no coinciden las cinco. ' : 'Mira el color de fuera de cada arista de arriba: tiene que ser el del centro que tiene debajo. ') + (ok.length ? 'Gira la cara de arriba hasta que coincidan las de ' + las(ok) + ' y haz el algoritmo.' : 'Coloca la cara de arriba como en el 3D y haz el algoritmo.'), gs, hl);
    });
    u0 = fix(S.state); if (u0.length) S.add(7, 'Alinea la cara de arriba', 'Las cinco aristas ya van en orden: gira la cara de arriba hasta que cada una coincida con su centro.', [{ label: 'Gira la cara de arriba', alg: u0 }], hl);
  }
  function placed(st, l) { return want(st, l).slice().sort().join() === at(l).map(function (s) { return st[s]; }).sort().join(); }
  function stage8(S) {
    var all = function (t) { return UCO.every(function (l) { return placed(t, l); }); }; if (all(S.state)) return;
    var CP = ['delante a la derecha', 'detrás a la derecha', 'detrás del todo', 'detrás a la izquierda', 'delante a la izquierda'];
    reps(S.state, Y, ALG.corners, all, 4).forEach(function (y, idx) {
      var st = E.applyAlg(S.state, y), ok = UCO.map(function (l, k) { return placed(st, l) ? CP[k] : null; }).filter(Boolean), a = E.parseAlg(ALG.corners), hl = flat(UCO.filter(function (l) { return !placed(S.state, l); }).map(at));
      var gs = [{ label: 'Gira el Megaminx entero para colocarlo', alg: y, why: 'Las dos esquinas que el algoritmo no toca son la de delante a la derecha y la de detrás a la derecha.' }];
      if (S.isLearn('m8')) gs.push({ label: 'Primera mitad (' + a.slice(0, 4).join(' ') + ')', alg: a.slice(0, 4), why: 'Es tu algoritmo de las esquinas del 3x3, con U2 donde allí hay U. Va alternando: arriba, derecha, arriba, izquierda.' }, { label: 'Segunda mitad (' + a.slice(4).join(' ') + ')', alg: a.slice(4), why: 'Lo mismo con los giros de R y de L al revés. Tres esquinas cambian de sitio y todo lo demás vuelve.' });
      else gs.push({ label: 'Algoritmo de las esquinas', alg: ALG.corners, why: 'Rota las tres esquinas de la izquierda y de detrás.' });
      S.add(8, 'Esquinas de arriba en su sitio', (idx ? 'Aún no están las cinco. ' : 'Una esquina está en su sitio si sus tres colores son los de las tres caras que toca, aunque esté girada. ') + (ok.length ? 'Con el Megaminx así, ' + (ok.length > 1 ? 'están bien las esquinas de ' : 'está bien la esquina de ') + P.joinEs(ok) + '. ' : 'Ahora mismo no hay ninguna. ') + 'El algoritmo rota tres y no toca las dos de la derecha.', gs, hl);
    });
  }
  function stage9(S) {
    if (E.isSolved(S.state)) return;
    var Yc = S.nm('D'), k, up = at('UFR')[0], hl = at('UFR');
    for (k = 0; k < 5; k++) {
      var n = 0, sim = S.state, gs = []; while (sim[up] !== 'D') { sim = E.applyAlg(sim, ALG.twist); if (++n > 5) throw new Error('giro'); }
      if (S.isLearn('m9')) for (var j = 0; j < n; j++) gs.push({ label: 'Ciclo ' + (j + 1) + ' de ' + n + ': ' + ALG.twist, alg: ALG.twist, why: j === n - 1 ? 'Su ' + Yc + ' ya mira arriba. Esta esquina está lista.' : (j ? '' : 'La esquina gira sobre sí misma. Las caras de abajo se desordenan un momento: es normal. ') + 'Su ' + Yc + ' todavía no mira arriba: haz otro ciclo.' });
      else if (n) gs.push({ label: 'Repite ' + ALG.twist + ' ' + n + ' veces', alg: flat(Array.apply(null, Array(n)).map(function () { return E.parseAlg(ALG.twist); })), why: 'No cambies de esquina hasta que su ' + Yc + ' mire arriba.' });
      gs.push({ label: 'Gira solo la cara de arriba: viene la siguiente esquina', alg: 'U', why: k === 4 ? 'Con este quinto giro todo vuelve a su sitio.' : '' });
      S.add(9, 'Esquina ' + (k + 1) + ' de 5' + (n ? '' : ' (ya orientada)'), k ? (n ? 'Sigue con la siguiente esquina. No gires el Megaminx entero.' : 'Esta ya está orientada: pasa a la siguiente girando la cara de arriba.') : 'Último paso, igual que en el 3x3. La esquina que se arregla es siempre la de arriba, delante a la derecha: repite ' + ALG.twist + ' hasta que su ' + Yc + ' mire arriba. Después gira solo la cara de arriba. IMPORTANTE: no gires el Megaminx entero hasta el final.', gs, hl);
    }
  }
  E.solve = function (state, opts) { return P.run(E, state, opts, [stage1, stage2, stage3, stage4, stage5, stage6, stage7, stage8, stage9]); };

  /* --------------------------------------------------------------- el curso */
  E.ALG = ALG; E.LAST = 9; E.LEVEL = { 2: 'm2', 3: 'm3', 6: 'm6', 7: 'm7', 8: 'm8', 9: 'm9' };
  E.LABELS = (function () { var o = {}; FACES.split('').forEach(function (f, k) { o[k * 11] = NAME[f]; }); return o; })();
  E.VIEW = { rx: -28, ry: -18, scale: 0.64, dy: 0 };
  E.FACE_ES = {}; FACES.split('').forEach(function (f) { E.FACE_ES[f] = ES[NAME[f]].replace('la cara de ', '').replace(/^la /, ''); });
  E.ORDER = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 6];
  function parse(t) { var m = /^([A-Zxy]+)(2?)('?)$/.exec(t); return { b: m[1], two: !!m[2], inv: !!m[3] }; }
  E.moveHow = function (t) {
    var m = parse(t), am = m.two ? 'dos quintos de vuelta' : 'un quinto de vuelta';
    if (m.b === 'x') return 'Voltea el Megaminx entero: lo de arriba pasa abajo. No cambia la mezcla.';
    if (m.b === 'y') return 'Gira el Megaminx entero, sin inclinarlo, ' + am + ' hacia la ' + (m.inv ? 'derecha' : 'izquierda') + ': ' + (m.two ? 'pasa delante la segunda cara de ese lado.' : 'la cara de al lado pasa a estar delante.') + ' No cambia la mezcla.';
    return 'Gira ' + ES[m.b] + ' ' + am + (m.inv ? ' al revés que' : ' como') + ' las agujas del reloj' + (m.b === 'U' ? ' (hacia la ' + (m.inv ? 'derecha' : 'izquierda') + ')' : ', mirándola de frente') + '.';
  };
  E.moveShort = function (t) {
    var m = parse(t);
    if (m.b === 'x') return 'voltea todo el Megaminx'; if (m.b === 'y') return 'todo el Megaminx hacia la ' + (m.inv ? 'derecha' : 'izquierda') + (m.two ? ', dos caras' : '');
    return ES[m.b].replace('la cara de ', 'cara de ') + (m.two ? ', dos quintos' : '') + (m.inv ? ', antihorario' : ', horario');
  };
  E.NOTATION = ['U', "U'", 'U2', "U2'", 'F', 'R', 'L', 'BR', 'BL', 'DR', 'DL', 'DBR', 'DBL', 'DB', 'D', 'y', 'x2'];
  E.noteText = 'Cada letra es una cara: U arriba, F delante, R derecha, L izquierda, BR y BL detrás. Las que empiezan por D son las de abajo: DR toca a la vez a F y a R, y DL a F y a L. Sin nada es un quinto de vuelta como las agujas del reloj, mirando la cara de frente. Con apóstrofo (R\'), al revés. Con 2 (U2), dos quintos: ojo, no es media vuelta.';
  E.wholeText = 'La y en cursiva gira el Megaminx entero y x2 lo voltea: cambia la cara que miras, pero no la mezcla.';
  E.hold = function (nm) { return 'Sujeta el Megaminx con el centro ' + nm('U') + ' arriba y el ' + nm('F') + ' delante. A la derecha queda el ' + nm('R') + '.'; };
  E.course = function (nm) {
    var W = nm('U'), D = nm('D'), INT = function (l) { return { tag: 'Intuitivo', cls: 'int', line: l }; }, UND = function (l) { return { tag: 'Entender', cls: 'und', line: l }; }, MEM = function (l) { return { tag: 'Memorizar', cls: 'mem', line: l }; };
    // dibujo de una cara: c centro, aristas (delante, derecha, detrás dcha., detrás izda., izquierda) y esquinas
    function star(m, col, co) { var o = [col]; [2, 1, 0, 4, 3].forEach(function (cell, k) { o[1 + cell] = m[k] === '1' ? col : '-'; }); for (var k = 0; k < 5; k++) o[6 + k] = co ? col : '-'; return o; }
    return [
      { n: 1, full: 'Estrella ' + (W === 'blanco' ? 'blanca' : W), short: 'Estrella', kind: INT('Aquí no hay nada que memorizar: es la cruz del 3x3 con cinco puntas.'), memo: 'Llevar cada arista a su centro con los giros que veas. Casi todo está libre todavía.',
        why: 'El Megaminx se resuelve como el 3x3: por capas y con piezas que ya conoces. Los centros no se mueven y dicen de qué color es cada cara. Cambia que hay doce caras y que cada giro es un quinto de vuelta.', how: ['Pon el centro ' + W + ' arriba.', 'Busca una arista con ' + W + ' y mira su otro color: va pegada a ese centro.', 'Bájala o acércala con caras que aún no tengan nada hecho y súbela a su sitio.', 'Comprueba siempre los dos colores, no solo el ' + W + '.'],
        check: 'Arriba hay una estrella de color ' + W + ' y cada punta coincide con el centro de su lado.', goal: 'Coloca las cinco aristas con ' + W + ' alrededor de su centro.', algs: [], pics: [[star('11111', 'U'), 'Estrella hecha']] },
      { n: 2, full: 'Esquinas de la primera cara', short: 'Esquinas', kind: UND('El paso 2 del 3x3: una receta corta que se repite.'), memo: 'Entenderlo: el ciclo sube la esquina a su hueco y la va girando.', chunks: [4],
        why: 'Con la estrella hecha faltan las cinco esquinas de esa cara. Es el mismo ciclo que ya usas en el 3x3. Lo único nuevo es el nombre: la cara que hace de «abajo» es DR, la que toca a la vez a la de delante y a la de la derecha.', how: ['Busca una esquina con ' + W + ' y mira sus otros dos colores: su hueco está entre esos dos centros.', 'Pon ese hueco arriba, delante a la derecha.', 'Lleva la esquina justo debajo.', 'Repite ' + ALG.cornerIn + ' hasta que el ' + W + ' mire arriba (1, 3 o 5 veces).'],
        check: 'La cara de arriba es toda de color ' + W + ' y las esquinas coinciden con los centros de los lados.', goal: 'Completa la cara de color ' + W + '.', algs: [['Subir la esquina', ALG.cornerIn, 'Tu R\' D\' R D, con DR en lugar de D.']], pics: [[star('11111', 'U', 1), 'Cara completa']] },
      { n: 3, full: 'Capa del medio', short: 'Medio', kind: UND('El paso 3 del 3x3, con sus dos versiones: derecha e izquierda.'), memo: 'Entenderlo: una mitad abre el hueco y la otra mete la arista. Es el mismo del 3x3, con DR en lugar de D.', chunks: [4, 4],
        why: 'Son las cinco aristas que van entre las caras de alrededor. Se meten desde la cara DR con el algoritmo que ya conoces.', how: ['Busca una arista sin ' + W + ' que vaya entre dos caras de alrededor.', 'Pon su hueco delante a la derecha.', 'Llévala a la cara DR, con su color de fuera junto al centro que coincide.', 'Si está junto a F, va a la derecha; si está junto a R, va a la izquierda.'],
        check: 'Cada cara de alrededor tiene bien las dos aristas de los lados y todo lo de arriba.', goal: 'Coloca las cinco aristas que unen las caras de alrededor.', algs: [['Desde la cara de delante', ALG.midRight, 'La arista está entre F y DR.'], ['Desde la cara de la derecha', ALG.midLeft, 'La arista está entre R y DR.']] },
      { n: 4, full: 'Las V de los lados', short: 'V de los lados', kind: UND('Lo nuevo del Megaminx. No hay algoritmo: abrir, girar y cerrar.'), memo: 'Entenderlo: abres con un giro, mueves la pieza y cierras con el primer giro al revés. Lo hecho siempre vuelve.', chunks: [3],
        why: 'Con el ' + W + ' abajo, cada cara de alrededor es un pentágono con la punta hacia abajo. Esa punta tiene una esquina y dos aristas: una V. Hay mucho sitio libre arriba, así que se hace razonando.', how: ['Pon delante la cara que quieres hacer, con el ' + D + ' arriba.', 'Coloca primero una arista de la V.', 'Busca la esquina de la punta y la otra arista, júntalas arriba y mételas a la vez.', 'Repite con las cinco caras.', 'Hay muchas formas de llevar las piezas: la app elige una corta, pero la tuya también vale si lo hecho vuelve a su sitio.'],
        check: 'Las cinco caras de alrededor tienen hecha la punta de abajo: una esquina y dos aristas.', goal: 'Completa la V de abajo de las cinco caras de alrededor.', algs: [['Abrir, girar y cerrar', "R U R'", 'Es la idea, no una receta fija: cambian las caras según dónde esté la pieza.']], pics: [[['F', 'F', '-', '-', '-', 'F', 'F', '-', '-', '-', '-'], 'La V de una cara, con la punta abajo', true]] },
      { n: 5, full: 'Las parejas de los lados', short: 'Parejas', kind: UND('Lo mismo que el paso anterior, con menos sitio libre.'), memo: 'Entenderlo: juntas la esquina con su arista arriba y las bajas a la vez entre dos caras.', chunks: [3],
        why: 'Entre cada dos caras de alrededor falta una esquina y, encima, una arista. Van siempre juntas, así que se colocan de una vez.', how: ['Pon el hueco delante a la derecha.', 'Busca la esquina y la arista que llevan los colores de esas dos caras.', 'Llévalas arriba y júntalas con la cara U.', 'Abre el hueco, mételas y cierra.'],
        check: 'Todo está hecho menos la cara de color ' + D + ' y la fila de arriba de los lados.', goal: 'Coloca las cinco parejas de esquina y arista entre las caras de alrededor.', algs: [['Abrir, girar y cerrar', "R U R'", 'La idea es la misma. Casi siempre hacen falta dos.']] },
      { n: 6, full: 'Estrella de arriba', short: 'Estrella final', kind: MEM('El algoritmo de la cruz del 3x3, sin cambiar nada.'), memo: 'Memorizarlo en tres trozos: F · R U R\' U\' · F\'.', chunks: [1, 4, 1],
        why: 'Solo queda la última cara y se hace con los mismos cuatro pasos que la última capa del 3x3. El primero es poner las aristas con el ' + D + ' hacia arriba.', how: ['Cuenta las aristas de arriba con el ' + D + ' hacia arriba: siempre hay 1, 3 o 5.', 'Coloca el dibujo girando la cara de arriba, como en las figuras.', 'Haz el algoritmo y vuelve a mirar.'],
        check: 'Arriba se ve una estrella de color ' + D + '.', goal: 'Pon las cinco aristas con el ' + D + ' mirando arriba.', algs: [['Cruz de la última capa', ALG.cross, 'El mismo del 3x3.']], pics: PICS.map(function (p) { return [star(p[0], 'D'), p[1]]; }) },
      { n: 7, full: 'Aristas de arriba: su sitio', short: 'Aristas', kind: MEM('El algoritmo de las aristas del 3x3. Solo cambia lo que mide U2.'), memo: 'Memorizarlo por el ritmo: R se alterna y U\' va en medio, hasta el U2 del final, que son dos quintos.', chunks: [4, 3],
        why: 'Las aristas ya miran arriba, pero pueden estar en otro lado. El algoritmo rota tres y deja quietas las dos de detrás.', how: ['Gira la cara de arriba y mira cuántas coinciden con el centro de su lado.', 'Pon las que coinciden detrás y haz el algoritmo.', 'Si aún no están las cinco, repite.'],
        check: 'Las cinco aristas de arriba coinciden con los centros de los lados.', goal: 'Lleva cada arista de arriba junto al centro de su color.', algs: [['Aristas de arriba', ALG.edges, 'Rota las de delante, la derecha y la izquierda.']] },
      { n: 8, full: 'Esquinas de arriba: su sitio', short: 'Esquinas (sitio)', kind: MEM('El algoritmo de las esquinas del 3x3 con U2 en lugar de U.'), memo: 'Memorizarlo alternando: arriba, derecha, arriba, izquierda. La segunda mitad es igual con R y L al revés.', chunks: [4, 4],
        why: 'Primero cada esquina en su sitio, aunque esté girada, y luego se giran. En el Megaminx, R y L están más separadas y por eso arriba se gira el doble.', how: ['Una esquina está en su sitio si sus tres colores son los de las tres caras que toca.', 'Gira el Megaminx entero para que las que estén bien queden a la derecha.', 'Haz el algoritmo: rotan las otras tres.', 'Repite hasta que estén las cinco.'],
        check: 'Cada esquina de arriba tiene los colores de las tres caras que toca, aunque esté girada.', goal: 'Lleva cada esquina de arriba a su sitio.', algs: [['Esquinas de sitio', ALG.corners, 'No toca las dos de la derecha.']] },
      { n: 9, full: 'Esquinas de arriba: su giro', short: 'Esquinas (giro)', kind: UND('El paso 7 del 3x3, igual. Es el ciclo del paso 2 otra vez.'), memo: 'Entenderlo: el ciclo gira una esquina sobre sí misma. Se repite 2 o 4 veces hasta que el ' + D + ' mire arriba.', chunks: [4],
        why: 'Solo queda girar las esquinas. Mientras lo haces se desordena lo de abajo, y al terminar la última todo vuelve a su sitio.', how: ['La esquina que se arregla es siempre la de arriba, delante a la derecha.', 'Repite el ciclo hasta que su ' + D + ' mire arriba.', 'Gira SOLO la cara de arriba para traer la siguiente. No gires el Megaminx entero.', 'Son cinco esquinas: con el quinto giro de arriba queda resuelto.'],
        check: 'El Megaminx está resuelto.', goal: 'Gira cada esquina hasta que su ' + D + ' mire arriba.', algs: [['Girar la esquina', ALG.twist, 'Repítelo hasta que el ' + D + ' mire arriba; luego gira solo U.']] }
    ];
  };
  return E;
});
