// Palettes from Pinterest pins: reads the colours of a picture, makes three versions of each palette (full colour, light and dark)
// and shows them as strips by colour family. The same file is used by all the apps and by tools/palettes.mjs (tests/gamas.mjs).
(() => {
'use strict';
/* ---------- Colour (OKLCH, WCAG contrast) ---------- */
const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function lab(r, g, b) {
  [r, g, b] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const wrap = (h) => ((h % 360) + 360) % 360;
const hueDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const lch = (h) => { const [L, a, b] = lab(...rgb(h)); return { L, C: Math.hypot(a, b), H: wrap(Math.atan2(b, a) * 180 / Math.PI), hex: h }; };
// OKLCH → hex; out of the sRGB gamut, chroma goes down until it fits
function oklch(L, C, H) {
  L = Math.min(1, Math.max(0, L));
  for (C = Math.max(0, C); ; C = Math.max(0, C - 0.004)) {
    const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (C === 0 || v.every((x) => x > -0.0005 && x < 1.0005)) return '#' + v.map((x) => { x = Math.min(1, Math.max(0, x)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'); }).join('');
  }
}
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v * k + B[i] * (1 - k)).toString(16).padStart(2, '0')).join(''); };
// A yellow that is darkened turns olive: it is moved towards ochre
const ochre = (H, d) => (H > 72 && H < 118 ? H - Math.min(H - 62, d * 130) : H);
// The same colour, lighter (dir 1) or darker (dir -1) only as far as needed; if it is already fine, it is not touched
function fit(c, test, dir) {
  if (test(c.hex)) return c.hex;
  for (let L = c.L; L > 0.1 && L < 0.99; L += dir * 0.01) { const h = oklch(L, c.C, dir < 0 ? ochre(c.H, c.L - L) : c.H); if (test(h)) return h; }
  return oklch(dir < 0 ? 0.14 : 0.98, c.C * 0.3, c.H);
}

/* ---------- Colours of a picture ----------
   Most pins of palettes have cards of flat colour, all of the same size: if they are found, those are the exact colours.
   Otherwise, the main colours of the photo, taking the most vivid part of each one (the average comes out muddy). */
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
function cards(d, w, h) {
  const at = (x, y) => (y * w + x) * 4, diff = (i, j) => Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2]));
  const seen = new Uint8Array(w * h), found = [];
  const flat = (x, y) => x > 1 && y > 1 && x < w - 2 && y < h - 2 && [[2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => diff(at(x, y), at(x + a, y + b)) <= 7);
  for (let y = 2; y < h - 2; y += 2) for (let x = 2; x < w - 2; x += 2) {
    if (seen[y * w + x] || !flat(x, y)) continue;
    const s = at(x, y), stack = [[x, y]], sum = [0, 0, 0]; let n = 0, x0 = x, x1 = x, y0 = y, y1 = y; seen[y * w + x] = 1;
    while (stack.length) {
      const [a, b] = stack.pop(), i = at(a, b); n++; for (let k = 0; k < 3; k++) sum[k] += d[i + k];
      if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b;
      for (const [p, q] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (p >= 0 && q >= 0 && p < w && q < h && !seen[q * w + p] && diff(s, at(p, q)) <= 9) { seen[q * w + p] = 1; stack.push([p, q]); }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (n > w * h * 0.003 && n / (bw * bh) > 0.55 && bw > w * 0.05 && bh > h * 0.018 && n < w * h * 0.45) found.push({ n, bw, bh, x0, y0, c: sum.map((v) => v / n) });
  }
  // the largest group of cards with the same width and height
  let best = [];
  for (const a of found) {
    const g = found.filter((b) => Math.abs(a.bw - b.bw) <= Math.max(3, a.bw * 0.09) && Math.abs(a.bh - b.bh) <= Math.max(3, a.bh * 0.22)), out = [];
    for (const b of g) { const l = lab(...b.c); if (!out.some((o) => dist(o.lab, l) < 0.025)) out.push({ ...b, lab: l }); }
    if (out.length > best.length || (out.length === best.length && out.reduce((s, b) => s + b.n, 0) > best.reduce((s, b) => s + b.n, 0))) best = out;
  }
  return best.length >= 3 && best.length <= 12 ? best.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0).slice(0, 8) : null;
}
function photo(d, w, h, k = 8) {
  const px = [], step = Math.max(1, Math.round(Math.sqrt(w * h / 9000)));
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const i = (y * w + x) * 4; if (d[i + 3] > 200) px.push(lab(d[i], d[i + 1], d[i + 2])); }
  if (!px.length) return [];
  const cen = [px[px.length >> 1]], dd = (p) => Math.min(...cen.map((c) => dist(p, c)));
  while (cen.length < k) cen.push(px.reduce((a, p) => { const v = dd(p); return v > a[0] ? [v, p] : a; }, [-1, px[0]])[1]);
  let gr = [];
  for (let it = 0; it < 12; it++) {
    gr = cen.map(() => []);
    for (const p of px) { let b = 0, m = Infinity; cen.forEach((c, j) => { const v = dist(p, c); if (v < m) { m = v; b = j; } }); gr[b].push(p); }
    gr.forEach((g, j) => { if (g.length) cen[j] = [0, 1, 2].map((n) => g.reduce((s, p) => s + p[n], 0) / g.length); });
  }
  const out = [];
  for (const g of gr.filter((g) => g.length / px.length >= 0.015).sort((a, b) => b.length - a.length)) {
    const top = g.sort((a, b) => Math.hypot(b[1], b[2]) - Math.hypot(a[1], a[2])).slice(0, Math.max(1, Math.ceil(g.length / 4))), l = [0, 1, 2].map((n) => top.reduce((s, p) => s + p[n], 0) / top.length);
    if (!out.some((o) => dist(o, l) < 0.07)) out.push(l);
  }
  return out.map(([L, a, b]) => oklch(L, Math.hypot(a, b), wrap(Math.atan2(b, a) * 180 / Math.PI)));
}
const fromPixels = (d, w, h) => { const c = Math.max(w, h) >= 300 ? cards(d, w, h) : null;   // in a thumbnail the cards are not reliable
  return c ? c.map((x) => '#' + x.c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')) : photo(d, w, h).slice(0, 7); };
const SIZE = 420;   // longest side at which a picture is read
function fromImage(img) {
  const sc = Math.min(1, SIZE / Math.max(img.width, img.height)), cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(img.width * sc)); cv.height = Math.max(1, Math.round(img.height * sc));
  const cx = cv.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, cv.width, cv.height);
  return fromPixels(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
}
// The #codes written in the description of the pin rule over the picture
function fromPin(title, img) { const t = [...new Set((String(title || '').match(/#[0-9a-f]{6}\b/gi) || []).map((h) => h.toLowerCase()))]; return t.length >= 3 ? t.slice(0, 8) : fromImage(img); }

/* ---------- Three versions of a palette: full colour, light and dark ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// how vivid a colour is, also compared with the most that its hue can give (a deep blue counts as much as a red)
const vivid = (c) => (c.C + 0.13 * c.C / Math.max(0.06, lch(oklch(c.L, 0.37, c.H)).C)) * (1 - Math.abs(c.L - 0.62) * 0.7) * (c.C < 0.05 ? 0.4 : 1);
function roles(colores) {
  const cs = colores.filter((h) => HEX.test(h)).map((h) => lch(h.toLowerCase())); if (!cs.length) return null;
  const byL = [...cs].sort((a, b) => a.L - b.L), viv = [...cs].sort((a, b) => vivid(b) - vivid(a)), a1 = viv[0];
  const a2 = viv.find((c) => c !== a1 && c.C > 0.04 && hueDiff(c.H, a1.H) > 28) || viv.find((c) => c !== a1 && Math.abs(c.L - a1.L) > 0.12) || viv[1] || a1;
  const a3 = viv.find((c) => c !== a1 && c !== a2 && c.C > 0.04 && hueDiff(c.H, a2.H) > 28) || viv.find((c) => c !== a1 && c !== a2) || a1;
  return { cs, a1, a2, a3, dark: byL[0], light: byL.at(-1) };
}
// { fondo (background), tinta (text), acento, acento2, suave (cards), modo } × 3
function versions(colores) {
  const r = roles(colores); if (!r) return [];
  const { a1, a2, a3, dark, light, cs } = r, out = [];
  const whiteish = oklch(0.98, Math.min(light.C, 0.025), light.H), blackish = oklch(Math.min(dark.L, 0.19), Math.min(dark.C, 0.05), dark.H);
  {   // full colour: the most vivid colour of the pin is the background, moved only as far as the text needs
    const d = fit(a1, (h) => contrast(h, whiteish) >= 5.6, -1), l = fit(a1, (h) => contrast(h, blackish) >= 6.2, 1);
    const onDark = Math.abs(lch(d).L - a1.L) <= Math.abs(lch(l).L - a1.L), fondo = onDark ? d : l, tinta = onDark ? whiteish : blackish, dir = onDark ? 1 : -1, b = lch(fondo);
    const near = cs.filter((c) => c !== a1).map((c) => ({ c, h: fit(c, (h) => contrast(h, fondo) >= 3.6, dir) })).map((x) => ({ ...x, v: lch(x.h) }))
      .sort((p, q) => q.v.C + (hueDiff(q.v.H, b.H) > 28 ? 0.06 : 0) - Math.abs(q.v.L - q.c.L) * 0.3 - (p.v.C + (hueDiff(p.v.H, b.H) > 28 ? 0.06 : 0) - Math.abs(p.v.L - p.c.L) * 0.3));
    const acento = near[0]?.h || tinta, acento2 = near.find((x) => dist3(x.h, acento) > 0.09)?.h || mix(tinta, fondo, 0.72);
    out.push({ fondo, tinta, acento, acento2, suave: onDark ? oklch(b.L - 0.085, b.C * 0.95, b.H) : oklch(Math.min(0.97, b.L + 0.09), b.C * 0.6, b.H), modo: 'color' });
  }
  {   // light: a background with real colour, and the colours of the pin as they are
    const base = light.C > 0.02 ? light : a2, fondo = [0.965, 0.95, 0.935, 0.92].map((m) => oklch(clamp(light.L, 0.92, m), clamp(base.C, 0.028, 0.055), base.H)).find((h) => lch(h).C > 0.024) || oklch(0.93, base.C, base.H);   // a very light blue or violet has no room for colour: a little darker
    const tinta = fit({ ...dark, hex: oklch(Math.min(dark.L, 0.34), Math.min(dark.C, 0.09), dark.H), L: Math.min(dark.L, 0.34), C: Math.min(dark.C, 0.09) }, (h) => contrast(h, fondo) >= 9.5, -1);
    const acento = fit(a1, (h) => contrast(h, fondo) >= 3.8, -1), acento2 = cs.filter((c) => c !== a1).map((c) => { const h = fit(c, (x) => contrast(x, fondo) >= 3, -1), v = lch(h); return [v.C - (c.L - v.L) * 0.45 + (hueDiff(v.H, a1.H) > 28 ? 0.05 : 0), h]; }).sort((p, q) => q[0] - p[0])[0]?.[1] || acento;
    out.push({ fondo, tinta, acento, acento2, suave: fit({ L: 0.875, C: clamp(a2.C * 0.55, 0.035, 0.085), H: a2.H, hex: oklch(0.875, clamp(a2.C * 0.55, 0.035, 0.085), a2.H) }, (h) => contrast(tinta, h) >= 7, 1), modo: 'claro' });
  }
  {   // dark: tinted, not black
    const base = dark.C > 0.03 ? dark : a1.C > a2.C * 1.6 ? a1 : a2, L = clamp(dark.L, 0.2, 0.265), fondo = oklch(L, clamp(base.C, 0.035, 0.08), base.H);
    const tinta = oklch(0.96, clamp(light.C, 0.008, 0.035), light.H), acento = fit(a1, (h) => contrast(h, fondo) >= 4.6, 1), acento2 = fit(a2, (h) => contrast(h, fondo) >= 3.6, 1);
    out.push({ fondo, tinta, acento, acento2, suave: oklch(L + 0.095, clamp(a2.C * 0.5, 0.035, 0.085), ochre(a2.H, 0.2)), modo: 'oscuro' });
  }
  return out;
}
const dist3 = (a, b) => dist(lab(...rgb(a)), lab(...rgb(b)));
// Notebook and novel: paper, ink, dots, titles, highlighter and cover. The paper stays comfortable to read
function notebook(colores) {
  const r = roles(colores); if (!r) return [];
  const { a1, a2, a3, dark } = r, [, claro, oscuro] = versions(colores), out = [];
  const make = (o) => out.push({ ...o, puntos: mix(o.tinta, o.papel, 0.28) }), marker = (c, tinta) => { const L = clamp(c.L, 0.83, 0.9), C = clamp(c.C, 0.075, 0.15); return fit({ L, C, H: c.H, hex: oklch(L, C, c.H) }, (h) => contrast(h, tinta) >= 6, 1); };
  const papel = oklch(0.935, clamp(a1.C * 0.4, 0.03, 0.06), a1.H), dk = { L: Math.min(dark.L, 0.3), C: Math.min(dark.C, 0.07), H: dark.H }, tinta = fit({ ...dk, hex: oklch(dk.L, dk.C, dk.H) }, (h) => contrast(h, papel) >= 9, -1);
  make({ modo: 'color', papel, tinta, titulos: fit(a1, (h) => contrast(h, papel) >= 4.5, -1), acento: marker(a2, tinta), tapa: a1.hex });
  make({ modo: 'claro', papel: claro.fondo, tinta: claro.tinta, titulos: fit(a2, (h) => contrast(h, claro.fondo) >= 4.5, -1), acento: marker(a1, claro.tinta), tapa: a2.hex });
  make({ modo: 'oscuro', papel: oscuro.fondo, tinta: oscuro.tinta, titulos: fit(a1, (h) => contrast(h, oscuro.fondo) >= 6, 1), acento: oklch(0.5, clamp(a2.C, 0.07, 0.14), a2.H), tapa: a3 === a1 ? a2.hex : a3.hex });
  return out;
}
// Report on white paper: main, secondary, light accent, grey and background of the boxes
function report(colores) {
  const r = roles(colores); if (!r) return [];
  const { a1, a2, a3, dark } = r, on = (c, k) => fit(c, (h) => contrast(h, '#ffffff') >= k, -1);
  const make = (modo, p, s, t) => ({ modo, principal: p, secundario: s, claro: oklch(0.84, clamp(t.C * 0.8, 0.05, 0.13), t.H), gris: oklch(0.47, 0.025, lch(p).H), fondo: oklch(0.955, clamp(t.C * 0.3, 0.014, 0.04), t.H) });
  const deep = dark.C > 0.03 ? dark : a1, dL = Math.min(deep.L, 0.3);
  return [make('color', on(a1, 4.8), on(a2, 4.5), a1), make('claro', on(a2, 4.8), on(a3, 4.5), a2), make('oscuro', on({ L: dL, C: clamp(deep.C, 0.04, 0.1), H: deep.H, hex: oklch(dL, clamp(deep.C, 0.04, 0.1), deep.H) }, 9), on(a1, 4.5), a1)];
}
// Scheme on white paper: box, title and bold; one for each vivid colour of the pin (3 at most)
function boxes(colores) {
  const r = roles(colores); if (!r) return [];
  const { a1, a2, a3, cs, dark } = r, out = [];
  for (const c of new Set([a1, a2, a3])) {
    if (out.length && c.C < 0.035) continue;
    const L = clamp(c.L, 0.6, 0.86); let caja = L === c.L ? c.hex : oklch(L, c.C, c.H); caja = fit({ ...lch(caja), hex: caja }, (h) => contrast(h, '#ffffff') <= 4.2, 1); caja = fit({ ...lch(caja), hex: caja }, (h) => contrast(h, '#ffffff') >= 1.5, -1);
    const head = mix(caja, '#ffffff', 0.15), rest = cs.filter((x) => x !== c), t = [...(rest.length ? rest : [c])].sort((a, b) => a.L - a.C * 1.5 - (b.L - b.C * 1.5))[0] || dark;
    const titulo = fit(t, (h) => contrast(h, '#ffffff') >= 6 && contrast(h, head) >= 5, -1);
    const b = [...rest.filter((x) => x !== t), c].sort((p, q) => q.C + (hueDiff(q.H, t.H) > 28 ? 0.05 : 0) - p.C - (hueDiff(p.H, t.H) > 28 ? 0.05 : 0))[0];
    let negrita = fit(b, (h) => contrast(h, '#ffffff') >= 5, -1); if (dist3(negrita, titulo) < 0.06) { const x = lch(titulo); negrita = oklch(Math.max(0.22, x.L - 0.12), Math.max(x.C, 0.09), x.H + 40); }
    out.push(Object.fromEntries(Object.entries({ caja, titulo, negrita }).map(([k, v]) => [k, v.toUpperCase()])));
  }
  return out;
}

/* ---------- Colour families ---------- */
const FAMILIES = { rojo: ['Reds', 'Rojos', '#d6402f'], calido: ['Oranges and yellows', 'Naranjas y amarillos', '#f2a51f'], verde: ['Greens', 'Verdes', '#4c9a5b'], azul: ['Blues', 'Azules', '#2f7fc4'], rosa: ['Purples and pinks', 'Morados y rosas', '#c2559b'], neutro: ['Neutrals', 'Neutros', '#8f8a83'] };
function family(colores) {
  const r = roles(colores); if (!r || r.a1.C < 0.055) return 'neutro';
  const h = r.a1.H; return h >= 15 && h < 38 ? 'rojo' : h >= 38 && h < 112 ? 'calido' : h >= 112 && h < 186 ? 'verde' : h >= 186 && h < 285 ? 'azul' : 'rosa';
}

// Identifier of a pin that says nothing about it (goes in palettes.js)
function pinId(guid) {
  let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of String(guid)) { const k = c.charCodeAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0').slice(0, 4);
}

const API = { HEX, lum, contrast, lch, oklch, mix, fit, hueDiff, fromPixels, fromImage, fromPin, cards, SIZE, roles, versions, notebook, report, boxes, family, FAMILIES, pinId };
if (typeof window === 'undefined') { globalThis.Gamas = API; return; }
window.Gamas = API;

/* ---------- Built-in palettes (palettes.js) and those of the user's board ---------- */
const VERSION = 2;   // of the way colours are read; older pins are read again
const loadImg = (s) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = s; });
const builtIn = () => window.PALETTES || [];
window.SERIE = {
  items: () => builtIn().map((x) => ({ guid: 'serie-' + x.id, serie: true, link: '', nuevo: false, colores: x.colores, v: VERSION })),
  // brings the ones added in a newer version, only to people who already have built-in ones
  refresh: (ps) => { if (ps.items.some((x) => x.serie)) ps.items = [...ps.items.filter((x) => !x.serie), ...SERIE.items()]; },
};
// Pin just read from the board → what is kept
API.item = async (it) => {
  const img = await loadImg(it.data), cv = document.createElement('canvas'), sc = 120 / img.height; cv.width = Math.round(img.width * sc); cv.height = 120; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return { guid: it.guid, link: it.link, date: it.date, thumb: cv.toDataURL('image/jpeg', 0.72), colores: fromPin(it.title, img), v: VERSION, nuevo: true };
};
// Pins kept by an older version: their colours are read again. True if something changed
API.update = async (ps) => {
  let changed = false; const known = new Map(builtIn().map((x) => [x.id, x.colores]));
  for (const x of ps.items) {
    if (x.v === VERSION) continue;
    let c = known.get(pinId(x.guid)); if (!c) try { c = fromImage(await loadImg(x.thumb)); } catch { c = (x.colores || x.paleta || []).filter((h) => HEX.test(h)); }
    x.colores = c; x.v = VERSION; for (const k of ['paletas', 'combos', 'paleta', 'title']) delete x[k]; changed = true;
  }
  return changed;
};

/* ---------- Strips by family: few at a time; pressing one opens its versions ---------- */
const PER = 6, T = (en, es) => ((typeof LANG !== 'undefined' ? LANG : 'en') === 'es' ? es : en), q = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
API.modeName = (m) => ({ color: T('Full colour', 'A todo color'), claro: T('Light', 'Clara'), oscuro: T('Dark', 'Oscura') })[m] || '';
// st: { fam, pag, open } (kept by the app) · items: pins · versionsHtml(item): its cards
API.view = (st, items, versionsHtml) => {
  const seen = new Set(), all = items.filter((x) => { const k = (x.colores || []).join(); if (!k || seen.has(k)) return false; seen.add(k); return true; }), count = {};
  for (const x of all) count[x.fam = family(x.colores)] = (count[x.fam] || 0) + 1;
  if (st.fam && !count[st.fam]) st.fam = '';
  const list = all.filter((x) => !st.fam || x.fam === st.fam), pages = Math.max(1, Math.ceil(list.length / PER)); st.pag = clamp(st.pag || 0, 0, pages - 1);
  const chip = (k, name, dot, n) => `<button type="button" class="gm-chip${(st.fam || '') === k ? ' on' : ''}" data-gm-fam="${k}" aria-pressed="${(st.fam || '') === k}">${dot ? `<i style="background:${dot}"></i>` : ''}${name} <small>${n}</small></button>`;
  const strip = (x) => {
    const open = st.open === x.guid, name = x.colores.join(' · ');
    return `<div class="gm-item${open ? ' open' : ''}"><button type="button" class="gm-strip" data-gm-open="${q(x.guid)}" aria-expanded="${open}" aria-label="${name}" title="${name}">${x.colores.map((c) => `<i style="background:${c}"></i>`).join('')}${x.nuevo ? `<b>${T('new', 'nuevo')}</b>` : ''}</button>` +
      (open ? `<div class="gm-open">${versionsHtml(x)}</div>${/^https:\/\//.test(x.link || '') ? `<a class="gm-link" href="${q(x.link)}" target="_blank">${T('Open the pin', 'Abrir el pin')} ↗</a>` : ''}` : '') + '</div>';
  };
  return `<div class="gm"><div class="gm-chips">${chip('', T('All', 'Todas'), '', all.length)}${Object.entries(FAMILIES).filter(([k]) => count[k]).map(([k, [en, es, dot]]) => chip(k, T(en, es), dot, count[k])).join('')}</div>
    <div class="gm-list">${list.slice(st.pag * PER, (st.pag + 1) * PER).map(strip).join('')}</div>
    ${pages > 1 ? `<div class="gm-pages"><button type="button" data-gm-pag="-1" aria-label="${T('Previous', 'Anteriores')}" ${st.pag ? '' : 'disabled'}>‹</button><span>${st.pag + 1} / ${pages}</span><button type="button" data-gm-pag="1" aria-label="${T('Next', 'Siguientes')}" ${st.pag < pages - 1 ? '' : 'disabled'}>›</button></div>` : ''}</div>`;
};
// True if the click was for the strips: st has changed and the app paints them again
API.click = (e, st) => {
  const b = e.target.closest('[data-gm-fam],[data-gm-open],[data-gm-pag]'); if (!b) return false;
  if (b.dataset.gmFam !== undefined) Object.assign(st, { fam: b.dataset.gmFam, pag: 0, open: null });
  else if (b.dataset.gmPag) { st.pag += +b.dataset.gmPag; st.open = null; } else st.open = st.open === b.dataset.gmOpen ? null : b.dataset.gmOpen;
  return true;
};
const css = document.createElement('style');
css.textContent = `.gm{display:flex;flex-direction:column;gap:9px}.gm-chips{display:flex;flex-wrap:wrap;gap:5px}
.gm button{font-weight:400}.gm-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;font-size:12px;white-space:nowrap}.gm-chip i{width:10px;height:10px;border-radius:50%}.gm-chip small{opacity:.6}
.gm-chip.on{border-color:var(--ui-accent);box-shadow:inset 0 0 0 1px var(--ui-accent)}
.gm-list{display:grid;grid-auto-flow:dense;grid-template-columns:repeat(var(--gm-cols,2),1fr);gap:8px}.gm-item{min-width:0}.gm-item.open{grid-column:1/-1}
.gm-strip{display:flex;position:relative;width:100%;height:38px;padding:0;overflow:hidden;border-radius:9px;border:1px solid var(--ui-line,rgba(128,128,128,.4));cursor:pointer}.gm-strip i{flex:1;height:100%}
.gm-strip:hover,.gm-item.open .gm-strip{outline:2px solid var(--ui-accent);outline-offset:1px}.gm-strip b{position:absolute;right:5px;top:5px;font-size:10px;font-weight:600;background:#fff;color:#222;border-radius:9px;padding:1px 6px}
.gm-open{margin-top:9px}.gm-link{display:inline-block;margin-top:5px;font-size:11.5px;color:var(--ui-muted,inherit)}
.gm-fixed{margin-bottom:12px}.gm-fixed summary{cursor:pointer;font-weight:600;font-size:13px;margin:4px 2px 8px}
.gm-pages{display:flex;align-items:center;justify-content:center;gap:10px;font-size:12px}.gm-pages button{padding:1px 11px;font-size:15px}.gm-pages button:disabled{opacity:.35}`;
document.head.append(css);
// The fixed palettes of an app, folded; it remembers whether they are open
API.folded = (st, title, html) => `<details class="gm-fixed"${st.fixed ? ' open' : ''}><summary>${title}</summary>${html}</details>`;
API.remember = (pop, st) => pop.addEventListener('toggle', (e) => { if (e.target.matches?.('.gm-fixed')) st().fixed = e.target.open; }, true);
})();
