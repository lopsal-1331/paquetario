// Where papers come from. Every source gives the same shape. Keys (IEEE, Scopus) are optional and only sent to their owner.
const { cleanDoi, arxivId, same } = require('./bib.js');
const AGENT = 'referenciario/0.1';
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const last = {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, { headers = {}, gap = 150, text = false, body, fetcher = fetch } = {}) {
  const host = new URL(url).host; for (let n = 0; ; n++) {
    const wait = (last[host] || 0) + gap - Date.now(); last[host] = Date.now() + Math.max(0, wait); if (wait > 0) await sleep(wait);
    const r = await fetcher(url, { ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}), headers: { 'User-Agent': AGENT, ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, signal: AbortSignal.timeout(25000) });
    if ((r.status === 429 || r.status >= 500) && n < 2) { await sleep(Math.min(8000, (+r.headers.get('retry-after') || 1.5 * (n + 1)) * 1000)); continue; }
    if (!r.ok) throw Object.assign(new Error(`${host}: ${r.status}`), { status: r.status }); return text ? r.text() : r.json();
  }
}
const name = (full) => { const w = strip(full).split(' '); return { family: w.pop() || '', given: w.join(' ') }; };
const unindex = (ix) => { const w = []; for (const [k, ps] of Object.entries(ix || {})) for (const p of ps) w[p] = k; return w.join(' '); };
const KIND = { 'proceedings-article': 'conference', 'journal-article': 'article', 'posted-content': 'preprint', book: 'book', 'book-chapter': 'chapter' };

const fromOpenAlex = (w) => {
  const loc = w.primary_location || {}, s = loc.source || {}, b = w.biblio || {}, arx = [loc, ...(w.locations || [])].map((l) => arxivId(l.landing_page_url)).find(Boolean) || '';
  return { title: strip(w.title), authors: (w.authorships || []).map((a) => name(a.author?.display_name)), year: w.publication_year, date: w.publication_date, venue: s.type === 'repository' ? '' : s.display_name || '', publisher: s.host_organization_name || '',
    type: w.type === 'preprint' || s.type === 'repository' ? 'preprint' : s.type === 'conference' ? 'conference' : w.type === 'book' ? 'book' : 'article', doi: cleanDoi(w.doi), arxiv: arx, url: loc.landing_page_url || w.doi || '', pdf: w.best_oa_location?.pdf_url || '',
    abstract: unindex(w.abstract_inverted_index), volume: b.volume || '', issue: b.issue || '', pages: b.first_page ? b.first_page + (b.last_page && b.last_page !== b.first_page ? '-' + b.last_page : '') : '', cited: w.cited_by_count || 0, percentile: w.citation_normalized_percentile?.value ?? null,
    indexed: !!s.is_core, openalex: (w.id || '').split('/').pop(), refs: (w.referenced_works || []).map((x) => x.split('/').pop()), topics: (w.topics || []).map((t) => t.display_name), from: 'OpenAlex' };
};
const fromCrossref = (m) => { const d = (m.published || m.issued)?.['date-parts']?.[0] || []; return { title: strip(m.title?.[0]), authors: (m.author || []).map((a) => ({ family: a.family || a.name || '', given: a.given || '' })), year: d[0] || null, date: d.map((x) => String(x).padStart(2, '0')).join('-'),
  venue: strip(m['container-title']?.[0]), publisher: m.publisher || '', type: KIND[m.type] || 'article', doi: cleanDoi(m.DOI), arxiv: '', url: m.URL || '', pdf: '', abstract: strip(m.abstract), volume: m.volume || '', issue: m.issue || '', pages: m.page || '', cited: m['is-referenced-by-count'] || 0, from: 'Crossref' }; };
const fromArxiv = (xml) => [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => { const tag = (t) => strip((e.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1]), id = arxivId(tag('id')), date = tag('published').slice(0, 10);
  return { title: tag('title'), authors: [...e.matchAll(/<name>([^<]+)<\/name>/g)].map((m) => name(m[1])), year: +date.slice(0, 4) || null, date, venue: '', type: 'preprint', doi: cleanDoi(tag('arxiv:doi')), arxiv: id, url: `https://arxiv.org/abs/${id}`, pdf: `https://arxiv.org/pdf/${id}`, abstract: tag('summary'), cited: 0, indexed: false, from: 'arXiv' }; }).filter((x) => x.arxiv);
const fromIeee = (a) => ({ title: strip(a.title), authors: (a.authors?.authors || []).map((x) => name(x.full_name)), year: +a.publication_year || null, date: a.insert_date ? a.insert_date.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3') : String(a.publication_year || ''), venue: a.publication_title || '', publisher: 'IEEE', type: /conference/i.test(a.content_type) ? 'conference' : 'article',
  doi: cleanDoi(a.doi), arxiv: '', url: a.html_url || '', pdf: '', abstract: strip(a.abstract), volume: a.volume || '', issue: a.issue || '', pages: a.start_page ? `${a.start_page}-${a.end_page || ''}`.replace(/-$/, '') : '', cited: a.citing_paper_count || 0, indexed: true, from: 'IEEE Xplore' });
const fromScopus = (e) => ({ title: strip(e['dc:title']), authors: e['dc:creator'] ? [{ family: e['dc:creator'].replace(/\s+[\w.-]+\.$/, ''), given: (e['dc:creator'].match(/\s([\w.-]+\.)$/) || [])[1] || '' }] : [], year: +(e['prism:coverDate'] || '').slice(0, 4) || null, date: e['prism:coverDate'], venue: e['prism:publicationName'] || '', type: e.subtype === 'cp' ? 'conference' : 'article',
  doi: cleanDoi(e['prism:doi']), arxiv: '', url: (e.link || []).find((l) => l['@ref'] === 'scopus')?.['@href'] || '', pdf: '', abstract: strip(e['dc:description']), volume: e['prism:volume'] || '', issue: e['prism:issueIdentifier'] || '', pages: e['prism:pageRange'] || '', cited: +e['citedby-count'] || 0, indexed: true, from: 'Scopus' });

const q = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')).toString();
const quoted = (w) => `"${w.replace(/["()]/g, '').trim()}"`, any = (words) => words.map(quoted).join(' OR ');
const SEARCH = {
  openalex: async ({ words, since, n }, o) => (await get(`https://api.openalex.org/works?${q({ search: any(words), filter: [since && `from_publication_date:${since}`, 'type:article|preprint|book-chapter|review'].filter(Boolean).join(','), sort: 'relevance_score:desc', 'per-page': n })}`, o)).results.map(fromOpenAlex),
  arxiv: async ({ words, since, n }, o) => fromArxiv(await get(`https://export.arxiv.org/api/query?${q({ search_query: words.map((w) => 'all:' + quoted(w)).join(' OR '), sortBy: since ? 'submittedDate' : 'relevance', sortOrder: 'descending', max_results: n })}`, { ...o, text: true, gap: 3100 })).filter((x) => !since || x.date >= since),
  ieee: async ({ words, since, n, keys }, o) => ((await get(`https://ieeexploreapi.ieee.org/api/v1/search/articles?${q({ querytext: any(words), start_year: since?.slice(0, 4), max_records: n, sort_field: since ? 'publication_year' : undefined, sort_order: since ? 'desc' : undefined, apikey: keys.ieee })}`, o)).articles || []).map(fromIeee),
  scopus: async ({ words, since, n, keys }, o) => ((await get(`https://api.elsevier.com/content/search/scopus?${q({ query: `TITLE-ABS-KEY(${any(words)})${since ? ` AND PUBYEAR > ${+since.slice(0, 4) - 1}` : ''}`, count: Math.min(25, n), sort: since ? '-coverDate' : undefined })}`, { ...o, headers: { 'X-ELS-APIKey': keys.scopus, Accept: 'application/json' } }))['search-results']?.entry || []).filter((e) => !e.error).map(fromScopus),
};
// The same paper from several sources becomes one, with the most complete data
function merge(list) {
  const out = [];
  for (const p of list) { if (!p.title) continue; const x = out.find((o) => same(o, p)); if (!x) { out.push({ ...p, sources: [p.from] }); continue; }
    if (!x.sources.includes(p.from)) x.sources.push(p.from); if (x.type === 'preprint' && p.type !== 'preprint') Object.assign(x, { type: p.type, venue: p.venue, date: p.date, year: p.year, doi: p.doi || x.doi });
    for (const [k, v] of Object.entries(p)) if (k !== 'from' && (x[k] === undefined || x[k] === null || x[k] === '' || (Array.isArray(x[k]) && !x[k].length))) x[k] = v; x.cited = Math.max(x.cited || 0, p.cited || 0); x.indexed = !!(x.indexed || p.indexed); }
  return out;
}
// One source failing never hides the others
async function search(query, { use = ['openalex', 'arxiv'], keys = {}, ...o } = {}) {
  const on = use.filter((s) => SEARCH[s] && (!['ieee', 'scopus'].includes(s) || keys[s])), r = await Promise.allSettled(on.map((s) => SEARCH[s]({ n: 25, ...query, keys }, o)));
  return { papers: merge(r.flatMap((x) => (x.status === 'fulfilled' ? x.value : []))), failed: r.flatMap((x, i) => (x.status === 'rejected' ? [{ source: on[i], error: x.reason.message }] : [])) };
}
const works = async (ids, o) => { const out = []; for (let i = 0; i < ids.length; i += 50) out.push(...(await get(`https://api.openalex.org/works?${q({ filter: `openalex:${ids.slice(i, i + 50).join('|')}`, 'per-page': 50 })}`, o)).results.map(fromOpenAlex)); return out; };
const byDoi = async (doi, o) => { const r = await Promise.allSettled([get(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, o).then((x) => fromCrossref(x.message)), get(`https://api.openalex.org/works/doi:${encodeURIComponent(doi)}`, o).then(fromOpenAlex)]); const ok = r.filter((x) => x.status === 'fulfilled').map((x) => ({ ...x.value, doi })); if (!ok.length) throw r[0].reason; return merge(ok)[0]; };
const byArxiv = async (id, o) => { const p = fromArxiv(await get(`https://export.arxiv.org/api/query?${q({ id_list: id })}`, { ...o, text: true, gap: 3100 }))[0]; if (!p) throw new Error('arXiv: 404'); return p; };
// A DOI, an arXiv number, a link to either, or a title (which gives several to choose from)
async function lookup(text, o) {
  text = text.trim(); const doi = cleanDoi(decodeURIComponent(text.replace(/%(?![0-9a-f]{2})/gi, '%25'))); const ax = arxivId((doi.match(/^10\.48550\/arxiv\.(.+)/) || [])[1] || (doi ? '' : text));
  if (ax) return [await byArxiv(ax, o)]; if (doi) return [await byDoi(doi, o)];
  if (/^https?:/i.test(text)) throw new Error('NO_DOI');
  const r = await Promise.allSettled([get(`https://api.openalex.org/works?${q({ search: text.replace(/[,:|"]/g, ' '), 'per-page': 6 })}`, o).then((x) => x.results.map(fromOpenAlex)), get(`https://api.crossref.org/works?${q({ 'query.bibliographic': text, rows: 6 })}`, o).then((x) => x.message.items.map(fromCrossref))]);
  if (r.every((x) => x.status === 'rejected')) throw r[0].reason; return merge(r.flatMap((x) => x.value || [])).slice(0, 8);
}
const network = async (p, o) => { const w = p.openalex ? (await works([p.openalex], o))[0] : fromOpenAlex(await get(`https://api.openalex.org/works/doi:${encodeURIComponent(p.doi)}`, o)); const [cites, citedBy] = await Promise.all([works(w.refs.slice(0, 100), o), get(`https://api.openalex.org/works?${q({ filter: `cites:${w.openalex}`, sort: 'cited_by_count:desc', 'per-page': 25 })}`, o).then((r) => r.results.map(fromOpenAlex))]); return { openalex: w.openalex, cites, citedBy }; };
// Semantic Scholar: recent papers similar to the ones the user likes
const fromSemantic = (p) => ({ title: strip(p.title), authors: (p.authors || []).map((a) => name(a.name)), year: p.year, date: p.publicationDate || '', venue: /arxiv/i.test(p.venue) ? '' : p.venue || '', type: !p.venue || /arxiv/i.test(p.venue) ? 'preprint' : 'article', doi: cleanDoi(p.externalIds?.DOI), arxiv: p.externalIds?.ArXiv || '', url: p.url || '', pdf: p.openAccessPdf?.url || '', abstract: strip(p.abstract), cited: p.citationCount || 0, from: 'Semantic Scholar' });
const similar = async (liked, disliked, o) => { const id = (p) => (p.arxiv ? 'ARXIV:' + p.arxiv : p.doi ? 'DOI:' + p.doi : null), positivePaperIds = liked.map(id).filter(Boolean).slice(-20); if (!positivePaperIds.length) return [];
  return ((await get('https://api.semanticscholar.org/recommendations/v1/papers?limit=40&fields=title,authors,year,publicationDate,venue,externalIds,abstract,citationCount,openAccessPdf,url', { ...o, body: { positivePaperIds, negativePaperIds: disliked.map(id).filter(Boolean).slice(-20) } })).recommendedPapers || []).map(fromSemantic); };
const formatted = (doi, style, locale, o) => get(`https://doi.org/${encodeURI(doi)}`, { ...o, text: true, headers: { Accept: `text/x-bibliography; style=${style}; locale=${locale}; charset=utf-8` } }).then((s) => s.trim().replace(/^(\[1\]|1\.)\s*/, ''));
module.exports = { search, similar, lookup, network, formatted, merge, fromOpenAlex, fromCrossref, fromArxiv, fromIeee, fromScopus };
