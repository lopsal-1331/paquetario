// Structure of non-Python files, driven by the rules in languages.json (and by the languages the user adds)
const RUNNABLE = false;

// Text with strings and comments blanked out (same length), plus the comments by line
function strip(src, lang) {
  const out = src.split(''), notes = {};
  let i = 0, line = 1;
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  const quotes = lang.body === 'parens' ? '"' : ['m', 'f90'].includes(lang.id) ? '"' : '"\'`';
  while (i < src.length) {
    if (src[i] === '\n') { line++; i++; continue; }
    if (lang.block && src.startsWith(lang.block[0], i)) {
      const e = src.indexOf(lang.block[1], i + lang.block[0].length), end = e < 0 ? src.length : e + lang.block[1].length;
      const text = src.slice(i + lang.block[0].length, e < 0 ? src.length : e), n = text.split('\n').length;
      const clean = text.split('\n').map((l) => l.replace(/^\s*\*+\s?/, '').trim()).join('\n').trim();
      for (let k = 0; k < n; k++) notes[line + k] = k ? '' : clean;
      blank(i, end); line += n - 1; i = end; continue;
    }
    if (lang.line && src.startsWith(lang.line, i) && !(lang.id === 'sh' && i && !/\s/.test(src[i - 1]))) {
      let e = src.indexOf('\n', i); if (e < 0) e = src.length;
      const text = src.slice(i + lang.line.length, e).replace(/^[\/!%#;-]+/, '').trim();
      notes[line] = /^[-=*#~_ ]*$/.test(text) ? '' : text;
      blank(i, e); i = e; continue;
    }
    if (quotes.includes(src[i])) {
      const q = src[i]; let k = i + 1;
      while (k < src.length && src[k] !== q && (q === '`' || src[k] !== '\n')) k += src[k] === '\\' ? 2 : 1;
      k = Math.min(k, src.length);
      blank(i + 1, k); line += src.slice(i, k).split('\n').length - 1;
      i = src[k] === q ? k + 1 : k; continue;
    }
    i++;
  }
  return { code: out.join(''), notes };
}

// Last line of a block that opens at line `a`
function endOf(lines, a, lang, next) {
  if (lang.body === 'next') return next;
  const [o, c] = lang.body === 'parens' ? '()' : '{}';
  let depth = 0, seen = false;
  for (let i = a; i < lines.length; i++) {
    for (const ch of lines[i]) { if (ch === o) { depth++; seen = true; } else if (ch === c) depth--; }
    if (seen && depth <= 0) return i;
    if (!seen && lang.body === 'braces' && /;\s*$/.test(lines[i])) return i;
  }
  return seen ? lines.length - 1 : a;
}

function analyzeGeneric(src, lang) {
  src = src.replace(/\r\n/g, '\n');
  const { code, notes } = strip(src, lang), lines = code.split('\n'), orig = src.split('\n');
  const rules = lang.blocks.map((b) => ({ kind: b.kind, re: new RegExp(b.re, lang.flags || '') }));
  const match = (i) => {
    for (const r of rules) {
      // titles such as «%% Section» live in a comment, so look at the original line as well
      const m = lines[i].match(r.re) || (lang.line && r.re.source.startsWith('^' + lang.line) && orig[i].match(r.re));
      if (m) return { kind: r.kind, title: m[1] };
    }
    return null;
  };
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    const m = match(i); if (!m) continue;
    let next = i + 1; while (next < lines.length && !match(next)) next++;
    const end = endOf(lines, i, lang, next - 1);
    // a declaration without body (int f();) is not a block
    if (lang.body === 'braces' && !lines.slice(i, end + 1).join('').includes('{') && !lines[i].includes('=>')) continue;
    found.push({ ...m, a: i, b: end }); i = Math.max(i, end);
  }
  const blocks = [], add = (kind, title, a, b) => {
    while (a <= b && !orig[a].trim()) a++; while (b >= a && !orig[b].trim()) b--;
    if (a > b) return;
    let top = a; while (top > 0 && notes[top] !== undefined && !lines[top - 1].trim()) top--;
    const head = []; for (let k = top; k < a; k++) if (notes[k + 1]) head.push(notes[k + 1]);
    blocks.push({ kind, title, start: top + 1, end: b + 1, code: orig.slice(top, b + 1).join('\n'), notes: head.length ? [head.join('\n')] : [],
      comments: Object.entries(notes).filter(([l, t]) => t && l > a && l <= b + 1).map(([l, t]) => ({ line: +l, text: t })) });
  };
  let at = 0;
  for (const f of [...found, { a: lines.length, last: true }]) {
    if (lines.slice(at, f.a).some((l) => /\w/.test(l))) {
      const text = lines.slice(at, f.a).join('\n'), imp = lang.import && new RegExp(lang.import, 'm' + (lang.flags || '')).test(orig.slice(at, f.a).join('\n'));
      add(imp && !blocks.length ? 'imports' : 'code', imp && !blocks.length ? 'imports' : (text.match(/[A-Za-z_]\w*/) || ['code'])[0], at, f.a - 1);
    }
    if (!f.last) { add(f.kind, f.title, f.a, f.b); at = f.b + 1; }
  }
  blocks.forEach((b, i) => Object.assign(b, { id: 'b' + i, cell: null, section: null, children: [], params: [], calls: [], uses: [], defs: [], changed: [], imports: [] }));
  const names = new Map(blocks.filter((b) => b.kind === 'function' || b.kind === 'class').map((b) => [b.title.split('::').pop(), b.id]));
  const edges = {};
  for (const b of blocks) for (const w of new Set(lines.slice(b.start - 1, b.end).join('\n').match(/[A-Za-z_][\w-]*/g) || [])) {
    const from = names.get(w); if (from && from !== b.id) (edges[from + ' ' + b.id] ||= { from, to: b.id, names: [] }).names.push(w);
  }
  const imports = lang.import ? [...src.matchAll(new RegExp(lang.import, 'gm' + (lang.flags || '')))].map((m) => m[1]) : [];
  return { kind: 'script', lang: lang.id, notes: [], sections: [], blocks, errors: [], edges: Object.values(edges), modules: imports, runnable: RUNNABLE };
}
module.exports = { analyzeGeneric };
