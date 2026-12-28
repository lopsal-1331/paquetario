#!/usr/bin/env bash
# Palettes panel in each app: few strips at a time, filter by family, a strip opens its versions and one is applied; pins kept by an older version are read again.
# Usage: tests/palettes.sh OUTPUT_DIR [DATA_DIR]   (DATA_DIR: folder with <app>/estado.json whose pins are copied; without it, a fresh start)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; out="$(realpath -m "$1")/$(date +%s)"; from="${2:-}"
before='(async () => { const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $$$ = (q) => [...document.querySelectorAll(q)];'
after='await wait(500); const strips = $$$(".gm-strip").length, fams = $$$("[data-gm-fam]").length; $$$("[data-gm-fam]")[2].click(); await wait(150); const inFam = $$$(".gm-strip").length; $$$("[data-gm-fam]")[0].click(); await wait(150);
$$$("[data-gm-pag=\"1\"]")[0].click(); await wait(150); const page = $$$(".gm-pages span")[0].textContent; $$$(".gm-strip")[1].click(); await wait(400); const cards = $$$(CARD), old = NOW(); cards[0].click(); await wait(500);
const items = PINS(); return JSON.stringify({ strips, fams, inFam, page, versions: cards.length, applied: NOW() !== old, pins: items.length, old: items.filter((x) => x.v !== 2 || !x.colores?.length || x.paletas || x.combos).length }); })()'
check() { # app js card now pins
  local app=$1 prefix=${1^^} dir="$out/$1" b="$after"; [ "$app" = diapositario ] && prefix=DIAPO
  mkdir -p "$dir/lib" "$dir/data"; if [ -n "$from" ] && [ -f "$from/$app/estado.json" ]; then node -e 'const fs=require("fs"),s=JSON.parse(fs.readFileSync(process.argv[1])); fs.writeFileSync(process.argv[2],JSON.stringify({ejemplo:false,themes:s.themes,pinterest:s.pinterest&&{board:"",lastSync:Date.now(),items:s.pinterest.items}}))' "$from/$app/estado.json" "$dir/data/estado.json"; fi   # only the pins: never the paths of real documents
  b="${b//CARD/$3}"; b="${b//NOW()/$4}"; b="${b//PINS()/$5}"
  env "${prefix}_SELFTEST=$dir" "${prefix}_LIB=$dir/lib" "${prefix}_DATA=$dir/data" "${prefix}_SELFTEST_JS=$before $2 $b" timeout 55 electron43 "$root/apps/$app" > "$dir/log" 2>&1 || true
  echo "$app: $(grep -E '^js:|Error' "$dir/log" | cut -c1-300 | head -3)"
}
P='pinState().items'
check esquemario 'await wait(2500); $$$("#btn-combos")[0].click(); showComboTab("pin");' '".gm-open .combo"' 'JSON.stringify(currentCombo())' "$P" &
check diapositario 'await wait(2500); $$$("#btn-paletas")[0].click(); showPalTab("pin");' '".gm-open .pal-card"' 'JSON.stringify(paletteNow())' "$P" &
check libretario 'await wait(1500); $$$(".libreta-item:not(.nueva)")[0].click(); await wait(1500); $$$("#btn-paletas")[0].click();' '".gm-open .pal"' 'JSON.stringify(nb.cfg.paper)+nb.cfg.tapa' "$P" &
wait
check novelario 'await wait(1500); $$$("[data-file]")[0].click(); await wait(2500); $$$("#btn-paletas")[0].click();' '".gm-open .pal"' 'JSON.stringify([nb.cfg.tinta, nb.cfg.tapa, nb.cfg.acento])' "$P" &
check reportario 'await window.listo; const f = await api.libNuevo({ dir: lib.root, name: "X", meta: { plantilla: "clasico", titulo: "X" }, cuerpo: "\n# Uno\n" }); await abrir(f, 1e9); $$$("#btn-paletas")[0].click();' '".gm-open .pal"' 'JSON.stringify(coloresDoc())' "$P" &
wait
for app in codigario referenciario; do check $app 'await ready; await wait(300); settings();' '".gm-open .th"' 'getComputedStyle(document.documentElement).getPropertyValue("--paper")' 'pinItems()' & done
wait; echo "$out"
