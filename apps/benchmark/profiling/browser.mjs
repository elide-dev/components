import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { startCounter } from "./instructions.mjs";
import { primitives, steps } from "../src/primitive-names.ts";

const primitiveScenarios = Object.fromEntries(primitives.map(name => [name, { page: "primitives", frames: steps }]));
// Page drivers include extra settle frames before their end marks.
export const scenarios = {
  ...primitiveScenarios,
  scroll: { page: "performance", frames: 180, renderFrames: 182, check: r => assert.equal(r.href, "#performance-section-80") },
  commands: { page: "performance", frames: 89, renderFrames: 91, check: r => assert.equal(r.selected, "Selected: Open deployments 41") },
  chart: { page: "chart", frames: 119, renderFrames: 122, check: r => {
    assert.equal(r.selected, "0");
    assert.equal(r.label, "Run 1");
  } },
};

export async function trace(page, session, categories, run) {
  const events = [];
  const collect = ({ value }) => events.push(...value);
  session.on("Tracing.dataCollected", collect);
  await session.send("Tracing.start", { categories, transferMode: "ReportEvents" });
  try {
    // The renderer can join a trace slightly after Tracing.start resolves.
    // Keep the synchronization frame outside the measured marks.
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await run();
  } finally {
    const done = new Promise(resolve => session.once("Tracing.tracingComplete", resolve));
    await session.send("Tracing.end");
    const status = await done;
    session.off("Tracing.dataCollected", collect);
    assert.ok(!status?.dataLossOccurred, "Chromium trace lost data");
  }
  return events;
}

// Chrome emits nested async slices. Only use complete render phases on the
// thread that ran the marked workload. Separate these from rAF intervals.
export function traceWindow(events, name) {
  const start = events.find(e => e.name === "eld:" + name + ":start");
  const end = events.find(e => e.name === "eld:" + name + ":end");
  assert.ok(start && end && start.tid === end.tid && start.pid === end.pid && start.ts < end.ts);
  return { start, end };
}

export function renderTimes(events, name) {
  const { start, end } = traceWindow(events, name);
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

// A missing slice would make the fastest trace look artificially cheap.
// Retry an incomplete trace once. Never retry a failed interaction.
export async function completeTrace(name, expected, capture) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const events = await capture();
    try {
      const times = renderTimes(events, name);
      assert.equal(times.length, expected, name + " incomplete render trace");
      return times;
    } catch (error) {
      if (attempt || !(error instanceof assert.AssertionError)) throw error;
      console.warn(name, "retrying incomplete render trace:", error.message);
    }
  }
}

async function snapshot(session) {
  const { metrics } = await session.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map(m => [m.name, m.value]));
}

export async function rendererThread(page, session) {
  // Probe twice at most. Never attach perf to an inferred or stale renderer.
  for (let attempt = 0; attempt < 2; attempt++) {
    const events = await trace(page, session, "blink.user_timing", () =>
      page.evaluate(() => { performance.mark("eld:renderer"); }));
    const marker = events.find(e => e.name === "eld:renderer");
    if (marker?.tid > 0) return marker.tid;
  }
  console.warn("Instructions unavailable: Chromium did not emit a renderer marker");
  return null;
}

export function unmountedCounters(metrics) {
  const counters = {
    heapBytes: metrics.JSHeapUsedSize, nodes: metrics.Nodes,
    listeners: metrics.JSEventListeners, documents: metrics.Documents,
  };
  assert.ok(Object.values(counters).every(Number.isFinite), "Missing unmounted Chromium counter");
  return counters;
}

async function measure(session, run, tid) {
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
  return { before, sample: { ...sample, instructions, intervals: result.intervals } };
}

export async function browserMetrics(rounds, primitivesOnly = false) {
  const server = await preview({ configFile: false, preview: { host: "127.0.0.1", port: 0 } });
  const viewport = { width: 1440, height: 1000 };
  const results = {};
  let browser;
  try {
    browser = await chromium.launch();
    for (const [name, scenario] of Object.entries(primitivesOnly ? primitiveScenarios : scenarios)) {
      const started = performance.now();
      const primitive = scenario.page === "primitives";
      const page = await browser.newPage({ viewport, locale: "en-US", reducedMotion: primitive ? "reduce" : "no-preference" });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const session = await page.context().newCDPSession(page);
      await session.send("Performance.enable");
      const url = server.resolvedUrls.local[0] + scenario.page + ".html";
      const driver = primitive ? null : await readFile(new URL(name + ".js", import.meta.url), "utf8");
      // Primitive rounds start with an empty React root in the same renderer.
      // Full-page drivers still navigate to reset hydration and document state.
      if (primitive) await page.goto(url);
      const prepare = async () => {
        if (primitive) return page.evaluate(() => window.primitive.reset());
        await page.goto(url);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
      };
      const run = async () => {
        const result = primitive
          ? await page.evaluate(key => window.primitive.run(key), name)
          : await page.evaluate(driver.trim() + "(true)");
        scenario.check?.(result);
        assert.equal(result.intervals.length, scenario.frames);
        assert.deepEqual(errors, []);
        return result;
      };
      // Short primitive loops need a few passes for React and V8 to warm up.
      for (let i = 0; i < (primitive ? 4 : 1); i++) {
        await prepare();
        await run();
      }
      const findThread = () => process.platform === "linux" ? rendererThread(page, session) : null;
      const thread = primitive ? await findThread() : null;
      const samples = [];
      // Each pre-mount snapshot follows a reset and forced GC. Reuse these
      // checkpoints so retention covers the same interactions as CPU timing.
      const unmounted = primitive ? [] : undefined;
      for (let i = 0; i < rounds; i++) {
        await prepare();
        const { sample, before } = await measure(session, run, primitive ? thread : await findThread());
        unmounted?.push(unmountedCounters(before));
        samples.push(sample);
        console.log(name, i + 1, sample.cpuMs.toFixed(2), "ms CPU,", sample.instructions, "instructions");
      }
      const renderMs = [];
      const renderTotalsMs = [];
      const traces = primitive ? 5 : 3;
      for (let i = 0; i < traces; i++) {
        const times = await completeTrace(name, scenario.renderFrames ?? scenario.frames, async () => {
          await prepare();
          await session.send("HeapProfiler.collectGarbage");
          // Keep exactly one final unmount checkpoint, even on a trace retry.
          if (primitive && unmounted.length === rounds) unmounted.push(unmountedCounters(await snapshot(session)));
          return trace(page, session, "blink.user_timing,devtools.timeline", run);
        });
        renderMs.push(...times);
        renderTotalsMs.push(times.reduce((total, ms) => total + ms, 0));
      }
      const elapsedMs = Math.round(performance.now() - started);
      results[name] = { samples, renderMs, renderTotalsMs, unmounted, elapsedMs };
      await page.close();
    }
    return { chromium: browser.version(), viewport, results };
  } finally {
    await browser?.close();
    await new Promise(resolve => server.httpServer.close(resolve));
  }
}
