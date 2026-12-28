# Referenciario

A reference manager that follows your topics. Desktop app for Linux; no server, no ports.

- **Topics.** A name, some keywords and example papers. News wait in an inbox, each with the reason it was chosen;
  saving or discarding teaches the ranking (likeness, date, citations and where it was published). Searches weekly, when the app opens.
- **Sources.** OpenAlex, Crossref, Semantic Scholar and arXiv need no key; preprints are marked. IEEE Xplore and Scopus
  need your own key (Settings). Keywords and the DOIs of the papers you like are sent to the sources you leave on.
- **Adding.** DOI, link or title; drop a PDF or a `.bib`; paste; or the browser button (Settings), a bookmark that opens `referenciario://` links. It always asks first.
- **BibTeX.** Copy entries, `\cite` or the formatted reference. A project keeps its own `.bib` up to date: only the part between
  the two Referenciario marks is written. Imported entries keep their key and fields.
- **Reading.** PDF with highlights, notes and coloured markers you can drag around the page; status, rating, tags; citation map.
- **Summary** by Claude Code, only when you press the button: it sends the text of that paper.
- **Spelling** (Spanish and English): right click a word for corrections and synonyms, or to add it to the dictionary. Clear mistakes are
  corrected while typing (cancion → canción, qeu → que); Backspace right after undoes it, and the right-click menu turns it off.

## Run

    electron43 .        # or: electron . paper.pdf

## Files

In the library folder: `library.json` (with a backup of the previous version), `topics.json`, `pdf/`, and `library.bib`, a copy of
everything that other programs can read. Settings and keys: `~/.local/share/referenciario/state.json`, readable only by you.

## Tests

`npm test`, and `tests/window.sh NAME OUTPUT_DIR` for `topic`, `pdf`, `bib` (needs a `.bib` as third argument) and
`link` (needs `referenciario://add?u=DOI`). They use the network and a throwaway library.
