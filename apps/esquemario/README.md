# Esquemario

Esquemas de estudio en A4 apaisado, con cajas en 3 columnas, organizados por asignatura y tema.

- Arrancar: `electron43 ~/MIS-PROYECTOS/esquemario` (o «Esquemario» en el lanzador).
- Biblioteca: `~/ESTUDIOS/MASTER/ESQUEMAS/<Asignatura>/<NN Tema>.md` (se cambia abajo a la izquierda).
- Cada tema guarda en su cabecera sus 3 colores (caja/subrayado, título, negrita), sus fuentes y el tamaño de letra.
- PDF del tema (Ctrl+E) o de la asignatura entera (Ctrl+Shift+E).
- Fuentes nuevas de Google Fonts o desde archivo → `~/.local/share/fonts/esquemario/`.
- Estado (último tema, colores recientes, combinaciones): `~/.local/share/esquemario/estado.json`.
- Sintaxis: botón «? Sintaxis» en la aplicación.

Autoprueba sin ventana (exporta la asignatura del último tema abierto):
`ESQUEMARIO_SELFTEST=/tmp/out ESQUEMARIO_LIB=/tmp/lib ESQUEMARIO_DATA=/tmp/data electron43 .`

## Colores
- **★ Combinaciones → 🎲 Generar**: combinaciones aleatorias con contraste garantizado (OKLCH). Ctrl+Shift+G aplica una al momento.
- **★ Combinaciones → 📌 Pinterest**: lee el RSS público del tablero (✎ para elegirlo),
  saca los colores de cada pin y propone 1–2 combinaciones por pin. Se revisa sola al abrir la app si ha pasado una semana; ↻ para forzarlo.
  El RSS solo trae los ~25 pines más recientes. Los pines quedan guardados (con miniatura) en `estado.json`.
- Ctrl+Shift+L: modo claro / oscuro de la interfaz.
