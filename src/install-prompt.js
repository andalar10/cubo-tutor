/* Aviso "Instalar la app" (PWA). Autocontenido y reutilizable en otros proyectos:
   copia este archivo, cárgalo ANTES que el resto de scripts y llama a PWAInstall.init({ name: 'Mi App' }).
   - Cada vez que se entra desde el navegador del móvil sale un aviso abajo para instalarla.
   - Android / Chrome / Edge: botón que abre el diálogo nativo de instalación (beforeinstallprompt).
     Si el navegador no lo ofrece todavía, explica cómo hacerlo desde el menú.
   - iPhone / iPad: Safari no tiene diálogo, así que explica Compartir → "Añadir a pantalla de inicio".
   - Escritorio: solo aparece si el navegador permite instalarla (Chrome/Edge).
   - Abierta ya como app instalada: no aparece nunca.
   - "Ahora no" lo oculta solo hasta la próxima vez que se entre (sessionStorage). */
(function () {
  var evt = null, opts = { name: 'la app', icon: '', delay: 800 }, shown = false, el = null, started = false;
  var KEY = 'pwa-install-dismissed';
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isMobile = isIOS || /Android|Mobi/i.test(ua);
  function isStandalone() {
    return !!((window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: minimal-ui)').matches)) || navigator.standalone);
  }
  function dismissed() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function setDismissed() { try { sessionStorage.setItem(KEY, '1'); } catch (e) {} }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); evt = e;
    if (started && !shown && !isStandalone() && !dismissed()) show();
    else if (el) render();
    fire();
  });
  window.addEventListener('appinstalled', function () { evt = null; hide(); fire(); });

  var listeners = [];
  function fire() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  function css() {
    if (document.getElementById('pwa-install-css')) return;
    var s = document.createElement('style'); s.id = 'pwa-install-css';
    s.textContent =
      '.pwa-install{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:9999;max-width:520px;margin:0 auto;' +
      'background:var(--surface,#fff);color:var(--ink,#142022);border:1px solid var(--line,#d3dcdb);border-radius:16px;' +
      'box-shadow:0 10px 30px rgba(0,0,0,.25);padding:14px 14px 12px;font-family:var(--body,system-ui,sans-serif);' +
      'transform:translateY(140%);transition:transform .3s ease}' +
      '.pwa-install.on{transform:none}' +
      '.pwa-install .pi-top{display:flex;gap:12px;align-items:center}' +
      '.pwa-install img{width:48px;height:48px;border-radius:12px;flex:none}' +
      '.pwa-install b{display:block;font-size:1rem}' +
      '.pwa-install p{margin:2px 0 0;font-size:.9rem;color:var(--muted,#5a6b6e)}' +
      '.pwa-install ol{margin:10px 0 0;padding-left:1.3em;font-size:.95rem}' +
      '.pwa-install ol li{margin:4px 0}' +
      '.pwa-install .pi-row{display:flex;gap:8px;margin-top:12px}' +
      '.pwa-install button{flex:1;font:inherit;font-weight:700;border-radius:12px;padding:11px 12px;border:1px solid var(--line,#d3dcdb);' +
      'background:transparent;color:inherit;cursor:pointer}' +
      '.pwa-install button.pi-go{background:var(--accent,#0a6c85);color:var(--accent-ink,#fff);border-color:transparent}' +
      '.pwa-install .pi-ico{display:inline-block;vertical-align:-3px;width:18px;height:18px}';
    document.head.appendChild(s);
  }
  var SHARE = '<svg class="pi-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Compartir"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  function render() {
    var n = esc(opts.name), body;
    if (evt) {
      body = '<p>Ponla en la pantalla de inicio y ábrela como una app, a pantalla completa y sin conexión.</p>';
    } else if (isIOS) {
      body = '<p>Ponla en la pantalla de inicio para abrirla como una app.</p><ol>' +
        '<li>Toca ' + SHARE + ' <b style="display:inline">Compartir</b> (abajo en Safari, o arriba en iPad).</li>' +
        '<li>Elige <b style="display:inline">Añadir a pantalla de inicio</b>.</li>' +
        '<li>Toca <b style="display:inline">Añadir</b>.</li></ol>';
    } else {
      body = '<p>Ponla en la pantalla de inicio para abrirla como una app.</p><ol>' +
        '<li>Abre el menú del navegador (<b style="display:inline">⋮</b> arriba a la derecha).</li>' +
        '<li>Elige <b style="display:inline">Instalar aplicación</b> o <b style="display:inline">Añadir a pantalla de inicio</b>.</li></ol>';
    }
    el.innerHTML = '<div class="pi-top">' + (opts.icon ? '<img alt="" src="' + esc(opts.icon) + '">' : '') +
      '<div><b>Instala ' + n + '</b></div></div>' + body +
      '<div class="pi-row"><button type="button" class="pi-no">Ahora no</button>' +
      (evt ? '<button type="button" class="pi-go">Instalar</button>' : '<button type="button" class="pi-go pi-ok">Entendido</button>') + '</div>';
    el.querySelector('.pi-no').addEventListener('click', function () { setDismissed(); hide(); });
    el.querySelector('.pi-go').addEventListener('click', function () {
      if (evt) { var e = evt; evt = null; e.prompt(); (e.userChoice || Promise.resolve()).then(function () { hide(); fire(); }); }
      else { setDismissed(); hide(); }
    });
  }
  function show() {
    if (isStandalone()) return;
    css();
    if (!el) { el = document.createElement('div'); el.className = 'pwa-install'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Instalar la app'); document.body.appendChild(el); }
    render(); shown = true;
    requestAnimationFrame(function () { requestAnimationFrame(function () { el && el.classList.add('on'); }); });
  }
  function hide() {
    shown = false;
    if (!el) return;
    var x = el; el = null; x.classList.remove('on');
    setTimeout(function () { if (x.parentNode) x.parentNode.removeChild(x); }, 350);
  }

  window.PWAInstall = {
    init: function (o) {
      for (var k in o) opts[k] = o[k];
      started = true;
      var go = function () { setTimeout(function () { if (!isStandalone() && !dismissed() && (isMobile || evt)) show(); }, opts.delay); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    },
    /* Para un botón propio ("Instalar") dentro de la app: abre el diálogo nativo o las instrucciones. */
    open: function () { show(); },
    canInstall: function () { return !isStandalone() && (!!evt || isMobile); },
    isStandalone: isStandalone,
    onChange: function (f) { listeners.push(f); }
  };
})();
