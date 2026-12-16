import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, dirname, join } from "node:path";
import { build, preview } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { checkCatalog } from "./budgets.mjs";
import { rounds } from "./gate-metrics.mjs";
import { chromium } from "playwright";

const outDir = await mkdtemp(join(tmpdir(), "catalog-"));
const config = {
  configFile: false, logLevel: "error",
  plugins: [react(), tailwind(), {
    name: "shipped-components",
    enforce: "pre",
    resolveId(id, from) {
      if (!from?.includes("/packages/ui/src/stories/") || !id.startsWith(".")) return;
      const entry = resolve(dirname(from), id).replace("/ui/src/components/", "/ui/dist/components/") + ".js";
      if (entry.includes("/ui/dist/") && existsSync(entry)) return entry;
    },
  }],
  build: { outDir, target: "es2022", rolldownOptions: { input: ["catalog.html"] } },
};
let browser, server;
try {
  await mkdir(".profiles", { recursive: true });
  await build(config);
  server = await preview({ ...config, preview: { host: "127.0.0.1", port: 0 } });
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true, inject: () => 1,
      onCommitFiberRoot(_, root) { window.catalogRoot = root; },
    };
  });
  await page.route("**/*", route => route.request().url().startsWith(server.resolvedUrls.local[0]) ? route.continue() : route.abort());
  await page.goto(server.resolvedUrls.local[0] + "catalog.html");
  assert.deepEqual(errors, [], "Catalog initialization failed: " + errors.join(", "));
  const names = await page.evaluate(() => window.catalog.names);
  const manifest = JSON.parse(await readFile("../../packages/ui/dist/components.json"));
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  async function counters() {
    const { metrics } = await session.send("Performance.getMetrics");
    return Object.fromEntries(metrics.map(m => [m.name, m.value]));
  }
  const collect = () => session.send("HeapProfiler.collectGarbage");
  const results = {};
  for (const name of names) {
    const mount = () => page.evaluate(name => window.catalog.mount(name), name);
    const reset = () => page.evaluate(() => window.catalog.reset());
    const update = () => page.evaluate(() => window.catalog.update());
    await mount();
    const mounted = new Set();
    await update();
    await reset();
    await collect();
    const before = await counters();
    const samples = [];
    for (let i = 0; i < rounds; i++) {
      const start = await counters();
      const current = await mount();
      const intervals = await update();
      const end = await counters();
      await collect();
      const heap = await counters();
      await reset();
      await collect();
      samples.push({
        cpuMs: (end.ThreadTime - start.ThreadTime) * 1000,
        heapBytes: heap.JSHeapUsedSize - start.JSHeapUsedSize,
        intervals,
      });
      for (const key of current) mounted.add(key);
      assert.deepEqual(errors, [], name + " browser errors: " + errors.join(", "));
    }
    const after = await counters();
    const retained = Object.fromEntries(["JSHeapUsedSize", "Nodes", "JSEventListeners", "Documents"].map(key => [key, after[key] - before[key]]));
    // Allocation sampling adds overhead. Keep it outside timing and include short-lived objects.
    await session.send("HeapProfiler.startSampling", {
      samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true,
    });
    await mount();
    await update();
    await reset();
    const { profile } = await session.send("HeapProfiler.stopSampling");
    const allocated = profile.samples.reduce((sum, sample) => sum + sample.size, 0);
    assert.deepEqual(errors, [], name + " allocation pass");
    results[name] = { mounted: [...mounted].sort(), samples, retained, allocated };
    console.log(name, ...mounted);
    await writeFile(".profiles/catalog.json", JSON.stringify(results, null, 2));
  }
  const count = checkCatalog(manifest, results);
  console.log(count, "components exercised in", names.length, "workloads");
} finally {
  await browser?.close();
  await server?.close();
  await rm(outDir, { recursive: true, force: true });
}
