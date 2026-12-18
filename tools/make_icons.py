# Genera los iconos de la PWA (un cubo 3x3 con los colores clásicos)
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'icons')
BG = (10, 108, 133)
COL = [(245,245,240),(214,42,31),(29,162,82),(247,207,30),(245,130,32),(31,95,209),(245,245,240),(29,162,82),(214,42,31)]
def draw(size, scale, rounded):
    S = size * 4
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded: d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=BG)
    else: d.rectangle([0, 0, S, S], fill=BG)
    g = int(S * scale); x0 = (S - g) // 2; gap = int(g * 0.05); cell = (g - 2 * gap) // 3
    d.rounded_rectangle([x0 - gap, x0 - gap, x0 + g + gap, x0 + g + gap], radius=int(g * 0.09), fill=(20, 28, 30))
    for r in range(3):
        for c in range(3):
            x = x0 + c * (cell + gap); y = x0 + r * (cell + gap)
            d.rounded_rectangle([x, y, x + cell, y + cell], radius=int(cell * 0.16), fill=COL[r * 3 + c])
    return img.resize((size, size), Image.LANCZOS)
os.makedirs(OUT, exist_ok=True)
draw(192, 0.62, True).save(os.path.join(OUT, 'icon-192.png'))
draw(512, 0.62, True).save(os.path.join(OUT, 'icon-512.png'))
draw(512, 0.50, False).save(os.path.join(OUT, 'icon-maskable-512.png'))   # zona segura para iconos adaptables
draw(180, 0.62, False).save(os.path.join(OUT, 'apple-touch-icon.png'))     # iOS aplica sus propias esquinas
draw(48, 0.7, True).save(os.path.join(OUT, 'favicon-48.png'))
