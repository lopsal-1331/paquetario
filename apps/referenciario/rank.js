// Balanced recommendations with a visible reason: likeness, date, citations and where it was published
const { same } = require('./bib.js');
const COMMON = new Set('the and for with from that this which are was were been has have can our we its their into than based using use used paper propose proposed method methods approach results show new novel study analysis model models system systems data performance different between through these such also both more most not but how when where while over under via per one two three first second however present presents provide provides existing para con una los las del que por como sobre entre'.split(' '));
const words = (s) => (String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) || []).filter((w) => !COMMON.has(w)).map((w) => (w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w));
const textOf = (p) => { const t = words(p.title); return [...t, ...t, ...t, ...words((p.topics || []).join(' ')), ...words(p.abstract)]; };
function vectors(papers) {
  const tf = papers.map((p) => { const m = new Map(); for (const w of textOf(p)) m.set(w, (m.get(w) || 0) + 1); return m; }), df = new Map(); for (const m of tf) for (const w of m.keys()) df.set(w, (df.get(w) || 0) + 1);
  return tf.map((m) => { let n = 0; for (const [w, c] of m) { const v = (1 + Math.log(c)) * Math.log(1 + papers.length / df.get(w)); m.set(w, v); n += v * v; } n = Math.sqrt(n) || 1; for (const [w, v] of m) m.set(w, v / n); return m; });
}
const dot = (a, b) => { if (a.size > b.size) [a, b] = [b, a]; let s = 0; for (const [w, v] of a) s += v * (b.get(w) || 0); return s; };

// topic: { words, examples, kept, dropped }. Saving pulls similar papers up; dropping pushes them down.
function rank(papers, topic, { now = Date.now(), days = 365 } = {}) {
  const good = [...(topic.examples || []), ...(topic.kept || [])], bad = topic.dropped || [], fresh = papers.filter((p) => ![...good, ...bad].some((x) => same(x, p)));
  const V = vectors([...fresh, ...good, ...bad]), G = V.slice(fresh.length, fresh.length + good.length), B = V.slice(fresh.length + good.length), refs = new Map(); for (const g of good) for (const r of g.refs || []) refs.set(r, (refs.get(r) || 0) + 1);
  const top = (v, set) => { const s = set.map((x, i) => [dot(v, x), i]).sort((a, b) => b[0] - a[0]).slice(0, 3); return { s: s.length ? s.reduce((n, x) => n + x[0], 0) / s.length : 0, best: s[0] }; };
  return fresh.map((p, i) => {
    const text = ` ${words([p.title, p.abstract].join(' ')).join(' ')} `, hits = topic.words.filter((w) => { const k = words(w).join(' '); return k && text.includes(` ${k} `); }), g = top(V[i], G), b = top(V[i], B), shared = (p.refs || []).filter((r) => refs.has(r)).length;
    const like = Math.min(1, 0.45 * Math.min(1, hits.length / Math.min(2, topic.words.length || 1)) + 1.6 * g.s + 0.06 * Math.min(5, shared)) - 0.9 * Math.max(0, b.s - g.s);
    const age = Math.max(0, (now - Date.parse(p.date?.length >= 7 ? p.date : `${p.year || 1970}-07-01`)) / 864e5) || 0, recent = Math.exp(-age / days), impact = p.percentile ?? Math.min(1, Math.log1p(p.cited || 0) / Math.log(200)), place = p.indexed ? 1 : p.type === 'preprint' ? 0.35 : 0.5;
    const why = []; if (hits.length) why.push({ k: 'words', v: hits.slice(0, 3) }); if (g.best?.[0] > 0.12) why.push({ k: 'like', v: good[g.best[1]].title }); if (shared) why.push({ k: 'refs', v: shared }); if (age < 60) why.push({ k: 'new', v: Math.round(age) }); if (p.cited >= 20 || (p.percentile > 0.9 && p.cited > 2)) why.push({ k: 'cited', v: p.cited });
    return { ...p, score: Math.round(100 * (0.55 * like + 0.2 * recent + 0.12 * impact + 0.13 * place)), why };
  }).filter((p) => p.why.some((w) => w.k !== 'new' && w.k !== 'cited')).sort((a, b) => b.score - a.score);
}
module.exports = { rank, words };
