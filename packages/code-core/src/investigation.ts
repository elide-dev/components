/** A report ID identifies one immutable snapshot. Row IDs are local to it. */
export interface SourceTarget {
  path: string;
  revision: string;
  marks: readonly { id: string }[];
}

export interface Investigation<T extends SourceTarget = SourceTarget> {
  reportId: string;
  sources: ReadonlyMap<string, T>;
}

export interface Origin {
  reportId: string;
  id: string;
}

export interface Inspection extends Origin {
  revision: string;
  path: string;
  activeId: string;
}

type Intent =
  | { kind: "open"; origin: Origin }
  | { kind: "mark"; origin: Origin; markId: string }
  | { kind: "back"; origin: Origin };

type Change = {
  inspection: Inspection | null;
  effect?: { kind: "reveal"; target: Inspection } | { kind: "restore"; origin: Origin };
};

/** A replaced report must not resolve an old origin against newer evidence. */
export function inspectedSource<T extends SourceTarget>(report: Investigation<T>, current: Inspection | null) {
  if (!current || current.reportId !== report.reportId) return;
  const source = report.sources.get(current.id);
  if (source && source.revision === current.revision && source.path === current.path
    && source.marks.some(mark => mark.id === current.activeId)) return source;
  return undefined;
}

/** Selection and focus movement alone never open a source. The host may
 * satisfy a reveal from a bundled excerpt without a network request. */
export function updateInspection(report: Investigation, current: Inspection | null, intent: Intent): Change {
  const { reportId, sources } = report;
  const { origin } = intent;
  const existing = inspectedSource(report, current);
  const inspection = existing ? current : null;
  if (origin.reportId !== reportId) return { inspection };
  if (intent.kind === "open") {
    const source = sources.get(origin.id);
    if (inspection || !source?.revision.trim() || !source.path || !source.marks.length) return { inspection };
    const target = { reportId, id: origin.id, path: source.path, revision: source.revision, activeId: source.marks[0]!.id };
    return { inspection: target, effect: { kind: "reveal", target } };
  }
  if (!inspection || inspection.id !== origin.id) return { inspection };
  if (intent.kind === "back") return { inspection: null, effect: { kind: "restore", origin: { reportId, id: origin.id } } };
  if (!existing?.marks.some(mark => mark.id === intent.markId)) return { inspection };
  return { inspection: { ...inspection, activeId: intent.markId } };
}
