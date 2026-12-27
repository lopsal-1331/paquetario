// Comprueba los estilos: contraste de la paleta y que sus fuentes existan (en el equipo o en Google Fonts).
// Uso: node inspiracion/comprobar.js [id …]     (sin ids: todos)
const fs = require('fs'), path = require('path'), os = require('os');
const { execSync } = require('child_process');
global.window = {};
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
  if (!e) { console.log(`✗ ${id}: no existe en ESTILOS`); bad++; continue; }
  const c = (a, b) => M.contrast(e[a], e[b]).toFixed(1);
  const fonts = ['fuente-titulos', 'fuente-texto'].map((k) => e[k]).map((f) => `${f} ${local.has(f) ? '(equipo)' : google.size ? (google.has(f) ? '(Google)' : '✗ NO EXISTE') : '(?)'}`);
  const ok = M.paletteOk(e) && !fonts.some((f) => f.includes('✗')) && M.DECORACIONES[e.decoracion];
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${id.padEnd(12)} texto/fondo ${c('tinta', 'fondo')} (≥7) · texto/suave ${c('tinta', 'suave')} (≥5,5) · acento/fondo ${c('acento', 'fondo')} (≥3) · acento2/fondo ${c('acento2', 'fondo')} (≥2,2) · decoración ${M.DECORACIONES[e.decoracion] ? e.decoracion : '✗ ' + e.decoracion} · ${fonts.join(' / ')}`);
}
process.exit(bad ? 1 : 0);
