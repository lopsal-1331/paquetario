# Paquetario

Seven small desktop apps for studying, writing and research on Linux. Everything is a plain file on your disk: no accounts, no server, no ports.

| App | What it is for |
|---|---|
| [Esquemario](apps/esquemario) | Three-column study sheets, exported to PDF |
| [Diapositario](apps/diapositario) | Slides written as text, with automatic layout and a presenter view |
| [Libretario](apps/libretario) | Small dotted notebooks whose pages you turn |
| [Novelario](apps/novelario) | Novels that look like a printed book while you write |
| [Reportario](apps/reportario) | Reports in simple text or LaTeX, compiled with real LaTeX |
| [Codigario](apps/codigario) | An interactive map to understand code and notebooks |
| [Referenciario](apps/referenciario) | A reference manager that follows your topics |

## Run an app

There is no installer yet. You need Node.js and [Electron](https://www.electronjs.org/) 43 or later (`electron43` on Arch).

    cd apps/libretario
    npm install
    electron43 .

Extra tools: Reportario needs TeX Live with `latexmk`; Codigario needs Python 3; the optional explanations and summaries need Claude Code.

## State of the project

Early and under repair. All the apps speak English and Spanish; they follow the language of the system at the first start. The words of the file formats (`:::ejercicio`, `titulo:`, `{ancha}`…) are in Spanish in both languages. See [ROADMAP.md](ROADMAP.md).

## License

[MIT](LICENSE)
