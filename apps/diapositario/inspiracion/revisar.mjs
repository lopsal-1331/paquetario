#!/usr/bin/env node
// Diapositario · revisión semanal del tablero de Pinterest «diapo-inspo».
// Solo actúa entre semana antes de las 10:00 y si ha pasado una semana desde la última revisión (para no gastar tokens
// en horas de uso). Si hay pines nuevos: descarga las imágenes, guarda copia de motor.js/slides.css/README.md y lanza
// Claude Code sin ventana para que cree estilos nuevos. Si algo falla, restaura la copia.
// Uso: revisar.mjs [--forzar] [--prueba]   (--prueba: descarga pero no llama a Claude)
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
const WEEK = 7 * 24 * 3600e3 - 12 * 3600e3;          // una semana (con medio día de margen)
const args = new Set(process.argv.slice(2));

const log = (m) => { const l = `[${new Date().toLocaleString('es-ES')}] ${m}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };
const notify = (t, b) => spawn('notify-send', ['-a', 'Diapositario', t, b], { stdio: 'ignore' }).on('error', () => {});
const load = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return { vistos: [], ultima: 0 }; } };
const save = (st) => fs.writeFileSync(STATE, JSON.stringify(st, null, 2));
const unXml = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

async function main() {
  const now = new Date(), st = load();
  const laborable = now.getDay() >= 1 && now.getDay() <= 5, temprano = now.getHours() < 10;
  if (!args.has('--forzar')) {
    if (!laborable || !temprano) return log('Fuera de horario (solo laborables antes de las 10:00): no hago nada.');
    if (Date.now() - (st.ultima || 0) < WEEK) return log('Aún no ha pasado una semana desde la última revisión.');
  }
  const res = await fetch(BOARD, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Pinterest respondió ${res.status}`);
  const xml = await res.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const tag = (t) => unXml((it.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [, ''])[1]).trim();
    return { guid: tag('guid') || tag('link'), link: tag('link'), title: tag('title'), img: (tag('description').match(/<img[^>]+src="([^"]+)"/) || [])[1] };
  }).filter((x) => x.guid && x.img);
  const nuevos = items.filter((x) => !st.vistos.includes(x.guid));
  if (!nuevos.length) { st.ultima = Date.now(); save(st); return log('No hay pines nuevos en diapo-inspo.'); }

  const dia = now.toISOString().slice(0, 10);
  const dir = path.join(HERE, dia);
  fs.mkdirSync(path.join(dir, 'copia'), { recursive: true });
  const txt = [];
  for (const [i, it] of nuevos.entries()) {
    for (const size of ['736x', '474x', '236x']) {           // la mayor resolución disponible
      try {
        const u = new URL(it.img.replace(/\/\d+x\//, `/${size}/`));
        if (!/(^|\.)pinimg\.com$/.test(u.hostname)) break;
        const r = await fetch(u, { headers: { 'User-Agent': UA } });
        if (!r.ok) continue;
        fs.writeFileSync(path.join(dir, `pin-${i + 1}.jpg`), Buffer.from(await r.arrayBuffer()));
        break;
      } catch { /* siguiente tamaño */ }
    }
    txt.push(`pin-${i + 1}.jpg · ${it.link}\n${it.title || '(sin descripción)'}\n`);
  }
  fs.writeFileSync(path.join(dir, 'pines.txt'), txt.join('\n'));
  const fotos = fs.readdirSync(dir).filter((f) => /^pin-\d+\.jpg$/.test(f));
  log(`${nuevos.length} pin(es) nuevo(s) → ${dir} (${fotos.length} imagen(es))`);
  if (!fotos.length) throw new Error('No se pudo descargar ninguna imagen');
  if (args.has('--prueba')) return log('Modo prueba: no llamo a Claude.');

  const why = process.env.DIAPO_PUBLISH === '1' ? blocked(APP) : 'DIAPO_PUBLISH is not set';
  for (const f of FILES) fs.copyFileSync(path.join(APP, f), path.join(dir, 'copia', f));
  const restore = (why) => { for (const f of FILES) fs.copyFileSync(path.join(dir, 'copia', f), path.join(APP, f)); log(`Restaurada la copia: ${why}`); };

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
    const t = setTimeout(() => { p.kill(); log('Claude tardó demasiado (60 min): detenido.'); }, 60 * 60e3);
    p.on('close', (c) => { clearTimeout(t); fs.writeFileSync(path.join(dir, 'claude.log'), out); resolve(c); });
    p.on('error', (e) => { clearTimeout(t); log('No se pudo lanzar claude: ' + e.message); resolve(-1); });
  });

  // Verificación independiente: sintaxis y que todos los estilos pasen la comprobación
  const syntax = spawnSync('node', ['--check', path.join(APP, 'motor.js')]);
  const check = spawnSync('node', [path.join(HERE, 'comprobar.js')], { cwd: APP });
  if (code !== 0 || syntax.status !== 0 || check.status !== 0) {
    restore(code !== 0 ? `claude salió con ${code}` : syntax.status !== 0 ? 'motor.js con errores de sintaxis' : 'algún estilo no pasa la comprobación');
    notify('Diapositario: revisión semanal fallida', 'No he cambiado nada. Mira inspiracion/registro.log');
    throw new Error('revisión fallida (copia restaurada)');
  }
  st.vistos.push(...nuevos.map((x) => x.guid)); st.ultima = Date.now(); save(st);
  let resumen = 'Estilos nuevos a partir de tu tablero diapo-inspo.';
  try { resumen = fs.readFileSync(path.join(dir, 'NOTAS.md'), 'utf8').split('\n').find((l) => l.trim()).replace(/^#+\s*/, ''); } catch {}
  fs.appendFileSync(path.join(HERE, 'HISTORIAL.md'), `- ${dia}: ${resumen} (${nuevos.length} pin(es); detalles en inspiracion/${dia}/NOTAS.md)\n`);
  log('Hecho: ' + resumen);
  let subido = '';
  if (process.env.DIAPO_PUBLISH === '1') {
    try { if (why) throw new Error(why); if (publish(APP, dia)) subido = ' Subidos a GitHub.'; } catch (e) { subido = ' Sin subir a GitHub: ' + e.message; }
    log('GitHub:' + (subido || ' nada que subir.'));
  }
  notify('Diapositario: estilos nuevos', resumen + subido);
}
main().catch((e) => { log('Error: ' + e.message); process.exit(1); });
