#!/usr/bin/env node
// Palettes from pins (gamas.js): the same files in the seven apps, enough contrast in every version of every palette, real colour in the backgrounds, and reading of a picture.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const apps = path.join(path.dirname(fileURLToPath(import.meta.url)), '../apps'), names = ['diapositario', 'esquemario', 'libretario', 'novelario', 'reportario', 'codigario', 'referenciario'];
let bad = 0; const fail = (t) => { bad++; console.log('✗ ' + t); }, read = (a, f) => fs.readFileSync(path.join(apps, a, f), 'utf8');
for (const f of ['gamas.js', 'palettes.js']) if (new Set(names.map((a) => read(a, f))).size > 1) fail(`${f} is not the same in all the apps`);
vm.runInThisContext(read('diapositario', 'gamas.js')); const G = globalThis.Gamas, box = { window: {} }; vm.runInNewContext(read('diapositario', 'palettes.js'), box);
const odd = [['#808080', '#c0c0c0', '#404040'], ['#ffffff', '#000000'], ['#ff0000'], ['#ffff00', '#00ff00', '#00ffff'], ['#000010', '#000020']].map((colores, i) => ({ id: 'odd' + i, colores }));
const min = (id, what, a, b, k) => { const c = G.contrast(a, b); if (!(c >= k - 0.02)) fail(`${id} ${what}: contrast ${c.toFixed(2)}, at least ${k}`); };
for (const { id, colores } of [...box.window.PALETTES, ...odd]) {
  const real = !id.startsWith('odd'), V = G.versions(colores); if (V.length !== 3) fail(`${id}: ${V.length} versions`);
  for (const p of V) { const n = `${id} ${p.modo}`, t = p.modo === 'color' ? 5.5 : 9; min(n, 'text', p.tinta, p.fondo, t); min(n, 'text on cards', p.tinta, p.suave, 5.5); if (real) { min(n, 'accent', p.acento, p.fondo, 3.5); min(n, 'accent 2', p.acento2, p.fondo, 2.9); } }
  if (real && G.lch(V[1].fondo).C < 0.02) fail(`${id}: the light background has no colour`);
  for (const p of G.notebook(colores)) { const n = `${id} notebook ${p.modo}`; min(n, 'ink', p.tinta, p.papel, 8.5); min(n, 'titles', p.titulos, p.papel, 4.4); min(n, 'highlighter', p.tinta, p.acento, p.modo === 'oscuro' ? 4 : 5.5); }
  for (const p of G.report(colores)) { min(`${id} report`, 'main', p.principal, '#ffffff', 4.5); min(`${id} report`, 'secondary', p.secundario, '#ffffff', 4.4); }
  for (const p of G.boxes(colores)) { min(`${id} scheme`, 'title', p.titulo, '#FFFFFF', 5.9); min(`${id} scheme`, 'bold', p.negrita, '#FFFFFF', 4.9); }
}
// a picture with four cards of the same size over a gradient: their exact colours; without cards, the main colours
const W = 300, H = 400, px = new Uint8ClampedArray(W * H * 4), cards = ['#f3620f', '#078d8c', '#da0d1e', '#ffc20a'];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = Math.floor((y - 60) / 70), on = x > 60 && x < 240 && k >= 0 && k < 4 && (y - 60) % 70 < 60; px.set([...(on ? [1, 3, 5].map((i) => parseInt(cards[k].slice(i, i + 2), 16)) : [(x * 7 + y * 3) % 256, (x * 5) % 200, (y * 11) % 256]), 255], (y * W + x) * 4); }
if (G.fromPixels(px, W, H).join() !== cards.join()) fail('cards of a picture: ' + G.fromPixels(px, W, H));
for (const [c, f] of [['#c92f1c', 'rojo'], ['#f3620f', 'calido'], ['#ffc20a', 'calido'], ['#4c9a5b', 'verde'], ['#0b4a8f', 'azul'], ['#e0367d', 'rosa'], ['#7a4fb0', 'rosa'], ['#8f8a83', 'neutro']]) if (G.family([c]) !== f) fail(`${c} is in ${G.family([c])}, expected ${f}`);
console.log(bad ? `${bad} failures` : `ok, ${box.window.PALETTES.length} palettes`); process.exit(bad ? 1 : 0);
