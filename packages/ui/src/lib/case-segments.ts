import { caseRank, caseState, type CaseState, type TestCase } from "@elide-dev/code-core/test-report";

/** Cases past which neighbouring segments of the same colour merge. */
const CASE_SEGMENTS = 150;
/** Overview order: a case sorts by its worst result, pending with unreported. */
const caseOrder = caseRank;

export interface CaseSegment { group: string; cases: number; tests: number; state: CaseState; failing: number }

/** One segment per case, in the overview's order, coloured by the case's worst result. */
export function caseSegments(tests: readonly TestCase[], locale?: string): CaseSegment[] {
  const groups = new Map<string, Record<CaseState, number>>();
  for (const test of tests) {
    let counts = groups.get(test.file);
    if (!counts) groups.set(test.file, counts = { passed: 0, failed: 0, errored: 0, skipped: 0, unreported: 0, running: 0, pending: 0 });
    counts[caseState(test)]++;
  }
  const rows = [...groups].map(([group, counts]) => {
    const tests = Object.values(counts).reduce((a, b) => a + b, 0);
    const state: CaseState = counts.errored ? "errored" : counts.failed ? "failed"
      : counts.running || (counts.pending && counts.pending < tests) ? "running" : counts.pending ? "pending"
      : counts.passed ? "passed" : counts.unreported ? "unreported" : "skipped";
    const worst = (Object.keys(caseOrder) as CaseState[]).filter(key => counts[key]).reduce((a, b) => caseOrder[a] <= caseOrder[b] ? a : b);
    return { group, cases: 1, tests, state, failing: counts.errored || counts.failed ? 1 : 0, order: caseOrder[worst] };
  }).sort((a, b) => a.order - b.order || a.group.localeCompare(b.group, locale));
  const segments: CaseSegment[] = rows.map(({ group, cases, tests, state, failing }) => ({ group, cases, tests, state, failing }));
  if (segments.length <= CASE_SEGMENTS) return segments;
  const merged: CaseSegment[] = [];
  for (const segment of segments) {
    const last = merged.at(-1);
    if (last && last.state === segment.state) Object.assign(last, { cases: last.cases + segment.cases, tests: last.tests + segment.tests, failing: last.failing + segment.failing });
    else merged.push({ ...segment });
  }
  return merged;
}
