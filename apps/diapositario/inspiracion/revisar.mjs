#!/usr/bin/env node
// Diapositario · weekly review of a Pinterest board of slides.
// It only acts on weekdays before 10:00 and if a week has passed since the last review (so as not to spend tokens
// in working hours). If there are new pins: downloads the images, keeps a copy of the files it may change and starts
// Claude Code without a window to create new styles. If anything fails, it restores the copy.
// Usage: revisar.mjs [--forzar] [--prueba]   (--forzar: at any time; --prueba: downloads but does not call Claude)
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FILES, blocked, publish } from './publish.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.dirname(HERE);
const BOARD = process.env.DIAPO_BOARD; // RSS of a public board: https://www.pinterest.com/USER/BOARD.rss
if (!BOARD) { console.error('Set DIAPO_BOARD to the RSS address of a public Pinterest board'); process.exit(1); }
const STATE = path.join(HERE, 'estado.json');
const LOG = path.join(HERE, 'registro.log');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const WEEK = 7 * 24 * 3600e3 - 12 * 3600e3;          // a week (with half a day of margin)
const args = new Set(process.argv.slice(2));

const es = /^es/i.test(process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || ''), say = (en, sp) => (es ? sp : en); // notifications: in the language of the system
const log = (m) => { const l = `[${new Date().toLocaleString()}] ${m}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };
const notify = (t, b) => spawn('notify-send', ['-a', 'Diapositario', t, b], { stdio: 'ignore' }).on('error', () => {});
const load = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return { vistos: [], ultima: 0 }; } };
const save = (st) => fs.writeFileSync(STATE, JSON.stringify(st, null, 2));
const unXml = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

async function main() {
  const now = new Date(), st = load();
  const laborable = now.getDay() >= 1 && now.getDay() <= 5, temprano = now.getHours() < 10;
  if (!args.has('--forzar')) {
    if (!laborable || !temprano) return log('Out of hours (only weekdays before 10:00): nothing done.');
    if (Date.now() - (st.ultima || 0) < WEEK) return log('A week has not passed since the last review.');
  }
  const res = await fetch(BOARD, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Pinterest answered ${res.status}`);
  const xml = await res.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const tag = (t) => unXml((it.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [, ''])[1]).trim();
    return { guid: tag('guid') || tag('link'), link: tag('link'), title: tag('title'), img: (tag('description').match(/<img[^>]+src="([^"]+)"/) || [])[1] };
  }).filter((x) => x.guid && x.img);
  const nuevos = items.filter((x) => !st.vistos.includes(x.guid));
  if (!nuevos.length) { st.ultima = Date.now(); save(st); return log('No new pins on the board.'); }

  const dia = now.toISOString().slice(0, 10);
  const dir = path.join(HERE, dia);
  fs.mkdirSync(path.join(dir, 'copia'), { recursive: true });
  const txt = [];
  for (const [i, it] of nuevos.entries()) {
    for (const size of ['736x', '474x', '236x']) {           // the highest resolution available
      try {
        const u = new URL(it.img.replace(/\/\d+x\//, `/${size}/`));
        if (!/(^|\.)pinimg\.com$/.test(u.hostname)) break;
        const r = await fetch(u, { headers: { 'User-Agent': UA } });
        if (!r.ok) continue;
        fs.writeFileSync(path.join(dir, `pin-${i + 1}.jpg`), Buffer.from(await r.arrayBuffer()));
        break;
      } catch { /* next size */ }
    }
    txt.push(`pin-${i + 1}.jpg · ${it.link}\n${it.title || '(no description)'}\n`);
  }
  fs.writeFileSync(path.join(dir, 'pines.txt'), txt.join('\n'));
  const fotos = fs.readdirSync(dir).filter((f) => /^pin-\d+\.jpg$/.test(f));
  log(`${nuevos.length} new pin(s) → ${dir} (${fotos.length} image(s))`);
  if (!fotos.length) throw new Error('No image could be downloaded');
  if (args.has('--prueba')) return log('Test mode: Claude is not called.');

  const why = process.env.DIAPO_PUBLISH === '1' ? blocked(APP) : 'DIAPO_PUBLISH is not set';
  for (const f of FILES) fs.copyFileSync(path.join(APP, f), path.join(dir, 'copia', f));
  const restore = (why) => { for (const f of FILES) fs.copyFileSync(path.join(dir, 'copia', f), path.join(APP, f)); log(`Copy restored: ${why}`); };

  const prompt = fs.readFileSync(path.join(HERE, 'encargo.md'), 'utf8')
    .replaceAll('{{CARPETA}}', dir).replaceAll('see the LANG variable', process.env.LANG || 'en').replaceAll('{{FOTO}}', path.join(dir, fotos[0]));
  const code = await new Promise((resolve) => {
    const p = spawn('claude', ['-p', prompt, '--model', 'opus', '--no-session-persistence', '--permission-mode', 'acceptEdits',
      '--add-dir', dir,
      '--allowedTools', 'Read', 'Edit', 'Write', 'Glob', 'Grep',
      'Bash(node inspiracion/comprobar.js:*)', 'Bash(inspiracion/probar.sh:*)', 'Bash(node --check:*)'],
      { cwd: APP, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    const t = setTimeout(() => { p.kill(); log('Claude took too long (60 min): stopped.'); }, 60 * 60e3);
    p.on('close', (c) => { clearTimeout(t); fs.writeFileSync(path.join(dir, 'claude.log'), out); resolve(c); });
    p.on('error', (e) => { clearTimeout(t); log('claude could not be started: ' + e.message); resolve(-1); });
  });

  // Independent check: syntax, and all the styles pass the check
  const syntax = spawnSync('node', ['--check', path.join(APP, 'motor.js')]);
  const check = spawnSync('node', [path.join(HERE, 'comprobar.js')], { cwd: APP });
  if (code !== 0 || syntax.status !== 0 || check.status !== 0) {
    restore(code !== 0 ? `claude ended with ${code}` : syntax.status !== 0 ? 'motor.js has syntax errors' : 'some style does not pass the check');
    notify(say('Diapositario: weekly review failed', 'Diapositario: revisión semanal fallida'), say('Nothing was changed. See inspiracion/registro.log', 'No he cambiado nada. Mira inspiracion/registro.log'));
    throw new Error('review failed (copy restored)');
  }
  st.vistos.push(...nuevos.map((x) => x.guid)); st.ultima = Date.now(); save(st);
  let resumen = 'Estilos nuevos a partir de tu tablero diapo-inspo.';
  try { resumen = fs.readFileSync(path.join(dir, 'NOTAS.md'), 'utf8').split('\n').find((l) => l.trim()).replace(/^#+\s*/, ''); } catch {}
  fs.appendFileSync(path.join(HERE, 'HISTORIAL.md'), `- ${dia}: ${resumen} (${nuevos.length} pin(es); detalles en inspiracion/${dia}/NOTAS.md)\n`);
  log('Done: ' + resumen);
  let subido = '';
  if (process.env.DIAPO_PUBLISH === '1') {
    try { if (why) throw new Error(why); if (publish(APP, dia)) subido = say(' Published on GitHub.', ' Subidos a GitHub.'); } catch (e) { subido = say(' Not published: ', ' Sin subir a GitHub: ') + e.message; }
    log('GitHub:' + (subido || ' nothing to publish.'));
  }
  notify(say('Diapositario: new styles', 'Diapositario: estilos nuevos'), resumen + subido);
}
main().catch((e) => { log('Error: ' + e.message); process.exit(1); });
