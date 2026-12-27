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
function applyTheme() {
  const th = [...THEMES, ...(state.themes || [])].find((x) => x.name === state.theme) || THEMES[0], s = document.documentElement.style;
  const dark = state.dark ?? false, r = document.documentElement; r.dataset.theme = dark ? 'dark' : 'light';
  for (const k of ['paper', 'ink', 'grid', 'accent']) s.setProperty('--' + k, th[k]);
  s.setProperty('--on-accent', contrast('#ffffff', th.accent) >= contrast('#111111', th.accent) ? '#ffffff' : '#111111');
  s.setProperty('--ui-accent', readable(th.accent, dark ? '#1f1e25' : '#f2efea', 4.5)); r.style.setProperty('--paper-scheme', lum(th.paper) > 0.4 ? 'light' : 'dark');
  state.tags = th.tags;
}
async function themeFromPin(pin) {
  const img = new Image(); img.src = pin.data; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data, bins = {};
  for (let i = 0; i < d.length; i += 4) { const k = [d[i], d[i + 1], d[i + 2]].map((v) => v >> 4).join(); const b = bins[k] ||= [0, 0, 0, 0]; b[0]++; for (let j = 0; j < 3; j++) b[j + 1] += d[i + j]; }
  const cols = []; for (const b of Object.values(bins).sort((a, z) => z[0] - a[0])) {
    const h = hex([b[1] / b[0], b[2] / b[0], b[3] / b[0]]); if (cols.every((x) => Math.hypot(...rgb(x).map((v, i) => v - rgb(h)[i])) > 48)) cols.push(h); if (cols.length === 7) break;
  }
  const sat = (h) => { const v = rgb(h); return Math.max(...v) - Math.min(...v); }, byLum = [...cols].sort((a, b) => lum(b) - lum(a)), paper = mix(byLum[0], '#ffffff', 0.78);
  const vivid = [...cols].sort((a, b) => sat(b) - sat(a)), tags = [...vivid, ...THEMES[0].tags].slice(0, 5).map((x) => readable(x, paper, 3));
  return { name: 'Pin · ' + (pin.title || pin.guid.replace(/\/$/, '').split('/').pop()).slice(0, 40), paper, ink: readable(byLum.at(-1), paper, 8), grid: mix(paper, vivid[0], 0.14), accent: readable(vivid[0], paper, 4.5), tags, guid: pin.guid };
}
