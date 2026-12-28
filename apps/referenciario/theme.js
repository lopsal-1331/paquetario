// Themes: built-in ones and those made from a Pinterest board (shared with Codigario)
const THEMES = [
  { name: 'Lab notebook', paper: '#fbfaf5', ink: '#25303b', grid: '#dce5ea', accent: '#b4512d', tags: ['#b4512d', '#2f6f8f', '#6b7f3a', '#8a5a9c', '#c08a1e'] },
  { name: 'Blueprint', paper: '#eef4fa', ink: '#173a5e', grid: '#cfdeed', accent: '#1f63a8', tags: ['#1f63a8', '#0f8b8d', '#7a5ea8', '#c05746', '#5b7083'] },
  { name: 'Night lab', paper: '#1d222b', ink: '#e4e7ea', grid: '#2b323e', accent: '#e59a63', tags: ['#e59a63', '#7fb7d6', '#a9c27a', '#c79bd8', '#e6c669'] },
];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); };
function readable(c, paper, min) { const to = lum(paper) > 0.4 ? '#000000' : '#ffffff'; let k = 0, r = c; while (contrast(r, paper) < min && k < 1) r = mix(c, to, k += 0.05); return r; }
// Themes made from Pinterest pins: the built-in ones (palettes.js) and those of the user's board (state.themes)
const pinItems = () => [...(state.themes || []).filter((x) => x.colores), ...SERIE.items()];
const pinThemes = (it) => Gamas.notebook(it.colores).map((p) => ({ name: `Pin ${it.guid} ${p.modo}`, label: Gamas.modeName(p.modo), paper: p.papel, ink: p.tinta, grid: mix(p.papel, p.puntos, 0.35), accent: readable(p.titulos, p.papel, 4.5), tags: [p.titulos, ...it.colores].slice(0, 6).map((c) => readable(c, p.papel, 3)) }));
const allThemes = () => [...THEMES, ...pinItems().flatMap(pinThemes)];
// Samples instead of a list of names; pressing one shows it at once, and cancelling the dialog goes back
const strips = {};
const themeCard = (x) => { const on = x.name === (state.theme || THEMES[0].name), name = esc(x.label || x.name); return `<button type="button" class="th${on ? ' on' : ''}" data-theme-name="${esc(x.name)}" title="${name}" aria-label="${name}" aria-pressed="${on}" style="background:${x.paper};color:${x.ink}">Aa<span>${[x.accent, ...x.tags.slice(1, 4)].map((c) => `<i style="background:${c}"></i>`).join('')}</span></button>`; };
const themeStrips = () => Gamas.view(strips, pinItems(), (it) => `<div class="ths">${pinThemes(it).map(themeCard).join('')}</div>`);
function themePicker() {
  strips.open = pinItems().find((it) => (state.theme || '').startsWith(`Pin ${it.guid} `))?.guid || null;
  return `<div class="theme-pick"><span>${t('theme')}</span><input type="hidden" name="theme" value="${esc(state.theme || THEMES[0].name)}"><div class="ths">${THEMES.map(themeCard).join('')}</div><div class="th-pins">${themeStrips()}</div></div>`;
}
document.addEventListener('click', (e) => {
  if (e.target.closest('.th-pins') && Gamas.click(e, strips)) { $('.th-pins').innerHTML = themeStrips(); return; }
  const b = e.target.closest('[data-theme-name]'); if (!b) return; const box = b.closest('.theme-pick'); box.querySelector('[name=theme]').value = state.theme = b.dataset.themeName;
  for (const x of box.querySelectorAll('.th')) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } applyTheme();
});
function applyTheme() {
  const th = allThemes().find((x) => x.name === state.theme) || THEMES[0], s = document.documentElement.style;
  const dark = state.dark ?? false, r = document.documentElement; r.dataset.theme = dark ? 'dark' : 'light';
  for (const k of ['paper', 'ink', 'grid', 'accent']) s.setProperty('--' + k, th[k]);
  s.setProperty('--on-accent', contrast('#ffffff', th.accent) >= contrast('#111111', th.accent) ? '#ffffff' : '#111111');
  s.setProperty('--ui-accent', readable(th.accent, dark ? '#1f1e25' : '#f2efea', 4.5)); r.style.setProperty('--paper-scheme', lum(th.paper) > 0.4 ? 'light' : 'dark');
  state.tags = th.tags;
}
