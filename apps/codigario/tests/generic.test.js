const test = require('node:test'), assert = require('node:assert');
const { analyzeGeneric } = require('../generic.js'), { toNotebook } = require('../notebook.js');
const L = Object.fromEntries(require('../languages.json').map((l) => [l.id, l]));
const kinds = (r) => r.blocks.map((b) => `${b.kind}:${b.title}`);

test('C: functions, prototypes and calls', () => {
  const r = analyzeGeneric('#include <stdio.h>\nint add(int a, int b);\n\n// Adds {two} numbers\nint add(int a, int b)\n{\n  return a + b; /* } */\n}\n\nint main(void) {\n  printf("}");\n  return add(1, 2);\n}\n', L.c);
  assert.deepEqual(kinds(r), ['imports:imports', 'function:add', 'function:main']);
  assert.deepEqual(r.blocks[1].notes, ['Adds {two} numbers']);
  assert.ok(r.edges.some((e) => e.from === 'b1' && e.to === 'b2'));
  assert.equal(r.blocks[2].end, 13);
});
test('JavaScript: functions, arrows and classes', () => {
  assert.deepEqual(kinds(analyzeGeneric("import x from 'y';\nconst f = (a) => a + 1;\nfunction g() { return f(1); }\nclass A { m() {} }\n", L.js)), ['imports:imports', 'function:f', 'function:g', 'class:A']);
});
test('PDDL: actions', () => {
  const r = analyzeGeneric('(define (domain d)\n (:predicates (at ?x))\n ; moves\n (:action move\n  :parameters (?x)\n  :effect (at ?x)))\n', L.pddl);
  assert.ok(kinds(r).includes('function:move')); assert.ok(kinds(r).includes('code:predicates'));
});
test('Notebook export keeps code and chosen layers only', () => {
  const nb = toNotebook({ title: 'a.py', blocks: [{ key: 'f', title: 'f', cell: null, notes: ['note'], code: 'def f():\n    pass' }], layers: { f: { math: { text: '$x$' }, theory: { text: 'T' } } }, include: ['notes', 'math'], names: { math: 'Maths' } });
  const text = JSON.stringify(nb);
  assert.equal(nb.cells.at(-1).source.join(''), 'def f():\n    pass'); assert.ok(text.includes('$x$')); assert.ok(!text.includes('"T"'));
});
