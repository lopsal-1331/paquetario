# Reportario

Reportes y trabajos del máster: se escribe en texto sencillo (o directamente en LaTeX) y al lado se ve el PDF de verdad,
compilado con LaTeX. Hermana del Libretario, Novelario, Esquemario y Diapositario.

    electron43 ~/MIS-PROYECTOS/reportario      (o «Reportario» en el menú de aplicaciones)

- **Reportes**: `~/ESTUDIOS/MASTER/REPORTES/<asignatura>/<trabajo>/`, o la carpeta que elijas al crearlo. En cada una quedan el `.md`,
  el `.tex` traducido, el PDF, `referencias.bib`, `imagenes/` y los estilos: se puede compilar sin la app. Se guarda solo.
- **Abrir .tex**: edita el original donde está, sin convertirlo. Solo se escribe en él con Ctrl+S; avisa si ha cambiado fuera.
- **Plantillas**: 16 de serie en `plantillas/`; las tuyas en `REPORTES/_PLANTILLAS`. Se importan de un .zip (Overleaf), carpeta, .tex o .cls.
  Dentro, `@@TITULO@@`, `@@CUERPO@@`… son los huecos que rellena la app; una línea con todos sus huecos vacíos desaparece.
- **Sintaxis y atajos**: F1 dentro de la app.
- **Snippets**: lee los tuyos de VS Code (`latex.hsnips`); si no están, usa la copia de esta carpeta.
- **Datos de la app**: `~/.local/share/reportario`; auxiliares de LaTeX: `~/.cache/reportario` (se puede borrar).

## Por dentro
`motor.js` traduce texto → LaTeX y edita .tex · `editor.js` · `visor.mjs` (PDF) · `app.js` interfaz · `main.js` archivos y latexmk ·
`plantillas/_comun/reportario.sty` cajas, tablas y código comunes.

Pruebas (nunca tocan los reportes reales): `node pruebas/motor.js` · `node pruebas/plantillas.js <salida> [ids] [--columnas=2]` ·
`pruebas/app.sh <salida> teclas|reporte|tex|plantillas ['js previo']` (tex y plantillas necesitan `window.HW=…` / `window.IMPORTAR=[…]`).

**Plantillas privadas**: las que no deban ir al repositorio van en `~/.local/share/reportario/plantillas/<id>/`, con la misma forma que las de serie (y `_comun/` para sus `.cls`). Prueba: `privadas`.
