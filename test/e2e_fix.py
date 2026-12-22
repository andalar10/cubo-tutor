"""«Me he liado»: colores del momento, corregir y seguir, cancelar, fotos nuevas y progreso, en 3x3 y 5x5."""
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, glob
from playwright.async_api import async_playwright
fails=[]; SHOTS=ROOT+'/shots'; os.makedirs(SHOTS,exist_ok=True)
def ok(n,c,x=''):
    print('OK ' if c else 'MAL',n,'' if c else x)
    if not c: fails.append(n)
ENG="const A=__cubo.A,E=A.puzzle==='5x5'?__cubo.C5:CuboSolver,k=A.puzzle==='5x5'?5:3;"
# ¿mismo cubo salvo postura?
SAME="(a,b)=>{"+ENG+"for(const t of ['','x',\"x'\",'x2','z',\"z'\"])for(const y of ['','y',\"y'\",'y2'])if(E.applyAlg(a.split(''),t+' '+y).join('')===b)return true;return false}"
async def run(b,puz,frac):
    pg=await (await b.new_context(viewport={'width':390,'height':844})).new_page(); pg.on('pageerror',lambda e:ok(puz+' sin errores',False,str(e)))
    await pg.goto('file://'+ROOT+'/index.html'); await pg.click(f'[data-puzzle="{puz}"]'); await pg.click('text=Cubo de ejemplo'); await pg.click('text=Resolver y enseñarme')
    P="localStorage.getItem('cubotutor.progress'+"+('5' if puz=='5x5' else '3')+")"
    # colocarse a mitad de una lección avanzada con el progreso guardado
    await pg.evaluate("f=>{"+ENG+"const ls=A.result.lessons;let i=Math.floor(ls.length*f);while(ls[i].moves.length<3)i++;localStorage.setItem('cubotutor.progress'+k,JSON.stringify({state:A.state.join(''),names:A.names,levels:A.levels,li:i,mi:2,stage:ls[i].stage}))}",frac)
    await pg.reload(); await pg.click(f'[data-puzzle="{puz}"]'); await pg.click('text=Seguir donde lo dejé'); prog=await pg.evaluate(P)
    await pg.screenshot(path=f'{SHOTS}/fix_{puz}_{frac}_a.png')
    want=await pg.evaluate("p=>{"+ENG+"p=JSON.parse(p);const l=A.result.lessons[p.li];return E.applyAlg(l.before,l.moves.slice(0,p.mi)).join('')}",prog)
    await pg.click('.lost'); got=await pg.evaluate("__cubo.A.state.join('')")
    ok(f'{puz} {frac}: colores del momento',await pg.evaluate(f"([a,b])=>({SAME})(a,b)",[want,got])); ok(f'{puz} {frac}: blanco arriba y válido','correctos' in await pg.inner_text('.status'),await pg.inner_text('.status'))
    await pg.screenshot(path=f'{SHOTS}/fix_{puz}_{frac}_b.png')
    # pintar y arrepentirse: vuelve al mismo movimiento
    await pg.locator('.pal').nth(0).click(); await pg.locator('.pal').nth(1).click(); await pg.locator('.stk:not(.center)').nth(3).click()
    await pg.click('text=Volver a la guía sin cambios'); ok(f'{puz} {frac}: cancelar deja todo igual',prog==await pg.evaluate(P))
    # botón de la cabecera, en plena animación
    await pg.click('.dock .go'); await pg.click('.back'); await pg.wait_for_selector('text=Revisa los colores de ahora'); ok(f'{puz} {frac}: la cabecera abre lo mismo',True)
    # el cubo real lleva un giro equivocado
    await pg.click('.back'); await pg.click('.lost'); real=await pg.evaluate("()=>{"+ENG+"return E.applyAlg(A.state,\"R U F'\").join('')}")
    diff=await pg.evaluate("r=>[...r].map((c,i)=>[i,c]).filter(([i,c])=>__cubo.A.state[i]!==c)",real); per=25 if puz=='5x5' else 9; pos=[0,2,1,5,4,3]
    for c in 'URFDLB':
        todo=[i for i,x in diff if x==c]
        if not todo: continue
        await pg.locator('.pal').nth('URFDLB'.index(c)).click()
        for i in todo: await pg.locator('.fgrid').nth(pos.index(i//per)).locator('.stk').nth(i%per).click()
    ok(f'{puz} {frac}: pintado como el real',real==await pg.evaluate("__cubo.A.state.join('')"))
    await pg.click('text=Seguir desde aquí'); await pg.wait_for_selector('.dock .bigmove')
    r=await pg.evaluate("r=>{"+ENG+"const p=JSON.parse(localStorage.getItem('cubotutor.progress'+k));let s=r.split('');A.result.lessons.forEach(l=>s=E.applyAlg(s,l.moves));return {save:p.state===r,first:A.result.lessons.slice(0,p.li).every(l=>!l.moves.length),ok:E.isSolved(s),fix:A.fix}}",real)
    ok(f'{puz} {frac}: guía nueva desde el cubo real, guardada',r=={'save':True,'first':True,'ok':True,'fix':None},r)
    a=await pg.evaluate(P); await pg.reload(); await pg.click(f'[data-puzzle="{puz}"]'); await pg.click('text=Seguir donde lo dejé'); ok(f'{puz} {frac}: al volver otro día sigue la nueva',a==await pg.evaluate(P))
    if puz=='3x3': # fotos nuevas
        await pg.click('.lost'); await pg.click('text=Hacer 6 fotos nuevas'); await pg.click('.back'); ok('de las fotos se vuelve a los colores',await pg.locator('text=Seguir desde aquí').count()==1)
        await pg.click('text=Hacer 6 fotos nuevas'); await pg.locator('input[multiple]').set_input_files(sorted(glob.glob(ROOT+'/test/photos/shuf/s*.jpg'))); await pg.wait_for_selector('text=Seguir desde aquí')
        ok('fotos nuevas leídas',await pg.evaluate("__cubo.A.state.join('')")==open(ROOT+'/test/photos/state.txt').read().strip()); await pg.click('text=Seguir desde aquí'); await pg.wait_for_selector('.dock .bigmove')
        await pg.click('.brand'); await pg.click('[data-puzzle="3x3"]'); await pg.click('text=Cubo de ejemplo'); ok('un cubo nuevo no hereda la corrección',await pg.locator('text=Resolver y enseñarme').count()==1)
    await pg.context.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader'])
        await asyncio.gather(*[run(b,z,f) for z,f in [('3x3',.3),('3x3',.75),('5x5',.2),('5x5',.45),('5x5',.8)]]); await b.close()
    print('TODO OK' if not fails else f'{len(fails)} FALLOS {fails}'); raise SystemExit(bool(fails))
asyncio.run(main())
