import { expect, it, vi } from "vitest";
import { diagnostics, labels as findingLabels } from "../stories/fixtures/findings";
import { compilerFiles } from "../stories/fixtures/coverage";
import { appPrefixes, bundledMaps, bundledTrace, finishedRun, nodeTrace, polyglotException, runningRun } from "../stories/fixtures/test-run";
import { fromComponentJson } from "./index";
import { roundTrip } from "./test-helpers";

const bindings = { inspect: vi.fn(), back: vi.fn() };

it("distinguishes absent, clean and partial analysis reports with linked locations", () => {
  const base = { labels: findingLabels, onSelect: bindings.inspect };
  roundTrip("AnalysisFindings", { ...base, findings: null }, bindings);
  roundTrip("AnalysisFindings", { ...base, findings: [], total: 0, partial: false, selectedId: null }, bindings);
  const report = roundTrip("AnalysisFindings", {
    ...base, findings: diagnostics, selectedId: diagnostics[0]!.id, partial: true,
  }, bindings);
  report.onSelect(report.findings![0]!.id);
  expect(bindings.inspect).toHaveBeenCalledWith("port-type");
});

it("keeps an observed zero and its interval separate from an unmeasured benchmark run", () => {
  const environment = { platform: "Linux arm64", toolchain: "GraalVM 25" };
  roundTrip("BenchmarkRegression", {
    label: "Startup", unit: "ms", better: "lower", command: "bun run bench", rangeHref: "#a...b",
    baseline: { ...environment, revision: "a", count: 3, value: 0, interval: [0, 0.25], samplesHref: "#a" },
    candidate: { ...environment, revision: "b", count: 0, value: null },
    labels: {
      lower: "Lower", higher: "Higher", interval: "Range", missing: "Missing",
      platform: "Different machines", toolchain: "Different toolchains", overlap: "Overlap",
      uncertain: "Uncertain", samples: "Samples", reproduce: "Reproduce",
    },
  });
});

it("preserves executable counts, empty files, missing coverage and a cleared selection", () => {
  const empty = { path: "empty.ts", covered: 0, total: 0 };
  const missing = { path: "missing.ts", covered: null, total: null };
  roundTrip("CoverageMeter", { label: "No hits", covered: 0, total: 6 });
  roundTrip("CoverageMeter", { label: "Tiered", covered: 3, total: 6, thresholds: { low: 0.5, high: 0.8 } });
  roundTrip("CoverageMeter", { label: "No data", covered: null, total: null });
  roundTrip("CoverageSummary", { label: "Coverage", thresholds: { low: 0.5, high: 0.8 }, metrics: [{ label: "Lines", covered: 184, total: 200 }, { label: "Branches", covered: null, total: null, thresholds: { low: 0.4, high: 0.7 } }] });
  const report = { label: "Compiler", files: [...compilerFiles, empty, missing] };
  roundTrip("CoverageTreemap", report);
  roundTrip("CoverageTreemap", { ...report, selectedPath: null, onSelect: bindings.inspect }, bindings);
});

it("keeps optional prompts and reversal separate from the installation sequence", () => {
  roundTrip("InstallInstructions", {
    name: "@example/tools", version: "2.0", directory: "demo app", syncKey: "manager",
    recipes: [{
      manager: "bun", prerequisites: "Install Bun", lockfile: "bun.lock",
      steps: [
        { label: "Install", command: "bun add '{{name}}@{{version}}'" },
        { label: "Import", command: "import '{{name}}';", prompt: "" },
      ],
      removal: { label: "Remove", command: "bun remove '{{name}}'" },
    }],
  });
});

it("keeps a zero sample, zero limit and missing sparkline slots distinct", () => {
  const base = {
    label: "Requests", unit: "GETs", now: 0, staleAfter: 1000,
    labels: {
      active: "Reading", idle: "Idle", delayed: "Delayed", stale: "Stale",
      disconnected: "Disconnected", missing: "Missing", lastKnown: "Last known",
    },
  };
  roundTrip("MetricReadout", { ...base, state: "disconnected", sample: null });
  roundTrip("MetricReadout", {
    ...base, state: "active", sample: { value: 0, at: 0 }, limit: 0,
    trend: { values: [1, null, 0], label: "Requests fell to zero", reference: 0 },
  });
  roundTrip("MetricReadout", {
    ...base, state: "active", sample: { value: 1, at: 0 }, status: "exceptions", change: "Down 1",
    formatTime: bindings.inspect, trend: { values: [2, 1], label: "Requests fell", tone: "regressed" },
  }, bindings);
  roundTrip("ChangeIndicator", { direction: "down", tone: "improved", amount: "12%", label: "Down 12 percent", since: "since v1" });
});

const source = {
  path: "import.js", revision: "abc123", code: "assert(false);", startLine: 31, lang: "js",
  marks: [{ id: "assertion", label: "Assertion", start: 31, end: 31, severity: "error" as const }],
  activeId: "assertion",
};

it("keeps source evidence, mark IDs and host slots separate from the originating report", () => {
  const grid = <button>Results</button>;
  const base = { onBack: bindings.back, onSelect: bindings.inspect };
  const view = roundTrip("SourceInspector", { ...base, inspection: null, children: grid }, { ...bindings, grid });
  expect(view.children).toBe(grid);
  roundTrip("SourceInspector", {
    ...base, backLabel: "Back to results", id: "source",
    inspection: {
      ...source, origin: "Failed in strict mode",
      insights: { coverage: { 31: { hits: 0 } }, profile: { total: 0, lines: {} }, trace: [] },
    },
  }, bindings);
  roundTrip("SourceInspector", {
    ...base, inspection: { ...source, origin: null, revision: null, code: "" },
  }, bindings);
});

const strict = { id: "import.js/strict", label: "import.js", detail: "strict", outcome: "failed" as const };
const loose = { ...strict, id: "import.js/default", detail: "default", outcome: "unreported" as const };

it("retains distinct observations sharing a file label and controlled or local grid selection", () => {
  const base = { label: "Import assertions", results: [strict, loose] };
  roundTrip("TestGrid", base);
  roundTrip("TestGrid", { ...base, selectedId: null, initialFilter: "failed", onSelect: bindings.inspect }, bindings);
  roundTrip("TestGrid", { ...base, selectedId: strict.id });
});

it("retains a failed original even when its retry passed", () => {
  const base = {
    labels: { back: "Back", expected: "Expected", actual: "Actual", attempts: "Attempts" },
    onBack: bindings.back,
  };
  const observation = {
    runId: "build/abc123", runLabel: "Build 1", result: strict, sourceHref: "#L31", source,
    original: { id: "recorded", label: "Original", expected: "false", actual: "true", log: "" },
  };
  roundTrip("FailureInspector", { ...base, observation: null }, bindings);
  roundTrip("FailureInspector", { ...base, observation: { ...observation, retries: [] } }, bindings);
  roundTrip("FailureInspector", {
    ...base, observation: { ...observation, retries: [{ id: "retry", label: "Retry", outcome: "passed" }] },
  }, bindings);
});

it("carries raw and structured stack traces, including Elide's cause chain", () => {
  roundTrip("StackTrace", { text: nodeTrace, appPrefixes });
  roundTrip("StackTrace", { exception: polyglotException });
  roundTrip("StackTrace", { text: bundledTrace, sourceMaps: bundledMaps });
  roundTrip("StackTrace", { exception: { message: "Error: outer", stack: [], causedBy: { message: "Error: inner", stack: [{ function: "f", file: "a.py", line: 3, isGuest: true, language: "python" }] } } });
});

it("keeps a test run's order, pending and running tests, failures and replay timing", () => {
  const base = { title: "Unit tests", project: "elide-compiler", environment: ["bun 1.4.4", "linux x64"] };
  roundTrip("TestReport", { ...base, state: "waiting", tests: [] });
  roundTrip("TestReport", { ...base, state: "running", tests: runningRun, elapsedMs: 4000 });
  roundTrip("TestReport", { ...base, state: "finished", tests: finishedRun, elapsedMs: 406, startedAt: "2026-12-16T14:02:00Z", appPrefixes, sourceMaps: bundledMaps });
  roundTrip("TestReport", { ...base, state: "finished", tests: finishedRun, layout: "tile" });
});

it("rejects missing required report inputs at the exact field", () => {
  expect(() => fromComponentJson("SourceInspector", { inspection: {} })).toThrow("SourceInspector.inspection.origin");
  expect(() => fromComponentJson("TestGrid", { initialFilter: "TEST_OUTCOME_UNSPECIFIED" })).toThrow("TestGrid.initialFilter");
});

it("carries the precise value and leaves abbreviated wording to the renderer", () => {
  roundTrip("SummaryNumber", { value: 24101.25, unit: "ms", embedded: true });
  roundTrip("SummaryNumber", { value: 0, exact: false });
  roundTrip("NumberCard", { label: "Samples", value: null });
  roundTrip("NumberCard", { label: "Latency", value: 12345, exact: true, unit: "ms" });
});
