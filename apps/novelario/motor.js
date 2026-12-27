// Novelario — motor: lee la novela, la parte en capítulos y convierte cada capítulo en un texto corrido
// que luego se reparte solo en páginas de libro (las columnas de app.js). Hermano del Libretario.
(() => {
  const PX_MM = 4;                    // 1 mm de papel = 4 px en pantalla (en el PDF se corrige a mm exactos)
  let G = 22;                         // alto del renglón (px): cambia con la letra y el interlineado

  // Tamaños de libro en mm (ancho × alto). «novela» es el de tu plantilla de LaTeX (14 × 21,5 cm)
  const TAMANOS = {
    bolsillo: { w: 110, h: 170, nombre: say('Pocket (11×17)') },
    novela:   { w: 140, h: 215, nombre: say('Novel (14×21.5)') },
    a5:       { w: 148, h: 210, nombre: 'A5 (14,8×21)' },
    rustica:  { w: 150, h: 230, nombre: say('Paperback (15×23)') },
  };
  // Paletas completas: papel, tinta, títulos, ornamentos (acento) y tapa. «puntos» se guarda por compatibilidad
  // con las paletas del Libretario y de Pinterest, pero en un libro no se ve.
  const PALETAS = [
    { nombre: say('Off-white'), papel: '#f6f0e1', puntos: '#c9bda4', tinta: '#2a2622', titulos: '#2a2622', acento: '#b08d3c', tapa: '#7a2e2e' },
    { nombre: say("Publisher's white"), papel: '#fdfcf8', puntos: '#cfcfcf', tinta: '#1d1d1f', titulos: '#1d1d1f', acento: '#9a9a9a', tapa: '#1f2a44' },
    { nombre: say('Classic cream'), papel: '#f7f1e3', puntos: '#b9ad97', tinta: '#2b2d42', titulos: '#2b2d42', acento: '#ffe066', tapa: '#c96f53' },
    { nombre: 'Sepia', papel: '#efe4d0', puntos: '#b8a27f', tinta: '#4a3523', titulos: '#4a3523', acento: '#c49a5a', tapa: '#5a4330' },
    { nombre: say('Library'), papel: '#f3ecdc', puntos: '#bfb293', tinta: '#2d2a24', titulos: '#5b1f24', acento: '#c8a45a', tapa: '#2f4a3a' },
    { nombre: 'Kraft', papel: '#e6d5b8', puntos: '#a48a63', tinta: '#3d2b1f', titulos: '#7a3b1d', acento: '#f6b26b', tapa: '#6b4f36' },
    { nombre: say('Pink'), papel: '#fbeeee', puntos: '#d9b3b3', tinta: '#4a2b33', titulos: '#b4436c', acento: '#ffc2d1', tapa: '#d98ba4' },
    { nombre: say('Mint'), papel: '#eef6f0', puntos: '#a9c4b2', tinta: '#22392d', titulos: '#2f7a57', acento: '#b8f2c8', tapa: '#6d9a7c' },
    { nombre: say('Lavender'), papel: '#f3f0fa', puntos: '#bbb2d4', tinta: '#2e2645', titulos: '#6a4fb3', acento: '#d8c8ff', tapa: '#8a6fb0' },
    { nombre: say('Ocean'), papel: '#eef4f8', puntos: '#a6bccb', tinta: '#15304a', titulos: '#1d5f8c', acento: '#a5d8ff', tapa: '#2f5d8a' },
    { nombre: say('Autumn'), papel: '#f8efe2', puntos: '#c9b08d', tinta: '#3b2618', titulos: '#b5473a', acento: '#ffc078', tapa: '#a3542f' },
    { nombre: say('Cherry'), papel: '#fdf3f0', puntos: '#d8b4ab', tinta: '#3a1d1d', titulos: '#b0263e', acento: '#ffb3b3', tapa: '#8c1c2e' },
    { nombre: say('Pearl grey'), papel: '#ebeae6', puntos: '#b3b1ab', tinta: '#2a2a2a', titulos: '#555b6e', acento: '#ffd6a5', tapa: '#555b6e' },
    { nombre: say('Blackboard'), papel: '#2b3a36', puntos: '#5b6f69', tinta: '#eef1e8', titulos: '#ffe9a8', acento: '#7a9d6b', tapa: '#1d2a27' },
    { nombre: say('Night'), papel: '#232228', puntos: '#55535e', tinta: '#e9e5dc', titulos: '#f0d9a0', acento: '#8a7bd0', tapa: '#16151a' },
    { nombre: say('Midnight blue'), papel: '#1d2433', puntos: '#45506a', tinta: '#e8edf7', titulos: '#9ecbff', acento: '#3f6fb5', tapa: '#121826' },
  ];
  // Letras de libro (las que tienes instaladas aparecen en la pestaña «Libro» del buscador)
  const LETRAS_LIBRO = [
    'EB Garamond', 'Cormorant Garamond', 'Libre Baskerville', 'Libre Caslon Text', 'Crimson Pro', 'Lora', 'Literata', 'Spectral',
    'Alegreya', 'Source Serif 4', 'Cardo', 'Gentium Book Plus', 'Vollkorn', 'Sorts Mill Goudy', 'Old Standard TT', 'PT Serif',
    'Merriweather', 'Newsreader', 'Fraunces', 'XCharter', 'Bitter', 'IM FELL English', 'Playfair Display', 'Cinzel', 'Garamond a Mano',
  ];
  const LETRAS_A_MANO = [
    'Caveat', 'Gaegu', 'Kalam', 'Indie Flower', 'Gochi Hand', 'Shadows Into Light Two', 'Klee One', 'Fuzzy Bubbles',
    'Grape Nuts', 'Love Ya Like A Sister', 'Over the Rainbow', 'Waiting for the Sunrise', 'The Girl Next Door', 'Swanky and Moo Moo',
    'Annie Use Your Telescope', 'Crafty Girls', 'Give You Glory', 'Nerko One', 'Sticky Notes', 'Teacher Notes', 'Book Notes',
    'Keiko Script', 'Garamond a Mano', 'Nova a Mano', 'Boli Redondo', 'Comic Neue', 'Patrick Hand', 'Architects Daughter',
    'Gloria Hallelujah', 'Reenie Beanie', 'Covered By Your Grace', 'Coming Soon', 'Handlee', 'Neucha', 'Amatic SC', 'Mynerve',
    'Delius', 'Mali', 'Itim', 'Pangolin', 'Playpen Sans', 'Shantell Sans', 'Caveat Brush', 'Cedarville Cursive',
  ];
  // Separadores de escena (lo que se ve en lugar de *** / ---)
  const ESCENAS = { '⁂': '⁂', '* * *': '* * *', '❦': '❦', '✦': '✦', '—': '———', '': say('Blank line') };
  const NUMEROS_CAP = { cifras: say('Chapter 1'), letras: say('Chapter one'), romanos: say('Chapter I'), solo: say('Only the number (1)'), nada: say('No number') };

  const DEFAULTS = {
    autor: '', subtitulo: '', tapa: '#7a2e2e', 'tapa-dibujo': 'marco', lomo: 'bandas', tamano: 'novela',
    letra: 'EB Garamond', 'letra-titulos': '', 'escala-letra': '1', interlineado: '1.3', sangria: '1.2', 'espacio-parrafos': '0.5',
    'color-papel': '#f6f0e1', tinta: '#2a2622', titulos: '', acento: '#b08d3c',
    numeros: 'si', cabeceras: 'si', justificar: 'si', capitular: 'si', silabear: 'si', portadilla: 'si',
    'numero-capitulo': 'cifras', escena: '⁂', 'capitulos-derecha': 'no', dedicatoria: '', objetivo: '',
    'escala-formulas': '1', 'codigo-linea': 'Victor Mono', 'codigo-bloque': 'Victor Mono', 'escala-codigo-linea': '1', 'escala-codigo-bloque': '1',
    'estilo-codigo': 'libreta', 'colorear-codigo': 'si', 'escala-tablas': '1', 'ajustar-tablas': 'si',
  };
  const ORDEN_META = ['titulo', ...Object.keys(DEFAULTS), 'portada', 'etiqueta', 'creada'];

  /* ---------- Archivo: frontmatter + el texto entero (los capítulos empiezan con «# ») ---------- */
  function parse(txt) {
    txt = String(txt || '').replace(/\r\n?/g, '\n');
    const meta = {};
    let body = txt;
    const fm = txt.match(/^---\n([\s\S]*?)\n---\n?/);
    if (fm) {
      for (const l of fm[1].split('\n')) {
        const m = l.match(/^([\w\-ñ]+):\s*(.*)$/);
        if (m) meta[m[1] === 'tamaño' ? 'tamano' : m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
      }
      body = txt.slice(fm[0].length);
    }
    return { meta, body };
  }
  function serialize(meta, body) {
    const keys = ORDEN_META.filter((k) => meta[k] != null && meta[k] !== '').concat(Object.keys(meta).filter((k) => !ORDEN_META.includes(k) && meta[k] !== ''));
    const fm = keys.map((k) => `${k}: ${/^[#"'\s]|:|\s$/.test(meta[k]) ? `"${String(meta[k]).replace(/"/g, "'")}"` : meta[k]}`).join('\n');
    return `---\n${fm}\n---\n` + body;
  }
  const isHex = (h) => /^#[0-9a-f]{6}$/i.test(String(h || ''));
  function mix(a, b, t) {
    const p = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const A = p(a), B = p(b);
    return '#' + A.map((v, k) => Math.round(v + (B[k] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function luma(hex) {
    const m = String(hex).match(/^#?([0-9a-f]{6})$/i);
    if (!m) return 0;
    const n = parseInt(m[1], 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  // Medidas de la página (px) a partir del tamaño, la letra y el interlineado
  function config(meta) {
    const c = { ...DEFAULTS, ...meta };
    c.size = TAMANOS[c.tamano] || TAMANOS.novela;
    const fondo = isHex(c['color-papel']) ? c['color-papel'] : '#f6f0e1';
    const oscuro = luma(fondo) < 0.45;
    if (oscuro && luma(c.tinta) < 0.45) c.tinta = '#ece8df';
    if (!oscuro && luma(c.tinta) > 0.7) c.tinta = '#2a2622';
    c.paper = { fondo, oscuro };
    if (!isHex(c.titulos)) c.titulos = c.tinta;
    if (!c['letra-titulos']) c['letra-titulos'] = c.letra;
    const S = c.size, k = S.w / 140;
    c.PW = S.w * PX_MM; c.PH = S.h * PX_MM;
    // 11 pt en un libro de 14 cm de ancho (como en tu plantilla), un poco menos en los pequeños
    c.fs = 15.5 * Math.sqrt(k) * (ESCALA_FUENTE[c.letra] || AUTO_ESCALA[c.letra] || 1) * (parseFloat(c['escala-letra']) || 1);
    c.lh = Math.max(1, Math.min(2.4, parseFloat(c.interlineado) || 1.3));
    c.g = Math.round(c.fs * c.lh);
    // márgenes de tu plantilla (interior 22 mm, exterior 18, arriba 22, abajo 24), a escala del tamaño
    c.mIn = Math.round(22 * k * PX_MM); c.mOut = Math.round(18 * k * PX_MM);
    c.mTop = Math.round(22 * k * PX_MM);
    c.W = c.PW - c.mIn - c.mOut;
    c.H = Math.floor((c.PH - c.mTop - Math.round(24 * k * PX_MM)) / c.g) * c.g;   // renglones enteros
    c.cod = coloresCodigo(c);
    return c;
  }

  /* ---------- Capítulos ---------- */
  const H1_RE = /^#\s+(.*?)\s*$/;
  const NOTA_RE = /^\s*%%.*%%\s*$/;
  const SIN_NUMERO_RE = /^(pr[oó]logo|ep[ií]logo|agradecimientos|interludio|introducci[oó]n|pre[aá]mbulo|dedicatoria|nota (de la |del )?autora?|pr[oó]logo|glosario|ap[eé]ndice|personajes|cronolog[ií]a|fin|prologue|epilogue|acknowledge?ments|interlude|introduction|preface|foreword|afterword|dedication|author.s note|glossary|appendix|characters|timeline|the end)\b/i;
  const ETIQUETA_RE = /^((?:cap[ií]tulo|cap\.|parte|libro|chapter|part|book)\s+[\wáéíóúñ]+)\s*(?:[.:·—–-]\s*)?(.*)$/i;
  // Parte el texto en capítulos (cada «# » empieza uno). Lo que haya antes del primero, si no está vacío, va aparte.
  function capitulos(body) {
    const lines = String(body || '').split('\n');
    const caps = [];
    let cur = { l0: 0, h: null }, code = false;
    lines.forEach((t, i) => {
      if (/^\s*```/.test(t)) code = !code;
      if (!code && H1_RE.test(t) && i > 0) {
        cur.l1 = i; caps.push(cur);
        cur = { l0: i, h: t };
      } else if (i === 0 && H1_RE.test(t)) cur.h = t;
    });
    cur.l1 = lines.length; caps.push(cur);
    let n = 0;
    const out = [];
    // si los capítulos ya llevan «Capítulo N» escrito, los demás títulos (Sinopsis, Prólogo…) no se numeran
    const conEtiqueta = caps.some((c) => c.h && /^#\s+(?:cap[ií]tulo|chapter)\s/i.test(c.h));
    for (const c of caps) {
      c.lines = lines.slice(c.l0, c.l1);
      c.texto = c.lines.join('\n');
      if (!c.h && caps.length > 1 && c.lines.every((l) => !l.trim() || NOTA_RE.test(l))) continue;   // antes del primer capítulo solo hay notas
      if (c.h) {
        let t = c.h.match(H1_RE)[1];
        const sinNum = /\s*\{-\}\s*$/.test(t);
        t = t.replace(/\s*\{-\}\s*$/, '');
        const et = t.match(ETIQUETA_RE);
        c.etiqueta = et ? et[1] : '';
        c.titulo = et ? et[2] : t;
        c.numerado = !sinNum && !et && !conEtiqueta && !SIN_NUMERO_RE.test(t);
        if (c.numerado || /^(cap|chapter)/i.test(c.etiqueta)) c.n = ++n;
      } else c.titulo = '';
      out.push(c);
    }
    return out;
  }
  const UNIDADES = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce',
    'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro',
    'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
  const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  function enLetras(n) {
    if (LANG !== 'es' && n < 100) return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
    if (n < 30) return UNIDADES[n];
    if (n < 100) return DECENAS[Math.floor(n / 10)] + (n % 10 ? ' y ' + UNIDADES[n % 10] : '');
    return String(n);
  }
  function romano(n) {
    const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = '';
    for (const [v, r] of t) while (n >= v) { s += r; n -= v; }
    return s;
  }
  function etiquetaCap(c, modo) {
    if (c.etiqueta) return c.etiqueta;
    if (!c.numerado || !c.n) return '';
    return { cifras: `${say('Chapter')} ${c.n}`, letras: `${say('Chapter')} ${enLetras(c.n)}`, romanos: `${say('Chapter')} ${romano(c.n)}`, solo: String(c.n), nada: '' }[modo] ?? `${say('Chapter')} ${c.n}`;
  }
  // Título del capítulo sin marcas, para el índice y la cabecera de las páginas
  const plano = (s) => String(s || '').replace(/[*=_~`]/g, '').replace(/\$[^$]*\$/g, '').trim();

  /* ---------- Palabras ---------- */
  function contarPalabras(text) {
    const limpio = String(text || '').split('\n').filter((l) => !/^\s*%%.*%%\s*$/.test(l) && !/^\s*!\[/.test(l) && !/^\s*```/.test(l)).join('\n')
      .replace(/\{-\}/g, '');
    const m = limpio.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
    return m ? m.length : 0;
  }

  /* ---------- Rayas de diálogo e incisos ----------
     «- Hola - dijo ella - . ¿Vienes?»  →  «—Hola —dijo ella—. ¿Vienes?»
     Un guion al principio de la línea abre el diálogo; dentro, el guion con un espacio delante abre un inciso y el
     siguiente lo cierra (pegado a la palabra). Los guiones entre letras (franco-alemán, A-Ahí) se quedan. */
  function rayas(s) {
    s = String(s);
    if (!/[-–—]/.test(s) || /^\s*[-–—*]\s*\[[ xX]\]/.test(s)) return s;
    let out = '', i = 0, open = false;
    const m0 = s.match(/^(\s*)(?:--|[-–—])(?![-–—>])\s*/);
    if (m0 && !/^\s*[-–—]\s*\[[ xX]\]/.test(s)) { out = m0[1] + '—'; i = m0[0].length; }
    for (; i < s.length; i++) {
      let c = s[i];
      const prev = s[i - 1] || ' ';
      if (c === '-' && s[i + 1] === '-' && s[i + 2] !== '-' && prev !== '-') { c = '—'; i++; }   // -- → —
      if (c !== '-' && c !== '–' && c !== '—') { out += c; continue; }
      const next = s[i + 1];
      if (c === '-' && (next === '>' || prev === '<' || prev === '-' || next === '-')) { out += c; continue; }   // -> <- ---
      const sp = /\s/.test(prev), sn = next === undefined || /\s/.test(next);
      if (!sp && !sn && c !== '—') { out += c; continue; }   // guion entre letras o cifras: se queda
      if (!open) {
        if (sp || c === '—') {   // abre el inciso: la raya va pegada a lo que sigue
          out += '—';
          while (/\s/.test(s[i + 1] || '') && s[i + 2] !== undefined) i++;
          open = true;
          continue;
        }
        out += c; continue;
      }
      out = out.replace(/\s+$/, '') + '—';   // cierra el inciso, pegada a lo anterior
      open = false;
      while (/\s/.test(s[i + 1] || '') && /[.,;:…)»”?!]/.test(s[i + 2] || '')) i++;   // «ella— .» → «ella—.»
    }
    return out;
  }

  /* ---------- Partir palabras en sílabas (para justificar sin calles) ----------
     Chromium en Linux no trae diccionarios de guiones: se ponen guiones blandos (U+00AD) en los cortes
     entre consonantes siguiendo las reglas del español. No se corta entre vocales ni se deja una sola letra. */
  const V = 'aeiouáéíóúüAEIOUÁÉÍÓÚÜ';
  const INSEP = new Set(['pr', 'pl', 'br', 'bl', 'fr', 'fl', 'tr', 'dr', 'cr', 'cl', 'gr', 'gl', 'kr', 'kl', 'ch', 'll', 'rr']);
  const esV = (w, i) => V.includes(w[i]) || (/[yY]/.test(w[i]) && !V.includes(w[i + 1] || 'x') && i > 0);
  function silabas(w) {
    if (w.length < 6 || /[^a-záéíóúüñA-ZÁÉÍÓÚÜÑ]/.test(w)) return w;
    const cortes = [];
    let i = 0;
    while (i < w.length && !esV(w, i)) i++;
    for (; i < w.length;) {
      while (i < w.length && esV(w, i)) i++;   // núcleo vocálico
      let j = i;
      while (j < w.length && !esV(w, j)) j++;   // consonantes hasta la siguiente vocal
      if (j >= w.length) break;
      const cons = w.slice(i, j).toLowerCase(), n = cons.length;
      let k;   // dónde cortar dentro del grupo de consonantes
      if (n === 1) k = 0;
      else if (n === 2) k = INSEP.has(cons) ? 0 : 1;
      else if (n === 3) k = INSEP.has(cons.slice(1)) ? 1 : 2;
      else k = INSEP.has(cons.slice(2)) ? 2 : 3;
      const p = i + k;
      if (p >= 2 && w.length - p >= 2) cortes.push(p);
      i = j;
    }
    if (!cortes.length) return w;
    let r = '', a = 0;
    for (const p of cortes) { r += w.slice(a, p) + '\u00ad'; a = p; }
    return r + w.slice(a);
  }
  // Solo en el texto normal: no dentro de fórmulas, código, enlaces ni rutas de fotos
  function silabear(s) {
    return String(s).split(/(\$[^$]*\$|`[^`]*`|https?:\/\/\S+|!\[[^\]]*\]\([^)]*\)|\[[^\]]*\]\([^)]*\))/).map((p, k) =>
      k % 2 ? p : p.replace(/[a-záéíóúüñA-ZÁÉÍÓÚÜÑ]{6,}/g, silabas)).join('');
  }

  /* ---------- Texto en línea ---------- */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function math(tex, display) {
    try { if (window.katex) return window.katex.renderToString(tex, { throwOnError: false, displayMode: display, output: 'html' }); } catch { /* sigue */ }
    return esc(tex);
  }
  let SILABEAR = true;
  function inline(s, guiones = true) {
    const keep = [];
    const ph = (html) => { keep.push(html); return `\u0000${keep.length - 1}\u0000`; };
    s = String(s).replace(/`([^`]+)`/g, (_m, c) => ph(`<code>${esc(c)}</code>`))
      .replace(/\$\$([^$\n]+?)\$\$/g, (_m, t) => ph(`<span class="mate grande">${math(t.trim(), true)}</span>`))
      .replace(/\$(?=\S)([^$\n]*?\S)\$/g, (_m, t) => ph(`<span class="mate">${math(t, false)}</span>`));
    if (guiones) s = rayas(s);
    if (SILABEAR && guiones) s = silabear(s);
    let h = esc(s);
    h = h.replace(/==([^=]+)==/g, '<mark>$1</mark>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^\w*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/(^|[^\w])_([^_\s][^_]*)_/g, '$1<i>$2</i>')
      .replace(/~~([^~]+)~~/g, '<s>$1</s>')
      .replace(/(^|\s)(-&gt;|=&gt;)(\s|$)/g, '$1<span class="flecha">→</span>$3')
      .replace(/&lt;-(\s|$)/g, '<span class="flecha">←</span>$1')
      .replace(/\u0000(\d+)\u0000/g, (_m, n) => keep[n]);
    return h;
  }

  /* ---------- Del texto de un capítulo a bloques (data-l = línea dentro del capítulo) ---------- */
  const IMG_RE = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
  const ESCENA_RE = /^\s*(\*\s*\*\s*\*[\s*]*|-{3,}|_{3,}|⁂|❦|✦|#\s*#\s*#)\s*$/;
    const SALTO_RE = /^\s*%%\s*salto\s*%%\s*$/i;
  // Marcadores: una línea en el texto; el marcador sale en la página donde cae esa línea
  //   %% marcador <canto|arriba|abajo> <posición 0-100> <color> [texto o símbolo] %%
  const MARCADOR_RE = /^\s*%%\s*marcador\s+(canto|arriba|abajo)\s+(\d{1,3}(?:\.\d+)?)%?\s+(#[0-9a-f]{6}|[a-zñ]+)(?:\s+(.*?))?\s*%%\s*$/i;
  const COLORES_MARCA = { amarillo: '#ffd84d', naranja: '#ff9f4a', rosa: '#ff7eb0', lila: '#b08cff', azul: '#5fb4ff', verde: '#6fd38a', rojo: '#ff5f5f', gris: '#a9a9b2' };
  const colorMarca = (c) => COLORES_MARCA[String(c).toLowerCase()] || (isHex(c) ? c : COLORES_MARCA.amarillo);
  function leerMarca(t) {
    const m = String(t).match(MARCADOR_RE);
    return m && { lado: m[1].toLowerCase(), pos: Math.max(0, Math.min(100, +m[2])) / 100, color: m[3].toLowerCase(), texto: (m[4] || '').trim() };
  }
  const lineaMarca = (m) => `%% marcador ${m.lado} ${Math.round(m.pos * 1000) / 10} ${m.color}${m.texto ? ' ' + m.texto.replace(/%%/g, '%') : ''} %%`;

  let CTX = null;   // { cfg, url, ratio, cap }
  function renderFlujo(lines, ctx) {
    CTX = ctx;
    const c = ctx.cfg;
    G = c.g;
    SILABEAR = c.silabear !== 'no';
    COLOREAR = c['colorear-codigo'] !== 'no';
    AJUSTAR_TABLAS = c['ajustar-tablas'] !== 'no';
    RAMAS = [c.titulos, c.tapa, mix(c.acento, c.tinta, 0.5), mix(c.titulos, c.tapa, 0.5), mix(c.acento, c.titulos, 0.6)];
    CUENTA = { ...(ctx.cuenta || {}) };
    return renderLines(lines.map((t, i) => ({ t, i })), true);
  }
  // primero: el siguiente párrafo va sin sangría (tras un título, un cambio de escena…)
  function renderLines(lines, raiz = false) {
    const out = [];
    let i = 0, primero = true, capitular = false;
    const c = CTX.cfg;
    while (i < lines.length) {
      const { t, i: li } = lines[i];
      const ind = (t.match(/^\s*/)[0].replace(/\t/g, '  ').length / 2) | 0;
      const s = t.trim();
      const dl = ` data-l="${li}"`;
      const pad = dl + (ind && !raiz ? ` style="margin-left:${ind * G}px"` : '');
      let m;
      if (!s) { i++; continue; }   // las líneas en blanco no ocupan sitio: cada línea es un párrafo
      if (SALTO_RE.test(s)) { out.push(`<div class="salto"${dl}></div>`); primero = true; i++; continue; }
      if (MARCADOR_RE.test(s)) { out.push(`<div class="ancla"${dl}></div>`); i++; continue; }
      if (NOTA_RE.test(s)) { i++; continue; }   // %% nota para ti %%: no se imprime
      if (raiz && H1_RE.test(s) && CTX.cap?.h) {   // título del capítulo (con su número y, si sigue, un ## subtítulo)
        const cap = CTX.cap;
        const et = etiquetaCap(cap, c['numero-capitulo']);
        let sub = '';
        let j = i + 1;
        while (j < lines.length && !lines[j].t.trim()) j++;
        if (j < lines.length && /^##\s+/.test(lines[j].t.trim())) { sub = lines[j].t.trim().replace(/^##\s+/, ''); i = j; }
        out.push(`<header class="cap-cab snap"${dl}>${et ? `<div class="cap-num">${esc(et)}</div>` : ''}` +
          (cap.titulo ? `<h1>${inline(cap.titulo, false)}</h1>` : '') + (sub ? `<div class="cap-sub">${inline(sub, false)}</div>` : '') +
          `<div class="cap-orn"></div></header>`);
        i++; primero = true; capitular = c.capitular !== 'no';
        continue;
      }
      if ((m = s.match(/^:::\s*(mapa|arbol|árbol|flujo|flujov|flujoh|flujoc)\b\s*(.*)$/i))) {
        const inner = [];
        i++;
        while (i < lines.length && !/^\s*:::\s*$/.test(lines[i].t)) inner.push(lines[i++].t);
        i++;
        const tb = tipoBloque(m[1]);
        if (tb === 'flujoc') out.push(flujoCHTML(m[2].trim(), inner, pad));
        else if (tb.startsWith('flujo')) out.push(flujoHTML(tb === 'flujoh' ? 'h' : 'v', m[2].trim(), inner, pad));
        else out.push(mapaHTML(tb === 'mapa' ? 'mapa' : 'arbol', m[2].trim(), inner, pad));
        primero = false; continue;
      }
      if (i + 1 < lines.length && /^\s*[├└]/.test(lines[i + 1].t) && !/^[#>|!:`$-]/.test(s)) {
        const inner = [t];
        i++;
        while (i < lines.length && /^\s*[│├└]/.test(lines[i].t)) inner.push(lines[i++].t);
        out.push(mapaHTML('arbol', '', inner, pad));
        continue;
      }
      if ((m = s.match(/^:::\s*([\wáéíóúñÁÉÍÓÚÑ]+)(\+?)\s*(.*)$/)) && BLOQUES[tipoBloque(m[1])]) {
        const inner = [];
        i++;
        while (i < lines.length && !/^\s*:::\s*$/.test(lines[i].t)) inner.push(lines[i++]);
        i++;
        out.push(bloque(tipoBloque(m[1]), m[3].replace(/^[:·\-–—]\s*/, ''), inner, pad, !!m[2]));
        primero = /^(epigrafe|centro)$/.test(tipoBloque(m[1])); continue;
      }
      if (/^:::\s*$/.test(s)) { i++; continue; }
      if (/^```/.test(s)) {
        const lang = s.slice(3).trim().toLowerCase();
        const code = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i].t)) code.push(lines[i++].t);
        i++;
        const src = code.join('\n');
        out.push(`<pre class="codigo snap"${pad}>${src ? (COLOREAR ? colorear(src, lang) : esc(src)) : ' '}</pre>`);
        continue;
      }
      if (/^\$\$/.test(s)) {
        let tex = s.slice(2);
        if (/\$\$$/.test(tex) && tex.length >= 2) { tex = tex.slice(0, -2); i++; }
        else {
          i++;
          while (i < lines.length && !/\$\$\s*$/.test(lines[i].t)) tex += '\n' + lines[i++].t;
          if (i < lines.length) tex += '\n' + lines[i++].t.replace(/\$\$\s*$/, '');
        }
        out.push(`<div class="formula snap"${pad}>${math(tex.trim(), true)}</div>`);
        continue;
      }
      if (/^\|/.test(s)) {
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i].t)) rows.push(lines[i++].t.trim());
        out.push(tabla(rows, pad));
        continue;
      }
      if (/^>\s?/.test(s)) {                        // > carta, nota o texto insertado (cursiva, con sangría)
        const grp = [];
        const l0 = li;
        while (i < lines.length && (/^\s*>\s?/.test(lines[i].t) || (!lines[i].t.trim() && /^\s*>/.test(lines[i + 1]?.t || '')))) {
          if (lines[i].t.trim()) grp.push(inline(lines[i].t.trim().replace(/^>\s?/, '')));
          i++;
        }
        out.push(`<div class="carta snap" data-l="${l0}">${grp.map((g) => `<p>${g || '&nbsp;'}</p>`).join('')}</div>`);
        primero = true; continue;
      }
      if (/^!!\s/.test(s)) {
        const grp = [];
        while (i < lines.length && /^\s*!!\s/.test(lines[i].t)) { grp.push(inline(lines[i].t.trim().slice(3))); i++; }
        out.push(`<div class="importante snap"${pad}>${grp.map((g) => `<p>${g}</p>`).join('')}</div>`);
        continue;
      }
      const im = s.match(IMG_RE);
      if (im) { out.push(fotoHTML(im, li)); i++; continue; }
      i++;
      if (ESCENA_RE.test(s)) { out.push(`<div class="escena"${dl}>${esc(c.escena || '')}</div>`); primero = true; continue; }
      if ((m = s.match(/^(#{2,3})\s+(.*)$/))) { out.push(`<h${m[1].length} class="snap"${dl}>${inline(m[2], false)}</h${m[1].length}>`); primero = true; continue; }
      if ((m = s.match(/^#\s+(.*)$/))) { out.push(`<h2 class="snap"${dl}>${inline(m[1], false)}</h2>`); primero = true; continue; }
      if ((m = s.match(/^(?:[-*]\s+)?\[( |x|X)\]\s*(.*)$/))) {
        const on = m[1] !== ' ';
        out.push(`<div class="tarea${on ? ' hecha' : ''}"${pad}><span class="caja"></span><span>${inline(m[2])}</span></div>`);
        continue;
      }
      if ((m = s.match(/^[*•+]\s+(.*)$/))) { out.push(`<div class="vineta"${pad}><span class="bola">${ind % 2 ? '◦' : '•'}</span><span>${inline(m[1])}</span></div>`); continue; }
      if ((m = s.match(/^(\d+)[.)]\s+(.*)$/))) { out.push(`<div class="vineta numerada"${pad}><span class="bola">${m[1]}.</span><span>${inline(m[2])}</span></div>`); continue; }
      if ((m = s.match(/^(?:=>|->)\s*(.*)$/))) { out.push(`<div class="vineta flechita"${pad}><span class="bola">→</span><span>${inline(m[1])}</span></div>`); continue; }
      // párrafo de la novela (un diálogo si empieza por guion o raya)
      const dlg = /^(?:--|[-–—])(?![-–—>])/.test(s);
      const cls = [dlg ? 'dialogo' : '', primero ? 'primero' : '', capitular && primero && !dlg ? 'capitular' : ''].filter(Boolean).join(' ');
      // la raya del diálogo cuelga a la izquierda y todo el texto va alineado detrás de ella
      const html = dlg ? inline(s).replace(/^((?:<[^>]+>)*)—/, '$1<span class="raya-dl">—</span>') : inline(s);
      out.push(`<p${cls ? ` class="${cls}"` : ''}${dl}>${html}</p>`);
      primero = false; capitular = false;
    }
    return out.join('');
  }
  // Foto en su sitio del texto: entera, centrada, sin pasar de la página. ![pie|50%](foto) = la mitad del ancho
  function fotoHTML(im, li) {
    const c = CTX.cfg;
    const t2 = im[1].match(/^(.*?)\s*\|\s*(\d{1,3})\s*%?\s*$/);
    const alt = t2 ? t2[1] : im[1], tam = t2 ? Math.max(10, Math.min(100, +t2[2])) / 100 : null;
    const url = CTX.url(im[2]);
    const r = CTX.ratio(url) || 4 / 3;
    const cap = alt ? G : 0;
    let w = c.W * (tam || 1), h = w / r;
    const maxH = c.H * (tam ? 0.92 : 0.6) - cap;
    if (h > maxH) { h = maxH; w = h * r; }
    const alto = Math.ceil((h + cap + G * 0.5) / G) * G;
    return `<figure class="foto" data-l="${li}" style="height:${alto}px"><img src="${esc(url)}" style="width:${w.toFixed(1)}px;height:${h.toFixed(1)}px" draggable="false">` +
      (alt ? `<figcaption>${inline(alt, false)}</figcaption>` : '') + `</figure>`;
  }

  // Bloques :::tipo Título … ::: (de los apuntes, y los de novela: epígrafe, centrado, carta)
  const BLOQUES = {
    epigrafe: { nombre: say('Epigraph') }, centro: { nombre: say('Centred') }, carta: { nombre: say('Letter') }, poema: { nombre: say('Poem') },
    nota: { nombre: say('Note'), icono: '✎' },
    ejercicio: { nombre: say('Exercise'), icono: '✎', num: true },
    ejemplo: { nombre: say('Example'), icono: '◆', num: true },
    solucion: { nombre: say('Solution'), icono: '✓' },
    definicion: { nombre: say('Definition'), icono: '❖' },
    concepto: { nombre: say('Concept'), icono: '✦' },
    resumen: { nombre: say('Summary'), icono: '≡' },
    conclusion: { nombre: say('Conclusion'), icono: '∴' },
    q: { nombre: say('Question'), icono: '?', num: true },
    hip: { nombre: say('Hypothesis'), icono: 'Ⓗ', num: true },
    sup: { nombre: say('Assumption'), icono: 'Ⓢ', num: true },
    quote: { nombre: say('Quote'), icono: '❝' },
    cita: { nombre: say('Quote'), icono: '❝' },
    teorema: { nombre: say('Theorem'), icono: '★', num: true },
    pros: { nombre: 'Pros', icono: '✔' },
    contras: { nombre: say('Cons'), icono: '✘' },
    limitaciones: { nombre: say('Limitations'), icono: '⚠' },
  };
  let CUENTA = {};
  const ALIAS_BLOQUE = { hipotesis: 'hip', supuesto: 'sup', supuestos: 'sup', conclusiones: 'conclusion', pregunta: 'q', preguntas: 'q', centrado: 'centro', poesia: 'poema', verso: 'poema', versos: 'poema' };
  const tipoBloque = (t) => { const k = String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return ALIAS_BLOQUE[k] || k; };
  function bloque(tipo, titulo, inner, pad, cont = false) {
    const B = BLOQUES[tipo];
    while (inner.length && !inner[inner.length - 1].t.trim()) inner.pop();
    const lineas = (cls) => inner.filter((l) => l.t.trim()).map((l) => `<p class="${cls}" data-l="${l.i}">${inline(l.t.trim())}</p>`).join('');
    if (tipo === 'epigrafe') {   // cita al principio: a la derecha, en cursiva, y el autor en versalitas
      return `<div class="epigrafe snap"${pad}>${lineas('ep-txt')}${titulo.trim() ? `<div class="ep-autor">${inline(titulo.trim(), false)}</div>` : ''}</div>`;
    }
    if (tipo === 'centro' || tipo === 'poema') {   // líneas centradas (o versos), sin sangría ni justificar
      return `<div class="${tipo === 'poema' ? 'poema' : 'centro'} snap"${pad}>${titulo.trim() ? `<div class="ct-tit">${inline(titulo.trim(), false)}</div>` : ''}${lineas('ct-l')}</div>`;
    }
    if (tipo === 'carta') {
      return `<div class="carta snap"${pad}>${titulo.trim() ? `<p class="carta-enc">${inline(titulo.trim())}</p>` : ''}${lineas('')}</div>`;
    }
    let n = '';
    if (B.num) n = ' ' + (cont ? CUENTA[tipo] || 1 : (CUENTA[tipo] = (CUENTA[tipo] || 0) + 1));
    else if (tipo === 'solucion' && CUENTA.ejercicio) n = ' ' + CUENTA.ejercicio;
    if (cont) n += ' (cont.)';
    if (tipo === 'q') {
      let preg = titulo.trim();
      if (!preg && !cont) { const k = inner.findIndex((l) => l.t.trim()); if (k >= 0) { preg = inner[k].t.trim(); inner = inner.slice(k + 1); } }
      while (inner.length && !inner[0].t.trim()) inner = inner.slice(1);
      return `<div class="bloque b-q snap"${pad}><div class="q-preg"><span class="q-n">P${n.trim()}</span><span class="q-txt">${inline(preg) || '…'}</span></div>` +
        (inner.length ? `<div class="q-resp"><span class="q-n r">R</span><div class="b-cuerpo">${renderLines(inner)}</div></div>` : '') + `</div>`;
    }
    if (tipo === 'quote' || tipo === 'cita') {
      return `<div class="bloque b-quote snap"${pad}><span class="q-comillas">“</span><div class="b-cuerpo">${renderLines(inner)}</div>` +
        (titulo.trim() ? `<div class="q-autor">— ${inline(titulo.trim())}</div>` : '') + `</div>`;
    }
    return `<div class="bloque b-${tipo} snap"${pad}><div class="b-tit"><span class="b-etq">${B.icono || ''} ${B.nombre}${n}</span>` +
      (titulo.trim() ? `<span class="b-nombre">${inline(titulo.trim())}</span>` : '') +
      `</div><div class="b-cuerpo">${renderLines(inner)}</div></div>`;
  }
  function contarBloques(text, acc = {}) {
    for (const [, t, cont] of String(text).matchAll(/^\s*:::\s*([\wáéíóúñÁÉÍÓÚÑ]+)(\+?)/gm)) {
      if (cont) continue;
      const k = tipoBloque(t);
      if (BLOQUES[k]?.num) acc[k] = (acc[k] || 0) + 1;
    }
    return acc;
  }

  // ---------- Resaltado de sintaxis sencillo (los colores salen de la paleta de la libreta) ----------
  let COLOREAR = true, AJUSTAR_TABLAS = true, RAMAS = [], FOTOS_LINEA = [];

  // ---------- Mini mapas mentales y árboles ----------
  // Admite lista con sangría (- hijo, dos espacios por nivel) o árbol dibujado con ├─ │ └─
  function parseArbol(raiz, lines, flujo = false) {
    const roots = [], stack = [];
    let last = null;
    const add = (level, t) => {
      const n = { t: t.trim(), hijos: [] };
      level = Math.min(level, stack.length);
      if (level === 0) roots.push(n); else stack[level - 1].hijos.push(n);
      stack.length = level; stack.push(n); last = n;
    };
    if (raiz) add(0, raiz);
    const base = raiz ? 1 : 0;
    const caja = lines.some((l) => /[├└]/.test(l));
    for (const raw of lines) {
      if (!raw.trim()) continue;
      if (caja) {
        const k = raw.search(/[├└]/);
        if (k >= 0) { add(base + Math.floor(k / 2) + 1, raw.slice(k + 1).replace(/^[─—\-]+\s*/, '')); continue; }
        if (/^\s*│/.test(raw) || (/^\s/.test(raw) && last)) { if (last) last.t += ' ' + raw.replace(/^[│\s]+/, '').trim(); continue; }
        add(base, raw); continue;
      }
      const ind = Math.floor(raw.match(/^\s*/)[0].replace(/\t/g, '  ').length / 2);
      const bullet = /^\s*([-*•+]|\d+[.)])\s+/.test(raw);
      const txt = raw.replace(/^\s*([-*•+]|\d+[.)])?\s*/, '');
      add(base + ind + (bullet && !raiz && !flujo ? 1 : 0) + (raiz && !bullet && ind === 0 ? 1 : 0), txt);   // en un flujo, la viñeta no baja de nivel
    }
    return roots;
  }
  function nodosHTML(nodos, nivel, rama) {
    return `<ul>${nodos.map((n, k) => {
      const color = nivel === 1 ? RAMAS[k % RAMAS.length] : rama;
      const st = nivel === 1 ? ` style="--rama:${color}"` : '';
      return `<li${st}><span class="nodo n${Math.min(nivel, 3)}">${inline(n.t)}</span>${n.hijos.length ? nodosHTML(n.hijos, nivel + 1, color) : ''}</li>`;
    }).join('')}</ul>`;
  }
  // Diagrama de flujo: cajas iguales; los del mismo nivel van seguidos, los hijos salen como ramas
  function flujoHTML(dir, titulo, lines, pad) {
    const roots = parseArbol('', lines, true);
    if (!roots.length) return '';
    const caja = (n) => `<div class="fl-caja">${inline(n.t)}</div>`;
    // sigue = después viene otro paso: las ramas se vuelven a juntar antes de la flecha
    const nodo = (n, sigue) => caja(n) + (n.hijos.length === 1
      ? `<div class="fl-flecha"></div>${nodo(n.hijos[0], sigue)}`
      : n.hijos.length ? `<div class="fl-linea"></div><div class="fl-ramas${sigue ? ' une' : ''}">${n.hijos.map((h) =>
        `<div class="fl-rama">${nodo(h, false)}${sigue ? '<div class="fl-baja"></div><span class="fl-cierre"></span>' : ''}</div>`).join('')}</div>` : '');
    const seq = roots.map((r, k) => `<div class="fl-paso">${nodo(r, k < roots.length - 1)}</div>`).join('<div class="fl-flecha"></div>');
    return `<div class="mm flujo flujo${dir} snap"${pad}>${titulo ? `<div class="fl-tit">${inline(titulo)}</div>` : ''}<div class="fl-seq">${seq}</div></div>`;
  }
  // Flujo circular: los pasos, en orden, en un anillo con flechas curvas; el último vuelve al primero.
  // Lo sangrado no hace ramas: cuenta como un paso más. El título va en el centro del círculo.
  function flujoCHTML(titulo, lines, pad) {
    const pasos = [];
    const aplanar = (ns) => ns.forEach((n) => { pasos.push(n.t); aplanar(n.hijos); });
    aplanar(parseArbol('', lines, true));
    if (!pasos.length) return '';
    return `<div class="mm flujo flujoc snap"${pad}><div class="fc-anillo"><svg class="fc-flechas"></svg>` +
      pasos.map((t) => `<div class="fl-caja">${inline(t)}</div>`).join('') +
      (titulo ? `<div class="fc-centro">${inline(titulo)}</div>` : '') + '</div></div>';
  }
  // Coloca las cajas en el círculo más pequeño en el que no se tocan y dibuja los arcos entre ellas.
  // Se prueban primero las cajas más anchas (menos renglones); si el círculo no cabe a lo ancho, se aplasta
  // en un óvalo más alto que ancho (abajo hay sitio). Solo si ni así cabe, se estrechan las cajas o baja la letra
  function anilloFlujo(el) {
    const an = el.querySelector('.fc-anillo'), svg = an.querySelector('.fc-flechas'), cen = an.querySelector('.fc-centro');
    const cs = [...an.querySelectorAll('.fl-caja')], n = cs.length;
    const HUECO = 26, M = 4, EXTRA = 12;   // aire entre cajas vecinas (sitio para la flecha), margen y holgura
    const disponible = el.clientWidth;
    const ang = (k) => -Math.PI / 2 + (2 * Math.PI * k) / n;
    const montar = (W) => {
      cs.forEach((c) => { c.style.height = ''; c.style.width = W + 'px'; });
      const H = Math.max(...cs.map((c) => c.offsetHeight));
      cs.forEach((c) => (c.style.height = H + 'px'));
      const choca = (rx, ry) => {
        for (let k = 0; k < n; k++) {
          const a = ang(k), b = ang((k + 1) % n);
          const dx = Math.abs(rx * (Math.cos(a) - Math.cos(b))), dy = Math.abs(ry * (Math.sin(a) - Math.sin(b)));
          if (Math.max(dx - W, dy - H) < HUECO) return true;
        }
        return false;
      };
      const maxRx = (disponible - W - 2 * M - EXTRA) / 2;
      let rx, ry;
      if (n === 1) rx = ry = H * 1.1;
      else {
        let R = H; while (choca(R, R) && R < 4000) R += 2;
        if (R <= maxRx) rx = ry = R;
        else {   // óvalo: el ancho que haya, y lo que falte, a lo alto
          rx = Math.max(maxRx, 1); ry = rx;
          while (choca(rx, ry) && ry < rx * 3 + H * n) ry += 2;
        }
      }
      if (cen) {   // que el título quepa dentro del anillo
        const libre = () => Math.min(rx, ry) - Math.hypot(W, H) / 2 - 6;
        const caber = () => (cen.style.maxWidth = Math.max(libre() * 2, W) + 'px');
        caber();
        while (Math.hypot(cen.offsetWidth, cen.offsetHeight) / 2 > libre() && ry < 4000) { if (rx < maxRx) rx += 2; ry += 2; caber(); }
      }
      const ancho = 2 * rx + W + 2 * M + EXTRA, alto = 2 * ry + H + 2 * M;
      // bien: cabe a lo ancho y el óvalo no queda demasiado estirado
      return { W, H, rx, ry, ancho, alto, cabe: ancho <= disponible + 0.5, bien: ancho <= disponible + 0.5 && ry <= rx * 1.7 };
    };
    // de la caja más ancha a la más estrecha: la primera que dé un anillo bien proporcionado
    const elegir = () => {
      cs.forEach((c) => { c.style.height = ''; c.style.width = 'max-content'; });
      const em = parseFloat(getComputedStyle(cs[0]).fontSize) || 14;
      const anchos = [];
      for (let W = Math.min(Math.max(...cs.map((c) => c.offsetWidth)) + 2, em * 13); W >= em * 5; W *= 0.92) anchos.push(W);
      if (!anchos.length) anchos.push(em * 5);
      let cabe = null;
      for (const W of anchos) {
        const L = montar(W);
        if (L.bien) return L;
        if (L.cabe && !cabe) cabe = W;
      }
      return cabe ? montar(cabe) : null;
    };
    el.style.removeProperty('--xm');
    let L = elegir();
    for (let k = 0.92; !L && k >= 0.55; k -= 0.06) { el.style.setProperty('--xm', k.toFixed(2)); L = elegir(); }
    if (!L) { cs.forEach((c) => (c.style.width = '')); L = montar(cs[0].offsetWidth); }
    const { W, H, rx, ry, ancho, alto } = L;
    const cx = ancho / 2, cy = alto / 2;
    an.style.width = ancho + 'px'; an.style.height = alto + 'px';
    const pt = (a) => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
    cs.forEach((c, k) => { const [x, y] = pt(ang(k)); c.style.left = x - W / 2 + 'px'; c.style.top = y - H / 2 + 'px'; });
    // arcos: salen del borde de una caja y llegan al de la siguiente
    const fuera = (a, k) => { const [x, y] = pt(a), [x0, y0] = pt(ang(k)); return Math.abs(x - x0) > W / 2 + 3 || Math.abs(y - y0) > H / 2 + 3; };
    const paso = 0.002, f = (v) => v.toFixed(1);
    let d = '', puntas = '';
    const lazo = n === 1;
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      let a = ang(k), b = lazo ? ang(k) + 2 * Math.PI : ang(k) + (2 * Math.PI) / n;
      while (a < b && !fuera(a, k)) a += paso;
      while (b > a && !fuera(b, j)) b -= paso;
      if (b - a < 0.02) continue;
      const [x1, y1] = pt(a), [x2, y2] = pt(b);
      d += `M${f(x1)} ${f(y1)}A${f(rx)} ${f(ry)} 0 ${lazo ? 1 : 0} 1 ${f(x2)} ${f(y2)}`;
      // punta: triángulo en la dirección del giro (sentido horario), tangente a la elipse
      let tx = -rx * Math.sin(b), ty = ry * Math.cos(b);
      const t = Math.hypot(tx, ty) || 1; tx /= t; ty /= t;
      const nx = -ty, ny = tx, L2 = 7, A = 4;
      puntas += `<path class="fc-punta" d="M${f(x2 + tx)} ${f(y2 + ty)}L${f(x2 - tx * L2 + nx * A)} ${f(y2 - ty * L2 + ny * A)}L${f(x2 - tx * L2 - nx * A)} ${f(y2 - ty * L2 - ny * A)}Z"/>`;
    }
    svg.setAttribute('width', ancho); svg.setAttribute('height', alto);
    svg.setAttribute('viewBox', `0 0 ${f(ancho)} ${f(alto)}`);
    svg.innerHTML = `<path class="fc-arco" d="${d}"/>` + puntas;
  }

  // Todas las cajas de un flujo, del mismo alto (el de la más alta)
  // Ancho: el que pida el texto más largo (en una línea, hasta ~24 letras de ancho), igual para todas;
  // si así no cabe en la hoja, se estrechan (el texto pasa a dos líneas) y, como último recurso, baja la letra
  function igualarCajas(el) {
    const cs = [...el.querySelectorAll('.fl-caja')];
    if (!cs.length) return;
    const fits = () => el.scrollWidth <= el.clientWidth + 1;
    const medir = () => {
      cs.forEach((c) => { c.style.height = ''; c.style.width = 'max-content'; });
      const em = parseFloat(getComputedStyle(cs[0]).fontSize) || 14;
      const nat = Math.max(...cs.map((c) => c.offsetWidth));
      return { em, W: Math.min(nat + 2, em * 24) };
    };
    const poner = (W) => cs.forEach((c) => (c.style.width = W + 'px'));
    el.style.removeProperty('--xm');
    let { em, W } = medir();
    const minW = () => em * 5;
    poner(W);
    while (!fits() && W > minW()) { W = Math.max(minW(), W * 0.93); poner(W); }
    for (let k = 0.92; !fits() && k >= 0.55; k -= 0.06) {   // ni estrechas caben: letra más pequeña
      el.style.setProperty('--xm', k.toFixed(2));
      ({ em, W } = medir());
      poner(W);
      while (!fits() && W > minW()) { W = Math.max(minW(), W * 0.93); poner(W); }
    }
    const h = Math.max(...cs.map((c) => c.offsetHeight));
    cs.forEach((c) => (c.style.height = h + 'px'));
  }
  function mapaHTML(tipo, raiz, lines, pad) {
    const roots = parseArbol(raiz, lines);
    if (!roots.length) return '';
    const cuerpo = roots.map((r) => tipo === 'mapa'
      ? `<div class="mm-raiz"><span class="nodo n0">${inline(r.t)}</span>${r.hijos.length ? nodosHTML(r.hijos, 1, '') : ''}</div>`
      : `<ul><li><span class="nodo n0">${inline(r.t)}</span>${r.hijos.length ? nodosHTML(r.hijos, 1, '') : ''}</li></ul>`).join('');
    return `<div class="mm ${tipo} snap"${pad}>${cuerpo}</div>`;
  }
  // Mapas que no caben a lo ancho: letra más pequeña
  function ajustarMapa(el) {
    el.style.removeProperty('--xm');
    for (let k = 0.92; k >= 0.55 && el.scrollWidth > el.clientWidth + 1; k -= 0.06) el.style.setProperty('--xm', k.toFixed(2));
  }
  const PALABRAS = new Set(('def class return if elif else for while in import from as with try except finally raise lambda yield None True False and or not pass ' +
    'break continue global nonlocal is async await function const let var do switch case new this extends export default catch throw typeof instanceof ' +
    'null undefined true false of int float double char void bool boolean long short unsigned signed struct enum typedef static public private protected ' +
    'final include define namespace using std nullptr NULL virtual override template typename auto fn mut impl pub use match loop where trait self Self ' +
    'func package go defer chan map type interface end then local elseif repeat until begin SELECT FROM WHERE AND OR INSERT INTO VALUES UPDATE SET DELETE ' +
    'CREATE TABLE JOIN ON GROUP BY ORDER LIMIT AS NOT NULL PRIMARY KEY select from where insert into values update set delete create table join group order limit print').split(' '));
  function colorear(src, lang) {
    const hash = /^(py|python|sh|bash|zsh|r|yaml|yml|ruby|rb|toml|make|dockerfile|perl)$/.test(lang);
    const pct = /^(matlab|octave|m|tex|latex|erlang)$/.test(lang);
    const dash = /^(sql|lua|haskell|hs|ada)$/.test(lang);
    const com = hash ? '#[^\\n]*' : pct ? '%[^\\n]*' : dash ? '--[^\\n]*' : lang ? '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/' : '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/|(?<![\\w$])#[^\\n]*';
    const re = new RegExp(`(${com})|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|(\\b\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?\\b|\\b0x[\\da-f]+\\b)|([A-Za-z_$][\\w$]*)(?=\\s*\\()|([A-Za-z_$][\\w$]*)|(@[\\w.]+)`, 'gi');
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      const t = esc(m[0]);
      if (m[1]) out += `<span class="c-com">${t}</span>`;
      else if (m[2]) out += `<span class="c-str">${t}</span>`;
      else if (m[3]) out += `<span class="c-num">${t}</span>`;
      else if (m[4]) out += PALABRAS.has(m[4]) ? `<span class="c-kw">${t}</span>` : `<span class="c-fn">${t}</span>`;
      else if (m[5]) out += PALABRAS.has(m[5]) ? `<span class="c-kw">${t}</span>` : t;
      else if (m[6]) out += `<span class="c-dec">${t}</span>`;
      else out += t;
      last = re.lastIndex;
    }
    return out + esc(src.slice(last));
  }
  // Colores de código a juego con la libreta, para cada estilo
  function coloresCodigo(c) {
    const p = c.paper.fondo, t = c.tinta, a = c.acento, ti = c.titulos, tp = c.tapa;
    if (c['estilo-codigo'] === 'invertido') {   // bloque «al revés»: fondo de tinta, letra de papel
      return { bg: t, fg: p, kw: mix(a, p, 0.15), str: mix(tp, p, 0.45), num: mix(ti, p, 0.55), com: mix(p, t, 0.45), fn: mix(a, p, 0.5), dec: mix(tp, p, 0.3) };
    }
    return { bg: '', fg: t, kw: ti, str: mix(a, t, 0.55), num: mix(tp, t, 0.2), com: mix(t, p, 0.48), fn: mix(ti, a, 0.35), dec: mix(tp, t, 0.35) };
  }

  function tabla(rows, pad) {
    const cells = (r) => r.replace(/^\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
    const isSep = (r) => cells(r).every((c) => /^:?-+:?$/.test(c));
    let head = null, align = [];
    const body = [];
    rows.forEach((r, k) => {
      if (isSep(r)) { align = cells(r).map((c) => (c.endsWith(':') ? (c.startsWith(':') ? 'center' : 'right') : 'left')); if (k === 1) head = body.pop(); return; }
      body.push(cells(r));
    });
    // Celdas combinadas: «<» se une con la de la izquierda, «^» (o «^^») con la de arriba
    const combinar = (filas) => {
      const g = filas.map((r, ri) => r.map((t, j) => ({ t, ri, j, cs: 1, rs: 1, own: null, ult: ri })));
      g.forEach((r, ri) => r.forEach((c, j) => {
        c.own = c;
        if (c.t === '<' && j > 0) {
          const o = r[j - 1].own;
          if (o.ri === ri) { o.cs++; c.own = o; }        // misma fila: se ensancha
          else if (o.ult < ri || o.ult === ri) c.own = o; // dentro de un bloque ya combinado hacia abajo
        } else if (/^\^{1,2}$/.test(c.t) && ri > 0 && g[ri - 1][j]) {
          const o = g[ri - 1][j].own;
          if (o.ult < ri) { o.rs++; o.ult = ri; }
          c.own = o;
        }
      }));
      return g;
    };
    const fila = (r, tag) => r.filter((c) => c.own === c).map((c) =>
      `<${tag}${c.cs > 1 ? ` colspan="${c.cs}"` : ''}${c.rs > 1 ? ` rowspan="${c.rs}"` : ''}` +
      `${align[c.j] && align[c.j] !== 'left' ? ` style="text-align:${align[c.j]}"` : ''}>${inline(c.t)}</${tag}>`).join('');
    const hg = head ? combinar([head]) : [], bg = combinar(body);
    return `<div class="tabla snap${AJUSTAR_TABLAS ? ' auto' : ''}"${pad}><table>` +
      (head ? `<thead><tr>${fila(hg[0], 'th')}</tr></thead>` : '') +
      `<tbody>${bg.map((r) => `<tr>${fila(r, 'td')}</tr>`).join('')}</tbody></table></div>`;
  }
  // Fórmulas, tablas y código miden lo que midan: se redondea su alto a renglones enteros (ya en la página)
  // Tablas que no caben a lo ancho o quedan muy apretadas (1–2 palabras por línea): se reduce su letra
  function ajustarTabla(el) {
    const t = el.querySelector('table');
    if (!t) return;
    el.style.removeProperty('--xt-auto');
    // 1) lo importante: que quepa a lo ancho (sin cortar palabras)
    const ancha = () => t.scrollWidth > el.clientWidth + 1;
    // 2) solo si una casilla queda casi en columna (≥4 líneas con ~1 palabra cada una): un poco más pequeña,
    //    sin pasar del 85 %; lo normal es que la casilla crezca hacia abajo
    const columna = () => [...t.querySelectorAll('td, th')].some((c) => {
      const lh = parseFloat(getComputedStyle(c).lineHeight) || 18;
      const lineas = Math.round(c.clientHeight / lh);
      const palabras = c.textContent.trim().split(/\s+/).filter(Boolean).length;
      return lineas >= 4 && palabras / lineas < 1.3;
    });
    let k = 1;
    while (ancha() && k > 0.62) { k -= 0.04; el.style.setProperty('--xt-auto', k.toFixed(2)); }
    while (k > 0.86 && columna()) { k -= 0.04; el.style.setProperty('--xt-auto', k.toFixed(2)); }
  }
  // Todo lo que no es texto corrido (títulos, tablas, fórmulas, cartas…) mide renglones enteros: así las líneas de
  // las dos páginas de un pliego quedan a la misma altura, como en un libro bien compuesto.
  function snap(root) {
    for (const el of root.querySelectorAll('.tabla.auto')) ajustarTabla(el);
    for (const el of root.querySelectorAll('.mm:not(.flujo)')) ajustarMapa(el);
    for (const el of root.querySelectorAll('.flujo:not(.flujoc)')) igualarCajas(el);
    for (const el of root.querySelectorAll('.flujoc')) anilloFlujo(el);
    const g = parseFloat(getComputedStyle(root.querySelector('.hoja') || root).getPropertyValue('--g')) || 22;
    for (const el of [...root.querySelectorAll('.snap')].reverse()) {   // de dentro afuera (pocos)
      el.style.height = '';
      el.style.height = Math.max(1, Math.ceil(el.offsetHeight / g - 0.04)) * g + 'px';
    }
    // párrafos con una fórmula o un símbolo más alto: se leen todos los altos de una vez y luego se corrigen
    const els = [...root.querySelectorAll('.corrido > :not(.snap), .b-cuerpo > :not(.snap)')];
    els.forEach((el) => (el.style.minHeight = ''));
    const hs = els.map((el) => el.offsetHeight);
    els.forEach((el, k) => {
      const r = hs[k] % g;
      if (hs[k] && r > 0.5 && g - r > 0.5) el.style.minHeight = Math.ceil(hs[k] / g) * g + 'px';
    });
  }
  const AUTO_ESCALA = {};
  function setAutoEscala(f, k) { AUTO_ESCALA[f] = k; }
  // Letras que a igual cuerpo se ven muy pequeñas o muy grandes (las demás se miden solas en app.js)
  const ESCALA_FUENTE = { 'EB Garamond': 1.06, 'Cormorant Garamond': 1.14, 'Garamond a Mano': 1.05, 'Sorts Mill Goudy': 1.02, 'Cardo': 0.98, 'Caveat': 1.3 };

  /* ---------- Variables CSS del libro ---------- */
  const svgURL = (w, h, body, extra = '') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'${extra}>${body}</svg>`)}")`;
  // espacio entre párrafos, en líneas (0 = ninguno)
  const espPar = (c) => Math.max(0, Math.min(2, parseFloat(c['espacio-parrafos']) || 0));
  function vars(c) {
    const marca = svgURL(100, 20, `<path d='M3 2 L99 0 L97 19 L0 20 Z' fill='${c.acento}'/>`, ` preserveAspectRatio='none'`);
    return `--img-marca:${marca};--g:${c.g}px;--fs:${c.fs.toFixed(2)}px;--papel:${c.paper.fondo};--tinta:${c.tinta};--titulos:${c.titulos};` +
      `--acento:${c.acento};--tapa:${c.tapa};--letra:"${c.letra}";--letra-tit:"${c['letra-titulos']}";--sangria:${parseFloat(c.sangria) || 0}em;--esp-par:${Math.round(c.g * espPar(c))}px;` +
      `--fx:${Math.max(0.3, Math.min(3, parseFloat(c['escala-formulas']) || 1))};--fc-linea:"${c['codigo-linea']}";--fc-bloque:"${c['codigo-bloque']}";` +
      `--xt:${parseFloat(c['escala-tablas']) || 1};--xc-linea:${parseFloat(c['escala-codigo-linea']) || 1};--xc-bloque:${parseFloat(c['escala-codigo-bloque']) || 1};` +
      `--c-fg:${c.cod.fg};--c-bg:${c.cod.bg || 'transparent'};--c-kw:${c.cod.kw};--c-str:${c.cod.str};--c-num:${c.cod.num};--c-com:${c.cod.com};--c-fn:${c.cod.fn};--c-dec:${c.cod.dec}`;
  }

  window.Motor = {
    PX_MM, TAMANOS, PALETAS, LETRAS_LIBRO, LETRAS_A_MANO, ESCENAS, NUMEROS_CAP, DEFAULTS, BLOQUES, ESCALA_FUENTE,
    parse, serialize, config, capitulos, etiquetaCap, plano, contarPalabras, rayas, silabas, silabear,
    renderFlujo, inline, esc, luma, mix, isHex, snap, vars, setAutoEscala, contarBloques,
    MARCADOR_RE, leerMarca, lineaMarca, colorMarca, COLORES_MARCA, IMG_RE,
  };
})();
