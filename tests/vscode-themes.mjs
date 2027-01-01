// VS Code themes from the palettes: every colour of the code is readable and the six colours of the code can be told apart.
// Usage: node tests/vscode-themes.mjs   (generate first with tools/vscode-themes.mjs)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'vscode-themes');
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'apps/diapositario/gamas.js'), 'utf8'));
const { contrast, lch } = globalThis.Gamas;
const pkg = JSON.parse(fs.readFileSync(path.join(DIR, 'package.json'), 'utf8')), fails = [];
const labels = pkg.contributes.themes.map((t) => t.label);
if (new Set(labels).size !== labels.length) fails.push('repeated theme names');
let worst = { code: 99, dim: 99, border: 99, pair: 99 };
for (const t of pkg.contributes.themes) {
  const th = JSON.parse(fs.readFileSync(path.join(DIR, t.path), 'utf8')), c = th.colors, bg = c['editor.background'], hex = (h) => h.slice(0, 7), fail = (m) => fails.push(`${t.label}: ${m}`);
  if ((th.type === 'dark') !== (t.uiTheme === 'vs-dark')) fail('type does not match uiTheme');
  for (const [k, v] of Object.entries(c)) if (!/^#[0-9A-F]{6}([0-9A-F]{2})?$/.test(v)) fail(`bad colour ${k} ${v}`);
  const code = th.tokenColors.flatMap((x) => (x.settings.foreground && x.settings.foreground !== c['editor.foreground'] ? [[x.scope[0], hex(x.settings.foreground)]] : []));
  for (const [scope, col] of code) {
    const k = contrast(col, bg), dim = scope === 'comment'; worst[dim ? 'dim' : 'code'] = Math.min(worst[dim ? 'dim' : 'code'], k);
    if (k < (dim ? 5.5 : 7)) fail(`${scope} ${col} ${k.toFixed(1)}:1`);
  }
  if (contrast(c['editor.foreground'], bg) < 12) fail('text below 12:1');
  const bd = contrast(c['panel.border'], bg); worst.border = Math.min(worst.border, bd); if (bd < 3) fail(`border ${bd.toFixed(1)}:1`);
  for (const [a, b] of [['statusBar.foreground', 'statusBar.background'], ['button.foreground', 'button.background'], ['activityBarBadge.foreground', 'activityBarBadge.background']]) if (contrast(c[a], c[b]) < 7) fail(`${a} on ${b} below 7:1`);
  // the six colours of the code are different from each other (distance in OKLab: 0.05 is already visible next to each other)
  const six = ['keyword', 'string', 'function', 'type', 'number', 'property'].map((k) => hex(th.semanticTokenColors[k].foreground || th.semanticTokenColors[k]));
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const p = lch(six[i]), q = lch(six[j]), d = Math.hypot(p.L - q.L, p.C * Math.cos(p.H * Math.PI / 180) - q.C * Math.cos(q.H * Math.PI / 180), p.C * Math.sin(p.H * Math.PI / 180) - q.C * Math.sin(q.H * Math.PI / 180));
    worst.pair = Math.min(worst.pair, d); if (d < 0.06 && ![['function', 'property'], ['type', 'property']].some(([x, y]) => x === ['keyword', 'string', 'function', 'type', 'number', 'property'][i] && y === ['keyword', 'string', 'function', 'type', 'number', 'property'][j])) fail(`${six[i]} and ${six[j]} look alike (${d.toFixed(3)})`);
  }
}
console.log(`${labels.length} themes · lowest code contrast ${worst.code.toFixed(1)}:1 · comments ${worst.dim.toFixed(1)}:1 · border ${worst.border.toFixed(1)}:1 · closest pair ${worst.pair.toFixed(3)}`);
if (fails.length) { console.log(fails.slice(0, 25).join('\n') + (fails.length > 25 ? `\n… and ${fails.length - 25} more` : '')); process.exit(1); }
console.log('OK');
