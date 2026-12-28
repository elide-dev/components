import { languageOfPath } from "@elide-dev/code-core/languages";
import type * as React from "react";
import { countFormat, numericCollator } from "../i18n/formatters";
import { analysisFindingsClasses as css } from "../lib/styles/analysis-findings";
import { ChevronRight, CircleAlert, Info, TriangleAlert } from "../lib/icons";
import { useLayoutEffect, useRef, useState } from "react";
import { useMessages } from "../i18n/context";
import { numberMessage } from "../lib/number-message";
import { useLocale } from "../i18n/locale-context";
import { cn } from "../lib/utils";
import { messageShape, messageValues } from "../lib/finding-message";
import { summarizePair } from "../lib/summary-number";
import { isLanguage, languages } from "@elide-dev/code-core/languages";
import { LanguageMark } from "./language-mark";
import { SourcePath } from "./source-path";
import { SummaryNumber } from "./summary-number";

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
  /** The source language as Elide names it, such as `kotlin`. */
  language?: string | undefined;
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
    "sort" | "priority" | "file" | "rule" | "missing" | "clean" | "partial" | "empty" | "reveal" | "results", string>
    & { language?: string };
  selectedId?: string | null;
  /** The host opens the revision and related locations for this identity. */
  onSelect: (id: string) => void;
  /** "summary" draws the counts by severity and the leading findings, for dashboards; "list" filters every one. */
  layout?: "list" | "summary";
  /** The list's severity filter when it first draws. */
  initialSeverity?: AnalysisFinding["severity"] | undefined;
  /** In a summary, links each count and finding to the full list, which the host addresses. */
  href?: ((target: FindingTarget) => string) | undefined;
  /**
   * "compact" leaves at rest only what a reader scans by: a row's tool and rule are drawn while the list is sorted
   * by rule and are otherwise in its accessible text, counts of zero and filters with nothing to filter are left
   * out, and a summary drops a row's path when it is narrow. A host that pairs the list with a card per finding
   * loses nothing. Defaults to "full".
   */
  density?: "full" | "compact" | undefined;
  /** Marks a new finding with a dot and leaves the other states unmarked, where "word" spells each state out. */
  status?: "word" | "mark" | undefined;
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
/** Rolled-up rows from which a compact list offers to sort them. */
const SORTABLE = 6;

/** Findings that differ only in the names and numbers they quote: one rule tripped in several places. */
interface Group {
  key: string;
  lead: AnalysisFinding;
  rows: AnalysisFinding[];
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
  return rows.some(row => row.message !== lead.message) ? messageShape(lead.message, "…") : lead.message;
}

/**
 * The hover card a row asks a page's layer for: `finding:<id>`, or for a roll-up `finding-group:<places>:<lead id>`,
 * so its card can say it stands for several places.
 */
const cardKey = ({ lead, rows }: Group) => rows.length > 1 ? `finding-group:${rows.length}:${lead.id}` : `finding:${lead.id}`;

const lines = (row: Location) => `:${row.line}${row.endLine && row.endLine !== row.line ? `–${row.endLine}` : ""}`;
const selectStyle = css.selectStyle;

/** Findings with repeats rolled up, filtered by status, severity and tool. */
export function AnalysisFindings(props: AnalysisFindingsProps) {
  return props.layout === "summary" ? <FindingsSummary {...props} /> : <FindingsList {...props} />;
}

/** Counts by severity. In a list each count filters it; in a summary each links to the list. */
function SeverityCounts({ findings, labels, active, onPick, href, compact }: {
  findings: readonly AnalysisFinding[]; labels: Labels; active?: string; onPick?: (key: AnalysisFinding["severity"] | "") => void;
  href?: AnalysisFindingsProps["href"]; compact?: boolean;
}) {
  return (
    <div role={onPick ? "group" : undefined} aria-label={labels.severity} className={css.counts}>
      {severities.map(key => {
        const count = findings.filter(row => row.severity === key).length;
        // A count of nothing is no reading, unless it is the filter that emptied the list.
        if (compact && !count && active !== key) return null;
        const { color, icon: Icon } = levels[key];
        const body = <>
          <span className={cn(css.countLabel, count ? color : css.textMutedForeground)}><Icon size={14} aria-hidden />{labels[key]}</span>
          <SummaryNumber value={count} className={count ? css.countValue : css.countZero} embedded={!!(onPick || href)} />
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

/** Findings rolled up by repeat, in the order the reader chose. */
function sortedGroups(rows: readonly AnalysisFinding[], sort: string, collator: Intl.Collator): Group[] {
  const byLocation = (a: AnalysisFinding, b: AnalysisFinding) => collator.compare(a.path, b.path) || a.line - b.line;
  return rollUp([...rows].sort(byLocation)).sort((a, b) => {
    if (sort === "severity") return levels[a.lead.severity].rank - levels[b.lead.severity].rank || b.rows.length - a.rows.length;
    if (sort === "rule") return collator.compare(a.lead.rule, b.lead.rule);
    return byLocation(a.lead, b.lead);
  });
}

/** What the list shows under its filters, and what it can filter by. */
function view(findings: readonly AnalysisFinding[], pick: {
  tool: string; language: string; severity: string; status: string; sort: string; selected: string | null;
}, collator: Intl.Collator) {
  const byTool = findings.filter(row => matches(row, pick.tool, pick.language));
  const scoped = byTool.filter(row => !pick.severity || row.severity === pick.severity);
  const rows = scoped.filter(row => pick.status === "all" || row.status === pick.status);
  const groups = sortedGroups(rows, pick.sort, collator);
  const hidden = !rows.some(row => row.id === pick.selected) && findings.find(row => row.id === pick.selected);
  const tools = [...new Set(findings.map(row => row.tool))];
  const spoken = [...new Set(findings.flatMap(row => row.language ? [row.language] : []))];
  // Only a list that mixes languages marks them, and only where the language changes from the row above.
  const marks = spoken.length > 1 ? languageRuns(groups) : undefined;
  return { byTool, scoped, rows, groups, hidden, tools, spoken, marks };
}

/** Says the list holds only some of the findings. */
function Partial({ shown, total, label }: { shown: number; total: number | null | undefined; label: string }) {
  const { locale } = useLocale();
  const number = countFormat(locale);
  return (
    <p role="status" className={css.description}>
      <Info aria-hidden size={14} />
      {label} · {total == null ? <SummaryNumber value={shown} /> : summarizePair(shown, total, locale)
        ? <><SummaryNumber value={shown} /> / <SummaryNumber value={total} /></>
        : `${number.format(shown)} / ${number.format(total)}`}
    </p>
  );
}

const matches = (row: AnalysisFinding, tool: string, language: string) =>
  (!tool || row.tool === tool) && (!language || row.language === language);

function FindingsList({ findings, partial, total, labels, selectedId, onSelect, initialSeverity, density, status: statusStyle, className }: AnalysisFindingsProps) {
  const { analysisFindings: m } = useMessages();
  const { locale } = useLocale();
  const number = countFormat(locale);
  const [status, setStatus] = useState<AnalysisFinding["status"] | "all">("all");
  const [severity, setSeverity] = useState<string>(initialSeverity ?? "");
  const [tool, setTool] = useState("");
  const [language, setLanguage] = useState("");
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

  const { byTool, scoped, rows, groups, hidden, tools, spoken, marks } =
    view(findings, { tool, language, severity, status, sort, selected }, numericCollator(locale));
  const choose = (id: string) => {
    if (selectedId === undefined) setLocalId(id);
    onSelect(id);
  };
  const reveal = () => {
    revealing.current = true;
    setSeverity(""); setStatus("all"); setTool(""); setLanguage("");
  };
  const toggle = (key: string) => setOpen(set => {
    const next = new Set(set);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  const compact = density === "compact";

  return (
    <div className={cn(css.layout, className)}>
      {truncated && <Partial shown={findings.length} total={total} label={labels.partial} />}
      <SeverityCounts findings={byTool.filter(row => status === "all" || row.status === status)} labels={labels}
        active={severity} onPick={setSeverity} compact={compact} />
      <div className={css.controls}>
        <StatusTabs scoped={scoped} status={status} labels={labels} onPick={setStatus} compact={compact} look={statusStyle} />
        <Filter values={tools} label={labels.tool} value={tool} onChange={setTool} />
        <LanguageFilter spoken={spoken} label={labels.language ?? m.language} value={language} onChange={setLanguage} />
        <Sort findings={findings} labels={labels} value={sort} onChange={setSort} compact={compact} />
      </div>
      {hidden && (
        <button type="button" className={css.actionButton} onClick={reveal}>
          {labels.reveal} · <SourcePath path={hidden.path} suffix={`:${hidden.line}`} />
        </button>
      )}
      <p role="status" className={rows.length ? css.srOnly : css.empty}>
        {rows.length ? `${labels.results} · ${number.format(rows.length)}` : labels.empty}
      </p>
      <ul aria-label={labels.results} className={css.list}>
        {groups.map(group => (
          <FindingRow key={group.key} group={group} labels={labels} selected={selected} selectedRow={selectedRow}
            marks={marks?.get(group.key)} rule={compact ? sort : "shown"} look={statusStyle}
            expanded={open.has(group.key) || group.rows.some(row => row.id === selected)}
            onChoose={choose} onToggle={() => toggle(group.key)} />
        ))}
      </ul>
    </div>
  );
}

/** The order of the list. A handful of rows is read whole, so a compact list offers no order below that. */
function Sort({ findings, labels, value, onChange, compact }: {
  findings: readonly AnalysisFinding[]; labels: Labels; value: string; onChange: (sort: string) => void; compact: boolean;
}) {
  if (compact && rollUp(findings).length < SORTABLE) return null;
  return (
    <label className={css.label}>
      <span className={compact ? css.srOnly : undefined}>{labels.sort}</span>
      <select className={selectStyle} value={value} onChange={event => onChange(event.target.value)}>
        <option value="severity">{labels.priority}</option>
        <option value="file">{labels.file}</option>
        <option value="rule">{labels.rule}</option>
      </select>
    </label>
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

/** A row's severity, then its languages: the order every finding row reads in. */
function Lead({ row, labels, languages }: { row: AnalysisFinding; labels: Labels; languages: readonly string[] | undefined }) {
  return (
    <span className={css.lead}>
      <Severity row={row} labels={labels} />
      {languages?.map(id => <LanguageMark key={id} language={id} />)}
    </span>
  );
}

/** Every language a group's findings are in, each once; a summary shows them on every row. */
const groupLanguages = (group: Group) => [...new Set(group.rows.flatMap(row => {
  const language = row.language ?? languageOfPath(row.path);
  return language ? [language] : [];
}))];

/** The status tabs, each with its count. */
function StatusTabs({ scoped, status, labels, onPick, compact, look }: {
  scoped: readonly AnalysisFinding[]; status: AnalysisFinding["status"] | "all"; labels: Labels;
  onPick: (status: AnalysisFinding["status"] | "all") => void; compact: boolean; look: AnalysisFindingsProps["status"];
}) {
  const count = (key: AnalysisFinding["status"] | "all") => key === "all" ? scoped.length : scoped.filter(row => row.status === key).length;
  // Compact: a state no finding is in is not a filter, and one state alone is the whole list.
  const tabs = (["all", "new", "existing", "resolved"] as const).filter(key => !compact || key === "all" || key === status || count(key) > 0);
  if (compact && tabs.length <= 2 && status === "all") return null;
  return (
    <div className={css.tabs}>
      {tabs.map(key => (
        <button type="button" key={key} aria-pressed={status === key} className={css.action} onClick={() => onPick(key)}>
          {/* The dot a new row carries, named once here. */}
          {look === "mark" && key === "new" && <span aria-hidden className={css.newMark}>●</span>}
          {labels[key]}{" "}
          <SummaryNumber className={css.tabCount} value={count(key)} embedded />
        </button>
      ))}
    </div>
  );
}

/** A row's state against the baseline: the word, or a dot for a new finding and nothing drawn for the rest. */
function Status({ status, labels, mark }: { status: AnalysisFinding["status"]; labels: Labels; mark: boolean }) {
  if (!mark) return <span className={status === "new" ? css.statusNew : css.status}>{labels[status]}</span>;
  return (
    <span className={css.statusMark}>
      {status === "new" && <span aria-hidden className={css.newMark} title={labels.new}>●</span>}
      <span className={css.srOnly}>{labels[status]}</span>
    </span>
  );
}

/** Filters by one field, when the findings hold more than one value of it. */
function Filter({ values, label, value, onChange }: {
  values: readonly string[]; label: string; value: string; onChange: (value: string) => void;
}) {
  if (values.length < 2) return null;
  return (
    <select aria-label={label} className={selectStyle} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{label}</option>
      {values.map(name => <option key={name}>{name}</option>)}
    </select>
  );
}

/** Filters by language, when the findings speak more than one. */
function LanguageFilter({ spoken, label, value, onChange }: {
  spoken: readonly string[]; label: string; value: string; onChange: (value: string) => void;
}) {
  if (spoken.length < 2) return null;
  return (
    <select aria-label={label} className={selectStyle} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{label}</option>
      {spoken.map(id => <option key={id} value={id}>{isLanguage(id) ? languages[id].name : id}</option>)}
    </select>
  );
}

/**
 * The language marks each group shows: its languages, each once, where they differ from the group above; a run of
 * one language is marked at its first row.
 */
function languageRuns(groups: readonly Group[]): Map<string, string[]> {
  const marks = new Map<string, string[]>();
  let previous = "";
  for (const group of groups) {
    const spoken = [...new Set(group.rows.flatMap(row => row.language ? [row.language] : []))];
    const key = spoken.join(" ");
    if (key && key !== previous) marks.set(group.key, spoken);
    previous = key;
  }
  return marks;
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
function FindingRow({ group, labels, expanded, selected, selectedRow, onChoose, onToggle, marks, rule: ruleShown, look }: {
  group: Group; labels: Labels; expanded: boolean; selected: string | null; marks?: readonly string[] | undefined;
  /** The sort in force where the tool and rule show only when sorted by rule; "shown" otherwise. */
  rule: string; look: AnalysisFindingsProps["status"];
  selectedRow: React.RefObject<HTMLButtonElement | null>; onChoose: (id: string) => void; onToggle: () => void;
}) {
  const { analysisFindings: m } = useMessages();
  const { locale } = useLocale();
  const { lead, rows } = group;
  const repeated = rows.length > 1;
  const varied = rows.some(row => row.message !== lead.message);
  const status = rows.some(row => row.status === "new") ? "new" : lead.status;
  const resolved = rows.every(row => row.status === "resolved");
  return (
    <li className={cn(css.row, resolved && css.resolved)} data-finding={repeated ? undefined : lead.id}
      data-eld-card={cardKey(group)}
      aria-current={!repeated && lead.id === selected ? "true" : undefined}>
      <Lead row={lead} labels={labels} languages={marks} />
      <span className={css.message}>{groupMessage(group)}</span>
      {repeated ? (
        <button type="button" aria-expanded={expanded} className={css.repeat} onClick={onToggle}>
          <ChevronRight aria-hidden size={13} className={expanded ? css.chevronOpen : css.chevron} />
          {numberMessage(m.places, { count: rows.length }, locale, true)}
        </button>
      ) : (
        <SourcePath path={lead.path} suffix={lines(lead)} className={css.where} />
      )}
      <span className={ruleShown === "shown" || ruleShown === "rule" ? css.rule : css.srOnly}><bdi>{lead.tool} · {lead.rule}</bdi></span>
      <Status status={status} labels={labels} mark={look === "mark"} />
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
function FindingsSummary({ findings, partial, total, labels, href, density, className }: AnalysisFindingsProps) {
  const { analysisFindings: m } = useMessages();
  const { locale } = useLocale();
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
      <SeverityCounts findings={open} labels={labels} href={href} compact={density === "compact"} />
      {truncated && <p className={css.summaryMore}>{labels.partial}</p>}
      <ul aria-label={labels.results} className={css.summaryList}>
        {shown.map(group => {
          const { key, lead, rows } = group;
          const where = rows.length > 1
            ? <span className={css.repeatCount}>{numberMessage(m.places, { count: rows.length }, locale, !!href)}</span>
            : <SourcePath path={lead.path} suffix={lines(lead)} />;
          const body = <>
            <Lead row={lead} labels={labels} languages={groupLanguages(group)} />
            <span className={css.summaryMessage}>{groupMessage(group)}</span>
            <span className={rows.length > 1 || density !== "compact" ? css.summaryWhere : css.summaryPath}>{where}</span>
          </>;
          return (
            <li key={key} className={css.summaryItem}>
              {href
                ? <a href={href({ finding: lead.id })} className={css.summaryRow} data-eld-card={cardKey(group)}>{body}</a>
                : <span className={css.summaryRow} data-eld-card={cardKey(group)}>{body}</span>}
            </li>
          );
        })}
      </ul>
      {rest > 0 && (href && next
        ? <a href={href({ finding: next.lead.id })} className={css.summaryMoreLink}>{numberMessage(m.more, { count: rest }, locale, true)}</a>
        : <p className={css.summaryMore}>{numberMessage(m.more, { count: rest }, locale, false)}</p>)}
    </div>
  );
}
