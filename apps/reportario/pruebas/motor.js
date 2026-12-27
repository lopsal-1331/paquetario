// Tests of the engine: node pruebas/motor.js
const ES = require('../es.js'); globalThis.say = (k) => ES[k] ?? k.split('¦')[0];   // the messages are checked in Spanish
const M = require('../motor.js'), a = require('assert'); let n = 0;
const t = (md, ...espera) => { const r = M.traducir(md, { claves: ['hart1968'], columnas: 1 }); for (const e of espera) { n++; if (e instanceof RegExp ? !e.test(r.tex) : !r.tex.includes(e)) { console.error('✗', JSON.stringify(md), '\n  esperaba', e, '\n  salió', r.tex); process.exitCode = 1; } } n++; if (r.tex.split('\n').length !== r.mapa.length) { console.error('✗ mapa', md); process.exitCode = 1; } return r; };
t('# Título & más {#uno}', '\\section{Título \\& más}\\label{sec:uno}');
t('#* Anexo', '\\section*{Anexo}');
t('50% de a_b #1 y A^*', '50\\% de a\\_b \\#1 y A\\textasciicircum{}*');
t('**negrita con *cursiva* y $a_b$** fin', '\\textbf{negrita con \\textit{cursiva} y $a_b$} fin');
t('2 * 3 * 4', '2 * 3 * 4');
t('cuesta 5$ y ya', '5\\$ y ya');
t('de 5$ a 10$ hoy', /\$|\\\$/);
t('x → y, α ≤ β en $α ≤ β$', '$\\rightarrow$', '$\\alpha$', /\\alpha\s+\\leq\s+\\beta/);
t('[@hart1968, p. 3] y @hart1968 y yo@example.org', '\\cite[p. 3]{hart1968}', '\\textcite{hart1968}', 'yo@example.org');
t('ver @fig:uno y @eq:dos', '\\autoref{fig:uno}', '\\eqref{eq:dos}');
t('$$ a=b $$ {#eq:uno}', '\\begin{equation}\\label{eq:uno}\na=b\n\\end{equation}');
t('$$\na &= b \\\\\n\nc &= d\n$$', '\\[\n\\begin{aligned}\na &= b \\\\\nc &= d\n\\end{aligned}\n\\]');
t('$$ \\begin{pmatrix} 1 & 2 \\end{pmatrix} $$', '\\[\n\\begin{pmatrix} 1 & 2 \\end{pmatrix}\n\\]');
t('- uno\n- dos\n  1. a\n  2. b\n- [x] hecho', '\\begin{itemize}\n  \\item uno', '\\begin{enumerate}', '\\item[$\\boxtimes$] hecho');
t('3. tres\n4. cuatro', '\\setcounter{enumi}{2}');
t(':::definición De algo\nUna *cosa*.\n:::', '\\begin{definicion}[{De algo}]\nUna \\textit{cosa}.\n\\end{definicion}');
t(':::ventajas\n- a\n:::', '\\begin{caja}{Ventajas}');
t(':::pseudocodigo Búsqueda\nmientras $A \\neq \\emptyset$ hacer\n  extraer n\n:::', '\\pl \\kw{mientras} $A \\neq \\emptyset$ \\kw{hacer}', '\\pl \\ind extraer n');
t('![Un pie|50%](imagenes/a b.png){#fig:x}', 'width=0.5\\linewidth', '\\includegraphics', '{imagenes/a b.png}', '\\caption{Un pie}\\label{fig:x}');
t('![A](a.png)\n![B](b.png)', /minipage[\s\S]*a\.png[\s\S]*minipage[\s\S]*b\.png/);
t('![A|40%|der](a.png)', '\\begin{wrapfigure}{r}{0.4\\linewidth}');
t('| a | b |\n|:-:|--:|\n| 1 | < |\n| x | 50% |\nTabla: Mi tabla {#t}', '{@{}cr@{}}', '\\multicolumn{2}{c}{1}', '50\\%', '\\caption{Mi tabla}\\label{tab:t}');
t('```python Suma\nx_1 = "a%"  # ñ\n```', 'language=Python,title={Suma}', 'x_1 = "a%"  # ñ');
t('\\begin{align}\nx &= 1\\\\\n\\end{align}\n\\vspace{1cm}\nHola \\textbf{100%}', '\\begin{align}\nx &= 1\\\\\n\\end{align}', '\\vspace{1cm}', '\\textbf{100\\%}');
t('"hola" dijo', "``hola'' dijo"); t('a\n%% página %%\nb', '\\clearpage'); t('> cita', '\\begin{quote}\ncita\n\\end{quote}');
a(M.traducir('hola 🙂').avisos.length === 1); a(M.traducir('$$\na').avisos.length === 1); a(M.traducir('@fig:no').avisos.length === 1);
// tables: there and back
const tb = M.leerTabla(['| a | b |', '|:-:|--:|', '| $\\|x\\|$ | `c|d` |']); a.deepStrictEqual(M.leerTabla(M.escribirTabla(tb)).filas[0], ['a', 'b']); a.strictEqual(tb.filas[1].length, 2, JSON.stringify(tb.filas));
// details: there and back
const d = { titulo: 'Uno: dos "tres"', autores: 'A | 1; B' }; a.deepStrictEqual(M.leer(M.escribir(d, 'x\n')).meta, d); a.strictEqual(M.leer(M.escribir(d, 'x\n')).cuerpo, 'x\n');
// a real .tex
const hw = process.env.HW && require('fs').readFileSync(process.env.HW, 'utf8');
if (hw) {
  let c = 0; for (const m of hw.matchAll(/\\begin\{tabularx?\}/g)) { const x = M.tabularEn(hw, m.index + 20); a(x, 'tabla ' + m.index); const id = (k) => Array.from({ length: k }, (_, i) => i); const y = M.tabularTex(hw, x, { filas: x.filas.map((f) => f.cel), al: x.cols.map((q) => q.t), de: id(x.filas.length), deCol: id(x.n) }); const nz = (z) => z.replace(/\s+/g, ''); a.strictEqual(nz(y), nz(hw)); c++; }
  a.strictEqual(M.columnasTex(hw), 2); a.strictEqual(M.columnasTex(M.ponerColumnas(hw, 1, true)), 1); a.strictEqual(M.ponerColumnas(M.ponerColumnas(hw, 1, true), 2, true), hw); a(M.indiceTex(hw).length > 10); const p = M.comoPlantilla(hw); a(p.tex.includes('\\titulo{@@TITULO@@}') && p.tex.includes('@@CUERPO@@') && p.tex.includes('\\makecabecera') && p.tex.match(/@@AUTORES@@/g).length === 1); console.log(c, 'tablas de homework4 ida y vuelta');
}
console.log(process.exitCode ? 'HAY FALLOS' : `${n} comprobaciones bien`);
