// Compiles the sample with all the templates and leaves thumbnails and a report.
// node pruebas/plantillas.js <output> [ids separated by commas] [--columnas=1|2] [--miniaturas] [--letra=x | --letras=1 (all)] [--portada=x]
const fs = require('fs'), path = require('path'), { spawnSync, spawn } = require('child_process');
const M = require('../motor.js'), R = path.join(__dirname, '../plantillas'), C = path.join(R, '_comun');
const out = path.resolve(process.argv[2]), ids = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : fs.readdirSync(R).filter((d) => d !== '_comun');
const ar = Object.fromEntries(process.argv.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
let mal = 0;
const latexmk = (d) => new Promise((ok) => { let o = ''; const p = spawn('latexmk', ['-norc', '-pdf', '-interaction=nonstopmode', '-file-line-error', 'x.tex'], { cwd: d }); p.stdout.on('data', (x) => (o += x)); p.on('close', (status) => ok({ status, stdout: o })); });
const casos = ids.flatMap((id) => (ar.letras ? Object.keys(M.LETRAS).filter(Boolean).map((l) => [id, { ...ar, letra: l }]) : [[id, ar]]));
async function caso([id, ar]) {
  const pl = JSON.parse(fs.readFileSync(path.join(R, id, 'plantilla.json'))), d = path.join(out, id + (ar.columnas || '') + (ar.letra || '') + (ar.portada || ''));
  fs.mkdirSync(d, { recursive: true });
  pl.tex = fs.readFileSync(fs.existsSync(path.join(R, id, 'plantilla.tex')) ? path.join(R, id, 'plantilla.tex') : path.join(C, 'plantilla.tex'), 'utf8');
  for (const f of ['reportario.sty', ...(pl.archivosComunes || [])]) fs.copyFileSync(path.join(C, f), path.join(d, f));
  for (const f of fs.readdirSync(path.join(R, id))) if (/\.(sty|cls)$/.test(f)) fs.copyFileSync(path.join(R, id, f), path.join(d, f));
  fs.copyFileSync(path.join(C, 'ejemplo.bib'), path.join(d, 'referencias.bib'));
  const meta = { titulo: 'Comparación de planificadores', subtitulo: 'Barman y VisitAll en Fast Downward', asignatura: 'Planificación Automática', tipo: pl.defecto.tipo, curso: 'Curso 2026--2027', fecha: 'Diciembre de 2026', autores: 'Nombre Apellidos | 100000000; Otro Nombre | 100000001', ...(pl.defecto.citas ? { citas: pl.defecto.citas } : {}) };
  for (const k of ['columnas', 'letra', 'portada', 'margenes', 'contraportada', 'idioma']) if (ar[k]) meta[k] = ar[k];
  const r = M.documento(meta, fs.readFileSync(ar.texto || path.join(C, 'ejemplo.md'), 'utf8'), pl, { claves: ['hart1968'] });
  fs.writeFileSync(path.join(d, 'x.tex'), r.tex);
  const t = Date.now(), p = await latexmk(d);
  const log = fs.existsSync(d + '/x.log') ? fs.readFileSync(d + '/x.log', 'latin1') : p.stdout;
  const er = [...new Set(log.split('\n').filter((l) => /^(\.\/)?[^ ]+:\d+: |^! /.test(l)))].slice(0, 6), unk = [...new Set(log.split('\n').filter((l) => /undefined on input|Font shape .* undefined/.test(l)))].length;
  if (er.length || p.status) mal++;
  console.log(`${er.length || p.status ? '✗' : '✓'} ${path.basename(d)}  ${((Date.now() - t) / 1000).toFixed(1)}s  ${(log.match(/Output written.*\((\d+) page/) || [])[1]} pág  ${unk ? unk + ' avisos' : ''} ${r.avisos.join(' ')}`); er.forEach((e) => console.log('    ' + e));
  if (fs.existsSync(d + '/x.pdf')) { spawnSync('pdftoppm', ['-r', '60', '-png', '-l', '3', 'x.pdf', 'p'], { cwd: d }); if ('miniaturas' in ar) spawnSync('pdftoppm', ['-r', '45', '-png', '-singlefile', '-f', '1', '-l', '1', 'x.pdf', path.join(R, id, 'miniatura')], { cwd: d }); }
}
(async () => {
  const cola = [...casos];   // several at a time, leaving cores free
  await Promise.all(Array.from({ length: Math.max(2, Math.floor(require('os').cpus().length / 2)) }, async () => { while (cola.length) await caso(cola.shift()); }));
  console.log(mal ? `${mal} con errores` : 'todo bien');
})();
