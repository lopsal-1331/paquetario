// Reportario — motor: texto sencillo → LaTeX (con mapa de líneas), datos del documento, paletas y letras.
// No depende de la interfaz: también se puede probar con node (ver pruebas/motor.js).
(function (raiz, crear) { if (typeof module === 'object' && module.exports) module.exports = crear(); else raiz.Motor = crear(); })(typeof self !== 'undefined' ? self : this, () => {
const say = globalThis.say || ((k) => k.split('¦')[0]);   // interface language
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/* ---------------------------------------------------------
   Datos del documento (frontmatter)
   --------------------------------------------------------- */
function leer(txt) {
  const meta = {};
  const fm = String(txt).replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) for (const l of fm[1].split('\n')) {
    const m = l.match(/^([\wñáéíóú-]+):\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if (/^".*"$/.test(v)) { try { v = JSON.parse(v); } catch { v = v.slice(1, -1); } }
    meta[m[1]] = v;
  }
  return { meta, cuerpo: fm ? String(txt).replace(/\r/g, '').slice(fm[0].length) : String(txt).replace(/\r/g, '') };
}
function escribir(meta, cuerpo) {
  const ls = Object.entries(meta).filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => { v = String(v).replace(/\n/g, ' '); return `${k}: ${/^["#\[{&*!|>%@`]|: |^\s|\s$/.test(v) ? JSON.stringify(v) : v}`; });
  return `---\n${ls.join('\n')}\n---\n${cuerpo}`;
}
// autores: «Nombre | NIA; Otro Nombre | NIA»
const autores = (s) => String(s || '').split(';').map((x) => x.trim()).filter(Boolean).map((x) => { const [n, ...r] = x.split('|'); return { nombre: n.trim(), nia: r.join('|').trim() }; });

/* ---------------------------------------------------------
   Caracteres
   --------------------------------------------------------- */
// símbolos Unicode que pdfLaTeX no conoce → orden matemática
const UNI = {
  '→': '\\rightarrow', '←': '\\leftarrow', '↑': '\\uparrow', '↓': '\\downarrow', '↔': '\\leftrightarrow', '⇒': '\\Rightarrow', '⇐': '\\Leftarrow', '⇔': '\\Leftrightarrow', '↦': '\\mapsto', '⟶': '\\longrightarrow', '⟹': '\\Longrightarrow', '➜': '\\rightarrow', '↗': '\\nearrow', '↘': '\\searrow',
  '≤': '\\leq', '≥': '\\geq', '≠': '\\neq', '≈': '\\approx', '≡': '\\equiv', '≪': '\\ll', '≫': '\\gg', '∝': '\\propto', '∞': '\\infty', '±': '\\pm', '∓': '\\mp', '×': '\\times', '÷': '\\div', '−': '-', '⋅': '\\cdot', '∼': '\\sim',
  '√': '\\surd', '∑': '\\sum', '∏': '\\prod', '∫': '\\int', '∮': '\\oint', '∂': '\\partial', '∇': '\\nabla', '∆': '\\Delta', '∈': '\\in', '∉': '\\notin', '⊂': '\\subset', '⊆': '\\subseteq', '⊃': '\\supset', '∪': '\\cup', '∩': '\\cap', '∅': '\\emptyset', '∀': '\\forall', '∃': '\\exists', '¬': '\\neg', '∧': '\\wedge', '∨': '\\vee', '⊕': '\\oplus', '⊗': '\\otimes', '⊥': '\\perp', '∥': '\\parallel', '∠': '\\angle',
  'ℝ': '\\mathbb{R}', 'ℕ': '\\mathbb{N}', 'ℤ': '\\mathbb{Z}', 'ℚ': '\\mathbb{Q}', 'ℂ': '\\mathbb{C}', '✓': '\\checkmark', '✔': '\\checkmark', '✗': '\\times', '✘': '\\times', '★': '\\bigstar', '☆': '\\star', '□': '\\square', '☐': '\\square', '■': '\\blacksquare', '▲': '\\blacktriangle', '△': '\\triangle', '●': '\\bullet', '○': '\\circ', '◆': '\\blacklozenge', '◇': '\\lozenge', '′': "'", '″': "''",
  '₀': '_{0}', '₁': '_{1}', '₂': '_{2}', '₃': '_{3}', '₄': '_{4}', '₅': '_{5}', '₆': '_{6}', '₇': '_{7}', '₈': '_{8}', '₉': '_{9}', 'ₙ': '_{n}', 'ᵢ': '_{i}', '²': '^{2}', '³': '^{3}', '¹': '^{1}', '⁰': '^{0}', '⁴': '^{4}', '⁵': '^{5}', '⁶': '^{6}', '⁷': '^{7}', '⁸': '^{8}', '⁹': '^{9}', 'ⁿ': '^{n}', '⁻': '^{-}',
};
{
  const g = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω' };
  for (const [k, v] of Object.entries(g)) UNI[v] = '\\' + k;
  UNI['µ'] = '\\mu';
}
// lo que pdfLaTeX entiende tal cual con T1 (latín, comillas, rayas, €…)
const CONOCIDO = /[\u0000-\u00ff\u0100-\u017f\u0218-\u021b–—‘’“”„‚†‡•…‰‹›€™]/;
const mateUni = (s) => [...s].map((c) => (UNI[c] ? (/[a-zA-Z]$/.test(UNI[c]) ? UNI[c] + ' ' : UNI[c]) : c)).join('');
const TEXTO_MANDOS = /^(textbf|textit|emph|underline|textsc|textsf|texttt|textrm|textsl|footnote|caption|resaltar|mbox|centerline|uppercase|MakeUppercase|section|subsection|subsubsection|paragraph|chapter|item|title)$/;

/* ---------------------------------------------------------
   Una línea (o párrafo): negritas, fórmulas, citas…
   Los saltos de línea se conservan uno a uno: el mapa de líneas depende de ello.
   --------------------------------------------------------- */
function grupo(s, i, a = '{', b = '}') {   // s[i] === a → índice tras su cierre (o -1)
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === a) d++;
    else if (s[k] === b && --d === 0) return k + 1;
  }
  return -1;
}
function finMate(s, i) {   // s[i] === '$' (sencillo): índice del $ de cierre o -1
  for (let k = i + 1; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === '$') return k;
    if (s[k] === '\n' && s[k + 1] === '\n') return -1;
  }
  return -1;
}
const codigoTex = (s) => s.replace(/[\\{}$&#%_^~]/g, (c) => ({ '\\': '\\textbackslash{}', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}' }[c] || '\\' + c)).replace(/--/g, '-{}-').replace(/"/g, '\\textquotedbl{}')
  .replace(/[^\n]/gu, (c) => (CONOCIDO.test(c) ? c : UNI[c] ? `$${UNI[c]}$` : '?'));
function linea(s, ctx) {
  let o = '', i = 0;
  const marca = (m, orden) => {
    // cierre de **, *, ==, ~~: no dentro de código ni fórmulas
    for (let k = i + m.length; k < s.length; k++) {
      if (s[k] === '\\') { k++; continue; }
      if (s[k] === '`') { const f = s.indexOf('`', k + 1); if (f > 0) k = f; continue; }
      if (s[k] === '$') { const f = finMate(s, k); if (f > 0) k = f; continue; }
      if (s.startsWith('\n\n', k)) break;
      if (m === '*' && s.startsWith('**', k)) { const f = s.indexOf('**', k + 2); if (f > 0) { k = f + 1; continue; } }
      if (s.startsWith(m, k) && !/\s/.test(s[k - 1]) && k > i + m.length) {
        let x = linea(s.slice(i + m.length, k), ctx);
        if (orden === 'resaltar') x = x.replace(/(\$[^$]*\$)/g, '{$1}').replace(/\n/g, ' ');   // se reparte por palabras
        o += `\\${orden}{${x}}` + (orden === 'resaltar' ? '\n'.repeat(s.slice(i, k).split('\n').length - 1) : '');
        i = k + m.length;
        return true;
      }
    }
    return false;
  };
  while (i < s.length) {
    const c = s[i], r = s.slice(i);
    let m;
    if (c === '\\') {
      if (r.startsWith('\\(') || r.startsWith('\\[')) {
        const f = s.indexOf(r[1] === '(' ? '\\)' : '\\]', i + 2);
        if (f > 0) { o += mateUni(s.slice(i, f + 2)); i = f + 2; continue; }
      }
      if ((m = r.match(/^\\([a-zA-Z@]+)\*?/))) {
        if (m[1] === 'verb') { const d = r[m[0].length], f = r.indexOf(d, m[0].length + 1); if (f > 0) { o += r.slice(0, f + 1); i += f + 1; continue; } }
        if (/^(auto|page|eq|name|c|C)?ref$/.test(m[1])) { const h = r.match(/^\\\w+\*?\{([^}]*)\}/); if (h) ctx.refs.add(h[1]); }
        if (/cite/i.test(m[1])) for (const h of r.matchAll(/^\\\w+\*?(?:\[[^\]]*\])*\{([^}]*)\}/g)) h[1].split(',').forEach((k) => ctx.citas.add(k.trim()));
        o += m[0]; i += m[0].length;
        const texto = TEXTO_MANDOS.test(m[1]);
        while (s[i] === '[' || s[i] === '{') {
          const f = s[i] === '[' ? grupo(s, i, '[', ']') : grupo(s, i);
          if (f < 0) break;
          o += s[i] === '{' && texto ? `{${linea(s.slice(i + 1, f - 1), ctx)}}` : s.slice(i, f);
          i = f;
        }
        continue;
      }
      o += s.slice(i, i + 2); i += 2; continue;   // \% \_ \\ …
    }
    if (c === '`') {
      const f = s.indexOf('`', i + 1);
      if (f > 0) { o += `\\${ctx.externo ? 'texttt' : 'codigo'}{${codigoTex(s.slice(i + 1, f))}}`; i = f + 1; continue; }
    }
    if (c === '$') {
      if (s[i + 1] === '$') { const f = s.indexOf('$$', i + 2); if (f > 0) { o += `\\(\\displaystyle ${mateUni(s.slice(i + 2, f)).trim()}\\)`; i = f + 2; continue; } }
      const f = finMate(s, i);
      if (f > i + 1 && !(/\d/.test(s[f + 1] || '') && /\s/.test(s[f - 1]))) { o += mateUni(s.slice(i, f + 1)); i = f + 1; continue; }
      if (f === i + 1) { i += 2; continue; }   // «$$» recién abierto: aún no hay nada
      o += '\\$'; i++; continue;
    }
    if (r.startsWith('**') && marca('**', 'textbf')) continue;
    if (c === '*' && !/\s/.test(s[i + 1] || ' ') && marca('*', 'textit')) continue;
    if (r.startsWith('==') && !/[=\s]/.test(s[i + 2] || ' ') && marca('==', ctx.externo ? 'textbf' : 'resaltar')) continue;
    if (r.startsWith('~~') && marca('~~', 'sout')) continue;
    if ((m = r.match(/^!\[([^\]]*)\]\(([^)]+)\)/))) { ctx.fotos.push(m[2]); o += `\\includegraphics[height=1.4em]{${rutaTex(m[2])}}`; i += m[0].length; continue; }
    if ((m = r.match(/^\[((?:@[\w:.+\/-]+(?:\s*[;,]\s*)?)+)(?:,?\s*((?:p|pp|cap|sec|fig|§)[^\]]*))?\]/i))) {   // [@clave, p. 3]
      const ks = m[1].match(/@[\w:.+\/-]+/g).map((k) => k.slice(1).replace(/[.:]$/, ''));
      ks.forEach((k) => ctx.citas.add(k));
      o += `\\cite${m[2] ? `[${linea(m[2].trim(), ctx)}]` : ''}{${ks.join(',')}}`; i += m[0].length; continue;
    }
    if (r.startsWith('^[')) { const f = grupo(s, i + 1, '[', ']'); if (f > 0) { o += `\\footnote{${linea(s.slice(i + 2, f - 1), ctx)}}`; i = f; continue; } }
    if (c === '[' && (m = r.match(/^\[([^\]\n]+)\]\(([^)\s]+)\)/))) { o += `\\href{${m[2].replace(/([%#&_])/g, '\\$1')}}{${linea(m[1], ctx)}}`; i += m[0].length; continue; }
    if ((m = r.match(/^https?:\/\/[^\s<>()\[\]{}"]+/))) { const u = m[0].replace(/[.,;:!?]+$/, ''); o += `\\url{${u}}`; i += u.length; continue; }
    if (c === '@' && !/[\w.]/.test(s[i - 1] || ' ')) {
      if ((m = r.match(/^@((?:sec|fig|tab|eq|alg|ej|lst):[\w-]+)/))) { ctx.refs.add(m[1]); o += m[1].startsWith('eq:') ? `\\eqref{${m[1]}}` : `\\autoref{${m[1]}}`; i += m[0].length; continue; }
      if ((m = r.match(/^@([A-Za-z][\w:-]*)/)) && ctx.claves.has(m[1])) { ctx.citas.add(m[1]); o += `\\textcite{${m[1]}}`; i += m[0].length; continue; }
    }
    if ((m = r.match(/^(<->|<=>|->|=>|<-(?=\s))/))) { o += { '<->': '$\\leftrightarrow$', '<=>': '$\\Leftrightarrow$', '->': '$\\rightarrow$', '=>': '$\\Rightarrow$', '<-': '$\\leftarrow$' }[m[1]]; i += m[1].length; continue; }
    if (r.startsWith('...')) { o += '\\dots{}'; i += 3; continue; }
    if (c === '"') { const abre = /[\s(\[¿¡{—–-]/.test(s[i - 1] || ' ') && !/\s/.test(s[i + 1] || ' '); o += abre ? '``' : "''"; i++; continue; }
    if (c === '~') { o += /\S/.test(s[i - 1] || ' ') && /\S/.test(s[i + 1] || ' ') ? '~' : '\\textasciitilde{}'; i++; continue; }
    if (c === '^') { o += '\\textasciicircum{}'; i++; continue; }
    if ('%#&_'.includes(c)) { o += '\\' + c; i++; continue; }
    if (c === '<' || c === '>' || c === '|') { o += { '<': '\\textless{}', '>': '\\textgreater{}', '|': '\\textbar{}' }[c]; i++; continue; }
    if (c.charCodeAt(0) < 256 || CONOCIDO.test(c)) {
      if (UNI[c] && /[±×÷¬µ]/.test(c)) o += `$${UNI[c]}$`; else if (/[²³¹]/.test(c)) o += `$${UNI[c]}$`; else o += c;
      i++; continue;
    }
    const cp = String.fromCodePoint(s.codePointAt(i));
    if (UNI[cp]) o += `$${UNI[cp]}$`;
    else if (cp !== '\ufe0e' && cp !== '\ufe0f' && cp !== '\u200b' && cp !== '\u00ad') ctx.avisos.push(`«${cp}${say('” does not exist in the LaTeX fonts: it was removed')}`);
    i += cp.length;
  }
  return o;
}
const rutaTex = (p) => { try { p = decodeURI(p); } catch { /* tal cual */ } return p.replace(/^\.\//, ''); };

/* ---------------------------------------------------------
   Tablas: | a | b |  ·  < une con la izquierda, ^ con la de arriba
   --------------------------------------------------------- */
const esFila = (t) => /^\s*\|.*\|\s*$/.test(t);
const esSepar = (t) => /^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(t);
function celdas(t) {
  const out = []; let c = '', mate = false, cod = false;
  t = t.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '\\' && t[i + 1] === '|') { c += mate ? '\\|' : '|'; i++; continue; }
    if (t[i] === '\\') { c += t[i] + (t[i + 1] ?? ''); i++; continue; }
    if (t[i] === '$') mate = !mate; else if (t[i] === '`') cod = !cod;
    if (t[i] === '|' && !cod && !(mate && t.indexOf('$', i) > 0)) { out.push(c.trim()); c = ''; mate = false; continue; }
    c += t[i];
  }
  out.push(c.trim());
  return out;
}
// «Tabla: pie {#tab:id ancha}»  →  { pie, id, ops }
function pieYops(t) {
  const m = t.match(/\s*\{([^{}]*)\}\s*$/);
  const r = { pie: t, id: '', ops: [] };
  if (m && /(^|\s)#|^(?:[\w%.-]+\s*)+$/.test(m[1])) {
    r.pie = t.slice(0, m.index);
    for (const x of m[1].split(/\s+/).filter(Boolean)) x[0] === '#' ? (r.id = x.slice(1)) : r.ops.push(x);
  }
  r.pie = r.pie.trim();
  return r;
}
function leerTabla(ls) {   // líneas de texto → modelo
  let al = null; const filas = []; let cab = 0;
  for (const t of ls) {
    if (esSepar(t) && !al) { al = celdas(t).map((c) => (/^:-+:$/.test(c) ? 'c' : /-:$/.test(c) ? 'r' : 'l')); cab = filas.length; continue; }
    filas.push(celdas(t));
  }
  const n = Math.max(1, ...filas.map((f) => f.length), al ? al.length : 0);
  filas.forEach((f) => { while (f.length < n) f.push(''); });
  al = al || []; while (al.length < n) al.push('l');
  return { filas, al, cab, n };
}
function escribirTabla(t) {   // modelo → líneas alineadas
  const lim = (c) => String(c ?? '').replace(/\n/g, ' ').replace(/(?<!\\)\|/g, '\\|').trim();
  const f = t.filas.map((r) => r.map(lim)), w = t.al.map((_, j) => Math.max(3, ...f.map((r) => [...(r[j] || '')].length)));
  const fila = (r) => '| ' + r.map((c, j) => c + ' '.repeat(Math.max(0, w[j] - [...c].length))).join(' | ') + ' |';
  const sep = '|' + t.al.map((a, j) => ({ l: '-'.repeat(w[j] + 2), c: ':' + '-'.repeat(w[j]) + ':', r: '-'.repeat(w[j] + 1) + ':' }[a])).join('|') + '|';
  const out = f.map(fila);
  out.splice(t.cab, 0, sep);
  return out;
}
const TABLAS = { limpia: say('Clean (booktabs)'), color: say('Coloured header'), cebra: say('Alternate rows'), rejilla: say('Full grid') };
function tablaTex(t, op, ctx) {   // → líneas [tex, índice de fila | -1]
  const { filas, al, cab, n } = t;
  const est = TABLAS[op.estilo] ? op.estilo : 'limpia';
  const largas = al.map((_, j) => Math.max(0, ...filas.map((f) => (f[j + 1] === '<' ? 0 : f[j].replace(/\\\w+|[${}*`]/g, '').length))));
  const total = largas.reduce((a, b) => a + b, 0), cabe = (ctx.columnas === 2 && !op.ancha ? 44 : 88) * (op.letra === 'footnotesize' ? 1.2 : op.letra === 'small' ? 1.08 : 1);
  const X = total > cabe && largas.some((l) => l > 22) && !op.larga;   // hay texto largo: columnas que parten línea
  const xs = largas.map((l) => X && l > Math.max(16, cabe / n / 1.6));
  if (X && !xs.some(Boolean)) xs[largas.indexOf(Math.max(...largas))] = true;
  const letraX = { l: '>{\\raggedright\\arraybackslash}X', c: '>{\\centering\\arraybackslash}X', r: '>{\\raggedleft\\arraybackslash}X' };
  const rej = est === 'rejilla';
  let spec = al.map((a, j) => (xs[j] ? letraX[a] : a)).join(rej ? '|' : '');
  spec = rej ? `|${spec}|` : est === 'limpia' ? `@{}${spec}@{}` : spec;
  const out = [];
  const cont = (f, i) => {
    const c = [];
    for (let j = 0; j < n; j++) {
      let v = f[j];
      if (v === '<' && j > 0) continue;
      let sp = 1; while (f[j + sp] === '<') sp++;
      let rs = 1; while (v !== '^' && filas[i + rs] && filas[i + rs][j] === '^') rs++;
      // con filas coloreadas, el texto de una unión va en su última fila: si no, la franja siguiente lo tapa
      if (est === 'cebra' && i >= cab) { if (v === '^') { let a = i; while (a > 0 && filas[a][j] === '^') a--; rs = filas[i + 1]?.[j] === '^' || a < cab ? 1 : a - i - 1; if (rs < 0) v = filas[a][j]; } else if (rs > 1) { v = ''; rs = 1; } }
      let x = v === '^' ? '' : linea(v, ctx);
      if (i < cab && x) x = est === 'color' ? `\\textcolor{white}{\\textbf{${x}}}` : /^\\textbf/.test(x) ? x : `\\textbf{${x}}`;
      if (rs > 1 || rs < 0) x = `\\multirow{${rs}}{*}{${x}}`;
      if (sp > 1) x = `\\multicolumn{${sp}}{${rej ? (j ? '' : '|') + 'c|' : 'c'}}{${x}}`;
      c.push(x);
    }
    return c.join(' & ') + ' \\\\';
  };
  const raya = (i) => {   // línea bajo la fila i en rejilla, sin cortar celdas unidas
    const sig = filas[i + 1];
    if (!sig || !sig.includes('^')) return '\\hline';
    let r = ''; for (let a = 0; a < n;) { if (sig[a] === '^') { a++; continue; } let b = a; while (b + 1 < n && sig[b + 1] !== '^') b++; r += `\\cline{${a + 1}-${b + 1}}`; a = b + 1; }
    return r;
  };
  if (op.larga) out.push([`\\begin{longtable}{${spec}}`, -1]);
  else if (X) out.push([`\\begin{tabularx}{\\linewidth}{${spec}}`, -1]);
  else out.push([`\\begin{adjustbox}{max width=\\linewidth}`, -1], [`\\begin{tabular}{${spec}}`, -1]);
  if (op.larga && op.pie !== undefined) out.push([`\\caption{${op.pie}}${op.id ? `\\label{${op.id}}` : ''}\\\\`, -1]);
  const arriba = { limpia: '\\toprule', cebra: '\\toprule', color: '', rejilla: '\\hline' }[est], medio = { limpia: '\\midrule', cebra: '\\midrule', color: '', rejilla: '' }[est], abajo = { limpia: '\\bottomrule', cebra: '\\bottomrule', color: '\\specialrule{0.8pt}{0pt}{0pt}', rejilla: '' }[est];
  if (arriba) out.push([arriba, -1]);
  filas.forEach((f, i) => {
    const color = i < cab ? (est === 'color' ? '\\rowcolor{rprincipal}' : '') : (est === 'cebra' || est === 'color') && (i - cab) % 2 === 1 ? '\\rowcolor{rfondo}' : '';
    out.push([color + cont(f, i), i]);
    if (i === cab - 1) { if (medio) out.push([medio, -1]); if (op.larga) out.push(['\\endhead', -1]); }
    if (rej) out.push([raya(i), -1]);
  });
  if (abajo) out.push([abajo, -1]);
  if (op.larga) out.push(['\\end{longtable}', -1]);
  else if (X) out.push(['\\end{tabularx}', -1]);
  else out.push(['\\end{tabular}', -1], ['\\end{adjustbox}', -1]);
  return out;
}

/* ---------------------------------------------------------
   Bloques
   --------------------------------------------------------- */
const CAJAS = {
  definicion: say('Definition'), teorema: say('Theorem'), proposicion: say('Proposition'), lema: say('Lemma'), corolario: say('Corollary'), demostracion: say('Proof'),
  ejemplo: say('Example'), ejercicio: say('Exercise'), solucion: say('Solution'), nota: say('Note'), aviso: say('Warning'), resultado: say('Result'), promptia: say('AI prompt'), respuestaia: say('AI answer'), pendiente: say('To do'),
};
const ALIAS = { prompt: 'promptia', respuesta: 'respuestaia', atencion: 'aviso', algoritmo: 'pseudocodigo', abstract: 'resumen', def: 'definicion', teo: 'teorema', ej: 'ejemplo', recuadro: 'resultado', todo: 'pendiente', prueba: 'demostracion' };
const KW = /(^|\s)(mientras|hacer|si no|sino|si|entonces|para cada|para|cada|hasta que|hasta|desde|repetir|devolver|retornar|fin mientras|fin para|fin si|fin|función|funcion|procedimiento|entrada|salida|while|do|if|then|else|for each|for|return|end|repeat|until|function)(?=[\s:.,(]|$)/gi;
const LENG = { python: 'Python', py: 'Python', java: 'Java', c: 'C', cpp: 'C++', 'c++': 'C++', bash: 'bash', sh: 'bash', zsh: 'bash', shell: 'bash', sql: 'SQL', matlab: 'Matlab', octave: 'Octave', r: 'R', html: 'HTML', xml: 'XML', haskell: 'Haskell', prolog: 'Prolog', lisp: 'Lisp', pddl: 'Lisp', tex: '[LaTeX]TeX', latex: '[LaTeX]TeX', perl: 'Perl', ruby: 'Ruby', php: 'PHP', fortran: 'Fortran', pascal: 'Pascal', scala: 'Scala', awk: 'Awk', make: 'make', verilog: 'Verilog', vhdl: 'VHDL', js: 'rjs', javascript: 'rjs', ts: 'rjs', typescript: 'rjs', json: 'rjs', go: 'Go', rust: 'rrust', rs: 'rrust' };
const RE_FOTO = /^\s*!\[([^\]]*)\]\(([^)]+)\)\s*(\{[^}]*\})?\s*$/;
const RE_LISTA = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
const RE_ABRE = /^\s*:::\s*([\p{L}]+)\+?\s*(.*)$/u;
const RE_CIERRA = /^\s*:::\s*$/;

function leerFoto(t) {   // ![pie|50%|izq](ruta){#fig:id}
  const m = t.match(RE_FOTO);
  if (!m) return null;
  const partes = m[1].split('|').map((x) => x.trim());
  const f = { pie: '', ancho: 0, sitio: '', ancha: false, ruta: m[2].trim(), id: '' };
  const resto = [];
  partes.forEach((p, i) => {
    if (/^\d{1,3}\s*%$/.test(p)) f.ancho = Math.min(100, parseInt(p, 10));
    else if (/^(izq|izquierda)$/i.test(p) && i) f.sitio = 'izq';
    else if (/^(der|derecha)$/i.test(p) && i) f.sitio = 'der';
    else if (/^(aqui|aquí)$/i.test(p) && i) f.sitio = 'aqui';
    else if (/^(arriba)$/i.test(p) && i) f.sitio = 'arriba';
    else if (/^(ancha|ancho)$/i.test(p) && i) f.ancha = true;
    else resto.push(p);
  });
  f.pie = resto.join('|');
  if (m[3]) f.id = (m[3].match(/#([\w:-]+)/) || [, ''])[1];
  return f;
}
function escribirFoto(f) {
  const ops = [f.pie || '']; if (f.ancho) ops.push(f.ancho + '%'); if (f.sitio) ops.push(f.sitio); if (f.ancha) ops.push('ancha');
  return `![${ops.join('|')}](${f.ruta.replace(/ /g, '%20')})${f.id ? `{#${f.id}}` : ''}`;
}

function traducir(texto, opts = {}) {
  const ctx = {
    columnas: +opts.columnas || 1, capitulos: !!opts.capitulos, tablas: opts.tablas || 'limpia', fijas: !!opts.fijas, externo: !!opts.externo, numerar: !!opts.numerar, ratio: opts.ratio || (() => 0),
    claves: new Set(opts.claves || []), citas: new Set(), refs: new Set(), ids: new Set(), fotos: [], avisos: [], indice: [], cajas: new Set(), dentro: 0,
  };
  const tex = [], mapa = [];
  const out = (s, n) => { for (const l of String(s).split('\n')) { tex.push(l); mapa.push(n); } };
  const parrafo = (ls) => {   // cada línea del texto es una línea del .tex
    const r = linea(ls.map((l) => l.t.replace(/\s+$/, (x) => (x.length >= 2 ? '\u0001' : ''))).join('\n'), ctx).replace(/\u0001/g, '\\\\').split('\n');
    r.forEach((x, i) => out(x, ls[Math.min(i, ls.length - 1)].n));
  };
  const id = (pref, propio, titulo) => {
    let x = propio || (titulo ? `${pref}:${slug(titulo).split('-').slice(0, 5).join('-')}` : '');
    if (!x) return '';
    if (propio && !propio.includes(':')) x = `${pref}:${propio}`;
    let k = x, i = 2; while (ctx.ids.has(k)) k = `${x}-${i++}`;
    ctx.ids.add(k); return k;
  };
  const NIV = ctx.capitulos ? ['chapter', 'section', 'subsection', 'subsubsection', 'paragraph'] : ['section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph'];
  const flota = (f) => (ctx.fijas || ctx.dentro || f === 'aqui' ? '[H]' : f === 'arriba' ? '[t]' : '[!htbp]');
  const medida = (f, por = 1) => {
    const r = ctx.ratio(f.ruta) || 0;   // ancho / alto
    const w = f.ancho ? f.ancho / 100 : r && r < 0.9 ? 0.5 : r && r < 1.25 ? 0.65 : ctx.columnas === 2 && !f.ancha ? 1 : 0.85;
    return `width=${+(por * w).toFixed(3)}\\linewidth,height=${f.ancho ? '.9' : '.42'}\\textheight,keepaspectratio`;
  };
  const cap = (pie, ident) => (pie ? `\\caption{${linea(pie, ctx)}}` : '') + (ident && pie ? `\\label{${ident}}` : '');

  function fotos(g) {   // una foto o varias seguidas (fila)
    const fs = g.map((x) => ({ ...leerFoto(x.t), n: x.n }));
    fs.forEach((f) => ctx.fotos.push(f.ruta));
    if (fs.length === 1) {
      const f = fs[0], ident = id('fig', f.id, f.pie);
      if ((f.sitio === 'izq' || f.sitio === 'der') && !ctx.dentro) {
        out(`\\begin{wrapfigure}{${f.sitio === 'izq' ? 'l' : 'r'}}{${(f.ancho || 40) / 100}\\linewidth}`, f.n);
        out(`  \\centering\n  \\includegraphics[width=\\linewidth]{${rutaTex(f.ruta)}}`, f.n);
        if (f.pie) out('  ' + cap(f.pie, ident), f.n);
        out('\\end{wrapfigure}', f.n); return;
      }
      if (!f.pie && !f.id && (ctx.fijas || ctx.dentro)) { out(`\\begin{center}\n  \\includegraphics[${medida(f)}]{${rutaTex(f.ruta)}}\n\\end{center}`, f.n); return; }
      const e = f.ancha && ctx.columnas === 2 && !ctx.dentro ? 'figure*' : 'figure';
      out(`\\begin{${e}}${e === 'figure*' ? '[t]' : flota(f.sitio)}\n  \\centering\n  \\includegraphics[${medida(f)}]{${rutaTex(f.ruta)}}`, f.n);
      if (f.pie) out('  ' + cap(f.pie, ident), f.n);
      out(`\\end{${e}}`, f.n); return;
    }
    fila(fs, '', '', g[0].n, g[0].n, fs.some((f) => f.ancha));
  }
  function fila(fs, pie, ident, n0, n1, ancha) {
    const e = ancha && ctx.columnas === 2 && !ctx.dentro ? 'figure*' : 'figure';
    out(`\\begin{${e}}${e === 'figure*' ? '[t]' : flota('')}\n  \\centering`, n0);
    const por = fs.length <= 3 ? fs.length : fs.length === 4 ? 2 : 3, w = +((1 - 0.03 * (por - 1)) / por).toFixed(3);
    fs.forEach((f, i) => {
      out(`  \\begin{minipage}[t]{${w}\\linewidth}\n    \\centering\n    \\includegraphics[${f.ancho ? `width=${f.ancho / 100}\\linewidth` : 'width=\\linewidth'},height=.4\\textheight,keepaspectratio]{${rutaTex(f.ruta)}}`, f.n);
      if (f.pie) out(pie ? `    \\par\\smallskip{\\small (${'abcdefghijkl'[i]}) ${linea(f.pie, ctx)}}` : '    ' + cap(f.pie, id('fig', f.id, f.pie)), f.n);
      out('  \\end{minipage}' + ((i + 1) % por ? (i < fs.length - 1 ? '\\hfill' : '') : i < fs.length - 1 ? '\\par\\medskip' : ''), f.n);
    });
    if (pie) out('  ' + cap(pie, ident), n1);
    out(`\\end{${e}}`, n1);
  }
  function mate(ls, etiqueta, n0) {
    ls = ls.filter((l) => l.t.trim());
    if (!ls.length) return;
    const todo = ls.map((l) => l.t).join('\n');
    const env = /^\s*\\begin\{(align|gather|multline|equation|eqnarray|flalign|alignat)\*?\}/.test(todo);
    const varias = !/\\begin\{/.test(todo) && /\\\\|(?<!\\)&/.test(todo);
    const num = etiqueta || ctx.numerar;
    const lab = etiqueta ? `\\label{${id('eq', etiqueta)}}` : '';
    if (!env) out(num ? `\\begin{equation}${lab}` : '\\[', n0);
    if (varias) out('\\begin{aligned}', n0);
    ls.forEach((l) => out(mateUni(l.t).trimEnd(), l.n));
    if (varias) out('\\end{aligned}', ls[ls.length - 1].n);
    if (!env) out(num ? '\\end{equation}' : '\\]', ls[ls.length - 1].n);
  }
  function tabla(g, info) {
    const t = leerTabla(g.map((x) => x.t)), filasN = g.filter((x) => !esSepar(x.t)).map((x) => x.n);
    const op = { estilo: info.ops.find((o) => TABLAS[o]) || ctx.tablas, ancha: info.ops.includes('ancha'), larga: info.ops.includes('larga') && ctx.columnas === 1 && !ctx.dentro };
    op.letra = info.ops.includes('mini') ? 'footnotesize' : info.ops.includes('normal') ? '' : 'small';
    const ident = id('tab', info.id, info.pie), n0 = info.n ?? g[0].n;
    if (op.larga) {
      if (info.pie) { op.pie = linea(info.pie, ctx); op.id = ident; }
      out(`{${op.letra ? '\\' + op.letra : ''}`, n0);
      tablaTex(t, op, ctx).forEach(([s, i]) => out(s, i < 0 ? n0 : filasN[i]));
      out('\\par}', n0); return;
    }
    const e = op.ancha && ctx.columnas === 2 && !ctx.dentro ? 'table*' : 'table';
    const suelta = !info.pie && (ctx.dentro || ctx.fijas);
    out(suelta ? '\\begin{center}' : `\\begin{${e}}${e === 'table*' ? '[t]' : flota(info.ops.includes('aqui') ? 'aqui' : info.ops.includes('arriba') ? 'arriba' : '')}\n  \\centering`, n0);
    if (info.pie) out('  ' + cap(info.pie, ident), n0);
    if (op.letra) out('  \\' + op.letra, n0);
    if (op.estilo === 'color' || op.estilo === 'rejilla' || op.estilo === 'cebra') out('  \\renewcommand{\\arraystretch}{1.2}', n0);
    tablaTex(t, op, ctx).forEach(([s, i]) => out('  ' + s, i < 0 ? n0 : filasN[i]));
    out(suelta ? '\\end{center}' : `\\end{${e}}`, g[g.length - 1].n);
  }
  function lista(g) {
    const base = g[0].t.match(RE_LISTA)[1].length, items = [];
    for (const l of g) {
      const m = l.t.match(RE_LISTA);
      if (m && m[1].length <= base + 1) items.push({ m, n: l.n, ls: [{ t: m[3], n: l.n }], sang: m[1].length + m[2].length + 1 });
      else { const it = items[items.length - 1]; it.ls.push({ t: l.t.replace(new RegExp(`^\\s{0,${it.sang}}`), ''), n: l.n }); }
    }
    const num = /\d/.test(items[0].m[2]), env = num ? 'enumerate' : 'itemize';
    out(`\\begin{${env}}`, items[0].n);
    if (num && parseInt(items[0].m[2], 10) > 1) out(`  \\setcounter{enum${['i', 'ii', 'iii', 'iv'][Math.min(3, ctx.prof || 0)]}}{${parseInt(items[0].m[2], 10) - 1}}`, items[0].n);
    ctx.prof = (ctx.prof || 0) + (num ? 1 : 0);
    for (const it of items) {
      const c = it.ls[0].t.match(/^\[([ xX])\]\s+(.*)$/);
      if (c) it.ls[0] = { t: c[2], n: it.n };
      const d = tex.length;
      ctx.dentro++; bloques(it.ls); ctx.dentro--;
      const marcaI = c ? `\\item[${c[1] === ' ' ? '$\\square$' : '$\\boxtimes$'}] ` : '\\item ';
      if (tex.length === d) { tex.push('  ' + marcaI); mapa.push(it.n); } else tex[d] = '  ' + marcaI + (/^\s*\[/.test(tex[d]) ? '{}' : '') + tex[d];
    }
    ctx.prof -= num ? 1 : 0;
    out(`\\end{${env}}`, g[g.length - 1].n);
  }
  function flujo(tit, ls, horiz, n0) {
    const filas = [];
    for (const l of ls) { if (!l.t.trim()) continue; const f = { t: l.t.trim().replace(/^[-*]\s+/, ''), n: l.n }; const sang = /^(\s{2,}|\t)/.test(l.t); if (sang && filas.length && filas[filas.length - 1].rama) filas[filas.length - 1].c.push(f); else filas.push({ rama: sang, c: [f] }); }
    if (!filas.length) return;
    const an = horiz ? 2.7 : Math.min(4.6, (ctx.columnas === 2 ? 8 : 14) / Math.max(1, ...filas.map((f) => f.c.length)) - 0.5);
    out(`\\begin{center}${tit ? `{\\bfseries\\color{rprincipal}${linea(tit, ctx)}\\par\\smallskip}` : ''}\n\\begin{adjustbox}{max width=\\linewidth}\n\\begin{tikzpicture}[rpaso/.style={draw=rprincipal,fill=rfondo,rounded corners=2pt,align=center,text width=${an.toFixed(1)}cm,minimum height=.8cm,inner sep=4pt,font=\\small},rflecha/.style={-{Stealth[length=2.2mm]},draw=rsecundario,line width=.8pt}]`, n0);
    filas.forEach((f, i) => f.c.forEach((p, j) => {
      const lado = (j - (f.c.length - 1) / 2) * (horiz ? 1.35 : an + 0.7), av = i * (horiz ? an + 1.1 : 1.45);
      out(`\\node[rpaso] (p${i}-${j}) at (${(horiz ? av : lado).toFixed(2)},${(horiz ? -lado : -av).toFixed(2)}) {${linea(p.t, ctx)}};`, p.n);
    }));
    filas.slice(1).forEach((f, i) => filas[i].c.forEach((_, a) => f.c.forEach((__, b) => out(`\\draw[rflecha] (p${i}-${a}) -- (p${i + 1}-${b});`, f.c[b].n))));
    out('\\end{tikzpicture}\n\\end{adjustbox}\n\\end{center}', ls[ls.length - 1].n);
  }
  function arbol(tit, ls, n0) {
    const nodos = ls.filter((l) => l.t.trim()).map((l) => { const m = l.t.match(/^([\s│├└─]*)(?:[-*]\s+)?(.*)$/); return { s: m[1].length, t: m[2], n: l.n }; });
    if (tit) { nodos.forEach((x) => (x.s += 1)); nodos.unshift({ s: 0, t: tit, n: n0 }); }
    if (!nodos.length) return;
    out(`\\begin{center}\n\\begin{adjustbox}{max width=\\linewidth}\n\\begin{forest}\nfor tree={draw=rprincipal,fill=rfondo,rounded corners=2pt,edge={rsecundario,line width=.7pt},align=center,font=\\small,s sep=5mm,l sep=7mm}`, n0);
    const pila = [];
    for (const x of nodos) { while (pila.length && pila[pila.length - 1] >= x.s) { tex[tex.length - 1] += ']'; pila.pop(); } out(`[{${linea(x.t, ctx)}}`, x.n); pila.push(x.s); }
    tex[tex.length - 1] += ']'.repeat(pila.length);
    out('\\end{forest}\n\\end{adjustbox}\n\\end{center}', ls[ls.length - 1]?.n ?? n0);
  }
  function contenedor(tipo0, resto, ls, n0, n1) {
    let tipo = slug(tipo0); tipo = ALIAS[tipo] || tipo;
    const { pie: tit, id: ident } = pieYops(resto);
    const dentro = () => { ctx.dentro++; bloques(ls); ctx.dentro--; };
    if (tipo === 'latex') { ls.forEach((l) => out(l.t, l.n)); return; }
    if (tipo === 'columnas') { const k = parseInt(tit, 10) || 2; out(`\\begin{multicols}{${Math.min(4, Math.max(2, k))}}`, n0); dentro(); out('\\end{multicols}', n1); return; }
    if (tipo === 'centro') { out('\\begin{center}', n0); dentro(); out('\\end{center}', n1); return; }
    if (tipo === 'figuras' || tipo === 'fotos') {
      const fs = ls.filter((l) => RE_FOTO.test(l.t)).map((l) => ({ ...leerFoto(l.t), n: l.n }));
      fs.forEach((f) => ctx.fotos.push(f.ruta));
      if (fs.length) fila(fs, tit, id('fig', ident, tit), n0, n1, /\bancha\b/.test(resto) || fs.some((f) => f.ancha));
      return;
    }
    if (/^flujo[hvc]?$/.test(tipo)) { flujo(tit, ls, tipo === 'flujoh', n0); return; }
    if (tipo === 'arbol' || tipo === 'mapa') { arbol(tit, ls, n0); return; }
    if (tipo === 'resumen') { out(ctx.externo ? '\\begin{abstract}' : '\\begin{resumen}', n0); dentro(); out(ctx.externo ? '\\end{abstract}' : '\\end{resumen}', n1); return; }
    if (tipo === 'pseudocodigo') {
      ctx.cajas.add(tipo);
      out(`\\begin{pseudocodigo}{${linea(tit, ctx)}}${ident ? `\\label{${id('alg', ident)}}` : ''}`, n0);
      for (const l of ls) {
        if (!l.t.trim()) continue;
        const nivel = Math.floor(l.t.match(/^\s*/)[0].replace(/\t/g, '  ').length / 2);
        const trozos = l.t.trim().split(/(\$[^$]*\$|`[^`]*`)/).map((x, i) => (i % 2 ? linea(x, ctx) : linea(x, ctx).replace(KW, '$1\\kw{$2}'))).join('');
        out(`\\pl ${'\\ind '.repeat(nivel)}${trozos}`, l.n);
      }
      out('\\end{pseudocodigo}', n1); return;
    }
    if (CAJAS[tipo]) {
      ctx.cajas.add(tipo);
      out(`\\begin{${tipo}}${tit ? `[{${linea(tit, ctx)}}]` : ''}${ident ? `\\label{${id('ej', ident)}}` : ''}`, n0); dentro(); out(`\\end{${tipo}}`, n1); return;
    }
    ctx.cajas.add('caja');   // tipo libre: el nombre es el título
    out(`\\begin{caja}{${linea(tipo0[0].toUpperCase() + tipo0.slice(1), ctx)}${tit ? ': ' + linea(tit, ctx) : ''}}`, n0); dentro(); out('\\end{caja}', n1);
  }

  function bloques(L) {
    let i = 0;
    const vacia = (l) => !l.t.trim();
    while (i < L.length) {
      const l = L[i], t = l.t;
      let m;
      if (vacia(l)) { if (tex.length && tex[tex.length - 1] !== '') out('', l.n); i++; continue; }
      // código ```
      if ((m = t.match(/^\s*(```+|~~~+)\s*([\w+#-]*)\s*(.*)$/))) {
        let k = i + 1; while (k < L.length && !L[k].t.trim().startsWith(m[1])) k++;
        const sang = t.match(/^\s*/)[0].length, len = LENG[m[2].toLowerCase()], inf = pieYops(m[3]);
        const ops = [ctx.externo ? 'basicstyle=\\ttfamily\\small,breaklines=true' : 'style=rcodigo', len && !(ctx.externo && len[0] === 'r') ? `language=${len}` : '', inf.pie ? `${ctx.externo ? 'caption' : 'title'}={${linea(inf.pie, ctx)}}` : ''].filter(Boolean).join(',');
        out(`\\begin{lstlisting}[${ops}]`, l.n);
        for (let a = i + 1; a < k; a++) out(L[a].t.slice(Math.min(sang, L[a].t.match(/^\s*/)[0].length)).replace(/\t/g, '    ').replace(/[^\n]/gu, (c) => (CONOCIDO.test(c) || (!ctx.externo && ENLST.has(c)) ? c : '?')), L[a].n);
        out('\\end{lstlisting}', (L[k] || L[L.length - 1]).n); i = k + 1; continue;
      }
      // $$ … $$ {#eq:id}
      if (/^\s*\$\$/.test(t)) {
        const una = t.match(/^\s*\$\$(.+?)\$\$\s*(?:\{#([\w:-]+)\})?\s*([.,;])?\s*$/);
        if (una) { mate([{ t: una[1].trim() + (una[3] || ''), n: l.n }], una[2], l.n); i++; continue; }
        if (!/\$\$.*\$\$/.test(t)) {
          let k = i + 1; while (k < L.length && !/\$\$/.test(L[k].t)) k++;
          if (k < L.length) {
            const fin = L[k].t.match(/^(.*?)\$\$\s*(?:\{#([\w:-]+)\})?(.*)$/);
            mate([{ t: t.replace(/^\s*\$\$/, ''), n: l.n }, ...L.slice(i + 1, k), { t: fin[1], n: L[k].n }], fin[2], l.n);
            if (fin[3].trim()) parrafo([{ t: fin[3], n: L[k].n }]);
            i = k + 1; continue;
          }
          ctx.avisos.push(`${say('Line¦2')} ${l.n + 1}${say(': the formula is not closed with $$')}`);
          i++; continue;
        }
      }
      // LaTeX tal cual: \begin{…} … \end{…}  y  \[ … \]
      if ((m = t.match(/^\s*\\begin\{([^}]+)\}/)) || /^\s*\\\[/.test(t)) {
        const ab = m ? `\\begin{${m[1]}}` : '\\[', ci = m ? `\\end{${m[1]}}` : '\\]';
        let d = 0, k = i;
        for (; k < L.length; k++) { d += L[k].t.split(ab).length - 1 - (L[k].t.split(ci).length - 1); if (d <= 0) break; }
        if (d > 0) { ctx.avisos.push(`${say('Line¦2')} ${l.n + 1}: falta ${ci}`); k = L.length - 1; }
        const cita = [...L.slice(i, k + 1).map((x) => x.t).join('\n').matchAll(/\\\w*cite\w*\*?(?:\[[^\]]*\])*\{([^}]*)\}/gi)];
        cita.forEach((c) => c[1].split(',').forEach((x) => ctx.citas.add(x.trim())));
        for (; i <= k; i++) out(L[i].t, L[i].n);
        if (d > 0) out(ci, L[L.length - 1].n);
        continue;
      }
      // directivas y comentarios
      if ((m = t.match(/^\s*%%\s*(.*?)\s*(?:%%)?\s*$/)) || (m = t.match(/^\s*%\s*(.*)$/))) {
        const d = m[1].toLowerCase();
        out(d === 'página' || d === 'pagina' ? '\\clearpage' : d === 'columna' ? '\\newpage' : d === 'apéndices' || d === 'apendices' ? '\\appendix' : d === 'índice' || d === 'indice' ? '\\tableofcontents' : d === 'referencias' || d === 'bibliografía' ? '@@BIBLIOGRAFIA@@' : '% ' + m[1], l.n);
        i++; continue;
      }
      // títulos
      if ((m = t.match(/^\s*(#{1,5})(\*?)\s+(.+?)\s*$/))) {
        const { pie: tit, id: ident } = pieYops(m[3]);
        const niv = m[1].length - 1, x = linea(tit, ctx);
        const lab = id('sec', ident, tit);
        ctx.indice.push({ nivel: m[1].length, titulo: tit, linea: l.n, id: lab });
        if (tex.length && tex[tex.length - 1] !== '') out('', l.n);
        out(`\\${NIV[niv]}${m[2]}{${x}}` + (m[2] ? (niv < 2 ? `\\addcontentsline{toc}{${NIV[niv]}}{${x}}` : '') : `\\label{${lab}}`), l.n);
        i++; continue;
      }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(t)) { out(ctx.externo ? '\\par\\noindent\\hrulefill\\par' : '\\separador', l.n); i++; continue; }
      // ::: bloque
      if (!RE_CIERRA.test(t) && (m = t.match(RE_ABRE))) {
        let d = 1, k = i + 1, cod = false;
        for (; k < L.length; k++) { if (/^\s*```/.test(L[k].t)) cod = !cod; if (cod) continue; if (RE_CIERRA.test(L[k].t)) { if (--d === 0) break; } else if (RE_ABRE.test(L[k].t)) d++; }
        if (k >= L.length) ctx.avisos.push(`${say('Line¦2')} ${l.n + 1}: ${say('the block “')}:::${m[1]}${say('” is not closed with :::')}`);
        contenedor(m[1], m[2], L.slice(i + 1, k), l.n, (L[k] || L[L.length - 1]).n);
        i = k + 1; continue;
      }
      if (RE_CIERRA.test(t)) { i++; continue; }
      // fotos
      if (RE_FOTO.test(t)) { let k = i; while (k < L.length && RE_FOTO.test(L[k].t)) k++; fotos(L.slice(i, k)); i = k; continue; }
      // tablas (pie «Tabla: …» justo encima o debajo)
      const esPie = (x) => /^\s*Tabla\s*:/i.test(x || '');
      if (esFila(t) || (esPie(t) && esFila(L[i + 1]?.t || ''))) {
        let info = { pie: '', id: '', ops: [] }, a = i;
        const leePie = (x) => ({ ...pieYops(x.t.replace(/^\s*Tabla\s*:\s*/i, '')), n: x.n });
        if (esPie(t)) { info = leePie(l); a++; }
        let k = a; while (k < L.length && esFila(L[k].t)) k++;
        const g = L.slice(a, k);
        if (!info.pie && k < L.length && esPie(L[k].t) && !esFila(L[k + 1]?.t || '')) { info = { ...leePie(L[k]), n: undefined }; k++; }
        tabla(g, info); i = k; continue;
      }
      // listas
      if (RE_LISTA.test(t)) {
        const base = t.match(/^\s*/)[0].length, num = /^\s*\d/.test(t); let k = i + 1;
        for (; k < L.length; k++) {
          const x = L[k].t;
          if (!x.trim()) { const y = L[k + 1]?.t || ''; if (/^\s{2,}\S/.test(y) || (RE_LISTA.test(y) && y.match(/^\s*/)[0].length >= base && /^\s*\d/.test(y) === num)) continue; break; }
          const s = x.match(/^\s*/)[0].length;
          if (RE_LISTA.test(x)) { if (s < base || (s <= base + 1 && /^\s*\d/.test(x) !== num)) break; continue; }
          if (s <= base && /^\s*(#{1,5}\*?\s|:::|\||!\[|```|\$\$|>|%|\\begin)/.test(x)) break;
        }
        lista(L.slice(i, k)); i = k; continue;
      }
      // citas y recuadros
      if (/^\s*>/.test(t)) {
        let k = i; while (k < L.length && /^\s*>/.test(L[k].t)) k++;
        out('\\begin{quote}', l.n); ctx.dentro++; bloques(L.slice(i, k).map((x) => ({ t: x.t.replace(/^\s*>\s?/, ''), n: x.n }))); ctx.dentro--; out('\\end{quote}', L[k - 1].n); i = k; continue;
      }
      if ((m = t.match(/^\s*!!\s*(.+)$/))) { ctx.cajas.add('resultado'); out('\\begin{resultado}', l.n); ctx.dentro++; bloques([{ t: m[1], n: l.n }]); ctx.dentro--; out('\\end{resultado}', l.n); i++; continue; }
      // párrafo
      let k = i + 1;
      while (k < L.length && !vacia(L[k]) && !/^\s*(#{1,5}\*?\s|:::|```|~~~|\$\$|>|%|!\[|!!\s|\\begin|\\\[|([-*_])(\s*\2){2,}\s*$)/.test(L[k].t) && !esFila(L[k].t) && !RE_LISTA.test(L[k].t) && !(esPie(L[k].t) && esFila(L[k + 1]?.t || ''))) k++;
      parrafo(L.slice(i, k)); i = k;
    }
  }
  const txt = String(texto).replace(/\r/g, '');
  bloques(txt.split('\n').map((t, n) => ({ t, n: n + (opts.desde || 0) })));
  while (tex.length && tex[tex.length - 1] === '') { tex.pop(); mapa.pop(); }
  for (const r of ctx.refs) if (/^(sec|fig|tab|eq|alg|ej):/.test(r) && !ctx.ids.has(r) && !txt.includes(`\\label{${r}}`)) ctx.avisos.push(`@${r} ${say('points to nothing: there is no element with that name')}`);
  return { tex: tex.join('\n'), mapa, citas: [...ctx.citas].filter(Boolean), fotos: ctx.fotos, avisos: [...new Set(ctx.avisos)], indice: ctx.indice, ids: [...ctx.ids], cajas: [...ctx.cajas] };
}
// símbolos que «listings» sabe pintar (literate en reportario.sty)
const ENLST = new Set('→←≤≥≠∈∞×−αβγδεθλμπσφω∀∃∧∨¬✓└├│─'.split(''));

/* ---------------------------------------------------------
   Letras (paquetes de TeX) y otras opciones
   --------------------------------------------------------- */
const MA = '\n\\usepackage[italic]{mathastext}';   // las fórmulas, con la letra del texto
const LETRAS = {
  '': { nombre: say('That of the template¦2'), css: 'inherit' },
  palatino: { nombre: 'Palatino', css: '"TeX Gyre Pagella", "Palatino Linotype", serif', tex: '\\usepackage{mathpazo}' },
  times: { nombre: 'Times', css: '"TeX Gyre Termes", "Times New Roman", serif', tex: '\\let\\Bbbk\\relax\n\\usepackage{stix2}' },
  latinmodern: { nombre: say('Latin Modern (classic LaTeX)'), css: '"Latin Modern Roman", "LM Roman 10", serif', tex: '\\usepackage{lmodern}\n\\renewcommand{\\rmdefault}{lmr}\\renewcommand{\\sfdefault}{lmss}' },
  libertinus: { nombre: 'Libertinus', css: '"Libertinus Serif", serif', tex: '\\usepackage{libertinus}\n\\usepackage{libertinust1math}' },
  charter: { nombre: 'Charter', css: 'XCharter, Charter, serif', tex: '\\usepackage{XCharter}' + MA },
  garamond: { nombre: 'EB Garamond', css: '"EB Garamond", serif', tex: '\\usepackage{ebgaramond}' + MA },
  cormorant: { nombre: 'Cormorant Garamond', css: '"Cormorant Garamond", serif', tex: '\\usepackage{CormorantGaramond}' + MA },
  cochineal: { nombre: 'Cochineal (Crimson)', css: '"Crimson Text", Cochineal, serif', tex: '\\usepackage{cochineal}' + MA },
  sourceserif: { nombre: 'Source Serif', css: '"Source Serif 4", "Source Serif Pro", serif', tex: '\\usepackage[default]{sourceserifpro}' + MA },
  merriweather: { nombre: 'Merriweather', css: 'Merriweather, serif', tex: '\\usepackage{merriweather}' + MA },
  plexserif: { nombre: 'IBM Plex Serif', css: '"IBM Plex Serif", serif', tex: '\\usepackage{plex-serif}' + MA },
  alegreya: { nombre: 'Alegreya', css: 'Alegreya, serif', tex: '\\usepackage{Alegreya}' + MA },
  bookman: { nombre: 'Bookman', css: '"TeX Gyre Bonum", serif', tex: '\\usepackage{bookman}' + MA },
  sourcesans: { nombre: 'Source Sans', css: '"Source Sans 3", "Source Sans Pro", sans-serif', sans: 1, tex: '\\usepackage[default]{sourcesanspro}' },
  fira: { nombre: 'Fira Sans', css: '"Fira Sans", sans-serif', sans: 1, tex: '\\usepackage[sfdefault,lining]{FiraSans}' },
  roboto: { nombre: 'Roboto', css: 'Roboto, sans-serif', sans: 1, tex: '\\usepackage[sfdefault]{roboto}' },
  plexsans: { nombre: 'IBM Plex Sans', css: '"IBM Plex Sans", sans-serif', sans: 1, tex: '\\usepackage[sfdefault]{plex-sans}' },
  opensans: { nombre: 'Open Sans', css: '"Open Sans", sans-serif', sans: 1, tex: '\\usepackage[default]{opensans}' },
  lato: { nombre: 'Lato', css: 'Lato, sans-serif', sans: 1, tex: '\\usepackage[default]{lato}' },
  nunito: { nombre: 'Nunito', css: 'Nunito, sans-serif', sans: 1, tex: '\\usepackage[mainfont,lining]{nunito}' },
  alegreyasans: { nombre: 'Alegreya Sans', css: '"Alegreya Sans", sans-serif', sans: 1, tex: '\\usepackage[sfdefault]{AlegreyaSans}' },
  montserrat: { nombre: 'Montserrat', css: 'Montserrat, sans-serif', sans: 1, tex: '\\usepackage[defaultfam]{montserrat}' },
};
for (const k in LETRAS) if (LETRAS[k].sans) LETRAS[k].tex += '\n\\usepackage[italic]{mathastext}';
const MARGENES = { '': say('Those of the template'), estrechos: say('Narrow'), normales: say('Normal'), amplios: say('Wide') };
const MARG_TEX = { estrechos: '\\geometry{top=1.9cm,bottom=1.8cm,left=1.6cm,right=1.6cm}', normales: '\\geometry{top=2.5cm,bottom=2.4cm,left=2.4cm,right=2.4cm}', amplios: '\\geometry{top=3cm,bottom=3cm,left=3.4cm,right=3.4cm}' };
const CITAS = { ieee: 'IEEE [1]', numeric: say('Numeric [1]'), authoryear: say('Author and year'), alphabetic: say('Alphabetic [Ric10]') };

/* ---------- Paletas: 5 papeles ---------- */
const PAPELES = ['principal', 'secundario', 'claro', 'gris', 'fondo'];
const P = (nombre, principal, secundario, claro, gris, fondo) => ({ nombre, principal, secundario, claro, gris, fondo });
const PALETAS = [
  P(say('Blue and maroon'), '#0B2545', '#7B1E3A', '#8DB9E0', '#5A6772', '#EDF4FB'),
  P(say('Ink'), '#1A1A1A', '#444444', '#BDBDBD', '#6B6B6B', '#F4F4F4'), P(say('Forest'), '#1F3D2B', '#A4632A', '#A9C5A0', '#5E6A60', '#F0F5EE'),
  P(say('Terracotta'), '#5B2A1E', '#C2643A', '#EBB99A', '#75675F', '#FBF3EC'), P(say('Lavender'), '#3B2E5A', '#8A5FB0', '#CDBBE6', '#6A6578', '#F5F1FA'),
  P(say('Ocean'), '#0F3D4C', '#E07A5F', '#81B8C4', '#58696F', '#EDF6F7'), P(say('Plum'), '#4A1942', '#B5476B', '#E2A9C0', '#6F6070', '#FAF0F5'),
  P(say('Mustard'), '#33312E', '#B57F11', '#EBCB7B', '#6C675F', '#FBF6E8'), P(say('Mint'), '#14453D', '#2A9D7C', '#A5DCCB', '#5C6E69', '#EDF8F4'),
  P(say('Cherry'), '#2B2D42', '#C1121F', '#F2A7A7', '#666A7A', '#FBF1F1'), P(say('Blackboard'), '#22303C', '#4F7CAC', '#A9C4DE', '#64707A', '#F0F4F8'),
  P(say('Sage'), '#38483E', '#7A8F5A', '#C6D1B0', '#68706A', '#F4F6EF'), P(say('Pale pink'), '#5A3A45', '#C9748F', '#F0C6D2', '#786A70', '#FCF4F6'),
  P(say('Midnight'), '#10143A', '#5B5FEF', '#B4B8F8', '#5F6380', '#F1F2FE'), P(say('Coffee'), '#3E2C23', '#8C5E3C', '#D9BFA5', '#6F645C', '#F8F3EE'),
  P(say('Sunset'), '#472443', '#D9622B', '#F6BE8B', '#74656F', '#FDF4EC'), P(say('Aquamarine'), '#0A3D62', '#1B9AAA', '#9ADBE0', '#5B6B78', '#EDF8F9'),
];
const hex = (c) => String(c || '').replace('#', '').toUpperCase();

/* ---------------------------------------------------------
   Documento completo: rellena los @@HUECOS@@ de la plantilla
   --------------------------------------------------------- */
const si = (v) => /^(si|sí|true|1|yes)$/i.test(String(v ?? ''));
function opcion(meta, pl, k, def) { return meta[k] ?? pl.defecto?.[k] ?? def; }
function paletaDe(meta, pl) { const p = {}; for (const r of PAPELES) p[r] = meta['color-' + r] || pl.paleta?.[r] || PALETAS[0][r]; return p; }
// pl: { …plantilla.json, tex: contenido de plantilla.tex }
function documento(meta, cuerpo, pl, opts = {}) {
  const columnas = +opcion(meta, pl, 'columnas', 1) === 2 ? 2 : 1;
  const r = traducir(cuerpo, { columnas, capitulos: pl.capitulos, tablas: opcion(meta, pl, 'tablas', 'limpia'), fijas: opcion(meta, pl, 'flotantes', 'auto') === 'aqui', numerar: si(opcion(meta, pl, 'numerar-ecuaciones', 'no')), claves: opts.claves, ratio: opts.ratio });
  const T = (k, d = '') => { const c = { citas: new Set(), refs: new Set(), fotos: [], avisos: [], claves: new Set(opts.claves || []) }; const x = linea(String(meta[k] || d), c); c.citas.forEach((y) => r.citas.includes(y) || r.citas.push(y)); return x; };
  const port = opcion(meta, pl, 'portada', 'cabecera'), aut = autores(meta.autores);
  const cols = pl.colores || {}, p = paletaDe(meta, pl);
  const color = [];
  for (const x of PAPELES) { color.push(`\\definecolor{r${x}}{HTML}{${hex(p[x])}}`); if (cols[x] && cols[x] !== 'r' + x && (meta['color-' + x] || !pl.importada)) color.push(`\\definecolor{${cols[x]}}{HTML}{${hex(p[x])}}`); }
  for (const [k, v] of Object.entries(meta)) if (k.startsWith('color:')) color.push(`\\definecolor{${k.slice(6)}}{HTML}{${hex(v)}}`);
  const ajustes = [MARG_TEX[meta.margenes], +meta.interlineado > 0 && +meta.interlineado !== 1 ? `\\linespread{${+meta.interlineado}}\\selectfont` : '', meta['numerar-secciones'] === 'no' ? '\\setcounter{secnumdepth}{0}' : ''].filter(Boolean).join('\n');
  const cita = CITAS[meta.citas] ? meta.citas : 'ieee';
  const conBib = r.citas.length > 0 || si(meta['todas-las-referencias']);
  const v = {
    TAMANO: opcion(meta, pl, 'tamano', ''), CLASE: pl.clase || (pl.capitulos ? 'report' : 'article'), COLUMNAS: (pl.opcionColumnas || { 1: '', 2: 'twocolumn' })[columnas] ?? '',
    IDIOMA: opcion(meta, pl, 'idioma', 'es') === 'en' ? 'english' : 'spanish',
    COLORES: color.join('\n'), LETRA: LETRAS[meta.letra]?.tex || '', AJUSTES: ajustes,
    TITULO: T('titulo', 'Sin título'), SUBTITULO: T('subtitulo'), ASIGNATURA: T('asignatura'), TIPO: T('tipo'), CURSO: T('curso'), FECHA: T('fecha', '\\today'), PROGRAMA: T('programa'), UNIVERSIDAD: T('universidad'), ESCUELA: T('escuela'),
    LOGO: meta.logo ? rutaTex(meta.logo) : '', PALABRAS: T('palabras-clave'), RESUMEN: T('resumen'),
    AUTORES: aut.map((a) => (pl.autorTex || '\\autor{#1}{#2}').replace('#1', linea(a.nombre, vacioCtx())).replace('#2', linea(a.nia, vacioCtx()))).join('\n'),
    AUTORESY: aut.map((a) => linea(a.nombre, vacioCtx())).join(' \\and '), AUTORESCOMA: aut.map((a) => linea(a.nombre, vacioCtx()) + (a.nia ? ` (${linea(a.nia, vacioCtx())})` : '')).join(', '),
    PREAMBULO: (conBib && !/biblatex|\\bibliography/.test(pl.tex) ? `\\usepackage[autostyle=false,style=english]{csquotes}\n\\usepackage[style=${cita},backend=bibtex]{biblatex}\n\\addbibresource{referencias.bib}\n` : '') + (opts.preambulo ? '\\input{preambulo}' : ''),
    PORTADA: (pl.portada || { completa: '\\rhazportada', cabecera: '\\rhazcabecera', no: '' })[port] ?? '',
    INDICE: si(opcion(meta, pl, 'indice', 'no')) ? (pl.indiceTex || '\\rhazindice') : '',
    BIBLIOGRAFIA: conBib && !/@@BIBLIOGRAFIA@@/.test(r.tex) ? (si(meta['todas-las-referencias']) ? '\\nocite{*}\n' : '') + (pl.bibliografiaTex || '\\printbibliography') : '',
    CONTRAPORTADA: si(opcion(meta, pl, 'contraportada', 'no')) ? (pl.contraportadaTex || '\\rhazcontraportada') : '',
  };
  v.PREAMBULO = v.PREAMBULO.trim();
  const cuerpoTex = r.tex.replace('@@BIBLIOGRAFIA@@', conBib ? '\\printbibliography' : '');
  const lt = [], mapa = [];
  for (const l of pl.tex.replace(/\r/g, '').replace(/\n+$/, '').split('\n')) {
    if (l.trim() === '@@CUERPO@@') { cuerpoTex.split('\n').forEach((x, i) => { lt.push(x); mapa.push(r.mapa[i] ?? -1); }); continue; }
    const hs = [...l.matchAll(/@@([A-Z]+)@@/g)].map((m) => m[1]);
    if (hs.length && !/\\documentclass/.test(l) && hs.every((h) => !v[h])) continue;
    l.replace(/@@([A-Z]+)@@/g, (_, h) => v[h] ?? '').split('\n').forEach((x) => { lt.push(x); mapa.push(-1); });
  }
  return { ...r, tex: lt.join('\n') + '\n', mapa, columnas };
}
const vacioCtx = () => ({ citas: new Set(), refs: new Set(), fotos: [], avisos: [], claves: new Set() });
// línea del .tex → línea del texto (la más cercana por encima) y al revés
function aTexto(mapa, l) { for (let i = Math.min(l, mapa.length - 1); i >= 0; i--) if (mapa[i] >= 0) return mapa[i]; return 0; }
function aTex(mapa, n) { let m = -1, d = 1e9; mapa.forEach((x, i) => { if (x < 0) return; const k = x <= n ? (n - x) * 2 : (x - n) * 2 + 1; if (k < d) { d = k; m = i; } }); return m; }

/* ---------------------------------------------------------
   Archivos .tex: índice, figuras, colores, columnas, importar como plantilla
   --------------------------------------------------------- */
function indiceTex(txt) {
  const out = [], N = { part: 1, chapter: 1, section: 1, subsection: 2, subsubsection: 3, paragraph: 4 };
  txt.split('\n').forEach((l, n) => { const m = l.match(/^[^%]*?\\(part|chapter|section|subsection|subsubsection|paragraph)\*?(?:\[[^\]]*\])?\{/); if (m) { const a = m[0].length - 1, f = grupo(l, a); out.push({ nivel: N[m[1]], titulo: l.slice(a + 1, f > 0 ? f - 1 : undefined).replace(/\\\w+\*?|[{}]/g, ''), linea: n }); } });
  return out;
}
function coloresTex(txt) {   // [{ nombre, hex, ini, fin }]
  const out = [];
  for (const m of txt.matchAll(/^([^%\n]*?)\\definecolor\{([^}]+)\}\{(HTML|rgb|RGB|gray)\}\{([^}]+)\}/gm)) {
    const v = m[4].split(',').map(Number); let h;
    if (m[3] === 'HTML') h = '#' + m[4].trim().toUpperCase(); else if (m[3] === 'gray') h = '#' + Math.round(v[0] * 255).toString(16).padStart(2, '0').repeat(3); else h = '#' + v.map((x) => Math.round(m[3] === 'rgb' ? x * 255 : x).toString(16).padStart(2, '0')).join('').toUpperCase();
    if (/^#[0-9A-F]{6}$/i.test(h)) out.push({ nombre: m[2], hex: h, ini: m.index + m[1].length, fin: m.index + m[0].length });
  }
  return out;
}
const ponerColor = (txt, nombre, h) => { const c = coloresTex(txt).filter((x) => x.nombre === nombre).pop(); return c ? txt.slice(0, c.ini) + `\\definecolor{${nombre}}{HTML}{${hex(h)}}` + txt.slice(c.fin) : txt; };
const RE_CLASE = /^([^%\n]*)\\documentclass\s*(?:\[([^\]]*)\])?\s*\{([^}]+)\}/m;
function columnasTex(txt) { const m = txt.match(RE_CLASE); return !m ? 0 : /\b(twocolumn|doscolumnas)\b/.test(m[2] || '') ? 2 : 1; }
function ponerColumnas(txt, n, tieneDos) {
  return txt.replace(RE_CLASE, (_, a, ops = '', cl) => {
    let o = ops.split(',').map((x) => x.trim()).filter(Boolean).filter((x) => !/^(twocolumn|doscolumnas|onecolumn|unacolumna)$/.test(x));
    if (n === 2) o.push(tieneDos ? 'doscolumnas' : 'twocolumn');
    return `${a}\\documentclass${o.length ? `[${o.join(',')}]` : ''}{${cl}}`;
  });
}
function figurasTex(txt) {   // cada \includegraphics con su entorno
  const out = [];
  for (const m of txt.matchAll(/\\includegraphics\s*(?:\[([^\]]*)\])?\s*\{([^}]+)\}/g)) {
    const ls = txt.lastIndexOf('\n', m.index) + 1;
    if (/(^|[^\\])%/.test(txt.slice(ls, m.index))) continue;
    let ini = m.index, fin = m.index + m[0].length, env = '';
    for (const e of ['figure*', 'figure', 'wrapfigure', 'center']) {
      const a = txt.lastIndexOf(`\\begin{${e}}`, m.index), c = txt.lastIndexOf(`\\end{${e}}`, m.index), f = txt.indexOf(`\\end{${e}}`, m.index);
      if (a >= 0 && a > c && f > 0) { env = e; ini = a; fin = f + `\\end{${e}}`.length; break; }
    }
    const b = txt.slice(ini, fin), cp = b.indexOf('\\caption');
    let pie = null; if (cp >= 0) { const x = b.indexOf('{', cp), f = grupo(b, x); if (f > 0) pie = { ini: ini + x + 1, fin: ini + f - 1, t: b.slice(x + 1, f - 1) }; }
    const w = (m[1] || '').match(/(?:^|,)\s*width\s*=\s*([\d.]*)\s*\\(linewidth|textwidth|columnwidth|hsize)/);
    out.push({ ruta: m[2], ops: m[1] || '', ig: m.index, igFin: m.index + m[0].length, ini, fin, env, pie, solas: b.split('\\includegraphics').length === 2, ancho: w ? Math.round((w[1] === '' ? 1 : +w[1]) * 100) : 0, unidad: w ? w[2] : 'linewidth', linea: txt.slice(0, m.index).split('\n').length - 1 });
  }
  return out;
}
function ponerAnchoTex(txt, f, pct) {
  const val = `width=${pct === 100 ? '' : pct / 100}\\${f.unidad}`;
  let ops = f.ops.split(/,(?![^{]*\})/).map((x) => x.trim()).filter(Boolean).filter((x) => !/^(width|scale)\s*=/.test(x));
  ops.unshift(val);
  return txt.slice(0, f.ig) + `\\includegraphics[${ops.join(',')}]{${f.ruta}}` + txt.slice(f.igFin);
}
// .tex cualquiera → plantilla con huecos @@…@@
function comoPlantilla(tex) {
  tex = tex.replace(/\r/g, '');
  const d = tex.indexOf('\\begin{document}'), f = tex.lastIndexOf('\\end{document}');
  if (d < 0) throw new Error(say("That .tex has no \\begin{document}: choose the main file of the template"));
  let pre = tex.slice(0, d), cu = tex.slice(d + 16, f < 0 ? undefined : f);
  const ejemplo = cu;
  let autorPropio = false;
  const campo = (s, orden, hueco) => {   // sustituye el argumento de \orden{…} (la 1.ª sin comentar)
    const m = new RegExp(`^([^%\\n]*)\\\\${orden}\\s*(\\[[^\\]]*\\])?\\s*\\{`, 'm').exec(s); if (!m) return s;
    const a = m.index + m[0].length - 1, z = grupo(s, a); return z < 0 ? s : s.slice(0, a) + `{${hueco}}` + s.slice(z);
  };
  const campos = (s) => {
    for (const [o, h] of [['titulo', 'TITULO'], ['title', 'TITULO'], ['subtitulo', 'SUBTITULO'], ['subtitle', 'SUBTITULO'], ['asignatura', 'ASIGNATURA'], ['tipo', 'TIPO'], ['curso', 'CURSO'], ['fecha', 'FECHA'], ['date', 'FECHA'], ['programa', 'PROGRAMA'], ['universidad', 'UNIVERSIDAD'], ['escuela', 'ESCUELA'], ['author', 'AUTORESY'], ['keywords', 'PALABRAS'], ['course', 'ASIGNATURA']]) if (!new RegExp(`\\\\(?:re)?newcommand\\*?\\{?\\\\${o}\\b`).test(s)) s = campo(s, o, `@@${h}@@`);
    // \autor{Nombre}{NIA} repetidos
    if (/^[^%\n]*\\autor\s*\{/m.test(s) && !/newcommand\*?\{?\\autor\b/.test(s)) { autorPropio = true; let puesto = false; s = s.split('\n').flatMap((l) => (/^\s*\\autor\s*\{/.test(l) ? (puesto ? [] : ((puesto = true), ['@@AUTORES@@'])) : [l])).join('\n'); }
    return s;
  };
  pre = campos(pre);
  const usaBib = /\\bibliography\{|\\addbibresource/.test(tex);
  pre = pre.replace(/\\addbibresource\{[^}]*\}/, '\\addbibresource{referencias.bib}').replace(RE_CLASE, (_, a, ops = '', cl) => {
    const o = ops.split(',').map((x) => x.trim()).filter(Boolean).filter((x) => !/^(twocolumn|doscolumnas|onecolumn|unacolumna)$/.test(x));
    return `${a}\\documentclass[${[...o, '@@COLUMNAS@@'].join(',')}]{${cl}}`;
  });
  // cabeza del cuerpo: todo lo de antes de la primera sección que sea «de portada»
  const sec = cu.search(/^[^%\n]*\\(section|chapter|part)\b/m);
  let cab = sec >= 0 ? cu.slice(0, sec) : '';
  const ab = cab.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/);
  const HUECO = '\u0002';
  if (ab) cab = cab.replace(ab[0], HUECO);
  if (sec < 0) { const m = cu.match(/[\s\S]*\\(maketitle|makecabecera|makeportada|tableofcontents)\b/); cab = m ? m[0] + '\n' : ''; }
  cab = campos(cab).replace(HUECO, () => { const k = ab[1].match(/\\(keywords|palabrasclave)\{/); return `\\begin{abstract}@@RESUMEN@@${k ? ` \\${k[1]}{@@PALABRAS@@}` : ''}\\end{abstract}`; });
  const cola = [];
  for (const l of cu.slice(Math.max(0, sec)).split('\n')) if (/^\s*\\(bibliographystyle|makecontraportada|backmatter)\b/.test(l)) cola.push(l); else if (/^\s*\\bibliography\{/.test(l)) cola.push('\\bibliography{referencias}'); else if (/^\s*\\printbibliography/.test(l)) cola.push(l);
  pre = pre.replace(/\s+$/, '') + '\n';
  const res = `${pre}\\usepackage{reportario} % cajas, tablas y código del Reportario (solo define lo que falte)\n@@COLORES@@\n@@LETRA@@\n@@AJUSTES@@\n@@PREAMBULO@@\n\\begin{document}\n${cab.replace(/^\s*\n/, '').replace(/\s+$/, '')}\n@@CUERPO@@\n\n${cola.join('\n')}${usaBib ? '' : '\n@@BIBLIOGRAFIA@@'}\n\\end{document}\n`;
  return { tex: res.replace(/\n{3,}/g, '\n\n'), ejemplo, autorPropio, usaBib };
}
// colores sueltos de una plantilla → papeles de la paleta (por nombre conocido o por luminosidad y viveza)
const CONOCIDOS = { principal: ['rprincipal', 'uc3mazul'], secundario: ['rsecundario', 'uc3mgranate'], claro: ['rclaro', 'uc3mcian'], gris: ['rgris', 'uc3mgris'], fondo: ['rfondo', 'uc3mfondo'] };
function papeles(cs) {
  const r = {}, q = cs.map((c) => { const [x, y, z] = [1, 3, 5].map((k) => parseInt(c.hex.slice(k, k + 2), 16) / 255); return { ...c, L: 0.2126 * x + 0.7152 * y + 0.0722 * z, C: Math.max(x, y, z) - Math.min(x, y, z) }; });
  for (const k of PAPELES) { const i = q.findIndex((c) => CONOCIDOS[k].includes(c.nombre)); if (i >= 0) r[k] = q.splice(i, 1)[0]; }
  if (Object.keys(r).length >= 3) return r;
  const toma = (k, f, ok) => { if (r[k]) return; const v = q.filter(ok).sort(f)[0]; if (v) { r[k] = v; q.splice(q.indexOf(v), 1); } };
  toma('fondo', (a, b) => b.L - a.L, (x) => x.L > 0.85); toma('principal', (a, b) => a.L - b.L, (x) => x.L < 0.55); toma('secundario', (a, b) => b.C - a.C, (x) => x.C > 0.15); toma('claro', (a, b) => b.C - a.C, (x) => x.C > 0.1); toma('gris', (a, b) => a.C - b.C, (x) => x.C < 0.2);
  return r;
}
// ---------- tabular de un .tex → modelo editable (conserva reglas, espacios y órdenes entre filas) ----------
function tabularEn(txt, pos) {
  let mejor = null;
  for (const m of txt.matchAll(/\\begin\{(tabularx|tabular\*?|longtable|tabulary)\}/g)) {
    if (m.index > pos) break; const ci = `\\end{${m[1]}}`, f = txt.indexOf(ci, m.index); if (f < 0 || f + ci.length < pos) continue; mejor = { env: m[1], ini: m.index, i: m.index + m[0].length, f, fin: f + ci.length };
  }
  if (!mejor) return null; let { i } = mejor; const salta = () => { while (/\s/.test(txt[i])) i++; };
  if (/tabularx|tabular\*|tabulary/.test(mejor.env)) { salta(); i = grupo(txt, i); } salta(); if (txt[i] === '[') i = grupo(txt, i, '[', ']'); salta(); if (txt[i] !== '{' || i < 0) return null;
  const e = grupo(txt, i), spec = txt.slice(i + 1, e - 1), cu = txt.slice(e, mejor.f);
  // columnas de la especificación: cada una con lo que lleva pegado delante (|, @{}, >{…})
  const cols = []; let pre = '', k = 0;
  while (k < spec.length) { const c = spec[k]; if ('>@!<'.includes(c)) { const z = grupo(spec, spec.indexOf('{', k)); if (z < 0) return null; if (c === '<' && cols.length && !pre) cols[cols.length - 1].post += spec.slice(k, z); else pre += spec.slice(k, z); k = z; } else if (c === '|' || /\s/.test(c)) { pre += c; k++; } else if (c === '*') return null; else if (/[a-zA-Z]/.test(c)) { let t = c; k++; if (spec[k] === '{') { const z = grupo(spec, k); t += spec.slice(k, z); k = z; } else if (spec[k] === '[') { const z = grupo(spec, k, '[', ']'); t += spec.slice(k, z); k = z; } cols.push({ pre, t, post: '' }); pre = ''; } else return null; }
  const cola = pre, filas = []; let ant = '', cel = [''], d = 0;
  const RE_R = /^\s*(?:%[^\n]*\n|\\(?:toprule|midrule|bottomrule|hline|endhead|endfirsthead|endfoot|endlastfoot|addlinespace|tabularnewline)(?![a-zA-Z])(?:\[[^\]]*\])?|\\(?:cmidrule|cline)(?:\([^)]*\))?\{[^}]*\}|\\(?:specialrule)(?:\{[^}]*\}){3}|\\rowcolor(?:\[[^\]]*\])?\{[^}]*\})/;
  let q = 0; const reglas = () => { let m; while ((m = cu.slice(q).match(RE_R))) { ant += m[0]; q += m[0].length; } }; reglas();
  for (; q < cu.length; q++) {
    const c = cu[q];
    if (c === '\\' && cu[q + 1] === '\\' && d === 0) { let post = '\\\\'; q += 2; if (cu[q] === '*') { post += '*'; q++; } const o = cu.slice(q).match(/^\s*\[[\d.\s]*(?:pt|em|ex|cm|mm|\\\w+)\s*\]/); if (o) { post += o[0].trim(); q += o[0].length; } filas.push({ ant, cel, post }); ant = ''; cel = ['']; reglas(); q--; continue; }
    if (c === '\\') { cel[cel.length - 1] += c + (cu[q + 1] ?? ''); q++; continue; }
    if (c === '%') { const z = cu.indexOf('\n', q); q = z < 0 ? cu.length : z; cel[cel.length - 1] += ' '; continue; }
    if (c === '{') d++; else if (c === '}') d--; if (c === '&' && d === 0) { cel.push(''); continue; } cel[cel.length - 1] += c;
  }
  let fin = ant; if (cel.some((x) => x.trim())) { filas.push({ ant, cel, post: '' }); fin = ''; }
  const n = cols.length, out = [];
  for (const f of filas) { const r = []; for (const x of f.cel) { const t = x.replace(/\s+/g, ' ').trim(); r.push(t); const m = t.match(/^\\multicolumn\{(\d+)\}/); if (m) for (let j = 1; j < +m[1]; j++) r.push('<'); } if (r.length > n) return null; while (r.length < n) r.push(''); out.push({ ...f, cel: r }); }
  const sang = (txt.slice(txt.lastIndexOf('\n', mejor.ini) + 1, mejor.ini).match(/^\s*/) || [''])[0];
  return { ...mejor, specIni: i + 1, specFin: e - 1, cols, cola, filas: out, resto: fin, n, sang };
}
// t: lo que devolvió tabularEn; g: { filas:[[…]], al:[l|c|r], de:[índice de fila original | -1], deCol:[índice de columna original | -1] }
function tabularTex(txt, t, g) {
  const letra = (o, a) => (/^[lcr]$/.test(o.t) ? { ...o, t: a } : o), cols = g.al.map((a, j) => (g.deCol[j] >= 0 ? letra(t.cols[g.deCol[j]], a) : { pre: '', t: a, post: '' }));
  if (t.cols[0]?.pre && g.deCol[0] !== 0) { cols.forEach((c, j) => { if (g.deCol[j] === 0) c.pre = ''; }); cols[0] = { ...cols[0], pre: t.cols[0].pre }; }
  const spec = cols.map((c) => c.pre + c.t + c.post).join('') + t.cola, S = t.sang + '  ', usadas = new Set(); let o = '\n';
  const lim = (x) => x.split('\n').map((y) => y.trim()).filter(Boolean).map((y) => S + y + '\n').join('');
  g.filas.forEach((r, i) => { const f = t.filas[g.de[i]]; if (f && !usadas.has(f)) { usadas.add(f); o += lim(f.ant); } const post = f?.post || '\\\\'; o += S + r.filter((x) => x !== '<').join(' & ') + ' ' + post + '\n'; });
  t.filas.forEach((f) => { if (!usadas.has(f) && /\\(toprule|bottomrule)/.test(f.ant) && !o.includes(f.ant.trim())) o = '\n' + lim(f.ant) + o.slice(1); });
  o += lim(t.resto) + t.sang; const e = t.specFin + 1;
  return txt.slice(0, t.specIni) + spec + txt.slice(t.specFin, e) + o + txt.slice(t.f);
}
// qué paquetes hacen falta para un trozo que se mete en un .tex ajeno
const PAQ = [[/\\includegraphics/, 'graphicx'], [/\\(toprule|midrule|specialrule)/, 'booktabs'], [/\\begin\{tabularx\}/, 'tabularx'], [/\\multirow/, 'multirow'], [/\\begin\{adjustbox\}/, 'adjustbox'], [/\\begin\{lstlisting\}/, 'listings'], [/\\begin\{wrapfigure\}/, 'wrapfig'], [/\[H\]/, 'float'], [/\\(rowcolor|cellcolor)/, 'colortbl'], [/\\begin\{(aligned|align|gather)|\\text\{/, 'amsmath'], [/\\(square|boxtimes|mathbb)/, 'amssymb'], [/\\begin\{multicols\}/, 'multicol'], [/\\(href|url|autoref)\b/, 'hyperref']];
function paquetes(trozo, todo) {
  const hay = new Set([...todo.matchAll(/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/g)].flatMap((m) => m[1].split(',').map((x) => x.trim())));
  return PAQ.filter(([re, p]) => re.test(trozo) && !hay.has(p)).map(([, p]) => p);
}
const clavesBib = (t) => [...String(t).matchAll(/^\s*@(\w+)\s*\{\s*([^,\s]+)\s*,/gm)].filter((m) => !/^(comment|string|preamble)$/i.test(m[1])).map((m) => m[2]);
function entradasBib(t) {
  const out = [];
  for (const m of String(t).matchAll(/^[ \t]*@(\w+)\s*\{\s*([^,\s]+)\s*,/gm)) {
    if (/^(comment|string|preamble)$/i.test(m[1])) continue;
    const a = m.index + m[0].indexOf('{'), f = grupo(t, a), b = t.slice(a, f < 0 ? undefined : f);
    const c = (k) => { const x = b.match(new RegExp(`(?:^|[\\s,])${k}\\s*=\\s*`, 'i')); if (!x) return ''; const i = x.index + x[0].length; if (b[i] === '{') return b.slice(i + 1, grupo(b, i) - 1).replace(/\\[`'^"~]\{?(\w)\}?/g, '$1').replace(/[{}]/g, ''); if (b[i] === '"') return b.slice(i + 1, b.indexOf('"', i + 1)); return (b.slice(i).match(/^\w+/) || [''])[0]; };
    out.push({ tipo: m[1].toLowerCase(), clave: m[2], autor: c('author'), titulo: c('title').replace(/\s+/g, ' '), anio: c('year') || c('date').slice(0, 4), ini: m.index, fin: f < 0 ? t.length : f });
  }
  return out;
}

return { esc, slug, leer, escribir, autores, linea: (s) => linea(s, vacioCtx()), traducir, documento, aTexto, aTex, leerFoto, escribirFoto, leerTabla, escribirTabla, celdas, esFila, esSepar, pieYops, TABLAS, CAJAS, LETRAS, MARGENES, CITAS, PAPELES, PALETAS, paletaDe, opcion, si, hex, grupo, indiceTex, coloresTex, ponerColor, columnasTex, ponerColumnas, figurasTex, ponerAnchoTex, comoPlantilla, papeles, tabularEn, tabularTex, paquetes, clavesBib, entradasBib, RE_CLASE };
});
