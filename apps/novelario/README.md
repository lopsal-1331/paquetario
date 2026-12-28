# Novelario

Novels written as a book: pages make themselves, dialogue gets its dash and the novels stand on a shelf. It shares the way of
writing, palettes, fonts, symbols, bookmarks, photos, tables and formulas with Libretario.

- **Shelf**: `<library>/<shelf>/<novel>.md` (change it with the 📁 button). Books are shown by **spine** (as thick as their number
  of words) or by **cover**. Drag a book to another shelf; right click to change its title, move it or send it to the trash.
- **File**: front matter (title, author, subtitle, dedication, colours, font, size…) and the whole text. Each `# Title` starts a
  chapter. One line = one paragraph; blank lines take no space.
- **Pages**: each chapter is laid out as running text in columns of the exact size of the page (CSS multi-column, no widows or
  orphans); each column is a page. Only the chapter that changes is measured again. Chapters start on a new page (option: always
  on the right). Before them: half title, credits and dedication.
- **Book**: sizes Pocket 11×17, Novel 14×21.5, A5 and Paperback 15×23; headers, page numbers, drop cap, space between paragraphs,
  “Chapter 1” + title, ornament, scene breaks (⁂, * * *, ❦…). Justified text with soft hyphens, placed with the rules of Spanish.
- **Writing**: click the page → the panel opens with that chapter and the cursor on the word you clicked. Esc to finish.
  - `-` at the start of a line → dialogue dash “—”; ` -` opens an aside and the next `-` closes it
    (`- Hello - she said - .` → “—Hello —she said—.”). Between letters it stays a hyphen. Backspace right after undoes it.
  - Ctrl+I italics · Ctrl+B bold · Ctrl+H highlighter · Ctrl+Enter new chapter · automatic capitals · optional « » quotes.
  - Tab inside ( ), « », `**bold**`, `*italics*`, `==highlighter==`… leaves it; outside, it indents.
  - `> letter` · `:::epigrafe Author` · `:::centro` · `:::poema` · `%% salto %%` page break · `%% note for you %%` (not printed) ·
    `***` scene break · `* list` · `# Prologue` / `# Anything {-}` without a number.
- Spell checker, synonyms (right click) and autocorrection while typing are made for Spanish.
- **Counter**: words of the book, of the chapter and of today, with a daily goal (⚙ Book).
- **Contents** (☰): chapters and sections with pages and words. **⋯**: move or delete the chapter, page break.
- **Import** (⤓): Word (.docx and .doc), .odt, .rtf, LaTeX (follows `\input`), PDF (rebuilds paragraphs) and text.
- **Export** (Ctrl+E): book in PDF, manuscript in PDF (A4, Times 12, double spaced), Word (.docx) and ePub 3. LibreOffice is not needed.
- The **EN / ES** button changes the language of the interface.

Files: `motor.js` (chapters, dashes, syllables, text → blocks), `app.js` (interface and pagination), `hoja.css` (page, chapters,
covers, manuscript), `word.js` (.docx), `formatos.js` (reads .odt, .rtf and .doc), `style.css`, `main.js` (library, import, PDF, Word), `ejemplo.js` (sample novel, if the shelf is empty).

Self-test without a window: `NOVELARIO_SELFTEST=/tmp/out NOVELARIO_LIB=/tmp/lib NOVELARIO_DATA=/tmp/data electron43 .`
(optional `NOVELARIO_SELFTEST_JS='…'`, `NOVELARIO_SELFTEST_PDF=libro|manuscrito`, `NOVELARIO_SELFTEST_WAIT=ms`,
`NOVELARIO_SELFTEST_VISIBLE=1`: the spell checker only works in a visible window): saves `ventana.png`.
