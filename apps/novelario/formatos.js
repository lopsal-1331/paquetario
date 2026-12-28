// Novelario — reads .odt, .rtf and .doc (Word 97-2003) without any other program.
// Each one gives its paragraphs: [{ estilo: 'Heading 1' | 'Title' | '', lista, trozos: [{ t, i, b }] }]; aXML turns them into the XML of a .docx,
// so that main.js reads all the formats in the same way.
const { TextDecoder } = require('node:util');
const esc = (t) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function aXML(pars) {
  return pars.map((p) => `<w:p><w:pPr>${p.estilo ? `<w:pStyle w:val="${esc(p.estilo)}"/>` : ''}${p.lista ? '<w:numPr></w:numPr>' : ''}</w:pPr>` + p.trozos.map((r) =>
    `<w:r><w:rPr>${r.b ? '<w:b/>' : ''}${r.i ? '<w:i/>' : ''}</w:rPr>${r.t.split(/([\t\n])/).map((x) => (x === '\t' ? '<w:tab/>' : x === '\n' ? '<w:br/>' : x ? `<w:t>${esc(x)}</w:t>` : '')).join('')}</w:r>`).join('') + '</w:p>').join('\n');
}
// Joins text with the same format
class Lector {
  constructor() { this.pars = []; this.nuevo(); }
  nuevo() { this.p = { estilo: '', lista: false, trozos: [] }; }
  texto(t, i, b) { if (!t) return; const u = this.p.trozos.at(-1); if (u && u.i === !!i && u.b === !!b) u.t += t; else this.p.trozos.push({ t, i: !!i, b: !!b }); }
  cierra(estilo = '', lista = false) { this.p.estilo = estilo; this.p.lista = lista; this.pars.push(this.p); this.nuevo(); }
}
const titulo = (n) => (n >= 1 && n <= 9 ? 'Heading ' + n : '');

// ---------- OpenDocument: content.xml and styles.xml ----------
function odt(content, styles = '') {
  const ent = (t) => t.replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const at = (s, n) => (s.match(new RegExp(`\\s${n}="([^"]*)"`)) || [])[1];
  const est = new Map();
  for (const m of (styles + content).matchAll(/<style:style\b([^>]*[^/])>([\s\S]*?)<\/style:style>|<style:style\b([^>]*)\/>/g)) {
    const a = m[1] ?? m[3], tp = ((m[2] || '').match(/<style:text-properties\b[^>]*>/) || [''])[0];
    const it = at(tp, 'fo:font-style'), pe = at(tp, 'fo:font-weight');
    est.set(at(a, 'style:name'), { padre: at(a, 'style:parent-style-name'), i: it && it !== 'normal', b: pe && !/^(normal|[1-5]00)$/.test(pe) });
  }
  const prop = (n, k) => { for (let v = 0; n && v < 20; v++) { const e = est.get(n); if (!e) return undefined; if (e[k] !== undefined && e[k] !== '') return e[k]; n = e.padre; } return undefined; };
  const esTitulo = (n) => { for (let v = 0; n && v < 20; v++) { if (n === 'Title') return true; n = est.get(n)?.padre; } return false; };
  const L = new Lector(), pila = [];
  let par = 0, listas = 0, fuera = 0, estilo = '';
  const cuerpo = content.slice(Math.max(0, content.indexOf('<office:body')));
  for (const m of cuerpo.matchAll(/<(\/?)([\w:-]+)([^>]*?)(\/?)>|([^<]+)/g)) {
    if (m[5] !== undefined) { if (par && !fuera) { const f = pila.at(-1) || {}; L.texto(ent(m[5].replace(/\s+/g, ' ')), f.i, f.b); } continue; }
    const [, fin, tag, a, vacia] = m;
    if (/^(text:note|office:annotation|text:tracked-changes|text:sequence-decls|draw:object|svg:title|svg:desc|text:table-of-content)$/.test(tag)) { if (!vacia) fuera += fin ? -1 : 1; continue; }
    if (fuera) continue;
    const f = pila.at(-1) || {};
    if (tag === 'text:list' && !vacia) listas += fin ? -1 : 1;
    else if (tag === 'text:p' || tag === 'text:h') {
      if (vacia) { if (!par) L.cierra(); continue; }
      if (fin) { par--; pila.pop(); if (!par) L.cierra(estilo, listas > 0 && !estilo); continue; }
      const n = at(a, 'text:style-name');
      if (!par++) estilo = tag === 'text:h' ? titulo(+at(a, 'text:outline-level') || 1) : esTitulo(n) ? 'Title' : '';
      pila.push(estilo ? {} : { i: prop(n, 'i'), b: prop(n, 'b') });
    } else if (tag === 'text:span' && !vacia) {
      if (fin) pila.pop();
      else { const n = at(a, 'text:style-name'); pila.push({ i: prop(n, 'i') ?? f.i, b: prop(n, 'b') ?? f.b }); }
    } else if (par && !fin) {
      if (tag === 'text:s') L.texto(' '.repeat(Math.min(200, +at(a, 'text:c') || 1)), f.i, f.b);
      else if (tag === 'text:tab') L.texto('\t', f.i, f.b);
      else if (tag === 'text:line-break') L.texto('\n', f.i, f.b);
    }
  }
  return L.pars;
}

// ---------- RTF ----------
const RTF_FUERA = new Set(['fonttbl', 'colortbl', 'info', 'pict', 'object', 'header', 'headerl', 'headerr', 'headerf', 'footer', 'footerl', 'footerr', 'footerf', 'footnote', 'annotation',
  'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'themedata', 'xmlnstbl', 'fldinst', 'pntext', 'listtext', 'pn', 'nonshppict', 'datastore', 'latentstyles', 'revtbl', 'filetbl', 'bkmkstart', 'bkmkend']);
const RTF_CARS = { emdash: '—', endash: '–', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', bullet: '•', tab: '\t', line: '\n', emspace: ' ', enspace: ' ', '~': '\u00a0', _: '-', '-': '' };
function rtf(buf) {
  const s = buf.toString('latin1'), L = new Lector(), estilos = new Map();
  let cp = +(s.match(/\\ansicpg(\d+)/) || [])[1] || 1252;
  const crear = (c) => { try { return new TextDecoder(c === 10000 ? 'macintosh' : c === 65001 ? 'utf-8' : 'windows-' + c); } catch { return new TextDecoder('windows-1252'); } };
  const dec = crear(cp);
  let g = { i: false, b: false, uc: 1, fuera: false, oculto: false, hoja: false }, pp = { s: 0, nivel: -1, lista: false };
  const pila = [];
  let bytes = [], saltar = 0, nombre = '';
  const pon = (t) => {
    if (!t || g.fuera) return;
    if (g.hoja) { nombre += t; return; }
    if (!g.oculto) L.texto(t, g.i, g.b);
  };
  const suelta = () => { if (bytes.length) { pon(dec.decode(Uint8Array.from(bytes))); bytes = []; } };
  const cierra = () => {
    suelta();
    const n = estilos.get(pp.s) || '', h = n.match(/^(?:heading|t[ií]tulo) (\d)$/i);
    L.cierra(h ? titulo(+h[1]) : /^(title|t[ií]tulo)$/i.test(n) ? 'Title' : pp.nivel >= 0 && pp.nivel < 9 ? titulo(pp.nivel + 1) : '', pp.lista);
  };
  const re = /\\([a-zA-Z]+)(-?\d+)? ?|\\'([0-9a-fA-F]{2})|\\([^a-zA-Z])|([{}])|[\r\n]+|([^\\{}\r\n]+)/g;
  for (let m; (m = re.exec(s));) {
    const [, cmd, num, hex, sim, llave, txt] = m;
    if (hex) { if (saltar) saltar--; else bytes.push(parseInt(hex, 16)); continue; }
    if (txt) {
      const t = saltar ? txt.slice(saltar) : txt; saltar = Math.max(0, saltar - txt.length);
      for (let k = 0; k < t.length; k++) bytes.push(t.charCodeAt(k));
      suelta(); continue;
    }
    if (!cmd && !sim && !llave) continue;   // line breaks of the file mean nothing
    suelta();
    if (llave === '{') { saltar = 0; pila.push({ ...g }); continue; }
    if (llave === '}') {
      saltar = 0;
      if (g.hoja && nombre) { estilos.set(g.num || 0, nombre.replace(/;\s*$/, '').trim()); nombre = ''; }
      g = pila.pop() || g; continue;
    }
    if (sim) {
      if (sim === '*') g.fuera = !g.hoja;   // destination that may be ignored
      else if (sim === '\n' || sim === '\r') { if (!g.fuera && !g.hoja) cierra(); }
      else if (saltar) saltar--;
      else pon(RTF_CARS[sim] ?? (/[\\{}]/.test(sim) ? sim : ''));
      continue;
    }
    const n = num === undefined ? null : +num, si = n !== 0;
    if (cmd === 'bin') { re.lastIndex += n || 0; continue; }
    if (cmd === 'stylesheet') { g.hoja = true; continue; }
    if (cmd === 'shppict' || cmd === 'fldrslt') continue;
    if (RTF_FUERA.has(cmd)) { if (cmd === 'pntext' || cmd === 'listtext' || cmd === 'pn') pp.lista = true; g.fuera = true; continue; }
    if (cmd === 'uc') { g.uc = n ?? 1; continue; }
    if (cmd === 'u') { pon(String.fromCharCode(n < 0 ? n + 65536 : n)); saltar = g.uc; continue; }
    if (g.hoja) { if (cmd === 's') g.num = n; else if (cmd === 'cs' || cmd === 'ds' || cmd === 'ts') g.fuera = true; continue; }
    if (g.fuera) continue;
    if (cmd in RTF_CARS) { if (saltar) saltar--; else pon(RTF_CARS[cmd]); continue; }
    if (cmd === 'par' || cmd === 'sect' || cmd === 'cell' || cmd === 'nestcell') cierra();
    else if (cmd === 'pard') pp = { s: 0, nivel: -1, lista: false };
    else if (cmd === 'plain') { g.i = g.b = g.oculto = false; }
    else if (cmd === 'i') g.i = si;
    else if (cmd === 'b') g.b = si;
    else if (cmd === 'v') g.oculto = si;
    else if (cmd === 's') pp.s = n || 0;
    else if (cmd === 'outlinelevel') pp.nivel = n;
    else if (cmd === 'ls') pp.lista = n > 0;
  }
  suelta();
  if (L.p.trozos.length) cierra();
  return L.pars;
}

// ---------- Word 97-2003 (.doc): a small file system (OLE) with the text in pieces ----------
function ole(buf) {
  const u32 = (o) => buf.readUInt32LE(o), u16 = (o) => buf.readUInt16LE(o);
  const tam = 1 << u16(30), mini = 1 << u16(32), FIN = 0xfffffff0;
  const sector = (n) => buf.subarray((n + 1) * tam, (n + 2) * tam);
  const difat = [];
  for (let k = 0; k < 109; k++) difat.push(u32(76 + k * 4));
  for (let n = u32(68), v = 0; n < FIN && v < 10000; v++) { const x = sector(n); for (let k = 0; k < tam / 4 - 1; k++) difat.push(x.readUInt32LE(k * 4)); n = x.readUInt32LE(tam - 4); }
  const tabla = Buffer.concat(difat.filter((n) => n < FIN).map(sector));
  const cadena = (n, sig, leer) => { const out = []; for (let v = 0; n < FIN && v < 1e6; v++) { out.push(leer(n)); if (n * 4 + 4 > sig.length) break; n = sig.readUInt32LE(n * 4); } return Buffer.concat(out); };
  const dir = cadena(u32(48), tabla, sector), mfat = cadena(u32(60), tabla, sector), ent = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const l = dir.readUInt16LE(o + 64);
    if (dir[o + 66]) ent.push({ nombre: dir.subarray(o, o + Math.max(0, l - 2)).toString('utf16le'), tipo: dir[o + 66], ini: dir.readUInt32LE(o + 116), largo: dir.readUInt32LE(o + 120) });
  }
  const raiz = ent.find((e) => e.tipo === 5), chico = raiz ? cadena(raiz.ini, tabla, sector) : Buffer.alloc(0);
  return (nombre) => {
    const e = ent.find((d) => d.tipo === 2 && d.nombre === nombre);
    if (!e) return null;
    return (e.largo < 4096 ? cadena(e.ini, mfat, (n) => chico.subarray(n * mini, (n + 1) * mini)) : cadena(e.ini, tabla, sector)).subarray(0, e.largo);
  };
}
const ANTIGUO = 'OLD_WORD', PROTEGIDO = 'PROTECTED';   // main.js explains them
function doc(buf) {
  const abre = ole(buf), W = abre('WordDocument');
  if (!W || W.length < 0x200 || W.readUInt16LE(0) !== 0xa5ec || W.readUInt16LE(2) < 193) throw new Error(ANTIGUO);
  const flags = W.readUInt16LE(10);
  if (flags & 0x100) throw new Error(PROTEGIDO);
  const T = abre(flags & 0x200 ? '1Table' : '0Table');
  if (!T) throw new Error(ANTIGUO);
  const ccp = W.readUInt32LE(0x4c);   // characters of the main text (without notes, headers…)
  // pieces of text
  const clx = W.readUInt32LE(0x1a2), clxFin = clx + W.readUInt32LE(0x1a6), piezas = [];
  let o = clx;
  while (o < clxFin && T[o] === 1) o += 3 + T.readUInt16LE(o + 1);
  if (T[o] !== 2) throw new Error(ANTIGUO);
  const n = (T.readUInt32LE(o + 1) - 4) / 12; o += 5;
  for (let k = 0; k < n; k++) {
    const a = T.readUInt32LE(o + k * 4), b = Math.min(ccp, T.readUInt32LE(o + k * 4 + 4)), fc = T.readUInt32LE(o + (n + 1) * 4 + k * 8 + 2), un = !!(fc & 0x40000000);
    if (a < b) piezas.push({ n: b - a, fc: un ? (fc & 0x3fffffff) >>> 1 : fc, un });
  }
  // format: pages of 512 bytes with the limits of each stretch
  const tramos = (at, leer) => {
    const fc = W.readUInt32LE(at), k = (W.readUInt32LE(at + 4) - 4) / 8, out = [];
    for (let j = 0; j < k; j++) {
      const p = W.subarray((T.readUInt32LE(fc + (k + 1) * 4 + j * 4) & 0x3fffff) * 512).subarray(0, 512);
      if (p.length < 512) continue;
      const c = p[511];
      for (let q = 0; q < c; q++) out.push({ de: p.readUInt32LE(q * 4), hasta: p.readUInt32LE(q * 4 + 4), ...leer(p, (c + 1) * 4, q) });
    }
    return out.sort((x, y) => x.de - y.de);
  };
  const sprms = (g, f) => {
    for (let k = 0; k + 2 <= g.length;) {
      const op = g.readUInt16LE(k), v = k + 2;
      const l = op === 0xd608 ? (v + 2 <= g.length ? g.readUInt16LE(v) + 1 : 1) : [1, 1, 2, 4, 2, 2, (g[v] || 0) + 1, 3][op >> 13];
      if (v + l > g.length) break;
      f(op, l === 2 ? g.readUInt16LE(v) : g[v]); k = v + l;
    }
  };
  const chp = tramos(0xfa, (p, ini, q) => {
    const r = { i: false, b: false, oculto: false }, w = p[ini + q] * 2;
    if (w) sprms(p.subarray(w + 1, w + 1 + p[w]), (op, v) => { const si = v === 1 || v === 129; if (op === 0x0835) r.b = si; else if (op === 0x0836) r.i = si; else if (op === 0x083c || op === 0x0800) r.oculto = si; });
    return r;
  });
  const pap = tramos(0x102, (p, ini, q) => {
    const r = { estilo: 0, lista: false, nivel: 9 }, w = p[ini + q * 13] * 2;
    if (!w) return r;
    const g = p[w] ? p.subarray(w + 1, w + p[w] * 2) : p.subarray(w + 2, w + 2 + p[w + 1] * 2);
    if (g.length >= 2) { r.estilo = g.readUInt16LE(0); sprms(g.subarray(2), (op, v) => { if (op === 0x460b) r.lista = v !== 0; else if (op === 0x2640) r.nivel = v; }); }
    return r;
  });
  const busca = (L) => { let k = 0; return (fc) => { if (!(L[k] && fc >= L[k].de && fc < L[k].hasta)) k = L.findIndex((t) => fc >= t.de && fc < t.hasta); return L[k]; }; };
  const chpEn = busca(chp), papEn = busca(pap), L = new Lector(), cp1252 = new TextDecoder('windows-1252');
  const campos = [];   // fields: the instruction is not shown, the result is
  for (const z of piezas) for (let k = 0; k < z.n; k++) {
    const fc = z.fc + (z.un ? k : k * 2);
    if (fc + (z.un ? 1 : 2) > W.length) break;
    const c = z.un ? W[fc] : W.readUInt16LE(fc);
    if (c === 13 || c === 7 || c === 12) { const p = papEn(fc) || {}; L.cierra(titulo(p.estilo >= 1 && p.estilo <= 9 ? p.estilo : p.nivel < 9 ? p.nivel + 1 : 0), !!p.lista); continue; }
    if (c === 0x13) { campos.push(true); continue; }
    if (c === 0x14) { if (campos.length) campos[campos.length - 1] = false; continue; }
    if (c === 0x15) { campos.pop(); continue; }
    if (campos.includes(true)) continue;
    const f = chpEn(fc) || {};
    if (f.oculto) continue;
    if (c === 11) L.texto('\n', f.i, f.b);
    else if (c === 9) L.texto('\t', f.i, f.b);
    else if (c === 30) L.texto('-', f.i, f.b);
    else if (c >= 32) L.texto(z.un ? cp1252.decode(Uint8Array.of(c)) : String.fromCharCode(c), f.i, f.b);
  }
  if (L.p.trozos.length) L.cierra();
  return L.pars;
}
module.exports = { aXML, odt, rtf, doc, ANTIGUO, PROTEGIDO };
