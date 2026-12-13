// node test262-baseline.mjs <1.4.2 results.json.gz> <1.6.0 results.json.gz>
// Baseline: https://github.com/elide-dev/testsuite/blob/d7ee3dea97f9896a8727e844db0cfe226515ee8e/reports/1.4.2%2B8bf2c6fb1/dce38dd7dc4c/test262/results.json.gz
// The second argument is the same report pinned in test262-fixture.mjs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

function report(path, sha256) {
  const file = readFileSync(path);
  assert.equal(createHash("sha256").update(file).digest("hex"), sha256, "Unexpected Test262 report");
  const { meta, results } = JSON.parse(gunzipSync(file));
  const rows = new Map(results.map(({ id, status, message }) => [
    id, { id, status, message: status === "fail" || status === "error" ? message ?? null : null },
  ]));
  assert.equal(rows.size, results.length, "Duplicate case and execution mode");
  return { meta, rows };
}

const baseline = report(process.argv[2], "ac16453ca15cdd63580d6ae515f701002412b4657877635dd9684d619f1f0435");
const current = report(process.argv[3], "85607ed23b382fb2c2fcb98c0420989ef74f772ba33356ff8b9a810618bde263");
assert.equal(baseline.meta.suiteVersion, current.meta.suiteVersion, "Different suite revisions");
assert.equal(baseline.rows.size, current.rows.size, "Different case counts");

// Keep just the overrides needed to reconstruct the earlier results from the current fixture.
const changes = [];
for (const row of baseline.rows.values()) {
  const next = current.rows.get(row.id);
  assert.ok(next, "Missing case: " + row.id);
  if (row.status !== next.status || row.message !== next.message) changes.push(row);
}
const { semver: build, digest } = baseline.meta.elide;
writeFileSync(new URL("../src/stories/fixtures/test262-baseline.json", import.meta.url),
  JSON.stringify({ build, digest, changes }, null, 2) + "\n");
