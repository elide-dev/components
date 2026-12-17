import type * as React from "react";
import { countFormat, numericCollator } from "../i18n/formatters";
import { analysisFindingsClasses as css } from "../lib/styles/analysis-findings";
import { ChevronRight, CircleAlert, Info, TriangleAlert } from "../lib/icons";
import { useLayoutEffect, useRef, useState } from "react";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { useLocale } from "../i18n/locale-context";
import { cn } from "../lib/utils";
import { SourcePath } from "./source-path";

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

/** Where a finding or a severity lives in the host, for views that link to the full list. */
export interface FindingTarget {
  finding?: string;
  severity?: AnalysisFinding["severity"];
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
  /** "summary" draws the counts by severity and the leading findings, for dashboards; "list" filters every one. */
  layout?: "list" | "summary";
  /** The list's severity filter when it first draws. */
  initialSeverity?: AnalysisFinding["severity"] | undefined;
  /** In a summary, links each count and finding to the full list, which the host addresses. */
  href?: ((target: FindingTarget) => string) | undefined;
  className?: string;
}

type Labels = AnalysisFindingsProps["labels"];

const levels = {
  error: { rank: 0, icon: CircleAlert, color: css.textDangerEmphasis },
  warning: { rank: 1, icon: TriangleAlert, color: css.textWarningEmphasis },
  note: { rank: 2, icon: Info, color: css.textInfoEmphasis },
};
const severities = ["error", "warning", "note"] as const;
const SUMMARY_ROWS = 5;

/** Findings that differ only in the names and numbers they quote: one rule tripped in several places. */
interface Group {
  key: string;
  lead: AnalysisFinding;
  rows: AnalysisFinding[];
}

const QUOTED = /(["'`‘“]).*?["'`’”]|\b\d+(?:\.\d+)?\b/g;

/** A message with its quoted names and numbers blanked, so repeats of one diagnostic compare equal. */
export function messageShape(message: string): string {
  return message.replaceAll(QUOTED, "#");
}

/** The names and numbers a message quotes: what tells repeats of one diagnostic apart. */
export function messageValues(message: string): string[] {
  return [...message.matchAll(QUOTED)].map(match => match[0]);
}

function rollUp(rows: readonly AnalysisFinding[]): Group[] {
  const groups = new Map<string, Group>();
  for (const row of rows) {
    const key = JSON.stringify([row.tool, row.rule, row.severity, messageShape(row.message)]);
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { key, lead: row, rows: [row] });
  }
  return [...groups.values()];
}

/** A group's message: the lead's, or with an ellipsis where its places quote different values. */
function groupMessage({ lead, rows }: Group) {
  return rows.some(row => row.message !== lead.message) ? lead.message.replaceAll(QUOTED, "…") : lead.message;
}

const lines = (row: Location) => `:${row.line}${row.endLine && row.endLine !== row.line ? `–${row.endLine}` : ""}`;
const selectStyle = css.selectStyle;

/** Findings with repeats rolled up, filtered by status, severity and tool. */
export function AnalysisFindings(props: AnalysisFindingsProps) {
  return props.layout === "summary" ? <FindingsSummary {...props} /> : <FindingsList {...props} />;
}

/** Counts by severity. In a list each count filters it; in a summary each links to the list. */
function SeverityCounts({ findings, labels, active, onPick, href }: {
  findings: readonly AnalysisFinding[]; labels: Labels; active?: string; onPick?: (key: AnalysisFinding["severity"] | "") => void;
  href?: AnalysisFindingsProps["href"];
}) {
  const { locale } = useLocale();
  const number = countFormat(locale);
  return (
    <div role={onPick ? "group" : undefined} aria-label={labels.severity} className={css.counts}>
      {severities.map(key => {
        const count = findings.filter(row => row.severity === key).length;
        const { color, icon: Icon } = levels[key];
        const body = <>
          <span className={cn(css.countLabel, count ? color : css.textMutedForeground)}><Icon size={14} aria-hidden />{labels[key]}</span>
          <data value={count} className={count ? css.countValue : css.countZero}>{number.format(count)}</data>
        </>;
        if (onPick) return (
          <button type="button" key={key} aria-pressed={active === key} className={css.countButton}
            onClick={() => onPick(active === key ? "" : key)}>{body}</button>
        );
        if (href && count) return <a key={key} href={href({ severity: key })} className={css.countLink}>{body}</a>;
        return <span key={key} className={css.countCell}>{body}</span>;
      })}
    </div>
  );
}

function FindingsList({ findings, partial, total, labels, selectedId, onSelect, initialSeverity, className }: AnalysisFindingsProps) {
  const { locale } = useLocale();
  const number = countFormat(locale);
  const [status, setStatus] = useState<AnalysisFinding["status"] | "all">("all");
  const [severity, setSeverity] = useState<string>(initialSeverity ?? "");
  const [tool, setTool] = useState("");
  const [sort, setSort] = useState("severity");
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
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

  const byTool = findings.filter(row => !tool || row.tool === tool);
  const scoped = byTool.filter(row => !severity || row.severity === severity);
  const rows = scoped.filter(row => status === "all" || row.status === status);
  const collator = numericCollator(locale);
  const byLocation = (a: AnalysisFinding, b: AnalysisFinding) => collator.compare(a.path, b.path) || a.line - b.line;
  const groups = rollUp([...rows].sort(byLocation)).sort((a, b) => {
    if (sort === "severity") return levels[a.lead.severity].rank - levels[b.lead.severity].rank || b.rows.length - a.rows.length;
    if (sort === "rule") return collator.compare(a.lead.rule, b.lead.rule);
    return byLocation(a.lead, b.lead);
  });
  const hidden = !rows.some(row => row.id === selected) && findings.find(row => row.id === selected);
  const choose = (id: string) => {
    if (selectedId === undefined) setLocalId(id);
    onSelect(id);
  };
  const toggle = (key: string) => setOpen(set => {
    const next = new Set(set);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  const tools = [...new Set(findings.map(row => row.tool))];

  return (
    <div className={cn(css.layout, className)}>
      {truncated && (
        <p role="status" className={css.description}>
          <Info aria-hidden size={14} />
          {labels.partial} · {number.format(findings.length)}{total != null && ` / ${number.format(total)}`}
        </p>
      )}
      <SeverityCounts findings={byTool.filter(row => status === "all" || row.status === status)} labels={labels}
        active={severity} onPick={setSeverity} />
      <div className={css.controls}>
        <div className={css.tabs}>
          {(["all", "new", "existing", "resolved"] as const).map(key => (
            <button type="button" key={key} aria-pressed={status === key}
              className={css.action}
              onClick={() => setStatus(key)}>
              {labels[key]}{" "}
              <span className={css.tabCount}>{number.format(key === "all" ? scoped.length : scoped.filter(row => row.status === key).length)}</span>
            </button>
          ))}
        </div>
        {tools.length > 1 && (
          <select aria-label={labels.tool} className={selectStyle} value={tool}
            onChange={event => setTool(event.target.value)}>
            <option value="">{labels.tool}</option>
            {tools.map(name => <option key={name}>{name}</option>)}
          </select>
        )}
        <label className={css.label}>
          {labels.sort}
          <select className={selectStyle} value={sort}
            onChange={event => setSort(event.target.value)}>
            <option value="severity">{labels.priority}</option>
            <option value="file">{labels.file}</option>
            <option value="rule">{labels.rule}</option>
          </select>
        </label>
      </div>
      {hidden && (
        <button type="button" className={css.actionButton}
          onClick={() => {
            revealing.current = true;
            setSeverity(""); setStatus("all"); setTool("");
          }}>
          {labels.reveal} · <SourcePath path={hidden.path} suffix={`:${hidden.line}`} />
        </button>
      )}
      <p role="status" className={rows.length ? css.srOnly : css.empty}>
        {rows.length ? `${labels.results} · ${number.format(rows.length)}` : labels.empty}
      </p>
      <ul aria-label={labels.results} className={css.list}>
        {groups.map(group => (
          <FindingRow key={group.key} group={group} labels={labels} selected={selected} selectedRow={selectedRow}
            expanded={open.has(group.key) || group.rows.some(row => row.id === selected)}
            onChoose={choose} onToggle={() => toggle(group.key)} />
        ))}
      </ul>
    </div>
  );
}

/** A row's severity as its glyph alone: the counts above the list say what each glyph means, and the word stays
 * the glyph's accessible name and hint. Glyphs differ in shape, not only colour. */
function Severity({ row, labels }: { row: AnalysisFinding; labels: Labels }) {
  const { color, icon: Icon } = levels[row.severity];
  return (
    <span role="img" aria-label={labels[row.severity]} title={labels[row.severity]}
      className={cn(css.severity, row.status === "resolved" ? css.textMutedForeground : color)}>
      <Icon size={14} aria-hidden />
    </span>
  );
}

/** Opens one finding in the host. A mark, not the row, so the row's text can be selected. */
function OpenButton({ row, selected, selectedRow, onChoose }: {
  row: AnalysisFinding; selected: string | null; selectedRow: React.RefObject<HTMLButtonElement | null>; onChoose: (id: string) => void;
}) {
  return (
    <button type="button" ref={row.id === selected ? selectedRow : undefined} aria-pressed={row.id === selected}
      aria-label={`${row.path}${lines(row)}`} data-finding={row.id} className={css.open}
      onClick={() => onChoose(row.id)}>
      <ChevronRight aria-hidden size={15} />
    </button>
  );
}

/** One finding, or one rolled-up repeat that opens to its places: one line when there is room. */
function FindingRow({ group, labels, expanded, selected, selectedRow, onChoose, onToggle }: {
  group: Group; labels: Labels; expanded: boolean; selected: string | null;
  selectedRow: React.RefObject<HTMLButtonElement | null>; onChoose: (id: string) => void; onToggle: () => void;
}) {
  const { analysisFindings: m } = useMessages();
  const { locale } = useLocale();
  const number = countFormat(locale);
  const { lead, rows } = group;
  const repeated = rows.length > 1;
  const varied = rows.some(row => row.message !== lead.message);
  const status = rows.some(row => row.status === "new") ? "new" : lead.status;
  const resolved = rows.every(row => row.status === "resolved");
  return (
    <li className={cn(css.row, resolved && css.resolved)} data-finding={repeated ? undefined : lead.id}
      data-eld-card={`finding:${lead.id}`}
      aria-current={!repeated && lead.id === selected ? "true" : undefined}>
      <Severity row={lead} labels={labels} />
      <span className={css.message}>{groupMessage(group)}</span>
      {repeated ? (
        <button type="button" aria-expanded={expanded} className={css.repeat} onClick={onToggle}>
          <ChevronRight aria-hidden size={13} className={expanded ? css.chevronOpen : css.chevron} />
          {formatMessage(m.places, { count: number.format(rows.length) })}
        </button>
      ) : (
        <SourcePath path={lead.path} suffix={lines(lead)} className={css.where} />
      )}
      <bdi className={css.rule}>{lead.tool} · {lead.rule}</bdi>
      <span className={status === "new" ? css.statusNew : css.status}>{labels[status]}</span>
      {repeated ? <span aria-hidden /> : <OpenButton row={lead} selected={selected} selectedRow={selectedRow} onChoose={onChoose} />}
      {repeated && expanded && (
        <ul className={css.places}>
          {rows.map(row => (
            <li key={row.id} className={css.place} data-finding={row.id} data-eld-card={`finding:${row.id}`} aria-current={row.id === selected ? "true" : undefined}>
              <SourcePath path={row.path} suffix={lines(row)} className={css.where} />
              {varied && <span className={css.placeValues}>{messageValues(row.message).join(" · ")}</span>}
              <OpenButton row={row} selected={selected} selectedRow={selectedRow} onChoose={onChoose} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Counts by severity and the leading open findings, repeats rolled up, for a dashboard. */
function FindingsSummary({ findings, partial, total, labels, href, className }: AnalysisFindingsProps) {
  const { analysisFindings: m } = useMessages();
  const { locale } = useLocale();
  const number = countFormat(locale);
  if (!findings) return <p role="status">{labels.missing}</p>;
  const open = findings.filter(row => row.status !== "resolved");
  const truncated = partial || (total != null && total > findings.length);
  if (!open.length && !truncated) return <p role="status" className={cn(css.clean, className)}>{labels.clean}</p>;
  const groups = rollUp(open).sort((a, b) =>
    levels[a.lead.severity].rank - levels[b.lead.severity].rank || b.rows.length - a.rows.length);
  // A "1 more" line would cost the same height as the row it hides.
  const shown = groups.length === SUMMARY_ROWS + 1 ? groups : groups.slice(0, SUMMARY_ROWS);
  const next = groups[shown.length];
  const rest = groups.slice(shown.length).reduce((sum, group) => sum + group.rows.length, 0);
  return (
    <div className={cn(css.summary, className)}>
      <SeverityCounts findings={open} labels={labels} href={href} />
      {truncated && <p className={css.summaryMore}>{labels.partial}</p>}
      <ul aria-label={labels.results} className={css.summaryList}>
        {shown.map(group => {
          const { key, lead, rows } = group;
          const where = rows.length > 1
            ? <span className={css.repeatCount}>{formatMessage(m.places, { count: number.format(rows.length) })}</span>
            : <SourcePath path={lead.path} suffix={lines(lead)} />;
          const body = <>
            <Severity row={lead} labels={labels} />
            <span className={css.summaryMessage}>{groupMessage(group)}</span>
            <span className={css.summaryWhere}>{where}</span>
          </>;
          return (
            <li key={key} className={css.summaryItem}>
              {href
                ? <a href={href({ finding: lead.id })} className={css.summaryRow} data-eld-card={`finding:${lead.id}`}>{body}</a>
                : <span className={css.summaryRow} data-eld-card={`finding:${lead.id}`}>{body}</span>}
            </li>
          );
        })}
      </ul>
      {rest > 0 && (href && next
        ? <a href={href({ finding: next.lead.id })} className={css.summaryMoreLink}>{formatMessage(m.more, { count: number.format(rest) })}</a>
        : <p className={css.summaryMore}>{formatMessage(m.more, { count: number.format(rest) })}</p>)}
    </div>
  );
}
