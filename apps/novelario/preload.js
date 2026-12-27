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
  libNewFolder: call('lib:new-folder'),
  libNewNotebook: call('lib:new-notebook'),
  libRename: call('lib:rename'),
  libMove: call('lib:move'),
  libTrash: call('lib:trash'),
  exportPDF: call('pdf:export'),
  exportDocx: call('docx:export'),
  exportEpub: call('epub:export'),
  importPick: call('lib:import-pick'),
  importar: call('lib:import'),
  openPath: call('shell:open'),
  systemFonts: call('fonts:system'),
  imgSave: call('img:save'),
  imgPick: call('img:pick'),
  imgChoose: call('img:choose'),
  pinFetch: call('pin:fetch'),
  filePath: (f) => webUtils.getPathForFile(f),
  fileURL: (p) => pathToFileURL(p).href,
  // spell checker: is it misspelt? and its suggestions (for the autocorrection)
  malEscrita: (w) => { try { return webFrame.isWordMisspelled(w); } catch { return false; } },
  sugerencias: (w) => { try { return webFrame.getWordSuggestions(w); } catch { return []; } },
});
contextBridge.exposeInMainWorld('language', { now: ipcRenderer.sendSync('lang:get'), set: (l) => ipcRenderer.invoke('lang:set', l) });
