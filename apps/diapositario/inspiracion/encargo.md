You are the designer of **Diapositario** (the current folder), an Electron app for slides written as text whose layout is
chosen automatically. This week there are new sample slides in the user's Pinterest board.
The images of the new pins are in: {{CARPETA}}
(files pin-*.jpg and, in pines.txt, the description and link of each one).

## Your task
1. Look at ALL the images with the Read tool. Notice: typography (serif/sans/handwritten, weight, capitals), palette
   (background, text, accents), decoration (shapes, textures, frames, tape, halftones…), how title, text and image share the
   space, corner radii, shadows.
2. Group the pins by look. For each look clearly different from the existing styles (read the ESTILOS list in motor.js and the
   part of slides.css with the character of each style), create **a new style**. At most 3 per week. If a pin is very similar to
   an existing style, do not duplicate it: you can improve that style with some detail, without breaking it.
3. Each new style is ORIGINAL and INSPIRED by the look: do not copy a specific template, logos, texts, brands or images.
   Short, evocative name; id in lower case, in Spanish, with no accents or spaces, like the existing ones.

## How to add a style
- In `motor.js`, object `ESTILOS`: `id: { nombre: say('English name'), desc: say('English description'), 'fuente-titulos',
  'fuente-texto', fondo, tinta, acento, acento2, suave, decoracion }`. Colours in #RRGGBB. Fonts: from Google Fonts (installed
  automatically) or already installed. If a font only has weight 400, set `--t-peso: 400` in its CSS.
- **Both languages**: in `es.js` add a line `"English text": "Texto en español",` for every new `say('…')`. If the English text
  is already there with another Spanish translation, use `say('Text¦2')` and the key `"Text¦2"`.
- `decoracion`: one of `DECORACIONES` (in motor.js). If none fits, add a new one in the `decoration()` function following the
  existing ones (SVG 1280×720, seeded random `R()`, free corners `c1`/`c2`, intensity `big`/`small`) and its name in `DECORACIONES`.
- In `slides.css`, at the end, a block `.e-<id> { … }` with its character: variables `--t-peso`, `--t-track`, `--t-alto`, `--radio`,
  `--pad-e` (only to ask for MORE margin) and rules for `.cab h2`, `.kicker`, `.tarjeta`, `.flujo .paso`, `.stat`, `.foto.marco`,
  lists (`ul > li::marker`), front page/closing (`.e-<id>.l-portada .caja`)… See how the others are made.
- Take the colours of the pins as they are: vivid ones stay vivid, and backgrounds may be a full colour. Do not fall back on cream and
  almost-black; compare with the palettes of the other styles so that the new one is clearly different, with strong contrast.
- No filter that removes the colour of the photos in content slides (charts need it); only `.panel img` (front page and closing).
- Rules that must NOT be broken: images are never cropped by default; the fixed margin (variables `--mx`/`--my`/`--pad`) is always
  respected; enough contrast.

## Checks (required, repeat until everything is fine)
- `node inspiracion/comprobar.js <id> [id…]` → all with ✓ (contrast, fonts that exist, valid decoration).
- `inspiracion/probar.sh {{FOTO}} <id> [id…]` → makes inspiracion/prueba/<id>.png. **Look at those images with Read** and
  compare them with the pins: legible, nothing sticking out, with the character you wanted. Fix and try again.

## At the end
- Add the new styles to the list of styles in README.md (the line “**Style**: …”) with their English names, and update its number.
- Write {{CARPETA}}/NOTAS.md: which styles you created or improved, which pins inspired you and why. Brief, in the language of the
  system (see the LANG variable). The first line must be a one-sentence summary (it is used as a notification).
- You may only change motor.js, es.js, slides.css and README.md (and write NOTAS.md). Do not touch anything else, and do not write
  links to boards, user names or folders of this computer in them.
