const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = (ch) => (arg) => ipcRenderer.invoke(ch, arg);
contextBridge.exposeInMainWorld('api', {
  startFile: call('start:file'), loadState: call('state:load'), saveState: call('state:save'),
  libList: call('lib:list'), libRoot: call('lib:root'), libAdd: call('lib:add'), libRead: call('lib:read'), libSave: call('lib:save'), libTrash: call('lib:trash'),
  pick: call('pick'), langs: call('lang:list'), langSave: call('lang:save'), analyze: call('analyze'), mtime: call('mtime'),
  run: call('run'), runStop: call('run:stop'), envFind: call('env:find'), envCreate: call('env:create'),
  ask: call('claude:ask'), askStop: call('claude:stop'), vscode: call('vscode'), exportIpynb: call('export:ipynb'),
  pinFetch: call('pin:fetch'),
  onOpenFile: (fn) => ipcRenderer.on('open-file', (_e, f) => fn(f)), filePath: (f) => webUtils.getPathForFile(f),
});
