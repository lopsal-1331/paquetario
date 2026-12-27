// Codigario — main process: window, library, analysis, running examples, Claude on request, VS Code
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');
const { analyzeGeneric } = require('./generic.js');
const { toNotebook } = require('./notebook.js');

const HOME = os.homedir();
const DATA_DIR = process.env.CODIGARIO_DATA || path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'codigario');
const SELFTEST = process.env.CODIGARIO_SELFTEST;
const STATE = path.join(DATA_DIR, 'state.json'), USER_LANGS = path.join(DATA_DIR, 'languages.json'), OWN_ENV = path.join(DATA_DIR, 'venv');
const EXT = '.codigo.json', MAX_FILE = 5 * 1024 * 1024;
fs.mkdirSync(DATA_DIR, { recursive: true });
let win, pending = null;

const readJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } };
function writeSafe(f, text) { const t = f + '.tmp'; fs.writeFileSync(t, text); fs.renameSync(t, f); }
const run = (cmd, args, opts = {}) => new Promise((ok, no) => execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024, ...opts },
  (err, out, stderr) => (err ? no(new Error((stderr || err.message).trim().split('\n').pop())) : ok(out))));

// ---------- Window; a second launch hands its file to the first ----------
const fileFrom = (argv, cwd) => {
  const a = argv.slice(1).filter((x) => !x.startsWith('-')).map((x) => path.resolve(cwd, x)).filter((x) => x !== __dirname && fs.existsSync(x));
  return a.length ? a[a.length - 1] : null;
};
if (!SELFTEST && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv, cwd) => {
    const f = fileFrom(argv, cwd);
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (f) win.webContents.send('open-file', f); }
  });
  pending = fileFrom(process.argv, process.cwd());
  app.whenReady().then(createWindow);
}
app.on('window-all-closed', () => { stopRunner(); app.quit(); });

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 960, title: 'Codigario', backgroundColor: '#17161b', icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true, show: !SELFTEST,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false },
  });
  win.removeMenu();
  win.loadFile('index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  if (SELFTEST) {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message || e));
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      try {
        if (process.env.CODIGARIO_SELFTEST_JS) console.log('js:', await win.webContents.executeJavaScript(process.env.CODIGARIO_SELFTEST_JS));
        await new Promise((r) => setTimeout(r, 800));
        fs.writeFileSync(path.join(SELFTEST, 'window.png'), (await win.webContents.capturePage()).toPNG());
      } catch (err) { console.error(err); }
      stopRunner(); app.quit();
    }, 1500));
  }
}
ipcMain.handle('start:file', () => { const f = pending; pending = null; return f; });

// ---------- State ----------
ipcMain.handle('state:load', () => readJSON(STATE, {}));
ipcMain.handle('state:save', (_e, s) => { writeSafe(STATE, JSON.stringify(s, null, 2)); return true; });

// ---------- Library: root → groups (folders) → schemes (.codigo.json) that point to the original code ----------
const libRoot = () => process.env.CODIGARIO_LIB || readJSON(STATE, {}).libRoot || path.join(HOME, 'ESTUDIOS/CODIGO');
const safeName = (n) => String(n || '').replace(/[\/\\:*?"<>|]/g, '').replace(/^\.+/, '').replace(/\s+/g, ' ').trim();
const inside = (p) => path.resolve(p).startsWith(path.resolve(libRoot()) + path.sep);
const check = (p) => { if (!inside(p)) throw new Error('Outside the library'); return p; };
const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
ipcMain.handle('lib:list', () => {
  const root = libRoot(); fs.mkdirSync(root, { recursive: true });
  const groups = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort(byName);
  return { root, groups: groups.map((name) => ({ name, items: fs.readdirSync(path.join(root, name)).filter((f) => f.endsWith(EXT)).sort(byName).map((f) => {
    const file = path.join(root, name, f), d = readJSON(file, {});
    return { file, name: f.slice(0, -EXT.length), source: d.source, missing: !d.source || !fs.existsSync(d.source) };
  }) })) };
});
ipcMain.handle('lib:root', async () => {
  const r = await dialog.showOpenDialog(win, { defaultPath: libRoot(), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return null;
  writeSafe(STATE, JSON.stringify({ ...readJSON(STATE, {}), libRoot: r.filePaths[0] }, null, 2)); return r.filePaths[0];
});
ipcMain.handle('lib:add', (_e, { group, source }) => {
  group = safeName(group); if (!group) throw new Error('A group needs a name');
  const dir = check(path.join(libRoot(), group)); fs.mkdirSync(dir, { recursive: true });
  const base = safeName(path.basename(source));
  for (let i = 1; ; i++) {
    const file = path.join(dir, base + (i > 1 ? ` (${i})` : '') + EXT);
    if (!fs.existsSync(file)) { writeSafe(file, JSON.stringify({ source, layers: {} }, null, 2)); return file; }
    if (readJSON(file, {}).source === source) return file; // already there
  }
});
ipcMain.handle('lib:read', (_e, f) => readJSON(check(f), null));
ipcMain.handle('lib:save', (_e, { file, doc }) => { writeSafe(check(file), JSON.stringify(doc, null, 2)); return true; });
ipcMain.handle('lib:trash', async (_e, f) => { await shell.trashItem(check(f)); return true; });
ipcMain.handle('pick', async (_e, { folder }) => {
  const r = await dialog.showOpenDialog(win, { defaultPath: HOME, properties: [folder ? 'openDirectory' : 'openFile'] });
  return r.canceled ? null : r.filePaths[0];
});

// ---------- Languages ----------
const languages = () => { const mine = readJSON(USER_LANGS, []); return [...mine, ...readJSON(path.join(__dirname, 'languages.json'), []).filter((l) => !mine.some((m) => m.id === l.id))]; };
const extOf = (f) => path.extname(f).slice(1).toLowerCase();
const isPython = (f) => ['py', 'ipynb'].includes(extOf(f));
const langOf = (f) => languages().find((l) => l.ext.includes(extOf(f)));
ipcMain.handle('lang:list', () => languages());
ipcMain.handle('lang:save', (_e, l) => {
  if (!/^[\w+-]+$/.test(l.id || '') || !l.name || !l.ext?.length || !l.blocks?.length) throw new Error('The language needs a name, extensions and at least one rule');
  if (!['braces', 'parens', 'next'].includes(l.body)) throw new Error('Unknown kind of block');
  for (const b of l.blocks) new RegExp(b.re, l.flags || '');
  writeSafe(USER_LANGS, JSON.stringify([...readJSON(USER_LANGS, []).filter((x) => x.id !== l.id), l], null, 2)); return true;
});

// ---------- Analysis (free) ----------
const hash = (t) => crypto.createHash('sha1').update(t.replace(/\s+$/gm, '')).digest('hex').slice(0, 12);
async function analyze(file) {
  if (fs.statSync(file).size > MAX_FILE) throw new Error('The file is larger than 5 MB');
  let r;
  if (isPython(file)) r = JSON.parse(await run('python3', ['-I', '-B', path.join(__dirname, 'analyze.py'), file]));
  else {
    const lang = langOf(file); if (!lang) throw new Error(`No rules for .${extOf(file)} files yet: add the language in Settings`);
    r = analyzeGeneric(fs.readFileSync(file, 'utf8'), lang);
  }
  if (r.error) throw new Error(r.line ? `${r.error} (line ${r.line})` : r.error);
  const seen = {};
  for (const b of r.blocks) { const n = seen[b.title] = (seen[b.title] || 0) + 1; b.key = b.title + (n > 1 ? '#' + n : ''); b.hash = hash(b.code); }
  return { ...r, file, name: path.basename(file), mtime: fs.statSync(file).mtimeMs, runnable: isPython(file) && /^python/i.test(r.lang) };
}
const SKIP = new Set(['node_modules', '__pycache__', 'venv', 'env', 'build', 'dist', 'site-packages', 'target']);
async function analyzeFolder(dir) {
  const files = [], known = new Set(['py', 'ipynb', ...languages().flatMap((l) => l.ext)]);
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (files.length >= 300) return;
    if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.isFile() && known.has(extOf(p))) files.push(p);
  } };
  walk(dir);
  const blocks = [], mods = [];
  for (const [i, f] of files.entries()) {
    const rel = path.relative(dir, f); let r = null, error = null;
    try { r = await analyze(f); } catch (e) { error = e.message; }
    mods.push(r ? (r.modules || r.blocks.flatMap((b) => b.imports.flatMap((m) => (m.name ? [m.module, `${m.module}.${m.name}`] : [m.module])))) : []);
    blocks.push({ id: 'f' + i, key: rel, hash: '', kind: 'file', title: rel, path: f, notes: r?.notes.length ? r.notes : r?.blocks[0]?.notes.slice(0, 1) || [], error,
      children: (r?.blocks || []).filter((b) => b.kind === 'function' || b.kind === 'class').map((b) => ({ title: b.title, signature: b.signature || b.title, notes: [], start: b.start })) });
  }
  const edges = [];
  files.forEach((to, j) => { for (const i of new Set(mods[j].map((m) => files.findIndex((f) => f !== to && refersTo(m, to, f, dir))))) if (i >= 0) edges.push({ from: 'f' + i, to: 'f' + j, names: [blocks[i].title] }); });
  return { kind: 'folder', name: path.basename(dir), file: dir, notes: [], sections: [], blocks, edges, errors: [], full: files.length >= 300 };
}
function refersTo(mod, from, target, root) {
  const t = target.replace(/\.\w+$/, '');
  if (isPython(from)) {
    const dots = mod.match(/^\.*/)[0].length, rel = mod.slice(dots).split('.').filter(Boolean).join('/');
    let base = path.dirname(from); for (let i = 1; i < dots; i++) base = path.dirname(base);
    return !!rel && extOf(target) === 'py' && (dots ? [base] : [path.dirname(from), root]).some((b) => t === path.join(b, rel) || t === path.join(b, rel, '__init__'));
  }
  const p = path.resolve(path.dirname(from), mod); return p === target || (mod.startsWith('.') && (p === t || path.join(p, 'index') === t));
}
ipcMain.handle('analyze', (_e, f) => (fs.statSync(f).isDirectory() ? analyzeFolder(f) : analyze(f)));
ipcMain.handle('mtime', (_e, f) => { try { return fs.statSync(f).mtimeMs; } catch { return null; } });

// ---------- Running examples in the project's Python ----------
let runner = null, nextId = 1; const waiting = new Map();
function findPython(file) {
  for (let d = path.dirname(file); ; d = path.dirname(d)) {
    for (const v of ['.venv', 'venv', 'env']) { const p = path.join(d, v, 'bin/python'); if (fs.existsSync(p)) return { python: p, from: path.join(d, v) }; }
    if (d === path.dirname(d) || d === HOME) break;
  }
  const own = path.join(OWN_ENV, 'bin/python');
  return fs.existsSync(own) ? { python: own, from: 'own' } : { python: null, from: null };
}
function stopRunner() { const r = runner; runner = null; if (r) r.p.kill('SIGKILL'); for (const w of waiting.values()) w.no(new Error('Stopped')); waiting.clear(); }
function startRunner(file) {
  const { python } = findPython(file); if (!python) throw new Error('NO_ENV');
  if (runner && runner.file === file && runner.python === python) return runner;
  stopRunner();
  const p = spawn(python, ['-B', path.join(__dirname, 'runner.py'), path.dirname(file)], { stdio: ['pipe', 'pipe', 'pipe'] });
  const me = runner = { p, file, python }; let buf = '', err = '';
  p.stdout.setEncoding('utf8'); p.stdin.on('error', () => {});
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    try { const m = JSON.parse(line), w = waiting.get(m.id); if (w) { waiting.delete(m.id); w.ok(m); } } catch { /* not an answer */ }
  } });
  p.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
  const end = (why) => { if (runner !== me) return; runner = null; for (const w of waiting.values()) w.no(new Error(why)); waiting.clear(); };
  p.on('error', (e) => end(e.message)); p.on('close', (c) => end(`Python ended (${c}) ${err.trim().split('\n').pop()}`));
  return me;
}
ipcMain.handle('run', (_e, { file, req }) => { const r = startRunner(file), id = nextId++; return new Promise((ok, no) => { waiting.set(id, { ok, no }); r.p.stdin.write(JSON.stringify({ ...req, id }) + '\n'); }); });
ipcMain.handle('run:stop', () => { stopRunner(); return true; });
ipcMain.handle('env:find', (_e, f) => findPython(f));
ipcMain.handle('env:create', async () => {
  await run('uv', ['venv', '--allow-existing', OWN_ENV]);
  await run('uv', ['pip', 'install', '--python', path.join(OWN_ENV, 'bin/python'), 'numpy', 'matplotlib', 'pandas', 'scipy', 'scikit-learn', 'sympy']);
  return true;
});

// ---------- Claude, only when a button asks for it ----------
let asking = null;
ipcMain.handle('claude:ask', (_e, { prompt, model }) => new Promise((ok, no) => {
  if (asking) return no(new Error('Claude is already writing another answer'));
  const p = asking = spawn('claude', ['-p', '--model', /^[\w.-]+$/.test(model || '') ? model : 'sonnet', '--tools', '', '--strict-mcp-config', '--no-session-persistence'], { cwd: DATA_DIR });
  let out = '', err = ''; const t = setTimeout(() => p.kill(), 5 * 60 * 1000);
  p.stdout.setEncoding('utf8').on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
  p.on('error', (e) => { clearTimeout(t); asking = null; no(new Error(e.code === 'ENOENT' ? 'Claude Code is not installed' : e.message)); });
  p.on('close', (c) => { clearTimeout(t); asking = null; if (c === 0 && out.trim()) ok(out.trim()); else no(new Error((err || out).trim().slice(0, 300) || 'Claude gave no answer')); });
  p.stdin.on('error', () => {}); p.stdin.end(prompt);
}));
ipcMain.handle('claude:stop', () => { asking?.kill(); return true; });

// ---------- VS Code and export ----------
ipcMain.handle('vscode', (_e, { file, line }) => run('code', ['-g', `${file}:${line || 1}`]).then(() => true, () => { throw new Error('Could not open VS Code (is the «code» command installed?)'); }));
ipcMain.handle('export:ipynb', async (_e, a) => {
  const base = path.join(path.dirname(a.file), a.title.replace(/\.\w+$/, '') + '-explained.ipynb');
  const r = SELFTEST ? { filePath: path.join(SELFTEST, 'export.ipynb') } : await dialog.showSaveDialog(win, { defaultPath: base, filters: [{ name: 'Jupyter', extensions: ['ipynb'] }] });
  if (r.canceled || !r.filePath) return null;
  if (path.resolve(r.filePath) === path.resolve(a.file)) throw new Error('Choose another name: the original is never overwritten');
  writeSafe(r.filePath, JSON.stringify(toNotebook(a), null, 1) + '\n'); return r.filePath;
});

// ---------- Pinterest: public RSS of a board, only the pins not seen yet ----------
const PIN_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const unXml = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
ipcMain.handle('pin:fetch', async (_e, { board, known = [] }) => {
  const u = new URL(board);
  if (!/(^|\.)pinterest\.[a-z.]+$/.test(u.hostname)) throw new Error('Not a Pinterest link');
  const rss = `https://${u.hostname}${u.pathname.replace(/\/+$/, '').replace(/\.rss$/, '')}.rss`;
  const res = await fetch(rss, { headers: { 'User-Agent': PIN_UA } });
  if (!res.ok) throw new Error(`Pinterest answered ${res.status} (is the board public?)`);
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
    } catch { /* tried again on the next sync */ }
  }
  return { items: out, total: items.length };
});
