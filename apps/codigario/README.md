# Codigario

Understand code and notebooks through an interactive map. Desktop app for Linux; no server, no ports.

- **Free structure.** Blocks, arrows between them (which variable or function goes where), comments, docstrings and
  Markdown cells are read without any AI. Python and Jupyter use a real parser; C/C++, JavaScript/TypeScript, Java, PDDL,
  MATLAB, R, Bash, SQL and Fortran use the rules in `languages.json`. More languages can be added in Settings.
- **Cards.** Click a block to see its code, what it needs and who uses it. Hover a line to see its comment and where each name comes from.
- **Try it.** Edit and run an example, move sliders for its numbers, or go step by step watching the variables (Python only).
  The blocks it depends on run first. **Examples run your real code**: whatever it writes or deletes really happens.
- **More detail on request.** Mathematics, theory and libraries, mistakes and alternatives, self-check, line by line. Claude Code
  writes them only when you press the button, and the code of that block is sent to it.
- **Export** to a new, explained `.ipynb`. The original is never changed.
- **Themes**, including ones made from a public Pinterest board.

## Run

    electron43 .            # or: electron . /path/to/file.py

Needs Electron, `python3`, and optionally `uv` (creates a Python environment), `code` (VS Code) and `claude` (Claude Code).
Examples use the project's `.venv`, `venv` or `env`; without one, Codigario offers to create its own.

## VS Code

    code --install-extension "$(vscode/build.sh /tmp)"

Adds **Open in Codigario** to the right-click menu. *Open in VS Code* in a card jumps back to its line (notebooks open at the top).

## Files

Schemes are `<library>/<group>/<file>.codigo.json`: a link to the original plus the explanations. Settings live in `~/.local/share/codigario/`.

## Tests

`npm test`. To drive the window: `CODIGARIO_SELFTEST=<output dir>`, `CODIGARIO_SELFTEST_JS=<code>`, and always
`CODIGARIO_LIB` / `CODIGARIO_DATA` pointing to throwaway folders.
