import { countFormat, numericCollator } from "../i18n/formatters";
import { analysisFindingsClasses as css } from "../lib/styles/analysis-findings";
import { ChevronRight, CircleAlert, Info, TriangleAlert } from "../lib/icons";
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
  error: { rank: 0, icon: CircleAlert, color: css.textDangerEmphasis },
  warning: { rank: 1, icon: TriangleAlert, color: css.textWarningEmphasis },
  note: { rank: 2, icon: Info, color: css.textInfoEmphasis },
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

const selectStyle = css.selectStyle;

/** One set of filters feeds the overview. A pressed count narrows the exact list to one cell. */
export function AnalysisFindings({
  findings, partial, total, labels, selectedId, onSelect, className,
}: AnalysisFindingsProps) {
  const { locale } = useLocale();
  const number = countFormat(locale);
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
  const collator = numericCollator(locale);
  const visible = (narrowed ? rows.filter(matches) : rows).sort((a, b) => {
    if (sort === "severity") return levels[a.severity].rank - levels[b.severity].rank;
    if (sort === "rule") return collator.compare(a.rule, b.rule);
    return collator.compare(a.path, b.path) || a.line - b.line;
  });
  const hidden = !visible.some(row => row.id === selected) && findings.find(row => row.id === selected);

  return (
    <div className={cn(css.layout, className)}>
      {truncated && (
        <p role="status" className={css.description}>
          <Info aria-hidden size={14} />
          {labels.partial} · {number.format(findings.length)}{total != null && ` / ${number.format(total)}`}
        </p>
      )}
      <div className={css.layoutFlexFlexWrap}>
        {(["all", "new", "existing", "resolved"] as const).map(key => (
          <button type="button" key={key} aria-pressed={status === key}
            className={css.action}
            onClick={() => { setStatus(key); setCell(null); }}>
            {labels[key]}{" "}
            <span className={css.fontMono}>{number.format(key === "all" ? scoped.length : scoped.filter(row => row.status === key).length)}</span>
          </button>
        ))}
      </div>
      <div className={css.layoutGridGridCols2}>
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
        <label className={css.label}>
          {labels.sort}
          <select className={cn(selectStyle, css.select)} value={sort}
            onChange={event => setSort(event.target.value)}>
            <option value="severity">{labels.priority}</option>
            <option value="file">{labels.file}</option>
            <option value="rule">{labels.rule}</option>
          </select>
        </label>
      </div>
      {rows.length > 0 && (
        <div className={css.tableContainer} tabIndex={0} role="region" aria-label={`${labels.file} × ${labels.rule}`}>
          <table className={css.table}>
            <thead className={css.thead}>
              <tr>
                <th scope="col" className={css.th}>{labels.file}</th>
                {rules.map(([key, rule]) => (
                  <th scope="col" key={key} className={css.thMinW325remPx1}>
                    <span className={tools.get(rule.rule)?.size === 1 ? css.srOnly : css.block}>{rule.tool} </span>{rule.rule}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...files].map(([path, counts]) => (
                <tr key={path} className={css.tr}>
                  <th scope="row" className={css.thMaxW64Px2}><bdi>{path}</bdi></th>
                  {rules.map(([key, rule]) => {
                    const count = counts.get(key);
                    const pressed = path === cell?.path && cell.rule === rule.rule && cell.tool === rule.tool;
                    return (
                      <td key={key} className={css.td}>
                        {count ? (
                          <button type="button" aria-pressed={pressed}
                            aria-label={`${number.format(count)} · ${path} · ${rule.tool} ${rule.rule}`}
                            className={css.actionMinH8WFull}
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
        <button type="button" className={css.actionButton}
          onClick={() => {
            revealing.current = true;
            setSeverity(""); setStatus("all"); setTool(""); setCell(null);
          }}>
          {labels.reveal} · <bdi>{hidden.path}:{hidden.line}</bdi>
        </button>
      )}
      <p role="status" className={css.descriptionTextXsFontMedium}>
        {visible.length ? `${labels.results} · ${number.format(visible.length)}` : labels.empty}
      </p>
      <ul aria-label={labels.results} className={css.list}>
        {visible.map(row => {
          const { color, icon: Icon } = levels[row.severity];
          return (
            <li key={row.id}>
              <button type="button" ref={row.id === selected ? selectedRow : undefined}
                aria-pressed={row.id === selected} onClick={() => {
                  if (selectedId === undefined) setLocalId(row.id);
                  onSelect(row.id);
                }}
                className={css.actionFlexWFull}>
                <span className={css.labelGridMinW0}>
                  <span className={cn(css.labelInlineFlexItemsCenter,
                    row.status === "resolved" ? css.textMutedForeground : color)}>
                    <Icon size={14} aria-hidden />{labels[row.severity]}
                  </span>
                  <span className={css.labelColSpanFullRowStart2}>{row.message}</span>
                  <span className={cn(css.labelColStart2RowStart1,
                    row.status === "new" ? css.labelRoundedSmBgForeground : css.textMutedForeground)}>
                    {labels[row.status]}
                  </span>
                  <span className={css.labelColSpanFullFlex}>
                    <bdi>{row.path}:{row.line}{row.endLine && row.endLine !== row.line && `–${row.endLine}`}</bdi>
                    <bdi>{row.tool} · {row.rule}</bdi>
                  </span>
                </span>
                <ChevronRight aria-hidden size={15} className={css.chevronRight} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
