// Novelario — interface: shelf of novels, open book with pages that make themselves, writing with dialogue dashes
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const M = window.Motor;

let state = {};
let lib = null;            // { root, tree }
let nb = null;             // open novel: { file, name, dir, meta, body, cfg, caps, paginas }
let cur = 0;               // current page (index in nb.paginas; -1 = inside of the cover)
let editing = null;        // { s, e } while the writing panel is open
let flipping = false;
let sysFonts = [];
const ratios = new Map(), loading = new Set();

const TAPAS = ['#7a2e2e', '#2f4a3a', '#1f2a44', '#5a4330', '#b5473a', '#c96f53', '#e3a64f', '#d98ba4', '#8a6fb0', '#4f7cac', '#5f9ea0', '#2f3e46', '#1f1f24', '#e9e1d3'];
const DIBUJOS = { marco: say('Frame'), liso: say('Plain'), bandas: say('Bands'), ondas: say('Waves'), lunares: say('Polka dots'), rayas: say('Stripes') };
const LOMOS = { bandas: say('Gold bands'), filetes: say('Rules'), liso: say('Plain¦2'), tela: say('Cloth'), cuero: say('Leather') };

/* ---------------------------------------------------------
   Utilities
   --------------------------------------------------------- */
const esc = M.esc;
const tilde = (p) => String(p || '').replace(/^\/home\/[^/]+/, '~');
const dirOf = (f) => f.replace(/\/[^/]*$/, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const miles = (n) => Number(n || 0).toLocaleString(LANG === 'es' ? 'es-ES' : 'en-GB');
function setStatus(msg, err = false) { const m = $('#status-msg'); m.className = err ? 'err' : ''; m.textContent = msg; }
async function guard(fn) { try { return await fn(); } catch (e) { setStatus(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); return null; } }
let persistT;
function persist() { clearTimeout(persistT); persistT = setTimeout(() => api.saveState(state), 300); }
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
const hoy = () => new Date().toISOString().slice(0, 10);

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
  if (!e.target.closest('.pop') && !e.target.closest('.nb-bar button') && !e.target.closest('.estante-head button') && !e.target.closest('#btn-pdf')) closePops();
});

/* ---------------------------------------------------------
   Covers and spines
   --------------------------------------------------------- */
function portadaURL(meta, dir) {
  const p = meta.portada;
  if (!p) return '';
  return api.fileURL(p.startsWith('/') ? p : `${dir}/${p}`);
}
const safeName = (n) => String(n || '').replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
// surname(s) for the spine: «Ana Pérez Gómez» → «Pérez Gómez»
const apellido = (a) => { const p = String(a || '').trim().split(/\s+/); return p.length > 1 ? p.slice(1).join(' ') : p[0] || ''; };
// Font of the cover titles made to measure: big if short, smaller if long, without cutting words
function ajustarTitulos(root = document) {
  $$('.tapa .tapa-titulo', root).forEach((b) => {
    const tapa = b.closest('.tapa');
    if (!tapa || !tapa.offsetHeight) return;
    const maxH = tapa.offsetHeight * 0.42;
    const largo = [...b.textContent].length;
    let em = largo <= 8 ? 2.1 : largo <= 16 ? 1.75 : largo <= 30 ? 1.45 : 1.2;
    b.classList.remove('partir');
    const cabe = () => b.offsetHeight <= maxH && b.scrollWidth <= b.clientWidth + 1;
    for (b.style.fontSize = em + 'em'; !cabe() && em > 0.6; em -= 0.05) b.style.fontSize = em.toFixed(2) + 'em';
    if (b.scrollWidth > b.clientWidth + 1) b.classList.add('partir');
  });
  // spines: the title (vertical, bottom to top) shrinks until it fits; if the spine is wide, in two lines
  $$('.lomo-libro', root).forEach((l) => {
    const t = $('.lomo-tit', l);
    if (!t || !l.offsetHeight) return;
    const cabe = () => t.scrollHeight <= t.clientHeight + 1 && t.scrollWidth <= t.clientWidth + 1;
    let px = Math.min(17, l.offsetWidth * 0.48);
    for (t.style.fontSize = px + 'px'; !cabe() && px > 7; px -= 0.5) t.style.fontSize = px + 'px';
    const a = $('.lomo-autor', l);   // the surname, whole: smaller if needed
    if (a) for (let q = 10; a.scrollHeight > a.clientHeight + 1 && q > 6.5; q -= 0.5) a.style.fontSize = q + 'px';
  });
}
document.fonts?.addEventListener?.('loadingdone', () => ajustarTitulos());
function tapaHTML(meta, name, h = 230, dir = '') {
  const c = { ...M.DEFAULTS, ...meta };
  const S = M.TAMANOS[c.tamano] || M.TAMANOS.novela;
  const w = Math.round(h * S.w / S.h);
  const oscura = M.luma(c.tapa) < 0.6;
  const foto = portadaURL(c, dir);
  const bg = foto ? `;background-image:url('${foto.replace(/'/g, '%27')}')` : '';
  const lt = c['letra-titulos'] || c.letra;
  const txt = foto && c.etiqueta === 'no' ? '' :
    `<div class="tapa-txt"><b class="tapa-titulo" lang="${LANG}">${esc(name)}</b>${c.subtitulo ? `<i class="tapa-sub">${esc(c.subtitulo)}</i>` : ''}<span class="tapa-autor">${esc(c.autor || '')}</span></div>`;
  return `<div class="tapa ${foto ? 'con-foto' : 'd-' + esc(c['tapa-dibujo'])} ${oscura ? 'oscura' : 'clara'}" style="--tapa:${esc(c.tapa)};--acento:${esc(c.acento)};--letra-tit:'${esc(lt)}';width:${w}px;height:${h}px;font-size:${(h / 230 * 13).toFixed(1)}px${bg}">${txt}</div>`;
}
function lomoHTML_(l) {
  const c = { ...M.DEFAULTS, ...l.meta };
  const S = M.TAMANOS[c.tamano] || M.TAMANOS.novela;
  const h = Math.round(S.h * 1.08);
  const pags = Math.max(1, Math.round((l.palabras || 0) / 260));
  const w = Math.round(Math.max(34, Math.min(82, 30 + pags * 0.15)));
  const oscura = M.luma(c.tapa) < 0.55;
  const lt = c['letra-titulos'] || c.letra;
  return `<div class="lomo-libro l-${esc(c.lomo)} ${oscura ? 'oscura' : 'clara'}" style="--tapa:${esc(c.tapa)};--acento:${esc(c.acento)};--letra-tit:'${esc(lt)}';width:${w}px;height:${h}px">` +
    `<span class="lomo-tit" lang="${LANG}">${esc(l.name)}</span>${c.autor ? `<span class="lomo-autor">${esc(apellido(c.autor))}</span>` : ''}</div>`;
}

/* ---------------------------------------------------------
   Shelf
   --------------------------------------------------------- */
function shelves() {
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
const vistaEstante = () => state.vistaEstante || 'lomos';
function renderShelf() {
  requestAnimationFrame(() => ajustarTitulos($('#estantes')));
  $('#btn-vista-estante').textContent = vistaEstante() === 'lomos' ? say('▥ Spines') : say('▣ Covers');
  const list = shelves();
  const cont = $('#estantes');
  const total = list.reduce((a, s) => a + s.novelas.length, 0);
  if (!total && list.length === 1) {
    cont.innerHTML = ('<div class="vacio">' + say('There are no novels yet. Create the first one with “＋ New novel” or bring one in with “⤓ Import…”.') + '</div>');
    return;
  }
  const lomos = vistaEstante() === 'lomos';
  cont.innerHTML = list.filter((s) => s.label || s.novelas.length).map((s) => `
    <div class="estante" data-dir="${esc(s.dir)}">
      <div class="estante-head"><h2>${esc(s.label || say('Loose novels'))}</h2><span class="mini">${s.novelas.length} ${s.novelas.length === 1 ? 'novela' : 'novelas'}</span>
        ${s.label ? `<button class="ghost" data-acc="ren" title="${say('Rename the shelf')}">✎</button><button class="ghost" data-acc="del" title="${say('Move the shelf to the trash')}">🗑</button>` : ''}</div>
      <div class="balda ${lomos ? 'de-lomo' : 'de-portada'}">
        ${s.novelas.map((l) => `<div class="libro-item" draggable="true" data-file="${esc(l.file)}" title="${esc(l.name)}${l.meta.autor ? ' · ' + esc(l.meta.autor) : ''}\n${miles(l.palabras)} ${say('words ·')} ${l.capitulos} ${l.capitulos === 1 ? say('chapter') : say('chapters')}">` +
          (lomos ? lomoHTML_(l) : `${tapaHTML(l.meta, l.name, 230, dirOf(l.file))}<span class="meta">${miles(l.palabras)} ${say('words')}</span>`) + `</div>`).join('')}
        <div class="libro-item nueva" data-new="${esc(s.dir)}" title="${say('New novel on this shelf')}">${lomos ? '<div class="lomo-libro nuevo" style="width:34px;height:232px">＋</div>' : `<div class="tapa" style="width:150px;height:230px">＋</div><span class="meta">${say('New')}</span>`}</div>
      </div>
    </div>`).join('');
}
$('#btn-vista-estante').onclick = () => { state.vistaEstante = vistaEstante() === 'lomos' ? 'portadas' : 'lomos'; persist(); renderShelf(); };
$('#estantes').addEventListener('click', async (e) => {
  const it = e.target.closest('.libro-item');
  if (it?.dataset.new != null) return openNewDialog(it.dataset.new);
  if (it) return openNotebook(it.dataset.file);
  const b = e.target.closest('.estante-head button');
  if (!b) return;
  const dir = b.closest('.estante').dataset.dir;
  if (b.dataset.acc === 'ren') {
    const name = await askText(say('Rename shelf'), dir.split('/').pop(), say('Rename'));
    if (name && await guard(() => api.libRename({ from: dir, name }))) loadLib();
  } else if (b.dataset.acc === 'del') {
    if (confirm(`${say('Move the shelf “')}${dir.split('/').pop()}${say('” and all its novels to the trash?')}`) && await guard(() => api.libTrash(dir))) loadLib();
  }
});
$('#estantes').addEventListener('contextmenu', (e) => {
  const it = e.target.closest('.libro-item[data-file]');
  if (!it) return;
  e.preventDefault();
  const file = it.dataset.file;
  const ctx = $('#ctx');
  const others = shelves().filter((s) => s.dir !== dirOf(file));
  ctx.innerHTML = `<button data-a="abrir">${say('Open')}</button><button data-a="ren">${say('Rename…')}</button>` +
    (others.length ? '<hr>' + others.map((s) => `<button data-a="mover" data-dir="${esc(s.dir)}">${say('Move to “')}${esc(s.label || say('Loose novels'))}${say('”')}</button>`).join('') : '') +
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
      const actual = shelves().flatMap((s) => s.novelas).find((l) => l.file === file);
      const name = await askText(say('Title of the novel'), actual?.name || file.split('/').pop().replace(/\.md$/, ''), say('Change'));
      if (name) await renombrarNovela(file, name);
      loadLib();
    }
    if (b.dataset.a === 'mover' && await guard(() => api.libMove({ file, toDir: b.dataset.dir }))) loadLib();
    if (b.dataset.a === 'del' && confirm(say('Move this novel to the trash?')) && await guard(() => api.libTrash(file))) loadLib();
  };
});
// The title goes in «titulo:» and the file has the same name (without the signs a file does not admit)
async function renombrarNovela(file, name) {
  const txt = await guard(() => api.libRead(file));
  if (txt == null) return null;
  const p = M.parse(txt);
  p.meta.titulo = name;
  await guard(() => api.libWrite({ file, text: M.serialize(p.meta, p.body) }));
  const to = safeName(name) !== file.split('/').pop().replace(/\.md$/, '') ? await guard(() => api.libRename({ from: file, name })) : file;
  return to || file;
}
$('#estantes').addEventListener('dragstart', (e) => {
  const it = e.target.closest('.libro-item[data-file]');
  if (it) e.dataTransfer.setData('text/x-novela', it.dataset.file);
});
$('#estantes').addEventListener('dragover', (e) => {
  const b = e.target.closest('.balda');
  if (!b || !e.dataTransfer.types.includes('text/x-novela')) return;
  e.preventDefault();
  $$('.balda.drop').forEach((x) => x !== b && x.classList.remove('drop'));
  b.classList.add('drop');
});
$('#estantes').addEventListener('dragleave', (e) => { const b = e.target.closest('.balda'); if (b && !b.contains(e.relatedTarget)) b.classList.remove('drop'); });
$('#estantes').addEventListener('drop', async (e) => {
  const b = e.target.closest('.balda');
  $$('.balda.drop').forEach((x) => x.classList.remove('drop'));
  const file = e.dataTransfer.getData('text/x-novela');
  if (!b || !file) return;
  e.preventDefault();
  const toDir = b.closest('.estante').dataset.dir;
  if (toDir !== dirOf(file) && await guard(() => api.libMove({ file, toDir }))) { setStatus(say('Novel moved.')); loadLib(); }
});
$('#btn-estante').onclick = async () => {
  const name = await askText(say('New shelf'), '', say('Create'));
  if (name && await guard(() => api.libNewFolder({ parent: lib.root, name }))) loadLib();
};
$('#btn-root').onclick = async () => { if (await guard(() => api.libChooseRoot())) { state = await api.loadState(); loadLib(); } };

/* ---------- Search in all the novels ---------- */
const textCache = new Map();
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const runSearch = debounce(async () => {
  const q = $('#buscar').value.trim();
  const res = $('#resultados');
  if (!q) { res.classList.add('hidden'); $('#estantes').classList.remove('hidden'); return; }
  const fq = fold(q);
  const hits = [];
  for (const s of shelves()) for (const l of s.novelas) {
    let c = textCache.get(l.file);
    if (!c || c.mtime !== l.mtime) { c = { mtime: l.mtime, lines: M.parse(await api.libRead(l.file)).body.split('\n') }; textCache.set(l.file, c); }
    let cap = '';
    c.lines.forEach((p, i) => {
      if (/^#\s/.test(p)) cap = p.replace(/^#\s+/, '');
      const k = fold(p).indexOf(fq);
      if (k < 0 || hits.length > 200) return;
      const a = Math.max(0, k - 50);
      const snip = p.slice(a, k + q.length + 70);
      const j = fold(snip).indexOf(fq);
      hits.push({ file: l.file, name: l.name, i, cap, html: (a ? '…' : '') + esc(snip.slice(0, j)) + '<mark>' + esc(snip.slice(j, j + q.length)) + '</mark>' + esc(snip.slice(j + q.length)) + '…' });
    });
  }
  res.innerHTML = hits.length ? hits.slice(0, 120).map((h) => `<button class="res" data-file="${esc(h.file)}" data-i="${h.i}"><b>${esc(h.name)}</b><span class="mini">${esc(h.cap || '')}</span><br>${h.html}</button>`).join('')
    : ('<div class="vacio">' + say('Nothing found.') + '</div>');
  res.classList.remove('hidden');
  $('#estantes').classList.add('hidden');
}, 220);
$('#buscar').oninput = runSearch;
$('#resultados').onclick = (e) => { const b = e.target.closest('.res'); if (b) openNotebook(b.dataset.file, { linea: +b.dataset.i }); };

/* ---------------------------------------------------------
   New novel (and the same dialog to finish importing one)
   --------------------------------------------------------- */
const nueva = { tapa: TAPAS[0], 'tapa-dibujo': 'marco', lomo: 'bandas', tamano: 'novela', letra: 'EB Garamond' };
let importada = null;   // { texto, de } if the dialog comes from «Import…»
const paletaMeta = (p) => ({ 'color-papel': p.papel, tinta: p.tinta, titulos: p.titulos, acento: p.acento, tapa: p.tapa });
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
function openNewDialog(dir, pre = null) {
  const d = $('#dlg-nueva');
  importada = pre;
  $('#n-tit').textContent = pre ? say('Import novel') : say('New novel');
  $('#n-crear').textContent = pre ? say('Put on the shelf') : say('Create novel');
  $('#n-nombre').value = pre?.titulo || '';
  $('#n-autor').value = pre?.autor || state.autor || '';
  $('#n-subtitulo').value = pre?.subtitulo || '';
  $('#n-import').classList.toggle('hidden', !pre);
  if (pre) $('#n-import').textContent = `${say('From')} ${tilde(pre.de)} · ${miles(M.contarPalabras(pre.texto))} ${say('words ·')} ${M.capitulos(pre.texto).filter((c) => c.h).length} ${say('chapters')}`;
  const sh = shelves();
  $('#n-estante').innerHTML = sh.map((s) => `<option value="${esc(s.dir)}">${esc(s.label || say('Loose novels (no shelf)'))}</option>`).join('');
  $('#n-estante').value = dir || state.ultimaEstanteria || (sh[1] || sh[0]).dir;
  if (!$('#n-estante').value) $('#n-estante').value = sh[0].dir;
  const upd = () => {
    $('#nueva-tapa').outerHTML = tapaHTML({ ...nueva, autor: $('#n-autor').value, subtitulo: $('#n-subtitulo').value }, $('#n-nombre').value || say('Title'), 250)
      .replace('class="tapa', 'id="nueva-tapa" class="tapa');
    ajustarTitulos($('#dlg-nueva'));
  };
  nueva.tapa = TAPAS[Math.floor(Math.random() * TAPAS.length)];
  swatches($('#n-tapas'), TAPAS, nueva.tapa, (v) => { nueva.tapa = v; upd(); });
  chips($('#n-dibujo'), DIBUJOS, nueva['tapa-dibujo'], (v) => { nueva['tapa-dibujo'] = v; upd(); });
  chips($('#n-lomo'), LOMOS, nueva.lomo, (v) => { nueva.lomo = v; });
  chips($('#n-tamano'), M.TAMANOS, nueva.tamano, (v) => { nueva.tamano = v; upd(); });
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
  $('#n-nombre').oninput = $('#n-autor').oninput = $('#n-subtitulo').oninput = upd;
  upd();
  d.classList.remove('hidden');
  $('#scrim').classList.remove('hidden');
  $('#n-nombre').focus();
}
function closeDialog() { $('#dlg-nueva').classList.add('hidden'); $('#scrim').classList.add('hidden'); importada = null; }
$('#dlg-nueva [data-close]').onclick = closeDialog;
$('#btn-nueva').onclick = () => openNewDialog();
$('#n-nombre').onkeydown = (e) => { if (e.key === 'Enter') $('#n-crear').click(); };
async function crearNovela({ dir, name, autor = '', subtitulo = '', meta: extra = {}, texto = null, fotoAbs = null }) {
  const meta = { ...M.DEFAULTS, ...extra, titulo: name, autor, subtitulo, creada: hoy() };
  for (const k of Object.keys(meta)) if (meta[k] === '' || meta[k] == null) delete meta[k];
  if (fotoAbs) {
    const rel = await guard(() => api.imgSave({ md: `${dir}/${safeName(name)}.md`, from: fotoAbs }));
    if (rel) meta.portada = rel;
  }
  const body = texto ?? `${say("# The beginning\n\nWrite the first sentence of your novel here.\n")}`;
  return guard(() => api.libNewNotebook({ dir, name, text: M.serialize(meta, body) }));
}
$('#n-crear').onclick = async () => {
  const name = $('#n-nombre').value.trim();
  if (!name) { $('#n-nombre').focus(); return; }
  const dir = $('#n-estante').value;
  const { paleta: _p, portada: fotoAbs, ...elegido } = nueva;
  const autor = $('#n-autor').value.trim();
  if (autor) state.autor = autor;
  const file = await crearNovela({ dir, name, autor, subtitulo: $('#n-subtitulo').value.trim(), meta: elegido, texto: importada?.texto ?? null, fotoAbs });
  if (!file) return;
  state.ultimaEstanteria = dir; persist();
  closeDialog();
  await loadLib();
  openNotebook(file);
};

/* ---------- Import: Word, LaTeX, PDF or text → a novel on the shelf ---------- */
// What comes from outside is tidied up: dialogue dashes well placed, no double spaces or extra blank lines
function pulirImportado(texto) {
  let code = false;
  return String(texto).split('\n').map((l) => {
    if (/^\s*```/.test(l)) code = !code;
    if (code || /^\s*(\||%%|!\[|:::|#)/.test(l)) return l;
    return M.rayas(l.replace(/[ \t]+/g, ' ').replace(/\s+$/, ''));
  }).join('\n').replace(/\n{3,}/g, '\n\n');
}
async function importarRuta(file, dir = null) {
  setStatus(`${say('Reading')} ${tilde(file)}…`);
  const r = await guard(() => api.importar(file));
  if (!r) return null;
  r.texto = pulirImportado(r.texto);
  r.de = file;
  setStatus(`${say('Read:')} ${miles(M.contarPalabras(r.texto))} ${say('words. Choose how you want the book.')}`);
  return r;
}
$('#btn-importar').onclick = async () => {
  const f = await guard(() => api.importPick());
  if (!f) return;
  const r = await importarRuta(f);
  if (r) openNewDialog(null, r);
};

/* ---------------------------------------------------------
   Open novel
   --------------------------------------------------------- */
async function openNotebook(file, ir = {}) {
  const txt = await guard(() => api.libRead(file));
  if (txt == null) { setStatus(say('Could not open the novel.'), true); return; }
  await saveNow();
  const p = M.parse(txt);
  nb = { file, name: p.meta.titulo || file.split('/').pop().replace(/\.md$/, ''), dir: dirOf(file), meta: p.meta, body: p.body, caps: [], paginas: [] };
  await ensureFont(nb.meta.letra || M.DEFAULTS.letra);
  if (nb.meta['letra-titulos']) await ensureFont(nb.meta['letra-titulos']);
  nb.cfg = M.config(nb.meta);
  editing = null;
  state.paginas = state.paginas || {};
  state.last = file; persist();
  $('#estanteria').classList.add('hidden');
  $('#cuaderno').classList.remove('hidden');
  $('#btn-pdf').classList.remove('hidden');
  updateCrumb();
  await document.fonts.ready;
  repaginar();
  diarioInicio();
  autoDoble = calcAutoDoble();
  cur = Math.max(0, Math.min(nb.paginas.length - 1, ir.linea != null ? paginaDeLinea(ir.linea) : state.paginas[file] ?? 0));
  renderSpread();
  setStatus(`${nb.name} · ${miles(totalPalabras())} ${say('words ·')} ${nb.paginas.length} ${say('pages')}`);
  if (ir.linea != null) startEdit(posDeLinea(nb.body, ir.linea));
}
async function backToShelf() {
  commitEdit(false);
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
  c.innerHTML = `${rel ? esc(rel.replace(/\//g, ' / ')) + ' / ' : ''}<b>${esc(nb.name)}</b>${nb.meta.autor ? ' · ' + esc(nb.meta.autor) : ''}`;
}

/* ---------- Save ---------- */
let saveT = null;
function scheduleSave() { $('#crumb').classList.add('dirty'); clearTimeout(saveT); saveT = setTimeout(saveNow, 700); }
async function saveNow() {
  if (!saveT || !nb) { saveT = null; return; }
  clearTimeout(saveT); saveT = null;
  const ok = await guard(() => api.libWrite({ file: nb.file, text: M.serialize(nb.meta, nb.body) }));
  if (ok) $('#crumb').classList.remove('dirty');
}
window.addEventListener('beforeunload', () => { if (saveT && nb) api.libWrite({ file: nb.file, text: M.serialize(nb.meta, nb.body) }); });

/* ---------- Images ---------- */
function imgURL(src) {
  if (/^(file:|data:|blob:)/.test(src)) return src;
  if (src.startsWith('/')) return api.fileURL(src);
  return api.fileURL(nb.dir + '/' + decodeURI(src));
}
let imgVersion = 0;
const rerenderSoon = debounce(() => { if (nb && !flipping) { imgVersion++; repaginar(); renderSpread(); } }, 80);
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

/* ---------------------------------------------------------
   Pages that make themselves
   Each chapter is laid out as running text in columns of the exact size of the page (CSS multi-column):
   the browser breaks the paragraphs, respects widows and orphans, and each column is a page. It is measured once
   (in #medir) and kept; to see page k, the same text is shown moved k columns.
   --------------------------------------------------------- */
const GAP = 60;               // space between columns (not seen: each page clips its own)
const PADX = 8, PADY = 6;     // clipping margin, so as not to cut the strokes of the letters
let pagCache = new Map(), fontsVersion = 0;
function clasesHoja() {
  const c = nb.cfg;
  return `hoja libro${c.paper.oscuro ? ' oscuro' : ''}${c.justificar !== 'no' ? ' justificado' : ''} cod-${c['estilo-codigo']}`;
}
function claveCfg() {
  const m = { ...nb.meta };
  for (const k of ['titulo', 'autor', 'subtitulo', 'dedicatoria', 'objetivo', 'portada', 'etiqueta', 'lomo', 'tapa-dibujo', 'portadilla', 'cabeceras', 'numeros', 'capitulos-derecha', 'creada', 'color-papel', 'tinta', 'titulos', 'acento', 'tapa', 'color-puntos']) delete m[k];
  return JSON.stringify(m) + '|' + nb.cfg.fs + '|' + fontsVersion + '|' + imgVersion;
}
function medirCap(cap, cuenta) {
  const c = nb.cfg;
  const html = M.renderFlujo(cap.lines, { cfg: c, url: imgURL, ratio: imgRatio, cap, cuenta });
  const med = $('#medir');
  med.style.cssText = M.vars(c);
  med.innerHTML = `<div class="${clasesHoja()}" style="width:${c.PW}px;height:auto"><div class="corrido" style="width:${c.W}px">${html}</div></div>`;
  const cor = $('.corrido', med);
  M.snap(med);
  cor.classList.add('cols');
  Object.assign(cor.style, { height: c.H + 'px', columnWidth: c.W + 'px', columnGap: GAP + 'px' });
  const base = cor.getBoundingClientRect().left, paso = c.W + GAP;
  const mapa = [];
  let maxCol = 0;
  for (const el of cor.children) {
    if (el.dataset.l == null) continue;
    const rs = [...el.getClientRects()];
    const frags = rs.map((r) => ({ col: Math.max(0, Math.floor((r.left - base + 2) / paso)), h: r.height }));
    if (!frags.length) continue;
    for (const f of frags) maxCol = Math.max(maxCol, f.col);
    mapa.push({ l: +el.dataset.l, frags });
  }
  const r = { html: cor.innerHTML, np: maxCol + 1, mapa, palabras: M.contarPalabras(cap.texto) };
  med.innerHTML = '';
  return r;
}
function repaginar() {
  if (!nb) return;
  const c = nb.cfg;
  nb.caps = M.capitulos(nb.body);
  const k0 = claveCfg();
  const nuevo = new Map(), cuenta = {};
  nb.caps.forEach((cap) => {
    const key = k0 + '\u0001' + JSON.stringify(cuenta) + '\u0001' + (cap.n ?? '') + '\u0001' + cap.texto;
    const r = pagCache.get(key) || medirCap(cap, { ...cuenta });
    nuevo.set(key, r);
    Object.assign(cap, r);
    M.contarBloques(cap.texto, cuenta);
  });
  pagCache = nuevo;
  const P = [];
  if (c.portadilla !== 'no') {
    P.push({ t: 'portadilla' }, { t: 'creditos' });
    if (c.dedicatoria) P.push({ t: 'dedicatoria' }, { t: 'blanca' });
  }
  nb.caps.forEach((cap, k) => {
    if (c['capitulos-derecha'] === 'si' && P.length % 2 === 1) P.push({ t: 'blanca' });
    cap.p0 = P.length;
    for (let j = 0; j < cap.np; j++) P.push({ t: 'cap', c: k, k: j });
  });
  nb.paginas = P;
}
const totalPalabras = () => (nb?.caps || []).reduce((a, c) => a + (c.palabras || 0), 0);
const posDeLinea = (text, line) => (line <= 0 ? 0 : text.split('\n').slice(0, line).join('\n').length + 1);
const lineaDePos = (text, pos) => { let n = 0; for (let k = text.indexOf('\n'); k >= 0 && k < pos; k = text.indexOf('\n', k + 1)) n++; return n; };
function capDeLinea(line) {
  let k = nb.caps.findIndex((c) => line >= c.l0 && line < c.l1);
  if (k < 0) k = line < (nb.caps[0]?.l0 ?? 0) ? 0 : nb.caps.length - 1;
  return k;
}
// Page where a line falls (and, if the position is given, the piece of the paragraph where the cursor is)
function paginaDeLinea(line, pos = null) {
  if (!nb.caps.length) return 0;
  const cap = nb.caps[capDeLinea(line)];
  const rel = line - cap.l0;
  let best = null;
  for (const e of cap.mapa) { if (e.l <= rel) best = e; else break; }
  if (!best) return cap.p0;
  let col = best.frags[0].col;
  if (pos != null && best.l === rel && best.frags.length > 1) {
    const v = nb.body, ls = v.lastIndexOf('\n', pos - 1) + 1, le = v.indexOf('\n', pos) < 0 ? v.length : v.indexOf('\n', pos);
    const frac = (pos - ls) / Math.max(1, le - ls), tot = best.frags.reduce((a, f) => a + f.h, 0);
    let acc = 0;
    for (const f of best.frags) { acc += f.h; col = f.col; if (acc / tot >= frac - 0.001) break; }
  }
  return Math.min(cap.p0 + col, cap.p0 + cap.np - 1);
}

/* ---------- Spread (two pages) or one page ---------- */
let autoDoble = true;
const doble = () => { const v = state.vista || 'auto'; return v === 'auto' ? autoDoble : v === 'doble'; };
const zoomF = () => state.zoom || 1;
function medidasVista() {
  const m = $('#mesa'), pw = nb.cfg.PW, ph = nb.cfg.PH;
  const W = m.clientWidth - 140, H = m.clientHeight - 66;
  const sD = Math.min(W / (2 * pw), H / ph, 2.4), sU = Math.min(W / pw, H / ph, 2.4);
  const base2 = sD >= 0.92 * sU;
  return { pw, W, sD, sU, base2, base: base2 ? sD : sU };
}
function calcAutoDoble() {
  if (!nb) return autoDoble;
  const { pw, W, base2, base } = medidasVista();
  return base2 && base * zoomF() * 2 * pw <= W + 2;
}
function recomputeVista() {
  const v = calcAutoDoble();
  if (v === autoDoble) return false;
  autoDoble = v;
  if (nb && (state.vista || 'auto') === 'auto') { renderSpread(); return true; }
  return false;
}
// In double page: the 1st page goes on the right (on the left, the inside of the cover), as in a real book
function spreadOf(i) { if (!doble()) return [i]; const k = Math.floor((i + 1) / 2); return [2 * k - 1, 2 * k]; }
function sideOf(i) { return doble() && Math.abs(i % 2) === 1 ? 'izq' : 'der'; }
function pageHTML(i, lado, imprimir = false) {
  const c = nb.cfg, PW = c.PW, PH = c.PH;
  const box = `width:${PW}px;height:${imprimir ? PH - 1 : PH}px`;
  if (i < 0) {   // inside of the cover
    return `<div class="hoja contratapa lado-izq" style="${box};background:color-mix(in oklab, var(--tapa) 82%, #000)">` +
      `<div class="exlibris"><small>Ex libris</small><b lang="${LANG}">${esc(nb.name)}</b></div></div>`;
  }
  const P = nb.paginas;
  if (i >= P.length) {
    const first = i === P.length;
    return `<div class="${clasesHoja()} lado-${lado}${first ? ' fantasma' : ''}" style="${box}">${first ? ('<div class="mas">' + say('＋ New chapter') + '</div>') : ''}</div>`;
  }
  const pg = P[i];
  const left = lado === 'der' ? c.mIn : c.mOut;
  let dentro = '', cab = '', folio = '';
  const centro = `left:${left}px;width:${c.W}px`;
  if (pg.t === 'portadilla') {
    dentro = `<div class="portadilla" style="${centro};top:${c.mTop}px;height:${c.H}px"><div class="pt-titulo">${esc(nb.name)}</div>` +
      (c.subtitulo ? `<div class="pt-sub">${esc(c.subtitulo)}</div>` : '') + `<div class="pt-orn"></div><div class="pt-autor">${esc(c.autor || '')}</div></div>`;
  } else if (pg.t === 'creditos') {
    const anio = (nb.meta.creada || hoy()).slice(0, 4);
    dentro = `<div class="creditos" style="${centro};top:${c.mTop}px;height:${c.H}px"><p>© ${anio}${c.autor ? ' ' + esc(c.autor) : ''}</p><p>${say('All rights reserved.')}</p><p>${say('First edition:')} ${anio}</p></div>`;
  } else if (pg.t === 'dedicatoria') {
    dentro = `<div class="dedicatoria" style="${centro};top:${c.mTop + c.H * 0.22}px">${esc(c.dedicatoria).replace(/\\n|\s\/\s/g, '<br>')}</div>`;
  } else if (pg.t === 'cap') {
    const cap = nb.caps[pg.c];
    dentro = `<div class="area" style="left:${left - PADX}px;top:${c.mTop - PADY}px;width:${c.W + 2 * PADX}px;height:${c.H + 2 * PADY}px">` +
      `<div class="corrido cols" style="left:${PADX - pg.k * (c.W + GAP)}px;top:${PADY}px;width:${c.W}px;height:${c.H}px;column-width:${c.W}px;column-gap:${GAP}px">${cap.html}</div></div>`;
    if (c.cabeceras !== 'no' && pg.k > 0) {
      const txt = lado === 'izq' ? (c.autor || nb.name) : (M.plano(cap.titulo) || M.plano(M.etiquetaCap(cap, c['numero-capitulo'])) || nb.name);
      cab = `<div class="cabecera" style="${centro};top:${Math.round(c.mTop * 0.42)}px">${esc(txt)}</div>`;
    }
    if (c.numeros !== 'no') folio = `<div class="folio" style="${centro};top:${c.mTop + c.H + Math.round((PH - c.mTop - c.H) * 0.38)}px">${i + 1}</div>`;
  }
  return `<div class="${clasesHoja()} lado-${lado}${imprimir ? ' imp' : ''}" lang="${LANG}" data-p="${i}" style="${box}">${dentro}${cab}${folio}</div>`;
}
function slotHTML(i, lado) {
  return `<div class="slot ${lado}" data-i="${i}">${pageHTML(i, lado)}${i >= 0 && i < nb.paginas.length ? ('<div class="esquina" title="' + say('Turn page') + '"></div>') : ''}</div>`;
}
const lomoCentro = () => '<div class="lomo-centro"></div>';
function renderSpread() {
  if (!nb) return;
  const libro = $('#libro');
  libro.style.cssText = M.vars(nb.cfg);
  const vis = spreadOf(cur);
  libro.innerHTML = `<div class="pliego ${doble() ? 'doble' : 'una'}">${vis.map((i) => slotHTML(i, sideOf(i))).join('')}${lomoCentro()}</div>`;
  fitBook();
  $$('.slot', libro).forEach((sl) => sl.classList.toggle('actual', +sl.dataset.i === cur));
  if (editing) { $$('.slot', libro).forEach((sl) => sl.classList.add('editando')); marcarCursor(false); }
  renderMarcas();
  updateBar();
  syncEstilo();
}
function fitBook() {
  const libro = $('#libro');
  const w = (doble() ? 2 : 1) * nb.cfg.PW, h = nb.cfg.PH;
  libro.style.width = w + 'px'; libro.style.height = h + 'px';
  const md = medidasVista();
  const fit = (state.vista || 'auto') === 'auto' ? md.base : doble() ? md.sD : md.sU;
  libro.style.zoom = Math.max(0.3, fit * zoomF());
  const z = zoomF();
  $('#zoom-v').textContent = Math.abs(z - 1) < 0.01 ? say('Fit') : Math.round(z * 100) + ' %';
}
let rsT = 0;
new ResizeObserver(() => { clearTimeout(rsT); rsT = setTimeout(() => { if (nb && !recomputeVista()) fitBook(); }, 30); }).observe($('#mesa'));

/* ---------- Zoom ---------- */
function setZoom(z, cx, cy, snap = true) {
  if (!nb) return;
  z = Math.max(0.5, Math.min(4, z));
  const mesa = $('#mesa'), libro = $('#libro'), r = mesa.getBoundingClientRect();
  if (cx == null && editing) {
    const aq = $('.slot .aqui')?.getBoundingClientRect();
    if (aq && aq.bottom > r.top && aq.top < r.bottom) { cx = Math.min(Math.max(aq.left + Math.min(aq.width, 200) / 2, r.left), r.right); cy = aq.top + aq.height / 2; }
  }
  cx ??= r.left + r.width / 2; cy ??= r.top + r.height / 2;
  let slot = document.elementFromPoint(cx, cy)?.closest?.('.slot');
  if (!slot || !libro.contains(slot)) slot = $(`.slot[data-i="${cur}"]`);
  const i = slot ? +slot.dataset.i : cur, sr = slot?.getBoundingClientRect();
  const fx = sr ? (cx - sr.left) / sr.width : 0.5, fy = sr ? (cy - sr.top) / sr.height : 0.5;
  state.zoom = snap && Math.abs(z - 1) < 0.03 ? 1 : z; persist();
  const antes = doble();
  if (calcAutoDoble() !== autoDoble && antes && (state.vista || 'auto') === 'auto') cur = i;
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
window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
// Without Ctrl, the wheel turns pages (if the whole book fits in the window)
let ruedaPag = 0, ruedaT = 0;
$('#mesa').addEventListener('wheel', (e) => {
  if (e.ctrlKey || !nb || desborda() || flipping) return;
  ruedaPag += e.deltaY;
  clearTimeout(ruedaT); ruedaT = setTimeout(() => (ruedaPag = 0), 250);
  if (Math.abs(ruedaPag) > 120) { const d = ruedaPag; ruedaPag = 0; if (d > 0) $('#next').click(); else prev(); }
}, { passive: true });

function updateBar() {
  const n = nb.paginas.length;
  const vis = spreadOf(cur).filter((i) => i >= 0 && i < n).map((i) => i + 1);
  const pg = nb.paginas[Math.max(0, cur)];
  const cap = pg?.t === 'cap' ? nb.caps[pg.c] : null;
  const nombreCap = cap ? (M.plano(M.etiquetaCap(cap, nb.cfg['numero-capitulo'])) || M.plano(cap.titulo)) : '';
  $('#pag-info').textContent = (vis.length > 1 ? `${say('Pages¦2')} ${vis[0]}–${vis[1]} ${say('of')} ${n}` : `${say('Page')} ${vis[0] || cur + 1} ${say('of')} ${n}`) + (nombreCap ? ` · ${nombreCap}` : '');
  $('#prev').disabled = cur <= (doble() ? 0 : 0) && spreadOf(cur)[0] <= -1 || cur <= 0 && !doble();
  $('#next').disabled = spreadOf(cur).at(-1) >= n - 1 && cur >= n - 1;
  $('#btn-vista').textContent = (state.vista || 'auto') === 'auto' ? `⇔ Auto · ${doble() ? say('double') : say('single')}` : doble() ? say('◫ Double') : say('▯ Single');
  const sal = $('#salto');
  sal.max = Math.max(0, n - 1); sal.value = Math.max(0, cur);
  state.paginas[nb.file] = cur; persist();
  pintarContador();
}
$('#salto').oninput = (e) => { cur = +e.target.value; renderSpread(); };

/* ---------- Word counter and goal of the day ---------- */
function diarioInicio() {
  const d = (state.diario ||= {});
  if (d.fecha !== hoy()) { d.fecha = hoy(); d.base = {}; }
  d.base ||= {};
  if (d.base[nb.file] == null) d.base[nb.file] = totalPalabras();
  persist();
}
function capActual() {
  if (editing) return capDeLinea(lineaDePos(nb.body, editing.s));
  const pg = nb.paginas[Math.max(0, cur)];
  return pg?.t === 'cap' ? pg.c : -1;
}
function pintarContador() {
  if (!nb) return;
  const total = totalPalabras();
  const k = capActual(), cap = nb.caps[k];
  if (state.diario?.fecha !== hoy()) diarioInicio();
  const hechas = total - (state.diario.base[nb.file] ?? total);
  const obj = parseInt(nb.meta.objetivo || state.objetivo || 0, 10);
  const pct = obj ? Math.max(0, Math.min(1, hechas / obj)) : 0;
  $('#contador').innerHTML = `<b>${miles(total)}</b> ${say('words')}` + (cap ? ` · ${esc(M.plano(cap.titulo) || M.plano(M.etiquetaCap(cap, nb.cfg['numero-capitulo'])) || say('Start'))}: ${miles(cap.palabras)}` : '') +
    ` ${say('· today')} <b class="${hechas < 0 ? 'neg' : ''}">${hechas >= 0 ? '+' : ''}${miles(hechas)}</b>` +
    (obj ? ` / ${miles(obj)} <span class="barra"><i style="width:${(pct * 100).toFixed(0)}%"></i></span>${pct >= 1 ? ' ✓' : ''}` : '');
}

/* ---------- Turning pages ---------- */
async function go(target, animate = true) {
  if (!nb || flipping) return;
  const n = nb.paginas.length;
  target = Math.max(doble() ? -1 : 0, Math.min(n - 1, target));
  if (target < 0) target = 0;
  const a = spreadOf(cur), b = spreadOf(target);
  if (a[0] === b[0]) { cur = target; renderSpread(); return; }
  const fwd = target > cur;
  const adjacent = doble() ? Math.abs(b[0] - a[0]) === 2 : Math.abs(target - cur) === 1;
  if (!animate || !adjacent || matchMedia('(prefers-reduced-motion: reduce)').matches) { cur = target; renderSpread(); return; }
  flipping = true;
  const libro = $('#libro');
  const PW = nb.cfg.PW, PH = nb.cfg.PH;
  const pl = $('.pliego', libro);
  const leaf = document.createElement('div');
  leaf.className = `hojeo ${fwd ? 'adelante' : 'atras'}`;
  leaf.style.width = PW + 'px'; leaf.style.height = PH + 'px';
  const blank = (lado) => `<div class="${clasesHoja()} lado-${lado}" style="width:${PW}px;height:${PH}px"></div>`;
  let end;
  if (doble()) {
    const [L, R] = a, [L2, R2] = b;
    if (fwd) {
      pl.innerHTML = slotHTML(L, 'izq') + slotHTML(R2, 'der') + lomoCentro();
      leaf.style.left = PW + 'px';
      leaf.innerHTML = `<div class="cara frente">${pageHTML(R, 'der')}</div><div class="cara dorso">${pageHTML(L2, 'izq')}</div>`;
      end = 'rotateY(-180deg)';
    } else {
      pl.innerHTML = slotHTML(L2, 'izq') + slotHTML(R, 'der') + lomoCentro();
      leaf.style.left = '0px';
      leaf.innerHTML = `<div class="cara frente">${pageHTML(L, 'izq')}</div><div class="cara dorso">${pageHTML(R2, 'der')}</div>`;
      end = 'rotateY(180deg)';
    }
  } else {
    leaf.classList.replace('atras', 'adelante');
    leaf.style.left = '0px';
    if (fwd) {
      pl.innerHTML = slotHTML(target, 'der') + lomoCentro();
      leaf.innerHTML = `<div class="cara frente">${pageHTML(cur, 'der')}</div><div class="cara dorso">${blank('izq')}</div>`;
      end = 'rotateY(-180deg)';
    } else {
      pl.innerHTML = slotHTML(cur, 'der') + lomoCentro();
      leaf.innerHTML = `<div class="cara frente">${pageHTML(target, 'der')}</div><div class="cara dorso">${blank('izq')}</div>`;
      leaf.style.transition = 'none';
      leaf.style.transform = 'rotateY(-180deg)';
      end = 'rotateY(0deg)';
    }
  }
  pl.append(leaf);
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
$('#next').onclick = () => { if (doble() && spreadOf(cur).at(-1) >= nb.paginas.length - 1 && cur < nb.paginas.length - 1) go(nb.paginas.length - 1); else next(); };
$('#prev').onclick = prev;
$('#btn-vista').onclick = () => {
  const orden = ['auto', 'doble', 'una'];
  state.vista = orden[(orden.indexOf(state.vista || 'auto') + 1) % 3]; persist();
  autoDoble = calcAutoDoble();
  renderSpread();
  setStatus({ auto: say('Automatic view: two pages if they fit well, one if the window is narrow or you zoom in.'), doble: say('Always two pages.'), una: say('Always one page.') }[state.vista]);
};

/* ---------- Click on the sheet ---------- */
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
  e.stopImmediatePropagation();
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
window.addEventListener('mouseup', () => {
  if (!pan) return;
  const p = pan;
  pan = null;
  $('#mesa').classList.remove('arrastrando');
  if (!p.movido && p.ev.button === 0) {
    if (p.ev.target.closest('#libro')) pulsarHoja(p.ev);
    else if (!p.ev.target.closest('.slot')) commitEdit();
  }
});
$('#mesa').addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });

// From the place clicked in the page to the place in the text: the line (data-l) and, inside it, the exact letter
// (only letters and digits are counted, which are the same in the text and in the page)
function posDesdeClick(e, i) {
  const pg = nb.paginas[i];
  if (!pg || pg.t !== 'cap') return null;
  const cap = nb.caps[pg.c];
  let blk = e.target.closest('.corrido [data-l]');
  let rel;
  if (blk) rel = +blk.dataset.l;
  else {
    const e0 = cap.mapa.find((x) => x.frags.some((f) => f.col === pg.k));
    rel = e0 ? e0.l : 0;
  }
  const line = cap.l0 + rel;
  const v = nb.body, ls = posDeLinea(v, line);
  const le = v.indexOf('\n', ls) < 0 ? v.length : v.indexOf('\n', ls);
  if (!blk) return ls;
  const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
  if (!r || !blk.contains(r.startContainer)) return le;
  const pre = document.createRange();
  pre.selectNodeContents(blk);
  try { pre.setEnd(r.startContainer, r.startOffset); } catch { return le; }
  const n = (pre.toString().match(/[\p{L}\p{N}]/gu) || []).length;
  const src = v.slice(ls, le);
  if (!n) return ls + (src.match(/^\s*(?:--|[-–—])?\s*/)?.[0].length || 0);
  let k = 0, cnt = 0;
  for (; k < src.length; k++) if (/[\p{L}\p{N}]/u.test(src[k]) && ++cnt === n) { k++; break; }
  return ls + Math.min(k, src.length);
}
function pulsarHoja(e) {
  if (flipping) return;
  const sl = e.target.closest('.slot');
  if (!sl || e.target.closest('textarea, .marca')) return;
  const i = +sl.dataset.i;
  if (e.target.closest('.esquina')) { e.preventDefault(); if (sl.classList.contains('izq')) prev(); else next(); return; }
  if (i < 0) { e.preventDefault(); return; }
  if (i >= nb.paginas.length) { e.preventDefault(); if (i === nb.paginas.length) nuevoCapitulo(true); return; }
  const pg = nb.paginas[i];
  if (pg.t !== 'cap') { e.preventDefault(); if (pg.t === 'portadilla' || pg.t === 'dedicatoria' || pg.t === 'creditos') $('#btn-ajustes').click(); return; }
  const t = e.target.closest('.tarea');
  if (t) { e.preventDefault(); toggleTask(nb.caps[pg.c].l0 + +t.dataset.l); return; }
  if (e.target.closest('.foto')) return;   // the photo opens its size control
  e.preventDefault();
  cur = i;
  const pos = posDesdeClick(e, i);
  startEdit(pos ?? nb.body.length, true);
}
$('#libro').addEventListener('mousedown', pulsarHoja);
$('#mesa').addEventListener('mousedown', (e) => { if (!e.target.closest('.slot') && !e.target.closest('.pasar')) commitEdit(); });

// sel: positions in the whole novel (not in the panel)
function setBody(v, sel = null) {
  const [a, b] = sel || (editing ? selAbs() : [0, 0]);
  nb.body = v;
  if (editing) { ponerVentana(Math.min(a, v.length)); ponerSel(a, b); }
  scheduleSave(); repaginar(); renderSpread();
}
function toggleTask(l) {
  const lines = nb.body.split('\n');
  lines[l] = lines[l].replace(/\[( |x|X)\]/, (_m, c) => (c === ' ' ? '[x]' : '[ ]'));
  setBody(lines.join('\n'));
}

/* ---------- Writing: the panel has only the current chapter; pages are remade while you write ----------
   editing.off = where the chapter starts in the novel; editing.fin = how many characters of the novel are left after it.
   nb.body is always the whole novel (head + panel + tail); editing.s/e are positions in the whole novel. */
const edTA = () => $('#panel-ta');
// the chapter that contains pos: [start, end) in the novel (from its «# » to the next one)
function limitesCap(body, pos) {
  const ini = [...new Set([0, ...M.capitulos(body).map((c) => posDeLinea(body, c.l0))])].sort((x, y) => x - y);
  let a = 0, b = body.length;
  for (const x of ini) { if (x <= pos) a = x; else { b = x; break; } }
  return [a, b];
}
function ponerVentana(pos) {
  const ta = edTA();
  const [a, b] = limitesCap(nb.body, pos);
  editing.off = a; editing.fin = nb.body.length - b;
  const t = nb.body.slice(a, b);
  if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; }
}
const selAbs = () => { const ta = edTA(); return [editing.off + ta.selectionStart, editing.off + ta.selectionEnd]; };
// puts the cursor in the whole novel; if it falls in another chapter, the panel changes to that chapter
function ponerSel(a, b = a) {
  const ta = edTA();
  if (a < editing.off || b > editing.off + ta.value.length) ponerVentana(a);
  ta.setSelectionRange(Math.max(0, a - editing.off), Math.max(0, Math.min(b - editing.off, ta.value.length)));
  editing.s = editing.off + ta.selectionStart; editing.e = editing.off + ta.selectionEnd;
}
function sincronizarPanel() {
  if (!editing) return;
  const ta = edTA();
  nb.body = nb.body.slice(0, editing.off) + ta.value + nb.body.slice(nb.body.length - editing.fin);
  editing.s = editing.off + ta.selectionStart; editing.e = editing.off + ta.selectionEnd;
}
function startEdit(pos, desdeHoja = false) {
  const ta = edTA();
  const abierto = !!editing;
  if (abierto) sincronizarPanel();
  else editing = { s: pos, e: pos, off: 0, fin: 0 };
  ponerVentana(pos);
  if (!abierto) { $('#panel').classList.remove('hidden'); recomputeVista(); fitBook(); }
  ta.focus({ preventScroll: true });
  ponerSel(pos);
  centrarEditor(ta, pos - editing.off);
  if (!desdeHoja) { const p = paginaDeLinea(lineaDePos(nb.body, pos), pos); if (!spreadOf(cur).includes(p)) cur = p; }
  renderSpread();
}
// make the line of the cursor visible in the editor (measured with a mirror of the text box)
function centrarEditor(ta, pos) {
  const esp = (centrarEditor.m ||= Object.assign(document.createElement('div'), { className: 'espejo-ta' }));
  if (!esp.isConnected) document.body.append(esp);
  const cs = getComputedStyle(ta);
  Object.assign(esp.style, { width: ta.clientWidth + 'px', font: cs.font, lineHeight: cs.lineHeight, padding: cs.padding, letterSpacing: cs.letterSpacing, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' });
  esp.textContent = ta.value.slice(0, pos) + '\u200b';
  const y = esp.scrollHeight;
  if (y < ta.scrollTop + 40 || y > ta.scrollTop + ta.clientHeight - 40) ta.scrollTop = Math.max(0, y - ta.clientHeight / 2);
}
function commitEdit(render = true) {
  if (!editing) return;
  sincronizarPanel();
  editing = null;
  $('#panel').classList.add('hidden');
  if (render) { recomputeVista(); renderSpread(); }
}
function soltarHoja() { /* with the panel, the style menus do not close the writing */ }

let liveT = 0, liveCoste = 0;
function liveRender() {
  cancelAnimationFrame(liveT); clearTimeout(liveT);
  const hacer = () => {
    if (!editing || !nb) return;
    const t0 = performance.now();
    repaginar();
    const p = paginaDeLinea(lineaDePos(nb.body, editing.s), editing.s);
    if (!spreadOf(cur).includes(p)) cur = p;
    renderSpread();
    liveCoste = performance.now() - t0;
  };
  // very long chapters: wait for a pause in the typing
  if (liveCoste > 45) liveT = setTimeout(hacer, 160); else liveT = requestAnimationFrame(hacer);
}
function marcarCursor(seguir = true) {
  if (!editing || !nb) return;
  const [sa] = selAbs();
  const line = lineaDePos(nb.body, sa);
  const k = capDeLinea(line), cap = nb.caps[k];
  if (!cap) return;
  const rel = line - cap.l0;
  $$('#libro .aqui').forEach((x) => x.classList.remove('aqui'));
  const p = paginaDeLinea(line, sa);
  if (seguir && !spreadOf(cur).includes(p) && !flipping) { cur = p; renderSpread(); return; }
  for (const sl of $$('#libro .slot')) {
    const pg = nb.paginas[+sl.dataset.i];
    if (!pg || pg.t !== 'cap' || pg.c !== k) continue;
    let best = null, bl = -1;
    for (const el of $$('.corrido [data-l]', sl)) { const l = +el.dataset.l; if (l <= rel && l >= bl) { best = el; bl = l; } }
    best?.classList.add('aqui');
    if (best && +sl.dataset.i === p) seguirCursor(best);
  }
  $('#panel-tit').textContent = M.plano(cap.titulo) || M.plano(M.etiquetaCap(cap, nb.cfg['numero-capitulo'])) || nb.name;
  $('#panel-sub').textContent = ` · ${M.plano(M.etiquetaCap(cap, nb.cfg['numero-capitulo']))}${cap.titulo && M.etiquetaCap(cap, nb.cfg['numero-capitulo']) ? '' : ''} · ${miles(cap.palabras)} ${say('words · p.')} ${p + 1}`.replace(/^ · {2}·/, ' ·');
  pintarContador();
}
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
    sincronizarPanel();
    scheduleSave(); liveRender();
  };
  ta.onkeydown = editorKeys;
  ta.onpaste = pasteInto;
  const sel = () => { if (editing && (editing.s !== editing.off + ta.selectionStart || editing.e !== editing.off + ta.selectionEnd)) { editing.s = editing.off + ta.selectionStart; editing.e = editing.off + ta.selectionEnd; marcarCursor(); } };
  ta.onkeyup = ta.onclick = sel;
  document.addEventListener('selectionchange', () => { if (document.activeElement === ta) sel(); });
  $('#panel-cerrar').onclick = () => commitEdit();
}

/* ---------- Dialogue dashes while writing ----------
   «-» at the start of the line → «—»; « -» (with a space before) opens an aside → «—» joined to what follows (a space
   typed right after is not written); the next «-» closes it joined to the word before. Between letters the
   hyphen stays. Backspace right after turns it into a hyphen. «—» + «-» = «--» (to write --- and change scene). */
const rayasActivas = () => state.rayas !== false;
let ultimaRaya = null;   // { pos, abre, quitado }
function enCodigo(v, s) {
  let code = false;
  for (const l of v.slice(0, v.lastIndexOf('\n', s - 1) + 1).split('\n')) if (/^\s*(```|~~~)/.test(l)) code = !code;
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  return code || ((v.slice(ls, s).match(/`/g) || []).length % 2 === 1);
}
function autoRaya(e, ta, v, s, en, set) {
  const u = ultimaRaya;
  if (u && !e.ctrlKey && !e.altKey) {
    if (e.key === ' ' && u.abre && s === en && s === u.pos + 1 && v[u.pos] === '—') { e.preventDefault(); ultimaRaya = { ...u, comido: true }; return true; }
    if (e.key === 'Backspace' && s === en && s === u.pos + 1 && v[u.pos] === '—') {
      e.preventDefault(); ultimaRaya = null;
      teclear(ta, u.pos, s, (u.quitado || '') + '-' + (u.comido ? ' ' : ''), set);
      return true;
    }
  }
  if (e.key.length === 1 || /Backspace|Delete|Enter|Arrow|Home|End|Page/.test(e.key)) ultimaRaya = null;
  if (!rayasActivas() || e.key !== '-' || s !== en || e.ctrlKey || e.altKey || e.metaKey) return false;
  if (enMate(v, s) || enCodigo(v, s)) return false;
  const ls = v.lastIndexOf('\n', s - 1) + 1, antes = v.slice(ls, s);
  if (/^\s*(\||%%|!\[|:::|```)/.test(antes)) return false;
  const pon = (a, txt, info) => { e.preventDefault(); teclear(ta, a, s, txt, set); ultimaRaya = info; return true; };
  if (/^\s*$/.test(antes)) return pon(s, '—', { pos: s, abre: true });                         // starts a dialogue
  if (/^\s*—$/.test(antes)) { e.preventDefault(); teclear(ta, s - 1, s, '--', set); return true; }   // ---
  const prev = v[s - 1];
  if (prev === '-' || prev === '<' || /\d/.test(prev)) return false;
  const abiertas = (antes.replace(/^\s*—/, '').match(/—/g) || []).length % 2 === 1;
  if (abiertas) {   // closes the aside, joined to the word
    let a = s;
    while (a > ls && /[ \t]/.test(v[a - 1])) a--;
    return pon(a, '—', { pos: a, abre: false, quitado: v.slice(a, s) });
  }
  if (/\s/.test(prev)) return pon(s, '—', { pos: s, abre: true });   // opens an aside
  return false;
}
// " → « or » depending on what comes before (if turned on in ⚙ Book)
function autoComillas(e, ta, v, s, en, set) {
  if (!state.comillas || e.key !== '"' || e.ctrlKey || e.altKey || enMate(v, s) || enCodigo(v, s)) return false;
  e.preventDefault();
  const sel = v.slice(s, en);
  if (sel) { teclear(ta, s, en, '«' + sel + '»', set); return true; }
  const prev = v[s - 1] || '\n';
  teclear(ta, s, en, /[\s(\[{—¿¡«]/.test(prev) ? '«' : '»', set);
  return true;
}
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
    const run = (v.slice(s).match(/^\*+/) || [''])[0].length;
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
  if (deshacerCorr(e, ta, v, s, en)) return;
  if (autoNombre(e, ta, v, s, en)) return editorKeys(e);
  if (autoCorregir(e, ta, v, s, en)) return editorKeys(e);   // once the word is corrected, the key goes its way
  if (autoRaya(e, ta, v, s, en, set)) return;
  if (deshacerMayus(e, ta, v, s, en, set)) return;
  if (autoComillas(e, ta, v, s, en, set)) return;
  if (autoPares(e, ta, v, s, en, set)) return;
  if (autoMayus(e, ta, v, s, en, set)) return;
  if (e.ctrlKey && !e.shiftKey && k === 'b') { e.preventDefault(); wrap('**'); return; }
  if (e.ctrlKey && !e.shiftKey && k === 'i') { e.preventDefault(); wrap('*'); return; }
  if (e.ctrlKey && !e.shiftKey && k === 'h') { e.preventDefault(); wrap('=='); return; }
  if (e.ctrlKey && !e.shiftKey && k === 'm') {
    e.preventDefault();
    if (s === en && v[s - 1] === '$' && v[s] === '$' && v[s - 2] !== '$' && v[s + 1] !== '$') { set(v.slice(0, s - 1) + '$$$$' + v.slice(s + 1), s + 1); return; }
    wrap('$'); return;
  }
  if (e.ctrlKey && k === 'enter') { e.preventDefault(); e.stopPropagation(); nuevoCapitulo(); return; }
  if (e.key === 'Tab' && !v.slice(s, en).includes('\n') && !v.slice(s, en).includes('|')) {
    const ls = v.lastIndexOf('\n', s - 1) + 1, le = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s);
    if (/^\s*\|/.test(v.slice(ls, le))) {
      e.preventDefault();
      const esSep = (a, b) => /^\s*\|?(\s*:?-+:?\s*\|)+\s*:?-*:?\s*$/.test(v.slice(a, b));
      const celdas = (a, b) => {
        const out = [], l = v.slice(a, b);
        const bars = [...l.matchAll(/(?<!\\)\|/g)].map((m) => m.index);
        for (let q = 0; q < bars.length - 1; q++) {
          let x = bars[q] + 1, y = bars[q + 1];
          while (x < y && l[x] === ' ') x++;
          while (y > x && l[y - 1] === ' ') y--;
          out.push([a + x, a + y, a + bars[q] + 1, a + bars[q + 1]]);
        }
        return out;
      };
      const lineas = [];
      let a = ls; while (a > 0) { const pa = v.lastIndexOf('\n', a - 2) + 1; if (!/^\s*\|/.test(v.slice(pa, a - 1))) break; a = pa; }
      for (let p = a; p <= v.length;) {
        const q = v.indexOf('\n', p) < 0 ? v.length : v.indexOf('\n', p);
        if (!/^\s*\|/.test(v.slice(p, q))) break;
        if (!esSep(p, q)) lineas.push([p, q]);
        if (q >= v.length) break;
        p = q + 1;
      }
      const todas = lineas.flatMap(([p, q]) => celdas(p, q));
      const kk = todas.findIndex((c) => s >= c[2] && s <= c[3]);
      const sel = (c) => ta.setSelectionRange(c[0], c[1]);
      if (e.shiftKey) { if (kk > 0) sel(todas[kk - 1]); return; }
      if (kk >= 0 && kk < todas.length - 1) { sel(todas[kk + 1]); return; }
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
  if (e.key === 'Tab') {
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
  if (e.key === 'Enter' && !e.shiftKey && s === en) {   // lists (with * or a number) and letters go on by themselves; dialogues do not
    const a = v.lastIndexOf('\n', s - 1) + 1;
    const line = v.slice(a, s);
    const m = line.match(/^(\s*)((?:[*•]\s+)?\[[ xX]\]\s+|[*•]\s+|(\d+)([.)])\s+|>\s?|!!\s)(.*)$/);
    if (!m) return;
    e.preventDefault();
    if (!m[5].trim()) { set(v.slice(0, a) + v.slice(s), a); return; }
    let mark = m[2];
    if (m[3]) mark = `${+m[3] + 1}${m[4]} `;
    else mark = mark.replace(/\[[xX]\]/, '[ ]');
    const ins = '\n' + m[1] + mark;
    set(v.slice(0, s) + ins + v.slice(s), s + ins.length);
  }
}

/* ---------- Photos: button, drag and paste (they go at the cursor, or at the start of the page in view) ---------- */
function lineaDePagina(i) {
  const pg = nb.paginas[i];
  if (!pg || pg.t !== 'cap') return nb.caps[0] ? nb.caps[0].l0 + 1 : 0;
  const cap = nb.caps[pg.c];
  const e0 = cap.mapa.find((x) => x.frags[0].col === pg.k);
  if (e0) return cap.l0 + e0.l;
  const e1 = cap.mapa.find((x) => x.frags.some((f) => f.col === pg.k));
  return e1 ? cap.l0 + e1.l + 1 : cap.l1;
}
function insertarLineas(texto, enPagina = cur) {
  const v = nb.body;
  let pos;
  if (editing) {
    const s = selAbs()[0];
    const a = v.lastIndexOf('\n', s - 1) + 1, b = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s);
    pos = v.slice(a, b).trim() ? b : a;
    const ins = (v.slice(a, b).trim() ? '\n' : '') + texto + '\n';
    setBody(v.slice(0, pos) + ins + v.slice(pos), [pos + ins.length, pos + ins.length]);
    return;
  }
  pos = posDeLinea(v, lineaDePagina(enPagina));
  setBody(v.slice(0, pos) + texto + '\n' + v.slice(pos));
}
function insertImages(paths, i = cur) {
  if (!paths?.length) return;
  insertarLineas(paths.map((p) => `![](${encodeURI(p)})`).join('\n'), i);
  setStatus(paths.length === 1 ? say('Photo added.') : `${paths.length} ${say('photos added.')}`);
}
$('#btn-foto').onclick = async () => insertImages(await guard(() => api.imgPick({ md: nb.file })));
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
  const paths = [];
  for (const f of files) { const p = await guard(() => saveImageFile(f)); if (p) paths.push(p); }
  insertImages(paths);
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
  const i = sl ? Math.max(0, +sl.dataset.i) : cur;
  const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(f.name));
  const paths = [];
  for (const f of files) { const p = await guard(() => saveImageFile(f)); if (p) paths.push(p); }
  insertImages(paths, i);
});

/* ---------- Chapters: new, move, delete ---------- */
function nuevoCapitulo(alFinal = false) {
  const nombre = say('Title of the chapter');
  if (editing && !alFinal) {
    const v = nb.body, s = selAbs()[0];
    const a = v.lastIndexOf('\n', s - 1) + 1, b = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s);
    const pos = v.slice(a, b).trim() ? (s === a ? a : b) : a;
    const antes = pos > 0 && v[pos - 1] !== '\n' ? '\n\n' : pos > 0 && v[pos - 2] !== '\n' ? '\n' : '';
    const ins = `${antes}# ${nombre}\n\n`;
    const p0 = pos + antes.length + 2;
    setBody(v.slice(0, pos) + ins + v.slice(pos), [p0, p0 + nombre.length]);
    const p = paginaDeLinea(lineaDePos(nb.body, p0));
    if (!spreadOf(cur).includes(p)) { cur = p; renderSpread(); }
    edTA().focus();
    setStatus(say('New chapter: write its title (the number is added for you).'));
    return;
  }
  const v = nb.body.replace(/\s+$/, '');
  const body = (v ? v + '\n\n' : '') + `# ${nombre}\n\n`;
  const p0 = body.length - nombre.length - 3;
  nb.body = body; scheduleSave(); repaginar();
  cur = nb.paginas.length - 1;
  startEdit(p0);
  ponerSel(p0, p0 + nombre.length);
  setStatus(say('New chapter: write its title (the number is added for you).'));
}
$('#btn-capitulo').onclick = () => nuevoCapitulo();
$('#btn-mas').onclick = (e) => openPop($('#pop-mas'), e.currentTarget);
$('#pop-mas').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  closePops();
  const k = capActual();
  if (editing) sincronizarPanel();
  const lines = nb.body.split('\n');
  const caps = M.capitulos(lines.join('\n'));
  const cap = caps[k];
  if (b.dataset.acc === 'salto') { insertSnippet('%% salto %%'); return; }
  if (!cap) { setStatus(say('Go to a page of a chapter.'), true); return; }
  const trozo = (c) => lines.slice(c.l0, c.l1);
  if (b.dataset.acc === 'arriba' || b.dataset.acc === 'abajo') {
    const j = b.dataset.acc === 'arriba' ? k - 1 : k + 1;
    if (j < 0 || j >= caps.length || !caps[j].h || !cap.h) { setStatus(say('It cannot be moved any further.'), true); return; }
    const [a, bb] = j < k ? [caps[j], cap] : [cap, caps[j]];
    const fin = (t) => { const x = [...t]; while (x.length && !x[x.length - 1].trim()) x.pop(); return [...x, '']; };
    const nuevo = [...lines.slice(0, a.l0), ...fin(trozo(bb)), ...fin(trozo(a)), ...lines.slice(bb.l1)];
    setBody(nuevo.join('\n').replace(/\n{3,}/g, '\n\n'));
    cur = nb.caps[j]?.p0 ?? cur; renderSpread();
    setStatus(say('Chapter moved.'));
  }
  if (b.dataset.acc === 'borrar') {
    const nombre = M.plano(cap.titulo) || say('this chapter');
    if (!confirm(`${say('Delete “')}${nombre}${say('”')} (${miles(M.contarPalabras(cap.texto))} ${say('words)? This cannot be undone.')}`)) return;
    setBody([...lines.slice(0, cap.l0), ...lines.slice(cap.l1)].join('\n'));
    cur = Math.min(cur, nb.paginas.length - 1); renderSpread();
  }
};

/* ---------- Contents: chapters, sections, pages and words ---------- */
$('#btn-indice').onclick = (e) => {
  const pop = $('#pop-indice');
  const c = nb.cfg;
  pop.innerHTML = `<h4>${esc(nb.name)}<span class="spacer"></span><span class="mini">${miles(totalPalabras())} ${say('words ·')} ${nb.paginas.length} ${say('pages¦2')}</span></h4>` +
    (c.portadilla !== 'no' ? `<button data-p="0"><b>1</b><span>${say('Half title')}</span></button>` : '') +
    nb.caps.map((cap) => {
      const et = M.plano(M.etiquetaCap(cap, c['numero-capitulo']));
      const tit = M.plano(cap.titulo) || (cap.h ? '' : say('Before the first chapter'));
      let h = `<button data-p="${cap.p0}" class="cap"><b>${cap.p0 + 1}</b><span>${et ? `<small>${esc(et)}</small> ` : ''}${esc(tit)}</span><em>${miles(cap.palabras)}</em></button>`;
      cap.lines.forEach((l, j) => {
        if (!/^##\s/.test(l.trim()) || j < 3) return;
        const e0 = cap.mapa.find((x) => x.l >= j);
        const p = cap.p0 + (e0 ? e0.frags[0].col : 0);
        h += `<button data-p="${p}" class="sub"><b>${p + 1}</b><span>${esc(M.plano(l.replace(/^\s*##\s+/, '')))}</span></button>`;
      });
      return h;
    }).join('');
  pop.onclick = (ev) => { const b = ev.target.closest('button[data-p]'); if (b) { closePops(); go(+b.dataset.p, false); } };
  openPop(pop, e.currentTarget);
};
$('#btn-ayuda').onclick = (e) => openPop($('#pop-ayuda'), e.currentTarget);

/* ---------- Settings of the book ---------- */
async function setMeta(k, v) {
  if (k === 'letra' || k === 'letra-titulos') await ensureFont(v);
  if (v === '' || v == null) delete nb.meta[k]; else nb.meta[k] = v;
  if (k === 'titulo') { nb.name = v || nb.name; updateCrumb(); }
  if (k === 'autor') updateCrumb();
  const antes = nb.paginas[cur];
  nb.cfg = M.config(nb.meta);
  scheduleSave(); repaginar();
  if (antes?.t === 'cap') cur = Math.min(nb.caps[antes.c]?.p0 + antes.k, nb.paginas.length - 1);
  renderSpread();
}
const chk = (id, k, def = 'si') => { const c = { ...M.DEFAULTS, ...nb.meta }; $(id).checked = (c[k] || def) !== 'no'; $(id).onchange = (ev) => setMeta(k, ev.target.checked ? 'si' : 'no'); };
$('#btn-ajustes').onclick = (e) => {
  const c = { ...M.DEFAULTS, ...nb.meta };
  const campo = (id, k) => { $(id).value = (k === 'titulo' ? nb.name : c[k]) || ''; $(id).oninput = debounce((ev) => setMeta(k, ev.target.value.trim()), 350); };
  campo('#a-titulo', 'titulo'); campo('#a-autor', 'autor'); campo('#a-subtitulo', 'subtitulo'); campo('#a-dedicatoria', 'dedicatoria');
  campo('#a-personajes', 'personajes');
  { const det = [...nombresNovela(true).auto].sort((x, y) => x.localeCompare(y, 'es'));
    $('#a-personajes-det').textContent = det.length ? (say('Found automatically:') + ' ') + det.slice(0, 40).join(', ') + (det.length > 40 ? '…' : '') : ''; }
  chips($('#a-tamano'), M.TAMANOS, c.tamano, (v) => setMeta('tamano', v));
  chips($('#a-numcap'), M.NUMEROS_CAP, c['numero-capitulo'], (v) => setMeta('numero-capitulo', v));
  chips($('#a-escena'), M.ESCENAS, c.escena, (v) => setMeta('escena', v || ' '));
  chips($('#a-dibujo'), DIBUJOS, c['tapa-dibujo'], (v) => setMeta('tapa-dibujo', v));
  chips($('#a-lomo'), LOMOS, c.lomo, (v) => setMeta('lomo', v));
  $('#a-etiqueta').checked = c.etiqueta !== 'no';
  $('#a-etiqueta').onchange = (ev) => setMeta('etiqueta', ev.target.checked ? 'si' : 'no');
  $('#a-foto-quitar').classList.toggle('hidden', !c.portada);
  chk('#a-portadilla', 'portadilla'); chk('#a-cabeceras', 'cabeceras'); chk('#a-numeros', 'numeros'); chk('#a-capitular', 'capitular');
  chk('#a-justificar', 'justificar'); chk('#a-silabear', 'silabear');
  $('#a-derecha').checked = c['capitulos-derecha'] === 'si';
  $('#a-derecha').onchange = (ev) => setMeta('capitulos-derecha', ev.target.checked ? 'si' : 'no');
  $('#a-mayus').checked = mayusActiva();
  $('#a-mayus').onchange = (ev) => { state.mayusculas = ev.target.checked; persist(); };
  $('#a-nombres').checked = nombresActiva();
  $('#a-nombres').onchange = (ev) => { state.nombres = ev.target.checked; persist(); };
  $('#a-autocorr').checked = autocorrActiva();
  $('#a-autocorr').onchange = (ev) => { state.autocorregir = ev.target.checked; persist(); };
  $('#a-rayas').checked = rayasActivas();
  $('#a-rayas').onchange = (ev) => { state.rayas = ev.target.checked; persist(); };
  $('#a-comillas').checked = !!state.comillas;
  $('#a-comillas').onchange = (ev) => { state.comillas = ev.target.checked; persist(); };
  $('#a-objetivo').value = c.objetivo || '';
  $('#a-objetivo').oninput = debounce((ev) => { nb.meta.objetivo = ev.target.value; if (!ev.target.value) delete nb.meta.objetivo; scheduleSave(); pintarContador(); }, 300);
  openPop($('#pop-ajustes'), e.currentTarget);
};
$('#a-foto').onclick = async () => {
  const f = await guard(() => api.imgChoose());
  if (!f) return;
  const rel = await guard(() => api.imgSave({ md: nb.file, from: f }));
  if (rel) { setMeta('portada', rel); $('#a-foto-quitar').classList.remove('hidden'); setStatus(say('Cover photo set: you can see it on the shelf (“Covers” view) and when exporting.')); }
};
$('#a-foto-quitar').onclick = () => { delete nb.meta.portada; setMeta('etiqueta', nb.meta.etiqueta || 'si'); $('#a-foto-quitar').classList.add('hidden'); };
$('#a-carpeta').onclick = () => api.openPath(nb.dir);

/* ---------- Style bar ---------- */
function syncEstilo() {
  if (!nb) return;
  const c = nb.cfg;
  const val = { 'color-papel': c.paper.fondo, tinta: c.tinta, titulos: c.titulos, acento: c.acento, tapa: c.tapa };
  $$('#nb-estilo input[type=color]').forEach((i) => { if (document.activeElement !== i) i.value = val[i.dataset.k]; });
  const fb = $('#e-letra');
  fb.textContent = c.letra; fb.style.fontFamily = `'${c.letra}'`;
  const ft = $('#e-letra-tit');
  ft.textContent = (say('Titles:') + ' ') + c['letra-titulos']; ft.style.fontFamily = `'${c['letra-titulos']}'`;
  const rng = (id, v, txt) => { if (document.activeElement !== $(id)) $(id).value = v; $(id + '-v').textContent = txt; };
  const e1 = parseFloat(c['escala-letra']) || 1;
  rng('#e-escala', e1, Math.round(e1 * 100) + '%');
  rng('#e-inter', c.lh, c.lh.toFixed(2));
  const sg = parseFloat(c.sangria) || 0;
  rng('#e-sangria', sg, sg.toFixed(1) + ' em');
  const ep = parseFloat(c['espacio-parrafos']) || 0;
  rng('#e-parrafos', ep, ep ? ep.toFixed(1) + (' ' + say('lines')) : 'nada');
  const xt = parseFloat(c['escala-tablas']) || 1;
  rng('#e-tablas', xt, Math.round(xt * 100) + '%');
  const fx = parseFloat(c['escala-formulas']) || 1;
  rng('#e-formulas', fx, Math.round(fx * 100) + '%');
}
$$('#nb-estilo input[type=color]').forEach((i) => { i.oninput = debounce(() => setMeta(i.dataset.k, i.value), 60); });
$('#e-letra').onclick = (e) => openFontPicker(e.currentTarget, nb.cfg.letra, (f) => setMeta('letra', f));
$('#e-letra-tit').onclick = (e) => openFontPicker(e.currentTarget, nb.cfg['letra-titulos'], (f) => setMeta('letra-titulos', f));
const rangoMeta = (id, k) => { $(id).oninput = debounce((e) => setMeta(k, e.target.value), 90); };
rangoMeta('#e-escala', 'escala-letra'); rangoMeta('#e-inter', 'interlineado'); rangoMeta('#e-sangria', 'sangria'); rangoMeta('#e-parrafos', 'espacio-parrafos');
rangoMeta('#e-tablas', 'escala-tablas'); rangoMeta('#e-formulas', 'escala-formulas');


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
  scheduleSave(); repaginar(); renderSpread();
}
function palCard(p, k, extra = '') {
  const cf = nb && nb.cfg;
  const on = cf && cf.paper.fondo === p.papel && cf.tinta === p.tinta && cf.acento === p.acento && cf.tapa === p.tapa;
  return `<button class="pal ${on ? 'on' : ''}" data-k="${k}" title="${esc(p.nombre)}">` +
    `<span class="pal-hoja" style="--c-tapa:${p.tapa};background:${p.papel};color:${p.titulos}">Aa` +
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
    (mias.length ? `<div class="pal-grid">${mias.map((p, k) => palCard(p, 'm' + k, '<span class="x" data-del="' + k + ('" title="' + say('Delete') + '">×</span>'))).join('')}</div>` : ('<p class="mini">' + say('Adjust the colours as you like and save them here to use them in other novels.') + '</p>'));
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
    (state.paletas = state.paletas || []).push({ nombre, papel: c.paper.fondo, puntos: M.mix(c.paper.fondo, c.tinta, 0.3), tinta: c.tinta, titulos: c.titulos, acento: c.acento, tapa: c.tapa });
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

/* ---------- Pinterest: your board of palettes → book palettes ---------- */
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


let fontPick = null;
const esMono = (f) => /mono|code|courier|consol|menlo|typewriter|terminal|fixed|hack|iosevka|lekton|victor|plex mono|sometype|datatype/i.test(f);
function openFontPicker(anchor, current, onPick, tab = null, anchorPop = null) {
  fontPick = { current, onPick, volver: anchorPop, tab: tab || (M.LETRAS_LIBRO.includes(current) ? 'libro' : M.LETRAS_A_MANO.includes(current) ? 'mano' : 'todas') };
  $('#letras-buscar').value = '';
  if (!openPop($('#pop-letras'), anchor)) return;
  renderFontList();
  $('#letras-buscar').focus();
}
// The sample of each font is painted only when its row is seen: so scrolling is smooth even with hundreds
const fontObs = new IntersectionObserver((ents) => {
  for (const e of ents) if (e.isIntersecting) { const m = $('.muestra', e.target); m.style.fontFamily = `'${e.target.dataset.f}', "EB Garamond"`; fontObs.unobserve(e.target); }
}, { root: $('#letras-lista'), rootMargin: '120px' });
function renderFontList() {
  const have = new Set(sysFonts);
  const q = fold($('#letras-buscar').value.trim());
  $$('.letras-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === fontPick.tab));
  let list = fontPick.tab === 'libro' ? M.LETRAS_LIBRO.filter((f) => have.has(f)) : fontPick.tab === 'mano' ? M.LETRAS_A_MANO.filter((f) => have.has(f)) : fontPick.tab === 'mono' ? sysFonts.filter(esMono) : sysFonts;
  if (q) list = (fontPick.tab === 'todas' ? sysFonts : list).filter((f) => fold(f).includes(q));
  const box = $('#letras-lista');
  fontObs.disconnect();
  box.innerHTML = list.length ? list.map((f) => `<button data-f="${esc(f)}" class="${f === fontPick.current ? 'on' : ''}"><span class="muestra">${fontPick.tab === 'mono' ? 'def f(x): return 0 != 1' : say('Once upon a time… who? ñ')}</span><span class="nombre">${esc(f)}</span></button>`).join('')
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
  setEditorFs((state.editorFs || 16) + (e.deltaY < 0 ? 1 : -1));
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
   Ctrl+Z right after puts it back in lower case. Turned off in ⚙ Book (for all of them). */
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
  const antes = linea.replace(/[¿¡"'«“‘(\[*_=]+$/, '');                  // ¿, ¡, quotes, **, ==… when they open
  // starts the line (with its title, list, checkbox, quote or block mark before)
  if (/^\s*(>\s*)*(#{1,6}\s+|—\s*|[-*+•]\s+(\[[ xX]\]\s+)?|\[[ xX]\]\s+|\d+[.)]\s+|[a-z][.)]\s+|:::[a-zñ]+\+?\s+)?$/.test(antes)) {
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
  [say('Novel')]: '« » “ ” ‘ ’ — – … ¿ ¡ ⁂ ❦ ❧ ☙ ✦ ✧ § ¶ † ‡ ° · • ‹ ›',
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

/* ---------- Export: book (PDF), manuscript (PDF) and Word ---------- */
$('#btn-pdf').onclick = (e) => openPop($('#pop-exportar'), e.currentTarget);
$('#pop-exportar').onclick = (e) => { const b = e.target.closest('[data-exp]'); if (!b) return; closePops(); if (b.dataset.exp === 'docx') exportDocx(); else if (b.dataset.exp === 'epub') exportEpub(); else exportPDF(b.dataset.exp); };
async function cargarFotos() {
  const urls = [...new Set([...nb.body.matchAll(/^\s*!\[[^\]]*\]\(([^)\s]+)\)\s*$/gm)].map((m) => imgURL(m[1])))].filter((u) => !ratios.has(u));
  if (!urls.length) return;
  await Promise.all(urls.map((u) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { ratios.set(u, im.naturalWidth / im.naturalHeight || 4 / 3); res(); };
    im.onerror = () => { ratios.set(u, 4 / 3); res(); };
    im.src = u;
  })));
  imgVersion++; repaginar();
}
function avisoGuardado(out, que) {
  const m = $('#status-msg');
  m.className = '';
  m.innerHTML = `${que} ${say('saved:')} ${esc(tilde(out))} · <a href="#" id="open-pdf">${say('open')}</a>`;
  $('#open-pdf').onclick = (ev) => { ev.preventDefault(); api.openPath(out); };
}
// HTML of the manuscript: title, author and words on the first sheet; each chapter on a new sheet; double spaced
function manuscritoHTML() {
  const c = { ...M.config({ ...nb.meta, silabear: 'no', capitular: 'no' }) };
  const ctx = { cfg: c, url: imgURL, ratio: imgRatio };
  const total = totalPalabras(), redondo = total > 1000 ? Math.round(total / 500) * 500 : total;
  let h = `<section class="ms-portada"><div class="ms-dato">${esc(c.autor || '')}</div><div class="ms-dato">${miles(redondo)} ${say('words')}</div>` +
    `<div class="ms-titulo">${esc(nb.name)}</div>${c.subtitulo ? `<div class="ms-sub">${esc(c.subtitulo)}</div>` : ''}<div class="ms-autor">${c.autor ? say('by') + ' ' + esc(c.autor) : ''}</div></section>`;
  const cuenta = {};
  for (const cap of M.capitulos(nb.body)) {
    const cuerpo = M.renderFlujo(cap.lines, { ...ctx, cap, cuenta: { ...cuenta } });
    M.contarBloques(cap.texto, cuenta);
    h += `<section class="ms-cap">${cuerpo}</section>`;
  }
  return h;
}
async function exportPDF(modo = 'libro') {
  if (!nb) { setStatus(say('Open a novel first.')); return; }
  commitEdit(false);
  await saveNow();
  setStatus(modo === 'manuscrito' ? say('Preparing the manuscript…') : say('Preparing the book in PDF…'));
  await cargarFotos();
  const pr = $('#print');
  const c = nb.cfg;
  if (modo === 'manuscrito') {
    pr.style.cssText = '';
    pr.className = 'manuscrito';
    pr.innerHTML = `<style>@page { size: A4; margin: 25mm 25mm 25mm 30mm }</style>` + manuscritoHTML();
  } else {
    pr.className = 'libro-print';
    pr.style.cssText = M.vars(c);
    // on paper, odd pages on the right (spine on the left) and even ones the other way round
    pr.innerHTML = `<style>@page { size: ${c.size.w}mm ${c.size.h}mm; margin: 0 }</style>` +
      (state.pdfTapa !== false ? tapaImpresa() : '') +
      nb.paginas.map((_p, i) => pageHTML(i, i % 2 ? 'izq' : 'der', true)).join('');
  }
  await document.fonts.ready;
  await Promise.all($$('#print img').map((im) => im.decode().catch(() => {})));
  const cabecera = `${nb.meta.autor ? nb.meta.autor + ' — ' : ''}${nb.name}`;
  const out = await guard(() => api.exportPDF({ suggested: nb.name, dir: nb.dir, modo, cabecera }));
  pr.innerHTML = ''; pr.className = ''; pr.style.cssText = '';
  if (out) avisoGuardado(out, modo === 'manuscrito' ? say('Manuscript') : 'PDF');
  else setStatus(say('Export cancelled.'));
}
// The cover as the first sheet of the PDF of the book
function tapaImpresa() {
  const c = nb.cfg;
  return `<div class="hoja imp tapa-imp" style="width:${c.PW}px;height:${c.PH - 1}px">${tapaHTML(nb.meta, nb.name, c.PH - 1, nb.dir)}</div>`;
}
async function exportDocx() {
  if (!nb) return;
  commitEdit(false);
  await saveNow();
  setStatus(say('Preparing the Word file (with LibreOffice)…'));
  await cargarFotos();
  // Word does not understand classes: inline styles and page breaks
  const doc = document.createElement('div');
  doc.innerHTML = manuscritoHTML();
  const P = 'font-family:"Times New Roman";font-size:12pt;line-height:200%;margin:0;';
  $$('.ms-portada', doc).forEach((s) => (s.outerHTML = `<p style="${P}">${esc(nb.meta.autor || '')}</p><p style="${P}">${miles(totalPalabras())} ${say('words')}</p>` +
    `<p style="${P}text-align:center;margin-top:5cm;font-size:16pt;font-weight:bold">${esc(nb.name)}</p>` +
    (nb.meta.subtitulo ? `<p style="${P}text-align:center;font-style:italic">${esc(nb.meta.subtitulo)}</p>` : '') +
    `<p style="${P}text-align:center">${nb.meta.autor ? say('by') + ' ' + esc(nb.meta.autor) : ''}</p>`));
  $$('header.cap-cab', doc).forEach((h) => {
    const num = $('.cap-num', h)?.textContent || '', tit = $('h1', h)?.innerHTML || '', sub = $('.cap-sub', h)?.innerHTML || '';
    h.outerHTML = `<h1 style="page-break-before:always;${P}text-align:center;font-size:14pt;margin-top:3cm">${esc(num)}${num && tit ? '<br>' : ''}${tit}</h1>` +
      (sub ? `<p style="${P}text-align:center;font-style:italic">${sub}</p>` : '') + `<p style="${P}">&nbsp;</p>`;
  });
  $$('p', doc).forEach((p) => {
    if (p.getAttribute('style')) return;
    const primero = p.classList.contains('primero');
    const dlg = p.classList.contains('dialogo');
    p.setAttribute('style', P + (dlg ? 'margin-left:1.9cm;text-indent:-0.65cm;' : primero ? '' : 'text-indent:1.25cm;'));
  });
  $$('.escena', doc).forEach((x) => (x.outerHTML = `<p style="${P}text-align:center">#</p>`));
  $$('.carta, .epigrafe, .centro, .poema', doc).forEach((x) => x.setAttribute('style', 'margin-left:1.25cm;font-style:italic'));
  $$('.salto', doc).forEach((x) => (x.outerHTML = '<p style="page-break-before:always"></p>'));
  $$('.foto img', doc).forEach((im) => im.removeAttribute('style'));
  const html = `<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8"><title>${esc(nb.name)}</title></head><body>${doc.innerHTML.replace(/\u00ad/g, '')}</body></html>`;
  const out = await guard(() => api.exportDocx({ suggested: nb.name, dir: nb.dir, html }));
  if (out) avisoGuardado(out, 'Word'); else setStatus(say('Export cancelled.'));
}

/* ---------- ePub: electronic book (EPUB 3, with contents and cover) ----------
   Each chapter is an XHTML made with the same engine (without soft hyphens: the reader breaks the words itself).
   The cover is drawn on a canvas with the colours and font of the book; if there is a cover photo, the photo is used. */
const xmlEsc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function tapaEpub() {
  const c = nb.cfg, W = 1600, H = 2400;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = c.tapa; g.fillRect(0, 0, W, H);
  const claro = M.luma(c.tapa) >= 0.6, tinta = claro ? '#2a2622' : '#f5efe2';
  g.strokeStyle = c.acento; g.lineWidth = 6; g.strokeRect(110, 110, W - 220, H - 220);
  g.lineWidth = 3; g.strokeRect(135, 135, W - 270, H - 270);
  const fuente = `"${c['letra-titulos']}", "EB Garamond", serif`;
  const lineas = (txt, px, maxW) => {
    g.font = `500 ${px}px ${fuente}`;
    const out = []; let l = '';
    for (const w of String(txt).split(/\s+/)) { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > maxW && l) { out.push(l); l = w; } else l = t; }
    if (l) out.push(l);
    return out;
  };
  let px = 190, ls = lineas(nb.name.toUpperCase(), px, W - 400);
  while ((ls.length > 4 || ls.some((x) => g.measureText(x).width > W - 400)) && px > 70) { px -= 10; ls = lineas(nb.name.toUpperCase(), px, W - 400); }
  g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let y = 620;
  for (const l of ls) { g.font = `500 ${px}px ${fuente}`; g.fillText(l, W / 2, y); y += px * 1.15; }
  if (c.subtitulo) { g.font = `italic 80px ${fuente}`; g.fillText(c.subtitulo, W / 2, y + 60); }
  if (c.autor) { g.font = `500 95px ${fuente}`; g.fillText(c.autor.toUpperCase(), W / 2, H - 330); }
  return cv.toDataURL('image/jpeg', 0.9).split(',')[1];
}
async function exportEpub() {
  if (!nb) return;
  commitEdit(false);
  await saveNow();
  setStatus(say('Preparing the ePub…'));
  await cargarFotos();
  await ensureFont(nb.cfg['letra-titulos']);
  if (!nb.meta['epub-id']) { nb.meta['epub-id'] = (crypto.randomUUID?.() || String(Date.now())); scheduleSave(); }
  const c = M.config({ ...nb.meta, silabear: 'no' });
  const ctx = { cfg: c, url: imgURL, ratio: imgRatio };
  const files = [], fotos = new Map();
  const autor = nb.meta.autor || '';
  // HTML of the engine → valid XHTML; photos go to images/
  const aXHTML = (html) => {
    const d = document.createElement('div');
    d.innerHTML = html.replace(/\u00ad/g, '');
    $$('.ancla', d).forEach((x) => x.remove());
    $$('.salto', d).forEach((x) => { x.removeAttribute('data-l'); x.setAttribute('style', 'page-break-before:always'); });
    $$('[data-l]', d).forEach((x) => x.removeAttribute('data-l'));
    $$('.foto', d).forEach((x) => x.removeAttribute('style'));
    $$('img', d).forEach((im) => {
      let ruta = '';
      try { ruta = decodeURIComponent(new URL(im.getAttribute('src')).pathname); } catch { /* go on */ }
      if (!fotos.has(ruta)) fotos.set(ruta, `images/foto${fotos.size + 1}${(ruta.match(/\.\w+$/) || ['.jpg'])[0].toLowerCase()}`);
      im.setAttribute('src', fotos.get(ruta)); im.removeAttribute('style'); im.removeAttribute('draggable');
      im.setAttribute('alt', im.closest('figure')?.querySelector('figcaption')?.textContent || '');
    });
    return [...d.childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('\n')
      .replace(/ xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, '');
  };
  const pagina = (titulo, cuerpo, clase = '') => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${LANG}" lang="${LANG}">\n<head><meta charset="utf-8"/><title>${xmlEsc(titulo)}</title><link rel="stylesheet" type="text/css" href="estilo.css"/></head>\n<body${clase ? ` class="${clase}"` : ''}>\n${cuerpo}\n</body>\n</html>\n`;
  // cover
  const fotoTapa = nb.meta.portada ? (nb.meta.portada.startsWith('/') ? nb.meta.portada : nb.dir + '/' + nb.meta.portada) : '';
  const tapaArchivo = fotoTapa ? 'images/tapa' + (fotoTapa.match(/\.\w+$/) || ['.jpg'])[0].toLowerCase() : 'images/tapa.jpg';
  files.push(fotoTapa ? { path: 'OEBPS/' + tapaArchivo, from: fotoTapa } : { path: 'OEBPS/' + tapaArchivo, data: tapaEpub() });
  const spine = [], toc = [];
  const add = (id, archivo, titulo, cuerpo, clase, enIndice = true) => {
    files.push({ path: 'OEBPS/' + archivo, text: pagina(titulo, cuerpo, clase) });
    spine.push({ id, archivo });
    if (enIndice) toc.push({ archivo, titulo });
  };
  add('tapa', 'tapa.xhtml', say('Cover'), `<div class="tapa"><img src="${tapaArchivo}" alt="${xmlEsc(nb.name)}"/></div>`, 'sin-margen', false);
  const anio = (nb.meta.creada || hoy()).slice(0, 4);
  add('portadilla', 'portadilla.xhtml', nb.name, `<section class="portadilla" epub:type="titlepage"><h1 class="pt-titulo">${xmlEsc(nb.name)}</h1>` +
    (nb.meta.subtitulo ? `<p class="pt-sub">${xmlEsc(nb.meta.subtitulo)}</p>` : '') + `<p class="pt-orn">❦</p><p class="pt-autor">${xmlEsc(autor)}</p></section>` +
    `<section class="creditos" epub:type="copyright-page"><p>© ${anio}${autor ? ' ' + xmlEsc(autor) : ''}</p><p>${say('All rights reserved.')}</p></section>`, '', false);
  if (nb.meta.dedicatoria) add('dedicatoria', 'dedicatoria.xhtml', say('Dedication'), `<section class="dedicatoria" epub:type="dedication"><p>${xmlEsc(nb.meta.dedicatoria)}</p></section>`, '', false);
  const cuenta = {};
  M.capitulos(nb.body).forEach((cap, k) => {
    const cuerpo = aXHTML(M.renderFlujo(cap.lines, { ...ctx, cap, cuenta: { ...cuenta } }));
    M.contarBloques(cap.texto, cuenta);
    const et = M.plano(M.etiquetaCap(cap, c['numero-capitulo'])), tit = M.plano(cap.titulo);
    const nombre = [et, tit].filter(Boolean).join('. ') || (k ? `${say('Part')} ${k + 1}` : say('Start'));
    const n = String(k + 1).padStart(3, '0');
    add('cap' + n, `cap${n}.xhtml`, nombre, `<section epub:type="chapter">\n${cuerpo}\n</section>`);
  });
  for (const [ruta, archivo] of fotos) files.push({ path: 'OEBPS/' + archivo, from: ruta });
  const css = `body { font-family: "${c.letra}", "EB Garamond", Georgia, serif; line-height: ${c.lh}; margin: 0 4%; }
p { margin: 0; text-indent: ${parseFloat(c.sangria) || 1.2}em; text-align: ${c.justificar !== 'no' ? 'justify' : 'left'}; orphans: 2; widows: 2; }
p.primero { text-indent: 0; }
p + p { margin-top: ${((parseFloat(c['espacio-parrafos']) || 0) * c.lh).toFixed(2)}em; }
p.dialogo + p.dialogo { margin-top: 0; }
p.dialogo { margin-left: ${(parseFloat(c.sangria) || 1.2) + 1}em; text-indent: -1em; }
.raya-dl { display: inline-block; width: 1em; text-indent: 0; }
${c.capitular !== 'no' ? 'p.capitular::first-letter { float: left; font-size: 3.1em; line-height: .85; margin: .05em .08em 0 0; font-style: normal; } p.capitular { min-height: 2.6em; } p.capitular + p { clear: left; }' : ''}
.cap-cab { text-align: center; margin: 3em 0 2em; page-break-after: avoid; }
.cap-num { font-variant: small-caps; letter-spacing: .14em; font-size: 1.05em; }
.cap-cab h1 { font-family: "${c['letra-titulos']}", serif; font-style: italic; font-weight: normal; font-size: 1.9em; margin: .3em 0 0; line-height: 1.2; }
.cap-sub { font-style: italic; margin-top: .4em; }
.cap-orn { width: 2.5em; margin: 1em auto 0; border-top: 1px solid ${c.acento}; }
h2, h3 { text-align: center; font-weight: 600; font-size: 1.1em; margin: 1.2em 0 .6em; }
h3 { font-style: italic; font-weight: normal; }
.escena { text-align: center; margin: 1em 0; letter-spacing: .3em; }
.carta { margin: .8em 1.6em; font-style: italic; }
.carta p { text-indent: 0; }
.epigrafe { margin: 0 0 2em 30%; text-align: right; font-size: .92em; }
.epigrafe p { text-indent: 0; text-align: right; font-style: italic; }
.ep-autor { font-variant: small-caps; }
.ep-autor:before { content: "— "; }
.centro, .poema { margin: .8em 0; }
.centro p { text-align: center; text-indent: 0; }
.poema { margin-left: 15%; font-style: italic; }
.poema p { text-align: left; text-indent: 0; }
.ct-tit { text-align: center; font-variant: small-caps; }
.foto { margin: 1em 0; text-align: center; page-break-inside: avoid; }
.foto img { max-width: 100%; max-height: 90vh; }
.foto figcaption { font-style: italic; font-size: .85em; }
.vineta, .tarea { text-indent: 0; margin-left: 1.2em; }
.bola { margin-right: .4em; }
.importante, .bloque { margin: .8em 0; padding: .4em .8em; border: 1px dashed ${c.acento}; }
.portadilla { text-align: center; margin-top: 25%; }
.pt-titulo { font-family: "${c['letra-titulos']}", serif; font-weight: normal; font-variant: small-caps; font-size: 2em; }
.pt-sub { font-style: italic; text-indent: 0; text-align: center; }
.pt-orn, .pt-autor { text-align: center; text-indent: 0; margin-top: 2em; }
.pt-autor { font-variant: small-caps; letter-spacing: .08em; font-size: 1.2em; }
.creditos { page-break-before: always; margin-top: 60%; text-align: center; font-size: .85em; }
.creditos p, .dedicatoria p { text-indent: 0; text-align: center; }
.dedicatoria { margin-top: 30%; }
.dedicatoria p { text-align: right; font-style: italic; }
body.sin-margen { margin: 0; padding: 0; text-align: center; }
.tapa img { max-width: 100%; max-height: 100vh; }
`;
  files.push({ path: 'OEBPS/estilo.css', text: css });
  files.push({ path: 'META-INF/container.xml', text: `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n` });
  const tipo = (f) => ({ '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' }[(f.match(/\.\w+$/) || [''])[0]] || 'image/jpeg');
  const imagenes = [tapaArchivo, ...fotos.values()];
  const modificado = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  files.push({ path: 'OEBPS/content.opf', text: `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="${LANG}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="uid">urn:uuid:${xmlEsc(nb.meta['epub-id'])}</dc:identifier>
<dc:title>${xmlEsc(nb.name)}</dc:title>
${autor ? `<dc:creator>${xmlEsc(autor)}</dc:creator>` : ''}
<dc:language>${LANG}</dc:language>
<dc:date>${anio}</dc:date>
<meta property="dcterms:modified">${modificado}</meta>
<meta name="cover" content="img0"/>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="css" href="estilo.css" media-type="text/css"/>
${imagenes.map((f, k) => `<item id="img${k}" href="${xmlEsc(f)}" media-type="${tipo(f)}"${k ? '' : ' properties="cover-image"'}/>`).join('\n')}
${spine.map((x) => `<item id="${x.id}" href="${x.archivo}" media-type="application/xhtml+xml"/>`).join('\n')}
</manifest>
<spine toc="ncx">
${spine.map((x) => `<itemref idref="${x.id}"/>`).join('\n')}
</spine>
</package>
` });
  files.push({ path: 'OEBPS/nav.xhtml', text: pagina(say('Contents'), `<nav epub:type="toc" id="toc"><h1>${say('Contents')}</h1><ol>\n${toc.map((t) => `<li><a href="${t.archivo}">${xmlEsc(t.titulo)}</a></li>`).join('\n')}\n</ol></nav>\n<nav epub:type="landmarks" hidden="hidden"><ol><li><a epub:type="cover" href="tapa.xhtml">${say('Cover')}</a></li><li><a epub:type="bodymatter" href="${toc[0]?.archivo || 'portadilla.xhtml'}">${say('Start¦2')}</a></li></ol></nav>`) });
  files.push({ path: 'OEBPS/toc.ncx', text: `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="urn:uuid:${xmlEsc(nb.meta['epub-id'])}"/></head>
<docTitle><text>${xmlEsc(nb.name)}</text></docTitle><navMap>
${toc.map((t, k) => `<navPoint id="n${k + 1}" playOrder="${k + 1}"><navLabel><text>${xmlEsc(t.titulo)}</text></navLabel><content src="${t.archivo}"/></navPoint>`).join('\n')}
</navMap></ncx>
` });
  const out = await guard(() => api.exportEpub({ suggested: nb.name, dir: nb.dir, files }));
  if (out) avisoGuardado(out, 'ePub'); else setStatus(say('Export cancelled.'));
}

/* ---------- Fonts: automatic size and finder ---------- */
// Each font has a different size at the same body: its x-height is measured and matched to that of EB Garamond
const medidas = new Map();
async function xHeight(f) {
  await document.fonts.load(`80px "${f}"`).catch(() => {});
  const ctx = (xHeight.c ||= document.createElement('canvas').getContext('2d'));
  ctx.font = `100px "${f}", "EB Garamond"`;
  return ctx.measureText('xxuvnmao').actualBoundingBoxAscent || 45;
}
async function ensureFont(f) {
  if (!f || medidas.has(f)) return;
  medidas.set(f, true);
  await document.fonts.load(`20px "${f}"`).catch(() => {});
  await document.fonts.load(`italic 20px "${f}"`).catch(() => {});
  if (M.ESCALA_FUENTE[f]) return;
  const ref = await xHeight('EB Garamond'), xh = await xHeight(f);
  M.setAutoEscala(f, Math.max(0.72, Math.min(1.3, (ref * M.ESCALA_FUENTE['EB Garamond']) / xh)));
}

/* ---------- Others: tables, formulas and code ---------- */
const ESTILOS_CODIGO = { libreta: say('Soft background'), invertido: say('Inverted (dark)'), recuadro: say('Box'), 'sin-fondo': say('No background') };
function syncCodigo() {
  const c = { ...M.DEFAULTS, ...nb.meta };
  for (const [k, id] of [['codigo-linea', '#c-linea-f'], ['codigo-bloque', '#c-bloque-f']]) { $(id).textContent = c[k]; $(id).style.fontFamily = `'${c[k]}', monospace`; }
  const xl = parseFloat(c['escala-codigo-linea']) || 1, xb = parseFloat(c['escala-codigo-bloque']) || 1;
  $('#c-linea-x').value = xl; $('#c-linea-v').textContent = Math.round(xl * 100) + '%';
  $('#c-bloque-x').value = xb; $('#c-bloque-v').textContent = Math.round(xb * 100) + '%';
  chips($('#c-estilo'), ESTILOS_CODIGO, c['estilo-codigo'], (v) => setMeta('estilo-codigo', v));
  $('#c-colorear').checked = c['colorear-codigo'] !== 'no';
  chk('#a-ajtablas', 'ajustar-tablas');
}
$('#btn-codigo').onclick = (e) => { syncCodigo(); openPop($('#pop-codigo'), e.currentTarget); };
for (const [k, id] of [['codigo-linea', '#c-linea-f'], ['codigo-bloque', '#c-bloque-f']]) {
  $(id).onclick = () => openFontPicker($('#btn-codigo'), nb.meta[k] || M.DEFAULTS[k], (f) => { setMeta(k, f); }, 'mono');
}
$('#c-linea-x').oninput = (e) => { $('#c-linea-v').textContent = Math.round(e.target.value * 100) + '%'; setMeta('escala-codigo-linea', e.target.value); };
$('#c-bloque-x').oninput = (e) => { $('#c-bloque-v').textContent = Math.round(e.target.value * 100) + '%'; setMeta('escala-codigo-bloque', e.target.value); };
$('#c-colorear').onchange = (e) => setMeta('colorear-codigo', e.target.checked ? 'si' : 'no');

/* ---------- Insert ---------- */
const PLANTILLAS = {
  escena: '***',
  dialogo: '—',
  epigrafe: say(":::epigrafe Author of the quote\n“A quote that opens the chapter.”\n:::"),
  carta: say("> Dear…\n> \n> Yours,"),
  centro: say(":::centro\nCentred text\n:::"),
  poema: say(":::poema Title\nFirst line\nSecond line\n:::"),
  salto: '%% salto %%',
  'nota-oculta': say('%% Note: … %%'),
  formula: '$$ \\frac{a}{b} = \\sqrt{x^2 + y^2} $$',
  'formula-linea': '$E = mc^2$',
  codigo: say("```\ntext\n```"),
  casillas: say("[ ] task\n[ ] another task"),
  lista: say("* idea\n* another idea"),
  numerada: say("1. first\n2. second"),
  recuadro: say('!! important'),
  mapa: say(":::mapa Main topic\n- Idea 1\n  - detail\n- Idea 2\n- Idea 3\n:::"),
  arbol: say(":::arbol Family\n- Daughter\n  - Granddaughter\n- Son\n:::"),
  flujov: say(":::flujo\nBeginning\nMiddle\nEnd\n:::"),
  flujoh: say(":::flujoh\nBefore\nDuring\nAfter\n:::"),
  flujoc: say(":::flujoc Cycle\nOne\nTwo\nThree\n:::"),
  quote: say(":::quote Author\n…\n:::"),
  concepto: ':::concepto \n…\n:::',
  definicion: ':::definición \n…\n:::',
  resumen: ':::resumen\n* \n:::',
  pros: ':::pros\n* \n:::',
  contras: ':::contras\n* \n:::',
};
$('#btn-insertar').onclick = (e) => openPop($('#pop-insertar'), e.currentTarget);
// Puts a piece of text at the cursor (blocks, on their own line); sel = piece to leave selected
async function insertSnippet(t, enLinea = false, sel = null) {
  if (!editing) { startEdit(posDeLinea(nb.body, lineaDePagina(cur))); await sleep(30); }
  const ta = edTA();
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
  setStatus(say('Inserted.'));
}
$('#pop-insertar').onclick = async (e) => {
  const b = e.target.closest('[data-ins]');
  if (!b) return;
  if (b.dataset.ins === 'tabla') { openTablaPicker(); return; }
  closePops();
  insertSnippet(PLANTILLAS[b.dataset.ins], b.dataset.ins === 'formula-linea');
};

/* ---------- Keyboard ---------- */
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (e.ctrlKey && e.shiftKey && k === 'l') { e.preventDefault(); toggleTheme(); return; }
  if (e.ctrlKey && e.shiftKey && k === 'g' && nb) { e.preventDefault(); $('#btn-azar').click(); return; }
  if (e.ctrlKey && k === 'e' && nb) { e.preventDefault(); $('#btn-pdf').click(); return; }
  if (e.ctrlKey && !e.shiftKey && e.key === '.' && nb) { e.preventDefault(); toggleEstilo(); return; }
  if (e.ctrlKey && k === 'enter' && nb && !$('#cuaderno').classList.contains('hidden') && !e.target.closest?.('input, textarea, select')) { e.preventDefault(); nuevoCapitulo(); return; }
  if (e.ctrlKey && nb && !$('#cuaderno').classList.contains('hidden')) {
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
  else if (k === 'end') go(nb.paginas.length - 1, false);
  else if (k === 'enter') { e.preventDefault(); startEdit(posDeLinea(nb.body, lineaDePagina(cur))); }
  else if (k === 'v') $('#btn-vista').click();
});
$('#scrim').onclick = () => { if (!$('#dlg-nueva').classList.contains('hidden')) closeDialog(); };

/* ---------- Start ---------- */
async function createExample() {
  const dir = await guard(() => api.libNewFolder({ parent: lib.root, name: say('My novels') }));
  if (!dir) return;
  const E = window.EJEMPLO;
  await crearNovela({ dir, name: E.titulo, autor: E.autor, subtitulo: E.subtitulo, meta: E.meta, texto: E.texto });
}
(async () => {
  state = (await api.loadState()) || {};
  if (state.editorFs) document.documentElement.style.setProperty('--ed-fs', state.editorFs + 'px');
  if (state.panelW) setPanelW(state.panelW, false);
  toggleEstilo(!state.estiloOculto, false);
  applyTheme(state.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  sysFonts = await api.systemFonts().catch(() => []);
  await ensureFont(M.DEFAULTS.letra);
  pinBadge();
  SERIE.refresh(pinState()); if (Date.now() - pinState().lastSync > SEMANA) syncPinterest({ quiet: true });
  await loadLib();
  if (lib && !state.ejemplo && !lib.tree.novelas.length && !lib.tree.folders.length) {
    await createExample();
    state.ejemplo = true; persist();
    await loadLib();
  }
  updateCrumb();
})();

/* ---------- Size of a photo: clicking it opens a control (writes |NN% in its line) ---------- */
let fotoSel = null;   // { l: line in the text }
function ponerTamFoto(tam) {
  if (!fotoSel) return;
  const lines = nb.body.split('\n');
  const m = (lines[fotoSel.l] || '').match(/^(\s*)!\[([^\]]*)\]\(([^)\s]+)\)\s*$/);
  if (!m) return;
  const alt = m[2].replace(/\s*\|\s*\d{1,3}\s*%?\s*$/, '');
  lines[fotoSel.l] = `${m[1]}![${alt}${tam ? `|${tam}%` : ''}](${m[3]})`;
  setBody(lines.join('\n'));
  $('#foto-v').textContent = tam ? tam + ' %' : say('automatic');
}
$('#libro').addEventListener('click', (e) => {
  const f = e.target.closest('.foto');
  const sl = e.target.closest('.slot');
  if (!f || !sl || f.dataset.l == null) return;
  const pg = nb.paginas[+sl.dataset.i];
  if (!pg || pg.t !== 'cap') return;
  fotoSel = { l: nb.caps[pg.c].l0 + +f.dataset.l };
  const m = (nb.body.split('\n')[fotoSel.l] || '').match(/\|\s*(\d{1,3})\s*%?\s*\]/);
  $('#foto-tam').value = m ? +m[1] : 100;
  $('#foto-v').textContent = m ? m[1] + ' %' : say('automatic');
  setTimeout(() => { closePops(); openPop($('#pop-foto'), f.isConnected ? f : sl); }, 60);
});
$('#foto-tam').oninput = debounce((e) => ponerTamFoto(+e.target.value), 120);
$('#foto-auto').onclick = () => { ponerTamFoto(null); $('#foto-tam').value = 100; };

/* ---------- When the fonts finish loading (italics, bold…): measure again ---------- */
let fuentesT = 0;
document.fonts.addEventListener('loadingdone', () => {
  clearTimeout(fuentesT);
  fuentesT = setTimeout(() => { if (nb && !flipping) { fontsVersion++; repaginar(); renderSpread(); } }, 120);
});

/* ---------- Bookmarks ----------
   Long sticky notes that stick out of the page. Each one is a line of the text (%% marcador … %%) and shows in the
   page where that line falls: if the text moves, the bookmark goes with it. */
function marcadores() {
  const out = [];
  nb.body.split('\n').forEach((t, l) => { const m = M.leerMarca(t); if (m) out.push({ ...m, l }); });
  return out;
}
function marcaPos(m, lado, frente, impresa = false) {
  const W = nb.cfg.PW, H = nb.cfg.PH;
  const p = Math.max(0.05, Math.min(0.95, m.pos));
  let st = `--mc:${M.colorMarca(m.color)};`;
  if (m.lado === 'canto') st += `top:${(p * H).toFixed(1)}px;` + (lado === 'der' ? `left:${W - MK_O}px;` : `right:${W - MK_O}px;`);
  else st += `left:${((lado === 'der' ? p : 1 - p) * W).toFixed(1)}px;`;
  const vert = m.lado === 'canto' && [...(m.texto || '')].length > 3;
  const cls = `marca m-${m.lado} ${lado} ${impresa ? 'impresa' : frente ? 'frente' : 'detras'}${vert ? ' vert' : ''}`;
  return { cls, st };
}
function marcaHTML(m, i, lado, frente, impresa = false) {
  const { cls, st } = marcaPos(m, lado, frente, impresa);
  const tit = impresa ? '' : frente ? say('Drag to move it · click to change it') : `${say('Go to page')} ${i + 1}${m.texto ? ' · ' + m.texto : ''}`;
  return `<div class="${cls}" data-i="${i}" data-l="${m.l}" style="${st}"${tit ? ` title="${esc(tit)}"` : ''}><span>${esc(m.texto || '')}</span></div>`;
}
function renderMarcas() {
  const libro = $('#libro');
  if (!nb || !libro) return;
  $$('.marca', libro).forEach((e) => e.remove());
  const slots = $$('.pliego > .slot', libro);
  if (!slots.length) return;
  const vis = slots.map((s) => +s.dataset.i);
  const capas = [];
  for (const m of marcadores()) {
    const i = paginaDeLinea(m.l);
    let sl = slots.find((s) => +s.dataset.i === i);
    const frente = !!sl;
    if (!sl) sl = doble() && i < vis[0] ? slots[0] : slots[slots.length - 1];
    const dist = frente ? 0 : Math.min(...vis.map((v) => Math.abs(v - i)));
    capas.push({ sl, dist, html: marcaHTML(m, i, sl.classList.contains('izq') ? 'izq' : 'der', frente) });
  }
  capas.sort((a, b) => b.dist - a.dist).forEach((c) => c.sl.insertAdjacentHTML('beforeend', c.html));
}
// Changes (or removes, with m = null) the bookmark of line l
function guardarMarca(l, m) {
  const v = nb.body;
  const lines = v.split('\n');
  if (!M.leerMarca(lines[l] || '')) return;
  let sel = null;
  if (editing) {
    const p0 = posDeLinea(v, l), largo = lines[l].length + 1;
    const ajusta = (x) => (m || x <= p0 ? x : Math.max(p0, x - largo));
    sel = selAbs().map(ajusta);
  }
  if (m) lines[l] = M.lineaMarca(m); else lines.splice(l, 1);
  setBody(lines.join('\n'), sel);
}
let mkDrag = null;
$('#libro').addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.marca');
  if (!el || e.button !== 0 || flipping) return;
  e.preventDefault(); e.stopPropagation();
  const l = +el.dataset.l, m = marcadores().find((x) => x.l === l);
  mkDrag = { el, i: +el.dataset.i, l, m, x: e.clientX, y: e.clientY, movido: false, frente: el.classList.contains('frente') };
  try { el.setPointerCapture(e.pointerId); } catch {}
}, true);
$('#libro').addEventListener('pointermove', (e) => {
  const d = mkDrag;
  if (!d || !d.frente || !d.m) return;
  if (!d.movido && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
  if (!d.movido) { d.movido = true; closePops(); }
  const sl = d.el.parentElement, r = sl.getBoundingClientRect(), lado = sl.classList.contains('izq') ? 'izq' : 'der';
  const W = nb.cfg.PW, H = nb.cfg.PH;
  const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
  const dCanto = (lado === 'der' ? 1 - fx : fx) * W, dArr = fy * H, dAb = (1 - fy) * H;
  const m = d.m;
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
  if (d.movido) { guardarMarca(d.l, d.m); return; }
  if (d.frente) abrirMarca(d.l);
  else go(d.i, false);
}, true);
$('#libro').addEventListener('pointercancel', () => { if (mkDrag) { mkDrag = null; renderMarcas(); } });
function abrirMarca(l) {
  const pop = $('#pop-marca');
  const m = marcadores().find((x) => x.l === l);
  if (!m) return;
  const i = paginaDeLinea(l);
  const nombres = Object.entries(M.COLORES_MARCA);
  pop.innerHTML = `<div class="titulo"><b>${say('Bookmark · page')} ${i + 1}</b></div>` +
    `<div class="mk-fila"><span title="${say('Colours that match the palette of this book')}">${say('Book')}</span><div class="swatches mk-color" data-fila="libro"></div></div>` +
    `<div class="mk-fila"><span>${say('Classic')}</span><div class="swatches mk-color" data-fila="clasicos"></div></div>` +
    `<div class="mk-fila"><span>${say('Edge')}</span><div class="chips" id="mk-lado"></div></div>` +
    `<input type="text" id="mk-texto" maxlength="16" placeholder="${say('Blank, a few letters or a symbol')}" value="${esc(m.texto || '')}">` +
    `<div class="mk-simbolos">${SIMBOLOS_MARCA.map((s) => `<button data-s="${esc(s)}" title="${say('Put')} ${esc(s)}">${esc(s)}</button>`).join('')}</div>` +
    `<div class="mk-acciones"><button id="mk-blanco">${say('Blank')}</button><button id="mk-quitar" class="peligro">${say('Remove bookmark')}</button></div>`;
  const aplicar = debounce(() => guardarMarca(l, m), 60);
  const filas = { libro: coloresMarcaLibreta(), clasicos: nombres.map(([, c]) => c) };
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
  $('#mk-quitar', pop).onclick = () => { closePops(); guardarMarca(l, null); };
  const el = $(`.marca.frente[data-l="${l}"]`);
  if (!el) return;
  closePops();
  openPop(pop, el);
  inp.focus(); inp.select();
}
// New bookmark in the page in view: a line right before the first paragraph that starts in it
$('#btn-marca').onclick = () => {
  if (!nb) return;
  const i = editing ? paginaDeLinea(lineaDePos(nb.body, selAbs()[0]), selAbs()[0]) : cur;
  const pg = nb.paginas[i];
  if (!pg || pg.t !== 'cap') { setStatus(say('Bookmarks go on the pages of the text.'), true); return; }
  const todas = marcadores();
  const ocupadas = todas.filter((m) => m.lado === 'canto').map((m) => m.pos);
  let pos = 0.12;
  for (let t = 0.12; t <= 0.9; t += 0.09) if (ocupadas.every((o) => Math.abs(o - t) > 0.06)) { pos = t; break; }
  const libro = coloresMarcaLibreta().slice(0, -1);
  const usados = new Set(todas.map((m) => M.colorMarca(m.color).toLowerCase()));
  const color = libro.find((c) => !usados.has(c)) || libro[todas.length % libro.length] || 'amarillo';
  const lines = nb.body.split('\n');
  let l = lineaDePagina(i);
  if (/^#\s/.test(lines[l] || '')) {   // first page of the chapter: the bookmark goes after its title (and subtitle), not in the previous one
    l++;
    while (l < lines.length && (!lines[l].trim() || /^##\s/.test(lines[l]))) l++;
  }
  lines.splice(l, 0, M.lineaMarca({ lado: 'canto', pos, color, texto: '' }));
  let sel = null;
  if (editing) { const p0 = posDeLinea(nb.body, l), d = (x) => (x >= p0 ? x + lines[l].length + 1 : x); sel = selAbs().map(d); }
  setBody(lines.join('\n'), sel);
  if (!spreadOf(cur).includes(i)) { cur = i; renderSpread(); }
  abrirMarca(l);
  setStatus(say('Bookmark set: drag it along the edge of the page; click to change its colour or write on it.'));
};

/* ---------- Synonyms (right click in the panel; main.js builds the menu) ---------- */
// the word under the cursor or selected in the panel: { palabra, a, b } or null
function palabraMenu() {
  const ta = edTA();
  if (!ta || document.activeElement !== ta) return null;
  const v = ta.value, L = /[\p{L}\p{M}]/u;
  let a = ta.selectionStart, b = ta.selectionEnd;
  if (a === b) { while (a > 0 && L.test(v[a - 1])) a--; while (b < v.length && L.test(v[b])) b++; }
  const palabra = v.slice(a, b);
  return palabra && /^[\p{L}\p{M}]+$/u.test(palabra) ? { palabra, a, b } : null;
}
// changes that piece for the synonym (can be undone: Ctrl+Z)
function cambiarPalabra(a, b, nueva) {
  const ta = edTA();
  ta.focus(); ta.setSelectionRange(a, b);
  if (!document.execCommand('insertText', false, nueva)) { ta.setRangeText(nueva, a, b, 'end'); ta.dispatchEvent(new Event('input')); }
}

/* ---------- Autocorrection of clear mistakes (Spanish) ----------
   When a word ends (space, Enter or punctuation), if the spell checker rejects it and one of its suggestions is
   an unmistakable fix, it is changed: missing accent (cancion → canción), two consecutive letters swapped
   (qeu → que), a repeated letter (mañanna → mañana) or a missing letter in words of 4 or more (aunqe → aunque).
   Backspace right after leaves the word as it was
   (and it is not touched again in this session). In words with a capital (names) only the accent is fixed. */
const autocorrActiva = () => (state.autocorregir ?? LANG === 'es');
let ultimaCorr = null;            // { ta, a, orig, nueva, pos }
const noCorregir = new Set();     // those undone with Backspace
const sinTildes = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
function arregloClaro(w, sug) {
  const lw = w.toLowerCase(), ls = sug.toLowerCase();
  if (ls === lw || /\s/.test(sug)) return false;
  if (sinTildes(ls) === sinTildes(lw) && ls.length === lw.length) return 'tilde';
  if (w[0] !== lw[0]) return false;     // with a capital, only accents
  if (lw.length < 3) return false;
  if (ls.length === lw.length) {        // two consecutive letters swapped
    const d = [...lw].map((c, i) => (c !== ls[i] ? i : -1)).filter((i) => i >= 0);
    if (d.length === 2 && d[1] === d[0] + 1 && lw[d[0]] === ls[d[1]] && lw[d[1]] === ls[d[0]]) return 'orden';
  }
  if (ls.length === lw.length - 1) {    // an extra repeated letter
    for (let i = 1; i < lw.length; i++) if (lw[i] === lw[i - 1] && lw.slice(0, i) + lw.slice(i + 1) === ls) return 'doble';
  }
  if (ls.length === lw.length + 1 && lw.length >= 4) {   // a missing letter (aunqe → aunque)
    for (let i = 1; i < ls.length; i++) if (ls.slice(0, i) + ls.slice(i + 1) === lw) return 'falta';
  }
  return false;
}
function autoCorregir(e, ta, v, s, en) {
  if (!autocorrActiva() || !window.api.malEscrita || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || s !== en) return false;
  if (!(e.key === ' ' || e.key === 'Enter' || /^[.,;:!?)»”…]$/.test(e.key))) return false;
  const m = v.slice(0, s).match(/[\p{L}\p{M}]+$/u);
  if (!m) return false;
  const w = m[0], a = s - w.length;
  if (/[\p{L}\p{N}_'’@/\\-]/u.test(v[a - 1] || '') || w.length < 2 || noCorregir.has(w) || enCodigo(v, s)) return false;
  if (w === w.toUpperCase() && w.length > 1) return false;     // ACRONYMS or shouting
  if (!window.api.malEscrita(w)) return false;
  const sugs = window.api.sugerencias(w).slice(0, 4);
  const claros = sugs.filter((x) => arregloClaro(w, x));
  if (!claros.length) return false;
  // if there is more than one different clear fix, it is not clear
  if (new Set(claros.map((x) => x.toLowerCase())).size > 1) return false;
  let nueva = claros[0];
  if (w[0] !== w[0].toLowerCase()) nueva = nueva[0].toUpperCase() + nueva.slice(1);
  const set = (val, x) => { ta.value = val; ta.setSelectionRange(x, x); ta.dispatchEvent(new Event('input')); };
  teclear(ta, a, s, nueva, set);
  ultimaCorr = { ta, a, orig: w, nueva, pos: a + nueva.length + 1 };
  return true;
}
function deshacerCorr(e, ta, v, s, en) {
  const u = ultimaCorr;
  if (!u) return false;
  if (e.key !== 'Backspace' || e.ctrlKey || e.altKey) {
    if (!(e.key === ' ' || e.key === 'Enter' || /^[.,;:!?)»”…]$/.test(e.key)) || s !== u.pos - 1) ultimaCorr = null;
    return false;
  }
  ultimaCorr = null;
  if (u.ta !== ta || s !== en || s !== u.pos || v.slice(u.a, u.a + u.nueva.length) !== u.nueva) return false;
  e.preventDefault();
  noCorregir.add(u.orig);
  const set = (val, x) => { ta.value = val; ta.setSelectionRange(x, x); ta.dispatchEvent(new Event('input')); };
  teclear(ta, u.a, u.a + u.nueva.length, u.orig, set);
  ta.setSelectionRange(u.pos - u.nueva.length + u.orig.length, u.pos - u.nueva.length + u.orig.length);
  return true;
}

/* ---------- Names of characters with a capital ----------
   rosa → Rosa when the word ends. Names: those of the settings («personajes: Rosa, Luz») and those detected
   (words that have a capital in the middle of a sentence, never in lower case, and are not in the dictionary). */
const nombresActiva = () => state.nombres !== false;
let cacheNombres = null;   // { file, t, auto:Set, mapa:Map lower case → Name }
function nombresNovela(fresco = false) {
  if (!nb) return { auto: new Set(), mapa: new Map() };
  if (!fresco && cacheNombres && cacheNombres.file === nb.file && cacheNombres.lista === (nb.meta.personajes || '') && Date.now() - cacheNombres.t < 60000) return cacheNombres;
  const may = new Map(), min = new Map();
  const re = /[\p{L}\p{M}]+/gu, txt = nb.body;
  let m;
  while ((m = re.exec(txt))) {
    const w = m[0];
    if (w.length < 2) continue;
    if (/^\p{Ll}/u.test(w)) { min.set(w, (min.get(w) || 0) + 1); continue; }
    if (!/^\p{Lu}[\p{Ll}\p{M}]+$/u.test(w)) continue;
    // middle of a sentence? what comes before (skipping spaces, quotes and dashes) is not the end of a sentence or the start of a line
    let i = m.index - 1;
    while (i >= 0 && /[ \t«“"'(—–*_¿¡-]/.test(txt[i])) i--;
    if (i < 0 || /[.!?…:\n#>]/.test(txt[i])) continue;
    may.set(w, (may.get(w) || 0) + 1);
  }
  const auto = new Set();
  for (const [w, n] of may) {
    const l = w.toLowerCase();
    if (n < 2 || (min.get(l) || 0) > n / 10) continue;
    if (window.api.malEscrita && !window.api.malEscrita(l)) continue;   // it is a normal word (Luz → luz)
    auto.add(w);
  }
  const mapa = new Map();
  const poner = (w) => { w = w.trim(); if (w && /^[\p{L}\p{M}]+$/u.test(w)) { mapa.set(w.toLowerCase(), w); const st = sinTildes(w.toLowerCase()); if (!mapa.has(st)) mapa.set(st, w); } };
  auto.forEach(poner);
  (nb.meta.personajes || '').split(/[,;]/).forEach((w) => { const x = w.trim(); if (x) poner(x[0].toUpperCase() + x.slice(1)); });
  cacheNombres = { file: nb.file, t: Date.now(), lista: nb.meta.personajes || '', auto, mapa };
  return cacheNombres;
}
function autoNombre(e, ta, v, s, en) {
  if (!nombresActiva() || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || s !== en) return false;
  if (!(e.key === ' ' || e.key === 'Enter' || /^[.,;:!?)»”…]$/.test(e.key))) return false;
  const m = v.slice(0, s).match(/[\p{L}\p{M}]+$/u);
  if (!m) return false;
  const w = m[0], a = s - w.length;
  if (w !== w.toLowerCase() || /[\p{L}\p{N}_'’@/\\-]/u.test(v[a - 1] || '') || noCorregir.has(w) || enCodigo(v, s)) return false;
  const nombre = nombresNovela().mapa.get(w);
  if (!nombre || nombre === w) return false;
  const set = (val, x) => { ta.value = val; ta.setSelectionRange(x, x); ta.dispatchEvent(new Event('input')); };
  teclear(ta, a, s, nombre, set);
  ultimaCorr = { ta, a, orig: w, nueva: nombre, pos: a + nombre.length + 1 };
  return true;
}
