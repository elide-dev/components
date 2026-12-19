// Both pkg.pr.new and release archives use the package file allowlists.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const previews = ["code-core", "elements", "ui"];
export const packages = [...previews, "internal"];

export function stagePackages(destination, version) {
  const names = new Set();
  for (const pkg of version ? packages : previews) {
    const source = join("packages", pkg);
    const target = join(destination, pkg);
    const manifest = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));
    if (manifest.private || manifest.publishConfig?.access !== "public" ||
        (version && manifest.version !== version)) {
      throw new Error(`Unexpected release configuration for ${manifest.name}@${manifest.version}`);
    }
    for (const [dependency, spec] of Object.entries(manifest.dependencies ?? {})) {
      if (spec.startsWith("workspace:")) {
        if (!names.has(dependency)) throw new Error(`Missing release dependency ${dependency} for ${manifest.name}`);
        if (version) manifest.dependencies[dependency] = version;
      }
    }
    names.add(manifest.name);
    mkdirSync(target, { recursive: true });
    for (const file of manifest.files) {
      if (!file.startsWith("!")) cpSync(join(source, file), join(target, file), { recursive: true });
    }
    for (const license of ["LICENSE", "LICENSE-APACHE", "LICENSE-MIT"]) {
      cpSync(license, join(target, license));
      manifest.files.push(license);
    }
    if (existsSync(join(source, "README.md"))) cpSync(join(source, "README.md"), join(target, "README.md"));
    delete manifest.scripts;
    delete manifest.devDependencies;
    writeFileSync(join(target, "package.json"), JSON.stringify(manifest, null, 2) + "\n");
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) stagePackages(process.argv[2]);
