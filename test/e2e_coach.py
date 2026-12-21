import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=swiftshader'])
        pg = await b.new_page(viewport={'width':390,'height':820})
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto('file://'+ROOT+'/index.html')
        await pg.click('[data-puzzle="3x3"]')
        await pg.click('text=Cubo de ejemplo')
        await pg.click('text=Resolver y enseñarme')
        # la 1ª lección puede ser solo informativa ("Aristas que ya están bien"): saltarla
        for _ in range(6):
            if await pg.locator('.coach').count(): break
            await pg.click('[aria-label="Lección siguiente"]'); await pg.wait_for_timeout(200)
        await pg.wait_for_selector('.coach'); await pg.click('.more summary'); await pg.fill('#speed','3')
        await pg.screenshot(path='shots/c1.png', full_page=True)
        print('coach:', (await pg.inner_text('.coach')).replace('\n',' | '))
        n=0
        # pulsar el botón grande hasta cruzar a la lección siguiente y a otros pasos
        seen=set()
        for i in range(1500):
            t = await pg.inner_text('.coach')
            if 'lección terminada' in t.lower():
                btn = pg.locator('.coach .btn.primary')
                if 'Terminar' in await btn.inner_text(): break
                await btn.click(); await pg.wait_for_timeout(120)
                continue
            if not await pg.locator('.coach').count(): break
            await pg.locator('.coach .btn.primary').click()
            await pg.wait_for_timeout(190)
            if not await pg.locator('.lesson .kicker').count(): break
            k = await pg.inner_text('.lesson .kicker')
            if k.split('·')[0] not in seen:
                seen.add(k.split('·')[0]); await pg.screenshot(path='shots/c_%d.png'%len(seen), full_page=True)
        print('pasos vistos', sorted(seen))
        # el cubo debe estar resuelto
        res = await pg.evaluate("window.__cubo.A.result.finalState.join('')")
        print('final', res[:9], 'ERRS', errs[:3])
        await b.close()
asyncio.run(main())
