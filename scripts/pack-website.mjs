// Build a local, npm-installable archive from a pinned Git checkout. Never
// stage it under dist/cdn, which is signed and uploaded by release automation.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { packages } from "./stage-packages.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const manifest = read("packages/website/package.json");
assert.equal(manifest.name, "@elide-dev/website");
assert.equal(manifest.private, true);
assert.ok(!packages.includes("website"));
const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const version = read("packages/ui/package.json").version;
manifest.version = version + "-git." + revision;
manifest.peerDependencies["@elide-dev/components"] = version;
delete manifest.scripts;
delete manifest.devDependencies;
const out = resolve("dist/private");
mkdirSync(out, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), "elide-website-"));
try {
  cpSync("packages/website/dist", join(dir, "dist"), { recursive: true });
  cpSync("packages/website/README.md", join(dir, "README.md"));
  cpSync("LICENSE", join(dir, "LICENSE"));
  writeFileSync(join(dir, "package.json"), JSON.stringify(manifest, null, 2) + "\n");
  const [{ filename }] = JSON.parse(execFileSync("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", out], { cwd: dir }));
  const target = join(out, "website-" + revision + ".tgz");
  renameSync(join(out, filename), target);
  console.log(target);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
