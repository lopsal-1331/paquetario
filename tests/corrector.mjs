#!/usr/bin/env node
// Autocorrection while typing (autocorrector.js), with a small made-up dictionary, and that the two shared files are the same in all the apps.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const apps = path.join(path.dirname(fileURLToPath(import.meta.url)), '../apps'), names = ['esquemario', 'diapositario', 'libretario', 'novelario', 'reportario', 'referenciario'];
let bad = 0;
for (const f of ['corrector.js', 'autocorrector.js']) if (new Set(names.map((a) => fs.readFileSync(path.join(apps, a, f), 'utf8'))).size > 1) { bad++; console.log(`✗ ${f} is not the same in all the apps`); }
const good = new Set('la una the el es usa ver un de canción que mañana aunque función function version versión node dataset hola información casa caso'.split(' '));
const sug = { cancion: ['canción'], qeu: ['QE', 'Que', 'que'], mañanna: ['mañana'], aunqe: ['aunque'], funcion: ['function', 'función'], informacion: ['información'], casx: ['casa', 'caso'], lopez: ['López'] };
const box = { window: {}, document: { execCommand: () => false, addEventListener() {} }, Event: class {}, LANG: 'es', state: {} };
box.window.api = { malEscrita: (w) => !good.has(w.toLowerCase()), sugerencias: (w) => sug[w.toLowerCase()] || [], saveState() {} };
vm.runInNewContext(fs.readFileSync(path.join(apps, 'libretario/autocorrector.js'), 'utf8'), box);
const C = box.window.Corrector;
const type = (t, key = ' ', opt) => {   // «|» = cursor
  const s = t.indexOf('|') < 0 ? t.length : t.indexOf('|');
  const ta = { value: t.replace('|', ''), selectionStart: s, selectionEnd: s, dispatchEvent() {}, setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }, setRangeText(x, a, b) { this.value = this.value.slice(0, a) + x + this.value.slice(b); } };
  C.corregir({ key }, ta, opt); return ta;
};
const same = null, CASES = [['la cancion', 'la canción'], ['el qeu', 'el que'], ['mañanna', 'mañana'], ['aunqe', 'aunque'], ['la funcion', 'la función'], ['Informacion', 'Información'], ['una version', 'una versión'], ['the version', same], ['**cancion**|', '**canción**'],
  ['un node', same], ['casx', same], ['CANCION', same], ['canc|ion', same], ['`cancion', same], ['`a` cancion', '`a` canción'], ['$cancion', same], ['```\ncancion', same], ['$$\ncancion', same], ['@cancion', same], ['a.cancion', same], ['https://x/cancion', same],
  ['![x](cancion', same], [':::fun cancion', same], [':::ejemplo cancion', ':::ejemplo canción'], ['# T {cancion', same], ['---\ntema: cancion\n---\n', same], ['\\textbf{cancion', '\\textbf{canción'], ['\\cite{cancion', same], ['\\cancion', same]];
for (const [t, want] of CASES) { const got = type(t).value, w = want ?? t.replace('|', ''); if (got !== w) { bad++; console.log(`✗ ${JSON.stringify(t)} → ${JSON.stringify(got)}, expected ${JSON.stringify(w)}`); } }
const doc = '\\documentclass{x}\ncancion|\n\\begin{document}'; if (type(doc, ' ', { tex: true }).value !== doc.replace('|', '')) { bad++; console.log('✗ LaTeX preamble'); }
// Backspace right after undoes it, and the word is left alone from then on
const ta = type('la cancion', ','); ta.value += ','; ta.setSelectionRange(ta.value.length, ta.value.length);
if (!C.deshacer({ key: 'Backspace', preventDefault() {} }, ta) || ta.value !== 'la cancion,' || type('la cancion').value !== 'la cancion') { bad++; console.log('✗ undo'); }
console.log(bad ? `${bad} failures` : `ok, ${CASES.length} cases`); process.exit(bad ? 1 : 0);
