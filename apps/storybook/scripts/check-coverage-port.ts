import assert from "node:assert/strict";
import { withRuntime } from "./model-runtime";
import { check, decode, encode, inputs, invalid } from "../../../packages/ui/scripts/coverage-port/corpus";
import { reference } from "../../../packages/ui/scripts/coverage-port/reference";

check(reference);

// Exercise ties, missing evidence, fallback directories, stale events and both
// selection modes in combinations beyond the reviewed examples.
const generated = Array.from({ length: 24 }, (_, n) => {
  const reportId = String(n);
  const files = Array.from({ length: n === 23 ? 256 : n + 1 }, (_, i) => ({
    path: `src/${i % 4}/${i}`, covered: (i + n) % 6, total: i % 5,
  }));
  const targets = ["src/", "src/0/", files[0].path, files.at(-1)!.path, "", "unknown/"];
  const actions = Array.from({ length: 32 }, (_, i) => ({
    reportId: i % 7 === 0 ? "old" : reportId, path: targets[(i + n) % targets.length],
  }));
  return encode({ version: 1, reportId, files, controlled: !!(n % 2), directory: n % 3 ? "" : "gone/", actions });
});

const valid = [...inputs.map(input => input.bytes), ...generated];
const requests = [...valid, ...invalid, valid[0]];
const rejected = new Set(invalid);
const expected = requests.map(bytes => rejected.has(bytes) ? null : decode(reference(bytes)));

await withRuntime("coverage", async ({ native, guest, target: runtime }) => {
  for (const [target, outputs] of [["native", requests.map(native)], [runtime, await guest(requests)]] as const) {
    outputs.forEach((result, i) => {
      assert.deepEqual(result === null ? null : decode(result), expected[i], `${target} batch ${i}`);
    });
  }
  console.log(`Native Rust and ${runtime} passed ${requests.length} batches each, including reuse after rejection`);
});
