import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Aviso "Instalar la app": sale al entrar desde el móvil, explica iPhone/Android, no sale en escritorio
# (sin diálogo nativo) ni abierta como app, y "Ahora no" lo oculta hasta la próxima visita.
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','8766','--directory',ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = 'http://localhost:8766/'
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
fails = []
def check(name, ok):
    print(('OK   ' if ok else 'FALLO'), name)
    if not ok: fails.append(name)

async def visible(pg):
    await pg.wait_for_timeout(1500)
    return await pg.evaluate("!!document.querySelector('.pwa-install.on')")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # iPhone: instrucciones de Compartir
        ctx = await b.new_context(viewport={'width':390,'height':820}, user_agent=IPHONE, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL)
        check('iPhone: aviso visible al entrar', await visible(pg))
        txt = await pg.inner_text('.pwa-install')
        check('iPhone: explica Compartir → Añadir a pantalla de inicio', 'Compartir' in txt and 'Añadir a pantalla de inicio' in txt)
        check('portada: tarjeta Instalar', await pg.locator('text=Instalar Cubo Tutor').count() == 1)
        await pg.click('.pwa-install .pi-no'); await pg.wait_for_timeout(500)
        check('Ahora no: se oculta', await pg.locator('.pwa-install').count() == 0)
        await pg.reload()
        check('Ahora no: no vuelve en la misma visita', not await visible(pg))
        await pg.click('text=Instalar Cubo Tutor')
        check('botón de la portada lo vuelve a abrir', await visible(pg))
        check('sin errores JS (iPhone)', not errs); await ctx.close()
        # nueva visita (sessionStorage nuevo): vuelve a salir
        ctx = await b.new_context(viewport={'width':390,'height':820}, user_agent=IPHONE, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); await pg.goto(URL)
        check('iPhone: nueva visita, vuelve a salir', await visible(pg)); await ctx.close()
        # Android sin diálogo nativo: instrucciones de menú
        ctx = await b.new_context(viewport={'width':412,'height':860}, user_agent=ANDROID, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); await pg.goto(URL)
        check('Android: aviso visible', await visible(pg))
        txt = await pg.inner_text('.pwa-install')
        check('Android: explica Instalar aplicación desde el menú', 'Instalar aplicación' in txt)
        # simula el diálogo nativo de Chrome
        await pg.evaluate("""() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__prompted = true; }; e.userChoice = Promise.resolve({outcome:'accepted'}); window.dispatchEvent(e); }""")
        await pg.wait_for_timeout(300)
        check('Android: con diálogo nativo sale el botón Instalar', (await pg.inner_text('.pwa-install .pi-go')).strip() == 'Instalar')
        await pg.click('.pwa-install .pi-go'); await pg.wait_for_timeout(300)
        check('Android: Instalar abre el diálogo nativo', await pg.evaluate('!!window.__prompted'))
        await ctx.close()
        # Escritorio sin diálogo: no sale
        ctx = await b.new_context(viewport={'width':1280,'height':800})
        pg = await ctx.new_page(); await pg.goto(URL)
        check('escritorio sin diálogo nativo: no sale', not await visible(pg))
        await pg.evaluate("""() => { const e = new Event('beforeinstallprompt'); e.prompt = () => {}; window.dispatchEvent(e); }""")
        check('escritorio con diálogo nativo: sale', await visible(pg)); await ctx.close()
        # Abierta como app instalada (iOS standalone): no sale
        ctx = await b.new_context(viewport={'width':390,'height':820}, user_agent=IPHONE, is_mobile=True, has_touch=True)
        await ctx.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true })")
        pg = await ctx.new_page(); await pg.goto(URL)
        check('app instalada: no sale el aviso', not await visible(pg))
        check('app instalada: sin tarjeta Instalar en portada', await pg.locator('text=Instalar Cubo Tutor').count() == 0)
        await ctx.close()
        await b.close()
asyncio.run(main())
srv.terminate()
print('TODO OK' if not fails else 'FALLOS: %d' % len(fails))
