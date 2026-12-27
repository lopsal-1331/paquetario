// A project's .bib: Referenciario only writes between its two marks; the rest of the file belongs to the user
const { toBib, parseBib } = require('./bib.js');
const OPEN = '% >>> referenciario (written automatically, edit outside these marks)', CLOSE = '% <<< referenciario';
function mergeBib(old, refs) {
  const a = old.indexOf('% >>> referenciario'), b = a < 0 ? -1 : old.indexOf(CLOSE, a); if (a >= 0 && b < 0) throw new Error('the closing mark is missing in the .bib');
  const before = a < 0 ? old : old.slice(0, a), after = a < 0 ? '' : old.slice(b + CLOSE.length), own = new Set(parseBib(before + '\n' + after).entries.map((e) => e.key));
  const body = refs.filter((r) => !own.has(r.key)).sort((x, y) => (x.key < y.key ? -1 : 1)).map(toBib).join('\n');
  return `${a < 0 && before.trim() ? before.replace(/\s*$/, '\n\n') : before}${OPEN}\n${body}${CLOSE}${after || '\n'}`;
}
module.exports = { mergeBib };
