// Publish the signed tarballs without installing or running package code.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const dryRun = process.argv[2] === "--dry-run";
const version = dryRun
  ? JSON.parse(readFileSync(".release-please-manifest.json", "utf8"))["."]
  : process.env.VERSION;
assert.match(version, /^\d+\.\d+\.\d+$/);
if (!dryRun) {
  assert.equal(process.env.GITHUB_REPOSITORY, "elide-dev/components");
  assert.equal(process.env.GITHUB_REF, "refs/heads/main");
}
const registry = "https://registry.npmjs.org/";
const packages = new Map();
// Validate the entire dependency graph before the first upload.
for (const dir of ["brand", "code-core", "tokens", "elements", "ui"]) {
  const file = `dist/cdn/${dir}.tgz`;
  const pkg = JSON.parse(execFileSync("tar", ["-xOf", file, "package/package.json"]));
  assert.equal(pkg.name, `@elide-dev/${dir === "ui" ? "components" : dir}`);
  assert.equal(pkg.version, version);
  assert.ok(!pkg.private);
  assert.equal(pkg.repository.url, "git+https://github.com/elide-dev/components.git");
  assert.equal(pkg.repository.directory, `packages/${dir}`);
  assert.deepEqual(pkg.publishConfig, { access: "public", registry });
  for (const [name, spec] of Object.entries(pkg.dependencies ?? {})) {
    assert.doesNotMatch(spec, /^(workspace|link|file|https?):/);
    assert.ok(!name.startsWith("@elide/"), name);
    if (name.startsWith("@elide-dev/")) {
      assert.ok(packages.has(name), `Missing dependency ${name}`);
      assert.equal(spec, version);
    }
  }
  packages.set(pkg.name, file);
}

for (const [name, file] of packages) {
  if (!dryRun) {
    const response = await fetch(`${registry}${name.replace("/", "%2f")}/${version}`);
    if (response.ok) {
      const integrity = "sha512-" + createHash("sha512").update(readFileSync(file)).digest("base64");
      assert.equal((await response.json()).dist.integrity, integrity, `Conflicting ${name}@${version}`);
      console.log(`Already published ${name}@${version}`);
      continue;
    }
    if (response.status !== 404) throw new Error(`Registry lookup failed for ${name}: ${response.status}`);
  }
  execFileSync("npm", ["publish", file, "--ignore-scripts", "--access=public",
    dryRun ? "--dry-run" : "--provenance"], { stdio: "inherit" });
}
