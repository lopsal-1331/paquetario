#!/usr/bin/env bash
# The EN / ES button: something is typed, the language is changed at once, and nothing may be lost.
# Usage: tests/language-button.sh [output folder]    Libraries and data are temporary; the apps run in parallel.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; OUT="${1:-$(mktemp -d)}/language-$(date +%s)"; MARK=NOT-SAVED-YET
run() { # app PREFIX js number
  mkdir -p "$OUT/$1/lib" "$OUT/$1/data"
  env -u LC_ALL -u LC_MESSAGES LANG=es_ES.UTF-8 "$2_SELFTEST=$OUT/$1" "$2_LIB=$OUT/$1/lib" "$2_DATA=$OUT/$1/data" "$2_SELFTEST_JS=(async()=>{ const wait=(ms)=>new Promise((r)=>setTimeout(r,ms)), press=()=>document.querySelector('[data-lang-button]').click(); await wait(2500); $3 })()" \
    timeout 45 electron43 "$ROOT/apps/$1" > "$OUT/$1/log$4" 2>&1
}
input="dispatchEvent(new Event('input',{bubbles:true}))"
check() { # app PREFIX js-that-types
  run "$1" "$2" "$3 return LANG;" 1; run "$1" "$2" "return LANG;" 2
  local a b n; a=$(sed -n 's/^js: //p' "$OUT/$1/log1"); b=$(sed -n 's/^js: //p' "$OUT/$1/log2"); n=$(grep -rl "$MARK" "$OUT/$1/lib" | wc -l)
  if [ "$a" = es ] && [ "$b" = en ] && [ "$n" -ge 1 ]; then echo "ok    $1"; else echo "FAIL  $1: first '$a', then '$b', files with the text: $n ($OUT/$1)"; fi
}
plain="src.value+='\\n$MARK'; src.$input; setTimeout(press,30);"
panel="const ta=document.querySelector('#panel-ta'); ta.value+='\\n$MARK'; ta.$input; setTimeout(press,30);"
check esquemario ESQUEMARIO "$plain" & check diapositario DIAPO "$plain" &
check libretario LIBRETARIO "document.querySelector('.libreta-item:not(.nueva)').click(); await wait(2000); startEdit(0); await wait(300); $panel" &
check novelario NOVELARIO "document.querySelector('.libro-item[data-file]').click(); await wait(2500); startEdit(nb.body.length); await wait(400); $panel" &
wait
# Reportario asks before it closes a document, so with one open the button waits for the next start
check reportario REPORTARIO "await window.listo; const f=await api.libNuevo({dir:lib.root,name:'Test',meta:{plantilla:'clasico',titulo:'Test'},cuerpo:'\\nText\\n'}); await abrir(f,1e9); await wait(500); act().ed.poner(act().ed.valor+'\\n$MARK\\n'); press(); await wait(500); if (!D || !act().ed.valor.includes('$MARK')) return 'text lost'; await guardarTodo();"
