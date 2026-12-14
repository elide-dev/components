import { useState } from "react";
import { inspectedSource, updateInspection, type Inspection, type SourceTarget } from "@elide-dev/code-core/investigation";
import type { SourceInspection } from "../../components/source-inspector";

type Excerpt = Omit<SourceInspection, "activeId"> & SourceTarget;

/** SourceInspector handles local reveal and DOM focus restoration. The model
 * pins the origin, revision and active mark independently of report filters. */
export function useReportSource(reportId: string, sources: ReadonlyMap<string, Excerpt>) {
  const [current, setCurrent] = useState<Inspection | null>(null);
  const report = { reportId, sources };
  const source = inspectedSource(report, current);
  const inspection = source && current ? { ...source, activeId: current.activeId } : null;
  return {
    open(id: string) {
      const origin = { reportId, id };
      setCurrent(state => updateInspection(report, state, { kind: "open", origin }).inspection);
    },
    inspector: {
      inspection,
      onBack() {
        if (current) setCurrent(state => updateInspection(report, state, { kind: "back", origin: current }).inspection);
      },
      onSelect(markId: string) {
        if (current) setCurrent(state => updateInspection(report, state, { kind: "mark", origin: current, markId }).inspection);
      },
    },
  };
}
