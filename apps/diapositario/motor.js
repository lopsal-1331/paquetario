/* =========================================================
   Diapositario — shared engine (main window and presenter view)
   text → slides: reading, choice of layout, decoration, colours
   ========================================================= */
(function () {
'use strict';

/* ---------------------------------------------------------
   Styles: typography + palette + decoration + character (slides.css .e-<id>)
   --------------------------------------------------------- */
const ESTILOS = {
  editorial: { nombre: 'Editorial', desc: say('Elegant serif, cream paper, terracotta'),
    'fuente-titulos': 'Fraunces', 'fuente-texto': 'DM Sans',
    fondo: '#F5EFE6', tinta: '#221C17', acento: '#B9461A', acento2: '#4D6B2F', suave: '#E9DECD', decoracion: 'lineas' },
  suizo: { nombre: say('Swiss'), desc: say('Grid, huge sans serif, red'),
    'fuente-titulos': 'Archivo', 'fuente-texto': 'Archivo',
    fondo: '#F7F6F2', tinta: '#121212', acento: '#E1251B', acento2: '#1F4ED8', suave: '#E8E6DF', decoracion: 'geometrico' },
  pastel: { nombre: 'Pastel', desc: say('Rounded and soft, lilac and mint'),
    'fuente-titulos': 'Fredoka', 'fuente-texto': 'Fredoka',
    fondo: '#FBF8FF', tinta: '#2E2A3B', acento: '#7A55C7', acento2: '#23917F', suave: '#EEE5FA', decoracion: 'formas' },
  pizarra: { nombre: say('Blackboard'), desc: say('Chalk on green, handwritten'),
    'fuente-titulos': 'Caveat', 'fuente-texto': 'Nunito',
    fondo: '#1F3A32', tinta: '#F2EFE2', acento: '#F4C553', acento2: '#F09AA8', suave: '#2A4A40', decoracion: 'papel' },
  noche: { nombre: say('Night'), desc: say('Dark background, neon accents'),
    'fuente-titulos': 'Space Grotesk', 'fuente-texto': 'Space Grotesk',
    fondo: '#0F1020', tinta: '#ECEBFF', acento: '#6EF2C0', acento2: '#FF7AC8', suave: '#1C1E38', decoracion: 'puntos' },
  revista: { nombre: say('Magazine'), desc: say('Giant headlines, blocks of colour'),
    'fuente-titulos': 'Bricolage Grotesque', 'fuente-texto': 'DM Sans',
    fondo: '#FFF5DC', tinta: '#141414', acento: '#E8431F', acento2: '#2442B0', suave: '#FFD66B', decoracion: 'geometrico' },
  cuaderno: { nombre: say('Notebook'), desc: say('Notebook sheet, handwriting, washi tape'),
    'fuente-titulos': 'Cute Notes', 'fuente-texto': 'Fredoka',
    fondo: '#FFFDF5', tinta: '#2B2A33', acento: '#D9506F', acento2: '#3478B8', suave: '#FBEFC8', decoracion: 'cuaderno' },
  minimal: { nombre: 'Minimal', desc: say('Lots of space, a single accent'),
    'fuente-titulos': 'Manrope', 'fuente-texto': 'Manrope',
    fondo: '#FFFFFF', tinta: '#18181B', acento: '#2563EB', acento2: '#64748B', suave: '#F1F5F9', decoracion: 'ninguna' },
  // ---- inspired by Pinterest trends (Dec 2026) ----
  bento: { nombre: 'Bento', desc: say('Everything in rounded blocks, like a bento box'),
    'fuente-titulos': 'Inter Tight', 'fuente-texto': 'Inter',
    fondo: '#ECEEF2', tinta: '#15171C', acento: '#D63F1C', acento2: '#3B5BDB', suave: '#FFFFFF', decoracion: 'ninguna' },
  risografia: { nombre: say('Risograph'), desc: say('Two overlapping inks, grain and halftones'),
    'fuente-titulos': 'Archivo Black', 'fuente-texto': 'Space Grotesk',
    fondo: '#F6F0E2', tinta: '#1B1A33', acento: '#E8336F', acento2: '#2D56F0', suave: '#F9DCE3', decoracion: 'riso' },
  album: { nombre: say('Album'), desc: say('Kraft paper, sticky tape and polaroids'),
    'fuente-titulos': 'Kalam', 'fuente-texto': 'Nunito',
    fondo: '#E9DCC6', tinta: '#35291F', acento: '#A9472F', acento2: '#4F6F5F', suave: '#FAF4E8', decoracion: 'collage' },
  neobrutal: { nombre: 'Neobrutal', desc: say('Thick borders, hard shadows, flat colour'),
    'fuente-titulos': 'Lexend', 'fuente-texto': 'Lexend',
    fondo: '#FFF6E5', tinta: '#111111', acento: '#6C3CF0', acento2: '#14A37F', suave: '#FFD84D', decoracion: 'ninguna' },
  academia: { nombre: say('Academy'), desc: say('Old library: serif, gold and frames'),
    'fuente-titulos': 'Cormorant Garamond', 'fuente-texto': 'EB Garamond',
    fondo: '#211E19', tinta: '#EEE4CF', acento: '#CDA75E', acento2: '#B86B5E', suave: '#2E2A22', decoracion: 'marco' },
  jardin: { nombre: say('Garden'), desc: say('Pink and sage with branches that grow by themselves'),
    'fuente-titulos': 'Playfair Display', 'fuente-texto': 'Nunito',
    fondo: '#FFF8F5', tinta: '#2E2828', acento: '#B44E72', acento2: '#5B8A5E', suave: '#F8E5E3', decoracion: 'botanica' },
  y2k: { nombre: 'Y2K', desc: say('Lilac, sparkles and blurred gradients'),
    'fuente-titulos': 'Unbounded', 'fuente-texto': 'Outfit',
    fondo: '#F3EFFF', tinta: '#201838', acento: '#6A3DF0', acento2: '#E0479E', suave: '#E6DCFF', decoracion: 'destellos' },
  // ---- inspired by the Pinterest board (12 Dec 2026) ----
  cianotipia: { nombre: say('Cyanotype'), desc: say('Pressed flowers in Prussian blue, light serif and thin rules'),
    'fuente-titulos': 'Newsreader', 'fuente-texto': 'Jost',
    fondo: '#EEF1F4', tinta: '#1E2B42', acento: '#2F4F86', acento2: '#7D8FA8', suave: '#DCE3EB', decoracion: 'prensado' },
  gabinete: { nombre: say('Cabinet'), desc: say('Old curiosities: engraved serif, border and checked tablecloth'),
    'fuente-titulos': 'IM Fell English', 'fuente-texto': 'Karla',
    fondo: '#FBF4DF', tinta: '#2E3A2C', acento: '#8A4A1E', acento2: '#4F6FA8', suave: '#F3E2A6', decoracion: 'cenefa' },
  selva: { nombre: say('Jungle'), desc: say('Forest green, lime and fat italic headlines'),
    'fuente-titulos': 'Shrikhand', 'fuente-texto': 'Sora',
    fondo: '#1E2A1C', tinta: '#EEF6D0', acento: '#D4F27A', acento2: '#9CC07A', suave: '#2B3A28', decoracion: 'botanica' },
  // ---- inspired by the Pinterest board (22 Dec 2026) ----
  rotativa: { nombre: say('Press'), desc: say("Condensed capitals, cream paper, navy and olive, printer's marks"),
    'fuente-titulos': 'Anton', 'fuente-texto': 'Work Sans',
    fondo: '#EFEADD', tinta: '#191917', acento: '#263766', acento2: '#6E6B24', suave: '#DCD8BC', decoracion: 'imprenta' },
  candela: { nombre: say('Candle'), desc: say('Warm blurred glow, grain, thin serif and sparkles'),
    'fuente-titulos': 'Italiana', 'fuente-texto': 'Josefin Sans',
    fondo: '#F7EFE2', tinta: '#2D211A', acento: '#AE4518', acento2: '#C9802A', suave: '#F0DFC9', decoracion: 'halo' },
  velada: { nombre: say('Evening'), desc: say('Romantic night: plum, wine and aqua green, moons and stars'),
    'fuente-titulos': 'Marcellus', 'fuente-texto': 'Spectral',
    fondo: '#2A1E27', tinta: '#F1E4DE', acento: '#DC8F95', acento2: '#86AFA9', suave: '#3A2A35', decoracion: 'celeste' },
  // ---- inspired by the Pinterest board (28 Dec 2026) ----
  cartel: { nombre: say('Billboard'), desc: say('Huge fat capitals in burgundy and black on cream, full-colour blocks'),
    'fuente-titulos': 'Passion One', 'fuente-texto': 'Libre Caslon Text',
    fondo: '#F3E6D3', tinta: '#140C0A', acento: '#6B0508', acento2: '#A8322A', suave: '#E3CDB0', decoracion: 'bloques' },
  estudio: { nombre: say('Studio'), desc: say('Architecture portfolio: white, brick-red panels and thin frames'),
    'fuente-titulos': 'Urbanist', 'fuente-texto': 'Urbanist',
    fondo: '#FFFFFF', tinta: '#161616', acento: '#B53A2C', acento2: '#5C6670', suave: '#E9E7E4', decoracion: 'paneles' },
  pasarela: { nombre: say('Runway'), desc: say('Wide black headlines on light grey, pen scribbles and electric blue'),
    'fuente-titulos': 'Syne', 'fuente-texto': 'Urbanist',
    fondo: '#F2F1EF', tinta: '#161616', acento: '#2438E0', acento2: '#77706A', suave: '#D3CDC6', decoracion: 'garabato' },
  citrico: { nombre: say('Citrus'), desc: say('Blocks of flat, loud colour, brush lettering and typewriter text'),
    'fuente-titulos': 'Knewave', 'fuente-texto': 'Space Mono',
    fondo: '#FF7A1A', tinta: '#17100A', acento: '#4B1480', acento2: '#0B5A45', suave: '#FFD23F', decoracion: 'garabato' },
  pitaya: { nombre: say('Dragon fruit'), desc: say('Black with glowing red and pink shapes, heavy clean sans serif'),
    'fuente-titulos': 'Red Hat Display', 'fuente-texto': 'Red Hat Display',
    fondo: '#0E090B', tinta: '#FFF3F1', acento: '#FF4353', acento2: '#FFA3BE', suave: '#351019', decoracion: 'lava' },
};
const COLOR_KEYS = ['fondo', 'tinta', 'acento', 'acento2', 'suave'];
const DECORACIONES = { ninguna: say('None'), formas: say('Organic shapes'), puntos: say('Dots and rings'), lineas: say('Arcs and lines'),
  geometrico: say('Geometric'), papel: say('Paper grain'), cuaderno: say('Notebook sheet'), riso: say('Risograph (halftones)'),
  collage: say('Collage (tape and cut-outs)'), marco: say('Classic frame'), botanica: say('Branches and flowers'), destellos: say('Y2K sparkles'), aurora: say('Blurred gradient'),
  prensado: say('Pressed flowers'), cenefa: say('Border and checks'), imprenta: say("Printer's marks"), halo: say('Grainy glow'),
  celeste: say('Moons and stars'), bloques: say('Blocks of ink'), paneles: say('Panels and frames'), garabato: say('Pen scribbles'), lava: say('Glowing shapes') };

const DEFAULTS = { estilo: 'editorial', ...pickStyle('editorial'), numeros: 'si', semilla: '1', transicion: 'suave', margen: 'amplios' };
// Fixed margin (px on the 1280×720 canvas): horizontal; the vertical one is ~0.72 of it
const MARGENES = { estrechos: { nombre: say('Narrow'), x: 64 }, normales: { nombre: say('Normal'), x: 88 }, amplios: { nombre: say('Wide'), x: 112 }, 'muy-amplios': { nombre: say('Very wide'), x: 144 } };
const margins = (m) => { const x = (MARGENES[m.margen] || MARGENES.amplios).x; return { mx: x, my: Math.round(x * 0.72) }; };
function pickStyle(id) {
  const e = ESTILOS[id] || ESTILOS.editorial;
  const out = {};
  for (const k of ['fuente-titulos', 'fuente-texto', ...COLOR_KEYS, 'decoracion']) out[k] = e[k];
  return out;
}
function fullMeta(meta) {
  const st = ESTILOS[meta.estilo] ? meta.estilo : DEFAULTS.estilo;
  const m = { ...DEFAULTS, ...pickStyle(st), ...meta, estilo: st };
  for (const k of COLOR_KEYS) if (!validHex(m[k])) m[k] = ESTILOS[st][k];
  return m;
}

/* ---------------------------------------------------------
   Colour tools (sRGB, OKLab/OKLCH, WCAG contrast)
   --------------------------------------------------------- */
const validHex = (h) => /^#[0-9a-f]{6}$/i.test(h || '');
const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgb2hex = (rgb) => '#' + rgb.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('').toUpperCase();
function luminance(hex) {
  const ch = hexRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function mix(a, b, k) { const A = hexRgb(a), B = hexRgb(b); return rgb2hex(A.map((v, i) => v * k + B[i] * (1 - k))); }
const wrapH = (h) => ((h % 360) + 360) % 360;
const hueDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

function oklchToRgb(L, C, H) {
  const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}
// OKLCH → hex; if it is out of the sRGB gamut, chroma goes down until it fits
function oklch(L, C, H) {
  L = Math.min(1, Math.max(0, L)); C = Math.max(0, C);
  let rgb = oklchToRgb(L, C, H);
  while (rgb.some((v) => v < -0.0005 || v > 1.0005) && C > 0) { C = Math.max(0, C - 0.005); rgb = oklchToRgb(L, C, H); }
  return rgb2hex(rgb.map((v) => { v = Math.min(1, Math.max(0, v)); return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055); }));
}
const srgbLin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function rgbToOklab(r, g, b) {
  [r, g, b] = [srgbLin(r), srgbLin(g), srgbLin(b)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
const labToLch = ([L, a, b]) => ({ L, C: Math.hypot(a, b), H: wrapH(Math.atan2(b, a) * 180 / Math.PI) });
const hexToLch = (hex) => labToLch(rgbToOklab(...hexRgb(hex)));
const onColor = (bg, ink) => (contrast(bg, ink) >= 4.5 ? ink : contrast(bg, '#FFFFFF') >= contrast(bg, '#141414') ? '#FFFFFF' : '#141414');

/* ---------- Generator of 5-colour palettes with guaranteed contrast ---------- */
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const PAL_MODOS = {
  claro: { nombre: say('Light') }, oscuro: { nombre: say('Dark') }, pastel: { nombre: 'Pastel' }, tierra: { nombre: say('Earth') },
  vibrante: { nombre: say('Vibrant') }, mono: { nombre: say('Monochrome') }, sorpresa: { nombre: say('Surprise') },
};
function paletteOk(p) {
  return contrast(p.tinta, p.fondo) >= 7 && contrast(p.tinta, p.suave) >= 5.5 &&
    contrast(p.acento, p.fondo) >= 3 && contrast(p.acento2, p.fondo) >= 2.2 &&
    hexToLch(p.acento).C > 0.05 && Math.sqrt(dist3(hexToLabArr(p.acento), hexToLabArr(p.acento2))) > 0.08;
}
const hexToLabArr = (h) => rgbToOklab(...hexRgb(h));
const dist3 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
function genPalette(modo = 'sorpresa') {
  if (modo === 'sorpresa' || !PAL_MODOS[modo]) modo = pick(['claro', 'claro', 'oscuro', 'pastel', 'tierra', 'vibrante', 'mono']);
  for (let i = 0; i < 400; i++) {
    let h = rnd(0, 360);
    const harm = pick([30, 150, 180, 120, -40, 200]);
    let fondo, tinta, acento, acento2;
    if (modo === 'tierra') h = pick([rnd(25, 75), rnd(120, 160), rnd(15, 40)]);
    const h2 = modo === 'mono' ? h + rnd(-12, 12) : modo === 'tierra' ? pick([rnd(30, 70), rnd(110, 160), rnd(15, 40)]) : h + harm;
    if (modo === 'oscuro') {
      fondo = oklch(rnd(0.19, 0.27), rnd(0.035, 0.085), h + rnd(-30, 30));
      tinta = oklch(rnd(0.92, 0.97), rnd(0.005, 0.03), h);
      acento = oklch(rnd(0.72, 0.86), rnd(0.12, 0.2), h + pick([0, 180, 60]));
      acento2 = oklch(rnd(0.65, 0.82), rnd(0.1, 0.18), h2 + 90);
    } else {
      const pastel = modo === 'pastel';
      if (modo === 'vibrante') {   // the background is a vivid colour
        const c = Gamas.versions([oklch(rnd(0.5, 0.82), rnd(0.13, 0.22), wrapH(h)), oklch(rnd(0.75, 0.9), rnd(0.09, 0.17), wrapH(h2)), oklch(rnd(0.3, 0.5), 0.1, wrapH(h + 200)), oklch(0.96, 0.02, h), oklch(0.18, 0.03, h)])[0];
        return { ...Object.fromEntries(COLOR_KEYS.map((k) => [k, c[k].toUpperCase()])), modo };
      }
      fondo = oklch(rnd(pastel ? 0.9 : 0.935, pastel ? 0.94 : 0.97), rnd(0.025, pastel ? 0.07 : 0.05), h + rnd(-20, 20));
      tinta = oklch(rnd(0.16, 0.27), rnd(0.01, modo === 'mono' ? 0.05 : 0.04), h + rnd(-20, 20));
      const cA = modo === 'tierra' ? rnd(0.07, 0.13) : pastel ? rnd(0.09, 0.14) : rnd(0.12, 0.19);
      acento = oklch(rnd(0.45, pastel ? 0.62 : 0.6), cA, h);
      acento2 = oklch(rnd(0.45, 0.68), cA * rnd(0.6, 1), h2);
    }
    const suave = mix(acento2, fondo, modo === 'oscuro' ? 0.2 : 0.22);
    const p = { fondo, tinta, acento, acento2, suave, modo };
    if (paletteOk(p)) return p;
  }
  return { ...pickStyle('editorial'), modo };
}

/* ---------------------------------------------------------
   Inline text (bold, italics, ==highlight==, `code`, $math$, arrows)
   --------------------------------------------------------- */
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function tex(src, display) {
  if (!window.katex) return esc(src);
  try { return katex.renderToString(src, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'html' }); }
  catch (e) { return `<span class="tex-err">${esc(src)}</span>`; }
}
function inline(s) {
  const codes = [], maths = [];
  s = s.replace(/`([^`]+)`/g, (m) => m.replace(/\$/g, '\u0002'))
    .replace(/\$\$(.+?)\$\$/g, (_, t) => { maths.push(tex(t, true)); return `\u0001${maths.length - 1}\u0001`; })
    .replace(/(^|[^\\$])\$(?=\S)([^$]*?\S)\$(?!\d)/g, (_, pre, t) => { maths.push(tex(t, false)); return `${pre}\u0001${maths.length - 1}\u0001`; })
    .replace(/\\\$/g, '$').replace(/\u0002/g, '$');
  s = esc(s).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/==(.+?)==/g, '<mark>$1</mark>')
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^\w])_(?!\s)(.+?)_(?![\w])/g, '$1<em>$2</em>')
    .replace(/\^([^\s^][^^]*?)\^/g, '<sup>$1</sup>')
    .replace(/~([^\s~][^~]*?)~/g, '<sub>$1</sub>')
    .replace(/&lt;-&gt;/g, '↔').replace(/-&gt;/g, '→').replace(/&lt;-/g, '←').replace(/=&gt;/g, '⇒');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${codes[n]}</code>`).replace(/\u0001(\d+)\u0001/g, (_, n) => maths[n]);
}
const plain = (s) => s.replace(/[*_=`$~^]/g, '');

/* ---------------------------------------------------------
   Reading: front matter + slides separated by «---»
   --------------------------------------------------------- */
function splitFront(text) {
  const m = text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(\n|$)/);
  if (!m) return { meta: {}, body: text, bodyStart: 0, raw: null };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^\s*([\w\-ñáéíóú]+)\s*:\s*(.*?)\s*$/i);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].replace(/^["']|["']$/g, '');
  }
  return { meta, body: text.slice(m[0].length), bodyStart: m[0].split('\n').length - (m[2] ? 1 : 0), raw: m[0] };
}

const LAYOUTS = {
  portada: { nombre: say('Front page'), v: 3 }, seccion: { nombre: say('Section'), v: 3 }, lista: { nombre: say('List'), v: 3 },
  texto: { nombre: say('Text'), v: 2 }, cita: { nombre: say('Quote'), v: 3 }, datos: { nombre: say('Figures'), v: 2 },
  tarjetas: { nombre: say('Cards'), v: 3 }, linea: { nombre: say('Timeline'), v: 2 }, proceso: { nombre: say('Process'), v: 2 },
  imagen: { nombre: say('Big image'), v: 2 }, 'imagen-texto': { nombre: say('Image + text'), v: 3 },
  galeria: { nombre: say('Gallery (several images)'), v: 4 },
  columnas: { nombre: say('Columns'), v: 2 }, tabla: { nombre: say('Table'), v: 1 }, ecuacion: { nombre: say('Equation'), v: 2 },
  cierre: { nombre: say('Closing'), v: 3 },
};
const LIST_RE = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
const IMG_RE = /^\s*!\[([^\]]*)\]\(([^)]+)\)\s*(?:\{([^{}]*)\})?\s*$/;
// ![caption](foto.jpg){rellenar 50% 20%} · {tamaño 45%} · {entera}
function parseImgOpts(str) {
  const o = { fit: 'entera', pos: null, size: null };
  const toks = String(str || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
  const pcts = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (['rellenar', 'recortar', 'llenar', 'cubrir'].includes(t)) o.fit = 'rellenar';
    else if (['entera', 'encajar', 'completa'].includes(t)) o.fit = 'entera';
    else if (['tamano', 'tam', 'ancho'].includes(t) && /^\d+%?$/.test(toks[i + 1] || '')) o.size = Math.min(100, Math.max(10, parseInt(toks[++i], 10)));
    else if (/^-?\d+(\.\d+)?%$/.test(t)) pcts.push(Math.min(100, Math.max(0, parseFloat(t))));
  }
  if (pcts.length >= 2) o.pos = [pcts[0], pcts[1]];
  else if (pcts.length === 1) o.pos = [50, pcts[0]];
  return o;
}
function imgOptsText(o) {
  return [o.fit === 'rellenar' ? 'rellenar' : null, o.fit === 'rellenar' && o.pos ? `${Math.round(o.pos[0])}% ${Math.round(o.pos[1])}%` : null,
    o.size ? `tamaño ${o.size}%` : null].filter(Boolean).join(' ');
}
// Box of the exact size of the image that fits in maxW × maxH (no cropping, no bands)
function fitBox(ar, maxW, maxH) { const w = Math.min(maxW, maxH * ar); return { w: Math.round(w), h: Math.round(w / ar) }; }
// <img> with its fit: whole (contain) or fill (cover + framing point)
function imgTag(b, ctx, extra = '') {
  const o = b.opts || {}, fill = o.fit === 'rellenar';
  const pos = o.pos ? `${o.pos[0]}% ${o.pos[1]}%` : '50% 50%';
  return `<img src="${esc(ctx.img(b.src))}" alt=""${b.k != null ? ` data-k="${b.k}"` : ''} data-fit="${fill ? 'rellenar' : 'entera'}" style="object-fit:${fill ? 'cover' : 'contain'};object-position:${pos};${extra}">`;
}
// Lines taken by a text of px font size in a width w (a loose estimate, to keep room for captions)
const nLines = (txt, w, px) => Math.max(1, Math.ceil(plain(String(txt || '')).length * px * 0.56 / Math.max(40, w)));
const aspectOf = (b, ctx) => (b && ctx.aspect && ctx.aspect(b.src)) || 1.5;
const DIR_RE = /\s*\{([^{}]*)\}\s*$/;

function parse(text) {
  const fm = splitFront(text);
  const lines = fm.body.split('\n');
  const chunks = [];
  let cur = { start: fm.bodyStart, lines: [] }, inMath = false, inCode = false;
  lines.forEach((l, i) => {
    if (/^\s*\$\$\s*$/.test(l)) inMath = !inMath;
    if (/^\s*```/.test(l)) inCode = !inCode;
    if (!inMath && !inCode && /^\s*---+\s*$/.test(l)) { chunks.push(cur); cur = { start: fm.bodyStart + i + 1, lines: [] }; return; }
    cur.lines.push(l);
  });
  chunks.push(cur);
  const slides = chunks.filter((c) => c.lines.some((l) => l.trim())).map((c, i) => parseSlide(c, i));
  return { meta: fullMeta(fm.meta), rawMeta: fm.meta, slides };
}

function parseSlide(chunk, index) {
  const s = { start: chunk.start, end: chunk.start + chunk.lines.length, blocks: [], notes: [], dir: {}, index };
  let notes = false, para = null, quote = null, table = null, math = null, code = null, col = 0;
  const push = (b) => { b.col = col; s.blocks.push(b); };
  const flush = () => {
    if (para) { push({ t: 'p', text: para.join(' '), lines: para }); para = null; }
    if (quote) { push({ t: 'quote', text: quote.join(' ') }); quote = null; }
    if (table) { push({ t: 'table', rows: table }); table = null; }
  };
  for (const raw of chunk.lines) {
    const l = raw.replace(/\s+$/, '');
    if (notes) { s.notes.push(l); continue; }
    if (math) { if (/^\s*\$\$\s*$/.test(l)) { push({ t: 'math', tex: math.join('\n') }); math = null; } else math.push(l); continue; }
    if (code) { if (/^\s*```/.test(l)) { push({ t: 'code', text: code.join('\n') }); code = null; } else code.push(raw); continue; }
    if (/^\s*\?\?\?\s*$/.test(l) || /^\s*notas?:\s*$/i.test(l)) { flush(); notes = true; continue; }
    if (/^\s*\$\$\s*$/.test(l)) { flush(); math = []; continue; }
    if (/^\s*```/.test(l)) { flush(); code = []; continue; }
    if (!l.trim()) { flush(); continue; }
    if (/^\s*\|\|\|\s*$/.test(l)) { flush(); col++; continue; }
    let m;
    if ((m = l.match(/^(#{1,3})\s+(.*)$/))) {
      flush();
      let txt = m[2];
      const d = txt.match(DIR_RE);
      if (d) { txt = txt.replace(DIR_RE, ''); parseDir(d[1], s.dir); }
      push({ t: 'h' + m[1].length, text: txt });
      continue;
    }
    if ((m = l.match(/^\s*\{([^{}]*)\}\s*$/))) { flush(); parseDir(m[1], s.dir); continue; }
    if ((m = l.match(IMG_RE))) { flush(); push({ t: 'img', alt: m[1], src: m[2].trim(), opts: parseImgOpts(m[3]) }); continue; }
    if ((m = l.match(/^\s*!!\s*(.+)$/))) {
      flush();
      const [val, ...rest] = m[1].split('|');
      push({ t: 'stat', value: val.trim(), label: rest.join('|').trim() });
      continue;
    }
    if ((m = l.match(/^\s*=>\s*(.+)$/))) { flush(); push({ t: 'flow', steps: m[1].split(/\s*->\s*/).filter(Boolean) }); continue; }
    if ((m = l.match(/^\s*>\s?(.*)$/))) { if (para || table) flush(); (quote ||= []).push(m[1]); continue; }
    if (quote && (m = l.match(/^\s*(?:—|--|–)\s*(.+)$/))) { push({ t: 'quote', text: quote.join(' '), by: m[1] }); quote = null; continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) {
      if (para || quote) flush();
      const cells = l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      (table ||= []).push(cells);
      continue;
    }
    if ((m = l.match(LIST_RE))) {
      if (para || quote || table) flush();
      const level = Math.floor(m[1].replace(/\t/g, '  ').length / 2);
      const last = s.blocks[s.blocks.length - 1];
      const item = { level, text: m[3], ordered: /\d/.test(m[2]) };
      if (last && last.t === 'list' && last.col === col) last.items.push(item); else push({ t: 'list', items: [item] });
      continue;
    }
    if (table || quote) flush();
    (para ||= []).push(l.trim());
  }
  flush();
  if (math) push({ t: 'math', tex: math.join('\n') });
  s.blocks.filter((b) => b.t === 'img').forEach((b, k) => { b.k = k; });   // number of the image inside the slide
  s.layout = s.dir.layout || detectLayout(s);
  s.variant = s.dir.v || 0;      // 0 = automatic
  return s;
}
function parseDir(str, dir) {
  for (const w of str.trim().toLowerCase().split(/[\s,]+/).filter(Boolean)) {
    const n = w.normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (LAYOUTS[n]) dir.layout = n;
    else if (/^v?\d$/.test(n)) dir.v = parseInt(n.replace('v', ''), 10);
    else if (n === 'invertida' || n === 'oscura') dir.tono = 'invertida';
    else if (n === 'color') dir.tono = 'color';
    else if (n === 'suave') dir.tono = 'suave';
    else if (n === 'sin-decoracion' || n === 'limpia') dir.limpia = true;
  }
}

const TL_RE = /^\s*(?:\*\*)?([0-9]{1,4}(?:[.\-/][0-9]{1,4})*|s\.\s?[IVXLC]+|[IVXLC]+|[A-ZÁÉÍÓÚ][a-záéíóú]{2,9}\.?\s?\d{2,4})(?:\*\*)?\s*[:—–-]\s*(.+)$/;
const CARD_RE = /^\s*\*\*(.+?)\*\*\s*[:—–.\-]?\s*(.*)$/;
function detectLayout(s) {
  const b = s.blocks, has = (t) => b.filter((x) => x.t === t);
  const h1 = has('h1'), h2 = has('h2'), ps = has('p'), lists = has('list'), imgs = has('img'), stats = has('stat');
  const quotes = has('quote'), flows = has('flow'), tables = has('table'), maths = has('math');
  const cols = new Set(b.map((x) => x.col)).size;
  const top = lists.flatMap((l) => l.items.filter((it) => it.level === 0));
  if (h1.length && s.index === 0) return 'portada';
  if (h1.length && /^(¡?gracias|¿?preguntas|fin\b|thank)/i.test(plain(h1[0].text))) return 'cierre';
  if (h1.length && !lists.length && !imgs.length && !tables.length && !stats.length && ps.length <= 1) return 'seccion';
  if (cols > 1) return 'columnas';
  if (stats.length) return 'datos';
  if (quotes.length && !lists.length && ps.length <= 1 && !imgs.length) return 'cita';
  if (flows.length) return 'proceso';
  if (tables.length) return 'tabla';
  if (imgs.length >= 2) return 'galeria';
  if (imgs.length) return (ps.length || lists.length) ? 'imagen-texto' : 'imagen';
  if (top.length >= 2 && top.every((it) => TL_RE.test(it.text))) return 'linea';
  if (top.length >= 2 && top.length <= 6 && top.every((it) => CARD_RE.test(it.text))) return 'tarjetas';
  if (maths.length && !lists.length) return 'ecuacion';
  if (lists.length) return 'lista';
  return h1.length ? 'seccion' : 'texto';
}

/* ---------------------------------------------------------
   Seeded random (the decoration does not change while typing, only when pressing 🎲)
   --------------------------------------------------------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hashStr = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

/* ---------------------------------------------------------
   Generative decoration (SVG 1280×720)
   --------------------------------------------------------- */
const W = 1280, H = 720;
function blobPath(cx, cy, r, R, n = 7) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, rr = r * (0.72 + R() * 0.5);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1.map((v) => v.toFixed(1))} ${c2.map((v) => v.toFixed(1))} ${p2.map((v) => v.toFixed(1))}`;
  }
  return d + 'Z';
}
const CORNERS = [[0, 0], [W, 0], [W, H], [0, H]];   // 0 top left · 1 top right · 2 bottom right · 3 bottom left
// Corners each layout leaves free (the text or the footer take the others)
function freeCorners(s, big) {
  const L = s.layout, v = s.v;
  if (L === 'portada' || L === 'cierre') return v === 2 ? [0, 3] : v === 3 ? [1, 2] : [1, 3, 2, 0];
  if (L === 'seccion') return v === 2 ? [1, 0] : v === 3 ? [1, 3, 2, 0] : [1, 2];
  if (L === 'cita') return v === 2 ? [1, 3, 2, 0] : [1, 2];
  if (s.conPie) return [1, 2];
  return big ? [1, 3, 2, 0] : [1, 2, 3];
}
function decoration(kind, s, meta, seed, intensity) {
  if (kind === 'ninguna' || s.dir.limpia) return '';
  const R = rng(seed);
  const big = intensity === 'alta', small = intensity === 'baja';
  const sc = big ? 1.25 : small ? 0.7 : 1;
  let out = '';
  // corners: the footer (number and text) goes bottom left, so with a footer only the right side is decorated
  const order = freeCorners(s, big);
  const c1 = order[Math.floor(R() * order.length)];
  const rest = order.filter((c) => c !== c1);
  const c2 = rest.length ? rest[Math.floor(R() * rest.length)] : (c1 + 2) % 4;
  const at = (c) => CORNERS[c];
  if (kind === 'formas') {
    const [x, y] = at(c1);
    out += `<path d="${blobPath(x, y, 230 * sc, R, 8)}" fill="var(--suave)"/>`;
    out += `<path d="${blobPath(x + (x ? -1 : 1) * 120 * sc, y + (y ? -1 : 1) * 90 * sc, 70 * sc, R, 6)}" fill="var(--acento)" opacity=".85"/>`;
    if (!small) { const [x2, y2] = at(c2); out += `<path d="${blobPath(x2, y2, 150 * sc, R, 7)}" fill="var(--acento2)" opacity=".22"/>`; }
    if (big) out += `<circle cx="${(0.2 + R() * 0.6) * W}" cy="${(R() < 0.5 ? 0.12 : 0.88) * H}" r="${10 + R() * 8}" fill="var(--acento2)"/>`;
  } else if (kind === 'puntos') {
    const [x, y] = at(c1), cols = big ? 9 : 6, rows = big ? 6 : 4, g = 26;
    const ox = x ? W - 60 - cols * g : 60, oy = y ? H - 50 - rows * g : 50;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (R() < 0.12) continue;
      out += `<circle cx="${ox + i * g}" cy="${oy + j * g}" r="${(i + j) % 5 === 0 ? 4.5 : 2.6}" fill="var(--acento)" opacity="${(0.35 + R() * 0.5).toFixed(2)}"/>`;
    }
    const [x2, y2] = at(c2);
    out += `<circle cx="${x2 + (x2 ? -1 : 1) * 40}" cy="${y2 + (y2 ? -1 : 1) * 40}" r="${170 * sc}" fill="none" stroke="var(--acento2)" stroke-width="${big ? 3 : 2}" opacity=".55"/>`;
    out += `<circle cx="${x2 + (x2 ? -1 : 1) * 40}" cy="${y2 + (y2 ? -1 : 1) * 40}" r="${120 * sc}" fill="none" stroke="var(--acento2)" stroke-width="1.5" stroke-dasharray="3 9" opacity=".6"/>`;
  } else if (kind === 'lineas') {
    const [x, y] = at(c1), n = big ? 7 : 4;
    for (let i = 0; i < n; i++) out += `<circle cx="${x}" cy="${y}" r="${(110 + i * 34) * sc}" fill="none" stroke="var(--acento)" stroke-width="${i === 0 ? 2.4 : 1.2}" opacity="${(0.75 - i * 0.08).toFixed(2)}"/>`;
    if (!small) {
      const yy = (c1 === 2 ? 0.1 : 0.91) * H, x0 = (0.42 + R() * 0.16) * W;
      let d = `M${x0},${yy}`;
      for (let i = 1; i <= 8; i++) d += ` q 14,${i % 2 ? -14 : 14} 28,0`;
      out += `<path d="${d}" fill="none" stroke="var(--acento2)" stroke-width="3" stroke-linecap="round" opacity=".8"/>`;
    }
  } else if (kind === 'geometrico') {
    const [x, y] = at(c1), r = 200 * sc;
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--acento)"/>`;
    const [x2, y2] = at(c2);
    const sx = x2 ? W - 150 * sc : 0, sy = y2 ? H - 90 * sc : 0;
    if (!small) for (let i = 0; i < 5; i++) out += `<rect x="${sx}" y="${sy + i * 18 * sc}" width="${150 * sc}" height="${8 * sc}" fill="var(--tinta)" opacity=".85"/>`;
    if (big) out += `<path d="M${x2 + (x2 ? -260 : 260)},${y2} a 90 90 0 0 ${x2 ? 1 : 0} ${x2 ? -180 : 180},0 Z" fill="var(--acento2)" transform="rotate(${y2 ? 180 : 0} ${x2 + (x2 ? -350 : 350)} ${y2})"/>`;
  } else if (kind === 'papel') {
    out += `<rect width="${W}" height="${H}" filter="url(#grano-${seed})" opacity=".55"/>`;
    const [x, y] = at(c1);
    out += `<path d="${blobPath(x, y, 260 * sc, R, 9)}" fill="var(--tinta)" opacity=".045"/>`;
    if (!small) out += `<path d="M ${W * (0.1 + R() * 0.2)} ${y ? H - 46 : 46} c 60 -10 140 8 230 -2" stroke="var(--acento)" stroke-width="4" fill="none" stroke-linecap="round" opacity=".75"/>`;
  } else if (kind === 'cuaderno') {
    for (let yy = 92; yy < H; yy += 40) out += `<line x1="0" x2="${W}" y1="${yy}" y2="${yy}" stroke="var(--acento2)" stroke-width="1" opacity=".16"/>`;
    out += `<line x1="96" x2="96" y1="0" y2="${H}" stroke="var(--acento)" stroke-width="1.6" opacity=".35"/>`;
    if (!small) {
      const tx = W * (0.55 + R() * 0.3), rot = -8 + R() * 16;
      out += `<rect x="${tx}" y="-14" width="170" height="44" fill="var(--acento)" opacity=".38" transform="rotate(${rot.toFixed(1)} ${tx + 85} 8)"/>`;
      if (big) out += `<rect x="${W * 0.06}" y="${H - 36}" width="150" height="40" fill="var(--acento2)" opacity=".3" transform="rotate(${(-rot).toFixed(1)} ${W * 0.06 + 75} ${H - 16})"/>`;
    }
  }
  else if (kind === 'riso') {
    // two overlapping circles of ink (multiply) + fading halftone + grain
    const [x, y] = at(c1), rr = 190 * sc;
    out += `<g style="mix-blend-mode:multiply"><circle cx="${x + (x ? -1 : 1) * 60}" cy="${y + (y ? -1 : 1) * 40}" r="${rr}" fill="var(--acento)" opacity=".85"/>`;
    out += `<circle cx="${x + (x ? -1 : 1) * 170 * sc}" cy="${y + (y ? -1 : 1) * 120 * sc}" r="${rr * 0.62}" fill="var(--acento2)" opacity=".85"/></g>`;
    if (!small) {
      const [x2, y2] = at(c2), n = big ? 11 : 8, g = 22;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const d = Math.hypot(i, j) / (n * 1.1), rad = 7 * (1 - d);
        if (rad < 0.8) continue;
        out += `<circle cx="${x2 + (x2 ? -1 : 1) * (30 + i * g)}" cy="${y2 + (y2 ? -1 : 1) * (30 + j * g)}" r="${rad.toFixed(1)}" fill="var(--acento2)" opacity=".7"/>`;
      }
    }
    out += `<rect width="${W}" height="${H}" filter="url(#grano-${seed})" opacity=".5"/>`;
  } else if (kind === 'collage') {
    // piece of torn paper + strips of tape + scribbles
    const [x, y] = at(c1);
    const pts = [];
    const pw = 300 * sc, ph = 220 * sc, ox = x ? W - pw + 40 : -40, oy = y ? H - ph + 30 : -30;
    for (let i = 0; i <= 12; i++) pts.push([ox + (pw * i) / 12, oy + (y ? 0 : ph) + (R() - 0.5) * 16]);
    const paper = `M${ox},${y ? oy + ph + 40 : oy - 40} ` + pts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ` L${ox + pw},${y ? oy + ph + 40 : oy - 40} Z`;
    out += `<path d="${paper}" fill="var(--suave)" transform="rotate(${(R() * 6 - 3).toFixed(1)} ${ox + pw / 2} ${oy + ph / 2})" style="filter:drop-shadow(0 3px 4px rgba(0,0,0,.12))"/>`;
    const tape = (tx, ty, rot, col) => `<rect x="${tx}" y="${ty}" width="150" height="38" fill="${col}" opacity=".55" transform="rotate(${rot.toFixed(1)} ${tx + 75} ${ty + 19})"/>`;
    out += tape(W * (0.5 + R() * 0.3), -10, -6 + R() * 12, 'var(--acento2)');
    if (!small) {
      const [x2, y2] = at(c2);
      out += tape(x2 ? W - 190 : 30, y2 ? H - 40 : 6, -10 + R() * 20, 'var(--acento)');
      const sx = x2 ? W - 230 : 200, sy = y2 ? H - 120 : 110;
      out += `<path d="M${sx},${sy} l6,16 l17,1 l-13,10 l5,17 l-15,-10 l-15,10 l5,-17 l-13,-10 l17,-1 Z" fill="none" stroke="var(--acento)" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
  } else if (kind === 'marco') {
    // double gold rule inside the margin, with ornaments in the corners
    const a = 30, b = 40, op = big ? 0.95 : 0.75;
    out += `<rect x="${a}" y="${a}" width="${W - 2 * a}" height="${H - 2 * a}" fill="none" stroke="var(--acento)" stroke-width="1.6" opacity="${op}"/>`;
    out += `<rect x="${b}" y="${b}" width="${W - 2 * b}" height="${H - 2 * b}" fill="none" stroke="var(--acento)" stroke-width=".8" opacity="${op * 0.8}"/>`;
    for (const [cx, cy] of [[b, b], [W - b, b], [W - b, H - b], [b, H - b]]) out += `<path d="M${cx - 9},${cy} L${cx},${cy - 9} L${cx + 9},${cy} L${cx},${cy + 9} Z" fill="var(--acento)" opacity="${op}"/>`;
    if (big) out += `<path d="M${W / 2 - 60},${b} q30,-14 60,0 q30,14 60,0" fill="none" stroke="var(--acento)" stroke-width="1.4"/><path d="M${W / 2 - 60},${H - b} q30,14 60,0 q30,-14 60,0" fill="none" stroke="var(--acento)" stroke-width="1.4"/>`;
  } else if (kind === 'botanica') {
    // branches growing from the corners: curved stem, leaves along it and some flower
    const branch = (x0, y0, ang, len) => {
      let g = '', x = x0, y = y0, a = ang;
      const steps = 9, seg = len / steps;
      let d = `M${x.toFixed(1)},${y.toFixed(1)}`;
      for (let i = 1; i <= steps; i++) {
        a += (R() - 0.5) * 0.35;
        const nx = x + Math.cos(a) * seg, ny = y + Math.sin(a) * seg;
        d += ` Q${((x + nx) / 2 + Math.sin(a) * 6).toFixed(1)},${((y + ny) / 2 - Math.cos(a) * 6).toFixed(1)} ${nx.toFixed(1)},${ny.toFixed(1)}`;
        if (i > 1) for (const sgn of [-1, 1]) {
          if (R() < 0.25) continue;
          const la = a + sgn * (0.8 + R() * 0.4), lx = nx + Math.cos(la) * 16, ly = ny + Math.sin(la) * 16;
          g += `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="${(15 * sc).toFixed(1)}" ry="${(6 * sc).toFixed(1)}" fill="var(--acento2)" opacity="${(0.55 + R() * 0.35).toFixed(2)}" transform="rotate(${(la * 180 / Math.PI).toFixed(0)} ${lx.toFixed(1)} ${ly.toFixed(1)})"/>`;
        }
        x = nx; y = ny;
      }
      const flower = (fx, fy, fr) => [0, 1, 2, 3, 4].map((k) => `<circle cx="${(fx + Math.cos(k * 1.2566) * fr).toFixed(1)}" cy="${(fy + Math.sin(k * 1.2566) * fr).toFixed(1)}" r="${(fr * 0.75).toFixed(1)}" fill="var(--acento)" opacity=".8"/>`).join('') + `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="${(fr * 0.55).toFixed(1)}" fill="var(--suave)"/>`;
      return `<path d="${d}" fill="none" stroke="var(--acento2)" stroke-width="2.2" stroke-linecap="round"/>` + g + flower(x, y, 9 * sc);
    };
    const [x, y] = at(c1);
    const base = Math.atan2(H / 2 - y, W / 2 - x);
    out += branch(x, y, base - 0.5, 330 * sc) + branch(x, y, base + 0.45, 260 * sc);
    if (!small) { const [x2, y2] = at(c2); out += branch(x2, y2, Math.atan2(H / 2 - y2, W / 2 - x2) + 0.2, 230 * sc); }
  } else if (kind === 'destellos' || kind === 'aurora') {
    // very blurred patches of colour (mesh gradient) + four-pointed sparkles
    const [x, y] = at(c1), [x2, y2] = at(c2);
    out += `<g filter="url(#difu-${seed})" opacity="${kind === 'aurora' ? 0.75 : 0.6}"><circle cx="${x}" cy="${y}" r="${260 * sc}" fill="var(--acento)"/>
      <circle cx="${x2}" cy="${y2}" r="${230 * sc}" fill="var(--acento2)"/>${big ? `<circle cx="${W * (0.3 + R() * 0.4)}" cy="${y ? 0 : H}" r="${170 * sc}" fill="var(--acento2)"/>` : ''}</g>`;
    if (kind === 'destellos') {
      const star = (sx, sy, sz, col) => `<path d="M${sx},${sy - sz} C${sx + sz * 0.12},${sy - sz * 0.12} ${sx + sz * 0.12},${sy - sz * 0.12} ${sx + sz},${sy} C${sx + sz * 0.12},${sy + sz * 0.12} ${sx + sz * 0.12},${sy + sz * 0.12} ${sx},${sy + sz} C${sx - sz * 0.12},${sy + sz * 0.12} ${sx - sz * 0.12},${sy + sz * 0.12} ${sx - sz},${sy} C${sx - sz * 0.12},${sy - sz * 0.12} ${sx - sz * 0.12},${sy - sz * 0.12} ${sx},${sy - sz} Z" fill="${col}"/>`;
      const n = big ? 5 : small ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const sx = x ? W - 60 - R() * 260 : 60 + R() * 260, sy = y ? H - 50 - R() * 200 : 50 + R() * 200;
        out += star(sx.toFixed(0) * 1, sy.toFixed(0) * 1, 10 + R() * (big ? 26 : 16), i % 2 ? 'var(--acento2)' : 'var(--acento)');
      }
    }
  } else if (kind === 'prensado') {
    // pressed flower, like a cyanotype: drop-shaped petals with light veins showing in a corner + paper grain
    const f = (v) => v.toFixed(1);
    const flor = (fx, fy, r, n, op) => {
      let g = `<g opacity="${op}" transform="rotate(${f(R() * 360)} ${f(fx)} ${f(fy)})">`;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 360 + (R() - 0.5) * 12, len = r * (0.82 + R() * 0.25), w = r * (0.34 + R() * 0.1);
        g += `<g transform="rotate(${f(a)} ${f(fx)} ${f(fy)})"><path d="M${f(fx)},${f(fy)} C${f(fx + w)},${f(fy - len * 0.3)} ${f(fx + w)},${f(fy - len)} ${f(fx)},${f(fy - len)} C${f(fx - w)},${f(fy - len)} ${f(fx - w)},${f(fy - len * 0.3)} ${f(fx)},${f(fy)} Z" fill="var(--acento)"/>`;
        for (const t of [-0.55, 0, 0.55]) g += `<path d="M${f(fx)},${f(fy - r * 0.18)} Q${f(fx + t * w * 0.5)},${f(fy - len * 0.55)} ${f(fx + t * w * 0.75)},${f(fy - len * 0.88)}" stroke="var(--fondo)" stroke-width="1.3" fill="none" opacity=".5"/>`;
        g += '</g>';
      }
      g += `<circle cx="${f(fx)}" cy="${f(fy)}" r="${f(r * 0.24)}" fill="var(--suave)" opacity=".9"/>`;
      for (let k = 0; k < 16; k++) { const a = R() * 6.283, d = R() * r * 0.2; g += `<circle cx="${f(fx + Math.cos(a) * d)}" cy="${f(fy + Math.sin(a) * d)}" r="${f(1.4 + R() * 2.2)}" fill="var(--acento2)"/>`; }
      return g + '</g>';
    };
    // strong only in front page/section/closing; faint in content slides, so that the text is legible if it touches it
    const [x, y] = at(c1), r = 230 * sc;
    out += flor(x + (x ? 1 : -1) * 20, y + (y ? 1 : -1) * 20, r, 7 + Math.floor(R() * 3), big ? 0.85 : small ? 0.26 : 0.38);
    if (!small) { const [x2, y2] = at(c2); out += flor(x2 + (x2 ? -1 : 1) * 70, y2 + (y2 ? -1 : 1) * 60, 105 * sc, 6 + Math.floor(R() * 3), 0.32); }
    if (big) out += `<rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="var(--acento2)" stroke-width="1" opacity=".7"/>`;
    out += `<rect width="${W}" height="${H}" filter="url(#grano-${seed})" opacity=".35"/>`;
  } else if (kind === 'cenefa') {
    // tile border inside the margin (fruits, little leaves and flowers; checks in the corners) + chequered tablecloth in front pages
    const a = 14, bw = 26, o = a + bw, f = (v) => v.toFixed(1);
    if (big) out += `<defs><pattern id="cuadros-${seed}" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="18" height="36" fill="var(--acento2)" opacity=".07"/><rect width="36" height="18" fill="var(--acento2)" opacity=".07"/></pattern></defs><rect x="${o}" y="${o}" width="${W - 2 * o}" height="${H - 2 * o}" fill="url(#cuadros-${seed})"/>`;
    out += `<path d="M${a},${a} H${W - a} V${H - a} H${a} Z M${o},${o} V${H - o} H${W - o} V${o} Z" fill="var(--suave)" fill-rule="evenodd"/>`;
    out += `<rect x="${a}" y="${a}" width="${W - 2 * a}" height="${H - 2 * a}" fill="none" stroke="var(--acento2)" stroke-width="1.6"/><rect x="${o}" y="${o}" width="${W - 2 * o}" height="${H - 2 * o}" fill="none" stroke="var(--acento2)" stroke-width="1.6"/>`;
    const fruto = (cx, cy, rot) => `<g transform="rotate(${rot} ${f(cx)} ${f(cy)})"><path d="M${f(cx + 3)},${f(cy - 5)} q7,-7 12,-3 q-5,6 -12,3 Z" fill="var(--acento2)"/><ellipse cx="${f(cx)}" cy="${f(cy + 1)}" rx="8.5" ry="6" fill="var(--acento)" opacity=".8"/></g>`;
    const florecilla = (cx, cy) => [0, 1, 2, 3].map((k) => `<circle cx="${f(cx + Math.cos(k * 1.5708 + 0.785) * 4.6)}" cy="${f(cy + Math.sin(k * 1.5708 + 0.785) * 4.6)}" r="3.6" fill="var(--acento2)"/>`).join('') + `<circle cx="${f(cx)}" cy="${f(cy)}" r="2.4" fill="var(--acento)"/>`;
    const mid = a + bw / 2, step = small ? 80 : 40;
    const motivo = (cx, cy, i, rot) => (small || i % 2 ? florecilla(cx, cy) : fruto(cx, cy, rot + Math.round((R() - 0.5) * 30)));
    for (let i = 0, cx = o + step / 2; cx < W - o; cx += step, i++) out += motivo(cx, mid, i, 0) + motivo(W - cx, H - mid, i, 180);
    for (let i = 0, cy = o + step / 2; cy < H - o; cy += step, i++) out += motivo(mid, cy, i + 1, -90) + motivo(W - mid, H - cy, i + 1, 90);
    for (const [cx, cy] of [[a, a], [W - o, a], [W - o, H - o], [a, H - o]]) out += `<rect x="${cx}" y="${cy}" width="${bw}" height="${bw}" fill="var(--acento2)"/>` + `<circle cx="${cx + bw / 2}" cy="${cy + bw / 2}" r="6" fill="var(--suave)"/><circle cx="${cx + bw / 2}" cy="${cy + bw / 2}" r="2.5" fill="var(--acento)"/>`;
  } else if (kind === 'imprenta') {
    // printer's sheet: crop marks in the corners, bar code and colour strip on the right edge (all inside the margin)
    const k = 22, l = 16, op = small ? 0.35 : 0.6;
    for (const [cx, cy] of CORNERS) {
      const sx = cx ? -1 : 1, sy = cy ? -1 : 1, px = cx + sx * k, py = cy + sy * k;
      out += `<path d="M${px - sx * 10},${py} h${sx * (l + 10)} M${px},${py - sy * 10} v${sy * (l + 10)}" stroke="var(--tinta)" stroke-width="1" fill="none" opacity="${op}"/>`;
    }
    const tira = big ? 26 : 12;
    out += `<rect x="${W - tira}" y="0" width="${tira}" height="${H}" fill="var(--acento2)" opacity="${small ? 0.55 : 0.9}"/>`;
    if (!small) {
      // bar code on the free edge (top or bottom, never over the footer on the left)
      const top = c1 === 0 || c1 === 1, bx = W * (0.6 + R() * 0.12), by = top ? 16 : H - 16 - 22;
      let x = bx;
      for (let i = 0; i < 34; i++) { const w = R() < 0.3 ? 3 : R() < 0.5 ? 2 : 1; out += `<rect x="${x.toFixed(1)}" y="${by}" width="${w}" height="22" fill="var(--tinta)" opacity=".7"/>`; x += w + 1.6 + (R() < 0.25 ? 1.5 : 0); }
    }
    if (big) {
      // registration circle (target) and a band of ink on the opposite edge
      const [x2, y2] = at(c2), rx = x2 ? W - tira - 44 : 44, ry = y2 ? H - 40 : 40;
      out += `<circle cx="${rx}" cy="${ry}" r="11" fill="none" stroke="var(--tinta)" stroke-width="1" opacity=".7"/><path d="M${rx - 17},${ry} h34 M${rx},${ry - 17} v34" stroke="var(--tinta)" stroke-width="1" opacity=".7"/>`;
      out += `<rect x="0" y="${y2 ? 0 : H - 10}" width="${W - tira}" height="10" fill="var(--acento)" opacity=".9"/>`;
    }
  } else if (kind === 'halo') {
    // very blurred candle glow + grain + thin four-pointed sparkles
    const [x, y] = at(c1), [x2, y2] = at(c2), op = big ? 0.78 : small ? 0.32 : 0.5;
    out += `<g filter="url(#difu-${seed})" opacity="${op}"><circle cx="${x + (x ? -1 : 1) * 60}" cy="${y + (y ? -1 : 1) * 50}" r="${250 * sc}" fill="var(--acento2)"/>
      <circle cx="${x + (x ? -1 : 1) * 30}" cy="${y + (y ? -1 : 1) * 20}" r="${150 * sc}" fill="var(--acento)"/>${small ? '' : `<circle cx="${x2}" cy="${y2}" r="${170 * sc}" fill="var(--acento2)" opacity=".7"/>`}</g>`;
    const star = (sx, sy, sz, col) => { const q = sz * 0.07; return `<path d="M${sx},${sy - sz} Q${sx + q},${sy - q} ${sx + sz},${sy} Q${sx + q},${sy + q} ${sx},${sy + sz} Q${sx - q},${sy + q} ${sx - sz},${sy} Q${sx - q},${sy - q} ${sx},${sy - sz} Z" fill="${col}"/>`; };
    const n = big ? 5 : small ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const sx = x2 ? W - 50 - R() * 240 : 50 + R() * 240, sy = y2 ? H - 40 - R() * 150 : 40 + R() * 150;
      out += star(Math.round(sx), Math.round(sy), 9 + R() * (big ? 16 : 10), i % 2 ? 'var(--acento2)' : 'var(--acento)');
    }
    out += `<rect width="${W}" height="${H}" filter="url(#grano-${seed})" opacity="${big ? 0.5 : 0.38}"/>`;
  } else if (kind === 'celeste') {
    // sky of an old invitation: moon phases at the top centre, small stars, a sun of thin rays and, in front pages, an arched frame
    const f = (v) => v.toFixed(1);
    const fase = (cx, cy, r, k, der) => {   // k: 1 full … 0 half … -1 new; der: lit side
      if (k >= 0.99) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--acento2)"/>`;
      const s = der ? 1 : 0, rx = Math.abs(k) * r;
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--acento2)" stroke-width=".8" opacity=".6"/><path d="M${cx},${cy - r} A${r},${r} 0 0 ${s} ${cx},${cy + r} A${f(rx)},${r} 0 0 ${k > 0 ? s : 1 - s} ${cx},${cy - r} Z" fill="var(--acento2)"/>`;
    };
    const star = (sx, sy, sz, col, op = 1) => { const q = sz * 0.1; return `<path d="M${f(sx)},${f(sy - sz)} Q${f(sx + q)},${f(sy - q)} ${f(sx + sz)},${f(sy)} Q${f(sx + q)},${f(sy + q)} ${f(sx)},${f(sy + sz)} Q${f(sx - q)},${f(sy + q)} ${f(sx - sz)},${f(sy)} Q${f(sx - q)},${f(sy - q)} ${f(sx)},${f(sy - sz)} Z" fill="${col}" opacity="${op}"/>`; };
    if (!small) {
      const my = 32, r = 6.5, g = 22, ks = [-0.4, 0.5, 1, 0.5, -0.4];
      ks.forEach((k, i) => { out += fase(W / 2 + (i - 2) * g, my, i === 2 ? r + 2 : r, k, i < 2); });
    }
    // small stars in the free corners
    for (const c of [c1, c2]) {
      const [x, y] = at(c), n = big ? 6 : small ? 2 : 4;
      for (let i = 0; i < n; i++) {
        // in front page/section/closing they spread more; in content slides they stay close to the edge (inside the margin)
        const dx = big ? 40 + R() * 260 : 22 + R() * 30, dy = big ? 30 + R() * 140 : 26 + R() * 180;
        const sx = x ? W - dx : dx, sy = y ? H - dy : dy;
        out += R() < 0.35 ? `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(1.5 + R() * 1.5)}" fill="var(--tinta)" opacity=".55"/>` : star(sx, sy, 5 + R() * (big ? 11 : 7), R() < 0.5 ? 'var(--acento)' : 'var(--tinta)', 0.8);
      }
    }
    if (!small) {
      // sun of thin rays showing in a corner
      const [x, y] = at(c1), cx = x + (x ? -1 : 1) * 30, cy = y + (y ? -1 : 1) * 30, r1 = 62 * sc, r2 = 150 * sc;
      out += `<circle cx="${cx}" cy="${cy}" r="${f(r1)}" fill="none" stroke="var(--acento)" stroke-width="1" opacity=".55"/><circle cx="${cx}" cy="${cy}" r="${f(r1 * 0.35)}" fill="var(--acento)" opacity=".5"/>`;
      for (let a = 0; a < 360; a += 7.5) {
        const t = a * Math.PI / 180, len = a % 15 ? r2 * 0.78 : r2;
        out += `<line x1="${f(cx + Math.cos(t) * (r1 + 8))}" y1="${f(cy + Math.sin(t) * (r1 + 8))}" x2="${f(cx + Math.cos(t) * len)}" y2="${f(cy + Math.sin(t) * len)}" stroke="var(--acento)" stroke-width=".9" opacity=".45"/>`;
      }
    }
    if (big) {
      // double frame with a segmental arch on top, inside the margin
      const a = 22, b = 30, arc = (m) => `M${m},${H - m} V${150} Q${m},${m} ${m + 150},${m} H${W - m - 150} Q${W - m},${m} ${W - m},${150} V${H - m} Z`;
      out += `<path d="${arc(a)}" fill="none" stroke="var(--acento)" stroke-width="1.2" opacity=".8"/><path d="${arc(b)}" fill="none" stroke="var(--acento)" stroke-width=".6" opacity=".6"/>`;
      out += star(a, H / 2, 10, 'var(--acento)') + star(W - a, H / 2, 10, 'var(--acento)');
    }
  }
  else if (kind === 'bloques') {
    // slabs of flat ink that come in from the edge, inside the margin
    const [x, y] = at(c1), w = big ? 300 : 150, h = big ? 34 : 18;
    out += `<rect x="${x ? W - w : 0}" y="${y ? H - h : 0}" width="${w}" height="${h}" fill="var(--acento)"/><rect x="${x ? W - h : 0}" y="${y ? H - w * 0.62 : 0}" width="${h}" height="${w * 0.62}" fill="var(--acento)"/>`;
    if (big) { const [x2, y2] = at(c2); out += `<rect x="${x2 ? W - 190 : 0}" y="${y2 ? H - 34 : 0}" width="190" height="34" fill="var(--tinta)"/>`; }
  } else if (kind === 'paneles') {
    // a panel with a thin frame that overlaps it, as a plan on a table, and a short row of marks
    const [x, y] = at(c1), w = (big ? 250 : 74) * (0.9 + R() * 0.25), h = (big ? 210 : 74) * (0.9 + R() * 0.25), px = x ? W - w : 0, py = y ? H - h : 0, o = big ? 26 : 12;
    out += `<rect x="${px}" y="${py}" width="${w}" height="${h}" fill="var(--acento)"/><rect x="${px + (x ? -o : o)}" y="${py + (y ? -o : o)}" width="${w}" height="${h}" fill="none" stroke="var(--tinta)" stroke-width="1.4"/>`;
    if (big) { const [x2, y2] = at(c2); for (let i = 0; i < 6; i++) out += `<rect x="${x2 ? W - 46 - i * 16 : 46 + i * 16}" y="${y2 ? H - 58 : 34}" width="2" height="${i % 3 ? 12 : 24}" fill="var(--tinta)"/>`; }
  } else if (kind === 'garabato') {
    // one line of pen: loops that come in from an edge, and an ellipse drawn twice
    const [x, y] = at(c1), dx = x ? -1 : 1, dy = y ? -1 : 1, a = big ? 1 : small ? 0.42 : 0.6, col = 'var(--acento)', sw = big ? 4 : 3;
    let px = x, py = y + dy * 150 * a, d = `M${px},${py}`;
    for (let i = 0; i < 4; i++) {
      const nx = px + dx * (46 + R() * 34) * a, ny = y + dy * (36 + R() * 90) * a, l = (70 + R() * 50) * a;
      d += ` C${(px + dx * l).toFixed(0)},${(py - dy * l).toFixed(0)} ${(nx + dx * l * 0.6).toFixed(0)},${(ny + dy * l).toFixed(0)} ${nx.toFixed(0)},${ny.toFixed(0)}`; px = nx; py = ny;
    }
    out += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (big) { const [x2, y2] = at(c2), ex = x2 ? W - 150 : 150, ey = y2 ? H - 62 : 62; for (const t of [-7, -2]) out += `<ellipse cx="${ex}" cy="${ey}" rx="${104 + t}" ry="${30 - t}" transform="rotate(${t} ${ex} ${ey})" fill="none" stroke="var(--acento2)" stroke-width="2.6"/>`; }
  } else if (kind === 'lava') {
    // glowing drops: blurred light behind, and a shape with a gradient that fades on one side
    const [x, y] = at(c1), [x2, y2] = at(c2), rr = 250 * sc, id = `lava-${seed}`;
    out += `<defs><radialGradient id="${id}" cx="${x ? 0.25 : 0.75}" cy="${y ? 0.25 : 0.75}" r=".85"><stop offset="0" stop-color="var(--acento2)"/><stop offset=".32" stop-color="var(--acento)"/><stop offset="1" stop-color="var(--acento)" stop-opacity="0"/></radialGradient></defs>`;
    out += `<g filter="url(#difu-${seed})" opacity="${small ? 0.42 : 0.7}"><circle cx="${x}" cy="${y}" r="${rr}" fill="var(--acento)"/></g><path d="${blobPath(x, y, rr * 0.92, R, 7)}" fill="url(#${id})" opacity="${small ? 0.6 : 0.95}"/>`;
    if (big) out += `<g filter="url(#difu-${seed})" opacity=".45"><circle cx="${x2}" cy="${y2}" r="${rr * 0.7}" fill="var(--acento)"/></g>`;
  }
  const filt = kind === 'halo' ? `<defs><filter id="difu-${seed}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="80"/></filter><filter id="grano-${seed}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seed % 1000}"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .35 0"/></filter></defs>`
    : kind === 'destellos' || kind === 'aurora' || kind === 'lava' ? `<defs><filter id="difu-${seed}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter></defs>` : kind === 'papel' || kind === 'riso' || kind === 'prensado' ? `<defs><filter id="grano-${seed}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seed % 1000}"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .35 0"/></filter></defs>` : '';
  return `<svg class="deco" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${filt}${out}</svg>`;
}

/* ---------------------------------------------------------
   Layouts
   --------------------------------------------------------- */
function listHTML(items) {
  let html = '', stack = [];
  for (const it of items) {
    while (stack.length > it.level + 1) html += `</li></${stack.pop()}>`;
    if (stack.length === it.level + 1) html += '</li>';
    while (stack.length < it.level + 1) { const tag = it.ordered ? 'ol' : 'ul'; html += `<${tag}>`; stack.push(tag); }
    html += `<li>${inline(it.text)}`;
  }
  while (stack.length) html += `</li></${stack.pop()}>`;
  return html;
}
function blockHTML(b, ctx) {
  switch (b.t) {
    case 'h1': return `<h1>${inline(b.text)}</h1>`;
    case 'h2': return `<h2>${inline(b.text)}</h2>`;
    case 'h3': return `<h3>${inline(b.text)}</h3>`;
    case 'p': return `<p>${inline(b.text)}</p>`;
    case 'list': return listHTML(b.items);
    case 'quote': return `<blockquote>${inline(b.text)}${b.by ? `<cite>${inline(b.by)}</cite>` : ''}</blockquote>`;
    case 'math': return `<div class="eq">${tex(b.tex, true)}</div>`;
    case 'code': return `<pre class="code">${esc(b.text)}</pre>`;
    case 'img': return `<figure class="img${b.opts && b.opts.fit === 'rellenar' ? ' rellenar' : ''}">${imgTag(b, ctx, b.opts && b.opts.size ? `width:${b.opts.size}%;` : '')}${b.alt ? `<figcaption>${inline(b.alt)}</figcaption>` : ''}</figure>`;
    case 'stat': return `<div class="stat"><b>${inline(b.value)}</b><span>${inline(b.label)}</span></div>`;
    case 'flow': return flowHTML(b.steps);
    case 'table': return tableHTML(b.rows);
    default: return '';
  }
}
const tableHTML = (rows) => `<table><thead><tr>${rows[0].map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const flowHTML = (steps) => `<div class="flujo n${Math.min(steps.length, 7)}">${steps.map((st, i) => `<div class="paso"><i>${i + 1}</i><span>${inline(st)}</span></div>`).join('<b class="flecha" aria-hidden="true"></b>')}</div>`;
const blocksHTML = (bs, ctx) => bs.map((b) => blockHTML(b, ctx)).join('');
const first = (s, t) => s.blocks.find((b) => b.t === t);
const without = (s, ...objs) => s.blocks.filter((b) => !objs.includes(b));

const R_ = {
  portada(s, v, ctx) {
    const h1 = first(s, 'h1'), h3 = first(s, 'h3'), img = first(s, 'img');
    // in front page and closing each line counts: the 1st one is the subtitle, the rest are details at the foot
    const lines = s.blocks.filter((b) => b.t === 'p').flatMap((b) => b.lines || [b.text]);
    const sub = lines.length ? { text: lines[0] } : null, meta = lines.slice(1).map((text) => ({ text }));
    const titulo = `${h3 ? `<div class="kicker">${inline(h3.text)}</div>` : ''}<h1>${h1 ? inline(h1.text) : ''}</h1>
      ${sub ? `<p class="sub">${inline(sub.text)}</p>` : ''}${meta.length ? `<div class="meta">${meta.map((m) => `<span>${inline(m.text)}</span>`).join('')}</div>` : ''}`;
    if (v === 2) {
      let pw = 0.4 * W;
      if (img) {
        const o = img.opts;
        pw = o.size ? o.size / 100 * W : o.fit === 'rellenar' ? 0.4 * W : Math.min(0.55 * W, Math.max(0.25 * W, H * aspectOf(img, ctx)));
      }
      pw = Math.round(pw);
      return `<div class="panel" style="width:${pw}px">${img ? imgTag(img, ctx, 'width:100%;height:100%;') : ''}</div>
        <div class="caja ajustable" style="max-width:${W - pw - Math.max(s.mx, 84) - 64}px">${titulo}</div>`;
    }
    return `<div class="caja ajustable">${titulo}</div>`;
  },
  cierre(s, v, ctx) { return R_.portada(s, v, ctx); },
  seccion(s, v) {
    const h = first(s, 'h1') || first(s, 'h2'), p = first(s, 'p'), h3 = first(s, 'h3');
    return `<div class="caja ajustable"><div class="num">${String(s.secNum || 1).padStart(2, '0')}</div>
      ${h3 ? `<div class="kicker">${inline(h3.text)}</div>` : ''}<h1>${h ? inline(h.text) : ''}</h1>${p ? `<p class="sub">${inline(p.text)}</p>` : ''}</div>`;
  },
  lista(s, v, ctx) {
    const h = first(s, 'h2') || first(s, 'h1'), h3 = first(s, 'h3');
    const rest = without(s, h, h3);
    const nTop = rest.filter((b) => b.t === 'list').reduce((a, l) => a + l.items.filter((i) => i.level === 0).length, 0);
    const nAll = rest.filter((b) => b.t === 'list').reduce((a, l) => a + l.items.length, 0);
    const dos = (nTop > 6 && v !== 3 ? ' dos-col' : '') + (nAll <= 4 && !rest.some((b) => b.t === 'p' && b.text.length > 160) ? ' pocas' : '');
    const head = `${h3 ? `<div class="kicker">${inline(h3.text)}</div>` : ''}${h ? `<h2>${inline(h.text)}</h2>` : ''}`;
    if (v === 3) return `<div class="lado">${head}</div><div class="cuerpo ajustable">${blocksHTML(rest, ctx)}</div>`;
    return `<header class="cab">${head}</header><div class="cuerpo ajustable${dos}">${blocksHTML(rest, ctx)}</div>`;
  },
  texto(s, v, ctx) { return R_.lista(s, v === 2 ? 3 : 1, ctx); },
  cita(s, v, ctx) {
    const q = first(s, 'quote'), h = first(s, 'h2') || first(s, 'h3'), p = first(s, 'p');
    const len = q ? plain(q.text).length : 0;
    return `<div class="caja ajustable${len > 220 ? ' larga' : len < 70 ? ' corta' : ''}">${h ? `<div class="kicker">${inline(h.text)}</div>` : ''}
      <div class="comillas" aria-hidden="true">“</div><blockquote>${q ? inline(q.text) : ''}</blockquote>
      ${q && q.by ? `<cite>${inline(q.by)}</cite>` : ''}${p ? `<p class="nota">${inline(p.text)}</p>` : ''}</div>`;
  },
  datos(s, v, ctx) {
    const h = first(s, 'h2') || first(s, 'h1'), stats = s.blocks.filter((b) => b.t === 'stat');
    const rest = without(s, h, ...stats);
    return `${h ? `<header class="cab"><h2>${inline(h.text)}</h2></header>` : ''}
      <div class="cifras n${Math.min(stats.length, 4)}">${stats.map((b) => blockHTML(b, ctx)).join('')}</div>
      ${rest.length ? `<div class="pie-txt">${blocksHTML(rest, ctx)}</div>` : ''}`;
  },
  tarjetas(s, v, ctx) {
    const h = first(s, 'h2') || first(s, 'h1'), list = first(s, 'list');
    const items = list ? list.items.filter((i) => i.level === 0) : [];
    const subs = (idx) => { const all = list.items, start = all.indexOf(items[idx]), end = idx + 1 < items.length ? all.indexOf(items[idx + 1]) : all.length; return all.slice(start + 1, end); };
    const rest = without(s, h, list);
    return `${h ? `<header class="cab"><h2>${inline(h.text)}</h2></header>` : ''}
      <div class="tarjetas n${items.length}">${items.map((it, i) => {
        const m = it.text.match(CARD_RE) || [null, it.text, ''];
        const sub = subs(i);
        return `<div class="tarjeta"><i class="n">${String(i + 1).padStart(2, '0')}</i><h3>${inline(m[1])}</h3>${m[2] ? `<p>${inline(m[2])}</p>` : ''}${sub.length ? listHTML(sub.map((x) => ({ ...x, level: x.level - 1 }))) : ''}</div>`;
      }).join('')}</div>${rest.length ? `<div class="pie-txt">${blocksHTML(rest, ctx)}</div>` : ''}`;
  },
  linea(s, v, ctx) {
    const h = first(s, 'h2') || first(s, 'h1'), list = first(s, 'list');
    const items = list ? list.items.filter((i) => i.level === 0) : [];
    const vert = v === 2 || items.length > 6;
    return `${h ? `<header class="cab"><h2>${inline(h.text)}</h2></header>` : ''}
      <div class="tl${vert ? ' vertical' : ''} n${items.length}">${items.map((it) => {
        const m = it.text.match(TL_RE) || [null, '', it.text];
        return `<div class="hito"><b>${inline(m[1])}</b><i></i><span>${inline(m[2])}</span></div>`;
      }).join('')}</div>`;
  },
  proceso(s, v, ctx) {
    const h = first(s, 'h2') || first(s, 'h1'), flows = s.blocks.filter((b) => b.t === 'flow');
    const rest = without(s, h, ...flows);
    return `${h ? `<header class="cab"><h2>${inline(h.text)}</h2></header>` : ''}<div class="proc">${flows.map((f) => flowHTML(f.steps)).join('')}</div>
      ${rest.length ? `<div class="pie-txt ajustable">${blocksHTML(rest, ctx)}</div>` : ''}`;
  },
  imagen(s, v, ctx) {
    const img = first(s, 'img'), h = first(s, 'h2') || first(s, 'h1'), h3 = first(s, 'h3');
    if (!img) return '';
    const o = img.opts, ar = aspectOf(img, ctx);
    const rot = (cls = '') => (h || img.alt || h3 ? `<div class="rotulo${cls}">${h3 ? `<div class="kicker">${inline(h3.text)}</div>` : ''}${h ? `<h2>${inline(h.text)}</h2>` : ''}${img.alt ? `<p>${inline(img.alt)}</p>` : ''}</div>` : '');
    const k = (o.size || 100) / 100;
    const { mx, my } = s;                      // fixed margins
    // band of the label under the photo: one line if everything fits; if not, title and caption in their own lines
    const cw = W - 2 * mx, tl = h ? plain(h.text).length * 22 : 0, pl = img.alt ? plain(img.alt).length * 12.5 : 0;
    const capH = tl + pl + (h3 ? 200 : 0) + 30 <= cw ? 64
      : 22 + (h3 ? 34 : 0) + (h ? nLines(h.text, cw, 40) * 44 + 8 : 0) + (img.alt ? nLines(img.alt, cw, 22) * 31 : 0);
    const cap = `left:${mx}px;right:${mx}px;top:${H - my - capH + 22}px`;
    // Fill, or almost 16:9 full bleed: takes the whole slide
    if (o.fit === 'rellenar' || (!o.size && v === 1 && Math.abs(ar - W / H) < 0.06)) {
      if (v === 2) return `<figure class="foto marco" style="left:${mx}px;top:${my}px;width:${W - 2 * mx}px;height:${H - 2 * my - capH}px">${imgTag(img, ctx, 'width:100%;height:100%;')}</figure>${rot(` bajo" style="${cap}`)}`;
      return `<figure class="foto sangre">${imgTag(img, ctx, 'width:100%;height:100%;')}</figure>${rot()}`;
    }
    // Vertical or square: the whole image at full height (inside the margin) and the label beside it
    if (ar < 1.2) {
      const b = fitBox(ar, (W - 2 * mx) * 0.55 * k, (H - 2 * my) * k);
      const left = v === 2 ? W - mx - b.w : mx;
      return `<figure class="foto lado marco" style="left:${Math.round(left)}px;top:${Math.round((H - b.h) / 2)}px;width:${b.w}px;height:${b.h}px">${imgTag(img, ctx, 'width:100%;height:100%;')}</figure>
        ${rot(` al-lado" style="${v === 2 ? `left:${mx}px;right:${mx + b.w + 60}px` : `left:${mx + b.w + 60}px;right:${mx}px`}`)}`;
    }
    // Horizontal: framed to its proportion, with the label below
    const b = fitBox(ar, (W - 2 * mx) * k, (H - 2 * my - capH) * k);
    return `<figure class="foto marco" style="left:${Math.round((W - b.w) / 2)}px;top:${Math.round(my + ((H - 2 * my - capH) - b.h) / 2)}px;width:${b.w}px;height:${b.h}px">${imgTag(img, ctx, 'width:100%;height:100%;')}</figure>${rot(` bajo" style="${cap}`)}`;
  },
  'imagen-texto'(s, v, ctx) {
    const img = first(s, 'img'), h = first(s, 'h2') || first(s, 'h1'), h3 = first(s, 'h3');
    if (!img) return R_.lista(s, 1, ctx);
    const rest = without(s, img, h, h3);
    const o = img.opts, ar = aspectOf(img, ctx);
    const cap = img.alt ? `<figcaption>${inline(img.alt)}</figcaption>` : '';
    let fig;
    if (o.fit === 'rellenar') {
      // crops to fill half a slide (or the chosen width); framed by dragging
      const cw = Math.round((o.size || 46) / 100 * W);
      fig = `<figure class="foto llena" style="width:${cw}px">${imgTag(img, ctx, 'width:100%;height:100%;')}${cap}</figure>`;
    } else {
      // whole: framed to its proportion inside the margin (full height if it is vertical)
      const { mx, my } = s;
      const colMax = (o.size ? o.size / 100 : 0.5) * W - mx - 20;
      const b = fitBox(ar, colMax, H - 2 * my - (img.alt ? 20 + nLines(img.alt, colMax - 60, 16) * 22 : 0));
      const side = v === 2 ? 'right' : 'left';
      fig = `<figure class="foto marco" style="width:${b.w + mx + 20}px;padding-${side}:${mx}px;padding-${side === 'left' ? 'right' : 'left'}:20px">${imgTag(img, ctx, `width:${b.w}px;height:${b.h}px;`)}${img.alt ? `<figcaption class="bajo">${inline(img.alt)}</figcaption>` : ''}</figure>`;
    }
    return `${fig}
      <div class="texto"><div class="ajustable">${h3 ? `<div class="kicker">${inline(h3.text)}</div>` : ''}${h ? `<h2>${inline(h.text)}</h2>` : ''}${blocksHTML(rest, ctx)}</div></div>`;
  },
  // Several images, all whole (not cropped) except those marked «rellenar»
  //  v1 justified rows · v2 featured (the 1st one big and the rest in a column; with 2, overlapping)
  //  v3 polaroids · v4 strip (all with the same height in a single row)
  galeria(s, v, ctx) {
    const imgs = s.blocks.filter((b) => b.t === 'img');
    if (imgs.length < 2) return imgs.length ? R_.imagen(s, 1, ctx) : R_.lista(s, 1, ctx);
    const h = first(s, 'h2') || first(s, 'h1'), h3 = first(s, 'h3');
    const rest = without(s, h, h3, ...imgs);
    const { mx, my } = s;
    // text: a short sentence goes under the title; otherwise, in a column beside
    const corto = rest.length === 1 && rest[0].t === 'p' && plain(rest[0].text).length <= 150;
    const lado = rest.length && !corto;
    let top = my;
    if (h3) top += 40;
    if (h) top += Math.max(1, Math.ceil(plain(h.text).length / (lado ? 44 : 40))) * 50 + 26;
    if (corto) top += Math.ceil(plain(rest[0].text).length / 90) * 34 + 14;
    if (h || h3 || corto) top += 30;
    const bottom = H - my - (s.conPie ? 46 : 0);
    let x0 = mx, Wa = W - 2 * mx;
    const colW = lado ? Math.round(Wa * 0.34) : 0;
    if (lado) Wa -= colW + 48;
    const Ha = bottom - top, ars = imgs.map((b) => aspectOf(b, ctx));
    const alt = (i) => !!imgs[i].alt;
    const capHt = (i, w) => (imgs[i].alt ? 10 + nLines(imgs[i].alt, w, 17) * 22 : 0);      // caption under an image of width w
    // caption over the photo (at the bottom, with shadow): takes the box of the image and sticks to its lower edge
    const capOn = (i, x, y, w, hh) => (imgs[i].alt ? `<figcaption class="gcap sobre" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(w)}px;height:${Math.round(hh)}px">${inline(imgs[i].alt)}</figcaption>` : '');
    const cap = (i, x, y, w, cls = '') => (imgs[i].alt ? `<figcaption class="gcap${cls}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(w)}px">${inline(imgs[i].alt)}</figcaption>` : '');
    const fig = (i, x, y, w, hh, cls = 'marco', extra = '') => `<figure class="foto ${cls}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(w)}px;height:${Math.round(hh)}px;${extra}">${imgTag(imgs[i], ctx, 'width:100%;height:100%;')}</figure>`;
    let out = '';
    const relleno = imgs.some((b) => b.opts.fit === 'rellenar');
    if (relleno && v !== 3) {
      // grid of equal cells that take all the space (the «rellenar» ones are cropped to fill their cell)
      const n = imgs.length, R = n <= 3 ? 1 : n <= 8 ? 2 : 3, g = 16, rows = [];
      for (let r = 0, i = 0; r < R; r++) { const k = Math.round((n - i) / (R - r)); rows.push(imgs.slice(i, i + k).map((_, j) => i + j)); i += k; }
      const rowH = (Ha - g * (R - 1)) / R;
      rows.forEach((row, r) => {
        const cw = (Wa - g * (row.length - 1)) / row.length, y = top + r * (rowH + g);
        row.forEach((i, j) => { const x = x0 + j * (cw + g); out += fig(i, x, y, cw, rowH, 'marco celda') + capOn(i, x, y, cw, rowH); });
      });
    } else if (v === 2 && imgs.length === 2) {
      // two overlapping images: a big one and a smaller one on top, in the opposite corner
      // at scale 1 (the big one is 1 high; the small one, ~40 % of its area), and then enlarged to the space
      const bh = Math.sqrt(0.4 * ars[0] / ars[1]), aw = ars[0], bw = bh * ars[1];
      const ox = aw - bw * 0.45, oy = 1 - bh * 0.55;
      const k = Math.min(Wa / Math.max(aw, ox + bw), Ha / Math.max(1, oy + bh));
      const a = { w: aw * k, h: k }, b = { w: bw * k, h: bh * k };
      const ax = x0 + (Wa - Math.max(aw, ox + bw) * k) / 2, ay = top + (Ha - Math.max(1, oy + bh) * k) / 2;
      const bx = ax + ox * k, by = ay + oy * k;
      out += fig(0, ax, ay, a.w, a.h) + capOn(0, ax, ay, Math.max(80, bx - ax), a.h);
      out += fig(1, bx, by, b.w, b.h, 'marco encima') + capOn(1, bx, by, b.w, b.h);
    }
    // featured: the 1st one on the left and the rest stacked on the right, all with the same total height
    let dest = null;
    if (!out && !(relleno && v !== 3) && v === 2 && imgs.length <= 5) {
      const g = 20, rs = ars.slice(1), m = rs.length, inv = rs.reduce((t, a) => t + 1 / a, 0);
      const cmin = imgs.slice(1).some((b) => b.alt) ? 150 : 70;      // minimum width of the column (more if it has captions)
      // captions depend on the width and the width on the captions: adjusted in a few passes
      let cap0 = alt(0) ? capHt(0, 300) : 0, capS = rs.reduce((t, _, j) => t + capHt(j + 1, 200), 0), T, F, c;
      for (let it = 0; it < 6; it++) {
        T = Math.min(Ha, (Wa - g + ars[0] * cap0 + (g * (m - 1) + capS) / inv) / (ars[0] + 1 / inv));
        F = ars[0] * (T - cap0); c = (T - g * (m - 1) - capS) / inv;
        if (c < cmin) break;
        const n0 = capHt(0, F), nS = rs.reduce((t, _, j) => t + capHt(j + 1, c), 0);
        if (n0 === cap0 && nS === capS) break;
        cap0 = Math.max(cap0, n0); capS = Math.max(capS, nS);
      }
      if (c >= cmin) dest = { g, rs, T, F, c, cap0 };     // if the column is too narrow, justified rows
    }
    if (dest) {
      const { g, rs, T, F, c, cap0 } = dest;
      const bx = x0 + (Wa - (F + g + c)) / 2, by = top + (Ha - T) / 2;
      out += fig(0, bx, by, F, T - cap0) + cap(0, bx, by + T - cap0 + 6, F);
      let y = by;
      rs.forEach((a, j) => { const hh = c / a; out += fig(j + 1, bx + F + g, y, c, hh) + cap(j + 1, bx + F + g, y + hh + 6, c); y += hh + g + capHt(j + 1, c); });
    } else if (!out) {
      // justified rows (v1), polaroids (v3) or a single-row strip (v4)
      const pol = v === 3, g = pol ? 34 : 22, pad = pol ? 14 : 0;
      // extra height of a row (captions): from the width of each image at the row height hh
      const ew = 2 * pad, ehOf = (row, hh) => {
        const lines = Math.max(0, ...row.map((i) => (alt(i) ? nLines(imgs[i].alt, Math.max(CAPMIN, hh ? hh * ars[i] : 160), pol ? 19 : 17) : 0)));
        return pol ? pad + (lines ? 18 + lines * 24 : pad) : (lines ? 10 + lines * 22 : 0);
      };
      const n = imgs.length, CAPMIN = pol ? 130 : 150;    // a caption is never narrower than this (although the photo may be)
      const parts = [];
      const comp = (left, acc) => { if (!left) { parts.push(acc); return; } for (let k = 1; k <= left; k++) if (acc.length < 4) comp(left - k, [...acc, k]); };
      if (v === 4) parts.push([n]);
      else if (n <= 10) comp(n, []);
      else for (let R = 1; R <= 4; R++) parts.push(Array.from({ length: R }, (_, r) => Math.floor((n + r) / R)));
      let best = null;
      for (const lens of parts) {
        let i = 0;
        const rows = lens.map((k) => Array.from({ length: k }, () => i++));
        let A = 0, B = 0;
        for (const row of rows) { const S = row.reduce((t, j) => t + ars[j], 0), c = row.length * ew + g * (row.length - 1); A += 1 / S; B += c / S; }
        let ehs = rows.map((row) => ehOf(row, null)), Wr, hs;
        for (let it = 0; it < 6; it++) {     // long captions take more lines the narrower the photo is
          Wr = Math.min(Wa, (Ha - ehs.reduce((t, x) => t + x, 0) - g * (rows.length - 1) + B) / A);
          hs = rows.map((row) => (Wr - row.length * ew - g * (row.length - 1)) / row.reduce((t, j) => t + ars[j], 0));
          const nx = rows.map((row, r) => Math.max(ehs[r], ehOf(row, hs[r])));
          if (nx.every((x, r) => x === ehs[r])) break;
          ehs = nx;
        }
        const E = ehs.reduce((t, x) => t + x, 0);
        if (hs.some((x) => x < 40)) continue;
        // image area, with a small penalty for rows of very different heights
        const area = rows.reduce((t, row, r) => t + hs[r] * hs[r] * row.reduce((u, j) => u + ars[j], 0), 0) * (Math.min(...hs) / Math.max(...hs)) ** 0.15;
        if (!best || area > best.area) best = { area, rows, hs, Wr, E, ehs };
      }
      if (!best) return R_.imagen(s, 1, ctx);
      const T = best.hs.reduce((t, x) => t + x, 0) + best.E + g * (best.rows.length - 1);
      let y = top + (Ha - T) / 2;
      const R = rng(hashStr(imgs.map((b) => b.src).join('|')));
      best.rows.forEach((row, r) => {
        const hh = best.hs[r];
        // polaroid with caption: the frame is never narrower than the minimum caption (the photo is centred in it)
        const fwOf = (i) => (pol && alt(i) ? Math.max(hh * ars[i] + ew, CAPMIN + ew) : hh * ars[i] + ew);
        const rowW = row.reduce((t, i) => t + fwOf(i), 0) + g * (row.length - 1);
        let x = x0 + (Wa - rowW) / 2;
        row.forEach((i) => {
          const w = hh * ars[i], fw = fwOf(i);
          if (pol) {
            const rot = ((R() - 0.5) * 6).toFixed(1);
            out += `<figure class="foto polaroid" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(fw)}px;height:${Math.round(hh + ehOf([i], hh))}px;transform:rotate(${rot}deg)">${imgTag(imgs[i], ctx, `width:${Math.round(w)}px;height:${Math.round(hh)}px;margin:0 auto;`)}${imgs[i].alt ? `<figcaption>${inline(imgs[i].alt)}</figcaption>` : ''}</figure>`;
          } else {
            // caption centred under its photo; if the photo is very narrow, the caption widens without leaving the space
            const cw = Math.max(w, imgs[i].alt ? CAPMIN : 0), cx = Math.min(x0 + Wa - cw, Math.max(x0, x + w / 2 - cw / 2));
            out += fig(i, x, y, w, hh) + cap(i, cx, y + hh + 6, cw);
          }
          x += fw + g;
        });
        y += hh + best.ehs[r] + g;
      });
    }
    const txt = lado ? `<div class="texto-g ajustable" style="left:${x0 + Wa + 48}px;top:${top}px;width:${colW}px;height:${Ha}px">${blocksHTML(rest, ctx)}</div>` : '';
    return `${h || h3 || corto ? `<header class="cab">${h3 ? `<div class="kicker">${inline(h3.text)}</div>` : ''}${h ? `<h2>${inline(h.text)}</h2>` : ''}${corto ? `<p class="gsub">${inline(rest[0].text)}</p>` : ''}</header>` : ''}${out}${txt}`;
  },
  columnas(s, v, ctx) {
    const n = Math.max(...s.blocks.map((b) => b.col)) + 1;
    const firstOf = (i) => s.blocks.find((b) => b.col === i);
    // «## Before ||| ## After» (all the columns start with ##) → column titles;
    // otherwise, the first #/## of the 1st column is the title of the slide
    const allH2 = Array.from({ length: n }, (_, i) => firstOf(i)).every((b) => b && /^h[12]$/.test(b.t));
    const head = allH2 ? null : s.blocks.find((b) => b.col === 0 && /^h[12]$/.test(b.t));
    const cols = Array.from({ length: n }, (_, i) => s.blocks.filter((b) => b.col === i && b !== head)
      .map((b, j) => (j === 0 && allH2 ? { ...b, t: 'h3' } : b)));
    return `${head ? `<header class="cab"><h2>${inline(head.text)}</h2></header>` : ''}
      <div class="cols n${n} ajustable${head ? '' : ' sin-cab'}">${cols.map((c, i) => `<div class="col c${i}">${blocksHTML(c, ctx)}</div>`).join(v === 2 ? '<b class="vs">vs</b>' : '')}</div>`;
  },
  tabla(s, v, ctx) {
    const h = first(s, 'h2') || first(s, 'h1');
    return `${h ? `<header class="cab"><h2>${inline(h.text)}</h2></header>` : ''}<div class="cuerpo ajustable">${blocksHTML(without(s, h), ctx)}</div>`;
  },
  ecuacion(s, v, ctx) {
    const h = first(s, 'h2') || first(s, 'h1'), eqs = s.blocks.filter((b) => b.t === 'math');
    const rest = without(s, h, ...eqs);
    return `${h ? `<header class="cab"><h2>${inline(h.text)}</h2></header>` : ''}<div class="eqs ajustable">${eqs.map((b) => blockHTML(b, ctx)).join('')}</div>
      ${rest.length ? `<div class="pie-txt">${blocksHTML(rest, ctx)}</div>` : ''}`;
  },
};

// Automatic variant: alternates between slides of the same kind so that the presentation has rhythm
const AUTO_V = { portada: [1, 2, 3], seccion: [1, 2, 3], cita: [1, 2, 3], lista: [1, 1, 3], tarjetas: [1, 2, 3], 'imagen-texto': [1, 2, 3], galeria: [1, 2], cierre: [3, 1, 2] };
const INTENSITY = { portada: 'alta', seccion: 'alta', cierre: 'alta', cita: 'media', datos: 'media', imagen: 'ninguna', tabla: 'baja', columnas: 'baja', lista: 'baja', texto: 'media', tarjetas: 'baja', linea: 'baja', proceso: 'baja', 'imagen-texto': 'baja', galeria: 'baja', ecuacion: 'media' };

function slideVars(meta, tono) {
  let { fondo, tinta, acento, acento2, suave } = meta;
  if (tono === 'invertida') { [fondo, tinta] = [tinta, fondo]; suave = mix(acento, fondo, 0.16); acento = contrast(acento, fondo) >= 3 ? acento : acento2; }
  if (tono === 'color') { const a = acento; fondo = a; tinta = onColor(a, meta.tinta); acento = tinta; acento2 = mix(tinta, a, 0.55); suave = mix(tinta, a, 0.14); }
  if (tono === 'suave') { fondo = meta.suave; suave = mix(meta.acento, meta.suave, 0.18); }
  // Shadows always dark: with a dark background the ink is light and gave a light halo (ugly, above all in the PDF)
  const sombra = luminance(tinta) < luminance(fondo) ? tinta : '#000000';
  return `--fondo:${fondo};--tinta:${tinta};--acento:${acento};--acento2:${acento2};--suave:${suave};--sombra:${sombra};` +
    `--sobre-acento:${onColor(acento, fondo)};--sobre-acento2:${onColor(acento2, fondo)};`;
}
const fam = (f) => `'${String(f).replace(/'/g, '')}', 'Fredoka', sans-serif`;

// Slides → HTML. ctx: { img(src) → URL, fits: [scale per slide] }
function renderSlides(parsed, ctx) {
  const m = parsed.meta;
  const seed0 = hashStr(String(m.semilla || '1'));
  const counters = {};
  let sec = 0;
  const total = parsed.slides.length;
  return parsed.slides.map((s, i) => {
    if (s.layout === 'seccion') s.secNum = ++sec;
    const nv = LAYOUTS[s.layout].v;
    counters[s.layout] = (counters[s.layout] || 0) + 1;
    const auto = AUTO_V[s.layout] ? AUTO_V[s.layout][(counters[s.layout] - 1 + (seed0 % 3)) % AUTO_V[s.layout].length] : 1;
    const v = Math.min(nv, s.variant || auto);
    s.v = v;
    let tono = s.dir.tono;
    if (!tono && s.layout === 'seccion' && v === 2) tono = 'color';
    if (!tono && s.layout === 'cita' && v === 3) tono = 'suave';
    s.conPie = m.numeros !== 'no' && !['portada', 'seccion', 'cierre', 'imagen'].includes(s.layout);
    Object.assign(s, margins(m));
    const inner = (R_[s.layout] || R_.texto)(s, v, ctx);
    const deco = decoration(m.decoracion, s, m, seed0 + i * 7919 + (s.dir.v || 0) * 131, INTENSITY[s.layout] === 'ninguna' ? 'ninguna' : INTENSITY[s.layout]);
    const fit = ctx.fits ? ctx.fits[i] || 1 : 1;
    const foot = m.numeros !== 'no' && !['portada', 'seccion', 'cierre', 'imagen'].includes(s.layout)
      ? `<footer class="pie"><b>${i + 1}<small> / ${total}</small></b>${m.pie ? `<span>${inline(m.pie)}</span>` : ''}</footer>` : '';
    return `<section class="slide e-${m.estilo} l-${s.layout} v${v}${tono ? ' t-' + tono : ''}" data-i="${i}" data-line="${s.start}"
      style="${slideVars(m, tono)}--fit:${fit};--mx:${s.mx}px;--my:${s.my}px;">${INTENSITY[s.layout] === 'ninguna' ? '' : deco}<div class="lienzo">${inner}</div>${foot}</section>`;
  });
}
function deckVars(meta) {
  return `--f-tit:${fam(meta['fuente-titulos'])};--f-txt:${fam(meta['fuente-texto'])};`;
}

// Proportions (width/height) of the images, to lay them out without cropping
const imageSrcs = (parsed) => [...new Set(parsed.slides.flatMap((s) => s.blocks.filter((b) => b.t === 'img').map((b) => b.src)))];
async function loadAspects(parsed, urlOf, cache) {
  await Promise.all(imageSrcs(parsed).filter((s) => !cache.has(urlOf(s))).map((s) => new Promise((ok) => {
    const u = urlOf(s), im = new Image();
    im.onload = () => { cache.set(u, im.naturalWidth / im.naturalHeight || 1.5); ok(); };
    im.onerror = () => { cache.set(u, null); ok(); };
    im.src = u;
  })));
  return (s) => cache.get(urlOf(s)) || null;
}

// Reduces the text of each slide until it fits (measured with the slides at real size)
function measureFits(container) {
  return [...container.querySelectorAll('.slide')].map((sl) => {
    let fit = 1;
    const lz = sl.querySelector('.lienzo');
    const over = () => {
      // the canvas: only the content in flow counts (ornaments positioned apart may stick out)
      // layout measures (offset*), which do not change with decorative rotations (transform)
      const cs = getComputedStyle(lz);
      const bottom = lz.clientHeight - parseFloat(cs.paddingBottom) + 2, right = lz.clientWidth - parseFloat(cs.paddingRight) + 2;
      if ([...lz.children].some((c) => getComputedStyle(c).position !== 'absolute' && (c.offsetTop + c.offsetHeight > bottom || c.offsetLeft + c.offsetWidth > right))) return true;
      return [...sl.querySelectorAll('.ajustable')].some((el) => el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2);
    };
    while (fit > 0.5 && over()) { fit -= 0.05; sl.style.setProperty('--fit', fit.toFixed(2)); }
    return +fit.toFixed(2);
  });
}

window.Motor = {
  ESTILOS, COLOR_KEYS, DECORACIONES, LAYOUTS, PAL_MODOS, DEFAULTS, MARGENES,
  parse, splitFront, fullMeta, pickStyle, renderSlides, IMG_RE, parseImgOpts, imgOptsText, imageSrcs, loadAspects, deckVars, measureFits, inline, esc,
  validHex, contrast, mix, luminance, oklch, hexToLch, rgbToOklab, labToLch, rgb2hex, hueDiff, wrapH,
  genPalette, paletteOk, onColor, W, H,
};
})();
