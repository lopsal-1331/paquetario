const { contextBridge, ipcRenderer, webUtils, webFrame } = require('electron');
const { pathToFileURL } = require('url');
const call = (ch) => (arg) => ipcRenderer.invoke(ch, arg);
const canales = {
  loadState: 'state:load', saveState: 'state:save', libList: 'lib:list', libChooseRoot: 'lib:choose-root', libNewFolder: 'lib:new-folder', elegirCarpeta: 'dlg:carpeta', libNuevo: 'lib:nuevo', libRename: 'lib:rename', libMove: 'lib:move', libTrash: 'lib:trash', libBuscar: 'lib:buscar',
  guardarComo: 'doc:guardar-como', docElegir: 'doc:elegir', docPermitir: 'doc:permitir', docAbrir: 'doc:abrir', docLeer: 'doc:leer', docMtime: 'doc:mtime', docGuardar: 'doc:guardar', openPath: 'shell:open', mostrar: 'shell:mostrar',
  plLista: 'pl:lista', plLeer: 'pl:leer', plPoner: 'pl:poner', plDuplicar: 'pl:duplicar', plJson: 'pl:json', plBorrar: 'pl:borrar', plAbrir: 'pl:abrir', plEjemplo: 'pl:ejemplo', plElegir: 'pl:elegir', plImportar: 'pl:importar',
  compilar: 'tex:compilar', parar: 'tex:parar', verLog: 'tex:log', copiarPdf: 'tex:copiar-pdf', exportarPdf: 'tex:exportar', exportarZip: 'tex:zip', miniGuardar: 'mini:guardar', aTexto: 'sync:a-texto', aPdf: 'sync:a-pdf',
  imgGuardar: 'img:guardar', imgElegir: 'img:elegir', imgLista: 'img:lista', imgVer: 'img:ver', imgBorrar: 'img:borrar', bibDoi: 'bib:doi', refsBiblioteca: 'refs:biblioteca', refsFicha: 'refs:ficha', snips: 'snips:leer', pinFetch: 'pin:fetch', cerrar: 'app:cerrar', foto: 'prueba:foto',
};
contextBridge.exposeInMainWorld('api', {
  ...Object.fromEntries(Object.entries(canales).map(([k, c]) => [k, call(c)])),
  filePath: (f) => webUtils.getPathForFile(f),
  fileURL: (p) => pathToFileURL(p).href,
  // spell checker: is it misspelt? and its suggestions (for the autocorrection)
  malEscrita: (w) => { try { return webFrame.isWordMisspelled(w); } catch { return false; } },
  sugerencias: (w) => { try { return webFrame.getWordSuggestions(w); } catch { return []; } },
  alCerrar: (f) => ipcRenderer.on('cerrar', () => f()),
  // the `rv = …` pieces of your snippets, in a separate sandbox and with a time limit
  evalSnip: (codigo, m) => ipcRenderer.sendSync('snips:eval', codigo, [...m].map((x) => x ?? '')),
});
contextBridge.exposeInMainWorld('language', { now: ipcRenderer.sendSync('lang:get'), set: (l) => ipcRenderer.invoke('lang:set', l) });
