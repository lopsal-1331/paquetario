/* =========================================================
   Esquemario — editor, layout, colours and fonts
   ========================================================= */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const MM = 96 / 25.4;                // px per mm (at zoom 1)
const PAGE_W = 297 * MM, PAGE_H = 210 * MM;
const PAD_X = 10 * MM, PAD_TOP = 9 * MM, FOOT = 10 * MM;
const GAP = 3.6 * MM;
const CONTENT_W = PAGE_W - 2 * PAD_X;
const COL_W = (CONTENT_W - 2 * GAP) / 3;

const DEFAULTS = {
  caja: '#2F8F83', titulo: '#0D5C56', negrita: '#1F2328',
  'fuente-titulos': 'Fredoka', 'fuente-texto': 'Fredoka', letra: '100', 'subrayar-negrita': 'no', formato: 'a4',
};
const PALETA = [
  '#BDDC7D', '#812644', '#F25595', '#36708A', '#C7D9E5', '#AE9474',
  '#DDCEBA', '#806B29', '#F7EDAB', '#DD4E28', '#EBC75C', '#025054',
  '#2F8F83', '#0D5C56', '#5B4B8A', '#1F2328', '#4A4F57', '#8A9099',
];

const src = $('#src');
let state = { recent: [], combos: [], zoom: null };
let lib = { root: '', subjects: [] };
let current = null;          // { file, subject }
let systemFonts = [];
let installed = [];          // [{file, family, weight, style}]

/* ---------------------------------------------------------
   Front matter (the settings of each topic live in its .md)
   --------------------------------------------------------- */
function splitFront(text) {
  const m = text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(\n|$)/);
  if (!m) return { meta: {}, body: text, bodyStart: 0, raw: null };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^\s*([\w\-ñáéíóú]+)\s*:\s*(.*?)\s*$/i);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].replace(/^["']|["']$/g, '');
  }
  const lineCount = m[0].split('\n').length - (m[2] ? 1 : 0);
  return { meta, body: text.slice(m[0].length), bodyStart: lineCount, raw: m[0] };
}

function getMeta() {
  return { ...DEFAULTS, ...splitFront(src.value).meta };
}

function setMeta(key, value, { relayout = true } = {}) {
  const text = src.value;
  const fm = splitFront(text);
  let out;
  const line = `${key}: ${value}`;
  if (fm.raw) {
    const inner = fm.raw.replace(/^---[ \t]*\n/, '').replace(/\n---[ \t]*\n?$/, '');
    const lines = inner.split('\n');
    const idx = lines.findIndex((l) => l.trim().toLowerCase().startsWith(key + ':'));
    if (idx >= 0) lines[idx] = line; else lines.push(line);
    out = `---\n${lines.join('\n')}\n---\n` + text.slice(fm.raw.length);
  } else {
    out = `---\n${line}\n---\n\n` + text;
  }
  const pos = src.selectionStart + (out.length - text.length);
  const scroll = src.scrollTop;
  src.value = out;
  src.selectionStart = src.selectionEnd = Math.max(0, pos);
  src.scrollTop = scroll;
  saveSoon();
  applyMeta();
  if (relayout) scheduleRender(0);
}

/* ---------------------------------------------------------
   Reading the text → pages and boxes
   --------------------------------------------------------- */
function parse(text) {
  const { meta, body, bodyStart } = splitFront(text);
  const lines = body.split('\n');
  const sections = [];
  let sec = null, card = null;

  const newSection = (title, line) => {
    let num = '';
    const m = title.match(/^(\d+[\w.]*)\s+(?:[·\-–|:]\s*)?(.+)$/);
    if (m) { num = m[1]; title = m[2]; }
    sec = { num, title, sub: '', tag: '', items: [], line };
    sections.push(sec);
    card = null;
  };

  lines.forEach((raw, k) => {
    const i = k + bodyStart;
    const line = raw.replace(/\s+$/, '');
    let m;
    if ((m = line.match(/^#\s+(.*)$/))) { newSection(m[1].trim(), i); return; }
    if ((m = line.match(/^##(?:\s+(.*))?$/))) {
      if (!sec) newSection('', i);
      let title = (m[1] || '').trim();
      let wide = false;
      const w = title.match(/\s*\{(ancha|fila|completa)\}\s*$/i);
      if (w) { wide = true; title = title.slice(0, w.index).trim(); }
      card = { type: 'card', title, wide, lines: [], line: i };
      sec.items.push(card);
      return;
    }
    if (/^---+$/.test(line.trim()) && sec) { sec.items.push({ type: 'break' }); card = null; return; }
    if (!sec) return;
    if (!card) {
      if (!line.trim()) return;
      if ((m = line.trim().match(/^\[(.+)\]$/))) { sec.tag = m[1]; return; }
      sec.sub = sec.sub ? sec.sub + ' ' + line.trim() : line.trim();
      return;
    }
    card.lines.push(raw);
  });
  return { meta, sections };
}

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function tex(src, display) {
  if (!window.katex) return esc(src);
  try {
    return katex.renderToString(src, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'html' });
  } catch (e) {
    return `<span class="tex-err" title="${esc(e.message)}">${esc(src)}</span>`;
  }
}

function inline(s) {
  const codes = [], maths = [];
  // formulas: $$…$$ or $…$ (no space next to the $, as in Obsidian; \$ is a normal dollar)
  s = s.replace(/`([^`]+)`/g, (m) => m.replace(/\$/g, '\u0002'))
    .replace(/\$\$(.+?)\$\$/g, (_, t) => { maths.push(tex(t, true)); return `\u0001${maths.length - 1}\u0001`; })
    .replace(/(^|[^\\$])\$(?=\S)([^$]*?\S)\$(?!\d)/g, (_, pre, t) => { maths.push(tex(t, false)); return `${pre}\u0001${maths.length - 1}\u0001`; })
    .replace(/\\\$/g, '$')
    .replace(/\u0002/g, '$');
  s = esc(s).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/==(.+?)==/g, '<mark>$1</mark>')
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^\w])_(?!\s)(.+?)_(?![\w])/g, '$1<em>$2</em>')
    .replace(/\^([^\s^][^^]*?)\^/g, '<sup>$1</sup>')
    .replace(/~([^\s~][^~]*?)~/g, '<sub>$1</sub>')
    .replace(/&lt;-&gt;/g, '↔')
    .replace(/-&gt;/g, '→')
    .replace(/&lt;-/g, '←')
    .replace(/=&gt;/g, '⇒');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${codes[n]}</code>`)
    .replace(/\u0001(\d+)\u0001/g, (_, n) => maths[n]);
}

const LIST_RE = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;

function renderBlocks(lines) {
  let html = '';
  let para = [];
  const flushPara = () => {
    if (para.length) html += `<p>${inline(para.join(' '))}</p>`;
    para = [];
  };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { flushPara(); i++; continue; }

    if (t.startsWith('$$')) {                      // block equation
      flushPara();
      let body;
      if (t.length > 4 && t.endsWith('$$')) { body = t.slice(2, -2); i++; }
      else {
        const acc = [t.slice(2)];
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) acc.push(lines[i++]);
        if (i < lines.length) { acc.push(lines[i].trim().slice(0, -2)); i++; }
        body = acc.join('\n');
      }
      html += `<div class="ecuacion">${tex(body.trim(), true)}</div>`;
      continue;
    }

    if (t.startsWith('|')) {                       // table
      flushPara();
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++].trim());
      const cells = (r) => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const isSep = (r) => /^\|?[\s:\-|]+\|?$/.test(r) && r.includes('-');
      let head = null, bodyRows = rows;
      if (rows.length > 1 && isSep(rows[1])) { head = cells(rows[0]); bodyRows = rows.slice(2); }
      html += '<table>';
      if (head) html += '<thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead>';
      html += '<tbody>' + bodyRows.filter((r) => !isSep(r))
        .map((r) => '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
      continue;
    }

    if (t.startsWith('>')) {                       // note
      flushPara();
      const inner = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) inner.push(lines[i++].trim().replace(/^>\s?/, ''));
      html += `<div class="nota">${renderBlocks(inner)}</div>`;
      continue;
    }

    if (t.startsWith('=>')) {                      // flow
      flushPara();
      const steps = t.slice(2).split(/\s*(?:->|→)\s*/).map((s) => s.trim()).filter(Boolean);
      html += '<div class="flujo">' +
        steps.map((s) => `<span class="paso">${inline(s)}</span>`).join('<span class="fl">→</span>') + '</div>';
      i++;
      continue;
    }

    if (LIST_RE.test(line)) {                      // lists (nested)
      flushPara();
      const items = [];
      while (i < lines.length) {
        const l = lines[i];
        const m = l.match(LIST_RE);
        if (m) {
          items.push({ indent: m[1].replace(/\t/g, '  ').length, ordered: /\d/.test(m[2]), text: m[3] });
          i++;
        } else if (l.trim() && /^\s+/.test(l) && items.length) {
          items[items.length - 1].text += ' ' + l.trim();
          i++;
        } else break;
      }
      const stack = [];
      for (const it of items) {
        while (stack.length && it.indent < stack[stack.length - 1].indent) {
          html += `</li></${stack.pop().tag}>`;
        }
        const top = stack[stack.length - 1];
        if (!top || it.indent > top.indent) {
          const tag = it.ordered ? 'ol' : 'ul';
          stack.push({ indent: it.indent, tag });
          html += `<${tag}><li>${inline(it.text)}`;
        } else {
          html += `</li><li>${inline(it.text)}`;
        }
      }
      while (stack.length) html += `</li></${stack.pop().tag}>`;
      continue;
    }

    para.push(t);
    i++;
  }
  flushPara();
  return html;
}

/* ---------------------------------------------------------
   Layout: boxes in 3 columns, automatic pages
   --------------------------------------------------------- */
function headerHTML(sec, cont) {
  const title = inline(sec.title || '') + (cont ? ' <span style="opacity:.55;font-weight:500">(cont.)</span>' : '');
  return `<header class="ph">
      ${sec.num ? `<div class="num">${esc(sec.num)}</div>` : ''}
      <div class="tt"><h1>${title}</h1>${sec.sub ? `<p class="sub">${inline(sec.sub)}</p>` : ''}</div>
      ${sec.tag ? `<div class="tag">${inline(sec.tag)}</div>` : ''}
    </header>`;
}

function cardHTML(c) {
  return `${c.title ? `<h2>${inline(c.title)}</h2>` : ''}<div class="body">${renderBlocks(c.lines)}</div>`;
}

function fullMeta(meta) { return { ...DEFAULTS, ...meta }; }
const fam = (f) => `"${f}", "Fredoka", sans-serif`;

// Colours, fonts and size of a topic → CSS variables of its pages
function pageVars(meta) {
  const m = fullMeta(meta);
  const c = (k) => (validHex(m[k]) ? m[k] : DEFAULTS[k]);
  const size = Math.min(160, Math.max(60, parseInt(m.letra, 10) || 100));
  return `--caja:${c('caja')};--titulo:${c('titulo')};--negrita:${c('negrita')};` +
    `--sobre-titulo:${luminance(c('titulo')) > 0.45 ? '#1f2328' : '#ffffff'};` +
    `--f-titulos:${fam(m['fuente-titulos']).replace(/"/g, "'")};--f-texto:${fam(m['fuente-texto']).replace(/"/g, "'")};` +
    `--escala:${size / 100}`;
}

function measurePage(meta) {
  const m = $('#measure');
  m.innerHTML = '';
  const page = document.createElement('section');
  page.className = 'page' + (fullMeta(meta)['subrayar-negrita'] === 'si' ? ' bold-hl' : '');
  page.setAttribute('style', pageVars(meta));
  m.appendChild(page);
  return page;
}

// Shares out boxes (in order) in ≤3 contiguous columns, as even as possible
function balance(cards, forced) {
  const n = cards.length;
  const pre = [0];
  for (const c of cards) pre.push(pre[pre.length - 1] + c.h);
  const H = (a, b) => (b > a ? pre[b] - pre[a] + GAP * (b - a - 1) : 0);
  let best = null;
  for (let i = 0; i <= n; i++) {
    for (let j = i; j <= n; j++) {
      if (forced.some((f) => f !== i && f !== j)) continue;
      const h = Math.max(H(0, i), H(i, j), H(j, n));
      // with the same height, fill the columns on the left first
      if (!best || h < best.h - 0.5 || (Math.abs(h - best.h) <= 0.5 && (i > best.i || (i === best.i && j > best.j)))) {
        best = { h, i, j };
      }
    }
  }
  if (!best) return null;
  return { h: best.h, cols: [cards.slice(0, best.i), cards.slice(best.i, best.j), cards.slice(best.j)] };
}

function layout(parsed) {
  const page = measurePage(parsed.meta);
  const out = [];
  let warnings = 0;

  for (const sec of parsed.sections) {
    page.innerHTML = headerHTML(sec, false);
    const hdr = page.firstElementChild;
    const hdrH = hdr.getBoundingClientRect().height + 4 * MM;
    const continuo = fullMeta(parsed.meta).formato === 'continuo';
    const AREA = continuo ? 1e7 : PAGE_H - PAD_TOP - hdrH - FOOT;   // continuous: no page breaks

    // measure each box at its width
    const items = sec.items.map((it) => {
      if (it.type !== 'card') return it;
      const el = document.createElement('div');
      el.className = 'card';
      el.style.position = 'relative';
      el.style.width = (it.wide ? CONTENT_W : COL_W) + 'px';
      el.innerHTML = cardHTML(it);
      page.appendChild(el);
      const h = el.getBoundingClientRect().height;
      el.remove();
      return { ...it, h, html: el.innerHTML };
    });

    let placed = [], y = 0, nPages = 0;
    const flush = () => {
      const used = placed.reduce((m, p) => Math.max(m, p.y + p.c.h), 0);
      out.push({
        sec, meta: parsed.meta, cont: nPages > 0, cards: placed,
        area: continuo ? used : AREA,
        height: continuo ? Math.max(PAGE_H, PAD_TOP + hdrH + used + FOOT) : PAGE_H,
      });
      nPages++; placed = []; y = 0;
    };
    const put = (c, x, top, w) => {
      const over = c.h > AREA + 0.5;
      if (over) warnings++;
      placed.push({ c, x, y: top, w, over });
    };

    // cut into stretches: normal boxes (with breaks) separated by wide boxes
    const segs = [];
    let cur = [];
    for (const it of items) {
      if (it.type === 'card' && it.wide) { if (cur.length) segs.push(cur); segs.push(it); cur = []; }
      else cur.push(it);
    }
    if (cur.length) segs.push(cur);

    for (const seg of segs) {
      if (!Array.isArray(seg)) {                         // wide box
        if (y > 0 && y + seg.h > AREA) flush();
        put(seg, 0, y, CONTENT_W);
        y += seg.h + GAP;
        continue;
      }
      let rest = seg;
      while (rest.some((x) => x.type === 'card')) {
        while (rest.length && rest[0].type === 'break') rest = rest.slice(1);
        const cards = [], forced = [];
        for (const x of rest) {
          if (x.type === 'break') { if (forced[forced.length - 1] !== cards.length) forced.push(cards.length); }
          else cards.push(x);
        }
        const A = AREA - y;
        const bal = forced.length <= 2 ? balance(cards, forced) : null;
        if (bal && bal.h <= A) {
          bal.cols.forEach((col, ci) => {
            let cy = y;
            for (const c of col) { put(c, ci * (COL_W + GAP), cy, COL_W); cy += c.h + GAP; }
          });
          y += bal.h + GAP;
          break;
        }
        // not everything fits: fill columns to the end of the page
        let col = 0, cy = 0, k = 0, took = 0;
        while (k < rest.length && col < 3) {
          const x = rest[k];
          if (x.type === 'break') { if (cy > 0) { col++; cy = 0; } k++; continue; }
          if (cy + x.h <= A || (cy === 0 && y === 0)) {
            put(x, col * (COL_W + GAP), y + cy, COL_W);
            cy += x.h + GAP; k++; took++;
          } else { col++; cy = 0; }
        }
        rest = rest.slice(k);
        flush();
        if (!took) continue;                             // nothing fitted under the wide box: new page
      }
    }
    if (placed.length || nPages === 0) flush();
  }
  return { pages: out, warnings };
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function validHex(h) { return /^#[0-9a-f]{6}$/i.test(h || ''); }

function applyMeta() {
  const m = getMeta();
  const r = document.documentElement.style;
  for (const k of ['caja', 'titulo', 'negrita']) {
    const v = validHex(m[k]) ? m[k] : DEFAULTS[k];
    r.setProperty('--' + k, v);
    $(`.swatch-btn[data-slot="${k}"] i`).style.background = v;
  }
  const vars = pageVars(m).split(';').map((d) => d.split(/:(.*)/s));
  $$('#pages .page').forEach((p) => vars.forEach(([k, v]) => p.style.setProperty(k, v)));
  for (const k of ['fuente-titulos', 'fuente-texto']) {
    const s = $(`.font-btn[data-slot="${k}"] span`);
    s.textContent = m[k];
    s.style.fontFamily = fam(m[k]);
  }
  const size = Math.min(160, Math.max(60, parseInt(m.letra, 10) || 100));
  $('#size').value = size;
  $('#size-val').textContent = size + ' %';
  $('#bold-hl').checked = m['subrayar-negrita'] === 'si';
  $('#continuo').checked = m.formato === 'continuo';
  $$('#pages .page').forEach((p) => p.classList.toggle('bold-hl', m['subrayar-negrita'] === 'si'));
}

async function loadFontsFor(metas) {
  const loads = [];
  for (const meta of metas) {
    const m = fullMeta(meta);
    loads.push(document.fonts.load(`700 12px "${m['fuente-titulos']}"`),
      document.fonts.load(`400 12px "${m['fuente-texto']}"`),
      document.fonts.load(`700 12px "${m['fuente-texto']}"`));
  }
  await Promise.all(loads.map((p) => p.catch(() => {})));
}

// docs: [{ text, subject }] → pages laid out in #pages
async function renderDocs(docs) {
  const parsedDocs = docs.map((d) => ({ ...parse(d.text), subject: d.subject }));
  await loadFontsFor(parsedDocs.map((p) => p.meta));
  let pages = [], warnings = 0, sections = 0;
  for (const pd of parsedDocs) {
    const r = layout(pd);
    r.pages.forEach((p) => (p.doc = pd.meta.documento || pd.subject || ''));
    pages = pages.concat(r.pages);
    warnings += r.warnings;
    sections += pd.sections.length;
  }
  const total = pages.length;
  // Pages taller than an A4 (continuous panel): their own size in the PDF too
  const sizes = pages.map((p, n) => (p.height > PAGE_H + 1
    ? `@page alto${n} { size: 297mm ${(p.height / MM).toFixed(2)}mm; margin: 0; }` : '')).join('\n');
  $('#page-sizes').textContent = sizes;
  $('#pages').innerHTML = pages.map((p, n) => `
    <section class="page${fullMeta(p.meta)['subrayar-negrita'] === 'si' ? ' bold-hl' : ''}"
      style="${pageVars(p.meta)}${p.height > PAGE_H + 1 ? `;height:${p.height}px;page:alto${n}` : ''}">
      ${headerHTML(p.sec, p.cont)}
      <div class="area" style="height:${p.area}px">
        ${p.cards.map(({ c, x, y, w, over }) =>
          `<div class="card${over ? ' overflow' : ''}" data-line="${c.line}"
                style="left:${x}px;top:${y}px;width:${w}px">${c.html}</div>`).join('')}
      </div>
      <footer class="pf"><span>${inline(p.doc)}</span><span>${n + 1} / ${total}</span></footer>
    </section>`).join('');
  $('#measure').innerHTML = '';
  return { total, warnings, sections };
}

async function render() {
  if (!current) {
    $('#pages').innerHTML = ('<div class="empty-lib" style="font-size:14px;margin-top:80px">' + say('Choose a topic on the left, or create a subject with ＋.') + '</div>');
    $('#status-pages').textContent = '';
    return;
  }
  const { total, warnings, sections } = await renderDocs([{ text: src.value, subject: current.subject }]);
  $('#status-pages').textContent = total === 1 ? say('1 page') : `${total} ${say('pages')}`;
  const msg = $('#status-msg');
  if (!sections) {
    setStatus(say('Start a page with “# Title” and a box with “## Title”.'));
  } else if (warnings) {
    msg.textContent = `⚠ ${warnings} ${say('box(es) do not fit in a page: split them or use a smaller font.')}`;
    msg.className = 'warn';
  } else if (msg.className === 'warn') {
    setStatus(say('Ready'));
  }
}

let renderTimer;
function scheduleRender(ms = 250) {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, ms);
}

function setStatus(t) {
  const m = $('#status-msg');
  m.textContent = t;
  m.className = '';
}

/* ---------------------------------------------------------
   Zoom of the preview
   --------------------------------------------------------- */
function setZoom(z, save = true) {
  $('#pages').style.zoom = z / 100;
  $('#zoom').value = z;
  if (save) { state.zoom = z; persist(); }
}
function fitZoom() {
  const w = $('#preview-pane').clientWidth - 50;
  return Math.max(40, Math.min(160, Math.floor((w / PAGE_W) * 100 / 5) * 5));
}

/* ---------------------------------------------------------
   Library: subjects (folders) and topics (.md)
   --------------------------------------------------------- */
const tilde = (p) => p.replace(/^\/home\/[^/]+/, '~');

let persistTimer;
function persistSoon() { clearTimeout(persistTimer); persistTimer = setTimeout(persist, 500); }
function persist() {
  state.lastFile = current ? current.file : null;
  window.api.saveState(state);
}

let saveTimer, savePending = false;
function saveSoon() {
  if (!current) return;
  savePending = true;
  updateTitle();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 600);
}
async function saveNow() {
  clearTimeout(saveTimer);
  if (!current || !savePending) return;
  savePending = false;
  await window.api.libWrite({ file: current.file, text: src.value });
  updateTitle();
  refreshDot();
}

function updateTitle() {
  const f = $('#filename');
  f.textContent = current ? current.path : say('no topic open');
  f.classList.toggle('dirty', savePending);
  document.title = current ? `${current.name} · ${current.subject} — Esquemario` : 'Esquemario';
}

function topicDot(text) {
  const c = splitFront(text).meta.caja;
  return validHex(c) ? c : DEFAULTS.caja;
}
function refreshDot() {
  const el = current && $(`.topic[data-file="${CSS.escape(current.file)}"] i`);
  if (el) el.style.background = topicDot(src.value);
}

/* Tree: subjects (folders of the root) → subfolders at any depth → topics (.md) */
const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' });
// children of a folder in order (subfolders and topics mixed by name: «01 …», «02 Block/», …)
const children = (n) => [...n.folders.map((f) => ({ folder: f, name: f.name })), ...n.temas.map((t) => ({ tema: t, name: t.name }))].sort(byName);
const allTopics = (n) => children(n).flatMap((c) => (c.tema ? [c.tema] : allTopics(c.folder)));
function* walk(n) { yield n; for (const f of n.folders) yield* walk(f); }
const allFolders = () => lib.subjects.flatMap((s) => [...walk(s)]);
const findFolder = (dir) => allFolders().find((n) => n.dir === dir);
const folderOf = (file) => allFolders().find((n) => n.temas.some((t) => t.file === file));
const parentDir = (p) => p.slice(0, p.lastIndexOf('/'));
function subjectOf(p) { return lib.subjects.find((s) => p === s.dir || p.startsWith(s.dir + '/')); }
// «Subject › Sub › Sub» of a folder
const folderLabel = (dir) => dir.slice(lib.root.length + 1).split('/').join(' › ');

async function loadLib() {
  lib = await window.api.libList();
  state.libRoot = lib.root;
  const dots = {};
  await Promise.all(lib.subjects.flatMap(allTopics).map(async (t) => {
    const txt = t.file === current?.file ? src.value : await window.api.libRead(t.file);
    dots[t.file] = topicDot(txt || '');
  }));
  const open = new Set(state.openSubjects || []);
  if (current) for (let d = parentDir(current.file); d.length > lib.root.length; d = parentDir(d)) open.add(d);
  const topicHTML = (t) => `
    <div class="topic${t.file === current?.file ? ' on' : ''}" draggable="true" data-file="${esc(t.file)}" data-name="${esc(t.name)}">
      <i style="background:${dots[t.file]}"></i><span>${esc(t.name)}</span></div>`;
  const nodeHTML = (n, isSubj) => `
    <div class="node ${isSubj ? 'subj' : 'folder'}${open.has(n.dir) ? ' open' : ''}" data-dir="${esc(n.dir)}" data-name="${esc(n.name)}"${isSubj ? '' : ' draggable="true"'}>
      <div class="row"><span class="tw">▸</span>${isSubj ? '' : '<span class="ficon">▤</span>'}<span class="name">${esc(n.name)}</span>
        <button class="add-folder" title="${say('New subfolder')}">⊞</button><button class="add" title="${say('New topic')}">＋</button></div>
      <div class="temas">${children(n).map((c) => (c.tema ? topicHTML(c.tema) : nodeHTML(c.folder, false))).join('') ||
        ('<div class="empty-lib" style="padding:4px 8px">' + say('Empty · ＋ topic · ⊞ subfolder') + '</div>')}</div>
    </div>`;
  $('#tree').innerHTML = lib.subjects.length ? lib.subjects.map((s) => nodeHTML(s, true)).join('')
    : ('<div class="empty-lib">' + say('There are no subjects yet.') + '<br>' + say('Press ＋ to create the first one.') + '</div>');
  $('#btn-root').textContent = '📁 ' + tilde(lib.root);
  $('#btn-root').title = (say('Library folder:') + ' ') + lib.root + ("\n" + say('Click to change it'));
}

async function openTopic(file) {
  await saveNow();
  const text = await window.api.libRead(file);
  const subj = subjectOf(file), folder = folderOf(file);
  if (text == null || !subj || !folder) { current = null; src.value = ''; afterSwitch(); return; }
  const t = folder.temas.find((x) => x.file === file);
  const sub = folder.dir.slice(subj.dir.length + 1);
  current = { file, subject: subj.name, dir: subj.dir, folder: folder.dir, name: t.name,
    path: [subj.name, ...(sub ? sub.split('/') : []), t.name].join(' › ') };
  src.value = text;
  src.scrollTop = 0;
  afterSwitch();
}

function afterSwitch() {
  $('#editor-pane').classList.toggle('disabled', !current);
  $$('.topic').forEach((el) => el.classList.toggle('on', el.dataset.file === current?.file));
  updateTitle(); applyMeta(); render(); persist();
  $('#preview-pane').scrollTop = 0;
}

// Name dialog (our own prompt)
function ask(title, value = '') {
  return new Promise((resolve) => {
    const m = $('#ask');
    $('#ask-title').textContent = title;
    const inp = $('#ask-input');
    inp.value = value;
    m.classList.remove('hidden');
    inp.focus(); inp.select();
    const done = (v) => { m.classList.add('hidden'); $('#ask-form').onsubmit = null; $('#ask-cancel').onclick = null; resolve(v); };
    $('#ask-form').onsubmit = (e) => { e.preventDefault(); done(inp.value.trim() || null); };
    $('#ask-cancel').onclick = () => done(null);
  });
}

async function guard(fn) {
  try { return await fn(); } catch (e) { setStatus('⚠ ' + (e.message || e).toString().replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
}

function markOpen(dir) {
  const s = new Set(state.openSubjects || []);
  for (let d = dir; d.length > lib.root.length; d = parentDir(d)) s.add(d);
  state.openSubjects = [...s];
}

async function newSubject() {
  const name = await ask(say('New subject'), '');
  if (!name) return;
  await guard(async () => {
    const dir = await window.api.libNewSubject(name);
    markOpen(dir);
    await loadLib();
    await newTopic(dir);
  });
}

async function newFolder(parent) {
  const name = await ask(`${say('New subfolder in')} ${folderLabel(parent)}`, '');
  if (!name) return;
  await guard(async () => {
    const dir = await window.api.libNewFolder({ parent, name });
    if (!dir) return;
    markOpen(dir);
    await loadLib();
    persistSoon();
  });
}

function topicTemplate(subjName, num, title, meta) {
  const m = fullMeta(meta);
  return `---\ncaja: ${m.caja}\ntitulo: ${m.titulo}\nnegrita: ${m.negrita}\n` +
    `fuente-titulos: ${m['fuente-titulos']}\nfuente-texto: ${m['fuente-texto']}\nletra: ${m.letra}\n` +
    `subrayar-negrita: ${m['subrayar-negrita']}\nformato: ${m.formato}\n---\n\n` +
    `# ${num} ${title}\n${say('Subtitle of the topic')}\n[${subjName.toUpperCase()}]\n\n## ${say('First box')}\n- \n`;
}

async function newTopic(dir) {
  const node = findFolder(dir), subj = subjectOf(dir);
  if (!node || !subj) return;
  const nums = node.temas.map((t) => parseInt(t.name, 10)).filter((n) => !isNaN(n));
  const next = String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, '0');
  const name = await ask(`${say('New topic in')} ${folderLabel(dir)}`, `${next} `);
  if (!name) return;
  // inherits colours and fonts: from the open topic if it is of this subject, otherwise from the last topic of the folder/subject
  let meta = {};
  const prev = node.temas.length ? node.temas : allTopics(subj);
  if (current && current.dir === subj.dir) meta = splitFront(src.value).meta;
  else if (prev.length) meta = splitFront(await window.api.libRead(prev[prev.length - 1].file) || '').meta;
  const m = name.match(/^(\d+[\w.]*)\s+(.*)$/);
  const text = topicTemplate(subj.name, m ? m[1] : next, m ? m[2] : name, meta);
  await guard(async () => {
    const file = await window.api.libNewTopic({ dir, name, text });
    await saveNow();
    markOpen(dir);
    await loadLib();
    await openTopic(file);
    src.focus();
  });
}

// kind: 'topic' | 'folder' | 'subject'
const KIND = { topic: say('topic'), folder: say('folder'), subject: say('subject') };
const movedPath = (p, from, to) => (p === from ? to : p.startsWith(from + '/') ? to + p.slice(from.length) : p);

async function renameItem(path, oldName, kind) {
  const name = await ask(`${say('Rename')} ${KIND[kind]}`, oldName);
  if (!name || name === oldName) return;
  await saveNow();
  await guard(async () => {
    const to = await window.api.libRename({ from: path, name });
    if (!to) return;
    const reopen = current && movedPath(current.file, path, to);
    state.openSubjects = (state.openSubjects || []).map((d) => movedPath(d, path, to));
    await loadLib();
    if (reopen) await openTopic(reopen);
  });
}

async function trashItem(path, name, kind) {
  const what = { topic: `${say('the topic “')}${name}${say('”')}`, folder: `${say('the folder “')}${name}${say('” and everything in it')}`,
    subject: `${say('the subject “')}${name}${say('” and all its topics')}` }[kind];
  if (!confirm(`${say('Move')} ${what} ${say('to the trash?')}`)) return;
  await saveNow();
  await guard(async () => {
    await window.api.libTrash(path);
    if (current && (current.file === path || current.file.startsWith(path + '/'))) { current = null; src.value = ''; }
    await loadLib();
    afterSwitch();
    setStatus(`${say('Moved to the trash:')} ${name}`);
  });
}

function showCtx(e, items) {
  e.preventDefault();
  closePops();
  const ctx = $('#ctx');
  ctx.innerHTML = items.map((it, i) => `<button data-i="${i}" class="${it.danger ? 'danger' : ''}">${it.label}</button>`).join('');
  ctx.onclick = (ev) => { const i = ev.target.closest('[data-i]')?.dataset.i; if (i !== undefined) { closePops(); items[+i].run(); } };
  ctx.classList.remove('hidden');
  ctx.style.left = Math.min(window.innerWidth - ctx.offsetWidth - 8, e.clientX) + 'px';
  ctx.style.top = Math.max(8, Math.min(window.innerHeight - ctx.offsetHeight - 8, e.clientY)) + 'px';
}

$('#tree').addEventListener('click', (e) => {
  const node = e.target.closest('.node');
  if (e.target.closest('.add')) { newTopic(node.dataset.dir); return; }
  if (e.target.closest('.add-folder')) { newFolder(node.dataset.dir); return; }
  const topic = e.target.closest('.topic');
  if (topic) { openTopic(topic.dataset.file); return; }
  if (e.target.closest('.node > .row')) {
    node.classList.toggle('open');
    state.openSubjects = $$('.node.open').map((x) => x.dataset.dir);
    persistSoon();
  }
});

// Can `path` (topic or folder) be moved to the folder `toDir`?
const canMove = (path, toDir) => parentDir(path) !== toDir && toDir !== path && !toDir.startsWith(path + '/');

async function moveItem(path, toDir) {
  if (!canMove(path, toDir) || !findFolder(toDir)) return;
  await saveNow();
  await guard(async () => {
    const to = await window.api.libMove({ file: path, toDir });
    const reopen = current && movedPath(current.file, path, to);
    state.openSubjects = (state.openSubjects || []).map((d) => movedPath(d, path, to));
    markOpen(toDir);
    await loadLib();
    if (reopen) await openTopic(reopen);
    setStatus(`${say('Moved “')}${path.split('/').pop().replace(/\.md$/, '')}${say('”')} ${say('to')} ${folderLabel(toDir)}`);
  });
}

function moveMenu(e, path) {
  const targets = allFolders().filter((n) => canMove(path, n.dir));
  if (!targets.length) { setStatus(say('There is no other folder: create a subject with ＋ or a subfolder with ⊞.')); return; }
  setTimeout(() => showCtx(e, [
    ...targets.map((n) => ({ label: '→ ' + esc(folderLabel(n.dir)), run: () => moveItem(path, n.dir) })),
    { label: say('＋ New subject…'), run: async () => {
      const name = await ask(say('New subject'), '');
      if (!name) return;
      await guard(async () => { const dir = await window.api.libNewSubject(name); await loadLib(); await moveItem(path, dir); });
    } },
  ]), 0);
}

// Drag a topic or a subfolder onto another folder/subject
let dragPath = null;
$('#tree').addEventListener('dragstart', (e) => {
  const t = e.target.closest('.topic, .folder');
  if (!t) return;
  e.stopPropagation();
  dragPath = t.dataset.file || t.dataset.dir;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', t.dataset.name);
  t.classList.add('dragging');
});
$('#tree').addEventListener('dragend', () => {
  dragPath = null;
  $$('.dragging, .drop').forEach((x) => x.classList.remove('dragging', 'drop'));
});
$('#tree').addEventListener('dragover', (e) => {
  const node = e.target.closest('.node');
  if (!dragPath || !node) return;
  const ok = canMove(dragPath, node.dataset.dir);
  $$('.node.drop').forEach((x) => x !== node && x.classList.remove('drop'));
  node.classList.toggle('drop', ok);
  if (ok) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
});
$('#tree').addEventListener('dragleave', (e) => {
  const node = e.target.closest('.node');
  if (node && !node.contains(e.relatedTarget)) node.classList.remove('drop');
});
$('#tree').addEventListener('drop', (e) => {
  const node = e.target.closest('.node');
  if (!dragPath || !node) return;
  e.preventDefault();
  const p = dragPath;
  dragPath = null;
  node.classList.remove('drop');
  moveItem(p, node.dataset.dir);
});

$('#tree').addEventListener('contextmenu', (e) => {
  const topic = e.target.closest('.topic');
  const node = e.target.closest('.node');
  if (topic) {
    const { file, name } = topic.dataset;
    showCtx(e, [
      { label: say('Open'), run: () => openTopic(file) },
      { label: say('Rename…'), run: () => renameItem(file, name, 'topic') },
      { label: say('Move to…'), run: () => moveMenu(e, file) },
      { label: say('Export topic PDF'), run: async () => { await openTopic(file); exportTopic(); } },
      { label: say('Move to trash'), danger: true, run: () => trashItem(file, name, 'topic') },
    ]);
  } else if (node) {
    const { dir, name } = node.dataset;
    const kind = node.classList.contains('subj') ? 'subject' : 'folder';
    showCtx(e, [
      { label: say('New topic…'), run: () => newTopic(dir) },
      { label: say('New subfolder…'), run: () => newFolder(dir) },
      { label: `${say('Export PDF of the')} ${KIND[kind]}`, run: () => exportSubject(dir) },
      { label: say('Rename…'), run: () => renameItem(dir, name, kind) },
      ...(kind === 'folder' ? [{ label: say('Move to…'), run: () => moveMenu(e, dir) }] : []),
      { label: say('Open the folder'), run: () => window.api.openPath(dir) },
      { label: say('Move to trash'), danger: true, run: () => trashItem(dir, name, kind) },
    ]);
  }
});
$('#btn-new-subject').onclick = newSubject;
$('#btn-root').onclick = async () => {
  const root = await window.api.libChooseRoot();
  if (!root) return;
  await saveNow();
  state.libRoot = root;
  current = null; src.value = '';
  await loadLib(); afterSwitch();
};

/* ---------- PDF ---------- */
function pdfDone(p) {
  const msg = $('#status-msg');
  msg.className = '';
  msg.innerHTML = `${say('PDF saved:')} ${esc(tilde(p))} · <a href="#" id="open-pdf" style="color:var(--ui-accent)">${say('open')}</a>`;
  $('#open-pdf').onclick = (e) => { e.preventDefault(); window.api.openPath(p); };
}
const cleanName = (s) => s.replace(/[\/\\:*?"<>|]/g, '').trim();

async function exportTopic() {
  if (!current) { setStatus(say('Open a topic first.')); return; }
  await saveNow();
  await render();
  setStatus(say('Making the PDF…'));
  const p = await window.api.exportPDF({ suggested: cleanName(`${current.subject} - ${current.name}`) });
  if (p) pdfDone(p); else setStatus(say('Ready'));
}

async function exportSubject(dir = current?.dir) {
  const node = dir && findFolder(dir), subj = dir && subjectOf(dir);
  if (!node || !subj) { setStatus(say('Open a topic or choose a subject (right click).')); return; }
  const temas = allTopics(node);
  if (!temas.length) { setStatus(say('That folder has no topics.')); return; }
  await saveNow();
  setStatus(`${say('Laying out')} ${temas.length} ${say('topics…')}`);
  const docs = [];
  for (const t of temas) docs.push({ text: (await window.api.libRead(t.file)) || '', subject: subj.name });
  const { total } = await renderDocs(docs);
  setStatus(`${say('Making the PDF (')}${total} ${say('pages)…')}`);
  const p = await window.api.exportPDF({ suggested: cleanName(`${say('Outlines_')}${folderLabel(node.dir).replace(/ › /g, '-').replace(/\s+/g, '_')}`) });
  await render();                          // back to the view of the open topic
  if (p) pdfDone(p); else setStatus(say('Ready'));
}

/* ---------------------------------------------------------
   Editor: insert, shortcuts, go to the box
   --------------------------------------------------------- */
const SNIPPETS = {
  page: ("\n" + say("# 02 New topic\nSubtitle of the topic\n[BLOCK]\n\n## First box\n-") + " \n"),
  card: ("\n" + say("## Title of the box\n-") + " \n"),
  wide: ("\n" + say('## Title of the box {ancha}') + "\n\n"),
  table: (say("| Column | Column |\n|---|---|\n| | |") + "\n"),
  flow: (say('=> Step 1 -> Step 2 -> Step 3') + "\n"),
  note: (say('> Important note') + "\n"),
  math: '$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$\n',
  col: '---\n',
};

function insertAtLine(text) {
  const v = src.value;
  let pos = src.selectionStart;
  const lineStart = v.lastIndexOf('\n', pos - 1) + 1;
  if (pos !== lineStart) {                       // go to the end of the current line
    const e = v.indexOf('\n', pos);
    pos = e === -1 ? v.length : e + 1;
    if (e === -1) text = '\n' + text;
  }
  src.setRangeText(text, pos, pos, 'end');
  src.focus();
  saveSoon(); scheduleRender();
}

// Format marks that toggle: the 1st press opens (or wraps the selection),
// the 2nd press leaves the mark (or removes it if it was empty or the selection already had it).
const MARK_RE = { '**': /\*\*/g, '*': /(?<!\*)\*(?!\*)/g, '==': /==/g, '$$': /\$\$/g };
const startsMark = (s, mark) => s.startsWith(mark) && (mark !== '*' || s[1] !== '*');
const endsMark = (s, mark) => s.endsWith(mark) && (mark !== '*' || s[s.length - 2] !== '*');
function wrapSel(mark) {
  const v = src.value, L = mark.length;
  const { selectionStart: a, selectionEnd: b } = src;
  const sel = v.slice(a, b);
  const before = v.slice(0, a), after = v.slice(b);
  const done = () => { saveSoon(); scheduleRender(); };
  if (sel) {
    if (sel.length >= 2 * L && startsMark(sel, mark) && endsMark(sel, mark)) {       // **text** selected → text
      src.setRangeText(sel.slice(L, -L), a, b, 'select'); return done();
    }
    if (endsMark(before, mark) && startsMark(after, mark)) {                           // text inside **…** → remove
      src.setRangeText(sel, a - L, b + L, 'select'); return done();
    }
    src.setRangeText(mark + sel + mark, a, b, 'select');
    src.setSelectionRange(a + L, b + L);                                               // leaves the text selected
    return done();
  }
  const lineBefore = before.slice(before.lastIndexOf('\n') + 1);
  const openCount = (lineBefore.match(MARK_RE[mark]) || []).length;
  if (openCount % 2 === 1 && startsMark(after, mark)) {
    if (endsMark(before, mark)) { src.setRangeText('', a - L, a + L, 'end'); return done(); } // **|** empty → deleted
    src.setSelectionRange(a + L, a + L); return;                                       // **text|** → **text**|
  }
  src.setRangeText(mark + mark, a, a, 'start');
  src.setSelectionRange(a + L, a + L);
  done();
}

function goToLine(n) {
  const lines = src.value.split('\n');
  let pos = 0;
  for (let i = 0; i < n && i < lines.length; i++) pos += lines[i].length + 1;
  const end = pos + (lines[n] || '').length;
  src.focus();
  const lh = parseFloat(getComputedStyle(src).lineHeight) || 21;
  src.scrollTop = Math.max(0, n * lh - src.clientHeight / 3);
  src.setSelectionRange(pos, end);
}

/* ---------------------------------------------------------
   Colour wheel (HSV)
   --------------------------------------------------------- */
const wheel = $('#wheel');
const wctx = wheel.getContext('2d');
let cSlot = null, hsv = { h: 0, s: 0, v: 1 };

function hsv2rgb(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((x) => Math.round(x * 255));
}
function rgb2hex([r, g, b]) { return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(); }
function hex2hsv(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

function drawWheel() {
  const W = wheel.width, R = W / 2;
  const img = wctx.createImageData(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - R + 0.5, dy = y - R + 0.5, d = Math.hypot(dx, dy);
      const o = (y * W + x) * 4;
      if (d > R) { img.data[o + 3] = 0; continue; }
      const h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
      const [r, g, b] = hsv2rgb(h, d / R, hsv.v);
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b;
      img.data[o + 3] = d > R - 1 ? Math.round((R - d) * 255) : 255;
    }
  }
  wctx.putImageData(img, 0, 0);
}

function placeDot() {
  const R = wheel.width / 2, a = hsv.h * Math.PI / 180;
  const dot = $('#wheel-dot');
  dot.style.left = R + Math.cos(a) * hsv.s * R + 'px';
  dot.style.top = R + Math.sin(a) * hsv.s * R + 'px';
  dot.style.background = rgb2hex(hsv2rgb(hsv.h, hsv.s, hsv.v));
}

let metaTimer;
function commitColor(hex, { redraw = false } = {}) {
  $('#hex').value = hex;
  $('#color-preview').style.background = hex;
  const pages = $$('#pages .page');
  pages.forEach((p) => p.style.setProperty('--' + cSlot, hex));
  $(`.swatch-btn[data-slot="${cSlot}"] i`).style.background = hex;
  if (cSlot === 'titulo') {
    pages.forEach((p) => p.style.setProperty('--sobre-titulo', luminance(hex) > 0.45 ? '#1f2328' : '#ffffff'));
  }
  if (redraw) drawWheel();
  placeDot();
  clearTimeout(metaTimer);
  const slot = cSlot;
  metaTimer = setTimeout(() => setMeta(slot, hex, { relayout: false }), 150);
}

function setFromHex(hex) {
  hsv = hex2hsv(hex);
  $('#val').value = Math.round(hsv.v * 100);
  drawWheel();
  commitColor(hex);
}

function pickAt(ev) {
  const r = wheel.getBoundingClientRect();
  const R = r.width / 2;
  const dx = ev.clientX - r.left - R, dy = ev.clientY - r.top - R;
  hsv.h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
  hsv.s = Math.min(1, Math.hypot(dx, dy) / R);
  commitColor(rgb2hex(hsv2rgb(hsv.h, hsv.s, hsv.v)));
}

wheel.addEventListener('mousedown', (e) => {
  pickAt(e);
  const mv = (ev) => pickAt(ev);
  const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
  window.addEventListener('mousemove', mv);
  window.addEventListener('mouseup', up);
});
$('#val').addEventListener('input', (e) => {
  hsv.v = e.target.value / 100;
  commitColor(rgb2hex(hsv2rgb(hsv.h, hsv.s, hsv.v)), { redraw: true });
});
$('#hex').addEventListener('input', (e) => {
  let v = e.target.value.trim();
  if (!v.startsWith('#')) v = '#' + v;
  if (validHex(v)) setFromHex(v.toUpperCase());
});

function swatches(el, colors) {
  el.innerHTML = colors.map((c) => `<button style="background:${c}" title="${c}" data-c="${c}"></button>`).join('');
  el.onclick = (e) => { const c = e.target.dataset.c; if (c) setFromHex(c); };
}

const SLOT_NAMES = { caja: say('Colour of boxes and underline'), titulo: say('Colour of titles'), negrita: say('Colour of bold text') };

function openColor(slot, anchor) {
  closePops();
  if (!current) { setStatus(say('Open a topic first.')); return; }
  cSlot = slot;
  const pop = $('#color-pop');
  $('.pop-title', pop).textContent = SLOT_NAMES[slot];
  swatches($('#palette'), PALETA);
  swatches($('#recent'), state.recent.length ? state.recent : ['#FFFFFF']);
  const hex = (getMeta()[slot] || DEFAULTS[slot]).toUpperCase();
  hsv = hex2hsv(validHex(hex) ? hex : DEFAULTS[slot]);
  $('#val').value = Math.round(hsv.v * 100);
  $('#hex').value = hex;
  $('#color-preview').style.background = hex;
  drawWheel(); placeDot();
  showPop(pop, anchor);
  pop.dataset.start = hex;
}

function rememberColor() {
  const pop = $('#color-pop');
  if (pop.classList.contains('hidden') || !cSlot) return;
  const hex = $('#hex').value.toUpperCase();
  if (validHex(hex) && hex !== pop.dataset.start) {
    state.recent = [hex, ...state.recent.filter((c) => c !== hex)].slice(0, 12);
    persist();
  }
}

/* ---------- Combinations of 3 colours ---------- */
function renderCombos() {
  const list = $('#combo-list');
  if (!state.combos.length) {
    list.innerHTML = ('<div class="mini">' + say('There are no saved combinations yet.') + '</div>');
    return;
  }
  list.innerHTML = state.combos.map((c, i) => `
    <div class="combo" data-i="${i}">
      <i style="background:${c.caja}"></i><i style="background:${c.titulo}"></i><i style="background:${c.negrita}"></i>
      <span class="mini">${c.caja} · ${c.titulo} · ${c.negrita}</span>
      <button class="del" data-del="${i}" title="${say('Delete')}">✕</button>
    </div>`).join('');
}
$('#combo-list').addEventListener('click', (e) => {
  const del = e.target.dataset.del;
  if (del !== undefined) { state.combos.splice(+del, 1); persist(); renderCombos(); return; }
  const row = e.target.closest('.combo');
  if (!row) return;
  applyCombo(state.combos[+row.dataset.i]);
  renderGen(false);
});
$('#combo-save').addEventListener('click', () => {
  const m = getMeta();
  const c = { caja: m.caja.toUpperCase(), titulo: m.titulo.toUpperCase(), negrita: m.negrita.toUpperCase() };
  if (!state.combos.some((x) => x.caja === c.caja && x.titulo === c.titulo && x.negrita === c.negrita)) {
    state.combos.unshift(c); persist();
  }
  renderCombos(); renderGen(false);
});

/* ---------- Generator of random combinations ----------
   It works in OKLCH (perceived lightness, chroma, hue) so that harmonies look balanced,
   and those without enough contrast are discarded: title and bold are read on white;
   the box is a visible accent but not so dark. */
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const wrapH = (h) => ((h % 360) + 360) % 360;

function oklchToRgb(L, C, H) {
  const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}
// OKLCH colour → hex; if it is out of the sRGB gamut, chroma goes down until it fits
function oklch(L, C, H) {
  let rgb = oklchToRgb(L, C, H);
  while (rgb.some((v) => v < -0.0005 || v > 1.0005) && C > 0) { C -= 0.005; rgb = oklchToRgb(L, Math.max(0, C), H); }
  return rgb2hex(rgb.map((v) => {
    v = Math.min(1, Math.max(0, v));
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  }));
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const GEN_MODES = {
  analoga(h) { const d = pick([-1, 1]) * rnd(25, 50);
    return { caja: [rnd(0.62, 0.78), rnd(0.10, 0.17), h], titulo: [rnd(0.34, 0.46), rnd(0.08, 0.14), h + d], negrita: [rnd(0.32, 0.45), rnd(0.10, 0.17), h - d * 0.8] }; },
  complementaria(h) {
    return { caja: [rnd(0.64, 0.80), rnd(0.10, 0.17), h], titulo: [rnd(0.32, 0.44), rnd(0.07, 0.13), h + 180 + rnd(-15, 15)], negrita: [rnd(0.32, 0.46), rnd(0.11, 0.18), h + rnd(-10, 10)] }; },
  triada(h) { const s = pick([1, -1]);
    return { caja: [rnd(0.64, 0.80), rnd(0.10, 0.16), h], titulo: [rnd(0.33, 0.45), rnd(0.08, 0.13), h + s * 120], negrita: [rnd(0.34, 0.46), rnd(0.11, 0.17), h - s * 120] }; },
  mono(h) {
    return { caja: [rnd(0.66, 0.80), rnd(0.08, 0.15), h], titulo: [rnd(0.33, 0.42), rnd(0.07, 0.12), h + rnd(-6, 6)], negrita: [rnd(0.25, 0.34), rnd(0.04, 0.09), h + rnd(-6, 6)] }; },
  pastel(h) {
    return { caja: [rnd(0.80, 0.88), rnd(0.06, 0.10), h], titulo: [rnd(0.40, 0.50), rnd(0.07, 0.12), h + pick([0, 30, -30, 160, 200])], negrita: [rnd(0.36, 0.48), rnd(0.08, 0.14), h + pick([60, -60, 180])] }; },
  tierra() { const hs = [rnd(35, 75), rnd(75, 105), rnd(120, 160), rnd(20, 45)];
    return { caja: [rnd(0.62, 0.76), rnd(0.06, 0.11), pick(hs)], titulo: [rnd(0.30, 0.42), rnd(0.04, 0.09), pick(hs)], negrita: [rnd(0.32, 0.44), rnd(0.07, 0.12), pick(hs)] }; },
  neon(h) {
    return { caja: [rnd(0.66, 0.78), rnd(0.18, 0.26), h], titulo: [rnd(0.22, 0.30), rnd(0.03, 0.07), h + rnd(-40, 40) + pick([0, 180])], negrita: [rnd(0.42, 0.50), rnd(0.18, 0.26), h + pick([-30, 30, 150, 210])] }; },
};

function genCombo(mode) {
  if (mode === 'sorpresa' || !GEN_MODES[mode]) mode = pick(Object.keys(GEN_MODES));
  let best = null;
  for (let i = 0; i < 300; i++) {
    const raw = GEN_MODES[mode](rnd(0, 360));
    const c = Object.fromEntries(Object.entries(raw).map(([k, [L, C, H]]) => {
      H = wrapH(H);
      // darkened yellows turn into a «dirty» olive: outside Earth, they are moved towards ochre or green
      if (k !== 'caja' && mode !== 'tierra' && H > 78 && H < 118) H = H < 98 ? 62 : 140;
      return [k, oklch(L, C, H)];
    }));
    const cab = mixWhite(c.caja, 0.15);              // background of the title of each box
    const ok = contrast(c.titulo, cab) >= 5 && contrast(c.titulo, '#FFFFFF') >= 5.5 &&
      contrast(c.negrita, '#FFFFFF') >= 4.8 &&
      contrast(c.caja, '#FFFFFF') >= (mode === 'pastel' ? 1.25 : 1.6) && contrast(c.caja, '#FFFFFF') <= 4.2 &&
      c.titulo !== c.negrita;
    if (ok) return { ...c, modo: mode };
    best = best || c;
  }
  return { ...best, modo: mode };
}
function mixWhite(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  return rgb2hex([(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k + 255 * (1 - k))));
}

let genMode = 'sorpresa', genItems = [];
const genHistory = [];                           // previous combinations, to go back
const sameCombo = (a, b) => a.caja === b.caja && a.titulo === b.titulo && a.negrita === b.negrita;
function currentCombo() {
  const m = getMeta();
  return { caja: m.caja.toUpperCase(), titulo: m.titulo.toUpperCase(), negrita: m.negrita.toUpperCase() };
}
function applyCombo(c, { remember = true } = {}) {
  if (!current) { setStatus(say('Open a topic first.')); return; }
  const prev = currentCombo();
  if (remember && !sameCombo(prev, c)) { genHistory.push(prev); if (genHistory.length > 30) genHistory.shift(); }
  setMeta('caja', c.caja, { relayout: false });
  setMeta('titulo', c.titulo, { relayout: false });
  setMeta('negrita', c.negrita, { relayout: false });
}
function miniCard(c) {
  const sobre = luminance(c.titulo) > 0.45 ? '#1f2328' : '#ffffff';
  return `<div class="gen-card" style="--g-caja:${c.caja};--g-titulo:${c.titulo};--g-negrita:${c.negrita};--g-sobre:${sobre}">
    <b class="h">${say('Box title')}<i class="pill">01</i></b>
    <span class="t">${say('Text with')} <strong>${say('bold')}</strong> ${say('and')} <u>${say('underline')}</u></span></div>`;
}
function renderGen(fresh = true) {
  if (fresh) genItems = Array.from({ length: 4 }, () => genCombo(genMode));
  const saved = (c) => state.combos.some((x) => sameCombo(x, c));
  $('#gen-list').innerHTML = genItems.map((c, i) => `
    <div class="combo gen" data-g="${i}" title="${c.caja} · ${c.titulo} · ${c.negrita} ${say('— click to apply')}">
      ${miniCard(c)}
      <button class="save${saved(c) ? ' on' : ''}" data-save="${i}" title="${say('Save in ★')}">${saved(c) ? '★' : '☆'}</button>
    </div>`).join('') +
    (genHistory.length ? ('<button id="gen-undo" class="ghost">' + say('↶ Back to the previous one') + '</button>') : '');
}
$('#gen-list').addEventListener('click', (e) => {
  if (e.target.id === 'gen-undo') {
    const prev = genHistory.pop();
    if (prev) applyCombo(prev, { remember: false });
    renderGen(false); return;
  }
  const sv = e.target.dataset.save;
  if (sv !== undefined) {
    const { modo, ...col } = genItems[+sv];
    const i = state.combos.findIndex((x) => sameCombo(x, col));
    if (i >= 0) state.combos.splice(i, 1); else state.combos.unshift(col);
    persist(); renderGen(false); renderCombos(); return;
  }
  const row = e.target.closest('[data-g]');
  if (row) { applyCombo(genItems[+row.dataset.g]); renderGen(false); }
});
$('#gen-modes').addEventListener('click', (e) => {
  const m = e.target.dataset.mode;
  if (!m) return;
  genMode = m; state.genMode = m; persistSoon();
  $$('#gen-modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  renderGen();
});
$('#gen-btn').onclick = () => renderGen();
// Ctrl+Shift+G: applies a new combination directly (without opening the panel)
function quickRandom() {
  const c = genCombo(genMode);
  applyCombo(c);
  setStatus(`🎲 ${c.caja} · ${c.titulo} · ${c.negrita}  ${say('(Ctrl+Shift+G for another · ★ Combinations to go back or save it)')}`);
}

/* ---------- Tabs of the combinations panel ---------- */
let comboTab = 'gen';
function showComboTab(t) {
  comboTab = t;
  $$('#combo-pop .combo-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.ctab === t));
  $$('#combo-pop .ctab').forEach((d) => d.classList.toggle('hidden', d.dataset.ctab !== t));
  if (t === 'pin') renderPins();
  if (t === 'fav') renderCombos();
}
$('#combo-pop .combo-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ctab]');
  if (b) { showComboTab(b.dataset.ctab); showPop($('#combo-pop'), $('#btn-combos')); }
});

/* ---------- Pinterest: palettes taken from the pins of a board ----------
   Every week (when the app opens) the public RSS of the board is read; the dominant colours of each
   new pin are extracted and shared out as box / title / bold, darkened just enough
   (without changing the hue) to have contrast. */
const PIN_BOARD = '';
const WEEK = 7 * 24 * 3600 * 1000;
const pinState = () => (state.pinterest ||= { board: PIN_BOARD, lastSync: 0, items: SERIE.items() });

const srgbLin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function rgbToOklab(r, g, b) {
  [r, g, b] = [srgbLin(r), srgbLin(g), srgbLin(b)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
const labToLch = ([L, a, b]) => ({ L, C: Math.hypot(a, b), H: wrapH(Math.atan2(b, a) * 180 / Math.PI) });
function hexToLch(hex) { const n = parseInt(hex.slice(1), 16); return labToLch(rgbToOklab((n >> 16) & 255, (n >> 8) & 255, n & 255)); }
const hueDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

const loadImg = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });

// Dominant colours of an image: k-means in OKLab on a reduced version
function imagePalette(img, k = 7) {
  const S = 90, sc = Math.min(1, S / Math.max(img.width, img.height));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(img.width * sc)); cv.height = Math.max(1, Math.round(img.height * sc));
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
  const d = cx.getImageData(0, 0, cv.width, cv.height).data, px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push(rgbToOklab(d[i], d[i + 1], d[i + 2]));
  const dist = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  const cents = [px[Math.floor(px.length / 2)]];
  while (cents.length < k) {                     // seeding: the pixel furthest from the centres already chosen
    let best = null, bd = -1;
    for (let i = 0; i < px.length; i += 3) { const dd = Math.min(...cents.map((c) => dist(px[i], c))); if (dd > bd) { bd = dd; best = px[i]; } }
    cents.push(best);
  }
  let groups = [];
  for (let it = 0; it < 12; it++) {
    groups = cents.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      let bi = 0, bd = Infinity;
      cents.forEach((c, j) => { const dd = dist(p, c); if (dd < bd) { bd = dd; bi = j; } });
      const g = groups[bi]; g[0] += p[0]; g[1] += p[1]; g[2] += p[2]; g[3]++;
    }
    groups.forEach((g, j) => { if (g[3]) cents[j] = [g[0] / g[3], g[1] / g[3], g[2] / g[3]]; });
  }
  const out = [];
  cents.forEach((c, j) => {
    const w = groups[j][3] / px.length;
    if (w < 0.02) return;
    const twin = out.find((o) => Math.sqrt(dist(o.lab, c)) < 0.06);
    if (twin) { twin.w += w; return; }
    const lch = labToLch(c);
    out.push({ lab: c, w, ...lch, hex: oklch(lch.L, lch.C, lch.H) });
  });
  return out.sort((a, b) => b.w - a.w);
}

// Darkens (or lightens) without changing the hue until the contrast test passes
function fitL(c, test, dir = -1) {
  for (let L = c.L; L > 0.12 && L < 0.95; L += dir * 0.015) { const h = oklch(L, c.C, c.H); if (test(h)) return h; }
  return oklch(dir < 0 ? 0.22 : 0.8, c.C * 0.7, c.H);
}
const okTitulo = (caja) => (h) => contrast(h, '#FFFFFF') >= 5.5 && contrast(h, mixWhite(caja, 0.15)) >= 5;
const okNegrita = (h) => contrast(h, '#FFFFFF') >= 4.8;
function fitCaja(c) {
  const L = Math.min(0.86, Math.max(0.58, c.L));
  let h = oklch(L, Math.max(c.C, 0.03), c.H);
  for (let i = 0; i < 30 && contrast(h, '#FFFFFF') > 4.2; i++) h = oklch(L + i * 0.01, Math.max(c.C, 0.03), c.H);
  for (let i = 0; i < 30 && contrast(h, '#FFFFFF') < 1.45; i++) h = oklch(L - i * 0.01, Math.max(c.C, 0.03), c.H);
  return h;
}

// Palette → 1 or 2 combinations (box = the most vivid colours; title and bold = the others, darkened)
function paletteCombos(pal) {
  if (!pal.length) return [];
  const byVivid = [...pal].sort((a, b) => (b.C * 2 + b.w * 0.3 - (b.L < 0.3 ? 0.1 : 0)) - (a.C * 2 + a.w * 0.3 - (a.L < 0.3 ? 0.1 : 0)));
  const cajas = [byVivid[0]];
  const second = byVivid.find((c) => c !== byVivid[0] && hueDiff(c.H, byVivid[0].H) > 30 && c.C > 0.04);
  if (second) cajas.push(second);
  const combos = [];
  for (const cj of cajas) {
    const caja = fitCaja(cj);
    const rest = pal.filter((c) => c !== cj);
    const pool = rest.length ? rest : [cj];
    const tSrc = [...pool].sort((a, b) =>
      (b.C - Math.abs(b.L - 0.35) * 0.4 + (hueDiff(b.H, cj.H) > 20 ? 0.03 : 0)) - (a.C - Math.abs(a.L - 0.35) * 0.4 + (hueDiff(a.H, cj.H) > 20 ? 0.03 : 0)))[0];
    const titulo = fitL(tSrc, okTitulo(caja));
    const nPool = pool.filter((c) => c !== tSrc && hueDiff(c.H, tSrc.H) > 25);
    const nSrc = (nPool.length ? nPool : pool.filter((c) => c !== tSrc)).sort((a, b) => b.C - a.C)[0];
    let negrita = nSrc ? fitL(nSrc, okNegrita) : null;
    if (!negrita || negrita === titulo || Math.abs(hexToLch(negrita).L - hexToLch(titulo).L) < 0.03 && hueDiff(hexToLch(negrita).H, hexToLch(titulo).H) < 15) {
      const t = hexToLch(titulo); negrita = oklch(Math.max(0.2, t.L - 0.1), t.C * 0.8, t.H);
    }
    const c = { caja, titulo, negrita };
    if (!combos.some((x) => sameCombo(x, c))) combos.push(c);
  }
  return combos;
}

async function pinFromItem(it) {
  const img = await loadImg(it.data);
  const hexes = [...new Set((it.title.match(/#[0-9a-f]{6}\b/gi) || []).map((h) => h.toUpperCase()))];
  const pal = hexes.length >= 3                        // if the description has the codes, they are used as they are
    ? hexes.map((hex) => ({ hex, w: 1 / hexes.length, ...hexToLch(hex) }))
    : imagePalette(img);
  const cv = document.createElement('canvas');          // small thumbnail to keep in the state
  const sc = 120 / img.height; cv.width = Math.round(img.width * sc); cv.height = 120;
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return {
    guid: it.guid, link: it.link, title: it.title.slice(0, 140), date: it.date,
    thumb: cv.toDataURL('image/jpeg', 0.72), paleta: pal.slice(0, 7).map((c) => c.hex),
    combos: paletteCombos(pal), nuevo: true,
  };
}

let pinBusy = false;
async function syncPinterest({ quiet = false } = {}) {
  if (!pinState().board) { if (!quiet) setStatus(say('First add the link of a public Pinterest board.')); return; }
  if (pinBusy) return;
  const ps = pinState();
  pinBusy = true; renderPins();
  try {
    const { items } = await window.api.pinFetch({ board: ps.board, known: ps.items.map((x) => x.guid) });
    const nuevos = [];
    for (const it of items) { try { nuevos.push(await pinFromItem(it)); } catch { /* unreadable image */ } }
    nuevos.sort((a, b) => new Date(b.date) - new Date(a.date));
    ps.items = [...nuevos, ...ps.items].slice(0, 80);
    ps.lastSync = Date.now();
    persist();
    if (nuevos.length) setStatus(`📌 ${nuevos.length} ${nuevos.length > 1 ? say('new pins') : say('new pin')} ${say('from Pinterest with combinations → ★ Combinations')}`);
    else if (!quiet) setStatus(say('📌 Pinterest: there are no new pins.'));
  } catch (err) {
    if (!quiet) setStatus('📌 Pinterest: ' + (err.message || err).replace(/^Error invoking remote method[^:]*: (Error: )?/, ''));
    console.error(err);
  } finally { pinBusy = false; renderPins(); }
}

function pinBadge() {
  const n = pinState().items.filter((x) => x.nuevo).length;
  $('#pin-badge').textContent = n; $('#pin-badge').classList.toggle('hidden', !n);
}
function agoText(t) {
  if (!t) return say('never');
  const d = Math.floor((Date.now() - t) / 86400000);
  return d === 0 ? say('today') : d === 1 ? say('yesterday') : say('{n} days ago').replace('{n}', d);
}
function renderPins() {
  const ps = pinState();
  pinBadge();
  if (!ps.board) $('#pin-info').textContent = say('First add the link of a public Pinterest board.');
  const name = ps.board && decodeURIComponent(new URL(ps.board).pathname.replace(/\/+$/, '').split('/').pop());
  if (ps.board) $('#pin-info').textContent = pinBusy ? say('Looking for new pins…') : `${say('“')}${name}${say('” · updated')} ${agoText(ps.lastSync)} ${say('· every week')}`;
  $('#pin-sync').disabled = pinBusy;
  if (!ps.items.length) {
    $('#pin-list').innerHTML = `<div class="mini">${pinBusy ? '' : say('There are no pins yet. Press ↻ to read the board.')}</div>`;
    return;
  }
  const saved = (c) => state.combos.some((x) => sameCombo(x, c));
  $('#pin-list').innerHTML = ps.items.map((p, i) => `
    <div class="pin${p.nuevo ? ' nuevo' : ''}">
      <a href="${/^https:\/\//.test(p.link) ? esc(p.link).replace(/"/g, '&quot;') : '#'}" target="_blank" title="${say('Open the pin in Pinterest')}"><img src="${p.thumb}" alt=""></a>
      <div class="pin-combos">
        <div class="pin-dots" title="${say('Colours of the pin')}">${p.paleta.map((h) => `<i style="background:${h}"></i>`).join('')}</div>
        ${p.combos.map((c, j) => `
          <div class="combo" data-p="${i}" data-j="${j}" title="${c.caja} · ${c.titulo} · ${c.negrita} ${say('— click to apply')}">
            ${miniCard(c)}
            <button class="save${saved(c) ? ' on' : ''}" data-psave="${i}:${j}" title="${say('Save in ★')}">${saved(c) ? '★' : '☆'}</button>
          </div>`).join('')}
      </div>
    </div>`).join('');
}
$('#pin-list').addEventListener('click', (e) => {
  const sv = e.target.dataset.psave;
  if (sv) {
    const [i, j] = sv.split(':').map(Number), c = pinState().items[i].combos[j];
    const k = state.combos.findIndex((x) => sameCombo(x, c));
    if (k >= 0) state.combos.splice(k, 1); else state.combos.unshift({ caja: c.caja, titulo: c.titulo, negrita: c.negrita });
    persist(); renderPins(); return;
  }
  const row = e.target.closest('[data-p]');
  if (row) applyCombo(pinState().items[+row.dataset.p].combos[+row.dataset.j]);
});
$('#pin-sync').onclick = () => syncPinterest();
$('#pin-board').onclick = async () => {
  const ps = pinState();
  const url = await ask(say('Link of the public Pinterest board'), ps.board);
  if (!url || url === ps.board) return;
  try { if (!/pinterest\./.test(new URL(url).hostname)) throw 0; } catch { setStatus(say('That is not a Pinterest link.')); return; }
  ps.board = url; ps.items = SERIE.items(); ps.lastSync = 0; persist();
  showComboTab('pin'); syncPinterest();
};
// When the panel is closed after seeing the Pinterest tab, pins stop counting as new
function pinsSeen() {
  if (comboTab !== 'pin') return;
  const ps = pinState();
  if (ps.items.some((x) => x.nuevo)) { ps.items.forEach((x) => (x.nuevo = false)); persist(); pinBadge(); }
}

/* ---------- Light / dark mode of the interface ---------- */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#theme-btn').textContent = t === 'light' ? '☀' : '☾';
  $('#theme-btn').title = (t === 'light' ? say('Switch to dark mode') : say('Switch to light mode')) + ' (Ctrl+Shift+L)';
}
function toggleTheme() {
  state.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(state.theme); persist();
}
$('#theme-btn').onclick = toggleTheme;

/* ---------------------------------------------------------
   Font finder
   --------------------------------------------------------- */
let fSlot = null, fTab = 'local', gCatalog = null, kbd = -1;
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function localFamilies() {
  const set = new Set(systemFonts);
  installed.forEach((f) => set.add(f.family));
  return [...set].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
}

async function registerFonts(list) {
  for (const f of list) {
    try {
      const face = new FontFace(f.family, `url("${window.api.fileURL(f.file)}")`, { weight: String(f.weight), style: f.style });
      await face.load();
      document.fonts.add(face);
    } catch { /* if it fails, the system one stays */ }
  }
}

function renderFontList() {
  const q = norm($('#font-search').value.trim());
  const list = $('#font-list');
  const current = getMeta()[fSlot];
  kbd = -1;
  if (fTab === 'local') {
    const fams = localFamilies().filter((f) => !q || norm(f).includes(q));
    $('#font-note').textContent = `${fams.length} ${say('fonts · the ones Obsidian sees, plus those you add here')}`;
    list.innerHTML = fams.map((f) =>
      `<div class="font-item${f === current ? ' sel' : ''}" data-f="${esc(f)}" style="font-family:'${f.replace(/'/g, "\\'")}', sans-serif"><span>${esc(f)}</span></div>`).join('');
  } else {
    if (!gCatalog) { list.innerHTML = ('<div class="font-item"><small>' + say('Loading the catalogue…') + '</small></div>'); return; }
    const have = new Set(localFamilies());
    let fams = gCatalog.filter((f) => !q || norm(f.family).includes(q));
    const n = fams.length;
    fams = fams.slice(0, 250);
    $('#font-note').textContent = `${n} ${say('fonts in Google Fonts')}${n > 250 ? (' ' + say('· type to filter')) : ''} ${say('· click to install and use')}`;
    list.innerHTML = fams.map((f) => `
      <div class="font-item" data-g="${esc(f.family)}"${have.has(f.family) ? ` style="font-family:'${f.family.replace(/'/g, "\\'")}'"` : ''}>
        <span>${esc(f.family)}</span><small>${have.has(f.family) ? say('✓ installed') : esc(f.category || '')}</small>
      </div>`).join('');
  }
}

function openFont(slot, anchor) {
  closePops();
  if (!current) { setStatus(say('Open a topic first.')); return; }
  fSlot = slot;
  const pop = $('#font-pop');
  $('.pop-title', pop).textContent = slot === 'fuente-titulos' ? say('Font of the titles') : say('Font of the text');
  $('#font-search').value = '';
  showPop(pop, anchor);
  renderFontList();
  const sel = $('.font-item.sel', pop);
  if (sel) sel.scrollIntoView({ block: 'center' });
  $('#font-search').focus();
}

async function chooseFont(name) {
  setMeta(fSlot, name, { relayout: false });
  await document.fonts.load(`400 12px "${name}"`).catch(() => {});
  scheduleRender(0);
  $$('#font-list .font-item').forEach((el) => el.classList.toggle('sel', el.dataset.f === name));
}

async function installGoogle(family) {
  const meta = gCatalog.find((f) => f.family === family);
  setStatus(`${say('Installing')} ${family}…`);
  $('#font-note').textContent = `${say('Downloading')} ${family}…`;
  try {
    const files = await window.api.googleInstall({ family, styles: meta ? meta.styles : ['400', '700'] });
    installed.push(...files);
    await registerFonts(files);
    setStatus(`${family} ${say('installed in ~/.local/share/fonts/esquemario (Obsidian will see it too after a restart)')}`);
    await chooseFont(family);
    renderFontList();
  } catch (e) {
    setStatus(`${say('Could not install')} ${family}: ${e.message}`);
    $('#font-note').textContent = say('The download failed. Are you online?');
  }
}

$('#font-search').addEventListener('input', renderFontList);
$('#font-search').addEventListener('keydown', (e) => {
  const items = $$('#font-list .font-item[data-f], #font-list .font-item[data-g]');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    kbd = Math.max(0, Math.min(items.length - 1, kbd + (e.key === 'ArrowDown' ? 1 : -1)));
    items.forEach((el, i) => el.classList.toggle('kbd', i === kbd));
    items[kbd]?.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') {
    const it = items[kbd >= 0 ? kbd : 0];
    if (it) it.click();
  }
});
$('#font-list').addEventListener('click', (e) => {
  const it = e.target.closest('.font-item');
  if (!it) return;
  if (it.dataset.f) chooseFont(it.dataset.f);
  else if (it.dataset.g) {
    if (localFamilies().includes(it.dataset.g)) chooseFont(it.dataset.g);
    else installGoogle(it.dataset.g);
  }
});
$$('#font-pop .tabs [data-tab]').forEach((b) => b.addEventListener('click', async () => {
  fTab = b.dataset.tab;
  $$('#font-pop .tabs [data-tab]').forEach((x) => x.classList.toggle('on', x === b));
  renderFontList();
  if (fTab === 'google' && !gCatalog) {
    try { gCatalog = await window.api.googleCatalog(); gCatalog.sort((a, b) => (a.popularity || 1e9) - (b.popularity || 1e9)); }
    catch { $('#font-list').innerHTML = ('<div class="font-item"><small>' + say('Could not load the catalogue (offline?)') + '</small></div>'); return; }
    renderFontList();
  }
  $('#font-search').focus();
}));
$('#font-file').addEventListener('click', async () => {
  const files = await window.api.importFontFile();
  if (!files.length) return;
  installed.push(...files);
  await registerFonts(files);
  setStatus(`${say('Added:')} ${[...new Set(files.map((f) => f.family))].join(', ')}`);
  await chooseFont(files[0].family);
  fTab = 'local';
  $$('#font-pop .tabs [data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === 'local'));
  renderFontList();
});

/* ---------------------------------------------------------
   Popovers
   --------------------------------------------------------- */
function showPop(pop, anchor) {
  pop.classList.remove('hidden');
  const r = anchor.getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.min(window.innerWidth - w - 10, Math.max(10, r.left)) + 'px';
  pop.style.top = Math.min(window.innerHeight - h - 10, r.bottom + 6) + 'px';
}
function closePops() {
  rememberColor();
  if (!$('#combo-pop').classList.contains('hidden')) pinsSeen();
  $$('.pop').forEach((p) => p.classList.add('hidden'));
}
document.addEventListener('mousedown', (e) => {
  if (!e.target.closest('.pop, .swatch-btn, .font-btn, #btn-combos')) closePops();
});

/* ---------------------------------------------------------
   Events
   --------------------------------------------------------- */
src.addEventListener('input', () => { saveSoon(); applyMeta(); scheduleRender(); });
Corrector.vigila('#src');   // clear mistakes are corrected while typing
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
src.addEventListener('keydown', (e) => {
  if (Formulas.alTeclear(e, src)) return;   // to, vee, neg, alpha… in a formula → \to, \vee, \neg, \alpha
  if (e.key === 'Tab') {   // inside (…), **…**, ==…==…: leave it; outside, two spaces
    e.preventDefault();
    const s = src.selectionStart, en = src.selectionEnd;
    const f = e.shiftKey || src.value.slice(s, en).includes('\n') ? -1 : finBloque(src.value, en);
    if (f >= 0) src.setSelectionRange(f, f);
    else { src.setRangeText('  ', s, en, 'end'); saveSoon(); }
  }
  if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); wrapSel('**'); }
  if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'i') { e.preventDefault(); wrapSel('*'); }
  if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'h') { e.preventDefault(); wrapSel('=='); }
  if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'm') { e.preventDefault(); wrapSel('$$'); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === ' ' && comboTab === 'gen' && !$('#combo-pop').classList.contains('hidden') && document.activeElement !== src) {
    e.preventDefault(); renderGen(); return;
  }
  if (e.key === 'Escape') { closePops(); $('#help').classList.add('hidden'); }
  if (!e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (k === 's') { e.preventDefault(); saveNow(); }
  if (k === 'b' && e.shiftKey) { e.preventDefault(); toggleLib(); }
  if (k === 'g' && e.shiftKey) { e.preventDefault(); quickRandom(); }
  if (k === 'l' && e.shiftKey) { e.preventDefault(); toggleTheme(); }
  if (k === 'e') { e.preventDefault(); if (e.shiftKey) exportSubject(); else exportTopic(); }
});

$('#btn-pdf-tema').onclick = () => exportTopic();
$('#btn-pdf-asig').onclick = () => exportSubject();
$('#btn-help').onclick = () => $('#help').classList.remove('hidden');
$('#help-close').onclick = () => $('#help').classList.add('hidden');
$('#help').onclick = (e) => { if (e.target.id === 'help') $('#help').classList.add('hidden'); };
$$('#insert-bar [data-ins]').forEach((b) => (b.onclick = () => insertAtLine(SNIPPETS[b.dataset.ins])));
$$('.swatch-btn').forEach((b) => (b.onclick = () => openColor(b.dataset.slot, b)));
$$('.font-btn').forEach((b) => (b.onclick = () => openFont(b.dataset.slot, b)));
$('#btn-combos').onclick = (e) => { closePops(); renderCombos(); renderGen(); showComboTab(comboTab); showPop($('#combo-pop'), e.currentTarget); };
$('#size').addEventListener('input', (e) => { $('#size-val').textContent = e.target.value + ' %'; });
$('#size').addEventListener('change', (e) => setMeta('letra', e.target.value));
$('#continuo').addEventListener('change', (e) => setMeta('formato', e.target.checked ? 'continuo' : 'a4'));
$('#bold-hl').addEventListener('change', (e) => setMeta('subrayar-negrita', e.target.checked ? 'si' : 'no', { relayout: false }));
$('#zoom').addEventListener('input', (e) => setZoom(+e.target.value));
// Drag the preview to move around (click without dragging = go to the text of the box)
const pane = $('#preview-pane');
let pan = null, justPanned = false;
pane.addEventListener('mousedown', (e) => {
  if (e.button !== 0 && e.button !== 1) return;
  if (e.target.closest('a')) return;
  pan = { x: e.clientX, y: e.clientY, sl: pane.scrollLeft, st: pane.scrollTop, moved: false };
  if (e.button === 1) e.preventDefault();
});
window.addEventListener('mousemove', (e) => {
  if (!pan) return;
  const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
  if (!pan.moved && Math.hypot(dx, dy) < 4) return;
  pan.moved = true;
  pane.classList.add('panning');
  pane.scrollLeft = pan.sl - dx;
  pane.scrollTop = pan.st - dy;
});
window.addEventListener('mouseup', () => {
  if (!pan) return;
  justPanned = pan.moved;
  pan = null;
  pane.classList.remove('panning');
  setTimeout(() => (justPanned = false), 0);
});
// Ctrl + wheel: zoom towards the mouse
pane.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  const z0 = +$('#zoom').value;
  const z1 = Math.max(40, Math.min(300, z0 + (e.deltaY < 0 ? 10 : -10)));
  if (z1 === z0) return;
  const r = pane.getBoundingClientRect();
  const mx = e.clientX - r.left, my = e.clientY - r.top;
  const cx = (pane.scrollLeft + mx) / z0, cy = (pane.scrollTop + my) / z0;
  setZoom(z1);
  pane.scrollLeft = cx * z1 - mx;
  pane.scrollTop = cy * z1 - my;
}, { passive: false });

$('#pages').addEventListener('click', (e) => {
  if (justPanned) return;
  const c = e.target.closest('.card');
  if (c) goToLine(+c.dataset.line);
});
document.fonts.addEventListener('loadingdone', () => scheduleRender(100));
window.addEventListener('beforeunload', () => { if (savePending && current) window.api.libWrite({ file: current.file, text: src.value }); persist(); });

/* ---------------------------------------------------------
   Panels: adjustable width (dragging the edge) and folding library
   --------------------------------------------------------- */
const LIB_W = 230, LIB_MIN = 150, LIB_MAX = 560, ED_MIN = 220, PREV_MIN = 220;
function applyPanels() {
  $('main').classList.toggle('lib-collapsed', !!state.libCollapsed);
  $('#lib').style.width = (state.libW || LIB_W) + 'px';
  $('#editor-pane').style.width = state.editorW ? state.editorW + 'px' : '';
}
function toggleLib(collapsed = !state.libCollapsed) {
  state.libCollapsed = collapsed;
  applyPanels(); persistSoon();
}
function dragResize(handle, onMove) {
  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX;
    const start = onMove.start();
    handle.classList.add('active'); document.body.classList.add('resizing');
    const move = (ev) => onMove.move(start, ev.clientX - x0);
    const up = () => {
      handle.classList.remove('active'); document.body.classList.remove('resizing');
      window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
      persistSoon();
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  });
}
// Library: if it gets narrower than the minimum, it folds
dragResize($('#rz-lib'), {
  start: () => $('#lib').offsetWidth,
  move: (w0, dx) => {
    const w = w0 + dx;
    if (w < LIB_MIN - 40) { state.libCollapsed = true; applyPanels(); return; }
    state.libCollapsed = false;
    state.libW = Math.round(Math.max(LIB_MIN, Math.min(LIB_MAX, w)));
    applyPanels();
  },
});
dragResize($('#rz-editor'), {
  start: () => $('#editor-pane').offsetWidth,
  move: (w0, dx) => {
    const room = $('main').clientWidth - ($('#lib').offsetWidth || 0) - ($('#lib-expand').offsetWidth || 0) - PREV_MIN;
    state.editorW = Math.round(Math.max(ED_MIN, Math.min(room, w0 + dx)));
    applyPanels();
  },
});
$('#rz-lib').addEventListener('dblclick', () => toggleLib(true));
$('#rz-editor').addEventListener('dblclick', () => { state.editorW = null; applyPanels(); persistSoon(); });
$('#btn-collapse').onclick = () => toggleLib(true);
$('#lib-expand').onclick = () => toggleLib(false);

/* ---------------------------------------------------------
   Start
   --------------------------------------------------------- */
(async function init() {
  const [st, sys, inst] = await Promise.all([
    window.api.loadState(), window.api.systemFonts(), window.api.installedFonts(),
  ]);
  state = { recent: [], combos: [], openSubjects: [], ...st };
  applyTheme(state.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  genMode = GEN_MODES[state.genMode] ? state.genMode : 'sorpresa';
  $$('#gen-modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === genMode));
  systemFonts = sys;
  installed = inst;
  await registerFonts(installed);
  applyPanels();
  setZoom(state.zoom || fitZoom(), false);

  await loadLib();
  if (!lib.subjects.length) {                 // first time: sample subject
    const dir = await window.api.libNewSubject(say('Example'));
    await window.api.libNewTopic({ dir, name: say('01 Biomimetics'), text: window.EJEMPLO });
    state.openSubjects = [dir];
    await loadLib();
    state.lastFile = allTopics(lib.subjects[0])[0].file;
  }
  if (state.lastFile && subjectOf(state.lastFile)) await openTopic(state.lastFile);
  else afterSwitch();
  pinBadge();
  SERIE.refresh(pinState()); if (Date.now() - pinState().lastSync > WEEK) syncPinterest({ quiet: true });   // weekly check of the board
})();
