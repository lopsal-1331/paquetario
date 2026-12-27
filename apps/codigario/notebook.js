// Builds an explained .ipynb from an analysed file. The original is never touched.
const lines = (t) => t.split('\n').map((l, i, a) => (i < a.length - 1 ? l + '\n' : l)).filter((l, i, a) => l || i < a.length - 1);

function toNotebook({ title, blocks, notes = [], layers = {}, include = [], names = {}, language = 'python' }) {
  const cells = [], add = (cell_type, text) => {
    if (!text || !text.trim()) return;
    const c = { cell_type, id: 'c' + cells.length, metadata: {}, source: lines(text) };
    cells.push(cell_type === 'code' ? { ...c, execution_count: null, outputs: [] } : c);
  };
  add('markdown', [`# ${title}`, ...notes].join('\n\n'));
  for (const b of blocks) {
    if (b.cell === null) add('markdown', `## ${b.title}`);
    if (include.includes('notes')) add('markdown', b.notes.join('\n\n'));
    for (const k of include) if (layers[b.key]?.[k]?.text) add('markdown', `### ${names[k] || k}\n\n${layers[b.key][k].text}`);
    add('code', b.code);
  }
  return { cells, metadata: { language_info: { name: language }, ...(language === 'python' ? { kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' } } : {}) }, nbformat: 4, nbformat_minor: 5 };
}
module.exports = { toNotebook };
