const { contextBridge, ipcRenderer, webUtils, webFrame } = require('electron');
const names = { start: 'start', loadState: 'state:load', saveState: 'state:save', load: 'lib:load', save: 'lib:save', root: 'lib:root', pick: 'pick', bibRead: 'bib:read', bibMake: 'bib:make', prepare: 'bib:prepare', copy: 'copy', lookup: 'lookup', network: 'network', format: 'format', topicSync: 'topic:sync', pdfHas: 'pdf:has', pdfRead: 'pdf:read', pdfPeek: 'pdf:peek', pdfImport: 'pdf:import', pdfDownload: 'pdf:download', pdfTrash: 'pdf:trash', ask: 'claude:ask', pinFetch: 'pin:fetch' };
contextBridge.exposeInMainWorld('api', { ...Object.fromEntries(Object.entries(names).map(([k, ch]) => [k, (a) => ipcRenderer.invoke(ch, a)])), onOpen: (fn) => ipcRenderer.on('open', (_e, a) => fn(a)), filePath: (f) => webUtils.getPathForFile(f),
  // spell checker: is it misspelt? and its suggestions (for the autocorrection)
  malEscrita: (w) => { try { return webFrame.isWordMisspelled(w); } catch { return false; } },
  sugerencias: (w) => { try { return webFrame.getWordSuggestions(w); } catch { return []; } },
});
