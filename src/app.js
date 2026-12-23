/* Cubo Tutor — interfaz: fotos → colores → tutor 3D. Requiere window.CuboSolver, window.CuboSolver4 y window.CuboSolver5. */
(function () {
  'use strict';
  var CS = window.CuboSolver, C4 = window.CuboSolver4, C5 = window.CuboSolver5;
  var FACES = CS.FACES; // 'URFDLB'
  var app = document.getElementById('app');

  /* ------------------------------------------------------------ utilidades */
  function h(tag, props) {
    var el = document.createElement(tag), i, k;
    props = props || {};
    for (k in props) {
      var v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) el.appendChild(x); });
      else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  // iconos de trazo, todos de la misma familia
  var ICO = {
    back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', prevL: 'M18 5l-7 7 7 7M6 5v14', nextL: 'M6 5l7 7-7 7M18 5v14',
    undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', play: 'M7 4.5v15l12-7.5z', pause: 'M8 5v14M16 5v14', turn: 'M20 11a8 8 0 10-2.3 6.3M20 4v7h-7',
    pin: 'M9 3h6l-1 7 4 4H6l4-4zM12 14v7', behind: 'M4 9a8 8 0 0114-3l2 2M20 3v5h-5M20 15a8 8 0 01-14 3l-2-2M4 21v-5h5', home3d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5', arrow: 'M4 12h15M13 6l6 6-6 6'
  };
  function ico(name) {
    var NS = 'http://www.w3.org/2000/svg', e = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('class', 'ico'); e.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICO[name]); e.appendChild(p); return e;
  }
  // Repinta sin perder el foco: vuelve al elemento con el mismo data-fk (imprescindible con teclado o mando).
  function keepFocus(fn) {
    var a = document.activeElement, k = a && a.getAttribute && a.getAttribute('data-fk');
    fn();
    if (k && document.activeElement !== a) { var n = document.querySelector('[data-fk="' + k + '"]'); if (n && !n.disabled) n.focus({ preventScroll: true }); }
  }
  function sortedKey(a) { return a.slice().sort().join(''); }

  /* --------------------------------------------------------------- colores */
  var STD = { blanco: '#f5f5f0', amarillo: '#f7cf1e', rojo: '#d62a1f', naranja: '#f58220', verde: '#1da252', azul: '#1f5fd1' };
  var FACE_ES = { U: 'arriba', R: 'derecha', F: 'delante', D: 'abajo', L: 'izquierda', B: 'detrás' };

  var A = {
    screen: 'home',
    puzzle: '3x3',
    state: null,
    names: Object.assign({}, CS.NAMES_DEFAULT),
    cap: { idx: 0, samples: [null, null, null, null, null, null], img: null, zoom: 1, ox: 0, oy: 0, ready: false },
    active: null,
    fromPhotos: false,
    learnMode: true,
    marks: {},
    levels: {},
    result: null,
    fix: null // guía en pausa mientras se corrigen los colores a mitad (ver openFix)
  };
  function loadMarks() { try { return JSON.parse(localStorage.getItem('cubotutor.fast') || '{}') || {}; } catch (e) { return {}; } }
  function saveMarks() { try { localStorage.setItem('cubotutor.fast', JSON.stringify(A.marks)); } catch (e) { /* sin almacenamiento */ } }
  A.marks = loadMarks();
  // motor y tamaño del cubo elegido: los tres motores tienen la misma API
  function is4() { return A.puzzle === '4x4'; }
  function is5() { return A.puzzle === '5x5'; }
  function isBig() { return is4() || is5(); } // se reducen a un 3x3
  function eng() { return is4() ? C4 : is5() ? C5 : CS; }
  function size() { return is4() ? 4 : is5() ? 5 : 3; }
  function lastStep() { return is4() ? C4.LAST : is5() ? 12 : 7; }
  // el 4x4 no tiene centros fijos: la postura se indica con una esquina
  function holdText() {
    return is4() ? 'Sujeta el cubo con la esquina ' + nm('U') + '-' + nm('F') + '-' + nm('R') + ' arriba, delante a la derecha: el ' + nm('U') + ' mirando arriba y el ' + nm('F') + ' hacia ti.'
      : 'Sujeta el cubo con el centro ' + nm('U') + ' arriba y el ' + nm('F') + ' delante.';
  }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function emptyCap() { return { idx: 0, samples: [null, null, null, null, null, null], img: null, zoom: 1, ox: 0, oy: 0 }; }
  function levelsFromMode() { var lv = {}, n; for (n = 1; n <= 7; n++) lv[n] = A.learnMode ? !A.marks[n] : false; return lv; }
  function dispColor(letter) { return STD[A.names[letter]] || '#888'; }
  function nm(letter) { return A.names[letter] || letter; }

  function srgb2lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function rgb2lab(r, g, b) {
    var R = srgb2lin(r), G = srgb2lin(g), B = srgb2lin(b);
    var X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, Y = R * 0.2126 + G * 0.7152 + B * 0.0722, Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
    var fx = f(X), fy = f(Y), fz = f(Z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function rgb2hsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, hh = 0;
    if (d) {
      if (mx === r) hh = ((g - b) / d) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4;
      hh *= 60; if (hh < 0) hh += 360;
    }
    return [hh, mx ? d / mx : 0, mx];
  }
  function colorNameOf(c) {
    var hsv = rgb2hsv(c.r, c.g, c.b), hh = hsv[0], s = hsv[1], v = hsv[2];
    if (s < 0.3 && v > 0.45) return 'blanco';
    if (hh < 14 || hh >= 335) return 'rojo';
    if (hh < 40) return 'naranja';
    if (hh < 75) return 'amarillo';
    if (hh < 170) return 'verde';
    if (hh < 265) return 'azul';
    return 'rojo';
  }
  function labDist(a, b) { var dl = (a[0] - b[0]) * 0.6, da = a[1] - b[1], db = a[2] - b[2]; return dl * dl + da * da + db * db; }

  // 4x4: no hay centro que diga el color de la cara. Se parte de los colores de referencia y se ajustan a la luz de las fotos, 16 pegatinas por color.
  function classifyFree(samples) {
    var pts = [], q = samples[0].length, tot = 6 * q, protos = REF_LAB.map(function (c) { return c.slice(); }), assign, i, c;
    samples.forEach(function (f) { f.forEach(function (s) { pts.push(rgb2lab(s.r, s.g, s.b)); }); });
    for (var iter = 0; iter < 8; iter++) {
      var pairs = [], cnt = [q, q, q, q, q, q]; assign = [];
      for (i = 0; i < tot; i++) for (c = 0; c < 6; c++) pairs.push([labDist(pts[i], protos[c]), i, c]);
      pairs.sort(function (a, b) { return a[0] - b[0]; });
      pairs.forEach(function (p) { if (assign[p[1]] === undefined && cnt[p[2]] > 0) { assign[p[1]] = p[2]; cnt[p[2]]--; } });
      protos = protos.map(function (_, k) { var m = [0, 0, 0]; pts.forEach(function (p, j) { if (assign[j] === k) { m[0] += p[0] / q; m[1] += p[1] / q; m[2] += p[2] / q; } }); return m; });
    }
    return assign.map(function (a) { return FACES[a]; });
  }
  // muestras RGB de las 6 caras (9 o 25 por cara) -> estado de letras (cada color toma la letra de la cara cuyo centro tiene ese color)
  function classify(samples) {
    var pts = [], f, k, i, c, q = samples[0].length, mid = (q - 1) / 2, tot = 6 * q;
    for (f = 0; f < 6; f++) for (k = 0; k < q; k++) { var s = samples[f][k]; pts.push(rgb2lab(s.r, s.g, s.b)); }
    var protos = [];
    for (f = 0; f < 6; f++) protos.push(pts[f * q + mid].slice());
    var assign = [];
    for (var iter = 0; iter < 6; iter++) {
      var pairs = [], cnt = [q - 1, q - 1, q - 1, q - 1, q - 1, q - 1];
      for (i = 0; i < tot; i++) if (i % q !== mid) for (c = 0; c < 6; c++) pairs.push([labDist(pts[i], protos[c]), i, c]);
      pairs.sort(function (a, b) { return a[0] - b[0]; });
      assign = [];
      for (i = 0; i < tot; i++) if (i % q === mid) assign[i] = (i / q) | 0;
      pairs.forEach(function (p) { if (assign[p[1]] === undefined && cnt[p[2]] > 0) { assign[p[1]] = p[2]; cnt[p[2]]--; } });
      for (c = 0; c < 6; c++) {
        var sum = [0, 0, 0], n = 0;
        for (i = 0; i < tot; i++) if (assign[i] === c) { sum[0] += pts[i][0]; sum[1] += pts[i][1]; sum[2] += pts[i][2]; n++; }
        protos[c] = [sum[0] / n, sum[1] / n, sum[2] / n];
      }
    }
    var st = [], names = {}, used = {}, dup = false;
    for (i = 0; i < tot; i++) st.push(FACES[assign[i]]);
    for (f = 0; f < 6; f++) {
      var nmv = colorNameOf(samples[f][mid]);
      names[FACES[f]] = nmv;
      if (used[nmv]) dup = true; used[nmv] = 1;
    }
    return { state: st, names: dup ? Object.assign({}, CS.NAMES_DEFAULT) : names, nameClash: dup };
  }

  // Reconoce qué cara es cada foto por el color de su centro (esquema estándar: blanco arriba, verde delante)
  var REF_RGB = [[236, 236, 228], [200, 35, 30], [25, 150, 70], [240, 200, 30], [235, 120, 25], [30, 80, 190]]; // U R F D L B
  var REF_LAB = REF_RGB.map(function (c) { return rgb2lab(c[0], c[1], c[2]); });
  function perms6() {
    var out = [];
    (function rec(cur, left) { if (!left.length) { out.push(cur); return; } left.forEach(function (v, i) { rec(cur.concat(v), left.filter(function (_, j) { return j !== i; })); }); })([], [0, 1, 2, 3, 4, 5]);
    return out;
  }
  var PERMS6 = perms6();
  function arrangeSamples(list) {
    var cen = list.map(function (s) { var m = s[(s.length - 1) / 2]; return rgb2lab(m.r, m.g, m.b); }), i, j;
    for (i = 0; i < 6; i++) for (j = i + 1; j < 6; j++) if (labDist(cen[i], cen[j]) < 120) return { dup: [i, j] };
    var best = null, bestCost = 1e12;
    PERMS6.forEach(function (pm) {
      var c = 0; for (i = 0; i < 6; i++) c += labDist(cen[i], REF_LAB[pm[i]]);
      if (c < bestCost) { bestCost = c; best = pm; }
    });
    var out = [];
    for (i = 0; i < 6; i++) out[best[i]] = list[i];
    return { samples: out };
  }
  // 6 fotos en cualquier orden y giro -> estado del cubo. Devuelve un texto de error o null.
  function finishCapture(cap) {
    if (is4()) {
      var a4 = C4.arrange(classifyFree(cap.samples.slice(0, 6)));
      if (a4.dup) return 'Hay dos fotos iguales: parece que una cara está repetida y falta otra. Cambia una de ellas.';
      A.state = a4.state; A.names = Object.assign({}, CS.NAMES_DEFAULT); A.nameClash = false; A.fromPhotos = true;
      A.autoNote = a4.exact
        ? 'He colocado y girado cada cara sola, probando hasta que todas las esquinas y aristas encajan: el cubo es válido. Aun así, compara con el tuyo antes de seguir.'
        : 'Algún color no encaja con un cubo real, así que puede haber caras mal colocadas. Mira las pegatinas que parezcan mal y corrígelas. Si hay muchas, repite las fotos con más luz.';
      return null;
    }
    var arr = arrangeSamples(cap.samples.slice(0, 6));
    if (arr.dup) return 'Dos fotos tienen el centro del mismo color (' + colorNameOf(cap.samples[arr.dup[0]][(cap.samples[0].length - 1) / 2]) + '). Parece que una cara está repetida y falta otra: cambia una de ellas.';
    var r = classify(arr.samples), fix = eng().autoFixBest(r.state);
    A.state = fix ? fix.state : r.state;
    A.names = Object.assign({}, CS.NAMES_DEFAULT); A.nameClash = false; A.fromPhotos = true;
    A.autoNote = fix && fix.exact
      ? 'He reconocido cada cara por el color de su centro y la he girado sola hasta que todo encaja: el cubo es válido. Aun así, compara con el tuyo antes de seguir.'
      : 'He ordenado las caras por el color del centro, pero algún color no encaja con un cubo real. Mira las pegatinas que parezcan mal y corrígelas.';
    return null;
  }

  /* ---------------------------------------------------------- cabecera/nav */
  var SCREENS = ['capture', 'review', 'learn'];
  function header() {
    var BACK = { intro: ['home', 'Cubos'], capture: A.fix ? ['review', 'Colores'] : ['intro', 'Inicio'], review: A.fix ? ['learn', 'Guía'] : [null, A.fromPhotos ? 'Fotos' : 'Inicio'], learn: ['review', 'Colores'] };
    var lab = { capture: 'Fotos', review: 'Colores', learn: 'Aprende' }, idx = SCREENS.indexOf(A.screen), bk = BACK[A.screen];
    var to = bk && (bk[0] || (A.fromPhotos ? 'capture' : 'intro'));
    return h('header', { class: 'top' },
      bk ? h('button', { class: 'back', type: 'button', 'aria-label': 'Volver a ' + { home: 'elegir cubo', intro: 'la pantalla de inicio', capture: 'las fotos', review: 'los colores', learn: 'la guía sin cambiar nada' }[to], onclick: function () { if (A.screen === 'learn') A.toColors(); else if (to === 'learn') closeFix(); else go(to); } }, ico('back'), bk[1]) : null,
      h('button', { class: 'brand', type: 'button', 'aria-label': 'Cubo Tutor: ir al menú de cubos', onclick: function () { go('home'); } }, h('i', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return h('b', { style: 'background:' + ['#f5f5f0', '#d62a1f', '#1da252', '#f7cf1e', '#f58220', '#1f5fd1', '#f5f5f0', '#1da252', '#d62a1f'][n - 1] }); })), h('span', { text: 'Cubo Tutor' })),
      idx >= 0 && A.screen !== 'learn' ? h('div', { class: 'steps', role: 'group', 'aria-label': 'Fase ' + (idx + 1) + ' de 3: ' + lab[A.screen] }, SCREENS.map(function (s, i) { return h('span', { class: i === idx ? 'on' : '' }, String(i + 1), h('b', { text: ' ' + lab[s] })); })) : null,
      A.screen === 'learn' ? h('button', { class: 'btn small lost', type: 'button', 'aria-label': 'Me he liado: mi cubo no está así. Volver a indicar los colores', onclick: function () { A.toColors(); } }, 'Me he liado') : null);
  }
  function go(screen, keep) {
    if (A.leave) { A.leave(); A.leave = null; }
    if (screen === 'home' || screen === 'intro') A.fix = null;
    A.screen = screen;
    clear(app); app.className = 'app scr-' + screen;
    app.appendChild(header());
    if (screen === 'home') buildHome();
    else if (screen === 'intro') buildIntro();
    else if (screen === 'capture') buildCapture();
    else if (screen === 'review') buildReview();
    else if (screen === 'learn') buildLearn();
    if (!keep) {
      window.scrollTo(0, screen === 'learn' ? A.top() : 0);
      // el foco pasa a lo primero que se usa en la pantalla nueva (en la tele, siempre algo pulsable)
      var f = app.querySelector(screen === 'learn' ? '.dock .go' : isTV() ? '.pcard.last, .btn.primary:not(:disabled), .pal' : 'h1, h2');
      if (f && booted) { if (/^H/.test(f.tagName)) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    }
    saveHot();
  }

  /* ------------------------------------------------- menú: elegir el cubo */
  // Catálogo de cubos. Para añadir uno nuevo: ponerlo aquí con ready: true y su pantalla de inicio en PUZZLE_INTRO.
  var PUZZLES = [
    { id: '3x3', name: 'Cubo 3x3', sub: 'El clásico de Rubik. Método por capas en 7 pasos.', shape: 'grid', n: 3, ready: true },
    { id: '2x2', name: 'Cubo 2x2', sub: 'Mini cubo: solo esquinas. Ideal para empezar.', shape: 'grid', n: 2, ready: false },
    { id: '4x4', name: 'Cubo 4x4', sub: 'La Venganza de Rubik: sin centros fijos. Juntas piezas y acabas como en el 3x3.', shape: 'grid', n: 4, ready: true },
    { id: '5x5', name: 'Cubo 5x5', sub: 'El del Profesor: juntas centros y aristas y acabas como en el 3x3.', shape: 'grid', n: 5, ready: true },
    { id: 'pyraminx', name: 'Pyraminx', sub: 'Pirámide de 4 caras con puntas que giran.', shape: 'tri', ready: false },
    { id: 'skewb', name: 'Skewb', sub: 'Gira en diagonal por las esquinas.', shape: 'skewb', ready: false }
  ];
  function puzzleById(id) { return PUZZLES.filter(function (p) { return p.id === id; })[0] || null; }
  function loadPuzzle() { try { var id = localStorage.getItem('cubotutor.puzzle'); return puzzleById(id) && puzzleById(id).ready ? id : '3x3'; } catch (e) { return '3x3'; } }
  function savePuzzle() { try { localStorage.setItem('cubotutor.puzzle', A.puzzle); } catch (e) { /* sin almacenamiento */ } }
  A.puzzle = loadPuzzle();
  var PCOL = ['#f5f5f0', '#d62a1f', '#1da252', '#f7cf1e', '#f58220', '#1f5fd1'];
  function puzzleIcon(p) {
    if (p.shape === 'grid') {
      var cells = [], k;
      for (k = 0; k < p.n * p.n; k++) cells.push(h('b', { style: 'background:' + PCOL[(k * 5 + p.n) % 6] }));
      return h('i', { class: 'picon grid', style: '--n:' + p.n, 'aria-hidden': 'true' }, cells);
    }
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 60 60'); svg.setAttribute('class', 'picon'); svg.setAttribute('aria-hidden', 'true');
    function poly(pts, fill) { var e = document.createElementNS(NS, 'polygon'); e.setAttribute('points', pts); e.setAttribute('fill', fill); e.setAttribute('stroke', '#101415'); e.setAttribute('stroke-width', '2.5'); e.setAttribute('stroke-linejoin', 'round'); svg.appendChild(e); }
    if (p.shape === 'tri') {
      // triángulo dividido en 9: 6 hacia arriba y 3 hacia abajo
      var c = ['#1da252', '#d62a1f', '#f7cf1e', '#1f5fd1'];
      poly('30,4 38.7,19 21.3,19', c[0]);
      poly('21.3,19 30,34 12.7,34', c[1]); poly('21.3,19 38.7,19 30,34', c[0]); poly('38.7,19 47.3,34 30,34', c[2]);
      poly('12.7,34 21.3,49 4,49', c[3]); poly('12.7,34 30,34 21.3,49', c[1]); poly('30,34 38.7,49 21.3,49', c[0]); poly('30,34 47.3,34 38.7,49', c[2]); poly('47.3,34 56,49 38.7,49', c[3]);
    } else {
      // skewb: cuadrado con un rombo central y 4 esquinas
      poly('6,6 54,6 54,54 6,54', '#f7cf1e'); poly('30,6 54,30 30,54 6,30', '#d62a1f');
    }
    return svg;
  }
  function choosePuzzle(p) {
    if (!p.ready) return;
    if (A.puzzle !== p.id) { A.puzzle = p.id; A.state = null; A.cap = emptyCap(); }
    savePuzzle(); go('intro');
  }
  function pcard(p) {
    return h('button', { class: 'pcard' + (p.ready ? '' : ' soon') + (p.id === A.puzzle && p.ready ? ' last' : ''), type: 'button', disabled: !p.ready, 'aria-label': p.name + (p.ready ? '. ' + p.sub : ' (próximamente)'), 'data-puzzle': p.id, 'data-fk': 'pz' + p.id, onclick: function () { choosePuzzle(p); } },
      puzzleIcon(p),
      h('span', { class: 'ptxt' }, h('span', { class: 'pname', text: p.name }), p.ready ? h('span', { class: 'psub', text: p.sub }) : null),
      p.ready ? h('span', { class: 'pgo' }, ico('next')) : null);
  }
  function buildHome() {
    app.appendChild(h('section', { class: 'hero' },
      h('h1', { text: '¿Qué cubo quieres resolver?' }),
      h('p', { class: 'muted', text: 'Elige tu puzle. Te enseñamos a resolverlo paso a paso, con tu propio cubo en la mano.' })));
    app.appendChild(h('div', { class: 'pgrid' }, PUZZLES.filter(function (p) { return p.ready; }).map(pcard)));
    installCard();
    var soon = PUZZLES.filter(function (p) { return !p.ready; });
    if (soon.length) app.appendChild(h('section', { class: 'soonbox plain ruled' }, h('h3', { text: 'Próximamente' }), h('div', { class: 'soonlist' }, soon.map(pcard))));
    app.appendChild(h('div', { class: 'tvrow' }, h('button', { class: 'btn small ghost', type: 'button', 'data-fk': 'tv', 'aria-pressed': String(isTV()), onclick: function () { setTV(!isTV()); keepFocus(function () { go('home', true); }); } }, isTV() ? 'Salir del modo tele' : 'Verlo en una tele: letra grande y mando')));
  }

  /* ------------------------------------------------------------------ intro */
  // El aviso de instalación vive en install-prompt.js (PWAInstall); aquí solo la tarjeta de la portada.
  if (window.PWAInstall) PWAInstall.onChange(function () { if (A.screen === 'intro' || A.screen === 'home') keepFocus(function () { go(A.screen, true); }); });
  function installCard() {
    if (window.PWAInstall && PWAInstall.canInstall()) app.appendChild(h('section', { class: 'card' },
      h('h3', { text: 'Instalar' }),
      h('p', { class: 'muted', text: 'Ponla en la pantalla de inicio y úsala como una app, también sin conexión.' }),
      h('button', { class: 'btn', onclick: function () { PWAInstall.open(); } }, 'Instalar Cubo Tutor')));
  }
  function buildIntro() {
    var pz = puzzleById(A.puzzle) || PUZZLES[0], saved = loadProgress();
    app.appendChild(h('div', { class: 'pchosen' },
      puzzleIcon(pz), h('span', { text: pz.name })));
    if (saved) app.appendChild(h('section', { class: 'card resume' },
      h('h3', { text: 'Tienes un ' + A.puzzle + ' a medias' }),
      h('p', { class: 'muted', text: 'Paso ' + saved.stage + ' de ' + lastStep() + ': ' + fullOf(saved.stage) + '.' }),
      h('button', { class: 'btn primary', onclick: function () { resumeProgress(saved); } }, 'Seguir donde lo dejé')));
    app.appendChild(h('section', { class: 'card hero' },
      h('h1', { text: isBig() ? 'Aprende a resolver el cubo ' + A.puzzle + ' con lo que ya sabes' : 'Aprende a resolver el cubo 3x3 tú solo' }),
      h('p', { class: 'muted', text: isBig() ? 'Primero juntas los centros y las aristas. Cuando están, tu ' + A.puzzle + ' se comporta como un 3x3 y lo terminas con los 7 pasos de siempre.' + (is4() ? ' Solo hay dos sorpresas, las paridades, y te avisamos cuando salgan.' : '') : 'Fotografía tu cubo, la app lee los colores y te enseña el método por capas en 7 pasos, con el cubo en 3D y cada movimiento explicado.' }),
      h('ol', { class: 'how' },
        h('li', null, h('span', { text: 'Haces 6 fotos, una por cada cara, en el orden que quieras. La app reconoce cada cara y su giro sola.' })),
        h('li', null, h('span', { text: 'Compruebas los colores y corriges los que se hayan leído mal.' })),
        h('li', null, h('span', { text: 'Sigues los pasos en la pantalla mientras mueves tu cubo real. Tú decides el ritmo.' }))),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary grow', onclick: function () { A.fromPhotos = true; go('capture'); } }, 'Empezar con fotos'),
        h('button', { class: 'btn grow', onclick: function () { A.fromPhotos = false; A.names = Object.assign({}, CS.NAMES_DEFAULT); A.state = eng().solvedState(); go('review'); } }, 'Poner los colores a mano'))));
    if (isBig()) app.appendChild(h('section', { class: 'card' }, h('h3', { text: 'El camino' }), planBig()));
    app.appendChild(h('section', { class: 'card' },
      h('h3', { text: 'Probar sin cubo' }),
      h('p', { class: 'muted', text: 'Carga un cubo mezclado al azar para ver cómo funciona el tutor.' }),
      h('button', { class: 'btn', onclick: function () { A.fromPhotos = false; A.names = Object.assign({}, CS.NAMES_DEFAULT); A.state = eng().scramble(isBig() ? 60 : 22).state; go('review'); } }, 'Cubo de ejemplo')));
    installCard();
  }

  /* ---------------------------------------------------------------- captura */
  var CAP = [
    { f: 2, title: 'Cara de delante', hold: 'Sostén el cubo con el centro BLANCO arriba y el VERDE hacia ti. Esta es la cara verde. El centro blanco queda en el borde superior de la foto.', top: 'blanco' },
    { f: 1, title: 'Cara de la derecha', hold: 'Gira el cubo hacia la izquierda para que el centro ROJO quede delante. El blanco sigue arriba.', top: 'blanco' },
    { f: 5, title: 'Cara de detrás', hold: 'Otro giro a la izquierda: ahora el centro AZUL queda delante. El blanco sigue arriba.', top: 'blanco' },
    { f: 4, title: 'Cara de la izquierda', hold: 'Otro giro a la izquierda: el centro NARANJA queda delante. El blanco sigue arriba.', top: 'blanco' },
    { f: 0, title: 'Cara de arriba', hold: 'Un último giro a la izquierda para volver al verde delante. Inclina la parte de arriba hacia ti para ver la cara BLANCA. En la foto, el lado verde debe quedar abajo.', top: 'azul' },
    { f: 3, title: 'Cara de abajo', hold: 'Con el verde otra vez delante, inclina el cubo hacia atrás para ver la cara AMARILLA. En la foto, el lado verde debe quedar arriba.', top: 'verde' }
  ];
  // en el 4x4 el centro no dice qué cara es: se parte de una esquina
  var HOLD4 = {
    2: 'El 4x4 no tiene centro fijo, así que te guías por una esquina. Busca la esquina BLANCO-VERDE-ROJO y ponla arriba, delante a la derecha, con el blanco mirando arriba y el verde hacia ti. Fotografía la cara de delante.',
    1: 'Gira el cubo entero un cuarto de vuelta hacia la izquierda, sin inclinarlo. Fotografía la cara que queda delante.',
    5: 'Otro cuarto de vuelta hacia la izquierda y fotografía la cara que queda delante.',
    4: 'Otro cuarto de vuelta hacia la izquierda y fotografía la cara que queda delante.',
    0: 'Un último giro a la izquierda: vuelves a tener delante la primera cara. Inclina la parte de arriba hacia ti y fotografía la cara de arriba.',
    3: 'Con la primera cara otra vez delante, inclina el cubo hacia atrás y fotografía la cara de abajo.'
  };
  var NET_POS = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
  function netSVG(hl) {
    var s = '<svg class="net" viewBox="0 0 124 94" role="img" aria-label="Esquema de la cara que toca fotografiar">';
    FACES.split('').forEach(function (f) {
      var p = NET_POS[f], x = p[0] * 30 + 2, y = p[1] * 30 + 2, on = f === FACES[hl];
      s += '<rect x="' + x + '" y="' + y + '" width="28" height="28" rx="3" fill="' + (on ? 'var(--accent)' : 'var(--line)') + '"/>';
      if (on) for (var i = 1, n = size(); i < n; i++) s += '<path d="M' + (x + i * 28 / n) + ' ' + y + 'v28M' + x + ' ' + (y + i * 28 / n) + 'h28" stroke="var(--accent-ink)" stroke-opacity=".6" stroke-width="1"/>';
    });
    return s + '</svg>';
  }

  var CANVAS = 360;
  function buildCapture() {
    var cap = A.cap, sz = size();
    var order = CAP;
    var cur = order[cap.idx];
    var cv = h('canvas', { width: CANVAS, height: CANVAS });
    var empty = h('div', { class: 'frame-empty', text: 'Haz la foto o elígela de la galería. Encaja la cara dentro del cuadro.' });
    var wrap = h('div', { class: 'frame-wrap' }, cv, empty, h('div', { class: 'grid-overlay', style: '--n:' + sz }, range(sz * sz).map(function () { return h('i'); })));
    var zoom = h('input', { type: 'range', id: 'zoom', min: '1', max: '3', step: '0.01', value: String(cap.zoom), 'aria-label': 'Zoom' });
    var useBtn = h('button', { class: 'btn primary grow', id: 'use', disabled: !cap.img }, 'Usar esta foto');
    var swatch = h('div', { class: 'swatches', style: '--n:' + sz }, range(sz * sz).map(function () { return h('b'); }));
    var swatchBox = h('div', { class: 'row', style: 'align-items:center' }, swatch, h('p', { class: 'muted small', text: 'Así se han leído los colores de esta cara. Podrás corregirlos en el siguiente paso.' }));
    var done = cap.samples.filter(Boolean).length;

    var frameMsg = h('p', { class: 'status err wide', role: 'alert' });
    function fileInput(capture) {
      var inp = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
      if (capture) inp.setAttribute('capture', 'environment');
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        var img = new Image();
        img.onload = function () { cap.img = img; cap.zoom = 1; cap.ox = 0; cap.oy = 0; zoom.value = '1'; empty.classList.add('hidden'); useBtn.disabled = false; draw(); };
        img.onerror = function () { frameMsg.textContent = 'Esa foto no se ha podido abrir. Prueba con otra, mejor en JPG o PNG.'; URL.revokeObjectURL(img.src); };
        frameMsg.textContent = '';
        inp.value = '';
        img.src = URL.createObjectURL(f);
      });
      return inp;
    }
    var inCam = fileInput(true), inGal = fileInput(false);
    var inAll = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden' });
    var batchMsg = h('div', { class: 'status' + (A.capMsg ? ' err' : ''), role: 'status', text: A.capMsg || '' }); A.capMsg = null;
    var allBtn = h('button', { class: 'btn primary', type: 'button', onclick: function () { inAll.click(); } }, 'Elegir las 6 fotos');
    inAll.addEventListener('change', async function () {
      var files = Array.prototype.slice.call(inAll.files || [], 0, 6);
      if (!files.length) return;
      var bar = h('progress', { max: String(files.length), value: '0', 'aria-label': 'Fotos leídas' }), txt = h('span'), broken = 0;
      clear(batchMsg); batchMsg.className = 'status'; batchMsg.appendChild(txt); batchMsg.appendChild(bar);
      allBtn.disabled = true;
      var off = document.createElement('canvas'); off.width = off.height = CANVAS;
      var list = [];
      for (var i = 0; i < files.length; i++) {
        txt.textContent = 'Leyendo foto ' + (i + 1) + ' de ' + files.length + '…'; bar.value = i;
        var img = await new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = URL.createObjectURL(files[i]); });
        if (!allBtn.isConnected) return; // ha salido de la pantalla mientras se leían
        if (!img) { broken++; continue; }
        var c2 = off.getContext('2d'), s0 = Math.max(CANVAS / img.width, CANVAS / img.height), w = img.width * s0, hh = img.height * s0;
        c2.fillStyle = '#101415'; c2.fillRect(0, 0, CANVAS, CANVAS); c2.drawImage(img, (CANVAS - w) / 2, (CANVAS - hh) / 2, w, hh);
        list.push(sampleFace(off));
      }
      cap.samples = []; list.forEach(function (sm, k) { cap.samples[order[k].f] = sm; });
      cap.img = null; cap.idx = 0;
      if (list.length === 6) {
        var err = finishCapture(cap);
        if (!err) { go('review'); return; }
        A.capMsg = err;
      } else A.capMsg = 'He leído ' + list.length + ' fotos y hacen falta 6.' + (broken ? ' ' + broken + (broken === 1 ? ' no se ha podido abrir' : ' no se han podido abrir') + ': prueba en JPG o PNG.' : '') + ' Elige las 6 a la vez, o añade las que faltan una por una.';
      go('capture');
    });

    function draw() {
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#101415'; ctx.fillRect(0, 0, CANVAS, CANVAS);
      if (!cap.img) return;
      var s0 = Math.max(CANVAS / cap.img.width, CANVAS / cap.img.height), s = s0 * cap.zoom, w = cap.img.width * s, hh = cap.img.height * s;
      ctx.drawImage(cap.img, (CANVAS - w) / 2 + cap.ox, (CANVAS - hh) / 2 + cap.oy, w, hh);
    }
    if (cap.img) { empty.classList.add('hidden'); }
    zoom.addEventListener('input', function () { cap.zoom = parseFloat(zoom.value); draw(); });
    // arrastrar y pellizcar
    var ptrs = {}, lastDist = 0;
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = [e.clientX, e.clientY]; lastDist = 0; });
    cv.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId] || !cap.img) return;
      var ids = Object.keys(ptrs), k = CANVAS / cv.getBoundingClientRect().width;
      if (ids.length === 1) { cap.ox += (e.clientX - ptrs[e.pointerId][0]) * k; cap.oy += (e.clientY - ptrs[e.pointerId][1]) * k; ptrs[e.pointerId] = [e.clientX, e.clientY]; }
      else {
        ptrs[e.pointerId] = [e.clientX, e.clientY];
        var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (lastDist) { cap.zoom = Math.max(1, Math.min(3, cap.zoom * d / lastDist)); zoom.value = String(cap.zoom); }
        lastDist = d;
      }
      draw();
    });
    function up(e) { delete ptrs[e.pointerId]; lastDist = 0; }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', function (e) { e.preventDefault(); cap.zoom = Math.max(1, Math.min(3, cap.zoom * (e.deltaY < 0 ? 1.06 : 0.94))); zoom.value = String(cap.zoom); draw(); }, { passive: false });

    function sampleFace(canvas) {
      var ctx = (canvas || cv).getContext('2d'), G = CANVAS * 0.86, x0 = (CANVAS - G) / 2, cell = G / sz, win = Math.max(8, Math.round(cell * 0.34)), out = [];
      for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) {
        var cx = Math.round(x0 + (c + 0.5) * cell - win / 2), cy = Math.round(x0 + (r + 0.5) * cell - win / 2);
        var d = ctx.getImageData(cx, cy, win, win).data, px = [];
        for (var i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2], d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11]);
        px.sort(function (a, b) { return a[3] - b[3]; });
        var lo = Math.floor(px.length * 0.15), hi = Math.ceil(px.length * 0.85), sum = [0, 0, 0], n = 0;
        for (i = lo; i < hi; i++) { sum[0] += px[i][0]; sum[1] += px[i][1]; sum[2] += px[i][2]; n++; }
        out.push({ r: Math.round(sum[0] / n), g: Math.round(sum[1] / n), b: Math.round(sum[2] / n) });
      }
      return out;
    }
    function showSwatches(samples) {
      Array.prototype.forEach.call(swatch.children, function (b, i) { b.style.background = samples ? 'rgb(' + samples[i].r + ',' + samples[i].g + ',' + samples[i].b + ')' : '#334'; });
    }
    useBtn.addEventListener('click', function () {
      if (!cap.img) return;
      var f = cur.f;
      cap.samples[f] = sampleFace();
      cap.img = null; cap.zoom = 1; cap.ox = 0; cap.oy = 0;
      var next = order.findIndex(function (o) { return !cap.samples[o.f]; });
      if (next >= 0) cap.idx = next;
      go('capture');
    });

    var thumbs = h('div', { class: 'faces-row' }, order.map(function (o, i) {
      var s = cap.samples[o.f];
      return h('button', { class: 'fthumb' + (i === cap.idx ? ' cur' : ''), 'aria-label': 'Cara ' + (i + 1) + (s ? ' (hecha)' : ''), 'data-fk': 'th' + i, onclick: function () { cap.idx = i; cap.img = null; A.oneByOne = true; keepFocus(function () { go('capture', true); }); } },
        h('span', { class: 'mini', style: '--n:' + sz }, range(sz * sz).map(function (k) { return h('b', { style: s ? 'background:rgb(' + s[k].r + ',' + s[k].g + ',' + s[k].b + ')' : '' }); })),
        h('span', { text: String(i + 1) }));
    }));

    var card = h('details', { class: 'card' + '', open: (done > 0 && done < 6) || !!cap.img || A.oneByOne },
      h('summary', { class: 'sum', text: 'Prefiero hacerlas una por una' }), h('div', { class: 'inner' },
      h('div', { class: 'row wide', style: 'justify-content:space-between;align-items:baseline' },
        h('h2', { text: 'Foto ' + (cap.idx + 1) + ' de 6: ' + cur.title.toLowerCase() }),
        h('span', { class: 'muted small', text: done + ' hechas' })),
      h('div', { html: netSVG(cur.f) }),
      h('p', { class: 'hold', text: is4() ? HOLD4[cur.f] : cur.hold }),
      wrap, frameMsg,
      h('div', { class: 'zoom wide' }, h('label', { for: 'zoom', class: 'muted small', text: 'Zoom' }), zoom),
      h('div', { class: 'row wide' },
        h('button', { class: 'btn grow', onclick: function () { inCam.click(); } }, 'Hacer foto'),
        h('button', { class: 'btn grow', onclick: function () { inGal.click(); } }, 'Elegir de la galería'),
        useBtn),
      inCam, inGal,
      cap.samples[cur.f] && !cap.img ? swatchBox : null,
      h('p', { class: 'muted small', text: is4() ? 'Si te equivocas de orden o de giro no pasa nada: la app coloca cada cara probando hasta que las piezas encajan.' : 'No importa el orden: la app reconoce cada cara por el color de su centro.' })));
    app.appendChild(h('section', { class: 'card' },
      h('h2', { text: 'Haz 6 fotos y elígelas de una vez' }),
      h('p', { class: 'muted', text: 'Una foto a cada cara del cubo, en el orden que quieras y girándolo como te sea más cómodo. ' + (is4() ? 'El 4x4 no tiene centros fijos, así que la app prueba cómo encajan las esquinas y las aristas para colocar y girar cada cara sola.' : 'La app reconoce cada cara por el color de su centro y la coloca y la gira sola.') }),
      allBtn,
      batchMsg, inAll,
      h('p', { class: 'muted small', text: 'Cada cara debe ocupar casi toda la foto, de frente, con luz uniforme y sin reflejos.' + (sz > 3 ? ' En el ' + A.puzzle + ' las pegatinas son pequeñas: si se leen mal, hazlas una por una y ajusta el encuadre a la cuadrícula.' : '') })));
    app.appendChild(card);
    if (cap.samples[cur.f] && !cap.img) showSwatches(cap.samples[cur.f]);
    app.appendChild(h('section', { class: 'card' }, h('h3', { text: 'Caras' }), thumbs,
      h('div', { class: 'row' },
        h('button', { class: 'btn primary grow', disabled: done < 6, onclick: function () {
          var err = finishCapture(cap);
          if (err) { A.capMsg = err; go('capture'); return; }
          go('review');
        } }, done < 6 ? 'Faltan ' + (6 - done) + ' caras' : 'Revisar colores'))));
    draw();
  }

  /* --------------------------------------------------------------- revisión */
  function errText(e) {
    switch (e.code) {
      case 'count': return 'Hay ' + e.n + ' pegatinas de color ' + nm(e.color) + ' y deberían ser ' + size() * size() + '.';
      case 'centers5': return 'Los centros no cuadran: de cada color tiene que haber 4 piezas en cruz y 4 en esquina alrededor de los centros fijos.';
      case 'wings5': return 'Algún ala (las piezas a los lados del centro de cada arista) tiene un color equivocado o está repetida.';
      case 'centers4': return 'Los centros no cuadran: entre las cuatro pegatinas del medio de todas las caras tiene que haber 4 de cada color.';
      case 'corners4': return 'Hay una esquina con colores que no pueden ir juntos. Suele ser un rojo/naranja o blanco/amarillo confundido, o una cara girada.';
      case 'wings4': return 'Alguna pieza de arista tiene un color equivocado o está repetida.';
      case 'center': return 'Los centros no coinciden con su cara.';
      case 'impossible': return 'Hay una esquina o arista con colores que no pueden ir juntas. Suele ser un rojo/naranja o blanco/amarillo confundido.';
      case 'duplicate': return 'Hay dos piezas repetidas: alguna pegatina tiene el color equivocado.';
      case 'twist': return 'Una esquina está girada sobre sí misma. Revisa los colores de las esquinas.';
      case 'flip': return 'Una arista está dada la vuelta. Revisa los colores de las aristas.';
      case 'parity': return 'Hay dos piezas intercambiadas. Revisa los colores o el giro de alguna cara.';
      default: return 'Algo no cuadra en los colores.';
    }
  }
  function buildReview() {
    var E = eng(), sz = size(), per = sz * sz, mid = (per - 1) / 2; // en el 4x4 mid no es ninguna pegatina: se pueden pintar todas
    var statusBox = h('div', { class: 'status', role: 'status' });
    var palette = h('div', { class: 'palette', role: 'group', 'aria-label': 'Colores para pintar' });
    var solveBtn = h('button', { class: 'btn primary', type: 'button', onclick: startLearn }, A.fix ? 'Seguir desde aquí' : 'Resolver y enseñarme');
    var facesBox = h('div', { class: 'faces-edit' + (sz > 3 ? ' big' : '') });
    var methodNote = h('p', { class: 'muted small' });
    var mBtns = [[true, 'Para aprender'], [false, 'Camino corto']].map(function (m) {
      var b = h('button', { class: 'seg', type: 'button', 'aria-pressed': String(A.learnMode === m[0]), onclick: function () { A.learnMode = m[0]; drawMethod(); } }, m[1]);
      b._v = m[0]; return b;
    });
    function drawMethod() {
      mBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(A.learnMode === b._v)); });
      if (typeof drawMarks === 'function') drawMarks();
      methodNote.textContent = (isBig() ? 'Afecta a la parte final, la que se resuelve como un 3x3. Los centros y las aristas se explican siempre paso a paso. ' : '') + (A.learnMode
        ? 'Cruz en tres tiempos (bajar el blanco, casar el color con su centro y subirla). Después, cada algoritmo se parte en bloques con su porqué, y las repeticiones se hacen ciclo a ciclo diciéndote qué debes ver. Cuando domines un paso, márcalo con «Ya lo domino» para pasar al método rápido.'
        : 'Cruz con el menor número de giros posible y los algoritmos de una vez. Más rápido, pero se explica menos.');
    }
    var marksNote = h('p', { class: 'muted small' }), resetBtn = h('button', { class: 'btn small', type: 'button', onclick: function () { A.marks = {}; saveMarks(); drawMarks(); } }, 'Empezar de cero en el nivel fácil');
    function drawMarks() {
      var ns = Object.keys(A.marks).sort();
      marksNote.textContent = ns.length ? 'Has marcado como dominados los pasos ' + (isBig() ? 'del 3x3 ' : '') + ns.join(', ') + ': empezarán con el método rápido.' : '';
      marksNote.style.display = resetBtn.style.display = ns.length && A.learnMode ? '' : 'none';
    }
    var methodBox = h('div', { class: 'method' }, h('div', { class: 'muted small', text: 'Nivel de enseñanza' }), h('div', { class: 'segs' }, mBtns), methodNote, marksNote, resetBtn);
    drawMarks();
    drawMethod();
    var order = [0, 2, 1, 5, 4, 3];

    function refresh() { keepFocus(paint); }
    function paint() {
      var v = E.validate(A.state);
      clear(statusBox);
      statusBox.className = 'status ' + (v.ok ? 'ok' : 'err');
      if (v.ok) statusBox.appendChild(document.createTextNode('Colores correctos: este cubo se puede resolver.'));
      else {
        statusBox.appendChild(document.createTextNode('Algo no cuadra todavía:'));
        var ul = h('ul'); v.errors.forEach(function (e) { ul.appendChild(h('li', { text: errText(e) })); }); statusBox.appendChild(ul);
      }
      solveBtn.disabled = !v.ok;
      var counts = {}; FACES.split('').forEach(function (c) { counts[c] = 0; }); A.state.forEach(function (c) { counts[c]++; });
      clear(palette);
      FACES.split('').forEach(function (c) {
        palette.appendChild(h('button', { class: 'pal' + (A.active === c ? ' on' : ''), style: '--sc:' + dispColor(c), 'aria-label': nm(c) + ', ' + counts[c] + ' de ' + per, 'aria-pressed': A.active === c ? 'true' : 'false', 'data-fk': 'pal' + c, onclick: function () { A.active = A.active === c ? null : c; refresh(); } },
          h('span', { class: counts[c] === per ? '' : 'off', text: String(counts[c]) })));
      });
    }
    function drawFaces() {
      clear(facesBox);
      order.forEach(function (f) {
        var g = h('div', { class: 'fgrid', style: '--n:' + sz });
        // cada cara es una sola parada del tabulador; dentro se va con las flechas
        g.addEventListener('focusin', function (e) { Array.prototype.forEach.call(g.children, function (b) { b.tabIndex = b === e.target ? 0 : -1; }); });
        for (var k = 0; k < per; k++) (function (idx) {
          var center = idx % per === mid;
          var b = h('button', { class: 'stk' + (center ? ' center' : ''), tabindex: idx % per ? '-1' : '0', style: '--sc:' + dispColor(A.state[idx]), 'aria-label': 'Pegatina ' + (idx % per + 1) + ' de ' + FACE_ES[FACES[f]] + ': ' + nm(A.state[idx]), onclick: function () {
            if (center || !A.active) return;
            A.state[idx] = A.active; b.style.setProperty('--sc', dispColor(A.active)); refresh();
          } });
          g.appendChild(b);
        })(f * per + k);
        facesBox.appendChild(h('div', { class: 'fedit' },
          h('header', null, h('span', null, h('b', { text: FACE_ES[FACES[f]][0].toUpperCase() + FACE_ES[FACES[f]].slice(1) }), is4() ? '' : 'centro ' + nm(FACES[f])),
            h('button', { class: 'rot', title: 'Girar esta cara 90º', 'aria-label': 'Girar la cara ' + FACE_ES[FACES[f]], 'data-fk': 'rot' + f, onclick: function () { A.state = E.rotateFaceBlock(A.state, f, 1); keepFocus(drawFaces); refresh(); } }, ico('turn'))),
          g));
      });
    }
    app.appendChild(h('section', { class: 'plain rhead' },
      h('h2', { text: A.fix ? 'Revisa los colores de ahora' : 'Revisa los colores' }),
      A.fix || is4() ? h('p', { class: 'hold', text: holdText() }) : null,
      h('p', { class: 'muted', text: A.fix && !A.fromPhotos ? 'Así debería estar tu cubo en este punto de la guía. Elige un color de la paleta y pinta las pegatinas que en el tuyo sean distintas. Si hay muchas, es más rápido hacer fotos nuevas.' : A.fromPhotos ? 'Compara cada cara con tu cubo. Elige un color de la paleta y toca las pegatinas que estén mal. Si una cara salió girada, usa su botón de girar.' : 'Elige un color de la paleta y toca las pegatinas para pintarlas igual que tu cubo. ' + (is4() ? 'En el 4x4 se pintan todas, también las del medio.' : 'Los centros no se pueden cambiar.') }),
      A.fromPhotos && A.autoNote ? h('p', { class: 'muted small', text: A.autoNote }) : null,
      A.nameClash ? h('p', { class: 'status err', text: 'No he podido distinguir bien los colores de los centros; uso los nombres estándar. Si tu cubo es distinto, ignora los nombres.' }) : null,
      A.fix ? h('div', { class: 'row' },
        h('button', { class: 'btn grow', type: 'button', onclick: function () { A.cap = emptyCap(); A.capMsg = null; go('capture'); } }, 'Hacer 6 fotos nuevas'),
        h('button', { class: 'btn ghost grow', type: 'button', onclick: closeFix }, 'Volver a la guía sin cambios')) : null,
      statusBox));
    app.appendChild(facesBox);
    app.appendChild(h('section', { class: 'plain ruled ropts' },
      h('div', { class: 'row' },
        h('button', { class: 'btn grow', onclick: function () {
          var fix = E.autoFixRotations(A.state);
          if (!fix.length) { statusBox.className = 'status err'; statusBox.textContent = 'Girando caras no he encontrado un cubo válido. Revisa los colores a mano.'; return; }
          A.state = fix[0].state; drawFaces(); refresh();
        } }, 'Girar caras automáticamente')),
      methodBox));
    app.appendChild(h('div', { class: 'paint' }, palette, solveBtn));
    drawFaces(); refresh();
  }
  function startLearn() {
    A.levels = levelsFromMode();
    var res = eng().solve(A.state, { names: A.names, levels: A.levels });
    if (!res.ok) { var box = document.querySelector('.status'); if (box) { box.className = 'status err'; box.textContent = 'No he podido resolver este cubo (' + (res.errors[0].message || res.errors[0].code) + '). Revisa los colores.'; } return; }
    A.result = res;
    if (A.fix) {
      // se retoma en la primera lección con movimientos: lo que ya está hecho no se repite
      var li = res.lessons.findIndex(function (l) { return l.moves.length; });
      A.fix = null; A.resume = { li: Math.max(0, li), mi: 0 };
      if (li >= 0) saveProgress(res.lessons[li], li, 0, true);
    }
    go('learn');
  }
  // «Me he liado»: se pausa la guía y se abren los colores tal como debería estar el cubo en este momento.
  function openFix(state, li, mi) {
    A.fix = { state: A.state, levels: A.levels, result: A.result, fromPhotos: A.fromPhotos, li: li, mi: mi };
    A.state = homeState(state); A.fromPhotos = false; A.active = null;
    go('review');
  }
  function closeFix() {
    var f = A.fix; if (!f) return;
    A.state = f.state; A.levels = f.levels; A.result = f.result; A.fromPhotos = f.fromPhotos; A.fix = null;
    A.resume = { li: f.li, mi: f.mi }; go('learn');
  }
  // el mismo cubo, sujeto con el blanco arriba y el verde delante (la guía a veces lo tiene girado)
  function homeState(st) {
    if (is4()) return C4.home(st);
    var E = eng(), per = size() * size(), mid = (per - 1) / 2, tops = ['', 'x', "x'", 'x2', 'z', "z'"], turns = ['', 'y', "y'", 'y2'];
    for (var i = 0; i < 6; i++) for (var j = 0; j < 4; j++) {
      var t = E.applyAlg(st, tops[i] + ' ' + turns[j]);
      if (t[mid] === 'U' && t[2 * per + mid] === 'F') return t;
    }
    return st.slice();
  }

  /* ------------------------------------------------------------- cubo 3D */
  var NRM_LETTER = { '0,1,0': 'U', '0,-1,0': 'D', '1,0,0': 'R', '-1,0,0': 'L', '0,0,1': 'F', '0,0,-1': 'B' };
  var FACE_TF = { F: 'translateZ(calc(var(--S) / 2))', B: 'rotateY(180deg) translateZ(calc(var(--S) / 2))', R: 'rotateY(90deg) translateZ(calc(var(--S) / 2))', L: 'rotateY(-90deg) translateZ(calc(var(--S) / 2))', U: 'rotateX(90deg) translateZ(calc(var(--S) / 2))', D: 'rotateX(-90deg) translateZ(calc(var(--S) / 2))' };
  var SPEC = { U: ['Y', -90], R: ['X', 90], F: ['Z', 90], D: ['Y', 90], L: ['X', -90], B: ['Z', -90], x: ['X', 90], y: ['Y', -90], z: ['Z', 90] };
  // movimiento → eje, sentido y capas que gira (h = capa exterior: 1 en el 3x3, 1,5 en el 4x4, 2 en el 5x5)
  function parseMove(t) { var m = /^(3?)([URFDLBxyz])(w?)(['2]?)$/.exec(t); return { base: m[2], depth: m[3] ? (m[1] ? 3 : 2) : 1, mod: m[4] }; }
  function inLayer(p, base, depth, h) { var ax = { U: 1, D: 1, R: 0, L: 0, F: 2, B: 2 }[base], sg = 'URF'.indexOf(base) >= 0 ? 1 : -1; return p[ax] * sg > h - depth; }

  function Cube3D(host, engine) {
    var E = engine || CS, n = E.N || 3, hf = (n - 1) / 2, per = n * n;
    this.n = n; this.hf = hf; this.per = per; this.mid = n % 2 ? (per - 1) / 2 : n + 1; // pegatina con la letra de la cara
    this.view = h('div', { class: 'view' });
    this.pivot = h('div', { class: 'pivot' });
    this.view.appendChild(this.pivot);
    host.appendChild(this.view);
    this.slots = {}; this.stk = []; this.cf = []; this.slotFacelets = {};
    var x, y, z;
    for (x = -hf; x <= hf; x++) for (y = -hf; y <= hf; y++) for (z = -hf; z <= hf; z++) {
      if (n > 3 && Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < hf) continue;
      var el = h('div', { class: 'cubie', style: 'transform:translate3d(calc(var(--S) * ' + x + '), calc(var(--S) * ' + (-y) + '), calc(var(--S) * ' + z + '))' });
      var faces = {};
      'UDRLFB'.split('').forEach(function (fl) {
        var has = inLayer([x, y, z], fl, 1, hf);
        if (n > 3 && !has) return; // en el 4x4 y el 5x5 las caras interiores las tapan dos placas al girar (ver move)
        var s = h('div', { class: 's' }), cf = h('div', { class: 'cf' + (has ? '' : ' none'), style: 'transform:' + FACE_TF[fl] }, s);
        faces[fl] = { cf: cf, s: s }; el.appendChild(cf);
      });
      this.slots[[x, y, z].join(',')] = { el: el, pos: [x, y, z], faces: faces };
      this.pivot.appendChild(el);
    }
    for (var i = 0; i < 6 * per; i++) {
      var p = E.POS[i], slot = this.slots[p.join(',')], fl = NRM_LETTER[E.NRM[i].join(',')];
      this.stk[i] = slot.faces[fl].s; this.cf[i] = slot.faces[fl].cf;
      (this.slotFacelets[p.join(',')] = this.slotFacelets[p.join(',')] || []).push(i);
      if (i % per === this.mid) { this.stk[i].dataset.pos = FACES[(i / per) | 0]; }
    }
    this.last = [];
    this.rx = -26; this.ry = -38; this.applyView();
    this.labels = false;
  }
  Cube3D.prototype.applyView = function () { this.view.style.setProperty('--rx', this.rx + 'deg'); this.view.style.setProperty('--ry', this.ry + 'deg'); };
  Cube3D.prototype.setLabels = function (on) {
    this.labels = on;
    for (var f = 0; f < 6; f++) this.stk[f * this.per + this.mid].textContent = on ? FACES[f] : '';
  };
  // focus: piezas por sus colores (3x3) · hl: pegatinas concretas (4x4 y 5x5)
  Cube3D.prototype.setState = function (state, focus, hl) {
    var i, tot = 6 * this.per;
    for (i = 0; i < tot; i++) if (this.last[i] !== state[i]) { this.stk[i].style.setProperty('--sc', dispColor(state[i])); this.last[i] = state[i]; }
    for (i = 0; i < tot; i++) this.cf[i].classList.remove('hl');
    if (hl) { for (i = 0; i < hl.length; i++) this.cf[hl[i]].classList.add('hl'); return; }
    if (focus && focus.length) {
      var keys = focus.map(sortedKey), self = this;
      Object.keys(this.slotFacelets).forEach(function (k) {
        var fl = self.slotFacelets[k];
        if (fl.length < 2) return;
        if (keys.indexOf(sortedKey(fl.map(function (j) { return state[j]; }))) >= 0) fl.forEach(function (j) { self.cf[j].classList.add('hl'); });
      });
    }
  };
  Cube3D.prototype.move = function (token, ms) {
    var self = this, pm = parseMove(token), base = pm.base, mod = pm.mod, turns = mod === '2' ? 2 : 1, dir = mod === "'" ? -1 : 1;
    var sp = SPEC[base], total = sp[1] * dir * turns;
    return new Promise(function (resolve) {
      var target, group = null, moved = [], plates = [];
      if ('xyz'.indexOf(base) >= 0) target = self.pivot;
      else {
        group = h('div', { class: 'lgroup' });
        Object.keys(self.slots).forEach(function (k) { var s = self.slots[k]; if (inLayer(s.pos, base, pm.depth, self.hf)) { moved.push(s.el); group.appendChild(s.el); } });
        self.pivot.appendChild(group); target = group;
        if (self.n > 3 && ms) [group, self.pivot].forEach(function (host) { // tapan el hueco del corte por los dos lados
          var pl = h('div', { class: 'plate', style: '--n:' + self.n + ';transform:' + FACE_TF[base].replace(/translateZ.*$/, 'translateZ(calc(var(--S) * ' + (self.n / 2 - pm.depth) + '))') });
          host.appendChild(pl); plates.push(pl);
        });
      }
      function finish() {
        plates.forEach(function (pl) { pl.remove(); });
        if (group) { moved.forEach(function (e) { self.pivot.appendChild(e); }); group.remove(); }
        else target.style.transform = '';
        resolve();
      }
      if (!ms) return finish();
      var anim = target.animate([{ transform: 'rotate' + sp[0] + '(0deg)' }, { transform: 'rotate' + sp[0] + '(' + total + 'deg)' }], { duration: ms, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });
      anim.onfinish = function () { anim.cancel(); finish(); };
    });
  };

  /* ---------------------------------------------------------- tutor 3D */
  var MOVE_ES = {
    R: 'cara derecha hacia arriba', "R'": 'cara derecha hacia abajo', R2: 'cara derecha, media vuelta',
    L: 'cara izquierda hacia abajo', "L'": 'cara izquierda hacia arriba', L2: 'cara izquierda, media vuelta',
    U: 'capa de arriba hacia la izquierda', "U'": 'capa de arriba hacia la derecha', U2: 'capa de arriba, media vuelta',
    D: 'capa de abajo hacia la derecha', "D'": 'capa de abajo hacia la izquierda', D2: 'capa de abajo, media vuelta',
    F: 'cara de delante en sentido horario', "F'": 'cara de delante en sentido antihorario', F2: 'cara de delante, media vuelta',
    B: 'cara de detrás: su parte de arriba va a la izquierda', "B'": 'cara de detrás: su parte de arriba va a la derecha', B2: 'cara de detrás, media vuelta',
    x: 'todo el cubo hacia ti, como R', "x'": 'todo el cubo hacia atrás', x2: 'voltea el cubo entero (arriba pasa abajo)',
    y: 'todo el cubo hacia la izquierda, como U', "y'": 'todo el cubo hacia la derecha', y2: 'gira el cubo media vuelta',
    z: 'todo el cubo en sentido horario', "z'": 'todo el cubo en sentido antihorario', z2: 'cubo boca abajo, mirando igual'
  };
  var HOW_NAME = { R: 'la cara derecha', L: 'la cara izquierda', U: 'la capa de arriba', D: 'la capa de abajo', F: 'la cara de delante', B: 'la cara de detrás' };
  var HOW_DIR = {
    R: ['la parte de delante sube', 'la parte de delante baja'],
    L: ['la parte de delante baja', 'la parte de delante sube'],
    U: ['la parte de delante se va a la izquierda', 'la parte de delante se va a la derecha'],
    D: ['la parte de delante se va a la derecha', 'la parte de delante se va a la izquierda'],
    F: ['como las agujas del reloj', 'al revés que las agujas del reloj'],
    B: ['su parte de arriba se va a la izquierda', 'su parte de arriba se va a la derecha']
  };
  var HOW_CUBE = {
    x: ['hacia ti: la parte de delante sube', 'hacia atrás: la parte de delante baja', 'media vuelta hacia ti: lo de arriba pasa abajo'],
    y: ['hacia la izquierda: la cara de delante pasa a la izquierda', 'hacia la derecha: la cara de delante pasa a la derecha', 'media vuelta: lo de delante pasa detrás'],
    z: ['como las agujas del reloj, mirando de frente', 'al revés que las agujas del reloj', 'media vuelta: el cubo queda boca abajo']
  };
  var WIDE_NAME = { R: 'desde la derecha', L: 'desde la izquierda', U: 'desde arriba', D: 'desde abajo', F: 'desde delante', B: 'desde detrás' };
  function moveShort(t) {
    var p = parseMove(t);
    return p.depth === 1 ? MOVE_ES[t] || '' : (p.depth === 3 ? 'tres' : 'dos') + ' capas ' + WIDE_NAME[p.base] + (p.mod === '2' ? ', media vuelta' : ': ' + HOW_DIR[p.base][p.mod === "'" ? 1 : 0]);
  }
  function moveHow(t) {
    var pm = parseMove(t), b = pm.base, m = pm.mod;
    if (pm.depth > 1) return 'Gira ' + (pm.depth === 3 ? 'tres' : 'dos') + ' capas juntas, contando ' + WIDE_NAME[b] + (m === '2' ? ', media vuelta (da igual el sentido).' : ', un cuarto de vuelta (' + HOW_DIR[b][m === "'" ? 1 : 0] + ').');
    if (HOW_CUBE[b]) return 'Gira el cubo entero ' + HOW_CUBE[b][m === "'" ? 1 : m === '2' ? 2 : 0] + '. Solo cambia tu postura, no la mezcla.';
    if (m === '2') return 'Gira ' + HOW_NAME[b] + ' media vuelta (da igual el sentido).';
    return 'Gira ' + HOW_NAME[b] + ' un cuarto de vuelta (' + HOW_DIR[b][m === "'" ? 1 : 0] + ').';
  }
  function stagesInfo() {
    var W = nm('U'), Yc = nm('D');
    return [
      { n: 1, short: 'Cruz', why: 'La cruz fija los colores de los lados: cuando cada arista de ' + W + ' coincide con el centro de su lado, esa capa ya tiene referencia. Todo lo demás se construye apoyándose en ella.', how: A.levels[1] !== false ? ['Elige una arista con ' + W + ' y mira su otro color: ese color te dice a qué lado debe ir.', 'Primero llévala abajo con el ' + W + ' mirando hacia abajo. Si está en la capa del medio o ya arriba, giras una cara para bajarla, giras la capa de abajo para apartarla y deshaces el primer giro: así la cruz que ya tienes se recupera.', 'Después gira solo la capa de abajo hasta que el color de su lado quede justo debajo de su centro.', 'Por último da medio giro a esa cara: la arista sube a la cruz con el ' + W + ' arriba. No rompe nada porque su hueco estaba libre.'] : ['Elige una arista con ' + W + ' y mira su otro color: ese color te dice a qué lado debe ir.', 'Piensa dónde está y adónde tiene que ir: su sitio es arriba, entre el centro ' + W + ' y el centro de ese color.', 'Los movimientos que te propongo la colocan sin estropear las que ya tienes. Si una arista buena se va un momento, es normal: vuelve.'], check: 'Arriba hay una cruz de ' + W + ' y el otro color de cada brazo coincide con el centro de su lado.', goal: 'Forma una cruz con las 4 aristas de color ' + W + ' alrededor del centro ' + W + '. El otro color de cada arista tiene que coincidir con el centro de su lado.', tip: A.levels[1] !== false ? 'Cubo con el centro ' + W + ' arriba. Tres tiempos para cada arista: ' + W + ' abajo, casar con el centro, subir con medio giro.' : 'Cubo con el centro ' + W + ' arriba. Aquí no hay algoritmo: se entiende mirando dónde está cada pieza.', algs: [] },
      { n: 2, short: 'Esquinas 1ª capa', why: 'Cada esquina tiene 3 colores y un único hueco posible: el que queda entre los tres centros de sus colores. Al colocarlas tienes la primera capa terminada.', how: A.levels[2] !== false ? ['Busca una esquina con ' + W + ' y mira sus otros dos colores.', 'Su hueco es el rincón donde se juntan los centros de esos colores y el de ' + W + '.', 'Se hace como la cruz: guarda la esquina en la capa de abajo, baja la arista de la cruz que está junto al hueco, mete la esquina y sube la cruz con la esquina ya colocada.', 'Si la esquina es de las que no entran así, la app te propone el ciclo de 4 movimientos, uno por bloque, hasta que el ' + W + ' mire arriba.'] : ['Busca una esquina con ' + W + ' y mira sus otros dos colores.', 'Su hueco es el rincón donde se juntan los centros de esos colores y el de ' + W + '.', 'Déjala justo debajo de su hueco, delante a la derecha (gira la capa de abajo o el cubo entero si hace falta).', 'Repite el ciclo de 4 movimientos sin parar hasta que el ' + W + ' mire arriba. Mientras lo haces, no te fijes en el resto del cubo: se recompone al final del ciclo.'], check: 'La esquina ha subido a su hueco con el ' + W + ' mirando arriba y sus otros colores iguales a los centros de los lados.', goal: 'Completa la primera capa: las 4 esquinas con ' + W + ' arriba, cada una en su hueco.', tip: 'Siempre se coloca la esquina justo debajo de su hueco, delante a la derecha, y se repite el mismo algoritmo.', algs: [['Subir la esquina', "R' D' R D", 'Repítelo hasta que el ' + W + ' mire arriba (1, 3 o 5 veces).']] },
      { n: 3, short: 'Capa media', why: 'La capa del medio solo tiene aristas, y ninguna lleva ' + Yc + '. Se llenan desde la capa de abajo: cada arista se desliza hacia el lado que le toca, y el algoritmo no deshace la primera capa.', how: ['Mira abajo y busca una arista que no tenga ' + Yc + '.', 'Gira la capa de abajo hasta que el color de su cara de delante coincida con el centro de delante.', 'Mira su otro color (el de abajo): si es el del centro de la derecha, usa el algoritmo de la derecha; si es el de la izquierda, el de la izquierda.', 'Si abajo no queda ninguna y la capa del medio sigue mal, hay una arista mal puesta: la app la saca primero con el mismo algoritmo.'], check: 'La arista está en la capa del medio y sus dos colores coinciden con los centros de las dos caras que toca.', goal: 'Coloca las 4 aristas de la capa del medio (las que no llevan ' + Yc + ').', tip: 'Mira abajo: busca una arista sin ' + Yc + ', alinea su color lateral con el centro y mándala a su lado.', algs: [['Arista a la derecha', "D' R' D R D F D' F'", ''], ['Arista a la izquierda', "D L D' L' D' F' D F", 'Es el espejo del de la derecha.']] },
      { n: 4, short: 'Cruz arriba', why: 'Con las dos primeras capas hechas solo queda la capa del ' + Yc + '. Se voltea el cubo para tenerla arriba. Se resuelve en cuatro tiempos: cruz, aristas, esquinas en su sitio y esquinas giradas. Cada uno respeta lo anterior.', how: ['Mira solo los ' + Yc + ' de arriba: punto (solo el centro), L (dos vecinas), raya (dos opuestas) o cruz.', 'Antes de aplicar el algoritmo coloca el dibujo siempre igual, girando solo la capa de arriba: la L en el rincón de atrás a la izquierda y la raya en horizontal. Con el punto da igual.', 'Aplica el algoritmo. Si no sale la cruz, vuelve a mirar la forma y repite: punto → L → raya → cruz.'], check: 'Arriba hay una cruz de ' + Yc + '. Los colores de los lados todavía pueden no coincidir.', goal: 'Forma una cruz de color ' + Yc + ' en la última capa (ahora el ' + Yc + ' está arriba). Los colores laterales todavía no importan.', tip: 'Punto, L o raya: el mismo algoritmo las convierte en cruz.', algs: [['Cruz', "F R U R' U' F'", 'Punto → L → raya → cruz.']] },
      { n: 5, short: 'Aristas', why: 'La cruz de ' + Yc + ' ya está orientada, pero sus aristas pueden estar cambiadas de sitio. Este paso las coloca para que cada una coincida con el centro de su lado.', how: ['Gira solo la capa de arriba y cuenta cuántas aristas coinciden con el centro de su lado.', 'Si coinciden las 4, has terminado el paso. Si no, la app te dice cuánto girar y desde qué posición aplicar el algoritmo.', 'Si no coincide ninguna en ningún giro, se aplica el algoritmo una vez y se vuelve a mirar: así consigues que coincidan al menos dos.'], check: 'Las 4 aristas de arriba coinciden con el color del centro de su lado.', goal: 'Coloca las 4 aristas de arriba en su sitio: el color lateral debe coincidir con el centro.', tip: 'Gira la capa de arriba hasta que coincidan dos aristas, aplica el algoritmo, repite si hace falta.', algs: [['Aristas', "R' U' R U' R' U2 R U'", 'U2 = media vuelta de la capa de arriba.']] },
      { n: 6, short: 'Esquinas (sitio)', why: 'Antes de girar las esquinas hay que tener cada una en su hueco (aunque esté girada). Orientarlas es lo último porque así no se estropea nada de lo que ya está bien.', how: ['Una esquina está en su sitio si sus 3 colores son los de los 3 centros que la rodean, aunque esté girada.', 'La app te dice cómo poner una esquina buena en la posición que usa el algoritmo.', 'Repite hasta que las 4 estén en su hueco. Si ninguna lo está, aplica el algoritmo una vez y vuelve a mirar.'], check: 'Las 4 esquinas de arriba están en su hueco, aunque algunas estén giradas.', goal: 'Lleva cada esquina de arriba a su sitio, aunque aún esté mal orientada.', tip: 'Una esquina está en su sitio si sus 3 colores son los de los 3 centros que la rodean.', algs: [['Esquinas de sitio', "U R U' L' U R' U' L", 'Rota 3 esquinas y deja una fija.']] },
      { n: 7, short: 'Esquinas (giro)', why: 'Solo queda girar cada esquina sobre sí misma. El ciclo de 4 movimientos gira una esquina y descoloca el resto de forma temporal: al acabar la última esquina todo vuelve a su sitio.', how: ['Lleva una esquina mal girada a la posición que te indique la app, usando solo la capa de arriba.', 'Repite el ciclo hasta que el ' + Yc + ' de esa esquina mire arriba. El cubo se verá desordenado: es normal.', 'Entre esquina y esquina gira SOLO la capa de arriba. No gires el cubo entero ni muevas nada más.', 'Al terminar la cuarta esquina, un último giro alinea las capas y el cubo queda resuelto.'], check: 'Las 4 esquinas tienen el ' + Yc + ' arriba y, tras el giro final, el cubo está resuelto.', goal: 'Gira cada esquina sobre sí misma hasta que su ' + Yc + ' mire arriba. Al terminar, el cubo queda resuelto.', tip: 'Las capas de abajo se desordenan mientras lo haces. No pasa nada: se recomponen al terminar la última esquina.', algs: [['Orientar esquina', "R' D' R D", 'Repítelo hasta que el ' + Yc + ' mire arriba; luego gira solo U.']] }
    ];
  }
  var STAGE_FULL = { 1: 'Cruz blanca', 2: 'Esquinas de la primera capa', 3: 'Capa del medio', 4: 'Cruz de arriba', 5: 'Aristas de arriba', 6: 'Esquinas de arriba: su sitio', 7: 'Esquinas de arriba: su giro' };
  var STAGE_KIND = {
    1: { tag: 'Intuitivo', cls: 'int', line: 'Aquí no hay nada que memorizar: se razona con lo que ves.' },
    2: { tag: 'Entender', cls: 'und', line: 'Una receta corta que se deduce. Si la entiendes, la reconstruyes sola.' },
    3: { tag: 'Entender', cls: 'und', line: 'Se deduce: una mitad abre el hueco y la otra mete la arista.' },
    4: { tag: 'Memorizar', cls: 'mem', line: 'Este hay que aprenderlo de memoria. Repítelo hasta hacerlo sin mirar.' },
    5: { tag: 'Memorizar', cls: 'mem', line: 'Este hay que aprenderlo de memoria. Repítelo hasta hacerlo sin mirar.' },
    6: { tag: 'Memorizar', cls: 'mem', line: 'Este hay que aprenderlo de memoria. Repítelo hasta hacerlo sin mirar.' },
    7: { tag: 'Entender', cls: 'und', line: 'Es un ciclo corto que se repite. Entiende qué hace y no lo memorices.' }
  };
  var STAGE_MEMO = {
    2: 'Entenderlo: la esquina se sube a su hueco apoyándose en la arista de la cruz, o con el ciclo R\' D\' R D, que la sube y la va girando.',
    3: 'Entenderlo: la primera mitad abre el hueco y la segunda mete la arista. El de la izquierda es el espejo del de la derecha.',
    4: 'Memorizarlo: F · (R U R\' U\') · F\'. El cuarteto del medio es lo que mueve las piezas; F y F\' lo envuelven.',
    5: 'Memorizarlo en dos mitades de 4 giros. La segunda es casi igual que la primera: solo cambia un U\' por U2.',
    6: 'Memorizarlo en dos mitades de 4 giros. La segunda es la primera con los giros de R y de L al revés.',
    7: 'Entenderlo: R\' D\' R D gira una esquina sobre sí misma. Se repite hasta que el color de arriba mire arriba.'
  };
  var STAGE_CHUNKS = { 2: [4], 3: [4, 4], 4: [1, 4, 1], 5: [4, 4], 6: [4, 4], 7: [4] };
  /* ------------------------------------------------- curso del 5x5 */
  // Pasos 1 a 5 propios del 5x5; los pasos 6 a 12 son los pasos 1 a 7 del 3x3 (con sus mismos niveles).
  // En el 4x4 los propios son del 1 al 4 (centros y aristas) y las dos paridades, 8 y 11, que salen en mitad del 3x3 (ver C4.STEP3).
  function base3(n) { return is4() ? C4.STEP3[n] || 0 : is5() ? (n > C5.BASE ? n - C5.BASE : 0) : n; }
  function from3(n) { for (var i = 1; i <= lastStep(); i++) if (base3(i) === n) return i; }
  var FULL5 = { 1: 'Centro blanco', 2: 'Centro amarillo', 3: 'Centros de los lados', 4: 'Juntar las aristas', 5: 'Paridad' };
  var KIND5 = {
    1: { tag: 'Entender', cls: 'und', line: 'Un truco de tres giros que vale para los seis centros.' },
    2: { tag: 'Entender', cls: 'und', line: 'La misma receta, ahora con el amarillo arriba.' },
    3: { tag: 'Entender', cls: 'und', line: 'La misma receta otra vez, sin romper los centros ya hechos.' },
    4: { tag: 'Entender', cls: 'und', line: 'Rebanar, guardar y deshacer. Si entiendes el porqué, no se olvida.' },
    5: { tag: 'Memorizar', cls: 'mem', line: 'El único algoritmo largo del 5x5. Solo hace falta más o menos la mitad de las veces.' }
  };
  var MEMO5 = {
    1: 'Entenderlo: subes una columna con piezas buenas, las apartas girando arriba y bajas la columna. El tercer giro es el primero al revés, y por eso todo lo demás vuelve a su sitio.',
    2: 'Entenderlo: subir, apartar, bajar. El blanco queda abajo y se abre un momento, pero el último giro lo cierra.',
    3: 'Entenderlo: subir, apartar, bajar. Haz verde, rojo y azul por este orden. El naranja sale solo.',
    4: 'Entenderlo: la rebanada junta dos piezas pero abre los centros. Antes de deshacerla hay que quitar la pareja de en medio, porque si no se volvería a separar.',
    5: 'Memorizarlo por partes. Casi todo es Rw y U2 alternados: apréndete dónde cambia el ritmo.'
  };
  var CHUNKS5 = { 5: [3, 4, 4, 4, 3] };
  var FULL4 = { 1: 'Centro blanco', 2: 'Centro amarillo', 3: 'Centros de los lados', 4: 'Juntar las aristas', 8: 'Paridad de la cruz', 11: 'Paridad de las esquinas' };
  var KIND4 = {
    1: KIND5[1], 2: KIND5[2],
    3: { tag: 'Entender', cls: 'und', line: 'La misma receta. Lo nuevo es el orden de los colores: aquí lo decides tú y hay que acertar.' },
    4: KIND5[4],
    8: { tag: 'Memorizar', cls: 'mem', line: 'El algoritmo largo del 4x4. Solo hace falta más o menos la mitad de las veces.' },
    11: { tag: 'Memorizar', cls: 'mem', line: 'Corto y simétrico: se aprende la mitad y se lee al revés. Hace falta más o menos la mitad de las veces.' }
  };
  var MEMO4 = {
    1: MEMO5[1], 2: MEMO5[2],
    3: 'Entenderlo: subir, apartar, bajar. Haz verde, rojo y azul por este orden. El naranja sale solo.',
    4: 'Entenderlo: la rebanada junta la pareja pero abre los centros. Antes de deshacerla hay que quitar la pareja de en medio, porque si no se volvería a separar.',
    8: 'Memorizarlo por partes. Casi todo es Rw y U2 alternados: apréndete dónde cambia el ritmo. Es el mismo que la paridad del 5x5, con un solo giro distinto.',
    11: 'Memorizarlo: Rw2 F2 U2 · Rw2 R2 · U2 F2 Rw2. La vuelta es la ida leída al revés.'
  };
  var CHUNKS4 = { 8: [3, 4, 4, 4, 3], 11: [3, 2, 3] };
  // tablas de los pasos propios de cada cubo grande; el resto son los del 3x3
  function own() { return is4() ? { full: FULL4, kind: KIND4, memo: MEMO4, chunks: CHUNKS4 } : is5() ? { full: FULL5, kind: KIND5, memo: MEMO5, chunks: CHUNKS5 } : null; }
  function stepInfo(n, key, table) { return own() && !base3(n) ? own()[key][n] : table[base3(n)]; }
  function kindOf(n) { return stepInfo(n, 'kind', STAGE_KIND); }
  function memoOf(n) { return stepInfo(n, 'memo', STAGE_MEMO); }
  function chunksOf(n) { return stepInfo(n, 'chunks', STAGE_CHUNKS); }
  function fullOf(n) { return stepInfo(n, 'full', STAGE_FULL); }
  function courseStages() {
    if (is4()) return courseStages4();
    if (!is5()) return stagesInfo();
    var W = nm('U'), Y = nm('D'), trio = ['Trío', C5.ALG.trio, 'Subir, apartar, bajar. El giro del medio puede ser U, U\' o U2 según dónde esté el hueco.', [3]], one = ['Una sola pieza', C5.ALG.one, 'Cuando solo falta una esquina del centro.', [3, 4]];
    var how = ['Pon arriba el centro que estás haciendo y busca piezas de su color en las otras caras.', 'Pon una de esas caras delante y gírala hasta que las piezas queden en la columna derecha del centro.', 'Gira la capa de arriba para que a la derecha no baje nada bueno.', 'Haz el trío: Rw sube la columna, el giro de arriba la aparta y Rw\' baja lo que sobra.', 'Completa primero la cruz del centro (las 4 piezas pegadas al centro fijo) y luego las 4 esquinas.', 'Si solo falta una esquina, usa el algoritmo de una sola pieza. Son los giros de tu algoritmo de aristas del 3x3 con los apóstrofos cambiados y dos capas a la vez.', 'Si las piezas están abajo, es lo mismo con Rw2 en lugar de Rw y Rw\'.'];
    var why = 'En el 5x5 solo el punto central de cada cara está fijo; las otras 8 piezas del centro se mueven. Da igual cuál va en cada hueco: basta con que las 9 sean del mismo color.';
    var s5 = [
      { n: 1, short: 'Centro ' + W, why: why, how: how, check: 'Las 9 pegatinas del centro de arriba son de color ' + W + '. Los bordes todavía no importan.', goal: 'Junta las 9 pegatinas del centro ' + W + '.', tip: '', algs: [trio, one], extra: centerPics },
      { n: 2, short: 'Centro ' + Y, why: why + ' El ' + Y + ' va justo enfrente del ' + W + '.', how: how, check: 'El centro ' + Y + ' está completo arriba y el ' + W + ' sigue completo abajo.', goal: 'Junta el centro ' + Y + ' sin estropear el ' + W + '.', tip: '', algs: [trio, one] },
      { n: 3, short: 'Centros de los lados', why: why + ' Cuando están los seis, cada cara ya tiene su color, como en un 3x3.', how: how, check: 'Los seis centros tienen las 9 pegatinas de su color.', goal: 'Completa los otros cuatro centros: ' + ['F', 'R', 'B', 'L'].map(nm).join(', ').replace(/, ([^,]*)$/, ' y $1') + '.', tip: '', algs: [trio, one] },
      { n: 4, short: 'Aristas', why: 'Cada arista del 5x5 son tres piezas: un centro y dos alas. Cuando las tres llevan los mismos colores y se mueven juntas, son como una arista del 3x3.', how: ['Elige una arista y busca un ala con sus mismos dos colores.', 'Con giros de fuera, lleva el centro delante a la derecha y el ala a otra arista vertical, a la altura del hueco.', 'Rebana con Uw (dos capas de arriba) o Dw (dos de abajo): el ala viaja hasta su centro.', 'Guarda la pareja arriba con R U\' R\'. Así baja otra arista que aún no está hecha.', 'Deshaz la rebanada: los centros se cierran y la pareja sigue junta.', 'Con las últimas, en vez de guardar, se voltea la arista en su sitio.'], check: 'Las 12 aristas tienen sus tres piezas iguales y los seis centros siguen enteros.', goal: 'Junta cada arista con sus dos alas: 12 aristas de tres piezas.', tip: '', algs: [['Rebanar y guardar', "Uw R U' R' Uw'", 'La rebanada puede ser Uw o Dw, en un sentido o en otro; el giro del medio también cambia.', [1, 3, 1]], ['Voltear la arista', C5.ALG.flip, 'Para las últimas, en lugar de R U\' R\'.', [3, 4]]], extra: edgePics },
      { n: 5, short: 'Paridad', why: 'Al juntar las piezas a veces queda una arista con las alas cambiadas entre sí. En un 3x3 es imposible, así que ningún algoritmo del 3x3 lo arregla.', how: ['Lleva la arista mala arriba delante.', 'Haz el algoritmo por partes, sin prisa. La x gira el cubo entero hacia ti.', 'Si te pierdes a mitad, compara con el 3D y deshaz movimiento a movimiento.'], check: 'Las 12 aristas están completas. Desde aquí tu 5x5 es un 3x3.', goal: 'Arregla la última arista, que tiene las dos alas cambiadas.', tip: '', algs: [['Paridad', C5.ALG.parity, 'Se hace una sola vez.']] }
    ];
    return s5.concat(stagesInfo().map(function (s) {
      var c = Object.assign({}, s, { n: s.n + C5.BASE });
      if (s.n === 1) c.extra = function () { return h('p', { class: 'hold', text: 'Tu 5x5 ya es un 3x3 grande: cada centro cuenta como una pieza y cada arista de tres piezas como una sola. Desde aquí gira solo las caras de fuera y usa tu método de siempre.' }); };
      return c;
    }));
  }
  function courseStages4() {
    var W = nm('U'), Y = nm('D'), G = nm('F'), R = nm('R');
    var trio = ['Trío', C4.ALG.trio, 'Subir, apartar, bajar. El giro del medio puede ser U, U\' o U2 según dónde esté el hueco.', [3]], one = ['Una sola pieza', C4.ALG.one, 'Cuando el trío se llevaría otra pieza buena.', [3, 4]];
    var how = ['Pon arriba el centro que estás haciendo y busca piezas de su color en las otras caras.', 'Pon una de esas caras delante y gírala hasta que la pieza, o la pareja, quede en la columna derecha del centro.', 'Gira la capa de arriba para que a la derecha no baje nada bueno.', 'Haz el trío: Rw sube la columna, el giro de arriba la aparta y Rw\' baja lo que sobra.', 'Lo más fácil es ir por parejas: primero dos piezas juntas y luego las otras dos.', 'Si el trío se llevaría una pieza buena, usa el algoritmo de una sola pieza.', 'Si las piezas están abajo, es lo mismo con Rw2 en lugar de Rw y Rw\'.'];
    var why = 'En el 4x4 ninguna pieza del centro está fija: cada centro son 4 piezas sueltas. Da igual cuál va en cada hueco: basta con que las 4 sean del mismo color.';
    var own4 = {
      1: { short: 'Centro ' + W, why: why, how: how, check: 'Las 4 pegatinas del centro de arriba son de color ' + W + '. Los bordes todavía no importan.', goal: 'Junta las 4 piezas del centro ' + W + '.', algs: [trio, one], extra: centerPics4 },
      2: { short: 'Centro ' + Y, why: why + ' El ' + Y + ' va justo enfrente del ' + W + '.', how: how, check: 'El centro ' + Y + ' está completo arriba y el ' + W + ' sigue completo abajo.', goal: 'Junta el centro ' + Y + ' en la cara de enfrente del ' + W + '.', algs: [trio, one] },
      3: { short: 'Centros de los lados', why: 'Aquí está la trampa del 4x4: como no hay centros fijos, el orden de los colores lo pones tú. Si dos centros quedan cambiados, no te enteras hasta el final. La referencia son las esquinas, que sí llevan los colores bien ordenados.', how: ['Con el ' + W + ' arriba y mirando el ' + G + ', los lados son: ' + R + ' a la derecha, ' + nm('B') + ' detrás y ' + nm('L') + ' a la izquierda.', 'Para comprobarlo, busca la esquina ' + W + '-' + G + '-' + R + ': si la miras con el ' + W + ' arriba y el ' + G + ' delante, el ' + R + ' queda a la derecha.'].concat(how), check: 'Los seis centros tienen sus 4 piezas. Con el ' + W + ' arriba y el ' + G + ' delante, el ' + R + ' está a la derecha.', goal: 'Completa los otros cuatro centros en su orden: ' + ['F', 'R', 'B', 'L'].map(nm).join(', ').replace(/, ([^,]*)$/, ' y $1') + ', dando la vuelta hacia la derecha.', algs: [trio, one], extra: orderPic },
      4: { short: 'Aristas', why: 'Cada arista del 4x4 son dos piezas iguales. Cuando están juntas y se mueven a la vez, son como una arista del 3x3.', how: ['Busca dos piezas con los mismos dos colores.', 'Con giros de fuera, lleva una delante a la derecha, en la mitad de abajo, y la otra a otra arista vertical, en la mitad de arriba.', 'Rebana con Uw (las dos capas de arriba): la pareja se junta delante a la derecha.', 'Guárdala arriba con R U\' R\'. Así baja otra arista que aún no está hecha.', 'Deshaz la rebanada: los centros se cierran y la pareja sigue junta.', 'Con las dos últimas no queda nada que bajar: se rebana, se voltea la de delante a la derecha y se deshace. Encajan las dos a la vez.'], check: 'Las 12 aristas tienen sus dos piezas iguales y los seis centros siguen enteros.', goal: 'Junta las 24 piezas de arista en 12 parejas.', algs: [['Rebanar y guardar', "Uw R U' R' Uw'", 'La rebanada puede ser Uw, Uw\' o Uw2; el giro del medio también cambia.', [1, 3, 1]], ['Las dos últimas', 'Uw ' + C4.ALG.flip + " Uw'", 'Rebanar, voltear y deshacer.', [1, 3, 4, 1]]], extra: edgePics4 },
      8: { short: 'Paridad (cruz)', why: 'En un 3x3 el número de aristas bien orientadas es siempre par. En el 4x4 cada arista son dos piezas y pueden haberse juntado del revés sin que se note hasta ahora. Ningún algoritmo del 3x3 lo arregla.', how: ['Cuenta las aristas con el ' + Y + ' arriba: si hay 0, 2 o 4, no hay paridad y sigues con la cruz de siempre.', 'Si hay 1 o 3, gira la capa de arriba hasta poner delante una arista del revés.', 'Haz el algoritmo por partes, sin prisa. La x gira el cubo entero hacia ti.', 'Si te pierdes a mitad, compara con el 3D y deshaz movimiento a movimiento.'], check: 'Arriba hay 2 o 4 aristas con el ' + Y + ' hacia arriba. Las dos primeras capas siguen hechas.', goal: 'Da la vuelta a una arista de arriba para que la cruz se pueda hacer.', algs: [['Paridad de la cruz', C4.ALG.parityCross, 'Se hace una sola vez.']], extra: parityPics },
      11: { short: 'Paridad (esquinas)', why: 'En un 3x3 no se pueden cambiar solo dos esquinas entre sí. En el 4x4 sí, porque las parejas de aristas pueden haber quedado cambiadas a la vez. Se cambian dos aristas y todo vuelve a ser como en un 3x3.', how: ['Con las aristas de arriba en su sitio, cuenta las esquinas que están en el suyo, aunque estén giradas.', 'Si hay 1 o 4, no hay paridad. Si hay 2, es paridad.', 'Si no hay ninguna, haz tu algoritmo de las esquinas y vuelve a contar.', 'Haz el algoritmo de la paridad con el ' + Y + ' arriba, desde cualquier lado.', 'Vuelve a colocar las aristas de arriba con el algoritmo del paso anterior.'], check: 'Las aristas de arriba coinciden con sus centros y ya no hay justo dos esquinas en su sitio.', goal: 'Arregla las dos esquinas cambiadas y recoloca las aristas de arriba.', algs: [['Paridad de las esquinas', C4.ALG.parityCorners, 'Todo medias vueltas. La vuelta es la ida al revés.'], ['Recolocar las aristas', CS.ALG.yellowEdges, 'El del paso anterior.', [4, 4]]] }
    };
    var s3 = stagesInfo();
    return range(C4.LAST).map(function (i) {
      var n = i + 1, b = base3(n), c = Object.assign({ tip: '' }, b ? s3[b - 1] : own4[n], { n: n });
      if (b === 1) c.extra = function () { return h('p', { class: 'hold', text: 'Tu 4x4 ya es un 3x3 grande: cada centro de 4 piezas cuenta como una y cada pareja de aristas como una sola. Desde aquí gira solo las caras de fuera y usa tu método de siempre. Si más adelante sale una paridad, te avisamos.' }); };
      return c;
    });
  }
  function centerPics4() {
    var W = dispColor('U'), off = '#6b6b6b', cells = function (on) { return range(4).map(function (i) { return on.indexOf(i) >= 0 ? W : off; }); };
    return minis([{ cols: 2, cells: cells([1]), cap: 'Una pieza' }, { cols: 2, cells: cells([1, 3]), cap: 'Una pareja' }, { cols: 2, cells: cells([0, 1, 2, 3]), cap: 'Centro hecho' }]);
  }
  function orderPic() { return minis([{ cols: 4, cells: ['L', 'F', 'R', 'B'].map(dispColor), cap: 'Vuelta con el ' + nm('U') + ' arriba' }]); }
  function edgePics4() {
    var a = dispColor('F'), b = dispColor('R'), d = dispColor('B');
    return minis([{ cols: 2, cells: [d, a, a, b], cap: 'Sueltas' }, { cols: 2, cells: [a, b, a, b], cap: 'Pareja hecha' }]);
  }
  function parityPics() {
    return h('div', { class: 'cases' }, h('div', { class: 'small kline', text: 'Si ves uno de estos dibujos, es paridad:' }),
      h('div', { class: 'topgrids' }, topGrid(maskOf('B'), 'Solo una'), topGrid(maskOf('BLR'), 'Tres')));
  }
  function minis(items) {
    return h('div', { class: 'topgrids' }, items.map(function (it) {
      return h('figure', { class: 'topgrid minip' }, h('div', { class: 'g', style: '--n:' + it.cols }, it.cells.map(function (c) { return h('i', { style: 'background:' + c }); })), h('figcaption', null, h('b', { text: it.cap })));
    }));
  }
  function centerPics() {
    var W = dispColor('U'), off = '#6b6b6b', cells = function (on) { return range(9).map(function (i) { return on.indexOf(i) >= 0 ? W : off; }); };
    return minis([{ cols: 3, cells: cells([4]), cap: 'Centro fijo' }, { cols: 3, cells: cells([1, 3, 4, 5, 7]), cap: '1º la cruz' }, { cols: 3, cells: cells([0, 1, 2, 3, 4, 5, 6, 7, 8]), cap: '2º las esquinas' }]);
  }
  function edgePics() {
    var a = dispColor('F'), b = dispColor('R'), c = dispColor('U'), d = dispColor('B');
    return minis([{ cols: 3, cells: [c, a, d, d, b, a], cap: 'Suelta: ala, centro, ala' }, { cols: 3, cells: [a, a, d, b, b, a], cap: 'Una pareja' }, { cols: 3, cells: [a, a, a, b, b, b], cap: 'Arista hecha' }]);
  }
  function planBig() {
    if (is4()) return h('ol', { class: 'how' }, ['Centros: las 4 pegatinas del medio de cada cara, del mismo color y en su orden.', 'Aristas: juntas las piezas de dos en dos.', 'Tu método del 3x3, el de siempre.', 'Y por el camino, dos arreglos que a veces hacen falta: las paridades.'].map(function (t) { return h('li', null, h('span', { text: t })); }));
    return h('ol', { class: 'how' }, ['Centros: las 9 pegatinas del medio de cada cara, del mismo color.', 'Aristas: juntas las tres piezas de cada una.', 'Paridad: un arreglo que a veces hace falta.', 'Y desde ahí, tu método del 3x3.'].map(function (t) { return h('li', null, h('span', { text: t })); }));
  }
  function algChunks(alg, n) {
    var t = alg.split(' '), sizes = (typeof n === 'number' ? chunksOf(n) : n) || [t.length], out = [], i = 0;
    sizes.forEach(function (k) { out.push(t.slice(i, i + k).join(' ')); i += k; });
    return h('span', { class: 'chunks' }, out.map(function (c) { return h('code', { text: c }); }));
  }
  function splitLead(text) {
    var m = /^(.{20,}?[.!?])\s+(.+)$/.exec(text || '');
    return m ? { lead: m[1], rest: m[2] } : { lead: text || '', rest: '' };
  }
  function algChips(alg) { return h('code', { text: alg }); }
  // dibujo de la cara de arriba (paso 4): solo centro y aristas, las esquinas no importan aquí
  function topGrid(mask, cap) {
    var cells = [];
    for (var i = 0; i < 9; i++) cells.push(h('i', { class: i % 2 === 1 || i === 4 ? (mask[i] ? 'y' : 'n') : 'c' }));
    return h('figure', { class: 'topgrid' }, h('div', { class: 'g' }, cells), h('figcaption', null, h('span', { class: 'front', text: 'delante' }), cap ? h('b', { text: cap }) : null));
  }
  function maskOf(keys) { var m = [], set = { B: 1, L: 3, R: 5, F: 7 }; for (var i = 0; i < 9; i++) m.push(i === 4); keys.split('').forEach(function (k) { m[set[k]] = true; }); return m; }
  function crossCases() {
    return h('div', { class: 'cases' },
      h('div', { class: 'small kline', text: 'Antes de aplicarlo, coloca el dibujo así (girando solo la capa de arriba):' }),
      h('div', { class: 'topgrids' }, topGrid(maskOf(''), 'Punto: da igual'), topGrid(maskOf('BL'), 'L: atrás a la izquierda'), topGrid(maskOf('LR'), 'Raya: horizontal')),
      h('p', { class: 'muted small', text: 'Por qué así: solo en esas posiciones el dibujo crece (punto → L → raya → cruz). Si pones la L en otro rincón se queda igual o sale una raya vertical, y una raya vertical vuelve a ser un punto.' }));
  }

  function buildLearn() {
    var E = eng(), LAST = lastStep();
    var res = A.result, lessons = res.lessons, stages = courseStages();
    var L = { li: 0, mi: 0, busy: false, playing: false, speed: 1, auto: false, revealed: {}, open: {}, state: lessons.length ? lessons[0].before.slice() : res.finalState.slice() };
    var stageTabs = h('nav', { class: 'stepper', 'aria-label': 'Pasos' });
    var scene = h('div', { class: 'scene', style: '--n:' + size() });
    var caption = h('div', { class: 'sr', 'aria-live': 'polite' });
    var cube = new Cube3D(scene, E);
    var lblBtn = h('button', { 'aria-label': 'Mostrar letras de las caras', title: 'Letras de las caras', onclick: function () { cube.setLabels(!cube.labels); lblBtn.classList.toggle('on', cube.labels); } }, 'ABC');
    var pinBtn = h('button', { 'aria-label': 'Fijar el cubo arriba', title: 'Fijar el cubo arriba', 'aria-pressed': 'true', class: 'pinb', onclick: function () { setPin(!pinned); } }, ico('pin'));
    var pinned = true;
    function setPin(v) {
      pinned = v; stage.classList.toggle('pin', v); pinBtn.classList.toggle('on', v); pinBtn.setAttribute('aria-pressed', String(v));
    }
    var tools = h('div', { class: 'tools' },
      pinBtn,
      h('button', { 'aria-label': 'Ver por detrás', title: 'Ver por detrás', onclick: function () { cube.ry += 180; cube.applyView(); } }, ico('behind')),
      h('button', { 'aria-label': 'Vista inicial', title: 'Vista inicial', onclick: function () { cube.rx = -26; cube.ry = -38; cube.applyView(); } }, ico('home3d')),
      lblBtn);
    var stage = h('div', { class: 'stage3d' }, scene, tools, caption);
    setPin(true);
    // girar la vista arrastrando
    (function () {
      var down = null;
      scene.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; scene.setPointerCapture(e.pointerId); });
      scene.addEventListener('pointermove', function (e) { if (!down) return; cube.ry += (e.clientX - down[0]) * 0.6; cube.rx = Math.max(-85, Math.min(85, cube.rx - (e.clientY - down[1]) * 0.6)); down = [e.clientX, e.clientY]; cube.applyView(); });
      var end = function () { down = null; }; scene.addEventListener('pointerup', end); scene.addEventListener('pointercancel', end);
    })();

    // Lo que toca ahora vive en .dock y no se vuelve a crear: así el foco no se pierde entre movimientos.
    var lessonBox = h('section', { class: 'lesson' }), folds = h('div', { class: 'folds' });
    var nowBox = h('div', { class: 'plain nowbox' }), goBtn = h('button', { class: 'btn primary go', type: 'button', onclick: function () { stop(); L.go(); } });
    var playIco = h('span', { class: 'row' }), playTxt = h('span');
    var playBtn = h('button', { class: 'btn', type: 'button', 'aria-label': 'Reproducir' }, playIco, playTxt);
    var undoBtn = h('button', { class: 'btn', type: 'button', 'aria-label': 'Deshacer el último movimiento', onclick: function () { stop(); stepBack(); } }, ico('undo'), 'Deshacer');
    var prevBtn = h('button', { class: 'btn', type: 'button', 'aria-label': 'Lección anterior', title: 'Lección anterior', onclick: function () { stop(); gotoLesson(L.li - 1); } }, ico('prevL'));
    var nextBtn = h('button', { class: 'btn', type: 'button', 'aria-label': 'Lección siguiente', title: 'Lección siguiente', onclick: function () { stop(); gotoLesson(L.li + 1); } }, ico('nextL'));
    var dock = h('section', { class: 'dock', 'aria-label': 'Ahora toca' }, nowBox, goBtn, h('div', { class: 'sec' }, prevBtn, undoBtn, playBtn, nextBtn));
    var speed = h('input', { type: 'range', id: 'speed', 'data-fk': 'speed', min: '0.5', max: '3', step: '0.25', value: '1', 'aria-label': 'Velocidad' });
    speed.addEventListener('input', function () { L.speed = parseFloat(speed.value); });
    var autoCb = h('input', { type: 'checkbox', id: 'auto', 'data-fk': 'auto' });
    autoCb.addEventListener('change', function () { L.auto = autoCb.checked; renderLesson(); });
    var opts = h('div', { class: 'opts' },
      h('label', { for: 'speed' }, 'Velocidad ', speed),
      h('label', { for: 'auto' }, autoCb, 'Modo reto: oculta los movimientos'));

    var notation = h('details', null, h('summary', { text: 'Cómo leer los movimientos' }),
      h('div', { class: 'body' },
        h('p', { text: 'Cada letra es una cara vista de frente. Sin nada: un cuarto de vuelta en sentido horario. Con apóstrofo (R\'): al revés. Con 2 (R2): media vuelta.' }),
        h('div', { class: 'notation' }, ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', 'x2', 'y'].concat(is4() ? ['Rw', "Rw'", 'Rw2', 'Lw', 'Uw', "Uw'"] : is5() ? ['Rw', "Rw'", 'Lw', 'Uw', 'Dw', "3Rw'"] : []).reduce(function (a, t) { a.push(h('code', { text: t }), h('span', { text: moveShort(t) })); return a; }, [])),
        isBig() ? h('p', { class: 'muted small', text: 'La w significa «ancho»: giras a la vez la cara de fuera y la capa de al lado.' + (is5() ? ' Con un 3 delante giras tres capas.' : '') }) : null,
        h('p', { class: 'muted small', text: 'Las letras en cursiva (x, y) giran el cubo entero: tu cubo cambia de postura pero no de mezcla.' })));
    var cheat = h('details', null, h('summary', { text: 'Chuleta de los ' + LAST + ' pasos' }),
      h('div', { class: 'body' }, stages.map(function (s) {
        return h('div', { class: 'alg' }, h('b', { text: s.n + '. ' + s.short }), h('span', { class: 'muted', text: s.goal }),
          s.algs.map(function (a) { return h('div', null, h('span', { class: 'small', text: a[0] + ': ' }), algChips(a[1])); }));
      })));
    var moreBody = h('div', { class: 'body' });
    var more = h('details', { class: 'more' }, h('summary', { text: 'Ayuda y ajustes', 'data-fk': 'f-more' }), moreBody);
    var learnWrap = [stageTabs, stage, dock, lessonBox, folds];
    learnWrap.forEach(function (e) { app.appendChild(e); });

    /* --- lógica --- */
    function groupBounds(l) { var out = [], at = 0; l.groups.forEach(function (g) { out.push({ g: g, from: at, to: at + g.moves.length }); at += g.moves.length; }); return out; }
    function buildTabs() {
      clear(stageTabs);
      var cur = lessons[L.li] ? lessons[L.li].stage : LAST + 1, kind = kindOf(cur);
      stageTabs.appendChild(h('div', { class: 'st-top' },
        h('span', { class: 'st-num', text: cur <= LAST ? 'Paso ' + cur + ' de ' + LAST + (isBig() && base3(cur) ? ' · paso ' + base3(cur) + ' del 3x3' : '') : 'Terminado' }),
        kind ? h('span', { class: 'tag ' + kind.cls, text: kind.tag }) : null));
      stageTabs.appendChild(h('div', { class: 'st-name', text: cur <= LAST ? fullOf(cur) : '¡Cubo resuelto!' }));
      var bar = h('div', { class: 'st-bar' });
      stages.forEach(function (s) {
        var first = lessons.findIndex(function (l) { return l.stage === s.n; });
        var cls = s.n === cur ? 'cur' : (s.n < cur ? 'done' : '');
        var b = h('button', { type: 'button', class: cls, 'aria-label': 'Ir al paso ' + s.n + ': ' + fullOf(s.n), 'aria-current': s.n === cur ? 'step' : 'false', 'data-fk': 'st' + s.n, onclick: function () { if (first >= 0) { stop(); gotoLesson(first); } } });
        if (first < 0) { b.disabled = true; if (s.n > cur) b.className = 'skip'; b.setAttribute('aria-label', 'Paso ' + s.n + ': ' + fullOf(s.n) + ' (no hace falta)'); }
        bar.appendChild(b);
      });
      stageTabs.appendChild(bar);
    }
    function setCaption(tok) { caption.textContent = tok ? tok + ' · ' + moveShort(tok) : ''; }
    function renderCube() { var l = lessons[L.li]; cube.setState(L.state, l ? l.focus : [], l && l.hl ? E.track(l.hl, l.moves.slice(0, L.mi)) : null); }
    // desplegable que recuerda si estaba abierto al pasar de movimiento
    function fold(key, title, kids) {
      var d = h('details', { class: key }, h('summary', { text: title, 'data-fk': 'f-' + key }), h('div', { class: 'body' }, kids));
      if (L.open[key]) d.setAttribute('open', '');
      d.addEventListener('toggle', function () { L.open[key] = d.open; });
      return d;
    }
    function setGo(text, fn) { goBtn.textContent = text; L.go = fn; }
    function renderLesson() { keepFocus(paintLesson); }
    function paintLesson() {
      var l = lessons[L.li];
      clear(lessonBox); clear(folds); clear(moreBody); clear(nowBox);
      buildTabs();
      dock.classList.toggle('hidden', !l); folds.classList.toggle('hidden', !l);
      if (!l) {
        lessonBox.className = 'card lesson done-card';
        var again = h('button', { class: 'btn primary', 'data-fk': 'again', onclick: function () { gotoLesson(0); goBtn.focus({ preventScroll: true }); } }, 'Repasar desde el principio');
        lessonBox.appendChild(h('h2', { text: '¡Cubo resuelto!' }));
        lessonBox.appendChild(h('p', { class: 'muted', text: res.totalMoves + ' movimientos en total. Ahora intenta repetirlo sin la app: usa el modo reto y la chuleta.' }));
        lessonBox.appendChild(h('div', { class: 'row' }, again,
          h('button', { class: 'btn', onclick: function () { A.cap = emptyCap(); go('intro'); } }, 'Otro cubo')));
        setCaption(''); renderCube(); saveProgress(null); again.focus({ preventScroll: true });
        return;
      }
      lessonBox.className = 'lesson';
      var s = stages[l.stage - 1], n = l.moves.length, isLast = L.li + 1 >= lessons.length;
      var si = lessons.filter(function (x) { return x.stage === l.stage; }), pos = si.indexOf(l) + 1;
      var hidden = L.auto && !L.revealed[L.li] && n, bounds = groupBounds(l), bi = bounds.length - 1, k, why = '';
      for (k = 0; k < bounds.length; k++) if (L.mi < bounds[k].to) { bi = k; break; }
      var cg = bounds[bi], fin = L.mi >= n;

      // 1 · lo que toca ahora
      dock.classList.toggle('coach', !!n && !hidden);
      if (hidden) {
        nowBox.appendChild(h('div', { class: 'lbl', text: 'Modo reto' }));
        nowBox.appendChild(h('p', { class: 'tipline', text: 'Prueba a hacerlo con tu cubo antes de mirar. Las piezas que importan llevan un anillo en el cubo 3D.' }));
        setGo('Ver los movimientos', function () { L.revealed[L.li] = true; renderLesson(); });
      } else if (!n) {
        nowBox.appendChild(h('p', { class: 'tipline', text: 'En esta lección no hay movimientos: es solo para que veas lo que ya tienes bien.' }));
        setGo(isLast ? 'Terminar' : 'Siguiente lección', function () { gotoLesson(L.li + 1); });
      } else if (!fin) {
        var tok = l.moves[L.mi], inb = L.mi - cg.from, gm = cg.g.moves;
        nowBox.appendChild(h('div', null,
          h('div', { class: 'kicker', text: 'Bloque ' + (bi + 1) + ' de ' + bounds.length + ' · movimiento ' + (inb + 1) + ' de ' + gm.length + (inb + 1 < gm.length ? ' · después ' + gm[inb + 1] : '') }),
          h('div', { class: 'lbl', text: cg.g.label })));
        nowBox.appendChild(h('div', { class: 'now' }, h('span', { class: 'bigmove' + (tok.length > 2 ? ' long' : ''), text: tok }), h('span', { class: 'howmove', text: moveHow(tok) })));
        if (inb === 0 && bi > 0) nowBox.appendChild(h('div', { class: 'tipline', text: 'Compara con el 3D antes de seguir.' }));
        why = cg.g.why || '';
        setGo('Hacer este movimiento', function () { stepFwd(); });
      } else {
        var lastOfStage = isLast || lessons[L.li + 1].stage !== l.stage;
        nowBox.appendChild(h('div', null, h('div', { class: 'kicker', text: 'Lección terminada' }), h('div', { class: 'lbl', text: 'Compara tu cubo con el 3D.' })));
        nowBox.appendChild(h('div', { class: 'tipline', text: lastOfStage ? ('Así debe quedar al acabar este paso: ' + s.check) : 'Esta pieza ya está en su sitio. Si tu cubo no coincide con el 3D, pulsa Deshacer y repite los movimientos más despacio.' }));
        setGo(isLast ? 'Terminar' : 'Siguiente lección', function () { gotoLesson(L.li + 1); });
      }
      undoBtn.disabled = !L.li && !L.mi; prevBtn.disabled = !L.li; playBtn.disabled = !n || !!hidden;

      // 2 · la lección, en una frase
      var open = L.textOpen !== false, sp = splitLead(l.text);
      lessonBox.appendChild(h('button', { class: 'lhead', type: 'button', 'data-fk': 'lhead', 'aria-expanded': String(open), 'aria-label': (open ? 'Ocultar' : 'Mostrar') + ' la descripción de la lección: ' + l.title, onclick: function () { L.textOpen = !open; renderLesson(); } },
        h('span', { class: 'ltxt' }, h('span', { class: 'kicker', text: 'Lección ' + pos + ' de ' + si.length }), h('span', { class: 'ltitle', text: l.title })), ico('down')));
      if (open) lessonBox.appendChild(h('p', { class: 'lead', text: sp.lead }));
      if (l.top && L.mi === 0) {
        var same = l.top.now.join() === l.top.placed.join();
        lessonBox.appendChild(h('div', { class: 'topgrids' },
          topGrid(l.top.now, 'Lo que ves: ' + l.top.shape),
          same ? null : h('span', { class: 'arrow' }, ico('arrow')),
          same ? null : topGrid(l.top.placed, 'Colócalo así')));
      }

      // 3 · todo lo demás, plegado
      if ((open && sp.rest) || why) folds.appendChild(fold('moredet', 'Más detalle', [open && sp.rest ? h('p', { text: sp.rest }) : null, why ? h('p', { text: why }) : null]));
      var kd = kindOf(s.n);
      folds.appendChild(fold('stageinfo', 'Qué se hace en este paso', [
        h('p', { class: 'goal', text: s.goal }), h('p', { text: kd.line }), h('p', { class: 'muted', text: memoOf(s.n) || s.tip })
      ].concat(s.algs.map(function (a) { return h('div', { class: 'alg' }, h('span', { text: a[0] }), algChunks(a[1], a[3] || s.n), a[2] ? h('span', { class: 'muted', text: a[2] }) : null); }),
        [base3(s.n) === 4 ? crossCases() : null, s.extra ? s.extra() : null])));
      folds.appendChild(fold('whybox', 'Entender el porqué', [
        h('div', null, h('b', { text: 'Por qué: ' }), s.why),
        h('div', null, h('b', { text: 'Cómo lo consigues:' }), h('ul', null, s.how.map(function (x) { return h('li', { text: x }); }))),
        h('div', null, h('b', { text: 'Cómo debe quedar: ' }), s.check)]));
      if (n && !hidden) {
        var idx = 0, groups = h('div', { class: 'groups' });
        l.groups.forEach(function (g) {
          var from = idx, chips = h('div', { class: 'chips' });
          g.moves.forEach(function (t, j) {
            var gi = from + j, st = gi < L.mi ? ' done' : (gi === L.mi ? ' cur' : '');
            chips.appendChild(h('button', { class: 'chip' + st + (/^[xyz]/.test(t) ? ' whole' : ''), 'aria-label': 'Ir al movimiento ' + (gi + 1) + ': ' + t, 'data-fk': 'mv' + gi, onclick: function () { stop(); jumpTo(L.li, gi); } }, t));
          });
          idx += g.moves.length;
          groups.appendChild(h('div', { class: 'grp' + (L.mi >= from && L.mi < idx ? ' cur' : '') }, h('div', { class: 'lbl', text: g.label }), chips));
        });
        folds.appendChild(fold('allmoves', 'Ver todos los movimientos de esta lección', [groups]));
      }
      var b3 = base3(l.stage), lvl = A.levels[b3] !== false; // solo los pasos del 3x3 tienen dos niveles
      if (b3) moreBody.appendChild(h('div', { class: 'levelrow' },
        h('span', { class: 'muted small', text: 'Nivel de este paso: ' + (lvl ? 'para aprender' : 'rápido') }),
        h('button', { class: 'btn small', type: 'button', 'data-fk': 'lvl', onclick: function () { setLevel(b3, !lvl); } }, lvl ? 'Ya lo domino: método más rápido' : 'Volver al método para aprender')));
      moreBody.appendChild(opts); moreBody.appendChild(notation); moreBody.appendChild(cheat);
      folds.appendChild(more);
      setCaption(l.moves[L.mi] || '');
      renderCube();
      saveProgress(l, L.li, L.mi);
    }
    function toColors() {
      stop();
      if (L.busy) { setTimeout(toColors, 60); return; } // que acabe el giro en curso
      if (A.screen !== 'learn' || A.toColors !== toColors) return;
      if (!lessons[L.li]) go('review'); else openFix(L.state, L.li, L.mi);
    }
    A.toColors = toColors;
    function setLevel(n, learn) {
      stop();
      var prev = A.levels[n]; A.levels[n] = learn; A.marks[n] = !learn; if (learn) delete A.marks[n];
      var r2 = E.solve(A.state, { names: A.names, levels: A.levels });
      if (!r2.ok) { A.levels[n] = prev; return; }
      saveMarks();
      A.result = res = r2; lessons = res.lessons; stages = courseStages(); L.revealed = {};
      var sn = from3(n), first = lessons.findIndex(function (x) { return x.stage === sn; });
      if (first < 0) first = lessons.findIndex(function (x) { return x.stage > sn; });
      if (first < 0) gotoLesson(lessons.length); else jumpTo(first, 0);
    }
    function jumpTo(li, mi) {
      var l = lessons[li]; if (!l) return;
      L.li = li; L.mi = mi; L.state = E.applyAlg(l.before, l.moves.slice(0, mi));
      renderLesson();
    }
    // en pantallas bajas la cabecera empujaría el cubo debajo de la acción: se empieza con el cubo arriba del todo
    function topPos() {
      if (dock.classList.contains('hidden') || getComputedStyle(dock).position !== 'sticky' || !pinned) return 0;
      var y = stage.parentNode.offsetTop, e = stageTabs.offsetTop + stageTabs.offsetHeight;
      return innerHeight - dock.offsetHeight - 12 < e + 16 + stage.offsetHeight ? e + 8 - y : 0;
    }
    function gotoLesson(li) {
      if (li < 0) li = 0;
      if (li >= lessons.length) { L.li = lessons.length; L.mi = 0; L.state = res.finalState.slice(); renderLesson(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      jumpTo(li, 0);
      window.scrollTo({ top: topPos(), behavior: 'smooth' });
    }
    function ms() { return Math.round(480 / L.speed); }
    async function stepFwd() {
      if (L.busy) return false;
      var l = lessons[L.li]; if (!l) return false;
      if (L.mi >= l.moves.length) { if (L.li + 1 <= lessons.length) gotoLesson(L.li + 1); return false; }
      L.busy = true;
      var t = l.moves[L.mi]; setCaption(t);
      await cube.move(t, ms());
      L.state = E.applyMove(L.state, t); L.mi++;
      L.busy = false; renderLesson();
      return L.mi < l.moves.length;
    }
    async function stepBack() {
      if (L.busy) return;
      var l = lessons[L.li];
      if (!l || L.mi === 0) { if (L.li > 0) { var pl = lessons[L.li - 1]; jumpTo(L.li - 1, pl.moves.length); } return; }
      L.busy = true;
      var t = l.moves[L.mi - 1], inv = E.invertToken(t); setCaption(inv);
      await cube.move(inv, ms());
      L.state = E.applyMove(L.state, inv); L.mi--;
      L.busy = false; renderLesson();
    }
    function setPlay(on) {
      L.playing = on;
      clear(playIco); playIco.appendChild(ico(on ? 'pause' : 'play')); playTxt.textContent = on ? 'Pausa' : 'Ver bloque';
      playBtn.setAttribute('aria-label', on ? 'Pausa' : 'Reproducir');
    }
    function stop() { setPlay(false); }
    async function play() {
      var l = lessons[L.li]; if (!l) return;
      if (L.mi >= l.moves.length) { if (L.li + 1 < lessons.length) gotoLesson(L.li + 1); else return; }
      setPlay(true);
      while (L.playing) {
        var more = await stepFwd();
        if (!more) break;
        if (groupBounds(l).some(function (b) { return b.to === L.mi; })) break; // pausa al final de cada bloque
        await new Promise(function (r) { setTimeout(r, 120 / L.speed); });
      }
      setPlay(false);
    }
    setPlay(false); A.leave = stop;
    playBtn.addEventListener('click', function () { if (L.playing) stop(); else play(); });
    if (A.resume && lessons[A.resume.li]) jumpTo(A.resume.li, Math.min(A.resume.mi, lessons[A.resume.li].moves.length)); else renderLesson();
    A.resume = null; A.top = topPos;
  }

  /* ------------------------------------------------- tele, teclado y mando */
  var booted = false;
  function isTV() { return document.documentElement.classList.contains('tv'); }
  function setTV(on, auto) {
    var r = document.documentElement;
    r.classList.toggle('tv', on);
    if (on) r.setAttribute('data-theme', 'dark'); else r.removeAttribute('data-theme');
    if (!auto) try { localStorage.setItem('cubotutor.tv', on ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
  }
  (function () {
    var saved = null; try { saved = localStorage.getItem('cubotutor.tv'); } catch (e) { /* sin almacenamiento */ }
    var ua = /SMART-?TV|SmartTV|Tizen.*TV|Web0S|webOS\.TV|BRAVIA|GoogleTV|Android TV|\bAFT[A-Z]|CrKey|HbbTV|NetCast|Viera/i.test(navigator.userAgent);
    if (saved === '1' || (saved === null && ua)) setTV(true, true);
  })();
  // Flechas: el foco va al control más cercano en esa dirección. Si no hay ninguno a mano, la página se desplaza como siempre.
  document.addEventListener('keydown', function (e) {
    var dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var a = document.activeElement, pop = document.querySelector('.pwa-install.on'), root = pop || app;
    if (a && a.type === 'range' && dir[0]) return; // izquierda y derecha cambian el valor
    var list = Array.prototype.filter.call(root.querySelectorAll('button:not(:disabled), summary, input:not(.hidden)'), function (el) { return el !== a && el.getClientRects().length && (!el.checkVisibility || el.checkVisibility()); });
    if (!a || !root.contains(a) || !/^(BUTTON|SUMMARY|INPUT)$/.test(a.tagName)) {
      if (!isTV() && (!a || a === document.body)) return; // con ratón, las flechas siguen desplazando la página
      var first = root.querySelector('.dock .go, .pcard.last, .btn.primary:not(:disabled)') || list[0];
      if (first) { e.preventDefault(); first.focus(); }
      return;
    }
    var r = a.getBoundingClientRect(), best = null, bd = 1e9;
    list.forEach(function (el) {
      var q = el.getBoundingClientRect(), gap, off;
      if (dir[0]) { gap = dir[0] > 0 ? q.left - r.right : r.left - q.right; off = Math.max(0, q.top - r.bottom, r.top - q.bottom); if (dir[0] > 0 ? q.left < r.right - 6 : q.right > r.left + 6) return; }
      else { gap = dir[1] > 0 ? q.top - r.bottom : r.top - q.bottom; off = Math.max(0, q.left - r.right, r.left - q.right); if (dir[1] > 0 ? q.top < r.bottom - 6 : q.bottom > r.top + 6) return; }
      var mid = dir[0] ? Math.abs(q.top + q.bottom - r.top - r.bottom) / 2 : Math.abs(q.left + q.right - r.left - r.right) / 2;
      var d = Math.max(0, gap) + off * 3 + mid * .15;
      if (d < bd) { bd = d; best = el; }
    });
    if (!best) return;
    var b = best.getBoundingClientRect();
    if (b.top > innerHeight * 1.5 || b.bottom < -innerHeight * .5) return;
    e.preventDefault(); best.focus({ preventScroll: true });
    best.scrollIntoView({ block: 'nearest' });
  });

  /* ------------------------------------------------- persistencia ligera */
  function saveHot() {
    try {
      var hot = window.claude && window.claude.hot;
      if (hot && hot.snapshot) hot.snapshot(function () { return { screen: A.screen === 'learn' ? 'review' : A.screen, state: A.state ? A.state.join('') : null, names: A.names, photos: A.fromPhotos, puzzle: A.puzzle }; });
    } catch (e) { /* sin persistencia */ }
  }
  // Se guarda por dónde vas en cada cubo para poder seguir otro día.
  function progKey() { return 'cubotutor.progress' + size(); }
  function saveProgress(l, li, mi, force) {
    try {
      if (!l) localStorage.removeItem(progKey());
      else if (li || mi || force) localStorage.setItem(progKey(), JSON.stringify({ state: A.state.join(''), names: A.names, levels: A.levels, li: li, mi: mi, stage: l.stage }));
    } catch (e) { /* sin almacenamiento */ }
  }
  function loadProgress() {
    try {
      var p = JSON.parse(localStorage.getItem(progKey()) || 'null');
      return p && p.state && p.state.length === 6 * size() * size() && p.stage >= 1 && p.stage <= lastStep() && eng().validate(p.state.split('')).ok ? p : null;
    } catch (e) { return null; }
  }
  function resumeProgress(p) {
    A.state = p.state.split(''); A.names = p.names || A.names; A.levels = p.levels || levelsFromMode(); A.fromPhotos = false;
    var res = eng().solve(A.state, { names: A.names, levels: A.levels });
    if (!res.ok) { saveProgress(null); go('intro'); return; }
    A.result = res; A.resume = { li: p.li, mi: p.mi }; go('learn');
  }
  function boot(data) {
    try {
      if (data && data.state && { 54: 1, 96: 1, 150: 1 }[data.state.length]) {
        A.puzzle = { 54: '3x3', 96: '4x4', 150: '5x5' }[data.state.length];
        A.state = data.state.split(''); A.names = data.names || A.names; A.fromPhotos = !!data.photos;
        go('review'); return;
      }
    } catch (e) { /* ignora */ }
    go('home');
  }
  window.__cubo = { A: A, go: go, PUZZLES: PUZZLES, classify: classify, colorNameOf: colorNameOf, Cube3D: Cube3D, C4: C4, C5: C5, eng: eng, moveHow: moveHow };
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(function (d) { boot(d); });
  else boot(null);
  booted = true;
  if (isTV()) { var f0 = app.querySelector('.pcard.last, .btn.primary'); if (f0) f0.focus(); }
})();
