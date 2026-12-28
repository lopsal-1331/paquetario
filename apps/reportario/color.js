// Reportario — colours: random palettes and those taken from Pinterest (same method as in Libretario)
function oklch(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s2 = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s2, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s2, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s2];
  return '#' + rgb.map((v) => { v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0'); }).join('');
}
const lumin = (h) => { const [r, g, b] = [1, 3, 5].map((k) => { const v = parseInt(h.slice(k, k + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [lumin(a), lumin(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// five roles legible on white paper: dark main, vivid secondary, light, grey and background
function paletaDesde(h1, c1, h2, c2, nombre) {
  let L = 0.33, principal = oklch(L, Math.min(c1, 0.1), h1); while (contraste(principal, '#ffffff') < 9 && L > 0.15) principal = oklch((L -= 0.02), Math.min(c1, 0.1), h1);
  let S = 0.58, secundario = oklch(S, Math.min(Math.max(c2, 0.07), 0.19), h2); while (contraste(secundario, '#ffffff') < 4.5 && S > 0.3) secundario = oklch((S -= 0.02), Math.min(Math.max(c2, 0.07), 0.17), h2);
  return { nombre, principal, secundario, claro: oklch(0.82, Math.min(Math.max(c2 * 0.6, 0.05), 0.1), h2), gris: oklch(0.5, 0.02, h1), fondo: oklch(0.97, Math.min(c2 * 0.12, 0.018), h2) };
}
function paletaAlAzar() { const r = (a, b) => a + Math.random() * (b - a), h = r(0, 360), h2 = (h + [0, 25, -30, 120, 150, 180, 210][Math.floor(Math.random() * 7)] + r(-12, 12) + 360) % 360; return paletaDesde(h, r(0.03, 0.1), h2, r(0.09, 0.18), say('Random')); }
