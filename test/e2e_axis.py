"""Axis Cube: dibujo 3D, copiar el cubo pieza a pieza, recorrido completo, seguir otro día, niveles, «Me he liado» y tamaños de pantalla."""
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, sys
from playwright.async_api import async_playwright
SHOTS=ROOT+'/shots'; os.makedirs(SHOTS,exist_ok=True); fails=[]
def ok(n,c,x=''):
    print('OK   ' if c else 'FALLO','axis: '+n,x if not c else '')
    if not c: fails.append(n)
K="localStorage.getItem('cubotutor.progressaxis')"; ST="__cubo.A.state.join('')"
FAST="e=>{e.max=60;e.value=60;e.dispatchEvent(new Event('input'))}"
OVF="document.documentElement.scrollWidth-innerWidth"
# al acabar cada giro, el dibujo tiene que ser el mismo que el del estado que dice el motor
ANIM="""async()=>{
  const {Shape3D,ENG}=window.__cubo,E=ENG.axis,host=document.createElement('div'); host.className='scene'; host.style.cssText='--H:300px;--n:1;width:300px;position:fixed;top:0;left:0;z-index:99'; document.body.appendChild(host);
  const c=new Shape3D(host,E),bad=[],pic=()=>[...host.querySelectorAll('.sp')].map(g=>[...g.querySelectorAll('.s')].map(p=>p.getAttribute('fill')+p.getAttribute('d').replace(/-?[\\d.]+/g,v=>Math.round(v*5))).sort().join()).filter(Boolean).sort().join('|');
  let s=E.scramble(12).state; const raf=window.requestAnimationFrame;
  for(const m of ['U',"R'",'F2','L','D',"B'",'x','y2',"z'"]){ c.setState(s); let last=''; const draw=c.draw; c.draw=function(){draw.call(c);last=pic()}; await c.move(m,30); c.draw=draw; s=E.applyAlg(s,m); c.setState(s); if(last!==pic())bad.push(m); if(c.turn)bad.push(m+' sin cerrar') }
  host.remove(); return bad }"""
async def copy(pg,target,only=None): # copia el cubo como lo haría una persona: elegir pieza y girarla
    for _ in range(80):
        if await pg.evaluate("t=>__cubo.A.state.join('')===t&&Object.values(__cubo.A.conf).filter(Boolean).length===26",target): return True
        slot=await pg.evaluate("+document.querySelector('.sp.hl').dataset.slot")
        want=await pg.evaluate("([t,s])=>{const E=__cubo.eng(),l=E.layout([...t])[s];return [l.id,l.rot]}",[target,slot])
        b=pg.locator(f'[data-fk="tp{want[0]}"]')
        if await b.count() and await b.get_attribute('aria-pressed')=='false': await b.click()
        for _ in range(4):
            if await pg.evaluate("([s,r])=>__cubo.eng().layout(__cubo.A.state)[s].rot===r",[slot,want[1]]): break
            await pg.click('[data-fk="spin"]')
        await pg.click('.okp')
    return False
async def run(b):
    ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None)
    await pg.goto('file://'+ROOT+'/index.html'); await pg.click('[data-puzzle="axis"]'); bad=await pg.evaluate(ANIM); ok('cada giro acaba donde toca',not bad,bad)
    ok('no ofrece fotos',await pg.locator('text=Empezar con fotos').count()==0)
    t=await pg.evaluate("(()=>{const E=__cubo.eng();return E.home(E.scramble(25).state).join('')})()")
    await pg.click('text=Copiar mi Axis Cube'); ok('empieza sin nada copiado','0 de 26' in await pg.inner_text('.status') and await pg.locator('text=Resolver y enseñarme').is_disabled())
    ok('se copia entero tocando piezas',await copy(pg,t)); ok('acepta el cubo copiado',not await pg.locator('text=Resolver y enseñarme').is_disabled(),await pg.inner_text('.status')); await pg.screenshot(path=SHOTS+'/axis_copy.png',full_page=True)
    # tocar una pieza en el dibujo la elige
    r=await pg.evaluate("(()=>{const g=[...document.querySelectorAll('.sp:not(.hl)')].pop();document.querySelector('.scene').scrollIntoView({block:'center'});const b=g.querySelector('.s').getBoundingClientRect();for(let y=b.top;y<b.bottom;y+=3)for(let x=b.left;x<b.right;x+=3){const e=document.elementFromPoint(x,y);if(e&&e.closest('.sp')===g)return[x,y,+g.dataset.slot]}})()")
    await pg.mouse.click(r[0],r[1]); ok('tocar una pieza la elige',await pg.evaluate("+document.querySelector('.sp.hl').dataset.slot")==r[2])
    # una pieza mal girada
    for _ in range(26):
        if await pg.evaluate("__cubo.eng().PIECES[__cubo.eng().pieceAt(__cubo.A.state,+document.querySelector('.sp.hl').dataset.slot)].kind")==3: break
        await pg.click('.okp')
    await pg.click('[data-fk="spin"]'); ok('una esquina mal girada bloquea y se explica',await pg.locator('text=Resolver y enseñarme').is_disabled() and 'esquina' in await pg.inner_text('.status'))
    await pg.click('[data-fk="spin"]'); await pg.click('[data-fk="spin"]'); ok('y se arregla girándola',await pg.evaluate(ST)==t)
    await pg.click('text=Resolver y enseñarme'); ok('primer paso','paso 1 de 8' in (await pg.inner_text('.st-num')).lower())
    await pg.click('.more > summary'); await pg.eval_on_selector('#speed',FAST); seen=set(); n=0
    while n<700:
        n+=1
        if await pg.locator('.done-card').count(): break
        k=await pg.inner_text('.st-num')
        if k not in seen and await pg.locator('.coach .bigmove').count():
            seen.add(k); await pg.screenshot(path=f'{SHOTS}/axis_paso{k[5]}.png'); await pg.click('.stageinfo > summary'); await pg.screenshot(path=f'{SHOTS}/axis_paso{k[5]}_info.png',full_page=True); await pg.click('.stageinfo > summary')
        await pg.click('.dock .go'); await pg.wait_for_function("!document.querySelector('.turning')")
        if n==8: a=await pg.evaluate(K); await pg.reload(); await pg.click('[data-puzzle="axis"]'); await pg.click('text=Seguir donde lo dejé'); ok('sigue donde lo dejaste',a and a==await pg.evaluate(K)); await pg.click('.more > summary'); await pg.eval_on_selector('#speed',FAST)
    ok('llega al final',await pg.locator('.done-card').count()==1,n); await pg.screenshot(path=SHOTS+'/axis_fin.png')
    await pg.click('.st-bar button:nth-child(8)'); await pg.wait_for_timeout(100)
    if await pg.locator('.levelrow').count():
        if not await pg.locator('.levelrow').is_visible(): await pg.click('.more > summary')
        await pg.click('text=Ya lo domino'); ok('nivel rápido guardado',await pg.evaluate("JSON.parse(localStorage.getItem('cubotutor.fast')).a8===true"))
    await pg.evaluate("()=>{const A=__cubo.A,ls=A.result.lessons;let i=Math.floor(ls.length*.4);while(ls[i].moves.length<3)i++;localStorage.setItem('cubotutor.progressaxis',JSON.stringify({state:A.state.join(''),names:A.names,levels:A.levels,li:i,mi:2,stage:ls[i].stage}))}")
    await pg.reload(); await pg.click('[data-puzzle="axis"]'); await pg.click('text=Seguir donde lo dejé'); prog=await pg.evaluate(K)
    want=await pg.evaluate("p=>{p=JSON.parse(p);const E=__cubo.eng(),l=__cubo.A.result.lessons[p.li];return E.home(E.applyAlg(l.before,l.moves.slice(0,p.mi))).join('')}",prog)
    await pg.click('.lost'); ok('«Me he liado» enseña cómo debería estar',want==await pg.evaluate(ST) and 'encaja' in await pg.inner_text('.status')); await pg.screenshot(path=SHOTS+'/axis_liado.png',full_page=True)
    await pg.click('text=Volver a la guía sin cambios'); ok('cancelar no cambia nada',prog==await pg.evaluate(K))
    await pg.click('.lost'); real=await pg.evaluate("__cubo.eng().applyAlg(__cubo.A.state,\"R U F'\").join('')"); ok('se corrigen solo las distintas',await copy(pg,real)); await pg.click('text=Seguir desde aquí'); await pg.wait_for_selector('.dock .bigmove')
    ok('guía nueva desde el real',await pg.evaluate("r=>{const E=__cubo.eng(),R=__cubo.A.result;let s=R.lessons[0].before;R.lessons.forEach(l=>s=E.applyAlg(s,l.moves));return E.isSolved(s)&&__cubo.A.state.join('')===r}",real))
    await pg.click('.lost'); await pg.click('text=Copiarlo entero otra vez'); ok('se puede empezar de cero','0 de 26' in await pg.inner_text('.status'))
    await pg.click('.brand'); await pg.click('[data-puzzle="3x3"]'); await pg.click('text=Poner los colores a mano'); ok('el 3x3 sigue igual',await pg.locator('.stk').count()==54)
    ok('sin errores de consola',not errs,errs[:3]); await ctx.close()
async def sizes(b):
    async def one(w,hh):
        ctx=await b.new_context(viewport={'width':w,'height':hh}); pg=await ctx.new_page(); await pg.goto('file://'+ROOT+'/index.html'); await pg.click('[data-puzzle="axis"]'); o=[await pg.evaluate(OVF)]
        await pg.click('text=Copiar mi'); o.append(await pg.evaluate(OVF)); await pg.screenshot(path=f'{SHOTS}/axis_copy_{w}.png',full_page=True); small=await pg.evaluate("[...document.querySelectorAll('.copybox button')].filter(b=>b.getBoundingClientRect().height<43.5).length")
        await pg.click('.back'); await pg.click('button:has-text("de ejemplo")'); await pg.click('text=Resolver y enseñarme'); o.append(await pg.evaluate(OVF)); vis=True
        for _ in range(5):
            await pg.wait_for_timeout(450); vis=vis and await pg.evaluate("(()=>{const g=document.querySelector('.dock .go').getBoundingClientRect(),d=document.querySelector('.dock').getBoundingClientRect(),s=document.querySelector('.scene').getBoundingClientRect();return g.top>=0&&g.bottom<=innerHeight+1&&s.top>=-1&&s.bottom<=innerHeight&&(d.right<=s.left||d.left>=s.right||d.top>=s.bottom-2)})()"); await pg.click('.dock .go')
        await pg.screenshot(path=f'{SHOTS}/axis_learn_{w}.png'); ok(f'{w}x{hh}: sin scroll horizontal, botones grandes y todo a la vista',max(o)<=0 and vis and not small,(o,vis,small)); await ctx.close()
    await asyncio.gather(*[one(*t) for t in [(320,568),(360,740),(844,390),(820,1180),(1440,900),(1920,1080)]])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader']); await asyncio.gather(run(b),sizes(b)); await b.close()
    print('TODO OK' if not fails else f'{len(fails)} FALLOS {fails}'); raise SystemExit(bool(fails))
asyncio.run(main())
