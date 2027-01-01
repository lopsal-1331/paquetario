# Paquetario palettes

A **light** and a **dark** high-contrast colour theme for VS Code for every palette of the Paquetario apps (the colour palettes read from Pinterest boards).

- Generated, not hand-made: `node tools/vscode-themes.mjs` reads `apps/diapositario/palettes.js` and writes `themes/`. When new palettes arrive, run it again.
- Each palette keeps its own hues: the most vivid colour leads (keywords, status bar, cursor), the others take strings, functions, types, numbers and properties. If a palette has fewer than six usable hues, the missing ones are spread as far as possible from the ones it has.
- Contrast: all code colours are at least **7.5:1** against the editor (WCAG AAA), comments and line numbers at least **5.8:1**, borders at least **3.2:1**. The editor is almost black (dark) or almost white (light), slightly tinted with the palette.
- Errors, warnings, info and the terminal colours keep fixed recognisable hues (red, amber, blue, green…), whatever the palette.
- Names: `Paquetario <main colour> & <second colour> <4 characters of the palette id> Dark|Light`. The id does not change when palettes are added, so a theme you chose keeps its name.

## Install

    node tools/vscode-themes.mjs --vsix
    code --install-extension vscode-themes/paquetario-palettes-0.1.0.vsix

Then `Ctrl+K Ctrl+T` and type `Paquetario`.

The themes are plain colours: they do not change the font or its size.
