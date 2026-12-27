#!/bin/bash
# Pruebas dentro de la app, con biblioteca y datos de usar y tirar: pruebas/app.sh <salida> <prueba> ['js previo']
A="$(cd "$(dirname "$0")/.." && pwd)"; O="$1/$2"; mkdir -p "$O/lib" "$O/datos"
JS="(async()=>{ await window.listo; $3; $(grep -v '^//' "$A/pruebas/app/_comun.js")
try { $(cat "$A/pruebas/app/$2.js")
} catch (e) { R.push('✗ EXCEPCIÓN ' + (e.stack || e)); } return '\n' + R.join('\n'); })()"
REPORTARIO_LANG="${IDIOMA:-es}" REPORTARIO_SELFTEST="$O" REPORTARIO_LIB="$O/lib" REPORTARIO_DATA="$O/datos" REPORTARIO_SELFTEST_JS="$JS" timeout "${T:-100}" electron43 "$A" 2>&1 | grep -v 'ozone\|Vulkan'
