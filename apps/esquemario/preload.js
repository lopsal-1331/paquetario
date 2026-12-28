const { contextBridge, ipcRenderer, webFrame } = require('electron');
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
  fileURL: (p) => pathToFileURL(p).href,
  // spell checker: is it misspelt? and its suggestions (for the autocorrection)
  malEscrita: (w) => { try { return webFrame.isWordMisspelled(w); } catch { return false; } },
  sugerencias: (w) => { try { return webFrame.getWordSuggestions(w); } catch { return []; } },
});
contextBridge.exposeInMainWorld('language', { now: ipcRenderer.sendSync('lang:get'), set: (l) => ipcRenderer.invoke('lang:set', l) });
