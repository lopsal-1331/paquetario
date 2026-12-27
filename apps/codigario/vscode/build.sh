#!/usr/bin/env bash
# Builds codigario.vsix (a .vsix is a zip with a manifest). Usage: vscode/build.sh OUTPUT_DIR
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; out="$(realpath "${1:-$here}")"
version="$(node -p "require('$here/package.json').version")"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/extension"; cp "$here"/{package.json,package.nls.json,package.nls.es.json,extension.js} "$tmp/extension/"
cat > "$tmp/[Content_Types].xml" <<'X'
<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension=".json" ContentType="application/json"/><Default Extension=".js" ContentType="application/javascript"/><Default Extension=".vsixmanifest" ContentType="text/xml"/></Types>
X
cat > "$tmp/extension.vsixmanifest" <<X
<?xml version="1.0" encoding="utf-8"?><PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011"><Metadata><Identity Language="en-US" Id="codigario" Version="$version" Publisher="lopsal"/><DisplayName>Codigario</DisplayName><Description>Open in Codigario</Description></Metadata><Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/><Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets></PackageManifest>
X
rm -f "$out/codigario.vsix"; (cd "$tmp" && zip -qr "$out/codigario.vsix" .)
echo "$out/codigario.vsix"
