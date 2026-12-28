#!/usr/bin/env node
// Writes apps/<app>/palettes.js, the same in every app: the colours of the pins that the apps have read on this computer.
// Only colours leave the settings: no pictures, links, titles or dates. Palettes already published stay.
// Usage: tools/palettes.mjs [--publish]   (--publish: commit and push only these files)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { blocked, publish } from '../apps/diapositario/inspiracion/publish.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = process.env.PALETTES_DATA || process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share');
const APPS = ['diapositario', 'esquemario', 'libretario', 'novelario', 'reportario', 'codigario', 'referenciario'];
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'apps/diapositario/gamas.js'), 'utf8')); const G = globalThis.Gamas;
const files = APPS.map((a) => `apps/${a}/palettes.js`), args = process.argv.slice(2);
const why = args.includes('--publish') ? blocked(ROOT, files) : null;
if (why) { console.error('Not published: ' + why); process.exit(1); } // nothing has been written yet

const out = path.join(ROOT, files[0]), old = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8').match(/window\.PALETTES = (\[[\s\S]*?\n\]);/)[1]) : [];
const all = new Map(old.map((x) => [x.id, x])), added = [];
for (const app of APPS) {
  let st = {}; try { st = JSON.parse(fs.readFileSync(path.join(DATA, app, 'estado.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  for (const x of [...(st.pinterest?.items || []), ...(st.themes || [])]) {
    if (x.serie || x.v !== 2 || !Array.isArray(x.colores)) continue; // only pins read by the current version (gamas.js)
    const id = G.pinId(x.guid), colores = x.colores.filter((c) => G.HEX.test(c)).map((c) => c.toLowerCase());
    if (colores.length >= 2 && !all.has(id)) { all.set(id, { id, colores }); added.push(all.get(id)); }
  }
}
const list = [...added, ...old], text = `// Colours of the palettes in the author's Pinterest boards. Written by tools/palettes.mjs: do not edit by hand.\nwindow.PALETTES = [\n${list.map((x) => '  ' + JSON.stringify(x)).join(',\n')}\n];\n`;
for (const f of files) fs.writeFileSync(path.join(ROOT, f), text);
console.log(`${list.length} palettes (${added.length} new)`);
if (args.includes('--publish')) console.log(publish(ROOT, new Date().toISOString().slice(0, 10), files, 'Add palettes from Pinterest') ? 'Published' : 'Nothing new to publish');
