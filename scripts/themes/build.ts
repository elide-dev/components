import assert from "node:assert/strict";
import { join } from "node:path";
import { agentThemes } from "./agents";
import { checkThemes } from "./check";
import { fontFiles } from "./fonts";
import { mermaidClasses, mermaidTheme } from "./mermaid";
import { profiles } from "./palette";
import { themes } from "./themes";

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
  // Distribute the variants together in the ZIP, with standalone downloads for the defaults.
  const variants: Files = {};
  const contributions = profiles.map(profile => {
    const { id, mode, variant } = profile;
    const { vscode, ghostty, ghosttyP3, pi, omp } = themes(profile);
    const target = variant === "standard" ? files : variants;
    target[`${id}.ghostty`] = ghostty;
    // Shipped in the archive beside the sRGB file it refines.
    variants[`${id}.p3.ghostty`] = ghosttyP3;
    target[`${id}.omp.json`] = json(omp);
    target[`${id}.pi.json`] = json(pi);
    target[`${id}.mermaid.json`] = json(mermaidTheme(profile));
    target[`${id}.mermaid.mmd`] = mermaidClasses(profile);
    Object.assign(target, agentThemes(profile));
    const path = `themes/${id}.json`;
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
  files["elide-themes.zip"] = await zip({ ...files, ...variants, "README.md": guide });
  if (preview) Object.assign(files, variants);
  files["elide-fonts.zip"] = await zip(await fontFiles());
  for (const [name, bytes] of Object.entries(files)) await Bun.write(join(out, name), bytes);
  await checkThemes(out, version, preview ? "./" : release);
}

if (import.meta.main) {
  const manifest = await Bun.file(".release-please-manifest.json").json();
  await buildThemes("dist/themes", manifest["."], true);
}
