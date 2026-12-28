// Reportario — editor: text box with colours, line numbers, pairs, formulas and snippets.
// It behaves like Libretario (and like VS Code): Ctrl+B/I/M, a/ → \frac, sin → \sin, x3 → x_{3}, Tab between gaps…
(() => {
const esc = window.Motor.esc;
const ENV_MATE = 'equation|align|gather|multline|eqnarray|displaymath|math|flalign|alignat';

// Tab leaves the block the cursor is in: ( ) [ ] { } « » “ ” " ", **bold**, *italics*, ==highlighter==, ~~struck out~~, `code`, $formula$, H~2~O, x^2^.
// Returns the position right after the closing mark of the innermost one (in the same line), or -1 if there is none.
// solo: only brackets and quotes (LaTeX, code, the inside of a formula). The same function is in the five apps with an editor (tests/tab.mjs)
function finBloque(v, s, solo = false) {
  const ls = v.lastIndexOf('\n', s - 1) + 1, le = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s);
  let codigo = solo;
  if (!solo) for (const l of v.slice(0, ls).split('\n')) if (/^\s*(```|~~~)/.test(l)) codigo = !codigo;
  const CIERRE = { '(': ')', '[': ']', '{': '}', '«': '»', '“': '”' };
  const pila = [];   // open marks: { c: what closes it, antes: opened before the cursor }
  const abre = (c, k) => pila.push({ c, antes: k <= s });
  const cierra = (c) => {   // null: it was not open; true: it closes one that surrounds the cursor
    const i = pila.findLastIndex((x) => x.c === c);
    if (i < 0) return null;
    const x = pila[i]; pila.length = i;
    return x.antes;
  };
  for (let k = ls; k < le;) {
    const c = v[k], dentro = k >= s;
    if (c === '\\') { k += 2; continue; }
    if ((c === '`' && !solo) || (c === '$' && !codigo)) {   // inside, only brackets and quotes count
      const m = c === '$' && v[k + 1] === '$' && k + 1 !== s ? '$$' : c;
      const f = v.indexOf(m, k + m.length);
      if (f < 0 || f >= le || (m === '$' && /\s/.test(v[k + 1]))) { k += m.length; continue; }
      if (k + m.length <= s && s <= f) {
        const a = k + m.length, r = finBloque(v.slice(a, f), s - a, true);
        if (r < 0) return f + m.length;
        return a + r + (c === '$' && v[a + r] === '{' ? 1 : 0);   // \frac{a|}{} → \frac{a}{|}
      }
      k = f + m.length; continue;
    }
    if (CIERRE[c]) { abre(CIERRE[c], k + 1); k++; continue; }
    if (/[)\]}»”]/.test(c)) { if (cierra(c) && dentro) return k + 1; k++; continue; }
    if (c === '"') {
      const r = cierra(c);
      if (r && dentro) return k + 1;
      if (r === null && !/[\p{L}\p{N}]/u.test(v[k - 1] || '')) abre(c, k + 1);
      k++; continue;
    }
    if (!codigo && (c === '~' || c === '^') && (v[k + 1] !== c || k + 1 === s)) {   // ~subscript~ and ^superscript^, without spaces
      const f = v.indexOf(c, k + 1);
      if (f < 0 || f >= le || /\s/.test(v.slice(k + 1, f))) { k++; continue; }
      if (k < s && s <= f) { const r = finBloque(v.slice(k + 1, f), s - k - 1, true); return r < 0 ? f + 1 : k + 1 + r; }
      k = f + 1; continue;
    }
    if (codigo || !/[*_=~]/.test(c)) { k++; continue; }
    // run of equal marks (cut at the cursor: «**|**» is an empty bold, not four asterisks)
    let q = k; while (q < le && v[q] === c && (q === k || q !== s)) q++;
    const sigue = /\S/.test(v[q] || ' '), palabra = /[\p{L}\p{N}_]/u;
    if (c === '=' || c === '~') {
      if (q - k === 2) {
        const r = cierra(c + c);
        if (r && dentro) return q;
        if (r === null && sigue) abre(c + c, q);
      }
      k = q; continue;
    }
    if (c === '_') {
      if (q - k === 1) {
        const r = palabra.test(v[q] || '') ? null : cierra(c);
        if (r && dentro) return q;
        if (r === null && sigue && !palabra.test(v[k - 1] || '')) abre(c, q);
      }
      k = q; continue;
    }
    while (k < q) {   // asterisks: first those that close, from the inside out
      const n = q - k, ult = pila.findLast((x) => x.c[0] === '*')?.c;
      const m = ult === '*' && n === 2 && !pila.some((x) => x.c === '**') ? '**' : ult && ult.length <= n ? ult : n >= 2 ? '**' : '*';
      const r = cierra(m);
      k += m.length;
      if (r && dentro) return k;
      if (r === null && sigue) abre(m, k);
    }
  }
  return -1;
}

/* ---------- Where are there formulas? ---------- */
// Stretch of formula that contains the position s: { ini, fin, disp } (content) or null
function mateEn(v, s, modo) {
  const re = modo === 'tex'
    ? new RegExp(`\\\\\\\\|\\\\[$%]|%[^\\n]*|\\\\begin\\{(verbatim|lstlisting|minted)\\}|\\\\begin\\{(${ENV_MATE})\\*?\\}|\\$\\$|\\$|\\\\\\[|\\\\\\(`, 'g')
    : new RegExp(`\\\\\\\\(?=[^(\\[])|\\\\[$%]|^[ \\t]*\`\`\`|\`[^\`\\n]*\`|\\\\begin\\{(verbatim|lstlisting|minted)\\}|\\\\begin\\{(${ENV_MATE})\\*?\\}|\\$\\$|\\$|\\\\\\[|\\\\\\(`, 'gm');
  let m;
  while ((m = re.exec(v))) {
    if (m.index >= s) return null;
    const t = m[0], a = m.index + t.length; let f, largo = 0, disp = true;
    if (/^\s*```$/.test(t)) { const x = v.indexOf('\n```', a); if (x < 0 || x >= s) return null; re.lastIndex = x + 4; continue; }
    if (m[1]) { const x = v.indexOf(`\\end{${m[1]}}`, a); if (x < 0 || x >= s) return null; re.lastIndex = x; continue; }
    if (m[2]) { f = v.indexOf(`\\end{${t.slice(7, -1)}}`, a); largo = 6; }
    else if (t === '$$') { f = v.indexOf('$$', a); largo = 2; }
    else if (t === '\\[') { f = v.indexOf('\\]', a); largo = 2; }
    else if (t === '\\(') { f = v.indexOf('\\)', a); largo = 2; disp = false; }
    else if (t === '$') {
      disp = false; largo = 1; f = -1;
      for (let k = a; k < v.length; k++) { if (v[k] === '\\') { k++; continue; } if (v[k] === '$') { f = k; break; } if (v[k] === '\n' && /^\s*(\n|$)/.test(v.slice(k + 1, k + 40))) break; }
      if (f < 0) { const p = v.slice(a).search(/\n\s*\n/); const tope = p < 0 ? v.length : a + p; if (s <= tope && modo === 'tex') return { ini: a, fin: tope, disp }; if (s <= tope && !/\n/.test(v.slice(a, s)) && !/\s/.test(v[a] || ' ')) return { ini: a, fin: s, disp }; continue; }
    } else continue;
    if (f < 0) return { ini: a, fin: v.length, disp };
    if (s >= a && s <= f) return { ini: a, fin: f, disp };
    re.lastIndex = f + largo;
  }
  return null;
}
function enTexto(v, s, desde) {   // inside \text{…}, \mathrm{…}…: words are not touched there
  let d = 0;
  for (let k = s - 1; k >= desde; k--) { if (v[k] === '}') d++; else if (v[k] === '{') { if (d) d--; else if (/\\(text|textbf|textit|mathrm|operatorname|mbox|label|ref|begin|end|color|textcolor)$/.test(v.slice(desde, k))) return true; } }
  return false;
}

/* ---------- HyperSnips snippets (yours) ---------- */
let SNIPS = [];
function cargarSnips(txt) {
  const out = [], ls = txt.replace(/\r/g, '').split('\n'); let prio = 0, ctx = '', global = false;
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i];
    if (global) { if (/^endglobal/.test(l)) global = false; continue; }
    if (/^global/.test(l)) { global = true; continue; }
    if (/^priority /.test(l)) { prio = +l.slice(9) || 0; continue; }
    if (/^context /.test(l)) { ctx = l.slice(8).trim(); continue; }
    const m = l.match(/^snippet (?:\/(.+)\/|`([^`]+)`|(\S+))(?: "([^"]*)")?(?: ([AMiwbe]*))?\s*$/); if (!m) continue;
    const cuerpo = []; for (i++; i < ls.length && !/^endsnippet/.test(ls[i]); i++) cuerpo.push(ls[i]);
    try { out.push({ re: new RegExp('(?:' + (m[1] || m[2] || m[3].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) + ')$'), src: m[1] || m[2] || m[3], fl: m[5] || '', mate: /^math/.test(ctx) ? 1 : /notmath/.test(ctx) ? -1 : 0, prio, cuerpo: cuerpo.join('\n'), n: out.length }); } catch { /* odd expression */ }
    prio = 0; ctx = '';
  }
  SNIPS = out.sort((a, b) => b.prio - a.prio || a.n - b.n); return SNIPS.length;
}
// body → { txt, paradas: [[start, end]…] }
function expandir(sn, m) {
  const t = sn.cuerpo.replace(/``([\s\S]*?)``|`([\s\S]*?)`/g, (_, a, b) => window.api.evalSnip(a ?? b, m).replace(/[\\$]/g, '\\$&'));
  let txt = ''; const ps = [];
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '\\' && i + 1 < t.length) { txt += t[++i]; continue; }
    const x = t.slice(i).match(/^\$(?:(\d)|\{(\d)(?::((?:\\.|[^}\\])*))?\})/);
    if (x) { const d = (x[3] || '').replace(/\\(.)/g, '$1'); ps.push([+(x[1] ?? x[2]), txt.length, txt.length + d.length]); txt += d; i += x[0].length - 1; continue; }
    txt += t[i];
  }
  const ord = ps.filter((p) => p[0] > 0).sort((a, b) => a[0] - b[0] || a[1] - b[1]).concat(ps.filter((p) => p[0] === 0));
  // two consecutive stops in the same place are one
  return { txt, paradas: ord.filter((p, i) => !i || p[1] !== ord[i - 1][1] || p[2] !== p[1]).map((p) => [p[1], p[2]]) };
}

/* ---------- Formula words that take a backslash (as in Libretario) ---------- */
const PARES = { '(': ')', '[': ']', '{': '}' }, CIERRES = new Set([')', ']', '}']);
const COMANDOS = { frac: '{}{}', dfrac: '{}{}', tfrac: '{}{}', binom: '{}{}', sqrt: '{}', vec: '{}', hat: '{}', bar: '{}', tilde: '{}', dot: '{}', ddot: '{}', overline: '{}', underline: '{}', overbrace: '{}', underbrace: '{}', mathbf: '{}', mathrm: '{}', mathcal: '{}', mathbb: '{}', boldsymbol: '{}', text: '{}', textbf: '{}', textit: '{}', operatorname: '{}', underset: '{}{}', overset: '{}{}', cancel: '{}', boxed: '{}' };
const SOLO_TAB = new Set(['text', 'bar', 'dot']);
const PAL = new Set(('alpha beta gamma Gamma delta Delta epsilon varepsilon zeta eta theta Theta vartheta iota kappa lambda Lambda mu nu xi Xi pi Pi rho varrho sigma Sigma tau upsilon phi Phi varphi chi psi Psi omega Omega ' +
  'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth ln log exp lim max min argmin argmax det sup inf infty partial nabla cdot cdots ldots times div sum prod int iint oint approx neq leq geq equiv sim propto forall exists emptyset ' +
  'rightarrow leftarrow Rightarrow Leftarrow iff implies mapsto quad qquad frac dfrac sqrt vec hat tilde text textbf textit mathbf mathrm mathbb mathcal overline underline binom boxed cancel operatorname').split(' '));
const PAL_YA = new Set([...PAL].filter((w) => w.length >= 3 && ![...PAL].some((o) => o !== w && o.startsWith(w))));
function numeradorDesde(v, s, tope) {
  const pareja = (i, abre, cierra) => { let d = 0; for (let k = i; k >= tope; k--) { if (v[k] === cierra) d++; else if (v[k] === abre && --d === 0) return k; } return -1; };
  let i = s;
  if (v[i - 1] === ')') { const k = pareja(i - 1, '(', ')'); return k >= 0 ? k : s; }
  while (i > tope) {
    const ch = v[i - 1];
    if (ch === '}') { const k = pareja(i - 1, '{', '}'); if (k < 0) break; i = k; continue; }
    if (ch === ']') { const k = pareja(i - 1, '[', ']'); if (k < 0) break; i = k; continue; }
    if (/[A-Za-z0-9.'^_]/.test(ch)) { i--; continue; }
    if (ch === '\\' && /[A-Za-z]/.test(v[i] || '')) { i--; continue; }
    break;
  }
  return i;
}
/* ---------- Automatic capital ---------- */
const ABREV = new Set(['etc', 'ej', 'p', 'pág', 'págs', 'pag', 'fig', 'figs', 'núm', 'num', 'nº', 'aprox', 'vs', 'sr', 'sra', 'dr', 'dra', 'prof', 'cap', 'vol', 'art', 'ed', 'cf', 'ss', 'pp', 'min', 'máx', 'max', 'mín', 'apdo', 'eq', 'ec', 'tab', 'sec', 'obs', 'ud', 'uds', 'izq', 'dcha', 'resp', 'sig', 'tb', 'op', 'cit', 'id', 'ibid', 'al']);
function debeMayus(v, s, modo) {
  if (modo === 'bib' || mateEn(v, s, modo)) return false;
  const ls = v.lastIndexOf('\n', s - 1) + 1, lin = v.slice(ls, s);
  if (modo === 'tex') {
    const d = v.indexOf('\\begin{document}'); if (d < 0 || s < d) return false;
    if (/^\s*[%\\]/.test(lin) && !/^\s*\\(item|section|subsection|subsubsection|paragraph)\b/.test(lin)) { if (!/[.!?…]\s+$/.test(lin)) return false; }
    const a = lin.lastIndexOf('{'); if (a > lin.lastIndexOf('}') && !/\\(section|subsection|subsubsection|paragraph|caption|footnote|textbf|textit|emph|chapter)\*?$/.test(lin.slice(0, a))) return false;
    if (/^\s*\\item\s+$|\\(section|subsection|subsubsection|paragraph|caption|footnote|chapter)\*?\{$/.test(lin)) return true;
    if (/^\s*$/.test(lin)) return /(^|\n)\s*$/.test(v.slice(0, Math.max(0, ls - 1)));   // only after a blank line
  } else {
    let cod = false; for (const l of v.slice(0, ls).split('\n')) if (/^\s*(```|~~~)/.test(l)) cod = !cod; if (cod) return false;
    if (/^\s*(%|\{|\||```|~~~|!\[|<|\\)/.test(lin) || /^\s*Tabla\s*:.*\{/.test(lin)) return false;
    if (/^\s*$/.test(lin) && ls > 0 && !/(^|\n)\s*(\n|$)/.test(v.slice(0, ls).slice(-3)) && !/[.!?…:]\s*$/.test(v.slice(0, ls - 1))) return false;   // line that continues the paragraph
  }
  if ((lin.match(/`/g) || []).length % 2 || /(https?:\/\/|www\.)\S*$/.test(lin) || /[@#{(][\w:-]*$/.test(lin) && !/^\s*#{1,5}\*?\s/.test(lin)) return false;
  const antes = lin.replace(/[¿¡"'«“‘(\[*_=]+$/, '');
  if (modo !== 'tex' && /^\s*(>\s*)*(#{1,6}\*?\s+|[-*+•]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|:::[\p{L}]+\+?\s+|Tabla\s*:\s*)?$/u.test(antes)) return true;
  const m = antes.match(/(\S*?)([.!?…]+)["'»”’)\]*_=]*\s+$/); if (!m) return modo === 'tex' && /^\s*$/.test(lin);
  if (m[2] === '.') { const p = m[1].replace(/^[¿¡"'«“(\[*_]+/, '').toLowerCase(); if (ABREV.has(p) || ABREV.has(p.replace(/\./g, '')) || /^\p{L}$/u.test(p) || /^(\p{L}\.)+\p{L}?$/u.test(p) || /^\d+$/.test(p) && antes.trim() === p + '.') return false; }
  return true;
}

/* ---------- Colours of the code ---------- */
const T = (c, s) => `<span class="c-${c}">${esc(s)}</span>`;
function pintaMate(s) { return s.replace(/(\\[a-zA-Z]+|\\.)|([{}^_&])|(\d+(?:\.\d+)?)|([^\\{}^_&\d]+)/g, (_, a, b, n, o) => (a ? T('fo', a) : b ? T('fs', b) : n ? T('fn', n) : T('f', o))); }
function pintaIn(s, md) {
  const re = md
    ? /(\\[$%#&_{}\\])|(\$\$[^$]*\$\$|\$(?:\\.|[^$\\\n])+\$|\\\(.*?\\\))|(`[^`]*`)|(\*\*(?:[^*]|\*(?!\*))+\*\*)|(\*[^*\s](?:[^*]*[^*\s])?\*)|(==[^=]+==)|(!\[[^\]]*\]\([^)]*\))|(\[@[^\]]*\]|@[A-Za-z][\w:-]*)|(\\[a-zA-Z]+\*?)|(\{#[^}]*\})|(\^\[|https?:\/\/\S+)/g
    : /(\\[$%#&_{}\\])|(\$\$[^$]*\$\$|\$(?:\\.|[^$\\\n])+\$|\\\(.*?\\\))|(%.*$)|(\\(?:begin|end)\{[^}]*\})|(\\(?:part|chapter|section|subsection|subsubsection|paragraph)\*?)|(\\\w*(?:ref|cite|label)\w*\*?(?:\[[^\]]*\])*\{[^}]*\})|(\\includegraphics)|(\\(?:textbf|textit|emph)\b)|(\\[a-zA-Z@]+\*?)|([{}\[\]&])/g;
  const cl = md ? ['e', 'M', 'k', 'n', 'i', 'h', 'im', 'ci', 'o', 'id', 'u'] : ['e', 'M', 'co', 'en', 't', 'ci', 'im', 'n', 'o', 'p'];
  let o = '', u = 0, m;
  while ((m = re.exec(s))) { o += esc(s.slice(u, m.index)); const k = m.slice(1).findIndex((x) => x !== undefined); o += cl[k] === 'M' ? pintaMate(m[0]) : T(cl[k], m[0]); u = m.index + m[0].length; if (!m[0]) re.lastIndex++; }
  return o + esc(s.slice(u));
}
function pintar(v, modo) {   // → one HTML string per line
  const md = modo === 'md'; let est = '';
  return v.split('\n').map((l) => {
    if (modo === 'bib') return /^\s*%/.test(l) ? T('co', l) : l.replace(/^(\s*@\w+)(\{)([^,]*)|^(\s*[\w-]+)(\s*=)|[^@]+|./g, (x, a, b, c, d, e) => (a ? T('en', a) + esc(b) + T('ci', c) : d ? T('o', d) + esc(e) : esc(x)));
    if (est === 'cod') { if (/^\s*(```|~~~)\s*$/.test(l) || /\\end\{(verbatim|lstlisting|minted)\}/.test(l)) { est = ''; return T('b', l); } return T('k', l); }
    if (est === 'mate') { const f = l.search(md ? /\$\$|\\\]|\\end\{(?:equation|align|gather|multline)/ : new RegExp(`\\$\\$|\\\\\\]|\\\\end\\{(?:${ENV_MATE})`)); if (f < 0) return pintaMate(l); est = ''; const n = (l.slice(f).match(/^(\$\$|\\\]|\\end\{[^}]*\})/) || [''])[0].length; return pintaMate(l.slice(0, f)) + T('b', l.slice(f, f + n)) + pintaIn(l.slice(f + n), md); }
    if ((md && /^\s*(```|~~~)/.test(l)) || (/\\begin\{(verbatim|lstlisting|minted)\}/.test(l) && !/\\end\{/.test(l))) { est = 'cod'; return T('b', l); }
    const ab = l.match(new RegExp(`^(\\s*)(\\$\\$|\\\\\\[|\\\\begin\\{(?:${ENV_MATE})\\*?\\})(.*)$`));
    if (ab && !/\$\$|\\\]|\\end\{/.test(ab[3])) { est = 'mate'; return esc(ab[1]) + T('b', ab[2]) + pintaMate(ab[3]); }
    if (md) {
      let m;
      if ((m = l.match(/^(\s*#{1,5}\*?\s)(.*)$/))) return `<span class="c-t">${T('b', m[1])}${pintaIn(m[2], true)}</span>`;
      if (/^\s*:::/.test(l)) return T('en', l);
      if (/^\s*%/.test(l)) return T('co', l);
      if (/^\s*\|/.test(l)) return l.split(/(\|)/).map((x) => (x === '|' ? T('b', x) : /^[\s:-]+$/.test(x) ? T('b', x) : pintaIn(x, true))).join('');
      if ((m = l.match(/^(\s*(?:[-*+•]|\d+[.)])\s+(?:\[[ xX]\]\s+)?|\s*>\s?|\s*!!\s|\s*Tabla\s*:)(.*)$/))) return T('b', m[1]) + pintaIn(m[2], true);
    }
    return pintaIn(l, md);
  });
}

/* ---------- Where a new block fits ---------- */
// if the cursor is inside a table, figure, formula or code, the place is right after it
function fueraDe(v, s, modo) {
  if (modo === 'bib') return s;
  const M = mateEn(v, s, modo); if (M?.disp) { const n = v.indexOf('\n', M.fin); s = n < 0 ? v.length : n; }
  const pila = [], re = /\\(begin|end)\{((?:table|figure|wrapfigure|wraptable|tabular|tabularx|longtable|lstlisting|verbatim|minted|tikzpicture|algorithm|algorithmic|equation|align|gather|multline)\*?)\}/g; let m;
  while ((m = re.exec(v))) { if (m[1] === 'begin') { if (m.index > s) break; pila.push(m); } else { const i = pila.map((x) => x[2]).lastIndexOf(m[2]); if (i < 0) continue; const f = m.index + m[0].length; pila.length = i; if (!i && f > s) { const n = v.indexOf('\n', f); return n < 0 ? v.length : n; } } }
  if (modo !== 'md') return s;
  const L = v.split('\n'); let n = v.slice(0, s).split('\n').length - 1, cod = -1; for (let i = 0; i <= n; i++) if (/^\s*(```|~~~)/.test(L[i])) cod = cod < 0 ? i : i === n ? cod : -1;
  if (cod >= 0) { let f = Math.max(n, cod + 1); while (f < L.length && !/^\s*(```|~~~)\s*$/.test(L[f])) f++; if (f < L.length) n = f; }
  const tab = (l) => /^\s*(\||Tabla\s*:)/.test(l || ''); if (tab(L[n])) while (tab(L[n + 1])) n++;
  return L.slice(0, n + 1).join('\n').length;
}

/* ---------- The editor ---------- */
let ultimaMayus = null, ultimaExp = null, mayIni = null;   // mayIni: the automatic capital of the word being written
function crear(cont, { modo = 'md', texto = '', lectura = false, alCambiar = () => {}, alMover = () => {}, teclas = () => false, opciones = () => ({}) } = {}) {
  const el = document.createElement('div'); el.className = 'ed' + (lectura ? ' lectura' : '');
  el.innerHTML = '<div class="ed-in"><pre class="ed-pre" aria-hidden="true"></pre><textarea class="ed-ta" autocapitalize="off" autocomplete="off"></textarea></div>';
  cont.append(el);
  const pre = el.querySelector('pre'), ta = el.querySelector('textarea'); ta.readOnly = lectura; ta.spellcheck = modo !== 'bib' && !lectura;
  let htmls = [], largo = texto.length, paradas = [], antesSel = 0;
  function repintar() {
    const n = pintar(ta.value, modo); let a = 0; while (a < n.length && a < htmls.length && n[a] === htmls[a]) a++;
    let b = 0; while (b < n.length - a && b < htmls.length - a && n[n.length - 1 - b] === htmls[htmls.length - 1 - b]) b++;
    const quita = htmls.length - a - b, tpl = document.createElement('template'); tpl.innerHTML = n.slice(a, n.length - b).map((h) => `<div class="l">${h || '<br>'}</div>`).join('');
    for (let i = 0; i < quita; i++) pre.children[a].remove(); pre.insertBefore(tpl.content, pre.children[a] || null); htmls = n;
    el.style.setProperty('--num', Math.max(2, String(n.length).length));
  }
  const E = {
    el, ta, modo, get valor() { return ta.value; },
    poner(t) { ta.value = t; largo = t.length; paradas = []; repintar(); },   // without history (open, reload)
    // changes a piece as if it were typed: Ctrl+Z undoes it
    reemplazar(a, b, txt, x = a + txt.length, y = x) {
      if (lectura) return; const v = ta.value; if (v.slice(a, b) !== txt) {
        while (a < b && txt.length && v[a] === txt[0] && !(txt.length > 1 && /[\ud800-\udfff]/.test(txt[0]))) { a++; txt = txt.slice(1); }
        while (b > a && txt.length && v[b - 1] === txt[txt.length - 1]) { b--; txt = txt.slice(0, -1); }
        ta.focus({ preventScroll: true }); antesSel = a; ta.setSelectionRange(a, b);
        if (!(txt ? document.execCommand('insertText', false, txt) : document.execCommand('delete'))) { ta.setRangeText(txt, a, b, 'end'); ta.dispatchEvent(new Event('input')); }
      }
      ta.setSelectionRange(x, y); movido();
    },
    todo(t) { E.reemplazar(0, ta.value.length, t, Math.min(ta.selectionStart, t.length)); },   // minimal differences, with history
    insertar(txt, { bloque = false, sel = null } = {}) {   // sel: [from, to] inside txt
      let a = ta.selectionStart, b = ta.selectionEnd; const v = ta.value;
      if (bloque) {
        if (a === b) a = b = fueraDe(v, a, modo);
        const le = v.indexOf('\n', b) < 0 ? v.length : v.indexOf('\n', b), ls = v.lastIndexOf('\n', a - 1) + 1; if (v.slice(ls, le).trim()) a = b = le; else { a = ls; b = le; }
        const pr = v.slice(0, a).match(/\n*$/)[0].length, po = v.slice(b).match(/^\n*/)[0].length, ant = a === 0 ? '' : '\n'.repeat(Math.max(0, 2 - pr)), des = b >= v.length ? '\n' : '\n'.repeat(Math.max(0, 2 - po));
        txt = ant + txt + des; if (sel) sel = [sel[0] + ant.length, sel[1] + ant.length]; else sel = [txt.length - des.length, txt.length - des.length];
      }
      E.reemplazar(a, b, txt, ...(sel ? [a + sel[0], a + sel[1]] : [])); ta.focus({ preventScroll: true }); E.verCursor();
    },
    get linea() { return ta.value.slice(0, ta.selectionStart).split('\n').length - 1; },
    get col() { return ta.selectionStart - (ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1); },
    inicioDe(n) { let p = 0; for (let i = 0; i < n; i++) { const x = ta.value.indexOf('\n', p); if (x < 0) break; p = x + 1; } return p; },
    ir(n, enfocar = true, aviso = true) { const p = E.inicioDe(n); if (enfocar) ta.focus({ preventScroll: true }); ta.setSelectionRange(p, p); E.verLinea(n); if (aviso) { const d = pre.children[n]; if (d) { d.classList.remove('destello'); void d.offsetWidth; d.classList.add('destello'); } } movido(); },
    verLinea(n) { const d = pre.children[Math.min(n, pre.children.length - 1)]; if (!d) return; const r = d.getBoundingClientRect(), c = el.getBoundingClientRect(); if (r.top < c.top + 20 || r.bottom > c.bottom - 40) el.scrollTop += r.top - c.top - c.height * 0.35; },
    verCursor() { E.verLinea(E.linea); },
    rect(p = ta.selectionStart) {   // position on screen of a point of the text (measured on the coloured copy)
      const n = ta.value.slice(0, p).split('\n').length - 1, d = pre.children[n]; if (!d) return el.getBoundingClientRect(); let c = p - E.inicioDe(n); const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let t;
      while ((t = w.nextNode())) { if (c <= t.length) { const r = document.createRange(); r.setStart(t, c); r.setEnd(t, c); const q = r.getClientRects(); return q[q.length - 1] || d.getBoundingClientRect(); } c -= t.length; } return d.getBoundingClientRect();
    },
    mate(p = ta.selectionStart) { return modo === 'bib' ? null : mateEn(ta.value, p, modo); },
    envolver(a, b = a) { const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd, sel = v.slice(s, e); if (!sel && v.startsWith(b, s) && v.slice(0, s).endsWith(a) === false && a === b) { ta.setSelectionRange(s + b.length, s + b.length); return; } if (sel.startsWith(a) && sel.endsWith(b) && sel.length >= a.length + b.length) E.reemplazar(s, e, sel.slice(a.length, -b.length), s, e - a.length - b.length); else if (sel && v.slice(0, s).endsWith(a) && v.startsWith(b, e)) E.reemplazar(s - a.length, e + b.length, sel, s - a.length, e - a.length); else E.reemplazar(s, e, a + sel + b, s + a.length, e + a.length); },
    paradas(ps) { paradas = ps; }, foco() { ta.focus({ preventScroll: true }); }, repintar,
  };
  const movido = () => { const n = E.linea; if (E._l !== n) { pre.querySelector('.act')?.classList.remove('act'); pre.children[n]?.classList.add('act'); E._l = n; } alMover(E); };
  ta.addEventListener('beforeinput', () => { antesSel = Math.min(ta.selectionStart, ta.selectionEnd); });
  ta.addEventListener('input', () => {
    const d = ta.value.length - largo; largo = ta.value.length; paradas = paradas.map(([a, b]) => [a >= antesSel ? a + d : a, b >= antesSel ? b + d : b]).filter(([a, b]) => a >= 0 && b >= a);
    repintar(); E._l = -1; movido(); alCambiar(E);
  });
  ta.addEventListener('mouseup', () => { paradas = []; ultimaExp = null; movido(); });
  ta.addEventListener('keyup', (e) => { if (/Arrow|Home|End|Page/.test(e.key)) { ultimaExp = null; movido(); } });
  ta.addEventListener('focus', () => movido());
  ta.addEventListener('keydown', (e) => { if (lectura || e.isComposing) return; if (teclas(e, E)) return; tecla(e); });

  function tecla(e) {
    if (modo !== 'bib' && Corrector.deshacer(e, ta)) return;
    if (modo !== 'bib') Corrector.corregir(e, ta, { tex: modo === 'tex', fuera: (x, a) => !!mateEn(x, a, modo) });   // before reading the text: it may change a word
    const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd, sel = v.slice(s, en), k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, op = opciones();
    const hecho = (a, b, txt, x, y = x) => { e.preventDefault(); E.reemplazar(a, b, txt, x, y); return true; };
    if (ctrl && !e.altKey) {
      if (k === 'b' && !e.shiftKey) { e.preventDefault(); modo === 'md' ? E.envolver('**') : E.envolver('\\textbf{', '}'); return; }
      if (k === 'i' && !e.shiftKey) { e.preventDefault(); modo === 'md' ? E.envolver('*') : E.envolver('\\textit{', '}'); return; }
      if (k === 'h' && !e.shiftKey && modo === 'md') { e.preventDefault(); E.envolver('=='); return; }
      if (k === 'm') {   // $…$ ; with Shift, or again on $|$, a separate formula
        e.preventDefault();
        if (e.shiftKey) { if (modo === 'md' && !sel && !v.slice(v.lastIndexOf('\n', s - 1) + 1, s).trim()) E.insertar('$$\n\n$$', { sel: [3, 3] }); else E.reemplazar(s, en, `$$ ${sel} $$`, s + 3, s + 3 + sel.length); return; }
        if (!sel && v[s - 1] === '$' && v[s] === '$' && v[s - 2] !== '$' && v[s + 1] !== '$') { E.reemplazar(s, s, '$$', s + 1); return; }
        E.envolver('$'); return;
      }
      if (e.key === '/' || k === '7' && e.shiftKey) {   // comment
        e.preventDefault(); const a = v.lastIndexOf('\n', s - 1) + 1, b = v.indexOf('\n', en) < 0 ? v.length : v.indexOf('\n', en), ls = v.slice(a, b).split('\n'), ya = ls.every((l) => !l.trim() || /^\s*%/.test(l)); const n = ls.map((l) => (ya ? l.replace(/^(\s*)% ?/, '$1') : l.trim() ? '% ' + l : l)).join('\n'); E.reemplazar(a, b, n, a, a + n.length); return;
      }
      if (k === 'z' && !e.shiftKey && ultimaMayus && ultimaMayus.E === E && s === ultimaMayus.p + 1 && v[s - 1] === ultimaMayus.c.toUpperCase()) { hecho(s - 1, s, ultimaMayus.c, s); ultimaMayus = null; return; }
      return;
    }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {   // move line(s)
      e.preventDefault(); const a = v.lastIndexOf('\n', s - 1) + 1, b = v.indexOf('\n', en) < 0 ? v.length : v.indexOf('\n', en), bl = v.slice(a, b);
      if (e.key === 'ArrowUp' && a > 0) { const p = v.lastIndexOf('\n', a - 2) + 1; E.reemplazar(p, b, bl + '\n' + v.slice(p, a - 1), p + s - a, p + en - a); } else if (e.key === 'ArrowDown' && b < v.length) { const q = v.indexOf('\n', b + 1) < 0 ? v.length : v.indexOf('\n', b + 1), sg = v.slice(b + 1, q); E.reemplazar(a, q, sg + '\n' + bl, s + sg.length + 1, en + sg.length + 1); } return;
    }
    if (e.altKey) return;
    if (e.key.length === 1 || e.key === 'Backspace') ultimaMayus = null;
    if (modo !== 'bib' && formulas(e, v, s, en, sel, hecho, op)) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      if (!e.shiftKey && !sel.includes('\n')) { while (paradas.length) { const [a, b] = paradas.shift(); if (a >= en && b <= v.length) { ta.setSelectionRange(a, b); movido(); return; } } }
      if (modo === 'md' && tabTabla(e, v, s, en)) return;
      if (!e.shiftKey && !sel.includes('\n')) { const f = finBloque(v, en, modo !== 'md'); if (f >= 0) { ta.setSelectionRange(f, f); movido(); return; } }   // inside (…), **…**, \textbf{…}…: leave it
      const a = v.lastIndexOf('\n', s - 1) + 1, b = v.indexOf('\n', en) < 0 ? v.length : v.indexOf('\n', en);
      if (!sel && !e.shiftKey && !/^\s*([-*+•]|\d+[.)])\s/.test(v.slice(a, b))) { E.reemplazar(s, s, '  '); return; }
      const ls = v.slice(a, b).split('\n'), n = ls.map((l) => (e.shiftKey ? l.replace(/^ {1,2}/, '') : '  ' + l)), t = n.join('\n'); E.reemplazar(a, b, t, Math.max(a, s + n[0].length - ls[0].length), Math.max(a, en + t.length - (b - a))); return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !sel) {
      const a = v.lastIndexOf('\n', s - 1) + 1, l = v.slice(a, s);
      if (modo === 'tex') {
        const b = l.match(/^(\s*)\\begin\{([^}]+)\}.*$/);
        if (b && !v.slice(s).split('\n')[0].trim()) { const c = `\\end{${b[2]}}`, ab = v.split(`\\begin{${b[2]}}`).length, ce = v.split(c).length; const it = /^(itemize|enumerate|description)$/.test(b[2]) ? '\\item ' : ''; if (ab > ce) { hecho(s, s, `\n${b[1]}  ${it}\n${b[1]}${c}`, s + 3 + b[1].length + it.length); return; } hecho(s, s, `\n${b[1]}  ${it}`, s + 3 + b[1].length + it.length); return; }
        const it = l.match(/^(\s*)\\item\b\s*(.*)$/); if (it) { if (!it[2].trim()) hecho(a, s, '', a); else hecho(s, s, `\n${it[1]}\\item `, s + 7 + it[1].length); return; }
        const sg = l.match(/^\s+/); if (sg && !mateEn(v, s, modo)?.nada) { hecho(s, s, '\n' + sg[0], s + 1 + sg[0].length); return; } return;
      }
      if (modo !== 'md') return;
      const c = l.match(/^\s*:::\s*[\p{L}]+.*$/u); if (c && v.slice(s).split('\n')[0] === '') { const res = v.slice(s).match(/^\n[\s\S]*?(?=^\s*:::)/m), ab = v.slice(s).match(/^\s*:::(\s*[\p{L}])?/mu); if (!res || !ab || ab[1]) { hecho(s, s, '\n\n:::', s + 1); return; } }
      if (/^\s*```[\w+#-]*.*$/.test(l) && (v.match(/^\s*```/gm) || []).length % 2) { hecho(s, s, '\n\n```', s + 1); return; }
      const m = l.match(/^(\s*)([-*+•]\s+(?:\[[ xX]\]\s+)?|(\d+)([.)])\s+|>\s?)(.*)$/); if (!m || mateEn(v, s, modo)?.disp) return;
      if (!m[5].trim()) { hecho(a, s, '', a); return; } const mk = m[3] ? `${+m[3] + 1}${m[4]} ` : m[2].replace(/\[[xX]\]/, '[ ]'); hecho(s, s, `\n${m[1]}${mk}`, s + 1 + m[1].length + mk.length); return;
    }
    if (op.mayusculas !== false && /^\p{Ll}$/u.test(e.key) && e.key.toUpperCase() !== e.key && !v[s]?.match(/^\p{L}/u) && debeMayus(v, s, modo)) { hecho(s, en, e.key.toUpperCase(), s + 1); ultimaMayus = mayIni = { E, p: s, c: e.key }; }
  }

  // Tab inside a table | a | b |: next cell; in the last one, new row
  function tabTabla(e, v, s, en) {
    const ls = v.lastIndexOf('\n', s - 1) + 1, le = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s); if (!/^\s*\|/.test(v.slice(ls, le))) return false;
    const cel = (a, b) => { const o = [], l = v.slice(a, b), bs = [...l.matchAll(/(?<!\\)\|/g)].map((m) => m.index); for (let k = 0; k < bs.length - 1; k++) { let x = bs[k] + 1, y = bs[k + 1]; while (x < y && l[x] === ' ') x++; while (y > x && l[y - 1] === ' ') y--; if (x === y) x = y = Math.min(bs[k] + 2, bs[k + 1]); o.push([a + x, a + y, a + bs[k] + 1, a + bs[k + 1]]); } return o; };
    let a = ls; while (a > 0) { const p = v.lastIndexOf('\n', a - 2) + 1; if (!/^\s*\|/.test(v.slice(p, a - 1))) break; a = p; }
    const fs = []; for (let p = a; p <= v.length;) { const q = v.indexOf('\n', p) < 0 ? v.length : v.indexOf('\n', p), l = v.slice(p, q); if (!/^\s*\|/.test(l)) break; if (!window.Motor.esSepar(l)) fs.push([p, q]); if (q >= v.length) break; p = q + 1; }
    const t = fs.flatMap(([p, q]) => cel(p, q)), k = t.findIndex((c) => s >= c[2] && s <= c[3]), ir = (c) => { ta.setSelectionRange(c[0], c[1]); movido(); };
    if (e.shiftKey) { if (k > 0) ir(t[k - 1]); return true; } if (k >= 0 && k < t.length - 1) { ir(t[k + 1]); return true; }
    const [p, q] = fs[fs.length - 1] || [ls, le]; E.reemplazar(q, q, '\n|' + '   |'.repeat(Math.max(1, cel(p, q).length)), q + 3); return true;
  }

  function formulas(e, v, s, en, sel, hecho, op) {
    const c = e.key, sig = v[s] || '', ant = v[s - 1] || '', M = mateEn(v, s, modo), mate = !!M, tope = M ? M.ini : v.lastIndexOf('\n', s - 1) + 1, letra = /^[a-zA-Z]$/.test(c), una = c.length === 1;
    const dentroTxt = mate && enTexto(v, s, tope);
    // after a snippet (sq → \sqrt{}), the remaining letters of the word («rt») are swallowed
    if (ultimaExp && ultimaExp.E === E) { if (letra && ultimaExp.p === s && ultimaExp.resto[0] === c) { e.preventDefault(); ultimaExp.resto = ultimaExp.resto.slice(1); if (!ultimaExp.resto) ultimaExp = null; return true; } if (una) ultimaExp = null; }
    // your snippets
    if (una && !sel && op.snippets !== false && !'([{_^/$'.includes(c)) {
      const lin0 = v.slice(v.lastIndexOf('\n', s - 1) + 1, s) + c, ls = s - lin0.length + 1; let lin = lin0;
      // «Mk» with the M put by the automatic capital is still your «mk»
      if (mayIni?.E === E && mayIni.p >= ls && /^\p{L}*$/u.test(v.slice(mayIni.p, s)) && v[mayIni.p] === mayIni.c.toUpperCase()) lin = lin0.slice(0, mayIni.p - ls) + mayIni.c + lin0.slice(mayIni.p - ls + 1); else mayIni = null;
      for (const sn of SNIPS) {
        if (!sn.fl.includes('A')) continue; const m0 = sn.mate || (/beg/.test(sn.src) ? (modo === 'tex' ? 0 : 9) : 1);   // exp, log, det…: only in formulas
        if (m0 === 9 || (m0 === 1 && (!mate || dentroTxt)) || (m0 === -1 && mate)) continue;
        const m = lin.match(sn.re); if (!m || !m[0]) continue; const ini = ls + m.index; if (mate && ini < tope) continue;
        const pre2 = v.slice(tope, ini); if (/^[a-zA-Z]/.test(m[0]) && /\\[a-zA-Z]*$/.test(pre2)) continue;   // half-written \command
        if (sn.fl.includes('w') && /[\wáéíóúñ]$/i.test(lin.slice(0, m.index)) && /^\w/.test(m[0])) continue;
        if (m0 === -1 && /mk$/.test(m[0]) && /[\wáéíóúñ]/i.test(sig)) continue;
        const x = expandir(sn, m); let t = x.txt; if (modo === 'md') t = t.replace(/^\\\[/, '$$$$').replace(/\\\]$/, '$$$$');
        const [p, ...rest] = x.paradas.map(([a, b]) => [ini + a, ini + b]); const fin = p || [ini + t.length, ini + t.length];
        hecho(ini, s, t, fin[0], fin[1]); paradas = rest.filter(([a, b], i, L) => !i || a !== L[i - 1][0]); if (paradas.length && paradas[0][0] === fin[1]) paradas.shift();
        const or = t.match(/\\([a-zA-Z]+)/); if (/^[a-z]+$/i.test(m[0]) && or && or[1].startsWith(m[0]) && or[1] !== m[0]) ultimaExp = { E, p: fin[0], resto: or[1].slice(m[0].length) }; return true;
      }
    }
    // sin, cos, alpha… → \sin, \cos, \alpha
    if (mate && !sel && !dentroTxt && (una || c === 'Tab')) {
      const w = (v.slice(tope, s) + (letra ? c : '')).match(/(^|[^a-zA-Z\\])([a-zA-Z]+)$/);
      if (w && PAL.has(w[2])) {
        const ini = s + (letra ? 1 : 0) - w[2].length, ll = COMANDOS[w[2]] || '';
        if (letra && !/[a-zA-Z]/.test(sig) && PAL_YA.has(w[2])) return hecho(ini, s, '\\' + v.slice(ini, s) + c + ll, s + 2 + (ll ? 1 : 0));
        if (!letra) { if (ll && /^( |Tab|\{)$/.test(c) && sig !== '{') return hecho(ini, s, '\\' + w[2] + ll, s + 2); E.reemplazar(ini, ini, '\\', s + 1); if (!formulas(e, ta.value, s + 1, s + 1, '', hecho, op) && c === 'Tab') e.preventDefault(); return c === 'Tab' || e.defaultPrevented; }
      }
    }
    if (c === 'Backspace' && !sel && s > 0) { const par = PARES[ant] || (ant === '$' ? '$' : null); if (par && sig === par && !(ant === '$' && v[s - 2] === '$')) return hecho(s - 1, s + 1, '', s - 1); return false; }
    if (c === 'Tab' && !e.shiftKey && !sel && mate) {
      const m = v.slice(tope, s).match(/\\([a-zA-Z]+)$/); if (m && COMANDOS[m[1]] && sig !== '{') return hecho(s, s, COMANDOS[m[1]], s + 1);
      if (paradas.length) return false; const le = v.indexOf('\n', s) < 0 ? v.length : v.indexOf('\n', s), r = v.slice(s, Math.min(le, M.fin)), j = r.search(/[}\])]/);
      if (j >= 0) { e.preventDefault(); let p = s + j + 1; if (v[p] === '{') p++; ta.setSelectionRange(p, p); movido(); return true; }
      if (!v.slice(s, M.fin).trim()) { const f = (v.slice(M.fin).match(/^(\$\$|\$|\\\]|\\\)|\\end\{[^}]*\})/) || [''])[0].length; e.preventDefault(); ta.setSelectionRange(M.fin + f, M.fin + f); movido(); return true; } if (r.trim() === '' || !M.disp) { e.preventDefault(); const f = M.disp ? s : M.fin + (v[M.fin] === '$' ? 1 : 2); ta.setSelectionRange(f, f); movido(); return true; } return false;
    }
    if (!una) return false;
    if (!sel && sig === c && (CIERRES.has(c) || (c === '$' && mate))) { e.preventDefault(); ta.setSelectionRange(s + 1, s + 1); movido(); return true; }
    if (PARES[c]) {
      if (ant === '\\' && c !== '{') { if (modo === 'tex' || mate) return hecho(s, en, `${c}${sel}\\${PARES[c]}`, s + 1, en + 1); return false; }
      if (mate && c === '{' && ant === '\\') return hecho(s, en, `{${sel}\\}`, s + 1, en + 1);
      if (mate && /(\\left|lr)$/.test(v.slice(tope, s))) { const q = v.slice(0, s).endsWith('\\left') ? 5 : 2, ab = c === '{' ? '\\{' : c, ci = c === '{' ? '\\}' : PARES[c], t = `\\left${ab} `; return hecho(s - q, en, `${t}${sel} \\right${ci}`, s - q + t.length, s - q + t.length + sel.length); }
      if (sel) return hecho(s, en, c + sel + PARES[c], s + 1, en + 1);
      if (!mate && /[\wáéíóúñ\\$]/i.test(sig)) return false; if (c === '[' && !mate && /^\s*([-*+]|\d+\.)\s*$/.test(v.slice(v.lastIndexOf('\n', s - 1) + 1, s))) return false;
      return hecho(s, s, c + PARES[c], s + 1);
    }
    if (c === '$') { if (sel) return hecho(s, en, `$${sel}$`, s + 1, en + 1); if (ant === '\\' || /\d/.test(ant) || /\w/.test(sig) || mate) return false; if (ant === '$') return false; return hecho(s, s, '$$', s + 1); }
    if (!mate) return false;
    if (c === '/' && !sel && !dentroTxt) {
      if (/\\frac\{$/.test(v.slice(0, s)) && v.startsWith('}{}', s)) { e.preventDefault(); return true; }   // «//» after «/»
      const ini = numeradorDesde(v, s, tope); let n = v.slice(ini, s); if (n.length > 1 && n[0] === '(' && n.at(-1) === ')') n = n.slice(1, -1); const p = ini + 6 + n.length + (n ? 2 : 0); return hecho(ini, s, `\\frac{${n}}{}`, n ? p : ini + 6);
    }
    if ((c === '^' || c === '_') && sig !== '{' && ant !== '\\' && !dentroTxt) return hecho(s, en, `${c}{${sel}}`, s + 2, en + 2);
    if (letra && !sel && !/[a-zA-Z{]/.test(sig)) { const m = (v.slice(tope, s) + c).match(/\\([a-zA-Z]+)$/); if (m && COMANDOS[m[1]] && !SOLO_TAB.has(m[1]) && ![...PAL].some((w) => w !== m[1] && w.startsWith(m[1]))) return hecho(s, s, c + COMANDOS[m[1]], s + 2); }
    return false;
  }
  ta.value = texto; repintar(); return E;
}
window.Editor = { crear, cargarSnips, mateEn, debeMayus, get snips() { return SNIPS.length; } };
})();
