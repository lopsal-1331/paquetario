// Formula words that get their backslash while typing: to → \to, vee → \vee, wedge → \wedge, neg → \neg, alpha → \alpha…
// The same file is used by the five apps with formulas in their editor (tests/formulas.mjs).
/* Words that are the beginning of another (sin → sinh, in → int…) or very short are completed when the word ends
   (space, bracket, ^, $…); the rest, when their last letter is written. All of them exist in KaTeX. */
(() => {
const PALABRAS = new Set((
  'alpha beta gamma Gamma delta Delta epsilon varepsilon zeta eta theta Theta vartheta iota kappa lambda Lambda ' +
  'mu nu xi Xi pi Pi rho varrho sigma Sigma tau upsilon phi Phi varphi chi psi Psi omega Omega ell hbar ' +
  'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth ln log exp lim max min argmin argmax det dim ker gcd arg deg sup inf infty partial nabla ' +
  // logic
  'neg lnot vee wedge lor land forall exists nexists top bot vdash models therefore because iff implies ' +
  // arrows
  'to mapsto rightarrow leftarrow Rightarrow Leftarrow leftrightarrow Leftrightarrow longrightarrow uparrow downarrow ' +
  // sets
  'in notin cup cap subset subseteq supset supseteq setminus emptyset varnothing bigcup bigcap bigvee bigwedge ' +
  // relations and operations
  'approx ne neq le leq ge geq equiv sim simeq cong propto perp parallel mid pm cdot cdots ldots dots times div circ bullet ast star oplus otimes ' +
  'sum prod int iint oint angle langle rangle lfloor rfloor lceil rceil quad qquad ' +
  'frac dfrac sqrt vec hat tilde text textbf textit mathbf mathrm mathbb mathcal overline underline binom boxed cancel operatorname').split(' '));
const PALABRAS_YA = new Set([...PALABRAS].filter((w) => w.length >= 3 && ![...PALABRAS].some((o) => o !== w && o.startsWith(w))));
// commands completed with their braces
const COMANDOS = {
  frac: '{}{}', dfrac: '{}{}', tfrac: '{}{}', binom: '{}{}', sqrt: '{}', vec: '{}', hat: '{}', bar: '{}', tilde: '{}', dot: '{}', ddot: '{}',
  overline: '{}', underline: '{}', overbrace: '{}', underbrace: '{}', mathbf: '{}', mathrm: '{}', mathcal: '{}', mathbb: '{}',
  boldsymbol: '{}', text: '{}', textbf: '{}', textit: '{}', operatorname: '{}', underset: '{}{}', overset: '{}{}', cancel: '{}', boxed: '{}',
};

// Is the cursor inside a formula? ($…$ or $$…$$ in the line, or between lines $$ … $$)
function enMate(v, s) {
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  let bloque = false, codigo = false;
  for (const l of v.slice(0, ls).split('\n')) {
    if (!bloque && /^\s*(```|~~~)/.test(l)) codigo = !codigo;
    else if (!codigo && /^\s*\$\$\s*$/.test(l)) bloque = !bloque;
  }
  if (codigo) return false;
  if (bloque) return true;
  const antes = v.slice(ls, s).replace(/\\\$/g, '').replace(/`[^`]*(`|$)/g, '');   // \$ and `code` (also half-written) do not count
  const dobles = antes.split('$$');
  if (/^\s*\$\$/.test(antes)) return dobles.length % 2 === 0;
  if (dobles.length % 2 === 0 && dobles.at(-1)) return true;   // text $$ … $$ in the middle of a sentence
  return (antes.replace(/\$\$/g, '').match(/\$/g) || []).length % 2 === 1;
}
// Inside \text{…}, \mathrm{…}, \ce{…}…? (words are not touched there)
function enTexto(v, s) {
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  let d = 0;
  for (let k = s - 1; k >= ls; k--) {
    if (v[k] === '}') d++;
    else if (v[k] === '{') { if (d) d--; else if (/\\(text|textbf|textit|mathrm|operatorname|mbox|ce|pu|tag|label|ref|begin|end|color|textcolor)$/.test(v.slice(ls, k))) return true; }
  }
  return false;
}

// For the editors without completion of pairs (Esquemario, Diapositario): called on keydown; true if the key is already written
function alTeclear(e, ta) {
  if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented) return false;
  const letra = /^[a-zA-Z]$/.test(e.key), v = ta.value, s = ta.selectionStart;
  if (s !== ta.selectionEnd || !(e.key.length === 1 || e.key === 'Tab' || e.key === 'Enter')) return false;
  const m = (v.slice(0, s) + (letra ? e.key : '')).match(/(^|[^a-zA-Z\\])([a-zA-Z]+)$/);
  if (!m || !PALABRAS.has(m[2]) || (letra && (!PALABRAS_YA.has(m[2]) || /[a-zA-Z]/.test(v[s] || '')))) return false;
  if (!enMate(v, s) || enTexto(v, s)) return false;
  const w = m[2], ini = s + (letra ? 1 : 0) - w.length, llaves = COMANDOS[w] || '';
  const conLlaves = llaves && v[s] !== '{' && (letra || /^( |Tab|\{)$/.test(e.key));   // \sqrt{|}
  const txt = '\\' + w + (conLlaves ? llaves : '');
  // written as if it were typed, so the Ctrl+Z history of the text box is not lost
  ta.setSelectionRange(ini, s);
  if (!document.execCommand('insertText', false, txt)) { ta.setRangeText(txt, ini, s, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
  const fin = ini + w.length + 1 + (conLlaves ? 1 : 0);
  ta.setSelectionRange(fin, fin);
  if (!letra && !conLlaves) return false;   // the space, bracket… is written by itself after the command
  e.preventDefault();
  return true;
}
window.Formulas = { PALABRAS, PALABRAS_YA, COMANDOS, enMate, enTexto, alTeclear };
})();
