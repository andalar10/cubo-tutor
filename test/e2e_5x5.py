# 5x5: fotos giradas y barajadas -> estado correcto, animaciones 3D, recorrido completo del tutor, seguir donde lo dejaste.
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, random, tempfile
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
BASE={'U':(235,235,228),'D':(240,200,30),'R':(200,35,30),'L':(235,120,25),'F':(25,150,70),'B':(30,80,190)}
SHOTS=ROOT+'/shots'; os.makedirs(SHOTS, exist_ok=True)
def photos(state, d):
    rnd=random.Random(3); out=[]
    for f in range(6):
        W=800; img=Image.new('RGB',(W,W),(40,44,46)); dr=ImageDraw.Draw(img); g=W*.86; x0=(W-g)/2; c=g/5; k=rnd.uniform(.8,1.1)
        for i in range(25):
            col=tuple(min(255,int(v*k*rnd.uniform(.94,1.06))) for v in BASE[state[f*25+i]]); x=x0+(i%5)*c; y=x0+(i//5)*c
            dr.rounded_rectangle([x+5,y+5,x+c-5,y+c-5],radius=10,fill=col)
        p=f'{d}/{rnd.random()}.jpg'; img.rotate(90*rnd.randrange(4)).save(p,quality=88); out.append(p)
    rnd.shuffle(out); return out
# compara el color pintado en cada hueco del cubo 3D tras animar con el estado que calcula el solucionador
ANIM="""async () => {
  const {Cube3D,C5}=window.__cubo, host=document.createElement('div'); host.className='scene'; host.style.cssText='--S:30px;position:fixed;left:0;top:0;width:360px;height:300px;z-index:99'; document.body.appendChild(host);
  const cube=new Cube3D(host,C5), bad=[]; cube.rx=0; cube.ry=0; cube.applyView();
  const ids=[...Array(150).keys()];
  const center=e=>{const r=e.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]};
  const views=[[0,0],[-90,0],[0,-90],[0,90],[0,180],[90,0]], snap=()=>views.map(v=>{cube.rx=v[0];cube.ry=v[1];cube.applyView();return ids.map(i=>center(cube.stk[i]))});
  const home=snap(); const orig=Element.prototype.animate; const mv=['Rw',"Rw'",'Lw','Uw','Uw2','Dw',"Fw'",'Bw',"3Rw'",'3Rw','R','U',"D'",'F2','B','L','x','y',"z'"];
  for(const m of mv){
    let done; Element.prototype.animate=function(k,o){const a=orig.call(this,k,{...o,duration:1,easing:'linear'});a.pause();a.currentTime=0.99999;const w={cancel(){a.cancel()},set onfinish(f){done=()=>f()}};return w};
    const p=cube.move(m,10); const end=snap(); Element.prototype.animate=orig; const dest=C5.track(ids,[m]);
    let err=0; for(let v=0;v<6;v++)for(const i of ids){const a=end[v][i],b=home[v][dest[i]];err=Math.max(err,Math.hypot(a[0]-b[0],a[1]-b[1]))}
    if(err>1.5) bad.push([m,err]); done(); await p; if(document.querySelector('.plate')) bad.push([m,'placa']);
  }
  host.remove(); return bad; }"""
async def main():
    fails=[]
    def ok(n,c,x=''):
        print('OK   ' if c else 'FALLO',n,x if not c else ''); fails.append(n) if not c else None
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None)
        await pg.goto('file://'+ROOT+'/index.html'); await pg.screenshot(path=SHOTS+'/5_home.png',full_page=True)
        await pg.click('[data-puzzle="5x5"]'); await pg.screenshot(path=SHOTS+'/5_intro.png',full_page=True)
        ok('animaciones 5x5', not (bad:=await pg.evaluate(ANIM)), bad)
        # fotos
        truth=await pg.evaluate("(()=>{let a=11;const r=()=>(a=(a*16807)%2147483647)/2147483647;return window.__cubo.C5.scramble(60,r).state.join('')})()")
        await pg.click('text=Empezar con fotos'); await pg.click('summary:has-text("una por una")'); await pg.screenshot(path=SHOTS+'/5_capture.png',full_page=True)
        with tempfile.TemporaryDirectory() as d:
            await pg.locator('input[multiple]').set_input_files(photos(truth,d)); await pg.wait_for_selector('text=Revisa los colores',timeout=30000)
        got=await pg.evaluate("window.__cubo.A.state.join('')"); ok('fotos 5x5 giradas y barajadas', got==truth, sum(a!=c for a,c in zip(got,truth)))
        ok('colores válidos','correctos' in await pg.inner_text('.status')); await pg.screenshot(path=SHOTS+'/5_review.png',full_page=True)
        # pintar una pegatina mal bloquea y se avisa
        await pg.locator('.pal').nth(1).click(); first=pg.locator('.stk:not(.center)').first; was=await pg.evaluate("window.__cubo.A.state[0]"); await pg.locator('.pal').nth(1).click()
        i=[k for k in range(6) if 'URFDLB'[k]!=was][0]; await pg.locator('.pal').nth(i).click(); await first.click()
        ok('color erróneo bloquea', await pg.locator('text=Resolver y enseñarme').is_disabled())
        await pg.locator('.pal').nth('URFDLB'.index(was)).click(); await first.click()
        await pg.click('text=Resolver y enseñarme'); await pg.wait_for_selector('.stepper')
        ok('empieza en el paso 1 de 12','paso 1 de 12' in (await pg.inner_text('.st-num')).lower())
        # recorrido: todas las lecciones con el botón grande (una captura por paso)
        await pg.click('.more > summary'); await pg.eval_on_selector('#speed',"e=>{e.max=60;e.value=60;e.dispatchEvent(new Event('input'))}")
        seen=set(); n=0
        while n<2500:
            n+=1
            if await pg.locator('.done-card').count(): break
            k=await pg.inner_text('.st-num')
            if k not in seen: seen.add(k); await pg.screenshot(path=f'{SHOTS}/5_paso{len(seen):02d}.png',full_page=True)
            btn=pg.locator('.coach .btn.primary')
            await (btn if await btn.count() else pg.locator('[aria-label="Lección siguiente"]')).click()
            await pg.wait_for_function("!document.querySelector('.lgroup')")
            if n==40: # a mitad: recargar y seguir
                await pg.wait_for_timeout(150); a=await pg.evaluate("localStorage.getItem('cubotutor.progress5')"); await pg.reload(); await pg.click('[data-puzzle="5x5"]'); await pg.screenshot(path=SHOTS+'/5_seguir.png'); await pg.click('text=Seguir donde lo dejé'); await pg.wait_for_selector('.coach, .lesson')
                ok('sigue donde lo dejaste', a==await pg.evaluate("localStorage.getItem('cubotutor.progress5')"))
                await pg.click('.more > summary'); await pg.eval_on_selector('#speed',"e=>{e.max=60;e.value=60;e.dispatchEvent(new Event('input'))}")
        ok('llega a cubo resuelto', await pg.locator('.done-card').count()==1, n); print('pasos vistos',len(seen),sorted(seen))
        shown=await pg.evaluate("(()=>{const f=[...document.querySelectorAll('.scene .s')].map(e=>e.style.getPropertyValue('--sc'));const c={};f.forEach(x=>c[x]=(c[x]||0)+1);return c})()"); ok('150 pegatinas, 25 por color', sorted(shown.values())==[25]*6, shown)
        ok('progreso borrado al terminar', await pg.evaluate("localStorage.getItem('cubotutor.progress5')")is None)
        # niveles del 3x3 dentro del 5x5
        await pg.click('.st-bar button:nth-child(8)'); await pg.wait_for_timeout(200)
        if not await pg.locator('.levelrow').is_visible(): await pg.click('.more > summary')
        await pg.click('text=Ya lo domino'); await pg.wait_for_timeout(500)
        ok('nivel rápido del paso 3 del 3x3', await pg.evaluate("window.__cubo.A.levels[3]===false") and 'paso 3 del 3x3' in (await pg.inner_text('.st-num')).lower())
        # volver al 3x3 no arrastra nada del 5x5
        await pg.reload(); await pg.click('[data-puzzle="3x3"]'); await pg.click('text=Poner los colores a mano'); ok('el 3x3 sigue con 54 pegatinas', await pg.locator('.stk').count()==54)
        ok('sin errores de consola', not errs, errs[:3]); await b.close()
    print('TODO OK' if not fails else f'{len(fails)} FALLOS'); raise SystemExit(bool(fails))
asyncio.run(main())
