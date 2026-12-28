#!/usr/bin/env node
// Formula words that get their backslash while typing (formulas.js): the same file in the five apps, every word exists in KaTeX, and typing cases.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const apps = path.join(path.dirname(fileURLToPath(import.meta.url)), '../apps'), names = ['esquemario', 'diapositario', 'libretario', 'novelario', 'reportario'];
let bad = 0; const fail = (t) => { bad++; console.log('✗ ' + t); };
const src = names.map((a) => fs.readFileSync(path.join(apps, a, 'formulas.js'), 'utf8'));
if (new Set(src).size > 1) fail('formulas.js is not the same in all the apps');
const box = { window: {}, document: { execCommand: () => false }, Event: class {} }; vm.runInNewContext(src[0], box); const F = box.window.Formulas;
for (const a of names) {
  const katex = createRequire(path.join(apps, a, 'package.json'))('katex');
  for (const w of F.PALABRAS) try { katex.renderToString('\\' + w + (F.COMANDOS[w] || '').replace(/\{\}/g, '{x}'), { throwOnError: true, strict: false }); } catch (e) { fail(`${a}: \\${w}: ${e.message}`); }
}
// types the text key by key («|» in the start = cursor)
const type = (start, keys) => {
  const s = start.indexOf('|'), ta = { value: start.replace('|', ''), selectionStart: s, selectionEnd: s, dispatchEvent() {}, setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; },
    setRangeText(x, a, b) { this.value = this.value.slice(0, a) + x + this.value.slice(b); this.selectionStart = this.selectionEnd = a + x.length; } };
  for (const c of keys) { const key = c === '\n' ? 'Enter' : c; if (!F.alTeclear({ key, preventDefault() {} }, ta)) ta.setRangeText(c, ta.selectionStart, ta.selectionEnd); }
  return ta.value;
};
for (const [start, keys, want] of [
  ['|', '$A to B$', '$A \\to B$'], ['|', '$p vee q wedge neg r$', '$p \\vee q \\wedge \\neg r$'], ['|', '$x in A$', '$x \\in A$'], ['|', '$a to$', '$a \\to$'], ['|', '$x notin A cup B$', '$x \\notin A \\cup B$'],
  ['|', '$A subset B subseteq C$', '$A \\subset B \\subseteq C$'], ['|', '$sup_n sinh x$', '$\\sup_n \\sinh x$'], ['|', '$int x$', '$\\int x$'], ['|', '$\\to \\neg p$', '$\\to \\neg p$'], ['|', '$$\na to\nb\n$$\nto x', '$$\na \\to\nb\n$$\nto x'],
  ['|', 'to be in $x$ to in', 'to be in $x$ to in'], ['text $$|$$', 'a to b', 'text $$a \\to b$$'], ['|', '$\\text{a to b} to c$', '$\\text{a to b} \\to c$'], ['|', '`$x to` to', '`$x to` to'], ['|', '```\n$x to y\n```', '```\n$x to y\n```'], ['$|$', 'sqrt', '$\\sqrt{}$'], ['|', '\\$5 to x', '\\$5 to x'],
]) { const got = type(start, keys); if (got !== want) fail(`${JSON.stringify(start + keys)} → ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); }
console.log(bad ? `${bad} failures` : `ok, ${F.PALABRAS.size} words`); process.exit(bad ? 1 : 0);
