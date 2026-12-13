import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { browserMetrics } from "./browser.mjs";
import { bundles } from "./bundles.mjs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const percentile = (values, p) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * p) - 1];

function median(values) {
  if (!values?.length || !values.every(Number.isFinite)) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function metrics({ renderMs, renderTotalsMs, samples }) {
  const intervals = samples.flatMap(sample => sample.intervals);
  const typical = key => median(samples.map(s => s[key]));
  const instructions = typical("instructions");
  const counts = samples.map(s => s.instructions);
  const spread = instructions ? 100 * (Math.max(...counts) - Math.min(...counts)) / instructions : null;
  return [
    median(renderTotalsMs), percentile(renderMs, 0.95), percentile(intervals, 0.95),
    intervals.filter(ms => ms > 25).length / intervals.length * 100,
    typical("cpuMs"), instructions, spread, typical("heapBytes"), typical("heapDelta"),
  ];
}

function cell(value, base) {
  if (!Number.isFinite(value)) return "n/a";
  const display = value.toLocaleString("en-US", { maximumFractionDigits: 3 });
  if (!Number.isFinite(base) || value === base) return display;
  const diff = (value - base).toLocaleString("en-US", { maximumFractionDigits: 3, signDisplay: "always" });
  return display + " (" + diff + ")";
}

export function summary(report, baseline) {
  const { browser, commit, dirty, cpu, platform, rounds } = report;
  // Version 2 changes the render window, but keeps the version 1 bundle format.
  const base = baseline?.version === report.version || (report.version === 2 && baseline?.version === 1)
    ? baseline : undefined;
  const comparable = base && base.version === report.version && cpu === base.cpu && platform === base.platform &&
    browser.chromium === base.browser.chromium && rounds === base.rounds;
  const lines = [
    "## Component performance",
    "",
    commit.slice(0, 10) + (dirty ? " (modified)" : "") +
      (base ? " · absolute changes from " + base.commit.slice(0, 10) + " in parentheses" : " · no matching baseline"),
    "",
    "### Production consumer sizes in bytes",
    "",
    "| Entry | Response | Minified | gzip | Brotli |",
    "| --- | --- | ---: | ---: | ---: |",
  ];
  for (const [name, sizes] of Object.entries(report.bundles)) {
    for (const [key, label] of [["eager", "Initial JS"], ["lazy", "Async JS"], ["css", "CSS"]]) {
      const previous = base?.bundles[name]?.[key];
      if (!sizes[key].bytes && !previous?.bytes) continue;
      const values = ["bytes", "gzip", "brotli"].map(unit => cell(sizes[key][unit], previous?.[unit]));
      lines.push("| " + [name, label, ...values].join(" | ") + " |");
    }
  }
  lines.push("", "### Chromium " + browser.chromium + " · " + platform + " · " + cpu, "",
    "Render total is the median sum of complete render phases per trace. Phase and frame times are p95.",
    "CPU, instructions and post-GC JS heap are medians of " + rounds + " runs.",
    "Instruction spread is the range as a percentage of the median." + (base && !comparable ? " Browser deltas hidden because environments or measurement versions differ." : ""),
    "",
    "| Scenario | Render total ms | Phase ms | Frame ms | Frames >25 ms (%) | CPU ms | Instructions | Spread (%) | Heap B | Heap change B |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const [name, data] of Object.entries(browser.results)) {
    const old = comparable && base.browser.results[name];
    const prior = old ? metrics(old) : [];
    lines.push("| " + [name, ...metrics(data).map((n, i) => cell(n, prior[i]))].join(" | ") + " |");
  }
  const primitives = Object.entries(browser.results).filter(([, data]) => data.unmounted);
  if (primitives.length) {
    lines.push("", "### Chromium retention after unmount", "",
      "Post-GC changes from the warmed empty root across " + rounds + " measured " + (rounds === 1 ? "cycle." : "cycles."),
      "",
      "| Primitive | Heap change B | DOM nodes | Event listeners | Documents |",
      "| --- | ---: | ---: | ---: | ---: |");
    for (const [name, { unmounted }] of primitives) {
      const previous = comparable ? base.browser.results[name]?.unmounted : undefined;
      const changes = ["heapBytes", "nodes", "listeners", "documents"].map(key => {
        const delta = points => points.at(-1)[key] - points[0][key];
        return cell(delta(unmounted), previous && delta(previous));
      });
      lines.push("| " + [name, ...changes].join(" | ") + " |");
    }
  }
  if (report.elapsedMs) {
    const seconds = ms => (ms / 1000).toFixed(1) + " s";
    lines.push("", "Bundles " + seconds(report.bundleMs) + " · Chromium " +
      seconds(report.elapsedMs - report.bundleMs) + " · Total " + seconds(report.elapsedMs));
  }
  return lines.join("\n") + "\n";
}

if (import.meta.main) {
  const primitivesOnly = process.argv.includes("--primitives");
  const started = performance.now();
  const rounds = Number(process.env.PERF_ROUNDS ?? 7);
  assert.ok(Number.isSafeInteger(rounds) && rounds > 0, "PERF_ROUNDS must be a positive integer");
  const baseline = process.env.PERF_BASELINE ? JSON.parse(await readFile(process.env.PERF_BASELINE)) : null;
  const report = {
    version: 2, commit: git("rev-parse", "HEAD"), dirty: Boolean(git("status", "--porcelain")),
    date: new Date().toISOString(), cpu: cpus()[0].model, platform: process.platform + "-" + process.arch,
    node: process.version, rounds,
    bundles: await bundles(primitivesOnly),
    bundleMs: Math.round(performance.now() - started),
    browser: await browserMetrics(rounds, primitivesOnly),
    elapsedMs: Math.round(performance.now() - started),
  };
  await mkdir(".profiles", { recursive: true });
  await writeFile(".profiles/report.json", JSON.stringify(report, null, 2) + "\n");
  const markdown = summary(report, baseline);
  await writeFile(".profiles/summary.md", markdown);
  console.log(markdown);
}
