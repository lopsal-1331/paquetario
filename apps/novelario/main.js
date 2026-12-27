// Novelario — proceso principal (ventana, estantería de novelas, importar, imágenes, PDF y Word)
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');

const HOME = os.homedir();
const DATA_DIR = process.env.NOVELARIO_DATA || path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'novelario');
const SELFTEST = process.env.NOVELARIO_SELFTEST;   // carpeta de salida de la autoprueba
const say = require('./i18n.js')(DATA_DIR, 'NOVELARIO');   // interface language
const STATE = path.join(DATA_DIR, 'estado.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
let win;

const run = (cmd, args) => new Promise((resolve, reject) =>
  execFile(cmd, args, { maxBuffer: 32 * 1024 * 1024 }, (err, out) => (err ? reject(err) : resolve(out))));
function readJSON(f, def) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } }

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 960, title: 'Novelario', backgroundColor: '#17161b',
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, show: !SELFTEST || !!process.env.NOVELARIO_SELFTEST_VISIBLE,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false },
  });
  // el zoom de la ventana entera (Ctrl+rueda / pellizco) nunca: el zoom es el del libro
  win.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  win.webContents.on('zoom-changed', () => win.webContents.setZoomLevel(0));
  win.removeMenu();
  win.loadFile('index.html');
  if (SELFTEST) {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message || e));
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      try {
        if (process.env.NOVELARIO_SELFTEST_JS) {
          console.log('js:', await win.webContents.executeJavaScript(process.env.NOVELARIO_SELFTEST_JS));
          await new Promise((r) => setTimeout(r, 1500));
        }
        fs.writeFileSync(path.join(SELFTEST, 'ventana.png'), (await win.webContents.capturePage()).toPNG());
        if (process.env.NOVELARIO_SELFTEST_PDF) {
          await win.webContents.executeJavaScript(`exportPDF('${process.env.NOVELARIO_SELFTEST_PDF === 'manuscrito' ? 'manuscrito' : 'libro'}')`);
          await new Promise((r) => setTimeout(r, 1500));
        }
        console.log('status:', await win.webContents.executeJavaScript("document.querySelector('#status-msg').textContent"));
      } catch (err) { console.error(err); }
      app.quit();
    }, +(process.env.NOVELARIO_SELFTEST_WAIT || 3000)));
  }
  ortografia(win);
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.control && input.shift && input.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
}
// ---------- Sinónimos (tesauro de LibreOffice, OpenThesaurus español, LGPL) ----------
// en DATA_DIR/sinonimos/th_es_v2.dat (o en la carpeta de datos normal si DATA_DIR es de prueba)
let TESAURO = null;
function cargarTesauro() {
  if (TESAURO) return TESAURO;
  TESAURO = new Map();
  const sitios = [path.join(DATA_DIR, 'sinonimos/th_es_v2.dat'), path.join(HOME, '.local/share/novelario/sinonimos/th_es_v2.dat')];
  const f = sitios.find((x) => fs.existsSync(x));
  if (!f) return TESAURO;
  const lineas = new TextDecoder('latin1').decode(fs.readFileSync(f)).split('\n');
  for (let i = 1; i < lineas.length; i++) {
    const m = lineas[i].match(/^([^|]+)\|(\d+)$/);
    if (!m) continue;
    const n = +m[2], sentidos = [];
    for (let k = 1; k <= n; k++) sentidos.push(lineas[i + k].split('|').slice(1).map((s) => s.trim()).filter(Boolean));
    TESAURO.set(m[1].toLowerCase(), sentidos);
    i += n;
  }
  return TESAURO;
}
function sinonimos(palabra) {
  const T = cargarTesauro(), w = palabra.toLowerCase();
  // la palabra tal cual y, si no está, su forma base (plural, femenino)
  const prueba = [w];
  if (/es$/.test(w)) prueba.push(w.slice(0, -2));
  if (/s$/.test(w)) prueba.push(w.slice(0, -1));
  if (/as$/.test(w)) prueba.push(w.slice(0, -2) + 'o');
  if (/a$/.test(w)) prueba.push(w.slice(0, -1) + 'o');
  const base = prueba.find((x) => T.has(x));
  if (!base) return [];
  // si se buscó por la forma base, los sinónimos se ponen en femenino y plural como la palabra
  const fem = base !== w && /o$/.test(base) && /as?$/.test(w), pl = base !== w && /s$/.test(w);
  const flex = (s) => {
    if (s.includes(' ')) return s;
    if (fem) s = s.replace(/o$/, 'a');
    if (pl) s = /[aeiouáéó]$/.test(s) ? s + 's'
      : s.replace(/([áéíóú])([ns])$/, (_m, v, c) => 'aeiou'['áéíóú'.indexOf(v)] + c) + 'es';   // habitación → habitaciones
    return s;
  };
  const mayus = palabra[0] !== palabra[0].toLowerCase();
  const visto = new Set([base, w]);
  return T.get(base).map((ls) => ls.filter((s) => !visto.has(s.toLowerCase()) && visto.add(s.toLowerCase()))
    .map(flex).map((s) => (mayus ? s[0].toUpperCase() + s.slice(1) : s))).filter((ls) => ls.length);
}

// ---------- Corrector ortográfico (español) ----------
// Subraya en rojo; clic derecho: las palabras por las que se puede cambiar y «Añadir al diccionario»
// (las palabras añadidas se guardan en el diccionario propio de la app y valen para siempre).
function ortografia(w) {
  const ses = w.webContents.session;
  try { ses.setSpellCheckerLanguages(LANG === 'es' ? ['es-ES'] : ['en-GB', 'es-ES']); } catch (err) { console.error('corrector:', err.message); }
  ses.setSpellCheckerEnabled(true);
  w.webContents.on('context-menu', async (_e, p) => {
    const plantilla = [];
    // sinónimos de la palabra bajo el cursor (en el panel de escribir)
    let pm = null;
    if (p.isEditable) pm = await w.webContents.executeJavaScript('typeof palabraMenu === "function" ? palabraMenu() : null').catch(() => null);
    const sentidos = pm ? sinonimos(pm.palabra) : [];
    if (sentidos.length) {
      const sub = [];
      sentidos.slice(0, 6).forEach((ls, k) => {
        if (k) sub.push({ type: 'separator' });
        for (const s of ls.slice(0, 10)) sub.push({ label: s, click: () => w.webContents.executeJavaScript(`cambiarPalabra(${pm.a}, ${pm.b}, ${JSON.stringify(s)})`) });
      });
      plantilla.push({ label: `${say('Synonyms of “')}${pm.palabra}${say('”')}`, submenu: sub }, { type: 'separator' });
    }
    if (p.misspelledWord) {
      const sug = p.dictionarySuggestions.slice(0, 8);
      if (sug.length) for (const s of sug) plantilla.push({ label: s, click: () => w.webContents.replaceMisspelling(s) });
      else plantilla.push({ label: say('No suggestions'), enabled: false });
      plantilla.push({ type: 'separator' },
        { label: `${say('Add “')}${p.misspelledWord}${say('” to the dictionary')}`, click: () => ses.addWordToSpellCheckerDictionary(p.misspelledWord) },
        { type: 'separator' });
    }
    if (p.isEditable) {
      plantilla.push(
        { label: say('Cut'), role: 'cut', enabled: p.editFlags.canCut },
        { label: say('Copy'), role: 'copy', enabled: p.editFlags.canCopy },
        { label: say('Paste'), role: 'paste', enabled: p.editFlags.canPaste },
        { type: 'separator' },
        { label: say('Select all'), role: 'selectAll' });
    } else if (p.selectionText) {
      plantilla.push({ label: say('Copy'), role: 'copy' });
    }
    if (plantilla.length) Menu.buildFromTemplate(plantilla).popup({ window: w });
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// ---------- Estado ----------
ipcMain.handle('state:load', () => readJSON(STATE, {}));
ipcMain.handle('state:save', (_e, state) => { fs.writeFileSync(STATE, JSON.stringify(state, null, 2)); return true; });

// ---------- Biblioteca: raíz → estanterías (carpetas) → novelas (.md) ----------
const DEFAULT_LIB = path.join(HOME, 'WRITING/NOVELARIO');
const libRoot = () => process.env.NOVELARIO_LIB || readJSON(STATE, {}).libRoot || DEFAULT_LIB;
const safeName = (n) => String(n || '').replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
const inside = (p) => path.resolve(p).startsWith(path.resolve(libRoot()) + path.sep);
const byName = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

// Título que se ve: el del frontmatter («titulo:») o el nombre del archivo
function tituloNovela(meta, base) { return meta.titulo || base; }
// Lo justo para dibujar el lomo sin abrir la novela: frontmatter, palabras y capítulos
function notebookMeta(file) {
  const txt = fs.readFileSync(file, 'utf8');
  const meta = {};
  const fm = txt.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) for (const l of fm[1].split('\n')) {
    const m = l.match(/^([\w\-ñ]+):\s*(.*)$/);
    if (m) meta[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  const body = fm ? txt.slice(fm[0].length) : txt;
  const st = fs.statSync(file);
  const palabras = (body.split('\n').filter((l) => !/^\s*%%.*%%\s*$/.test(l)).join(' ').match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []).length;
  const capitulos = (body.match(/^#\s+\S/gm) || []).length;
  return { file, name: tituloNovela(meta, path.basename(file, '.md')), meta, palabras, capitulos, mtime: st.mtimeMs };
}
function readFolder(dir, name) {
  const ents = fs.readdirSync(dir, { withFileTypes: true });
  const novelas = ents.filter((d) => d.isFile() && d.name.endsWith('.md')).map((d) => d.name).sort(byName)
    .map((f) => notebookMeta(path.join(dir, f)));
  const folders = ents.filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'imagenes').map((d) => d.name).sort(byName)
    .map((n) => readFolder(path.join(dir, n), n));
  return { name, dir, novelas, folders };
}
ipcMain.handle('lib:list', () => {
  const root = libRoot();
  fs.mkdirSync(root, { recursive: true });
  return { root, tree: readFolder(root, '') };
});
ipcMain.handle('lib:choose-root', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: say('Folder of the shelf of novels'), defaultPath: libRoot(), properties: ['openDirectory', 'createDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const st = readJSON(STATE, {});
  st.libRoot = r.filePaths[0];
  fs.writeFileSync(STATE, JSON.stringify(st, null, 2));
  return st.libRoot;
});
ipcMain.handle('lib:read', (_e, file) => (inside(file) && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null));
ipcMain.handle('lib:write', (_e, { file, text }) => {
  if (!inside(file)) throw new Error(say('Outside the library'));
  fs.writeFileSync(file, text);
  return true;
});
ipcMain.handle('lib:new-folder', (_e, { parent, name }) => {
  name = safeName(name);
  parent = parent || libRoot();
  if (!name || (parent !== libRoot() && !inside(path.join(parent, 'x')))) return null;
  const dir = path.join(parent, name);
  if (fs.existsSync(dir)) throw new Error(say('There is already a shelf with that name'));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
});
ipcMain.handle('lib:new-notebook', (_e, { dir, name, text }) => {
  name = safeName(name);
  dir = dir || libRoot();
  fs.mkdirSync(libRoot(), { recursive: true });
  if (!name || !inside(path.join(dir, 'x'))) return null;
  const file = path.join(dir, name + '.md');
  if (fs.existsSync(file)) throw new Error(say('There is already a novel with that name'));
  fs.writeFileSync(file, text);
  return file;
});
ipcMain.handle('lib:rename', (_e, { from, name }) => {
  name = safeName(name);
  if (!name || !inside(from)) return null;
  const to = path.join(path.dirname(from), name + (from.endsWith('.md') ? '.md' : ''));
  if (to === from) return from;
  if (fs.existsSync(to)) throw new Error(say('That name already exists'));
  fs.renameSync(from, to);
  return to;
});
// Mover una novela a otra estantería: sus imágenes (las que use) viajan con ella
ipcMain.handle('lib:move', (_e, { file, toDir }) => {
  toDir = toDir || libRoot();
  if (!inside(file) || !inside(path.join(toDir, 'x'))) throw new Error(say('Outside the library'));
  const to = path.join(toDir, path.basename(file));
  if (to === file) return file;
  if (fs.existsSync(to)) throw new Error(say('There is already a novel with that name there'));
  const txt = fs.readFileSync(file, 'utf8');
  const toImg = path.join(toDir, 'imagenes');
  const rels = [...txt.matchAll(/!\[[^\]]*\]\((imagenes\/[^)]+)\)/g)].map((m) => decodeURI(m[1]));
  const portada = txt.match(/^portada:\s*"?(imagenes\/[^"\n]+)"?\s*$/m);
  if (portada) rels.push(portada[1]);
  for (const rel of rels) {
    const src = path.join(path.dirname(file), rel);
    if (!fs.existsSync(src)) continue;
    fs.mkdirSync(toImg, { recursive: true });
    const dst = path.join(toDir, rel);
    if (!fs.existsSync(dst)) fs.copyFileSync(src, dst);
  }
  fs.renameSync(file, to);
  return to;
});
ipcMain.handle('lib:trash', async (_e, p) => { if (!inside(p)) return false; await shell.trashItem(p); return true; });

// ---------- PDF ----------
// modo «libro»: una hoja por página, del tamaño del libro (lo marca el @page de la página).
// modo «manuscrito»: A4 a doble espacio, con autor y título arriba y el número de página abajo (para concursos y editoriales).
ipcMain.handle('pdf:export', async (_e, { suggested, dir, modo = 'libro', cabecera = '' }) => {
  const nombre = (suggested || say('novel')) + (modo === 'manuscrito' ? ` (${say('manuscript')})` : '') + '.pdf';
  if (SELFTEST) return writePDF(path.join(SELFTEST, nombre), modo, cabecera);
  const r = await dialog.showSaveDialog(win, {
    title: modo === 'manuscrito' ? say('Export manuscript (PDF)') : say('Export book (PDF)'),
    defaultPath: path.join(dir && inside(path.join(dir, 'x')) ? dir : libRoot(), nombre),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (r.canceled || !r.filePath) return null;
  return writePDF(r.filePath.endsWith('.pdf') ? r.filePath : r.filePath + '.pdf', modo, cabecera);
});
const escHTML = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function writePDF(out, modo = 'libro', cabecera = '') {
  const opts = { printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } };
  if (modo === 'manuscrito') {
    Object.assign(opts, {
      displayHeaderFooter: true,
      headerTemplate: `<div style="width:100%;font:9pt 'Times New Roman',serif;color:#444;text-align:right;padding:0 25mm;margin-top:10mm">${escHTML(cabecera)}</div>`,
      footerTemplate: `<div style="width:100%;font:10pt 'Times New Roman',serif;text-align:center;margin-bottom:10mm"><span class="pageNumber"></span></div>`,
    });
  }
  // los márgenes del papel salen del color de fondo de la ventana (oscuro): en blanco mientras se imprime
  win.setBackgroundColor('#ffffff');
  let data;
  try { data = await win.webContents.printToPDF(opts); } finally { win.setBackgroundColor('#17161b'); }
  fs.writeFileSync(out, data);
  return out;
}
// ---------- Word (.docx) con LibreOffice: el manuscrito en HTML → docx ----------
ipcMain.handle('docx:export', async (_e, { suggested, dir, html }) => {
  const nombre = (suggested || 'novela') + '.docx';
  let dest;
  if (SELFTEST) dest = path.join(SELFTEST, nombre);
  else {
    const r = await dialog.showSaveDialog(win, {
      title: say('Export to Word (.docx)'), defaultPath: path.join(dir && inside(path.join(dir, 'x')) ? dir : libRoot(), nombre),
      filters: [{ name: 'Word', extensions: ['docx'] }],
    });
    if (r.canceled || !r.filePath) return null;
    dest = r.filePath.endsWith('.docx') ? r.filePath : r.filePath + '.docx';
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'novelario-'));
  const src = path.join(tmp, path.basename(dest, '.docx') + '.html');
  fs.writeFileSync(src, html);
  try {
    await run('soffice', ['--headless', '--convert-to', 'docx:MS Word 2007 XML', '--outdir', tmp, src]);
    fs.copyFileSync(path.join(tmp, path.basename(dest, '.docx') + '.docx'), dest);
  } catch (err) { throw new Error(say('Could not create the .docx (is LibreOffice installed?)')); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return dest;
});

// ---------- ePub: los archivos los prepara app.js; aquí se empaquetan (mimetype primero y sin comprimir) ----------
// files: [{ path, text } | { path, data (base64) } | { path, from (ruta de una foto de la estantería) }]
ipcMain.handle('epub:export', async (_e, { suggested, dir, files }) => {
  const nombre = (suggested || 'novela') + '.epub';
  let dest;
  if (SELFTEST) dest = path.join(SELFTEST, nombre);
  else {
    const r = await dialog.showSaveDialog(win, {
      title: say('Export ePub'), defaultPath: path.join(dir && inside(path.join(dir, 'x')) ? dir : libRoot(), nombre),
      filters: [{ name: 'ePub', extensions: ['epub'] }],
    });
    if (r.canceled || !r.filePath) return null;
    dest = r.filePath.endsWith('.epub') ? r.filePath : r.filePath + '.epub';
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'novelario-epub-'));
  try {
    fs.writeFileSync(path.join(tmp, 'mimetype'), 'application/epub+zip');
    for (const f of files) {
      const p = path.join(tmp, f.path);
      if (!p.startsWith(tmp + path.sep)) continue;
      fs.mkdirSync(path.dirname(p), { recursive: true });
      if (f.text != null) fs.writeFileSync(p, f.text);
      else if (f.data) fs.writeFileSync(p, Buffer.from(f.data, 'base64'));
      else if (f.from && inside(f.from) && fs.existsSync(f.from)) fs.copyFileSync(f.from, p);
    }
    const zipTmp = path.join(tmp, '..', path.basename(tmp) + '.epub');
    await new Promise((ok, ko) => execFile('zip', ['-X0q', zipTmp, 'mimetype'], { cwd: tmp }, (e) => (e ? ko(e) : ok())));
    await new Promise((ok, ko) => execFile('zip', ['-X9rq', zipTmp, 'META-INF', 'OEBPS'], { cwd: tmp }, (e) => (e ? ko(e) : ok())));
    fs.copyFileSync(zipTmp, dest);
    fs.rmSync(zipTmp, { force: true });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return dest;
});

// ---------- Importar: .md .txt .tex (con sus \input) .docx .odt .doc .rtf .pdf → texto de novela ----------
ipcMain.handle('lib:import-pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: say('Import a novel'), defaultPath: path.join(HOME, 'WRITING'), properties: ['openFile'],
    filters: [{ name: say('Texts'), extensions: ['tex', 'docx', 'doc', 'odt', 'rtf', 'md', 'txt', 'pdf'] }],
  });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('lib:import', async (_e, file) => importar(file));
async function importar(file) {
  const ext = path.extname(file).toLowerCase();
  const base = path.basename(file, ext);
  if (ext === '.md' || ext === '.txt') return { titulo: base, texto: fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n') };
  if (ext === '.tex') return texANovela(file);
  if (ext === '.docx') return docxANovela(file, base);
  if (ext === '.pdf') return pdfANovela(file, base);
  // .doc .odt .rtf: LibreOffice lo pasa a .docx y se lee igual
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'novelario-'));
  try {
    await run('soffice', ['--headless', '--convert-to', 'docx:MS Word 2007 XML', '--outdir', tmp, file]);
    const out = fs.readdirSync(tmp).find((f) => f.endsWith('.docx'));
    if (!out) throw new Error(say('LibreOffice could not convert it'));
    return await docxANovela(path.join(tmp, out), base);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// LaTeX (como tu plantilla de novela): \chapter, \dl, \inc, entorno dialogo, \escena, carta, \epigrafe…
function texANovela(file) {
  const dir = path.dirname(file);
  let t = fs.readFileSync(file, 'utf8');
  const sinComentarios = (x) => x.replace(/(^|[^\\])%.*$/gm, '$1');
  t = sinComentarios(t);
  const cmd = (n) => (t.match(new RegExp(`\\\\newcommand\\{\\\\${n}\\}\\{([^}]*)\\}`)) || [])[1] || '';
  const titulo = cmd('titulo'), subtitulo = cmd('subtitulo'), autor = cmd('autor');
  const doc = t.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  if (doc) t = doc[1];
  if (/\\mainmatter/.test(t)) t = t.slice(t.indexOf('\\mainmatter') + 11);
  // \input{capitulos/01} → su contenido
  for (let k = 0; k < 5 && /\\(input|include)\{/.test(t); k++) {
    t = t.replace(/\\(?:input|include)\{([^}]+)\}/g, (_m, f) => {
      const p = path.resolve(dir, f.endsWith('.tex') ? f : f + '.tex');
      return fs.existsSync(p) ? '\n' + sinComentarios(fs.readFileSync(p, 'utf8')) + '\n' : '';
    });
  }
  // argumento entre llaves (admite llaves anidadas)
  const arg = (s, i) => { let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break; } return [s.slice(i + 1, j), j + 1]; };
  const conArgs = (s, nombre, n, f) => {
    const re = new RegExp(`\\\\${nombre}\\*?\\s*(?=\\{)`, 'g');
    let out = '', last = 0, m;
    while ((m = re.exec(s))) {
      let i = m.index + m[0].length;
      const as = [];
      for (let k = 0; k < n; k++) { while (/\s/.test(s[i])) i++; if (s[i] !== '{') break; const [a, j] = arg(s, i); as.push(a); i = j; }
      if (as.length < n) continue;
      out += s.slice(last, m.index) + f(...as, m[0].includes('*'));
      last = i; re.lastIndex = i;
    }
    return out + s.slice(last);
  };
  t = t.replace(/\\(clearpage|newpage|cleardoublepage|tableofcontents|frontmatter|backmatter|noindent|centering|raggedright|bigskip|medskip|smallskip)\b/g, '')
    .replace(/\\(thispagestyle|pagestyle|markboth|addcontentsline|label|vspace\*?|hspace\*?)\s*(\{[^}]*\}\s*)+/g, '');
  t = t.replace(/\\begin\{titlepage\}[\s\S]*?\\end\{titlepage\}/g, '');
  t = conArgs(t, 'epigrafe', 2, (a, b) => `\n\n:::epigrafe ${b}\n${a}\n:::\n\n`);
  t = conArgs(t, 'inicio', 2, (a, b) => a + b);
  t = conArgs(t, 'chapter', 1, (a, star) => `\n\n# ${a}${star ? ' \u0001SN\u0001' : ''}\n\n`);
  t = conArgs(t, 'section', 1, (a) => `\n\n## ${a}\n\n`);
  t = conArgs(t, 'subsection', 1, (a) => `\n\n### ${a}\n\n`);
  t = conArgs(t, 'dl', 1, (a) => `\n\n— ${a}\n\n`);
  t = conArgs(t, 'dli', 1, (a) => `—${a}`);
  t = conArgs(t, 'inc', 1, (a) => ` —${a}—`);
  t = conArgs(t, 'incf', 1, (a) => ` —${a}`);
  for (const c of ['textit', 'emph', 'pensa', 'extr', 'textsl']) t = conArgs(t, c, 1, (a) => `*${a}*`);
  t = conArgs(t, 'textbf', 1, (a) => `**${a}**`);
  for (const c of ['textsc', 'textrm', 'textnormal', 'mbox', 'text', 'textup']) t = conArgs(t, c, 1, (a) => a);
  for (const c of ['cita', 'enquote']) t = conArgs(t, c, 1, (a) => `${say('“')}${a}${say('”')}`);
  t = t.replace(/\\escena\b/g, '\n\n* * *\n\n');
  t = t.replace(/\\begin\{dialogo\}([\s\S]*?)\\end\{dialogo\}/g, (_m, x) => x.split(/\\item\b/).slice(1).map((it) => `\n\n—${it.trim()}`).join('') + '\n\n');
  t = t.replace(/\\begin\{(carta|quote|quotation)\}([\s\S]*?)\\end\{\1\}/g, (_m, _e, x) => '\n\n' + x.trim().split(/\n\s*\n/).map((p) => '> ' + p.replace(/\s*\n\s*/g, ' ').trim()).join('\n') + '\n\n');
  t = t.replace(/\\begin\{(center|flushright|flushleft)\}([\s\S]*?)\\end\{\1\}/g, (_m, _e, x) => `\n\n:::centro\n${x.trim().replace(/\\\\(\[[^\]]*\])?/g, '\n')}\n:::\n\n`);
  t = t.replace(/\\begin\{(itemize|enumerate)\}([\s\S]*?)\\end\{\1\}/g, (_m, tipo, x) => '\n\n' + x.split(/\\item\b(?:\[[^\]]*\])?/).slice(1)
    .map((it, k) => (tipo === 'enumerate' ? `${k + 1}. ` : '* ') + it.trim().replace(/\s*\n\s*/g, ' ')).join('\n\n') + '\n\n');
  t = t.replace(/\\begin\{[^}]*\}|\\end\{[^}]*\}/g, '');
  t = t.replace(/---/g, '—').replace(/--/g, '–').replace(/''([^'\n]+?)''/g, '“$1”').replace(/``/g, '“').replace(/''/g, '”').replace(/<</g, '«').replace(/>>/g, '»')
    .replace(/\\guillemotleft\s*/g, '«').replace(/\s*\\guillemotright/g, '»').replace(/\\(ldots|dots)(\{\})?/g, '…')
    .replace(/\\textemdash(\{\})?/g, '—').replace(/\\raya\b(\{\})?/g, '—').replace(/\\textasteriskcentered/g, '*')
    .replace(/\\\\(\[[^\]]*\])?/g, '\n').replace(/~/g, '\u00a0').replace(/\\,/g, '\u202f').replace(/\\([&%#$_{}])/g, '$1')
    .replace(/\\par\b/g, '\n\n').replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?/g, '').replace(/[{}]/g, '');
  // párrafos de TeX (separados por una línea en blanco) → una línea cada uno
  const texto = t.split(/\n\s*\n/).map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean)).filter((p) => p.length)
    .map((ls) => (/^(#|:::|>|\* \* \*)/.test(ls[0]) ? ls.join('\n') : ls.join(' ').replace(/\s+/g, ' '))).join('\n\n');
  return { titulo: titulo || path.basename(file, '.tex'), subtitulo, autor, texto: texto.replace(/\u0001SN\u0001/g, '{-}') + '\n' };
}
// Word: párrafos, títulos (Título 1 = capítulo) y listas con guion = diálogo; cursiva y negrita
async function docxANovela(file, base) {
  const xml = await run('unzip', ['-p', file, 'word/document.xml']);
  const ent = (x) => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const pars = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g)].map((m) => m[0]);
  const out = [];
  let titulo = '', subtitulo = '', autor = '', antesDelPrimero = true;
  const extra = [];
  for (const p of pars) {
    const st = (p.match(/<w:pStyle w:val="([^"]*)"/) || [])[1] || '';
    const lista = /<w:numPr>/.test(p) || /^ListParagraph|^Prrafodelista|^Párrafo/i.test(st);
    let txt = '';
    for (const r of p.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)) {
      const rr = r[0];
      const t = [...rr.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:(tab|br)(?: [^>]*)?\/>/g)].map((m) => (m[2] === 'tab' ? ' ' : m[2] === 'br' ? (/w:type="page"/.test(m[0]) ? '' : '\n') : ent(m[1]))).join('');
      if (!t) continue;
      const it = /<w:i\/>|<w:i w:val="(true|1|on)"\/>/.test(rr), b = /<w:b\/>|<w:b w:val="(true|1|on)"\/>/.test(rr);
      const core = t.trim();
      if (!core) { txt += t; continue; }
      const pre = t.match(/^\s*/)[0], post = t.match(/\s*$/)[0];
      txt += pre + (b ? '**' : '') + (it ? '*' : '') + core + (it ? '*' : '') + (b ? '**' : '') + post;
    }
    txt = txt.replace(/\*\*\s*\*\*/g, '').replace(/(?<!\*)\*\s*\*(?!\*)/g, '');   // marcas seguidas: una sola
    // un salto de línea dentro de un párrafo de Word suele ser sin querer: se une, salvo tras un punto
    txt = txt.replace(/\n/g, (_m, off) => (/[.!?…»”:]\**\s*$/.test(txt.slice(0, off)) ? '\n' : ' '));
    const lineas = txt.split('\n').map((x) => x.replace(/\s+/g, ' ').trim());
    if (/^(Title|Titulo|Título)$/i.test(st)) { if (lineas.join(' ').trim()) titulo = titulo || lineas.join(' ').replace(/\*/g, '').trim(); continue; }
    const h = st.match(/^(?:Heading|Ttulo|Título|Titulo)\s?(\d)$/i);
    if (h) { const tt = lineas.join(' ').replace(/\*/g, '').trim(); if (!tt) continue; antesDelPrimero = false; out.push('', `${'#'.repeat(Math.min(3, +h[1]))} ${tt}`, ''); continue; }
    for (const l of lineas) {
      if (!l) continue;
      if (antesDelPrimero && titulo && l.length < 70) { extra.push(l.replace(/\*/g, '')); continue; }   // subtítulo, autor, año…
      out.push(lista && !/^[—–-]/.test(l) ? '—' + l : l, '');
    }
  }
  for (const x of extra) {
    if (/^\d{4}$/.test(x)) continue;
    if (!subtitulo) subtitulo = x; else if (!autor) autor = x;
  }
  let texto = out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  // sin estilo «Título»: si empieza con «# Título» y una línea corta (el autor) antes del siguiente título, son la portada
  if (!titulo) {
    const m = texto.match(/^# (.{1,60})\n\n([^\n#]{2,60})\n\n(?=# )/);
    if (m && !/[.!?]$/.test(m[2])) { titulo = m[1]; autor = autor || m[2]; texto = texto.slice(m[0].length); }
  }
  return { titulo: titulo || base, subtitulo, autor, texto };
}
// PDF: se rehacen los párrafos (las líneas del PDF están cortadas a lo ancho de la página)
async function pdfANovela(file, base) {
  const raw = await run('pdftotext', ['-enc', 'UTF-8', file, '-']);
  const ls = raw.replace(/\f/g, '\n').split('\n').map((l) => l.trim()).filter((l) => !/^\d{1,4}$/.test(l));
  const out = [];
  let cur = '';
  const cerrar = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  for (const l of ls) {
    if (!l) { cerrar(); continue; }
    if (/^cap[ií]tulo\s+\S+/i.test(l) && l.length < 60) { cerrar(); out.push('# ' + l); continue; }
    if (/^[-–—]/.test(l)) cerrar();
    if (cur.endsWith('-') && /^\p{Ll}/u.test(l)) cur = cur.slice(0, -1) + l;
    else cur += (cur ? ' ' : '') + l;
    if (/[.!?…»”]$/.test(l) && l.length < 55) cerrar();   // línea corta acabada en punto: fin de párrafo
  }
  cerrar();
  return { titulo: base, texto: out.join('\n\n') + '\n' };
}
ipcMain.handle('shell:open', (_e, p) => shell.openPath(p));

// ---------- Fuentes del sistema ----------
ipcMain.handle('fonts:system', async () => {
  const out = await run('fc-list', ['--format', '%{family[0]}\n']).catch(() => '');
  return [...new Set(out.split('\n').map((s) => s.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
});

// ---------- Pinterest (mismo tablero que el Esquemario y el Diapositario) ----------
// Pinterest: lee el RSS público de un tablero y descarga las imágenes de los pines nuevos
const PIN_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const unXml = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
ipcMain.handle('pin:fetch', async (_e, { board, known = [] }) => {
  const u = new URL(board);
  if (!/(^|\.)pinterest\.[a-z.]+$/.test(u.hostname)) throw new Error(say('It is not a Pinterest link'));
  const rss = `https://${u.hostname}${u.pathname.replace(/\/+$/, '').replace(/\.rss$/, '')}.rss`;
  const res = await fetch(rss, { headers: { 'User-Agent': PIN_UA } });
  if (!res.ok) throw new Error(`${say('Pinterest answered')} ${res.status} ${say('(is the board public?)')}`);
  const xml = await res.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const tag = (t) => unXml((it.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [, ''])[1]).trim();
    const img = (tag('description').match(/<img[^>]+src="([^"]+)"/) || [])[1];
    return { guid: tag('guid') || tag('link'), link: tag('link'), title: tag('title'), date: tag('pubDate'), img };
  }).filter((x) => x.guid && x.img);
  const out = [];
  for (const it of items) {
    if (known.includes(it.guid)) continue;
    try {
      const iu = new URL(it.img.replace('/236x/', '/474x/'));
      if (!/(^|\.)pinimg\.com$/.test(iu.hostname)) continue;
      const r = await fetch(iu, { headers: { 'User-Agent': PIN_UA } });
      if (!r.ok) continue;
      const type = r.headers.get('content-type') || 'image/jpeg';
      it.data = `data:${type};base64,` + Buffer.from(await r.arrayBuffer()).toString('base64');
      out.push(it);
    } catch { /* imagen que no baja: se intentará en la próxima sincronización */ }
  }
  return { items: out, total: items.length };
});


// ---------- Imágenes: junto a la novela, en <estantería>/imagenes/ ----------
const IMG_EXT = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
function uniqueIn(dir, name) {
  const ext = path.extname(name), base = path.basename(name, ext).replace(/[^\w\-áéíóúñü ]/gi, '').trim() || 'imagen';
  let f = base + ext, i = 2;
  while (fs.existsSync(path.join(dir, f))) f = `${base}-${i++}${ext}`;
  return f;
}
ipcMain.handle('img:save', (_e, { md, name, data, from }) => {
  if (!inside(md)) throw new Error(say('Outside the library'));
  const dir = path.join(path.dirname(md), 'imagenes');
  fs.mkdirSync(dir, { recursive: true });
  const fname = uniqueIn(dir, from ? path.basename(from) : name || 'pegada.png');
  if (!IMG_EXT.test(fname)) throw new Error(say('It does not look like an image'));
  if (from) fs.copyFileSync(from, path.join(dir, fname));
  else fs.writeFileSync(path.join(dir, fname), Buffer.from(data, 'base64'));
  return 'imagenes/' + fname;
});
// Foto de portada: solo se elige aquí; se copia al crear/guardar la novela (img:save con from)
ipcMain.handle('img:choose', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: say('Cover photo'), properties: ['openFile'],
    filters: [{ name: say('Images'), extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif'] }],
  });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('img:pick', async (_e, { md }) => {
  if (!inside(md)) return [];
  const r = await dialog.showOpenDialog(win, {
    title: say('Add photos to the page'), properties: ['openFile', 'multiSelections'],
    filters: [{ name: say('Images'), extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif'] }],
  });
  if (r.canceled) return [];
  const dir = path.join(path.dirname(md), 'imagenes');
  fs.mkdirSync(dir, { recursive: true });
  return r.filePaths.map((p) => { const f = uniqueIn(dir, path.basename(p)); fs.copyFileSync(p, path.join(dir, f)); return 'imagenes/' + f; });
});
