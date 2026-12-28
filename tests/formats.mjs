#!/usr/bin/env node
// Novelario reads .rtf and .odt by itself (formatos.js): accents, format, titles, dialogue lists and what must be skipped.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const F = createRequire(import.meta.url)('../apps/novelario/formatos.js');
const see = (ps) => ps.map((p) => `${p.estilo ? `[${p.estilo}]` : ''}${p.lista ? '-' : ''}${p.trozos.map((r) => (r.b ? '**' : '') + (r.i ? '*' : '') + r.t + (r.i ? '*' : '') + (r.b ? '**' : '')).join('')}`);
const rtf = String.raw`{\rtf1\ansi\ansicpg1252{\fonttbl{\f0 Times;}}{\stylesheet{\s0 Normal;}{\s1\b heading 1;}{\s2 Title;}}{\info{\title No}}{\*\generator X;}
\pard\s2 Mi t\'edtulo\par\pard\s1 Uno\par\pard\plain Ella {\i dijo\i0  que} \b no\b0\emdash s\u237?\u8212\'97.\par
{\header fuera}\pard\ls1{\listtext\'b7\tab}Hola\line adi\u243\'f3s\par\pard a\~b \{x\}{\field{\*\fldinst HYPERLINK "y"}{\fldrslt enlace}}{\v oculto}\par}`;
assert.deepEqual(see(F.rtf(Buffer.from(rtf, 'latin1'))), ['[Title]Mi título', '[Heading 1]Uno', 'Ella *dijo* que **no**—sí—.', '-Hola\nadiós', 'a\u00a0b {x}enlace']);
const odt = `<office:document-content><office:automatic-styles><style:style style:name="T1" style:family="text"><style:text-properties fo:font-style="italic"/></style:style><style:style style:name="P1" style:parent-style-name="Title"/>` +
  `<style:style style:name="P2" style:family="paragraph"><style:text-properties fo:font-weight="bold"/></style:style></office:automatic-styles><office:body><office:text><text:p text:style-name="P1">Libro</text:p><text:h text:outline-level="1">Uno</text:h>` +
  `<text:p>A &amp; b<text:s text:c="2"/><text:span text:style-name="T1">c</text:span><text:note><text:note-body><text:p>nota</text:p></text:note-body></text:note>.</text:p><text:p text:style-name="P2">d</text:p><text:p/><text:list><text:list-item><text:p>Hola</text:p></text:list-item></text:list></office:text></office:body></office:document-content>`;
assert.deepEqual(see(F.odt(odt)), ['[Title]Libro', '[Heading 1]Uno', 'A & b  *c*.', '**d**', '', '-Hola']);
assert.throws(() => F.doc(Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(2000)])));
console.log('ok');
