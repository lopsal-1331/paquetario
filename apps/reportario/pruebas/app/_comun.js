// utilidades de las pruebas dentro de la app
const R = []; const ok = (n, c, x = '') => { R.push((c ? '✓ ' : '✗ ') + n + (c ? '' : '  → ' + (typeof x === 'string' ? x : JSON.stringify(x)))); console.log(R[R.length - 1]); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const espera = async (f, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await f(); if (v) return v; await dormir(60); } return null; };
const compilado = async () => { compilarPronto.ya(); await compilar(); await espera(() => !compilando); };
function teclear(ta, s) { for (const c of s) { const key = c === '⇥' ? 'Tab' : c === '↵' ? 'Enter' : c === '⌫' ? 'Backspace' : c; const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); ta.dispatchEvent(ev); if (ev.defaultPrevented) continue; if (key === 'Enter') document.execCommand('insertText', false, '\n'); else if (key === 'Backspace') document.execCommand('delete'); else if (key.length === 1) document.execCommand('insertText', false, c); } }
const ctrl = (el, key, o = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true, ...o }));
