#!/usr/bin/env bash
# Exports the sample presentation (plus slides with a photo) in the given styles
# and leaves a contact sheet per style in inspiracion/prueba/<id>.png to look at.
# Usage: inspiracion/probar.sh <photo.jpg> <id> [id …]
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
FOTO="$1"; shift
[ -f "$FOTO" ] || { echo "The photo $FOTO does not exist"; exit 1; }
[ $# -ge 1 ] || { echo "Give at least one style"; exit 1; }
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/out" "$T/lib/Ejemplos/imagenes" "$T/data" "$DIR/inspiracion/prueba"
cp "$FOTO" "$T/lib/Ejemplos/imagenes/foto.jpg"
# an open presentation (the JS puts in the real content) and the state that opens it at the start
printf -- '---\nestilo: editorial\n---\n\n# Prueba\n' > "$T/lib/Ejemplos/Prueba.md"
printf '{"lastFile": "%s", "openSubjects": ["%s"], "pinterest": {"board": "", "lastSync": %s, "items": []}}' \
  "$T/lib/Ejemplos/Prueba.md" "$T/lib/Ejemplos" "$(date +%s000)" > "$T/data/estado.json"
cp "$HOME/.local/share/diapositario/google-fonts.json" "$T/data/" 2>/dev/null || true
IDS=$(printf "'%s'," "$@")
JS="(async()=>{
  const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
  await wait(1500);
  const IDS=[${IDS%,}];
  const bad=IDS.filter(i=>!M.ESTILOS[i]); if (bad.length) return 'NOT FOUND: '+bad.join(',');
  src.value = window.EJEMPLO.replace('# ¡Gracias!', '## Imagen con texto\n![Pie de foto](imagenes/foto.jpg)\n- La imagen se ve entera\n- El estilo le pone su marco\n\n---\n\n## Imagen sola\n![Una foto](imagenes/foto.jpg)\n\n---\n\n# ¡Gracias!');
  await render();
  for (const id of IDS) { const e=M.ESTILOS[id]; ensureFonts([e['fuente-titulos'], e['fuente-texto']]); }
  await wait(15000);
  const out=[];
  for (const id of IDS) {
    setMetas({ estilo: id, ...M.pickStyle(id), pie: M.ESTILOS[id].nombre }, { render: false });
    await render(); await wait(600); await render();
    const pr=document.querySelector('#print'); pr.style.cssText=deck.vars; pr.innerHTML=deck.html.join('');
    await Promise.all([...pr.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));
    await document.fonts.ready;
    await window.api.exportPDF({ suggested: id }); pr.innerHTML='';
    const red = deck.fits.map((f,i)=>f<0.9?(i+1)+'='+f:'').filter(Boolean);
    out.push(id+(red.length?' (smaller font in slides '+red.join(', ')+')':' (everything fits)'));
  }
  return out.join(' | ');
})()"
cd "$DIR"
DIAPO_SELFTEST="$T/out" DIAPO_LIB="$T/lib" DIAPO_DATA="$T/data" DIAPO_SELFTEST_JS="$JS" timeout 300 electron43 . 2>&1 | grep -E "^js:|Error|error" | grep -v ozone || true
for id in "$@"; do
  [ -f "$T/out/$id.pdf" ] || { echo "✗ $id: the PDF was not made"; continue; }
  pdftoppm -r 26 -png "$T/out/$id.pdf" "$T/out/$id"
  python3 - "$T/out" "$id" "$DIR/inspiracion/prueba/$id.png" <<'PY'
import sys, glob
from PIL import Image
d, id, out = sys.argv[1:]
fs = sorted(glob.glob(f'{d}/{id}-*.png'), key=lambda f: int(f.rsplit('-', 1)[1][:-4]))
ims = [Image.open(f) for f in fs]; w, h = ims[0].size; cols = 4; rows = (len(ims) + cols - 1) // cols
c = Image.new('RGB', (cols * (w + 6) + 6, rows * (h + 6) + 6), '#333')
for i, im in enumerate(ims): c.paste(im, (6 + (i % cols) * (w + 6), 6 + (i // cols) * (h + 6)))
c.save(out); print(f'✓ {id}: {len(ims)} slides → {out}')
PY
done
