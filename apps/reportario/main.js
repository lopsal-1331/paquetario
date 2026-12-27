// Reportario — proceso principal: ventana, biblioteca, compilación con LaTeX, plantillas, imágenes
const { app, BrowserWindow, ipcMain, dialog, shell, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const zlib = require('zlib');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');

const HOME = os.homedir();
const SELFTEST = process.env.REPORTARIO_SELFTEST;   // carpeta de salida de la autoprueba
const DATA_DIR = process.env.REPORTARIO_DATA || path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'reportario');
const CACHE = process.env.REPORTARIO_DATA ? path.join(DATA_DIR, 'cache') : path.join(process.env.XDG_CACHE_HOME || path.join(HOME, '.cache'), 'reportario');
const say = require('./i18n.js')(DATA_DIR, 'REPORTARIO');   // interface language
const Motor = require('./motor.js');
const STATE = path.join(DATA_DIR, 'estado.json');
const DE_SERIE = path.join(__dirname, 'plantillas'), COMUN = path.join(DE_SERIE, '_comun');
// Private templates: same layout as the built-in ones (<id>/ and _comun/), but outside the repository
const PRIVADAS = path.join(DATA_DIR, 'plantillas'), COMUN_PRIV = path.join(PRIVADAS, '_comun');
const enComun = (f) => { const n = path.basename(f), x = path.join(COMUN, n), y = path.join(COMUN_PRIV, n); return !fs.existsSync(x) && fs.existsSync(y) ? y : x; };
const FICHA = '.reportario.json';   // marca una carpeta como reporte
if (process.env.REPORTARIO_DATA) app.setPath('userData', path.join(DATA_DIR, 'electron'));

for (const d of [DATA_DIR, CACHE, path.join(CACHE, 'miniaturas')]) fs.mkdirSync(d, { recursive: true });
let win;
const run = (cmd, args, op = {}) => new Promise((ok, ko) => execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024, ...op }, (err, out) => (err ? ko(err) : ok(out))));
const readJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } };
const leerTxt = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const clave = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
// escribe en un temporal y renombra: si algo falla a medias, el original sigue entero
function escribir(f, txt) { const real = fs.existsSync(f) ? fs.realpathSync(f) : f, t = `${real}.tmp-rep`; fs.writeFileSync(t, txt); try { fs.chmodSync(t, fs.statSync(real).mode); } catch { /* nuevo */ } fs.renameSync(t, real); }

/* ---------- Ventana ---------- */
let cerrar = false;
function createWindow() {
  win = new BrowserWindow({
    width: 1560, height: 980, title: 'Reportario', backgroundColor: '#17161b', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, show: !SELFTEST,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, spellcheck: true, backgroundThrottling: !SELFTEST, offscreen: !!SELFTEST },
  });
  win.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  win.webContents.on('zoom-changed', () => win.webContents.setZoomLevel(0));
  win.webContents.session.setSpellCheckerLanguages(['es-ES', 'en-US']);
  win.removeMenu();
  win.loadFile('index.html');
  // antes de cerrar, la interfaz guarda (o pregunta, si es un .tex con cambios)
  win.on('close', (e) => { if (cerrar || SELFTEST) return; e.preventDefault(); win.webContents.send('cerrar'); });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('context-menu', (_e, p) => { if (p.misspelledWord) win.webContents.send('ortografia', { palabra: p.misspelledWord, sugerencias: p.dictionarySuggestions.slice(0, 6), x: p.x, y: p.y }); });
  win.webContents.on('before-input-event', (_e, i) => { if (i.type === 'keyDown' && i.control && i.shift && i.key.toLowerCase() === 'i') win.webContents.toggleDevTools(); });
  if (SELFTEST) {
    let ultima = null; win.webContents.on('paint', (_e, _r, img) => { ultima = img; });
    const captura = async () => { win.webContents.invalidate(); await new Promise((r) => setTimeout(r, 250)); return ultima.toPNG(); };
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message || e));
    win.webContents.once('did-finish-load', async () => {
      const js = (c) => win.webContents.executeJavaScript(c);
      try {
        await new Promise((r) => setTimeout(r, 1500));
        if (process.env.REPORTARIO_SELFTEST_JS) console.log('js:', await js(process.env.REPORTARIO_SELFTEST_JS));
        await new Promise((r) => setTimeout(r, 600));
        fs.writeFileSync(path.join(SELFTEST, 'ventana.png'), await captura());
        console.log('status:', await js("document.querySelector('#status-msg').textContent"));
      } catch (err) { console.error('FALLO', err); }
      app.exit(0);
    });
    ipcMain.handle('prueba:foto', async (_e, n) => { fs.writeFileSync(path.join(SELFTEST, path.basename(n) + '.png'), await captura()); });
  }
}
ipcMain.on('snips:eval', (e, codigo, m) => { try { e.returnValue = String(require('vm').runInNewContext(`let rv = ""; ${codigo}\n; rv`, { m }, { timeout: 100 })); } catch { e.returnValue = ''; } });
ipcMain.handle('app:cerrar', () => { cerrar = true; app.quit(); });
ipcMain.handle('orto:anadir', (_e, p) => win.webContents.session.addWordToSpellCheckerDictionary(p));
ipcMain.handle('orto:cambiar', (_e, p) => win.webContents.replaceMisspelling(p));
app.whenReady().then(() => { createWindow(); });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { for (const c of enCurso.values()) matar(c); });

/* ---------- Estado ---------- */
ipcMain.handle('state:load', () => readJSON(STATE, {}));
ipcMain.handle('state:save', (_e, st) => { escribir(STATE, JSON.stringify(st, null, 2)); return true; });

/* ---------- Biblioteca: REPORTES/<asignatura>/<trabajo>/ ---------- */
const DEFAULT_LIB = path.join(HOME, 'ESTUDIOS/MASTER/REPORTES');
const libRoot = () => process.env.REPORTARIO_LIB || readJSON(STATE, {}).libRoot || DEFAULT_LIB;
const misPlantillas = () => path.join(libRoot(), '_PLANTILLAS');
const safeName = (n) => String(n || '').replace(/[\/\\:*?"<>|]/g, '').replace(/^\.+/, '').replace(/\s+/g, ' ').trim();
const byName = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
const dentro = (p, d) => { p = path.resolve(p); d = path.resolve(d); return p === d || p.startsWith(d + path.sep); };
// Solo se toca la biblioteca y lo que ella haya abierto o elegido en un diálogo
const permitidas = new Set();
function externos() { return (readJSON(STATE, {}).externos || []).filter((f) => typeof f === 'string'); }
function puede(p) {
  if (dentro(p, libRoot()) || [...permitidas].some((d) => dentro(p, d)) || externos().some((f) => dentro(p, path.dirname(f)))) return true;
  throw new Error(say('That path is not in the library and you have not opened it'));
}
const thumbDe = (f) => { const t = path.join(CACHE, 'miniaturas', clave(f) + '.png'); try { return { thumb: t, thumbT: fs.statSync(t).mtimeMs }; } catch { return {}; } };
function reporteDe(dir) {   // carpeta de reporte → lo que se ve en la estantería
  const f = readJSON(path.join(dir, FICHA), null);
  if (!f?.texto) return null;
  const file = path.join(dir, path.basename(f.texto)), t = leerTxt(file);
  if (t === null) return null;
  const { meta } = Motor.leer(t);
  return { tipo: 'md', file, dir, name: meta.titulo || path.basename(dir), meta, mtime: fs.statSync(file).mtimeMs, ...thumbDe(file) };
}
function texDe(file) {
  const t = leerTxt(file); if (t === null) return null;
  const m = t.match(/^[^%\n]*\\(?:titulo|title)\s*(?:\[[^\]]*\])?\{/m); let name = path.basename(file);
  if (m) { const a = m.index + m[0].length - 1, z = Motor.grupo(t, a); if (z > 0) name = t.slice(a + 1, z - 1).replace(/\\\\/g, ' ').replace(/\\\w+\*?|[{}]/g, '').replace(/\s+/g, ' ').trim() || name; }
  return { tipo: 'tex', file, dir: path.dirname(file), name, meta: {}, mtime: fs.statSync(file).mtimeMs, ...thumbDe(file) };
}
function carpeta(dir, name) {
  const docs = [], folders = [];
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith('.') || d.name === '_PLANTILLAS') continue;
    const p = path.join(dir, d.name), r = reporteDe(p);
    if (r) docs.push(r); else if (!/^(imagenes|figuras|images)$/i.test(d.name)) folders.push([d.name, p]);
  }
  docs.sort((a, b) => b.mtime - a.mtime);
  return { name, dir, docs, folders: folders.sort((a, b) => byName(a[0], b[0])).map(([n, p]) => carpeta(p, n)) };
}
ipcMain.handle('lib:list', () => {
  const root = libRoot(); fs.mkdirSync(root, { recursive: true });
  const ext = externos().filter((f) => !(f.endsWith('.md') && dentro(f, root))).map((f) => (fs.existsSync(f) ? (f.endsWith('.md') ? reporteDe(path.dirname(f)) : texDe(f)) : null)).filter(Boolean);
  return { root, tree: carpeta(root, ''), externos: ext };
});
ipcMain.handle('lib:choose-root', async () => {
  const r = await dialog.showOpenDialog(win, { title: say('Folder of the reports'), defaultPath: libRoot(), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const st = readJSON(STATE, {}); st.libRoot = r.filePaths[0]; escribir(STATE, JSON.stringify(st, null, 2)); return st.libRoot;
});
ipcMain.handle('lib:new-folder', (_e, name) => {
  name = safeName(name); if (!name || name === '_PLANTILLAS') return null;
  const d = path.join(libRoot(), name); if (fs.existsSync(d)) throw new Error(say('That subject already exists')); fs.mkdirSync(d, { recursive: true }); return d;
});
ipcMain.handle('dlg:carpeta', async (_e, title) => {
  const r = await dialog.showOpenDialog(win, { title: title || say('Choose a folder'), defaultPath: path.join(HOME, 'ESTUDIOS/MASTER'), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return null; permitidas.add(r.filePaths[0]); return r.filePaths[0];
});
ipcMain.handle('lib:nuevo', (_e, { dir, name, meta, cuerpo }) => {
  puede(dir); name = safeName(name); if (!name) throw new Error(say('Give it a name'));
  const d = path.join(dir, name); if (fs.existsSync(d) && fs.readdirSync(d).length) throw new Error(say('There is already a folder with that name'));
  fs.mkdirSync(path.join(d, 'imagenes'), { recursive: true });
  const base = Motor.slug(name) || 'reporte', file = path.join(d, base + '.md');
  fs.writeFileSync(file, Motor.escribir(meta, cuerpo)); fs.writeFileSync(path.join(d, 'referencias.bib'), say("% References in BibTeX. Cite them in the text with [@key].\n"));
  fs.writeFileSync(path.join(d, FICHA), JSON.stringify({ texto: base + '.md' }));
  ponerEstilo(d, meta.plantilla); return file;
});
ipcMain.handle('lib:rename', (_e, { file, name }) => {   // reporte: se renombra su carpeta
  puede(file); name = safeName(name); if (!name) return null;
  const esMd = file.endsWith('.md'), de = esMd ? path.dirname(file) : file, a = path.join(path.dirname(de), name); if (a === de) return file;
  if (fs.existsSync(a)) throw new Error(say('That name already exists')); fs.renameSync(de, a);
  const nuevo = esMd ? path.join(a, path.basename(file)) : a; moverMini(file, nuevo); return nuevo;
});
const moverMini = (a, b) => { const x = thumbDe(a).thumb; if (x) fs.copyFileSync(x, path.join(CACHE, 'miniaturas', clave(b) + '.png')); };
ipcMain.handle('lib:move', (_e, { file, toDir }) => {
  puede(file); puede(toDir); const d = path.dirname(file), a = path.join(toDir, path.basename(d)); if (a === d) return file;
  if (fs.existsSync(a)) throw new Error(say('There is already a report with that name there'));
  try { fs.renameSync(d, a); } catch (e) { if (e.code !== 'EXDEV') throw e; fs.cpSync(d, a, { recursive: true }); fs.rmSync(d, { recursive: true }); }
  const n = path.join(a, path.basename(file)); moverMini(file, n); return n;
});
ipcMain.handle('lib:trash', async (_e, file) => { puede(file); if (!file.endsWith('.md') || !fs.existsSync(path.join(path.dirname(file), FICHA))) throw new Error(say('Only reports made with the app can be sent to the trash')); await shell.trashItem(path.dirname(file)); return true; });
ipcMain.handle('lib:buscar', (_e, q) => {
  q = q.toLowerCase(); const out = [];
  const ver = (c) => { for (const d of c.docs) { const { cuerpo } = Motor.leer(leerTxt(d.file) || ''); const ls = cuerpo.split('\n'); let n = 0; if (d.name.toLowerCase().includes(q)) out.push({ file: d.file, name: d.name, linea: 0, texto: '' }); ls.forEach((l, i) => { if (n < 4 && l.toLowerCase().includes(q)) { n++; out.push({ file: d.file, name: d.name, linea: i, texto: l.trim().slice(0, 200) }); } }); } c.folders.forEach(ver); };
  ver(carpeta(libRoot(), '')); return out.slice(0, 60);
});
// Guardar como…: copia la carpeta entera del reporte donde se elija
ipcMain.handle('doc:guardar-como', async (_e, { file, a: destinoPrueba }) => {
  puede(file); const dir = path.dirname(file); let a = SELFTEST && destinoPrueba;
  if (!a) { const r = await dialog.showSaveDialog(win, { title: say('Save the report as… (a folder with everything is created)'), buttonLabel: say('Save here'), defaultPath: path.join(path.dirname(dir), path.basename(dir) + ' (copia)') }); if (r.canceled || !r.filePath) return null; a = r.filePath; }
  if (dentro(a, dir)) throw new Error(say('It cannot be saved inside itself'));
  if (fs.existsSync(a)) throw new Error(say('There is already something with that name: choose another'));
  fs.cpSync(dir, a, { recursive: true }); permitidas.add(a); const n = path.join(a, path.basename(file)); moverMini(file, n); return n;
});

/* ---------- Abrir y guardar ---------- */
const EDITABLES = /\.(tex|cls|sty|bib|md|bst|cfg|def|txt|dat|csv)$/i, IMAGENES = /\.(png|jpe?g|pdf|eps|svg|webp|gif)$/i;
function listar(dir, re, max = 400, prof = 3) {
  const out = []; const ir = (d, p) => { if (p > prof || out.length > max) return; let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { if (e.name.startsWith('.') || /^(node_modules|__MACOSX)$/.test(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) ir(f, p + 1); else if (re.test(e.name)) out.push(path.relative(dir, f)); } };
  ir(dir, 0); return out.sort(byName);
}
function principalDe(file) {   // si es un trozo (\input), busca el .tex que lo contiene
  const t = leerTxt(file) || ''; const magia = t.match(/^\s*%\s*!T[eE]X\s+root\s*=\s*(.+?)\s*$/m);
  if (magia) { const r = path.resolve(path.dirname(file), magia[1]); if (fs.existsSync(r)) return r; }
  if (Motor.RE_CLASE.test(t) || !file.endsWith('.tex')) return file;
  const base = path.basename(file, '.tex');
  for (let d = path.dirname(file), i = 0; i < 3; i++, d = path.dirname(d)) for (const e of fs.readdirSync(d)) if (e.endsWith('.tex')) { const x = leerTxt(path.join(d, e)) || ''; if (Motor.RE_CLASE.test(x) && new RegExp(`\\\\(input|include|subfile)\\{[^}]*${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.tex)?\\}`).test(x)) return path.join(d, e); }
  return file;
}
ipcMain.handle('doc:elegir', async () => {
  const r = await dialog.showOpenDialog(win, { title: say('Open a .tex (the original is edited)'), defaultPath: path.join(HOME, 'ESTUDIOS/MASTER'), properties: ['openFile'], filters: [{ name: say('LaTeX and reports'), extensions: ['tex', 'md'] }] });
  if (r.canceled) return null; permitidas.add(path.dirname(r.filePaths[0])); return r.filePaths[0];
});
ipcMain.handle('doc:permitir', (_e, f) => { if (/\.tex$/i.test(f) && fs.existsSync(f)) { permitidas.add(path.dirname(f)); return true; } return false; });
ipcMain.handle('doc:abrir', (_e, f) => {
  puede(f); if (!fs.existsSync(f)) throw new Error(say('That file no longer exists'));
  if (f.endsWith('.md')) {
    const dir = path.dirname(f); if (!fs.existsSync(path.join(dir, FICHA))) throw new Error(say('That .md is not a Reportario report'));
    const { meta, cuerpo } = Motor.leer(leerTxt(f)); ponerEstilo(dir, meta.plantilla);
    return { tipo: 'md', file: f, dir, meta, cuerpo, mtime: fs.statSync(f).mtimeMs, archivos: listar(dir, /\.(sty|cls|bib)$|(^|\/)preambulo\.tex$/i, 60, 1), plantilla: plantilla(meta.plantilla) };
  }
  const main = principalDe(f), dir = path.dirname(main); permitidas.add(dir);
  return { tipo: 'tex', file: main, abierto: path.relative(dir, f), dir, archivos: listar(dir, /\.(tex|cls|sty|bib)$/i, 200).filter((x) => !/-blx\.bib$/.test(x)), datos: listar(dir, /\.(dat|csv|txt)$/i, 40) };
});
ipcMain.handle('doc:leer', (_e, f) => { puede(f); if (!EDITABLES.test(f)) throw new Error(say('It is not a text file')); const t = leerTxt(f); return t === null ? null : { texto: t.replace(/\r\n/g, '\n'), mtime: fs.statSync(f).mtimeMs }; });
ipcMain.handle('doc:mtime', (_e, f) => { puede(f); try { return fs.statSync(f).mtimeMs; } catch { return 0; } });
ipcMain.handle('doc:guardar', (_e, { file, texto, mtime, forzar }) => {
  puede(file); if (!EDITABLES.test(file)) throw new Error(say('It is not a text file'));
  if (!forzar && mtime && fs.existsSync(file) && Math.abs(fs.statSync(file).mtimeMs - mtime) > 1.5) return { conflicto: true };   // lo ha cambiado otro programa
  fs.mkdirSync(path.dirname(file), { recursive: true }); escribir(file, texto); return { mtime: fs.statSync(file).mtimeMs };
});
ipcMain.handle('shell:open', (_e, p) => { puede(p); return shell.openPath(p); });
ipcMain.handle('shell:mostrar', (_e, p) => { puede(p); shell.showItemInFolder(p); });

/* ---------- Plantillas ---------- */
const dirPlantilla = (id) => { id = String(id || ''); if (id.startsWith('mia:')) { const d = path.join(misPlantillas(), safeName(id.slice(4))); if (fs.existsSync(path.join(d, 'plantilla.json'))) return d; } else if (/^[\w-]+$/.test(id)) { const d = [DE_SERIE, PRIVADAS].map((x) => path.join(x, id)).find((x) => fs.existsSync(path.join(x, 'plantilla.json'))); if (d) return d; } return path.join(DE_SERIE, 'clasico'); };
function plantilla(id) {
  const d = dirPlantilla(id), j = readJSON(path.join(d, 'plantilla.json'), {}), mia = d.startsWith(misPlantillas());
  if (LANG !== 'es' && !mia && j.en) Object.assign(j, j.en, { defecto: { ...j.defecto, ...j.en.defecto } });   // built-in templates have their texts in English too
  delete j.en;
  const tex = leerTxt(path.join(d, 'plantilla.tex')) ?? leerTxt(path.join(COMUN, 'plantilla.tex')), mini = path.join(d, 'miniatura.png');
  return { ...j, id: mia ? 'mia:' + path.basename(d) : path.basename(d), mia, dir: d, tex, miniatura: fs.existsSync(mini) ? mini : null, miniT: fs.existsSync(mini) ? fs.statSync(mini).mtimeMs : 0 };
}
ipcMain.handle('pl:lista', () => {
  const de = (d, pre) => (fs.existsSync(d) ? fs.readdirSync(d).filter((n) => n !== '_comun' && fs.existsSync(path.join(d, n, 'plantilla.json'))).map((n) => plantilla(pre + n)) : []);
  const G = ['Académicas', 'Modernas', 'Cálidas', 'Cortas', 'Academic', 'Modern', 'Warm', 'Short'], O = { indexOf: (g) => (G.indexOf(g) < 0 ? -1 : G.indexOf(g) % 4) };
  return [...de(misPlantillas(), 'mia:').map((p) => ({ ...p, grupo: say('Mine') })), ...[...de(DE_SERIE, ''), ...de(PRIVADAS, '').filter((p) => p.dir.startsWith(PRIVADAS))].sort((a, b) => O.indexOf(a.grupo) - O.indexOf(b.grupo))];
});
ipcMain.handle('pl:leer', (_e, id) => plantilla(id));
const AUX = /\.(aux|log|out|toc|lof|lot|bbl|blg|bcf|run\.xml|fls|fdb_latexmk|synctex\.gz|synctex|nav|snm|vrb)$|^\.|^__MACOSX$/i;
// archivos que un reporte necesita de su plantilla: { nombre: ruta }
function piezas(id) {
  const d = dirPlantilla(id), j = readJSON(path.join(d, 'plantilla.json'), {}), out = {};
  for (const f of ['reportario.sty', ...(j.archivosComunes || [])]) out[f] = enComun(f);
  const ir = (sub) => { for (const e of fs.readdirSync(path.join(d, sub), { withFileTypes: true })) { const r = path.join(sub, e.name); if (AUX.test(e.name) || (!sub && /^(plantilla\.(json|tex)|miniatura\.png|ejemplo\.(md|bib)|original)$/.test(e.name))) continue; if (e.isDirectory()) ir(r); else out[r] = path.join(d, r); } };
  ir(''); return out;
}
// Copia el estilo junto al reporte (así la carpeta compila en Overleaf). Si has retocado un archivo, se respeta.
function ponerEstilo(dir, id) {
  const fj = path.join(dir, FICHA), f = readJSON(fj, {}), antes = f.estilo || {}, cambia = f.plantilla !== undefined && f.plantilla !== id, ps = piezas(id), est = {};
  const h = (x) => clave(fs.readFileSync(x).toString('latin1'));
  if (cambia) for (const r of Object.keys(antes)) { const x = path.join(dir, r); if (!ps[r] && dentro(x, dir) && fs.existsSync(x) && h(x) === antes[r]) fs.rmSync(x); }
  for (const [r, de] of Object.entries(ps)) {
    const x = path.join(dir, r), nuevo = h(de);
    if (fs.existsSync(x)) {
      const hx = h(x);
      if (hx === nuevo) { est[r] = nuevo; continue; }
      if (hx !== antes[r]) {   // retocado a mano: al cambiar de plantilla se guarda una copia; si no, no se toca
        if (!cambia) { est[r] = antes[r] || ''; continue; }
        fs.copyFileSync(x, path.join(dir, `${r}.anterior`));
      }
    }
    fs.mkdirSync(path.dirname(x), { recursive: true }); fs.copyFileSync(de, x); est[r] = nuevo;
  }
  const n = JSON.stringify({ ...f, plantilla: id, estilo: est }, null, 1); if (n !== leerTxt(fj)) fs.writeFileSync(fj, n);
}
ipcMain.handle('pl:poner', (_e, { file, id }) => { puede(file); ponerEstilo(path.dirname(file), id); return { plantilla: plantilla(id), archivos: listar(path.dirname(file), /\.(sty|cls|bib)$|(^|\/)preambulo\.tex$/i, 60, 1) }; });
function libre(dir, n) { let x = n, i = 2; while (fs.existsSync(path.join(dir, x))) x = `${n} ${i++}`; return x; }
ipcMain.handle('pl:duplicar', (_e, { id, nombre, desde }) => {   // desde: carpeta de un reporte con el estilo retocado
  const d = dirPlantilla(id), base = misPlantillas(); fs.mkdirSync(base, { recursive: true });
  const n = libre(base, safeName(nombre)), a = path.join(base, n), j = readJSON(path.join(d, 'plantilla.json'), {}); fs.mkdirSync(a);
  for (const [r, de] of Object.entries(piezas(id))) { fs.mkdirSync(path.dirname(path.join(a, r)), { recursive: true }); const suyo = desde && puede(desde) && path.join(desde, r); fs.copyFileSync(suyo && fs.existsSync(suyo) ? suyo : de, path.join(a, r)); }
  fs.writeFileSync(path.join(a, 'plantilla.tex'), plantilla(id).tex); if (fs.existsSync(path.join(d, 'miniatura.png'))) fs.copyFileSync(path.join(d, 'miniatura.png'), path.join(a, 'miniatura.png'));
  delete j.archivosComunes; fs.writeFileSync(path.join(a, 'plantilla.json'), JSON.stringify({ ...j, nombre: n, grupo: say('Mine') }, null, 2)); return 'mia:' + n;
});
ipcMain.handle('pl:json', (_e, { id, cambios }) => { if (!id.startsWith('mia:')) throw new Error(say('Built-in templates cannot be changed: duplicate it')); const f = path.join(dirPlantilla(id), 'plantilla.json'); escribir(f, JSON.stringify({ ...readJSON(f, {}), ...cambios }, null, 2)); return plantilla(id); });
ipcMain.handle('pl:borrar', async (_e, id) => { if (!id.startsWith('mia:')) return false; const d = dirPlantilla(id); if (!dentro(d, misPlantillas())) return false; await shell.trashItem(d); return true; });
ipcMain.handle('pl:abrir', (_e, id) => {
  const p = plantilla(id); if (!p.mia) throw new Error(say('Built-in templates cannot be changed: duplicate it')); permitidas.add(p.dir);
  return { tipo: 'plantilla', id: p.id, mia: p.mia, file: path.join(p.dir, 'plantilla.tex'), dir: p.dir, plantilla: p, archivos: ['plantilla.tex', ...listar(p.dir, /\.(sty|cls|bib|tex)$/i, 100, 2).filter((x) => x !== 'plantilla.tex' && x !== 'original' && !x.startsWith('original/'))], ejemplo: leerTxt(path.join(p.dir, 'ejemplo.md')) ?? leerTxt(path.join(COMUN, LANG === 'es' ? 'ejemplo.md' : 'ejemplo.en.md')), ejemploBib: leerTxt(path.join(COMUN, 'ejemplo.bib')) };
});
ipcMain.handle('pl:ejemplo', () => leerTxt(path.join(COMUN, LANG === 'es' ? 'ejemplo.md' : 'ejemplo.en.md')));
ipcMain.handle('pl:elegir', async () => {
  const r = await dialog.showOpenDialog(win, { title: say('Import template: the .zip (Overleaf), the main .tex or its .cls'), properties: ['openFile'], filters: [{ name: say('LaTeX templates'), extensions: ['zip', 'tex', 'cls'] }] });
  return r.canceled ? null : r.filePaths[0];
});
// Importa .zip / carpeta / .tex / .cls. Si hay varios .tex principales, devuelve la lista para elegir.
ipcMain.handle('pl:importar', async (_e, { ruta, principal, nombre }) => {
  let dir = ruta, tmp = null; const st = fs.statSync(ruta);
  try {
    if (/\.zip$/i.test(ruta)) {
      tmp = fs.mkdtempSync(path.join(CACHE, 'importa-')); const lista = (await run('unzip', ['-Z1', ruta])).split('\n').filter(Boolean);
      if (lista.some((x) => x.startsWith('/') || x.split('/').includes('..'))) throw new Error(say('That zip has strange paths: it was not opened'));
      const total = +((await run('unzip', ['-l', ruta])).trim().split('\n').pop().trim().split(/\s+/)[0]); if (total > 300e6) throw new Error(say('That zip is too big once unpacked'));
      await run('unzip', ['-qq', '-o', ruta, '-d', tmp]); dir = tmp;
      const quita = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isSymbolicLink()) fs.rmSync(f); else if (e.isDirectory()) quita(f); } }; quita(tmp);
    } else if (!st.isDirectory()) { dir = path.dirname(ruta); if (/\.tex$/i.test(ruta)) principal = path.basename(ruta); }
    const texs = listar(dir, /\.tex$/i, 300, 3).filter((x) => { const t = leerTxt(path.join(dir, x)) || ''; return Motor.RE_CLASE.test(t) && t.includes('\\begin{document}'); });
    if (!principal && /\.cls$/i.test(ruta)) { const c = path.basename(ruta, '.cls'); principal = texs.find((x) => new RegExp(`\\\\documentclass[^{]*\\{${c.replace(/[^\w-]/g, '.')}\\}`).test(leerTxt(path.join(dir, x)))) || ':clase:' + c; }
    if (!principal) { if (!texs.length) throw new Error(say("No main .tex found (with \\documentclass and \\begin{document})")); if (texs.length > 1) return { elegir: texs }; principal = texs[0]; }
    let original, raiz = dir;
    if (principal.startsWith(':clase:')) original = `\\documentclass{${principal.slice(7)}}\n\\title{Título}\n\\author{Autora}\n\\begin{document}\n\\maketitle\n\\section{Uno}\n\\end{document}\n`;
    else { const p = path.join(dir, principal); if (!dentro(p, dir)) throw new Error(say('Invalid path')); original = leerTxt(p); raiz = path.dirname(p); }
    const r = Motor.comoPlantilla(original), base = misPlantillas(); fs.mkdirSync(base, { recursive: true });
    const n = libre(base, safeName(nombre || (tmp || st.isDirectory() ? path.basename(ruta).replace(/\.zip$/i, '') : path.basename(principal.replace(':clase:', '')).replace(/\.tex$/i, ''))) || say('Template')), a = path.join(base, n); fs.mkdirSync(a);
    try {
      // clases y estilos siempre; imágenes y trozos solo si la plantilla los nombra
      const nombra = (x, donde) => donde.includes(path.basename(x)) || donde.includes(path.basename(x).replace(/\.\w+$/, '') + '}');
      const est = listar(raiz, /\.(cls|sty|bst|cfg|def|clo|ldf|ist|bbx|cbx|lbx|ttf|otf|pfb|tfm|fd)$/i, 200, 3), txtEst = r.tex + est.filter((x) => /\.(cls|sty)$/i.test(x)).map((x) => leerTxt(path.join(raiz, x))).join('\n');
      const usa = listar(raiz, /\.(png|jpe?g|pdf|eps|tex)$/i, 400, 3).filter((x) => x !== path.basename(principal) && nombra(x, txtEst));
      for (const x of [...est, ...usa]) { if (x === 'reportario.sty') continue; const z = path.join(a, x); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.copyFileSync(path.join(raiz, x), z); }
      fs.writeFileSync(path.join(a, 'plantilla.tex'), r.tex); fs.mkdirSync(path.join(a, 'original')); fs.writeFileSync(path.join(a, 'original', path.basename(principal.replace(':clase:', '')).replace(/\.tex$/, '') + '.tex'), original);
      // colores que define → papeles de la paleta, por luminosidad y viveza
      const cs = [...new Map(Motor.coloresTex(txtEst).map((c) => [c.nombre, c])).values()], paleta = Motor.paletaDe({}, {}), colores = {};
      for (const [k, c] of Object.entries(Motor.papeles(cs))) { colores[k] = c.nombre; paleta[k] = c.hex; }
      const cap = /\\documentclass[^{]*\{(report|book|scrreprt|scrbook|memoir)\}/.test(original) || /^[^%\n]*\\chapter\b/m.test(original), propio = Motor.columnasTex(original);
      const uc = /doscolumnas/.test(txtEst);
      const j = { nombre: n, grupo: say('Mine'), descripcion: (say('Imported from') + ' ') + path.basename(ruta), importada: true, capitulos: cap, paleta, colores, coloresPropios: cs.map((c) => ({ nombre: c.nombre, hex: c.hex })), ...(uc ? { opcionColumnas: { 1: 'unacolumna', 2: 'doscolumnas' } } : {}), portada: { completa: '', cabecera: '', no: '' }, defecto: { columnas: propio || 1, portada: 'cabecera' } };
      fs.writeFileSync(path.join(a, 'plantilla.json'), JSON.stringify(j, null, 2));
    } catch (e) { fs.rmSync(a, { recursive: true, force: true }); throw e; }
    return { id: 'mia:' + n };
  } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
});

/* ---------- Compilar ----------
   Se compila lo que hay en pantalla sin tocar tus archivos: los textos van a ~/.cache/reportario/<doc>/src
   y TeX los busca ahí antes que en la carpeta del trabajo. */
const enCurso = new Map();
const matar = (p) => { try { process.kill(-p.pid, 'SIGKILL'); } catch { /* ya no está */ } };
function motorTex(t) { const m = t.match(/^\s*%\s*!T[eE]X\s+(?:TS-)?program\s*=\s*(\w+)/mi); const x = (m?.[1] || '').toLowerCase(); if (/lua/.test(x)) return '-lualatex'; if (/xe/.test(x)) return '-xelatex'; if (/pdf/.test(x)) return '-pdf'; return /^[^%\n]*\\(usepackage|RequirePackage)(\[[^\]]*\])?\{[^}]*\b(fontspec|unicode-math)\b/m.test(t) ? '-xelatex' : '-pdf'; }
function dirsDe(file) { const b = path.join(CACHE, clave(file)); return { base: b, src: path.join(b, 'src'), out: path.join(b, 'out') }; }
const trabajo = (rel) => Motor.slug(path.basename(rel).replace(/\.\w+$/, '')) || 'reporte';
ipcMain.handle('tex:compilar', async (_e, { file, dir, principal, ficheros, limpio }) => {
  puede(dir); const { src, out } = dirsDe(file), t0 = Date.now(); if (enCurso.has(file)) matar(enCurso.get(file));
  if (limpio) fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(src, { recursive: true });
  // solo los textos de ahora (y sin tocar la fecha de los que no cambian, para que latexmk no repita trabajo)
  const quiere = new Set(Object.keys(ficheros).map((r) => path.join(src, r)));
  const limpiar = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) limpiar(f); else if (!quiere.has(f)) fs.rmSync(f); } }; limpiar(src);
  for (const [r, t] of Object.entries(ficheros)) { const f = path.join(src, r); if (!dentro(f, src)) throw new Error(say('Invalid path')); if (leerTxt(f) !== t) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); } if (path.dirname(r) !== '.') fs.mkdirSync(path.join(out, path.dirname(r)), { recursive: true }); }
  for (const s of listar(dir, /\.tex$/i, 200, 3)) if (s.includes('/')) fs.mkdirSync(path.join(out, path.dirname(s)), { recursive: true });   // \include escribe su .aux ahí
  const job = trabajo(principal), busca = `${src}:${dir}:${COMUN}:${COMUN_PRIV}:`;
  const env = { ...process.env, TEXINPUTS: busca, BIBINPUTS: busca, BSTINPUTS: busca, max_print_line: '1000', openin_any: 'a' };
  const args = ['-norc', motorTex(ficheros[principal] || ''), '-synctex=1', '-interaction=nonstopmode', '-file-line-error', '-no-shell-escape', '-f', `-jobname=${job}`, `-outdir=${out}`, path.join(src, principal)];
  let salida = '';
  const p = spawn('latexmk', args, { cwd: dir, env, detached: true }); enCurso.set(file, p);
  const tope = setTimeout(() => { salida += '\nTIEMPO'; matar(p); }, 120000);
  p.stdout.on('data', (d) => (salida += d)); p.stderr.on('data', (d) => (salida += d));
  const cod = await new Promise((ok) => { p.on('close', ok); p.on('error', (e) => { salida += e.message; ok(-1); }); }); clearTimeout(tope);
  if (enCurso.get(file) !== p) return { cancelado: true }; enCurso.delete(file);
  const pdf = path.join(out, job + '.pdf'), log = (() => { try { return fs.readFileSync(path.join(out, job + '.log'), 'latin1'); } catch { return salida; } })();
  const hay = fs.existsSync(pdf) && fs.statSync(pdf).mtimeMs > 0;
  const er = errores(Buffer.from(log, 'latin1').toString('utf8'), src, dir);
  const blg = leerTxt(path.join(out, job + '.blg')) || ''; for (const m of blg.matchAll(/didn't find a database entry for "([^"]+)"/g)) er.push({ tipo: 'aviso', msg: `${say('The reference “')}${m[1]}${say('” is not in the .bib')}`, cita: m[1] });
  if (/TIEMPO$/.test(salida)) er.unshift({ tipo: 'error', msg: say('LaTeX took more than 2 minutes and was stopped (a loop?)') });
  if (cod === -1) er.unshift({ tipo: 'error', msg: (say('Could not run latexmk:') + ' ') + salida.trim() });
  const fallo = er.some((e) => e.tipo === 'error');
  return { ok: hay && !fallo, pdf: hay ? pdf : null, datos: hay ? fs.readFileSync(pdf) : null, nuevo: hay && fs.statSync(pdf).mtimeMs >= t0 - 1000, errores: er, ms: Date.now() - t0, log: path.join(out, job + '.log') };
});
ipcMain.handle('tex:log', (_e, f) => { if (!dentro(f, CACHE) || !f.endsWith('.log')) throw new Error(say('Invalid path')); return fs.readFileSync(f, 'latin1').slice(-400000); });
ipcMain.handle('tex:parar', (_e, file) => { if (enCurso.has(file)) matar(enCurso.get(file)); });
const EXPLICA = [
  [/Undefined control sequence/, (x) => `${say('Unknown command')}${x ? `: ${x}` : ''}${say('. Is it well spelled, or is a package missing?')}`], [/Missing \$ inserted/, () => say("Missing $: there is something of a formula (_, ^, \\alpha…) outside a formula")],
  [/File `([^']+)' not found/, (_x, m) => `${say('File not found “')}${m[1]}${say('”')}`], [/Missing (\}|\{) inserted/, (_x, m) => `${say('Missing brace')} ${m[1]}`], [/Extra \}, or forgotten/, () => say('Extra brace } (or missing $)')], [/Runaway argument|Paragraph ended before/, () => say('A brace { is never closed')],
  [/Environment (\S+) undefined/, (_x, m) => `${say('The environment “')}${m[1]}${say('” does not exist in this template')}`], [/\\begin\{([^}]+)\}.* ended by \\end\{([^}]+)\}/, (_x, m) => `\\begin{${m[1]}${say("} is closed with \\end{")}${m[2]}}`], [/Misplaced alignment tab/, () => say("There is an & outside a table (write \\&)")], [/Extra alignment tab/, () => say('A row of the table has more columns than fit')],
  [/Double (subscript|superscript)/, (_x, m) => `${say('Two')} ${m[1] === 'subscript' ? say('subscripts') : say('superscripts')} ${say('in a row: group them with braces')}`], [/Too many unprocessed floats/, () => say('Too many figures together with no text: fix them in place (⚙ Document)')], [/Unicode character (.+?) \(U/, (_x, m) => `${say('The character “')}${m[1]}${say('” does not exist in LaTeX')}`],
  [/Something's wrong--perhaps a missing \\item/, () => say("Missing \\item in a list")], [/There's no line here to end/, () => say("There is a \\\\ with no line to break")], [/Command (\S+) already defined/, (_x, m) => `${m[1]} ${say('was already defined')}`], [/Unknown graphics extension|Cannot determine size/, () => say('Image format not supported by LaTeX: use PNG, JPG or PDF')], [/shell.escape/i, () => say('This template asks to run programs (e.g. minted), which is not allowed for safety')],
];
function errores(log, src, dir) {
  const ls = log.split('\n'), out = [], ve = new Set();
  const donde = (f) => { const a = path.resolve(dir, f); return dentro(a, src) ? path.relative(src, a) : dentro(a, dir) ? path.relative(dir, a) : path.basename(a); };
  ls.forEach((l, i) => {
    let m = l.match(/^(.+?\.\w+):(\d+): (.+)$/), file = null, linea = null, msg;
    if (m && !/^\s/.test(l)) { file = donde(m[1]); linea = +m[2] - 1; msg = m[3]; } else if ((m = l.match(/^! (.+)$/))) { msg = m[1]; const n = ls.slice(i, i + 8).join('\n').match(/^l\.(\d+)/m); if (n) linea = +n[1] - 1; }
    else {
      if ((m = l.match(/^(?:LaTeX|Package \w+) Warning: (Citation|Reference) [`']([^']+)' .*undefined/)) && !ve.has(m[2])) { ve.add(m[2]); out.push({ tipo: 'aviso', msg: m[1] === 'Citation' ? `${say('The citation “')}${m[2]}${say('” is not in the .bib')}` : `${say('The reference “')}${m[2]}${say('” does not exist')}`, [m[1] === 'Citation' ? 'cita' : 'ref']: m[2] }); }
      else if ((m = l.match(/^Overfull \\hbox \((\d+)[\d.]*pt too wide\).*?lines? (\d+)/)) && +m[1] > 12) out.push({ tipo: 'aviso', leve: true, msg: `${say('Something sticks out')} ${m[1]} ${say('pt on the right')}`, linea: +m[2] - 1 });
      return;
    }
    if (/^ ==> Fatal|^\s*==>/.test(msg) || /Emergency stop/.test(msg)) return;
    const ctx = ls.slice(i + 1, i + 6).join('\n'), cs = /Undefined control/.test(msg) ? (ctx.match(/^(?:<[^>]*>|l\.\d+).*?(\\[a-zA-Z@]+)\s*$/m) || [])[1] : null;
    let es = msg; for (const [re, f] of EXPLICA) { const x = msg.match(re); if (x) { es = f(cs, x); break; } }
    const k = es + file + linea; if (ve.has(k)) return; ve.add(k); out.push({ tipo: 'error', msg: es, original: msg, file, linea });
  });
  return out.slice(0, 40);
}
ipcMain.handle('tex:copiar-pdf', (_e, { file, destino }) => {   // PDF al lado del documento
  puede(destino); const { out } = dirsDe(file), p = path.join(out, trabajo(path.basename(file)) + '.pdf'); if (!fs.existsSync(p)) return false; fs.copyFileSync(p, destino); return true;
});
ipcMain.handle('tex:exportar', async (_e, { file, nombre, dir }) => {
  puede(file); const p = path.join(dirsDe(file).out, trabajo(path.basename(file)) + '.pdf'); if (!fs.existsSync(p)) throw new Error(say('There is no PDF yet: compile it first'));
  if (SELFTEST) { const d = path.join(SELFTEST, safeName(nombre) + '.pdf'); fs.copyFileSync(p, d); return d; }
  const r = await dialog.showSaveDialog(win, { title: say('Save PDF'), defaultPath: path.join(dir, safeName(nombre) + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] }); if (r.canceled) return null; fs.copyFileSync(p, r.filePath); permitidas.add(r.filePath); return r.filePath;
});
ipcMain.handle('tex:zip', async (_e, { file, nombre }) => {   // carpeta lista para Overleaf
  puede(file); const dir = path.dirname(file); let a = SELFTEST ? path.join(SELFTEST, safeName(nombre) + '.zip') : null;
  if (!a) { const r = await dialog.showSaveDialog(win, { title: say('Export .zip for Overleaf'), defaultPath: path.join(path.dirname(dir), safeName(nombre) + '.zip'), filters: [{ name: 'ZIP', extensions: ['zip'] }] }); if (r.canceled) return null; a = r.filePath; }
  const fs1 = listar(dir, /./, 2000, 6).filter((x) => !AUX.test(path.basename(x)) && !/\.(anterior|zip|tmp-rep)$/.test(x)); if (fs.existsSync(a)) fs.rmSync(a);
  await run('zip', ['-q', a, ...fs1.map((x) => './' + x)], { cwd: dir }); permitidas.add(a); return a;
});
// miniatura de la primera página para la estantería (o para una plantilla mía)
ipcMain.handle('mini:guardar', (_e, { file, data, id }) => { const b = Buffer.from(String(data).replace(/^data:image\/png;base64,/, ''), 'base64'); if (id) { if (!id.startsWith('mia:')) return; fs.writeFileSync(path.join(dirPlantilla(id), 'miniatura.png'), b); } else fs.writeFileSync(path.join(CACHE, 'miniaturas', clave(file) + '.png'), b); });

/* ---------- SyncTeX: PDF ↔ texto ---------- */
const entradas = new Map();
function entradasDe(pdf) {
  const s = pdf.replace(/\.pdf$/, '.synctex.gz'); let t; try { t = fs.statSync(s).mtimeMs; } catch { return []; } const c = entradas.get(s); if (c?.t === t) return c.v;
  const v = [...zlib.gunzipSync(fs.readFileSync(s)).toString('latin1').matchAll(/^Input:\d+:(.+)$/gm)].map((m) => Buffer.from(m[1], 'latin1').toString('utf8')); entradas.set(s, { t, v }); return v;
}
ipcMain.handle('sync:a-texto', async (_e, { file, dir, pag, x, y }) => {
  const { src, out } = dirsDe(file), pdf = path.join(out, trabajo(path.basename(file)) + '.pdf'); const o = await run('synctex', ['edit', '-o', `${pag}:${x}:${y}:${pdf}`], { cwd: dir }).catch(() => '');
  const f = (o.match(/^Input:(.+)$/m) || [])[1], l = (o.match(/^Line:(\d+)/m) || [])[1]; if (!f) return null; const a = path.resolve(dir, f);
  return { rel: dentro(a, src) ? path.relative(src, a) : dentro(a, dir) ? path.relative(dir, a) : null, linea: +l - 1 };
});
ipcMain.handle('sync:a-pdf', async (_e, { file, dir, rel, linea, col }) => {
  const { src, out } = dirsDe(file), pdf = path.join(out, trabajo(path.basename(file)) + '.pdf'), q = [path.join(src, rel), path.join(dir, rel)]; const inp = entradasDe(pdf).find((i) => q.includes(path.resolve(dir, i))); if (!inp) return null;
  const o = await run('synctex', ['view', '-i', `${linea + 1}:${(col || 0) + 1}:${inp}`, '-o', pdf], { cwd: dir }).catch(() => ''); const r = [];
  for (const b of o.split(/^Output:/m).slice(1)) { const n = (k) => +(b.match(new RegExp(`^${k}:([-\\d.]+)`, 'm')) || [])[1]; const c = { pag: n('Page'), x: n('h'), y: n('v'), w: n('W'), h: n('H') }; if (c.pag && c.h < 500) r.push(c); }
  return r.slice(0, 12);
});

/* ---------- Imágenes ---------- */
const sana = (n) => { const e = path.extname(n).toLowerCase(); return (Motor.slug(path.basename(n, path.extname(n))) || 'imagen') + (e === '.jpeg' ? '.jpg' : e); };
const unica = (d, n) => { const e = path.extname(n), b = path.basename(n, e); let f = n, i = 2; while (fs.existsSync(path.join(d, f))) f = `${b}-${i++}${e}`; return f; };
function carpetaFotos(dir) { for (const c of ['imagenes', 'figuras', 'figures', 'images', 'img', 'fig', 'Imagenes', 'Figuras']) if (fs.existsSync(path.join(dir, c))) return c; return 'imagenes'; }
async function meterFoto(dir, { from, name, data }) {
  const c = carpetaFotos(dir), d = path.join(dir, c); fs.mkdirSync(d, { recursive: true }); let n = sana(from ? path.basename(from) : name || 'pegada.png'); const e = path.extname(n); let orig = from;
  if (!/^\.(png|jpg|pdf|eps|svg|webp|gif|avif|bmp|tiff?)$/.test(e)) throw new Error(say('It does not look like an image'));
  // se copia siempre, también si ya estaba en la carpeta: salvo que esté en su sitio y valga tal cual
  if (from && dentro(from, dir) && /^\.(png|jpg|pdf|eps)$/.test(e) && !/[\s#%&{}~]/.test(path.relative(dir, from))) return path.relative(dir, from);
  if (!from) { orig = path.join(CACHE, 'tmp-' + clave(String(Math.random())) + e); fs.writeFileSync(orig, Buffer.from(data, 'base64')); }
  try {
    if (e === '.svg') { n = unica(d, n.replace(/\.svg$/, '.pdf')); await run('rsvg-convert', ['-f', 'pdf', '-o', path.join(d, n), orig]); }
    else if (/^\.(webp|gif|avif|bmp|tiff?)$/.test(e)) { n = unica(d, n.replace(/\.\w+$/, '.png')); await run('magick', [`${orig}[0]`, path.join(d, n)]); }
    else { n = unica(d, n); fs.copyFileSync(orig, path.join(d, n)); }
  } finally { if (!from) fs.rmSync(orig, { force: true }); }
  return `${c}/${n}`;
}
ipcMain.handle('img:guardar', (_e, a) => { puede(a.dir); return meterFoto(a.dir, a); });
ipcMain.handle('img:elegir', async (_e, dir) => {
  puede(dir); const r = await dialog.showOpenDialog(win, { title: say('Add images'), properties: ['openFile', 'multiSelections'], filters: [{ name: say('Images'), extensions: ['png', 'jpg', 'jpeg', 'pdf', 'svg', 'webp', 'gif', 'avif', 'eps'] }] });
  const out = []; if (!r.canceled) for (const f of r.filePaths) out.push(await meterFoto(dir, { from: f })); return out;
});
ipcMain.handle('img:lista', (_e, dir) => { puede(dir); return listar(dir, /\.(png|jpe?g|pdf|eps)$/i, 300, 3); });
// para verlas en la app: las PNG/JPG tal cual; las PDF, convertidas a PNG en la caché
ipcMain.handle('img:ver', async (_e, { dir, rel }) => {
  puede(dir); let f = path.resolve(dir, rel); if (!path.extname(f) || !fs.existsSync(f)) f = ['.pdf', '.png', '.jpg', '.jpeg'].map((e) => f + e).find((x) => fs.existsSync(x)) || f; if (!fs.existsSync(f) || !IMAGENES.test(f)) return null; if (!dentro(f, dir)) puede(f); const t = fs.statSync(f).mtimeMs;
  if (!/\.(pdf|eps)$/i.test(f)) return { ruta: f, t }; const p = path.join(CACHE, 'miniaturas', 'f' + clave(f + t)); if (!fs.existsSync(p + '.png')) await run('pdftoppm', ['-png', '-singlefile', '-r', '90', f, p]).catch(() => {}); return fs.existsSync(p + '.png') ? { ruta: p + '.png', t } : null;
});
ipcMain.handle('img:borrar', async (_e, { dir, rel }) => { const f = path.resolve(dir, rel); puede(f); if (!dentro(f, dir) || !IMAGENES.test(f)) throw new Error(say('That image is not in the folder of the work')); await shell.trashItem(f); return true; });

/* ---------- Referencias por DOI ---------- */
// Biblioteca del Referenciario (solo lectura): library.bib en su carpeta
function bibReferenciario() {
  if (process.env.REPORTARIO_SELFTEST && !process.env.REPORTARIO_REFS) return ''; let r = process.env.REPORTARIO_REFS;
  if (!r) { let st = {}; try { st = JSON.parse(fs.readFileSync(path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'referenciario/state.json'), 'utf8')); } catch { /* sin usar todavía */ } r = st.libRoot || path.join(HOME, 'ESTUDIOS/REFERENCIAS'); }
  try { return fs.readFileSync(path.join(r, 'library.bib'), 'utf8'); } catch { return ''; }
}
ipcMain.handle('refs:biblioteca', () => bibReferenciario());
ipcMain.handle('refs:ficha', (_e, k) => bibReferenciario().split(/\n(?=@\w+\{)/).find((x) => x.slice(x.indexOf('{') + 1).startsWith(k + ','))?.trim() || null);
ipcMain.handle('bib:doi', async (_e, t) => {
  const m = String(t).match(/10\.\d{4,9}\/[^\s"<>{}]+/); if (!m) throw new Error(say('No DOI found (10.xxxx/…)'));
  const r = await fetch('https://doi.org/' + encodeURI(m[0].replace(/[.,;)]+$/, '')), { headers: { Accept: 'application/x-bibtex; charset=utf-8' } }); if (!r.ok) throw new Error(`${say('doi.org answered')} ${r.status}`); const b = await r.text(); if (!/^\s*@\w+\s*\{/.test(b)) throw new Error(say('doi.org did not return a BibTeX entry')); return b.trim();
});

/* ---------- Tus snippets de VS Code (HyperSnips) ---------- */
ipcMain.handle('snips:leer', () => { for (const f of [path.join(HOME, '.config/Code/User/globalStorage/draivin.hsnips/hsnips/latex.hsnips'), path.join(DATA_DIR, 'latex.hsnips'), path.join(__dirname, 'latex.hsnips')]) { const t = leerTxt(f); if (t) return { ruta: f, texto: t }; } return null; });

/* ---------- Pinterest (mismo tablero que las apps hermanas) ---------- */
const PIN_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const unXml = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
ipcMain.handle('pin:fetch', async (_e, { board, known = [] }) => {
  if (SELFTEST) return { items: [], total: 0 };
  const u = new URL(board); if (!/(^|\.)pinterest\.[a-z.]+$/.test(u.hostname)) throw new Error(say('It is not a Pinterest link'));
  const res = await fetch(`https://${u.hostname}${u.pathname.replace(/\/+$/, '').replace(/\.rss$/, '')}.rss`, { headers: { 'User-Agent': PIN_UA } }); if (!res.ok) throw new Error(`${say('Pinterest answered')} ${res.status} ${say('(is the board public?)')}`);
  const xml = await res.text(), items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => { const tag = (t) => unXml((it.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [, ''])[1]).trim(); return { guid: tag('guid') || tag('link'), link: tag('link'), title: tag('title'), date: tag('pubDate'), img: (tag('description').match(/<img[^>]+src="([^"]+)"/) || [])[1] }; }).filter((x) => x.guid && x.img);
  const out = []; for (const it of items) { if (known.includes(it.guid)) continue; try { const iu = new URL(it.img.replace('/236x/', '/474x/')); if (!/(^|\.)pinimg\.com$/.test(iu.hostname)) continue; const r = await fetch(iu, { headers: { 'User-Agent': PIN_UA } }); if (!r.ok) continue; it.data = `data:${r.headers.get('content-type') || 'image/jpeg'};base64,` + Buffer.from(await r.arrayBuffer()).toString('base64'); out.push(it); } catch { /* otra vez será */ } }
  return { items: out, total: items.length };
});
