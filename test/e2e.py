import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, sys, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=swiftshader'])
        pg = await b.new_page(viewport={'width':390,'height':820}, device_scale_factor=1)
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE '+m.type+' '+m.text) if m.type in ('error',) else None)
        await pg.goto('file://'+ROOT+'/index.html')
        await pg.click('[data-puzzle="3x3"]')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path='shots/1_intro.png')
        # ejemplo -> revisión
        await pg.click('text=Cubo de ejemplo')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='shots/2_review.png', full_page=True)
        st = await pg.inner_text('.status')
        print('STATUS:', st)
        await pg.click('text=Resolver y enseñarme')
        await pg.wait_for_timeout(600)
        await pg.screenshot(path='shots/3_learn0.png')
        # avanzar 6 pasos con animación
        for i in range(6):
            await pg.click('button[aria-label="Un movimiento adelante"]')
            await pg.wait_for_timeout(700)
        await pg.screenshot(path='shots/4_learn_mid.png')
        # reproducir lección
        await pg.click('button[aria-label="Reproducir"]')
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path='shots/5_play.png', full_page=True)
        print('ERRS', errs)
        await b.close()
asyncio.run(main())
