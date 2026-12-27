#!/usr/bin/env bash
# The built-in Pinterest palettes show up in a fresh start of each app: tests/palettes.sh OUTPUT_DIR
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; out="$(realpath -m "$1")/$(date +%s)"
before='(async () => { let V = 0; const n = pinState().items.length, k = pinState().items[0], im = new Image(); im.src = k.thumb; await im.decode(); const wait = (ms) => new Promise((r) => setTimeout(r, ms));'
after='return JSON.stringify({ pins: n, builtIn: k.serie === true, picture: im.width > 0, shown: V }); })()'
check() {
  local app=$1 js=$2 prefix=${1^^} dir="$out/$1"; [ "$app" = diapositario ] && prefix=DIAPO
  mkdir -p "$dir/lib" "$dir/data"
  env "${prefix}_SELFTEST=$dir" "${prefix}_LIB=$dir/lib" "${prefix}_DATA=$dir/data" "${prefix}_SELFTEST_JS=$before $js; $after" timeout 45 electron43 "$root/apps/$app" > "$dir/log" 2>&1 || true
  echo "$app: $(grep -E '^js:|Error' "$dir/log" | cut -c1-250 | head -3)"
}
check esquemario 'showComboTab("pin"); V = document.querySelectorAll("#pin-list .combo").length' &
check diapositario 'document.querySelector("#pal-pop").classList.remove("hidden"); palTab = "pin"; renderPins(); V = document.querySelectorAll("#pin-list [data-psave]").length' &
check libretario 'const f = document.querySelector(".libreta-item:not(.nueva)"); if (f) f.click(); await wait(1500); renderPaletas(); V = document.querySelectorAll(".pin-mini").length' &
check novelario 'const f = document.querySelector("[data-file]"); if (f) f.click(); await wait(2500); try { renderPaletas(); } catch (e) { V = e.message; } V = document.querySelectorAll(".pin-mini").length || V' &
check reportario 'const f = await api.libNuevo({ dir: lib.root, name: "X", meta: { plantilla: "clasico", titulo: "X" }, cuerpo: "\n# Uno\n" }); await abrir(f, 1e9); pintarPaletas(); document.querySelector("#pop-paletas").classList.remove("hidden"); V = document.querySelectorAll(".pin-mini").length' &
wait; echo "$out"
