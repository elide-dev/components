// Run with Node and a local copy of the pinned results.json.gz. Only the story
// loads this offline projection. Keep IDs verbatim, including execution mode.
// https://github.com/elide-dev/testsuite/blob/d7ee3dea97f9896a8727e844db0cfe226515ee8e/reports/1.6.0%2B6e718933f/4cbcae6c33a8/test262/results.json.gz
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";

const snapshot = readFileSync(process.argv[2]);
if (createHash("sha256").update(snapshot).digest("hex") !== "85607ed23b382fb2c2fcb98c0420989ef74f772ba33356ff8b9a810618bde263") {
  throw new Error("Expected the pinned Test262 report");
}
const { results } = JSON.parse(gunzipSync(snapshot));
const rows = results.map(({ id, status, message }) => [id, status, message]);
writeFileSync(new URL("../src/stories/fixtures/test262.bin", import.meta.url), gzipSync(JSON.stringify(rows)));
