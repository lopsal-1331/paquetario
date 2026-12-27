#!/usr/bin/env node
// Writes apps/<app>/palettes.js (and themes.js for Codigario and Referenciario, from Diapositario's palettes) from the Pinterest palettes that each app has on this computer.
// Only colours leave the settings: no pictures, links, titles or dates. Palettes already published stay.
// Usage: tools/palettes.mjs [--publish]   (--publish: commit and push only these files)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { blocked, publish } from '../apps/diapositario/inspiracion/publish.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = process.env.PALETTES_DATA || process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share');
const HEX = /^#[0-9a-f]{6}$/i;
// app: [list of palettes in a pin, original colours of the pin, keys of a palette]
const APPS = {
  esquemario: ['combos', 'paleta', ['caja', 'titulo', 'negrita']],
  diapositario: ['paletas', 'colores', ['fondo', 'tinta', 'acento', 'acento2', 'suave']],
  libretario: ['paletas', null, ['papel', 'tinta', 'puntos', 'titulos', 'acento', 'tapa']],
  novelario: ['paletas', null, ['papel', 'tinta', 'puntos', 'titulos', 'acento', 'tapa']],
  reportario: ['paletas', null, ['principal', 'secundario', 'claro', 'gris', 'fondo']],
};
const HEAD = '// Palettes made from the author\'s Pinterest boards. Written by tools/palettes.mjs: do not edit by hand.\n';
const TAIL = `
// They fill the Pinterest section until the user adds a board, and stay next to the user's own ones.
window.SERIE = {
  items: () => window.PALETTES.map((x) => ({ ...x, guid: 'serie-' + x.id, serie: true, link: '', nuevo: false, thumb: SERIE.thumb(x) })),
  // brings the ones added in a newer version, only to people who already have built-in ones
  refresh: (ps) => { if (ps.items.some((x) => x.serie)) ps.items = [...ps.items.filter((x) => !x.serie), ...SERIE.items()]; },
  thumb: (x) => {
    const c = (x.paleta || x.colores || Object.values((x.paletas || x.combos)[0])).filter((v) => /^#[0-9a-f]{6}$/i.test(v)), w = 90 / c.length;
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="60">' + c.map((v, i) => '<rect x="' + i * w + '" width="' + (w + 1) + '" height="60" fill="' + v + '"/>').join('') + '</svg>');
  },
};
`;
const args = process.argv.slice(2), THEMED = ['codigario', 'referenciario'], files = [...Object.keys(APPS).map((a) => `apps/${a}/palettes.js`), ...THEMED.map((a) => `apps/${a}/themes.js`)];
const why = args.includes('--publish') ? blocked(ROOT, files) : null;
if (why) { console.error('Not published: ' + why); process.exit(1); } // nothing has been written yet

for (const [app, [list, source, keys]] of Object.entries(APPS)) {
  const out = path.join(ROOT, 'apps', app, 'palettes.js');
  let old = []; if (fs.existsSync(out)) old = JSON.parse(fs.readFileSync(out, 'utf8').match(/window\.PALETTES = (\[[\s\S]*?\n\]);/)[1]);
  let items = []; try { items = JSON.parse(fs.readFileSync(path.join(DATA, app, 'estado.json'), 'utf8')).pinterest?.items || []; } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const mine = items.filter((x) => !x.serie).map((x) => {
    const pals = (x[list] || []).filter((p) => keys.every((k) => HEX.test(p[k]))).map((p) => ({ ...(list === 'paletas' && app !== 'diapositario' ? { nombre: 'Pinterest' } : {}), ...Object.fromEntries(keys.map((k) => [k, p[k].toLowerCase()])), ...(['claro', 'oscuro'].includes(p.modo) ? { modo: p.modo } : {}) }));
    const o = { ...(source ? { [source]: (x[source] || []).filter((c) => HEX.test(c)).map((c) => c.toLowerCase()) } : {}), [list]: pals };
    return pals.length ? { id: createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 10), ...o } : null;
  }).filter(Boolean);
  const all = [...new Map([...mine, ...old].map((x) => [x.id, x])).values()];
  fs.writeFileSync(out, `${HEAD}window.PALETTES = [\n${all.map((x) => '  ' + JSON.stringify(x)).join(',\n')}\n];${TAIL}`);
  if (app === 'diapositario') {
    const themes = all.flatMap((x) => x.paletas.map((p, i) => ({ name: `Pin ${x.id.slice(0, 6)}${i ? '-' + (i + 1) : ''}`, paper: p.fondo, ink: p.tinta, soft: p.suave, accent: p.acento, tags: [...new Set([p.acento, p.acento2, ...x.colores])].slice(0, 5) })));
    for (const a of THEMED) fs.writeFileSync(path.join(ROOT, 'apps', a, 'themes.js'), `${HEAD}window.PIN_THEMES = [\n${themes.map((x) => '  ' + JSON.stringify(x)).join(',\n')}\n];\n`);
    console.log(`themes: ${themes.length}`);
  }
  console.log(`${app}: ${all.length} pins, ${all.reduce((n, x) => n + x[list].length, 0)} palettes (${all.length - old.length} new)`);
}
if (args.includes('--publish')) console.log(publish(ROOT, new Date().toISOString().slice(0, 10), files, 'Add palettes from Pinterest') ? 'Published' : 'Nothing new to publish');
