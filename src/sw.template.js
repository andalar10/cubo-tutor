/* Service worker de Cubo Tutor: funciona sin conexión.
   La versión de abajo cambia en cada build, así los móviles reciben siempre la última. */
var VERSION = '__VERSION__';
var CORE = 'cubo-tutor-core-' + VERSION;
var RUNTIME = 'cubo-tutor-runtime-2';
var PRECACHE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-48.png',
  'fonts/dm-sans-400.woff2', 'fonts/dm-sans-500.woff2', 'fonts/dm-sans-700.woff2', 'fonts/bricolage-grotesque-600.woff2', 'fonts/bricolage-grotesque-700.woff2', 'fonts/jetbrains-mono-600.woff2', 'fonts/jetbrains-mono-700.woff2'];
var HOME = new URL('./', self.location).pathname;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CORE).then(function (c) { return c.addAll(PRECACHE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('cubo-tutor-') === 0 && k !== CORE && k !== RUNTIME; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // la página: primero red (para recibir actualizaciones), si no hay conexión la copia guardada
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) {
      // solo se guarda la portada buena: ni errores ni otras direcciones deben pisar la copia sin conexión
      if (r.ok && !r.redirected && (url.pathname === HOME || url.pathname === HOME + 'index.html')) { var copy = r.clone(); caches.open(CORE).then(function (c) { c.put('./', copy); }); }
      return r;
    }).catch(function () { return caches.open(CORE).then(function (c) { return c.match('./'); }); }));
    return;
  }
  // archivos propios: de la copia y se refrescan en segundo plano
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) {
        if (r && r.ok) { var copy = r.clone(); caches.open(RUNTIME).then(function (c) { c.put(req, copy); }); }
        return r;
      }).catch(function () { return hit; });
      return hit || net;
    }));
  }
});
