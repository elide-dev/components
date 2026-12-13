import { ChevronRight, CircleAlert, Info, TriangleAlert } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { cn } from "../lib/utils";

interface Location {
  path: string;
  /** Absolute, inclusive source lines. */
  line: number;
  endLine?: number;
  message: string;
}

export interface AnalysisFinding extends Location {
  /** Stable observation identity supplied by the host, independent of sorting and grouping. */
  id: string;
  severity: "error" | "warning" | "note";
  status: "new" | "existing" | "resolved";
  tool: string;
  rule: string;
  related?: readonly Location[];
}

export interface AnalysisFindingsProps {
  /** One row per finding. A missing report is null, a clean report is empty. */
  findings: readonly AnalysisFinding[] | null;
  /** Set for truncated uploads even if the original total is unknown. */
  partial?: boolean;
  total?: number;
  labels: Record<AnalysisFinding["severity"] | AnalysisFinding["status"] | "all" | "tool" | "severity" |
    "sort" | "priority" | "file" | "rule" | "missing" | "clean" | "partial" | "empty" | "reveal" | "results", string>;
  selectedId?: string | null;
  /** The host opens the revision and related locations for this identity. */
  onSelect: (id: string) => void;
  className?: string;
}

const levels = {
  error: { rank: 0, icon: CircleAlert, color: "text-danger-emphasis" },
  warning: { rank: 1, icon: TriangleAlert, color: "text-warning-emphasis" },
  note: { rank: 2, icon: Info, color: "text-info-emphasis" },
};

function summarize(rows: readonly AnalysisFinding[]) {
  const rules = new Map<string, AnalysisFinding>();
  const tools = new Map<string, Set<string>>();
  const files = new Map<string, Map<string, number>>();
  for (const finding of rows) {
    const key = JSON.stringify([finding.tool, finding.rule]);
    rules.set(key, finding);
    const owners = tools.get(finding.rule) ?? new Set<string>();
    owners.add(finding.tool);
    tools.set(finding.rule, owners);
    const counts = files.get(finding.path) ?? new Map<string, number>();
    counts.set(key, (counts.get(key) ?? 0) + 1);
    files.set(finding.path, counts);
  }
  return { files, rules: [...rules], tools };
}

const selectStyle = "min-h-9 min-w-0 cursor-pointer rounded-md border border-border bg-card px-2 text-xs";

/** One set of filters feeds the overview. A pressed count narrows the exact list to one cell. */
export function AnalysisFindings({
  findings, partial, total, labels, selectedId, onSelect, className,
}: AnalysisFindingsProps) {
  const { locale } = useLocale();
  const number = new Intl.NumberFormat(locale);
  const [status, setStatus] = useState<AnalysisFinding["status"] | "all">("all");
  const [severity, setSeverity] = useState("");
  const [tool, setTool] = useState("");
  const [sort, setSort] = useState("severity");
  const [cell, setCell] = useState<Pick<AnalysisFinding, "path" | "rule" | "tool"> | null>(null);
  const [localId, setLocalId] = useState<string | null>(null);
  const selected = selectedId === undefined ? localId : selectedId;
  const selectedRow = useRef<HTMLButtonElement>(null);
  const revealing = useRef(false);

  useLayoutEffect(() => {
    if (revealing.current) {
      revealing.current = false;
      selectedRow.current?.focus();
    }
  });

  if (!findings) return <p role="status">{labels.missing}</p>;
  const truncated = partial || (total != null && total > findings.length);
  if (!truncated && !findings.length) return <p role="status">{labels.clean}</p>;

  const scoped = findings.filter(row => (!severity || row.severity === severity) && (!tool || row.tool === tool));
  const rows = scoped.filter(row => status === "all" || row.status === status);
  const { files, rules, tools } = summarize(rows);
  const matches = (row: AnalysisFinding) => row.path === cell?.path && row.rule === cell.rule && row.tool === cell.tool;
  const narrowed = rows.some(matches);
  const collator = new Intl.Collator(locale, { numeric: true });
  const visible = (narrowed ? rows.filter(matches) : rows).sort((a, b) => {
    if (sort === "severity") return levels[a.severity].rank - levels[b.severity].rank;
    if (sort === "rule") return collator.compare(a.rule, b.rule);
    return collator.compare(a.path, b.path) || a.line - b.line;
  });
  const hidden = !visible.some(row => row.id === selected) && findings.find(row => row.id === selected);

  return (
    <div className={cn("@container grid min-w-0 grid-cols-1 gap-3 text-sm tabular-nums", className)}>
      {truncated && (
        <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
          <Info aria-hidden size={14} />
          {labels.partial} · {number.format(findings.length)}{total != null && ` / ${number.format(total)}`}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-border @md:justify-start @md:gap-x-5">
        {(["all", "new", "existing", "resolved"] as const).map(key => (
          <button type="button" key={key} aria-pressed={status === key}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1 border-b-2 border-transparent text-xs font-medium text-muted-foreground hover:text-foreground aria-pressed:border-foreground aria-pressed:text-foreground"
            onClick={() => { setStatus(key); setCell(null); }}>
            {labels[key]}{" "}
            <span className="font-mono">{number.format(key === "all" ? scoped.length : scoped.filter(row => row.status === key).length)}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 @md:grid-cols-[1fr_1fr_1.2fr]">
        <select aria-label={labels.severity} className={selectStyle} value={severity}
          onChange={event => { setSeverity(event.target.value); setCell(null); }}>
          <option value="">{labels.severity}</option>
          {(["error", "warning", "note"] as const).map(key => <option key={key} value={key}>{labels[key]}</option>)}
        </select>
        <select aria-label={labels.tool} className={selectStyle} value={tool}
          onChange={event => { setTool(event.target.value); setCell(null); }}>
          <option value="">{labels.tool}</option>
          {[...new Set(findings.map(row => row.tool))].map(name => <option key={name}>{name}</option>)}
        </select>
        <label className="col-span-2 flex items-center gap-2 text-xs text-muted-foreground @md:col-span-1">
          {labels.sort}
          <select className={cn(selectStyle, "flex-1 text-foreground")} value={sort}
            onChange={event => setSort(event.target.value)}>
            <option value="severity">{labels.priority}</option>
            <option value="file">{labels.file}</option>
            <option value="rule">{labels.rule}</option>
          </select>
        </label>
      </div>
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border" tabIndex={0} role="region" aria-label={`${labels.file} × ${labels.rule}`}>
          <table className="w-full border-collapse text-xs">
            <thead className="bg-muted/60 text-muted-foreground">
              <tr>
                <th scope="col" className="min-w-24 px-2 py-2 text-start font-medium @md:px-3">{labels.file}</th>
                {rules.map(([key, rule]) => (
                  <th scope="col" key={key} className="min-w-[3.25rem] px-1 py-2 font-mono text-[11px] font-medium">
                    <span className={tools.get(rule.rule)?.size === 1 ? "sr-only" : "block"}>{rule.tool} </span>{rule.rule}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...files].map(([path, counts]) => (
                <tr key={path} className="border-t border-border">
                  <th scope="row" className="max-w-64 px-2 py-2 text-start font-mono font-normal wrap-anywhere @md:px-3"><bdi>{path}</bdi></th>
                  {rules.map(([key, rule]) => {
                    const count = counts.get(key);
                    const pressed = path === cell?.path && cell.rule === rule.rule && cell.tool === rule.tool;
                    return (
                      <td key={key} className="p-1 text-center text-muted-foreground">
                        {count ? (
                          <button type="button" aria-pressed={pressed}
                            aria-label={`${number.format(count)} · ${path} · ${rule.tool} ${rule.rule}`}
                            className="min-h-8 w-full cursor-pointer rounded-md font-mono font-semibold text-foreground hover:inset-ring aria-pressed:bg-foreground aria-pressed:text-background"
                            style={pressed ? undefined : { backgroundColor: `color-mix(in oklab, var(--foreground) ${5 + count / rows.length * 15}%, transparent)` }}
                            onClick={() => setCell(pressed ? null : { path, tool: rule.tool, rule: rule.rule })}>
                            {number.format(count)}
                          </button>
                        ) : "–"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {hidden && (
        <button type="button" className="cursor-pointer justify-self-start text-start text-xs underline wrap-anywhere"
          onClick={() => {
            revealing.current = true;
            setSeverity(""); setStatus("all"); setTool(""); setCell(null);
          }}>
          {labels.reveal} · <bdi>{hidden.path}:{hidden.line}</bdi>
        </button>
      )}
      <p role="status" className="text-xs font-medium text-muted-foreground">
        {visible.length ? `${labels.results} · ${number.format(visible.length)}` : labels.empty}
      </p>
      <ul aria-label={labels.results} className="-mt-2 divide-y divide-border">
        {visible.map(row => {
          const { color, icon: Icon } = levels[row.severity];
          return (
            <li key={row.id}>
              <button type="button" ref={row.id === selected ? selectedRow : undefined}
                aria-pressed={row.id === selected} onClick={() => {
                  if (selectedId === undefined) setLocalId(row.id);
                  onSelect(row.id);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2.5 text-start hover:bg-muted/60 aria-pressed:bg-muted aria-pressed:inset-ring aria-pressed:inset-ring-foreground">
                <span className="grid min-w-0 grow grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 wrap-anywhere @md:grid-cols-[5.25rem_1fr_auto]">
                  <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium",
                    row.status === "resolved" ? "text-muted-foreground" : color)}>
                    <Icon size={14} aria-hidden />{labels[row.severity]}
                  </span>
                  <span className="col-span-full row-start-2 font-medium @md:col-span-1 @md:col-start-2 @md:row-start-1">{row.message}</span>
                  <span className={cn("col-start-2 row-start-1 justify-self-end text-xs @md:col-start-3",
                    row.status === "new" ? "rounded-sm bg-foreground px-1.5 py-0.5 font-medium text-background" : "text-muted-foreground")}>
                    {labels[row.status]}
                  </span>
                  <span className="col-span-full flex flex-wrap gap-x-3 font-mono text-xs text-muted-foreground @md:col-span-2 @md:col-start-2">
                    <bdi>{row.path}:{row.line}{row.endLine && row.endLine !== row.line && `–${row.endLine}`}</bdi>
                    <bdi>{row.tool} · {row.rule}</bdi>
                  </span>
                </span>
                <ChevronRight aria-hidden size={15} className="shrink-0 text-muted-foreground rtl:rotate-180" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
