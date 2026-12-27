// Started with referenciario://add?u=<DOI>, as the browser button does
ok('asks before adding', await until(() => $('#dlg').open) && lib.refs.length === 0);
await accept();
await ready;
ok('added from the browser', ref()?.doi === '10.1109/tssc.1968.300136');
let message = '';
try { await openArg('referenciario://add?u=' + encodeURIComponent('https://example.com/x')); } catch (e) { message = e.message; }
ok('a page without DOI is explained', message.includes('NO_DOI'));
return report();
