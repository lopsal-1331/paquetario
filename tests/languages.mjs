#!/usr/bin/env node
// Every say('Text') of the five bilingual apps has its Spanish text in es.js, no entry is left over, and i18n.js is the same in all.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), apps = path.join(path.dirname(fileURLToPath(import.meta.url)), '../apps');
let bad = 0; const same = new Set();
for (const app of ['esquemario', 'diapositario', 'libretario', 'novelario', 'reportario']) {
  const dir = path.join(apps, app), ES = require(path.join(dir, 'es.js')), used = new Set(['“', '”']); same.add(fs.readFileSync(path.join(dir, 'i18n.js'), 'utf8'));
  const files = fs.readdirSync(dir), html = files.filter((f) => f.endsWith('.html')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  for (const f of files.filter((x) => /\.m?js$/.test(x) && !/^(es|i18n|ejemplo|palettes)\.js$/.test(x))) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/(?:placeholder|title|aria-label)="(?!Ctrl)[A-ZÁ-Ú¿][^"$]{2,}/g)) { bad++; console.log(`✗ ${app}/${f}: text outside say(): ${m[0]}`); }
  for (const f of files.filter((x) => /\.m?js$/.test(x) && !['es.js', 'i18n.js'].includes(x))) {
    for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/\bsay\(('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")\)/g)) {
      const k = m[1][0] === "'" ? m[1].slice(1, -1).replace(/\\'/g, "'") : JSON.parse(m[1]); used.add(k); if (!Object.hasOwn(ES, k)) { bad++; console.log(`✗ ${app}/${f}: no Spanish for ${JSON.stringify(k)}`); }
    }
  }
  const left = Object.keys(ES).filter((k) => !used.has(k) && !html.replace(/\n {4,}/g, ' ').includes(k)); bad += left.length; for (const k of left) console.log(`✗ ${app}: not used any more ${JSON.stringify(k).slice(0, 90)}`);
  console.log(`${app}: ${Object.keys(ES).length} texts`);
}
if (same.size > 1) { bad++; console.log('✗ i18n.js is not the same in all the apps'); }
process.exit(bad ? 1 : 0);
