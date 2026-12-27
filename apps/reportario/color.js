// Reportario — colores: paletas al azar y sacadas de Pinterest (mismo método que en el Libretario)
function oklch(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s2 = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s2, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s2, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s2];
  return '#' + rgb.map((v) => { v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0'); }).join('');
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
// Colores dominantes de una imagen (k-means en OKLab), con su peso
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
const loadImg = (s) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = s; });
const lumin = (h) => { const [r, g, b] = [1, 3, 5].map((k) => { const v = parseInt(h.slice(k, k + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [lumin(a), lumin(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// cinco papeles legibles sobre papel blanco: principal oscuro, secundario vivo, claro, gris y fondo
function paletaDesde(h1, c1, h2, c2, nombre) {
  let L = 0.33, principal = oklch(L, Math.min(c1, 0.1), h1); while (contraste(principal, '#ffffff') < 9 && L > 0.15) principal = oklch((L -= 0.02), Math.min(c1, 0.1), h1);
  let S = 0.58, secundario = oklch(S, Math.min(Math.max(c2, 0.07), 0.19), h2); while (contraste(secundario, '#ffffff') < 4.5 && S > 0.3) secundario = oklch((S -= 0.02), Math.min(Math.max(c2, 0.07), 0.17), h2);
  return { nombre, principal, secundario, claro: oklch(0.82, Math.min(Math.max(c2 * 0.6, 0.05), 0.1), h2), gris: oklch(0.5, 0.02, h1), fondo: oklch(0.97, Math.min(c2 * 0.12, 0.018), h2) };
}
function paletaAlAzar() { const r = (a, b) => a + Math.random() * (b - a), h = r(0, 360), h2 = (h + [0, 25, -30, 120, 150, 180, 210][Math.floor(Math.random() * 7)] + r(-12, 12) + 360) % 360; return paletaDesde(h, r(0.03, 0.1), h2, r(0.09, 0.18), say('Random')); }
function paletasDePin(cols) {
  if (!cols.length) return []; const hd = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)), osc = [...cols].sort((a, b) => a.L - b.L)[0];
  const viv = cols.filter((c) => c.C > 0.035).sort((a, b) => b.C * Math.sqrt(b.w) - a.C * Math.sqrt(a.w)), v1 = viv[0] || cols[0], v2 = viv.find((c) => hd(c.H, v1.H) > 35);
  const out = [paletaDesde(osc.C > 0.02 ? osc.H : v1.H, Math.max(osc.C, 0.03), v1.H, v1.C, 'Pinterest')]; if (v2) out.push(paletaDesde(v1.H, v1.C, v2.H, v2.C, 'Pinterest 2')); return out;
}
