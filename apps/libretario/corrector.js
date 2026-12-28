// Spell checker of the apps with an editor (main process): red underline and right-click menu with synonyms and corrections.
// The autocorrection while typing is in autocorrector.js. The same two files are used by all of them (tests/corrector.mjs).
const { Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// ---------- Synonyms (LibreOffice thesaurus, Spanish OpenThesaurus, LGPL) ----------
// in sinonimos/th_es_v2.dat of the data folder of the app or, so that there is only one copy, of Novelario
let TESAURO = null;
function cargarTesauro(dir) {
  if (TESAURO) return TESAURO;
  TESAURO = new Map();
  const sitios = [dir, path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), 'novelario'), path.join(os.homedir(), '.local/share/novelario')].map((d) => path.join(d, 'sinonimos/th_es_v2.dat'));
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
function sinonimos(palabra, dir) {
  const T = cargarTesauro(dir), w = palabra.toLowerCase();
  // the word as it is and, if it is not there, its base form (plural, feminine)
  const prueba = [w];
  if (/es$/.test(w)) prueba.push(w.slice(0, -2));
  if (/s$/.test(w)) prueba.push(w.slice(0, -1));
  if (/as$/.test(w)) prueba.push(w.slice(0, -2) + 'o');
  if (/a$/.test(w)) prueba.push(w.slice(0, -1) + 'o');
  const base = prueba.find((x) => T.has(x));
  if (!base) return [];
  // if it was found by the base form, synonyms are put in feminine and plural like the word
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

// How many letters change from one word to the other (an accent counts very little)
function distancia(a, b) {
  const llano = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), x = llano(a), y = llano(b);
  let f = [...Array(y.length + 1).keys()];
  for (let i = 1; i <= x.length; i++) f = f.reduce((g, _v, j) => (g.push(j ? Math.min(g[j - 1] + 1, f[j] + 1, f[j - 1] + (x[i - 1] !== y[j - 1])) : i), g), []);
  return f[y.length] + (a.toLowerCase() === b.toLowerCase() ? 0 : 0.1);
}

// ---------- Spell checker ----------
// Red underline; right click: the words it can be changed for and «Add to the dictionary»
// (added words are kept in the app's own dictionary, for good).
// idiomas: a word is right if it is in the dictionary of any of them
module.exports = function corrector(w, { say, dir, idiomas }) {
  const ses = w.webContents.session;
  try { ses.setSpellCheckerLanguages(idiomas); } catch (err) { console.error('corrector:', err.message); }
  ses.setSpellCheckerEnabled(true);
  w.webContents.on('context-menu', async (_e, p) => {
    const plantilla = [];
    // synonyms of the word under the cursor (in the writing panel)
    let pm = null;
    if (p.isEditable) pm = await w.webContents.executeJavaScript('typeof palabraMenu === "function" ? palabraMenu() : null').catch(() => null);
    const sentidos = pm ? sinonimos(pm.palabra, dir) : [];
    if (sentidos.length) {
      const sub = [];
      sentidos.slice(0, 6).forEach((ls, k) => {
        if (k) sub.push({ type: 'separator' });
        for (const s of ls.slice(0, 10)) sub.push({ label: s, click: () => w.webContents.executeJavaScript(`cambiarPalabra(${pm.a}, ${pm.b}, ${JSON.stringify(s)})`) });
      });
      plantilla.push({ label: `${say('Synonyms of “')}${pm.palabra}${say('”')}`, submenu: sub }, { type: 'separator' });
    }
    if (p.misspelledWord) {
      const sug = [...p.dictionarySuggestions].sort((x, y) => distancia(p.misspelledWord, x) - distancia(p.misspelledWord, y)).slice(0, 8);   // with two dictionaries they come mixed: the closest first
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
      const auto = await w.webContents.executeJavaScript('window.Corrector ? Corrector.activa() : null').catch(() => null);
      if (auto !== null) plantilla.push({ type: 'separator' }, { type: 'checkbox', checked: auto, label: say('Autocorrect clear mistakes while typing (Spanish)'), click: () => w.webContents.executeJavaScript(`Corrector.poner(${!auto})`) });
    } else if (p.selectionText) {
      plantilla.push({ label: say('Copy'), role: 'copy' });
    }
    if (plantilla.length) Menu.buildFromTemplate(plantilla).popup({ window: w });
  });
};
