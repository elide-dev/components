import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { BarMark } from "../lib/bar-geometry";
import { chartColor } from "../lib/chart";
import { comparisonScale } from "../lib/comparison-scale";
import { cn } from "../lib/utils";
import { NativeSelect } from "./native-select";
import { OutcomeBadge, type TestOutcome, type TestResult } from "./test-grid";

export interface SuiteResult extends TestResult {
  /** Cross-run identity including mode and parameters. Only map renames confirmed by the host. */
  caseId?: string;
}

export interface SuiteRelease {
  /** Unique immutable run key. */
  id: string;
  /** Release and exact revision, as presented in the picker. */
  label: string;
  /** One result per unique case. Exclusions are not present in this set. */
  results: readonly SuiteResult[];
  excluded: number | null;
  /** Fraction meeting expectations. Independent of the measured pass rate. */
  compliance?: number;
}

type Side = "baseline" | "candidate";
const groups = ["new", "fixed", "persistent", "unreported", "other"] as const;
type Group = typeof groups[number];
interface Change {
  baseline?: SuiteResult;
  candidate?: SuiteResult;
}

export interface ReleaseComparisonProps {
  releases: readonly SuiteRelease[];
  baselineId: string;
  candidateId: string;
  onChange: (side: Side, releaseId: string) => void;
  /** Open the original observation on the requested side, even when the case was renamed. */
  onOpen: (releaseId: string, resultId: string) => void;
  labels: Record<Group | "rate" | "policy" | "points" | "excluded" | "compliance" | "empty" | "unavailable", string>;
  className?: string;
}

function problem(outcome: TestOutcome) {
  return outcome === "failed" || outcome === "errored";
}

function classify(before?: TestOutcome, after?: TestOutcome): Group | undefined {
  if (!before || !after || before === "unreported" || after === "unreported") return "unreported";
  if (problem(before) && problem(after)) return "persistent";
  if (before === "passed" && problem(after)) return "new";
  if (problem(before) && after === "passed") return "fixed";
  // A skip becoming a pass is a change in execution, not evidence of a fix.
  if (before !== after) return "other";
}

function summarize(run: SuiteRelease) {
  let passed = 0, total = 0;
  for (const row of run.results) {
    if (row.outcome === "passed") passed++;
    if (row.outcome !== "unreported") total++;
  }
  return { run, passed, total, rate: total ? passed / total : null };
}

function compare(baseline: SuiteRelease, candidate: SuiteRelease) {
  const remaining = new Map(baseline.results.map(row => [row.caseId ?? row.id, row]));
  const rows: Record<Group, Change[]> = { new: [], fixed: [], persistent: [], unreported: [], other: [] };
  for (const after of candidate.results) {
    const key = after.caseId ?? after.id;
    const before = remaining.get(key);
    remaining.delete(key);
    const group = classify(before?.outcome, after.outcome);
    if (group) rows[group].push({ baseline: before, candidate: after });
  }
  for (const before of remaining.values()) rows.unreported.push({ baseline: before });
  // Keep assertion failures together ahead of runner errors without reordering modes.
  rows.persistent.sort((a, b) => Number(b.candidate?.outcome === "failed") - Number(a.candidate?.outcome === "failed"));
  return { baseline: summarize(baseline), candidate: summarize(candidate), rows };
}

const pageSize = 10;

/** One denominator on both sides: reported cases including skips, excluding omissions and exclusions. */
export function ReleaseComparison({
  releases, baselineId, candidateId, onChange, onOpen, labels, className,
}: ReleaseComparisonProps) {
  const { locale } = useLocale();
  const { benchmarkComparison: m, testGrid, pageFooterNav } = useMessages();
  const before = releases.find(run => run.id === baselineId);
  const after = releases.find(run => run.id === candidateId);
  const comparison = useMemo(() => before && after && compare(before, after), [before, after]);
  const [filter, setFilter] = useState<Group>();
  const [page, setPage] = useState(0);
  if (!comparison) return <p role="status">{labels.unavailable}</p>;

  const { baseline, candidate, rows } = comparison;
  const selected = filter ?? groups.find(key => rows[key].length) ?? "new";
  const list = rows[selected];
  const current = Math.min(page, Math.max(0, Math.ceil(list.length / pageSize) - 1));
  const start = current * pageSize;
  const count = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 });
  const rateLabel = new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 2 });
  const points = new Intl.NumberFormat(locale, { signDisplay: "exceptZero", maximumFractionDigits: 3 });
  const delta = candidate.rate === null || baseline.rate === null ? null : 100 * (candidate.rate - baseline.rate);
  const width = comparisonScale(Math.max(rows.new.length, rows.fixed.length));
  const sides = ["baseline", "candidate"] as const;

  return (
    <section className={cn("@container grid min-w-0 grid-cols-1 gap-4 text-sm wrap-anywhere tabular-nums", className)}>
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @md:gap-8">
        {sides.map(side => {
          const { run, passed, total, rate } = comparison[side];
          return (
            <div key={side} className="grid min-w-0 grid-cols-1 gap-2">
              <label className="grid min-w-0 grid-cols-1 gap-1 text-xs font-medium text-muted-foreground">
                {m[side]}
                <NativeSelect value={run.id} aria-label={m[side]}
                  className="min-h-9 min-w-0 rounded-md border border-border bg-card px-2 font-mono text-sm text-foreground"
                  onChange={event => { setFilter(undefined); setPage(0); onChange(side, event.target.value); }}>
                  {releases.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                </NativeSelect>
              </label>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <strong className="font-display text-3xl tracking-tight">{rate === null ? "—" : rateLabel.format(rate)}</strong>
                <span className="text-xs text-muted-foreground">{count.format(passed)} / {count.format(total)} {testGrid.passed}</span>
              </div>
              <div className="flex flex-wrap justify-between gap-1 text-xs text-muted-foreground">
                <span>{labels.excluded} {run.excluded === null ? "—" : count.format(run.excluded)}</span>
                <span>{labels.compliance} {run.compliance == null ? "—" : percent.format(run.compliance)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-y border-border py-3">
        <span className="font-medium">{labels.rate}</span>
        <strong>{delta === null ? "—" : `${points.format(delta)} ${labels.points}`}</strong>
        <p className="w-full text-xs text-muted-foreground">{labels.policy}</p>
      </div>
      <div className="grid grid-cols-2 gap-x-1">
        {(["new", "fixed"] as const).map(group => (
          <button key={group} type="button" aria-pressed={selected === group}
            className="grid cursor-pointer gap-2 rounded-md p-2 hover:bg-muted aria-pressed:inset-ring aria-pressed:inset-ring-foreground"
            onClick={() => { setFilter(group); setPage(0); }}>
            <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs font-medium">
              {labels[group]}{" "}
              <strong className={cn("text-xl", rows[group].length && (group === "new" ? "text-danger-emphasis" : "text-success-emphasis"))}>
                {count.format(rows[group].length)}
              </strong>
            </span>
            <span aria-hidden className={cn("relative h-2 overflow-hidden rounded-sm bg-muted", group === "new" && "-scale-x-100")}>
              <BarMark end={width(rows[group].length)} color={chartColor(group === "new" ? "negative" : "positive", 0)} />
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {(["persistent", "unreported", "other"] as const).map(group => (
          <button key={group} type="button" aria-pressed={selected === group}
            className="min-h-9 cursor-pointer rounded-md border border-border px-2.5 text-xs hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-muted"
            onClick={() => { setFilter(group); setPage(0); }}>
            {labels[group]} <strong className="ms-1">{count.format(rows[group].length)}</strong>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{labels[selected]}</h2>
        {list.length > pageSize && (
          <div className="flex items-center gap-2 text-xs">
            <button type="button" className="grid size-8 cursor-pointer place-items-center rounded-md hover:bg-muted disabled:opacity-40"
              aria-label={pageFooterNav.previous} disabled={!current} onClick={() => setPage(current - 1)}>
              <ChevronLeft size={16} aria-hidden className="rtl:rotate-180" />
            </button>
            <span aria-live="polite">{count.format(start + 1)}–{count.format(Math.min(start + pageSize, list.length))} / {count.format(list.length)}</span>
            <button type="button" className="grid size-8 cursor-pointer place-items-center rounded-md hover:bg-muted disabled:opacity-40"
              aria-label={pageFooterNav.next} disabled={start + pageSize >= list.length} onClick={() => setPage(current + 1)}>
              <ChevronRight size={16} aria-hidden className="rtl:rotate-180" />
            </button>
          </div>
        )}
      </div>
      {!list.length ? <p role="status" className="text-muted-foreground">{labels.empty}</p> : (
        <ul className="-mt-2 divide-y divide-border border-t border-border">
          {list.slice(start, start + pageSize).map(pair => {
            const row = pair.candidate ?? pair.baseline!;
            const slash = row.label.lastIndexOf("/");
            const renamed = pair.baseline && pair.candidate && pair.baseline.id !== pair.candidate.id && pair.baseline.label !== pair.candidate.label;
            return (
              <li key={row.caseId ?? row.id} className="grid min-w-0 grid-cols-1 items-center gap-2 py-3 @lg:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0 font-mono text-xs leading-5 wrap-anywhere">
                  {renamed && <span className="text-muted-foreground"><bdi>{pair.baseline!.label}</bdi> → </span>}
                  <bdi className="font-medium">{row.label.slice(slash + 1)}</bdi>
                  {row.detail && <span className="ms-2 inline-block font-sans text-muted-foreground">{row.detail}</span>}
                  {slash >= 0 && <bdi className="block text-muted-foreground">{row.label.slice(0, slash)}</bdi>}
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-1">
                  {sides.map(side => {
                    const result = pair[side];
                    return (
                      <div key={side} className="flex min-w-0 items-center gap-1">
                        {side === "candidate" && <span aria-hidden className="text-muted-foreground rtl:-scale-x-100">→</span>}
                        {result && result.outcome !== "unreported" ? (
                          <button type="button" className="min-h-9 min-w-20 cursor-pointer rounded-md hover:bg-muted hover:inset-ring" title={comparison[side].run.label}
                            aria-label={`${m[side]} · ${testGrid[result.outcome]} · ${result.label} ${result.detail ?? ""}`}
                            onClick={() => onOpen(comparison[side].run.id, result.id)}>
                            <OutcomeBadge outcome={result.outcome} />
                          </button>
                        ) : <span className="min-w-20 text-center text-xs text-muted-foreground">{testGrid.unreported}</span>}
                      </div>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
