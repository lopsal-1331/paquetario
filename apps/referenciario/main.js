// Referenciario — main process: window, library, topics, PDFs, .bib files, Claude on request
const { app, BrowserWindow, ipcMain, dialog, shell, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const B = require('./bib.js'), S = require('./sources.js'), { rank } = require('./rank.js'), { mergeBib } = require('./project.js');

const HOME = os.homedir(), DATA_DIR = process.env.REFERENCIARIO_DATA || path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'referenciario');
const SELFTEST = process.env.REFERENCIARIO_SELFTEST, STATE = path.join(DATA_DIR, 'state.json');
fs.mkdirSync(DATA_DIR, { recursive: true });
let win, pending = null;
const readJSON = (f, def) => { let t; try { t = fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return def; throw e; } return JSON.parse(t); }; // a damaged file must not look like an empty library
function writeSafe(f, text, mode = 0o644) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', text, { mode }); fs.renameSync(f + '.tmp', f); }

const argFrom = (argv, cwd) => argv.slice(1).filter((x) => !x.startsWith('-')).map((x) => (/^referenciario:/i.test(x) ? x : path.resolve(cwd, x))).filter((x) => /^referenciario:/i.test(x) || (x !== __dirname && /\.(pdf|bib)$/i.test(x) && fs.existsSync(x))).pop() || null;
if (!SELFTEST && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv, cwd) => { const a = argFrom(argv, cwd); if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (a) win.webContents.send('open', a); } });
  pending = argFrom(process.argv, process.cwd()); app.whenReady().then(createWindow);
}
app.on('window-all-closed', () => app.quit());
function createWindow() {
  win = new BrowserWindow({ width: 1500, height: 960, title: 'Referenciario', backgroundColor: '#17161b', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, show: !SELFTEST || !!process.env.REFERENCIARIO_SELFTEST_VISIBLE,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false } });
  win.removeMenu(); win.loadFile('index.html');
  const es = { "Synonyms of “": "Sinónimos de «", "”": "»", "No suggestions": "Sin sugerencias", "Add “": "Añadir «", "” to the dictionary": "» al diccionario", "Cut": "Cortar", "Copy": "Copiar", "Paste": "Pegar", "Select all": "Seleccionar todo", "Autocorrect clear mistakes while typing (Spanish)": "Autocorregir errores claros al escribir" };   // texts of the right-click menu
  require('./corrector')(win, { say: (k) => ((readJSON(STATE, {}).lang || app.getLocale().slice(0, 2)) === 'es' ? es[k] : k), dir: DATA_DIR, idiomas: ['es-ES', 'en-US'] });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  if (SELFTEST) {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message || e));
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      try { if (process.env.REFERENCIARIO_SELFTEST_JS) console.log('js:', await win.webContents.executeJavaScript(process.env.REFERENCIARIO_SELFTEST_JS)); await new Promise((r) => setTimeout(r, 900)); fs.writeFileSync(path.join(SELFTEST, 'window.png'), (await win.webContents.capturePage()).toPNG()); } catch (e) { console.error(e); }
      app.quit();
    }, 1200));
  }
}
const on = (ch, fn) => ipcMain.handle(ch, (_e, a) => fn(a));
on('start', () => { const a = pending; pending = null; return a; });
on('state:load', () => readJSON(STATE, {}));
on('state:save', (s) => { writeSafe(STATE, JSON.stringify(s, null, 2), 0o600); return true; }); // it may hold API keys

// ---------- Library: <root>/library.json, topics.json, library.bib and pdf/ ----------
const root = () => process.env.REFERENCIARIO_LIB || readJSON(STATE, {}).libRoot || path.join(HOME, 'ESTUDIOS/REFERENCIAS');
const at = (...p) => path.join(root(), ...p);
on('lib:load', () => { fs.mkdirSync(at('pdf'), { recursive: true }); return { root: root(), library: readJSON(at('library.json'), { refs: [], projects: [] }), topics: readJSON(at('topics.json'), []) }; });
on('lib:save', ({ library, topics }) => {
  if (library) {
    if (fs.existsSync(at('library.json'))) fs.copyFileSync(at('library.json'), at('library.backup.json'));
    writeSafe(at('library.json'), JSON.stringify(library, null, 1)); writeSafe(at('library.bib'), library.refs.map(B.toBib).join('\n'));
    const failed = []; for (const p of library.projects) try { syncProject(p, library.refs); } catch (e) { failed.push(`${p.name}: ${e.message}`); }
    if (failed.length) throw new Error(failed.join('; '));
  }
  if (topics) writeSafe(at('topics.json'), JSON.stringify(topics, null, 1)); return true;
});
function syncProject(p, refs) {
  if (!p.file) return; const old = fs.existsSync(p.file) ? fs.readFileSync(p.file, 'utf8') : '', now = mergeBib(old, refs.filter((r) => p.keys.includes(r.key)));
  if (now !== old) writeSafe(p.file, now);
}
on('lib:root', async () => { const r = await dialog.showOpenDialog(win, { defaultPath: root(), properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; writeSafe(STATE, JSON.stringify({ ...readJSON(STATE, {}), libRoot: r.filePaths[0] }, null, 2), 0o600); return r.filePaths[0]; });
on('pick', async ({ save, ext, name }) => { const filters = [{ name: ext.toUpperCase(), extensions: [ext] }];
  if (save) { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(HOME, name || 'references.bib'), filters, properties: ['dontConfirmOverwrite'] }); return r.canceled ? null : r.filePath.endsWith('.' + ext) ? r.filePath : r.filePath + '.' + ext; }
  const r = await dialog.showOpenDialog(win, { defaultPath: HOME, filters, properties: ['openFile'] }); return r.canceled ? null : r.filePaths[0]; });

// ---------- BibTeX ----------
on('bib:read', (f) => { if (!/\.bib$/i.test(f)) throw new Error('Not a .bib file'); const { entries, errors } = B.parseBib(fs.readFileSync(f, 'utf8')); return { papers: entries.map(B.fromBib), errors }; });
on('bib:make', (refs) => refs.map(B.toBib).join('\n'));
on('bib:prepare', ({ papers, refs }) => { // new papers with a free key, apart from the ones already in the library
  const taken = new Set(refs.map((r) => r.key)), all = [...refs], fresh = [], repeated = [];
  for (const p of papers) { const x = all.find((r) => B.same(r, p)); if (x) { repeated.push({ key: x.key, paper: p }); continue; } const n = { ...p, key: p.key && !taken.has(p.key) ? p.key : B.makeKey(p, taken) }; taken.add(n.key); all.push(n); fresh.push(n); }
  return { fresh, repeated };
});
on('copy', (t) => { clipboard.writeText(t); return true; });

// ---------- Sources ----------
const keys = () => readJSON(STATE, {}).keys || {};
on('lookup', (t) => S.lookup(t)); on('network', (p) => S.network(p)); on('format', ({ doi, style, locale }) => S.formatted(doi, style, locale));
on('topic:sync', async ({ topic, refs }) => {
  const kept = refs.filter((r) => r.topics?.includes(topic.id)), since = new Date((topic.lastSync || Date.now() - 335 * 864e5) - 30 * 864e5).toISOString().slice(0, 10); // indexes arrive late: look a month back
  const [found, alike] = await Promise.allSettled([S.search({ words: topic.words, since, n: 40 }, { use: topic.use, keys: keys() }), topic.use.includes('semantic') ? S.similar([...topic.examples, ...kept], topic.dropped) : []]);
  if (found.status === 'rejected') throw found.reason; const failed = found.value.failed; if (alike.status === 'rejected') failed.push({ source: 'semantic', error: alike.reason.message });
  const papers = S.merge([...found.value.papers, ...(alike.value || []).filter((p) => !p.date || p.date >= since)]).filter((p) => !refs.some((r) => B.same(r, p)) && !topic.inbox.some((r) => B.same(r, p)));
  if (failed.length && !papers.length && failed.length >= topic.use.filter((u) => !['ieee', 'scopus'].includes(u) || keys()[u]).length) throw new Error(failed.map((f) => f.error).join('; '));
  return { papers: rank(papers, { ...topic, kept }).slice(0, 25).map(({ refs: _r, ...p }) => ({ ...p, refs: _r?.slice(0, 80) })), failed };
});

// ---------- PDFs ----------
const pdfPath = (key) => { const n = String(key).replace(/[^\w.-]/g, '_'); return at('pdf', n + '.pdf'); };
const isPdf = (b) => b.subarray(0, 1024).includes('%PDF-');
on('pdf:has', (k) => fs.existsSync(pdfPath(k)));
on('pdf:read', (k) => fs.readFileSync(pdfPath(k)));
on('pdf:peek', (f) => { const b = fs.readFileSync(f); if (!isPdf(b)) throw new Error('Not a PDF'); return b; });
on('pdf:import', ({ key, from }) => { if (!isPdf(fs.readFileSync(from))) throw new Error('Not a PDF'); fs.mkdirSync(at('pdf'), { recursive: true }); fs.copyFileSync(from, pdfPath(key), fs.constants.COPYFILE_EXCL); return true; });
on('pdf:download', async ({ key, url }) => { if (!/^https?:/.test(url)) throw new Error('No open PDF'); const r = await fetch(url, { headers: { 'User-Agent': 'referenciario/0.1' }, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`The PDF could not be downloaded (${r.status})`);
  if (+r.headers.get('content-length') > 150e6) throw new Error('The PDF is too large'); const b = Buffer.from(await r.arrayBuffer()); if (!isPdf(b)) throw new Error('The publisher did not return a PDF; open the page instead'); fs.mkdirSync(at('pdf'), { recursive: true }); fs.writeFileSync(pdfPath(key), b, { flag: 'wx' }); return true; });
on('pdf:trash', async (k) => { if (fs.existsSync(pdfPath(k))) await shell.trashItem(pdfPath(k)); return true; });

// ---------- Claude, only when a button asks for it ----------
let asking = null;
on('claude:ask', ({ prompt, model }) => new Promise((ok, no) => {
  if (asking) return no(new Error('Claude is already writing another answer'));
  const p = asking = spawn('claude', ['-p', '--model', /^[\w.-]+$/.test(model || '') ? model : 'sonnet', '--tools', '', '--strict-mcp-config', '--no-session-persistence'], { cwd: DATA_DIR }); let out = '', err = ''; const t = setTimeout(() => p.kill(), 3e5);
  p.stdout.setEncoding('utf8').on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
  p.on('error', (e) => { clearTimeout(t); asking = null; no(new Error(e.code === 'ENOENT' ? 'Claude Code is not installed' : e.message)); });
  p.on('close', (c) => { clearTimeout(t); asking = null; if (c === 0 && out.trim()) ok(out.trim()); else no(new Error((err || out).trim().slice(0, 300) || 'Claude gave no answer')); }); p.stdin.on('error', () => {}); p.stdin.end(prompt);
}));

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
