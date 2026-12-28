// Novelario — Word: from the manuscript in HTML to the files of a .docx (main.js packs them). No other program is needed.
// Units: twips (1/20 pt; 567 = 1 cm) for the text, EMU (12700 = 1 pt) for the images.
(() => {
const CM = 567, ANCHO = 11906, ALTO = 16838, MARGEN = { t: 1417, r: 1417, b: 1417, l: 1701 };   // A4, 25 mm (30 on the left)
const UTIL = ANCHO - MARGEN.l - MARGEN.r;
const x = (t) => String(t ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

const BLOQUE = new Set(['P', 'DIV', 'SECTION', 'HEADER', 'FIGURE', 'FIGCAPTION', 'UL', 'OL', 'LI', 'TABLE', 'PRE', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'SVG']);
const esBloque = (n) => n.nodeType === 1 && BLOQUE.has(n.tagName.toUpperCase());

// el: element with the manuscript · imagenes: Map src → { archivo, w, h } · datos: { titulo, subtitulo, autor, palabras, por }
function documento(el, imagenes, datos) {
  let out = '', salto = false, nImg = 0;
  // ---- runs ----
  const rPr = (f) => {   // the order is that of the Word schema
    const p = (f.mono ? '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>' : '') + (f.b ? '<w:b/>' : '') + (f.i ? '<w:i/>' : '') +
      (f.s ? '<w:strike/>' : '') + (f.mono ? '<w:sz w:val="20"/>' : '') + (f.v ? `<w:vertAlign w:val="${f.v}"/>` : '');
    return p ? `<w:rPr>${p}</w:rPr>` : '';
  };
  const run = (t, f = {}) => (t ? `<w:r>${rPr(f)}<w:t xml:space="preserve">${x(t)}</w:t></w:r>` : '');
  const TAB = '<w:r><w:tab/></w:r>', BR = '<w:r><w:br/></w:r>';
  function linea(n, f) {
    if (n.nodeType === 3) return run(n.data.replace(/\u00ad/g, '').replace(/[ \t\r\n]+/g, ' '), f);
    if (n.nodeType !== 1) return '';
    const T = n.tagName.toUpperCase();
    if (T === 'BR') return BR;
    if (T === 'IMG') return imagen(n);
    if (n.dataset?.tex != null) return run(`$${n.dataset.tex}$`, f);   // formulas: as they are written
    const g = { ...f };
    if (T === 'B' || T === 'STRONG') g.b = true;
    if (T === 'I' || T === 'EM') g.i = true;
    if (T === 'S' || T === 'DEL') g.s = true;
    if (T === 'CODE') g.mono = true;
    if (T === 'SUP') g.v = 'superscript';
    if (T === 'SUB') g.v = 'subscript';
    return [...n.childNodes].map((k) => linea(k, g)).join('');
  }
  const lineas = (n, f = {}) => [...n.childNodes].map((k) => linea(k, f)).join('');
  function imagen(im) {
    const d = imagenes.get(im.getAttribute('src'));
    if (!d) return '';
    let w = Math.min(UTIL / 20, d.w * 0.75) * 12700, h = w * d.h / d.w;   // never wider than the page nor taller than 12 cm
    const max = 12 * 360000; if (h > max) { w *= max / h; h = max; }
    const id = ++nImg, cx = Math.round(w), cy = Math.round(h);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Image ${id}"/>` +
      `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${x(d.archivo)}"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="${d.id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }
  // ---- paragraphs ----  o: { st, izq, der, cuelga, prim, jc, una (line spacing 1), junto (with the next one) }
  function parrafo(runs, o = {}) {
    const izq = o.izq || 0;
    const ind = izq || o.der || o.cuelga || o.prim != null ? `<w:ind w:left="${izq + (o.cuelga || 0)}"${o.der ? ` w:right="${o.der}"` : ''}${o.cuelga ? ` w:hanging="${o.cuelga}"` : ` w:firstLine="${o.prim || 0}"`}/>` : '';
    const pPr = (o.st ? `<w:pStyle w:val="${o.st}"/>` : '') + (o.junto ? '<w:keepNext/>' : '') + (salto ? '<w:pageBreakBefore/>' : '') +
      (o.una || o.antes ? `<w:spacing${o.antes ? ` w:before="${o.antes}"` : ''}${o.una ? ' w:line="240" w:lineRule="auto"' : ''}/>` : '') + ind + (o.jc ? `<w:jc w:val="${o.jc}"/>` : '');
    salto = false;
    return `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${runs}</w:p>`;
  }
  const conMarca = (n, c, f) => {   // bullets, numbers, checkboxes: mark, tab and the text aligned
    const [marca, ...resto] = [...n.children];
    const m = n.classList.contains('tarea') ? (n.classList.contains('hecha') ? '☒' : '☐') : marca?.textContent || '•';
    return parrafo(run(m, f) + TAB + resto.map((r) => lineas(r, f)).join(''), { izq: (c.izq || 0) + 284 + Math.round((parseFloat(n.style.marginLeft) || 0) * 15), der: c.der, cuelga: 425 });
  };
  function tabla(t, c) {
    const filas = [...t.rows], g = filas.map(() => []);
    filas.forEach((tr, i) => {   // each place of the grid: { td, col, fila } (merged cells)
      let j = 0;
      for (const td of tr.cells) { while (g[i][j]) j++; for (let a = 0; a < td.rowSpan && g[i + a]; a++) for (let b = 0; b < td.colSpan; b++) g[i + a][j + b] = { td, i, j }; j += td.colSpan; }
    });
    const n = Math.max(1, ...g.map((r) => r.length)), w = Math.floor((UTIL - (c.izq || 0)) / n);
    const lado = (k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`;
    let h = `<w:tbl><w:tblPr><w:tblW w:w="${w * n}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(lado).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${w}"/>`.repeat(n)}</w:tblGrid>`;
    g.forEach((r, i) => {
      h += '<w:tr>';
      for (let j = 0; j < n;) {
        const p = r[j], cs = p ? Math.min(p.td.colSpan, n - j) : 1, jc = p?.td.style.textAlign;
        h += `<w:tc><w:tcPr><w:tcW w:w="${w * cs}" w:type="dxa"/>${cs > 1 ? `<w:gridSpan w:val="${cs}"/>` : ''}${p && p.td.rowSpan > 1 ? (p.i === i ? '<w:vMerge w:val="restart"/>' : '<w:vMerge/>') : ''}</w:tcPr>` +
          parrafo(p && p.i === i ? lineas(p.td, { b: p.td.tagName === 'TH' }) : '', { una: true, prim: 0, jc: /^(center|right)$/.test(jc) ? jc : '' }) + '</w:tc>';
        j += cs;
      }
      h += '</w:tr>';
    });
    return h + '</w:tbl>' + parrafo('', { una: true });   // Word joins two tables in a row if there is nothing between them
  }
  // c: what the surroundings set: { izq, der, jc, f (format), prim (indent of the paragraphs) }
  function bloques(n, c) {
    let h = '', suelto = '';
    const suelta = () => { if (suelto.replace(/<[^>]+>/g, '').trim() || /<w:drawing>/.test(suelto)) h += parrafo(suelto, { izq: c.izq, der: c.der, jc: c.jc, prim: 0 }); suelto = ''; };
    for (const k of n.childNodes) {
      if (!esBloque(k)) { suelto += linea(k, c.f || {}); continue; }
      suelta(); h += uno(k, c);
    }
    suelta();
    return h;
  }
  function uno(k, c) {
    const T = k.tagName.toUpperCase(), cl = k.classList, f = c.f || {};
    if (T === 'SVG' || cl.contains('ancla') || cl.contains('cap-orn')) return '';
    if (cl.contains('salto')) { salto = true; return ''; }
    if (cl.contains('ms-portada')) {
      return parrafo(run(datos.autor), { prim: 0 }) + parrafo(run(datos.palabras), { prim: 0 }) + parrafo(run(datos.titulo), { st: 'Title' }) +
        (datos.subtitulo ? parrafo(run(datos.subtitulo), { st: 'Subtitle' }) : '') + (datos.autor ? parrafo(run(`${datos.por} ${datos.autor}`), { jc: 'center', prim: 0 }) : '');
    }
    if (cl.contains('ms-cap')) { salto = true; return bloques(k, c); }
    if (cl.contains('cap-cab')) {
      const num = k.querySelector('.cap-num')?.textContent || '', tit = k.querySelector('h1'), sub = k.querySelector('.cap-sub');
      salto = false;   // the Heading 1 style already starts a page
      return parrafo(run(num) + (num && tit ? BR : '') + (tit ? lineas(tit) : ''), { st: 'Heading1' }) + (sub ? parrafo(lineas(sub, { i: true }), { jc: 'center', prim: 0 }) : '') + parrafo('', { prim: 0 });
    }
    if (cl.contains('escena')) return parrafo(run('#'), { jc: 'center', prim: 0 });
    if (cl.contains('formula')) return parrafo(run(k.dataset.tex ?? k.textContent, f), { jc: 'center', prim: 0 });
    if (/^H[1-4]$/.test(T)) return parrafo(lineas(k), { st: 'Heading' + Math.min(3, Math.max(2, +T[1])) });
    if (T === 'TABLE') return tabla(k, c);
    if (T === 'PRE') return k.textContent.split('\n').map((l) => parrafo(run(l || ' ', { mono: true }), { una: true, izq: (c.izq || 0) + 284, prim: 0 })).join('');
    if (T === 'FIGURE') {
      const im = k.querySelector('img'), pie = k.querySelector('figcaption');
      return (im ? parrafo(imagen(im), { jc: 'center', prim: 0, una: true, junto: !!pie }) : '') + (pie ? parrafo(lineas(pie, { i: true }), { jc: 'center', prim: 0 }) : '');
    }
    if (cl.contains('vineta') || cl.contains('tarea')) return conMarca(k, c, f);
    if (T === 'P') {
      if (cl.contains('dialogo')) return parrafo(lineas(k, f), { izq: (c.izq || 0) + Math.round(1.25 * CM), der: c.der, cuelga: 240 });   // 240 = width of the dash: the text is aligned after it
      return parrafo(lineas(k, f), { izq: c.izq, der: c.der, jc: c.jc, prim: c.prim === 0 || cl.contains('primero') ? 0 : undefined });
    }
    if (cl.contains('epigrafe')) return bloques(k, { ...c, izq: Math.round(UTIL * 0.4), der: Math.round(1.25 * CM), jc: 'right', prim: 0, f: { ...f, i: true } });
    if (cl.contains('centro')) return bloques(k, { ...c, jc: 'center', prim: 0, f: { ...f, i: true } });
    if (cl.contains('carta') || cl.contains('poema')) return bloques(k, { ...c, izq: (c.izq || 0) + Math.round(1.25 * CM), der: Math.round(1.25 * CM), prim: 0, f: { ...f, i: true } });
    if (cl.contains('b-tit') || cl.contains('q-preg')) return parrafo([...k.children].map((s) => lineas(s, { ...f, b: true })).join(run(' ')), { izq: c.izq, prim: 0, junto: true });
    if (T === 'LI') return bloques(k, { ...c, izq: (c.izq || 0) + 425, prim: 0 });   // maps and trees: one line each, indented by level
    return bloques(k, cl.contains('bloque') || cl.contains('importante') ? { ...c, izq: (c.izq || 0) + 284, prim: 0 } : c);
  }
  out = bloques(el, {});
  return `${XML}<w:document ${NS}><w:body>${out}<w:sectPr><w:pgSz w:w="${ANCHO}" w:h="${ALTO}"/><w:pgMar w:top="${MARGEN.t}" w:right="${MARGEN.r}" w:bottom="${MARGEN.b}" w:left="${MARGEN.l}" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}

// Times 12, double spaced, first line indented: change a style in Word and the whole manuscript changes
function estilos(lang) {
  const est = (id, nombre, pPr, r, sig = 'Normal') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nombre}"/><w:basedOn w:val="Normal"/><w:next w:val="${sig}"/><w:qFormat/><w:pPr>${pPr}</w:pPr><w:rPr>${r}</w:rPr></w:style>`;
  const c = '<w:ind w:left="0" w:firstLine="0"/><w:jc w:val="center"/>';
  return `${XML}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="${lang}"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>` +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="0" w:after="0" w:line="480" w:lineRule="auto"/><w:ind w:firstLine="${Math.round(1.25 * CM)}"/></w:pPr></w:style>` +
    est('Title', 'Title', `<w:spacing w:before="${5 * CM}"/>${c}`, '<w:b/><w:sz w:val="32"/>') + est('Subtitle', 'Subtitle', c, '<w:i/>') +
    est('Heading1', 'heading 1', `<w:keepNext/><w:pageBreakBefore/><w:spacing w:before="${3 * CM}"/>${c}<w:outlineLvl w:val="0"/>`, '<w:b/><w:sz w:val="28"/>') +
    est('Heading2', 'heading 2', `<w:keepNext/>${c}<w:outlineLvl w:val="1"/>`, '<w:b/>') + est('Heading3', 'heading 3', `<w:keepNext/>${c}<w:outlineLvl w:val="2"/>`, '<w:b/><w:i/>') + '</w:styles>';
}

// Files of the .docx for docx:export: [{ path, text } | { path, data } | { path, from }]
function archivos(el, imagenes, datos) {
  const ims = [...imagenes.values()];
  ims.forEach((d, k) => { d.id = 'img' + (k + 1); });
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006';
  const doc = documento(el, imagenes, datos), W = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
  return [
    { path: '[Content_Types].xml', text: `${XML}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/>` +
      `<Override PartName="/word/document.xml" ContentType="${W}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${W}.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { path: '_rels/.rels', text: `${XML}<Relationships xmlns="${P}/relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="r2" Type="${P}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { path: 'docProps/core.xml', text: `${XML}<cp:coreProperties xmlns:cp="${P}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${x(datos.titulo)}</dc:title><dc:creator>${x(datos.autor)}</dc:creator></cp:coreProperties>` },
    { path: 'word/document.xml', text: doc },
    { path: 'word/styles.xml', text: estilos(datos.lang) },
    { path: 'word/_rels/document.xml.rels', text: `${XML}<Relationships xmlns="${P}/relationships"><Relationship Id="st" Type="${R}/styles" Target="styles.xml"/>${ims.map((d) => `<Relationship Id="${d.id}" Type="${R}/image" Target="media/${d.archivo}"/>`).join('')}</Relationships>` },
    ...ims.map((d) => ({ path: 'word/media/' + d.archivo, data: d.data, from: d.from })),
  ];
}
window.Word = { archivos };
})();
