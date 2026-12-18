import type { ElideExceptionSummary } from "./stack-trace.js";
import type { TestOutputChunk } from "./test-output.js";

/**
 * Outcomes worst first. Every count line, bar, box, filter and legend reads in this order, left to right (mirrored
 * under RTL); `caseStates` and `caseRank` extend it to unfinished cases.
 */
export const outcomes = ["errored", "failed", "skipped", "unreported", "passed"] as const;
export type TestOutcome = typeof outcomes[number];

export interface TestResult {
  /** Unique observation key within this report, including mode and attempt if applicable. */
  id: string;
  label: string;
  outcome: TestOutcome;
  /** Optional formatted context, such as duration or shard. */
  detail?: string;
  /** Group adjacent rows under this label, repeating it at page boundaries. */
  group?: string;
  /** Not reached yet, as in a replay: drawn as an empty cell, not as a missing result. */
  pending?: boolean;
}

const pageSize = 64;
type Filter = TestOutcome | "all";
export interface TestViewer {
  filter: Filter;
  page: number;
  localId: string | null;
  cursor?: string;
}

export function testGroups(results: readonly TestResult[]) {
  const byOutcome: Record<TestOutcome, TestResult[]> = {
    passed: [], failed: [], errored: [], skipped: [], unreported: [],
  };
  for (const result of results) byOutcome[result.outcome].push(result);
  return { all: results, ...byOutcome };
}

type Groups = ReturnType<typeof testGroups>;

export function testViewer(groups: Groups, initial?: TestOutcome): TestViewer {
  return { filter: initial && groups[initial].length ? initial : "all", page: 0, localId: null };
}

export function testPage(groups: Groups, viewer: TestViewer, selectedId?: string | null) {
  const { filter, page, cursor } = viewer;
  const selected = selectedId === undefined ? viewer.localId : selectedId;
  const filtered = groups[filter];
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const current = Math.min(page, last);
  const start = current * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const active = visible.find(row => row.id === cursor) ?? visible.find(row => row.id === selected) ?? visible[0];
  const hiddenIndex = selected === null || visible.some(row => row.id === selected)
    ? -1 : groups.all.findIndex(row => row.id === selected);
  const filters = (["all", ...outcomes] as const).filter(key => key === "all" || groups[key].length || key === filter);
  return { selected, controlled: selectedId !== undefined, filtered, filters, last, current, start, visible, active, hiddenIndex };
}

export type TestIntent =
  | { kind: "filter"; filter: Filter }
  | { kind: "page"; delta: -1 | 1 }
  | { kind: "reveal" }
  | { kind: "select"; id: string }
  | { kind: "move"; from: string; to: "first" | "last" | -1 | 1 };

export function updateTestViewer(viewer: TestViewer, page: ReturnType<typeof testPage>, intent: TestIntent):
  { viewer: TestViewer; select?: string; focus?: string } {
  const { visible, selected, hiddenIndex, current, last } = page;
  switch (intent.kind) {
    case "filter":
      if (page.filters.includes(intent.filter)) return { viewer: { ...viewer, filter: intent.filter, page: 0 } };
      break;
    case "page":
      return { viewer: { ...viewer, page: Math.max(0, Math.min(last, current + intent.delta)) } };
    case "reveal":
      if (hiddenIndex >= 0 && selected !== null) {
        return { viewer: { ...viewer, filter: "all", page: Math.floor(hiddenIndex / pageSize), cursor: selected } };
      }
      break;
    case "select":
      if (visible.some(row => row.id === intent.id)) {
        const localId = page.controlled ? viewer.localId : intent.id;
        return { viewer: { ...viewer, localId, cursor: intent.id }, select: intent.id };
      }
      break;
    case "move": {
      const index = visible.findIndex(row => row.id === intent.from);
      if (index < 0) break;
      const next = intent.to === "first" ? 0 : intent.to === "last" ? visible.length - 1
        : (index + intent.to + visible.length) % visible.length;
      const focus = visible[next]!.id;
      return { viewer: { ...viewer, cursor: focus }, focus };
    }
  }
  return { viewer };
}

// Local test reports -----------------------------------------------------
//
// A run as it is generated and watched locally: tests arrive in collection
// order and keep it, so rows never move while results stream in. A test with
// no outcome has not finished; `running` marks the ones in progress.


export type TestRunState = "waiting" | "running" | "finished" | "stopped";

export interface TestFailure {
  /** Exception or assertion type, such as `AssertionError`. */
  type?: string;
  message: string;
  expected?: string;
  actual?: string;
  /** The runtime's stack trace, exactly as printed. */
  trace?: string;
  /** Elide's structured exception, used instead of parsing `trace`. */
  exception?: ElideExceptionSummary;
  /** Where the failure happened, repository-relative. */
  file?: string;
  line?: number;
}

export interface TestCase {
  /** Unique within the run. */
  id: string;
  name: string;
  /** Repository-relative test file, using forward slashes. */
  file: string;
  /** Enclosing suites, outermost first, such as `["grammar", "errors"]`. */
  suite?: readonly string[];
  /** Absent until the test finishes. */
  outcome?: TestOutcome;
  running?: boolean;
  durationMs?: number;
  /** When the test started, from the start of the run. Needed for replay. */
  startMs?: number;
  failure?: TestFailure;
  /** What the test wrote, in emission order; an embedded copy may leave lines out (see `TestOutputChunk.omitted`). */
  output?: readonly TestOutputChunk[] | undefined;
  /** The complete output, relative to the page. */
  outputHref?: string | undefined;
  /** The source language, as Elide names it. */
  language?: string | undefined;
  /** W3C trace context of the test's span, when the run was traced. Reserved: not yet produced. */
  traceId?: string | undefined;
  spanId?: string | undefined;
  /** When the test ended, on the clock of `startMs`. */
  endMs?: number | undefined;
  /** Further evidence: traces, profiles, logs, screenshots. Reserved: not yet produced. */
  attachments?: readonly TestAttachment[] | undefined;
}

export interface TestAttachment {
  kind: "trace" | "profile" | "stacks" | "log" | "screenshot" | "other";
  title: string;
  /** Relative to the page, or absent when `inline` holds it. */
  href?: string | undefined;
  inline?: string | undefined;
  mediaType?: string | undefined;
}

export type CaseState = TestOutcome | "running" | "pending";

/** `outcomes` with unfinished cases beside unreported ones: a case without a result needs no more attention than that. */
export const caseStates = ["errored", "failed", "skipped", "unreported", "running", "pending", "passed"] as const satisfies readonly CaseState[];

/** Sort key from `caseStates`: unreported, running and pending share a rank. */
export const caseRank: Record<CaseState, number> = { errored: 0, failed: 1, skipped: 2, unreported: 3, running: 3, pending: 3, passed: 4 };

export function caseState(test: TestCase): CaseState {
  return test.outcome ?? (test.running ? "running" : "pending");
}

export function runSummary(tests: readonly TestCase[]) {
  const counts: Record<CaseState, number> = { passed: 0, failed: 0, errored: 0, skipped: 0, unreported: 0, running: 0, pending: 0 };
  for (const test of tests) counts[caseState(test)]++;
  const done = tests.length - counts.running - counts.pending;
  const ran = counts.passed + counts.failed + counts.errored;
  return { total: tests.length, done, ran, counts, passRate: ran ? counts.passed / ran : null };
}

/** Floors to one decimal, so only a complete pass reads 100%. */
export function flooredPercent(fraction: number) {
  return fraction >= 1 ? 1 : Math.floor(fraction * 1000) / 1000;
}

export function testFiles(tests: readonly TestCase[]) {
  const files = new Map<string, TestCase[]>();
  for (const test of tests) {
    const list = files.get(test.file);
    if (list) list.push(test);
    else files.set(test.file, [test]);
  }
  return [...files].map(([file, cases]) => {
    const summary = runSummary(cases);
    const durationMs = cases.reduce((sum, test) => sum + (test.outcome ? test.durationMs ?? 0 : 0), 0);
    return { file, tests: cases, ...summary, started: summary.done > 0 || summary.counts.running > 0, durationMs };
  });
}

/** Failed and errored tests, in the order they finished. */
export function testFailures(tests: readonly TestCase[]) {
  return tests
    .map((test, index) => ({ test, index }))
    .filter(({ test }) => test.outcome === "failed" || test.outcome === "errored")
    .sort((a, b) => end(a.test, a.index) - end(b.test, b.index))
    .map(({ test }) => test);
}

function end(test: TestCase, index: number) {
  return test.startMs !== undefined ? test.startMs + (test.durationMs ?? 0) : index;
}

/** A finished run can be replayed when every test that ran reports when it started. */
export function canReplay(tests: readonly TestCase[]) {
  return tests.length > 0 && tests.every(test => test.outcome === "skipped" || (test.startMs !== undefined && test.outcome !== undefined));
}

export function replayDuration(tests: readonly TestCase[]) {
  return tests.reduce((longest, test, index) => Math.max(longest, end(test, index)), 0);
}

/** When each failure happened, for stepping between them. */
export function failureCues(tests: readonly TestCase[]) {
  return testFailures(tests).map(test => end(test, 0)).sort((a, b) => a - b);
}

/** The run as it stood `timeMs` after it started. Skipped tests resolve with their neighbours. */
export function replayAt(tests: readonly TestCase[], timeMs: number): TestCase[] {
  let previous = 0;
  return tests.map(test => {
    const start = test.startMs ?? previous;
    const finish = start + (test.durationMs ?? 0);
    previous = finish;
    const { outcome: _, running: __, ...rest } = test;
    if (timeMs >= finish && test.outcome) return { ...rest, outcome: test.outcome };
    if (timeMs >= start && test.outcome !== "skipped") return { ...rest, running: true };
    return rest;
  });
}

/**
 * Time left, from the pace so far. Null until a tenth of the tests and two
 * seconds have passed, when an estimate is still mostly noise.
 */
export function remainingMs(summary: { total: number; done: number }, elapsedMs: number) {
  if (summary.done < summary.total * 0.1 || elapsedMs < 2000 || summary.done === 0) return null;
  return (elapsedMs / summary.done) * (summary.total - summary.done);
}
