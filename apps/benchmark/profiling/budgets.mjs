import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { scenarios } from "./browser.mjs";
import { rounds } from "./gate-metrics.mjs";
import interactions from "./interaction-limits.json" with { type: "json" };
import catalog from "./catalog-limits.json" with { type: "json" };

const pick = (values, percentile) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * percentile) - 1];

// Two kinds of budget. Counts, sizes and post-GC heap repeat run to run and fail the build. Times stretch whenever
// something else holds the shared runner, so on their own they only warn: a busy machine is not a regression.
export const warnings = [];
function warn(message) {
  warnings.push(message);
  console.log("::warning title=Timing budget::" + message);
}

function measured(name, values, limit, percentile) {
  assert.ok(values.length && values.every(Number.isFinite), name + " missing counter");
  assert.ok(Number.isFinite(limit), name + " missing limit");
  return pick(values, percentile);
}

function check(name, values, limit, percentile = 0.75) {
  const value = measured(name, values, limit, percentile);
  assert.ok(value <= limit, name + " measured " + value.toFixed(2) + " exceeds " + limit);
}

function timing(name, values, limit, percentile = 0.75) {
  const value = measured(name, values, limit, percentile);
  if (value > limit) warn(name + " measured " + value.toFixed(2) + " exceeds " + limit);
}

// Allocation comes from one sampling pass, which wanders by tens of KiB: warn inside that spread, fail beyond it.
function sampled(name, value, limit) {
  const spread = Math.max(limit / 4, 64);
  const kib = measured(name, [value], limit, 1);
  assert.ok(kib <= limit + spread, name + " measured " + kib.toFixed(2) + " exceeds " + limit + " by more than sampling spread");
  if (kib > limit) warn(name + " measured " + kib.toFixed(2) + " exceeds " + limit + ", within sampling spread");
}

// CPU over budget is a regression only when the work grew with it: the instructions retired don't stretch on a busy
// runner. Over budget with the same work as main, or without counters to tell, it warns.
export const workGrowth = 1.1;
function checkCpu(name, samples, limit, reference) {
  const time = measured(name + " cpuMs", samples.map(s => s.cpuMs), limit, 0.75);
  if (time <= limit) return;
  const counts = samples.map(s => s.instructions);
  const base = reference?.samples?.map(s => s.instructions);
  const over = name + " cpuMs measured " + time.toFixed(2) + " exceeds " + limit;
  if (!counts.every(Number.isFinite) || !base?.length || !base.every(Number.isFinite)) return warn(over + " (no instruction counts to tell why)");
  const work = pick(counts, 0.75);
  const main = pick(base, 0.5);
  assert.ok(work <= main * workGrowth, over + ", and its " + (work / 1e6).toFixed(0) + "M instructions grew " +
    ((work / main - 1) * 100).toFixed(0) + "% over main's " + (main / 1e6).toFixed(0) + "M");
  warn(over + " doing main's work (" + (work / 1e6).toFixed(0) + "M instructions against " + (main / 1e6).toFixed(0) + "M)");
}

export function checkSSR(name, samples) {
  assert.equal(samples.length, rounds);
  check(name + " SSR bytes", samples, interactions[name]?.ssrBytes);
}

function cadence(name, samples, frames) {
  assert.equal(samples.length, rounds);
  const periods = samples.map(({ intervals }) => {
    assert.equal(intervals.length, frames, name + " incomplete updates");
    assert.ok(intervals.every(ms => Number.isFinite(ms) && ms > 0));
    return Math.max(...intervals);
  });
  // At 60 Hz these short sequences cannot afford even one missed refresh.
  timing(name + " slowest frame (ms)", periods, 1000 / 60 / 0.99, 0.5);
}

export function checkInteractions(results, baseline = {}) {
  assert.deepEqual(Object.keys(results).sort(), Object.keys(scenarios).sort());
  for (const [name, { samples, renderMs, unmounted }] of Object.entries(results)) {
    const limits = interactions[name];
    assert.equal(samples.length, rounds);
    checkCpu(name, samples, limits?.cpuMs, baseline[name]);
    for (const key of ["heapBytes", "heapDelta"]) {
      check(name + " " + key, samples.map(s => s[key]), limits?.[key]);
    }
    timing(name + " render p95", renderMs, 8, 0.95);
    if (scenarios[name].page !== "primitives") continue;
    cadence(name, samples, scenarios[name].frames);
    assert.equal(unmounted.length, rounds + 1);
    for (const key of ["heapBytes", "nodes", "listeners", "documents"]) {
      check(name + " retained " + key, [unmounted.at(-1)[key] - unmounted[0][key]], key === "heapBytes" ? 512 * 1024 : 0);
    }
  }
}

export function checkCatalog(manifest, results, limits = catalog) {
  const covered = new Set();
  assert.deepEqual(Object.keys(results).sort(), Object.keys(limits).sort(), "Catalog fixtures and budgets differ");
  for (const [name, { mounted, samples, retained, allocated }] of Object.entries(results)) {
    assert.ok(mounted.length, "No components exercised by " + name);
    for (const key of mounted) covered.add(key);
    const limit = limits[name];
    cadence(name, samples, 6);
    timing(name + " CPU ms", samples.map(s => s.cpuMs), limit.cpuMs);
    check(name + " heap KiB", samples.map(s => s.heapBytes / 1024), limit.heapKiB);
    assert.ok(allocated > 0, name + " missing allocation sample");
    sampled(name + " allocated KiB", allocated / 1024, limit.allocatedKiB);
    for (const key of ["Nodes", "JSEventListeners", "Documents"]) check(name + " retained " + key, [retained[key]], 0);
    check(name + " retained heap KiB", [retained.JSHeapUsedSize / 1024], 768);
  }
  const expected = [...manifest.components.map(c => c.name), ...Object.keys(manifest.elements)];
  assert.ok(expected.length);
  const missing = expected.filter(name => !covered.has(name));
  assert.equal(missing.length, 0, "Missing measured components: " + missing.join(", "));
  return expected.length;
}

if (import.meta.main) {
  const report = JSON.parse(await readFile(".profiles/report.json"));
  const main = process.env.PERF_BASELINE ? JSON.parse(await readFile(process.env.PERF_BASELINE)) : null;
  // Instruction throughput only carries over between runs on the same processor.
  checkInteractions(report.browser.results, main?.cpu === report.cpu ? main.browser.results : {});
}
