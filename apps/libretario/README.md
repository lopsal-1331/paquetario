# Libretario

Libretas de apuntes sencillos con páginas pequeñas de puntitos, como cuadernos a mano.
Se pasan las páginas (con animación), se escribe directamente en la hoja y, si hay fotos,
la página se organiza sola con un esquema. Hermana del Esquemario y del Diapositario.

    electron43 ~/MIS-PROYECTOS/libretario      (o «Libretario» en el menú de aplicaciones)

- **Biblioteca**: `~/ESTUDIOS/LIBRETAS/<estantería>/<libreta>.md` (se cambia con el botón 📁).
  Cada libreta es un `.md`; las páginas se separan con una línea `%% página %%` (en Obsidian es un comentario).
  Las fotos van a `<estantería>/imagenes/`. Al mover una libreta de estantería, sus fotos se copian con ella.
- **Estantería**: tapas con color, dibujo (lunares, rayas, cuadros…), goma y espiral. Arrastra una libreta a otra
  estantería para moverla; clic derecho para renombrar, mover o tirar a la papelera. Buscador en todas las libretas.
- **Libreta abierta**: doble página (la 1.ª a la derecha, como un cuaderno de verdad) o una (V).
  ← → / la esquina de la hoja / la barra de abajo para pasar página. ☰ Índice con los títulos `#` de cada página.
- **Escribir (👁 En vivo, por defecto)**: al pulsar una página se abre un panel a la derecha; la página se maqueta
  en directo con cada tecla y se resalta el bloque donde está el cursor (pulsar un trozo de la página lleva el cursor allí).
  Los cambios de estilo, paleta o esquema se ven sin dejar de escribir. «✎ Sobre la hoja» = escribir encima, sin maquetar. Esc para terminar.
  Ctrl+B/I/H negrita, cursiva, rotulador · Ctrl+M fórmula en línea `$…$` · Tab sangría · las listas y casillas siguen solas con Enter ·
  Alt+→ seguir en la página siguiente. Las casillas `[ ]` se marcan pulsándolas.
- **Si no cabe**: aparece «↪ No cabe · pasar lo que sobra», que lleva el texto sobrante a una página nueva
  (intenta cortar en una línea en blanco o antes de un título). Si corta dentro de un bloque (`:::ejemplo`…) o de un código,
  lo cierra y lo continúa en la página siguiente con el mismo formato y número: `:::ejemplo+` → «Ejemplo 1 (cont.)».
  «⋯ → Unir con la siguiente» lo vuelve a juntar en un solo bloque.
  Las tablas no se parten si caben enteras en la página siguiente; si son más largas que una página, la parte de abajo
  repite la cabecera. Un bloque que se quedaría solo con su título pasa entero a la página siguiente.
- **Esquemas de página** (botón ▦, o `{collage}` en la primera línea): Automático, Libre, Dos columnas, Cornell,
  Fotos arriba, Fotos abajo, Foto al lado, Una destacada, Mosaico y Collage (polaroids con cinta).
  El automático mira cuántas fotos hay, si son verticales o apaisadas y cuánto texto. Las fotos nunca se recortan.
  Con fotos, el título `#` de la primera línea queda siempre encima.
- **📌 Tu Pinterest** (arriba en 🎨 Paletas): lee el tablero público que elijas (el mismo del
  Esquemario y el Diapositario), saca los colores de cada pin (o sus #hex) y los convierte en paletas de libreta: una clara y,
  si el pin es oscuro, otra oscura. Se revisa sola al abrir si hace más de una semana; ↻ para leerlo ya, «Tablero…» para cambiarlo.
- **Barra de estilo** (siempre visible al abrir una libreta): 🎨 Paletas (16 hechas, generadas al azar con buen contraste
  —🎲 o Ctrl+Shift+G— y «Mis paletas» guardadas), colores sueltos con rueda de color (papel, puntos, tinta, títulos,
  subrayador, tapa), letra con buscador, tamaño de letra, tamaño de las fórmulas (aparte), tipo de hoja, separación de los puntos (12–32 px) y su tamaño.
- **Letras a mano**: 86 en la pestaña «A mano» del buscador (las de tu sistema + 36 descargadas de Google Fonts en
  `~/.local/share/fonts/libretario`); «Todas» muestra cualquier fuente del sistema. Cada letra se ajusta sola de tamaño
  (se mide su altura de la «x») para que quepa entre los puntos.
- **⚙ Libreta**: tamaño, encuadernación, **foto de portada** (de tu ordenador; se copia a `imagenes/`), etiqueta sí/no,
  dibujo de la tapa, otra fuente por nombre, cinta en las fotos, números, texto justificado (activado por defecto).
- **Zoom y vista**: Ctrl+rueda, Ctrl +/−/0 o los botones de abajo (la hoja se desplaza si no cabe). Vista «⇔ Auto» por defecto:
  dos páginas si caben casi tan grandes como una; si la ventana es estrecha o haces zoom, una. El botón cambia Auto / Doble / Una.
- **{ } Código** (barra de estilo): fuente y tamaño por separado para el código en línea (`así`) y los bloques (```python),
  Victor Mono por defecto (pestaña «Monoespaciadas» del buscador); estilos Libreta / Invertido / Recuadro / Sin fondo; resaltado
  de sintaxis con colores sacados de la paleta de la libreta (se desactiva en el mismo menú).
- **Tablas**: control «Tablas» para su tamaño de letra; las que no caben a lo ancho o quedan con 1–2 palabras por línea reducen
  su letra solas (se quita en ⚙ Libreta). Celdas combinadas: `<` une con la celda de la izquierda, `^` con la de arriba.
- **Mini mapas mentales**: `:::mapa Tema` (horizontal, una rama por color de la paleta) o `:::arbol Raíz` (vertical), con
  los hijos como lista con sangría (`- idea`, dos espacios más por nivel) y cierre `:::`. Un árbol pegado con `├─ │ └─`
  (p. ej. un behavior tree) se reconoce solo y se dibuja como árbol. No se parten entre páginas; si no caben a lo ancho,
  su letra se reduce sola.
- **Diagramas de flujo**: `:::flujo` (o `:::flujov`, de arriba abajo) y `:::flujoh` (de izquierda a derecha), con un título
  opcional. Cada línea es un paso en una caja y todas las cajas miden lo mismo; lo sangrado bajo un paso son ramas en paralelo,
  que se vuelven a juntar si después viene otro paso. `:::flujoc Título` es un flujo circular: los pasos van en un anillo, en
  sentido horario, con flechas curvas y el último vuelve al primero; el título queda en el centro.
- **Marcadores**: «⚑ Marcador» pone en la página un post-it alargado y translúcido que sobresale del borde. Se arrastra
  por el canto o por los bordes de arriba y abajo (se pega al más cercano); un clic lo abre para cambiar el color, escribir
  unas letras o un símbolo, dejarlo en blanco o quitarlo. Los de las otras páginas asoman por detrás de la hoja, como en
  una libreta de verdad (los de antes a la izquierda, los de después a la derecha), y un clic en ellos lleva a su página.
  Se guardan como una línea al final de su página: `%% marcador canto 30 rosa T2 %%` (borde, posición 0-100, color, texto).
  En el PDF, que no tiene nada fuera de la hoja, sale solo la punta, por dentro y pegada al borde.
- **Editor**: letra Victor Mono; Ctrl+rueda sobre el editor cambia su tamaño (se recuerda). En una tabla, Tab pasa a la casilla
  siguiente fila a fila y en la última crea una fila nueva; Mayús+Tab vuelve atrás.
- **Moverse con zoom**: si la libreta no cabe, arrastra la hoja con el ratón para moverla (un clic sin arrastrar sigue abriendo
  la página); con el botón central o con Espacio pulsado, arrastrar siempre mueve. Mientras escribes, la vista sigue al renglón
  donde estás, y el zoom con botones/teclado se centra en él.
- **Ancho del editor**: arrastra su borde izquierdo (doble clic: ancho normal); se recuerda.
- **Autocompletado (como Obsidian)**: ( [ { $ se cierran solos (con selección, la envuelven); escribir el cierre lo salta;
  Backspace en un par vacío borra los dos. Dentro de fórmulas: ^ y _ ponen ^{} y _{}; \frac, \sqrt, \vec, \hat, \mathbf…
  se completan con sus llaves al escribirlos (\text, \bar, \dot con Tab); Tab salta al siguiente hueco {} o fuera de la fórmula.
  `a/` → `\frac{a}{|}`; `(a+b)/` → `\frac{a+b}{|}` (el paréntesis desaparece).
  sin, cos, log, lim, alpha, pi, theta, infty… reciben su barra solos dentro de fórmulas (no en \text{}).
  Tab sale del paréntesis/corchete/llave en que estés; \{ se cierra con \}, y \left( con \right).
- **Fotos en su sitio**: por defecto cada foto queda donde la pusiste en el texto (entre lo de arriba y lo de abajo), centrada.
  Tamaño: `![pie|50%](foto)` o pulsa la foto y usa el control «Tamaño de la foto» (Automático lo quita). Solo una foto
  vertical con mucho texto va a un lado, y el texto sigue por debajo de ella.
- **＋ Insertar**: fórmulas (`$…$` y `$$…$$`, con KaTeX), tablas, código, casillas, listas, pósit, recuadro, separador.
- **PDF** (Ctrl+E): una hoja por página, del tamaño de la libreta.

Sintaxis: `#`/`##`/`###` títulos · `- ` lista · `1. ` numerada · `[ ]`/`[x]` casillas · `==rotulador==` ·
`> pósit` · `!! recuadro` · `-> flecha` · `---` separador · `$x^2$` / `$$…$$` fórmulas · `| a | b |` tablas · ``` código · `:::ejercicio Título` … `:::` bloques numerados (también ejemplo, solución, definición, teorema; y sin número: pros, contras, limitaciones) · `![pie](foto.jpg)` foto · `? pregunta` y `Resumen:` (Cornell).

Archivos: `motor.js` (lectura, maquetación sobre la cuadrícula, esquemas, fotos), `hoja.css` (papel, tinta, tapas),
`app.js` (interfaz), `style.css`, `main.js`, `ejemplo.js` (libreta de muestra que se crea la primera vez).

Autoprueba sin ventana: `LIBRETARIO_SELFTEST=/tmp/out LIBRETARIO_LIB=/tmp/lib LIBRETARIO_DATA=/tmp/data electron43 .`
(opcional `LIBRETARIO_SELFTEST_JS='…'` y `LIBRETARIO_SELFTEST_PDF=1`): captura `ventana.png` (y exporta el PDF).
