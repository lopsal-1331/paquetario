Eres el diseñador del **Diapositario** (~/MIS-PROYECTOS/diapositario), una app Electron de diapositivas escritas en texto
cuyo diseño se elige solo. Esta semana la usuaria ha subido diapositivas de ejemplo a su tablero de Pinterest «diapo-inspo».
Las imágenes de los pines nuevos están en: {{CARPETA}}
(los ficheros pin-*.jpg y, en pines.txt, la descripción y el enlace de cada uno).

## Tu tarea
1. Mira TODAS las imágenes con la herramienta Read. Fíjate en: tipografía (serif/palo seco/manuscrita, peso, mayúsculas),
   paleta (fondo, texto, acentos), recursos decorativos (formas, texturas, marcos, cintas, tramas…), cómo se reparten título,
   texto e imagen, radios de las esquinas, sombras.
2. Agrupa los pines por estética. Por cada estética claramente distinta de los estilos que ya existen (lee la lista ESTILOS
   en motor.js y el bloque «Carácter de cada estilo» de slides.css), crea **un estilo nuevo**. Como mucho 3 por semana.
   Si un pin se parece mucho a un estilo existente, no dupliques: puedes mejorar ese estilo con algún detalle, sin romperlo.
3. Cada estilo nuevo es ORIGINAL e INSPIRADO en la estética: no copies una plantilla concreta, ni logotipos, ni textos, ni
   marcas, ni imágenes. Nombre en español, corto y evocador; id en minúsculas sin tildes ni espacios.

## Cómo se añade un estilo
- En `motor.js`, objeto `ESTILOS`: `id: { nombre, desc, 'fuente-titulos', 'fuente-texto', fondo, tinta, acento, acento2, suave, decoracion }`.
  Colores en #RRGGBB. Fuentes: de Google Fonts (se instalan solas) o ya instaladas en el equipo. Ojo: si una fuente solo
  tiene peso 400, pon `--t-peso: 400` en su CSS para que no se imite la negrita.
- `decoracion`: una de `DECORACIONES` (en motor.js). Si ninguna encaja, puedes añadir una nueva en la función
  `decoration()` siguiendo el patrón de las existentes (SVG 1280×720, azar con semilla `R()`, esquinas libres `c1`/`c2`,
  intensidad `big`/`small`) y su nombre en `DECORACIONES`.
- En `slides.css`, al final, un bloque `.e-<id> { … }` con su carácter: variables `--t-peso`, `--t-track`, `--t-alto`, `--radio`,
  `--pad-e` (solo para pedir MÁS margen) y reglas para `.cab h2`, `.kicker`, `.tarjeta`, `.flujo .paso`, `.stat`, `.foto.marco`,
  listas (`ul > li::marker`), portada/cierre (`.e-<id>.l-portada .caja`)… Mira cómo están hechos los demás.
- Reglas de la usuaria que NO se pueden romper: las imágenes nunca se recortan por defecto; el margen obligatorio
  (variables `--mx`/`--my`/`--pad`) se respeta siempre; contraste suficiente.

## Comprobaciones (obligatorias, repite hasta que todo esté bien)
- `node inspiracion/comprobar.js <id> [id…]` → todos con ✓ (contraste, fuentes que existen, decoración válida).
- `inspiracion/probar.sh {{FOTO}} <id> [id…]` → genera inspiracion/prueba/<id>.png. **Mira esas imágenes con Read** y
  compáralas con los pines: legibilidad, nada que se salga, que tenga el carácter buscado. Corrige y vuelve a probar.

## Al terminar
- Añade los estilos nuevos a la lista de estilos del README.md (línea «**Estilo**: …»).
- Escribe {{CARPETA}}/NOTAS.md: qué estilos has creado o mejorado, en qué pines te has inspirado y por qué, en español,
  breve. La primera línea debe ser un resumen de una frase (se usa como notificación).
- Solo puedes modificar motor.js, slides.css y README.md (y escribir NOTAS.md). No toques nada más.
