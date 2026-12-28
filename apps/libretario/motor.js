// Libretario — engine: reads the notebook, lays out each page on the grid of dots
// and places the photos with the page layout (automatic or chosen).
(() => {
  const BASE = 20;                    // unit for the size of the sheet (px)
  let G = 20;                         // spacing of the dots: changes with each notebook (cuadricula:)

  // Sizes in cells of the grid (width × height)
  const TAMANOS = {
    a6:       { w: 21, h: 30, nombre: say('Pocket (A6)') },
    viajera:  { w: 22, h: 40, nombre: say('Traveller (11×21)') },
    cuadrada: { w: 25, h: 25, nombre: say('Square') },
    a5:       { w: 29, h: 41, nombre: say('Notebook (A5)') },
  };
  const PAPELES = { puntos: say('Small dots'), cuadricula: say('Grid'), rayas: say('Stripes'), liso: say('Plain¦2') };
  // Old names of paper colours (now the paper is any #hex colour)
  const COLORES_PAPEL = {
    blanco: { fondo: '#fdfcf9', nombre: say('White') }, crema: { fondo: '#f7f1e3', nombre: say('Cream') },
    kraft: { fondo: '#e6d5b8', nombre: 'Kraft' }, gris: { fondo: '#ebeae6', nombre: say('Pearl grey') },
    rosa: { fondo: '#f8ebe8', nombre: say('Pale pink') }, negro: { fondo: '#232228', nombre: say('Black') },
  };
  // Complete notebook palettes: paper, dots, ink, titles, highlighter and cover
  const PALETAS = [
    { nombre: say('Classic cream'), papel: '#f7f1e3', puntos: '#b9ad97', tinta: '#2b2d42', titulos: '#2b2d42', acento: '#ffe066', tapa: '#c96f53' },
    { nombre: 'Kraft', papel: '#e6d5b8', puntos: '#a48a63', tinta: '#3d2b1f', titulos: '#7a3b1d', acento: '#f6b26b', tapa: '#6b4f36' },
    { nombre: say('Minimal white'), papel: '#fdfcf9', puntos: '#c9c9cf', tinta: '#1f2024', titulos: '#1f2024', acento: '#d9e3f0', tapa: '#1f1f24' },
    { nombre: say('Pink'), papel: '#fbeeee', puntos: '#d9b3b3', tinta: '#4a2b33', titulos: '#b4436c', acento: '#ffc2d1', tapa: '#d98ba4' },
    { nombre: say('Mint'), papel: '#eef6f0', puntos: '#a9c4b2', tinta: '#22392d', titulos: '#2f7a57', acento: '#b8f2c8', tapa: '#6d9a7c' },
    { nombre: say('Lavender'), papel: '#f3f0fa', puntos: '#bbb2d4', tinta: '#2e2645', titulos: '#6a4fb3', acento: '#d8c8ff', tapa: '#8a6fb0' },
    { nombre: say('Ocean'), papel: '#eef4f8', puntos: '#a6bccb', tinta: '#15304a', titulos: '#1d5f8c', acento: '#a5d8ff', tapa: '#2f5d8a' },
    { nombre: say('Autumn'), papel: '#f8efe2', puntos: '#c9b08d', tinta: '#3b2618', titulos: '#b5473a', acento: '#ffc078', tapa: '#a3542f' },
    { nombre: 'Matcha', papel: '#f1f2e4', puntos: '#b5b896', tinta: '#2d3320', titulos: '#5f7a2e', acento: '#d8ec9a', tapa: '#7c8f4e' },
    { nombre: say('Lemon'), papel: '#fffbea', puntos: '#d6cc9e', tinta: '#2f2c1c', titulos: '#c27c0e', acento: '#fff066', tapa: '#e3a64f' },
    { nombre: say('Cherry'), papel: '#fdf3f0', puntos: '#d8b4ab', tinta: '#3a1d1d', titulos: '#b0263e', acento: '#ffb3b3', tapa: '#8c1c2e' },
    { nombre: 'Sepia', papel: '#efe4d0', puntos: '#b8a27f', tinta: '#4a3523', titulos: '#4a3523', acento: '#e8c99a', tapa: '#5a4330' },
    { nombre: say('Blackboard'), papel: '#2b3a36', puntos: '#5b6f69', tinta: '#eef1e8', titulos: '#ffe9a8', acento: '#7a9d6b', tapa: '#1d2a27' },
    { nombre: say('Night'), papel: '#232228', puntos: '#55535e', tinta: '#f1eee8', titulos: '#ffd166', acento: '#6a5acd', tapa: '#16151a' },
    { nombre: say('Midnight blue'), papel: '#1d2433', puntos: '#45506a', tinta: '#e8edf7', titulos: '#9ecbff', acento: '#3f6fb5', tapa: '#121826' },
    { nombre: say('Pearl grey'), papel: '#ebeae6', puntos: '#b3b1ab', tinta: '#2a2a2a', titulos: '#555b6e', acento: '#ffd6a5', tapa: '#555b6e' },
  ];
  const ENCUADERNACIONES = { espiral: say('Spiral'), cosida: say('Sewn'), anillas: say('Rings') };

  // Page layouts. «auto» chooses from how many photos there are and their shape.
  const ESQUEMAS = {
    libre:          { nombre: say('Free'),            fotos: false, desc: say('Text all along the page') },
    'dos-columnas': { nombre: say('Two columns'),     fotos: false, desc: say('The text in two columns') },
    cornell:        { nombre: 'Cornell',          fotos: false, desc: say('Questions (## or ?) on the left, ideas on the right and “Resumen:” at the bottom') },
    enlinea:        { nombre: say('In place'),      fotos: true,  desc: say('Each photo where you put it in the text, between what is above and below') },
    arriba:         { nombre: say('Photos on top'),     fotos: true,  desc: say('Photos in a strip on top and the text below') },
    abajo:          { nombre: say('Photos at the bottom'),      fotos: true,  desc: say('The text first and the photos at the foot') },
    lado:           { nombre: say('Photo beside'),     fotos: true,  desc: say('Photos in a column at the edge and the text beside it (good for vertical photos)') },
    destacada:      { nombre: say('One featured'),    fotos: true,  desc: say('The first photo big and the others in a row') },
    mosaico:        { nombre: say('Mosaic'),          fotos: true,  desc: say('All the photos in rows that fill most of the page') },
    collage:        { nombre: 'Collage',          fotos: true,  desc: say('Polaroid photos with tape, a bit crooked') },
  };

  // Font size relative to the grid, so that each font «fits» between dots
  const ESCALA_FUENTE = {
    'Caveat': 1.18, 'Indie Flower': 0.9, 'Gaegu': 1.05, 'Kalam': 0.86, 'Gochi Hand': 0.95,
    'Shadows Into Light Two': 0.95, 'Klee One': 0.78, 'Comic Neue': 0.84, 'Fredoka': 0.8,
    'Fuzzy Bubbles': 0.82, 'Grape Nuts': 0.95, 'Love Ya Like A Sister': 0.85, 'Over the Rainbow': 0.9,
    'Waiting for the Sunrise': 0.95, 'The Girl Next Door': 0.82, 'Swanky and Moo Moo': 0.95,
    'Annie Use Your Telescope': 0.95, 'Crafty Girls': 0.82, 'Give You Glory': 0.82, 'Nerko One': 0.95,
    'Sticky Notes': 0.95, 'Teacher Notes': 0.95, 'OhMyNotes': 0.95, 'Evoley Notes': 0.95, 'Balsamiq Sans': 0.8,
    'Boli Redondo': 0.9, 'Patrick Hand': 0.95,
  };
  const LETRAS_A_MANO = [
    // from the system
    'Caveat', 'Gaegu', 'Kalam', 'Kalam Light', 'Indie Flower', 'Gochi Hand', 'Shadows Into Light Two', 'Klee One', 'Fuzzy Bubbles',
    'Grape Nuts', 'Love Ya Like A Sister', 'Over the Rainbow', 'Waiting for the Sunrise', 'The Girl Next Door', 'Swanky and Moo Moo',
    'Annie Use Your Telescope', 'Crafty Girls', 'Give You Glory', 'Nerko One', 'Sticky Notes', 'Teacher Notes', 'OhMyNotes',
    'Evoley Notes', 'Atmosphier Notes', 'Boho Notes', 'Book Notes', 'Childish Notes', 'Clean Notes', 'Cute Notes', 'Lovely Notes',
    'Notes Agatha', 'Keiko Script', 'Cherry', 'Coco', 'Matcha', 'Mochi', 'Peach', 'Yuyu', 'Milky Biscuit', 'Gaitera Ball', 'Hashtag',
    'Mouly', 'Lemon', 'Wonderful Butterfly', 'Garamond a Mano', 'Nova a Mano', 'Azeret a Mano', 'Boli Redondo', 'Comic Neue',
    'Balsamiq Sans', 'Fredoka',
    // downloaded from Google Fonts for Libretario
    'Patrick Hand', 'Architects Daughter', 'Gloria Hallelujah', 'Nanum Pen Script', 'Reenie Beanie', 'Covered By Your Grace',
    'Just Another Hand', 'Coming Soon', 'Schoolbell', 'Short Stack', 'Delius', 'Mali', 'Itim', 'Handlee', 'Neucha', 'Amatic SC',
    'Permanent Marker', 'Sue Ellen Francisco', 'Pangolin', 'Playpen Sans', 'Edu SA Beginner', 'Delicious Handrawn', 'Shantell Sans',
    'Caveat Brush', 'Gamja Flower', 'Yomogi', 'Sriracha', 'Dekko', 'Mynerve', 'Kite One', 'Nothing You Could Do', 'Loved by the King',
    'Walter Turncoat', 'Cedarville Cursive', 'Hi Melody', 'Poor Story',
  ];

  const DEFAULTS = {
    tapa: '#c96f53', 'tapa-dibujo': 'liso', papel: 'puntos', 'color-papel': '#f7f1e3', 'color-puntos': '', tamano: 'a6',
    encuadernacion: 'espiral', letra: 'Caveat', 'escala-letra': '1', cuadricula: '20', 'tamano-punto': '1',
    tinta: '#2b2d42', titulos: '', acento: '#ffe066', cinta: 'si', numeros: 'si', justificar: 'si', 'escala-formulas': '1',
    'codigo-linea': 'Victor Mono', 'codigo-bloque': 'Victor Mono', 'escala-codigo-linea': '1', 'escala-codigo-bloque': '1',
    'estilo-codigo': 'libreta', 'colorear-codigo': 'si', 'escala-tablas': '1', 'ajustar-tablas': 'si',
  };
  const ORDEN_META = Object.keys(DEFAULTS).concat(['creada']);

  /* ---------- File ---------- */
  const SEP_RE = /\n[ \t]*%% página %%[ \t]*(?:\n|$)/;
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
    const pages = body.split(SEP_RE);
    return { meta, pages: pages.length ? pages : [''] };
  }
  function serialize(meta, pages) {
    const keys = ORDEN_META.filter((k) => meta[k] != null && meta[k] !== '').concat(Object.keys(meta).filter((k) => !ORDEN_META.includes(k)));
    const fm = keys.map((k) => `${k}: ${/^#|:/.test(meta[k]) ? `"${meta[k]}"` : meta[k]}`).join('\n');
    return `---\n${fm}\n---\n` + pages.join('\n%% página %%\n');
  }
  function config(meta) {
    const c = { ...DEFAULTS, ...meta };
    c.size = TAMANOS[c.tamano] || TAMANOS.a6;
    const fondo = COLORES_PAPEL[c['color-papel']]?.fondo || (isHex(c['color-papel']) ? c['color-papel'] : '#f7f1e3');
    const oscuro = luma(fondo) < 0.45;
    // On dark paper, if the ink is dark, it is written in white
    if (oscuro && luma(c.tinta) < 0.45) c.tinta = '#f1eee8';
    if (!oscuro && luma(c.tinta) > 0.7) c.tinta = '#2b2d42';
    c.paper = { fondo, oscuro, punto: isHex(c['color-puntos']) ? c['color-puntos'] : mix(fondo, c.tinta, oscuro ? 0.28 : 0.3) };
    if (!isHex(c.titulos)) c.titulos = c.tinta;
    c.g = Math.max(12, Math.min(32, parseFloat(c.cuadricula) || 20));
    c.pt = Math.max(0.3, Math.min(3, parseFloat(c['tamano-punto']) || 1));
    c.esc = (ESCALA_FUENTE[c.letra] || AUTO_ESCALA[c.letra] || 1) * (parseFloat(c['escala-letra']) || 1);
    // real baseline of the text inside each line (of height G): dots, rules and grid go there
    c.ad = LINEA_BASE[c.letra] ?? 0.28;
    c.base = c.g / 2 + c.ad * c.g * c.esc;
    c.cod = coloresCodigo(c);
    return c;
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

  /* ---------- Page: directive, photos and lines of text ---------- */
  const IMG_RE = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
  const DIR_RE = /^\s*\{([^}]*)\}\s*$/;
  // Bookmarks (long sticky notes that stick out of the page): one line per bookmark, at the end of its page
  //    %% marcador <canto|arriba|abajo> <position 0-100> <colour> [text or symbol] %%
  // canto = the outer edge (vertical), position from the top; arriba/abajo (top/bottom): position from the spine
  const MARCADOR_RE = /^\s*%%\s*marcador\s+(canto|arriba|abajo)\s+(\d{1,3}(?:\.\d+)?)%?\s+(#[0-9a-f]{6}|[a-zñ]+)(?:\s+(.*?))?\s*%%\s*$/i;
  const COLORES_MARCA = { amarillo: '#ffd84d', naranja: '#ff9f4a', rosa: '#ff7eb0', lila: '#b08cff', azul: '#5fb4ff', verde: '#6fd38a', rojo: '#ff5f5f', gris: '#a9a9b2' };
  const colorMarca = (c) => COLORES_MARCA[String(c).toLowerCase()] || (isHex(c) ? c : COLORES_MARCA.amarillo);
  function marcas(text) {
    const out = [];
    String(text || '').split('\n').forEach((t) => {
      const m = t.match(MARCADOR_RE);
      if (m) out.push({ lado: m[1].toLowerCase(), pos: Math.max(0, Math.min(100, +m[2])) / 100, color: m[3].toLowerCase(), texto: (m[4] || '').trim() });
    });
    return out;
  }
  // Rewrites the bookmarks of a page: the old lines out, the new ones at the end
  function setMarcas(text, lista) {
    const lines = String(text || '').split('\n').filter((t) => !MARCADOR_RE.test(t));
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    const ms = lista.map((m) => `%% marcador ${m.lado} ${Math.round(m.pos * 1000) / 10} ${m.color}${m.texto ? ' ' + m.texto.replace(/%%/g, '%') : ''} %%`);
    return [...lines, ...(ms.length && lines.length ? [''] : []), ...ms].join('\n');
  }
  function splitPage(text) {
    const lines = String(text || '').split('\n');
    const out = { esquema: null, imgs: [], lines: [] };   // lines: [{t, i}] with i = line number in the page
    let first = true;
    lines.forEach((t, i) => {
      if (first && DIR_RE.test(t)) {
        const words = t.match(DIR_RE)[1].trim().split(/\s+/);
        for (const w of words) if (ESQUEMAS[w]) out.esquema = w;
        first = false;
        return;
      }
      if (MARCADOR_RE.test(t)) return;   // bookmarks are not written in the page
      if (t.trim()) first = false;
      const im = t.match(IMG_RE);
      if (im) {
        const t2 = im[1].match(/^(.*?)\s*\|\s*(\d{1,3})\s*%?\s*$/);   // ![caption|50%](foto) → half the width
        out.imgs.push({ alt: t2 ? t2[1] : im[1], src: im[2], i, tam: t2 ? Math.max(10, Math.min(100, +t2[2])) / 100 : null });
      }
      else out.lines.push({ t, i });
    });
    // remove the empty lines at the end
    while (out.lines.length && !out.lines[out.lines.length - 1].t.trim()) out.lines.pop();
    return out;
  }
  function setEsquema(text, esquema) {
    const lines = String(text || '').split('\n');
    const k = lines.findIndex((l) => l.trim());
    const has = k >= 0 && DIR_RE.test(lines[k]);
    if (has) {
      const rest = lines[k].match(DIR_RE)[1].trim().split(/\s+/).filter((w) => w && !ESQUEMAS[w]);
      const words = esquema ? [esquema, ...rest] : rest;
      if (words.length) lines[k] = `{${words.join(' ')}}`; else lines.splice(k, 1);
    } else if (esquema) lines.unshift(`{${esquema}}`);
    return lines.join('\n');
  }

  /* ---------- Handwritten text ---------- */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // Formulas with KaTeX (without it, the code is shown as it is)
  function math(tex, display) {
    try { if (window.katex) return window.katex.renderToString(tex, { throwOnError: false, displayMode: display, output: 'html' }); } catch { /* go on */ }
    return esc(tex);
  }
  function inline(s) {
    const keep = [];
    const ph = (html) => { keep.push(html); return `\u0000${keep.length - 1}\u0000`; };
    s = String(s).replace(/`([^`]+)`/g, (_m, c) => ph(`<code>${esc(c)}</code>`))
      .replace(/\$\$([^$\n]+?)\$\$/g, (_m, t) => ph(`<span class="mate grande">${math(t.trim(), true)}</span>`))   // $$…$$ inside a sentence
      .replace(/\$(?=\S)([^$\n]*?\S)\$/g, (_m, t) => ph(`<span class="mate">${math(t, false)}</span>`));
    let h = esc(s);
    h = h.replace(/==([^=]+)==/g, '<mark>$1</mark>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^\w*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/(^|[^\w])_([^_\s][^_]*)_/g, '$1<i>$2</i>')
      .replace(/~~([^~]+)~~/g, '<s>$1</s>')
      .replace(/(^|\s)(-&gt;|=&gt;)(\s|$)/g, '$1<span class="flecha">→</span>$3')
      .replace(/&lt;-(\s|$)/g, '<span class="flecha">←</span>$1')
      .replace(/(?<!-|&lt;)--(?!-|&gt;)(\s*)([^\n]*?\S)(\s*)(?<!-|&lt;)--(?!-|&gt;)/g, '—$1<i class="inciso">$2</i>$3—')   // -- aside -- → —<i>aside</i>—
      .replace(/(?<!-|&lt;)--(?!-|&gt;)/g, '—')   // -- → em dash (not in ---, --> or <--)
      .replace(/\u0000(\d+)\u0000/g, (_m, n) => keep[n]);
    return h;
  }
  // Turns the lines into blocks; all of them measure a whole number of grid lines
  function renderLines(lines) {
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const { t, i: li } = lines[i];
      if (t.startsWith('\u0000F')) { out.push(FOTOS_LINEA[+t.slice(2)] || ''); i++; continue; }   // photos in their place
      const ind = (t.match(/^\s*/)[0].replace(/\t/g, '  ').length / 2) | 0;
      const s = t.trim();
      const pad = ` data-l="${li}"` + (ind ? ` style="margin-left:${ind * G}px"` : '');
      let m;
      if (!s) { out.push(`<div class="vacia" data-l="${li}"></div>`); i++; continue; }
      if ((m = s.match(/^:::\s*(mapa|arbol|árbol|flujo|flujov|flujoh|flujoc)\b\s*(.*)$/i))) {   // :::mapa / :::arbol / :::flujo(v|h|c) … :::
        const inner = [];
        i++;
        while (i < lines.length && !/^\s*:::\s*$/.test(lines[i].t)) inner.push(lines[i++].t);
        i++;
        const tb = tipoBloque(m[1]);
        if (tb === 'flujoc') out.push(flujoCHTML(m[2].trim(), inner, pad));
        else if (tb.startsWith('flujo')) out.push(flujoHTML(tb === 'flujoh' ? 'h' : 'v', m[2].trim(), inner, pad));
        else out.push(mapaHTML(tb === 'mapa' ? 'mapa' : 'arbol', m[2].trim(), inner, pad));
        continue;
      }
      if (i + 1 < lines.length && /^\s*[├└]/.test(lines[i + 1].t) && !/^[#>|!:`$-]/.test(s)) {   // tree pasted with ├─ │ └─
        const inner = [t];
        i++;
        while (i < lines.length && /^\s*[│├└]/.test(lines[i].t)) inner.push(lines[i++].t);
        out.push(mapaHTML('arbol', '', inner, pad));
        continue;
      }
      if ((m = s.match(/^:::\s*([\wáéíóúñÁÉÍÓÚÑ]+)(\+?)\s*(.*)$/)) && BLOQUES[tipoBloque(m[1])]) {   // :::ejercicio Title … ::: (ejercicio+ = continuation)
        const inner = [];
        i++;
        while (i < lines.length && !/^\s*:::\s*$/.test(lines[i].t)) inner.push(lines[i++]);
        i++;
        out.push(bloque(tipoBloque(m[1]), m[3].replace(/^[:·\-–—]\s*/, ''), inner, pad, !!m[2]));
        continue;
      }
      if (/^:::\s*$/.test(s)) { i++; continue; }   // loose close: not painted
      if (/^```/.test(s)) {                         // code block (```python … ```)
        const lang = s.slice(3).trim().toLowerCase();
        const code = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i].t)) code.push(lines[i++].t);
        i++;
        const src = code.join('\n');
        out.push(`<pre class="codigo snap"${pad}>${src ? (COLOREAR ? colorear(src, lang) : esc(src)) : ' '}</pre>`);
        continue;
      }
      if (/^\$\$/.test(s)) {                         // block formula: $$ … $$ (in one or several lines)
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
      if (/^\|/.test(s)) {                           // table: rows that start with |
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i].t)) rows.push(lines[i++].t.trim());
        out.push(tabla(rows, pad));
        continue;
      }
      if (/^>\s?/.test(s)) {                        // sticky note: consecutive lines that start with >
        const grp = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i].t)) { grp.push(inline(lines[i].t.trim().replace(/^>\s?/, ''))); i++; }
        out.push(`<div class="posit"${pad}>${grp.map((g) => `<p>${g || '&nbsp;'}</p>`).join('')}</div>`);
        continue;
      }
      if (/^!!\s/.test(s)) {                        // «important» box
        const grp = [];
        while (i < lines.length && /^\s*!!\s/.test(lines[i].t)) { grp.push(inline(lines[i].t.trim().slice(3))); i++; }
        out.push(`<div class="importante"${pad}>${grp.map((g) => `<p>${g}</p>`).join('')}</div>`);
        continue;
      }
      i++;
      if ((m = s.match(/^(#{1,3})\s+(.*)$/))) out.push(m[1].length === 1
        ? `<h1${pad}><span class="h1t">${inline(m[2])}</span></h1>`   // the span has the marker stroke (one per line)
        : `<h${m[1].length}${pad}>${inline(m[2])}</h${m[1].length}>`);
      else if (/^(-{3,}|\*{3,}|_{3,})$/.test(s)) out.push(`<div class="raya"${pad}></div>`);
      else if ((m = s.match(/^(?:[-*]\s+)?\[( |x|X)\]\s*(.*)$/))) {
        const on = m[1] !== ' ';
        out.push(`<div class="tarea${on ? ' hecha' : ''}"${pad}><span class="caja"></span><span>${inline(m[2])}</span></div>`);
      } else if ((m = s.match(/^[-*•]\s+(.*)$/))) out.push(`<div class="vineta"${pad}><span class="bola">${ind % 2 ? '◦' : '•'}</span><span>${inline(m[1])}</span></div>`);
      else if ((m = s.match(/^(\d+)[.)]\s+(.*)$/))) out.push(`<div class="vineta numerada"${pad}><span class="bola">${m[1]}.</span><span>${inline(m[2])}</span></div>`);
      else if ((m = s.match(/^(?:=>|->)\s*(.*)$/))) out.push(`<div class="vineta flechita"${pad}><span class="bola">→</span><span>${inline(m[1])}</span></div>`);
      else out.push(`<p${pad}>${inline(t.trim())}</p>`);
    }
    return out.join('');
  }

  // Exercise, example… blocks numbered along the notebook (CUENTA comes from the previous pages)
  const BLOQUES = {
    ejercicio: { nombre: say('Exercise'), icono: '✎', num: true },
    ejemplo: { nombre: say('Example'), icono: '◆', num: true },
    solucion: { nombre: say('Solution'), icono: '✓' },
    definicion: { nombre: say('Definition'), icono: '❖' },
    fun: { nombre: say('Function'), icono: 'ƒ' },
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
  const ALIAS_BLOQUE = { hipotesis: 'hip', supuesto: 'sup', supuestos: 'sup', conclusiones: 'conclusion', pregunta: 'q', preguntas: 'q', funcion: 'fun', function: 'fun', func: 'fun' };
  const tipoBloque = (t) => { const k = String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return ALIAS_BLOQUE[k] || k; };
  function bloque(tipo, titulo, inner, pad, cont = false) {
    const B = BLOQUES[tipo];
    let n = '';
    if (B.num) n = ' ' + (cont ? CUENTA[tipo] || 1 : (CUENTA[tipo] = (CUENTA[tipo] || 0) + 1));   // the continuation does not count
    else if (tipo === 'solucion' && CUENTA.ejercicio) n = ' ' + CUENTA.ejercicio;   // that of the last exercise
    if (cont) n += ' (cont.)';
    while (inner.length && !inner[inner.length - 1].t.trim()) inner.pop();
    if (tipo === 'q') {   // question (the title, or the first line) and its answer below
      let preg = titulo.trim();
      if (!preg && !cont) { const k = inner.findIndex((l) => l.t.trim()); if (k >= 0) { preg = inner[k].t.trim(); inner = inner.slice(k + 1); } }
      while (inner.length && !inner[0].t.trim()) inner = inner.slice(1);
      return `<div class="bloque b-q snap"${pad}><div class="q-preg"><span class="q-n">P${n.trim()}</span><span class="q-txt">${inline(preg) || '…'}</span></div>` +
        (inner.length ? `<div class="q-resp"><span class="q-n r">R</span><div class="b-cuerpo">${renderLines(inner)}</div></div>` : '') + `</div>`;
    }
    if (tipo === 'quote' || tipo === 'cita') {   // quote: large quotation marks, text in italics, author (the title) bottom right
      return `<div class="bloque b-quote snap"${pad}><span class="q-comillas">“</span><div class="b-cuerpo">${renderLines(inner)}</div>` +
        (titulo.trim() ? `<div class="q-autor">— ${inline(titulo.trim())}</div>` : '') + `</div>`;
    }
    // :::fun name(a, b): the title is code, as `inline code` (if it already has `…`, only that is code)
    const nombre = tipo === 'fun' && !titulo.includes('`') ? `<code>${esc(titulo.trim())}</code>` : inline(titulo.trim());
    return `<div class="bloque b-${tipo} snap"${pad}><div class="b-tit"><span class="b-etq">${B.icono} ${B.nombre}${n}</span>` +
      (titulo.trim() ? `<span class="b-nombre">${nombre}</span>` : '') +
      `</div><div class="b-cuerpo">${renderLines(inner)}</div></div>`;
  }
  // Block left open at the end of a text (to go on with it in the next page)
  const MARCA_RE = /^\s*:::\s*(?:([\wáéíóúñÁÉÍÓÚÑ]+)(\+?)\s*(.*))?$/;
  function bloqueAbierto(text, abierto = null) {
    for (const l of String(text).split('\n')) {
      const m = l.match(MARCA_RE);
      if (!m) continue;
      if (!m[1]) abierto = null;
      else if (BLOQUES[tipoBloque(m[1])]) abierto = { tipo: m[1], titulo: (m[3] || '').replace(/^[:·\-–—]\s*/, '') };
    }
    return abierto;
  }
  // does the page close (:::) a block before opening any? then it continues the one of the previous page
  function cierraHeredado(lines) {
    for (const { t } of lines) {
      const m = t.match(MARCA_RE);
      if (m) return !m[1];
    }
    return false;
  }
  // How many numbered blocks there are in a text (to go on with the numbering in the next page)
  function contarBloques(text, acc = {}) {
    for (const [, t, cont] of String(text).matchAll(/^\s*:::\s*([\wáéíóúñÁÉÍÓÚÑ]+)(\+?)/gm)) {
      if (cont) continue;
      const k = tipoBloque(t);
      if (BLOQUES[k]?.num) acc[k] = (acc[k] || 0) + 1;
    }
    return acc;
  }

  // ---------- Simple syntax highlighting (the colours come from the palette of the notebook) ----------
  let COLOREAR = true, AJUSTAR_TABLAS = true, RAMAS = [], FOTOS_LINEA = [];

  // ---------- Small mind maps and trees ----------
  // Admits an indented list (- child, two spaces per level) or a tree drawn with ├─ │ └─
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
      add(base + ind + (bullet && !raiz && !flujo ? 1 : 0) + (raiz && !bullet && ind === 0 ? 1 : 0), txt);   // in a flow, the bullet does not go down a level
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
  // Flow chart: equal boxes; those of the same level follow each other, the children come out as branches
  function flujoHTML(dir, titulo, lines, pad) {
    const roots = parseArbol('', lines, true);
    if (!roots.length) return '';
    const caja = (n) => `<div class="fl-caja">${inline(n.t)}</div>`;
    // sigue = another step comes after: the branches join again before the arrow
    const nodo = (n, sigue) => caja(n) + (n.hijos.length === 1
      ? `<div class="fl-flecha"></div>${nodo(n.hijos[0], sigue)}`
      : n.hijos.length ? `<div class="fl-linea"></div><div class="fl-ramas${sigue ? ' une' : ''}">${n.hijos.map((h) =>
        `<div class="fl-rama">${nodo(h, false)}${sigue ? '<div class="fl-baja"></div><span class="fl-cierre"></span>' : ''}</div>`).join('')}</div>` : '');
    const seq = roots.map((r, k) => `<div class="fl-paso">${nodo(r, k < roots.length - 1)}</div>`).join('<div class="fl-flecha"></div>');
    return `<div class="mm flujo flujo${dir} snap"${pad}>${titulo ? `<div class="fl-tit">${inline(titulo)}</div>` : ''}<div class="fl-seq">${seq}</div></div>`;
  }
  // Circular flow: the steps, in order, in a ring with curved arrows; the last one goes back to the first.
  // Indented lines do not make branches: they count as one more step. The title goes in the centre of the circle.
  function flujoCHTML(titulo, lines, pad) {
    const pasos = [];
    const aplanar = (ns) => ns.forEach((n) => { pasos.push(n.t); aplanar(n.hijos); });
    aplanar(parseArbol('', lines, true));
    if (!pasos.length) return '';
    return `<div class="mm flujo flujoc snap"${pad}><div class="fc-anillo"><svg class="fc-flechas"></svg>` +
      pasos.map((t) => `<div class="fl-caja">${inline(t)}</div>`).join('') +
      (titulo ? `<div class="fc-centro">${inline(titulo)}</div>` : '') + '</div></div>';
  }
  // Places the boxes in the smallest circle where they do not touch and draws the arcs between them.
  // The widest boxes (fewer lines) are tried first; if the circle does not fit in the width, it is squashed
  // into an oval taller than wide (there is room below). Only if it still does not fit, boxes get narrower or the font smaller
  function anilloFlujo(el) {
    const an = el.querySelector('.fc-anillo'), svg = an.querySelector('.fc-flechas'), cen = an.querySelector('.fc-centro');
    const cs = [...an.querySelectorAll('.fl-caja')], n = cs.length;
    const HUECO = 26, M = 4, EXTRA = 12;   // air between neighbouring boxes (room for the arrow), margin and slack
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
        else {   // oval: the width there is, and what is missing, in height
          rx = Math.max(maxRx, 1); ry = rx;
          while (choca(rx, ry) && ry < rx * 3 + H * n) ry += 2;
        }
      }
      if (cen) {   // the title must fit inside the ring
        const libre = () => Math.min(rx, ry) - Math.hypot(W, H) / 2 - 6;
        const caber = () => (cen.style.maxWidth = Math.max(libre() * 2, W) + 'px');
        caber();
        while (Math.hypot(cen.offsetWidth, cen.offsetHeight) / 2 > libre() && ry < 4000) { if (rx < maxRx) rx += 2; ry += 2; caber(); }
      }
      const ancho = 2 * rx + W + 2 * M + EXTRA, alto = 2 * ry + H + 2 * M;
      // good: it fits in the width and the oval is not too stretched
      return { W, H, rx, ry, ancho, alto, cabe: ancho <= disponible + 0.5, bien: ancho <= disponible + 0.5 && ry <= rx * 1.7 };
    };
    // from the widest box to the narrowest: the first one that gives a well-proportioned ring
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
    // arcs: they leave the edge of a box and reach that of the next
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
      // tip: triangle in the direction of the turn (clockwise), tangent to the ellipse
      let tx = -rx * Math.sin(b), ty = ry * Math.cos(b);
      const t = Math.hypot(tx, ty) || 1; tx /= t; ty /= t;
      const nx = -ty, ny = tx, L2 = 7, A = 4;
      puntas += `<path class="fc-punta" d="M${f(x2 + tx)} ${f(y2 + ty)}L${f(x2 - tx * L2 + nx * A)} ${f(y2 - ty * L2 + ny * A)}L${f(x2 - tx * L2 - nx * A)} ${f(y2 - ty * L2 - ny * A)}Z"/>`;
    }
    svg.setAttribute('width', ancho); svg.setAttribute('height', alto);
    svg.setAttribute('viewBox', `0 0 ${f(ancho)} ${f(alto)}`);
    svg.innerHTML = `<path class="fc-arco" d="${d}"/>` + puntas;
  }

  // All the boxes of a flow, with the same height (that of the tallest)
  // Width: what the longest text needs (in one line, up to ~24 letters wide), the same for all;
  // if it does not fit in the sheet, they get narrower (the text goes to two lines) and, as a last resort, the font gets smaller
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
    for (let k = 0.92; !fits() && k >= 0.55; k -= 0.06) {   // not even narrow ones fit: smaller font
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
  // Maps that do not fit in the width: smaller font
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
  // Code colours to match the notebook, for each style
  function coloresCodigo(c) {
    const p = c.paper.fondo, t = c.tinta, a = c.acento, ti = c.titulos, tp = c.tapa;
    if (c['estilo-codigo'] === 'invertido') {   // «inverted» block: ink background, paper letters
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
    // Merged cells: «<» joins the one on the left, «^» (or «^^») the one above
    const combinar = (filas) => {
      const g = filas.map((r, ri) => r.map((t, j) => ({ t, ri, j, cs: 1, rs: 1, own: null, ult: ri })));
      g.forEach((r, ri) => r.forEach((c, j) => {
        c.own = c;
        if (c.t === '<' && j > 0) {
          const o = r[j - 1].own;
          if (o.ri === ri) { o.cs++; c.own = o; }        // same row: it widens
          else if (o.ult < ri || o.ult === ri) c.own = o; // inside a block already merged downwards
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
  // Formulas, tables and code measure whatever they measure: their height is rounded to whole lines (already in the page)
  // Tables that do not fit in the width or are very tight (1–2 words per line): their font is reduced
  function ajustarTabla(el) {
    const t = el.querySelector('table');
    if (!t) return;
    el.style.removeProperty('--xt-auto');
    // 1) what matters: that it fits in the width (without cutting words)
    const ancha = () => t.scrollWidth > el.clientWidth + 1;
    // 2) only if a cell is almost a column (≥4 lines with ~1 word each): a bit smaller,
    //      not below 85 %; normally the cell grows downwards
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
  function snap(root) {
    for (const el of root.querySelectorAll('.tabla.auto')) ajustarTabla(el);
    for (const el of root.querySelectorAll('.mm:not(.flujo)')) ajustarMapa(el);
    for (const el of root.querySelectorAll('.flujo:not(.flujoc)')) igualarCajas(el);
    for (const el of root.querySelectorAll('.flujoc')) anilloFlujo(el);
    // everything else (paragraphs, bullets…) measures whole lines too: if a formula or a symbol of another font
    // makes a line taller, the rest of the page stays in place
    const G = parseFloat(getComputedStyle(root.querySelector('.hoja') || root).getPropertyValue('--g')) || 20;
    for (const el of [...root.querySelectorAll('.area > *, .texto > *, .b-cuerpo > *, .col > *')].reverse()) {
      if (el.classList.contains('snap') || el.closest('.foto, .fotos, .tabla, .mm, .formula, .codigo')) continue;
      el.style.minHeight = '';
      const r = el.offsetHeight % G;
      if (r > 0.5 && G - r > 0.5) el.style.minHeight = Math.ceil(el.offsetHeight / G) * G + 'px';
    }
    for (const el of [...root.querySelectorAll('.snap')].reverse()) {   // from inside out: a table inside an example, before the example
      el.style.height = '';
      const g = parseFloat(getComputedStyle(el).getPropertyValue('--g')) || 20;
      el.style.height = Math.max(1, Math.ceil(el.offsetHeight / g - 0.04)) * g + 'px';
    }
  }
  const AUTO_ESCALA = {};
  function setAutoEscala(f, k) { AUTO_ESCALA[f] = k; }
  const LINEA_BASE = {};   // (ascent − descent)/2 of each font, in em
  function setLineaBase(f, k) { if (isFinite(k)) LINEA_BASE[f] = k; }

  /* ---------- Photos without cropping: justified rows ---------- */
  // Shares out n photos in rows (contiguous, balanced) and works out the height of each row to fill the width
  function rows(ratios, W, maxH, gap, capH, pad = 0) {
    let best = null;
    const n = ratios.length;
    for (let r = 1; r <= Math.min(n, 4); r++) {
      const per = Math.ceil(n / r), groups = [];
      for (let k = 0; k < n; k += per) groups.push(ratios.slice(k, k + per).map((x, j) => ({ r: x, k: k + j })));
      if (groups.length !== r) continue;
      let T = 0;
      const rs = groups.map((g) => {
        const sum = g.reduce((a, b) => a + b.r, 0);
        const h = (W - gap * (g.length - 1) - 2 * pad * g.length) / sum;
        T += h + capH(g);
        return { g, h };
      });
      T += gap * (r - 1);
      const s = Math.min(1, maxH / T);
      const area = rs.reduce((a, row) => a + row.g.reduce((x, f) => x + f.r * (row.h * s) ** 2, 0), 0);
      if (!best || area > best.area * 1.02) best = { rs, s, area };
    }
    return best.rs.map(({ g, h }) => ({ fotos: g, h: h * best.s }));
  }

  function hash(n) { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  const CINTAS = ['#f4a6a6cc', '#a8d5bacc', '#f7d38acc', '#a9c7f0cc', '#d4b8f0cc', '#f2c1a0cc'];

  // ctx: { W, H, url(src), ratio(url), cinta, seed, polaroid }
  function fotosHTML(imgs, W, maxH, ctx) {
    if (!imgs.length) return { html: '', h: 0 };
    const pol = ctx.polaroid, P = pol ? 7 : 0, gap = pol ? 14 : 8;
    const capH = (g) => (pol ? G * 0.9 + 2 * P : g.some((f) => imgs[f.k].alt) ? G : 0);
    const ratios = imgs.map((im) => ctx.ratio(ctx.url(im.src)) || 4 / 3);
    const rs = rows(ratios, W, maxH, gap, capH, P);
    let total = 0;
    const html = rs.map((row) => {
      const ws = row.fotos.map((f) => f.r * row.h);
      const rowW = ws.reduce((a, b) => a + b + 2 * P, 0) + gap * (ws.length - 1);
      total += row.h + capH(row.fotos);
      return `<div class="fila" style="gap:${gap}px;width:${rowW.toFixed(1)}px">` + row.fotos.map((f, j) => {
        const im = imgs[f.k], w = ws[j], seed = ctx.seed * 31 + f.k;
        const rot = pol ? ((hash(seed) - 0.5) * 6).toFixed(2) : ((hash(seed) - 0.5) * 1.6).toFixed(2);
        const cinta = ctx.cinta ? `<span class="cinta" style="background:${CINTAS[(hash(seed + 7) * CINTAS.length) | 0]};transform:translateX(-50%) rotate(${((hash(seed + 3) - 0.5) * 14).toFixed(1)}deg)"></span>` : '';
        const cap = im.alt ? `<figcaption>${inline(im.alt)}</figcaption>` : '';
        return `<figure class="foto${pol ? ' polaroid' : ''}" data-l="${im.i}" style="width:${(w + 2 * P).toFixed(1)}px;transform:rotate(${rot}deg)">` +
          `${cinta}<img src="${esc(ctx.url(im.src))}" style="width:${w.toFixed(1)}px;height:${row.h.toFixed(1)}px" draggable="false">${cap}</figure>`;
      }).join('') + '</div>';
    }).join('');
    total += gap * (rs.length - 1) + (pol ? 6 : 0);
    const h = Math.ceil((total + 4) / G) * G;     // the block takes whole lines: the text stays on the grid
    return { html: `<div class="fotos" style="height:${h}px;row-gap:${gap}px">${html}</div>`, h };
  }

  // How many lines the text will take, roughly, to share the height between text and photos
  function estimateLines(lines, W, fs) {
    const cpl = Math.max(8, W / (fs * 0.48));
    return lines.reduce((a, { t }) => {
      const s = t.trim();
      if (/^#\s/.test(s)) return a + 2;
      return a + Math.max(1, Math.ceil(s.length / cpl));
    }, 0);
  }

  function autoEsquema(sp, ctx, dim = null) {
    const n = sp.imgs.length;
    if (!n) return 'libre';
    const rs = sp.imgs.map((im) => ctx.ratio(ctx.url(im.src)) || 4 / 3);
    const textLines = sp.lines.filter((l) => l.t.trim()).length;
    if (n === 1) {
      // the photo goes centred at the top or bottom (depending on where it is in the text) whenever it fits with the text;
      // only if the text is long and the photo is vertical, it goes to one side (and the text goes on below it)
      const est = dim ? estimateLines(sp.lines, dim.W, dim.fs) * dim.G : textLines * 20;
      const cabe = !dim || est + dim.H * 0.3 + dim.G <= dim.H;
      if (rs[0] < 0.9 && !cabe && !sp.imgs[0].tam) return 'lado';
      return 'enlinea';
    }
    if (textLines > 3) return 'enlinea';
    if (n === 2) return textLines <= 3 ? 'collage' : rs.every((r) => r < 0.9) ? 'mosaico' : 'arriba';
    if (n === 3) return textLines <= 3 ? 'collage' : 'destacada';
    return textLines <= 4 ? 'collage' : 'mosaico';
  }

  /* ---------- Whole page ---------- */
  // opts: { cfg, num, lado: 'izq'|'der', url, ratio, edit }
  function renderPage(text, opts) {
    const c = opts.cfg, S = c.size;
    G = c.g;
    CUENTA = { ...(opts.cuenta || {}) };
    COLOREAR = c['colorear-codigo'] !== 'no';
    AJUSTAR_TABLAS = c['ajustar-tablas'] !== 'no';
    RAMAS = [c.titulos, c.tapa, mix(c.acento, c.tinta, 0.5), mix(c.titulos, c.tapa, 0.5), mix(c.acento, c.titulos, 0.6)];
    const PW = S.w * BASE, PH = S.h * BASE;
    const fs = G * c.esc;
    const inner = 2 * BASE, outer = 1.5 * BASE;
    const top = G * Math.ceil(34 / G);                // top margin: whole lines
    const bottom = PH - G * Math.floor((PH - 34) / G); // and below, what is left (≥ 34 px) for the number
    const lado = opts.lado || 'der';                 // der = right-hand page (the binding is on the left)
    const left = lado === 'der' ? inner : outer;
    const W = PW - inner - outer;
    let H = PH - top - bottom;
    const sp = splitPage(text);
    if (opts.heredado && cierraHeredado(sp.lines)) {
      const k = sp.lines.findIndex((l) => l.t.trim());
      sp.lines.splice(Math.max(0, k), 0, { t: `:::${opts.heredado.tipo}+ ${opts.heredado.titulo}`, i: -1 });
    }
    const ctx = { url: opts.url, ratio: opts.ratio, cinta: c.cinta !== 'no', seed: (opts.num || 1) * 7 + 3 };
    let esq = sp.esquema && ESQUEMAS[sp.esquema] ? sp.esquema : autoEsquema(sp, ctx, { W: PW - inner - outer, fs: G * c.esc, G, H: PH - top - bottom - (/^#\s/.test((sp.lines.find((l) => l.t.trim()) || { t: '' }).t.trim()) ? 2 * G : 0) });
    if (!sp.imgs.length && ESQUEMAS[esq].fotos) esq = 'libre';
    const auto = !sp.esquema;
    // with photos, the title (#) of the first line goes above everything, as one would do by hand
    let head = '', H0 = H;
    const k0 = sp.lines.findIndex((l) => l.t.trim());
    if (ESQUEMAS[esq].fotos && esq !== 'abajo' && k0 >= 0 && /^#\s/.test(sp.lines[k0].t.trim())) {
      head = `<div class="texto cabecera">${renderLines([sp.lines[k0]])}</div>`;
      sp.lines.splice(0, k0 + 1);
      while (sp.lines.length && !sp.lines[0].t.trim()) sp.lines.shift();
      H0 = H; H -= 2 * G;
    }
    const estLines = estimateLines(sp.lines, W, fs);
    const textH = Math.min(H * 0.7, estLines * G);
    let body = '';
    const txt = (cls = '') => `<div class="texto ${cls}">${renderLines(sp.lines)}</div>`;
    const fotos = (w, maxH, extra = {}) => fotosHTML(sp.imgs, w, maxH, { ...ctx, ...extra });
    const imgsMax = (min, max) => Math.max(H * min, Math.min(H * max, H - textH - G));

    if (esq === 'enlinea') {
      // groups of consecutive photos (even with blank lines between them), each in its place in the text
      const todo = [...sp.lines.map((l) => ({ ...l })), ...sp.imgs.map((im) => ({ img: im, i: im.i }))].sort((a, b) => a.i - b.i);
      const grupos = [], lineas = [];
      for (let k = 0; k < todo.length; k++) {
        const x = todo[k];
        if (!x.img) { lineas.push(x); continue; }
        const g0 = [x.img];
        let j = k + 1;
        while (j < todo.length && (todo[j].img || !todo[j].t.trim())) { if (todo[j].img) { g0.push(todo[j].img); k = j; } j++; }
        while (lineas.length && !lineas[lineas.length - 1].t.trim()) lineas.pop();   // no gaps around the photo
        lineas.push({ t: '\u0000F' + grupos.length, i: x.i });
        grupos.push(g0);
        while (k + 1 < todo.length && !todo[k + 1].img && !todo[k + 1].t.trim()) k++;
      }
      const libres = Math.max(H * 0.22, (H - estimateLines(lineas.filter((l) => !l.t.startsWith('\u0000')), W, fs) * G - grupos.length * G) / Math.max(1, grupos.length));
      FOTOS_LINEA = grupos.map((g0, k) => {
        const tam = Math.max(...g0.map((im) => im.tam || 0));
        const w = tam ? W * tam : W;
        const maxH = tam ? H * 0.9 : Math.min(H * 0.5, libres);
        return `<div class="foto-linea">${fotosHTML(g0, w, maxH, { ...ctx, seed: ctx.seed + k * 3 }).html}</div>`;
      });
      body = `<div class="texto">${renderLines(lineas)}</div>`;
      FOTOS_LINEA = [];
    } else if (esq === 'dos-columnas') body = txt('columnas');
    else if (esq === 'cornell') body = cornell(sp.lines);
    else if (esq === 'arriba') { const f = fotos(W, imgsMax(0.3, 0.6)); body = f.html + txt(); }
    else if (esq === 'abajo') {   // chosen by hand: photo at the foot of the page; automatic: right below the text, centred
      const f = fotos(W, imgsMax(0.3, 0.6));
      body = auto ? txt() + `<div class="tras-texto">${f.html}</div>` : txt('crece') + f.html;
    }
    else if (esq === 'mosaico') { const f = fotos(W, imgsMax(0.5, 0.8)); body = f.html + txt(); }
    else if (esq === 'collage') { const f = fotos(W - 10, imgsMax(0.45, 0.82), { polaroid: true, cinta: ctx.cinta }); body = f.html + txt(); }
    else if (esq === 'destacada') {
      const [first, ...rest] = sp.imgs;
      const a = fotosHTML([first], W, imgsMax(0.28, 0.5) * (rest.length ? 0.68 : 1), ctx);
      const b = rest.length ? fotosHTML(rest, W, imgsMax(0.28, 0.5) * 0.32 + G, { ...ctx, seed: ctx.seed + 5 }) : { html: '' };
      body = a.html + b.html + txt();
    } else if (esq === 'lado') {
      const rs = sp.imgs.map((im) => ctx.ratio(ctx.url(im.src)) || 4 / 3);
      // column: all stacked with the same width, not over the height of the page
      const caps = sp.imgs.filter((im) => im.alt).length * G;
      const sumInv = rs.reduce((a, r) => a + 1 / r, 0);
      let cw = Math.min(W * 0.44, (H * 0.92 - caps - 8 * (rs.length - 1)) / sumInv);   // narrow: the text beside is not left in a column
      cw = Math.max(W * 0.3, cw);
      const col = sp.imgs.map((im, k) => fotosHTML([im], cw, H, { ...ctx, seed: ctx.seed + k }).html).join('');
      const side = lado === 'der' ? 'derecha' : 'izquierda';
      // the column of photos floats at one side and the text goes round it: when the photo ends, it goes on below at full width
      body = `<div class="texto lado-flot ${side}" style="--cw:${cw.toFixed(1)}px"><div class="col-fotos snap">${col}</div>${renderLines(sp.lines)}</div>`;
    } else body = txt();
    body = head + body;
    H = H0;

    const oscuro = c.paper.oscuro ? ' oscuro' : '';
    const num = c.numeros !== 'no' && opts.num ? `<div class="num">${opts.num}</div>` : '';
    const imp = opts.imprimir ? papelSVG(c, PW, PH, lado) : '';
    return {
      esquema: esq, auto,
      html: `<div class="hoja papel-${c.papel} lado-${lado} enc-${c.encuadernacion}${oscuro}${c.justificar !== 'no' ? ' justificado' : ''} cod-${c['estilo-codigo']}${opts.imprimir ? ' imp' : ''}" lang="es" style="width:${PW}px;height:${PH}px">` +
        imp + `<div class="area esq-${esq}" style="left:${left}px;top:${top}px;width:${W}px;height:${H}px">${body}</div>${num}</div>`,
    };
  }

  // For the PDF: the paper (dots, rules or grid) and the holes drawn with real SVG shapes,
  // which the PDF keeps as vectors (sharp at any zoom); CSS backgrounds would be kept as images
  function papelSVG(c, PW, PH, lado) {
    const g = c.g, pt = c.pt, b = c.base, p = c.paper.punto, f = (n) => +n.toFixed(2);
    let s = '';
    if (c.papel === 'puntos') {
      const r = f(pt + 0.25);   // one <circle> per dot (a single path with arcs turns into lines when printed)
      s += `<g fill="${p}">`;
      for (let y = b % g; y < PH; y += g) for (let x = g; x < PW; x += g) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
      s += '</g>';
    } else if (c.papel === 'rayas') {
      for (let y = (b + 2) % g; y < PH; y += g) s += `<rect x="0" y="${f(y)}" width="${PW}" height="${pt}" fill="${p}" fill-opacity=".85"/>`;
    } else if (c.papel === 'cuadricula') {
      for (let y = b % g; y < PH; y += g) s += `<rect x="0" y="${f(y)}" width="${PW}" height="${pt}" fill="${p}" fill-opacity=".7"/>`;
      for (let x = 0; x < PW; x += g) s += `<rect x="${f(x)}" y="0" width="${pt}" height="${PH}" fill="${p}" fill-opacity=".7"/>`;
    }
    if (c.encuadernacion === 'espiral' || c.encuadernacion === 'anillas') {   // holes, on the side of the spine, on the rows of dots
      const cx = lado === 'der' ? 11 : PW - 11, paso = c.encuadernacion === 'anillas' ? 4 * g : g, r = c.encuadernacion === 'anillas' ? 4.8 : 3.5;
      s += `<g fill="#19161e" fill-opacity="${c.encuadernacion === 'anillas' ? .5 : .55}">`;
      for (let y = c.encuadernacion === 'anillas' ? b % paso : b % g; y < PH; y += paso) s += `<circle cx="${cx}" cy="${f(y)}" r="${r}"/>`;
      s += '</g>';
    }
    return `<svg class="papel-svg" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}" aria-hidden="true">${s}</svg>`;
  }

  function cornell(lines) {
    const filas = [];
    let cur = null;
    const resumen = [];
    let enResumen = false;
    for (const l of lines) {
      const s = l.t.trim();
      if (/^(resumen|Σ)\s*:?/i.test(s) && !/^#/.test(s)) { enResumen = true; resumen.push({ t: s.replace(/^(resumen|Σ)\s*:?\s*/i, ''), i: l.i }); continue; }
      if (enResumen) { resumen.push(l); continue; }
      const q = s.match(/^(?:#{1,3}\s+|\?\s*)(.*)$/);
      if (q) { cur = { q: q[1], ls: [] }; filas.push(cur); continue; }
      if (!cur) { cur = { q: '', ls: [] }; filas.push(cur); }
      cur.ls.push(l);
    }
    return `<div class="cornell">` + filas.map((f) =>
      `<div class="fila-c"><div class="pregunta">${inline(f.q)}</div><div class="ideas">${renderLines(f.ls)}</div></div>`).join('') +
      `</div>` + (resumen.length ? `<div class="resumen"><span class="etq">${say('Summary')}</span>${renderLines(resumen.filter((r) => r.t.trim()))}</div>` : '');
  }

  // CSS variables of the notebook (paper, ink, font) for the sheet
  // marker stroke for the titles: irregular shape, in the colour of the highlighter
  const trazo = (color) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 24' preserveAspectRatio='none'>` +
    `<path fill='${color}' fill-opacity='.5' d='M4 7 C40 3 110 2 196 5 C199 8 199 15 195 18 C140 21 70 22 6 20 C2 17 1 10 4 7 Z'/>` +
    `<path fill='${color}' fill-opacity='.25' d='M10 4 C70 1 140 1 192 3 L193 6 C140 4 70 5 11 8 Z'/></svg>`)}")`;
  // Paper backgrounds, holes and underlines as SVG: in the PDF they stay vectors (CSS gradients are
  // printed as low resolution images: dots that disappear, pixelated holes, blurry underlines)
  const svgURL = (w, h, body, extra = '') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'${extra}>${body}</svg>`)}")`;
  function fondosSVG(c) {
    const g = c.g, pt = c.pt, p = c.paper.punto;
    return {
      puntos: svgURL(g, g, `<circle cx='${g / 2}' cy='${g / 2}' r='${(pt + 0.25).toFixed(2)}' fill='${p}'/>`),
      cuadricula: svgURL(g, g, `<rect x='0' y='0' width='${g}' height='${pt}' fill='${p}' fill-opacity='.7'/><rect x='0' y='${pt}' width='${pt}' height='${g - pt}' fill='${p}' fill-opacity='.7'/>`),
      rayas: svgURL(g, g, `<rect x='0' y='0' width='${g}' height='${pt}' fill='${p}' fill-opacity='.85'/>`),
      agujeros: svgURL(14, g, `<circle cx='7' cy='${g / 2}' r='3.5' fill='#19161e' fill-opacity='.55'/>`),
      anillas: svgURL(14, g * 4, `<circle cx='7' cy='${g * 2}' r='4.8' fill='#19161e' fill-opacity='.5'/>`),
      banda: svgURL(100, 100, `<rect x='0' y='58' width='100' height='34' fill='${c.acento}' fill-opacity='.5'/>`, ` preserveAspectRatio='none'`),
      marca: svgURL(100, 20, `<path d='M3 2 L99 0 L97 19 L0 20 Z' fill='${c.acento}'/>`, ` preserveAspectRatio='none'`),
      raya: svgURL(15, 4, `<rect x='0' y='1.2' width='9' height='1.6' fill='${c.tinta}'/>`),
    };
  }
  function vars(c) {
    const F = fondosSVG(c);
    return `--img-puntos:${F.puntos};--img-cuadricula:${F.cuadricula};--img-rayas:${F.rayas};--img-agujeros:${F.agujeros};--img-anillas:${F.anillas};` +
      `--img-banda:${F.banda};--img-marca:${F.marca};--img-raya:${F.raya};` +
      `--trazo:${trazo(c.acento)};--ad:${c.ad.toFixed(4)};--base:${c.base.toFixed(2)}px;--g:${c.g}px;--pt:${c.pt}px;--papel:${c.paper.fondo};--punto:${c.paper.punto};--tinta:${c.tinta};--titulos:${c.titulos};` +
      `--acento:${c.acento};--letra:"${c.letra}";--fs:${(c.g * c.esc).toFixed(2)}px;--fx:${Math.max(0.3, Math.min(3, parseFloat(c['escala-formulas']) || 1))};--tapa:${c.tapa};` +
      `--fc-linea:"${c['codigo-linea']}";--fc-bloque:"${c['codigo-bloque']}";` +
      `--xt:${parseFloat(c['escala-tablas']) || 1};--xc-linea:${parseFloat(c['escala-codigo-linea']) || 1};--xc-bloque:${parseFloat(c['escala-codigo-bloque']) || 1};` +
      `--c-fg:${c.cod.fg};--c-bg:${c.cod.bg || 'transparent'};--c-kw:${c.cod.kw};--c-str:${c.cod.str};--c-num:${c.cod.num};--c-com:${c.cod.com};--c-fn:${c.cod.fn};--c-dec:${c.cod.dec}`;
  }

  window.Motor = {
    G: BASE, TAMANOS, PAPELES, COLORES_PAPEL, PALETAS, ENCUADERNACIONES, ESQUEMAS, LETRAS_A_MANO, DEFAULTS,
    parse, serialize, config, splitPage, setEsquema, marcas, setMarcas, colorMarca, COLORES_MARCA, MARCADOR_RE, renderPage, vars, esc, inline, luma, mix, isHex, snap, setAutoEscala, setLineaBase, ESCALA_FUENTE, BLOQUES, contarBloques, bloqueAbierto,
  };
})();
