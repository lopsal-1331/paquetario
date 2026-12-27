// BibTeX: read, write, keys and duplicates. An imported entry keeps its key and every field it had.
const ACCENTS = { '`': '\u0300', "'": '\u0301', '^': '\u0302', '~': '\u0303', '"': '\u0308', c: '\u0327', v: '\u030c', '=': '\u0304', '.': '\u0307', u: '\u0306', H: '\u030b', k: '\u0328', r: '\u030a' };
const LETTERS = { ss: 'ß', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', o: 'ø', O: 'Ø', aa: 'å', AA: 'Å', l: 'ł', L: 'Ł', i: 'ı' };
const MONTHS = { jan: '1', feb: '2', mar: '3', apr: '4', may: '5', jun: '6', jul: '7', aug: '8', sep: '9', oct: '10', nov: '11', dec: '12' };

// Plain text of a field; formulas between $ stay as they are
function plain(s) {
  return String(s || '').split(/(\$[^$]*\$)/).map((p, i) => (i % 2 ? p : p
    .replace(/\\([`'^~"=.])\s*\{?\\?([A-Za-z])\}?/g, (_, a, l) => (l + ACCENTS[a]).normalize('NFC'))
    .replace(/\\([cvuHkr])(?:\s*\{\\?([A-Za-z])\}|\s+([A-Za-z]))/g, (_, a, l, m) => ((l || m) + ACCENTS[a]).normalize('NFC'))
    .replace(/\\(ss|ae|AE|oe|OE|aa|AA|o|O|l|L|i)(?![A-Za-z])\s*(?:\{\})?/g, (_, l) => LETTERS[l])
    .replace(/\\(?:emph|text\w+|url)\s*\{/g, '{').replace(/\\([&%_#$])/g, '$1').replace(/---/g, '—').replace(/--/g, '–').replace(/~/g, ' ').replace(/[{}]/g, ''))).join('').replace(/\s+/g, ' ').trim();
}

function parseBib(src) {
  const entries = [], errors = [], strings = { ...MONTHS }; let i = 0;
  const skip = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const braced = () => { let d = 0; const a = i; do { if (src[i] === '\\') i++; else if (src[i] === '{') d++; else if (src[i] === '}') d--; i++; } while (d && i < src.length); if (d) throw new Error('unclosed {'); return src.slice(a + 1, i - 1); };
  const value = () => {
    let v = '';
    for (;;) {
      skip();
      if (src[i] === '{') v += braced();
      else if (src[i] === '"') { let d = 0; const a = ++i; while (i < src.length && (src[i] !== '"' || d)) { if (src[i] === '\\') i++; else if (src[i] === '{') d++; else if (src[i] === '}') d--; i++; } v += src.slice(a, i); i++; }
      else { const m = src.slice(i).match(/^[^\s,#{}()"]+/); if (!m) throw new Error('missing value'); i += m[0].length; v += strings[m[0].toLowerCase()] ?? m[0]; }
      skip(); if (src[i] !== '#') return v; i++;
    }
  };
  while ((i = src.indexOf('@', i)) >= 0) {
    const from = i, m = src.slice(i).match(/^@\s*([A-Za-z]+)\s*([{(])/); if (!m) { i++; continue; }
    const type = m[1].toLowerCase(), close = m[2] === '{' ? '}' : ')';
    try {
      i += m[0].length;
      if (type === 'comment' || type === 'preamble') { i += -1; if (src[i] === '{') braced(); else i = src.indexOf(')', i) + 1 || src.length; continue; }
      let key = ''; if (type !== 'string') { const k = src.slice(i).match(/^\s*([^\s,{}]*)\s*,?/); key = k[1]; i += k[0].length; }
      const fields = {};
      for (;;) {
        skip(); while (src[i] === ',') { i++; skip(); }
        if (src[i] === close) { i++; break; }
        const f = src.slice(i).match(/^([^\s=,{}"]+)\s*=/); if (!f) throw new Error('missing =');
        i += f[0].length; const v = value().replace(/\s+/g, ' ').trim();
        if (type === 'string') strings[f[1].toLowerCase()] = v; else fields[f[1].toLowerCase()] ??= v;
      }
      if (type !== 'string') entries.push({ type, key, fields });
    } catch (e) { errors.push({ line: src.slice(0, from).split('\n').length, message: e.message }); const n = src.slice(from + 1).search(/^\s*@/m); i = n < 0 ? src.length : from + 1 + n; }
  }
  return { entries, errors };
}

const splitAuthors = (s) => { // «and» outside braces
  const out = []; let d = 0, cur = '';
  for (const w of String(s || '').split(/(\s+)/)) { if (!d && w.toLowerCase() === 'and') { out.push(cur); cur = ''; } else cur += w; for (const c of w) d += c === '{' ? 1 : c === '}' ? -1 : 0; }
  return [...out, cur].map((x) => x.trim()).filter(Boolean);
};
function author(a) {
  if (/^\{.*\}$/.test(a)) return { family: plain(a), given: '' };
  const p = a.split(',').map(plain); if (p.length > 1) return { family: p[0], given: p.at(-1) };
  const w = plain(a).split(' '); let k = w.length - 1; while (k > 1 && /^\p{Ll}/u.test(w[k - 1])) k--;
  return { family: w.slice(k).join(' '), given: w.slice(0, k).join(' ') };
}
const cleanDoi = (d) => { const m = String(d || '').match(/10\.\d{4,9}\/[^\s"<>{}]+/); return m ? m[0].replace(/[.,;)\]]+$/, (x) => (x.includes(')') && m[0].includes('(') ? ')' : '')).toLowerCase() : ''; };
const arxivId = (s) => (String(s || '').match(/(?:arxiv[:./\s]*(?:org\/)?(?:abs\/|pdf\/)?|^)(\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?/i) || [])[1] || '';

function fromBib({ type, key, fields: f }) {
  const eprint = /arxiv/i.test(f.archiveprefix || f.eprinttype || f.journal || '') || /^\d{4}\.\d{4,5}/.test(f.eprint || '') ? arxivId(f.eprint || f.journal) : '';
  return { key, title: plain(f.title), authors: splitAuthors(f.author || f.editor).map(author), year: +((f.year || f.date || '').match(/\d{4}/) || [0])[0] || null,
    venue: plain(f.journal || f.journaltitle || f.booktitle || f.publisher), doi: cleanDoi(f.doi || f.url), arxiv: eprint, url: f.url || '', abstract: plain(f.abstract), type, bib: { type, fields: f } };
}

const TEX = { '&': '\\&', '%': '\\%', _: '\\_', '#': '\\#' };
const toTex = (s) => String(s ?? '').split(/(\$[^$]*\$)/).map((p, i) => (i % 2 ? p : p.replace(/(?<!\\)[&%_#]/g, (c) => TEX[c]))).join('');
// words with inner capitals (UAV, LiDAR) would be lowercased by the style
const protect = (t) => toTex(t).replace(/(?<![\w{$\\])[A-Za-z]*[a-z0-9]?[A-Z][A-Za-z0-9]*[A-Z0-9][\w]*|(?<![\w{$\\])[a-z]+[A-Z]\w*/g, '{$&}');
function fieldsOf(r) {
  if (r.bib) return r.bib;
  const type = r.type === 'conference' ? 'inproceedings' : r.type === 'book' ? 'book' : r.type === 'preprint' || !r.venue ? 'misc' : 'article', f = {};
  f.title = protect(r.title); if (r.authors?.length) f.author = r.authors.map((a) => (a.given ? `${toTex(a.family)}, ${toTex(a.given)}` : `{${toTex(a.family)}}`)).join(' and ');
  if (type === 'article') f.journal = toTex(r.venue); else if (type === 'inproceedings') f.booktitle = toTex(r.venue);
  if (r.publisher) f.publisher = toTex(r.publisher); if (r.year) f.year = String(r.year); if (r.volume) f.volume = r.volume; if (r.issue) f.number = r.issue; if (r.pages) f.pages = r.pages.replace(/\s*[-–—]+\s*/, '--');
  if (r.doi) f.doi = r.doi; if (r.arxiv) { f.eprint = r.arxiv; f.archiveprefix = 'arXiv'; } if (!r.doi && r.url) f.url = r.url;
  return { type, fields: f };
}
const toBib = (r) => { const { type, fields } = fieldsOf(r); return `@${type}{${r.key},\n${Object.entries(fields).filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}\n`; };

const ascii = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/gi, 'o').replace(/ł/gi, 'l').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9 ]/g, '');
const STOP = new Set('a an the on of in for and to with from by using via towards toward el la los las un una de del en para y con'.split(' '));
function makeKey(r, taken = new Set()) {
  const word = ascii(r.title).toLowerCase().split(/\s+/).find((w) => w.length > 2 && !STOP.has(w)) || '', base = (ascii(r.authors?.[0]?.family).toLowerCase().replace(/ /g, '') || 'anon') + (r.year || '') + word;
  if (!taken.has(base)) return base; for (let n = 0; ; n++) { const k = base + (n < 26 ? String.fromCharCode(97 + n) : n); if (!taken.has(k)) return k; }
}
const norm = (t) => ascii(t).toLowerCase().replace(/\s+/g, ' ').trim();
// Same paper: same DOI or arXiv number, or same title with a compatible year and first author
function same(a, b) {
  if (a.doi && b.doi && a.doi === b.doi) return true; if (a.arxiv && a.arxiv === b.arxiv) return true;
  const t = norm(a.title); if (t.length < 12 || t !== norm(b.title)) return false;
  const x = norm(a.authors?.[0]?.family), y = norm(b.authors?.[0]?.family); return (!x || !y || x === y) && (!a.year || !b.year || Math.abs(a.year - b.year) <= 2);
}
const missing = (r) => ['title', 'authors', 'year', 'venue'].filter((k) => !(Array.isArray(r[k]) ? r[k].length : r[k]));
module.exports = { parseBib, fromBib, toBib, makeKey, same, missing, plain, cleanDoi, arxivId, norm };
