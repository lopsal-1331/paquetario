// PDF reader: highlights with notes, and coloured markers that stick out of the page (as in Libretario)
import * as pdfjs from './node_modules/pdfjs-dist/build/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('./node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
const base = new URL('./node_modules/pdfjs-dist/', import.meta.url).href, box = $('#viewer'), holder = $('#pages'), pop = $('#pop');
const load = (data) => pdfjs.getDocument({ data, cMapUrl: base + 'cmaps/', cMapPacked: true, standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', isEvalSupported: false }).promise;
const COLOURS = ['#ffd84d', '#9be28a', '#8fcbff', '#ffa8c5', '#ffb36b'], SYMBOLS = ['★', '!', '?', '✓', '♥', '∑'];
let doc = null, pages = [], paper = null, scale = 1, zoom = 0, turn = 0;
const colours = () => [...new Set([...COLOURS, ...(state.tags || [])])];

async function open(r) {
  const n = ++turn, d = await load(await api.pdfRead(r.key)); if (n !== turn) return d.destroy(); doc?.destroy(); doc = d; paper = r; r.marks ||= []; if (!r.status || r.status === 'toread') { r.status = 'reading'; guard(saveLib); }
  $('#reader').hidden = false; holder.innerHTML = ''; seen.clear(); zoom = 0; pages = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 1 }), el = document.createElement('div'); if (n !== turn) return; el.className = 'page'; el.dataset.n = i; el.innerHTML = '<canvas></canvas><div class="textLayer"></div><div class="over"></div>'; holder.append(el); pages.push({ p, w: v.width, h: v.height, el }); watch.observe(el); }
  $('#rbar').innerHTML = `<button id="r-back">‹ ${t('back')}</button><span id="r-title"></span><span id="r-n"></span><button id="r-minus" aria-label="−">−</button><button id="r-plus" aria-label="+">+</button><button id="r-mark" class="primary">＋ ${t('marker')}</button>`; $('#r-title').textContent = r.title;
  $('#r-back').onclick = close; $('#r-minus').onclick = () => setZoom(scale / 1.15); $('#r-plus').onclick = () => setZoom(scale * 1.15); $('#r-mark').onclick = () => { const m = { id: newId(), kind: 'marker', page: current(), side: 'edge', pos: 0.12 + (r.marks.filter((x) => x.kind === 'marker').length * 0.11) % 0.8, color: colours()[r.marks.length % colours().length], label: '' }; r.marks.push(m); keep(); $(`.marker[data-m="${m.id}"]`)?.scrollIntoView({ block: 'nearest' }); edit(m, $(`.marker[data-m="${m.id}"]`)); };
  measure(); box.scrollTop = 0; count(); await paintSeen(); drawMarks();
}
function close() { turn++; doc?.destroy(); doc = null; pages = []; holder.innerHTML = ''; pop.hidden = true; $('#reader').hidden = true; draw(); }
const current = () => { const c = box.getBoundingClientRect(), i = pages.findIndex((x) => x.el.getBoundingClientRect().bottom > c.top + c.height * 0.4); return i < 0 ? pages.length : i + 1; };
const count = () => { const e = $('#r-n'); if (e) e.textContent = `${current()} / ${pages.length}`; }, go = (n) => pages[n - 1]?.el.scrollIntoView({ block: 'start' });
function measure() { scale = zoom || Math.min(1.9, (box.clientWidth - 110) / Math.max(1, ...pages.map((x) => x.w))); for (const k of ['--scale-factor', '--total-scale-factor']) holder.style.setProperty(k, scale); for (const x of pages) { x.el.style.width = x.w * scale + 'px'; x.el.style.height = x.h * scale + 'px'; } }
function setZoom(z) { const r = (box.scrollTop + box.clientHeight / 2) / box.scrollHeight; zoom = Math.max(0.4, Math.min(4, z)); measure(); box.scrollTop = r * box.scrollHeight - box.clientHeight / 2; soon(); }
const seen = new Set(), watch = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); soon(); }, { root: box, rootMargin: '500px 0px' });
let timer; const soon = () => { clearTimeout(timer); timer = setTimeout(paintSeen, 60); }, paintSeen = () => Promise.all((seen.size ? pages.filter((x) => seen.has(x.el)) : pages.slice(0, 2)).map(paint));
async function paint(x) {
  const s = scale; if (x.done === s || x.doing === s) return; x.doing = s; const v = x.p.getViewport({ scale: s * Math.min(3, devicePixelRatio || 1) }), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
  try { await x.p.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: v }).promise; const tl = document.createElement('div'); tl.className = 'textLayer'; await new pdfjs.TextLayer({ textContentSource: x.p.streamTextContent(), container: tl, viewport: x.p.getViewport({ scale: s }) }).render(); if (s !== scale || !pages.includes(x)) return; $('canvas', x.el).replaceWith(c); $('.textLayer', x.el).replaceWith(tl); x.done = s; } catch { /* closed or zoomed meanwhile */ } finally { if (x.doing === s) x.doing = 0; }
}
const colour = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : COLOURS[0]), keep = () => { drawMarks(); later(); };
function place(m) { const p = Math.max(0.03, Math.min(0.97, m.pos)) * 100; return m.side === 'edge' ? `top:${p}%` : `left:${p}%`; }
function drawMarks() {
  for (const x of pages) $('.over', x.el).innerHTML = paper.marks.filter((m) => m.page === +x.el.dataset.n).map((m) => (m.kind === 'marker' ? `<button class="marker ${m.side}" data-m="${m.id}" style="${place(m)};--c:${colour(m.color)}" aria-label="${t('marker')} ${esc(m.label)}">${esc(m.label)}</button>` : m.rects.map((r) => `<i class="hi" data-m="${m.id}" title="${esc(m.note || '')}" style="left:${+r[0]}%;top:${+r[1]}%;width:${+r[2]}%;height:${+r[3]}%;background:${colour(m.color)}"></i>`).join(''))).join('');
  $('#rail').innerHTML = paper.marks.filter((m) => m.kind === 'marker').sort((a, b) => a.page - b.page || a.pos - b.pos).map((m) => `<button data-rail="${+m.page}" style="--c:${colour(m.color)}" title="p. ${+m.page}">${esc(m.label || m.page)}</button>`).join('');
}
$('#rail').onclick = (e) => { const b = e.target.closest('[data-rail]'); if (b) go(+b.dataset.rail); };
function near(el) { pop.hidden = false; const r = el.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 12)) + 'px'; pop.style.top = Math.max(8, Math.min(r.bottom + 8, innerHeight - pop.offsetHeight - 12)) + 'px'; }
function edit(m, el) {
  const mk = m.kind === 'marker'; pop.innerHTML = `<div class="row wrap">${colours().map((c) => `<button class="sw" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}<input type="color" value="${colour(m.color)}"></div>${mk ? `<div class="row">${SYMBOLS.map((s) => `<button data-s="${s}">${s}</button>`).join('')}</div>` : ''}<input class="txt" maxlength="${mk ? 16 : 2000}" placeholder="${t(mk ? 'text' : 'note')}" value="${esc(mk ? m.label : m.note || '')}"><button class="ghost" data-x>${t('quit')}</button>`; near(el);
  $('.txt', pop).oninput = (e) => { m[mk ? 'label' : 'note'] = e.target.value; keep(); }; $('[type=color]', pop).oninput = (e) => { m.color = e.target.value; keep(); };
  pop.onclick = (e) => { const d = e.target.dataset; if (d.c) m.color = d.c; else if (d.s) { m.label = d.s; $('.txt', pop).value = d.s; } else if (d.x !== undefined) { paper.marks.splice(paper.marks.indexOf(m), 1); pop.hidden = true; } else return; keep(); }; $('.txt', pop).focus();
}
// Selected text → rectangles in % of the page, so they survive any zoom
function selection() {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return []; const by = new Map(); for (const r of s.getRangeAt(0).getClientRects()) { if (r.width < 1 || r.height < 2) continue; const x = pages.find((p) => { const q = p.el.getBoundingClientRect(); return r.left >= q.left - 1 && r.right <= q.right + 1 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1; }); if (!x) continue; const q = x.el.getBoundingClientRect(), v = [(r.left - q.left) / q.width, (r.top - q.top) / q.height, r.width / q.width, r.height / q.height].map((n) => +(n * 100).toFixed(3)); if (v[2] > 98 && v[3] > 20) continue; const l = by.get(x) || by.set(x, []).get(x); if (!l.some((o) => Math.abs(o[0] - v[0]) < 0.2 && Math.abs(o[1] - v[1]) < 0.4 && Math.abs(o[2] - v[2]) < 0.2)) l.push(v); }
  return [...by].map(([x, rects], i) => ({ page: +x.el.dataset.n, rects, text: i ? '' : s.toString().replace(/-\n/g, '').replace(/\s+/g, ' ').trim().slice(0, 2000) }));
}
function highlight(color) { const made = selection().map((s) => ({ id: newId(), kind: 'highlight', color, note: '', ...s })); paper.marks.push(...made); getSelection().removeAllRanges(); keep(); return made; }
let drag = null;
box.addEventListener('pointerdown', (e) => { pop.hidden = true; const b = e.target.closest('.marker'); if (!b) return; e.preventDefault(); drag = { b, m: paper.marks.find((m) => m.id === b.dataset.m), x: e.clientX, y: e.clientY }; b.setPointerCapture(e.pointerId); });
box.addEventListener('pointermove', (e) => { if (!drag || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4)) return; drag.moved = true; const q = drag.b.closest('.page').getBoundingClientRect(), fx = (e.clientX - q.left) / q.width, fy = (e.clientY - q.top) / q.height, m = drag.m, right = (1 - fx) * q.width, top = fy * q.height, low = (1 - fy) * q.height; m.side = right <= Math.min(top, low) ? 'edge' : top <= low ? 'top' : 'bottom'; m.pos = Math.max(0.03, Math.min(0.97, m.side === 'edge' ? fy : fx)); drag.b.className = 'marker ' + m.side; drag.b.style.cssText = `${place(m)};--c:${colour(m.color)}`; });
box.addEventListener('pointerup', (e) => {
  if (drag) { const d = drag; drag = null; if (d.moved) keep(); else edit(d.m, d.b); return; }
  setTimeout(() => { if (!paper || !doc) return; if (selection().length) { pop.innerHTML = `<div class="row">${COLOURS.map((c) => `<button class="sw" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`; const r = getSelection().getRangeAt(0); near(r); pop.onclick = (ev) => { if (ev.target.dataset.c) { highlight(ev.target.dataset.c); pop.hidden = true; } }; return; }
    const h = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList.contains('hi')); if (h) edit(paper.marks.find((m) => m.id === h.dataset.m), h); }, 10);
});
pop.addEventListener('mousedown', (e) => { if (!e.target.closest('input')) e.preventDefault(); }); // keeps the selection
box.addEventListener('scroll', () => { count(); }); box.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); setZoom(scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); } }, { passive: false });
new ResizeObserver(() => { if (doc && !zoom) { measure(); soon(); } }).observe(box); document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#reader').hidden && !$('#dlg').open) { if (pop.hidden) close(); else pop.hidden = true; } });
async function peek(data, max = 2) { const d = await load(data); let text = ''; const meta = await d.getMetadata().catch(() => null); for (let i = 1; i <= Math.min(max, d.numPages); i++) text += (await (await d.getPage(i)).getTextContent()).items.map((x) => x.str + (x.hasEOL ? '\n' : '')).join('') + '\n'; d.destroy(); return { text, title: meta?.info?.Title || text.trim().split('\n').slice(0, 2).join(' ').slice(0, 200) }; }
window.Reader = { open, close, go, peek, highlight, setZoom, get pages() { return pages.length; } };
