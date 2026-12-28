// Autocorrection of clear mistakes while typing, and the word for the synonyms of the right-click menu (corrector.js).
// The same file is used by all the apps with an editor (tests/corrector.mjs).
/* When a word ends (space, Enter or punctuation), if the spell checker rejects it and one of its suggestions is
   an unmistakable fix, it is changed: missing accent (cancion → canción), two consecutive letters swapped
   (qeu → que), a repeated letter (mañanna → mañana) or a missing letter in words of 4 or more (aunqe → aunque).
   Backspace right after leaves the word as it was (and it is not touched again in this session); so does Ctrl+Z.
   In words with a capital (names) only the accent is fixed. Code, formulas, links and LaTeX commands are not touched. */
(() => {
const L = /[\p{L}\p{M}]/u;
// ---- synonyms ----
// the word under the cursor or selected in the text box with the focus: { palabra, a, b } or null
window.palabraMenu = () => {
  const ta = document.activeElement;
  if (!ta || ta.tagName !== 'TEXTAREA' || ta.readOnly) return null;
  const v = ta.value;
  let a = ta.selectionStart, b = ta.selectionEnd;
  if (a === b) { while (a > 0 && L.test(v[a - 1])) a--; while (b < v.length && L.test(v[b])) b++; }
  const palabra = v.slice(a, b);
  return palabra && /^[\p{L}\p{M}]+$/u.test(palabra) ? { palabra, a, b } : null;
};
// changes that piece for the synonym (can be undone: Ctrl+Z)
window.cambiarPalabra = (a, b, nueva) => { const ta = document.activeElement; if (ta?.tagName === 'TEXTAREA') escribe(ta, a, b, nueva); };
// writes as if it were typed, so the Ctrl+Z history of the text box is not lost
function escribe(ta, a, b, txt) {
  ta.setSelectionRange(a, b);
  if (!document.execCommand('insertText', false, txt)) { ta.setRangeText(txt, a, b, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
}

// ---- autocorrection ----
const sinTildes = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
const activa = () => state.autocorregir ?? LANG === 'es';
const poner = (si) => { state.autocorregir = si; window.api.saveState(state); };
let ultima = null;                // { ta, a, orig, nueva, cola, pos }
const noCorregir = new Set();     // those undone
const FIN = /^[.,;:!?)»”…]$/, acaba = (e) => e.key === ' ' || e.key === 'Enter' || FIN.test(e.key);
function arregloClaro(w, sug) {
  const lw = w.toLowerCase(), ls = sug.toLowerCase();
  if (ls === lw || /\s/.test(sug)) return false;
  if (sinTildes(ls) === sinTildes(lw) && ls.length === lw.length) return 'tilde';
  if (w[0] !== lw[0]) return false;     // with a capital, only accents
  if (lw.length < 3) return false;
  if (ls.length === lw.length) {        // two consecutive letters swapped
    const d = [...lw].map((c, i) => (c !== ls[i] ? i : -1)).filter((i) => i >= 0);
    if (d.length === 2 && d[1] === d[0] + 1 && lw[d[0]] === ls[d[1]] && lw[d[1]] === ls[d[0]]) return 'orden';
  }
  if (ls.length === lw.length - 1) {    // an extra repeated letter
    for (let i = 1; i < lw.length; i++) if (lw[i] === lw[i - 1] && lw.slice(0, i) + lw.slice(i + 1) === ls) return 'doble';
  }
  if (ls.length === lw.length + 1 && lw.length >= 4) {   // a missing letter (aunqe → aunque)
    for (let i = 1; i < ls.length; i++) if (ls.slice(0, i) + ls.slice(i + 1) === lw) return 'falta';
  }
  return false;
}
// The fix of a word, or null. antes: the word before it
function arreglo(w, antes = '') {
  const { malEscrita, sugerencias } = window.api;
  if (!malEscrita(w)) {
    // «version», «region»… are also English, so the checker takes them as right: after a Spanish word they are missing the accent
    if (!/^\p{L}?\p{Ll}+[sgnx]ion$/u.test(w) || !/^(la|una|esta|esa|su|mi|tu|cada|otra|cualquier|ninguna|alguna|primera|segunda|última|nueva|misma|gran|sin|por|en|con|según)$/i.test(antes)) return null;
    const x = w.slice(0, -2) + 'ón';
    return malEscrita(x) ? null : x;
  }
  let claros = sugerencias(w).slice(0, 4).map((x) => [x, arregloClaro(w, x)]).filter((x) => x[1]);
  const tilde = claros.filter((x) => x[1] === 'tilde');
  if (tilde.length) claros = tilde;     // «funcion» → «función», although «function» is one letter away
  // if there is more than one different clear fix, it is not clear
  if (new Set(claros.map((x) => x[0].toLowerCase())).size !== 1) return null;
  const n = claros[0][0].toLowerCase();   // with the capital of the word that was typed; proper nouns are not touched
  return malEscrita(n) ? null : w[0] !== w[0].toLowerCase() ? n[0].toUpperCase() + n.slice(1) : n;
}
const TEX_TEXTO = /^\\(text\w*|emph|underline|(sub)*section|(sub)?paragraph|chapter|part|caption|title|footnote|author|mbox)\*?$/;
// Is the word that starts at a something that is not prose? (tex: LaTeX file)
function protegido(v, a, tex = false) {
  const ls = v.lastIndexOf('\n', a - 1) + 1, l = v.slice(ls, a), antes = v.slice(0, ls);
  if (tex) {
    const ini = v.indexOf('\\begin{document}');
    if (ini > a) return true;
    if (/(^|[^\\])%/.test(l)) return true;
    const env = [...v.slice(0, a).matchAll(/\\(begin|end)\{(verbatim|lstlisting|minted|tikzpicture|algorithm\w*|equation|align|gather|multline|tabular\w*)\*?\}/g)].at(-1);
    if (env && env[1] === 'begin' && !/^tabular/.test(env[2])) return true;
  } else {
    if (/^---\n[\w-]+:/.test(v) && v.indexOf('\n---', 3) >= a) return true;   // front matter
    let cod = false, mate = false;
    for (const x of antes.split('\n')) if (/^\s*(```|~~~)/.test(x)) cod = !cod; else if (!cod && /^\s*\$\$\s*$/.test(x)) mate = !mate;
    if (cod || mate) return true;
    if (/^\s*(```|~~~|<|:::\s*$|:::\s*fun|%%\s*(marcador|salto|página)|!\[[^\]]*\]\()/i.test(l)) return true;
    if ((l.match(/`/g) || []).length % 2) return true;
  }
  if ((l.replace(/\\\$/g, '').match(/\$/g) || []).length % 2) return true;
  if (/\]\([^)\s]*$|\\[a-zA-Z]+\*?\[[^\]]*$/.test(l)) return true;               // [text](link), \command[options
  const llave = l.match(/(\\[a-zA-Z]+\*?)?(?:\[[^\]]*\])*\{[^{}]*$/);          // {options}, \cite{key}; but \textbf{this is text}
  if (llave && (llave[1] ? !TEX_TEXTO.test(llave[1]) : !tex)) return true;
  return /[\p{L}\p{N}_'’@/\\-]$|@\S*$|:\/\/\S*$|[\p{L}\p{N}]\.$/u.test(l);         // half of something: user@mail, file.txt, a_b, https://…
}
// After it, the key goes its way (the text box has already changed). fuera(v, a): other places where not to touch anything
function corregir(e, ta, { tex = false, fuera = null } = {}) {
  const v = ta.value, s = ta.selectionStart;
  if (!activa() || !window.api.malEscrita || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || s !== ta.selectionEnd || !acaba(e)) return false;
  if (L.test(v[s] || '')) return false;   // in the middle of a word
  const m = v.slice(Math.max(0, s - 80), s).match(/([\p{L}\p{M}]+)([*=~»”"}]*)$/u);   // also «**cancion**»
  if (!m) return false;
  const w = m[1], cola = m[2], a = s - m[0].length;
  if (w.length < 2 || noCorregir.has(w) || (w === w.toUpperCase() && w.length > 1)) return false;     // ACRONYMS or shouting
  if (protegido(v, a, tex) || fuera?.(v, a)) return false;
  const nueva = arreglo(w, (v.slice(Math.max(0, a - 40), a).match(/([\p{L}]+)[ *=_]+$/u) || [])[1]);
  if (!nueva) return false;
  escribe(ta, a, a + w.length, nueva);
  const fin = a + nueva.length + cola.length;
  ta.setSelectionRange(fin, fin);
  ultima = { ta, a, orig: w, nueva, cola, pos: fin + 1 };
  return true;
}
function deshacer(e, ta) {
  const u = ultima, v = ta.value, s = ta.selectionStart;
  if (!u) return false;
  if (/^(Shift|Control|Alt|Meta|CapsLock|Dead)$/.test(e.key)) return false;
  if (e.ctrlKey && e.key.toLowerCase() === 'z') { noCorregir.add(u.orig); ultima = null; return false; }   // the text box undoes it
  if (e.key !== 'Backspace' || e.ctrlKey || e.altKey) { if (!acaba(e) || s !== u.pos - 1) ultima = null; return false; }
  ultima = null;
  if (u.ta !== ta || s !== ta.selectionEnd || s !== u.pos || v.slice(u.a, u.a + u.nueva.length) !== u.nueva) return false;
  e.preventDefault();
  noCorregir.add(u.orig);
  escribe(ta, u.a, u.a + u.nueva.length, u.orig);
  const p = u.pos - u.nueva.length + u.orig.length;
  ta.setSelectionRange(p, p);
  return true;
}
// For text boxes without key handling of their own
const vigila = (sel) => document.addEventListener('keydown', (e) => { if (!e.defaultPrevented && e.target.matches?.(sel) && !deshacer(e, e.target)) corregir(e, e.target); });
window.Corrector = { activa, poner, corregir, deshacer, vigila, noCorregir, sinTildes, protegido, anota: (u) => { ultima = u; } };
})();
