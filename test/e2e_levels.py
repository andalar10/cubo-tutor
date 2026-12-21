import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=swiftshader'])
        ctx = await b.new_context(viewport={'width':390,'height':844})
        pg = await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file://'+ROOT+'/index.html')
        await pg.click('[data-puzzle="3x3"]')
        await pg.click('text=Cubo de ejemplo')
        await pg.click('text=Resolver y enseñarme')
        await pg.wait_for_selector('.more')
        async def openmore():
            if not await pg.evaluate("document.querySelector('.more').open"): await pg.click('.more summary')
        await openmore()
        t0 = await pg.inner_text('.levelrow')
        n0 = await pg.locator('.lesson .coach .lbl').first.inner_text() if await pg.locator('.coach').count() else ''
        # ir a un paso intermedio (3) y marcarlo como dominado
        await pg.click('.stepper .st-bar button[aria-label^="Ir al paso 3"]'); await pg.wait_for_timeout(300)
        await openmore()
        await pg.click('text=Ya lo domino'); await pg.wait_for_timeout(500)
        await openmore()
        t1 = await pg.inner_text('.levelrow')
        kick = await pg.inner_text('.lesson .lhead .kicker')
        print('antes:', t0.replace('\n',' | ')); print('después:', t1.replace('\n',' | ')); print(kick)
        labs = await pg.locator('.lesson .coach .lbl').all_inner_texts()
        print('bloque actual:', labs[:1])
        # revertir
        await openmore(); await pg.click('text=Volver al método para aprender'); await pg.wait_for_timeout(500)
        await openmore()
        print('revertido:', (await pg.inner_text('.levelrow')).replace('\n',' | '))
        # persistencia: marcar y recargar
        await openmore(); await pg.click('text=Ya lo domino'); await pg.wait_for_timeout(400)
        await pg.reload(); await pg.click('[data-puzzle="3x3"]'); await pg.click('text=Cubo de ejemplo')
        note = await pg.inner_text('.method')
        print('método:', note.replace('\n',' | ')[:240])
        await pg.click('text=Empezar de cero'); await pg.wait_for_timeout(200)
        print('tras reset:', 'dominados' in await pg.inner_text('.method'))
        # recorrido completo en nivel fácil mezclado con rápido llega a cubo resuelto
        print('ERRS', errs)
        await b.close()
asyncio.run(main())
