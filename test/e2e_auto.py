import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, glob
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
        await pg.screenshot(path=ROOT+'/shots/capture_v12.png')
        files=sorted(glob.glob(ROOT+'/test/photos/shuf/s*.jpg'))
        await pg.locator('input[multiple]').set_input_files(files)
        await pg.wait_for_selector('text=Revisa los colores', timeout=20000)
        got = await pg.evaluate("window.__cubo.A.state.join('')")
        print('diferencias', sum(1 for i in range(54) if got[i]!=truth[i]), 'ERRS', errs)
        print(await pg.evaluate("window.__cubo.A.autoNote"))
        await pg.screenshot(path=ROOT+'/shots/review_v12.png')
        # 5 fotos: debe avisar
        await pg.click('text=Volver a las fotos')
        await pg.locator('input[multiple]').set_input_files(files[:5])
        await pg.wait_for_selector('text=hacen falta 6', timeout=10000)
        print('5 fotos ->', await pg.inner_text('[role=status]'))
        # foto repetida
        await pg.locator('input[multiple]').set_input_files(files[:5]+[files[0]])
        await pg.wait_for_selector('text=mismo color', timeout=10000)
        print('repetida ->', await pg.inner_text('[role=status]'))
        await b.close()
asyncio.run(main())
