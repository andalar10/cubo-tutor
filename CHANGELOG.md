# Cubo Tutor — CHANGELOG

Histórico de funcionalidades (no de commits técnicos).

## 1.0 — 2026-12-18
- Tutor para aprender a resolver el cubo 3x3 por capas en los 7 pasos del vídeo de Cuby (cruz, esquinas de la 1ª capa, capa media, cruz de la última capa, aristas, esquinas en su sitio, orientar esquinas), con los algoritmos de su descripción.
- Captura de las 6 caras con cámara o galería (selector de archivo), encuadre con arrastre y zoom, lectura de los 9 colores de cada cara.
- Clasificación de colores usando los 6 centros como referencia (espacio Lab, 9 pegatinas por color).
- Revisión en red 2D: pintar pegatinas, girar caras, contador por color, validación del cubo (colores, esquinas, aristas, paridad) y giro automático de caras que ayuda a encontrar un cubo válido.
- Entrada manual de colores y cubo de ejemplo aleatorio.
- Cubo 3D (CSS) con giros animados, arrastrar para girar la vista, ver por detrás, letras de las caras.
- Lecciones por pieza: dónde está, adónde va, movimientos agrupados con su porqué, piezas resaltadas en el cubo.
- Controles: lección anterior/siguiente, paso a paso adelante/atrás, reproducir, velocidad, saltar a cualquier movimiento.
- Modo reto: oculta los movimientos para intentarlo antes de mirar.
- Notación explicada, chuleta de los 7 pasos con sus algoritmos.

## Comprobaciones clave (detectar regresiones)
Ejecutar tras cada cambio relevante:
- `node test/solver.test.js 3000` — todas las mezclas se resuelven, las lecciones se reproducen de principio a fin, geometría y movimientos coherentes, validación y autocorrección de giros.
- `python3 test/e2e_anim.py` — las animaciones 3D coinciden con las permutaciones del solver (22 movimientos).
- `python3 test/e2e_photos.py` — 6 fotos sintéticas con ruido dan 0 diferencias en los 54 colores.
- `python3 test/e2e.py` — flujo cubo de ejemplo → revisión → tutor sin errores de consola.
- Funciones que no deben desaparecer (grep en `src/`): `solve`, `validate`, `autoFixRotations`, `rotateFaceBlock`, `classify`, `Cube3D`, `buildCapture`, `buildReview`, `buildLearn`, `stagesInfo`.

## 1.1 — 2026-12-18
- Selección de las 6 fotos de golpe desde la galería (se asignan por orden: delante, derecha, detrás, izquierda, arriba, abajo). Motivo: el entorno no permite abrir la cámara desde la página.
- Comprobación nueva: `python3 test/e2e_batch.py`.

## 1.2 — 2026-12-18
- Fotos en cualquier orden y con cualquier giro: la app reconoce qué cara es cada foto por el color de su centro y la gira sola hasta que el cubo es válido.
- La pantalla de fotos prioriza "Elegir las 6 fotos" de una vez; hacerlas una por una queda en un desplegable.
- Avisa si faltan fotos (menos de 6) o si hay una cara repetida (dos centros del mismo color).
- La detección de giros tolera algún color mal leído (elige la combinación con más piezas coherentes).
- Comprobaciones nuevas: `autoFixBest`, `arrangeSamples`, `finishCapture` (test/e2e_auto.py con fotos barajadas y giradas).

## 1.3 — 2026-12-18
- Tutor movimiento a movimiento: tarjeta "Ahora toca" con el movimiento en grande, explicado con palabras (qué cara giras y hacia dónde), cuál viene después y un botón grande para hacerlo; "Deshacer" para volver.
- Aviso al empezar cada bloque para comparar el cubo real con el 3D, y qué debe verse al terminar cada lección/paso.
- Apartado "¿Por qué lo hacemos así y cómo lo consigo?" en cada paso: motivo, cómo conseguirlo y cómo debe quedar.
- Explicaciones más claras de cada bloque de movimientos (por qué sirve el algoritmo).
- "Ver bloque" reproduce solo el bloque actual y se pausa al final; la lista completa de movimientos queda en un desplegable.
- Comprobaciones nuevas: `moveHow`, `groupBounds`; `python3 test/e2e_coach.py` recorre los 7 pasos pulsando el botón grande.

## 1.4 — 2026-12-18
- Convertida en PWA: manifest, iconos (también adaptables), service worker con versión por build (funciona sin conexión) y botón "Instalar" cuando el navegador lo permite.
- Con dominio propio la cámara funciona: "Hacer foto" abre la cámara del móvil.
- Repositorio: `index.html` y `sw.js` generados en la raíz (antes `dist/`); `vercel.json`, `README.md`.
- Comprobaciones nuevas: `test/e2e_pwa.py` (service worker, manifest y recarga sin conexión).

## 1.5 — 2026-12-19
- Nuevo "Modo para aprender" en la cruz (activo por defecto; selector "Para aprender / Camino corto" en la pantalla de revisión). Cada arista blanca se trabaja en tres tiempos: 1) llevar el blanco abajo, 2) casar el color lateral con su centro girando solo la capa de abajo, 3) subirla con medio giro.
- Cuando para bajar la arista hay que descolocar la cruz, el bloque 1 se divide y se explica: "Aparta la cruz de en medio / Baja la arista", "Aparta la arista" y "Recupera la cruz" (la cruz vuelve intacta antes de casar y subir).
- Si una lección deja resueltas otras aristas de regalo, se avisa y se dan por hechas.
- "Camino corto" conserva el método anterior (el más corto posible).
- Comprobaciones nuevas: `node test/learn.test.js 3000` (la cruz se completa, blanco abajo y cruz recuperada antes de casar y subir, máx. 6 giros por arista). Funciones clave añadidas: `stage1Learn`, `learnPath`, `learnTable`. `e2e_coach.py` salta lecciones informativas sin movimientos.

## 1.6 — 2026-12-19
- El "modo para aprender" se extiende a todos los pasos (mismos movimientos que el camino corto, pero explicados por bloques):
  - Esquinas de la 1ª capa y último paso (orientar esquinas): cada repetición de R' D' R D es un bloque "Ciclo k de n", con lo que debes ver al acabar cada uno y por qué se repite n veces según cómo mira el blanco.
  - Capa del medio: el algoritmo se parte en "abre el hueco" y "mete la arista", y se explica por qué va a la derecha o a la izquierda.
  - Cruz de arriba: F, movimiento del medio y F', con la forma que debe salir (punto → L → raya → cruz).
  - Aristas y esquinas de arriba: dos mitades, indicando qué pieza se queda quieta.
- El selector de la pantalla de revisión pasa a llamarse "Método de enseñanza" y afecta a todos los pasos.
- Comprobaciones nuevas: `node test/learn2.test.js 1500`; `LEARN=1 node test/solver.test.js 1500` resuelve todo en modo aprender.

## 1.7 — 2026-12-19
- La descripción de cada lección se puede contraer (flecha junto al título) para ver el bloque de movimientos justo debajo del cubo 3D sin hacer scroll. El estado se mantiene al cambiar de lección.

## 1.8 — 2026-12-19
- Cubo 3D fijado arriba y más pequeño mientras haces scroll por la explicación (botón 📌 para soltarlo y verlo grande).
- El aviso "Es el último movimiento de este bloque" solo sale en bloques de más de un movimiento (en el modo aprender casi todos tienen uno).

## 1.9 — 2026-12-19
- Esquinas de la 1ª capa en modo aprender, con el mismo método que la cruz y sin girar el cubo entero: guarda la esquina abajo, baja la arista de la cruz que está junto al hueco, mete la esquina y sube la cruz con la esquina colocada. (~70% de los casos; el resto sigue con el ciclo R' D' R D por bloques.) Si la esquina está arriba mal puesta, primero se baja.
- Comprobaciones: `learn2.test.js` verifica el orden del método (baja/sube inversos) y las esquinas siguen resolviéndose en 1.500 mezclas (`cornerSandwich`).



## 2.0 — 2026-12-19
- Niveles por paso: se empieza siempre en el nivel fácil ("para aprender") y en cada lección hay un botón "Ya lo domino: método más rápido" (y "Volver al método para aprender"). Al cambiarlo la app recalcula desde ese paso y no pierdes el sitio. Los pasos marcados como dominados se recuerdan en el navegador y empiezan rápidos la próxima vez; en la pantalla de revisión se pueden reiniciar ("Empezar de cero en el nivel fácil").
- Esquinas de la 1ª capa en modo aprender: si el blanco de la esquina mira al suelo, primero se orienta con un giro rápido (cara, capa de abajo, cara al revés) sin romper la cruz; así el método de la cruz sirve en el 100% de los casos y ya no se usan los ciclos de respaldo.
- Comprobaciones nuevas: `test/e2e_levels.py` (cambio de nivel, persistencia, reinicio); `learn2.test.js` resuelve con niveles mezclados por paso.

## 2.1 — 2026-12-19
- Esquinas de la 1ª capa (modo aprender): antes de bajar la arista de la cruz, la esquina se casa con el centro de la cara que se va a girar y se guarda lejos de ella. Orden fijo: casa, guárdala, baja la arista, mete la esquina, sube la cruz (a veces con giros de más, a propósito). Sigue resolviendo el 100% de los casos.
- "Casa" y "Guárdala" usan siempre giros de un cuarto de vuelta (nunca D2): se casa con un giro y se guarda con el contrario.
- "Casa la esquina" ahora casa de verdad: el color de la esquina que coincide con el centro queda mirando a ese centro (por ejemplo, naranja con naranja). Se elige la cara que lo permite y, entre esas, la que evita medias vueltas en casar y guardar cuando se puede.

## v2.2 · Pantalla de aprendizaje más clara
- Cabecera "Paso n de 7" con el nombre del paso y una barra de 7 tramos (hechos, actual, pendientes) que sirve también para saltar de paso.
- Cada paso lleva una etiqueta: Intuitivo (cruz), Entender (esquinas, capa media, giro de esquinas) o Memorizar (cruz de arriba, aristas, esquinas de sitio).
- Tarjeta de introducción del paso con la idea y el algoritmo partido en trozos para memorizarlo.
- Menos ruido: de cada lección solo se ve la primera frase (el resto en "Más detalle"), "Entender el porqué" va plegado y velocidad, modo reto, notación, chuleta, nivel y "todos los movimientos" están juntos en "Ayuda y ajustes".
- Comprobaciones clave: solve, autoFixBest, stagesInfo, buildLearn, setLevel, cornerSandwich y los tests e2e_levels / e2e_coach.

## v2.3 · Cruz amarilla: colocar el dibujo siempre igual
- El paso 4 coloca el dibujo de la cara de arriba siempre de la misma forma antes de aplicar F R U R' U' F': la L en el rincón de atrás a la izquierda, la raya en horizontal y el punto como esté. Antes, a veces aplicaba el algoritmo con la L delante a la derecha y salía una raya vertical; ahora el camino es siempre punto → L → raya → cruz.
- Tarjeta del paso 4 con los tres dibujos (punto, L, raya) y cómo colocar cada uno, y por qué: en otra posición la forma no crece (la L se queda igual o sale una raya vertical, que vuelve a ser un punto).
- Cada lección del paso 4 muestra "Lo que ves" y "Colócalo así" con la cara de arriba dibujada, y la primera frase dice cómo colocarlo.
- Comprobaciones: además de las anteriores, en paso 4 solo aparecen las transiciones punto → L(atrás-izquierda), L → raya horizontal y raya → cruz (`topMask`, `crossCases`, `topGrid`).

## v2.4 · Aviso para instalar la app
- Al entrar desde el navegador del móvil sale siempre un aviso abajo para instalar Cubo Tutor como app. En Android/Chrome el botón "Instalar" abre el diálogo del sistema; si el navegador aún no lo ofrece, o en iPhone/iPad, explica los pasos (menú ⋮ → Instalar aplicación, o Compartir → Añadir a pantalla de inicio).
- "Ahora no" lo oculta hasta la próxima vez que se entre. En escritorio solo sale si el navegador permite instalarla, y abierta ya como app no sale nunca.
- La tarjeta "Instalar" de la portada aparece siempre que se pueda instalar (antes solo en Chrome) y abre el mismo aviso.
- Código autocontenido en `src/install-prompt.js` (`PWAInstall`), pensado para copiarlo a otras PWA.
- Comprobación nueva: `python3 test/e2e_install.py` (iPhone, Android con y sin diálogo, escritorio, app instalada, "Ahora no").

## v2.5 · Menú para elegir el cubo
- La Home es ahora un menú "¿Qué cubo quieres resolver?" con tarjetas por puzle: Cubo 3x3 (disponible), y 2x2, 4x4, Pyraminx y Skewb marcados como "Próximamente".
- Al elegir el 3x3 se abre su pantalla de inicio de siempre (fotos, colores a mano, cubo de ejemplo), con el cubo elegido arriba y un botón "Cambiar de cubo". El último cubo elegido se recuerda en el navegador y sale resaltado.
- Para añadir un modelo nuevo basta con ponerlo en el catálogo `PUZZLES` de `src/app.js` con `ready: true` y darle su pantalla.
- Tests e2e: abren la página y eligen el 3x3 en el menú; ya no dependen de una ruta fija (usan la carpeta del repositorio).
- La tarjeta "Instalar" (v2.4) sale también en el menú.
- Comprobaciones clave añadidas: `PUZZLES`, `buildHome`, `buildIntro`, `installCard` (grep en `src/`); todos los e2e pasan por el menú.

## v2.6 · Cubo 5x5
- El menú incluye el 5x5, disponible. Se resuelve por reducción en 12 pasos: centro blanco, centro amarillo, centros de los lados, juntar las aristas, paridad (solo cuando toca) y los 7 pasos del 3x3 de siempre, con sus mismos textos, dibujos y niveles («Ya lo domino» se comparte con el 3x3).
- Centros con una sola receta para las seis caras: subir una columna, apartarla y bajarla (`Rw U2 Rw'`). Primero la cruz del centro y luego sus esquinas; si falta una sola esquina, `Rw U Rw' U Rw U2 Rw'`. El centro que se trabaja está siempre arriba.
- Aristas: rebanar (`Uw`/`Dw`), guardar la pareja (`R U' R'`) o voltearla en su sitio (`R U R' F R' F' R`) y deshacer la rebanada. Siempre delante a la derecha.
- Cada lección resalta las piezas que entran y las sigue mientras se mueven. Los giros de dos y tres capas se explican con palabras y salen en «Cómo leer los movimientos».
- Fotos, revisión de colores, giro automático de caras, colores a mano y cubo de ejemplo funcionan también con 25 pegatinas por cara. La validación comprueba además las alas y las piezas de centro.
- El 5x5 guarda por dónde vas y al volver ofrece «Seguir donde lo dejé».
- El recuadro de encuadre de las fotos una por una ya no se sale de la tarjeta (también en el 3x3).
- Código: `src/solver5.js` (`CuboSolver5`, misma API que `CuboSolver`); en `src/app.js`, `eng()` y `size()` eligen motor y tamaño según el cubo.
- Comprobaciones nuevas: `node test/solver5.test.js 200` (resuelve siempre, no rompe centros ni aristas ya hechos, textos completos) y `python3 test/e2e_5x5.py` (animaciones, fotos, recorrido completo, seguir a medias, niveles). Funciones clave: `CuboSolver5.solve`, `reduction`, `planCenters`, `planEdges`, `lessonsParity`, `courseStages`, `loadProgress`, `parseMove`.

## v2.7 · Rediseño para móvil, tablet, ordenador y tele
- Pantalla de aprender: el cubo, el movimiento que toca y el botón «Hacer este movimiento» están siempre a la vista. La barra de abajo ya no repite acciones: un botón principal y, debajo, lección anterior, Deshacer, Ver bloque y lección siguiente. Todo lo demás (más detalle, qué se hace en este paso, el porqué, todos los movimientos, ayuda y ajustes) va plegado y recuerda si lo dejaste abierto. Los textos y algoritmos son los mismos.
- Tablet, ordenador y móvil en horizontal: dos columnas, con el cubo grande a un lado y la explicación al otro. En Colores, las caras a un lado y la paleta con «Resolver y enseñarme» al otro; en el móvil, paleta y botón van fijos abajo.
- Modo tele: letra grande, tema oscuro, márgenes de seguridad y foco amarillo. Se activa solo en teles conocidas y se puede encender desde el menú en pantallas anchas («Verlo en una tele»).
- Teclado y mando: las flechas mueven el foco al control más cercano, el foco no se pierde entre movimientos y cada cara de la revisión es una sola parada del tabulador.
- Salida desde cualquier pantalla: botón de volver en la cabecera (del tutor se vuelve a los colores) y el logo lleva al menú. Sustituye a «Cambiar de cubo», «Inicio» y «Volver a las fotos».
- El 3x3 también guarda por dónde vas y ofrece «Seguir donde lo dejé» (antes solo el 5x5).
- Fotos: progreso «Leyendo foto n de 6» y aviso claro cuando una foto no se puede abrir.
- La pieza resaltada lleva un marco blanco en vez de un brillo, que manchaba los colores de al lado.
- Un paso que se salta porque ya está hecho no sale en verde antes de llegar a él.
- Menú: los cubos disponibles son grandes y los «Próximamente» van en una lista pequeña.
- Código: tokens de color, letra, espacio y radio al principio de `src/style.css`; en `src/app.js`, `ico`, `keepFocus`, `isTV`/`setTV`, `progKey`, `fold` y `.dock` (lo que toca ahora, no se vuelve a crear).
- Comprobación nueva: `python3 test/e2e_ux.py` (8 tamaños de pantalla, teclado, tele, fotos rotas, progreso del 3x3).

## v2.8 · «Me he liado»: volver a indicar los colores a mitad
- En el tutor del 3x3 y del 5x5 hay arriba, siempre a mano, un botón «Me he liado». Abre los colores tal como debería estar el cubo en ese momento, sujeto con el blanco arriba y el verde delante, para pintar solo lo que sea distinto o hacer 6 fotos nuevas.
- «Seguir desde aquí» recalcula la guía desde el cubo real y entra en la primera lección que tenga movimientos: lo que ya está hecho no se repite. El progreso guardado pasa a ser el nuevo.
- «Volver a la guía sin cambios» deja todo como estaba, en el mismo movimiento.
- El botón «Colores» de la cabecera del tutor hace lo mismo: antes enseñaba la mezcla del principio, que a mitad ya no servía.
- Código: `openFix`, `closeFix`, `homeState`, `toColors` en `src/app.js`. Comprobación nueva: `python3 test/e2e_fix.py`.

## v2.9 · Cubo 4x4
- El menú incluye el 4x4, disponible. Mismo planteamiento que el 5x5: se reduce a un 3x3 y se termina con los 7 pasos de siempre, con sus mismos textos, dibujos y niveles («Ya lo domino» se comparte entre los tres cubos). Son 13 pasos: centro blanco, centro amarillo, centros de los lados, juntar las aristas, los pasos 1 a 3 del 3x3, paridad de la cruz, pasos 4 y 5, paridad de las esquinas y pasos 6 y 7.
- Las dos paridades se enseñan cuando se ven en el cubo, no antes: la de la cruz si arriba hay 1 o 3 aristas bien orientadas (con dibujos), y la de las esquinas si hay justo dos en su sitio. Si no salen, el paso se salta.
- Centros con la misma receta del 5x5 (`Rw U2 Rw'`; para una sola pieza, `Rw U Rw' U Rw U2 Rw'`). Como el 4x4 no tiene centros fijos, se explica dónde va cada color y cómo comprobarlo con una esquina.
- Aristas: rebanar siempre por arriba (`Uw`), guardar (`R U' R'`) y deshacer. Las dos últimas se arreglan juntas con `R U R' F R' F' R`.
- Paridad de la cruz: el mismo algoritmo que la del 5x5 con un solo giro distinto. Paridad de las esquinas: `Rw2 F2 U2 Rw2 R2 U2 F2 Rw2`, que se lee igual al revés; después se recolocan las aristas.
- Fotos en cualquier orden y giro: sin centro que mirar, la app prueba cómo encajan las 6 caras hasta que todas las esquinas y aristas son posibles. En la revisión se pueden pintar las 16 pegatinas de cada cara.
- La postura del 4x4 se indica con una esquina (blanco-verde-rojo arriba, delante a la derecha), también en «Me he liado».
- Código: `src/solver4.js` (`CuboSolver4`, misma API que los otros); `CuboSolver.solveSteps` resuelve un tramo de pasos del 3x3; en `src/app.js`, `lastStep`, `base3`, `from3`, `own`/`stepInfo`, `classifyFree`, `holdText`, `courseStages4`.
- Comprobaciones nuevas: `node test/solver4.test.js 600` y `python3 test/e2e_4x4.py`; `e2e_fix.py` incluye el 4x4. Funciones clave: `CuboSolver4.solve`, `arrange`, `home`, `planCenters`, `planEdges`, `lessonCrossParity`, `lessonsCornerParity`.

## v3.0 · 2x2, Pyraminx y Skewb
- El menú ya no tiene «Próximamente»: el 2x2, el Pyraminx y el Skewb están disponibles con lo mismo que los demás: fotos en cualquier orden o colores a mano, revisión con validación, 3D animado, lecciones por bloques con su porqué, «Ya lo domino», «Me he liado», «Seguir donde lo dejé», modo reto y chuleta.
- 2x2 en 3 pasos, que son los pasos 2, 6 y 7 del 3x3, con sus mismos algoritmos. El nivel «Ya lo domino» se comparte con el 3x3.
- Pyraminx en 5 pasos: puntas, centros de la base, aristas de la base (`R U' R'`), colocar las tres últimas aristas (`R' U' R U' R' U' R`; en el método rápido también `R' U R U R' U R`) y darles la vuelta (`R' L R L' U L' U' L`). Admite Pyraminx con los colores en espejo.
- Skewb en 3 pasos: capa blanca, esquinas amarillas y centros, con un solo algoritmo (`R' L R L'`) para los dos últimos.
- La postura del 2x2 y del Skewb se indica con la esquina blanco-verde-rojo, como en el 4x4.
- Si las fotos admiten más de una forma de montar el puzle (pasa a veces en el 2x2 con fotos barajadas), la app lo avisa y pide compararlo.
- El encuadre de la foto, la revisión y el 3D se dibujan con la forma real de las pegatinas (triángulos en el Pyraminx, rombo y esquinas en el Skewb).
- Código: `src/puzzle.js` (`CuboPuzzle`: base común), `src/solver2.js` (`CuboSolver2`), `src/pyraminx.js` (`CuboPyraminx`), `src/skewb.js` (`CuboSkewb`); en `src/app.js`, `Poly3D`, `polyFace`, `polyOverlay`, `levelKey` (sustituye a `from3`) y `thing`.
- Comprobaciones nuevas: `node test/small.test.js 400` y `python3 test/e2e_small.py` (los dos aceptan `2x2`, `pyraminx` o `skewb` para lanzarlos por separado). `e2e_ux.py` espera el 2x2 a la derecha del 3x3 en el menú.
- Sin probar todavía: fotos de un 2x2, un Pyraminx y un Skewb reales (solo con imágenes generadas).

## v3.1 · Seguridad
- La copia sin conexión ya no se estropea: antes, abrir una dirección que no existe la sustituía por la página de error. Ahora solo se guarda la portada, y funciona sin conexión desde la primera visita.
- Las letras van dentro de la app (`fonts/`, licencia OFL): no se pide nada a Google ni a otros servidores, y también se ven sin conexión.
- Cabeceras de protección en `vercel.json`: solo se ejecutan los scripts del propio build (CSP con la huella de cada uno), la app no se puede incrustar en otras webs y no se envía la dirección de origen a otros sitios.
- En la web solo se publica la app: `src/`, `test/`, `tools/`, `build.js` y los `.md` quedan en el repositorio (`.vercelignore`).
- Las fotos se liberan de la memoria en cuanto se han leído.
- Código: `build.js` calcula la CSP y la escribe en `vercel.json`; `index.html`, `sw.js` y `vercel.json` se suben siempre juntos tras `node build.js`.
- Comprobación nueva: `python3 test/e2e_security.py`.

## v3.2 · Megaminx, Axis Cube y Pyraminx Duo
- Tres puzles nuevos en el menú, con lecciones por bloques con su porqué, «Ya lo domino», «Me he liado», «Seguir donde lo dejé», modo reto y chuleta, como los demás.
- Megaminx en 9 pasos: estrella, esquinas y capa del medio como en el 3x3; las caras de los lados sin algoritmos nuevos (abrir, girar y cerrar), y la última cara con cuatro pasos equivalentes a los del 3x3. Se lee con 12 fotos en cualquier orden (cada cara se reconoce por el color de su centro) o pintando a mano, con paleta de 12 colores.
- Axis Cube en 8 pasos: los 7 del 3x3 con los mismos algoritmos y niveles compartidos, explicados con las formas de las piezas, y un paso nuevo para los centros girados.
- El Axis cambia de forma, así que no se lee con fotos: se copia pieza a pieza. El dibujo se gira hacia la pieza que toca, se elige de una lista y se gira; la app avisa si algo no puede estar así. «Me he liado» usa la misma pantalla.
- Pyraminx Duo (pirámide de 4 triángulos por cara que no cambia de forma) en 2 pasos y un solo algoritmo, el del Skewb. Tiene tan pocas piezas que las fotos se piden en orden; si admiten más de una forma de montarlo, la app avisa.
- Código: `src/megaminx.js` (`CuboMegaminx`), `src/duo.js` (`CuboDuo`), `src/shape.js` (`CuboShape`: base para puzles que cambian de forma), `src/axis.js` (`CuboAxis`); en `src/app.js`, `Shape3D`, `buildCopy`, `pieceSVG`, `classifyMega`, `isShape`, `isMega`, `faceEs` (`FACE_ES` pasa a llamarse `FACE_NAMES`). `src/puzzle.js` admite giros de 72 y 180 grados.
- Funciones que no deben desaparecer: además de las anteriores, `E.put`, `E.spin`, `E.layout`, `E.rotsFor` (Axis) y `E.arrange` (Megaminx y Duo).
- Comprobaciones: `node test/small.test.js` y `python3 test/e2e_small.py` aceptan también `megaminx` y `duo` (el primero también `axis`); nueva `python3 test/e2e_axis.py`.
- Sin probar todavía: fotos de un Megaminx y un Pyraminx Duo reales (solo con imágenes generadas) y copiar un Axis Cube real.
