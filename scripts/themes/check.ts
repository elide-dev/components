import assert from "node:assert/strict";
import { join, posix } from "node:path";
import { contrast, parseHex } from "../../packages/apidocs/src/color";
import { paths } from "../../packages/brand/src/paths";
import { mapped, parseOklch } from "./color";
import { code, palette, paletteSource, profiles, quiet, wheel } from "./palette";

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
    // The archive alone carries the color vision sets and the Display P3 terminal files.
    if (name === "README.md" || name.endsWith(".p3.ghostty") || profiles.some(profile =>
      profile.variant !== "standard" && name.startsWith(profile.id + ".")
    )) continue;
    assert(guide.includes(prefix + name), `Missing download for ${name}`);
    assert.deepEqual(await file.bytes(), await Bun.file(join(out, name)).bytes(), name);
  }
  const fonts = await new Bun.Archive(Bun.file(join(out, "elide-fonts.zip")), { format: "zip" }).files();
  for (const path of ["install.sh", "install.ps1", "desktop/SHA256SUMS", "icons.html", "glyphnames.json", "web/fonts.css", "README.md", "sources.json"]) {
    assert(fonts.get(path)?.size, `Missing ${path} in elide-fonts.zip`);
  }
  const icons = await fonts.get("icons.html")!.text();
  assert(icons.includes("oct-git_branch") && icons.includes("fa-folder") && !icons.includes("oct-zap"));
  assert(icons.includes("elide-outline_light") && icons.includes("elide-8_dark"));
  assert(fonts.get("web/marks/LICENSE-MIT")?.size);
  for (const size of [8, 10, 12, 16, 24, "Master"]) {
    const svg = await fonts.get(`web/marks/Elide-${size}.svg`)?.text();
    assert(svg && svg.includes(`d="${paths.fullGlyph}"`) && svg.includes('fill="currentColor"'));
    if (typeof size === "number") {
      assert(svg.includes(`height="${size}"`) && svg.includes('preserveAspectRatio="xMinYMid meet"'));
      assert.equal(svg.includes("stroke-width="), size <= 12);
    }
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

  // Hue harmony: every chromatic role lies on the wheel or is the brand violet.
  for (const mode of ["light", "dark"] as const) {
    const source = paletteSource(mode);
    const offSpoke = (hue: number) => Math.abs(((hue - wheel.anchor) % wheel.step + wheel.step * 1.5) % wheel.step - wheel.step / 2);
    for (const role of ["errorInk", "cautionInk", "improvedInk"] as const) {
      assert(offSpoke(parseOklch(source[role])[2]) <= wheel.tolerance, `${mode} ${role} is off the hue wheel`);
    }
    for (const role of ["blueInk", "tealInk"] as const) {
      const [l, c, h] = parseOklch(source[role]);
      assert.equal(offSpoke(h), 0, `${mode} ${role} is off its spoke`);
      assert.deepEqual([+(l * 100).toFixed(2), c], [quiet[mode].l, quiet[mode].c], `${mode} ${role} left its tier`);
      // A quiet ink keeps its full chroma in sRGB, and stays below every signal.
      assert(!mapped(source[role], "srgb").reduced, `${mode} ${role} is outside sRGB`);
      assert(c < parseOklch(source.cautionInk)[1], `${mode} ${role} competes with a signal`);
    }
    assert.equal(parseOklch(source.caret)[2], wheel.brand);
    // Source inks: one lightness, on a spoke or the brand hue, readable on the page.
    for (const role of ["codeKeyword", "codeFunction", "codeType", "codeString", "codeNumber", "codeEscape"] as const) {
      const [l, , h] = parseOklch(source[role]);
      assert(h === wheel.brand || offSpoke(h) === 0, `${mode} ${role} is off the hue wheel`);
      assert.equal(+(l * 100).toFixed(2), code[mode].l, `${mode} ${role} left its lightness`);
      const colors = palette(mode);
      assert(contrast(parseHex(colors[role]).rgb, parseHex(colors.codeBackground).rgb) >= 7, `${mode} ${role} lacks contrast`);
    }
    const fill = palette(mode);
    assert(contrast(parseHex(fill.actionFillText).rgb, parseHex(fill.actionFill).rgb) >= 4.5, `${mode} button text lacks contrast`);
    assert(contrast(parseHex(fill.actionFillText).rgb, parseHex(fill.actionFillHover).rgb) >= 4.5, `${mode} button hover lacks contrast`);
    assert(contrast(parseHex(fill.action).rgb, parseHex(fill.background).rgb) >= 4.5, `${mode} action lacks contrast`);
  }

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
    assert.equal(vscode.colors["editor.background"], p.codeBackground);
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
    // The wide file declares its color space and has the same slots, re-encoded.
    const wide = await entry(name + ".p3.ghostty").text();
    assert(wide.includes("window-colorspace = display-p3\n"));
    assert.equal(wide.match(/^palette = /gm)?.length, 16);
    for (const [i, color] of omp.terminal.ansi.entries()) {
      assert(ghostty.includes(`palette = ${i}=${color}\n`), `${mode} ANSI slot ${i} differs`);
      // One slot is a surface. It has to carry the default text, not read as text itself.
      const surface = i === (mode === "dark" ? 0 : 15);
      const against = surface ? p.foreground : p.background;
      assert(contrast(parseHex(color).rgb, parseHex(against).rgb) >= 4.5, `${mode} ANSI slot ${i} lacks contrast`);
    }
    for (const host of ["agy", "claude"]) assert.equal((await entry(`${name}.${host}.json`).json()).base, mode);
    assert.match(await entry(name + ".tmTheme").text(), /<key>settings<\/key>/);
  }
}
