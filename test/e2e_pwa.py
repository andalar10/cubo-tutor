import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','8765','--directory',ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':390,'height':820})
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/')
        await pg.click('[data-puzzle="3x3"]')
        await pg.evaluate("navigator.serviceWorker.ready.then(()=>1)")
        await pg.wait_for_timeout(800)
        print('controller tras recargar:', end=' ')
        await pg.reload(); await pg.click('[data-puzzle="3x3"]'); await pg.wait_for_timeout(500)
        print(await pg.evaluate("!!navigator.serviceWorker.controller"))
        man = await pg.evaluate("fetch(document.querySelector('link[rel=manifest]').href).then(r=>r.json())")
        print('manifest', man['name'], [i['sizes'] for i in man['icons']])
        for i in man['icons']:
            r = await pg.evaluate("u=>fetch(u).then(r=>r.status)", '/'+i['src']); print(' icono', i['src'], r)
        keys = await pg.evaluate("caches.keys()"); print('cachés', keys)
        # sin conexión
        await ctx.set_offline(True)
        await pg.reload(); await pg.click('[data-puzzle="3x3"]'); await pg.wait_for_selector('text=Aprende a resolver el cubo')
        print('offline OK, título:', await pg.title())
        await pg.click('text=Cubo de ejemplo'); await pg.wait_for_selector('text=Revisa los colores'); print('offline: flujo OK')
        print('ERRS', errs)
        await b.close()
asyncio.run(main())
srv.terminate()
