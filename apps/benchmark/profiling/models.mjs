import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpus, arch, platform, release } from "node:os";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { chromium } from "playwright";
import { portableJson, wire, workloads } from "../../../packages/ui/scripts/model-port/workloads.ts";
import { prepare } from "../../../packages/ui/scripts/model-port/direct.ts";

const rounds = Number(process.env.PERF_ROUNDS ?? 7);
assert(Number.isInteger(rounds) && rounds > 0);
const path = process.argv[2];
const native = path + "/release/elide-models";
const wasm = await Bun.file(path + "/wasm32-unknown-unknown/release/elide_models.wasm").bytes();
const command = (cmd, ...args) => execFileSync(cmd, args, { encoding: "utf8" }).trim();
const size = data => ({ bytes: data.length, gzip: gzipSync(data, { level: 9 }).length, brotli: brotliCompressSync(data).length });
async function bundle(entry) {
  const build = await Bun.build({
    entrypoints: ["packages/ui/scripts/model-port/" + entry + ".ts"], target: "browser", minify: true,
  });
  assert.equal(build.outputs.length, 1);
  return new Uint8Array(await build.outputs[0].arrayBuffer());
}
const scripts = { direct: await bundle("direct"), portable: await bundle("portable") };
const browser = await chromium.launch();
const median = values => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
const report = {
  environment: {
    commit: command("git", "rev-parse", "HEAD"), dirty: !!command("git", "status", "--porcelain"),
    cpu: cpus()[0].model, cores: cpus().length, os: [platform(), arch(), release()].join(" "),
    bun: Bun.version, rust: command("rustc", "+stable", "--version"), chromium: browser.version(), rounds,
  },
  sizes: { direct: size(scripts.direct), bindings: size(scripts.portable), wasm: size(wasm), native: size(await Bun.file(native).bytes()) },
  cases: {},
};

async function measureBrowser(work, target, expected, memory = false) {
  const page = await browser.newPage();
  try {
    const portable = target === "portable";
    const fixture = await page.evaluateHandle(({ work, module, binary }) => {
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(module), c => c.charCodeAt(0))], { type: "text/javascript" }));
      return { work, url, binary: Uint8Array.from(atob(binary), c => c.charCodeAt(0)) };
    }, { work, module: scripts[target].toBase64(), binary: portable ? wasm.toBase64() : "" });
    const cdp = memory && await page.context().newCDPSession(page);
    async function heap() {
      await cdp.send("HeapProfiler.collectGarbage");
      return (await cdp.send("Runtime.getHeapUsage")).usedSize;
    }
    const before = memory && await heap();
    const model = await fixture.evaluateHandle(async ({ work, url, binary }) => {
      const start = performance.now();
      const { prepare } = await import(url);
      const adapter = await prepare(work, binary);
      const run = typeof adapter === "function" ? adapter : adapter.run;
      const first = run();
      const firstMs = performance.now() - start;
      return { run, firstMs, result: first, memoryBytes: adapter.memoryBytes };
    });
    const stats = await model.evaluate((state, memory) => {
      for (let i = 0; i < 50; i++) state.result = state.run();
      const start = performance.now();
      const calls = memory ? 100 : 200;
      for (let i = 0; i < calls; i++) state.result = state.run();
      const meanUs = (performance.now() - start) * 1000 / calls;
      return memory ? { linearBytes: state.memoryBytes?.() ?? 0 } : { firstMs: state.firstMs, meanUs };
    }, memory);
    if (memory) stats.heapDelta = await heap() - before;
    const output = await model.evaluate(({ result }) => result.attempts instanceof Map
      ? { ...result, attempts: [...result.attempts] } : result);
    if (portable) assert.deepEqual(portableJson(work, output), expected);
    else {
      const direct = prepare(work)();
      if (direct.attempts) direct.attempts = [...direct.attempts];
      assert.deepEqual(output, direct);
    }
    return stats;
  } finally {
    await page.close();
  }
}

function measureNative(work, input, read, expected) {
  const start = performance.now();
  const bytes = execFileSync(native, [work.model], { input });
  const firstMs = performance.now() - start;
  assert.deepEqual(read(bytes), expected);
  const meanUs = Number(execFileSync(path + "/release/examples/latency", [work.model], { input, encoding: "utf8" }));
  assert(meanUs > 0);
  return { firstMs, meanUs, outputBytes: bytes.length };
}

try {
  const targets = ["direct", "portable", "native"];
  for (const [name, work] of Object.entries(workloads)) {
    const { input, read, expected } = wire(work);
    const samples = { direct: [], portable: [], native: [] };
    for (let round = 0; round < rounds; round++) {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[(i + round) % targets.length];
        samples[target].push(target === "native" ? measureNative(work, input, read, expected)
          : await measureBrowser(work, target, expected));
      }
    }
    const memory = { direct: [], portable: [], nativeRssKiB: [] };
    for (let i = 0; i < Math.min(rounds, 3); i++) {
      for (const target of ["direct", "portable"]) memory[target].push(await measureBrowser(work, target, expected, true));
      const rss = Bun.spawnSync(["/usr/bin/time", "-f", "%M", native, work.model], { stdin: input });
      assert.equal(rss.exitCode, 0);
      const peak = Number(rss.stderr.toString());
      assert(peak > 0);
      memory.nativeRssKiB.push(peak);
    }
    const updates = work.model === "coverage" ? work.request.actions.length : work.records.length;
    const outputBytes = samples.native[0].outputBytes;
    report.cases[name] = { updates, inputBytes: input.length, outputBytes,
      wireBytesPerUpdate: (input.length + outputBytes) / updates, samples, memory };
    console.log(name, report.cases[name].wireBytesPerUpdate.toFixed(1), "bytes/update");
    for (const target of targets) {
      const first = median(samples[target].map(row => row.firstMs));
      const warm = median(samples[target].map(row => row.meanUs));
      console.log(`  ${target}: ${first.toFixed(2)} ms first result, ${warm.toFixed(2)} µs/warm batch`);
    }
  }
  console.table(report.sizes);
  const output = process.env.MODEL_REPORT || "apps/benchmark/.profiles/models.json";
  await Bun.write(output, JSON.stringify(report, null, 2) + "\n");
  console.log(output);
} finally {
  await browser.close();
}
