"""Seguridad: sirve la app con las cabeceras de vercel.json y comprueba CSP, que no se pide nada a terceros y que la copia sin conexión no se estropea."""
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import functools, glob, http.server, json, re, sys, threading
from playwright.sync_api import sync_playwright
CONF = json.load(open(ROOT + '/vercel.json')); fails = []; PORT = 8767; U = 'http://localhost:%d/' % PORT
def ok(name, cond, extra=''):
    print('OK ' if cond else 'MAL', name, extra)
    if not cond: fails.append(name)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path == '/index.html':  # como cleanUrls en Vercel
            self.send_response(308); self.send_header('Location', '/'); self.end_headers(); return
        super().do_GET()
    def end_headers(self):
        for b in CONF['headers']:
            if re.fullmatch(b['source'], self.path):
                for x in b['headers']: self.send_header(x['key'], x['value'])
        super().end_headers()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def page():
        c = b.new_context(viewport={'width': 390, 'height': 844}); g = c.new_page(); g.bad = []; g.ext = []
        g.on('console', lambda m: g.bad.append(m.text) if 'Content Security Policy' in m.text else None)
        g.on('pageerror', lambda e: g.bad.append(str(e)))
        g.on('request', lambda r: g.ext.append(r.url) if r.url.startswith('http') and not r.url.startswith(U) else None)
        g.goto(U); g.evaluate('navigator.serviceWorker.ready.then(()=>1)'); g.wait_for_timeout(600); return c, g
    # todos los puzles, de la portada al tutor, con la CSP puesta
    c, g = page()
    for z in ['2x2', '3x3', '4x4', '5x5', 'pyraminx', 'skewb']:
        g.goto(U); g.click('[data-puzzle="%s"]' % z); g.get_by_role('button', name=re.compile('de ejemplo')).click()
        g.click('text=Resolver y enseñarme'); g.wait_for_selector('.dock .go'); g.click('.dock .go'); g.wait_for_timeout(300)
        ok(z + ': llega al tutor con CSP', True)
    # fotos (blob:) con la CSP puesta
    g.goto(U); g.click('[data-puzzle="3x3"]'); g.click('text=Empezar con fotos')
    g.locator('input[type=file][multiple]').set_input_files(sorted(glob.glob(ROOT + '/test/photos/shuf/*.jpg')))
    g.wait_for_selector('text=Revisa los colores'); ok('las 6 fotos se leen con CSP', True)
    # foto suelta: se sigue pudiendo mover y ampliar tras liberar su memoria
    g.goto(U); g.click('[data-puzzle="3x3"]'); g.click('text=Empezar con fotos'); g.click('text=Prefiero hacerlas')
    g.locator('input[type=file]:not([multiple])').first.set_input_files(ROOT + '/test/photos/f0.jpg'); g.wait_for_timeout(500)
    px = "(()=>{const c=[...document.querySelectorAll('canvas')].find(c=>c.width>100),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=0;for(let i=0;i<d.length;i+=4)s=(s*31+d[i])%1e9;return s})()"
    a1 = g.evaluate(px); g.locator('input[type=range]').first.evaluate("e=>{e.value='2';e.dispatchEvent(new Event('input',{bubbles:true}))}")
    ok('la foto suelta se amplía', a1 != g.evaluate(px))
    ok('letras propias cargadas', g.evaluate("[...document.fonts].filter(f=>f.status==='loaded').length") >= 3 and g.evaluate("![...document.fonts].some(f=>f.status==='error')"))
    ok('nada bloqueado por la CSP ni errores', not g.bad, g.bad[:3]); ok('ninguna petición a otros servidores', not g.ext, g.ext[:3])
    g.evaluate("()=>{const s=document.createElement('script');s.textContent='window.__mal=1';document.body.appendChild(s);const d=document.createElement('div');d.innerHTML='<img src=x onerror=\"window.__mal=1\">';document.body.appendChild(d)}")
    g.wait_for_timeout(300); ok('un script inyectado no se ejecuta', g.evaluate('window.__mal') is None)
    g.goto('about:blank'); g.goto('data:text/html,<iframe src="%s"></iframe>' % U); g.wait_for_timeout(500)
    ok('no se puede incrustar en otra web', all(not f.url.startswith(U) for f in g.frames)); c.close()
    # copia sin conexión: primera visita, tras un error y tras abrir otro archivo
    for bad in [None, 'no-existe', 'manifest.webmanifest']:
        c, g = page()
        if bad: g.goto(U + bad); g.wait_for_timeout(400)
        c.set_offline(True)
        try: g.goto(U); g.wait_for_selector('[data-puzzle="3x3"]', timeout=4000); good = True
        except Exception as e: good = False
        ok('sin conexión tras abrir ' + (bad or 'solo la portada'), good)
        if good: ok('  con sus letras', g.evaluate("document.fonts.load('700 20px \"DM Sans\"').then(f=>f.length===1)"))
        c.close()
    b.close()
print('FALLOS:', fails or 'ninguno'); sys.exit(1 if fails else 0)
