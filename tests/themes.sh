#!/usr/bin/env bash
# Themes from Pinterest palettes: readable, previewed and cancelled in Settings. Usage: tests/themes.sh OUTPUT_DIR
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; out="$(realpath -m "$1")/$(date +%s)"
js='(async () => { while (!window.ready && typeof ready === "undefined") await new Promise((r) => setTimeout(r, 50)); await ready; const v = () => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), T = pinItems().flatMap(pinThemes), pick = async (n) => { if (!document.querySelector(".gm-open")) { document.querySelectorAll(".gm-strip")[n].click(); await wait(200); } return [...document.querySelectorAll(".gm-open .th")].at(-1); };
const min = (k) => Math.min(...T.map((x) => contrast(x[k], x.paper))).toFixed(1), names = new Set(allThemes().map((x) => x.name)).size === allThemes().length, first = v();
const p = settings(); await wait(500); const b = await pick(2); b.click(); const preview = v() !== first; document.querySelector("#dlg button:not([type=button]):not([value=ok])").click(); await p; const back = v() === first;
const q = settings(); await wait(500); const last = await pick(2); last.click(); const chosen = last.dataset.themeName; document.querySelector("#dlg [value=ok]").click(); await q; const saved = (await api.loadState()).theme === chosen; settings(); await wait(400);
return JSON.stringify({ themes: T.length, text: min("ink"), accent: min("accent"), uniqueNames: names, preview, cancel: back, saved }); })()'
check() { local app=$1 p=${1^^} d="$out/$1"; mkdir -p "$d/lib" "$d/data"; env "${p}_SELFTEST=$d" "${p}_LIB=$d/lib" "${p}_DATA=$d/data" "${p}_SELFTEST_JS=$js" timeout 45 electron43 "$root/apps/$app" > "$d/log" 2>&1 || true; echo "$app: $(grep -E '^js:|Error' "$d/log" | cut -c1-250 | head -3)"; }
check codigario & check referenciario & wait; echo "$out"
