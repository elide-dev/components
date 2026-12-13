import { useMemo, useState } from "react";
import { useMessages } from "../i18n/context";
import { useLocale } from "../i18n/locale-context";
import { cn } from "../lib/utils";

const outcomes = ["passed", "failed", "errored", "skipped", "unreported"] as const;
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

export interface TestGridProps {
  results: readonly TestResult[];
  label: string;
  /** Omit for local selection. Pass null to clear a controlled selection. */
  selectedId?: string | null;
  /** Start on a specific outcome when the report contains it. */
  initialFilter?: TestOutcome;
  onSelect?: (id: string) => void;
  className?: string;
}

const marks = {
  passed: ["✓", "bg-success-soft text-success-emphasis"],
  failed: ["×", "bg-danger-soft text-danger-emphasis"],
  errored: ["!", "bg-warning-soft text-warning-emphasis"],
  skipped: ["–", "bg-muted text-muted-foreground"],
  unreported: ["?", "border border-dashed border-border text-muted-foreground"],
};
export function OutcomeBadge({ outcome }: { outcome: TestOutcome }) {
  const { testGrid } = useMessages();
  return <span className={cn("rounded px-2 py-1 text-xs font-medium", marks[outcome][1])}>{testGrid[outcome]}</span>;
}

const pageSize = 64;
const control = "cursor-pointer rounded-md border border-border px-2.5 py-1.5 hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-muted disabled:cursor-default disabled:opacity-50";

/** One ordered page drives both the packed overview and the exact list. */
export function TestGrid({ results, label, selectedId, initialFilter, onSelect, className }: TestGridProps) {
  const { testGrid: m, pageFooterNav } = useMessages();
  const { locale } = useLocale();
  const number = new Intl.NumberFormat(locale);
  const [filter, setFilter] = useState<TestOutcome | "all">(() => initialFilter && results.some(row => row.outcome === initialFilter) ? initialFilter : "all");
  const [page, setPage] = useState(0);
  const [localId, setLocalId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string>();
  const selected = selectedId === undefined ? localId : selectedId;
  const groups = useMemo(() => {
    const byOutcome: Record<TestOutcome, TestResult[]> = {
      passed: [], failed: [], errored: [], skipped: [], unreported: [],
    };
    for (const result of results) byOutcome[result.outcome].push(result);
    return { all: results, ...byOutcome };
  }, [results]);
  const filtered = groups[filter];
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const current = Math.min(page, last);
  const start = current * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const active = visible.find(row => row.id === cursor) ?? visible.find(row => row.id === selected) ?? visible[0];
  const hiddenIndex = selected === null || visible.some(row => row.id === selected)
    ? -1 : results.findIndex(row => row.id === selected);

  function select(id: string) {
    if (selectedId === undefined) setLocalId(id);
    setCursor(id);
    onSelect?.(id);
  }

  return (
    <div className={cn("grid min-w-0 gap-4 text-xs tabular-nums", className)}>
      <div className="flex flex-wrap gap-2">
        {(["all", ...outcomes] as const).map(key => (
          (key === "all" || groups[key].length > 0 || key === filter) && (
            <button key={key} type="button" className={control} aria-pressed={key === filter}
              onClick={() => { setFilter(key); setPage(0); }}>
              {key !== "all" && <span aria-hidden className={cn("me-1 inline-block w-4 rounded-sm font-bold", marks[key][1])}>{marks[key][0]}</span>}
              {m[key]} {number.format(groups[key].length)}
            </button>
          )
        ))}
      </div>
      {hiddenIndex >= 0 && (
        <button type="button" className={cn(control, "justify-self-start wrap-anywhere")}
          onClick={() => { setFilter("all"); setPage(Math.floor(hiddenIndex / pageSize)); setCursor(selected!); }}>
          {m.reveal} · <bdi>{[results[hiddenIndex].label, results[hiddenIndex].detail].filter(Boolean).join(" · ")}</bdi>
        </button>
      )}
      {last > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className={control} disabled={current === 0}
            onClick={() => setPage(current - 1)}>{pageFooterNav.previous}</button>
          <span aria-live="polite">{number.format(start + 1)}–{number.format(start + visible.length)} / {number.format(filtered.length)}</span>
          <button type="button" className={control} disabled={current === last}
            onClick={() => setPage(current + 1)}>{pageFooterNav.next}</button>
        </div>
      )}
      {visible.length > 0 && (
        <div role="toolbar" aria-label={label} className="flex flex-wrap gap-1">
          {visible.map(({ id, label, outcome, detail }, index) => (
            <button type="button" key={id} aria-label={[label, detail, m[outcome]].filter(Boolean).join(" · ")} title={[label, detail, m[outcome]].filter(Boolean).join(" · ")}
              aria-pressed={id === selected} tabIndex={id === active.id ? 0 : -1}
              className={cn("size-6 cursor-pointer rounded-sm font-bold hover:outline aria-pressed:ring-2 aria-pressed:ring-foreground", marks[outcome][1])}
              onClick={() => select(id)}
              onKeyDown={event => {
                const target = event.currentTarget;
                const step = getComputedStyle(target).direction === "rtl" ? -1 : 1;
                let next: number;
                switch (event.key) {
                  case "ArrowRight": next = index + step; break;
                  case "ArrowLeft": next = index - step; break;
                  case "Home": next = 0; break;
                  case "End": next = visible.length - 1; break;
                  default: return;
                }
                event.preventDefault();
                next = (next + visible.length) % visible.length;
                setCursor(visible[next].id);
                (target.parentElement!.children[next] as HTMLButtonElement).focus();
              }}>
              {marks[outcome][0]}
            </button>
          ))}
        </div>
      )}
      <ul aria-label={label} className="divide-y divide-border">
        {visible.map(({ id, label, outcome, detail, group }, index) => (
          <li key={id}>
            {group && group !== visible[index - 1]?.group && (
              <div className="rounded-sm bg-muted px-3 py-2.5 text-start text-sm font-semibold wrap-anywhere">
                {group}
              </div>
            )}
            <button type="button" aria-pressed={id === selected} onClick={() => select(id)}
              className="flex w-full cursor-pointer flex-wrap items-center gap-2 rounded-sm p-2 text-start hover:inset-ring hover:inset-ring-border aria-pressed:inset-ring aria-pressed:inset-ring-foreground">
              <OutcomeBadge outcome={outcome} />
              <bdi className={cn("min-w-0 flex-1 basis-32 wrap-anywhere", group ? "font-mono text-xs" : "text-sm")}>{label}</bdi>
              {detail && <bdi className="ms-auto font-mono wrap-anywhere text-muted-foreground">{detail}</bdi>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
