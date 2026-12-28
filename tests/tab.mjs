#!/usr/bin/env node
// Tab leaves the block the cursor is in (finBloque, the same in the five apps with an editor). «|» = cursor; without a second text, it must not jump.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const apps = path.join(path.dirname(fileURLToPath(import.meta.url)), '../apps');
const CASES = [
  ['a (b|) c', 'a (b)| c'], ['(|)', '()|'], ['(a [b|] c)', '(a [b]| c)'], ['(a [b]| c)', '(a [b] c)|'], ['(uno| dos) y (tres)', '(uno dos)| y (tres)'],
  ['**|**', '****|'], ['*|*', '**|'], ['==|==', '====|'], ['~~a|~~ b', '~~a~~| b'], ['**hola |** x', '**hola **| x'],
  ['***a|***', '***a*|**'], ['***a*|**', '***a***|'], ['*a **b|***', '*a **b**|*'], ['*a **b**|*', '*a **b***|'], ['**a *b|* c**', '**a *b*| c**'],
  ['**a (b|) c**', '**a (b)| c**'], ['(**a|**)', '(**a**|)'], ['_a|_ b', '_a_| b'], ['«Hola|», dijo', '«Hola»|, dijo'], ['dijo "hola|" y', 'dijo "hola"| y'],
  ['`a(b|`', '`a(b`|'], ['`f(x|)`', '`f(x)|`'], ['$x|$ y (b)', '$x$| y (b)'], ['* uno **dos|**', '* uno **dos**|'], ['x\n(a|)\ny', 'x\n(a)|\ny'],
  ['hola|'], ['|(a)'], ['(a)|'], ['**a**| b'], ['**a** b| **c**'], ['(sin cerrar|'], ['(a|\n)'], ['* uno| * dos'], ['2 * 3| * 4'], ['a_b|_c'], ['1) uno| (dos)'], ['**a|'],
  ['H~2|~O', 'H~2~|O'], ['x^(2|)^ y', 'x^(2)|^ y'], ['x^|^', 'x^^|'], ['a^2| + b^2'], ['unos ~20| y ~30'], ['$\\frac{a|}{}$', '$\\frac{a}{|}$'], ['$x_a| y_b$', '$x_a y_b$|'],
  ['\\textbf{hola|} x', '\\textbf{hola}| x', true], ['a_b| c_d *e*', undefined, true], ["`a' y (b|) `c`", "`a' y (b)| `c`", true],
  ['```\nf(x|)\n```', '```\nf(x)|\n```'], ['```\na**b| + c**d\n```'], ['|'],
];
let bad = 0; const same = new Set();
for (const app of ['esquemario', 'diapositario', 'libretario', 'novelario', 'reportario']) {
  const src = fs.readFileSync(path.join(apps, app, app === 'reportario' ? 'editor.js' : 'app.js'), 'utf8').match(/^function finBloque[\s\S]*?^}/m)[0];
  same.add(src);
  const finBloque = new Function(src + '; return finBloque;')();
  for (const [t, want, solo] of CASES) {
    const s = t.indexOf('|'), v = t.replace('|', ''), f = finBloque(v, s, solo);
    const got = f < 0 ? undefined : v.slice(0, f) + '|' + v.slice(f);
    if (got !== want) { bad++; console.log(`✗ ${app}: ${JSON.stringify(t)} → ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); }
  }
}
if (same.size > 1) { bad++; console.log('✗ finBloque is not the same in all the apps'); }
console.log(bad ? `${bad} failures` : `ok, ${CASES.length} cases in each app`);
process.exit(bad ? 1 : 0);
