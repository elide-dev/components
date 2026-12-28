import assert from "node:assert/strict";
import { join, posix } from "node:path";
import { contrast, parseHex } from "../../packages/apidocs/src/color";
import { palette, profiles } from "./palette";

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
    if (name === "README.md" || profiles.some(profile =>
      profile.variant !== "standard" && name.startsWith(profile.id + ".")
    )) continue;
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
  assert.equal(pkg.contributes.themes.length, profiles.length);
  assert.match(await entry("elide.zsh-theme").text(), /^PROMPT=/m);

  // Compare each serialized file with the default after changing only names and status inks.
  const defaults = new Map<string, string>();
  for (const { mode, variant, colors: p, id: name, label } of profiles) {
    const base = palette(mode);
    const check = (suffix: string, value: string) => {
      const key = `elide-${mode}${suffix}`;
      if (variant === "standard") return void defaults.set(key, value);
      const expected = defaults.get(key)!
        .replaceAll(`elide-${mode}`, name)
        .replaceAll(mode === "dark" ? "Elide Dark" : "Elide Light", label)
        .replaceAll(base.errorInk, p.errorInk)
        .replaceAll(base.cautionInk, p.cautionInk)
        .replaceAll(base.improvedInk, p.improvedInk);
      assert.equal(value, expected, `${name}${suffix} changed outside status roles`);
    };
    const theme = pkg.contributes.themes.find((t: { label: string }) => t.label === label);
    assert.equal(theme?.uiTheme, mode === "dark" ? "vs-dark" : "vs");
    const editor = extension.get(posix.join("extension", theme.path))!;
    check(".vscode.json", await editor.text());
    const vscode = await editor.json();
    assert.equal(vscode.name, label);
    assert.equal(vscode.colors["editor.background"], p.background);
    for (const suffix of [".ghostty", ".omp.json", ".pi.json", ".mermaid.json", ".mermaid.mmd", ".agy.json", ".claude.json", ".tmTheme"]) {
      check(suffix, await entry(name + suffix).text());
    }
    const diagram = await entry(name + ".mermaid.json").json();
    assert.equal(diagram.theme, "base");
    assert.equal(diagram.themeVariables.darkMode, mode === "dark");
    assert.equal(diagram.themeVariables.primaryTextColor, p.foreground);
    assert.equal(diagram.themeVariables.background, p.background);
    const pi = await entry(name + ".pi.json").json();
    const omp = await entry(name + ".omp.json").json();
    assert.equal(diagram.themeVariables.errorBkgColor, p.errorInk);
    const classes = await entry(name + ".mermaid.mmd").text();
    for (const [role, ink] of [["error", p.errorInk], ["warning", p.cautionInk], ["success", p.improvedInk]] as const) {
      assert(classes.includes(`classDef elide-${role} stroke:${ink},`));
      assert.equal(pi.colors[role], ink);
      assert.equal(omp.colors[role], ink);
    }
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
