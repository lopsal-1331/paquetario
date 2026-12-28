// Esquemario — main process (window, files, fonts, PDF)
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');

const HOME = os.homedir();
const DATA_DIR = process.env.ESQUEMARIO_DATA || path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'esquemario');
const SELFTEST = process.env.ESQUEMARIO_SELFTEST;   // output folder of the self-test
const FONT_DIR = path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'fonts', 'esquemario');
const say = require('./i18n.js')(DATA_DIR, 'ESQUEMARIO');   // interface language
const STATE = path.join(DATA_DIR, 'estado.json');
const PDF_DIR = fs.existsSync(path.join(HOME, 'ESTUDIOS/MASTER/APUNTES'))
  ? path.join(HOME, 'ESTUDIOS/MASTER/APUNTES') : HOME;

fs.mkdirSync(DATA_DIR, { recursive: true });

let win;

function run(cmd, args) {
  return new Promise((resolve, reject) =>
    execFile(cmd, args, { maxBuffer: 32 * 1024 * 1024 }, (err, out) => (err ? reject(err) : resolve(out))));
}

function readJSON(f, def) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1600,
    height: 1000,
    title: 'Esquemario',
    backgroundColor: '#17191d',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: !SELFTEST || !!process.env.ESQUEMARIO_SELFTEST_VISIBLE,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  win.removeMenu();
  win.loadFile('index.html');
  require('./corrector')(win, { say, dir: DATA_DIR, idiomas: ['es-ES', 'en-US'] });
  if (SELFTEST) {
    // Self-test: lays out, captures the window and exports the subject without dialogs
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message || e));
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      try {
        if (process.env.ESQUEMARIO_SELFTEST_JS) {
          console.log('js:', await win.webContents.executeJavaScript(process.env.ESQUEMARIO_SELFTEST_JS));
        }
        const img = await win.webContents.capturePage();
        fs.writeFileSync(path.join(SELFTEST, 'ventana.png'), img.toPNG());
        await win.webContents.executeJavaScript('exportSubject()');
        await new Promise((r) => setTimeout(r, 1500));
        console.log('status:', await win.webContents.executeJavaScript("document.querySelector('#status-msg').textContent"));
      } catch (err) { console.error(err); }
      app.quit();
    }, 4000));
  }
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.control && input.shift && input.key.toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
    }
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// ---------- State (last open topic, recent colours, combinations) ----------
ipcMain.handle('state:load', () => readJSON(STATE, {}));
ipcMain.handle('state:save', (_e, state) => { fs.writeFileSync(STATE, JSON.stringify(state, null, 2)); return true; });

// ---------- Library: root folder → subjects (folders) → topics (.md) ----------
const DEFAULT_LIB = path.join(HOME, 'ESTUDIOS/MASTER/ESQUEMAS');
const libRoot = () => process.env.ESQUEMARIO_LIB || readJSON(STATE, {}).libRoot || DEFAULT_LIB;
const safeName = (n) => n.replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
const inside = (p) => path.resolve(p).startsWith(path.resolve(libRoot()) + path.sep);
const byName = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

// Each folder: { name, dir, temas: [{file, name}], folders: [subfolders…] } (subfolders at any depth)
function readFolder(dir, name) {
  const ents = fs.readdirSync(dir, { withFileTypes: true });
  const temas = ents.filter((d) => d.isFile() && d.name.endsWith('.md')).map((d) => d.name).sort(byName)
    .map((f) => ({ file: path.join(dir, f), name: f.replace(/\.md$/, '') }));
  const folders = ents.filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort(byName)
    .map((n) => readFolder(path.join(dir, n), n));
  return { name, dir, temas, folders };
}

ipcMain.handle('lib:list', () => {
  const root = libRoot();
  fs.mkdirSync(root, { recursive: true });
  const subjects = fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => d.name).sort(byName)
    .map((name) => readFolder(path.join(root, name), name));
  return { root, subjects };
});

ipcMain.handle('lib:choose-root', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: say('Folder of the outline library'), defaultPath: libRoot(),
    properties: ['openDirectory', 'createDirectory'],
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

ipcMain.handle('lib:new-subject', (_e, name) => {
  name = safeName(name);
  if (!name) return null;
  const dir = path.join(libRoot(), name);
  if (fs.existsSync(dir)) throw new Error(say('There is already a subject with that name'));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
});

ipcMain.handle('lib:new-topic', (_e, { dir, name, text }) => {
  name = safeName(name);
  if (!name || !inside(path.join(dir, 'x'))) return null;
  const file = path.join(dir, name + '.md');
  if (fs.existsSync(file)) throw new Error(say('There is already a topic with that name'));
  fs.writeFileSync(file, text);
  return file;
});

ipcMain.handle('lib:rename', (_e, { from, name }) => {
  name = safeName(name);
  if (!name || !inside(from)) return null;
  const isFile = from.endsWith('.md');
  const to = path.join(path.dirname(from), name + (isFile ? '.md' : ''));
  if (to === from) return from;
  if (fs.existsSync(to)) throw new Error(say('That name already exists'));
  fs.renameSync(from, to);
  return to;
});

ipcMain.handle('lib:new-folder', (_e, { parent, name }) => {
  name = safeName(name);
  if (!name || !inside(path.join(parent, 'x'))) return null;
  const dir = path.join(parent, name);
  if (fs.existsSync(dir)) throw new Error(say('There is already a folder with that name'));
  fs.mkdirSync(dir);
  return dir;
});

// Moves a topic (.md) or a subfolder to another folder of the library
ipcMain.handle('lib:move', (_e, { file, toDir }) => {
  if (!inside(file) || !inside(path.join(toDir, 'x'))) throw new Error(say('Outside the library'));
  const to = path.join(toDir, path.basename(file));
  if (to === file) return file;
  if (path.resolve(toDir + path.sep).startsWith(path.resolve(file) + path.sep)) throw new Error(say('A folder cannot be moved into itself'));
  if (fs.existsSync(to)) throw new Error(say('There is already something with that name in the destination folder'));
  fs.renameSync(file, to);
  return to;
});

ipcMain.handle('lib:trash', async (_e, p) => {
  if (!inside(p)) return false;
  await shell.trashItem(p);
  return true;
});

// ---------- PDF ----------
ipcMain.handle('pdf:export', async (_e, { suggested }) => {
  if (SELFTEST) return writePDF(path.join(SELFTEST, (suggested || 'esquemas') + '.pdf'));
  const r = await dialog.showSaveDialog(win, {
    title: say('Export PDF'),
    defaultPath: path.join(PDF_DIR, (suggested || 'esquemas') + '.pdf'),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (r.canceled || !r.filePath) return null;
  const out = r.filePath.endsWith('.pdf') ? r.filePath : r.filePath + '.pdf';
  return writePDF(out);
});

async function writePDF(out) {
  const data = await win.webContents.printToPDF({
    printBackground: true,
    preferCSSPageSize: true,
    margins: { marginType: 'none' },
  });
  fs.writeFileSync(out, data);
  return out;
}
ipcMain.handle('shell:open', (_e, p) => shell.openPath(p));

// ---------- System fonts (the same ones Obsidian sees) ----------
ipcMain.handle('fonts:system', async () => {
  const out = await run('fc-list', ['--format', '%{family[0]}\n']);
  const set = new Set(out.split('\n').map((s) => s.trim()).filter(Boolean));
  return [...set].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
});

// Fonts installed from Esquemario (to register them at once, without restarting)
function installedFontFiles() {
  if (!fs.existsSync(FONT_DIR)) return [];
  return fs.readdirSync(FONT_DIR, { recursive: true })
    .filter((f) => /\.(ttf|otf|woff2?)$/i.test(f))
    .map((f) => path.join(FONT_DIR, f));
}

async function describeFont(file) {
  try {
    const out = await run('fc-scan', ['--format', '%{family[0]}|%{weight}|%{slant}\n', file]);
    const [family, weight, slant] = out.split('\n')[0].split('|');
    // fontconfig: weight 80 = regular, 200 = bold; slant 0 = roman, 100 = italic
    const w = Number(weight);
    const css = w >= 205 ? 900 : w >= 200 ? 700 : w >= 180 ? 600 : w >= 100 ? 500 : w >= 80 ? 400 : w >= 50 ? 300 : 200;
    return { file, family, weight: css, style: Number(slant) > 0 ? 'italic' : 'normal' };
  } catch { return null; }
}

ipcMain.handle('fonts:installed', async () =>
  (await Promise.all(installedFontFiles().map(describeFont))).filter(Boolean));

// Google Fonts catalogue (no account or key)
let gfCache = null;
ipcMain.handle('fonts:google-catalog', async () => {
  if (gfCache) return gfCache;
  const cacheFile = path.join(DATA_DIR, 'google-fonts.json');
  const cached = readJSON(cacheFile, null);
  if (cached && Date.now() - cached.t < 7 * 86400e3) return (gfCache = cached.list);
  const res = await fetch('https://fonts.google.com/metadata/fonts');
  const txt = (await res.text()).replace(/^\)\]\}'/, '');
  const list = JSON.parse(txt).familyMetadataList.map((f) => ({
    family: f.family, category: f.category, styles: Object.keys(f.fonts || {}), popularity: f.popularity,
  }));
  fs.writeFileSync(cacheFile, JSON.stringify({ t: Date.now(), list }));
  return (gfCache = list);
});

ipcMain.handle('fonts:google-install', async (_e, { family, styles }) => {
  // Weights that matter here: normal, medium, semibold, bold (+ italics)
  const want = ['400', '500', '600', '700', '800', '400i', '700i'];
  let pick = want.filter((s) => styles.includes(s));
  if (!pick.length) pick = styles.slice(0, 4);
  const tuples = pick.map((s) => [s.endsWith('i') ? 1 : 0, parseInt(s, 10)])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const q = 'ital,wght@' + tuples.map((t) => t.join(',')).join(';');
  const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:${q}`;
  const css = await (await fetch(url)).text();
  const urls = [...new Set([...css.matchAll(/url\((https:[^)]+\.ttf)\)/g)].map((m) => m[1]))];
  if (!urls.length) throw new Error((say('Google Fonts returned no files for') + ' ') + family);
  const dir = path.join(FONT_DIR, family.replace(/[^\w\- ]/g, ''));
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const [i, u] of urls.entries()) {
    const buf = Buffer.from(await (await fetch(u)).arrayBuffer());
    const f = path.join(dir, `${family.replace(/\W+/g, '')}-${i}.ttf`);
    fs.writeFileSync(f, buf);
    files.push(f);
  }
  await run('fc-cache', ['-f', FONT_DIR]).catch(() => {});
  return (await Promise.all(files.map(describeFont))).filter(Boolean);
});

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

ipcMain.handle('fonts:import-file', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: say('Add a font from a file'),
    filters: [{ name: say('Fonts'), extensions: ['ttf', 'otf', 'woff', 'woff2'] }],
    properties: ['openFile', 'multiSelections'],
  });
  if (r.canceled) return [];
  fs.mkdirSync(path.join(FONT_DIR, 'importadas'), { recursive: true });
  const files = r.filePaths.map((p) => {
    const dest = path.join(FONT_DIR, 'importadas', path.basename(p));
    fs.copyFileSync(p, dest);
    return dest;
  });
  await run('fc-cache', ['-f', FONT_DIR]).catch(() => {});
  return (await Promise.all(files.map(describeFont))).filter(Boolean);
});
