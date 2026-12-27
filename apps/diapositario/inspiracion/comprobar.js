// Checks the styles: contrast of the palette and that their fonts exist (in the computer or in Google Fonts).
// Usage: node inspiracion/comprobar.js [id …]     (without ids: all)
const fs = require('fs'), path = require('path'), os = require('os');
const { execSync } = require('child_process');
global.window = {};
// every text of the engine needs its Spanish version in es.js
const ES = require(path.join(__dirname, '..', 'es.js')), missing = new Set();
global.say = (k) => { if (!Object.hasOwn(ES, k)) missing.add(k); return k.split('¦')[0]; };
require(path.join(__dirname, '..', 'motor.js'));
const M = window.Motor;
let local = new Set();
try { local = new Set(execSync("fc-list --format '%{family[0]}\\n'").toString().split('\n').map((s) => s.trim())); } catch {}
let google = new Set();
for (const f of [path.join(os.homedir(), '.local/share/diapositario/google-fonts.json')]) {
  try { JSON.parse(fs.readFileSync(f, 'utf8')).list.forEach((x) => google.add(x.family)); } catch {}
}
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(M.ESTILOS);
let bad = 0;
for (const id of ids) {
  const e = M.ESTILOS[id];
  if (!e) { console.log(`✗ ${id}: is not in ESTILOS`); bad++; continue; }
  const c = (a, b) => M.contrast(e[a], e[b]).toFixed(1);
  const fonts = ['fuente-titulos', 'fuente-texto'].map((k) => e[k]).map((f) => `${f} ${local.has(f) ? '(installed)' : google.size ? (google.has(f) ? '(Google)' : '✗ NOT FOUND') : '(?)'}`);
  const ok = M.paletteOk(e) && !fonts.some((f) => f.includes('✗')) && M.DECORACIONES[e.decoracion];
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${id.padEnd(12)} text/background ${c('tinta', 'fondo')} (≥7) · text/soft ${c('tinta', 'suave')} (≥5,5) · accent/background ${c('acento', 'fondo')} (≥3) · accent2/background ${c('acento2', 'fondo')} (≥2,2) · decoration ${M.DECORACIONES[e.decoracion] ? e.decoracion : '✗ ' + e.decoracion} · ${fonts.join(' / ')}`);
}
if (missing.size) { bad++; console.log('✗ missing in es.js: ' + [...missing].join(' | ')); }
process.exit(bad ? 1 : 0);
