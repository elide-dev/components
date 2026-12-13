import type { BenchmarkRaceProps } from "../../components/benchmark-race";
import type { PackageCoordinateProps } from "../../components/package-coordinate";
import type { BinaryFootprintTreemapProps } from "../../components/binary-footprint-treemap";
import type { TestHistoryMatrixProps } from "../../components/test-history-matrix";
import type { TraceWaterfallProps } from "../../components/trace-waterfall";

// https://elide.help/docs/benchmarks#http-serving · 2026-10-15
export const serving: BenchmarkRaceProps = {
  row: { label: "Single-context HTTP serving", baseline: 123519, candidate: 635510 },
  baselineLabel: "Node.js 24.22.0", candidateLabel: "Elide 1.6.0", unit: "req/s",
  duration: 10, batchSize: 100, slowdown: 1000, poster: 2.4,
  legend: "Completed batches · {batch} responses per dot · 1 ms per playback second",
  notes: "wrk · 12 threads, 256 connections · 10 s after a 5 s warmup · October 15, 2026",
};

export const gson: PackageCoordinateProps = {
  coordinate: "com.google.code.gson:gson:2.13.1",
  purl: "pkg:maven/com.google.code.gson/gson@2.13.1",
  registry: "Maven Central", namespace: "com.google.code.gson", version: "2.13.1",
  requested: "[2.13,2.14)", resolved: "gson-2.13.1.jar",
  labels: {
    registry: "Registry", namespace: "Namespace", version: "Version", qualifiers: "Qualifiers",
    subpath: "Subpath", requested: "Requested", resolved: "Resolved", aliases: "Aliases",
    integrity: "Integrity", unknown: "Unknown", copy: "Copy PURL",
  },
  links: [
    { label: "Manifest", href: "https://repo.maven.apache.org/maven2/com/google/code/gson/gson/2.13.1/gson-2.13.1.pom" },
    { label: "API", href: "https://javadoc.io/doc/com.google.code.gson/gson/2.13.1/" },
  ],
};

export const scoped: PackageCoordinateProps = {
  ...gson, coordinate: "@example/build-report-renderer-for-continuous-integration@1.2.3",
  purl: "pkg:npm/%40example/build-report-renderer-for-continuous-integration@1.2.3?repository_url=https%3A%2F%2Fregistry.example.org#dist/browser",
  registry: "registry.example.org", namespace: "@example", version: "1.2.3",
  qualifiers: "repository_url=https%3A%2F%2Fregistry.example.org", subpath: "dist/browser",
  requested: "^1.2.0", resolved: "report-renderer-1.2.3.tgz", aliases: ["report-ui", "renderer"],
  integrity: "sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  links: [{ label: "Lock entry", href: "#lock" }, { label: "SBOM", href: "#sbom" }],
};

export const history: TestHistoryMatrixProps = {
  runs: ["810", "811", "812", "813"].map(id => ({ id, label: "#" + id })),
  cases: [
    { id: "import:strict", label: "import.js · strict", observations: [
      { runId: "810", runLabel: "#810", durationMs: 12, result: { id: "strict-810", label: "import.js · strict", outcome: "passed" },
        original: { id: "1", label: "First run" } },
      { runId: "811", runLabel: "#811", durationMs: 46, result: { id: "strict-811", label: "import.js · strict", outcome: "failed" },
        original: { id: "1", label: "First run", log: "Timed out after 45 ms", logLink: { label: "Original log", href: "#strict-811-1" } },
        retries: [{ id: "2", label: "Retry", outcome: "passed", log: "Import succeeded", logLink: { label: "Retry log", href: "#strict-811-2" } }],
        source: { path: "import.js", revision: "87ab431", code: "await import('./module.js');",
          marks: [{ id: "load", label: "Load module", start: 1, end: 1 }], activeId: "load" } },
      { runId: "813", runLabel: "#813", result: { id: "strict-813", label: "import.js · strict", outcome: "skipped" },
        original: { id: "1", label: "First run" } },
    ] },
    { id: "import:default", label: "import.js · default", observations: [
      { runId: "811", runLabel: "#811", durationMs: 0, result: { id: "default-811", label: "import.js · default", outcome: "errored" },
        original: { id: "1", label: "First run", log: "Missing module" } },
      { runId: "812", runLabel: "#812", durationMs: 18, result: { id: "default-812", label: "import.js · default", outcome: "passed" },
        original: { id: "1", label: "First run" } },
      { runId: "813", runLabel: "#813", result: { id: "default-813", label: "import.js · default", outcome: "unreported" },
        original: { id: "1", label: "First run" } },
    ] },
  ],
  labels: { outcome: "Outcome", timing: "Duration", runs: "Runs", cases: "Cases", absent: "Absent", flake: "Flake rate",
    inspect: "Inspect attempts", policy: "Flake rate counts failures or errors followed by a passing retry across all runs. Skipped, unreported and absent results are excluded." },
  inspectorLabels: { back: "Back to history", attempts: "Attempts", expected: "Expected", actual: "Actual" },
};

export const request: TraceWaterfallProps = {
  endMs: 120,
  spans: [
    { id: "a1", label: "GET /reports", startMs: 0, durationMs: 120, logIds: [] },
    { id: "b2", parentId: "a1", label: "Resolve user", startMs: 4, durationMs: 25, logIds: [] },
    { id: "c3", parentId: "a1", label: "Read cache", startMs: 12, durationMs: 72, logIds: ["cache-12", "evicted"] },
    { id: "d4", parentId: "c3", label: "Cache miss", startMs: 15, durationMs: 0, logIds: ["cache-12"] },
    { id: "e5", parentId: "c3", label: "SELECT reports", startMs: 16, durationMs: 64, logIds: ["db-34"] },
    { id: "f6", parentId: "a1", label: "Write response", startMs: 89, durationMs: 31, logIds: [] },
  ],
  logs: [{ id: "cache-12", message: "Report expired" }, { id: "db-34", message: "Returned 12 rows" }],
  labels: { start: "Start", duration: "Duration", incomplete: "Unfinished", logs: "Logs", missing: "No log available",
    zoom: "Zoom to span", reset: "Full capture", expand: "Expand", collapse: "Collapse" },
};

export const imageSize: BinaryFootprintTreemapProps = {
  label: "Build 813", previousLabel: "Build 812",
  labels: { disk: "On disk", compressed: "Compressed", transferred: "Transferred", added: "Added", removed: "Removed", unknown: "Unavailable" },
  entries: [
    { path: "org.example/Parser/parse()", current: { disk: 6144, compressed: 2048, transferred: 1800 }, previous: { disk: 4096, compressed: 1620 } },
    { path: "org.example/Parser/token()", current: { disk: 2048, compressed: 720, transferred: 620 }, previous: { disk: 3072, compressed: 1120 } },
    { path: "org.example/Emitter/write()", current: { disk: 1024, compressed: 310, transferred: 256 } },
    { path: "java.base/String/indexOf()", current: { disk: 4096, compressed: 1300 }, previous: { disk: 4096, compressed: 1300 } },
    { path: "legacy/Tokenizer/read()", previous: { disk: 512, compressed: 192 } },
    { path: "Unattributed", current: { disk: 1, compressed: 0, transferred: 0 }, previous: { disk: 1, compressed: 0 } },
  ],
};
