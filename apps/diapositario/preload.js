const { contextBridge, ipcRenderer, webUtils, webFrame } = require('electron');
const { pathToFileURL } = require('url');

const call = (ch) => (arg) => ipcRenderer.invoke(ch, arg);

contextBridge.exposeInMainWorld('api', {
  loadState: call('state:load'),
  saveState: call('state:save'),
  libList: call('lib:list'),
  libChooseRoot: call('lib:choose-root'),
  libRead: call('lib:read'),
  libWrite: call('lib:write'),
  libNewSubject: call('lib:new-subject'),
  libNewTopic: call('lib:new-topic'),
  libRename: call('lib:rename'),
  libTrash: call('lib:trash'),
  libMove: call('lib:move'),
  libNewFolder: call('lib:new-folder'),
  exportPDF: call('pdf:export'),
  openPath: call('shell:open'),
  systemFonts: call('fonts:system'),
  installedFonts: call('fonts:installed'),
  googleCatalog: call('fonts:google-catalog'),
  googleInstall: call('fonts:google-install'),
  importFontFile: call('fonts:import-file'),
  pinFetch: call('pin:fetch'),
  imgSave: call('img:save'),
  imgPick: call('img:pick'),
  fullscreen: call('win:fullscreen'),
  presenterOpen: call('presenter:open'),
  presenterClose: call('presenter:close'),
  presenterSend: (st) => ipcRenderer.send('presenter:state', st),
  presenterCmd: (c) => ipcRenderer.send('presenter:cmd', c),
  onPresenterState: (fn) => ipcRenderer.on('presenter:state', (_e, st) => fn(st)),
  onPresenterCmd: (fn) => ipcRenderer.on('presenter:cmd', (_e, c) => fn(c)),
  onPresenterClosed: (fn) => ipcRenderer.on('presenter:closed', () => fn()),
  filePath: (f) => webUtils.getPathForFile(f),
  fileURL: (p) => pathToFileURL(p).href,
  // spell checker: is it misspelt? and its suggestions (for the autocorrection)
  malEscrita: (w) => { try { return webFrame.isWordMisspelled(w); } catch { return false; } },
  sugerencias: (w) => { try { return webFrame.getWordSuggestions(w); } catch { return []; } },
});
contextBridge.exposeInMainWorld('language', { now: ipcRenderer.sendSync('lang:get'), set: (l) => ipcRenderer.invoke('lang:set', l) });
