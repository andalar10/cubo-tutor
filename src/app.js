/* Cubo Tutor — interfaz: fotos → colores → tutor 3D. Requiere window.CuboSolver. */
(function () {
  'use strict';
  var CS = window.CuboSolver;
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
    result: null
  };
  function loadMarks() { try { return JSON.parse(localStorage.getItem('cubotutor.fast') || '{}') || {}; } catch (e) { return {}; } }
  function saveMarks() { try { localStorage.setItem('cubotutor.fast', JSON.stringify(A.marks)); } catch (e) { /* sin almacenamiento */ } }
  A.marks = loadMarks();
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

  // 54 muestras RGB -> estado de letras (cada color toma la letra de la cara cuyo centro tiene ese color)
  function classify(samples) {
    var pts = [], f, k, i, c;
    for (f = 0; f < 6; f++) for (k = 0; k < 9; k++) { var s = samples[f][k]; pts.push(rgb2lab(s.r, s.g, s.b)); }
    var protos = [];
    for (f = 0; f < 6; f++) protos.push(pts[f * 9 + 4].slice());
    var assign = [];
    for (var iter = 0; iter < 6; iter++) {
      var pairs = [], cnt = [8, 8, 8, 8, 8, 8];
      for (i = 0; i < 54; i++) if (i % 9 !== 4) for (c = 0; c < 6; c++) pairs.push([labDist(pts[i], protos[c]), i, c]);
      pairs.sort(function (a, b) { return a[0] - b[0]; });
      assign = [];
      for (i = 0; i < 54; i++) if (i % 9 === 4) assign[i] = (i / 9) | 0;
      pairs.forEach(function (p) { if (assign[p[1]] === undefined && cnt[p[2]] > 0) { assign[p[1]] = p[2]; cnt[p[2]]--; } });
      for (c = 0; c < 6; c++) {
        var sum = [0, 0, 0], n = 0;
        for (i = 0; i < 54; i++) if (assign[i] === c) { sum[0] += pts[i][0]; sum[1] += pts[i][1]; sum[2] += pts[i][2]; n++; }
        protos[c] = [sum[0] / n, sum[1] / n, sum[2] / n];
      }
    }
    var st = [], names = {}, used = {}, dup = false;
    for (i = 0; i < 54; i++) st.push(FACES[assign[i]]);
    for (f = 0; f < 6; f++) {
      var nmv = colorNameOf(samples[f][4]);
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
    var cen = list.map(function (s) { return rgb2lab(s[4].r, s[4].g, s[4].b); }), i, j;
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
    var arr = arrangeSamples(cap.samples.slice(0, 6));
    if (arr.dup) return 'Dos fotos tienen el centro del mismo color (' + colorNameOf(cap.samples[arr.dup[0]][4]) + '). Parece que una cara está repetida y falta otra: cambia una de ellas.';
    var r = classify(arr.samples), fix = CS.autoFixBest(r.state);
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
    var lab = { capture: '1 Fotos', review: '2 Colores', learn: '3 Aprende' };
    var idx = SCREENS.indexOf(A.screen);
    return h('div', { class: 'top' },
      h('div', { class: 'brand' }, h('i', null, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return h('b', { style: 'background:' + ['#f5f5f0', '#d62a1f', '#1da252', '#f7cf1e', '#f58220', '#1f5fd1', '#f5f5f0', '#1da252', '#d62a1f'][n - 1] }); })), 'Cubo Tutor'),
      idx >= 0 && A.screen !== 'learn' ? h('div', { class: 'steps' }, SCREENS.map(function (s, i) { return h('span', { class: i === idx ? 'on' : (i < idx ? 'done' : '') }, lab[s]); })) : null);
  }
  function go(screen) {
    A.screen = screen;
    clear(app);
    app.appendChild(header());
    if (screen === 'home') buildHome();
    else if (screen === 'intro') buildIntro();
    else if (screen === 'capture') buildCapture();
    else if (screen === 'review') buildReview();
    else if (screen === 'learn') buildLearn();
    window.scrollTo(0, 0);
    saveHot();
  }

  /* ------------------------------------------------- menú: elegir el cubo */
  // Catálogo de cubos. Para añadir uno nuevo: ponerlo aquí con ready: true y su pantalla de inicio en PUZZLE_INTRO.
  var PUZZLES = [
    { id: '3x3', name: 'Cubo 3x3', sub: 'El clásico de Rubik. Método por capas en 7 pasos.', shape: 'grid', n: 3, ready: true },
    { id: '2x2', name: 'Cubo 2x2', sub: 'Mini cubo: solo esquinas. Ideal para empezar.', shape: 'grid', n: 2, ready: false },
    { id: '4x4', name: 'Cubo 4x4', sub: 'La Venganza de Rubik: centros, aristas y paridades.', shape: 'grid', n: 4, ready: false },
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
    A.puzzle = p.id; savePuzzle(); go('intro');
  }
  function buildHome() {
    app.appendChild(h('section', { class: 'card hero' },
      h('h1', { text: '¿Qué cubo quieres resolver?' }),
      h('p', { class: 'muted', text: 'Elige tu puzle. Te enseñamos a resolverlo paso a paso, con tu propio cubo en la mano.' })));
    app.appendChild(h('div', { class: 'pgrid' }, PUZZLES.map(function (p) {
      return h('button', { class: 'pcard' + (p.ready ? '' : ' soon') + (p.id === A.puzzle && p.ready ? ' last' : ''), type: 'button', disabled: !p.ready, 'aria-label': p.name + (p.ready ? '' : ' (próximamente)'), 'data-puzzle': p.id, onclick: function () { choosePuzzle(p); } },
        puzzleIcon(p),
        h('span', { class: 'pname', text: p.name }),
        h('span', { class: 'psub', text: p.sub }),
        h('span', { class: 'ptag' + (p.ready ? ' ok' : ''), text: p.ready ? 'Disponible' : 'Próximamente' }));
    })));
    installCard();
  }

  /* ------------------------------------------------------------------ intro */
  // El aviso de instalación vive en install-prompt.js (PWAInstall); aquí solo la tarjeta de la portada.
  if (window.PWAInstall) PWAInstall.onChange(function () { if (A.screen === 'intro' || A.screen === 'home') go(A.screen); });
  function installCard() {
    if (window.PWAInstall && PWAInstall.canInstall()) app.appendChild(h('section', { class: 'card' },
      h('h3', { text: 'Instalar' }),
      h('p', { class: 'muted', text: 'Ponla en la pantalla de inicio y úsala como una app, también sin conexión.' }),
      h('button', { class: 'btn primary', onclick: function () { PWAInstall.open(); } }, 'Instalar Cubo Tutor')));
  }
  function buildIntro() {
    var pz = puzzleById(A.puzzle) || PUZZLES[0];
    app.appendChild(h('div', { class: 'pchosen' },
      puzzleIcon(pz), h('span', { text: pz.name }),
      h('button', { class: 'btn sm ghost', type: 'button', onclick: function () { go('home'); } }, 'Cambiar de cubo')));
    app.appendChild(h('section', { class: 'card hero' },
      h('h1', { text: 'Aprende a resolver el cubo 3x3 tú solo' }),
      h('p', { class: 'muted', text: 'Fotografía tu cubo, la app lee los colores y te enseña el método por capas en 7 pasos, con el cubo en 3D y cada movimiento explicado.' }),
      h('ol', { class: 'how' },
        h('li', null, h('span', { text: 'Haces 6 fotos, una por cada cara, en el orden que quieras. La app reconoce cada cara y su giro sola.' })),
        h('li', null, h('span', { text: 'Compruebas los colores y corriges los que se hayan leído mal.' })),
        h('li', null, h('span', { text: 'Sigues los pasos en la pantalla mientras mueves tu cubo real. Tú decides el ritmo.' }))),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary grow', onclick: function () { A.fromPhotos = true; go('capture'); } }, 'Empezar con fotos'),
        h('button', { class: 'btn grow', onclick: function () { A.fromPhotos = false; A.names = Object.assign({}, CS.NAMES_DEFAULT); A.state = CS.solvedState(); go('review'); } }, 'Poner los colores a mano'))));
    app.appendChild(h('section', { class: 'card' },
      h('h3', { text: 'Probar sin cubo' }),
      h('p', { class: 'muted', text: 'Carga un cubo mezclado al azar para ver cómo funciona el tutor.' }),
      h('button', { class: 'btn', onclick: function () { A.fromPhotos = false; A.names = Object.assign({}, CS.NAMES_DEFAULT); A.state = CS.scramble(22).state; go('review'); } }, 'Cubo de ejemplo')));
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
  var NET_POS = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
  function netSVG(hl) {
    var s = '<svg class="net" viewBox="0 0 124 94" role="img" aria-label="Esquema de la cara que toca fotografiar">';
    FACES.split('').forEach(function (f) {
      var p = NET_POS[f], x = p[0] * 30 + 2, y = p[1] * 30 + 2, on = f === FACES[hl];
      s += '<rect x="' + x + '" y="' + y + '" width="28" height="28" rx="3" fill="' + (on ? 'var(--accent)' : 'var(--line)') + '"/>';
      if (on) for (var i = 1; i < 3; i++) s += '<path d="M' + (x + i * 28 / 3) + ' ' + y + 'v28M' + x + ' ' + (y + i * 28 / 3) + 'h28" stroke="var(--accent-ink)" stroke-opacity=".6" stroke-width="1"/>';
    });
    return s + '</svg>';
  }

  var CANVAS = 360;
  function buildCapture() {
    var cap = A.cap;
    var order = CAP;
    var cur = order[cap.idx];
    var cv = h('canvas', { width: CANVAS, height: CANVAS });
    var empty = h('div', { class: 'frame-empty', text: 'Haz la foto o elígela de la galería. Encaja la cara dentro del cuadro.' });
    var wrap = h('div', { class: 'frame-wrap' }, cv, empty, h('div', { class: 'grid-overlay' }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function () { return h('i'); })));
    var zoom = h('input', { type: 'range', id: 'zoom', min: '1', max: '3', step: '0.01', value: String(cap.zoom), 'aria-label': 'Zoom' });
    var useBtn = h('button', { class: 'btn primary grow', id: 'use', disabled: !cap.img }, 'Usar esta foto');
    var swatch = h('div', { class: 'swatches' }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function () { return h('b'); }));
    var swatchBox = h('div', { class: 'row', style: 'align-items:center' }, swatch, h('p', { class: 'muted small', text: 'Así se han leído los colores de esta cara. Podrás corregirlos en el siguiente paso.' }));
    var done = cap.samples.filter(Boolean).length;

    function fileInput(capture) {
      var inp = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
      if (capture) inp.setAttribute('capture', 'environment');
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        var img = new Image();
        img.onload = function () { cap.img = img; cap.zoom = 1; cap.ox = 0; cap.oy = 0; zoom.value = '1'; empty.classList.add('hidden'); useBtn.disabled = false; draw(); };
        img.src = URL.createObjectURL(f);
      });
      return inp;
    }
    var inCam = fileInput(true), inGal = fileInput(false);
    var inAll = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden' });
    var batchMsg = h('p', { class: 'muted small', role: 'status', text: A.capMsg || '' }); A.capMsg = null;
    inAll.addEventListener('change', async function () {
      var files = Array.prototype.slice.call(inAll.files || [], 0, 6);
      if (!files.length) return;
      batchMsg.textContent = 'Leyendo ' + files.length + ' fotos…';
      var off = document.createElement('canvas'); off.width = off.height = CANVAS;
      var list = [];
      for (var i = 0; i < files.length; i++) {
        var img = await new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = URL.createObjectURL(files[i]); });
        if (!img) continue;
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
      } else A.capMsg = 'He leído ' + list.length + ' fotos y hacen falta 6. Elige las 6 a la vez, o añade las que faltan una por una.';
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
      var ctx = (canvas || cv).getContext('2d'), G = CANVAS * 0.86, x0 = (CANVAS - G) / 2, cell = G / 3, win = Math.max(8, Math.round(cell * 0.34)), out = [];
      for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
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
      return h('button', { class: 'fthumb' + (i === cap.idx ? ' cur' : ''), 'aria-label': 'Cara ' + (i + 1) + (s ? ' (hecha)' : ''), onclick: function () { cap.idx = i; cap.img = null; go('capture'); } },
        h('span', { class: 'mini' }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return h('b', { style: s ? 'background:rgb(' + s[k].r + ',' + s[k].g + ',' + s[k].b + ')' : '' }); })),
        h('span', { text: String(i + 1) }));
    }));

    var card = h('details', { class: 'card' + '', open: (done > 0 && done < 6) || !!cap.img },
      h('summary', { class: 'sum', text: 'Prefiero hacerlas una por una' }),
      h('div', { class: 'row', style: 'justify-content:space-between;align-items:baseline' },
        h('h2', { text: 'Foto ' + (cap.idx + 1) + ' de 6: ' + cur.title.toLowerCase() }),
        h('span', { class: 'muted small', text: done + ' hechas' })),
      h('div', { html: netSVG(cur.f) }),
      h('p', { class: 'hold', text: cur.hold }),
      wrap,
      h('div', { class: 'zoom' }, h('label', { for: 'zoom', class: 'muted small', text: 'Zoom' }), zoom),
      h('div', { class: 'row' },
        h('button', { class: 'btn grow', onclick: function () { inCam.click(); } }, 'Hacer foto'),
        h('button', { class: 'btn grow', onclick: function () { inGal.click(); } }, 'Elegir de la galería'),
        useBtn),
      inCam, inGal,
      cap.samples[cur.f] && !cap.img ? swatchBox : null,
      h('p', { class: 'muted small', text: 'No importa el orden: la app reconoce cada cara por el color de su centro.' }));
    app.appendChild(h('section', { class: 'card' },
      h('h2', { text: 'Haz 6 fotos y elígelas de una vez' }),
      h('p', { class: 'muted', text: 'Una foto a cada cara del cubo, en el orden que quieras y girándolo como te sea más cómodo. La app reconoce cada cara por el color de su centro y la coloca y la gira sola.' }),
      h('button', { class: 'btn primary', onclick: function () { inAll.click(); } }, 'Elegir las 6 fotos'),
      batchMsg, inAll,
      h('p', { class: 'muted small', text: 'Cada cara debe ocupar casi toda la foto, de frente, con luz uniforme y sin reflejos.' })));
    app.appendChild(card);
    if (cap.samples[cur.f] && !cap.img) showSwatches(cap.samples[cur.f]);
    app.appendChild(h('section', { class: 'card' }, h('h3', { text: 'Caras' }), thumbs,
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', onclick: function () { go('intro'); } }, 'Inicio'),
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
      case 'count': return 'Hay ' + e.n + ' pegatinas de color ' + nm(e.color) + ' y deberían ser 9.';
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
    var st = A.state;
    var statusBox = h('div', { class: 'status' });
    var palette = h('div', { class: 'palette', role: 'group', 'aria-label': 'Colores para pintar' });
    var solveBtn = h('button', { class: 'btn primary grow', onclick: startLearn }, 'Resolver y enseñarme');
    var facesBox = h('div', { class: 'faces-edit' });
    var methodNote = h('p', { class: 'muted small' });
    var mBtns = [[true, 'Para aprender'], [false, 'Camino corto']].map(function (m) {
      var b = h('button', { class: 'seg', type: 'button', 'aria-pressed': String(A.learnMode === m[0]), onclick: function () { A.learnMode = m[0]; drawMethod(); } }, m[1]);
      b._v = m[0]; return b;
    });
    function drawMethod() {
      mBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(A.learnMode === b._v)); });
      if (typeof drawMarks === 'function') drawMarks();
      methodNote.textContent = A.learnMode
        ? 'Cruz en tres tiempos (bajar el blanco, casar el color con su centro y subirla). Después, cada algoritmo se parte en bloques con su porqué, y las repeticiones se hacen ciclo a ciclo diciéndote qué debes ver. Cuando domines un paso, márcalo con «Ya lo domino» para pasar al método rápido.'
        : 'Cruz con el menor número de giros posible y los algoritmos de una vez. Más rápido, pero se explica menos.';
    }
    var marksNote = h('p', { class: 'muted small' }), resetBtn = h('button', { class: 'btn small', type: 'button', onclick: function () { A.marks = {}; saveMarks(); drawMarks(); } }, 'Empezar de cero en el nivel fácil');
    function drawMarks() {
      var ns = Object.keys(A.marks).sort();
      marksNote.textContent = ns.length ? 'Has marcado como dominados los pasos ' + ns.join(', ') + ': empezarán con el método rápido.' : '';
      marksNote.style.display = resetBtn.style.display = ns.length && A.learnMode ? '' : 'none';
    }
    var methodBox = h('div', { class: 'method' }, h('div', { class: 'muted small', text: 'Nivel de enseñanza' }), h('div', { class: 'segs' }, mBtns), methodNote, marksNote, resetBtn);
    drawMarks();
    drawMethod();
    var order = [0, 2, 1, 5, 4, 3];

    function refresh() {
      var v = CS.validate(A.state);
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
        palette.appendChild(h('button', { class: 'pal' + (A.active === c ? ' on' : ''), style: '--sc:' + dispColor(c), 'aria-label': nm(c) + ', ' + counts[c] + ' de 9', 'aria-pressed': A.active === c ? 'true' : 'false', onclick: function () { A.active = A.active === c ? null : c; refresh(); } },
          h('span', { class: counts[c] === 9 ? '' : 'off', text: String(counts[c]) })));
      });
    }
    function drawFaces() {
      clear(facesBox);
      order.forEach(function (f) {
        var g = h('div', { class: 'fgrid' });
        for (var k = 0; k < 9; k++) (function (idx) {
          var center = idx % 9 === 4;
          var b = h('button', { class: 'stk' + (center ? ' center' : ''), style: '--sc:' + dispColor(A.state[idx]), 'aria-label': 'Pegatina ' + (idx % 9 + 1) + ' de ' + FACE_ES[FACES[f]] + ': ' + nm(A.state[idx]), onclick: function () {
            if (center || !A.active) return;
            A.state[idx] = A.active; b.style.setProperty('--sc', dispColor(A.active)); refresh();
          } });
          g.appendChild(b);
        })(f * 9 + k);
        facesBox.appendChild(h('div', { class: 'fedit' },
          h('header', null, h('span', null, h('b', { text: FACE_ES[FACES[f]][0].toUpperCase() + FACE_ES[FACES[f]].slice(1) }), ' · centro ' + nm(FACES[f])),
            h('button', { class: 'rot', title: 'Girar esta cara 90º', 'aria-label': 'Girar la cara ' + FACE_ES[FACES[f]], onclick: function () { A.state = CS.rotateFaceBlock(A.state, f, 1); drawFaces(); refresh(); } }, '↻')),
          g));
      });
    }
    app.appendChild(h('section', { class: 'card' },
      h('h2', { text: 'Revisa los colores' }),
      h('p', { class: 'muted', text: A.fromPhotos ? 'Compara cada cara con tu cubo. Elige un color abajo y toca las pegatinas que estén mal. Si una cara salió girada, usa ↻.' : 'Elige un color abajo y toca las pegatinas para pintarlas igual que tu cubo. Los centros no se pueden cambiar.' }),
      A.fromPhotos && A.autoNote ? h('p', { class: 'muted small', text: A.autoNote }) : null,
      A.nameClash ? h('p', { class: 'status err', text: 'No he podido distinguir bien los colores de los centros; uso los nombres estándar. Si tu cubo es distinto, ignora los nombres.' }) : null,
      statusBox,
      facesBox));
    app.appendChild(h('section', { class: 'card' },
      h('div', { class: 'row' },
        h('button', { class: 'btn grow', onclick: function () {
          var fix = CS.autoFixRotations(A.state);
          if (!fix.length) { statusBox.className = 'status err'; statusBox.textContent = 'Girando caras no he encontrado un cubo válido. Revisa los colores a mano.'; return; }
          A.state = fix[0].state; drawFaces(); refresh();
        } }, 'Girar caras automáticamente'),
        h('button', { class: 'btn ghost', onclick: function () { go(A.fromPhotos ? 'capture' : 'intro'); } }, A.fromPhotos ? 'Volver a las fotos' : 'Inicio')),
      methodBox,
      solveBtn));
    app.appendChild(palette);
    drawFaces(); refresh();
  }
  function startLearn() {
    A.levels = levelsFromMode();
    var res = CS.solve(A.state, { names: A.names, levels: A.levels });
    if (!res.ok) { var box = document.querySelector('.status'); if (box) { box.className = 'status err'; box.textContent = 'No he podido resolver este cubo (' + (res.errors[0].message || res.errors[0].code) + '). Revisa los colores.'; } return; }
    A.result = res;
    go('learn');
  }

  /* ------------------------------------------------------------- cubo 3D */
  var NRM_LETTER = { '0,1,0': 'U', '0,-1,0': 'D', '1,0,0': 'R', '-1,0,0': 'L', '0,0,1': 'F', '0,0,-1': 'B' };
  var FACE_TF = { F: 'translateZ(calc(var(--S) / 2))', B: 'rotateY(180deg) translateZ(calc(var(--S) / 2))', R: 'rotateY(90deg) translateZ(calc(var(--S) / 2))', L: 'rotateY(-90deg) translateZ(calc(var(--S) / 2))', U: 'rotateX(90deg) translateZ(calc(var(--S) / 2))', D: 'rotateX(-90deg) translateZ(calc(var(--S) / 2))' };
  var SPEC = { U: ['Y', -90], R: ['X', 90], F: ['Z', 90], D: ['Y', 90], L: ['X', -90], B: ['Z', -90], x: ['X', 90], y: ['Y', -90], z: ['Z', 90] };
  var LAYER = { U: function (p) { return p[1] === 1; }, D: function (p) { return p[1] === -1; }, R: function (p) { return p[0] === 1; }, L: function (p) { return p[0] === -1; }, F: function (p) { return p[2] === 1; }, B: function (p) { return p[2] === -1; } };

  function Cube3D(host) {
    var self = this;
    this.view = h('div', { class: 'view' });
    this.pivot = h('div', { class: 'pivot' });
    this.view.appendChild(this.pivot);
    host.appendChild(this.view);
    this.slots = {}; this.stk = []; this.cf = []; this.slotFacelets = {};
    var x, y, z;
    for (x = -1; x <= 1; x++) for (y = -1; y <= 1; y++) for (z = -1; z <= 1; z++) {
      var el = h('div', { class: 'cubie', style: 'transform:translate3d(calc(var(--S) * ' + x + '), calc(var(--S) * ' + (-y) + '), calc(var(--S) * ' + z + '))' });
      var faces = {};
      'UDRLFB'.split('').forEach(function (fl) {
        var has = (fl === 'U' && y === 1) || (fl === 'D' && y === -1) || (fl === 'R' && x === 1) || (fl === 'L' && x === -1) || (fl === 'F' && z === 1) || (fl === 'B' && z === -1);
        var s = h('div', { class: 's' }), cf = h('div', { class: 'cf' + (has ? '' : ' none'), style: 'transform:' + FACE_TF[fl] }, s);
        faces[fl] = { cf: cf, s: s }; el.appendChild(cf);
      });
      this.slots[[x, y, z].join(',')] = { el: el, pos: [x, y, z], faces: faces };
      this.pivot.appendChild(el);
    }
    for (var i = 0; i < 54; i++) {
      var p = CS.POS[i], n = CS.NRM[i], slot = this.slots[p.join(',')], fl = NRM_LETTER[n.join(',')];
      this.stk[i] = slot.faces[fl].s; this.cf[i] = slot.faces[fl].cf;
      (this.slotFacelets[p.join(',')] = this.slotFacelets[p.join(',')] || []).push(i);
      if (i % 9 === 4) { this.stk[i].dataset.pos = FACES[(i / 9) | 0]; }
    }
    this.last = [];
    this.rx = -26; this.ry = -38; this.applyView();
    this.labels = false;
  }
  Cube3D.prototype.applyView = function () { this.view.style.setProperty('--rx', this.rx + 'deg'); this.view.style.setProperty('--ry', this.ry + 'deg'); };
  Cube3D.prototype.setLabels = function (on) {
    this.labels = on;
    for (var f = 0; f < 6; f++) this.stk[f * 9 + 4].textContent = on ? FACES[f] : '';
  };
  Cube3D.prototype.setState = function (state, focus) {
    var i;
    for (i = 0; i < 54; i++) if (this.last[i] !== state[i]) { this.stk[i].style.setProperty('--sc', dispColor(state[i])); this.last[i] = state[i]; }
    for (i = 0; i < 54; i++) this.cf[i].classList.remove('hl');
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
    var self = this, base = token[0], mod = token.slice(1), turns = mod === '2' ? 2 : 1, dir = mod === "'" ? -1 : 1;
    var sp = SPEC[base], total = sp[1] * dir * turns;
    return new Promise(function (resolve) {
      var target, group = null, moved = [];
      if ('xyz'.indexOf(base) >= 0) target = self.pivot;
      else {
        group = h('div', { class: 'lgroup' });
        Object.keys(self.slots).forEach(function (k) { var s = self.slots[k]; if (LAYER[base](s.pos)) { moved.push(s.el); group.appendChild(s.el); } });
        self.pivot.appendChild(group); target = group;
      }
      function finish() {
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
  function moveHow(t) {
    var b = t[0], m = t.slice(1);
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
  function algChunks(alg, n) {
    var t = alg.split(' '), sizes = STAGE_CHUNKS[n] || [t.length], out = [], i = 0;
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
    var res = A.result, lessons = res.lessons, stages = stagesInfo();
    var L = { li: 0, mi: 0, busy: false, playing: false, speed: 1, auto: false, revealed: {}, why: {}, allOpen: false, state: lessons.length ? lessons[0].before.slice() : res.finalState.slice() };
    var stageTabs = h('nav', { class: 'stepper', 'aria-label': 'Pasos' });
    var prog = h('i'), progBar = h('div', { class: 'progress' }, prog);
    var scene = h('div', { class: 'scene', style: '--S:' + (window.innerWidth < 400 ? 52 : 62) + 'px' });
    var caption = h('div', { class: 'caption' });
    var cube = new Cube3D(scene);
    var lblBtn = h('button', { 'aria-label': 'Mostrar letras de las caras', title: 'Letras de las caras', onclick: function () { cube.setLabels(!cube.labels); lblBtn.classList.toggle('on', cube.labels); } }, 'ABC');
    var big = window.innerWidth < 400 ? 52 : 62;
    var pinBtn = h('button', { 'aria-label': 'Fijar el cubo arriba, más pequeño', title: 'Fijar el cubo arriba', onclick: function () { setPin(!pinned); } }, '📌');
    var pinned = true;
    function setPin(v) {
      pinned = v; stage.classList.toggle('pin', v); pinBtn.classList.toggle('on', v);
      scene.style.setProperty('--S', (v ? 32 : big) + 'px');
    }
    var tools = h('div', { class: 'cube-tools' },
      pinBtn,
      h('button', { 'aria-label': 'Ver por detrás', title: 'Ver por detrás', onclick: function () { cube.ry += 180; cube.applyView(); } }, '⟲'),
      h('button', { 'aria-label': 'Vista inicial', title: 'Vista inicial', onclick: function () { cube.rx = -26; cube.ry = -38; cube.applyView(); } }, '◎'),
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

    var lessonBox = h('section', { class: 'card lesson' });
    var stageBox = h('section', { class: 'card' });
    var playBtn = h('button', { class: 'btn primary', 'aria-label': 'Reproducir' }, h('span', { text: '▶' }), h('small', { text: 'Ver bloque' }));
    var controls = h('div', { class: 'controls' },
      h('button', { class: 'btn', 'aria-label': 'Lección anterior', onclick: function () { stop(); gotoLesson(L.li - 1); } }, h('span', { text: '«' }), h('small', { text: 'Anterior' })),
      h('button', { class: 'btn', 'aria-label': 'Un movimiento atrás', onclick: function () { stop(); stepBack(); } }, h('span', { text: '‹' }), h('small', { text: 'Atrás' })),
      playBtn,
      h('button', { class: 'btn', 'aria-label': 'Un movimiento adelante', onclick: function () { stop(); stepFwd(); } }, h('span', { text: '›' }), h('small', { text: 'Paso' })),
      h('button', { class: 'btn', 'aria-label': 'Lección siguiente', onclick: function () { stop(); gotoLesson(L.li + 1); } }, h('span', { text: '»' }), h('small', { text: 'Siguiente' })));
    var speed = h('input', { type: 'range', id: 'speed', min: '0.5', max: '3', step: '0.25', value: '1', 'aria-label': 'Velocidad' });
    speed.addEventListener('input', function () { L.speed = parseFloat(speed.value); });
    var autoCb = h('input', { type: 'checkbox', id: 'auto' });
    autoCb.addEventListener('change', function () { L.auto = autoCb.checked; renderLesson(); });
    var opts = h('div', { class: 'opts' },
      h('label', { for: 'speed' }, 'Velocidad ', speed),
      h('label', { for: 'auto' }, autoCb, 'Modo reto: oculta los movimientos'));

    var notation = h('details', null, h('summary', { text: 'Cómo leer los movimientos' }),
      h('div', { class: 'body' },
        h('p', { text: 'Cada letra es una cara vista de frente. Sin nada: un cuarto de vuelta en sentido horario. Con apóstrofo (R\'): al revés. Con 2 (R2): media vuelta.' }),
        h('div', { class: 'notation' }, ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', 'x2', 'y'].reduce(function (a, t) { a.push(h('code', { text: t }), h('span', { text: MOVE_ES[t] })); return a; }, [])),
        h('p', { class: 'muted small', text: 'Las letras en cursiva (x, y) giran el cubo entero: tu cubo cambia de postura pero no de mezcla.' })));
    var cheat = h('details', null, h('summary', { text: 'Chuleta de los 7 pasos' }),
      h('div', { class: 'body' }, stages.map(function (s) {
        return h('div', { class: 'alg' }, h('b', { text: s.n + '. ' + s.short }), h('span', { class: 'muted', text: s.goal }),
          s.algs.map(function (a) { return h('div', null, h('span', { class: 'small', text: a[0] + ': ' }), algChips(a[1])); }));
      })));
    var moreBody = h('div', { class: 'body' });
    var more = h('details', { class: 'more' }, h('summary', { text: 'Ayuda y ajustes' }), moreBody);
    more.addEventListener('toggle', function () { L.moreOpen = more.open; });
    var learnWrap = [stageTabs, stageBox, stage, lessonBox, more, controls];
    learnWrap.forEach(function (e) { app.appendChild(e); });

    /* --- lógica --- */
    function groupBounds(l) { var out = [], at = 0; l.groups.forEach(function (g) { out.push({ g: g, from: at, to: at + g.moves.length }); at += g.moves.length; }); return out; }
    function totalMoves() { var n = 0; lessons.forEach(function (l) { n += l.moves.length; }); return n; }
    function doneMoves() { var n = 0, i; for (i = 0; i < L.li; i++) n += lessons[i].moves.length; return n + L.mi; }
    var TOTAL = totalMoves();
    function buildTabs() {
      clear(stageTabs);
      var cur = lessons[L.li] ? lessons[L.li].stage : 8, kind = STAGE_KIND[cur];
      stageTabs.appendChild(h('div', { class: 'st-top' },
        h('span', { class: 'st-num', text: cur <= 7 ? 'Paso ' + cur + ' de 7' : 'Terminado' }),
        kind ? h('span', { class: 'tag ' + kind.cls, text: kind.tag }) : null));
      stageTabs.appendChild(h('div', { class: 'st-name', text: cur <= 7 ? STAGE_FULL[cur] : '¡Cubo resuelto!' }));
      var bar = h('div', { class: 'st-bar' });
      stages.forEach(function (s) {
        var first = lessons.findIndex(function (l) { return l.stage === s.n; });
        var cls = s.n === cur ? 'cur' : (s.n < cur ? 'done' : '');
        var b = h('button', { type: 'button', class: cls, 'aria-label': 'Ir al paso ' + s.n + ': ' + STAGE_FULL[s.n], 'aria-current': s.n === cur ? 'step' : 'false', onclick: function () { if (first >= 0) { stop(); gotoLesson(first); } } });
        if (first < 0) { b.disabled = true; b.classList.add('done'); }
        bar.appendChild(b);
      });
      stageTabs.appendChild(bar);
    }
    function setCaption(tok) { caption.textContent = tok ? tok + ' · ' + (MOVE_ES[tok] || '') : ''; }
    function renderCube() { var l = lessons[L.li]; cube.setState(L.state, l ? l.focus : []); }
    function renderLesson() {
      var l = lessons[L.li];
      clear(lessonBox); clear(stageBox); stageBox.className = 'card'; clear(moreBody);
      if (L.moreOpen) more.setAttribute('open', ''); else more.removeAttribute('open');
      prog.style.width = (TOTAL ? 100 * doneMoves() / TOTAL : 100) + '%';
      if (!l) {
        buildTabs();
        lessonBox.className = 'card done-card';
        lessonBox.appendChild(h('h2', { text: '¡Cubo resuelto!' }));
        lessonBox.appendChild(h('p', { class: 'muted', text: res.totalMoves + ' movimientos en total. Ahora intenta repetirlo sin la app: usa el modo reto y la chuleta.' }));
        lessonBox.appendChild(h('div', { class: 'row' },
          h('button', { class: 'btn primary', onclick: function () { gotoLesson(0); } }, 'Repasar desde el principio'),
          h('button', { class: 'btn', onclick: function () { A.cap = { idx: 0, samples: [null, null, null, null, null, null], img: null, zoom: 1, ox: 0, oy: 0 }; go('intro'); } }, 'Otro cubo')));
        setCaption('');
        return;
      }
      lessonBox.className = 'card lesson';
      buildTabs();
      var s = stages[l.stage - 1], first = L.li === 0 || lessons[L.li - 1].stage !== l.stage;
      var si = lessons.filter(function (x) { return x.stage === l.stage; }), pos = si.indexOf(l) + 1;
      var open = L.textOpen !== false;
      lessonBox.appendChild(h('button', { class: 'lhead', type: 'button', 'aria-expanded': String(open), 'aria-label': open ? 'Ocultar la descripción de la lección' : 'Mostrar la descripción de la lección', onclick: function () { L.textOpen = !open; renderLesson(); } },
        h('span', { class: 'ltxt' }, h('span', { class: 'kicker', text: 'Lección ' + pos + ' de ' + si.length }), h('span', { class: 'ltitle', text: l.title })),
        h('span', { class: 'chev', text: open ? '▲' : '▼' })));
      if (open) {
        var sp = splitLead(l.text);
        lessonBox.appendChild(h('p', { class: 'lead', text: sp.lead }));
        if (sp.rest) lessonBox.appendChild(h('details', { class: 'moredet' }, h('summary', { text: 'Más detalle' }), h('p', { text: sp.rest })));
      }
      if (l.top && L.mi === 0) {
        var same = l.top.now.join() === l.top.placed.join();
        lessonBox.appendChild(h('div', { class: 'topgrids' },
          topGrid(l.top.now, 'Lo que ves: ' + l.top.shape),
          same ? null : h('span', { class: 'arrow', text: '→' }),
          same ? null : topGrid(l.top.placed, 'Colócalo así')));
      }
      var hidden = L.auto && !L.revealed[L.li] && l.moves.length;
      if (hidden) {
        lessonBox.appendChild(h('p', { class: 'muted', text: 'Prueba a hacerlo con tu cubo antes de mirar. Las piezas que importan brillan en el cubo 3D.' }));
        lessonBox.appendChild(h('button', { class: 'btn', onclick: function () { L.revealed[L.li] = true; renderLesson(); } }, 'Ver los movimientos'));
      } else if (l.moves.length) {
        var bounds = groupBounds(l), bi = bounds.length - 1, k;
        for (k = 0; k < bounds.length; k++) if (L.mi < bounds[k].to) { bi = k; break; }
        var fin = L.mi >= l.moves.length, cg = bounds[bi], coach = h('div', { class: 'coach' });
        if (!fin) {
          var tok = l.moves[L.mi], inb = L.mi - cg.from;
          coach.appendChild(h('div', { class: 'kicker', text: 'Bloque ' + (bi + 1) + ' de ' + bounds.length + ' · movimiento ' + (inb + 1) + ' de ' + cg.g.moves.length }));
          coach.appendChild(h('div', { class: 'lbl', text: cg.g.label }));
          coach.appendChild(h('div', { class: 'now' }, h('span', { class: 'bigmove', text: tok }), h('span', { class: 'howmove', text: moveHow(tok) })));
          if (inb + 1 < cg.g.moves.length) coach.appendChild(h('div', { class: 'muted small', text: 'Después: ' + cg.g.moves[inb + 1] }));
          else if (cg.g.moves.length > 1) coach.appendChild(h('div', { class: 'muted small', text: 'Es el último movimiento de este bloque.' }));
          if (inb === 0 && bi > 0) coach.appendChild(h('div', { class: 'tipline', text: 'Compara con el 3D antes de seguir.' }));
          if (cg.g.why && inb === 0) coach.appendChild(h('div', { class: 'why', text: cg.g.why }));
          coach.appendChild(h('div', { class: 'row' },
            h('button', { class: 'btn primary grow big', onclick: function () { stop(); stepFwd(); } }, 'Hacer este movimiento'),
            L.mi > 0 ? h('button', { class: 'btn', 'aria-label': 'Deshacer el último movimiento', onclick: function () { stop(); stepBack(); } }, 'Deshacer') : null));
        } else {
          var lastOfStage = L.li + 1 >= lessons.length || lessons[L.li + 1].stage !== l.stage;
          coach.appendChild(h('div', { class: 'kicker', text: 'Lección terminada' }));
          coach.appendChild(h('div', { class: 'lbl', text: 'Compara tu cubo con el 3D.' }));
          coach.appendChild(h('div', { class: 'why', text: lastOfStage ? ('Así debe quedar al acabar este paso: ' + s.check) : 'Esta pieza ya está en su sitio. Si tu cubo no coincide con el 3D, pulsa Deshacer y repite los movimientos más despacio.' }));
          coach.appendChild(h('div', { class: 'row' },
            h('button', { class: 'btn primary grow big', onclick: function () { stop(); gotoLesson(L.li + 1); } }, L.li + 1 < lessons.length ? 'Siguiente lección' : 'Terminar'),
            h('button', { class: 'btn', onclick: function () { stop(); stepBack(); } }, 'Deshacer')));
        }
        lessonBox.appendChild(coach);
        // por qué y cómo
        var wk = l.stage, wOpen = L.why[wk] === undefined ? false : L.why[wk];
        var whyBox = h('details', { class: 'whybox' }, h('summary', { text: 'Entender el porqué' }),
          h('div', { class: 'body' },
            h('div', null, h('b', { text: 'Por qué: ' }), s.why),
            h('div', null, h('b', { text: 'Cómo lo consigues:' }), h('ul', null, s.how.map(function (x) { return h('li', { text: x }); }))),
            h('div', null, h('b', { text: 'Cómo debe quedar: ' }), s.check)));
        if (wOpen) whyBox.setAttribute('open', '');
        whyBox.addEventListener('toggle', function () { L.why[wk] = whyBox.open; });
        lessonBox.appendChild(whyBox);
        // todos los movimientos
        var idx = 0, groups = h('div', { class: 'groups' });
        l.groups.forEach(function (g) {
          var from = idx, chips = h('div', { class: 'chips' });
          g.moves.forEach(function (t, j) {
            var gi = from + j, st = gi < L.mi ? ' done' : (gi === L.mi ? ' cur' : '');
            chips.appendChild(h('button', { class: 'chip' + st + (/^[xyz]/.test(t) ? ' rot' : ''), 'aria-label': 'Ir al movimiento ' + t, onclick: function () { stop(); jumpTo(L.li, gi); } }, t));
          });
          idx += g.moves.length;
          groups.appendChild(h('div', { class: 'grp' + (L.mi >= from && L.mi < idx ? ' cur' : '') }, h('div', { class: 'lbl', text: g.label }), chips));
        });
        var allBox = h('details', { class: 'whybox' }, h('summary', { text: 'Ver todos los movimientos de esta lección' }), h('div', { class: 'body' }, groups));
        if (L.allOpen) allBox.setAttribute('open', '');
        allBox.addEventListener('toggle', function () { L.allOpen = allBox.open; });
        moreBody.appendChild(allBox);
      } else {
        lessonBox.appendChild(h('p', { class: 'muted', text: 'En esta lección no hay movimientos: es solo para que veas lo que ya tienes bien.' }));
      }
      var lvl = A.levels[l.stage] !== false;
      moreBody.appendChild(h('div', { class: 'levelrow' },
        h('span', { class: 'muted small', text: 'Nivel de este paso: ' + (lvl ? 'para aprender' : 'rápido') }),
        h('button', { class: 'btn small', type: 'button', onclick: function () { setLevel(l.stage, !lvl); } }, lvl ? 'Ya lo domino: método más rápido' : 'Volver al método para aprender')));
      moreBody.appendChild(opts); moreBody.appendChild(notation); moreBody.appendChild(cheat);
      if (first && s) {
        var kd = STAGE_KIND[s.n];
        stageBox.className = 'card intro ' + kd.cls;
        stageBox.appendChild(h('div', { class: 'ihead' }, h('span', { class: 'small kline', text: kd.line })));
        stageBox.appendChild(h('p', { class: 'goal', text: s.goal }));
        if (STAGE_MEMO[s.n]) stageBox.appendChild(h('p', { class: 'idea', text: STAGE_MEMO[s.n] }));
        else stageBox.appendChild(h('p', { class: 'idea', text: s.tip }));
        s.algs.forEach(function (a) { stageBox.appendChild(h('div', { class: 'alg' }, h('span', { class: 'small', text: a[0] }), algChunks(a[1], s.n), a[2] ? h('span', { class: 'muted small', text: a[2] }) : null)); });
        if (s.n === 4) stageBox.appendChild(crossCases());
      } else stageBox.classList.add('hidden');
      if (first && s) stageBox.classList.remove('hidden');
      setCaption(l.moves[L.mi] || '');
      renderCube();
    }
    function setLevel(n, learn) {
      stop();
      var prev = A.levels[n]; A.levels[n] = learn; A.marks[n] = !learn; if (learn) delete A.marks[n];
      var r2 = CS.solve(A.state, { names: A.names, levels: A.levels });
      if (!r2.ok) { A.levels[n] = prev; return; }
      saveMarks();
      A.result = res = r2; lessons = res.lessons; stages = stagesInfo(); TOTAL = totalMoves(); L.revealed = {};
      var first = lessons.findIndex(function (x) { return x.stage === n; });
      if (first < 0) first = lessons.findIndex(function (x) { return x.stage > n; });
      if (first < 0) gotoLesson(lessons.length); else jumpTo(first, 0);
    }
    function jumpTo(li, mi) {
      var l = lessons[li]; if (!l) return;
      L.li = li; L.mi = mi; L.state = CS.applyAlg(l.before, l.moves.slice(0, mi));
      renderLesson();
    }
    function gotoLesson(li) {
      if (li < 0) li = 0;
      if (li >= lessons.length) { L.li = lessons.length; L.mi = 0; L.state = res.finalState.slice(); renderLesson(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      jumpTo(li, 0);
      window.scrollTo({ top: Math.max(0, stage.offsetTop - 70), behavior: 'smooth' });
    }
    function ms() { return Math.round(480 / L.speed); }
    async function stepFwd() {
      if (L.busy) return false;
      var l = lessons[L.li]; if (!l) return false;
      if (L.mi >= l.moves.length) { if (L.li + 1 <= lessons.length) gotoLesson(L.li + 1); return false; }
      L.busy = true;
      var t = l.moves[L.mi]; setCaption(t);
      await cube.move(t, ms());
      L.state = CS.applyMove(L.state, t); L.mi++;
      L.busy = false; renderLesson();
      return L.mi < l.moves.length;
    }
    async function stepBack() {
      if (L.busy) return;
      var l = lessons[L.li];
      if (!l || L.mi === 0) { if (L.li > 0) { var pl = lessons[L.li - 1]; jumpTo(L.li - 1, pl.moves.length); } return; }
      L.busy = true;
      var t = l.moves[L.mi - 1], inv = CS.invertToken(t); setCaption(inv);
      await cube.move(inv, ms());
      L.state = CS.applyMove(L.state, inv); L.mi--;
      L.busy = false; renderLesson();
    }
    function setPlay(on) {
      L.playing = on;
      playBtn.firstChild.textContent = on ? '❚❚' : '▶';
      playBtn.lastChild.textContent = on ? 'Pausa' : 'Ver bloque';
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
    playBtn.addEventListener('click', function () { if (L.playing) stop(); else play(); });
    renderLesson();
  }

  /* ------------------------------------------------- persistencia ligera */
  function saveHot() {
    try {
      var hot = window.claude && window.claude.hot;
      if (hot && hot.snapshot) hot.snapshot(function () { return { screen: A.screen === 'learn' ? 'review' : A.screen, state: A.state ? A.state.join('') : null, names: A.names, photos: A.fromPhotos }; });
    } catch (e) { /* sin persistencia */ }
  }
  function boot(data) {
    try {
      if (data && data.state && data.state.length === 54) {
        A.state = data.state.split(''); A.names = data.names || A.names; A.fromPhotos = !!data.photos;
        go('review'); return;
      }
    } catch (e) { /* ignora */ }
    go('home');
  }
  window.__cubo = { A: A, go: go, PUZZLES: PUZZLES, classify: classify, colorNameOf: colorNameOf, Cube3D: Cube3D };
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(function (d) { boot(d); });
  else boot(null);
})();
