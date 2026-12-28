// Libretario — main process (window, library of notebooks, images, PDF)
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');

const HOME = os.homedir();
const DATA_DIR = process.env.LIBRETARIO_DATA || path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'libretario');
const SELFTEST = process.env.LIBRETARIO_SELFTEST;   // output folder of the self-test
const say = require('./i18n.js')(DATA_DIR, 'LIBRETARIO');   // interface language
const STATE = path.join(DATA_DIR, 'estado.json');
const SEP = /^%% página %%\s*$/m;

fs.mkdirSync(DATA_DIR, { recursive: true });
let win;

const run = (cmd, args) => new Promise((resolve, reject) =>
  execFile(cmd, args, { maxBuffer: 32 * 1024 * 1024 }, (err, out) => (err ? reject(err) : resolve(out))));
function readJSON(f, def) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } }

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 960, title: 'Libretario', backgroundColor: '#17161b',
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, show: !SELFTEST || !!process.env.LIBRETARIO_SELFTEST_VISIBLE,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false },
  });
  // never zoom the whole window (Ctrl+wheel / pinch): the zoom is that of the notebook
  win.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  win.webContents.on('zoom-changed', () => win.webContents.setZoomLevel(0));
  win.removeMenu();
  win.loadFile('index.html');
  require('./corrector')(win, { say, dir: DATA_DIR, idiomas: ['es-ES', 'en-US'] });
  if (SELFTEST) {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message || e));
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      try {
        if (process.env.LIBRETARIO_SELFTEST_JS) {
          console.log('js:', await win.webContents.executeJavaScript(process.env.LIBRETARIO_SELFTEST_JS));
          await new Promise((r) => setTimeout(r, 1500));
        }
        fs.writeFileSync(path.join(SELFTEST, 'ventana.png'), (await win.webContents.capturePage()).toPNG());
        if (process.env.LIBRETARIO_SELFTEST_PDF) {
          await win.webContents.executeJavaScript('exportPDF()');
          await new Promise((r) => setTimeout(r, 1500));
        }
        console.log('status:', await win.webContents.executeJavaScript("document.querySelector('#status-msg').textContent"));
      } catch (err) { console.error(err); }
      app.quit();
    }, 3000));
  }
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.control && input.shift && input.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// ---------- State ----------
ipcMain.handle('state:load', () => readJSON(STATE, {}));
ipcMain.handle('state:save', (_e, state) => { fs.writeFileSync(STATE, JSON.stringify(state, null, 2)); return true; });

// ---------- Library: root → shelves (folders) → notebooks (.md) ----------
const DEFAULT_LIB = path.join(HOME, 'ESTUDIOS/LIBRETAS');
const libRoot = () => process.env.LIBRETARIO_LIB || readJSON(STATE, {}).libRoot || DEFAULT_LIB;
const safeName = (n) => String(n || '').replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
const inside = (p) => path.resolve(p).startsWith(path.resolve(libRoot()) + path.sep);
const byName = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

// Title that is shown: that of the front matter («titulo:»); otherwise, the «# title» at the start when it is the file name
// with the signs a file does not admit (? : " / …); otherwise, the file name. (Same as tituloLibreta in app.js)
function tituloLibreta(meta, body, base) {
  if (meta.titulo) return meta.titulo;
  const h = String(body || '').match(/^\s*#\s+(.+?)\s*$/m);
  return h && h[1] !== base && safeName(h[1]) === base ? h[1] : base;
}
// Just enough to draw the cover without opening the notebook: front matter + number of pages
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
  return { file, name: tituloLibreta(meta, body, path.basename(file, '.md')), meta, pages: body.split(SEP).length, mtime: st.mtimeMs };
}
function readFolder(dir, name) {
  const ents = fs.readdirSync(dir, { withFileTypes: true });
  const libretas = ents.filter((d) => d.isFile() && d.name.endsWith('.md')).map((d) => d.name).sort(byName)
    .map((f) => notebookMeta(path.join(dir, f)));
  const folders = ents.filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'imagenes').map((d) => d.name).sort(byName)
    .map((n) => readFolder(path.join(dir, n), n));
  return { name, dir, libretas, folders };
}
ipcMain.handle('lib:list', () => {
  const root = libRoot();
  fs.mkdirSync(root, { recursive: true });
  return { root, tree: readFolder(root, '') };
});
ipcMain.handle('lib:choose-root', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: say('Folder of the notebook library'), defaultPath: libRoot(), properties: ['openDirectory', 'createDirectory'],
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
  if (fs.existsSync(file)) throw new Error(say('There is already a notebook with that name'));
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
// Move a notebook to another shelf: its images (the ones it uses) travel with it
ipcMain.handle('lib:move', (_e, { file, toDir }) => {
  toDir = toDir || libRoot();
  if (!inside(file) || !inside(path.join(toDir, 'x'))) throw new Error(say('Outside the library'));
  const to = path.join(toDir, path.basename(file));
  if (to === file) return file;
  if (fs.existsSync(to)) throw new Error(say('There is already a notebook with that name there'));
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
ipcMain.handle('pdf:export', async (_e, { suggested, dir }) => {
  if (SELFTEST) return writePDF(path.join(SELFTEST, (suggested || 'libreta') + '.pdf'));
  const r = await dialog.showSaveDialog(win, {
    title: say('Export PDF'),
    defaultPath: path.join(dir && inside(path.join(dir, 'x')) ? dir : libRoot(), (suggested || 'libreta') + '.pdf'),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (r.canceled || !r.filePath) return null;
  return writePDF(r.filePath.endsWith('.pdf') ? r.filePath : r.filePath + '.pdf');
});
async function writePDF(out) {
  const data = await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } });
  fs.writeFileSync(out, data);
  return out;
}
ipcMain.handle('shell:open', (_e, p) => shell.openPath(p));

// ---------- System fonts ----------
ipcMain.handle('fonts:system', async () => {
  const out = await run('fc-list', ['--format', '%{family[0]}\n']).catch(() => '');
  return [...new Set(out.split('\n').map((s) => s.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
});

// ---------- Pinterest (same board as Esquemario and Diapositario) ----------
// Pinterest: reads the public RSS of a board and downloads the images of the new pins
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
    } catch { /* image that does not download: it will be tried in the next sync */ }
  }
  return { items: out, total: items.length };
});


// ---------- Images: next to the notebook, in <shelf>/imagenes/ ----------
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
// Cover photo: here it is only chosen; it is copied when the notebook is created/saved (img:save with from)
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
