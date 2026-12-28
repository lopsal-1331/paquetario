# Esquemario

Study outlines on landscape A4: boxes in 3 columns, organised by subject and topic.

- **Library**: `<library>/<Subject>/<NN Topic>.md`. Change its folder at the bottom left.
- Each topic keeps in its header its 3 colours (box/underline, title, bold), its fonts and its font size.
- PDF of the topic (Ctrl+E) or of the whole subject (Ctrl+Shift+E).
- New fonts from Google Fonts or from a file go to `~/.local/share/fonts/esquemario/`.
- State (last topic, recent colours, combinations): `~/.local/share/esquemario/estado.json`.
- **Spelling** (Spanish and English): right click a word for corrections and synonyms, or to add it to the dictionary. Clear mistakes are
  corrected while typing (cancion → canción, qeu → que); Backspace right after undoes it, and the right-click menu turns it off.
- Syntax: the “? Syntax” button of the app. The **EN / ES** button changes the language.

## Colours
- **★ Combinations → 🎲 Generate**: random combinations with guaranteed contrast (OKLCH). Ctrl+Shift+G applies one at once.
- **★ Combinations → 📌 Pinterest**: reads the public RSS of a board (✎ to choose it), takes the colours of each pin and
  proposes up to 3 combinations per pin; the pins are colour strips, filtered by colour family. It is checked when the app opens if a week has passed; ↻ forces it.
  The RSS only has the ~25 latest pins. Pins are kept (with a thumbnail) in `estado.json`.
- Ctrl+Shift+L: light / dark interface.

Self-test without a window: `ESQUEMARIO_SELFTEST=/tmp/out ESQUEMARIO_LIB=/tmp/lib ESQUEMARIO_DATA=/tmp/data electron43 .`
