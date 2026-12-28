# Diapositario

Slides written as text. Each slide chooses its own layout from what you write (front page, section, list, quote, figures,
cards, timeline, process, image, image + text, gallery, columns, table, equation, closing).

- **Library**: `<library>/<folder>/<presentation>.md` (change it with the 📁 button).
  Images go to `<folder>/imagenes/` (drag or paste them into the editor).
- **Images are not cropped**: by default they are shown whole and the layout adapts to their shape (vertical → full height;
  horizontal → framed; only ~16:9 goes full bleed). In the slide bar: “Fill (crops)” + drag the photo to frame it, size,
  and “Auto”. It is saved after the image: `![](photo.jpg){rellenar 50% 20% tamaño 45%}`.
- **Gallery** (2 or more images in a slide, one `![](…)` per line): all whole. Variants: 1 justified rows · 2 featured (the
  first one big, the rest in a column; with two, overlapping) · 3 polaroids · 4 a single row. Captions are always shown whole.
  A short sentence goes under the title; more text, in a column beside. If any image has `rellenar`, the gallery becomes a
  grid of equal cells. With several images, the “Image N” list of the bar (or a click on the photo) chooses which to adjust.
- **Style**: 26 complete styles (fonts + palette + decoration): Editorial, Swiss, Pastel, Blackboard, Night, Magazine, Notebook, Minimal and, inspired by Pinterest trends, Bento, Risograph, Album, Neobrutal, Academy, Garden, Y2K, Cyanotype, Cabinet, Jungle, Press, Candle, Evening, Billboard, Studio, Runway, Citrus and Dragon fruit. Missing fonts are installed from Google Fonts.
- **🎲 Variant** (Ctrl+.): another version of the layout; saved as `{2}` in the title of the slide.
  Also `{cita}`, `{invertida}`, `{color}`, `{suave}`, `{limpia}`.
- **🎨 Palettes**: 5 colours (background, text, accent, accent 2, soft) with checked contrast; generator, your Pinterest board
  as colour strips by family, each with a full-colour, a light and a dark version
  (checked every week when the app opens) and saved ones. Ctrl+Shift+G: a random one.
- Generative **decoration** with a seed (🎲 next to the list = another roll).
- **Present**: F5 from the start, Shift+F5 or the button from the current slide. P opens the presenter view (current, next,
  notes after `???`, timer). B black screen.
- **PDF** (Ctrl+E): one 16:9 page per slide.
- Fixed **margins** (narrow / normal / wide, the default / very wide): all text, footers and framed images stay inside.
- If a slide has too much text, its font shrinks (with a notice below if it shrinks a lot).
- **Spelling** (Spanish and English): right click a word for corrections and synonyms, or to add it to the dictionary. Clear mistakes are
  corrected while typing (cancion → canción, qeu → que); Backspace right after undoes it, and the right-click menu turns it off.
- The **EN / ES** button changes the language of the interface.

Files: `motor.js` (reading, layouts, decoration, colours; shared by both windows), `slides.css` (layouts and character of each
style), `app.js` (interface), `presentadora.*` (presenter view), `main.js`.

`inspiracion/` holds an optional weekly job: it reads a Pinterest board and asks Claude Code for new styles (`revisar.mjs`).

Self-test without a window: `DIAPO_SELFTEST=/tmp/out DIAPO_LIB=/tmp/lib DIAPO_DATA=/tmp/data electron43 .`
(optional `DIAPO_SELFTEST_JS='…'`): saves `ventana.png` and exports the PDF.
