# Diapositario

Diapositivas escritas en texto. Cada diapositiva elige sola su diseño según lo que escribas
(portada, sección, lista, cita, cifras, tarjetas, línea de tiempo, proceso, imagen, imagen + texto,
galería, columnas, tabla, ecuación, cierre). Hermana del Esquemario.

    electron43 ~/MIS-PROYECTOS/diapositario      (o «Diapositario» en el menú de aplicaciones)

- Biblioteca: `~/ESTUDIOS/DIAPOSITIVAS/<carpeta>/<presentación>.md` (se cambia con el botón 📁).
  Las imágenes van a `<carpeta>/imagenes/` (arrastrar o pegar en el editor).
- **Imágenes sin recortar**: por defecto se ven enteras y el diseño se adapta a su proporción (vertical → a todo lo alto
  con su ancho justo; apaisada → enmarcada; solo ~16:9 va a sangre). En la barra de la diapositiva: «Rellenar (recorta)»
  + arrastrar la foto para encuadrarla, tamaño, y «Auto». Se guarda tras la imagen: `![](foto.jpg){rellenar 50% 20% tamaño 45%}`.
- **Galería** (2 o más imágenes en la misma diapositiva, una `![](…)` por línea): todas enteras, sin recortar.
  Variantes: 1 filas justificadas · 2 destacada (la 1.ª grande y el resto en columna; con dos, superpuestas) ·
  3 polaroids · 4 tira en una fila. Los pies de foto se ven siempre enteros (el diseño les reserva las líneas que necesiten). Una frase corta va bajo el título; más texto, en una columna al lado.
  Si alguna lleva «rellenar», la galería pasa a rejilla de celdas iguales. Con varias, el desplegable «Imagen N»
  de la barra (o pulsar la foto) elige cuál ajustar. «▣ Imagen» admite elegir varias a la vez.
- **Estilo**: 21 estilos completos (tipografía + paleta + decoración): Editorial, Suizo, Pastel, Pizarra, Noche, Revista, Cuaderno, Minimal y, inspirados en tendencias de Pinterest, Bento, Risografía, Álbum, Neobrutal, Academia, Jardín, Y2K, Cianotipia, Gabinete, Selva, Rotativa, Candela y Velada. Las fuentes que falten se instalan solas de Google Fonts.
- **🎲 Variante** (Ctrl+.): otra versión del diseño de la diapositiva; se guarda como `{2}` en su título.
  También `{cita}`, `{invertida}`, `{color}`, `{suave}`, `{limpia}`.
- **🎨 Paletas**: 5 colores (fondo, texto, acento, acento 2, suave) con contraste comprobado; generador,
  tu tablero de Pinterest (se revisa cada semana al abrir) y guardadas. Ctrl+Shift+G: una al azar.
- **Decoración** generativa con semilla (🎲 junto al desplegable = otra tirada).
- **Presentar**: F5 desde el principio, Mayús+F5 / botón desde la actual. P abre la vista de presentadora
  (actual, siguiente, notas tras `???`, cronómetro). B pantalla negra.
- **PDF** (Ctrl+E): una página 16:9 por diapositiva.
- **Márgenes** obligatorios (estrechos / normales / amplios —por defecto— / muy amplios): todo el texto, el pie y las imágenes enmarcadas quedan dentro; solo la decoración, la foto 16:9 a sangre, el panel de la portada y lo que pongas en «Rellenar» llegan al borde.
- Si una diapositiva tiene demasiado texto, la letra se reduce sola (aviso abajo si baja mucho).

Archivos: `motor.js` (lectura, diseños, decoración, colores; lo comparten las dos ventanas),
`slides.css` (diseños y carácter de cada estilo), `app.js` (interfaz), `presentadora.*`, `main.js`.

Autoprueba sin ventana: `DIAPO_SELFTEST=/tmp/out DIAPO_LIB=/tmp/lib DIAPO_DATA=/tmp/data electron43 .`
(opcional `DIAPO_SELFTEST_JS='…'`): captura `ventana.png` y exporta el PDF.
