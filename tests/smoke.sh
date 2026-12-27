#!/usr/bin/env bash
# Opens every app once, hidden, with throwaway folders, and saves a screenshot: tests/smoke.sh OUTPUT_DIR [APP...]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; out="$(realpath -m "$1")"; shift
apps=("$@"); [ $# -gt 0 ] || apps=(esquemario diapositario libretario novelario reportario codigario referenciario)
for app in "${apps[@]}"; do
  prefix="${app^^}"; [ "$app" = diapositario ] && prefix=DIAPO
  dir="$out/$app-$(date +%s)"; mkdir -p "$dir/lib" "$dir/data"
  log="$(env "${prefix}_SELFTEST=$dir" "${prefix}_LIB=$dir/lib" "${prefix}_DATA=$dir/data" timeout 40 electron43 "$root/apps/$app" 2>&1 || true)"
  shot="$(find "$dir" -maxdepth 1 -name '*.png' | head -1)"
  errors="$(grep -E 'Uncaught|(Type|Reference|Syntax)Error|ENOENT' <<< "$log" | head -3 || true)"
  if [ -n "$shot" ] && [ -z "$errors" ]; then echo "ok    $app  $shot"; else echo "FAIL  $app"; echo "$errors"; tail -5 <<< "$log"; fi
done
