// Pure drawing: escaping, small Markdown with formulas, code colours and the map
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tex = (s, block) => { try { return katex.renderToString(s, { displayMode: block, throwOnError: false }); } catch { return esc(s); } };

const KEYWORDS = new Set(('and as assert async await break case catch class const continue def default del do double elif else enum except export extends false False final finally float for from function global if import in int is lambda let long namespace new None nonlocal not null or pass private public raise return static struct switch template this throw true True try typedef using var void while with yield select insert update create table where').split(' '));
function paint(code, mark) {
  const re = mark === '#' ? /(#.*)|((?:"""|''')[\s\S]*?(?:"""|''')|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\w.]*\b)|([A-Za-z_]\w*)/g
    : /(\/\/.*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d[\w.]*\b)|([A-Za-z_]\w*)/g;
  let out = '', at = 0;
  for (const m of code.matchAll(re)) {
    const c = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : KEYWORDS.has(m[4]) ? 'k' : '';
    out += esc(code.slice(at, m.index));
    // a span never crosses a line, so that lines can be split afterwards
    out += c ? m[0].split('\n').map((l) => `<i class="${c}">${esc(l)}</i>`).join('\n') : esc(m[0]);
    at = m.index + m[0].length;
  }
  return out + esc(code.slice(at));
}
const codeHTML = (code, start, mark, tips = {}) => `<pre class="code">${paint(code, mark).split('\n').map((l, i) => {
  const n = start + i; return `<span class="ln${tips[n] ? ' has' : ''}" data-line="${n}"${tips[n] ? ` data-tip="${esc(tips[n])}"` : ''}><b>${n}</b>${l || ' '}</span>`; }).join('')}</pre>`;

function md(src) {
  const keep = [], hold = (h) => `\u0001${keep.push(h) - 1}\u0001`;
  let s = String(src).replace(/\r/g, '').replace(/\u0001/g, '')
    .replace(/^(`{3,})(\w*)[^\n]*\n([\s\S]*?)^\1`*\s*$/gm, (_, _f, l, c) => hold(`<pre class="code">${paint(c.replace(/\n$/, ''), /^(js|ts|c|cpp|java)/.test(l) ? '//' : '#')}</pre>`))
    .replace(/`([^`\n]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`))
    .replace(/\\([*_#`$|])/g, (_, c) => hold(esc(c)))
    .replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]/g, (_, a, b) => hold(tex(a || b, true)))
    .replace(/\\\((.+?)\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, (_, a, b) => hold(tex(a || b, false)));
  s = esc(s).replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^\w*])\*(?!\s)([^*\n]+?)\*(?!\w)/g, '$1<em>$2</em>');
  const out = []; let list = null, para = [];
  const flush = () => { if (para.length) out.push(`<p>${para.join('<br>')}</p>`); para = []; }, shut = () => { if (list) out.push(`</${list}>`); list = null; };
  const L = s.split('\n');
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let m;
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(L[i + 1] || '')) {
      flush(); shut(); const row = (r, c) => `<tr>${r.trim().slice(1, -1).split('|').map((x) => `<${c}>${x.trim()}</${c}>`).join('')}</tr>`;
      let h = row(l, 'th'); for (i += 2; i < L.length && /^\s*\|/.test(L[i]); i++) h += row(L[i], 'td'); i--; out.push(`<table>${h}</table>`);
    } else if ((m = l.match(/^(#{1,6})\s+(.*)/))) { flush(); shut(); out.push(`<h4>${m[2]}</h4>`); }
    else if ((m = l.match(/^\s*(?:([-*+])|\d+[.)])\s+(.*)/))) { flush(); const k = m[1] ? 'ul' : 'ol'; if (list !== k) { shut(); out.push(`<${k}>`); list = k; } out.push(`<li>${m[2]}</li>`); }
    else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { flush(); shut(); out.push('<hr>'); }
    else if (!l.trim()) { flush(); shut(); } else { if (list && !/^\s/.test(l)) shut(); para.push(l); }
  }
  flush(); shut();
  return out.join('\n').replace(/\u0001(\d+)\u0001/g, (_, i) => keep[i]);
}

// Map: each block sits below everything it needs; notebooks and scripts keep the order of the file inside a row
function layout(blocks, edges) {
  const W = 200, H = 58, GX = 26, GY = 54, COLS = 5, pos = new Map(blocks.map((b, i) => [b.id, i]));
  const level = {}, incoming = {}; for (const e of edges) if (pos.get(e.from) < pos.get(e.to)) (incoming[e.to] ||= []).push(e.from);
  for (const b of blocks) level[b.id] = Math.max(-1, ...(incoming[b.id] || []).map((f) => level[f])) + 1;
  const rows = []; for (const b of blocks) (rows[level[b.id]] ||= []).push(b.id);
  const at = {}; let y = 24, width = 0;
  for (const r of rows) for (let i = 0; i < r.length; i += COLS) {
    const part = r.slice(i, i + COLS);
    const want = (id) => { const f = incoming[id] || []; return f.length ? f.reduce((s, x) => s + at[x].x, 0) / f.length : pos.get(id); };
    part.sort((a, b) => want(a) - want(b));
    part.forEach((id, k) => { at[id] = { x: k * (W + GX), y, n: part.length }; });
    width = Math.max(width, part.length * (W + GX) - GX); y += H + (i + COLS < r.length ? 16 : GY);
  }
  for (const id in at) at[id].x += 24 + (width - (at[id].n * (W + GX) - GX)) / 2;
  return { at, W, H, width: width + 48, height: y };
}
function mapSVG(blocks, edges, sel, colour, flag) {
  const { at, W, H, width, height } = layout(blocks, edges);
  const line = (e) => {
    const a = at[e.from], b = at[e.to], down = b.y > a.y, x1 = a.x + W / 2, x2 = b.x + W / 2, y1 = down ? a.y + H : a.y, y2 = down ? b.y - 5 : b.y + H + 5, d = Math.max(20, Math.abs(y2 - y1) / 2) * (down ? 1 : -1);
    const on = sel && (e.from === sel || e.to === sel);
    return `<path class="edge${on ? ' on' : sel ? ' off' : ''}" d="M${x1} ${y1}C${x1} ${y1 + d} ${x2} ${y2 - d} ${x2} ${y2}" marker-end="url(#arrow)"><title>${esc(e.names.join(', '))}</title></path>`;
  };
  const near = new Set(edges.flatMap((e) => (e.from === sel ? [e.to] : e.to === sel ? [e.from] : [])));
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const node = (b) => `<g class="node ${b.kind}${b.id === sel ? ' sel' : ''}${sel && b.id !== sel && !near.has(b.id) ? ' far' : ''}" data-id="${b.id}" tabindex="0" role="button" aria-label="${esc(b.title)}" transform="translate(${at[b.id].x} ${at[b.id].y})">
    <title>${esc(b.title)}</title><rect width="${W}" height="${H}" rx="8"/><rect class="tag" width="5" height="${H}" rx="2.5" style="fill:${colour(b)}"/>
    <text x="16" y="25" class="name">${esc(cut(b.title, 23))}</text><text x="16" y="43" class="sub">${esc(cut(b.sub, 31))}</text>${flag(b) ? `<circle class="flag" cx="${W - 12}" cy="12" r="4.5"/>` : ''}</g>`;
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><marker id="arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>${edges.map(line).join('')}${blocks.map(node).join('')}</svg>`;
}
