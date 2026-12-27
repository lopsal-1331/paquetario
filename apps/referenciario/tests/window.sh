#!/usr/bin/env bash
# Runs one window test with a throwaway library: tests/window.sh NAME OUTPUT_DIR [app argument]
# NAME is a file in tests/window/. The real library is never used.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
name="$1"; base="$(realpath -m "$2")/$name-$(date +%s)"; shift 2
mkdir -p "$base/lib" "$base/data" "$base/out"
export REFERENCIARIO_LIB="$base/lib" REFERENCIARIO_DATA="$base/data" REFERENCIARIO_SELFTEST="$base/out"
REFERENCIARIO_SELFTEST_JS="(async () => { const OUT = '$base/out'; $(cat "$here/window/common.js" "$here/window/$name.js") })()"
export REFERENCIARIO_SELFTEST_JS
timeout 58 electron43 "$here/.." "$@" 2>&1 | grep -vE 'dbus|vaapi|gpu|GPU|Gtk|libva' || true
echo "screenshot: $base/out/window.png"
