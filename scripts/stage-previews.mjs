// pkg-pr-new skips private workspaces. Only the disposable copies are publishable.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const destination = process.argv[2];
mkdirSync(destination);
const packages = ["brand", "code-core", "tokens", "elements", "ui"];

for (const name of packages) {
  const source = join("packages", name);
  const target = join(destination, name);
  const manifest = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));
  for (const [dependency, version] of Object.entries(manifest.dependencies ?? {})) {
    if (version.startsWith("workspace:") && !packages.some(pkg => dependency === "@elide/" + pkg)) {
      throw new Error(`Missing preview for ${dependency} required by ${manifest.name}`);
    }
  }

  // Copy the declared directories. Bun applies the exclusion patterns when packing.
  mkdirSync(target);
  for (const file of manifest.files) {
    if (file.startsWith("!")) continue;
    cpSync(join(source, file), join(target, file), { recursive: true });
  }
  for (const license of ["LICENSE", "LICENSE-APACHE", "LICENSE-MIT"]) {
    cpSync(license, join(target, license));
    manifest.files.push(license);
  }
  delete manifest.private;
  delete manifest.scripts;
  delete manifest.devDependencies;
  writeFileSync(join(target, "package.json"), JSON.stringify(manifest, null, 2) + "\n");
}
