import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, json
from playwright.async_api import async_playwright
truth=open(ROOT+'/test/photos/state.txt').read().strip()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':820})
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto('file://'+ROOT+'/index.html')
        await pg.click('[data-puzzle="3x3"]')
        await pg.click('text=Empezar con fotos'); await pg.click('text=Prefiero hacerlas una por una')
        for i in range(6):
            inp = pg.locator('input[type=file]:not([capture]):not([multiple])')
            await inp.set_input_files(f'{ROOT}/test/photos/f{i}.jpg')
            await pg.wait_for_timeout(250)
            if i==0: await pg.screenshot(path='shots/6_capture.png', full_page=True)
            await pg.click('#use')
            await pg.wait_for_timeout(150)
        await pg.screenshot(path='shots/7_after6.png', full_page=True)
        await pg.click('text=Revisar colores')
        await pg.wait_for_timeout(300)
        got = await pg.evaluate("window.__cubo.A.state.join('')")
        names = await pg.evaluate("JSON.stringify(window.__cubo.A.names)")
        diff=[i for i in range(54) if got[i]!=truth[i]]
        print('names',names)
        print('diferencias',len(diff),diff)
        print(await pg.inner_text('.status'))
        await pg.screenshot(path='shots/8_review_photo.png', full_page=True)
        print('ERRS',errs)
        await b.close()
asyncio.run(main())
