import { countFormat } from "../i18n/formatters";
import { testGridClasses as css } from "../lib/styles/test-grid";
import { testGroups, testPage, testViewer, updateTestViewer, type TestIntent } from "@elide-dev/code-core/test-report";
import type * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatMessage } from "../i18n/format";
import { useMessages } from "../i18n/context";
import { useLocale } from "../i18n/locale-context";
import { splitQualified } from "@elide-dev/code-core/stack-trace";
import { cn } from "../lib/utils";
import { Measure } from "./measure";
import { outcomeCell, outcomeGlyphs, tints } from "../lib/outcome";
import { OutcomeMark } from "./test-outcome";
import { SourcePath } from "./source-path";

export type TestOutcome = "passed" | "failed" | "errored" | "skipped" | "unreported";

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

export interface TestGridProps {
  results: readonly TestResult[];
  label: string;
  /** Omit for local selection. Pass null to clear a controlled selection. */
  selectedId?: string | null;
  /** Start on a specific outcome when the report contains it. */
  initialFilter?: TestOutcome;
  onSelect?: (id: string) => void;
  /** "overview" packs a box of cells per group, worst groups first, for a whole run at a glance; "list" pages them. */
  layout?: "list" | "overview";
  /** In an overview, the cells a group draws at full width before it counts the rest; fewer fit a narrow overview. */
  groupCells?: number;
  /** In an overview, the groups drawn before the rest are counted; 0 draws them all. */
  maxGroups?: number;
  /** In an overview, links a group's name and its count of the rest to where the host lists the whole group. */
  groupHref?: ((group: string) => string) | undefined;
  /** In an overview without links, opens a whole group in the host. */
  onGroup?: ((group: string) => void) | undefined;
  className?: string;
}

// Passing is green, a failed assertion amber and only an error, such as a
// crash, red. The word names the outcome; its ink repeats only the problems.
const inks: Record<TestOutcome, string> = {
  passed: css.quietInk, failed: css.failedInk, errored: css.erroredInk, skipped: css.quietInk, unreported: css.quietInk,
};
export function OutcomeBadge({ outcome }: { outcome: TestOutcome }) {
  const { testGrid } = useMessages();
  return (
    <span className={cn(css.outcomeBadgeLabel, inks[outcome])}>
      <OutcomeMark state={outcome} />{testGrid[outcome]}
    </span>
  );
}

/** A group label is usually a folder or suite path: its qualifier is shaded, never spaced. */
function GroupLabel({ group }: { group: string }) {
  if (/[/\\]/.test(group)) return <SourcePath path={group} className={css.group} />;
  const [qualifier, name] = splitQualified(group);
  return <bdi dir="ltr" className={css.group}><span className={css.qualifier}>{qualifier}</span>{name}</bdi>;
}

const control = css.control;

export function TestGrid({ layout = "list", ...props }: TestGridProps) {
  return layout === "overview" ? <TestGridOverview {...props} /> : <TestGridList {...props} />;
}

/** How much a result needs attention: what orders cells within a group and groups within the overview. */
const severity: Record<TestOutcome, number> = { errored: 0, failed: 1, skipped: 2, unreported: 3, passed: 4 };
/** Cells a group draws before it counts the rest: three rows at full width. */
const GROUP_CELLS = 48;
/** Cells across one group at most, and each cell's pitch: 15px and a 2px gap. */
const GROUP_COLUMNS = 16;
const PITCH = 17;
/** Groups drawn before the rest are counted. */
const GROUPS = 12;

interface OverviewGroup {
  group: string;
  /** Problems first, worst first, then passes and results not reached yet, in run order. */
  cells: TestResult[];
  problems: number;
  worst: TestOutcome;
}

const boxTones: Record<TestOutcome, string> = {
  errored: css.boxErrored, failed: css.boxFailed, unreported: css.boxQuiet, skipped: css.boxQuiet, passed: css.boxPassed,
};

/** Width of an element as it changes, or null before it is measured. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width) || null));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/**
 * Every result as a cell, packed in one box per group with problems first. A box takes the tone of its worst result,
 * with that result's glyph and count in its header; boxes needing attention lead. Each box draws a few rows of cells,
 * as many across as the width allows, and counts the rest as a link to the whole group; problems give way only to
 * other problems. Arrow keys move along the cells drawn.
 */
function TestGridOverview({
  results, label, selectedId, onSelect, onGroup, groupHref, groupCells = GROUP_CELLS, maxGroups = GROUPS, className,
}: Omit<TestGridProps, "layout">) {
  const { testGrid: m } = useMessages();
  const { locale } = useLocale();
  const number = countFormat(locale);
  const [localId, setLocalId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string>();
  const [allGroups, setAllGroups] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const width = useWidth(root);
  const selected = selectedId === undefined ? localId : selectedId;
  // A box is at most GROUP_COLUMNS cells across and never wider than the overview.
  const columns = width === null ? GROUP_COLUMNS : Math.max(4, Math.min(GROUP_COLUMNS, Math.floor((width - 16) / PITCH)));
  const budget = columns * Math.max(1, Math.ceil(groupCells / GROUP_COLUMNS));
  const groups = useMemo(() => {
    const byGroup = new Map<string, OverviewGroup & { rest: TestResult[] }>();
    for (const row of results) {
      const group = row.group ?? "";
      const entry = byGroup.get(group) ?? { group, cells: [], rest: [], problems: 0, worst: "passed" };
      if (row.pending || row.outcome === "passed") entry.rest.push(row);
      else {
        entry.cells.push(row);
        entry.problems++;
        if (severity[row.outcome] < severity[entry.worst]) entry.worst = row.outcome;
      }
      byGroup.set(group, entry);
    }
    return [...byGroup.values()]
      .map(({ rest, ...entry }) => ({ ...entry, cells: [...entry.cells.sort((a, b) => severity[a.outcome] - severity[b.outcome]), ...rest] }))
      .sort((a, b) => severity[a.worst] - severity[b.worst] || a.group.localeCompare(b.group, locale));
  }, [results, locale]);
  const visible = allGroups || maxGroups <= 0 ? groups : groups.slice(0, maxGroups);
  const cells = visible.flatMap(entry => entry.cells.slice(0, budget));
  const active = cells.find(row => row.id === cursor) ?? cells.find(row => row.id === selected) ?? cells[0];
  const name = (row: TestResult) => [row.group, row.label, row.detail, m[row.outcome]].filter(Boolean).join(" · ");
  // The hint of a box or of its count of the rest: how many of each outcome, worst first.
  const tally = (rows: readonly TestResult[]) => {
    const counts: Partial<Record<TestOutcome, number>> = {};
    for (const row of rows) if (!row.pending) counts[row.outcome] = (counts[row.outcome] ?? 0) + 1;
    return (Object.keys(severity) as TestOutcome[]).filter(key => counts[key])
      .map(key => `${m[key]} ${number.format(counts[key]!)}`).join(" · ");
  };
  const groupLink = (entry: OverviewGroup, children: React.ReactNode, title?: string) => groupHref
    ? <a href={groupHref(entry.group)} className={css.groupLink} title={title}>{children}</a>
    : onGroup
      ? <button type="button" className={css.groupLink} title={title} onClick={() => onGroup(entry.group)}>{children}</button>
      : <span className={css.groupText} title={title}>{children}</span>;
  if (!results.length) return null;
  return (
    <div ref={root} className={cn(css.overview, className)}>
      <div role="toolbar" aria-label={label} className={css.boxes}
        onKeyDown={event => {
          const from = cells.findIndex(row => row.id === (event.target as HTMLElement).dataset["id"]);
          if (from < 0) return;
          const step = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
          const to = event.key === "ArrowRight" ? from + step : event.key === "ArrowLeft" ? from - step
            : event.key === "Home" ? 0 : event.key === "End" ? cells.length - 1 : undefined;
          if (to === undefined || !cells[to]) return;
          event.preventDefault();
          setCursor(cells[to].id);
          event.currentTarget.querySelector<HTMLElement>(`[data-id="${CSS.escape(cells[to].id)}"]`)?.focus();
        }}>
        {visible.map(entry => {
          const drawn = entry.cells.slice(0, budget);
          const hidden = entry.cells.length - drawn.length;
          const hiddenProblems = Math.max(0, entry.problems - budget);
          return (
            <div key={entry.group} role="group" aria-label={entry.group || undefined} data-group={entry.group}
              className={cn(css.box, boxTones[entry.worst])}>
              <div className={css.boxHead}>
                {entry.problems > 0 && <span aria-hidden className={cn(css.boxMark, inks[entry.worst])}>{outcomeGlyphs[entry.worst]}</span>}
                {groupLink(entry, <GroupName group={entry.group} />, [entry.group, tally(entry.cells)].filter(Boolean).join("\n"))}
                {entry.problems > 0 && <span className={cn(css.boxCount, inks[entry.worst])}>{number.format(entry.problems)}</span>}
              </div>
              <div data-eld-graphic="" className={css.cells} style={{ maxInlineSize: columns * PITCH }}>
                {drawn.map(row => (
                  <button type="button" key={row.id} data-id={row.id} aria-label={name(row)} title={name(row)}
                    aria-pressed={row.id === selected} tabIndex={row.id === active?.id ? 0 : -1}
                    className={cn(css.dot, row.pending ? css.pending : tints[row.outcome])}
                    onClick={() => {
                      if (selectedId === undefined) setLocalId(row.id);
                      setCursor(row.id);
                      onSelect?.(row.id);
                    }}>
                    <span aria-hidden>{row.pending ? "" : outcomeGlyphs[row.outcome]}</span>
                  </button>
                ))}
              </div>
              {hidden > 0 && groupLink(entry, <span className={css.more}>{hiddenProblems
                ? formatMessage(m.moreProblems, { count: number.format(hiddenProblems), passed: number.format(hidden - hiddenProblems) })
                : formatMessage(m.more, { count: number.format(hidden) })}</span>, tally(entry.cells.slice(budget)) || undefined)}
            </div>
          );
        })}
      </div>
      {maxGroups > 0 && groups.length > maxGroups && (
        <button type="button" className={css.disclosure} aria-expanded={allGroups} onClick={() => setAllGroups(!allGroups)}>
          {allGroups ? m.fewerGroups : formatMessage(m.moreGroups, { count: number.format(groups.length - maxGroups) })}
        </button>
      )}
    </div>
  );
}

/** A group's file name, with its folders in the title. */
function GroupName({ group }: { group: string }) {
  return <bdi className={css.groupName}>{group.slice(Math.max(group.lastIndexOf("/"), group.lastIndexOf("\\")) + 1) || group}</bdi>;
}

/** One ordered page drives both the packed overview and the exact list. */
function TestGridList({ results, label, selectedId, initialFilter, onSelect, className }: Omit<TestGridProps, "layout">) {
  const { testGrid: m, pageFooterNav } = useMessages();
  const { locale } = useLocale();
  const number = countFormat(locale);
  const groups = useMemo(() => testGroups(results), [results]);
  const [viewer, setViewer] = useState(() => testViewer(groups, initialFilter));
  const page = testPage(groups, viewer, selectedId);
  const { filters, selected, filtered, last, current, start, visible, active, hiddenIndex } = page;

  function dispatch(intent: TestIntent) {
    const change = updateTestViewer(viewer, page, intent);
    setViewer(change.viewer);
    if (change.select !== undefined) onSelect?.(change.select);
    return change.focus;
  }

  return (
    <div className={cn(css.layout, className)}>
      <div className={css.layoutFlexFlexWrap}>
        {filters.map(key => (
          <button key={key} type="button" className={control} aria-pressed={key === viewer.filter}
            onClick={() => dispatch({ kind: "filter", filter: key })}>
            {key !== "all" && <OutcomeMark state={key} className={css.label} />}
            <span>{m[key]}</span>{" "}<data value={groups[key].length} className={css.count}>{number.format(groups[key].length)}</data>
          </button>
        ))}
      </div>
      {hiddenIndex >= 0 && (
        <button type="button" className={cn(control, css.action)}
          onClick={() => dispatch({ kind: "reveal" })}>
          {m.reveal} · <bdi>{[results[hiddenIndex]!.label, results[hiddenIndex]!.detail].filter(Boolean).join(" · ")}</bdi>
        </button>
      )}
      {last > 0 && (
        <div className={css.layoutFlexFlexWrap2}>
          <button type="button" className={control} disabled={current === 0}
            onClick={() => dispatch({ kind: "page", delta: -1 })}>{pageFooterNav.previous}</button>
          <span aria-live="polite">{number.format(start + 1)}–{number.format(start + visible.length)} / {number.format(filtered.length)}</span>
          <button type="button" className={control} disabled={current === last}
            onClick={() => dispatch({ kind: "page", delta: 1 })}>{pageFooterNav.next}</button>
        </div>
      )}
      {visible.length > 0 && (
        <div role="toolbar" aria-label={label} className={css.layoutFlexFlexWrap3}>
          {visible.map(({ id, label, outcome, detail }) => (
            <button type="button" key={id} aria-label={[label, detail, m[outcome]].filter(Boolean).join(" · ")} title={[label, detail, m[outcome]].filter(Boolean).join(" · ")}
              aria-pressed={id === selected} tabIndex={id === active?.id ? 0 : -1}
              className={cn(outcomeCell(outcome), css.cell)}
              onClick={() => dispatch({ kind: "select", id })}
              onKeyDown={event => {
                const target = event.currentTarget;
                const step = getComputedStyle(target).direction === "rtl" ? -1 : 1;
                const to = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? (step === 1 ? -1 : 1)
                  : event.key === "Home" ? "first" : event.key === "End" ? "last" : undefined;
                if (to === undefined) return;
                event.preventDefault();
                const focus = dispatch({ kind: "move", from: id, to });
                const next = visible.findIndex(row => row.id === focus);
                if (next >= 0) (target.parentElement!.children[next] as HTMLButtonElement).focus();
              }}>
              {outcomeGlyphs[outcome]}
            </button>
          ))}
        </div>
      )}
      <ul aria-label={label} className={css.list}>
        {visible.map(({ id, label, outcome, detail, group }, index) => (
          <li key={id}>
            {group && group !== visible[index - 1]?.group && (
              <div className={css.groupRow}>
                <GroupLabel group={group} />
              </div>
            )}
            <button type="button" aria-pressed={id === selected} onClick={() => dispatch({ kind: "select", id })}
              className={css.actionFlexWFull}>
              <OutcomeBadge outcome={outcome} />
              <bdi className={cn(css.bdi, group ? css.bdiFontMonoTextXs : css.textSm)}>{label}</bdi>
              {detail && <bdi className={css.bdiMsAutoFontMono}><Measure text={detail} /></bdi>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
