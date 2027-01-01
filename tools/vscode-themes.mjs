#!/usr/bin/env node
// Writes vscode-themes/: a VS Code extension with a light and a dark high-contrast theme for every palette of palettes.js.
// Every colour of the code is pushed to at least 7:1 (WCAG AAA) against the editor; comments and line numbers to 5.5:1.
// Usage: tools/vscode-themes.mjs [--vsix]   (--vsix: also packs vscode-themes/paquetario-palettes-<version>.vsix, needs `zip`)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'vscode-themes'), VERSION = '0.1.0';
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'apps/diapositario/gamas.js'), 'utf8'));
const { contrast, lch, oklch, fit, hueDiff, mix, roles } = globalThis.Gamas;
export const palettes = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/diapositario/palettes.js'), 'utf8').match(/window\.PALETTES = (\[[\s\S]*?\n\]);/)[1]);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), up = (h) => h.toUpperCase(), a = (h, al) => up(h) + al;
const wrap = (h) => ((h % 360) + 360) % 360;
const NAMES = [[18, 'Rose'], [42, 'Red'], [68, 'Orange'], [92, 'Amber'], [115, 'Yellow'], [140, 'Lime'], [165, 'Green'], [195, 'Teal'], [225, 'Cyan'], [255, 'Blue'], [285, 'Indigo'], [315, 'Violet'], [345, 'Magenta'], [361, 'Rose']];
const hueName = (c) => (c.C < 0.04 ? 'Grey' : NAMES.find(([m]) => c.H < m)[1]);

// Six hues for the code: the palette's own colours first, then the gaps filled with the hues farthest from the ones already taken.
function sixHues(colores) {
  const r = roles(colores), picked = [];
  for (const c of [r.a1, r.a2, r.a3, ...[...r.cs].sort((p, q) => q.C - p.C)]) if (c.C > 0.045 && picked.every((p) => hueDiff(p.H, c.H) >= 32) && picked.length < 6) picked.push(c);
  if (!picked.length) picked.push(r.a1);
  const hues = picked.map((c) => ({ H: c.H, C: c.C, L: c.L }));
  while (hues.length < 6) {
    let best = 0, far = -1;
    for (let h = 0; h < 360; h += 3) { const d = Math.min(...hues.map((x) => hueDiff(x.H, h))); if (d > far) { far = d; best = h; } }
    hues.push({ H: best, C: 0.13, L: 0.7 });
  }
  hues.sort((p, q) => p.H - q.H);
  const start = hues.findIndex((x) => x.H === r.a1.H); // the most vivid colour leads: it becomes the keywords
  return [...hues.slice(Math.max(0, start)), ...hues.slice(0, Math.max(0, start))];
}

// One colour of the code: the hue of the palette, vivid, lightened (dark) or darkened (light) only as far as the contrast needs
// (gamas.js turns darkened yellows into brown to keep paper warm; in code that makes amber, orange and yellow the same brown, so the hue is kept here)
const tone = (h, bg, min, dir, off = 0) => {
  const C = clamp(h.C, 0.11, 0.2); let L = clamp(h.L, 0.3, 0.9), x = oklch(L, C, h.H);
  while (contrast(x, bg) < min && L > 0.15 && L < 0.98) x = oklch((L += dir * 0.005), C, h.H);
  return up(off ? oklch(clamp(L + dir * off, 0.1, 0.99), C, h.H) : x);   // off: a little farther in lightness (more contrast, never less)
};
const spot = (h) => { const c = lch(h); return [c.L, c.C * Math.cos(c.H * Math.PI / 180), c.C * Math.sin(c.H * Math.PI / 180)]; };
const apart = (x, y) => Math.hypot(...spot(x).map((v, i) => v - spot(y)[i]));

export function build(p, dark) {
  const r = roles(p.colores), dir = dark ? 1 : -1;
  const baseH = dark ? (r.dark.C > 0.03 ? r.dark.H : r.a1.H) : (r.light.C > 0.015 ? r.light.H : r.a1.H), baseC = dark ? clamp(r.dark.C, 0.03, 0.055) : clamp(r.light.C, 0.014, 0.03);
  const bg = up(oklch(dark ? 0.175 : 0.975, baseC, baseH)), side = up(oklch(dark ? 0.14 : 0.945, baseC, baseH)), widget = up(oklch(dark ? 0.235 : 0.925, baseC, baseH)), line = up(oklch(dark ? 0.215 : 0.945, baseC, baseH));
  const text = up(oklch(dark ? 0.97 : 0.2, 0.012, baseH)), on = (min) => (x) => contrast(x, bg) >= min;
  const border = up(fit(lch(oklch(dark ? 0.45 : 0.6, baseC, baseH)), (x) => contrast(x, bg) >= 3.2, dir)), sel = up(oklch(dark ? 0.34 : 0.86, 0.06, r.a1.H));
  const dim = up(fit(lch(oklch(dark ? 0.7 : 0.45, 0.04, baseH)), on(5.8), dir)), soft = up(fit(lch(oklch(dark ? 0.85 : 0.32, 0.02, baseH)), on(10), dir));
  // the six colours of the code; if two look alike (dark teal, dark cyan and dark green are close), the later one moves away in lightness
  const hs = sixHues(p.colores), off = hs.map(() => 0), make = () => hs.map((h, i) => tone(h, bg, 7.5, dir, off[i]));
  let six = make();
  for (let pass = 0; pass < 10; pass++) {
    let worst = [1, 0, 0];
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const d = apart(six[i], six[j]); if (d < worst[0]) worst = [d, i, j]; }
    if (worst[0] >= 0.075) break;
    off[worst[2]] += 0.06; six = make();
  }
  const [kw, ty, st, nu, fn, pr] = six;
  const fixed = (H, C = 0.17) => up(fit(lch(oklch(dark ? 0.72 : 0.5, C, H)), on(7.5), dir).toString());
  const err = fixed(22), warn = fixed(80, 0.15), info = fixed(250, 0.13), ok = fixed(150);
  // the bright colour of buttons and the status bar: its text is the colour of the editor
  const accent = kw, strong = up(fit(lch(accent), (x) => contrast(x, bg) >= 7.5 && contrast(x, text) >= 1, dir));
  const ansi = (H, min) => up(fit(lch(oklch(dark ? 0.75 : 0.5, 0.16, H)), on(min), dir).toString());
  const ansiBlack = dark ? up(oklch(0.34, baseC, baseH)) : text, ansiWhite = dark ? dim : up(fit(lch(oklch(0.6, 0.01, baseH)), on(4.6), -1));
  const A = dark ? [[25], [145], [95], [255], [325], [200]] : [[25], [145], [80], [255], [325], [200]];
  const [red, green, yellow, blue, magenta, cyan] = A.map(([h]) => ansi(h, 7.5)), [bred, bgreen, byellow, bblue, bmagenta, bcyan] = A.map(([h]) => ansi(h, 10));
  const colors = {
    foreground: text, focusBorder: strong, descriptionForeground: dim, errorForeground: err, 'icon.foreground': soft, 'widget.shadow': '#00000040', contrastBorder: null,
    'selection.background': a(strong, '66'),
    'editor.background': bg, 'editor.foreground': text, 'editorLineNumber.foreground': dim, 'editorLineNumber.activeForeground': strong, 'editorCursor.foreground': strong,
    'editor.selectionBackground': sel, 'editor.inactiveSelectionBackground': a(sel, '88'), 'editor.selectionHighlightBackground': a(st, '30'),
    'editor.wordHighlightBackground': a(fn, '30'), 'editor.wordHighlightStrongBackground': a(kw, '30'), 'editor.findMatchBackground': a(warn, '77'), 'editor.findMatchHighlightBackground': a(st, '44'),
    'editor.lineHighlightBackground': line, 'editor.lineHighlightBorder': '#00000000', 'editorWhitespace.foreground': border, 'editorIndentGuide.background1': a(border, '88'), 'editorIndentGuide.activeBackground1': dim, 'editorRuler.foreground': border,
    'editorBracketMatch.background': a(strong, '33'), 'editorBracketMatch.border': strong,
    'editorBracketHighlight.foreground1': kw, 'editorBracketHighlight.foreground2': st, 'editorBracketHighlight.foreground3': fn, 'editorBracketHighlight.foreground4': ty, 'editorBracketHighlight.foreground5': nu, 'editorBracketHighlight.foreground6': pr,
    'editorError.foreground': err, 'editorWarning.foreground': warn, 'editorInfo.foreground': info, 'editorHint.foreground': ok,
    'editorGutter.addedBackground': ok, 'editorGutter.modifiedBackground': info, 'editorGutter.deletedBackground': err,
    'editorWidget.background': widget, 'editorWidget.border': border, 'editorSuggestWidget.background': widget, 'editorSuggestWidget.selectedBackground': sel, 'editorSuggestWidget.highlightForeground': strong,
    'editorHoverWidget.background': widget, 'editorHoverWidget.border': border,
    'diffEditor.insertedTextBackground': a(ok, '2A'), 'diffEditor.removedTextBackground': a(err, '2A'),
    'activityBar.background': side, 'activityBar.foreground': text, 'activityBar.inactiveForeground': dim, 'activityBar.activeBorder': strong, 'activityBar.border': border, 'activityBarBadge.background': strong, 'activityBarBadge.foreground': bg,
    'sideBar.background': side, 'sideBar.foreground': soft, 'sideBar.border': border, 'sideBarTitle.foreground': text, 'sideBarSectionHeader.background': line, 'sideBarSectionHeader.foreground': text,
    'list.activeSelectionBackground': sel, 'list.activeSelectionForeground': text, 'list.inactiveSelectionBackground': a(sel, 'AA'), 'list.hoverBackground': widget, 'list.highlightForeground': strong, 'list.focusOutline': strong, 'tree.indentGuidesStroke': border,
    'titleBar.activeBackground': side, 'titleBar.activeForeground': text, 'titleBar.inactiveBackground': side, 'titleBar.inactiveForeground': dim, 'titleBar.border': border,
    'menu.background': widget, 'menu.selectionBackground': sel, 'menu.foreground': text, 'menu.selectionForeground': text,
    'tab.activeBackground': bg, 'tab.activeForeground': text, 'tab.activeBorderTop': strong, 'tab.inactiveBackground': side, 'tab.inactiveForeground': dim, 'tab.border': border, 'tab.hoverBackground': line, 'tab.unfocusedActiveForeground': soft,
    'editorGroupHeader.tabsBackground': side, 'editorGroup.border': border,
    'breadcrumb.foreground': dim, 'breadcrumb.focusForeground': text, 'breadcrumb.activeSelectionForeground': strong,
    'panel.background': side, 'panel.border': border, 'panelTitle.activeForeground': text, 'panelTitle.activeBorder': strong, 'panelTitle.inactiveForeground': dim,
    'statusBar.background': strong, 'statusBar.foreground': bg, 'statusBar.noFolderBackground': strong, 'statusBar.debuggingBackground': warn, 'statusBar.debuggingForeground': bg, 'statusBarItem.hoverBackground': a(bg, '33'), 'statusBarItem.remoteBackground': text, 'statusBarItem.remoteForeground': bg,
    'button.background': strong, 'button.foreground': bg, 'button.hoverBackground': a(strong, 'DD'), 'button.secondaryBackground': sel, 'button.secondaryForeground': text,
    'input.background': widget, 'input.border': border, 'input.foreground': text, 'input.placeholderForeground': dim, 'inputOption.activeBorder': strong, 'inputOption.activeBackground': a(strong, '33'), 'inputValidation.errorBorder': err,
    'dropdown.background': widget, 'dropdown.border': border, 'dropdown.foreground': text,
    'badge.background': strong, 'badge.foreground': bg, 'progressBar.background': strong, 'textLink.foreground': fn, 'textLink.activeForeground': strong, 'textCodeBlock.background': widget,
    'scrollbarSlider.background': a(dim, '44'), 'scrollbarSlider.hoverBackground': a(dim, '77'), 'scrollbarSlider.activeBackground': a(strong, '99'),
    'gitDecoration.modifiedResourceForeground': info, 'gitDecoration.addedResourceForeground': ok, 'gitDecoration.untrackedResourceForeground': ok, 'gitDecoration.deletedResourceForeground': err, 'gitDecoration.ignoredResourceForeground': dim, 'gitDecoration.conflictingResourceForeground': warn,
    'terminal.background': bg, 'terminal.foreground': text, 'terminalCursor.foreground': strong,
    'terminal.ansiBlack': ansiBlack, 'terminal.ansiRed': red, 'terminal.ansiGreen': green, 'terminal.ansiYellow': yellow, 'terminal.ansiBlue': blue, 'terminal.ansiMagenta': magenta, 'terminal.ansiCyan': cyan, 'terminal.ansiWhite': ansiWhite,
    'terminal.ansiBrightBlack': dim, 'terminal.ansiBrightRed': bred, 'terminal.ansiBrightGreen': bgreen, 'terminal.ansiBrightYellow': byellow, 'terminal.ansiBrightBlue': bblue, 'terminal.ansiBrightMagenta': bmagenta, 'terminal.ansiBrightCyan': bcyan, 'terminal.ansiBrightWhite': text,
  };
  delete colors.contrastBorder;
  const t = (scope, foreground, fontStyle) => ({ scope, settings: fontStyle ? { foreground, fontStyle } : { foreground } });
  const tokenColors = [
    t(['comment', 'punctuation.definition.comment'], dim, 'italic'),
    t(['keyword', 'storage', 'storage.type', 'keyword.control', 'keyword.operator.new', 'keyword.operator.expression'], kw),
    t(['keyword.operator', 'punctuation', 'punctuation.separator', 'punctuation.terminator', 'meta.brace', 'punctuation.definition.block'], soft),
    t(['string', 'string.quoted', 'punctuation.definition.string'], st),
    t(['constant.character.escape', 'string.regexp', 'constant.numeric', 'constant.language', 'constant.other', 'support.constant'], nu),
    t(['entity.name.function', 'support.function', 'meta.function-call'], fn),
    t(['entity.name.type', 'entity.name.class', 'support.class', 'support.type', 'entity.other.inherited-class'], ty),
    t(['variable', 'variable.other'], text),
    t(['variable.parameter'], pr, 'italic'),
    t(['variable.language', 'variable.other.constant'], kw, 'italic'),
    t(['variable.other.property', 'variable.other.object.property', 'support.type.property-name', 'meta.object-literal.key'], pr),
    t(['entity.name.tag', 'punctuation.definition.tag', 'entity.name.tag.css', 'support.type.property-name.css', 'meta.selector'], kw),
    t(['entity.other.attribute-name'], ty, 'italic'),
    t(['entity.other.attribute-name.class.css', 'entity.other.attribute-name.id.css'], ty),
    t(['support.constant.property-value.css', 'keyword.other.unit'], nu),
    t(['entity.name.section.markdown', 'markup.heading', 'markup.heading entity.name'], kw, 'bold'),
    t(['markup.bold'], text, 'bold'), t(['markup.italic'], text, 'italic'),
    t(['markup.inline.raw', 'markup.fenced_code', 'markup.inserted'], st),
    t(['markup.underline.link', 'string.other.link'], fn, 'underline'),
    t(['markup.deleted'], err), t(['markup.changed'], info), t(['invalid'], err, 'underline'),
  ];
  const semanticTokenColors = { function: fn, method: fn, class: ty, interface: ty, type: ty, enum: ty, enumMember: nu, namespace: ty, parameter: { foreground: pr, italic: true }, property: pr, variable: text, 'variable.readonly': nu, keyword: kw, string: st, number: nu, comment: { foreground: dim, italic: true }, decorator: kw };
  return { colors, tokenColors, semanticTokenColors, semanticHighlighting: true, bg, roles: { kw, ty, st, nu, fn, pr, dim, text, strong } };
}

export const label = (p, dark) => { const r = roles(p.colores), names = [hueName(r.a1), hueName(r.a2)]; return `Paquetario ${names[0] === names[1] ? names[0] : names.join(' & ')} ${p.id.slice(0, 4)} ${dark ? 'Dark' : 'Light'}`; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.rmSync(path.join(OUT, 'themes'), { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, 'themes'), { recursive: true });
  const themes = [];
  for (const p of palettes) for (const dark of [false, true]) {
    const name = label(p, dark), file = `themes/${p.id}-${dark ? 'dark' : 'light'}.json`, { colors, tokenColors, semanticTokenColors, semanticHighlighting } = build(p, dark);
    fs.writeFileSync(path.join(OUT, file), JSON.stringify({ name, type: dark ? 'dark' : 'light', semanticHighlighting, colors, tokenColors, semanticTokenColors }, null, 1) + '\n');
    themes.push({ label: name, uiTheme: dark ? 'vs-dark' : 'vs', path: './' + file });
  }
  themes.sort((x, y) => x.label.localeCompare(y.label));
  const pkg = { name: 'paquetario-palettes', displayName: 'Paquetario palettes', description: 'A light and a dark high-contrast theme for each colour palette of the Paquetario apps (Pinterest palettes). Code colours at 7:1 contrast or more.', version: VERSION, publisher: 'lopsal', engines: { vscode: '^1.80.0' }, categories: ['Themes'], license: 'MIT', contributes: { themes } };
  fs.writeFileSync(path.join(OUT, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
  console.log(`${themes.length} themes from ${palettes.length} palettes`);
  if (process.argv.includes('--vsix')) {
    const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'vsix-')), ext = path.join(tmp, 'extension');
    fs.mkdirSync(ext); fs.cpSync(path.join(OUT, 'themes'), path.join(ext, 'themes'), { recursive: true });
    for (const f of ['package.json', 'README.md']) fs.copyFileSync(path.join(OUT, f), path.join(ext, f));
    fs.copyFileSync(path.join(ROOT, 'LICENSE'), path.join(ext, 'LICENSE.txt'));
    fs.writeFileSync(path.join(tmp, '[Content_Types].xml'), '<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/Content-Types"><Default Extension=".json" ContentType="application/json"/><Default Extension=".md" ContentType="text/markdown"/><Default Extension=".txt" ContentType="text/plain"/><Default Extension=".vsixmanifest" ContentType="text/xml"/></Types>');
    fs.writeFileSync(path.join(tmp, 'extension.vsixmanifest'), `<?xml version="1.0" encoding="utf-8"?><PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011"><Metadata><Identity Language="en-US" Id="${pkg.name}" Version="${VERSION}" Publisher="${pkg.publisher}"/><DisplayName>${pkg.displayName}</DisplayName><Description xml:space="preserve">${pkg.description}</Description><Categories>Themes</Categories></Metadata><Installation><InstallationTarget Id="Microsoft.VisualStudio.Code" Version="${pkg.engines.vscode}"/></Installation><Dependencies/><Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/><Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/><Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" Addressable="true"/></Assets></PackageManifest>`);
    const vsix = path.join(OUT, `${pkg.name}-${VERSION}.vsix`); fs.rmSync(vsix, { force: true });
    execFileSync('zip', ['-qr', vsix, '[Content_Types].xml', 'extension.vsixmanifest', 'extension'], { cwd: tmp }); fs.rmSync(tmp, { recursive: true });
    console.log(vsix);
  }
}
