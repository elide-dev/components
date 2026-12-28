import assert from "node:assert/strict";
import { join } from "node:path";
import { agentThemes } from "./agents";
import { checkThemes } from "./check";
import { fontFiles } from "./fonts";
import { mermaidTheme } from "./mermaid";
import { piTheme } from "./pi";
import { modes, themes } from "./themes";

const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
type Files = Record<string, string | Uint8Array<ArrayBuffer>>;

// Give generated files a fixed timestamp so an identical rebuild has identical ZIP bytes.
function zip(files: Files) {
  const entries = Object.entries(files).map(([name, data]) =>
    [name, new File([data], name, { lastModified: 0 })]);
  return new Bun.Archive(Object.fromEntries(entries), { format: "zip" }).bytes();
}

/** A declarative VS Code extension with no activation code or marketplace dependency. */
async function extension(version: string, contributions: { label: string; uiTheme: string; path: string }[], files: Files) {
  const pkg = {
    name: "elide-themes",
    publisher: "elide-dev",
    displayName: "Elide Themes",
    description: "Light and dark editor and terminal colors from Elide Components.",
    version,
    license: "Apache-2.0 OR MIT",
    engines: { vscode: "^1.80.0" },
    categories: ["Themes"],
    contributes: { themes: contributions },
  };
  return zip({
    ...files,
    "extension/package.json": json(pkg),
    "[Content_Types].xml": `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="json" ContentType="application/json"/>
  <Default Extension="vsixmanifest" ContentType="text/xml"/>
</Types>`,
    "extension.vsixmanifest": `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="${pkg.name}" Version="${version}" Publisher="${pkg.publisher}"/>
    <DisplayName>${pkg.displayName}</DisplayName>
    <Description>${pkg.description}</Description>
    <Categories>Themes</Categories>
    <Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="${pkg.engines.vscode}"/></Properties>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
  <Dependencies/>
  <Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets>
</PackageManifest>`,
  });
}

export async function buildThemes(out: string, version: string, preview = false) {
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const readme = await Bun.file("README.md").text();
  const instructions = readme.split("\n## Developer themes\n")[1]?.split("\n## ")[0];
  assert(instructions && instructions.includes("JetBrains Mono"), "Missing theme installation instructions in README.md");

  const files: Files = { "elide.zsh-theme": await Bun.file("scripts/themes/elide.zsh-theme").text() };
  const editor: Files = {};
  const contributions = modes.map(mode => {
    const { vscode, ghostty, omp } = themes(mode);
    files[`elide-${mode}.ghostty`] = ghostty;
    files[`elide-${mode}.omp.json`] = json(omp);
    files[`elide-${mode}.pi.json`] = json(piTheme(mode));
    files[`elide-${mode}.mermaid.json`] = json(mermaidTheme(mode));
    Object.assign(files, agentThemes(mode));
    const path = `themes/elide-${mode}.json`;
    editor[`extension/${path}`] = json(vscode);
    return { label: vscode.name, uiTheme: mode === "dark" ? "vs-dark" : "vs", path: `./${path}` };
  });
  files["elide-themes.vsix"] = await extension(version, contributions, editor);
  const prefix = "https://github.com/elide-dev/components/releases/latest/download/";
  for (const name of [...Object.keys(files), "elide-themes.zip", "elide-fonts.zip"]) {
    assert(instructions.includes(prefix + name), `Missing README download for ${name}`);
  }
  const release = `https://github.com/elide-dev/components/releases/download/v${version}/`;
  const guide = preview
    ? `# Elide themes (local preview)\n${instructions.replaceAll(prefix, "./")}`
    : `# Elide themes v${version}\n${instructions.replaceAll(prefix, release)}`;
  files["elide-themes.zip"] = await zip({ ...files, "README.md": guide });
  files["elide-fonts.zip"] = await zip(await fontFiles());
  for (const [name, bytes] of Object.entries(files)) await Bun.write(join(out, name), bytes);
  await checkThemes(out, version, preview ? "./" : release);
}

if (import.meta.main) {
  const manifest = await Bun.file(".release-please-manifest.json").json();
  await buildThemes("dist/themes", manifest["."], true);
}
