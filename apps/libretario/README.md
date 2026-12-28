# Libretario

Notebooks for simple notes, with small dotted pages, like paper ones. You turn the pages (animated), write on the sheet and,
if there are photos, the page arranges itself with a layout.

- **Library**: `<library>/<shelf>/<notebook>.md` (change it with the 📁 button). Each notebook is one `.md`; pages are separated
  by a `%% página %%` line (a comment in Obsidian). Photos go to `<shelf>/imagenes/` and are copied if you move the notebook.
- **Shelf**: covers with colour, pattern (polka dots, stripes, checks…), elastic band and spiral. Drag a notebook to another
  shelf to move it; right click to rename, move or send it to the trash. Search in all the notebooks.
- **Open notebook**: two pages (the first one on the right, as in a real notebook) or one (V). ← → / the corner of the sheet /
  the bottom bar turn pages. ☰ Contents with the `#` titles of each page.
- **Writing (👁 Live, the default)**: click a page to open a panel on the right; the page is laid out with each key and the
  block at the cursor is highlighted (click any part of the page to take the cursor there). “✎ On the sheet” = write on top of
  it, as plain text. Esc to finish. Ctrl+B/I/H bold, italics, highlighter · Ctrl+M inline formula · Tab indent · lists and
  checkboxes go on with Enter · Alt+→ next page. Click a checkbox to tick it.
- **If it does not fit**: “↪ Does not fit · move the rest” takes the extra text to a new page. If it cuts a block or some code, it
  goes on in the next page with the same format and number: `:::ejemplo+` → “Example 1 (cont.)”. “⋯ → Join with the next one” puts
  it back together. Tables are not split if they fit in the next page; longer ones repeat their header.
- **Page layouts** (▦ button, or `{collage}` in the first line): Automatic, Free, Two columns, Cornell, Photos on top, Photos at
  the bottom, Photo beside, One featured, Mosaic and Collage. The automatic one looks at how many photos there are, their shape
  and how much text there is. Photos are never cropped.
- **Style bar**: 🎨 Palettes (built-in, from Pinterest, random with good contrast —🎲 or Ctrl+Shift+G— and your own), single
  colours, font with finder, sizes, kind of sheet, dot spacing (12–32 px) and size.
- **Handwriting fonts**: in the “Handwritten” tab of the finder; “All” shows any font of the system. Each font is scaled by its
  x-height to fit between the dots.
- **⚙ Notebook**: size, binding, cover photo (copied to `imagenes/`), label, cover pattern, another font by name, tape on photos,
  page numbers, justified text.
- **Zoom and view**: Ctrl+wheel, Ctrl +/−/0 or the bottom buttons. “⇔ Auto”: two pages if they fit almost as big as one.
- **{ } Code**: font and size for inline code (`like this`) and blocks (```python); styles Notebook / Inverted / Box / No
  background; syntax colours taken from the palette.
- **Tables**: own font size; those that do not fit shrink by themselves. Merged cells: `<` joins the cell on the left, `^` the one above.
- **Mind maps**: `:::mapa Topic` (horizontal) or `:::arbol Root` (vertical), with an indented list inside and `:::` to close.
  A tree pasted with `├─ │ └─` is recognised and drawn.
- **Flow charts**: `:::flujo` (top to bottom), `:::flujoh` (left to right) and `:::flujoc` (circular). Each line is a step;
  what is indented under it are parallel branches.
- **Bookmarks**: “⚑ Bookmark” puts a long sticky note that sticks out of the edge. Drag it along the edge; click it to change its
  colour, write on it or remove it. Saved at the end of the page as `%% marcador canto 30 rosa T2 %%` (edge, position 0-100, colour, text).
- **Autocomplete**: ( [ { $ close by themselves. In formulas: `^` and `_` add braces, `\frac`, `\sqrt`… get theirs, Tab jumps to
  the next gap, `a/` → `\frac{a}{|}`, and sin, alpha, to, vee, wedge, neg… get their backslash.
- **Tab** inside ( ), quotes, `**bold**`, `*italics*`, `==highlighter==`, `code` or a formula leaves it; outside, it indents.
- **Photos in place**: each photo stays where you put it in the text. Size: `![caption|50%](photo)` or click the photo.
- **＋ Insert**: formulas (KaTeX), tables, code, checkboxes, lists, sticky note, box, separator.
- **PDF** (Ctrl+E): one sheet per page, in the size of the notebook.
- **Spelling** (Spanish and English): right click a word for corrections and synonyms, or to add it to the dictionary. Clear mistakes are
  corrected while typing (cancion → canción, qeu → que); Backspace right after undoes it, and the right-click menu turns it off.
- The **EN / ES** button changes the language of the interface.

Syntax: `#`/`##`/`###` titles · `- ` list · `1. ` numbered · `[ ]`/`[x]` checkboxes · `==highlighter==` · `> sticky note` ·
`!! box` · `-> arrow` · `---` separator · `$x^2$` / `$$…$$` formulas · `| a | b |` tables · ``` code · `:::ejercicio Title` …
`:::` blocks (also ejemplo, solucion, definicion, teorema, pros, contras, limitaciones…; `:::fun add(a, b)` explains a
function, with its name in code) · `![caption](photo.jpg)` ·
`? question` and `Resumen:` (Cornell).

Files: `motor.js` (reading, layout on the grid, page layouts, photos), `hoja.css` (paper, ink, covers), `app.js` (interface),
`style.css`, `main.js`, `ejemplo.js` (sample notebook of the first start).

Self-test without a window: `LIBRETARIO_SELFTEST=/tmp/out LIBRETARIO_LIB=/tmp/lib LIBRETARIO_DATA=/tmp/data electron43 .`
(optional `LIBRETARIO_SELFTEST_JS='…'` and `LIBRETARIO_SELFTEST_PDF=1`): saves `ventana.png` (and exports the PDF).
