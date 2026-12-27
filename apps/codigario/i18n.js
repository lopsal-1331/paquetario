// Interface texts: [English, Spanish]
const TEXTS = {
  openFile: ['Open file', 'Abrir archivo'], openFolder: ['Open folder', 'Abrir carpeta'], settings: ['Settings', 'Ajustes'], library: ['Library', 'Biblioteca'],
  empty: ['Open a file, a notebook or a folder, or drop it here.', 'Abre un archivo, un notebook o una carpeta, o suéltalo aquí.'],
  missing: ['original not found', 'no se encuentra el original'], remove: ['Move to trash', 'Mover a la papelera'],
  removeAsk: ['Move this scheme to the trash? The original code is not touched.', '¿Mover este esquema a la papelera? El código original no se toca.'],
  group: ['Subject or project', 'Asignatura o proyecto'], saveTo: ['Where do you want to keep it?', '¿Dónde quieres guardarlo?'],
  cancel: ['Cancel', 'Cancelar'], save: ['Save', 'Guardar'], close: ['Close', 'Cerrar'], search: ['Find a block…', 'Buscar un bloque…'],
  vscode: ['Open in VS Code', 'Abrir en VS Code'], export: ['Export notebook', 'Exportar notebook'], refresh: ['Refresh', 'Actualizar'],
  pick: ['Choose a block on the map to open its card.', 'Elige un bloque del mapa para abrir su ficha.'],
  needs: ['Needs', 'Necesita'], usedBy: ['Used by', 'Lo usan'], code: ['Code', 'Código'], example: ['Try it', 'Probar'], contents: ['Contents', 'Contenido'],
  run: ['Run', 'Ejecutar'], step: ['Step by step', 'Paso a paso'], stop: ['Stop', 'Parar'], restore: ['Restore', 'Restaurar'],
  before: ['These run first:', 'Antes se ejecutan:'], running: ['Running…', 'Ejecutando…'], done: ['Done', 'Hecho'], noOutput: ['It ran without any output.', 'Se ha ejecutado sin mostrar nada.'],
  noEnv: ['No Python environment was found for this file. Create one with numpy, matplotlib, pandas, scipy, scikit-learn and sympy? It is downloaded once.', 'No hay entorno de Python para este archivo. ¿Crear uno con numpy, matplotlib, pandas, scipy, scikit-learn y sympy? Se descarga una sola vez.'],
  create: ['Create', 'Crear'], creating: ['Creating the environment…', 'Creando el entorno…'], ownEnv: ['Codigario environment', 'entorno de Codigario'],
  math: ['Mathematics', 'Matemáticas'], theory: ['Theory and libraries', 'Teoría y librerías'], errors: ['Mistakes and alternatives', 'Errores y alternativas'], quiz: ['Check yourself', 'Autoevaluación'], lines: ['Line by line', 'Línea a línea'],
  ask: ['Explain with Claude', 'Explicar con Claude'], again: ['Write again', 'Rehacer'], asking: ['Claude is writing…', 'Claude está escribiendo…'],
  stale: ['The code changed after this was written.', 'El código cambió después de escribir esto.'], changed: ['The original changed: map updated.', 'El original ha cambiado: mapa actualizado.'],
  include: ['What goes into the notebook?', '¿Qué entra en el notebook?'], notes: ['Comments and notes', 'Comentarios y notas'], onlyWritten: ['Only what is already written; this spends no tokens.', 'Solo lo que ya está escrito; no gasta tokens.'], exported: ['Saved in', 'Guardado en'],
  language: ['Language', 'Idioma'], model: ['Claude model', 'Modelo de Claude'], theme: ['Theme', 'Tema'], lightThemes: ['Light', 'Claros'], darkThemes: ['Dark', 'Oscuros'], light: ['Dark interface', 'Interfaz oscura'], board: ['Pinterest board', 'Tablero de Pinterest'], fetch: ['Get themes', 'Traer temas'], root: ['Library folder', 'Carpeta de la biblioteca'], change: ['Change', 'Cambiar'],
  addLang: ['Add a language', 'Añadir un lenguaje'], langName: ['Name', 'Nombre'], langExt: ['Extensions (comma separated)', 'Extensiones (separadas por comas)'], langComment: ['Comment mark', 'Marca de comentario'], langBody: ['Blocks end with', 'Los bloques terminan con'], langRule: ['Rule for functions (regular expression, name in the first group)', 'Regla para funciones (expresión regular, nombre en el primer grupo)'],
  braces: ['braces { }', 'llaves { }'], parens: ['parentheses ( )', 'paréntesis ( )'], next: ['the next block', 'el siguiente bloque'], known: ['Known', 'Ya incluidos'], full: ['Only the first 300 files are shown.', 'Solo se muestran los primeros 300 archivos.'], badCells: ['Cells that could not be read', 'Celdas que no se han podido leer'],
};
let LANG = 'en';
const t = (k) => TEXTS[k]?.[LANG === 'es' ? 1 : 0] ?? k;
