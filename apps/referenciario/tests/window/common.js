const log = [];
const ok = (name, value) => log.push((value ? 'ok    ' : 'FAIL  ') + name);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 25000) => { for (let i = 0; i < ms / 100; i++) { if (f()) return true; await sleep(100); } return false; };
const accept = async () => { await until(() => $('#dlg').open); $('#dlg [value=ok]').click(); };
const report = () => '\n' + log.join('\n') + '\nstatus: ' + $('#status-msg').textContent;
await until(() => window.ready && window.Reader);
