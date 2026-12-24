"""2x2, Pyraminx, Pyraminx Duo, Skewb y Megaminx: animaciones 3D, fotos barajadas y giradas, pintar, recorrido completo, niveles, seguir otro día, «Me he liado» y tamaños de pantalla."""
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio, math, random, sys, tempfile
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
RGB={'blanco':(235,235,228),'amarillo':(240,200,30),'rojo':(200,35,30),'naranja':(235,120,25),'verde':(25,150,70),'azul':(30,80,190),'gris':(135,145,152),'rosa':(240,140,180),'morado':(120,50,175),'celeste':(105,195,235),'lima':(145,212,64),'crema':(238,218,158)}
SHOTS=ROOT+'/shots'; os.makedirs(SHOTS,exist_ok=True); fails=[]
def ok(n,c,x=''):
    print('OK   ' if c else 'FALLO',n,x if not c else '')
    if not c: fails.append(n)
PZ={'2x2':dict(mv=['U',"R'",'F2','L','D',"B'",'x','y2',"z'"],wrong="R U F'",steps=3,key='2'),
    'pyraminx':dict(mv=['U',"U'",'L',"R'",'B','u',"l'",'r','b','y',"y'"],wrong="R U L'",steps=5,key='pyraminx'),
    'skewb':dict(mv=['R',"R'",'L',"L'",'r',"r'",'l','b',"b'",'x2','y',"y'",'y2'],wrong="R l L'",steps=3,key='skewb'),
    'duo':dict(mv=['U',"U'",'L',"R'",'B','y',"y'"],wrong="R U L'",steps=2,key='duo'),
    'megaminx':dict(mv=['U','U2',"R2'",'F',"L'",'BR',"BL2",'D','DR',"DR'",'DB2','DL','DBL','DBR','y','x2'],wrong="R U F'",steps=9,key='megaminx')}
def photos(cells,sides,state,names,d,seed):
    rnd=random.Random(seed); out=[]; per=len(cells)
    for f in range(len(state)//per):
        W=800; g=W*.86; x0=(W-g)/2; img=Image.new('RGB',(W,W),(120,112,104)); dr=ImageDraw.Draw(img); k=rnd.uniform(.8,1.1); t=rnd.randrange(sides) if len(state)>16 else 0
        for i,c in enumerate(cells):
            mx=sum(p[0] for p in c)/len(c); my=sum(p[1] for p in c)/len(c); a=2*math.pi/sides*t; cy=.5 if sides>3 else (1-math.sqrt(3)/2)/2+math.sqrt(3)/3
            col=tuple(min(255,int(v*k*rnd.uniform(.94,1.06))) for v in RGB[names[state[f*per+i]]]); pts=[]
            for p in c:
                x=mx+(p[0]-mx)*.9-.5; y=my+(p[1]-my)*.9-cy; pts.append((x0+g*(.5+x*math.cos(a)-y*math.sin(a)),x0+g*(cy+x*math.sin(a)+y*math.cos(a))))
            dr.polygon(pts,fill=col)
        p=f'{d}/{f}.jpg'; img.save(p,quality=88); out.append(p)
    if len(state)>16: rnd.shuffle(out) # el Duo tiene tan pocas piezas que las fotos van en orden
    else: out=[out[k] for k in (0,2,1,3)]
    return out
# tras animar cada giro, cada pegatina debe estar justo donde el motor dice
ANIM="""async ([id,mv]) => {
  const {Cube3D,Poly3D,ENG}=window.__cubo,E=ENG[id],host=document.createElement('div'); host.className='scene'; host.style.cssText='--S:'+(E.POLY?120:60)+'px;position:fixed;left:0;top:0;width:360px;height:300px;z-index:99'; document.body.appendChild(host);
  const cube=E.POLY?new Poly3D(host,E):new Cube3D(host,E),bad=[],ids=[...Array(E.NN).keys()];
  const mark=ids.map(i=>{ if(!E.POLY) return cube.stk[i]; const c=E.CELLS[i%E.NF],m=document.createElement('u'),r=j=>{const v=c.map(p=>p[j]),a=Math.min(...v);return(v.reduce((s,q)=>s+q/v.length,0)-a)/(Math.max(...v)-a)},x=r(0),y=r(1); m.style.cssText=`position:absolute;width:0;height:0;left:${x*100}%;top:${y*100}%`; cube.cf[i].appendChild(m); return m});
  const center=e=>{const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]},views=[[0,0],[-90,0],[0,-90],[30,50]],snap=()=>views.map(v=>{cube.rx=v[0];cube.ry=v[1];cube.applyView();return mark.map(center)});
  const home=snap(),orig=Element.prototype.animate;
  for(const m of mv){ let done; Element.prototype.animate=function(k,o){const a=orig.call(this,k,{...o,duration:1,easing:'linear'});a.pause();a.currentTime=.99999;return{cancel(){a.cancel()},set onfinish(f){done=()=>f()}}};
    const p=cube.move(m,10),end=snap(); Element.prototype.animate=orig; const dest=E.track(ids,[m]); let err=0;
    for(let v=0;v<views.length;v++)for(const i of ids){const a=end[v][i],b=home[v][dest[i]];err=Math.max(err,Math.hypot(a[0]-b[0],a[1]-b[1]))}
    if(err>1.5)bad.push([m,err]); done(); await p; if(document.querySelector('.cut,.lgroup'))bad.push([m,'restos']); }
  host.remove(); return bad }"""
FAST="e=>{e.max=60;e.value=60;e.dispatchEvent(new Event('input'))}"
OVF="document.documentElement.scrollWidth-innerWidth"
async def paint(pg,target):
    fs=await pg.evaluate("__cubo.eng().FACES"); per=len(target)//len(fs); pos=await pg.evaluate("__cubo.eng().ORDER||null") or ([0,1,2,3] if len(fs)==4 else [0,2,1,5,4,3])
    for c in fs:
        todo=await pg.evaluate("([t,c])=>[...t].map((x,i)=>i).filter(i=>t[i]===c&&__cubo.A.state[i]!==c)",[target,c])
        if not todo: continue
        await pg.locator('.pal').nth(fs.index(c)).click()
        for i in todo: await pg.locator('.fgrid').nth(pos.index(i//per)).locator('.stk').nth(i%per).dispatch_event('click')
        await pg.locator('.pal').nth(fs.index(c)).click()
async def run(b,z):
    q=PZ[z]; ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None)
    K="localStorage.getItem('cubotutor.progress"+q['key']+"')"
    await pg.goto('file://'+ROOT+'/index.html'); ok(z+': ya no hay «Próximamente»',await pg.locator('.soonbox').count()==0)
    if z=='2x2': await pg.screenshot(path=SHOTS+'/s_home.png',full_page=True)
    await pg.click(f'[data-puzzle="{z}"]'); await pg.screenshot(path=f'{SHOTS}/{z}_intro.png',full_page=True)
    bad=await pg.evaluate(ANIM,[z,q['mv']]); ok(z+': animaciones',not bad,bad)
    # fotos
    info=await pg.evaluate("(()=>{let a=11;const r=()=>(a=(a*16807)%2147483647)/2147483647,E=__cubo.eng();return{t:(E.home(E.NN===16?E.applyAlg(E.solvedState(),\"R L U' B' R\"):E.scramble(E.MEGA?60:20,r).state)).join(''),cells:E.CELLS,sides:E.SIDES,names:__cubo.A.names}})()")
    await pg.click('text=Empezar con fotos'); await pg.click('summary:has-text("una por una")'); await pg.screenshot(path=f'{SHOTS}/{z}_capture.png',full_page=True)
    with tempfile.TemporaryDirectory() as d:
        ph=photos(info['cells'],info['sides'],info['t'],info['names'],d,3); await pg.locator('input[multiple]').set_input_files(ph); await pg.wait_for_selector('text=Revisa los colores')
        got=await pg.evaluate("__cubo.A.state.join('')"); ok(z+': fotos giradas y barajadas',got==info['t'],(got,info['t']))
        # una por una
        await pg.click('.back'); await pg.click('.brand'); await pg.click(f'[data-puzzle="{z}"]'); await pg.evaluate("__cubo.A.cap.samples=__cubo.A.cap.samples.map(()=>null)"); await pg.click('text=Empezar con fotos')
        if not await pg.locator('details.card[open]').count(): await pg.click('summary:has-text("una por una")')
        for i,f in enumerate(ph):
            await pg.locator('input[type=file]:not([capture]):not([multiple])').set_input_files(f); await pg.wait_for_selector('#use:not(:disabled)')
            if i==1: await pg.wait_for_timeout(100); await pg.screenshot(path=f'{SHOTS}/{z}_foto.png',full_page=True)
            await pg.click('#use')
        await pg.click('text=Revisar colores'); got=await pg.evaluate("__cubo.A.state.join('')"); ok(z+': fotos una por una',got==info['t'])
    ok(z+': colores válidos','correctos' in await pg.inner_text('.status')); await pg.screenshot(path=f'{SHOTS}/{z}_review.png',full_page=True)
    # tocar de verdad (con el dedo, no por código) una pegatina la pinta a ella y no a su vecina
    fs=await pg.evaluate("__cubo.eng().FACES"); cs=info['cells']; box=await pg.locator('.fgrid').first.bounding_box(); await pg.locator('.fgrid').first.scroll_into_view_if_needed()
    touch=True
    for i,c in enumerate(cs):
        if z=='megaminx' and i==0: continue # el centro no se pinta
        cur=await pg.evaluate("i=>__cubo.A.state[i]",i); other=[x for x in fs if x!=cur][0]; await pg.locator('.pal').nth(fs.index(other)).click()
        r=await pg.evaluate("""([i,x,y])=>{const g=document.querySelector('.fgrid'),w=g.querySelector('.pcells')||g;w.scrollIntoView({block:'center'});const b=w.getBoundingClientRect();return[b.x+b.width*x,b.y+b.height*y]}""",[i,sum(p[0] for p in c)/len(c),sum(p[1] for p in c)/len(c)])
        before=await pg.evaluate("__cubo.A.state.join('')"); await pg.mouse.click(*r); after=await pg.evaluate("__cubo.A.state.join('')")
        if [k for k in range(len(after)) if after[k]!=before[k]]!=[i]: touch=(i,before,after)
        await pg.locator('.pal').nth(fs.index(other)).click()
    ok(z+': tocar pinta la pegatina justa',touch is True,touch); ok(z+': color erróneo bloquea',await pg.locator('text=Resolver y enseñarme').is_disabled())
    await paint(pg,info['t']); ok(z+': repintado válido',not await pg.locator('text=Resolver y enseñarme').is_disabled(),await pg.inner_text('.status'))
    await pg.click('text=Resolver y enseñarme'); ok(z+': primer paso',f"paso 1 de {q['steps']}" in (await pg.inner_text('.st-num')).lower())
    # lo que se ve de verdad: el color en el centro de cada pegatina de las caras visibles
    if z!='2x2':
        await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(150); vis=[0,2] if z in('pyraminx','duo') else [0,1,2]; per=len(cs); mal=[]
        shot=f'{SHOTS}/{z}_3d.png'; await pg.screenshot(path=shot); im=Image.open(shot).convert('RGB')
        for f in vis:
            for i in range(f*per,f*per+per):
                r=await pg.evaluate("i=>{const E=__cubo.eng(),e=document.querySelectorAll('.view.poly .cf')[i].querySelector('.s'),b=e.getBBox(),c=E.CELLS[i%E.NF],p=new DOMPoint(c.reduce((a,q)=>a+q[0]/c.length,0),c.reduce((a,q)=>a+q[1]/c.length,0)),m=document.createElement('u');const x=c.map(q=>q[0]),y=c.map(q=>q[1]),X=Math.min(...x),Y=Math.min(...y);m.style.cssText=`position:absolute;width:0;height:0;left:${(p.x-X)/(Math.max(...x)-X)*100}%;top:${(p.y-Y)/(Math.max(...y)-Y)*100}%`;e.closest('.cf').appendChild(m);const r=m.getBoundingClientRect();m.remove();return [r.x,r.y,getComputedStyle(e).fill.match(/\\d+/g).map(Number)]}",i)
                px=im.getpixel((round(r[0]),round(r[1])))
                if max(abs(a-b) for a,b in zip(px,r[2]))>30: mal.append((i,px,r[2]))
        ok(z+': el 3D pinta todas las pegatinas visibles',not mal,mal)
    # recorrido entero
    await pg.click('.more > summary'); await pg.eval_on_selector('#speed',FAST); seen=set(); n=0; back=False
    while n<800:
        n+=1
        if await pg.locator('.done-card').count(): break
        k=await pg.inner_text('.st-num'); has=await pg.locator('.coach .bigmove').count()
        if k not in seen and has:
            seen.add(k); await pg.screenshot(path=f'{SHOTS}/{z}_paso{k[5]}.png'); await pg.click('.stageinfo > summary'); await pg.screenshot(path=f'{SHOTS}/{z}_paso{k[5]}_info.png',full_page=True); await pg.click('.stageinfo > summary')
        await pg.click('.dock .go'); await pg.wait_for_function("!document.querySelector('.lgroup')&&!document.getAnimations().some(a=>a.effect.target.classList.contains('pivot'))")
        if n==(2 if z=='duo' else 8): a=await pg.evaluate(K); await pg.reload(); await pg.click(f'[data-puzzle="{z}"]'); await pg.click('text=Seguir donde lo dejé'); ok(z+': sigue donde lo dejaste',a and a==await pg.evaluate(K)); await pg.click('.more > summary'); await pg.eval_on_selector('#speed',FAST)
    ok(z+': llega al final',await pg.locator('.done-card').count()==1,n); ok(z+': progreso borrado',await pg.evaluate(K) is None)
    sh=await pg.evaluate("(()=>{const c={};document.querySelectorAll('.scene .cf:not(.none) .s').forEach(e=>{const x=e.style.getPropertyValue('--sc');c[x]=(c[x]||0)+1});return Object.values(c)})()"); ok(z+': 3D resuelto',sh==[len(cs)]*len(fs),sh)
    await pg.screenshot(path=f'{SHOTS}/{z}_fin.png')
    # nivel rápido en el último paso
    last=q['steps'] if z!='pyraminx' else 3
    await pg.click(f'.st-bar button:nth-child({last})'); await pg.wait_for_timeout(100)
    if not await pg.locator('.levelrow').is_visible(): await pg.click('.more > summary')
    await pg.click('text=Ya lo domino'); ok(z+': nivel rápido guardado',await pg.evaluate("n=>{const E=__cubo.eng(),k=E.LEVEL[n];return __cubo.A.levels[k]===false&&!!JSON.parse(localStorage.getItem('cubotutor.fast'))[k]}",last))
    # me he liado
    await pg.evaluate("([k,key])=>{const A=__cubo.A,ls=A.result.lessons;let i=Math.floor(ls.length*.5);while(ls[i].moves.length<3)i++;localStorage.setItem(key,JSON.stringify({state:A.state.join(''),names:A.names,levels:A.levels,li:i,mi:2,stage:ls[i].stage}))}",[0,'cubotutor.progress'+q['key']])
    await pg.reload(); await pg.click(f'[data-puzzle="{z}"]'); await pg.click('text=Seguir donde lo dejé'); prog=await pg.evaluate(K)
    want=await pg.evaluate("p=>{p=JSON.parse(p);const E=__cubo.eng(),l=__cubo.A.result.lessons[p.li];return E.home(E.applyAlg(l.before,l.moves.slice(0,p.mi))).join('')}",prog)
    await pg.click('.lost'); ok(z+': «Me he liado» abre los colores del momento',want==await pg.evaluate("__cubo.A.state.join('')") and 'correctos' in await pg.inner_text('.status')); await pg.screenshot(path=f'{SHOTS}/{z}_liado.png',full_page=True)
    await pg.click('text=Volver a la guía sin cambios'); ok(z+': cancelar no cambia nada',prog==await pg.evaluate(K))
    await pg.click('.lost'); real=await pg.evaluate("w=>__cubo.eng().applyAlg(__cubo.A.state,w).join('')",q['wrong']); await paint(pg,real)
    ok(z+': pintado como el real',real==await pg.evaluate("__cubo.A.state.join('')")); await pg.click('text=Seguir desde aquí'); await pg.wait_for_selector('.dock .bigmove')
    r=await pg.evaluate("([r,k])=>{const E=__cubo.eng(),R=__cubo.A.result,p=JSON.parse(localStorage.getItem(k));let s=R.lessons[0].before;R.lessons.forEach(l=>s=E.applyAlg(s,l.moves));return p.state===r&&E.isSolved(s)&&__cubo.A.fix===null}",[real,'cubotutor.progress'+q['key']]); ok(z+': guía nueva desde el real',r)
    if z=='pyraminx': # colores en espejo, pintados a mano
        await pg.click('.brand'); await pg.click(f'[data-puzzle="{z}"]'); await pg.click('text=Poner los colores a mano')
        m=await pg.evaluate("(()=>{const E=__cubo.eng();return E.mirror(E.scramble(20).state).join('')})()"); await pg.evaluate("m=>{const A=__cubo.A;A.state=m.split('')}",m)
        await pg.locator('.pal').first.click(); ok('pyraminx: acepta los colores en espejo','correctos' in await pg.inner_text('.status') and await pg.evaluate("__cubo.A.names.L==='azul'"))
        await pg.click('text=Resolver y enseñarme'); ok('pyraminx: y lo resuelve',await pg.locator('.dock').count()==1)
    # cambiar de puzle no arrastra nada
    await pg.click('.brand'); await pg.click('[data-puzzle="3x3"]'); await pg.click('text=Poner los colores a mano'); ok(z+': el 3x3 sigue con 54 pegatinas y sus nombres',await pg.locator('.stk').count()==54 and await pg.evaluate("__cubo.A.names.R==='rojo'"))
    ok(z+': sin errores de consola',not errs,errs[:3]); await ctx.close()
async def sizes(b,z):
    async def one(w,hh):
        ctx=await b.new_context(viewport={'width':w,'height':hh}); pg=await ctx.new_page(); await pg.goto('file://'+ROOT+'/index.html'); o=[await pg.evaluate(OVF)]
        await pg.click(f'[data-puzzle="{z}"]'); o.append(await pg.evaluate(OVF)); await pg.click('text=Empezar con fotos'); await pg.click('text=Prefiero hacerlas'); o.append(await pg.evaluate(OVF)); await pg.click('.back'); await pg.click('button:has-text("de ejemplo")'); o.append(await pg.evaluate(OVF))
        if w in(320,1440): await pg.screenshot(path=f'{SHOTS}/{z}_rev_{w}.png')
        await pg.click('text=Resolver y enseñarme'); o.append(await pg.evaluate(OVF)); vis=True
        for _ in range(5):
            if await pg.locator('.done-card').count(): break # el Duo se acaba en pocos giros
            await pg.wait_for_timeout(450); r=await pg.evaluate("(()=>{const g=document.querySelector('.dock .go').getBoundingClientRect(),d=document.querySelector('.dock').getBoundingClientRect(),s=document.querySelector('.scene').getBoundingClientRect();return g.top>=0&&g.bottom<=innerHeight+1&&s.top>=-1&&s.bottom<=innerHeight&&(d.right<=s.left||d.left>=s.right||d.top>=s.bottom-2)})()"); vis=vis and r; await pg.click('.dock .go')
        if w in(320,844,1440): await pg.screenshot(path=f'{SHOTS}/{z}_learn_{w}.png')
        ok(f'{z} {w}x{hh}: sin scroll horizontal y con puzle y botón a la vista',max(o)<=0 and vis,(o,vis)); await ctx.close()
    await asyncio.gather(*[one(*t) for t in [(320,568),(360,740),(844,390),(820,1180),(1440,900),(1920,1080)]])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader'])
        for z in (sys.argv[1:] or PZ): await run(b,z); await sizes(b,z)
        await b.close()
    print('TODO OK' if not fails else f'{len(fails)} FALLOS {fails}'); raise SystemExit(bool(fails))
asyncio.run(main())
