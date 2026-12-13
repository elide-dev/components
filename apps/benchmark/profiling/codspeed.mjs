// Feed real elapsed durations to the same walltime writer used by CodSpeed's
// Node integrations. Instructions, CPU and memory have different units.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { calculateQuantiles, msToNs, writeWalltimeResults } from "@codspeed/core";
import { primitives } from "../src/primitive-names.ts";

export function benchmark(scenario, metric, milliseconds) {
  assert.ok(milliseconds.length > 0 && milliseconds.every(ms => Number.isFinite(ms) && ms >= 0));
  const sortedTimesNs = milliseconds.map(ms => Math.round(msToNs(ms))).sort((a, b) => a - b);
  const rounds = sortedTimesNs.length;
  const sum = sortedTimesNs.reduce((total, ns) => total + ns, 0);
  const meanNs = sum / rounds;
  const stdevNs = Math.sqrt(sortedTimesNs.reduce((total, ns) => total + (ns - meanNs) ** 2, 0) / rounds);
  const name = scenario + " " + metric;
  const source = primitives.includes(scenario) ? "src/primitives.tsx" : "profiling/" + scenario + ".js";
  return {
    name, uri: "apps/benchmark/" + source + "::" + name,
    config: { warmup_time_ns: null, min_round_time_ns: null, max_rounds: rounds, max_time_ns: null },
    stats: {
      min_ns: sortedTimesNs[0], max_ns: sortedTimesNs.at(-1), mean_ns: meanNs, stdev_ns: stdevNs,
      ...calculateQuantiles({ meanNs, stdevNs, sortedTimesNs }),
      rounds, total_time: sum / 1e9, iter_per_round: 1, warmup_iters: 0,
    },
  };
}

// CodSpeed can compare the fastest sample. Keep a full interaction together
// so idle frames between updates cannot win by themselves.
export function browserBenchmarks({ version, browser, cpu, platform, rounds }) {
  assert.equal(version, 2, "Expected per-interaction measurements");
  assert.ok(cpu && platform && browser.chromium, "Missing browser environment");
  const environment = [platform, cpu.trim().replace(/\s+/g, " "), "Chromium " + browser.chromium].join(", ");
  return Object.entries(browser.results).flatMap(([scenario, { renderTotalsMs, samples }]) => {
    assert.equal(samples.length, rounds);
    const frameSpans = samples.map(({ intervals }) => {
      assert.ok(intervals.length && intervals.every(ms => Number.isFinite(ms) && ms >= 0));
      return intervals.reduce((total, ms) => total + ms, 0);
    });
    return [
      benchmark(scenario, "render total [" + environment + "]", renderTotalsMs),
      benchmark(scenario, "frame span [" + environment + "]", frameSpans),
    ];
  });
}

if (import.meta.main) {
  assert.ok(process.env.CODSPEED_PROFILE_FOLDER, "Run under CodSpeed walltime");
  const report = JSON.parse(await readFile(new URL("../.profiles/report.json", import.meta.url)));
  writeWalltimeResults(browserBenchmarks(report));
}
