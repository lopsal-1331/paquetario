# Novelario

Novelas que se escriben como un libro: las páginas se hacen solas, los diálogos llevan raya y las novelas
están de pie en una estantería. Hermano del Libretario (misma forma de escribir, paletas, letras, símbolos,
marcadores, fotos, tablas, fórmulas…), pero para libros.

    electron43 ~/MIS-PROYECTOS/novelario      (o «Novelario» en el menú de aplicaciones)

- **Estantería**: `~/WRITING/NOVELARIO/<estantería>/<novela>.md` (se cambia con el botón 📁). Los libros se ven de
  **lomo** (de pie, con el grosor según las palabras; estilos: bandas doradas, filetes, liso, tela, cuero) o de
  **portada** (botón «▥ Lomos / ▣ Portadas»). Arrastra un libro a otra estantería; clic derecho para cambiar el título,
  moverlo o tirarlo a la papelera. Buscador en todas las novelas (lleva al sitio exacto).
- **Archivo**: frontmatter (título, autor, subtítulo, dedicatoria, colores, letra, tamaño…) y el texto entero.
  Cada `# Título` empieza un capítulo. Una línea = un párrafo; las líneas en blanco no ocupan sitio.
- **Páginas solas**: cada capítulo se maqueta como texto corrido en columnas del tamaño exacto de la página (CSS
  multicolumna, sin viudas ni huérfanas); cada columna es una página. Se mide en `#medir` y se guarda en caché por
  capítulo; mientras escribes solo se vuelve a medir el capítulo que cambia. Los capítulos empiezan en página nueva
  (opción: siempre en página derecha). Antes: portadilla, créditos (© año autor) y dedicatoria.
- **Libro**: tamaños Bolsillo 11×17, Novela 14×21,5 (el de tu plantilla de LaTeX), A5 y Rústica 15×23; márgenes de la
  plantilla (interior 22 mm, exterior 18, arriba 22, abajo 24). Cabeceras (autor a la izquierda, capítulo a la derecha),
  folio, letra capital, espacio entre párrafos (`espacio-parrafos`, en líneas; control «Párrafos»: los diálogos seguidos
  van juntos, como un solo párrafo), «Capítulo 1» en versalitas + título en cursiva, adorno, cambio de escena (⁂, * * *, ❦…).
  Texto justificado con guiones: Chromium en Linux no parte palabras, así que `Motor.silabas` pone guiones blandos
  según las reglas del español (no corta entre vocales ni deja una letra sola).
- **Escribir**: pulsa en la página → se abre el panel con **solo ese capítulo** y el cursor en la palabra que pulsaste
  (como el Libretario con su página); al pulsar en otro capítulo, el panel cambia a ese. La página se rehace con cada
  tecla y sigue al cursor. Esc para terminar. Por dentro: `editing.off`/`editing.fin` dicen dónde va el trozo del panel
  en la novela; `nb.body` es siempre la novela entera y `editing.s/e`, `setBody(v, sel)` y `ponerSel` usan posiciones de
  la novela entera.
  - `-` al empezar una línea → raya de diálogo «—»; ` -` abre un inciso y el siguiente `-` lo cierra pegado a la palabra
    (`- Hola - dijo ella - .` → «—Hola —dijo ella—.»). Entre letras se queda el guion. Retroceso justo después lo vuelve
    guion. Lo mismo se aplica al maquetar y al importar (`Motor.rayas`).
  - Ctrl+I cursiva · Ctrl+B negrita · Ctrl+H rotulador · Ctrl+Enter capítulo nuevo · mayúscula automática (también tras «—») ·
    comillas « » opcionales (⚙ Libro) · autocompletado y fórmulas como en el Libretario.
  - `> carta` · `:::epigrafe Autor` · `:::centro` · `:::poema` · `%% salto %%` · `%% nota para ti %%` (no se imprime) ·
    `***` escena · `* lista` (el guion es para los diálogos) · `# Prólogo` / `# Algo {-}` sin número.
- **Contador**: palabras del libro, del capítulo y de hoy, con objetivo diario (⚙ Libro) y barrita de progreso.
- **Índice** (☰): capítulos y apartados con su página y sus palabras. **⋯**: mover o borrar el capítulo, salto de página.
- **Marcadores** (⚑): una línea `%% marcador canto 30 rosa T2 %%` en el texto; sale en la página donde cae esa línea.
- **Importar** (⤓): Word (.docx; .doc .odt .rtf pasan por LibreOffice), LaTeX (como tu plantilla: `\chapter`, `\dl`,
  `\inc`, entorno `dialogo`, `\escena`, `carta`, `\epigrafe`, listas; sigue los `\input`), PDF (rehace párrafos) y texto.
  En Word, los párrafos de lista (tus diálogos con guion) pasan a diálogos con raya.
- **Exportar** (Ctrl+E): libro en PDF (tapa + una hoja por página, en mm exactos), manuscrito en PDF (A4, Times 12,
  doble espacio, autor y título arriba, número abajo, cada capítulo en hoja nueva), Word (.docx, con LibreOffice) y
  ePub 3 (un XHTML por capítulo, índice, tapa dibujada con los colores del libro o la foto de portada; lo empaqueta
  `epub:export` en main.js con `zip`, y el identificador se guarda en el frontmatter como `epub-id`).

Archivos: `motor.js` (capítulos, rayas, sílabas, texto → bloques), `app.js` (interfaz y paginación), `hoja.css` (página,
capítulos, tapas, manuscrito), `style.css`, `main.js` (biblioteca, importar, PDF, Word), `ejemplo.js` (novela de muestra
si la estantería está vacía).

Autoprueba sin ventana: `NOVELARIO_SELFTEST=/tmp/out NOVELARIO_LIB=/tmp/lib NOVELARIO_DATA=/tmp/data electron43 .`
(opcional `NOVELARIO_SELFTEST_JS='…'`, `NOVELARIO_SELFTEST_PDF=libro|manuscrito`, `NOVELARIO_SELFTEST_WAIT=ms`, `NOVELARIO_SELFTEST_VISIBLE=1` para ver la ventana: el corrector solo funciona con ella visible):
guarda `ventana.png`. No apuntar `NOVELARIO_LIB` a la estantería de verdad con un `NOVELARIO_DATA` vacío si está vacía
(crearía la novela de muestra).
