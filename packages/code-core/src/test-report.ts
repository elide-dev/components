export const outcomes = ["passed", "failed", "errored", "skipped", "unreported"] as const;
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
