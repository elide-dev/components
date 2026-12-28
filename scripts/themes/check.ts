import assert from "node:assert/strict";
import { join, posix } from "node:path";
import { contrast, parseHex } from "../../packages/apidocs/src/color";
import { modes, palette } from "./palette";

/** Check the archives that readers actually download, including paths referenced by VS Code. */
export async function checkThemes(out: string, version: string, prefix: string) {
  const bundle = await new Bun.Archive(Bun.file(join(out, "elide-themes.zip")), { format: "zip" }).files();
  const entry = (name: string) => {
    const file = bundle.get(name);
    assert(file?.size, `Missing ${name} in elide-themes.zip`);
    return file;
  };
  const guide = await entry("README.md").text();
  assert(!guide.includes("/releases/latest/"), "The bundled instructions should link to this release");
  for (const [name, file] of bundle) {
    if (name === "README.md") continue;
    assert(guide.includes(prefix + name), `Missing download for ${name}`);
    assert.deepEqual(await file.bytes(), await Bun.file(join(out, name)).bytes(), name);
  }
  const fonts = await new Bun.Archive(Bun.file(join(out, "elide-fonts.zip")), { format: "zip" }).files();
  for (const path of ["install.sh", "install.ps1", "desktop/SHA256SUMS", "web/fonts.css", "README.md", "sources.json"]) {
    assert(fonts.get(path)?.size, `Missing ${path} in elide-fonts.zip`);
  }
  for (const [, path] of (await fonts.get("web/fonts.css")!.text()).matchAll(/url\(\.\/(.*?)\)/g)) {
    assert(fonts.get("web/" + path)?.size, `Missing offline font ${path}`);
  }
  const extension = await new Bun.Archive(entry("elide-themes.vsix"), { format: "zip" }).files();
  assert(extension.has("[Content_Types].xml") && extension.has("extension.vsixmanifest"));
  const pkg = await extension.get("extension/package.json")?.json();
  assert.equal(pkg?.version, version);
  assert.equal(pkg.contributes.themes.length, modes.length);
  assert.match(await entry("elide.zsh-theme").text(), /^PROMPT=/m);

  for (const mode of modes) {
    const p = palette(mode);
    const name = `elide-${mode}`;
    const theme = pkg.contributes.themes.find(({ uiTheme }: { uiTheme: string }) => uiTheme === (mode === "dark" ? "vs-dark" : "vs"));
    const vscode = await extension.get(posix.join("extension", theme.path))?.json();
    assert.equal(vscode?.name, theme.label);
    assert.equal(vscode.colors["editor.background"], p.background);
    const diagram = await entry(name + ".mermaid.json").json();
    assert.equal(diagram.theme, "base");
    assert.equal(diagram.themeVariables.darkMode, mode === "dark");
    assert.equal(diagram.themeVariables.primaryTextColor, p.foreground);
    assert.equal(diagram.themeVariables.background, p.background);
    const pi = await entry(name + ".pi.json").json();
    const omp = await entry(name + ".omp.json").json();
    assert.equal(pi.name, name);
    assert.equal(omp.name, name);
    assert.equal(omp.terminal.ansi.length, 16);
    const ghostty = await entry(name + ".ghostty").text();
    assert(ghostty.includes(`background = ${p.background}\n`));
    for (const [i, color] of omp.terminal.ansi.entries()) {
      assert(ghostty.includes(`palette = ${i}=${color}\n`), `${mode} ANSI slot ${i} differs`);
      assert(contrast(parseHex(color).rgb, parseHex(p.background).rgb) >= 4.5, `${mode} ANSI slot ${i} lacks contrast`);
    }
    for (const host of ["agy", "claude"]) assert.equal((await entry(`${name}.${host}.json`).json()).base, mode);
    assert.match(await entry(name + ".tmTheme").text(), /<key>settings<\/key>/);
  }
}
