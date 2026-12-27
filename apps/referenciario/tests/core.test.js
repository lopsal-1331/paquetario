const test = require('node:test'), assert = require('node:assert');
const B = require('../bib.js'), S = require('../sources.js'), { rank } = require('../rank.js');

test('BibTeX: accents, strings, nested braces, corporate authors', () => {
  const { entries, errors } = B.parseBib('@string{tac = "IEEE Trans."}\n% x\n@comment{no @article{a,}}\n@Article{perez20, title = {The {UAV} of G{\\"o}del \\& co}, author="P{\\\'e}rez, Ana and {Open AI and Co} and Jan van der Berg", journal=tac # " AC", year=2020, month=jan,}\n');
  assert.equal(errors.length, 0); assert.equal(entries.length, 1); const r = B.fromBib(entries[0]);
  assert.equal(r.title, 'The UAV of Gödel & co'); assert.equal(r.venue, 'IEEE Trans. AC');
  assert.deepEqual(r.authors, [{ family: 'Pérez', given: 'Ana' }, { family: 'Open AI and Co', given: '' }, { family: 'van der Berg', given: 'Jan' }]);
});
test('BibTeX: a broken entry does not lose the next one', () => { const r = B.parseBib('@article{a, title={x\n\n@article{b, title={Good}}\n'); assert.equal(r.entries.at(-1).key, 'b'); assert.equal(r.errors.length, 1); });
test('BibTeX: round trip keeps key and unknown fields', () => { const e = B.parseBib('@inproceedings{K:1, title={A $x^2$ {LiDAR}}, note={hi}, year={2021}}').entries[0]; assert.deepEqual(B.parseBib(B.toBib(B.fromBib(e))).entries[0], e); });
test('BibTeX: written from scratch', () => { const t = B.toBib({ key: 'k', title: 'LiDAR & UAV tracking', authors: [{ family: 'López', given: 'A.' }], venue: 'X', year: 2024, pages: '1-9', type: 'article', doi: '10.1/x' }); assert.match(t, /title = \{\{LiDAR\} \\& \{UAV\} tracking\}/); assert.match(t, /pages = \{1--9\}/); });
test('identifiers', () => { assert.equal(B.cleanDoi('https://doi.org/10.1109/ABC.1.'), '10.1109/abc.1'); assert.equal(B.cleanDoi('10.1007/978-3-642-40669-0_33'), '10.1007/978-3-642-40669-0_33'); assert.equal(B.arxivId('https://arxiv.org/pdf/2401.01234v2'), '2401.01234'); assert.equal(B.arxivId('10.1109/5.771073'), ''); });
test('keys do not collide', () => { const p = { title: 'The Kalman filter', authors: [{ family: 'Núñez' }], year: 2020 }; assert.equal(B.makeKey(p), 'nunez2020kalman'); assert.equal(B.makeKey(p, new Set(['nunez2020kalman'])), 'nunez2020kalmana'); });
test('preprint and published version become one', () => { const a = { title: 'A long enough title here', authors: [{ family: 'X' }], year: 2023, type: 'preprint', arxiv: '2301.00001', doi: '', from: 'arXiv' }, r = S.merge([a, { ...a, type: 'article', venue: 'J', year: 2024, doi: '10.1/a', arxiv: '', from: 'OpenAlex' }]); assert.equal(r.length, 1); assert.deepEqual([r[0].type, r[0].venue, r[0].arxiv, r[0].sources.length], ['article', 'J', '2301.00001', 2]); });
test('one failing source does not hide the rest, and a key goes only to its owner', async () => {
  const seen = []; const fetcher = async (u) => { seen.push(u); return u.includes('openalex') ? { ok: true, status: 200, headers: new Headers(), json: async () => ({ results: [{ title: 'T', id: 'https://openalex.org/W1' }] }) } : { ok: false, status: 403, headers: new Headers() }; };
  const r = await S.search({ words: ['kalman'], since: '2026-01-01' }, { use: ['openalex', 'ieee'], keys: { ieee: 'SECRET' }, fetcher }); assert.equal(r.papers.length, 1); assert.equal(r.failed[0].source, 'ieee'); assert.ok(seen.every((u) => !u.includes('SECRET') || u.includes('ieee.org')));
});
test('ranking learns from saved and dropped papers and explains itself', () => {
  const p = (title, abstract, x = {}) => ({ title, abstract, authors: [], date: '2026-12-01', year: 2026, ...x }), A = p('Radar target tracking with particle filters', 'radar tracking clutter'), C = p('Kalman filter for stock price forecasting', 'finance market stock kalman filter');
  const topic = { words: ['kalman filter', 'particle filter'], examples: [p('Radar tracking in clutter', 'radar target clutter association')], kept: [], dropped: [p('Stock market forecasting', 'finance stock price market')] }, r = rank([C, A, p('Cooking rice', 'food')], topic, { now: Date.parse('2026-12-27') });
  assert.equal(r[0].title, A.title); assert.ok(r[0].why.some((w) => w.k === 'like')); assert.ok(!r.some((x) => x.title === 'Cooking rice')); assert.ok(r[0].score > (r[1]?.score ?? 0) + 10);
});
test('project .bib: only the marked part is written', () => {
  const { mergeBib } = require('../project.js'), r = (key) => ({ key, title: 'T', authors: [], type: 'article', venue: 'V' }), mine = '% mine\n@article{own, title={Own}}\n';
  const one = mergeBib(mine, [r('a'), r('own')]); assert.ok(one.startsWith(mine)); assert.equal((one.match(/\{own,/g) || []).length, 1); const two = mergeBib(one + '\n% tail\n', [r('b')]); assert.ok(two.includes('% tail') && two.includes('{b,') && !two.includes('{a,')); assert.equal(mergeBib(two, [r('b')]), two); assert.throws(() => mergeBib('% >>> referenciario\n@x', []));
});
