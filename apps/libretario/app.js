// Libretario — interface: shelf, open notebook, turning pages, writing on the sheet
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const M = window.Motor;


let state = {};
let lib = null;            // { root, tree }
let nb = null;             // open notebook: { file, name, dir, meta, pages, cfg }
let cur = 0;               // current page (index)
let editing = null;        // { i, s, e, top }
let flipping = false;
let sysFonts = [];
const ratios = new Map(), loading = new Set();

const TAPAS = ['#c96f53', '#b5473a', '#e3a64f', '#d98ba4', '#8a6fb0', '#4f7cac', '#5f9ea0', '#6d9a7c', '#a3824a', '#2f3e46', '#1f1f24', '#e9e1d3'];
const DIBUJOS = { liso: say('Plain'), lunares: say('Polka dots'), rayas: say('Stripes'), cuadros: say('Checks'), puntos: say('Small dots'), ondas: say('Waves') };

/* ---------------------------------------------------------
   Utilities
   --------------------------------------------------------- */
const esc = M.esc;
const tilde = (p) => String(p || '').replace(/^\/home\/[^/]+/, '~');
const dirOf = (f) => f.replace(/\/[^/]*$/, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function setStatus(msg, err = false) { const m = $('#status-msg'); m.className = err ? 'err' : ''; m.textContent = msg; }
async function guard(fn) { try { return await fn(); } catch (e) { setStatus(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); return null; } }
let persistT;
function persist() { clearTimeout(persistT); persistT = setTimeout(() => api.saveState(state), 300); }
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// Small dialog to ask for a text (Electron has no prompt())
function askText(title, value = '', ok = say('OK')) {
  return new Promise((resolve) => {
    const d = document.createElement('div');
    d.className = 'dlg';
    d.style.width = '420px';
    d.innerHTML = `<h3>${esc(title)}</h3><input type="text" style="width:100%" spellcheck="false"><div class="dlg-btns"><button class="ghost">${say('Cancel')}</button><button class="primary">${esc(ok)}</button></div>`;
    document.body.append(d);
    $('#scrim').classList.remove('hidden');
    const inp = $('input', d);
    inp.value = value; inp.focus(); inp.select();
    const done = (v) => { d.remove(); if ($('#dlg-nueva').classList.contains('hidden')) $('#scrim').classList.add('hidden'); resolve(v); };
    $$('button', d)[0].onclick = () => done(null);
    $$('button', d)[1].onclick = () => done(inp.value.trim() || null);
    inp.onkeydown = (e) => { if (e.key === 'Enter') done(inp.value.trim() || null); if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
  });
}

/* ---------------------------------------------------------
   Popovers
   --------------------------------------------------------- */
function openPop(pop, anchor) {
  const was = !pop.classList.contains('hidden');
  closePops();
  if (was) return false;
  pop.classList.remove('hidden');
  const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = Math.min(r.left, innerWidth - pw - 10), y = r.bottom + 6;
  if (y + ph > innerHeight - 10) y = Math.max(10, r.top - ph - 6);
  pop.style.left = Math.max(10, x) + 'px'; pop.style.top = y + 'px';
  anchor.classList.add('on');
  pop._anchor = anchor;
  return true;
}
function closePops() {
  $$('.pop').forEach((p) => { if (!p.classList.contains('hidden')) { p.classList.add('hidden'); p._anchor?.classList.remove('on'); } });
}
document.addEventListener('mousedown', (e) => {
  if (!e.target.closest('.pop') && !e.target.closest('.nb-bar button') && !e.target.closest('.estante-head button')) closePops();
});

/* ---------------------------------------------------------
   Covers
   --------------------------------------------------------- */
// meta.portada: path relative to the shelf (dir) or, in the dialog of a new notebook, absolute path
function portadaURL(meta, dir) {
  const p = meta.portada;
  if (!p) return '';
  return api.fileURL(p.startsWith('/') ? p : `${dir}/${p}`);
}
// Possible file name (the same as main.js does) and title that is shown (see tituloLibreta in main.js)
const safeName = (n) => String(n || '').replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
function tituloLibreta(meta, pages, base) {
  if (meta.titulo) return meta.titulo;
  const h = String(pages?.[0] || '').match(/^\s*#\s+(.+?)\s*$/m);
  return h && h[1] !== base && safeName(h[1]) === base ? h[1] : base;
}
// If the title has signs that a file name does not admit, it is saved whole in «titulo:»
function guardarTitulo(meta, name) { if (safeName(name) !== name) meta.titulo = name; else delete meta.titulo; }
// Fits the font of the cover titles to their length: big if short, smaller if long,
// without cutting words roughly or going over the height of the cover (if it still does not fit, «…»)
function ajustarTitulos(root = document) {
  $$('.tapa .etiqueta b, .rotulo-tapa b', root).forEach((b) => {
    const caja = b.closest('.etiqueta, .rotulo-tapa'), tapa = b.closest('.tapa, .hoja');
    if (!caja || !tapa || !tapa.offsetHeight) return;
    const maxH = tapa.offsetHeight * (caja.classList.contains('etiqueta') ? 0.64 : 0.5);
    const largo = [...b.textContent].length;
    let em = largo <= 10 ? 1.5 : largo <= 18 ? 1.3 : largo <= 32 ? 1.15 : 1.05;
    b.style.webkitLineClamp = ''; b.classList.remove('recortado', 'partir');
    // it fits if it is not over the height and no word goes out of the width (words are not cut)
    const cabe = () => caja.offsetHeight <= maxH && b.scrollWidth <= b.clientWidth + 1;
    for (b.style.fontSize = em + 'em'; !cabe() && em > 0.55; em -= 0.05) b.style.fontSize = em.toFixed(2) + 'em';
    if (b.scrollWidth > b.clientWidth + 1) b.classList.add('partir');   // a huge word: now it is cut
    if (!cabe()) {   // very long: the lines that fit and «…»
      b.classList.add('recortado');
      const lh = parseFloat(getComputedStyle(b).lineHeight) || b.offsetHeight / 3;
      b.style.webkitLineClamp = Math.max(2, Math.floor((maxH - (caja.offsetHeight - b.offsetHeight)) / lh));
    }
  });
}
document.fonts?.addEventListener?.('loadingdone', () => ajustarTitulos());
function tapaHTML(meta, name, pages, h = 200, dir = '') {
  const c = { ...M.DEFAULTS, ...meta };
  const S = M.TAMANOS[c.tamano] || M.TAMANOS.a6;
  const w = Math.round(h * S.w / S.h);
  const dark = M.luma(c.tapa) < 0.6;
  const foto = portadaURL(c, dir);
  const bg = foto ? `;background-image:url('${foto.replace(/'/g, '%27')}')` : '';
  return `<div class="tapa ${foto ? 'con-foto' : 'd-' + esc(c['tapa-dibujo'])} enc-${esc(c.encuadernacion)}" style="--tapa:${esc(c.tapa)};--letra:'${esc(c.letra)}';width:${w}px;height:${h}px${bg}">` +
    `<span class="goma" style="${dark ? '' : 'opacity:.8'}"></span>` +
    (c.etiqueta === 'no' ? '' : `<div class="etiqueta"><b lang="${LANG}">${esc(name)}</b><small>${pages} ${pages === 1 ? say('page') : say('pages')}</small></div>`) + `</div>`;
}

/* ---------------------------------------------------------
   Shelf
   --------------------------------------------------------- */
function shelves() {
  // Flat list of shelves: the root and all the folders (with their path «A / B»)
  const out = [];
  const walk = (f, label) => {
    out.push({ ...f, label });
    for (const sub of f.folders) walk(sub, label ? `${label} / ${sub.name}` : sub.name);
  };
  walk(lib.tree, '');
  return out;
}
async function loadLib() {
  lib = await guard(() => api.libList());
  if (!lib) return;
  $('#btn-root').textContent = '📁 ' + tilde(lib.root);
  renderShelf();
}
function renderShelf() {
  requestAnimationFrame(() => ajustarTitulos($('#estantes')));
  const list = shelves();
  const cont = $('#estantes');
  const total = list.reduce((a, s) => a + s.libretas.length, 0);
  if (!total && list.length === 1) {
    cont.innerHTML = ('<div class="vacio">' + say('There are no notebooks yet. Create the first one with “＋ New notebook”.') + '</div>');
    return;
  }
  cont.innerHTML = list.filter((s) => s.label || s.libretas.length).map((s) => `
    <div class="estante" data-dir="${esc(s.dir)}">
      <div class="estante-head"><h2>${esc(s.label || say('Loose notebooks'))}</h2><span class="mini">${s.libretas.length} ${s.libretas.length === 1 ? 'libreta' : 'libretas'}</span>
        ${s.label ? `<button class="ghost" data-acc="ren" title="${say('Rename the shelf')}">✎</button><button class="ghost" data-acc="del" title="${say('Move the shelf to the trash')}">🗑</button>` : ''}</div>
      <div class="balda">
        ${s.libretas.map((l) => `<div class="libreta-item" draggable="true" data-file="${esc(l.file)}" title="${esc(l.name)}">${tapaHTML(l.meta, l.name, l.pages, 200, dirOf(l.file))}
          <span class="meta">${esc(M.TAMANOS[l.meta.tamano]?.nombre || say('Pocket (A6)'))}</span></div>`).join('')}
        <div class="libreta-item nueva" data-new="${esc(s.dir)}" title="${say('New notebook on this shelf')}"><div class="tapa" style="width:${Math.round(200 * 21 / 30)}px;height:200px">＋</div><span class="meta">${say('New')}</span></div>
      </div>
    </div>`).join('');
}
$('#estantes').addEventListener('click', async (e) => {
  const it = e.target.closest('.libreta-item');
  if (it?.dataset.new != null) return openNewDialog(it.dataset.new);
  if (it) return openNotebook(it.dataset.file);
  const b = e.target.closest('.estante-head button');
  if (!b) return;
  const dir = b.closest('.estante').dataset.dir;
  if (b.dataset.acc === 'ren') {
    const name = await askText(say('Rename shelf'), dir.split('/').pop(), say('Rename'));
    if (name && await guard(() => api.libRename({ from: dir, name }))) loadLib();
  } else if (b.dataset.acc === 'del') {
    if (confirm(`${say('Move the shelf “')}${dir.split('/').pop()}${say('” and all its notebooks to the trash?')}`) && await guard(() => api.libTrash(dir))) loadLib();
  }
});
$('#estantes').addEventListener('contextmenu', (e) => {
  const it = e.target.closest('.libreta-item[data-file]');
  if (!it) return;
  e.preventDefault();
  const file = it.dataset.file;
  const ctx = $('#ctx');
  const others = shelves().filter((s) => s.dir !== dirOf(file));
  ctx.innerHTML = `<button data-a="abrir">${say('Open')}</button><button data-a="ren">${say('Rename…')}</button>` +
    (others.length ? '<hr>' + others.map((s) => `<button data-a="mover" data-dir="${esc(s.dir)}">${say('Move to “')}${esc(s.label || say('Loose notebooks'))}${say('”')}</button>`).join('') : '') +
    `<hr><button data-a="del" class="peligro">${say('🗑 To the trash')}</button>`;
  ctx.classList.remove('hidden');
  ctx.style.left = Math.min(e.clientX, innerWidth - ctx.offsetWidth - 8) + 'px';
  ctx.style.top = Math.min(e.clientY, innerHeight - ctx.offsetHeight - 8) + 'px';
  ctx.onclick = async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    closePops();
    if (b.dataset.a === 'abrir') openNotebook(file);
    if (b.dataset.a === 'ren') {
      const actual = lib && shelves().flatMap((s) => s.libretas).find((l) => l.file === file);
      const name = await askText(say('Rename notebook'), actual?.name || file.split('/').pop().replace(/\.md$/, ''), say('Rename'));
      const to = name && await guard(() => api.libRename({ from: file, name }));
      if (to) {   // the whole title (with ? : …) goes in «titulo:» if the file does not admit it
        const txt = await guard(() => api.libRead(to));
        if (txt != null) {
          const p = M.parse(txt), antes = p.meta.titulo;
          guardarTitulo(p.meta, name);
          if (p.meta.titulo !== antes) await guard(() => api.libWrite({ file: to, text: M.serialize(p.meta, p.pages) }));
        }
        loadLib();
      }
    }
    if (b.dataset.a === 'mover' && await guard(() => api.libMove({ file, toDir: b.dataset.dir }))) loadLib();
    if (b.dataset.a === 'del' && confirm(say('Move this notebook to the trash?')) && await guard(() => api.libTrash(file))) loadLib();
  };
});
// Drag a notebook to another shelf
$('#estantes').addEventListener('dragstart', (e) => {
  const it = e.target.closest('.libreta-item[data-file]');
  if (it) e.dataTransfer.setData('text/x-libreta', it.dataset.file);
});
$('#estantes').addEventListener('dragover', (e) => {
  const b = e.target.closest('.balda');
  if (!b || !e.dataTransfer.types.includes('text/x-libreta')) return;
  e.preventDefault();
  $$('.balda.drop').forEach((x) => x !== b && x.classList.remove('drop'));
  b.classList.add('drop');
});
$('#estantes').addEventListener('dragleave', (e) => { const b = e.target.closest('.balda'); if (b && !b.contains(e.relatedTarget)) b.classList.remove('drop'); });
$('#estantes').addEventListener('drop', async (e) => {
  const b = e.target.closest('.balda');
  $$('.balda.drop').forEach((x) => x.classList.remove('drop'));
  const file = e.dataTransfer.getData('text/x-libreta');
  if (!b || !file) return;
  e.preventDefault();
  const toDir = b.closest('.estante').dataset.dir;
  if (toDir !== dirOf(file) && await guard(() => api.libMove({ file, toDir }))) { setStatus(say('Notebook moved.')); loadLib(); }
});
$('#btn-estante').onclick = async () => {
  const name = await askText(say('New shelf'), '', say('Create'));
  if (name && await guard(() => api.libNewFolder({ parent: lib.root, name }))) loadLib();
};
$('#btn-root').onclick = async () => { if (await guard(() => api.libChooseRoot())) { state = await api.loadState(); loadLib(); } };

/* ---------- Search in all the notebooks ---------- */
const textCache = new Map();
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const runSearch = debounce(async () => {
  const q = $('#buscar').value.trim();
  const res = $('#resultados');
  if (!q) { res.classList.add('hidden'); $('#estantes').classList.remove('hidden'); return; }
  const fq = fold(q);
  const hits = [];
  for (const s of shelves()) for (const l of s.libretas) {
    let c = textCache.get(l.file);
    if (!c || c.mtime !== l.mtime) { c = { mtime: l.mtime, nb: M.parse(await api.libRead(l.file)) }; textCache.set(l.file, c); }
    c.nb.pages.forEach((p, i) => {
      const k = fold(p).indexOf(fq);
      if (k < 0) return;
      const a = Math.max(0, k - 50);
      const snip = p.slice(a, k + q.length + 70).replace(/\n+/g, ' · ');
      const j = fold(snip).indexOf(fq);
      hits.push({ file: l.file, name: l.name, i, html: (a ? '…' : '') + esc(snip.slice(0, j)) + '<mark>' + esc(snip.slice(j, j + q.length)) + '</mark>' + esc(snip.slice(j + q.length)) + '…' });
    });
  }
  res.innerHTML = hits.length ? hits.slice(0, 80).map((h) => `<button class="res" data-file="${esc(h.file)}" data-i="${h.i}"><b>${esc(h.name)}</b><span class="mini">${say('p.')} ${h.i + 1}</span><br>${h.html}</button>`).join('')
    : ('<div class="vacio">' + say('Nothing found.') + '</div>');
  res.classList.remove('hidden');
  $('#estantes').classList.add('hidden');
}, 220);
$('#buscar').oninput = runSearch;
$('#resultados').onclick = (e) => { const b = e.target.closest('.res'); if (b) openNotebook(b.dataset.file, +b.dataset.i); };

/* ---------------------------------------------------------
   New notebook
   --------------------------------------------------------- */
const nueva = { tapa: TAPAS[0], 'tapa-dibujo': 'liso', tamano: 'a6', papel: 'puntos', 'color-papel': '#f7f1e3', letra: 'Caveat' };
// A palette → keys of the front matter
const paletaMeta = (p) => ({ 'color-papel': p.papel, 'color-puntos': p.puntos, tinta: p.tinta, titulos: p.titulos, acento: p.acento, tapa: p.tapa });
function chips(el, options, value, onPick) {
  el.innerHTML = Object.entries(options).map(([k, v]) => `<button data-v="${esc(k)}" class="${k === value ? 'on' : ''}">${esc(typeof v === 'string' ? v : v.nombre)}</button>`).join('');
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $$('button', el).forEach((x) => x.classList.toggle('on', x === b)); onPick(b.dataset.v); };
}
function swatches(el, colors, value, onPick) {
  const has = colors.includes(String(value).toLowerCase());
  el.innerHTML = colors.map((c) => `<button data-v="${c}" style="background:${c}" class="${c === String(value).toLowerCase() ? 'on' : ''}" title="${c}"></button>`).join('') +
    `<input type="color" value="${esc(/^#[0-9a-f]{6}$/i.test(value) ? value : '#888888')}" title="${say('Another colour')}" class="${has ? '' : 'on'}">`;
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $$('button', el).forEach((x) => x.classList.toggle('on', x === b)); onPick(b.dataset.v); };
  $('input', el).oninput = (e) => { $$('button', el).forEach((x) => x.classList.remove('on')); onPick(e.target.value); };
}
function openNewDialog(dir) {
  const d = $('#dlg-nueva');
  $('#n-nombre').value = '';
  const sh = shelves();
  $('#n-estante').innerHTML = sh.map((s) => `<option value="${esc(s.dir)}">${esc(s.label || say('Loose notebooks (no shelf)'))}</option>`).join('');
  $('#n-estante').value = dir || state.ultimaEstanteria || (sh[1] || sh[0]).dir;
  if (!$('#n-estante').value) $('#n-estante').value = sh[0].dir;
  const upd = () => {
    const prev = $('#nueva-tapa');
    prev.outerHTML = tapaHTML(nueva, $('#n-nombre').value || say('Notebook'), 1, 210).replace('class="tapa', 'id="nueva-tapa" class="tapa');
    ajustarTitulos($('#dlg-nueva'));
  };
  nueva.tapa = TAPAS[Math.floor(Math.random() * TAPAS.length)];
  swatches($('#n-tapas'), TAPAS, nueva.tapa, (v) => { nueva.tapa = v; upd(); });
  chips($('#n-dibujo'), DIBUJOS, nueva['tapa-dibujo'], (v) => { nueva['tapa-dibujo'] = v; upd(); });
  chips($('#n-tamano'), M.TAMANOS, nueva.tamano, (v) => { nueva.tamano = v; upd(); });
  chips($('#n-papel'), M.PAPELES, nueva.papel, (v) => { nueva.papel = v; });
  const pals = [...M.PALETAS, ...(state.paletas || [])];
  $('#n-paleta').innerHTML = pals.map((p, k) => `<button data-k="${k}" title="${esc(p.nombre)}" class="${nueva.paleta === k ? 'on' : ''}">${[p.papel, p.tinta, p.titulos, p.acento, p.tapa].map((c) => `<i style="background:${c}"></i>`).join('')}</button>`).join('');
  $('#n-paleta').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#n-paleta button').forEach((x) => x.classList.toggle('on', x === b));
    nueva.paleta = +b.dataset.k;
    Object.assign(nueva, paletaMeta(pals[nueva.paleta]));
    swatches($('#n-tapas'), TAPAS, nueva.tapa, (v) => { nueva.tapa = v; upd(); });
    upd();
  };
  const letraBtn = () => { $('#n-letra').textContent = nueva.letra; $('#n-letra').style.fontFamily = `'${nueva.letra}'`; };
  letraBtn();
  $('#n-letra').onclick = (e) => openFontPicker(e.currentTarget, nueva.letra, (f) => { nueva.letra = f; letraBtn(); upd(); });
  delete nueva.portada;
  $('#n-foto-quitar').classList.add('hidden');
  $('#n-foto').onclick = async () => {
    const f = await guard(() => api.imgChoose());
    if (!f) return;
    nueva.portada = f; $('#n-foto-quitar').classList.remove('hidden'); upd();
  };
  $('#n-foto-quitar').onclick = () => { delete nueva.portada; $('#n-foto-quitar').classList.add('hidden'); upd(); };
  $('#n-nombre').oninput = upd;
  upd();
  d.classList.remove('hidden');
  $('#scrim').classList.remove('hidden');
  $('#n-nombre').focus();
}
function closeDialog() { $('#dlg-nueva').classList.add('hidden'); $('#scrim').classList.add('hidden'); }
$('#dlg-nueva [data-close]').onclick = closeDialog;
$('#btn-nueva').onclick = () => openNewDialog();
$('#n-nombre').onkeydown = (e) => { if (e.key === 'Enter') $('#n-crear').click(); };
$('#n-crear').onclick = async () => {
  const name = $('#n-nombre').value.trim();
  if (!name) { $('#n-nombre').focus(); return; }
  const dir = $('#n-estante').value;
  const { paleta: _p, portada: fotoAbs, ...elegido } = nueva;
  const meta = { ...M.DEFAULTS, ...elegido, creada: new Date().toISOString().slice(0, 10) };
  guardarTitulo(meta, name);
  if (fotoAbs) {   // the photo is copied to <shelf>/imagenes/
    const rel = await guard(() => api.imgSave({ md: `${dir}/${safeName(name)}.md`, from: fotoAbs }));
    if (rel) meta.portada = rel;
  }
  const fecha = new Date().toLocaleDateString(LANG === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const text = M.serialize(meta, [`# ${name}\n${fecha}\n`]);
  const file = await guard(() => api.libNewNotebook({ dir, name, text }));
  if (!file) return;
  state.ultimaEstanteria = dir; persist();
  closeDialog();
  await loadLib();
  openNotebook(file);
};

/* ---------------------------------------------------------
   Open notebook
   --------------------------------------------------------- */
async function openNotebook(file, page) {
  const txt = await guard(() => api.libRead(file));
  if (txt == null) { setStatus(say('Could not open the notebook.'), true); return; }
  await saveNow();
  const p = M.parse(txt);
  nb = { file, name: tituloLibreta(p.meta, p.pages, file.split('/').pop().replace(/\.md$/, '')), dir: dirOf(file), meta: p.meta, pages: p.pages };
  await ensureFont(nb.meta.letra || M.DEFAULTS.letra);
  nb.cfg = M.config(nb.meta);
  editing = null;
  state.paginas = state.paginas || {};
  cur = Math.max(0, Math.min(nb.pages.length - 1, page ?? state.paginas[file] ?? 0));
  state.last = file; persist();
  $('#estanteria').classList.add('hidden');
  $('#cuaderno').classList.remove('hidden');
  $('#btn-pdf').classList.remove('hidden');
  updateCrumb();
  autoDoble = calcAutoDoble();
  renderSpread();
  setStatus(`${nb.name} · ${nb.pages.length} ${nb.pages.length === 1 ? say('page') : say('pages')}`);
}
async function backToShelf() {
  commitEdit();
  await saveNow();
  nb = null;
  $('#cuaderno').classList.add('hidden');
  $('#estanteria').classList.remove('hidden');
  $('#btn-pdf').classList.add('hidden');
  updateCrumb();
  loadLib();
}
$('#btn-volver').onclick = backToShelf;
function updateCrumb() {
  const c = $('#crumb');
  if (!nb) { c.innerHTML = say('Shelf'); return; }
  const rel = nb.dir.startsWith(lib?.root || '\0') ? nb.dir.slice(lib.root.length + 1) : '';
  c.innerHTML = `${rel ? esc(rel.replace(/\//g, ' / ')) + ' / ' : ''}<b>${esc(nb.name)}</b>`;
}

/* ---------- Save ---------- */
let saveT = null;
function scheduleSave() { $('#crumb').classList.add('dirty'); clearTimeout(saveT); saveT = setTimeout(saveNow, 600); }
async function saveNow() {
  if (!saveT || !nb) { saveT = null; return; }
  clearTimeout(saveT); saveT = null;
  const ok = await guard(() => api.libWrite({ file: nb.file, text: M.serialize(nb.meta, nb.pages) }));
  if (ok) $('#crumb').classList.remove('dirty');
}
window.addEventListener('beforeunload', () => { if (saveT && nb) api.libWrite({ file: nb.file, text: M.serialize(nb.meta, nb.pages) }); });

/* ---------- Images ---------- */
function imgURL(src) {
  if (/^(file:|data:|blob:)/.test(src)) return src;
  if (src.startsWith('/')) return api.fileURL(src);
  return api.fileURL(nb.dir + '/' + decodeURI(src));
}
const rerenderSoon = debounce(() => { if (nb && !flipping) renderSpread(); }, 60);
function imgRatio(url) {
  if (ratios.has(url)) return ratios.get(url);
  if (!loading.has(url)) {
    loading.add(url);
    const im = new Image();
    im.onload = () => { ratios.set(url, im.naturalWidth / im.naturalHeight || 4 / 3); rerenderSoon(); };
    im.onerror = () => ratios.set(url, 4 / 3);
    im.src = url;
  }
  return null;
}

/* ---------- Spread (two pages) or one page ---------- */
// View: «auto» (default) = two pages if they fit well; one if the window is narrow or you zoom in
let autoDoble = true;
const doble = () => { const v = state.vista || 'auto'; return v === 'auto' ? autoDoble : v === 'doble'; };
const zoomF = () => state.zoom || 1;
// Measures for the automatic view: in «Auto» the size always starts from the view that applies without zoom,
// so that zooming in does not jump from two pages to one (the other page just stops being seen)
function medidasVista() {
  const m = $('#mesa'), S = nb.cfg.size, pw = S.w * M.G, ph = S.h * M.G;
  const W = m.clientWidth - 130, H = m.clientHeight - 60;
  const sD = Math.min(W / (2 * pw), H / ph, 2.4), sU = Math.min(W / pw, H / ph, 2.4);
  const base2 = sD >= 0.92 * sU;   // without zoom, do two fit almost as big as one?
  return { pw, W, sD, sU, base2, base: base2 ? sD : sU };
}
function calcAutoDoble() {
  if (!nb) return autoDoble;
  const { pw, W, base2, base } = medidasVista();
  return base2 && base * zoomF() * 2 * pw <= W + 2;   // two pages while they fit in the width
}
// returns true if the view has changed (and has been repainted)
function recomputeVista() {
  const v = calcAutoDoble();
  if (v === autoDoble) return false;
  autoDoble = v;
  if (nb && (state.vista || 'auto') === 'auto') { renderSpread(); return true; }
  return false;
}
// In double page: the 1st page goes on the right (on the left, the inside of the cover)
function spreadOf(i) { if (!doble()) return [i]; const k = Math.floor((i + 1) / 2); return [2 * k - 1, 2 * k]; }
function sideOf(i) { return doble() && Math.abs(i % 2) === 1 ? 'izq' : 'der'; }
function pageOpts(i, lado) {
  const cuenta = {};   // exercises/examples of the previous pages: the numbering goes on
  let heredado = null;   // block that the previous page left open
  for (let k = 0; k < i && k < nb.pages.length; k++) { M.contarBloques(nb.pages[k], cuenta); heredado = M.bloqueAbierto(nb.pages[k], null); }
  return { cfg: nb.cfg, num: i + 1, lado, url: imgURL, ratio: imgRatio, cuenta, heredado };
}
function pageHTML(i, lado) {
  const S = nb.cfg.size, G = M.G;
  if (i < 0) {   // inside of the cover
    return `<div class="hoja contratapa lado-izq" style="width:${S.w * G}px;height:${S.h * G}px;background:color-mix(in oklab, var(--tapa) 82%, #000)">` +
      `<div class="rotulo-tapa" style="position:absolute;inset:${G * 3}px ${G * 2.5}px auto;padding:${G * .7}px;background:#fbf8f1;border-radius:6px;color:#2b2a30;text-align:center;font-size:${G * 1.1}px;line-height:1.2;box-shadow:0 1px 3px rgba(0,0,0,.3)">` +
      `<div style="opacity:.55;font-size:.7em">${say('This notebook belongs to')}</div><b lang="${LANG}">${esc(nb.name)}</b></div></div>`;
  }
  if (i >= nb.pages.length) {
    const first = i === nb.pages.length;
    return `<div class="hoja papel-${nb.cfg.papel} lado-${lado} enc-${nb.cfg.encuadernacion}${first ? ' fantasma' : ''}" style="width:${S.w * G}px;height:${S.h * G}px">${first ? ('<div class="mas">' + say('＋ New page') + '</div>') : ''}</div>`;
  }
  return M.renderPage(nb.pages[i], pageOpts(i, lado)).html;
}
function slotHTML(i, lado) {
  return `<div class="slot ${lado}" data-i="${i}">${pageHTML(i, lado)}${i >= 0 && i < nb.pages.length ? ('<div class="esquina" title="' + say('Turn page') + '"></div>') : ''}</div>`;
}
// the spiral follows the grid: each ring at the height of a row of dots
function lomoHTML() { return `<div class="lomo ${esc(nb.cfg.encuadernacion)}" style="--g:${nb.cfg.g}px;--base:${nb.cfg.base.toFixed(2)}px"></div>`; }

function renderSpread() {
  if (!nb) return;
  const libro = $('#libro');
  libro.style.cssText = M.vars(nb.cfg);
  const vis = spreadOf(cur);
  libro.innerHTML = `<div class="pliego ${doble() ? 'doble' : 'una'}">${vis.map((i) => slotHTML(i, sideOf(i))).join('')}${lomoHTML()}</div>`;
  fitBook();
  M.snap(libro);
  reajustarTrasFuentes();
  // pages that do not fit
  for (const sl of $$('.slot', libro)) {
    const i = +sl.dataset.i;
    if (i < 0 || i >= nb.pages.length) continue;
    if (overflows($('.area', sl))) sl.insertAdjacentHTML('beforeend', ('<button class="sobra" title="' + say('Move what does not fit to a new page') + '">' + say('↪ Does not fit · move the rest') + '</button>'));
  }
  $$('.slot', libro).forEach((sl) => sl.classList.toggle('actual', +sl.dataset.i === cur));
  if (editing && vis.includes(editing.i)) attachEditor();
  renderMarcas();
  ajustarTitulos(libro);
  updateBar();
}
// a few px of margin: tilted photos and strokes of the letters do not count as «does not fit»
function overflows(area) { return !!area && (area.scrollHeight > area.clientHeight + 9 || area.scrollWidth > area.clientWidth + 9); }
function fitBook() {
  const libro = $('#libro'), mesa = $('#mesa');
  const S = nb.cfg.size, G = M.G;
  const w = (doble() ? 2 : 1) * S.w * G, h = S.h * G;
  libro.style.width = w + 'px'; libro.style.height = h + 'px';
  const md = medidasVista();
  const fit = (state.vista || 'auto') === 'auto' ? md.base : doble() ? md.sD : md.sU;
  // zoom (not transform: scale) so that the text is sharp at any size
  libro.style.zoom = Math.max(0.3, fit * zoomF());
  const z = zoomF();
  $('#zoom-v').textContent = Math.abs(z - 1) < 0.01 ? say('Fit') : Math.round(z * 100) + ' %';
}
// outside the size notice itself (repainting inside makes the browser skip the next one)
let rsT = 0;
new ResizeObserver(() => { clearTimeout(rsT); rsT = setTimeout(() => { if (nb && !recomputeVista()) fitBook(); }, 30); }).observe($('#mesa'));

/* ---------- Zoom ---------- */
// cx, cy: point of the screen that stays still (the mouse); otherwise, the centre
// snap: round to «Fit» if it is very close (buttons); not with the wheel, or small steps never leave 100 %
function setZoom(z, cx, cy, snap = true) {
  if (!nb) return;
  z = Math.max(0.5, Math.min(4, z));
  const mesa = $('#mesa'), libro = $('#libro'), r = mesa.getBoundingClientRect();
  if (cx == null && editing) {   // with buttons or keyboard while writing: the zoom centres on what you write
    const aq = $(`.slot[data-i="${editing.i}"] .aqui`)?.getBoundingClientRect();
    if (aq && aq.bottom > r.top && aq.top < r.bottom) { cx = Math.min(Math.max(aq.left + Math.min(aq.width, 200) / 2, r.left), r.right); cy = aq.top + aq.height / 2; }
  }
  cx ??= r.left + r.width / 2; cy ??= r.top + r.height / 2;
  // the page under the mouse and the point inside it (fraction), so that it stays still even if the view changes
  let slot = document.elementFromPoint(cx, cy)?.closest?.('.slot');
  if (!slot || !libro.contains(slot)) slot = $(`.slot[data-i="${cur}"]`);
  const i = slot ? +slot.dataset.i : cur, sr = slot?.getBoundingClientRect();
  const fx = sr ? (cx - sr.left) / sr.width : 0.5, fy = sr ? (cy - sr.top) / sr.height : 0.5;
  state.zoom = snap && Math.abs(z - 1) < 0.03 ? 1 : z; persist();
  const antes = doble();
  if (calcAutoDoble() !== autoDoble && antes && (state.vista || 'auto') === 'auto') cur = i;   // from two to one: the one you are looking at stays
  if (!recomputeVista()) fitBook();
  const s2 = $(`.slot[data-i="${i}"]`) || $(`.slot[data-i="${cur}"]`);
  if (!s2) return;
  const r2 = s2.getBoundingClientRect();
  mesa.scrollLeft += r2.left + fx * r2.width - cx;
  mesa.scrollTop += r2.top + fy * r2.height - cy;
}
$('#zoom-mas').onclick = () => setZoom(zoomF() * 1.2);
$('#zoom-menos').onclick = () => setZoom(zoomF() / 1.2);
$('#zoom-v').onclick = () => setZoom(1);
// the wheel adds up and is applied once per frame (a fine wheel or a touchpad send dozens of notices)
let rueda = null;
$('#mesa').addEventListener('wheel', (e) => {
  if (!e.ctrlKey || !nb) return;
  e.preventDefault();
  const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
  if (rueda) { rueda.d += d; rueda.x = e.clientX; rueda.y = e.clientY; return; }
  rueda = { d, x: e.clientX, y: e.clientY };
  requestAnimationFrame(() => {
    const { d: dd, x, y } = rueda;
    rueda = null;
    setZoom(zoomF() * Math.exp(-Math.max(-300, Math.min(300, dd)) * 0.0015), x, y, false);
  });
}, { passive: false });
// Ctrl+wheel outside the notebook and the editor: do nothing odd
window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

function updateBar() {
  const n = nb.pages.length;
  const vis = spreadOf(cur).filter((i) => i >= 0 && i < n).map((i) => i + 1);
  $('#pag-info').textContent = vis.length > 1 ? `${say('Pages')} ${vis[0]}–${vis[1]} ${say('of')} ${n}` : `${say('Page¦2')} ${vis[0] || cur + 1} ${say('of')} ${n}`;
  const sp = M.splitPage(nb.pages[cur]);
  const r = M.renderPage(nb.pages[cur], pageOpts(cur, 'der'));
  $('#esq-nombre').textContent = (sp.esquema ? '' : 'Auto · ') + M.ESQUEMAS[r.esquema].nombre;
  const sl = $(`.slot[data-i="${cur}"]`);
  $('#btn-sobra').classList.toggle('hidden', !(sl && $('.sobra', sl)) && !(editing && editing.over));
  $('#prev').disabled = cur <= 0;
  $('#next').disabled = spreadOf(cur).at(-1) >= n - 1 && cur >= n - 1;
  $('#btn-vista').textContent = (state.vista || 'auto') === 'auto' ? `⇔ Auto · ${doble() ? say('double') : say('single')}` : doble() ? say('◫ Double') : say('▯ Single');
  const sal = $('#salto');
  sal.max = n - 1; sal.value = cur;
  state.paginas[nb.file] = cur; persist();
}
$('#salto').oninput = (e) => { commitEdit(); cur = +e.target.value; renderSpread(); };

/* ---------- Turning pages ---------- */
async function go(target, animate = true) {
  if (!nb || flipping) return;
  const n = nb.pages.length;
  target = Math.max(0, Math.min(n - 1, target));
  commitEdit(false);
  const a = spreadOf(cur), b = spreadOf(target);
  if (a[0] === b[0]) { cur = target; renderSpread(); return; }
  const fwd = target > cur;
  const adjacent = doble() ? Math.abs(b[0] - a[0]) === 2 : Math.abs(target - cur) === 1;
  if (!animate || !adjacent || matchMedia('(prefers-reduced-motion: reduce)').matches) { cur = target; renderSpread(); return; }
  flipping = true;
  const libro = $('#libro');
  const S = nb.cfg.size, PW = S.w * M.G, PH = S.h * M.G;
  const pl = $('.pliego', libro);
  const leaf = document.createElement('div');
  leaf.className = `hojeo ${fwd ? 'adelante' : 'atras'}`;
  leaf.style.width = PW + 'px'; leaf.style.height = PH + 'px';
  const blank = (lado) => `<div class="hoja papel-${nb.cfg.papel} lado-${lado}" style="width:${PW}px;height:${PH}px"></div>`;
  let end;
  if (doble()) {
    // the turning sheet has the page that leaves on its front and the one that arrives on its back
    const [L, R] = a, [L2, R2] = b;
    if (fwd) {
      pl.innerHTML = slotHTML(L, 'izq') + slotHTML(R2, 'der') + lomoHTML();
      leaf.style.left = PW + 'px';
      leaf.innerHTML = `<div class="cara frente">${pageHTML(R, 'der')}</div><div class="cara dorso">${pageHTML(L2, 'izq')}</div>`;
      end = 'rotateY(-180deg)';
    } else {
      pl.innerHTML = slotHTML(L2, 'izq') + slotHTML(R, 'der') + lomoHTML();
      leaf.style.left = '0px';
      leaf.innerHTML = `<div class="cara frente">${pageHTML(L, 'izq')}</div><div class="cara dorso">${pageHTML(R2, 'der')}</div>`;
      end = 'rotateY(180deg)';
    }
  } else {
    leaf.classList.replace('atras', 'adelante');
    leaf.style.left = '0px';
    if (fwd) {
      pl.innerHTML = slotHTML(target, 'der') + lomoHTML();
      leaf.innerHTML = `<div class="cara frente">${pageHTML(cur, 'der')}</div><div class="cara dorso">${blank('izq')}</div>`;
      end = 'rotateY(-180deg)';
    } else {
      pl.innerHTML = slotHTML(cur, 'der') + lomoHTML();
      leaf.innerHTML = `<div class="cara frente">${pageHTML(target, 'der')}</div><div class="cara dorso">${blank('izq')}</div>`;
      leaf.style.transition = 'none';
      leaf.style.transform = 'rotateY(-180deg)';
      end = 'rotateY(0deg)';
    }
  }
  pl.append(leaf);
  M.snap(pl);
  void leaf.offsetWidth;
  leaf.style.transition = '';
  requestAnimationFrame(() => { leaf.classList.add('girando'); leaf.style.transform = end; });
  await new Promise((r) => { leaf.addEventListener('transitionend', r, { once: true }); setTimeout(r, 900); });
  cur = target;
  flipping = false;
  renderSpread();
}
const next = () => go(doble() ? spreadOf(cur)[1] + 1 : cur + 1);
const prev = () => go(doble() ? spreadOf(cur)[0] - 1 : cur - 1);
$('#next').onclick = () => { if (doble() && spreadOf(cur).at(-1) >= nb.pages.length - 1 && cur < nb.pages.length - 1) go(nb.pages.length - 1); else next(); };
$('#prev').onclick = prev;
$('#btn-vista').onclick = () => {
  commitEdit(false);
  const orden = ['auto', 'doble', 'una'];
  state.vista = orden[(orden.indexOf(state.vista || 'auto') + 1) % 3]; persist();
  autoDoble = calcAutoDoble();
  renderSpread();
  setStatus({ auto: say('Automatic view: two pages if they fit well, one if the window is narrow or you zoom in.'), doble: say('Always two pages.'), una: say('Always one page.') }[state.vista]);
};

/* ---------- Click on the sheet ---------- */
// If the notebook does not fit (zoom), dragging moves the view: a click without dragging still opens the page to write.
// With the middle button or with Space held, dragging always moves.
let espacio = false, pan = null;
const desborda = () => { const m = $('#mesa'); return m.scrollWidth > m.clientWidth + 2 || m.scrollHeight > m.clientHeight + 2; };
window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat && !/TEXTAREA|INPUT|SELECT/.test(document.activeElement?.tagName)) { espacio = true; $('#mesa').classList.add('mano'); e.preventDefault(); } });
window.addEventListener('keyup', (e) => { if (e.code === 'Space') { espacio = false; $('#mesa').classList.remove('mano'); } });
$('#mesa').addEventListener('mousedown', (e) => {
  if (e.target.closest('textarea, .pasar, button, input, .marca')) return;
  const forzado = e.button === 1 || espacio;
  if (!(forzado || (e.button === 0 && desborda()))) return;
  const m = $('#mesa');
  pan = { x: e.clientX, y: e.clientY, sl: m.scrollLeft, st: m.scrollTop, movido: forzado, ev: e };
  e.preventDefault();
  e.stopImmediatePropagation();   // the click on the sheet is decided on release
}, true);
window.addEventListener('mousemove', (e) => {
  if (!pan) return;
  const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
  if (!pan.movido && Math.hypot(dx, dy) < 5) return;
  pan.movido = true;
  const m = $('#mesa');
  m.classList.add('arrastrando');
  m.scrollLeft = pan.sl - dx; m.scrollTop = pan.st - dy;
});
window.addEventListener('mouseup', (e) => {
  if (!pan) return;
  const p = pan;
  pan = null;
  $('#mesa').classList.remove('arrastrando');
  if (!p.movido && p.ev.button === 0) {   // it was a click: the usual
    if (p.ev.target.closest('#libro')) pulsarHoja(p.ev);
    else if (!p.ev.target.closest('.slot')) commitEdit();
  }
});
$('#mesa').addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });

function pulsarHoja(e) {
  if (flipping) return;
  const sl = e.target.closest('.slot');
  if (!sl || e.target.closest('textarea, .marca')) return;
  const i = +sl.dataset.i;
  if (e.target.closest('.sobra')) { e.preventDefault(); splitOverflow(i); return; }
  if (e.target.closest('.esquina')) { e.preventDefault(); if (sl.classList.contains('izq')) prev(); else next(); return; }
  if (i < 0) { e.preventDefault(); return; }
  if (i >= nb.pages.length) { e.preventDefault(); if (i === nb.pages.length) addPage(nb.pages.length); return; }
  const t = e.target.closest('.tarea');
  if (t && (!editing || vivo())) { e.preventDefault(); toggleTask(i, +t.dataset.l); return; }
  e.preventDefault();
  const blk = e.target.closest('[data-l]');
  cur = i;
  startEdit(i, blk ? +blk.dataset.l : null);
}
$('#libro').addEventListener('mousedown', pulsarHoja);
$('#mesa').addEventListener('mousedown', (e) => { if (!e.target.closest('.slot') && !e.target.closest('.pasar')) commitEdit(); });

function toggleTask(i, l) {
  const lines = nb.pages[i].split('\n');
  lines[l] = lines[l].replace(/\[( |x|X)\]/, (_m, c) => (c === ' ' ? '[x]' : '[ ]'));
  nb.pages[i] = lines.join('\n');
  cur = i;
  scheduleSave(); renderSpread();
}

/* ---------- Writing directly on the sheet ---------- */
const vivo = () => (state.escritura || 'vivo') === 'vivo';
const edTA = () => (vivo() ? $('#panel-ta') : $('.hoja textarea.escribir'));
const posDeLinea = (text, line) => text.split('\n').slice(0, line + 1).join('\n').length;
function startEdit(i, line = null) {
  if (editing && editing.i === i && vivo()) {   // already writing this page: only move the cursor
    const ta = $('#panel-ta');
    if (line != null) { const p = posDeLinea(ta.value, line); ta.setSelectionRange(p, p); editing.s = editing.e = p; }
    ta.focus(); marcarCursor();
    return;
  }
  if (editing && editing.i !== i) commitEdit(false);
  if (!spreadOf(cur).includes(i)) cur = i;
  let pos = nb.pages[i].length;
  if (line != null) {
    const ls = nb.pages[i].split('\n');
    pos = ls.slice(0, line + 1).join('\n').length;
  }
  if (!editing || editing.i !== i) editing = { i, s: pos, e: pos, top: 0 };
  renderSpread();
  if (vivo()) {
    const ta = $('#panel-ta');
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(editing.s, editing.e);
    const linea = ta.value.slice(0, editing.s).split('\n').length;   // make the line of the cursor visible
    ta.scrollTop = Math.max(0, linea * 23 - ta.clientHeight / 2);
    marcarCursor();
  }
}
function attachEditor() {
  const sl = $(`.slot[data-i="${editing.i}"]`);
  if (vivo()) {
    sl?.classList.add('editando');
    $('#panel').classList.remove('hidden');
    $('#panel-tit').textContent = `${say('Page')} ${editing.i + 1}`;
    const ta = $('#panel-ta');
    if (ta.dataset.i !== String(editing.i) || ta.value !== nb.pages[editing.i]) {
      ta.value = nb.pages[editing.i]; ta.dataset.i = editing.i;
      ta.setSelectionRange(editing.s, editing.e);
    }
    marcarCursor();
    return;
  }
  if (!sl) return;
  sl.classList.add('editando');
  $('.sobra', sl)?.remove();
  const hoja = $('.hoja', sl), area = $('.area', hoja);
  // in writing mode the text is seen as it is, on the same grid and with the same margin
  area.style.visibility = 'hidden';
  const ta = document.createElement('textarea');
  ta.className = 'escribir';
  ta.spellcheck = true; ta.lang = 'es';
  const st = area.style;
  Object.assign(ta.style, { left: st.left, top: st.top, width: st.width, height: st.height });
  ta.value = nb.pages[editing.i];
  hoja.append(ta);
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(editing.s, editing.e);
  ta.scrollTop = editing.top;
  const check = () => {
    editing.over = ta.scrollHeight > ta.clientHeight + 9;
    $('#btn-sobra').classList.toggle('hidden', !editing.over);
  };
  ta.oninput = () => {
    nb.pages[editing.i] = ta.value;
    editing.s = ta.selectionStart; editing.e = ta.selectionEnd;
    scheduleSave(); check();
  };
  ta.onselect = ta.onkeyup = ta.onclick = () => { if (editing) { editing.s = ta.selectionStart; editing.e = ta.selectionEnd; editing.top = ta.scrollTop; } };
  ta.onscroll = () => { if (editing) editing.top = ta.scrollTop; };
  ta.onkeydown = editorKeys;
  ta.onpaste = pasteInto;
  check();
}
function commitEdit(render = true) {
  if (!editing) return;
  const ta = edTA();
  if (ta) nb.pages[editing.i] = ta.value;
  editing = null;
  $('#panel').classList.add('hidden');
  $('#panel-ta').dataset.i = '';
  if (render) renderSpread();
}
// With the panel, the style menus do not close the writing: the change is seen at once
function soltarHoja() { if (!vivo()) commitEdit(); }

/* ---------- Writing panel: the page is laid out live ---------- */
function renderSlot(i) {
  const sl = $(`.slot[data-i="${i}"]`);
  if (!sl) return;
  const lado = sl.classList.contains('izq') ? 'izq' : 'der';
  sl.innerHTML = pageHTML(i, lado) + ('<div class="esquina" title="' + say('Turn page') + '"></div>');
  M.snap(sl);
  renderMarcas();
  if (overflows($('.area', sl))) sl.insertAdjacentHTML('beforeend', ('<button class="sobra" title="' + say('Move what does not fit to a new page') + '">' + say('↪ Does not fit · move the rest') + '</button>'));
  updateBar();
}
let liveT = 0;
function liveRender() {
  cancelAnimationFrame(liveT);
  liveT = requestAnimationFrame(() => { if (editing && vivo()) { renderSlot(editing.i); marcarCursor(); } });
}
function marcarCursor() {
  if (!editing || !vivo()) return;
  const ta = $('#panel-ta');
  const line = ta.value.slice(0, ta.selectionStart).split('\n').length - 1;
  const sl = $(`.slot[data-i="${editing.i}"]`);
  if (!sl) return;
  $$('.aqui', sl).forEach((x) => x.classList.remove('aqui'));
  let best = null, bl = -1;
  for (const el of $$('.area [data-l]', sl)) {
    const l = +el.dataset.l;
    if (l <= line && l >= bl) { best = el; bl = l; }
  }
  best?.classList.add('aqui');
  if (best) seguirCursor(best);
}
// With zoom, the view follows what you write: if the line goes out (or almost), it centres on it
function seguirCursor(el) {
  if (pan || !desborda()) return;
  const m = $('#mesa'), r = m.getBoundingClientRect(), b = el.getBoundingClientRect();
  const mx = Math.min(80, r.width * 0.15), my = Math.min(70, r.height * 0.15);
  let dx = 0, dy = 0;
  if (b.top < r.top + my || b.bottom > r.bottom - my) dy = (b.top + Math.min(b.height, r.height * 0.5) / 2) - (r.top + r.height / 2);
  if (b.left > r.right - mx || b.left + Math.min(b.width, 120) < r.left + mx) dx = (b.left + Math.min(b.width, r.width * 0.8) / 2) - (r.left + r.width / 2);
  if (dx || dy) m.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
}
{
  const ta = $('#panel-ta');
  ta.oninput = () => {
    if (!editing) return;
    nb.pages[editing.i] = ta.value;
    editing.s = ta.selectionStart; editing.e = ta.selectionEnd;
    scheduleSave(); liveRender();
  };
  ta.onkeydown = editorKeys;
  ta.onpaste = pasteInto;
  const sel = () => { if (editing) { editing.s = ta.selectionStart; editing.e = ta.selectionEnd; marcarCursor(); } };
  ta.onkeyup = ta.onclick = sel;
  document.addEventListener('selectionchange', () => { if (document.activeElement === ta) sel(); });
  $('#panel-cerrar').onclick = () => commitEdit();
}
$('#btn-vivo').onclick = () => {
  commitEdit();
  state.escritura = vivo() ? 'hoja' : 'vivo'; persist();
  $('#btn-vivo').textContent = vivo() ? say('👁 Live') : say('✎ On the sheet');
  setStatus(vivo() ? say('You write in the panel and see the finished page at once.') : say('You write directly on the sheet; it is laid out when you finish (Esc).'));
};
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
function editorKeys(e) {
  const ta = e.target;
  const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd;
  const set = (val, a, b = a) => { ta.value = val; ta.setSelectionRange(a, b); ta.dispatchEvent(new Event('input')); };
  const wrap = (m) => {
    const sel = v.slice(s, en);
    // without selection and right before the close («**word|**»): leave the format, the cursor goes after the marks
    // (with asterisks: «*|**» closes the italics first; «**|» the bold)
    const run = (v.slice(s).match(/^\*+/) || [''])[0].length;   // consecutive asterisks after the cursor
    const cierra = m === '*' ? run % 2 === 1 : m === '**' ? run === 2 || run >= 4 : v.startsWith(m, s);
    if (!sel && v.startsWith(m, s) && cierra) {
      const abiertas = (v.slice(v.lastIndexOf('\n', s - 1) + 1, s).split(m).length - 1) % 2 === 1;
      if (abiertas) { ta.setSelectionRange(s + m.length, s + m.length); ta.dispatchEvent(new Event('select')); return; }
    }
    if (sel.startsWith(m) && sel.endsWith(m) && sel.length >= 2 * m.length) set(v.slice(0, s) + sel.slice(m.length, -m.length) + v.slice(en), s, en - 2 * m.length);
    else set(v.slice(0, s) + m + sel + m + v.slice(en), s + m.length, en + m.length);
  };
  const k = e.key.toLowerCase();
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); commitEdit(); return; }
  if (Corrector.deshacer(e, ta)) return;
  if (Corrector.corregir(e, ta)) return editorKeys(e);   // once the word is corrected, the key goes its way
  if (deshacerMayus(e, ta, v, s, en, set)) return;
  if (autoPares(e, ta, v, s, en, set)) return;
  if (autoMayus(e, ta, v, s, en, set)) return;
  if (e.ctrlKey && !e.shiftKey && k === 'b') { e.preventDefault(); wrap('**'); return; }
  if (e.ctrlKey && !e.shiftKey && k === 'i') { e.preventDefault(); wrap('*'); return; }
  if (e.ctrlKey && !e.shiftKey && k === 'h') { e.preventDefault(); wrap('=='); return; }
  if (e.ctrlKey && !e.shiftKey && k === 'm') {   // inline formula $…$; again on an empty one $|$ → block $$|$$
    e.preventDefault();
    if (s === en && v[s - 1] === '$' && v[s] === '$' && v[s - 2] !== '$' && v[s + 1] !== '$') { set(v.slice(0, s - 1) + '$$$$' + v.slice(s + 1), s + 1); return; }
    wrap('$'); return;
  }   // inline formula $…$
  if (e.ctrlKey && k === 'enter') { e.preventDefault(); e.stopPropagation(); addPage((editing?.i ?? cur) + 1); return; }   // new page after this one
  if (e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    e.preventDefault();
    const i = editing.i, to = e.key === 'ArrowRight' ? i + 1 : i - 1;
    if (to < 0) return;
    commitEdit(false);
    if (to >= nb.pages.length) { nb.pages.push(''); scheduleSave(); }
    goAndEdit(to);
    return;
  }
  if (e.key === 'Tab' && !v.slice(s, en).includes('\n') && !v.slice(s, en).includes('|')) {   // in a table: jump to the next cell (or the previous one with Shift)
    const ls = v.lastIndexOf('\n', s - 1) + 1, le = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s);
    if (/^\s*\|/.test(v.slice(ls, le))) {
      e.preventDefault();
      const esSep = (a, b) => /^\s*\|?(\s*:?-+:?\s*\|)+\s*:?-*:?\s*$/.test(v.slice(a, b));
      // cells of the line [a, b): ranges of text between bars (without spaces)
      const celdas = (a, b) => {
        const out = [], l = v.slice(a, b);
        const bars = [...l.matchAll(/(?<!\\)\|/g)].map((m) => m.index);
        for (let k = 0; k < bars.length - 1; k++) {
          let x = bars[k] + 1, y = bars[k + 1];
          while (x < y && l[x] === ' ') x++;
          while (y > x && l[y - 1] === ' ') y--;
          out.push([a + x, a + y, a + bars[k] + 1, a + bars[k + 1]]);
        }
        return out;
      };
      const lineas = [];   // all the rows of the table (without the separator)
      let a = ls; while (a > 0) { const pa = v.lastIndexOf('\n', a - 2) + 1; if (!/^\s*\|/.test(v.slice(pa, a - 1))) break; a = pa; }
      for (let p = a; p <= v.length;) {
        const q = v.indexOf('\n', p) < 0 ? v.length : v.indexOf('\n', p);
        if (!/^\s*\|/.test(v.slice(p, q))) break;
        if (!esSep(p, q)) lineas.push([p, q]);
        if (q >= v.length) break;
        p = q + 1;
      }
      const todas = lineas.flatMap(([p, q]) => celdas(p, q));
      const k = todas.findIndex((c) => s >= c[2] && s <= c[3]);
      const sel = (c) => ta.setSelectionRange(c[0], c[1]);
      if (e.shiftKey) { if (k > 0) sel(todas[k - 1]); return; }
      if (k >= 0 && k < todas.length - 1) { sel(todas[k + 1]); return; }
      // last cell: new row below, in its first cell
      const [p, q] = lineas[lineas.length - 1];
      const n = Math.max(1, celdas(p, q).length);
      const fila = '\n|' + '   |'.repeat(n);
      set(v.slice(0, q) + fila + v.slice(q), q + 3);
      return;
    }
  }
  if (e.key === 'Tab' && !e.shiftKey && !v.slice(s, en).includes('\n')) {   // inside (…), **…**, ==…==…: leave it instead of indenting
    const f = finBloque(v, en);
    if (f >= 0) { e.preventDefault(); ta.setSelectionRange(f, f); ta.dispatchEvent(new Event('select')); return; }
  }
  if (e.key === 'Tab') {   // indent / unindent the selected lines
    e.preventDefault();
    const a = v.lastIndexOf('\n', s - 1) + 1;
    const b = en + (v.indexOf('\n', en) < 0 ? v.length - en : v.indexOf('\n', en) - en);
    const block = v.slice(a, b).split('\n');
    const out = block.map((l) => (e.shiftKey ? l.replace(/^ {1,2}/, '') : '  ' + l));
    const delta0 = out[0].length - block[0].length;
    const joined = out.join('\n');
    set(v.slice(0, a) + joined + v.slice(b), Math.max(a, s + delta0), en + (joined.length - (b - a)));
    return;
  }
  if (e.key === 'Enter' && !e.shiftKey && s === en) {   // lists go on by themselves
    const a = v.lastIndexOf('\n', s - 1) + 1;
    const line = v.slice(a, s);
    const m = line.match(/^(\s*)((?:[-*•]\s+)?\[[ xX]\]\s+|[-*•]\s+|(\d+)([.)])\s+|>\s?|!!\s|(?:->|=>)\s*)(.*)$/);
    if (!m) return;
    e.preventDefault();
    if (!m[5].trim()) { set(v.slice(0, a) + v.slice(s), a); return; }   // empty item: the list ends
    let mark = m[2];
    if (m[3]) mark = `${+m[3] + 1}${m[4]} `;
    else mark = mark.replace(/\[[xX]\]/, '[ ]');
    const ins = '\n' + m[1] + mark;
    set(v.slice(0, s) + ins + v.slice(s), s + ins.length);
  }
}
async function goAndEdit(i) {
  if (!spreadOf(cur).includes(i)) await go(i);
  cur = i;
  startEdit(i, null);
}

/* ---------- Photos: button, drag and paste ---------- */
function insertImages(i, paths) {
  if (!paths?.length) return;
  const lines = paths.map((p) => `![](${encodeURI(p)})`).join('\n');
  const ta = editing?.i === i ? edTA() : null;
  if (ta) {
    const v = ta.value, s = ta.selectionStart;
    const a = v.lastIndexOf('\n', s - 1) + 1, b = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s);
    const atEmpty = !v.slice(a, b).trim();
    const pos = atEmpty ? a : b;
    const ins = (atEmpty ? '' : '\n') + lines + (atEmpty && b < v.length ? '' : '\n');
    ta.value = v.slice(0, pos) + ins + v.slice(atEmpty ? b : pos);
    nb.pages[i] = ta.value;
    editing.s = editing.e = pos + ins.length;
  } else {
    const t = nb.pages[i].replace(/\s+$/, '');
    nb.pages[i] = (t ? t + '\n' : '') + lines;
  }
  scheduleSave();
  renderSpread();
  setStatus(paths.length === 1 ? say('Photo added to the page.') : `${paths.length} ${say('photos added to the page.')}`);
}
$('#btn-foto').onclick = async () => {
  const i = editing?.i ?? cur;
  insertImages(i, await guard(() => api.imgPick({ md: nb.file })));
};
async function saveImageFile(f) {
  const p = api.filePath(f);
  if (p) return api.imgSave({ md: nb.file, from: p });
  const buf = new Uint8Array(await f.arrayBuffer());
  let bin = '';
  for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode(...buf.subarray(k, k + 0x8000));
  const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*/, '');
  return api.imgSave({ md: nb.file, name: (f.name && /\.\w+$/.test(f.name) ? f.name : `pegada.${ext}`), data: btoa(bin) });
}
async function pasteInto(e) {
  const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;
  e.preventDefault();
  const i = editing?.i ?? cur;
  const paths = [];
  for (const f of files) { const p = await guard(() => saveImageFile(f)); if (p) paths.push(p); }
  insertImages(i, paths);
}
document.addEventListener('paste', (e) => { if (nb && !e.target.closest('textarea, input')) pasteInto(e); });
$('#libro').addEventListener('dragover', (e) => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  const h = e.target.closest('.slot')?.querySelector('.hoja');
  $$('.hoja.dropping').forEach((x) => x !== h && x.classList.remove('dropping'));
  h?.classList.add('dropping');
});
$('#libro').addEventListener('dragleave', (e) => { if (!e.relatedTarget || !$('#libro').contains(e.relatedTarget)) $$('.hoja.dropping').forEach((x) => x.classList.remove('dropping')); });
$('#libro').addEventListener('drop', async (e) => {
  e.preventDefault();
  $$('.hoja.dropping').forEach((x) => x.classList.remove('dropping'));
  const sl = e.target.closest('.slot');
  let i = sl ? +sl.dataset.i : cur;
  if (i < 0) i = 0;
  if (i >= nb.pages.length) { nb.pages.push(''); i = nb.pages.length - 1; }
  const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(f.name));
  const paths = [];
  for (const f of files) { const p = await guard(() => saveImageFile(f)); if (p) paths.push(p); }
  cur = i;
  insertImages(i, paths);
});

/* ---------- Pages: add, move, delete ---------- */
async function addPage(at, text = '') {
  commitEdit(false);
  nb.pages.splice(at, 0, text);
  scheduleSave();
  if (spreadOf(cur).includes(at)) { cur = at; startEdit(at); return; }
  await go(at);
  startEdit(at);
}
$('#btn-pag-nueva').onclick = () => addPage((editing?.i ?? cur) + 1);
$('#btn-mas').onclick = (e) => openPop($('#pop-mas'), e.currentTarget);
$('#pop-mas').onclick = async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  closePops();
  commitEdit(false);
  const i = cur, P = nb.pages;
  switch (b.dataset.acc) {
    case 'antes': return addPage(i);
    case 'duplicar': P.splice(i + 1, 0, P[i]); cur = i + 1; break;
    case 'izq': if (i > 0) { [P[i - 1], P[i]] = [P[i], P[i - 1]]; cur = i - 1; } break;
    case 'der': if (i < P.length - 1) { [P[i + 1], P[i]] = [P[i], P[i + 1]]; cur = i + 1; } break;
    case 'unir':
      if (i < P.length - 1) {
        let a = P[i].replace(/\s+$/, ''), b = P[i + 1].replace(/^\s*\{[^}]*\}\s*\n?/, '');
        // a block split in two (::: … / :::type+) becomes one again
        if (/\n?\s*:::\s*$/.test(a) && /^\s*:::\s*[\wáéíóúñÁÉÍÓÚÑ]+\+.*(\n|$)/.test(b)) { a = a.replace(/\n?\s*:::\s*$/, ''); b = b.replace(/^\s*:::.*(\n|$)/, ''); }
        P[i] = a + '\n' + b; P.splice(i + 1, 1);
      }
      break;
    case 'borrar':
      if (P[i].trim() && !confirm(`${say('Delete page')} ${i + 1}?`)) return;
      if (P.length === 1) P[0] = ''; else P.splice(i, 1);
      cur = Math.min(i, P.length - 1);
      break;
  }
  scheduleSave(); renderSpread();
};

/* ---------- Moving what does not fit to the next page ---------- */
function fits(text, i) {
  const m = $('#medir');
  m.style.cssText = M.vars(nb.cfg);
  m.innerHTML = M.renderPage(text, pageOpts(i, sideOf(i))).html;
  M.snap(m);
  return !overflows($('.area', m));
}
function splitOverflow(i) {
  commitEdit(false);
  const lines = nb.pages[i].split('\n');
  const isFixed = (l, k) => /^\s*!\[[^\]]*\]\([^)]+\)\s*$/.test(l) || (k === lines.findIndex((x) => x.trim()) && /^\s*\{[^}]*\}\s*$/.test(l));
  const textIdx = lines.map((l, k) => (isFixed(l, k) ? -1 : k)).filter((k) => k >= 0);
  const build = (n) => { const keep = new Set(textIdx.slice(0, n)); return lines.filter((l, k) => isFixed(l, k) || keep.has(k)).join('\n'); };
  let lo = 0, hi = textIdx.length;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (fits(build(mid), i)) lo = mid; else hi = mid - 1; }
  if (lo >= textIdx.length) { renderSpread(); return; }
  if (lo === 0) { setStatus(say('The photos already fill the page: try another layout (▦) or move a photo to another page.'), true); return; }
  // better to cut at a blank line or before a title, if there is one close
  for (let k = lo; k > Math.max(1, lo - 4); k--) {
    const l = lines[textIdx[k]] ?? '';
    if (!l.trim() || /^\s*#/.test(l)) { lo = k; break; }
  }
  // tables are not split if they fit whole in the next page; if they do not, the lower part repeats the header
  const fila = (p) => /^\s*\|/.test(lines[textIdx[p]] ?? '');
  let cabecera = null;
  if (lo > 0 && lo < textIdx.length && fila(lo - 1) && fila(lo)) {
    let t0 = lo - 1; while (t0 > 0 && fila(t0 - 1)) t0--;
    let t1 = lo; while (t1 < textIdx.length - 1 && fila(t1 + 1)) t1++;
    const conCab = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[textIdx[t0 + 1]] ?? '');
    if (t0 > 0 && t1 - t0 + 1 <= lo) lo = t0;
    else if (conCab && lo > t0 + 2) cabecera = [lines[textIdx[t0]], lines[textIdx[t0 + 1]]];
    else if (conCab && t0 > 0) lo = t0;
  }
  // maps and trees are not split: they go whole to the next page
  {
    let ini = -1;
    for (let p = 0; p < lo; p++) {
      const l = lines[textIdx[p]];
      if (/^\s*:::\s*(mapa|arbol|árbol|flujo|flujov|flujoh|flujoc)\b/i.test(l)) ini = p;
      else if (ini >= 0 && /^\s*:::\s*$/.test(l)) ini = -1;
    }
    if (ini > 0) lo = ini;
  }
  // do not leave a block with only its title at the end of the page: it goes whole
  {
    let q = lo - 1;
    while (q >= 0 && !lines[textIdx[q]].trim()) q--;
    if (q > 0 && /^\s*:::\s*[\wáéíóúñÁÉÍÓÚÑ]+\+?/.test(lines[textIdx[q]])) { lo = q; cabecera = null; }
  }
  const restLines = textIdx.slice(lo).map((k) => lines[k]);
  while (restLines.length && !restLines[0].trim()) restLines.shift();
  if (cabecera) restLines.unshift(...cabecera);
  nb.pages[i] = build(lo).replace(/\s+$/, '');
  // does the cut fall inside a block (:::ejemplo…) or some code (```)? it closes here and goes on in the other page
  let abierto = null;
  for (const k of textIdx.slice(0, lo)) {
    const l = lines[k].trim();
    if (abierto?.code) { if (/^```/.test(l)) abierto = null; continue; }
    if (/^```/.test(l)) { abierto = { code: true }; continue; }
    const mb = l.match(/^:::\s*([\wáéíóúñÁÉÍÓÚÑ]+)\+?\s*(.*)$/);
    if (mb && M.BLOQUES[mb[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()]) abierto = { tipo: mb[1], titulo: mb[2] };
    else if (/^:::\s*$/.test(l)) abierto = null;
  }
  if (abierto && restLines.length) {
    nb.pages[i] += abierto.code ? '\n```' : '\n:::';
    restLines.unshift(abierto.code ? '```' : `:::${abierto.tipo}+${abierto.titulo ? ' ' + abierto.titulo : ''}`);
  }
  const rest = restLines.join('\n');
  if (i + 1 < nb.pages.length && !nb.pages[i + 1].trim()) nb.pages[i + 1] = rest;
  else nb.pages.splice(i + 1, 0, rest);
  scheduleSave();
  renderSpread();
  setStatus(`${say('What did not fit is now in page')} ${i + 2}.`);
}
$('#btn-sobra').onclick = () => splitOverflow(editing?.i ?? cur);

/* ---------- Page layouts ---------- */
const lns = (x, y0, y1, w, step = 7) => { const o = []; for (let y = y0; y <= y1; y += step) o.push(['t', x, y, w * (0.7 + ((y * 7) % 3) / 10), 2.5]); return o; };
const MINI = {
  libre: [...lns(12, 10, 88, 76)],
  'dos-columnas': [...lns(10, 10, 88, 36), ...lns(54, 10, 88, 36)],
  cornell: [['f', 8, 8, 2, 74], ...lns(14, 10, 70, 18, 14), ...lns(36, 10, 72, 56), ['t', 8, 82, 84, 1.5], ...lns(12, 86, 92, 70)],
  enlinea: [...lns(12, 8, 30, 76), ['f', 26, 36, 48, 28], ...lns(12, 70, 88, 76)],
  arriba: [['f', 10, 8, 80, 34], ...lns(12, 48, 88, 76)],
  abajo: [...lns(12, 8, 46, 76), ['f', 10, 56, 80, 34]],
  lado: [['f', 56, 8, 34, 50], ...lns(10, 10, 88, 40), ...lns(56, 64, 88, 34)],
  destacada: [['f', 10, 8, 80, 32], ['f', 10, 43, 38, 15], ['f', 52, 43, 38, 15], ...lns(12, 64, 88, 76)],
  mosaico: [['f', 10, 8, 38, 26], ['f', 52, 8, 38, 26], ['f', 10, 37, 38, 26], ['f', 52, 37, 38, 26], ...lns(12, 70, 88, 76)],
  collage: [['p', 10, 9, 38, 30, -6], ['p', 50, 12, 38, 28, 5], ['p', 28, 36, 40, 26, -2], ...lns(12, 70, 88, 76)],
};
function miniHTML(k) {
  return `<span class="mini-hoja">${(MINI[k] || []).map(([c, x, y, w, h, r]) => `<i class="${c}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%${r ? `;transform:rotate(${r}deg)` : ''}"></i>`).join('')}</span>`;
}
$('#btn-esquema').onclick = (e) => {
  const pop = $('#pop-esquemas');
  const i = editing?.i ?? cur;
  if (editing && !vivo()) { commitEdit(false); cur = i; renderSpread(); }
  const sp = M.splitPage(nb.pages[i]);
  const auto = M.renderPage(M.setEsquema(nb.pages[i], null), pageOpts(i, 'der')).esquema;
  const hasImg = sp.imgs.length > 0;
  pop.innerHTML = `<div class="titulo"><b>${say('Page layout')} ${i + 1}</b><span class="mini">${hasImg ? `${sp.imgs.length} ${sp.imgs.length === 1 ? 'foto' : 'fotos'}` : say('no photos')}</span></div>` +
    `<button class="esq-op ${!sp.esquema ? 'on' : ''}" data-e="">${miniHTML(auto)}<span>${say('Automatic')}</span><small>${say('now:')} ${esc(M.ESQUEMAS[auto].nombre)}</small></button>` +
    Object.entries(M.ESQUEMAS).map(([k, v]) => `<button class="esq-op ${sp.esquema === k ? 'on' : ''} ${v.fotos && !hasImg ? 'no' : ''}" data-e="${k}" title="${esc(v.desc)}${v.fotos && !hasImg ? (' ' + say('— add photos to the page to use it')) : ''}">${miniHTML(k)}<span>${esc(v.nombre)}</span></button>`).join('');
  pop.onclick = (ev) => {
    const b = ev.target.closest('.esq-op');
    if (!b) return;
    nb.pages[i] = M.setEsquema(nb.pages[i], b.dataset.e || null);
    if (editing?.i === i && vivo()) $('#panel-ta').value = nb.pages[i];
    scheduleSave(); renderSpread(); closePops();
  };
  openPop(pop, e.currentTarget);
};

/* ---------- Contents ---------- */
$('#btn-indice').onclick = (e) => {
  const pop = $('#pop-indice');
  const plain = (s) => s.replace(/[*=_~`]/g, '').replace(/^\s*(#+|[-*]|\d+[.)]|>|!!|\[[ xX]\])\s*/, '').trim();
  pop.innerHTML = `<h4>${esc(nb.name)}</h4>` + nb.pages.map((p, i) => {
    const sp = M.splitPage(p);
    const hs = sp.lines.filter((l) => /^#{1,2}\s/.test(l.t.trim()));
    const first = sp.lines.find((l) => l.t.trim());
    const items = hs.length ? hs : first ? [first] : [];
    if (!items.length) return `<button data-i="${i}"><b>${i + 1}</b><span class="mini">${sp.imgs.length ? `${sp.imgs.length} ${say('photo(s)')}` : say('blank')}</span></button>`;
    return items.map((l, j) => `<button data-i="${i}" class="${/^##\s/.test(l.t.trim()) ? 'sub' : ''}"><b>${j ? '' : i + 1}</b><span>${esc(plain(l.t).slice(0, 60))}</span></button>`).join('');
  }).join('');
  pop.onclick = (ev) => { const b = ev.target.closest('button[data-i]'); if (b) { closePops(); go(+b.dataset.i); } };
  openPop(pop, e.currentTarget);
};
$('#btn-ayuda').onclick = (e) => openPop($('#pop-ayuda'), e.currentTarget);

/* ---------- Settings of the notebook ---------- */
async function setMeta(k, v) {
  if (k === 'letra') await ensureFont(v);
  nb.meta[k] = v;
  nb.cfg = M.config(nb.meta);
  scheduleSave(); renderSpread();
}
const _render = renderSpread;
renderSpread = function () { _render(); syncEstilo(); };
$('#btn-ajustes').onclick = (e) => {
  soltarHoja();
  const c = { ...M.DEFAULTS, ...nb.meta };
  chips($('#a-tamano'), M.TAMANOS, c.tamano, (v) => setMeta('tamano', v));
  chips($('#a-enc'), M.ENCUADERNACIONES, c.encuadernacion, (v) => setMeta('encuadernacion', v));
  chips($('#a-dibujo'), DIBUJOS, c['tapa-dibujo'], (v) => setMeta('tapa-dibujo', v));
  $('#a-etiqueta').checked = c.etiqueta !== 'no';
  $('#a-etiqueta').onchange = (ev) => setMeta('etiqueta', ev.target.checked ? 'si' : 'no');
  $('#a-foto-quitar').classList.toggle('hidden', !c.portada);
  $('#a-letra-otra').value = '';
  $('#a-letra-otra').onchange = (ev) => { const f = ev.target.value.trim(); if (f) setMeta('letra', f); };
  $('#a-cinta').checked = c.cinta !== 'no';
  $('#a-cinta').onchange = (ev) => setMeta('cinta', ev.target.checked ? 'si' : 'no');
  $('#a-numeros').checked = c.numeros !== 'no';
  $('#a-numeros').onchange = (ev) => setMeta('numeros', ev.target.checked ? 'si' : 'no');
  $('#a-ajtablas').checked = c['ajustar-tablas'] !== 'no';
  $('#a-ajtablas').onchange = (ev) => setMeta('ajustar-tablas', ev.target.checked ? 'si' : 'no');
  $('#a-justificar').checked = c.justificar !== 'no';
  $('#a-mayus').checked = mayusActiva();
  $('#a-mayus').onchange = (ev) => { state.mayusculas = ev.target.checked; persist(); };
  $('#a-autocorr').checked = Corrector.activa();
  $('#a-autocorr').onchange = (ev) => Corrector.poner(ev.target.checked);
  $('#a-justificar').onchange = (ev) => setMeta('justificar', ev.target.checked ? 'si' : 'no');
  openPop($('#pop-ajustes'), e.currentTarget);
};

/* ---------- Style bar: colours, font, dots ---------- */
function syncEstilo() {
  if (!nb) return;
  const c = nb.cfg;
  const val = { 'color-papel': c.paper.fondo, 'color-puntos': c.paper.punto, tinta: c.tinta, titulos: c.titulos, acento: c.acento, tapa: c.tapa };
  $$('#nb-estilo input[type=color]').forEach((i) => { if (document.activeElement !== i) i.value = val[i.dataset.k]; });
  const fb = $('#e-letra');
  fb.textContent = c.letra; fb.style.fontFamily = `'${c.letra}'`;
  const esc_ = parseFloat(c['escala-letra']) || 1;
  $('#e-escala').value = esc_; $('#e-escala-v').textContent = Math.round(esc_ * 100) + '%';
  const xt = parseFloat(c['escala-tablas']) || 1;
  $('#e-tablas').value = xt; $('#e-tablas-v').textContent = Math.round(xt * 100) + '%';
  const fx = parseFloat(c['escala-formulas']) || 1;
  $('#e-formulas').value = fx; $('#e-formulas-v').textContent = Math.round(fx * 100) + '%';
  $('#e-cuad').value = c.g; $('#e-cuad-v').textContent = c.g + ' px';
  $('#e-pt').value = c.pt; $('#e-pt-v').textContent = c.pt.toFixed(1);
  $('#e-papel').innerHTML = Object.entries(M.PAPELES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#e-papel').value = c.papel;
}
$$('#nb-estilo input[type=color]').forEach((i) => {
  i.oninput = debounce(() => setMeta(i.dataset.k, i.value), 40);
});
$('#e-letra').onclick = (e) => { soltarHoja(); openFontPicker(e.currentTarget, nb.cfg.letra, (f) => setMeta('letra', f)); };
$('#e-escala').oninput = (e) => setMeta('escala-letra', e.target.value);
$('#e-formulas').oninput = (e) => setMeta('escala-formulas', e.target.value);
$('#e-tablas').oninput = (e) => setMeta('escala-tablas', e.target.value);
$('#e-cuad').oninput = (e) => setMeta('cuadricula', e.target.value);
$('#e-pt').oninput = (e) => setMeta('tamano-punto', e.target.value);
$('#e-papel').onchange = (e) => setMeta('papel', e.target.value);

/* ---------- Palettes ---------- */
// OKLCH → #hex (to generate harmonious palettes with contrast)
function oklch(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s2 = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s2, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s2, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s2];
  return '#' + rgb.map((v) => { v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0'); }).join('');
}
function randomPaleta() {
  const r = (a, b) => a + Math.random() * (b - a);
  const h = r(0, 360), dark = Math.random() < 0.18;
  const h2 = (h + [0, 30, 150, 180, 210, -30][Math.floor(Math.random() * 6)] + 360) % 360;
  const h3 = (h + r(20, 340)) % 360;
  const papel = dark ? oklch(r(0.22, 0.3), r(0.01, 0.04), h) : oklch(r(0.955, 0.985), r(0.008, 0.035), h);
  const tinta = dark ? oklch(0.94, 0.015, h) : oklch(r(0.24, 0.32), r(0.02, 0.07), h2);
  return {
    nombre: say('Random'), papel, tinta,
    puntos: M.mix(papel, tinta, dark ? 0.26 : 0.28),
    titulos: dark ? oklch(r(0.82, 0.9), r(0.08, 0.14), h3) : oklch(r(0.4, 0.5), r(0.1, 0.16), h3),
    acento: dark ? oklch(r(0.5, 0.6), r(0.1, 0.15), h2) : oklch(r(0.86, 0.92), r(0.08, 0.14), (h3 + r(-40, 40) + 360) % 360),
    tapa: oklch(r(0.42, 0.68), r(0.06, 0.15), (h + r(-30, 30) + 360) % 360),
  };
}
function applyPaleta(p) {
  Object.assign(nb.meta, paletaMeta(p));
  nb.cfg = M.config(nb.meta);
  scheduleSave(); renderSpread();
}
function palCard(p, k, extra = '') {
  const cur = nb && nb.cfg;
  const on = cur && cur.paper.fondo === p.papel && cur.tinta === p.tinta && cur.acento === p.acento && cur.tapa === p.tapa;
  return `<button class="pal ${on ? 'on' : ''}" data-k="${k}" title="${esc(p.nombre)}">` +
    `<span class="pal-hoja" style="--c-tapa:${p.tapa};background:${p.papel} radial-gradient(circle, ${p.puntos} 0 1px, transparent 1.4px) 0 0 / 8px 8px;color:${p.titulos}">Aa` +
    `<span class="l" style="background:${p.tinta}"></span><span class="m" style="background:${p.acento}"></span><span class="l" style="background:${p.tinta};width:55%"></span></span>` +
    `<small>${esc(p.nombre)}</small>${extra}</button>`;
}
let generadas = [];
function renderPaletas() {
  const pop = $('#pop-paletas');
  if (!generadas.length) generadas = Array.from({ length: 6 }, randomPaleta);
  const mias = state.paletas || [];
  const ps = pinState();
  const tablero = decodeURIComponent(ps.board.replace(/\/+$/, '').split('/').pop() || 'tablero');
  const pins = ps.items.flatMap((it, a) => it.paletas.map((p, b) =>
    palCard(p, `i${a}_${b}`, `<img class="pin-mini" src="${it.thumb}" alt="">`).replace('class="pal ', `class="pal ${it.nuevo ? 'nuevo ' : ''}`))).join('');
  pop.innerHTML =
    `<h4>${say('📌 Your Pinterest')} <span class="mini">${say('“')}${esc(tablero)}${say('”')} · ${pinBusy ? say('looking for new pins…') : (say('updated') + ' ') + haceCuanto(ps.lastSync) + (' ' + say('· checked every week'))}</span><span class="spacer"></span>` +
    `<button data-acc="pin-sync" ${pinBusy ? 'disabled' : ''} title="${say('Read the board now')}">↻</button><button data-acc="pin-board" title="${say('Change the board')}">${say('Board…')}</button></h4>` +
    (pins ? `<div class="pal-grid">${pins}</div>` : `<p class="mini">${pinBusy ? say('Reading the board…') : say('No pins have been read yet. Press ↻.')}</p>`) +
    `<h4>${say('Palettes')}</h4><div class="pal-grid">${M.PALETAS.map((p, k) => palCard(p, 'p' + k)).join('')}</div>` +
    `<h4>${say('Generated')} <span class="spacer"></span><button data-acc="otras">${say('🎲 Others')}</button></h4><div class="pal-grid">${generadas.map((p, k) => palCard(p, 'g' + k)).join('')}</div>` +
    `<h4>${say('My palettes')} <span class="spacer"></span><button data-acc="guardar">${say('💾 Save the current one')}</button></h4>` +
    (mias.length ? `<div class="pal-grid">${mias.map((p, k) => palCard(p, 'm' + k, '<span class="x" data-del="' + k + ('" title="' + say('Delete') + '">×</span>'))).join('')}</div>` : ('<p class="mini">' + say('Adjust the colours as you like and save them here to use them in other notebooks.') + '</p>'));
}
$('#pop-paletas').addEventListener('click', async (e) => {
  const del = e.target.closest('[data-del]');
  if (del) { state.paletas.splice(+del.dataset.del, 1); persist(); renderPaletas(); return; }
  const acc = e.target.closest('[data-acc]')?.dataset.acc;
  if (acc === 'otras') { generadas = Array.from({ length: 6 }, randomPaleta); renderPaletas(); return; }
  if (acc === 'guardar') {
    const nombre = await askText(say('Name of the palette'), nb.name, say('Save'));
    if (!nombre) return;
    const c = nb.cfg;
    (state.paletas = state.paletas || []).push({ nombre, papel: c.paper.fondo, puntos: c.paper.punto, tinta: c.tinta, titulos: c.titulos, acento: c.acento, tapa: c.tapa });
    persist(); renderPaletas(); setStatus(`${say('Palette “')}${nombre}${say('” saved.')}`);
    return;
  }
  if (acc === 'pin-sync') { syncPinterest(); return; }
  if (acc === 'pin-board') {
    const ps = pinState();
    const url = await askText(say('Link of the public Pinterest board'), ps.board, say('Use'));
    if (!url) return;
    try { if (!/pinterest\./.test(new URL(url).hostname)) throw 0; } catch { setStatus(say('That is not a Pinterest link.'), true); return; }
    ps.board = url; ps.items = SERIE.items(); ps.lastSync = 0; persist(); syncPinterest();
    return;
  }
  const b = e.target.closest('.pal');
  if (!b) return;
  const k = b.dataset.k;
  if (k[0] === 'i') { const [a, c] = k.slice(1).split('_').map(Number); applyPaleta(pinState().items[a].paletas[c]); renderPaletas(); return; }
  const list = { p: M.PALETAS, g: generadas, m: state.paletas || [] }[k[0]];
  applyPaleta(list[+k.slice(1)]);
  renderPaletas();
});

/* ---------- Pinterest: your board of palettes → notebook palettes ---------- */
const PIN_BOARD = '';
const SEMANA = 7 * 24 * 3600 * 1000;
const pinState = () => (state.pinterest ||= { board: PIN_BOARD, lastSync: 0, items: SERIE.items() });
let pinBusy = false;
function haceCuanto(t) {
  if (!t) return say('never');
  const d = Math.floor((Date.now() - t) / 86400000);
  return d <= 0 ? say('today') : d === 1 ? say('yesterday') : say('{n} days ago').replace('{n}', d);
}
function rgbToOklab(r, g, b) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), Gc = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * Gc + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * Gc + 0.1073969566 * B);
  const s2 = Math.cbrt(0.0883024619 * R + 0.2817188376 * Gc + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s2, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s2, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s2];
}
const labToLch = ([L, a, b]) => ({ L, C: Math.hypot(a, b), H: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 });
const hexToLch = (h) => labToLch(rgbToOklab(...[1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))));
// Dominant colours of an image (k-means in OKLab), with their weight
function imagePalette(img, k = 7) {
  const S = 90, sc = Math.min(1, S / Math.max(img.width, img.height));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(img.width * sc)); cv.height = Math.max(1, Math.round(img.height * sc));
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
  const d = cx.getImageData(0, 0, cv.width, cv.height).data, px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push(rgbToOklab(d[i], d[i + 1], d[i + 2]));
  if (!px.length) return [];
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
    out.push({ lab: c, w, ...labToLch(c) });
  });
  return out.sort((a, b) => b.w - a.w);
}
// From the colours of the pin to notebook palettes: always a light one, and a dark one if the pin is dark
function paletasDePin(cols) {
  if (!cols.length) return [];
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const hd = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const byL = [...cols].sort((a, b) => a.L - b.L), osc = byL[0], cla = byL[byL.length - 1];
  const vivos = cols.filter((c) => c.C > 0.035).sort((a, b) => b.C * Math.sqrt(b.w) - a.C * Math.sqrt(a.w));
  const v1 = vivos[0] || cols[0], v2 = vivos.find((c) => hd(c.H, v1.H) > 35) || vivos[1] || v1;
  const out = [];
  {
    const papel = oklch(cl(cla.L, 0.955, 0.985), Math.min(cla.C, 0.03), cla.H), tinta = oklch(Math.min(osc.L, 0.3), Math.min(osc.C, 0.07), osc.H);
    out.push({ nombre: 'Pinterest', papel, tinta, puntos: M.mix(papel, tinta, 0.28),
      titulos: oklch(0.42, cl(v1.C, 0.07, 0.16), v1.H), acento: oklch(0.88, cl(v2.C, 0.07, 0.13), v2.H),
      tapa: oklch(cl(v1.L, 0.45, 0.68), cl(v1.C, 0.06, 0.16), v1.H) });
  }
  if (cols[0].L < 0.42) {
    const papel = oklch(cl(osc.L, 0.2, 0.3), Math.min(osc.C, 0.05), osc.H), tinta = oklch(0.94, Math.min(cla.C, 0.03), cla.H);
    out.push({ nombre: say('Pinterest · dark'), papel, tinta, puntos: M.mix(papel, tinta, 0.26),
      titulos: oklch(0.83, cl(v1.C, 0.08, 0.14), v1.H), acento: oklch(0.55, cl(v2.C, 0.08, 0.14), v2.H),
      tapa: oklch(cl(v1.L, 0.42, 0.62), cl(v1.C, 0.06, 0.16), v1.H) });
  }
  return out;
}
const loadImg = (s) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = s; });
async function pinFromItem(it) {
  const img = await loadImg(it.data);
  // if the description of the pin has the #hex, those rule
  const hexes = [...new Set((it.title.match(/#[0-9a-f]{6}\b/gi) || []).map((h) => h.toLowerCase()))];
  const cols = hexes.length >= 3 ? hexes.map((h) => ({ w: 1 / hexes.length, ...hexToLch(h) })) : imagePalette(img);
  const cv = document.createElement('canvas'), sc = 120 / img.height;
  cv.width = Math.round(img.width * sc); cv.height = 120;
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return { guid: it.guid, link: it.link, date: it.date, thumb: cv.toDataURL('image/jpeg', 0.72), paletas: paletasDePin(cols), nuevo: true };
}
function pinBadge() {
  const n = pinState().items.filter((x) => x.nuevo).length;
  $('#pin-badge').textContent = n; $('#pin-badge').classList.toggle('hidden', !n);
}
async function syncPinterest({ quiet = false } = {}) {
  if (!pinState().board) { if (!quiet) setStatus(say('First add the link of a public Pinterest board.')); return; }
  if (pinBusy) return;
  const ps = pinState();
  pinBusy = true;
  if (!$('#pop-paletas').classList.contains('hidden')) renderPaletas();
  try {
    const { items } = await api.pinFetch({ board: ps.board, known: ps.items.map((x) => x.guid) });
    const nuevos = [];
    for (const it of items) { try { const p = await pinFromItem(it); if (p.paletas.length) nuevos.push(p); } catch { /* unreadable image */ } }
    ps.items = [...nuevos, ...ps.items];
    ps.lastSync = Date.now();
    persist();
    if (nuevos.length) setStatus(`📌 ${nuevos.length} ${nuevos.length > 1 ? say('new pins') : say('new pin')} ${say('from Pinterest → 🎨 Palettes')}`);
    else if (!quiet) setStatus(say('📌 Pinterest: there are no new pins.'));
  } catch (err) {
    if (!quiet) setStatus('📌 Pinterest: ' + String(err.message || err).replace(/^Error invoking remote method[^:]*: (Error: )?/, ''), true);
  } finally {
    pinBusy = false; pinBadge();
    if (!$('#pop-paletas').classList.contains('hidden')) renderPaletas();
  }
}
$('#btn-paletas').onclick = (e) => {
  soltarHoja(); renderPaletas();
  if (openPop($('#pop-paletas'), e.currentTarget)) {   // once seen, they stop being «new»
    const ps = pinState();
    if (ps.items.some((x) => x.nuevo)) { ps.items.forEach((x) => (x.nuevo = false)); persist(); setTimeout(pinBadge, 1500); }
  }
};
$('#btn-azar').onclick = () => { if (nb) { applyPaleta(randomPaleta()); setStatus(say('Random palette applied (Ctrl+Shift+G for another).')); } };

$('#a-renombrar').onclick = async () => {
  closePops();
  const name = await askText(say('Rename notebook'), nb.name, say('Rename'));
  if (!name || name === nb.name) return;
  await saveNow();
  const to = await guard(() => api.libRename({ from: nb.file, name }));
  if (!to) return;
  state.paginas[to] = cur;
  nb.file = to; nb.name = name;
  guardarTitulo(nb.meta, name); scheduleSave();
  updateCrumb(); renderSpread();
};
$('#a-foto').onclick = async () => {
  const f = await guard(() => api.imgChoose());
  if (!f) return;
  const rel = await guard(() => api.imgSave({ md: nb.file, from: f }));
  if (rel) { setMeta('portada', rel); $('#a-foto-quitar').classList.remove('hidden'); setStatus(say('Cover photo set: you can see it on the shelf.')); }
};
$('#a-foto-quitar').onclick = () => { delete nb.meta.portada; setMeta('etiqueta', nb.meta.etiqueta || 'si'); $('#a-foto-quitar').classList.add('hidden'); };
$('#a-carpeta').onclick = () => api.openPath(nb.dir);

/* ---------- PDF: one sheet per page, in the size of the notebook ---------- */
async function exportPDF() {
  if (!nb) { setStatus(say('Open a notebook first.')); return; }
  commitEdit();
  await saveNow();
  setStatus(say('Preparing the PDF…'));
  // before laying out, the proportion of all the photos (otherwise the automatic layout guesses wrong)
  const urls = [...new Set(nb.pages.flatMap((p) => M.splitPage(p).imgs.map((im) => imgURL(im.src))))].filter((u) => !ratios.has(u));
  await Promise.all(urls.map((u) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { ratios.set(u, im.naturalWidth / im.naturalHeight || 4 / 3); res(); };
    im.onerror = () => { ratios.set(u, 4 / 3); res(); };
    im.src = u;
  })));
  const S = nb.cfg.size, G = M.G;
  const pr = $('#print');
  pr.style.cssText = M.vars(nb.cfg);
  // on paper, odd pages on the right (spine on the left) and even ones the other way round
  pr.innerHTML = `<style>@page { size: ${S.w * G}px ${S.h * G}px; margin: 0 }</style>` +
    nb.pages.map((p, i) => M.renderPage(p, { ...pageOpts(i, i % 2 ? 'izq' : 'der'), imprimir: true }).html).join('');
  marcasImpresas(pr);
  await document.fonts.ready;
  M.snap(pr);
  await Promise.all($$('#print img').map((im) => im.decode().catch(() => {})));
  await document.fonts.ready;
  const out = await guard(() => api.exportPDF({ suggested: nb.name, dir: nb.dir }));
  pr.innerHTML = '';
  if (out) {
    const m = $('#status-msg');
    m.className = '';
    m.innerHTML = `${say('PDF saved:')} ${esc(tilde(out))} · <a href="#" id="open-pdf">${say('open')}</a>`;
    $('#open-pdf').onclick = (ev) => { ev.preventDefault(); api.openPath(out); };
  } else setStatus(say('Export cancelled.'));
}
$('#btn-pdf').onclick = exportPDF;

/* ---------- Fonts: automatic size and finder ---------- */
// Each font has a different size at the same body: its x-height is measured and matched to that of Caveat
const medidas = new Map();
async function xHeight(f) {
  await document.fonts.load(`80px "${f}"`).catch(() => {});
  const ctx = (xHeight.c ||= document.createElement('canvas').getContext('2d'));
  ctx.font = `100px "${f}", "Caveat"`;
  const m = ctx.measureText('xxuvnmao');
  return m.actualBoundingBoxAscent || 50;
}
// where the baseline of the font falls in its line: (ascent − descent) / 2, in em
function medirLineaBase(f) {
  const ctx = (xHeight.c ||= document.createElement('canvas').getContext('2d'));
  ctx.font = `100px "${f}", "Caveat"`;
  const m = ctx.measureText('Hxgá');
  if (m.fontBoundingBoxAscent) M.setLineaBase(f, (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 200);
}
async function ensureFont(f) {
  if (!f || medidas.has(f)) return;
  medidas.set(f, true);
  if (M.ESCALA_FUENTE[f]) { await document.fonts.load(`20px "${f}"`).catch(() => {}); medirLineaBase(f); return; }
  await document.fonts.load(`20px "${f}"`).catch(() => {});
  medirLineaBase(f);
  const ref = await xHeight('Caveat'), xh = await xHeight(f);
  M.setAutoEscala(f, Math.max(0.62, Math.min(1.45, (ref * M.ESCALA_FUENTE.Caveat) / xh)));
}
let fontPick = null;
const esMono = (f) => /mono|code|courier|consol|menlo|typewriter|terminal|fixed|hack|iosevka|lekton|victor|plex mono|sometype|datatype/i.test(f);
function openFontPicker(anchor, current, onPick, tab = null, anchorPop = null) {
  fontPick = { current, onPick, volver: anchorPop, tab: tab || (M.LETRAS_A_MANO.includes(current) || !sysFonts.includes(current) ? 'mano' : 'todas') };
  $('#letras-buscar').value = '';
  if (!openPop($('#pop-letras'), anchor)) return;
  renderFontList();
  $('#letras-buscar').focus();
}
// The sample of each font is painted only when its row is seen: so scrolling is smooth even with hundreds
const fontObs = new IntersectionObserver((ents) => {
  for (const e of ents) if (e.isIntersecting) { const m = $('.muestra', e.target); m.style.fontFamily = `'${e.target.dataset.f}', "Fredoka"`; fontObs.unobserve(e.target); }
}, { root: $('#letras-lista'), rootMargin: '120px' });
function renderFontList() {
  const have = new Set(sysFonts);
  const q = fold($('#letras-buscar').value.trim());
  $$('.letras-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === fontPick.tab));
  let list = fontPick.tab === 'mano' ? M.LETRAS_A_MANO.filter((f) => have.has(f)) : fontPick.tab === 'mono' ? sysFonts.filter(esMono) : sysFonts;
  if (q) list = (fontPick.tab === 'todas' ? sysFonts : list).filter((f) => fold(f).includes(q));
  const box = $('#letras-lista');
  fontObs.disconnect();
  box.innerHTML = list.length ? list.map((f) => `<button data-f="${esc(f)}" class="${f === fontPick.current ? 'on' : ''}"><span class="muestra">${fontPick.tab === 'mono' ? 'def f(x): return 0 != 1' : say('Notes á ñ 123')}</span><span class="nombre">${esc(f)}</span></button>`).join('')
    : ('<p class="mini" style="padding:8px">' + say('No font with that name.') + '</p>');
  $$('button', box).forEach((b) => fontObs.observe(b));
  $('.on', box)?.scrollIntoView({ block: 'center' });
}
$('#letras-buscar').oninput = debounce(renderFontList, 120);
$('#letras-buscar').onkeydown = (e) => { if (e.key === 'Enter') $('#letras-lista button')?.click(); };
$('.letras-tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { fontPick.tab = b.dataset.t; renderFontList(); } };
$('#letras-lista').onclick = (e) => {
  const b = e.target.closest('button[data-f]');
  if (!b) return;
  fontPick.current = b.dataset.f;
  $$('#letras-lista button.on').forEach((x) => x.classList.remove('on'));
  b.classList.add('on');
  fontPick.onPick(b.dataset.f);
};

/* ---------- Code: font, size and style ---------- */
const ESTILOS_CODIGO = { libreta: say('Notebook (soft background)'), invertido: say('Inverted (dark)'), recuadro: say('Box'), 'sin-fondo': say('No background') };
function syncCodigo() {
  const c = { ...M.DEFAULTS, ...nb.meta };
  for (const [k, id] of [['codigo-linea', '#c-linea-f'], ['codigo-bloque', '#c-bloque-f']]) { $(id).textContent = c[k]; $(id).style.fontFamily = `'${c[k]}', monospace`; }
  const xl = parseFloat(c['escala-codigo-linea']) || 1, xb = parseFloat(c['escala-codigo-bloque']) || 1;
  $('#c-linea-x').value = xl; $('#c-linea-v').textContent = Math.round(xl * 100) + '%';
  $('#c-bloque-x').value = xb; $('#c-bloque-v').textContent = Math.round(xb * 100) + '%';
  chips($('#c-estilo'), ESTILOS_CODIGO, c['estilo-codigo'], (v) => setMeta('estilo-codigo', v));
  $('#c-colorear').checked = c['colorear-codigo'] !== 'no';
}
$('#btn-codigo').onclick = (e) => { soltarHoja(); syncCodigo(); openPop($('#pop-codigo'), e.currentTarget); };
for (const [k, id] of [['codigo-linea', '#c-linea-f'], ['codigo-bloque', '#c-bloque-f']]) {
  $(id).onclick = () => openFontPicker($('#btn-codigo'), nb.meta[k] || M.DEFAULTS[k], (f) => { setMeta(k, f); }, 'mono');
}
$('#c-linea-x').oninput = (e) => { $('#c-linea-v').textContent = Math.round(e.target.value * 100) + '%'; setMeta('escala-codigo-linea', e.target.value); };
$('#c-bloque-x').oninput = (e) => { $('#c-bloque-v').textContent = Math.round(e.target.value * 100) + '%'; setMeta('escala-codigo-bloque', e.target.value); };
$('#c-colorear').onchange = (e) => setMeta('colorear-codigo', e.target.checked ? 'si' : 'no');

/* ---------- Insert formulas, tables… ---------- */
const PLANTILLAS = {
  formula: '$$ \\frac{a}{b} = \\sqrt{x^2 + y^2} $$',
  'formula-linea': '$E = mc^2$',
  tabla: say("| Concept | Value |\n|---|---|\n| one | 1 |\n| two | 2 |"),
  codigo: say("```python\ndef greet(name):\n    # comment\n    return f\"Hello, {name}\"\n```"),
  casillas: say("[ ] task\n[ ] another task"),
  lista: say("- idea\n- another idea"),
  numerada: say("1. first\n2. second"),
  posit: '> nota',
  recuadro: say('!! important'),
  separador: '---',
  mapa: say(":::mapa Main topic\n- Idea 1\n  - detail\n  - detail\n- Idea 2\n- Idea 3\n  - detail\n:::"),
  arbol: say(":::arbol Root\n- Branch 1\n  - leaf\n  - leaf\n- Branch 2\n- Branch 3\n:::"),
  flujov: say(":::flujo\nStart\nRead sensors\nObstacle?\n  - Yes: turn\n  - No: go on\nRepeat\n:::"),
  flujoh: say(":::flujoh\nInput\nProcess\nOutput\n:::"),
  flujoc: say(":::flujoc Cycle\nPlan\nDo\nCheck\nAct\n:::"),
  ejercicio: say(":::ejercicio \nStatement…\n:::"),
  ejemplo: ':::ejemplo \n…\n:::',
  solucion: ':::solución\n…\n:::',
  definicion: ':::definición \n…\n:::',
  teorema: ':::teorema \n…\n:::',
  fun: say(":::fun name(a, b)\nWhat it does…\n:::"),
  concepto: ':::concepto \n…\n:::',
  resumen: ':::resumen\n- \n:::',
  conclusion: ':::conclusion\n…\n:::',
  q: ':::q ¿…?\n…\n:::',
  hip: ':::hip \n…\n:::',
  sup: ':::sup \n…\n:::',
  quote: say(":::quote Author\n…\n:::"),
  pros: ':::pros\n- \n:::',
  contras: ':::contras\n- \n:::',
  limitaciones: ':::limitaciones\n- \n:::',
};
$('#btn-insertar').onclick = (e) => openPop($('#pop-insertar'), e.currentTarget);
// Puts a piece of text at the cursor (blocks, on their own line).
// sel = [from, to] inside the piece, to leave it selected
async function insertSnippet(t, enLinea = false, sel = null) {
  const i = editing?.i ?? cur;
  if (!editing) { startEdit(i); await sleep(30); }
  const ta = edTA();
  if (!ta) return;
  const v = ta.value, s0 = ta.selectionStart;
  let ins = t, pos = s0, off = 0;
  if (!enLinea) {
    const a = v.lastIndexOf('\n', s0 - 1) + 1, e2 = v.indexOf('\n', s0) < 0 ? v.length : v.indexOf('\n', s0);
    if (v.slice(a, e2).trim()) { pos = e2; ins = '\n' + t; off = 1; } else { pos = a; }
  }
  ta.value = v.slice(0, pos) + ins + v.slice(pos);
  if (sel) ta.setSelectionRange(pos + off + sel[0], pos + off + sel[1]);
  else ta.setSelectionRange(pos + ins.length, pos + ins.length);
  ta.focus();
  ta.dispatchEvent(new Event('input'));
  setStatus(vivo() ? say('Inserted.') : say('Inserted. It will be laid out when you finish writing (Esc).'));
}
$('#pop-insertar').onclick = async (e) => {
  const b = e.target.closest('[data-ins]');
  if (!b) return;
  if (b.dataset.ins === 'tabla') { openTablaPicker(); return; }
  closePops();
  insertSnippet(PLANTILLAS[b.dataset.ins], b.dataset.ins === 'formula-linea');
};

/* ---------- Table: choose rows × columns ---------- */
const TR = 8, TC = 10;   // size of the grid (for more, the numbers)
function marcarRejilla(f, c) {
  const cab = $('#tabla-cab').checked;
  $$('#tabla-rejilla i').forEach((el) => {
    const r = +el.dataset.r, k = +el.dataset.c;
    el.classList.toggle('on', r < f && k < c);
    el.classList.toggle('cab', cab && r === 0);
  });
  $('#tabla-dim').textContent = `${f} × ${c}` + (cab ? (' ' + say('(1 header)')) : '');
}
function openTablaPicker() {
  const g = $('#tabla-rejilla');
  if (!g.children.length) {
    g.innerHTML = Array.from({ length: TR * TC }, (_, n) => `<i data-r="${Math.floor(n / TC)}" data-c="${n % TC}"></i>`).join('');
    g.onmouseover = (e) => {
      const el = e.target.closest('i'); if (!el) return;
      $('#tabla-filas').value = +el.dataset.r + 1; $('#tabla-cols').value = +el.dataset.c + 1;
      marcarRejilla(+el.dataset.r + 1, +el.dataset.c + 1);
    };
    g.onclick = (e) => { if (e.target.closest('i')) $('#tabla-ok').click(); };
    const upd = () => marcarRejilla(+$('#tabla-filas').value || 1, +$('#tabla-cols').value || 1);
    $('#tabla-filas').oninput = upd; $('#tabla-cols').oninput = upd; $('#tabla-cab').onchange = upd;
    $('#tabla-filas').onkeydown = $('#tabla-cols').onkeydown = (e) => { if (e.key === 'Enter') $('#tabla-ok').click(); };
  }
  marcarRejilla(+$('#tabla-filas').value || 3, +$('#tabla-cols').value || 3);
  openPop($('#pop-tabla'), $('#btn-insertar'));
}
$('#tabla-ok').onclick = () => {
  const f = Math.max(1, Math.min(40, +$('#tabla-filas').value || 3));
  const c = Math.max(1, Math.min(12, +$('#tabla-cols').value || 3));
  const cab = $('#tabla-cab').checked;
  const fila = (cells) => '| ' + cells.join(' | ') + ' |';
  const lines = [];
  if (cab) {
    lines.push(fila(Array.from({ length: c }, (_, k) => `Col ${k + 1}`)));
    lines.push(fila(Array.from({ length: c }, () => '---')));
  }
  // without a header, the table needs at least one row of text; empty cells have a space
  for (let r = 0; r < (cab ? f - 1 : f); r++) lines.push(fila(Array.from({ length: c }, () => ' ')));
  if (!cab && !lines.length) lines.push(fila(Array.from({ length: c }, () => ' ')));
  closePops();
  insertSnippet(lines.join('\n'), false, cab ? [2, 7] : [2, 2]);   // «Col 1» stays selected to write over it
};

/* ---------- Light / dark mode ---------- */
function applyTheme(t) { document.documentElement.dataset.theme = t; $('#theme-btn').textContent = t === 'light' ? '☀' : '☾'; }
function toggleTheme() { state.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; applyTheme(state.theme); persist(); }
$('#theme-btn').onclick = toggleTheme;

/* ---------- Keyboard ---------- */
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (e.ctrlKey && e.shiftKey && k === 'l') { e.preventDefault(); toggleTheme(); return; }
  if (e.ctrlKey && e.shiftKey && k === 'g' && nb) { e.preventDefault(); $('#btn-azar').click(); return; }
  if (e.ctrlKey && k === 'e' && nb) { e.preventDefault(); exportPDF(); return; }
  if (e.ctrlKey && !e.shiftKey && e.key === '.' && nb) { e.preventDefault(); toggleEstilo(); return; }
  if (e.ctrlKey && k === 'enter' && nb && !$('#cuaderno').classList.contains('hidden') && !e.target.closest?.('input, textarea, select')) {
    e.preventDefault(); addPage((editing?.i ?? cur) + 1); return;   // new page after the current one
  }
  if (e.ctrlKey && nb && !$('#cuaderno').classList.contains('hidden')) {   // zoom of the sheet
    if (k === '+' || k === '=') { e.preventDefault(); setZoom(zoomF() * 1.2); return; }
    if (k === '-') { e.preventDefault(); setZoom(zoomF() / 1.2); return; }
    if (k === '0') { e.preventDefault(); setZoom(1); return; }
  }
  if (e.key === 'Escape') {
    if (!$('#ctx').classList.contains('hidden') || $$('.pop:not(.hidden)').length) { closePops(); return; }
    if (!$('#dlg-nueva').classList.contains('hidden')) { closeDialog(); return; }
    if (nb && !e.target.closest('input, textarea')) { backToShelf(); return; }
  }
  if (e.target.closest('input, textarea, select') || !nb || $('#cuaderno').classList.contains('hidden')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (['arrowright', 'pagedown', ' '].includes(k)) { e.preventDefault(); $('#next').click(); }
  else if (['arrowleft', 'pageup'].includes(k)) { e.preventDefault(); prev(); }
  else if (k === 'home') go(0, false);
  else if (k === 'end') go(nb.pages.length - 1, false);
  else if (k === 'n') { e.preventDefault(); addPage(cur + 1); }
  else if (k === 'enter') { e.preventDefault(); startEdit(cur); }
  else if (k === 'v') $('#btn-vista').click();
});
$('#scrim').onclick = () => { if (!$('#dlg-nueva').classList.contains('hidden')) closeDialog(); };

/* ---------- Start ---------- */
async function createExample() {
  // First time: a shelf with a sample notebook (and its drawings) to see how it works
  const dir = await guard(() => api.libNewFolder({ parent: lib.root, name: 'General' }));
  if (!dir) return;
  const E = window.EJEMPLO;
  const file = await guard(() => api.libNewNotebook({ dir, name: say('First notebook'), text: '---\n---\n' }));
  if (!file) return;
  const names = {};
  for (const [k, svg] of Object.entries(E.imagenes)) {
    names[k] = await api.imgSave({ md: file, name: k + '.svg', data: btoa(unescape(encodeURIComponent(svg))) });
  }
  const pages = E.paginas.map((p) => p.replace(/\{\{(\w+)\}\}/g, (_m, k) => names[k] || k));
  await api.libWrite({ file, text: M.serialize({ ...M.DEFAULTS, ...E.meta, creada: new Date().toISOString().slice(0, 10) }, pages) });
}
(async () => {
  state = (await api.loadState()) || {};
  if (state.editorFs) document.documentElement.style.setProperty('--ed-fs', state.editorFs + 'px');
  if (state.panelW) setPanelW(state.panelW, false);
  toggleEstilo(!state.estiloOculto, false);
  applyTheme(state.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  $('#btn-vivo').textContent = vivo() ? say('👁 Live') : say('✎ On the sheet');
  sysFonts = await api.systemFonts().catch(() => []);
  // fonts just downloaded that Chromium does not know yet: loaded from their file
  await ensureFont(M.DEFAULTS.letra);
  pinBadge();
  SERIE.refresh(pinState()); if (Date.now() - pinState().lastSync > SEMANA) syncPinterest({ quiet: true });   // weekly check of your board
  $('#fuentes').innerHTML = sysFonts.map((f) => `<option value="${esc(f)}">`).join('');
  await loadLib();
  if (lib && !state.ejemplo && !lib.tree.libretas.length && !lib.tree.folders.length) {
    await createExample();
    state.ejemplo = true; persist();
    await loadLib();
  }
  updateCrumb();
})();

/* ---------- Font size of the editor: Ctrl + wheel over the text ---------- */
function setEditorFs(px) {
  state.editorFs = Math.max(10, Math.min(28, Math.round(px)));
  document.documentElement.style.setProperty('--ed-fs', state.editorFs + 'px');
  persist();
}
$('#panel-ta').addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  e.stopPropagation();
  setEditorFs((state.editorFs || 14) + (e.deltaY < 0 ? 1 : -1));
}, { passive: false });

/* ---------- Width of the editor: drag its left edge ---------- */
function setPanelW(px, guardar = true) {
  const w = Math.round(Math.max(260, Math.min(window.innerWidth * 0.7, px)));
  document.documentElement.style.setProperty('--panel-w', w + 'px');
  if (guardar) { state.panelW = w; persist(); }
}
$('#panel-tirador').addEventListener('mousedown', (e) => {
  e.preventDefault();
  const x0 = e.clientX, w0 = $('#panel').offsetWidth, t = e.currentTarget;
  t.classList.add('activo'); document.body.classList.add('redimensionando');
  const mover = (ev) => setPanelW(w0 + (x0 - ev.clientX), false);
  const soltar = (ev) => {
    window.removeEventListener('mousemove', mover); window.removeEventListener('mouseup', soltar);
    t.classList.remove('activo'); document.body.classList.remove('redimensionando');
    setPanelW(w0 + (x0 - ev.clientX));
  };
  window.addEventListener('mousemove', mover); window.addEventListener('mouseup', soltar);
});
$('#panel-tirador').addEventListener('dblclick', () => setPanelW(400));

/* ---------- Autocompletion of pairs and formulas (as in Obsidian) ---------- */
// Is the cursor inside a formula? ($…$ in the line, or between lines $$ … $$)
/* ---------- Automatic capital at the start of a sentence (as in Word) ----------
   At the start of a line (after «# », «- », «1. », «> », «:::ejercicio »…) or after . ! ? … and a space, the first
   letter is a capital. Not in code, formulas, directives (%% { |) or after abbreviations (etc., p. ej., pág.).
   Ctrl+Z right after puts it back in lower case. Turned off in ⚙ Notebook (for all of them). */
const ABREVIATURAS = new Set(['etc', 'eg', 'ie', 'mr', 'mrs', 'ms', 'ej', 'p', 'pág', 'págs', 'pag', 'fig', 'figs', 'núm', 'num', 'nº', 'aprox', 'vs', 'sr', 'sra', 'srta', 'dr', 'dra', 'prof', 'cap', 'vol', 'art', 'ed', 'cf', 'ss', 'pp', 'min', 'máx', 'max', 'mín', 'apdo', 'avda', 'eq', 'ec', 'obs', 'tel', 'ud', 'uds', 'izq', 'dcha', 'approx', 'resp', 'sig', 'sigs', 'tb', 'tmb', 'vid', 'op', 'cit', 'id', 'ib', 'ibid', 'al']);
const mayusActiva = () => state.mayusculas !== false;
let ultimaMayus = null;   // { ta, pos, letra } of the last automatic capital
// writes as if it were typed (so the Ctrl+Z history of the text box is not lost)
function teclear(ta, a, b, txt, set) {
  ta.setSelectionRange(a, b);
  if (!document.execCommand('insertText', false, txt)) set(ta.value.slice(0, a) + txt + ta.value.slice(b), a + txt.length);
}
function autoMayus(e, ta, v, s, en, set) {
  if (!mayusActiva() || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || !/^\p{Ll}$/u.test(e.key)) return false;
  if (e.key.toUpperCase() === e.key) return false;   // letters without a capital (ß…)
  if (!debeMayus(v, s)) return false;
  e.preventDefault();
  teclear(ta, s, en, e.key.toUpperCase(), set);
  ultimaMayus = { ta, pos: s, letra: e.key };
  return true;
}
function deshacerMayus(e, ta, v, s, en, set) {
  const u = ultimaMayus;
  if (!u) return false;
  if (!(e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z')) {
    if (e.key.length === 1 || /Backspace|Delete|Enter|Arrow|Home|End|Page/.test(e.key)) ultimaMayus = null;
    return false;
  }
  ultimaMayus = null;
  if (u.ta !== ta || s !== en || s !== u.pos + 1 || v[u.pos] !== u.letra.toUpperCase()) return false;
  e.preventDefault();
  teclear(ta, u.pos, s, u.letra, set);
  return true;
}
function debeMayus(v, s) {
  if (enMate(v, s)) return false;
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  // inside a ``` block of code
  let codigo = false;
  for (const l of v.slice(0, ls).split('\n')) if (/^\s*(```|~~~)/.test(l)) codigo = !codigo;
  if (codigo) return false;
  const linea = v.slice(ls, s);
  if (/^\s*(%%|\{|\||```|~~~|!\[|<)/.test(linea)) return false;   // directives, tables, photos, html
  if ((linea.match(/`/g) || []).length % 2) return false;            // `inline code`
  if (/(https?:\/\/|www\.)\S*$/.test(linea)) return false;
  if (/^\s*:::\s*fun(c|ci[oó]n|ction)?\+?\s/i.test(linea)) return false;   // the name of a function is code
  const antes = linea.replace(/[¿¡"'«“‘(\[*_=]+$/, '');                  // ¿, ¡, quotes, **, ==… when they open
  // starts the line (with its title, list, checkbox, quote or block mark before)
  if (/^\s*(>\s*)*(#{1,6}\s+|[-*+•]\s+(\[[ xX]\]\s+)?|\[[ xX]\]\s+|\d+[.)]\s+|[a-z][.)]\s+|:::[a-zñ]+\+?\s+)?$/.test(antes)) {
    return true;
  }
  // after . ! ? … (and maybe closing quotes or brackets) and a space
  const m = antes.match(/(\S*?)([.!?…]+)["'»”’)\]*_=]*\s+$/);
  if (!m) return false;
  if (m[2] === '.') {
    const pal = m[1].replace(/^[¿¡"'«“(\[*_]+/, '').toLowerCase();
    if (ABREVIATURAS.has(pal) || ABREVIATURAS.has(pal.replace(/\./g, ''))) return false;
    if (/^\p{L}$/u.test(pal) || /^(\p{L}\.)+\p{L}?$/u.test(pal)) return false;   // initials: J. R. R., p.ej.
  }
  return true;
}
function enMate(v, s) {
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  let bloque = false;
  for (const l of v.slice(0, ls).split('\n')) if (/^\s*\$\$\s*$/.test(l)) bloque = !bloque;
  if (bloque) return true;
  const antes = v.slice(ls, s).replace(/\\\$/g, '');
  if (/^\s*\$\$/.test(antes)) return (antes.match(/\$\$/g) || []).length % 2 === 1;   // $$ … $$ in one line
  return (antes.replace(/\$\$/g, '').match(/\$/g) || []).length % 2 === 1;
}
const PARES = { '(': ')', '[': ']', '{': '}' };
const CIERRES = new Set([')', ']', '}']);
// commands completed with their braces as soon as they are written (or with Tab)
const COMANDOS_MATE = {
  frac: '{}{}', dfrac: '{}{}', tfrac: '{}{}', binom: '{}{}', sqrt: '{}', vec: '{}', hat: '{}', bar: '{}', tilde: '{}', dot: '{}', ddot: '{}',
  overline: '{}', underline: '{}', overbrace: '{}', underbrace: '{}', mathbf: '{}', mathrm: '{}', mathcal: '{}', mathbb: '{}',
  boldsymbol: '{}', text: '{}', textbf: '{}', textit: '{}', operatorname: '{}', underset: '{}{}', overset: '{}{}', cancel: '{}', boxed: '{}',
};
const SOLO_CON_TAB = new Set(['text', 'bar', 'dot']);   // they are the beginning of another command
function autoPares(e, ta, v, s, en, set) {
  if (e.ctrlKey || e.altKey || e.metaKey) return false;
  const sel = v.slice(s, en), sig = v[s] || '', ant = v[s - 1] || '';
  const mate = enMate(v, s);
  const hecho = (val, a, b = a) => { e.preventDefault(); set(val, a, b); return true; };
  // sin, cos, alpha… inside a formula → \sin, \cos, \alpha
  if (mate && !sel && (e.key.length === 1 || e.key === 'Tab') && !enTexto(v, s)) {
    const letra = /^[a-zA-Z]$/.test(e.key);
    const pal = (v.slice(0, s) + (letra ? e.key : '')).match(/(^|[^a-zA-Z\\])([a-zA-Z]+)$/);
    if (pal && MATE_PALABRAS.has(pal[2])) {
      const ini = s + (letra ? 1 : 0) - pal[2].length;
      const llaves = COMANDOS_MATE[pal[2]] || '';   // \text, \frac… have their braces
      if (letra && !/[a-zA-Z]/.test(sig) && MATE_YA.has(pal[2])) {   // completes when the last letter is written
        return hecho(v.slice(0, ini) + '\\' + v.slice(ini, s) + e.key + llaves + v.slice(s), s + 2 + (llaves ? 1 : 0));
      }
      if (!letra) {   // when the word ends (space, bracket, ^, Tab…)
        if (llaves && /^( |Tab|\{)$/.test(e.key) && sig !== '{') {   // text + space / { / Tab → \text{|}
          return hecho(v.slice(0, ini) + '\\' + v.slice(ini, s) + llaves + v.slice(s), s + 2);
        }
        set(v.slice(0, ini) + '\\' + v.slice(ini), s + 1);
        if (!autoPares(e, ta, ta.value, s + 1, s + 1, set) && e.key === 'Tab') e.preventDefault();
        return true;
      }
    }
  }
  // Backspace in an empty pair: deletes both
  if (e.key === 'Backspace' && !sel && s > 0) {
    const par = PARES[ant] || (ant === '$' ? '$' : null);
    if (par && sig === par && !(ant === '$' && v[s - 2] === '$')) return hecho(v.slice(0, s - 1) + v.slice(s + 1), s - 1);
    return false;
  }
  // Tab inside a formula: complete \command, or jump to the next gap {} / out of the brace
  if (e.key === 'Tab' && !e.shiftKey && !sel && mate) {
    const m = v.slice(0, s).match(/\\([a-zA-Z]+)$/);
    if (m && COMANDOS_MATE[m[1]] && sig !== '{') return hecho(v.slice(0, s) + COMANDOS_MATE[m[1]] + v.slice(s), s + 1);
    const resto = v.slice(s, (v.indexOf('\n', s) + 1 || v.length + 1) - 1);
    const j = resto.split(/(?<!\\)\$/)[0].search(/[}\])]/);   // only up to the end of the formula
    if (j >= 0) {
      const tras = s + j + 1;
      if (v[tras] === '{') return hecho(v, tras + 1);   // \frac{a|}{} → \frac{a}{|}
      return hecho(v, tras);
    }
    if (resto.startsWith('$')) return hecho(v, s + (resto.startsWith('$$') ? 2 : 1));   // leave the formula
    return false;
  }
  if (e.key.length !== 1) return false;
  const c = e.key;
  // jump over the closing one that is already written
  if (!sel && (CIERRES.has(c) || c === '$') && sig === c) {
    if (c !== '$' || mate) return hecho(v, s + 1);
  }
  // open: (  [  {  → pair; with a selection, wraps it
  if (PARES[c]) {
    if (mate && c === '{' && ant === '\\') return hecho(v.slice(0, s) + '{' + sel + '\\}' + v.slice(en), s + 1, en + 1);   // \{ … \}
    if (mate && /\\left$/.test(v.slice(0, s))) {   // \left( → \left( | \right)
      const cierre = c === '{' ? '\\}' : PARES[c];
      return hecho(v.slice(0, s) + c + ' ' + sel + ' \\right' + cierre + v.slice(en), s + 2, s + 2 + sel.length);
    }
    if (sel) return hecho(v.slice(0, s) + c + sel + PARES[c] + v.slice(en), s + 1, en + 1);
    if (c !== '{' && !mate && /[\wáéíóúñ]/i.test(sig)) return false;   // outside formulas, not before a word
    if (c === '[' && !mate && /^\s*([-*+]|\d+\.)\s*$/.test(v.slice(v.lastIndexOf('\n', s - 1) + 1, s))) return false;   // «- [ ]» of the checkboxes
    return hecho(v.slice(0, s) + c + PARES[c] + v.slice(s), s + 1);
  }
  // $ → $|$ (or wraps the selection)
  if (c === '$') {
    if (sel) return hecho(v.slice(0, s) + '$' + sel + '$' + v.slice(en), s + 1, en + 1);
    if (ant === '\\' || /\d/.test(ant) || /[\w]/.test(sig) || mate) return false;
    return hecho(v.slice(0, s) + '$$' + v.slice(s), s + 1);
  }
  if (!mate) return false;
  // a/ → \frac{a}{|}   ·   (a+b)/ → \frac{a+b}{|}   ·   x^{2}/ → \frac{x^{2}}{|}
  if (c === '/' && !sel) {
    const ini = numeradorDesde(v, s);
    let num = v.slice(ini, s);
    if (num.length > 1 && num[0] === '(' && num.at(-1) === ')') num = num.slice(1, -1);   // the brackets disappear
    const val = v.slice(0, ini) + '\\frac{' + num + '}{}' + v.slice(s);
    const pos = ini + 6 + num.length + (num ? 2 : 0);   // in the denominator (or in the numerator if there was nothing)
    return hecho(val, num ? pos : ini + 6);
  }
  // ^ and _ → ^{|} and _{|}
  if ((c === '^' || c === '_') && sig !== '{' && ant !== '\\') {
    if (sel) return hecho(v.slice(0, s) + c + '{' + sel + '}' + v.slice(en), s + 2, en + 2);
    return hecho(v.slice(0, s) + c + '{}' + v.slice(s), s + 2);
  }
  // \frac, \sqrt… are completed when their last letter is written (if they are not the beginning of another command)
  if (/[a-zA-Z]/.test(c) && !sel && !/[a-zA-Z{]/.test(sig)) {
    const m = (v.slice(0, s) + c).match(/\\([a-zA-Z]+)$/);
    if (m && COMANDOS_MATE[m[1]] && !SOLO_CON_TAB.has(m[1])) return hecho(v.slice(0, s) + c + COMANDOS_MATE[m[1]] + v.slice(s), s + 2);
  }
  return false;
}

// Where what goes above the fraction starts, when typing «/» right after it
function numeradorDesde(v, s) {
  const pareja = (i, abre, cierra) => {   // v[i] is the closing one: look for its opening
    let d = 0;
    for (let k = i; k >= 0; k--) { if (v[k] === cierra) d++; else if (v[k] === abre && --d === 0) return k; }
    return -1;
  };
  let i = s;
  if (v[i - 1] === ')') { const k = pareja(i - 1, '(', ')'); return k >= 0 ? k : s; }
  while (i > 0) {
    const ch = v[i - 1];
    if (ch === '}') { const k = pareja(i - 1, '{', '}'); if (k < 0) break; i = k; continue; }
    if (ch === ']') { const k = pareja(i - 1, '[', ']'); if (k < 0) break; i = k; continue; }
    if (/[A-Za-z0-9.'^_]/.test(ch)) { i--; continue; }
    if (ch === '\\' && /[A-Za-z]/.test(v[i] || '')) { i--; continue; }   // \alpha, \sqrt{…}
    break;
  }
  return i;
}

// Formula words that take a backslash. Those that are the beginning of another (sin → sinh, inf → infty…) or very short
// are completed when the word ends; the rest, when their last letter is written.
const MATE_PALABRAS = new Set(('alpha beta gamma Gamma delta Delta epsilon varepsilon zeta eta theta Theta vartheta iota kappa lambda Lambda ' +
  'mu nu xi Xi pi Pi rho varrho sigma Sigma tau upsilon phi Phi varphi chi psi Psi omega Omega ' +
  'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth ln log exp lim max min det sup inf infty partial nabla ' +
  'cdot cdots ldots times div sum prod int iint oint approx neq leq geq equiv sim propto forall exists emptyset ' +
  'rightarrow leftarrow Rightarrow Leftarrow iff implies mapsto quad qquad ' +
  'frac dfrac sqrt vec hat tilde text textbf textit mathbf mathrm mathbb mathcal overline underline binom boxed cancel operatorname').split(' '));
const MATE_YA = new Set([...MATE_PALABRAS].filter((w) => w.length >= 3 && ![...MATE_PALABRAS].some((o) => o !== w && o.startsWith(w))));
// Inside \text{…}, \mathrm{…} or \operatorname{…}? (words are not touched there)
function enTexto(v, s) {
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  let d = 0;
  for (let k = s - 1; k >= ls; k--) {
    if (v[k] === '}') d++;
    else if (v[k] === '{') { if (d) d--; else if (/\\(text|textbf|textit|mathrm|operatorname|mbox)$/.test(v.slice(ls, k))) return true; }
  }
  return false;
}

/* ---------- Fold the style bar (palettes, colours, font…) ---------- */
function toggleEstilo(mostrar = !!state.estiloOculto, guardar = true) {
  $('#nb-estilo').classList.toggle('plegada', !mostrar);
  $('#btn-estilo').textContent = mostrar ? '🎨 ▴' : '🎨 ▾';
  $('#btn-estilo').classList.toggle('off', !mostrar);
  if (!mostrar) closePops();
  if (guardar) { state.estiloOculto = !mostrar; persist(); }
}
$('#btn-estilo').onclick = () => toggleEstilo();

/* ---------- Symbols tab ---------- */
const SIMBOLOS = {
  [say('Shapes')]: '★ ☆ ✦ ✧ ✱ ✶ ■ □ ▪ ▫ ◼ ◻ ▲ △ ▼ ▽ ▶ ▷ ◀ ◁ ► ◄ ◆ ◇ ❖ ● ○ ◉ ◎ ◐ ◑ ⬤ ◯ ♦ ♢ ♠ ♣ ♥ ♡ ⬟ ⬢ ⬡ ⯃',
  [say('Arrows')]: '→ ← ↑ ↓ ↔ ↕ ⇒ ⇐ ⇔ ⇑ ⇓ ↗ ↘ ↙ ↖ ⟶ ⟵ ⟹ ↦ ↪ ↩ ↺ ↻ ➜ ➝ ➞ ↰ ↱ ⇄ ⇆',
  [say('Marks')]: '✓ ✔ ✗ ✘ ☐ ☑ ☒ • · ‣ ◦ … † ‡ § ¶ № ° ′ ″ ‰ © ® ™ ※ ⁂ ✎ ✐ ⌘ ⚑ ⚐ ♪ ♫ ☼ ☾ ⚠ ⓘ',
  [say('Numbers')]: '① ② ③ ④ ⑤ ⑥ ⑦ ⑧ ⑨ ⑩ ❶ ❷ ❸ ❹ ❺ ❻ ❼ ❽ ❾ ❿ ½ ⅓ ¼ ¾ ² ³ ¹ ⁿ ₀ ₁ ₂',
  [say('Maths')]: '± ∓ × ÷ · ≈ ≠ ≡ ≤ ≥ ≪ ≫ ∝ ∞ √ ∑ ∏ ∫ ∮ ∂ ∇ ∆ ∈ ∉ ⊂ ⊆ ∪ ∩ ∅ ∀ ∃ ¬ ∧ ∨ ⊕ ⊗ ⊥ ∥ ∠ ℝ ℕ ℤ ℚ ℂ',
  [say('Greek')]: 'α β γ δ ε ζ η θ λ μ ν ξ π ρ σ τ φ χ ψ ω Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω',
};
// «text» variation (U+FE0E) for those that some fonts paint as colour emoji
const VS_TEXTO = new Set('▶ ◀ ▪ ▫ ◼ ◻ ♠ ♣ ♥ ♦ ✔ ☑ ↔ ↕ ↗ ↘ ↙ ↖ ↪ ↩ ⤴ ⤵ ⚠ ✳ ☼ ❖ ✱ ©  ® ™ ⬛ ⬜'.split(' '));
const simTexto = (c) => (VS_TEXTO.has(c) ? c + '\uFE0E' : c);
function pintarSimbolos() {
  const rec = (state.simRecientes || []).slice(0, 10);
  const grupos = (rec.length ? [[say('Recent'), rec]] : []).concat(Object.entries(SIMBOLOS).map(([g, t]) => [g, t.split(' ').filter(Boolean)]));
  $('#pop-simbolos').innerHTML = grupos.map(([g, cs]) => `<div class="sim-grupo"><small>${g}</small><div class="sim-rejilla">` +
    cs.map((c) => `<button class="sim" data-c="${esc(c)}" title="${esc(c)}">${esc(simTexto(c))}</button>`).join('') + '</div></div>').join('') +
    ('<div class="sim-pie">' + say('Click: written where you are (otherwise copied) · right click: copy') + '</div>');
}
function usarSimbolo(c, copiar) {
  state.simRecientes = [c, ...(state.simRecientes || []).filter((x) => x !== c)].slice(0, 10); persist();
  const t = simTexto(c);
  const ta = editing && edTA();
  if (!copiar && ta) {
    const a = ta.selectionStart, b = ta.selectionEnd;
    ta.setRangeText(t, a, b, 'end');
    ta.focus();
    ta.dispatchEvent(new Event('input'));
    setStatus(`${say('“')}${c}${say('” written.')}`);
  } else {
    navigator.clipboard.writeText(t).then(() => setStatus(`${say('“')}${c}${say('” copied: paste it with Ctrl+V.')}`), () => setStatus(say('Could not copy.'), true));
  }
}
$('#btn-simbolos').onclick = (e) => { pintarSimbolos(); openPop($('#pop-simbolos'), e.currentTarget); };
$('#btn-simbolos').addEventListener('mousedown', (e) => e.preventDefault());   // the editor must not lose the cursor
$('#pop-simbolos').addEventListener('mousedown', (e) => { if (e.target.closest('.sim')) e.preventDefault(); });
$('#pop-simbolos').addEventListener('click', (e) => { const b = e.target.closest('.sim'); if (b) usarSimbolo(b.dataset.c, e.ctrlKey); });
$('#pop-simbolos').addEventListener('contextmenu', (e) => { const b = e.target.closest('.sim'); if (b) { e.preventDefault(); usarSimbolo(b.dataset.c, true); } });

/* ---------- Size of a photo: clicking it opens a control (writes |NN% in its line) ---------- */
let fotoSel = null;   // { i: page, l: line }
function lineaFoto(i, l) {
  const ta = editing && editing.i === i ? edTA() : null;
  const txt = ta ? ta.value : nb.pages[i];
  return { ta, lines: txt.split('\n') };
}
function ponerTamFoto(tam) {
  if (!fotoSel) return;
  const { i, l } = fotoSel, { ta, lines } = lineaFoto(i, l);
  const m = (lines[l] || '').match(/^(\s*)!\[([^\]]*)\]\(([^)\s]+)\)\s*$/);
  if (!m) return;
  const alt = m[2].replace(/\s*\|\s*\d{1,3}\s*%?\s*$/, '');
  lines[l] = `${m[1]}![${alt}${tam ? `|${tam}%` : ''}](${m[3]})`;
  const v = lines.join('\n');
  if (ta) { const s0 = ta.selectionStart; ta.value = v; ta.setSelectionRange(Math.min(s0, v.length), Math.min(s0, v.length)); ta.dispatchEvent(new Event('input')); }
  else { nb.pages[i] = v; scheduleSave(); renderSpread(); }
  $('#foto-v').textContent = tam ? tam + ' %' : say('automatic');
}
$('#libro').addEventListener('click', (e) => {
  const f = e.target.closest('.foto');
  const sl = e.target.closest('.slot');
  if (!f || !sl || f.dataset.l == null) return;
  fotoSel = { i: +sl.dataset.i, l: +f.dataset.l };
  const { lines } = lineaFoto(fotoSel.i, fotoSel.l);
  const m = (lines[fotoSel.l] || '').match(/\|\s*(\d{1,3})\s*%?\s*\]/);
  $('#foto-tam').value = m ? +m[1] : 100;
  $('#foto-v').textContent = m ? m[1] + ' %' : say('automatic');
  setTimeout(() => { const nf = $(`.slot[data-i="${fotoSel.i}"] .foto[data-l="${fotoSel.l}"]`) || f; closePops(); openPop($('#pop-foto'), nf); }, 60);
});
$('#foto-tam').oninput = (e) => ponerTamFoto(+e.target.value);
$('#foto-auto').onclick = () => { ponerTamFoto(null); $('#foto-tam').value = 100; };

/* ---------- Fit again when the fonts finish loading ----------
   If a font (bold, symbols, KaTeX…) arrives after the layout, measures change: lines are fitted again
   (so screen and PDF match) and the pages that do not fit are checked. */
let fuentesT = 0;
function reajustarTrasFuentes() {
  document.fonts.ready.then(() => {
    clearTimeout(fuentesT);
    fuentesT = setTimeout(() => {
      const libro = $('#libro');
      if (!nb || !libro.firstChild) return;
      M.snap(libro);
      for (const sl of $$('.slot', libro)) {
        const i = +sl.dataset.i;
        if (i < 0 || i >= nb.pages.length) continue;
        const ya = $('.sobra', sl), sobra = overflows($('.area', sl));
        if (sobra && !ya) sl.insertAdjacentHTML('beforeend', ('<button class="sobra" title="' + say('Move what does not fit to a new page') + '">' + say('↪ Does not fit · move the rest') + '</button>'));
        else if (!sobra && ya) ya.remove();
      }
      updateBar();
    }, 50);
  });
}
document.fonts.addEventListener('loadingdone', () => reajustarTrasFuentes());

/* ---------- Bookmarks ----------
   Long sticky notes that stick out of the page (outer edge, top or bottom). Each one is saved as a line at the end
   of its page (see Motor.marcas). Those of the page in view go on top and can be dragged; those of the others
   show behind the sheet, as in a real notebook, and a click goes to their page. */
const MK_O = 30;   // part stuck on the sheet (same as --mO)
const SIMBOLOS_MARCA = ['★', '♥', '!', '?', '✓', '✗', '⚑', '✎', '⚠', '☀', '✿', '♪', '∑', 'π', '●', '▲', '■', '◆'];
// #hex → [L, C, h] in OKLCH (the opposite of oklch())
function hexOklch(hex) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = [1, 3, 5].map((k) => lin(parseInt(hex.slice(k, k + 2), 16)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
}
// Bookmark colours to match the palette of the notebook: the hues of its highlighter, titles, cover and ink,
// with the lightness and vividness of a sticky note, plus their neighbours (8 in all, the last one neutral)
function coloresMarcaLibreta(c = nb?.cfg) {
  if (!c) return [];
  const oscuro = c.paper.oscuro, L = oscuro ? 0.74 : 0.82;
  const fuentes = [c.acento, c.titulos, c.tapa, c.tinta, c.paper.fondo].filter(M.isHex).map(hexOklch).filter(([, C]) => C >= 0.035);
  const Cs = fuentes.map(([, C]) => C).sort((a, b) => a - b);
  const Cb = Cs.length ? Math.max(0.07, Math.min(0.13, Cs[Cs.length >> 1] * 1.1)) : 0.06;
  const hues = [];
  const dist = (x, h) => Math.min(Math.abs(x - h), 360 - Math.abs(x - h));
  const viveza = {};   // each hue of the palette keeps its own vividness (the yellow highlighter is still yellow)
  fuentes.forEach(([, C, h]) => { if (hues.every((x) => dist(x, h) > 24)) { hues.push(h); viveza[h] = Math.max(0.07, Math.min(0.15, C)); } });
  if (!hues.length) {   // almost grey palette: the hue of its most vivid colour
    const viva = [c.acento, c.titulos, c.tapa].filter(M.isHex).map(hexOklch).sort((x, y) => y[1] - x[1])[0];
    hues.push(viva && viva[1] > 0.008 ? viva[2] : oscuro ? 250 : 85);
  }
  // first the hues of the palette; then their neighbours (±35°, ±70°) and, if some are missing, deeper or lighter versions
  const out = hues.map((h) => [L, Math.max(Cb, viveza[h] || 0), h]);
  for (const off of [35, -35, 70, -70]) hues.forEach((h) => {
    const t = (h + off + 360) % 360;
    if (out.every(([, , x]) => dist(x, t) > 22)) out.push([L - 0.02, Cb * 0.9, t]);
  });
  hues.forEach((h) => out.push([L - 0.13, Cb * 1.15, h], [L + 0.07, Cb * 0.55, h]));
  const cols = out.slice(0, 7).map(([l, C, h]) => oklch(l, C, h));
  cols.push(M.mix(c.paper.fondo, c.tinta, oscuro ? 0.55 : 0.35));   // neutral: the ink on the paper
  return [...new Set(cols.map((x) => x.toLowerCase()))];
}
// class and style of a bookmark m on a sheet of side `lado` (der: spine on the left)
function marcaPos(m, lado, frente, impresa = false) {
  const S = nb.cfg.size, W = S.w * M.G, H = S.h * M.G;
  const p = Math.max(0.05, Math.min(0.95, m.pos));
  let st = `--mc:${M.colorMarca(m.color)};`;
  if (m.lado === 'canto') st += `top:${(p * H).toFixed(1)}px;` + (lado === 'der' ? `left:${W - MK_O}px;` : `right:${W - MK_O}px;`);
  else st += `left:${((lado === 'der' ? p : 1 - p) * W).toFixed(1)}px;`;
  const vert = m.lado === 'canto' && [...(m.texto || '')].length > 3;   // long text on the outer edge: vertical
  const cls = `marca m-${m.lado} ${lado} ${impresa ? 'impresa' : frente ? 'frente' : 'detras'}${vert ? ' vert' : ''}`;
  return { cls, st };
}
function marcaHTML(m, i, k, lado, frente, impresa = false) {
  const { cls, st } = marcaPos(m, lado, frente, impresa);
  const tit = impresa ? '' : frente ? say('Drag to move it · click to change it') : `${say('Go to page')} ${i + 1}${m.texto ? ' · ' + m.texto : ''}`;
  return `<div class="${cls}" data-i="${i}" data-k="${k}" style="${st}"${tit ? ` title="${esc(tit)}"` : ''}><span>${esc(m.texto || '')}</span></div>`;
}
const textoPagina = (i) => (editing?.i === i && edTA() ? edTA().value : nb.pages[i]);
function renderMarcas() {
  const libro = $('#libro');
  if (!nb || !libro) return;
  $$('.marca', libro).forEach((e) => e.remove());
  const slots = $$('.pliego > .slot', libro);
  if (!slots.length) return;
  const vis = slots.map((s) => +s.dataset.i);
  const capas = [];
  nb.pages.forEach((_p, i) => {
    const ms = M.marcas(textoPagina(i));
    if (!ms.length) return;
    let sl = slots.find((s) => +s.dataset.i === i);
    const frente = !!sl;
    // behind: the earlier ones show on the left and the later ones on the right (with a single page, on the same side)
    if (!sl) sl = doble() && i < vis[0] ? slots[0] : slots[slots.length - 1];
    const dist = frente ? 0 : Math.min(...vis.map((v) => Math.abs(v - i)));
    capas.push({ sl, dist, html: ms.map((m, k) => marcaHTML(m, i, k, sl.classList.contains('izq') ? 'izq' : 'der', frente)).join('') });
  });
  // the furthest ones first (they stay underneath)
  capas.sort((a, b) => b.dist - a.dist).forEach((c) => c.sl.insertAdjacentHTML('beforeend', c.html));
}
function guardarMarcas(i, lista) {
  if (editing?.i === i && !vivo()) commitEdit(false);
  nb.pages[i] = M.setMarcas(textoPagina(i), lista);
  if (editing?.i === i && vivo()) {
    const ta = $('#panel-ta'), a = ta.selectionStart, b = ta.selectionEnd;
    ta.value = nb.pages[i]; ta.setSelectionRange(a, b);
  }
  scheduleSave();
}
// Drag: sticks to the closest edge (outer, top or bottom; never the spine)
let mkDrag = null;
$('#libro').addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.marca');
  if (!el || e.button !== 0 || flipping) return;
  e.preventDefault(); e.stopPropagation();
  const i = +el.dataset.i, k = +el.dataset.k;
  mkDrag = { el, i, k, x: e.clientX, y: e.clientY, movido: false, frente: el.classList.contains('frente'), lista: M.marcas(textoPagina(i)) };
  try { el.setPointerCapture(e.pointerId); } catch {}
}, true);
$('#libro').addEventListener('pointermove', (e) => {
  const d = mkDrag;
  if (!d || !d.frente) return;
  if (!d.movido && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
  if (!d.movido) { d.movido = true; closePops(); }
  const sl = d.el.parentElement, r = sl.getBoundingClientRect(), lado = sl.classList.contains('izq') ? 'izq' : 'der';
  const S = nb.cfg.size, W = S.w * M.G, H = S.h * M.G;
  const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
  const dCanto = (lado === 'der' ? 1 - fx : fx) * W, dArr = fy * H, dAb = (1 - fy) * H;
  const m = d.lista[d.k];
  if (dCanto <= dArr && dCanto <= dAb) { m.lado = 'canto'; m.pos = fy; }
  else { m.lado = dArr <= dAb ? 'arriba' : 'abajo'; m.pos = lado === 'der' ? fx : 1 - fx; }
  m.pos = Math.max(0.05, Math.min(0.95, m.pos));
  const { cls, st } = marcaPos(m, lado, true);
  d.el.className = cls + ' arrastrando';
  d.el.style.cssText = st;
});
$('#libro').addEventListener('pointerup', (e) => {
  const d = mkDrag;
  if (!d) return;
  mkDrag = null;
  e.preventDefault(); e.stopPropagation();
  if (d.movido) {
    d.el.classList.remove('arrastrando');
    const editandoHoja = editing?.i === d.i && !vivo();
    guardarMarcas(d.i, d.lista);
    if (editandoHoja) renderSpread(); else renderMarcas();
    return;
  }
  if (d.frente) { cur = d.i; $$('.slot', $('#libro')).forEach((sl) => sl.classList.toggle('actual', +sl.dataset.i === cur)); abrirMarca(d.i, d.k); }
  else go(d.i);   // the one of another page: go there
}, true);
$('#libro').addEventListener('pointercancel', () => { if (mkDrag) { mkDrag = null; renderMarcas(); } });

// Editor: colour, edge, text or symbol, remove
function abrirMarca(i, k, ancla = null) {
  const pop = $('#pop-marca');
  const lista = M.marcas(textoPagina(i)), m = lista[k];
  if (!m) return;
  const nombres = Object.entries(M.COLORES_MARCA);
  const libreta = coloresMarcaLibreta();
  pop.innerHTML = `<div class="titulo"><b>${say('Bookmark · page')} ${i + 1}</b></div>` +
    `<div class="mk-fila"><span title="${say('Colours that match the palette of this notebook')}">${say('Notebook')}</span><div class="swatches mk-color" data-fila="libreta"></div></div>` +
    `<div class="mk-fila"><span>${say('Classic')}</span><div class="swatches mk-color" data-fila="clasicos"></div></div>` +
    `<div class="mk-fila"><span>${say('Edge')}</span><div class="chips" id="mk-lado"></div></div>` +
    `<input type="text" id="mk-texto" maxlength="16" placeholder="${say('Blank, a few letters or a symbol')}" value="${esc(m.texto || '')}">` +
    `<div class="mk-simbolos">${SIMBOLOS_MARCA.map((s) => `<button data-s="${esc(s)}" title="${say('Put')} ${esc(s)}">${esc(s)}</button>`).join('')}</div>` +
    `<div class="mk-acciones"><button id="mk-blanco">${say('Blank')}</button><button id="mk-quitar" class="peligro">${say('Remove bookmark')}</button></div>`;
  const aplicar = () => { guardarMarcas(i, lista); renderMarcas(); };
  // two rows of swatches (those of the notebook and the usual ones) and a single «another colour», at the end
  const filas = { libreta, clasicos: nombres.map(([, c]) => c) };
  const marcarOn = () => {
    const hex = M.colorMarca(m.color).toLowerCase();
    let alguno = false;
    $$('.mk-color button', pop).forEach((b) => { const on = b.dataset.v === hex && !alguno; b.classList.toggle('on', on); alguno = alguno || on; });
    $('.mk-color input', pop).classList.toggle('on', !alguno);
  };
  $$('.mk-color', pop).forEach((el) => {
    el.innerHTML = filas[el.dataset.fila].map((c) => `<button data-v="${c}" style="background:${c}" title="${esc((nombres.find(([, v]) => v === c) || [c])[0])}"></button>`).join('') +
      (el.dataset.fila === 'clasicos' ? `<input type="color" title="${say('Another colour')}" value="${esc(M.colorMarca(m.color))}">` : '');
    el.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const n = nombres.find(([, v]) => v === b.dataset.v);
      m.color = n ? n[0] : b.dataset.v; aplicar(); marcarOn();
    };
  });
  $('.mk-color input', pop).oninput = (e) => { m.color = e.target.value.toLowerCase(); aplicar(); marcarOn(); };
  marcarOn();
  chips($('#mk-lado', pop), { canto: say('Side'), arriba: say('Top'), abajo: say('Bottom') }, m.lado, (v) => { m.lado = v; aplicar(); });
  const inp = $('#mk-texto', pop);
  inp.oninput = () => { m.texto = inp.value.replace(/%%/g, '%').trim(); aplicar(); };
  inp.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === 'Escape') { ev.stopPropagation(); closePops(); } };
  $('.mk-simbolos', pop).onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; inp.value = m.texto = b.dataset.s; aplicar(); };
  $('#mk-blanco', pop).onclick = () => { inp.value = m.texto = ''; aplicar(); };
  $('#mk-quitar', pop).onclick = () => { lista.splice(k, 1); aplicar(); closePops(); };
  const el = ancla || $(`.marca.frente[data-i="${i}"][data-k="${k}"]`);
  if (!el) return;
  closePops();
  openPop(pop, el);
  inp.focus(); inp.select();
}
// New bookmark in the current page: on the outer edge, in a free place (counting those of all the pages) and another colour
$('#btn-marca').onclick = () => {
  if (!nb) return;
  const i = editing?.i ?? cur;
  if (i < 0 || i >= nb.pages.length) return;
  const todas = nb.pages.flatMap((p, j) => M.marcas(j === i ? textoPagina(i) : p));
  const ocupadas = todas.filter((m) => m.lado === 'canto').map((m) => m.pos);
  let pos = 0.12;
  for (let t = 0.12; t <= 0.9; t += 0.09) if (ocupadas.every((o) => Math.abs(o - t) > 0.06)) { pos = t; break; }
  // of the colours that match the notebook (without the neutral one), a different one each time
  const libreta = coloresMarcaLibreta().slice(0, -1);
  const usados = new Set(todas.map((m) => M.colorMarca(m.color).toLowerCase()));
  const color = libreta.find((c) => !usados.has(c)) || libreta[todas.length % libreta.length] || 'amarillo';
  const lista = M.marcas(textoPagina(i));
  lista.push({ lado: 'canto', pos, color, texto: '' });
  guardarMarcas(i, lista);
  renderMarcas();
  abrirMarca(i, lista.length - 1);
  setStatus(say('Bookmark set: drag it along the edge of the page; click to change its colour or write on it.'));
};
// In the PDF: only the tip, inside the sheet and stuck to the edge
function marcasImpresas(pr) {
  const hojas = [...pr.children].filter((e) => e.classList.contains('hoja'));
  hojas.forEach((h, i) => {
    const ms = M.marcas(nb.pages[i]);
    if (ms.length) h.insertAdjacentHTML('beforeend', ms.map((m, k) => marcaHTML(m, i, k, i % 2 ? 'izq' : 'der', false, true)).join(''));
  });
}
