/* =========================================================
   Diapositario — interface (library, editor, stage, styles,
   colours, fonts, images, presenting, PDF, Pinterest)
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const M = window.Motor;
const { esc } = M;

const src = $('#src');
let state = { recent: [], paletas: [], openSubjects: [] };
let lib = { root: '', subjects: [] };
let current = null;          // { file, dir, name, path }
let systemFonts = [], installed = [], gCatalog = null;
let deck = null;             // { parsed, html: [..], fits: [..] }
let curSlide = 0;
let curImg = 0;     // which image of the slide is being adjusted (if there are several)

/* ---------------------------------------------------------
   Settings in the front matter
   --------------------------------------------------------- */
const getMeta = () => M.fullMeta(M.splitFront(src.value).meta);
const rawMeta = () => M.splitFront(src.value).meta;

function setMetas(obj, { render: doRender = true } = {}) {
  const text = src.value;
  const fm = M.splitFront(text);
  let lines = fm.raw ? fm.raw.replace(/^---[ \t]*\n/, '').replace(/\n---[ \t]*\n?$/, '').split('\n') : [];
  for (const [key, value] of Object.entries(obj)) {
    const idx = lines.findIndex((l) => l.trim().toLowerCase().startsWith(key + ':'));
    if (value == null) { if (idx >= 0) lines.splice(idx, 1); continue; }
    const line = `${key}: ${value}`;
    if (idx >= 0) lines[idx] = line; else lines.push(line);
  }
  const head = `---\n${lines.join('\n')}\n---\n`;
  const out = head + (fm.raw ? text.slice(fm.raw.length) : '\n' + text);
  const delta = out.length - text.length;
  const pos = src.selectionStart, scroll = src.scrollTop;
  src.value = out;
  src.selectionStart = src.selectionEnd = Math.max(0, pos + delta);
  src.scrollTop = scroll;
  saveSoon();
  applyMetaUI();
  if (doRender) scheduleRender(0);
}
const setMeta = (k, v, o) => setMetas({ [k]: v }, o);

function applyMetaUI() {
  const m = getMeta();
  $('#btn-estilo b').textContent = M.ESTILOS[m.estilo].nombre;
  for (const k of M.COLOR_KEYS) $(`.sw[data-slot="${k}"] i`).style.background = m[k];
  for (const k of ['fuente-titulos', 'fuente-texto']) {
    const s = $(`.font-btn[data-slot="${k}"] span`);
    s.textContent = m[k]; s.style.fontFamily = `'${m[k]}', sans-serif`;
  }
  $('#decoracion').value = m.decoracion;
  $('#numeros').checked = m.numeros !== 'no';
  $('#margen').value = M.MARGENES[m.margen] ? m.margen : 'amplios';
  $('#transicion').value = m.transicion || 'suave';
}

/* ---------------------------------------------------------
   Render: text → slides (font fitting measured at real size)
   --------------------------------------------------------- */
function imgURL(s) {
  if (/^(https?:|data:|file:|blob:)/.test(s)) return s;
  if (s.startsWith('/')) return window.api.fileURL(s);
  return current ? window.api.fileURL(current.dir + '/' + s.replace(/^\.\//, '')) : s;
}
const fontReady = new Set();
async function loadFonts(meta) {
  const fams = [meta['fuente-titulos'], meta['fuente-texto']];
  await Promise.all(fams.flatMap((f) => (fontReady.has(f) ? [] : [400, 700].map((w) =>
    document.fonts.load(`${w} 40px "${f}"`).then(() => fontReady.add(f)).catch(() => {})))));
  ensureFonts(fams);
}
// Fonts of the styles that are not in the computer are installed from Google Fonts (once)
const triedFonts = new Set();
async function ensureFonts(fams) {
  const have = new Set(localFamilies());
  const missing = fams.filter((f) => !have.has(f) && !triedFonts.has(f));
  if (!missing.length) return;
  missing.forEach((f) => triedFonts.add(f));
  try {
    if (!gCatalog) { gCatalog = await window.api.googleCatalog(); gCatalog.sort((a, b) => (a.popularity || 1e9) - (b.popularity || 1e9)); }
  } catch { return; }
  for (const f of missing) {
    const meta = gCatalog.find((x) => x.family === f);
    if (!meta) continue;
    setStatus(`${say('Installing the font')} ${f} ${say('from Google Fonts…')}`);
    try {
      const files = await window.api.googleInstall({ family: f, styles: meta.styles });
      installed.push(...files); await registerFonts(files);
      fontReady.delete(f);
      setStatus(`${say('Font face')} ${f} instalada.`);
      scheduleRender(0);
    } catch { setStatus(`${say('Could not install')} ${f} ${say('(offline?); a similar one is used.')}`); }
  }
}

const aspectCache = new Map();
let aspect = () => null;
async function buildDeck(text) {
  const parsed = M.parse(text);
  aspect = await M.loadAspects(parsed, imgURL, aspectCache);     // proportion of each image, so as not to crop them
  const ctx = { img: imgURL, aspect };
  const meas = $('#measure');
  meas.style.cssText = M.deckVars(parsed.meta);
  meas.innerHTML = M.renderSlides(parsed, ctx).join('');
  await Promise.all($$('#measure img').map((i) => i.decode().catch(() => {})));
  const fits = M.measureFits(meas);
  meas.innerHTML = '';
  const html = M.renderSlides(parsed, { img: imgURL, aspect, fits });
  return { parsed, html, fits, vars: M.deckVars(parsed.meta) };
}

function miniSlide(html, w, vars) {
  const k = w / M.W;
  return `<div class="mini-slide" style="width:${w}px;height:${Math.round(w * 9 / 16)}px;${vars}"><div style="width:1280px;height:720px;transform:scale(${k});transform-origin:0 0">${html}</div></div>`;
}

async function render() {
  if (!current) {
    $('#stage-inner').innerHTML = '';
    $('#stage').querySelector('.stage-empty')?.remove();
    $('#stage').insertAdjacentHTML('beforeend', ('<div class="stage-empty">' + say('Choose a presentation on the left,') + '<br>' + say('or create a folder with ＋.') + '</div>'));
    $('#strip').innerHTML = ''; $('#status-n').textContent = '';
    return;
  }
  $('#stage .stage-empty')?.remove();
  const meta = getMeta();
  await loadFonts(meta);
  const text = src.value;
  const d = await buildDeck(text);
  if (src.value !== text) return;               // typing went on: another render will come
  deck = d;
  const n = deck.html.length;
  curSlide = Math.min(curSlide, Math.max(0, n - 1));
  $('#strip').style.cssText = deck.vars;
  $('#strip').innerHTML = deck.html.map((h, i) => `<div class="thumb${i === curSlide ? ' on' : ''}" data-i="${i}" title="${M.LAYOUTS[deck.parsed.slides[i].layout].nombre}">
      ${miniSlide(h, 152, '')}<span class="n">${i + 1}</span><span class="tag">${M.LAYOUTS[deck.parsed.slides[i].layout].nombre}</span></div>`).join('');
  showSlide(curSlide, { scroll: false });
  $('#status-n').textContent = n === 1 ? '1 diapositiva' : `${n} diapositivas`;
  const reduced = deck.fits.filter((f) => f < 0.75).length;
  if (reduced) { $('#status-msg').textContent = `⚠ ${reduced} ${say('slide(s) with a lot of text: the font has been reduced a lot.')}`; $('#status-msg').className = 'warn'; }
  else if ($('#status-msg').className === 'warn') setStatus(say('Ready'));
  if (show.on) drawShow(false);
  sendPresenter();
}
let renderTimer;
function scheduleRender(ms = 200) { clearTimeout(renderTimer); renderTimer = setTimeout(render, ms); }
function setStatus(t) { const m = $('#status-msg'); m.textContent = t; m.className = ''; }

/* Stage: the current slide, scaled to the space there is */
function fitStage() {
  const st = $('#stage'), inner = $('#stage-inner');
  const k = Math.min((st.clientWidth - 40) / M.W, (st.clientHeight - 40) / M.H);
  inner.style.transform = `scale(${k}) translate(-50%, -50%)`;
}
new ResizeObserver(fitStage).observe($('#stage'));

function showSlide(i, { scroll = true } = {}) {
  if (!deck || !deck.html.length) { $('#stage-inner').innerHTML = ''; return; }
  const prev = curSlide;
  curSlide = Math.max(0, Math.min(deck.html.length - 1, i));
  if (prev !== curSlide) curImg = 0;
  $('#stage-inner').style.cssText = deck.vars;
  $('#stage-inner').innerHTML = deck.html[curSlide];
  fitStage();
  $$('#strip .thumb').forEach((t) => t.classList.toggle('on', +t.dataset.i === curSlide));
  if (scroll) $(`#strip .thumb[data-i="${curSlide}"]`)?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  const s = deck.parsed.slides[curSlide];
  $('#slide-n').textContent = `${curSlide + 1} / ${deck.html.length}`;
  const sel = $('#sel-layout');
  sel.innerHTML = `<option value="">${say('Automatic (')}${M.LAYOUTS[s.dir.layout ? detectAuto(s) : s.layout].nombre})</option>` +
    Object.entries(M.LAYOUTS).map(([k, v]) => `<option value="${k}">${v.nombre}</option>`).join('');
  sel.value = s.dir.layout || '';
  $('#btn-variant').textContent = `${say('🎲 Variant')} ${s.v}/${M.LAYOUTS[s.layout].v}`;
  $('#btn-variant').disabled = M.LAYOUTS[s.layout].v < 2;
  $('#sel-tono').value = s.dir.tono || '';
  $('#chk-limpia').checked = !!s.dir.limpia;
  const imgs = s.blocks.filter((b) => b.t === 'img');
  if (curImg >= imgs.length) curImg = 0;
  const img = imgs[curImg];
  $('#img-ctrls').classList.toggle('hidden', !img);
  const sn = $('#sel-imgn');
  sn.classList.toggle('hidden', imgs.length < 2);
  sn.innerHTML = imgs.map((b, k) => `<option value="${k}">${say('Image')} ${k + 1}${b.alt ? ' · ' + M.esc(b.alt.slice(0, 18)) : ''}</option>`).join('');
  sn.value = String(curImg);
  if (img) {
    $('#sel-imgfit').value = img.opts.fit;
    $('#img-size').value = img.opts.size || 0;
    $('#img-size-val').textContent = img.opts.size ? img.opts.size + ' %' : 'auto';
    $('#img-hint').textContent = img.opts.fit === 'rellenar' ? say('drag the photo to frame it') : say('shown whole');
    $('#stage-inner').classList.toggle('encuadre', img.opts.fit === 'rellenar');
  } else $('#stage-inner').classList.remove('encuadre');
}

/* ---------------------------------------------------------
   Image of the slide: whole / fill, size and framing
   (saved after the image: ![](foto.jpg){rellenar 40% 20% tamaño 50%})
   --------------------------------------------------------- */
function setImgOpts(i, change, k = curImg) {
  const s = M.parse(src.value).slides[i];
  if (!s) return;
  const lines = src.value.split('\n');
  for (let n = s.start; n < s.end; n++) {
    const m = lines[n].match(M.IMG_RE);
    if (!m || k-- > 0) continue;
    const o = { ...M.parseImgOpts(m[3]), ...change };
    const opt = M.imgOptsText(o);
    lines[n] = lines[n].replace(/\)\s*(\{[^{}]*\})?\s*$/, ')' + (opt ? `{${opt}}` : ''));
    const pos = src.selectionStart;
    src.value = lines.join('\n');
    src.selectionStart = src.selectionEnd = Math.min(pos, src.value.length);
    saveSoon(); scheduleRender(0);
    return;
  }
}
$('#sel-imgn').onchange = (e) => { curImg = +e.target.value; showSlide(curSlide, { scroll: false }); };
$('#sel-imgfit').onchange = (e) => setImgOpts(curSlide, { fit: e.target.value });
$('#img-size').addEventListener('input', (e) => { $('#img-size-val').textContent = +e.target.value ? e.target.value + ' %' : 'auto'; });
$('#img-size').addEventListener('change', (e) => setImgOpts(curSlide, { size: +e.target.value || null }));
$('#img-reset').onclick = () => setImgOpts(curSlide, { fit: 'entera', pos: null, size: null });
// Framing: with «Fill», dragging the photo on the stage changes which part is seen
$('#stage').addEventListener('mousedown', (e) => {
  // with several images, clicking one chooses it in the bar
  const any = e.target.closest('#stage-inner img[data-k]');
  if (any && +any.dataset.k !== curImg && $('#sel-imgn').options.length > 1) { curImg = +any.dataset.k; $('#sel-imgn').value = String(curImg); showSlide(curSlide, { scroll: false }); return; }
  const im = e.target.closest('#stage-inner img[data-fit="rellenar"]');
  if (!im || e.button !== 0) return;
  e.preventDefault();
  const cs = getComputedStyle(im).objectPosition.split(' ').map(parseFloat);
  let [px, py] = [isNaN(cs[0]) ? 50 : cs[0], isNaN(cs[1]) ? 50 : cs[1]];
  const r = im.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, p0 = [px, py];
  // how much of the image is left over on each axis (what it can move)
  const ar = im.naturalWidth / im.naturalHeight, boxAr = r.width / r.height;
  const spanX = ar > boxAr ? r.height * ar - r.width : 0, spanY = ar < boxAr ? r.width / ar - r.height : 0;
  document.body.style.cursor = 'grabbing';
  const mv = (ev) => {
    px = spanX ? Math.min(100, Math.max(0, p0[0] - (ev.clientX - x0) / spanX * 100)) : 50;
    py = spanY ? Math.min(100, Math.max(0, p0[1] - (ev.clientY - y0) / spanY * 100)) : 50;
    im.style.objectPosition = `${px}% ${py}%`;
  };
  const up = () => {
    window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up);
    document.body.style.cursor = '';
    if (Math.abs(px - p0[0]) > 0.5 || Math.abs(py - p0[1]) > 0.5) setImgOpts(curSlide, { pos: [px, py] }, +(im.dataset.k || 0));
  };
  window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
});
// Layout that would be chosen automatically (without the directive)
function detectAuto(s) {
  const lines = src.value.split('\n').slice(s.start, s.end).map((l) => l.replace(/\s*\{[^{}]*\}\s*$/, '').replace(/^\s*\{[^{}]*\}\s*$/, ''));
  const tmp = M.parse((s.index === 0 ? '' : '# x\n\n---\n') + lines.join('\n'));
  return (tmp.slides[s.index === 0 ? 0 : 1] || s).layout;
}

/* Cursor of the editor ↔ slide */
function lineAtCursor() { return src.value.slice(0, src.selectionStart).split('\n').length - 1; }
function slideAtLine(line) {
  if (!deck) return 0;
  const ss = deck.parsed.slides;
  let k = 0;
  for (let i = 0; i < ss.length; i++) if (ss[i].start <= line) k = i;
  return k;
}
function syncFromCursor() {
  if (!deck) return;
  const i = slideAtLine(lineAtCursor());
  if (i !== curSlide) { showSlide(i); sendPresenter(); }
}
['click', 'keyup'].forEach((ev) => src.addEventListener(ev, syncFromCursor));
function goToLine(n) {
  const lines = src.value.split('\n');
  const pos = lines.slice(0, n).reduce((a, l) => a + l.length + 1, 0);
  src.focus();
  src.setSelectionRange(pos, pos + (lines[n] || '').length);
  const lh = parseFloat(getComputedStyle(src).lineHeight) || 21;
  src.scrollTop = Math.max(0, n * lh - src.clientHeight / 3);
}
$('#strip').addEventListener('click', (e) => {
  const t = e.target.closest('.thumb');
  if (!t) return;
  const i = +t.dataset.i;
  showSlide(i); sendPresenter();
  goToLine(deck.parsed.slides[i].start);
});
$('#stage').addEventListener('dblclick', () => deck && goToLine(deck.parsed.slides[curSlide].start));

/* ---------------------------------------------------------
   Directives of a slide: {layout variant tone limpia}
   --------------------------------------------------------- */
function setSlideDir(i, change) {
  const s = M.parse(src.value).slides[i];          // always on the current text, even if it is not repainted yet
  if (!s) return;
  const dir = { ...s.dir, ...change };
  for (const k of Object.keys(dir)) if (dir[k] == null || dir[k] === '' || dir[k] === false) delete dir[k];
  const words = [dir.layout, dir.v, dir.tono, dir.limpia ? 'limpia' : null].filter(Boolean).join(' ');
  const lines = src.value.split('\n');
  let done = false;
  for (let n = s.start; n < s.end && !done; n++) {
    const l = lines[n];
    if (/^\s*\{[^{}]*\}\s*$/.test(l)) {                    // its own line {…}
      if (words) lines[n] = `{${words}}`; else lines.splice(n, 1);
      done = true;
    } else if (/^#{1,3}\s/.test(l)) {                      // title: {…} at the end
      lines[n] = l.replace(/\s*\{[^{}]*\}\s*$/, '') + (words ? ` {${words}}` : '');
      done = true;
    }
  }
  if (!done && words) {
    let n = s.start; while (n < s.end && !lines[n].trim()) n++;
    lines.splice(n, 0, `{${words}}`);
  }
  const pos = src.selectionStart;
  src.value = lines.join('\n');
  src.selectionStart = src.selectionEnd = Math.min(pos, src.value.length);
  saveSoon(); scheduleRender(0);
}
$('#sel-layout').onchange = (e) => setSlideDir(curSlide, { layout: e.target.value || null, v: null });
$('#sel-tono').onchange = (e) => setSlideDir(curSlide, { tono: e.target.value || null });
$('#chk-limpia').onchange = (e) => setSlideDir(curSlide, { limpia: e.target.checked || null });
function nextVariant() {
  if (!deck) return;
  const s = deck.parsed.slides[curSlide], nv = M.LAYOUTS[s.layout].v;
  if (nv < 2) return;
  setSlideDir(curSlide, { v: (s.v % nv) + 1 });
}
$('#btn-variant').onclick = nextVariant;

/* ---------------------------------------------------------
   Settings bar
   --------------------------------------------------------- */
$('#decoracion').innerHTML = Object.entries(M.DECORACIONES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('#decoracion').onchange = (e) => setMeta('decoracion', e.target.value);
$('#btn-remix').onclick = () => setMeta('semilla', String(Math.floor(Math.random() * 99999)));
$('#numeros').onchange = (e) => setMeta('numeros', e.target.checked ? 'si' : 'no');
$('#margen').innerHTML = Object.entries(M.MARGENES).map(([k, v]) => `<option value="${k}">${say('Margins')} · ${v.nombre}</option>`).join('');
$('#margen').onchange = (e) => setMeta('margen', e.target.value);
$('#transicion').onchange = (e) => setMeta('transicion', e.target.value, { render: false });

/* Style gallery: your current slide in each style */
function openEstilos(anchor) {
  closePops();
  if (!current || !deck) return;
  const m = getMeta();
  const raw = rawMeta();
  $('#estilo-grid').innerHTML = Object.entries(M.ESTILOS).map(([id, e]) => {
    const meta = { ...raw, estilo: id, ...M.pickStyle(id) };
    const parsed = M.parse(src.value);
    parsed.meta = M.fullMeta(meta);
    const html = M.renderSlides(parsed, { img: imgURL, aspect, fits: deck.fits })[curSlide] || '';
    return `<div class="estilo-card${id === m.estilo ? ' on' : ''}" data-e="${id}">${miniSlide(html, 296, M.deckVars(parsed.meta))}
      <div class="nm"><b>${e.nombre}</b><span class="mini">${e.desc}</span></div></div>`;
  }).join('');
  showPop($('#estilo-pop'), anchor);
  Object.values(M.ESTILOS).forEach((e) => ensureFonts([e['fuente-titulos'], e['fuente-texto']]));
}
$('#btn-estilo').onclick = (e) => openEstilos(e.currentTarget);
$('#estilo-grid').addEventListener('click', (e) => {
  const c = e.target.closest('[data-e]');
  if (!c) return;
  const prev = paletteNow();
  setMetas({ estilo: c.dataset.e, ...M.pickStyle(c.dataset.e) });
  palHistory.push(prev);
  $$('.estilo-card').forEach((x) => x.classList.toggle('on', x === c));
});

/* ---------------------------------------------------------
   Colour wheel of a slot (background, ink, accent, accent2, soft)
   --------------------------------------------------------- */
const SLOT_NAMES = { fondo: say('Background'), tinta: say('Text'), acento: say('Accent'), acento2: say('Accent 2'), suave: say('Soft background (cards and boxes)') };
const wheel = $('#wheel'), wctx = wheel.getContext('2d');
let cSlot = null, hsv = { h: 0, s: 0, v: 1 };
function hsv2rgb(h, s, v) { const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)].map((x) => Math.round(x * 255)); }
function hex2hsv(hex) {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx };
}
function drawWheel() {
  const R = wheel.width / 2, img = wctx.createImageData(wheel.width, wheel.height);
  for (let y = 0; y < wheel.height; y++) for (let x = 0; x < wheel.width; x++) {
    const dx = x - R, dy = y - R, d = Math.hypot(dx, dy), i = (y * wheel.width + x) * 4;
    if (d > R) { img.data[i + 3] = 0; continue; }
    const [r, g, b] = hsv2rgb((Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, d / R, hsv.v);
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  wctx.putImageData(img, 0, 0);
}
function placeDot() {
  const R = 110, a = hsv.h * Math.PI / 180;
  $('#wheel-dot').style.left = (R + Math.cos(a) * hsv.s * R) + 'px';
  $('#wheel-dot').style.top = (R + Math.sin(a) * hsv.s * R) + 'px';
}
function contrastNote(hex) {
  const m = getMeta();
  const c = (a, b) => M.contrast(a, b).toFixed(1);
  const t = {
    fondo: `${say('Text on this background:')} <b>${c(m.tinta, hex)}</b> ${say('(min. 7) · accent:')} <b>${c(m.acento, hex)}</b> ${say('(min. 3)')}`,
    tinta: `${say('On the background:')} <b>${c(hex, m.fondo)}</b> ${say('(min. 7) · on the soft one:')} <b>${c(hex, m.suave)}</b>`,
    acento: `${say('On the background:')} <b>${c(hex, m.fondo)}</b> ${say('(min. 3 for titles and bold text)')}`,
    acento2: `${say('On the background:')} <b>${c(hex, m.fondo)}</b>`,
    suave: `${say('Text on the soft one:')} <b>${c(m.tinta, hex)}</b> ${say('(min. 5.5)')}`,
  };
  $('#contrast-note').innerHTML = (say('Contrast ·') + ' ') + t[cSlot];
}
let metaTimer;
function commitColor(hex, { redraw = false } = {}) {
  $('#hex').value = hex; $('#color-preview').style.background = hex;
  $(`.sw[data-slot="${cSlot}"] i`).style.background = hex;
  if (redraw) drawWheel();
  placeDot(); contrastNote(hex);
  // immediate view without laying out again
  $$('#stage-inner .slide, #strip .slide').forEach((s) => s.style.setProperty('--' + cSlot, hex));
  clearTimeout(metaTimer);
  const slot = cSlot;
  metaTimer = setTimeout(() => setMeta(slot, hex), 220);
}
function setFromHex(hex) { hsv = hex2hsv(hex); $('#val').value = Math.round(hsv.v * 100); drawWheel(); commitColor(hex); }
function pickAt(ev) {
  const r = wheel.getBoundingClientRect(), R = r.width / 2, dx = ev.clientX - r.left - R, dy = ev.clientY - r.top - R;
  hsv.h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360; hsv.s = Math.min(1, Math.hypot(dx, dy) / R);
  commitColor(M.rgb2hex(hsv2rgb(hsv.h, hsv.s, hsv.v)));
}
wheel.addEventListener('mousedown', (e) => {
  pickAt(e);
  const mv = (ev) => pickAt(ev), up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
  window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
});
$('#val').addEventListener('input', (e) => { hsv.v = e.target.value / 100; commitColor(M.rgb2hex(hsv2rgb(hsv.h, hsv.s, hsv.v)), { redraw: true }); });
$('#hex').addEventListener('input', (e) => { let v = e.target.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (M.validHex(v)) setFromHex(v.toUpperCase()); });
function openColor(slot, anchor) {
  closePops();
  if (!current) { setStatus(say('Open a presentation first.')); return; }
  cSlot = slot;
  const hex = getMeta()[slot].toUpperCase();
  $('#color-pop .pop-title').textContent = SLOT_NAMES[slot];
  const rec = $('#recent');
  rec.innerHTML = (state.recent.length ? state.recent : ['#FFFFFF', '#141414']).map((c) => `<button style="background:${c}" data-c="${c}" title="${c}"></button>`).join('');
  rec.onclick = (e) => e.target.dataset.c && setFromHex(e.target.dataset.c);
  hsv = hex2hsv(hex); $('#val').value = Math.round(hsv.v * 100);
  $('#hex').value = hex; $('#color-preview').style.background = hex;
  drawWheel(); placeDot(); contrastNote(hex);
  $('#color-pop').dataset.start = hex;
  showPop($('#color-pop'), anchor);
}
function rememberColor() {
  const pop = $('#color-pop');
  if (pop.classList.contains('hidden')) return;
  const hex = $('#hex').value.toUpperCase();
  if (M.validHex(hex) && hex !== pop.dataset.start) { state.recent = [hex, ...state.recent.filter((c) => c !== hex)].slice(0, 14); persist(); }
}
$$('.sw').forEach((b) => (b.onclick = () => openColor(b.dataset.slot, b)));

/* ---------------------------------------------------------
   Palettes: generate · Pinterest · saved (with a view of your slide)
   --------------------------------------------------------- */
const paletteNow = () => { const m = getMeta(); return Object.fromEntries(M.COLOR_KEYS.map((k) => [k, m[k].toUpperCase()])); };
const samePal = (a, b) => M.COLOR_KEYS.every((k) => (a[k] || '').toUpperCase() === (b[k] || '').toUpperCase());
const palHistory = [];
function applyPalette(p, { remember = true } = {}) {
  if (!current) { setStatus(say('Open a presentation first.')); return; }
  const prev = paletteNow();
  if (remember && !samePal(prev, p)) { palHistory.push(prev); if (palHistory.length > 40) palHistory.shift(); }
  setMetas(Object.fromEntries(M.COLOR_KEYS.map((k) => [k, p[k].toUpperCase()])));
}
// Card with the current slide painted with palette p
function palCard(p, attrs, extra = '', w = 236) {
  let html = '';
  if (deck && deck.html[curSlide]) {
    const parsed = M.parse(src.value);
    parsed.meta = M.fullMeta({ ...rawMeta(), ...p });
    html = miniSlide(M.renderSlides(parsed, { img: imgURL, aspect, fits: deck.fits })[curSlide], w, M.deckVars(parsed.meta));
  }
  return `<div class="pal-card" ${attrs} title="${M.COLOR_KEYS.map((k) => p[k]).join(' · ')}">${html}
    <div class="dots">${M.COLOR_KEYS.map((k) => `<i style="background:${p[k]}"></i>`).join('')}${extra}</div></div>`;
}
let palTab = 'gen', genMode = 'sorpresa', genItems = [];
$('#gen-modes').innerHTML = Object.entries(M.PAL_MODOS).map(([k, v]) => `<button data-mode="${k}">${v.nombre}</button>`).join('');
function renderGen(fresh = true) {
  if (fresh) genItems = Array.from({ length: 4 }, () => M.genPalette(genMode));
  $$('#gen-modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === genMode));
  const saved = (p) => state.paletas.some((x) => samePal(x, p));
  $('#gen-list').innerHTML = genItems.map((p, i) => palCard(p, `data-g="${i}"`,
    `<button class="save${saved(p) ? ' on' : ''}" data-gsave="${i}" title="${say('Save')}">${saved(p) ? '★' : '☆'}</button>`)).join('');
}
function toggleSaved(p) {
  const clean = Object.fromEntries(M.COLOR_KEYS.map((k) => [k, p[k].toUpperCase()]));
  const i = state.paletas.findIndex((x) => samePal(x, clean));
  if (i >= 0) state.paletas.splice(i, 1); else state.paletas.unshift(clean);
  persist();
}
$('#gen-list').addEventListener('click', (e) => {
  if (e.target.dataset.gsave) { toggleSaved(genItems[+e.target.dataset.gsave]); renderGen(false); return; }
  const c = e.target.closest('[data-g]');
  if (c) applyPalette(genItems[+c.dataset.g]);
});
$('#gen-modes').addEventListener('click', (e) => {
  if (!e.target.dataset.mode) return;
  genMode = e.target.dataset.mode; state.genMode = genMode; persistSoon(); renderGen();
});
$('#gen-btn').onclick = () => renderGen();
$('#pal-undo').onclick = () => { const p = palHistory.pop(); if (p) applyPalette(p, { remember: false }); };
function renderFav() {
  $('#fav-list').innerHTML = state.paletas.length
    ? state.paletas.map((p, i) => palCard(p, `data-f="${i}"`, `<button class="del" data-fdel="${i}" title="${say('Delete')}" style="margin-left:auto">✕</button>`)).join('')
    : ('<div class="mini">' + say('There are no saved palettes yet: press ☆ in a proposal or save the current one.') + '</div>');
}
$('#fav-list').addEventListener('click', (e) => {
  if (e.target.dataset.fdel) { state.paletas.splice(+e.target.dataset.fdel, 1); persist(); renderFav(); return; }
  const c = e.target.closest('[data-f]');
  if (c) applyPalette(state.paletas[+c.dataset.f]);
});
$('#fav-save').onclick = () => { const p = paletteNow(); if (!state.paletas.some((x) => samePal(x, p))) { state.paletas.unshift(p); persist(); } renderFav(); };
function showPalTab(t) {
  palTab = t;
  $$('#pal-pop .pal-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.ptab === t));
  $$('#pal-pop .ptab').forEach((d) => d.classList.toggle('hidden', d.dataset.ptab !== t));
  if (t === 'gen' && !genItems.length) renderGen();
  if (t === 'pin') renderPins();
  if (t === 'fav') renderFav();
}
$('#pal-pop .pal-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ptab]');
  if (b) { showPalTab(b.dataset.ptab); showPop($('#pal-pop'), $('#btn-paletas')); }
});
$('#btn-paletas').onclick = (e) => {
  closePops();
  if (!current) { setStatus(say('Open a presentation first.')); return; }
  genItems = []; showPalTab(palTab); if (palTab === 'gen') renderGen(); showPop($('#pal-pop'), e.currentTarget);
};
function quickPalette() {
  const p = M.genPalette(genMode);
  applyPalette(p);
  setStatus(`${say('🎲 Palette')} ${M.PAL_MODOS[p.modo]?.nombre || ''}: ${M.COLOR_KEYS.map((k) => p[k]).join(' · ')}  ${say('(Ctrl+Shift+G for another · 🎨 Palettes → ↶ to go back)')}`);
}

/* ---------- Pinterest ---------- */
const PIN_BOARD = '';
const WEEK = 7 * 24 * 3600 * 1000;
const pinState = () => (state.pinterest ||= { board: PIN_BOARD, lastSync: 0, items: SERIE.items() });
const loadImg = (s) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = s; });
function imagePalette(img, k = 7) {
  const S = 90, sc = Math.min(1, S / Math.max(img.width, img.height));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(img.width * sc)); cv.height = Math.max(1, Math.round(img.height * sc));
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
  const d = cx.getImageData(0, 0, cv.width, cv.height).data, px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push(M.rgbToOklab(d[i], d[i + 1], d[i + 2]));
  const dist = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  const cents = [px[Math.floor(px.length / 2)]];
  while (cents.length < k) {
    let best = null, bd = -1;
    for (let i = 0; i < px.length; i += 3) { const dd = Math.min(...cents.map((c) => dist(px[i], c))); if (dd > bd) { bd = dd; best = px[i]; } }
    cents.push(best);
  }
  let groups = [];
  for (let it = 0; it < 12; it++) {
    groups = cents.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      let bi = 0, bd = Infinity;
      cents.forEach((c, j) => { const dd = dist(p, c); if (dd < bd) { bd = dd; bi = j; } });
      const g = groups[bi]; g[0] += p[0]; g[1] += p[1]; g[2] += p[2]; g[3]++;
    }
    groups.forEach((g, j) => { if (g[3]) cents[j] = [g[0] / g[3], g[1] / g[3], g[2] / g[3]]; });
  }
  const out = [];
  cents.forEach((c, j) => {
    const w = groups[j][3] / px.length;
    if (w < 0.02) return;
    const twin = out.find((o) => Math.sqrt(dist(o.lab, c)) < 0.06);
    if (twin) { twin.w += w; return; }
    const lch = M.labToLch(c);
    out.push({ lab: c, w, ...lch, hex: M.oklch(lch.L, lch.C, lch.H) });
  });
  return out.sort((a, b) => b.w - a.w);
}
async function pinFromItem(it) {
  const img = await loadImg(it.data);
  const hexes = [...new Set((it.title.match(/#[0-9a-f]{6}\b/gi) || []).map((h) => h.toUpperCase()))];
  const pal = hexes.length >= 3 ? hexes.map((hex) => ({ hex, w: 1 / hexes.length, ...M.hexToLch(hex) })) : imagePalette(img);
  const cv = document.createElement('canvas'), sc = 120 / img.height;
  cv.width = Math.round(img.width * sc); cv.height = 120;
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return { guid: it.guid, link: it.link, date: it.date, thumb: cv.toDataURL('image/jpeg', 0.72),
    colores: pal.slice(0, 7).map((c) => c.hex), paletas: M.paletteFromColors(pal), nuevo: true };
}
let pinBusy = false;
async function syncPinterest({ quiet = false } = {}) {
  if (!pinState().board) { if (!quiet) setStatus(say('First add the link of a public Pinterest board.')); return; }
  if (pinBusy) return;
  const ps = pinState();
  pinBusy = true; renderPins();
  try {
    const { items } = await window.api.pinFetch({ board: ps.board, known: ps.items.map((x) => x.guid) });
    const nuevos = [];
    for (const it of items) { try { nuevos.push(await pinFromItem(it)); } catch { /* unreadable image */ } }
    nuevos.sort((a, b) => new Date(b.date) - new Date(a.date));
    ps.items = [...nuevos, ...ps.items].slice(0, 80);
    ps.lastSync = Date.now();
    persist();
    if (nuevos.length) setStatus(`📌 ${nuevos.length} ${nuevos.length > 1 ? say('new pins') : say('new pin')} ${say('from Pinterest → 🎨 Palettes')}`);
    else if (!quiet) setStatus(say('📌 Pinterest: there are no new pins.'));
  } catch (err) {
    if (!quiet) setStatus('📌 Pinterest: ' + String(err.message || err).replace(/^Error invoking remote method[^:]*: (Error: )?/, ''));
  } finally { pinBusy = false; renderPins(); }
}
function pinBadge() {
  const n = pinState().items.filter((x) => x.nuevo).length;
  for (const id of ['#pin-badge', '#pin-badge2']) { $(id).textContent = n; $(id).classList.toggle('hidden', !n); }
}
const agoText = (t) => { if (!t) return say('never'); const d = Math.floor((Date.now() - t) / 86400000); return d === 0 ? say('today') : d === 1 ? say('yesterday') : say('{n} days ago').replace('{n}', d); };
function renderPins() {
  const ps = pinState();
  pinBadge();
  if ($('#pal-pop').classList.contains('hidden') || palTab !== 'pin') return;
  if (!ps.board) $('#pin-info').textContent = say('First add the link of a public Pinterest board.');
  const name = ps.board && decodeURIComponent(new URL(ps.board).pathname.replace(/\/+$/, '').split('/').pop());
  if (ps.board) $('#pin-info').textContent = pinBusy ? say('Looking for new pins…') : `${say('“')}${name}${say('” · updated')} ${agoText(ps.lastSync)} ${say('· every week')}`;
  $('#pin-sync').disabled = pinBusy;
  if (!ps.items.length) { $('#pin-list').innerHTML = `<div class="mini">${pinBusy ? '' : say('There are no pins yet. Press ↻ to read the board.')}</div>`; return; }
  const saved = (p) => state.paletas.some((x) => samePal(x, p));
  $('#pin-list').innerHTML = ps.items.map((p, i) => `
    <div class="pin${p.nuevo ? ' nuevo' : ''}">
      <a href="${/^https:\/\//.test(p.link) ? esc(p.link) : '#'}" target="_blank" title="${say('Open the pin')}"><img src="${p.thumb}" alt=""></a>
      <div class="pal-grid">${p.paletas.map((pal, j) => palCard(pal, `data-p="${i}" data-j="${j}"`,
        `<button class="save${saved(pal) ? ' on' : ''}" data-psave="${i}:${j}" title="${say('Save')}">${saved(pal) ? '★' : '☆'}</button>`, 196)).join('')}</div>
    </div>`).join('');
}
$('#pin-list').addEventListener('click', (e) => {
  if (e.target.dataset.psave) { const [i, j] = e.target.dataset.psave.split(':').map(Number); toggleSaved(pinState().items[i].paletas[j]); renderPins(); return; }
  const c = e.target.closest('[data-p]');
  if (c) applyPalette(pinState().items[+c.dataset.p].paletas[+c.dataset.j]);
});
$('#pin-sync').onclick = () => syncPinterest();
$('#pin-board').onclick = async () => {
  const ps = pinState();
  const url = await ask(say('Link of the public Pinterest board'), ps.board);
  if (!url || url === ps.board) return;
  try { if (!/pinterest\./.test(new URL(url).hostname)) throw 0; } catch { setStatus(say('That is not a Pinterest link.')); return; }
  ps.board = url; ps.items = SERIE.items(); ps.lastSync = 0; persist(); syncPinterest();
};
function pinsSeen() {
  if (palTab !== 'pin') return;
  const ps = pinState();
  if (ps.items.some((x) => x.nuevo)) { ps.items.forEach((x) => (x.nuevo = false)); persist(); pinBadge(); }
}

/* ---------------------------------------------------------
   Fonts (those of the system + Google Fonts + file)
   --------------------------------------------------------- */
let fSlot = null, fTab = 'local', kbd = -1;
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function localFamilies() { const set = new Set(systemFonts); installed.forEach((f) => set.add(f.family)); return [...set].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })); }
async function registerFonts(list) {
  for (const f of list) {
    try { const face = new FontFace(f.family, `url("${window.api.fileURL(f.file)}")`, { weight: String(f.weight), style: f.style }); await face.load(); document.fonts.add(face); } catch { /* the system one stays */ }
  }
}
function renderFontList() {
  const q = norm($('#font-search').value.trim()), list = $('#font-list'), cur = getMeta()[fSlot];
  kbd = -1;
  if (fTab === 'local') {
    const fams = localFamilies().filter((f) => !q || norm(f).includes(q));
    $('#font-note').textContent = `${fams.length} ${say('fonts on this computer')}`;
    list.innerHTML = fams.map((f) => `<div class="font-item${f === cur ? ' sel' : ''}" data-f="${esc(f)}" style="font-family:'${f.replace(/'/g, "\\'")}', sans-serif"><span>${esc(f)}</span></div>`).join('');
  } else {
    if (!gCatalog) { list.innerHTML = ('<div class="font-item"><small>' + say('Loading the catalogue…') + '</small></div>'); return; }
    const have = new Set(localFamilies());
    let fams = gCatalog.filter((f) => !q || norm(f.family).includes(q));
    const n = fams.length; fams = fams.slice(0, 250);
    $('#font-note').textContent = `${n} ${say('fonts in Google Fonts')}${n > 250 ? (' ' + say('· type to filter')) : ''} ${say('· click to install and use')}`;
    list.innerHTML = fams.map((f) => `<div class="font-item" data-g="${esc(f.family)}"${have.has(f.family) ? ` style="font-family:'${f.family.replace(/'/g, "\\'")}'"` : ''}>
      <span>${esc(f.family)}</span><small>${have.has(f.family) ? say('✓ installed') : esc(f.category || '')}</small></div>`).join('');
  }
}
function openFont(slot, anchor) {
  closePops();
  if (!current) { setStatus(say('Open a presentation first.')); return; }
  fSlot = slot;
  $('#font-pop .pop-title').textContent = slot === 'fuente-titulos' ? say('Font of the titles') : say('Font of the text');
  $('#font-search').value = '';
  showPop($('#font-pop'), anchor); renderFontList();
  $('#font-pop .font-item.sel')?.scrollIntoView({ block: 'center' });
  $('#font-search').focus();
}
async function chooseFont(name) {
  await document.fonts.load(`400 12px "${name}"`).catch(() => {});
  setMeta(fSlot, name);
  $$('#font-list .font-item').forEach((el) => el.classList.toggle('sel', el.dataset.f === name));
}
async function installGoogle(family) {
  const meta = gCatalog.find((f) => f.family === family);
  setStatus(`${say('Installing')} ${family}…`); $('#font-note').textContent = `${say('Downloading')} ${family}…`;
  try {
    const files = await window.api.googleInstall({ family, styles: meta ? meta.styles : ['400', '700'] });
    installed.push(...files); await registerFonts(files);
    setStatus(`${family} ${say('installed in ~/.local/share/fonts/diapositario')}`);
    await chooseFont(family); renderFontList();
  } catch (e) { setStatus(`${say('Could not install')} ${family}: ${e.message}`); $('#font-note').textContent = say('The download failed. Are you online?'); }
}
$('#font-search').addEventListener('input', renderFontList);
$('#font-search').addEventListener('keydown', (e) => {
  const items = $$('#font-list .font-item[data-f], #font-list .font-item[data-g]');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    kbd = Math.max(0, Math.min(items.length - 1, kbd + (e.key === 'ArrowDown' ? 1 : -1)));
    items.forEach((el, i) => el.classList.toggle('kbd', i === kbd)); items[kbd]?.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') { items[kbd >= 0 ? kbd : 0]?.click(); }
});
$('#font-list').addEventListener('click', (e) => {
  const it = e.target.closest('.font-item');
  if (!it) return;
  if (it.dataset.f) chooseFont(it.dataset.f);
  else if (it.dataset.g) { if (localFamilies().includes(it.dataset.g)) chooseFont(it.dataset.g); else installGoogle(it.dataset.g); }
});
$$('#font-pop .tabs [data-tab]').forEach((b) => b.addEventListener('click', async () => {
  fTab = b.dataset.tab;
  $$('#font-pop .tabs [data-tab]').forEach((x) => x.classList.toggle('on', x === b));
  renderFontList();
  if (fTab === 'google' && !gCatalog) {
    try { gCatalog = await window.api.googleCatalog(); gCatalog.sort((a, b) => (a.popularity || 1e9) - (b.popularity || 1e9)); }
    catch { $('#font-list').innerHTML = ('<div class="font-item"><small>' + say('Could not load the catalogue (offline?)') + '</small></div>'); return; }
    renderFontList();
  }
  $('#font-search').focus();
}));
$('#font-file').addEventListener('click', async () => {
  const files = await window.api.importFontFile();
  if (!files.length) return;
  installed.push(...files); await registerFonts(files);
  await chooseFont(files[0].family);
  fTab = 'local'; $$('#font-pop .tabs [data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === 'local'));
  renderFontList();
});
$$('.font-btn').forEach((b) => (b.onclick = () => openFont(b.dataset.slot, b)));

/* ---------------------------------------------------------
   Popovers
   --------------------------------------------------------- */
function showPop(pop, anchor) {
  pop.classList.remove('hidden');
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.min(window.innerWidth - w - 10, Math.max(10, r.left)) + 'px';
  pop.style.top = Math.max(10, Math.min(window.innerHeight - h - 10, r.bottom + 6)) + 'px';
}
function closePops() {
  rememberColor();
  if (!$('#pal-pop').classList.contains('hidden')) pinsSeen();
  $$('.pop').forEach((p) => p.classList.add('hidden'));
}
document.addEventListener('mousedown', (e) => {
  if (!e.target.closest('.pop, .sw, .font-btn, #btn-paletas, #btn-estilo')) closePops();
});

/* ---------------------------------------------------------
   Library: folders → presentations (.md)
   --------------------------------------------------------- */
const tilde = (p) => p.replace(/^\/home\/[^/]+/, '~');
let persistTimer;
function persistSoon() { clearTimeout(persistTimer); persistTimer = setTimeout(persist, 500); }
function persist() { state.lastFile = current ? current.file : null; window.api.saveState(state); }
let saveTimer, savePending = false;
function saveSoon() { if (!current) return; savePending = true; updateTitle(); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 600); }
async function saveNow() {
  clearTimeout(saveTimer);
  if (!current || !savePending) return;
  savePending = false;
  await window.api.libWrite({ file: current.file, text: src.value });
  updateTitle(); refreshDot();
}
function updateTitle() {
  const f = $('#filename');
  f.textContent = current ? current.path : say('no presentation open');
  f.classList.toggle('dirty', savePending);
  document.title = current ? `${current.name} — Diapositario` : 'Diapositario';
}
const deckDot = (text) => { const m = M.fullMeta(M.splitFront(text).meta); return `linear-gradient(135deg, ${m.fondo} 50%, ${m.acento} 50%)`; };
function refreshDot() { const el = current && $(`.topic[data-file="${CSS.escape(current.file)}"] i`); if (el) el.style.background = deckDot(src.value); }
const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' });
const children = (n) => [...n.folders.map((f) => ({ folder: f, name: f.name })), ...n.temas.map((t) => ({ tema: t, name: t.name }))].sort(byName);
const allDecks = (n) => children(n).flatMap((c) => (c.tema ? [c.tema] : allDecks(c.folder)));
function* walk(n) { yield n; for (const f of n.folders) yield* walk(f); }
const allFolders = () => lib.subjects.flatMap((s) => [...walk(s)]);
const folderOf = (file) => allFolders().find((n) => n.temas.some((t) => t.file === file));
const parentDir = (p) => p.slice(0, p.lastIndexOf('/'));

async function loadLib() {
  lib = await window.api.libList();
  state.libRoot = lib.root;
  const dots = {};
  await Promise.all(lib.subjects.flatMap(allDecks).map(async (t) => {
    dots[t.file] = deckDot((t.file === current?.file ? src.value : await window.api.libRead(t.file)) || '');
  }));
  const open = new Set(state.openSubjects || []);
  if (current) for (let d = parentDir(current.file); d.length > lib.root.length; d = parentDir(d)) open.add(d);
  const deckHTML = (t) => `<div class="topic${t.file === current?.file ? ' on' : ''}" data-file="${esc(t.file)}" data-name="${esc(t.name)}">
      <i style="background:${dots[t.file]}"></i><span>${esc(t.name)}</span></div>`;
  const nodeHTML = (n) => `
    <div class="node folder${open.has(n.dir) ? ' open' : ''}" data-dir="${esc(n.dir)}" data-name="${esc(n.name)}">
      <div class="row"><span class="tw">▸</span><span class="name">${esc(n.name)}</span>
        <button class="add-folder" title="${say('New subfolder')}">⊞</button><button class="add" title="${say('New presentation')}">＋</button></div>
      <div class="temas">${children(n).map((c) => (c.tema ? deckHTML(c.tema) : nodeHTML(c.folder))).join('') ||
        ('<div class="empty-lib" style="padding:4px 8px">' + say('Empty · ＋ presentation') + '</div>')}</div>
    </div>`;
  $('#tree').innerHTML = lib.subjects.length ? lib.subjects.map(nodeHTML).join('') : ('<div class="empty-lib">' + say('There are no folders yet.') + '<br>' + say('Press ＋ to create the first one.') + '</div>');
  $('#btn-root').textContent = '📁 ' + tilde(lib.root);
  $('#btn-root').title = (say('Library folder:') + ' ') + lib.root + ("\n" + say('Click to change it'));
}
async function openDeck(file) {
  await saveNow();
  const text = await window.api.libRead(file);
  const folder = folderOf(file);
  if (text == null || !folder) { current = null; src.value = ''; afterSwitch(); return; }
  const name = folder.temas.find((x) => x.file === file).name;
  current = { file, dir: folder.dir, name, path: [...folder.dir.slice(lib.root.length + 1).split('/'), name].join(' › ') };
  src.value = text; src.scrollTop = 0; curSlide = 0;
  afterSwitch();
}
function afterSwitch() {
  $('#editor-pane').classList.toggle('disabled', !current);
  $$('.topic').forEach((el) => el.classList.toggle('on', el.dataset.file === current?.file));
  updateTitle(); if (current) applyMetaUI(); render(); persist();
}
function ask(title, value = '') {
  return new Promise((resolve) => {
    const m = $('#ask'), inp = $('#ask-input');
    $('#ask-title').textContent = title; inp.value = value;
    m.classList.remove('hidden'); inp.focus(); inp.select();
    const done = (v) => { m.classList.add('hidden'); $('#ask-form').onsubmit = null; $('#ask-cancel').onclick = null; resolve(v); };
    $('#ask-form').onsubmit = (e) => { e.preventDefault(); done(inp.value.trim() || null); };
    $('#ask-cancel').onclick = () => done(null);
  });
}
async function guard(fn) { try { return await fn(); } catch (e) { setStatus('⚠ ' + String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); } }
function markOpen(dir) { state.openSubjects = [...new Set([...(state.openSubjects || []), dir])]; }

const NEW_DECK = (title, meta) => `---
estilo: ${meta.estilo}
${M.COLOR_KEYS.map((k) => `${k}: ${meta[k]}`).join('\n')}
fuente-titulos: ${meta['fuente-titulos']}
fuente-texto: ${meta['fuente-texto']}
decoracion: ${meta.decoracion}
semilla: ${Math.floor(Math.random() * 99999)}
---

# ${title}
${say('Subtitle of the presentation')}
${say('Your name')} · ${new Date().toLocaleDateString(LANG === 'es' ? 'es-ES' : 'en-GB', { month: 'long', year: 'numeric' })}

---

${say("## First idea\n- Write here\n- The layout is chosen for you")}
`;
async function newFolder(parent) {
  const name = await ask(parent ? say('New subfolder') : say('New folder (subject, conference, project…)'));
  if (!name) return;
  await guard(async () => {
    const dir = parent ? await window.api.libNewFolder({ parent, name }) : await window.api.libNewSubject(name);
    if (parent) markOpen(parent);
    if (dir) markOpen(dir);
    await loadLib(); persist();
  });
}
async function newDeck(dir) {
  const name = await ask(say('Name of the presentation'));
  if (!name) return;
  await guard(async () => {
    const meta = current ? getMeta() : M.fullMeta({ estilo: state.lastEstilo || 'editorial' });
    const file = await window.api.libNewTopic({ dir, name, text: NEW_DECK(name, meta) });
    if (!file) return;
    markOpen(dir); await loadLib(); await openDeck(file);
  });
}
function showCtx(e, items) {
  e.preventDefault(); closePops();
  const ctx = $('#ctx');
  ctx.innerHTML = items.map((it, i) => `<button data-i="${i}" class="${it.danger ? 'danger' : ''}">${it.label}</button>`).join('');
  ctx.onclick = (ev) => { const b = ev.target.closest('button'); if (b) { closePops(); items[+b.dataset.i].fn(); } };
  ctx.classList.remove('hidden');
  ctx.style.left = Math.min(window.innerWidth - ctx.offsetWidth - 8, e.clientX) + 'px';
  ctx.style.top = Math.min(window.innerHeight - ctx.offsetHeight - 8, e.clientY) + 'px';
}
async function renameItem(path, oldName, isDeck) {
  const name = await ask(isDeck ? say('Rename presentation') : say('Rename folder'), oldName);
  if (!name || name === oldName) return;
  await guard(async () => {
    await saveNow();
    const to = await window.api.libRename({ from: path, name });
    if (current && (current.file === path || current.file.startsWith(path + '/'))) {
      const f = current.file === path ? to : to + current.file.slice(path.length);
      await loadLib(); await openDeck(f);
    } else await loadLib();
  });
}
async function trashItem(path, name) {
  if (!confirm(`${say('Send “')}${name}${say('” to the trash?')}`)) return;
  await guard(async () => {
    await saveNow();
    await window.api.libTrash(path);
    if (current && (current.file === path || current.file.startsWith(path + '/'))) { current = null; src.value = ''; afterSwitch(); }
    await loadLib();
  });
}
$('#tree').addEventListener('click', (e) => {
  const node = e.target.closest('.node');
  if (e.target.closest('.add')) { newDeck(node.dataset.dir); return; }
  if (e.target.closest('.add-folder')) { newFolder(node.dataset.dir); return; }
  const t = e.target.closest('.topic');
  if (t) { openDeck(t.dataset.file); return; }
  if (e.target.closest('.row') && node) {
    node.classList.toggle('open');
    const s = new Set(state.openSubjects || []);
    if (node.classList.contains('open')) s.add(node.dataset.dir); else s.delete(node.dataset.dir);
    state.openSubjects = [...s]; persistSoon();
  }
});
$('#tree').addEventListener('contextmenu', (e) => {
  const t = e.target.closest('.topic'), node = e.target.closest('.node');
  if (t) {
    showCtx(e, [
      { label: say('✎ Rename'), fn: () => renameItem(t.dataset.file, t.dataset.name, true) },
      { label: say('⧉ Duplicate'), fn: () => guard(async () => {
        const txt = await window.api.libRead(t.dataset.file);
        const f = await window.api.libNewTopic({ dir: parentDir(t.dataset.file), name: t.dataset.name + ' (copia)', text: txt });
        await loadLib(); if (f) openDeck(f);
      }) },
      { label: say('📂 Open the folder'), fn: () => window.api.openPath(parentDir(t.dataset.file)) },
      { label: say('🗑 To the trash'), danger: true, fn: () => trashItem(t.dataset.file, t.dataset.name) },
    ]);
  } else if (node) {
    showCtx(e, [
      { label: say('＋ New presentation'), fn: () => newDeck(node.dataset.dir) },
      { label: say('⊞ New subfolder'), fn: () => newFolder(node.dataset.dir) },
      { label: say('✎ Rename'), fn: () => renameItem(node.dataset.dir, node.dataset.name, false) },
      { label: say('📂 Open the folder'), fn: () => window.api.openPath(node.dataset.dir) },
      { label: say('🗑 To the trash'), danger: true, fn: () => trashItem(node.dataset.dir, node.dataset.name) },
    ]);
  }
});
$('#btn-new-folder').onclick = () => newFolder(null);
$('#btn-root').onclick = async () => { const r = await window.api.libChooseRoot(); if (r) { current = null; await loadLib(); afterSwitch(); } };

/* ---------------------------------------------------------
   Editor: templates, format, images
   --------------------------------------------------------- */
const SNIPPETS = {
  slide: say("## Title\n- Point\n- Point"),
  seccion: say("# New section\nA sentence to introduce it"),
  lista: say("## Title\n- First idea\n- Second idea\n  - Detail\n- Third idea"),
  cita: say("> Write the quote here.\n— Author"),
  datos: say("## In figures\n!! 87% | of something important\n!! 3× | faster\n!! 12 | examples"),
  tarjetas: say("## Three keys\n- **First**: short explanation\n- **Second**: short explanation\n- **Third**: short explanation"),
  linea: say("## Timeline\n- 1950: First milestone\n- 1986: Second milestone\n- 2012: Third milestone\n- 2024: Today"),
  proceso: say("## Process\n=> Data -> Model -> Training -> Evaluation"),
  columnas: say("## Comparison\n### Before\n- Point\n- Point\n|||\n### After\n- Point\n- Point"),
  imagen: null,
  ecuacion: say("## Equation\n$$\nE = mc^2\n$$\nWhat each term means."),
  notas: say("???\nNotes for you (not shown in the slide)."),
};
function insertSlide(text) {
  const v = src.value;
  // after the current slide
  const s = deck?.parsed.slides[curSlide];
  const lines = v.split('\n');
  let at = s ? s.end : lines.length;
  while (at > 0 && at <= lines.length && !lines[at - 1]?.trim()) at--;
  const ins = (text.startsWith('???') ? ['', text] : ['', '---', '', text]);
  lines.splice(at, 0, ...ins);
  src.value = lines.join('\n');
  saveSoon(); scheduleRender(0);
  setTimeout(() => goToLine(at + (text.startsWith('???') ? 1 : 3)), 30);
  if (!text.startsWith('???')) curSlide = (s ? curSlide + 1 : 0);
}
$$('#insert-bar [data-ins]').forEach((b) => (b.onclick = async () => {
  if (!current) return;
  if (b.dataset.ins === 'imagen') {
    const rels = await guard(() => window.api.imgPick({ md: current.file }));
    if (rels && rels.length > 1) insertSlide(`${say("## Title\n")}${rels.map((r) => `![](${r})`).join('\n')}`);
    else if (rels && rels.length) insertSlide(`${say("## Title\n")}![](${rels[0]})\n${say('Text that goes with the image')}`);
    return;
  }
  insertSlide(SNIPPETS[b.dataset.ins]);
}));
const MARK_RE = { '**': /\*\*/g, '*': /(?<!\*)\*(?!\*)/g, '==': /==/g };
function wrapSel(mark) {
  const a = src.selectionStart, b = src.selectionEnd, sel = src.value.slice(a, b);
  if (sel.startsWith(mark) && sel.endsWith(mark) && sel.length >= mark.length * 2) src.setRangeText(sel.slice(mark.length, -mark.length), a, b, 'select');
  else if (sel) src.setRangeText(mark + sel + mark, a, b, 'select');
  else { src.setRangeText(mark + mark, a, b, 'end'); src.selectionStart = src.selectionEnd = a + mark.length; }
  saveSoon(); scheduleRender();
}
async function insertImages(files) {
  if (!current) return;
  const rels = [];
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    const p = window.api.filePath(f);
    const rel = await guard(async () => p ? window.api.imgSave({ md: current.file, from: p })
      : window.api.imgSave({ md: current.file, name: (f.name && f.name !== 'image.png' ? f.name : `pegada-${Date.now()}.png`),
        data: btoa(String.fromCharCode(...new Uint8Array(await f.arrayBuffer()))) }));
    if (rel) rels.push(rel);
  }
  if (!rels.length) return;
  src.setRangeText(rels.map((r) => `![](${r})`).join('\n') + '\n', src.selectionStart, src.selectionEnd, 'end');
  saveSoon(); scheduleRender(0);
  setStatus(`${say('Image saved in')} ${rels.join(', ')}`);
}
Corrector.vigila('#src');   // clear mistakes are corrected while typing
src.addEventListener('dragover', (e) => { if ([...e.dataTransfer.items].some((i) => i.kind === 'file')) e.preventDefault(); });
src.addEventListener('drop', (e) => {
  const files = [...e.dataTransfer.files];
  if (!files.length) return;
  e.preventDefault();
  src.focus(); insertImages(files);
});
src.addEventListener('paste', (e) => {
  const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'));
  if (files.length) { e.preventDefault(); insertImages(files); }
});
src.addEventListener('input', () => { saveSoon(); scheduleRender(); });
// Tab leaves the block the cursor is in: ( ) [ ] { } « » “ ” " ", **bold**, *italics*, ==highlighter==, ~~struck out~~, `code`, $formula$, H~2~O, x^2^.
// Returns the position right after the closing mark of the innermost one (in the same line), or -1 if there is none.
// solo: only brackets and quotes (LaTeX, code, the inside of a formula). The same function is in the five apps with an editor (tests/tab.mjs)
function finBloque(v, s, solo = false) {
  const ls = v.lastIndexOf('\n', s - 1) + 1, le = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s);
  let codigo = solo;
  if (!solo) for (const l of v.slice(0, ls).split('\n')) if (/^\s*(```|~~~)/.test(l)) codigo = !codigo;
  const CIERRE = { '(': ')', '[': ']', '{': '}', '«': '»', '“': '”' };
  const pila = [];   // open marks: { c: what closes it, antes: opened before the cursor }
  const abre = (c, k) => pila.push({ c, antes: k <= s });
  const cierra = (c) => {   // null: it was not open; true: it closes one that surrounds the cursor
    const i = pila.findLastIndex((x) => x.c === c);
    if (i < 0) return null;
    const x = pila[i]; pila.length = i;
    return x.antes;
  };
  for (let k = ls; k < le;) {
    const c = v[k], dentro = k >= s;
    if (c === '\\') { k += 2; continue; }
    if ((c === '`' && !solo) || (c === '$' && !codigo)) {   // inside, only brackets and quotes count
      const m = c === '$' && v[k + 1] === '$' && k + 1 !== s ? '$$' : c;
      const f = v.indexOf(m, k + m.length);
      if (f < 0 || f >= le || (m === '$' && /\s/.test(v[k + 1]))) { k += m.length; continue; }
      if (k + m.length <= s && s <= f) {
        const a = k + m.length, r = finBloque(v.slice(a, f), s - a, true);
        if (r < 0) return f + m.length;
        return a + r + (c === '$' && v[a + r] === '{' ? 1 : 0);   // \frac{a|}{} → \frac{a}{|}
      }
      k = f + m.length; continue;
    }
    if (CIERRE[c]) { abre(CIERRE[c], k + 1); k++; continue; }
    if (/[)\]}»”]/.test(c)) { if (cierra(c) && dentro) return k + 1; k++; continue; }
    if (c === '"') {
      const r = cierra(c);
      if (r && dentro) return k + 1;
      if (r === null && !/[\p{L}\p{N}]/u.test(v[k - 1] || '')) abre(c, k + 1);
      k++; continue;
    }
    if (!codigo && (c === '~' || c === '^') && (v[k + 1] !== c || k + 1 === s)) {   // ~subscript~ and ^superscript^, without spaces
      const f = v.indexOf(c, k + 1);
      if (f < 0 || f >= le || /\s/.test(v.slice(k + 1, f))) { k++; continue; }
      if (k < s && s <= f) { const r = finBloque(v.slice(k + 1, f), s - k - 1, true); return r < 0 ? f + 1 : k + 1 + r; }
      k = f + 1; continue;
    }
    if (codigo || !/[*_=~]/.test(c)) { k++; continue; }
    // run of equal marks (cut at the cursor: «**|**» is an empty bold, not four asterisks)
    let q = k; while (q < le && v[q] === c && (q === k || q !== s)) q++;
    const sigue = /\S/.test(v[q] || ' '), palabra = /[\p{L}\p{N}_]/u;
    if (c === '=' || c === '~') {
      if (q - k === 2) {
        const r = cierra(c + c);
        if (r && dentro) return q;
        if (r === null && sigue) abre(c + c, q);
      }
      k = q; continue;
    }
    if (c === '_') {
      if (q - k === 1) {
        const r = palabra.test(v[q] || '') ? null : cierra(c);
        if (r && dentro) return q;
        if (r === null && sigue && !palabra.test(v[k - 1] || '')) abre(c, q);
      }
      k = q; continue;
    }
    while (k < q) {   // asterisks: first those that close, from the inside out
      const n = q - k, ult = pila.findLast((x) => x.c[0] === '*')?.c;
      const m = ult === '*' && n === 2 && !pila.some((x) => x.c === '**') ? '**' : ult && ult.length <= n ? ult : n >= 2 ? '**' : '*';
      const r = cierra(m);
      k += m.length;
      if (r && dentro) return k;
      if (r === null && sigue) abre(m, k);
    }
  }
  return -1;
}
src.addEventListener('keydown', (e) => {
  if (Formulas.alTeclear(e, src)) return;   // to, vee, neg, alpha… in a formula → \to, \vee, \neg, \alpha
  if (e.key === 'Tab') {   // inside (…), **…**, ==…==…: leave it; outside, two spaces
    e.preventDefault();
    const s = src.selectionStart, en = src.selectionEnd;
    const f = e.shiftKey || src.value.slice(s, en).includes('\n') ? -1 : finBloque(src.value, en);
    if (f >= 0) src.setSelectionRange(f, f);
    else { src.setRangeText('  ', s, en, 'end'); saveSoon(); }
  }
  if (e.ctrlKey && !e.shiftKey) {
    const k = e.key.toLowerCase();
    if (k === 'b') { e.preventDefault(); wrapSel('**'); }
    if (k === 'i') { e.preventDefault(); wrapSel('*'); }
    if (k === 'h') { e.preventDefault(); wrapSel('=='); }
  }
  if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && deck) {
    e.preventDefault();
    const i = Math.max(0, Math.min(deck.html.length - 1, curSlide + (e.key === 'ArrowDown' ? 1 : -1)));
    showSlide(i); goToLine(deck.parsed.slides[i].start); sendPresenter();
  }
});

/* ---------------------------------------------------------
   Present (full screen) + presenter view
   --------------------------------------------------------- */
const show = { on: false, i: 0, t0: 0, typed: '', presenter: false };
let showTimer;
function startShow(from = curSlide) {
  if (!deck || !deck.html.length) return;
  closePops();
  show.on = true; show.i = from; show.t0 = show.t0 || Date.now();
  $('#show').classList.remove('hidden', 'negro');
  window.api.fullscreen(true);
  drawShow(false);
  hint();
  sendPresenter();
}
function endShow() {
  show.on = false;
  $('#show').classList.add('hidden');
  window.api.fullscreen(false);
  showSlide(show.i); sendPresenter();
}
function fitShowSlide(el) {
  const k = Math.min(window.innerWidth / M.W, window.innerHeight / M.H);
  el.style.transform = `scale(${k}) translate(-50%, -50%)`;
}
function drawShow(animate = true, back = false) {
  const st = $('#show-stage');
  st.style.cssText = deck.vars;
  const tr = getMeta().transicion || 'suave';
  const old = $$('.slide', st);
  st.insertAdjacentHTML('beforeend', deck.html[show.i]);
  const el = st.lastElementChild;
  fitShowSlide(el);
  if (animate && tr !== 'ninguna') {
    el.classList.add(tr === 'deslizar' ? (back ? 'tr-deslizar-back' : 'tr-deslizar-in') : `tr-${tr}-in`);
    old.forEach((o) => { o.classList.add('tr-out'); setTimeout(() => o.remove(), 460); });
  } else old.forEach((o) => o.remove());
  $('#show-bar').style.width = ((show.i + 1) / deck.html.length * 100) + '%';
}
function go(i) {
  if (!deck) return;
  i = Math.max(0, Math.min(deck.html.length - 1, i));
  if (i === show.i && show.on) return;
  const back = i < show.i;
  show.i = i;
  if (show.on) drawShow(true, back); else showSlide(i);
  curSlide = i;
  sendPresenter();
}
function hint() {
  $('#show-help').classList.add('on');
  clearTimeout(showTimer);
  $('#show').classList.remove('nocursor');
  showTimer = setTimeout(() => { $('#show-help').classList.remove('on'); $('#show').classList.add('nocursor'); }, 2200);
}
window.addEventListener('resize', () => { if (show.on) $$('#show-stage .slide').forEach(fitShowSlide); });
$('#show').addEventListener('mousemove', hint);
$('#show').addEventListener('click', () => go(show.i + 1));
$('#show').addEventListener('contextmenu', (e) => { e.preventDefault(); go(show.i - 1); });
function showKey(e) {
  const k = e.key;
  if (/^\d$/.test(k)) { show.typed += k; return; }
  if (k === 'Enter' && show.typed) { go(parseInt(show.typed, 10) - 1); show.typed = ''; return; }
  show.typed = '';
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N'].includes(k)) { e.preventDefault(); go(show.i + 1); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); go(show.i - 1); }
  else if (k === 'Home') go(0);
  else if (k === 'End') go(deck.html.length - 1);
  else if (k === 'Escape') endShow();
  else if (k === 'b' || k === 'B' || k === '.') $('#show').classList.toggle('negro');
  else if (k === 'p' || k === 'P') openPresenter();
  else if (k === 'F5') e.preventDefault();
}
async function openPresenter() { show.presenter = true; await window.api.presenterOpen(); setTimeout(sendPresenter, 400); }
function sendPresenter() {
  if (!show.presenter || !current) return;
  window.api.presenterSend({ text: src.value, dir: current.dir, i: show.on ? show.i : curSlide, t0: show.t0, on: show.on, name: current.name });
}
window.api.onPresenterCmd((c) => {
  if (c === 'next') go((show.on ? show.i : curSlide) + 1);
  else if (c === 'prev') go((show.on ? show.i : curSlide) - 1);
  else if (c === 'start') startShow(curSlide);
  else if (c === 'reset') { show.t0 = Date.now(); sendPresenter(); }
  else if (c === 'hello') sendPresenter();
  else if (c.startsWith('goto:')) go(parseInt(c.slice(5), 10));
});
window.api.onPresenterClosed(() => { show.presenter = false; });
$('#btn-show').onclick = () => startShow(curSlide);

/* ---------------------------------------------------------
   PDF
   --------------------------------------------------------- */
async function exportPDF() {
  if (!current || !deck) { setStatus(say('Open a presentation first.')); return; }
  await saveNow();
  setStatus(say('Preparing the PDF…'));
  const pr = $('#print');
  pr.style.cssText = deck.vars;
  pr.innerHTML = deck.html.join('');
  await Promise.all($$('#print img').map((i) => i.decode().catch(() => {})));
  await document.fonts.ready;
  const out = await guard(() => window.api.exportPDF({ suggested: current.name, dir: current.dir }));
  pr.innerHTML = '';
  if (out) {
    const m = $('#status-msg');
    m.className = '';
    m.innerHTML = `${say('PDF saved:')} ${esc(tilde(out))} · <a href="#" id="open-pdf">${say('open')}</a>`;
    $('#open-pdf').onclick = (e) => { e.preventDefault(); window.api.openPath(out); };
  } else setStatus(say('Export cancelled.'));
}
$('#btn-pdf').onclick = exportPDF;

/* ---------------------------------------------------------
   Light / dark mode of the interface
   --------------------------------------------------------- */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#theme-btn').textContent = t === 'light' ? '☀' : '☾';
}
function toggleTheme() { state.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; applyTheme(state.theme); persist(); }
$('#theme-btn').onclick = toggleTheme;

/* ---------------------------------------------------------
   Global keyboard
   --------------------------------------------------------- */
document.addEventListener('keydown', (e) => {
  if (show.on) { showKey(e); return; }
  if (e.key === ' ' && palTab === 'gen' && !$('#pal-pop').classList.contains('hidden') && document.activeElement !== src) { e.preventDefault(); renderGen(); return; }
  if (e.key === 'Escape') { closePops(); $('#help').classList.add('hidden'); }
  if (e.key === 'F5') { e.preventDefault(); startShow(e.shiftKey ? curSlide : 0); return; }   // F5 from the start, Shift+F5 from the current one
  if (!e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (k === 's') { e.preventDefault(); saveNow(); }
  if (k === 'e') { e.preventDefault(); exportPDF(); }
  if (k === '.') { e.preventDefault(); nextVariant(); }
  if (k === 'b' && e.shiftKey) { e.preventDefault(); toggleLib(); }
  if (k === 'g' && e.shiftKey) { e.preventDefault(); quickPalette(); }
  if (k === 'l' && e.shiftKey) { e.preventDefault(); toggleTheme(); }
});
$('#btn-help').onclick = () => $('#help').classList.remove('hidden');
$('#help-close').onclick = () => $('#help').classList.add('hidden');
$('#help').onclick = (e) => { if (e.target.id === 'help') $('#help').classList.add('hidden'); };
document.fonts.addEventListener('loadingdone', () => scheduleRender(150));
window.addEventListener('beforeunload', () => { if (savePending && current) window.api.libWrite({ file: current.file, text: src.value }); persist(); window.api.presenterClose(); });

/* ---------------------------------------------------------
   Panels: adjustable width and folding library
   --------------------------------------------------------- */
const LIB_W = 220, LIB_MIN = 150, LIB_MAX = 520, ED_MIN = 260, PREV_MIN = 360;
function applyPanels() {
  $('main').classList.toggle('lib-collapsed', !!state.libCollapsed);
  $('#lib').style.width = (state.libW || LIB_W) + 'px';
  $('#editor-pane').style.width = state.editorW ? state.editorW + 'px' : '';
  fitStage();
}
function toggleLib(collapsed = !state.libCollapsed) { state.libCollapsed = collapsed; applyPanels(); persistSoon(); }
function dragResize(handle, onMove) {
  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, start = onMove.start();
    handle.classList.add('active'); document.body.classList.add('resizing');
    const move = (ev) => onMove.move(start, ev.clientX - x0);
    const up = () => { handle.classList.remove('active'); document.body.classList.remove('resizing'); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); persistSoon(); };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  });
}
dragResize($('#rz-lib'), {
  start: () => $('#lib').offsetWidth,
  move: (w0, dx) => {
    const w = w0 + dx;
    if (w < LIB_MIN - 40) { state.libCollapsed = true; applyPanels(); return; }
    state.libCollapsed = false; state.libW = Math.round(Math.max(LIB_MIN, Math.min(LIB_MAX, w))); applyPanels();
  },
});
dragResize($('#rz-editor'), {
  start: () => $('#editor-pane').offsetWidth,
  move: (w0, dx) => {
    const room = $('main').clientWidth - ($('#lib').offsetWidth || 0) - ($('#lib-expand').offsetWidth || 0) - PREV_MIN;
    state.editorW = Math.round(Math.max(ED_MIN, Math.min(room, w0 + dx))); applyPanels();
  },
});
$('#rz-lib').addEventListener('dblclick', () => toggleLib(true));
$('#rz-editor').addEventListener('dblclick', () => { state.editorW = null; applyPanels(); persistSoon(); });
$('#btn-collapse').onclick = () => toggleLib(true);
$('#lib-expand').onclick = () => toggleLib(false);

/* ---------------------------------------------------------
   Start
   --------------------------------------------------------- */
(async function init() {
  const [st, sys, inst] = await Promise.all([window.api.loadState(), window.api.systemFonts(), window.api.installedFonts()]);
  state = { recent: [], paletas: [], openSubjects: [], ...st };
  applyTheme(state.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  genMode = M.PAL_MODOS[state.genMode] ? state.genMode : 'sorpresa';
  systemFonts = sys; installed = inst;
  await registerFonts(installed);
  applyPanels();
  await loadLib();
  if (!lib.subjects.length) {                 // first time: sample presentation
    const dir = await window.api.libNewSubject(say('Examples'));
    await window.api.libNewTopic({ dir, name: say('Welcome to Diapositario'), text: window.EJEMPLO });
    state.openSubjects = [dir];
    await loadLib();
    state.lastFile = allDecks(lib.subjects[0])[0].file;
  }
  if (state.lastFile && folderOf(state.lastFile)) await openDeck(state.lastFile);
  else afterSwitch();
  pinBadge();
  SERIE.refresh(pinState()); if (Date.now() - pinState().lastSync > WEEK) syncPinterest({ quiet: true });   // weekly check of the board
})();
