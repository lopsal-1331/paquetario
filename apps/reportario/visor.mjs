// Reportario — viewer of the real PDF (pdf.js). It does not flicker or lose its place when compiling again.
import * as pdfjs from './node_modules/pdfjs-dist/build/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('./node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
const base = new URL('./node_modules/pdfjs-dist/', import.meta.url).href;
const caja = document.querySelector('#visor'), hojas = document.querySelector('#hojas');
let doc = null, pags = [], zoom = 0, escala = 1, turno = 0, marcas = [];   // zoom 0 = fit to width
const V = {
  alPulsar: () => {}, alZoom: () => {},
  get paginas() { return pags.length; }, get zoom() { return zoom; }, get escala() { return escala; },
  async cargar(datos) {
    const t = ++turno, d = await pdfjs.getDocument({ data: datos, cMapUrl: base + 'cmaps/', cMapPacked: true, standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', isEvalSupported: false }).promise;
    if (t !== turno) { d.destroy(); return; }
    const viejo = doc, ps = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 1 }); ps.push({ p, w: v.width, h: v.height }); }
    if (t !== turno) { d.destroy(); return; }
    doc = d; pags = ps.map((x, i) => ({ ...x, el: pags[i]?.el || nueva(), vieja: true })); while (hojas.children.length > pags.length) hojas.lastChild.remove();
    pags.forEach((x, i) => { x.el.dataset.n = i + 1; x.pintada = 0; }); medir(); await pintarVisibles(); if (viejo) setTimeout(() => viejo.destroy(), 800);
  },
  vaciar() { turno++; doc?.destroy(); doc = null; pags = []; hojas.innerHTML = ''; caja.scrollTop = 0; },
  ponerZoom(z) { const r = caja.scrollHeight ? (caja.scrollTop + caja.clientHeight / 2) / caja.scrollHeight : 0; zoom = z ? Math.max(0.3, Math.min(5, z)) : 0; medir(); caja.scrollTop = r * caja.scrollHeight - caja.clientHeight / 2; pintarPronto(); V.alZoom(); },
  // highlights pieces [{pag,x,y,w,h}] in points (y = baseline) and, if they are not in view, moves to them
  senalar(rs, mover) {
    marcas.forEach((m) => m.remove()); marcas = []; if (!rs?.length) return;
    const pag = rs[0].pag; for (const r of rs.filter((x) => Math.abs(x.pag - pag) < 2)) { const x = pags[r.pag - 1]; if (!x) continue; const m = document.createElement('i'); m.className = 'aqui'; Object.assign(m.style, { left: (r.x - 3) / x.w * 100 + '%', top: (r.y - r.h - 1) / x.h * 100 + '%', width: Math.max(8, r.w + 6) / x.w * 100 + '%', height: Math.max(9, r.h + 4) / x.h * 100 + '%' }); x.el.append(m); marcas.push(m); }
    if (mover && marcas[0]) { const a = marcas[0].getBoundingClientRect(), c = caja.getBoundingClientRect(); if (a.top < c.top + 10 || a.bottom > c.bottom - 30) caja.scrollBy({ top: a.top - c.top - c.height * 0.35, behavior: 'smooth' }); }
  },
  async miniatura(ancho = 420) { if (!pags[0]) return null; const x = pags[0], c = document.createElement('canvas'), v = x.p.getViewport({ scale: ancho / x.w }); c.width = Math.round(v.width); c.height = Math.round(v.height); await x.p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; return c.toDataURL('image/png'); },
  async texto(n) { const t = await pags[n - 1].p.getTextContent(); return t.items.map((i) => i.str).join(' '); },
  irPagina(n) { pags[n - 1]?.el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  get actual() { const c = caja.getBoundingClientRect(), i = pags.findIndex((x) => x.el.getBoundingClientRect().bottom > c.top + c.height * 0.4); return i < 0 ? pags.length : i + 1; },
};
function nueva() { const el = document.createElement('div'); el.className = 'pag'; el.innerHTML = '<canvas></canvas><div class="textLayer"></div>'; hojas.append(el); obs.observe(el); return el; }
function medir() { const an = Math.max(200, caja.clientWidth - 44); escala = zoom || Math.min(2.4, an / Math.max(1, ...pags.map((x) => x.w))); hojas.style.setProperty('--scale-factor', escala); hojas.style.setProperty('--total-scale-factor', escala); for (const x of pags) { x.el.style.width = x.w * escala + 'px'; x.el.style.height = x.h * escala + 'px'; } }
const visibles = new Set(), obs = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? visibles.add(e.target) : visibles.delete(e.target))); pintarPronto(); }, { root: caja, rootMargin: '500px 0px' });
let pt; const pintarPronto = () => { clearTimeout(pt); pt = setTimeout(pintarVisibles, 60); };
async function pintar(x) {
  const e = escala; if (x.pintada === e || x.pintando === e) return; x.pintando = e; const dpr = Math.min(3, window.devicePixelRatio || 1), v = x.p.getViewport({ scale: e * dpr }), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
  try { await x.p.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: v }).promise; } catch { x.pintando = 0; return; }
  if (!pags.includes(x)) return; x.el.querySelector('canvas').replaceWith(c); x.pintada = e; x.pintando = 0;
  const tl = document.createElement('div'); tl.className = 'textLayer'; try { await new pdfjs.TextLayer({ textContentSource: x.p.streamTextContent(), container: tl, viewport: x.p.getViewport({ scale: e }) }).render(); } catch { return; } if (pags.includes(x)) x.el.querySelector('.textLayer').replaceWith(tl);
}
async function pintarVisibles() { const l = pags.filter((x) => visibles.has(x.el)); await Promise.all((l.length ? l : pags.slice(0, 2)).map(pintar)); }
// a click (without dragging) goes to the piece of text
let ini = null;
caja.addEventListener('mousedown', (e) => { ini = [e.clientX, e.clientY]; });
caja.addEventListener('mouseup', (e) => {
  const el = e.target.closest('.pag'); if (!el || e.button || !ini || Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > 4 || String(getSelection()).length) return; const r = el.getBoundingClientRect(); V.alPulsar({ pag: +el.dataset.n, x: (e.clientX - r.left) / escala, y: (e.clientY - r.top) / escala });
});
caja.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); V.ponerZoom(escala * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
new ResizeObserver(() => { if (!zoom) { medir(); pintarPronto(); } }).observe(caja);
window.Visor = V; window.dispatchEvent(new Event('visor'));
