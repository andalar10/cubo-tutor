"""Diseño: sin scroll horizontal, acción principal a la vista, teclado/mando, modo tele, errores de foto y progreso del 3x3."""
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, tempfile
from playwright.async_api import async_playwright
URL='file://'+ROOT+'/index.html'; fails=[]
TVUA='Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 Chrome/120 Safari/537.36'
def ok(name, cond, extra=''):
    print('OK ' if cond else 'MAL', name, extra)
    if not cond: fails.append(name)
OVF="document.documentElement.scrollWidth-innerWidth"
ACT="document.activeElement.className"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=swiftshader'])
        async def page(w,h,**k):
            c=await b.new_context(viewport={'width':w,'height':h},**k); pg=await c.new_page()
            pg.on('pageerror', lambda e: ok('sin errores de página', False, str(e))); await pg.goto(URL); return pg
        # tamaños: nada se sale y el botón principal se ve junto con el cubo
        for w,h in [(320,568),(360,740),(390,844),(844,390),(820,1180),(1180,820),(1440,900),(1920,1080)]:
            pg=await page(w,h); o=[await pg.evaluate(OVF)]
            await pg.click('[data-puzzle="3x3"]'); o.append(await pg.evaluate(OVF))
            await pg.click('text=Empezar con fotos'); await pg.click('text=Prefiero hacerlas'); o.append(await pg.evaluate(OVF))
            await pg.click('.back'); await pg.click('text=Cubo de ejemplo'); o.append(await pg.evaluate(OVF))
            await pg.click('text=Resolver y enseñarme'); o.append(await pg.evaluate(OVF))
            seen=True
            for _ in range(6):
                await pg.wait_for_timeout(450)
                r=await pg.evaluate("(()=>{const g=document.querySelector('.dock .go').getBoundingClientRect(),d=document.querySelector('.dock').getBoundingClientRect(),s=document.querySelector('.scene').getBoundingClientRect();const tapa=!(d.right<=s.left||d.left>=s.right||d.top>=s.bottom-2||d.bottom<=s.top);return {g:g.top>=0&&g.bottom<=innerHeight+1,s:s.top>=-1&&s.bottom<=innerHeight,tapa}})()")
                if not(r['g'] and r['s'] and not r['tapa']): seen=(await pg.inner_text('.dock'),r)
                await pg.click('.dock .go')
            ok(f'{w}x{h} sin scroll horizontal', max(o)<=0, o); ok(f'{w}x{h} cubo y botón a la vista', seen is True, seen if seen is not True else '')
            await pg.context.close()
        # teclado: el foco no se pierde y hay pocas paradas hasta Resolver
        pg=await page(1440,900); await pg.click('[data-puzzle="3x3"]'); await pg.click('text=Cubo de ejemplo'); n=0
        while n<80:
            await pg.keyboard.press('Tab'); n+=1
            if await pg.evaluate("document.activeElement.textContent==='Resolver y enseñarme'"): break
        ok('pocas tabulaciones hasta Resolver', n<=25, n)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200); ok('el foco entra en la acción','go' in await pg.evaluate(ACT))
        for _ in range(4): await pg.keyboard.press('Enter'); await pg.wait_for_timeout(620)
        ok('el foco sigue tras 4 movimientos','go' in await pg.evaluate(ACT))
        # progreso del 3x3 y salida
        while not await pg.evaluate("localStorage.getItem('cubotutor.progress3')"): await pg.keyboard.press('Enter'); await pg.wait_for_timeout(620)
        a=await pg.evaluate("localStorage.getItem('cubotutor.progress3')"); await pg.reload(); await pg.click('[data-puzzle="3x3"]'); await pg.click('text=Seguir donde lo dejé')
        ok('3x3 sigue donde lo dejaste', a==await pg.evaluate("localStorage.getItem('cubotutor.progress3')"))
        await pg.click('.back'); ok('del tutor se vuelve a los colores', await pg.locator('text=Revisa los colores').count()==1)
        await pg.click('.brand'); ok('el logo lleva al menú', await pg.locator('.pgrid').count()==1); await pg.context.close()
        # fotos rotas
        pg=await page(390,844); bad=os.path.join(tempfile.mkdtemp(),'rota.jpg'); open(bad,'w').write('x')
        await pg.click('[data-puzzle="3x3"]'); await pg.click('text=Empezar con fotos'); await pg.click('text=Prefiero hacerlas')
        await pg.locator('input[type=file]:not([capture]):not([multiple])').set_input_files(bad); await pg.wait_for_selector('text=no se ha podido abrir'); ok('avisa de una foto que no se abre', True)
        await pg.locator('input[multiple]').set_input_files([bad]+[f'{ROOT}/test/photos/f{i}.jpg' for i in range(5)]); await pg.wait_for_selector('text=1 no se ha podido abrir'); ok('avisa también al elegir 6', True); await pg.context.close()
        # tele: solo con flechas y OK
        pg=await page(1920,1080,user_agent=TVUA); ok('la tele se detecta sola', await pg.evaluate("document.documentElement.classList.contains('tv')&&document.documentElement.dataset.theme==='dark'"))
        async def until(js,keys,mx=30):
            for i in range(mx):
                if await pg.evaluate(js): return True
                await pg.keyboard.press(keys[i%len(keys)])
            return await pg.evaluate(js)
        T="document.activeElement.textContent.includes('%s')"
        await pg.keyboard.press('ArrowRight'); ok('flecha derecha: 4x4', await pg.evaluate(T%'4x4')); await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('Enter')
        ok('mando llega a Cubo de ejemplo', await until(T%'Cubo de ejemplo',['ArrowRight','ArrowDown'])); await pg.keyboard.press('Enter')
        ok('mando llega a Resolver', await until(T%'Resolver y',['ArrowDown','ArrowRight'])); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        ok('mando en la acción','go' in await pg.evaluate(ACT)); ok('foco de tele bien visible', await pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--focus').trim()==='#ffd84a'")); ok('letra de tele', await pg.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)>=24"))
        await pg.keyboard.press('ArrowDown'); ok('flecha abajo sale del botón','go' not in await pg.evaluate(ACT)); await pg.keyboard.press('ArrowUp'); ok('flecha arriba vuelve','go' in await pg.evaluate(ACT))
        await b.close()
    print('TODO OK' if not fails else f'{len(fails)} FALLOS {fails}'); raise SystemExit(bool(fails))
asyncio.run(main())
