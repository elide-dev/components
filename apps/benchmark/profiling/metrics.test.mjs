import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { primitives } from "../src/primitive-names.ts";
import { completeTrace, rendererThread, renderTimes, unmountedCounters } from "./browser.mjs";
import { summarize } from "./bundles.mjs";
import { benchmark, browserBenchmarks } from "./codspeed.mjs";
import { startCounter } from "./instructions.mjs";
import { summary } from "./report.mjs";

test("count shared and cyclic static imports once, compress responses individually", () => {
  const chunk = (fileName, imports, code) => ({ type: "chunk", fileName, imports, code });
  const result = summarize([
    { ...chunk("entry", ["shared", "other", "react"], "é"), isEntry: true },
    chunk("shared", ["deep"], "b"),
    chunk("other", ["shared"], "c"),
    chunk("deep", ["shared"], "d"),
    chunk("async", ["shared"], "lazy"),
    { type: "asset", fileName: "styles.css", source: "body{}" },
    { type: "asset", fileName: "font.woff2", source: new Uint8Array(23) },
  ]);
  assert.equal(result.eager.bytes, 5);
  assert.equal(result.eager.gzip, ["é", "b", "c", "d"].reduce((n, s) => n + gzipSync(s).length, 0));
  assert.equal(result.lazy.bytes, 4);
  assert.equal(result.css.bytes, 6);
  assert.equal(result.assetBytes, 23);
});

test("use complete renderer slices inside matching trace marks only", () => {
  const mark = (name, ts) => ({ name, ts, pid: 1, tid: 2 });
  const slice = (ph, ts, tid = 2) => ({ ...mark("AnimationFrame::Render", ts), ph, tid });
  const events = [
    slice("b", 1), mark("eld:chart:start", 2), slice("e", 3),
    slice("b", 4), slice("b", 7, 3), slice("e", 18, 3), slice("e", 1504),
    slice("b", 1600), mark("eld:chart:end", 1700), slice("e", 1800),
  ];
  assert.deepEqual(renderTimes(events, "chart"), [1.5]);
  assert.throws(() => renderTimes(events, "unknown"));
  assert.throws(() => renderTimes(events.filter(e => !e.ph), "chart"));
});

test("retry partial traces once without retrying interaction failures", async () => {
  const event = (name, ts, ph) => ({ name, ts, ph, pid: 1, tid: 2 });
  const events = [
    event("eld:button:start", 0),
    event("AnimationFrame::Render", 1, "b"), event("AnimationFrame::Render", 101, "e"),
    event("AnimationFrame::Render", 110, "b"), event("AnimationFrame::Render", 510, "e"),
    event("eld:button:end", 520),
  ];
  const partial = events.filter(e => e.ts !== 510);
  let tries = 0;
  assert.deepEqual(await completeTrace("button", 2, () => ++tries === 1 ? partial : events), [0.1, 0.4]);
  assert.equal(tries, 2);
  tries = 0;
  await assert.rejects(completeTrace("button", 2, () => { tries++; return partial; }), /incomplete/);
  assert.equal(tries, 2);
  tries = 0;
  await assert.rejects(completeTrace("button", 2, () => { tries++; assert.fail("bad state"); }), /bad state/);
  assert.equal(tries, 1);
});

test("CodSpeed compares whole interactions in compatible environments", () => {
  const data = {
    renderMs: [2, 0.01, 1, 0.02], renderTotalsMs: [2.01, 1.02],
    samples: [{ intervals: [16, 33] }, { intervals: [17, 16] }],
  };
  const report = { version: 2, cpu: "Model A", platform: "linux-x64", rounds: 2,
    browser: { chromium: "160", results: { button: data } } };
  const [render, frames] = browserBenchmarks(report);
  assert.equal(render.stats.min_ns, 1_020_000);
  assert.equal(render.stats.rounds, 2);
  assert.equal(frames.stats.min_ns, 33_000_000);
  assert.equal(frames.stats.max_ns, 49_000_000);
  assert.equal(frames.stats.rounds, 2);
  assert.notEqual(render.uri, frames.uri);
  assert.notEqual(render.uri, benchmark("button", "render phase", [1]).uri);
  assert.notEqual(render.uri, browserBenchmarks({ ...report, cpu: "Model B" })[0].uri);
  assert.notEqual(render.uri, browserBenchmarks({ ...report, platform: "darwin-arm64" })[0].uri);
  assert.throws(() => browserBenchmarks({ ...report, version: 1 }));
  assert.throws(() => browserBenchmarks({ ...report, rounds: 7 }));
  report.browser.chromium = "161";
  assert.notEqual(render.uri, browserBenchmarks(report)[0].uri);
  data.samples[0].intervals = [];
  assert.throws(() => browserBenchmarks(report));
});

test("CodSpeed walltime reports nanoseconds per sample and seconds in total", () => {
  const { stats } = benchmark("chart", "render phase", [2, 1, 3]);
  assert.equal(stats.mean_ns, 2e6);
  assert.equal(stats.median_ns, 2e6);
  assert.equal(stats.total_time, 0.006);
  assert.equal(stats.rounds, 3);
  assert.throws(() => benchmark("chart", "render phase", [NaN]));
});

test("compare only compatible runs and preserve missing instruction counters", () => {
  const report = {
    version: 1, commit: "123", platform: "linux-x64", cpu: "A", rounds: 1,
    bundles: { core: { eager: { bytes: 100 }, lazy: { bytes: 0 }, css: { bytes: 0 } } },
    browser: { chromium: "123", results: { chart: {
      renderMs: [1], samples: [{ intervals: [16, 30], cpuMs: 42, instructions: null }],
    } } },
  };
  const base = structuredClone(report);
  base.bundles.core.eager.bytes = 95;
  base.browser.results.chart.samples[0].cpuMs = 38;
  assert.match(summary(report), /no matching baseline/);
  assert.match(summary(report, base), /42 \(\+4\) \| n\/a/);
  const upgraded = structuredClone(report);
  upgraded.version = 2;
  upgraded.browser.results.chart.renderTotalsMs = [6, 100, 3];
  const migrated = summary(upgraded, base);
  assert.match(migrated, /100 \(\+5\)/);
  assert.match(migrated, /chart \| 6 \| 1 \| 30/);
  assert.doesNotMatch(migrated, /42 \(\+4\)/);
  base.cpu = "B";
  const text = summary(report, base);
  assert.match(text, /100 \(\+5\)/);
  assert.match(text, /Browser deltas hidden/);
  assert.doesNotMatch(text, /42 \(\+4\)/);
});

test("retention compares post-GC empty roots and tolerates older reports", () => {
  const counters = (heap, nodes) => unmountedCounters({
    JSHeapUsedSize: heap, Nodes: nodes, JSEventListeners: 4, Documents: 1,
  });
  assert.throws(() => unmountedCounters({ JSHeapUsedSize: 123 }));
  const report = {
    version: 1, commit: "123", platform: "linux-x64", cpu: "A", rounds: 2, bundles: {},
    browser: { chromium: "123", results: { button: {
      renderMs: [1], samples: [{ intervals: [16], heapDelta: 800 }, { intervals: [17], heapDelta: 900 }],
      unmounted: [counters(100, 10), counters(180, 12), counters(130, 9)],
    } } },
  };
  const base = structuredClone(report);
  base.browser.results.button.unmounted[2] = counters(120, 10);
  assert.match(summary(report, base), /button \| 30 \(\+10\) \| -1 \(-1\) \| 0 \| 0/);
  base.rounds = 1;
  assert.doesNotMatch(summary(report, base), /30 \(\+10\)/);
  base.rounds = 2;
  delete base.browser.results.button.unmounted;
  assert.match(summary(report, base), /button \| 30 \| -1 \| 0 \| 0/);
  assert.doesNotMatch(summary(base), /retention after unmount/);
});

test("missing perf yields an unavailable counter", async t => {
  const path = process.env.PATH;
  t.after(() => { process.env.PATH = path; });
  process.env.PATH = "/nonexistent";
  const stop = await startCounter(process.pid);
  assert.equal(await stop(), null);
});

test("every shipped Tier 1 family has its own benchmark identity", async () => {
  const inventory = await readFile(new URL("../../../COMPONENTS.md", import.meta.url), "utf8");
  const tier = inventory.split("## Tier 1 ")[1].split("## Tier 2 ")[0];
  const names = tier.split("\n").filter(line => line.includes("**done**"))
    .flatMap(line => [...line.split("|")[1].matchAll(/`(\w+)`/g)].map(match => match[1]))
    .filter(name => name !== "Drawer"); // Alias for Sheet in the inventory.
  const expected = names.map(name => name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase());
  assert.deepEqual(primitives.toSorted(), expected.toSorted());
  const uris = primitives.map(name => benchmark(name, "render phase", [1]).uri);
  assert.equal(new Set(uris).size, primitives.length);
  assert.ok(uris.every(uri => uri.startsWith("apps/benchmark/src/primitives.tsx::")));
});

test("retry a missed renderer marker once and never guess a thread ID", async () => {
  const session = new EventEmitter();
  let probes = 0;
  session.send = async method => {
    if (method !== "Tracing.end") return;
    if (++probes === 2) session.emit("Tracing.dataCollected", { value: [{ name: "eld:renderer", tid: 42 }] });
    session.emit("Tracing.tracingComplete");
  };
  const page = { evaluate: async () => {} };
  assert.equal(await rendererThread(page, session), 42);
  assert.equal(probes, 2);
  assert.equal(await rendererThread(page, session), null);
  assert.equal(probes, 4);
  assert.equal(session.listenerCount("Tracing.dataCollected"), 0);
});
