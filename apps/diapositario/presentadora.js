/* Vista de presentadora: diapositiva actual, siguiente, notas y cronómetro.
   Recibe el estado de la ventana principal y le devuelve órdenes (siguiente, anterior…). */
const $ = (s) => document.querySelector(s);
const M = window.Motor;
let st = null, deck = null, lastText = null, fits = [];

function imgURL(s) {
  if (/^(https?:|data:|file:|blob:)/.test(s)) return s;
  if (s.startsWith('/')) return window.api.fileURL(s);
  return window.api.fileURL(st.dir + '/' + s.replace(/^\.\//, ''));
}
function place(box, html, vars) {
  box.innerHTML = html ? `<div class="holder" style="${vars}">${html}</div>` : ('<div class="fin">' + say('End of the presentation') + '</div>');
  const h = box.querySelector('.holder');
  if (!h) return;
  const k = Math.min(box.clientWidth / M.W, box.clientHeight / M.H);
  h.style.transform = `scale(${k})`;
  h.style.left = (box.clientWidth - M.W * k) / 2 + 'px';
}
const aspectCache = new Map();
async function build() {
  const parsed = M.parse(st.text);
  const aspect = await M.loadAspects(parsed, imgURL, aspectCache);
  await Promise.all([parsed.meta['fuente-titulos'], parsed.meta['fuente-texto']].map((f) => document.fonts.load(`700 40px "${f}"`).catch(() => {})));
  // ajuste de letra a tamaño real, igual que en la ventana principal
  const meas = document.createElement('div');
  meas.style.cssText = `position:fixed;left:-20000px;top:0;visibility:hidden;${M.deckVars(parsed.meta)}`;
  meas.innerHTML = M.renderSlides(parsed, { img: imgURL, aspect }).join('');
  document.body.append(meas);
  fits = M.measureFits(meas);
  meas.remove();
  deck = { parsed, html: M.renderSlides(parsed, { img: imgURL, aspect, fits }), vars: M.deckVars(parsed.meta) };
}
async function draw() {
  if (!st) return;
  if (st.text !== lastText) { lastText = st.text; await build(); }
  const i = Math.min(st.i, deck.html.length - 1);
  place($('#cur'), deck.html[i], deck.vars);
  place($('#next'), deck.html[i + 1], deck.vars);
  const notes = deck.parsed.slides[i].notes.join('\n').trim();
  $('#notes').innerHTML = notes ? notes.split(/\n\s*\n/).map((p) => `<p>${M.inline(p.replace(/\n/g, ' '))}</p>`).join('') : '';
  $('#pos').textContent = `${i + 1} / ${deck.html.length}`;
  $('#title').textContent = `${say('Now ·')} ${st.name}`;
  $('#b-start').style.display = st.on ? 'none' : '';
}
function tick() {
  const now = new Date();
  $('#clock').textContent = now.toLocaleTimeString(LANG === 'es' ? 'es-ES' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  if (st && st.t0) {
    const s = Math.floor((Date.now() - st.t0) / 1000);
    $('#timer').textContent = `${s >= 3600 ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
}
setInterval(tick, 500); tick();

(async () => {
  const inst = await window.api.installedFonts();
  for (const f of inst) {
    try { const face = new FontFace(f.family, `url("${window.api.fileURL(f.file)}")`, { weight: String(f.weight), style: f.style }); await face.load(); document.fonts.add(face); } catch {}
  }
  window.api.onPresenterState((s) => { st = s; draw(); });
  window.api.presenterCmd('hello');
})();
const cmd = (c) => window.api.presenterCmd(c);
$('#b-prev').onclick = () => cmd('prev');
$('#b-next').onclick = () => cmd('next');
$('#b-start').onclick = () => cmd('start');
$('#b-reset').onclick = () => cmd('reset');
document.addEventListener('keydown', (e) => {
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); cmd('next'); }
  if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); cmd('prev'); }
});
window.addEventListener('resize', draw);
