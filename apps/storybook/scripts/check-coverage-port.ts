import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { check, decode, encode, inputs, invalid } from "../../../packages/ui/scripts/coverage-port/corpus";
import { reference } from "../../../packages/ui/scripts/coverage-port/reference";

const [executable, binary] = process.argv.slice(2);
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
const expected = requests.map(bytes => invalid.includes(bytes) ? null : decode(reference(bytes)));

for (const [i, input] of requests.entries()) {
  const result = spawnSync(executable, { input, maxBuffer: 8 << 20 });
  if (result.error) throw result.error;
  assert.equal(result.status, expected[i] === null ? 2 : 0, `native status for batch ${i}`);
  if (expected[i] === null) assert.equal(result.stdout.length, 0);
  else assert.deepEqual(decode(result.stdout), expected[i], `native batch ${i}`);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const wrapper = await Bun.file("experiments/coverage-port/wasm.mjs").text();
  const responses = await page.evaluate(async ({ url, wasm, batches }) => {
    const { coverageModel } = await import(url);
    const evaluate = await coverageModel(Uint8Array.from(atob(wasm), c => c.charCodeAt(0)));
    // Delay reading results until all calls complete to catch borrowed views.
    const outputs: (Uint8Array | null)[] = batches.map(batch => evaluate(Uint8Array.from(atob(batch), c => c.charCodeAt(0))));
    return outputs.map(output => {
      if (!output) return null;
      let bytes = "";
      for (const byte of output) bytes += String.fromCharCode(byte);
      return btoa(bytes);
    });
  }, {
    url: "data:text/javascript," + encodeURIComponent(wrapper),
    wasm: (await Bun.file(binary).bytes()).toBase64(),
    batches: requests.map(input => input.toBase64()),
  });
  assert.equal(responses.length, expected.length);
  responses.forEach((result, i) => {
    assert.deepEqual(result === null ? null : decode(Buffer.from(result, "base64")), expected[i], `Chromium batch ${i}`);
  });
  console.log(`Native Rust and Chromium Wasm passed ${requests.length} batches each, including reuse after rejection`);
} finally {
  await browser.close();
}
