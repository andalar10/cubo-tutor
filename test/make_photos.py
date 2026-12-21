import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import random, math, sys
from PIL import Image, ImageDraw, ImageFilter
random.seed(5)
state=open(ROOT+'/test/photos/state.txt').read().strip()
# colores 'reales' de un cubo, vistos por cámara (ligeramente apagados)
BASE={'U':(235,235,228),'D':(240,200,30),'R':(200,35,30),'L':(235,120,25),'F':(25,150,70),'B':(30,80,190)}
names='URFDLB'
def face_img(f, bright, cast):
    W=800
    img=Image.new('RGB',(W,W),(40,44,46))
    d=ImageDraw.Draw(img)
    g=int(W*0.86); x0=(W-g)//2; cell=g//3
    for r in range(3):
        for c in range(3):
            L=state[f*9+r*3+c]
            col=BASE[L]
            # variación por pegatina
            v=random.uniform(0.93,1.07)
            col=tuple(max(0,min(255,int(col[i]*bright*cast[i]*v))) for i in range(3))
            d.rounded_rectangle([x0+c*cell+8,x0+r*cell+8,x0+(c+1)*cell-8,x0+(r+1)*cell-8],radius=18,fill=col)
    # reflejo
    gl=Image.new('L',(W,W),0); gd=ImageDraw.Draw(gl)
    cx=random.randint(250,550); cy=random.randint(250,550)
    gd.ellipse([cx-70,cy-50,cx+70,cy+50],fill=70)
    gl=gl.filter(ImageFilter.GaussianBlur(40))
    img=Image.composite(Image.new('RGB',(W,W),(255,255,255)),img,gl)
    # ruido
    px=img.load()
    for _ in range(60000):
        x=random.randrange(W);y=random.randrange(W);p=px[x,y];n=random.randint(-12,12)
        px[x,y]=tuple(max(0,min(255,p[i]+n)) for i in range(3))
    return img.filter(ImageFilter.GaussianBlur(1.2))
order=[2,1,5,4,0,3]
for i,f in enumerate(order):
    bright=random.uniform(0.78,1.12)
    cast=(random.uniform(0.95,1.06),1.0,random.uniform(0.92,1.05))
    face_img(f,bright,cast).save(f'{ROOT}/test/photos/f{i}.jpg',quality=88)
print('ok')
