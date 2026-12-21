import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio
from playwright.async_api import async_playwright
JS = r"""
async () => {
  const CS = window.CuboSolver, host = document.createElement('div');
  host.style.cssText='position:fixed;left:0;top:0;width:400px;height:400px;perspective:1000px;--S:60px';
  document.body.appendChild(host);
  const cube = new window.__cubo.Cube3D(host);
  cube.rx=-26; cube.ry=-38; cube.applyView();
  const c = el => { const r = el.getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2]; };
  const out = [];
  const toks = ['U',"U'",'U2','R',"R'",'R2','F',"F'",'D',"D'",'L',"L'",'B',"B'",'B2','x',"x'",'x2','y',"y'",'z','z2'];
  for (const t of toks) {
    const before = []; for (let i=0;i<54;i++) before[i]=c(cube.stk[i]);
    const D = 600;
    const p = cube.move(t, D);
    await new Promise(r=>setTimeout(r, D-40));
    const perm = CS.PERMS[t]; let worst = 0, n=0;
    for (let i=0;i<54;i++) if (perm[i]!==i) { n++; const a=c(cube.stk[i]), b=before[perm[i]]; worst=Math.max(worst, Math.hypot(a[0]-b[0], a[1]-b[1])); }
    await p;
    out.push([t, n, Math.round(worst*10)/10]);
  }
  return out;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':420,'height':500})
        await pg.goto('file://'+ROOT+'/index.html')
        await pg.click('[data-puzzle="3x3"]')
        res = await pg.evaluate(JS)
        bad=[r for r in res if r[2]>8]
        for r in res: print(r)
        print('MAL' if bad else 'ANIMACIONES CORRECTAS', bad)
        await b.close()
asyncio.run(main())
