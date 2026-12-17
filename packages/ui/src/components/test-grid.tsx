import { countFormat } from "../i18n/formatters";
import { testGridClasses as css } from "../lib/styles/test-grid";
import { testGroups, testPage, testViewer, updateTestViewer, type TestIntent } from "@elide-dev/code-core/test-report";
import { useMemo, useState } from "react";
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
  /** "overview" packs every result into one small box per group, for a whole run at a glance; "list" pages them. */
  layout?: "list" | "overview";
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

/** Every result as a small cell, boxed with its neighbours in the same group. Arrow keys move along the run. */
function TestGridOverview({ results, label, selectedId, onSelect, className }: Omit<TestGridProps, "layout">) {
  const { testGrid: m } = useMessages();
  const [localId, setLocalId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string>();
  const selected = selectedId === undefined ? localId : selectedId;
  const boxes = useMemo(() => {
    const out: { group: string; rows: TestResult[] }[] = [];
    for (const row of results) {
      const group = row.group ?? "";
      const last = out.at(-1);
      if (last && last.group === group) last.rows.push(row);
      else out.push({ group, rows: [row] });
    }
    return out;
  }, [results]);
  const active = results.find(row => row.id === cursor) ?? results.find(row => row.id === selected) ?? results[0];
  const name = (row: TestResult) => [row.group, row.label, row.detail, m[row.outcome]].filter(Boolean).join(" · ");
  return (
    <div role="toolbar" aria-label={label} className={cn(css.overview, className)}
      onKeyDown={event => {
        const from = results.findIndex(row => row.id === (event.target as HTMLElement).dataset["id"]);
        if (from < 0) return;
        const step = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
        const to = event.key === "ArrowRight" ? from + step : event.key === "ArrowLeft" ? from - step
          : event.key === "Home" ? 0 : event.key === "End" ? results.length - 1 : undefined;
        if (to === undefined || !results[to]) return;
        event.preventDefault();
        setCursor(results[to].id);
        event.currentTarget.querySelector<HTMLElement>(`[data-id="${CSS.escape(results[to].id)}"]`)?.focus();
      }}>
      {boxes.map(({ group, rows }) => (
        <div key={rows[0]!.id} role="group" aria-label={group || undefined} title={group || undefined} data-eld-graphic="" className={css.box}>
          {rows.map(row => (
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
      ))}
    </div>
  );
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
