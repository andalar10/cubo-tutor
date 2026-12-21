import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio
from playwright.async_api import async_playwright
truth=open(ROOT+'/test/photos/state.txt').read().strip()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':820})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file://'+ROOT+'/index.html')
        await pg.click('[data-puzzle="3x3"]')
        await pg.click('text=Empezar con fotos')
        await pg.locator('input[multiple]').set_input_files([f'{ROOT}/test/photos/f{i}.jpg' for i in range(6)])
        await pg.wait_for_selector('text=Revisa los colores', timeout=15000)
        got = await pg.evaluate("window.__cubo.A.state.join('')")
        print('diferencias', sum(1 for i in range(54) if got[i]!=truth[i]), 'ERRS', errs)
        await b.close()
asyncio.run(main())
