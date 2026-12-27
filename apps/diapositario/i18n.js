// Interface language. Texts are written in English in the code, as say('Text'); es.js has the Spanish ones.
// «Text¦2» tells apart two texts that are the same in English but not in Spanish: only «Text» is shown.
// The first start follows the system language; the EN / ES button changes it. The same file is used by five apps.
(function () {
  const make = (lang, es) => (k) => (lang === 'es' && Object.hasOwn(es, k) ? es[k] : k.split('¦')[0]);
  if (typeof window === 'undefined') { // main process: const say = require('./i18n.js')(DATA_DIR, 'APP')
    module.exports = (dir, app) => {
      const fs = require('fs'), file = require('path').join(dir, 'language'), { ipcMain } = require('electron');
      let lang = process.env[app + '_LANG']; if (!lang) try { lang = fs.readFileSync(file, 'utf8').trim(); } catch { /* not chosen yet */ }
      if (lang !== 'en' && lang !== 'es') lang = /^es/i.test(process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || '') ? 'es' : 'en';
      ipcMain.on('lang:get', (e) => { e.returnValue = lang; });
      ipcMain.handle('lang:set', (_e, l) => { lang = l === 'es' ? 'es' : 'en'; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, lang); global.say = make(lang, require('./es.js')); return lang; });
      global.LANG = lang; return (global.say = make(lang, require('./es.js')));
    };
    return;
  }
  const LANG = window.LANG = window.language.now; window.say = make(LANG, window.ES || {}); document.documentElement.lang = LANG;
  for (const el of document.querySelectorAll('textarea[lang], input[lang]')) el.lang = LANG; // spell checker
  if (LANG === 'es') { // texts of the HTML page itself
    const w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT), key = (s) => s.trim().replace(/\n {4,}/g, ' ');
    while (w.nextNode()) { const n = w.currentNode, k = key(n.data); if (k && !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) && Object.hasOwn(ES, k)) n.data = n.data.replace(n.data.trim(), () => ES[k]); }
    for (const a of ['title', 'placeholder', 'aria-label', 'alt']) for (const el of document.querySelectorAll(`[${a}]`)) { const k = key(el.getAttribute(a)); if (Object.hasOwn(ES, k)) el.setAttribute(a, ES[k]); }
  }
  const b = document.querySelector('[data-lang-button]'); if (!b) return;
  b.textContent = LANG === 'es' ? 'EN' : 'ES'; b.title = LANG === 'es' ? 'Switch to English' : 'Cambiar a español';
  b.onclick = async () => {
    const other = LANG === 'es' ? 'en' : 'es'; await window.language.set(other);
    if (window.langBusy?.()) document.querySelector('#status-msg').textContent = other === 'es' ? 'Se verá en español la próxima vez que abras la aplicación.' : 'It will be in English the next time you open the app.';
    else location.reload(); // each app saves what is pending before it unloads
  };
})();
