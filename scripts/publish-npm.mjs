// Publish the signed tarballs without installing or running package code.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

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
for (const dir of ["code-core", "elements", "ui", "internal"]) {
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

async function registryRecord(name, file) {
  const response = await fetch(`${registry}${name.replace("/", "%2f")}/${version}`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 404) return;
  if (!response.ok) throw new Error(`Registry lookup failed for ${name}: ${response.status}`);
  const { dist } = await response.json();
  const integrity = "sha512-" + createHash("sha512").update(readFileSync(file)).digest("base64");
  assert.equal(dist.integrity, integrity, `Conflicting ${name}@${version}`);
  return dist;
}

for (const [name, file] of packages) {
  if (!dryRun && await registryRecord(name, file)) {
    console.log(`Already published ${name}@${version}`);
    continue;
  }
  execFileSync("npm", ["publish", file, "--ignore-scripts", "--access=public",
    // Main still carries the last published version between release PRs.
    ...(dryRun ? ["--dry-run", "--force"] : ["--provenance"])], { stdio: "inherit" });
}

// npm can accept an upload before making its version and provenance visible.
// Poll for the published metadata without issuing another publish request.
if (!dryRun) {
  const deadline = Date.now() + 10 * 60_000;
  for (const [name, file] of packages) {
    while (!(await registryRecord(name, file))?.attestations?.provenance?.predicateType) {
      if (Date.now() >= deadline) throw new Error(`Missing npm provenance for ${name}@${version}`);
      console.log(`Waiting for npm provenance for ${name}@${version}`);
      await sleep(15_000);
    }
    console.log(`Confirmed integrity and provenance metadata for ${name}@${version}`);
  }
}
