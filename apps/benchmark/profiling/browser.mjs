import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { startCounter } from "./instructions.mjs";

const scenarios = {
  scroll: { page: "performance", frames: 180, check: r => assert.equal(r.href, "#performance-section-80") },
  commands: { page: "performance", frames: 89, check: r => assert.equal(r.selected, "Selected: Open deployments 41") },
  chart: { page: "chart", frames: 119, check: r => {
    assert.equal(r.selected, "0");
    assert.equal(r.label, "Run 1");
  } },
};

async function trace(session, categories, run) {
  const events = [];
  const collect = ({ value }) => events.push(...value);
  session.on("Tracing.dataCollected", collect);
  await session.send("Tracing.start", { categories, transferMode: "ReportEvents" });
  try {
    await run();
  } finally {
    const done = new Promise(resolve => session.once("Tracing.tracingComplete", resolve));
    await session.send("Tracing.end");
    await done;
    session.off("Tracing.dataCollected", collect);
  }
  return events;
}

// Chrome emits nested async slices. Only use complete render phases on the
// thread that ran the marked workload. Separate these from rAF intervals.
export function renderTimes(events, name) {
  const start = events.find(e => e.name === "eld:" + name + ":start");
  const end = events.find(e => e.name === "eld:" + name + ":end");
  assert.ok(start && end && start.tid === end.tid && start.pid === end.pid && start.ts < end.ts);
  const times = [];
  let begin;
  for (const event of events) {
    if (event.name !== "AnimationFrame::Render" || event.tid !== start.tid ||
        event.pid !== start.pid || event.ts < start.ts || event.ts > end.ts) continue;
    if (event.ph === "b") begin = event.ts;
    if (event.ph === "e" && begin !== undefined) {
      times.push((event.ts - begin) / 1000);
      begin = undefined;
    }
  }
  assert.ok(times.length > 0 && times.every(ms => ms >= 0), "Missing or invalid Chromium render slices");
  return times;
}

async function snapshot(session) {
  const { metrics } = await session.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map(m => [m.name, m.value]));
}

async function measure(page, session, run) {
  // Discover the current renderer after navigation. Stop tracing before
  // measuring CPU, instructions or memory, and keep both GCs outside the window.
  let tid;
  if (process.platform === "linux") {
    const events = await trace(session, "blink.user_timing", () =>
      page.evaluate(() => { performance.mark("eld:renderer"); }));
    const marker = events.find(e => e.name === "eld:renderer");
    assert.ok(marker?.tid > 0);
    tid = marker.tid;
  }
  await session.send("HeapProfiler.collectGarbage");
  const stop = tid ? await startCounter(tid) : undefined;
  let before, instructions, after, result;
  try {
    before = await snapshot(session);
    result = await run();
    after = await snapshot(session);
  } finally {
    instructions = await stop?.() ?? null;
  }
  await session.send("HeapProfiler.collectGarbage");
  const retained = await snapshot(session);
  const deltaMs = key => (after[key] - before[key]) * 1000;
  const sample = {
    cpuMs: deltaMs("ThreadTime"), tasksMs: deltaMs("TaskDuration"),
    scriptMs: deltaMs("ScriptDuration"), layoutMs: deltaMs("LayoutDuration"),
    styleMs: deltaMs("RecalcStyleDuration"), layouts: after.LayoutCount - before.LayoutCount,
    heapBytes: retained.JSHeapUsedSize, heapDelta: retained.JSHeapUsedSize - before.JSHeapUsedSize,
    nodesDelta: retained.Nodes - before.Nodes, listenersDelta: retained.JSEventListeners - before.JSEventListeners,
  };
  assert.ok(Object.values(sample).every(Number.isFinite), "Missing Chromium performance counter");
  return { ...sample, instructions, intervals: result.intervals };
}

export async function browserMetrics(rounds) {
  const server = await preview({ configFile: false, preview: { host: "127.0.0.1", port: 0 } });
  const viewport = { width: 1440, height: 1000 };
  const results = {};
  let browser;
  try {
    browser = await chromium.launch();
    for (const [name, scenario] of Object.entries(scenarios)) {
      const page = await browser.newPage({ viewport, locale: "en-US" });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const session = await page.context().newCDPSession(page);
      await session.send("Performance.enable");
      const driver = await readFile(new URL(name + ".js", import.meta.url), "utf8");
      const prepare = async () => {
        await page.goto(server.resolvedUrls.local[0] + scenario.page + ".html");
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
      };
      const run = async () => {
        const result = await page.evaluate(driver.trim() + "(true)");
        scenario.check(result);
        assert.equal(result.intervals.length, scenario.frames);
        assert.deepEqual(errors, []);
        return result;
      };
      await prepare();
      await run(); // Discard the first pass.
      const samples = [];
      for (let i = 0; i < rounds; i++) {
        await prepare();
        const sample = await measure(page, session, run);
        samples.push(sample);
        console.log(name, i + 1, sample.cpuMs.toFixed(2), "ms CPU,", sample.instructions, "instructions");
      }
      await prepare();
      const events = await trace(session, "blink.user_timing,devtools.timeline", run);
      results[name] = { samples, renderMs: renderTimes(events, name) };
      await page.close();
    }
    return { chromium: browser.version(), viewport, results };
  } finally {
    await browser?.close();
    await new Promise(resolve => server.httpServer.close(resolve));
  }
}
