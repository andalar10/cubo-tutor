# Cubo Tutor

PWA en español para aprender a resolver el cubo de Rubik 3x3 por capas (método de principiantes en 7 pasos) y el 4x4 y el 5x5 por reducción (13 y 12 pasos: 7 de ellos son los del 3x3), además del 2x2 (3 pasos), el Pyraminx (5), el Pyraminx Duo (2), el Skewb (3), el Megaminx (9) y el Axis Cube (8, copiándolo pieza a pieza), a partir de fotos de sus caras. Cubo 3D animado, explicación de cada movimiento y de por qué se hace.

- Sin frameworks ni dependencias: un único `index.html` generado con `node build.js` a partir de `src/`.
- PWA: `manifest.webmanifest`, `sw.js` (funciona sin conexión; se regenera en cada build con una versión nueva) e `icons/` (`python3 tools/make_icons.py`).
- Despliegue: Vercel como sitio estático (la raíz del repositorio). Cada push a `main` despliega.

## Desarrollo
```
node build.js                 # regenera index.html, sw.js y la CSP de vercel.json (subir los tres juntos)
node test/solver.test.js 500  # pruebas del solucionador (mezclas aleatorias)
node test/solver4.test.js 600  # lo mismo para el 4x4
python3 test/e2e_4x4.py       # 4x4 completo en el navegador
node test/solver5.test.js 200  # lo mismo para el 5x5
python3 test/e2e_5x5.py       # 5x5 completo en el navegador
node test/small.test.js 400   # 2x2, Pyraminx, Pyraminx Duo, Skewb, Megaminx y Axis Cube (acepta nombres: ... 100 megaminx)
python3 test/e2e_small.py     # los mismos, completos en el navegador (acepta nombres), menos el Axis Cube
python3 test/e2e_axis.py      # Axis Cube completo en el navegador
python3 test/e2e_auto.py      # fotos barajadas y giradas -> estado correcto (Playwright + Chrome)
python3 test/e2e_coach.py     # recorre los 7 pasos del tutor
python3 test/e2e_security.py  # cabeceras, sin terceros y copia sin conexión
```
Historial de funcionalidades y lista de comprobaciones clave: `CHANGELOG.md`.
