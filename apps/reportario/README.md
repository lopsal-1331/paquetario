# Reportario

Reports and assignments: write in simple text (or directly in LaTeX) and see the real PDF beside it, compiled with LaTeX.

- **Reports**: `<library>/<subject>/<report>/`, or any folder you choose. Each one keeps the `.md`, the translated `.tex`, the
  PDF, `referencias.bib`, `imagenes/` and the styles, so it can be compiled without the app. Saved automatically.
- **Open .tex**: edits the original in its place, without converting it. It is only written with Ctrl+S, with a warning if it changed outside.
- **Templates**: built-in ones in `plantillas/`; yours in `<library>/_PLANTILLAS`. Import them from a .zip (Overleaf), a folder, a
  .tex or a .cls. `@@TITULO@@`, `@@CUERPO@@`… are the gaps the app fills in; a line whose gaps are all empty disappears.
- **Private templates**, not meant for this repository, go in `~/.local/share/reportario/plantillas/<id>/`, in the same form as
  the built-in ones (with `_comun/` for their `.cls`).
- **Spelling** (Spanish and English): right click a word for corrections and synonyms, or to add it to the dictionary. Clear mistakes are
  corrected while typing (cancion → canción, qeu → que); Backspace right after undoes it, and the right-click menu turns it off.
- **Syntax and shortcuts**: F1 in the app. The **EN / ES** button changes the language; new reports start in that language.
- **Snippets**: reads yours from VS Code (`latex.hsnips`); otherwise it uses the copy in this folder.
- **References**: with Referenciario installed, its library appears in the references panel.
- **App data**: `~/.local/share/reportario`; auxiliary LaTeX files: `~/.cache/reportario` (safe to delete).

## Inside
`motor.js` turns text into LaTeX and edits .tex · `editor.js` · `visor.mjs` (PDF) · `app.js` interface · `main.js` files and
latexmk · `plantillas/_comun/reportario.sty` shared boxes, tables and code.

Tests (they never touch real reports): `node pruebas/motor.js` · `node pruebas/plantillas.js <output> [ids] [--columnas=2]` ·
`pruebas/app.sh <output> teclas|reporte|tex|plantillas|privadas ['previous js']` (tex and plantillas need `window.HW=…` /
`window.IMPORTAR=[…]`; `IDIOMA=en` runs them in English).
