import { BarMark } from "../lib/bar-geometry";
import { chartColor } from "../lib/chart";
import { comparisonScale } from "../lib/comparison-scale";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { cn, keyed } from "../lib/utils";

export interface BenchmarkRow {
  label: string;
  /** Nonnegative measurements in the same unit. Use null for unavailable samples. */
  baseline: number | null;
  candidate: number | null;
}

export interface BenchmarkComparisonProps {
  rows: readonly BenchmarkRow[];
  unit: string;
  better: "lower" | "higher";
  baselineLabel?: string;
  candidateLabel?: string;
  className?: string;
}

function measured(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}

/** Zero-based paired bars. All rows share one scale and aligned value columns. */
export function BenchmarkComparison({
  rows, unit, better, baselineLabel, candidateLabel, className,
}: BenchmarkComparisonProps) {
  const { locale } = useLocale();
  const m = useMessages().benchmarkComparison;
  const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 15 });
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumSignificantDigits: 3 });
  const max = rows.reduce((high, { baseline, candidate }) =>
    Math.max(high, measured(baseline) ? baseline : 0, measured(candidate) ? candidate : 0), 0);
  const width = comparisonScale(max);

  function change({ baseline, candidate }: BenchmarkRow) {
    if (!measured(baseline) || !measured(candidate) || baseline === 0) return m.unavailable;
    if (baseline === candidate) return m.unchanged;
    const ratio = Math.abs(candidate - baseline) / baseline;
    if (!Number.isFinite(ratio)) return m.unavailable;
    const improved = (candidate > baseline) === (better === "higher");
    return (
      <span className={improved ? "text-[var(--success-emphasis)]" : "text-[var(--danger-emphasis)]"}>
        {formatMessage(improved ? m.improved : m.regressed, { percent: percent.format(ratio) })}
      </span>
    );
  }

  return (
    <div className={cn("@container grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-5", className)}>
      {keyed(rows, row => row.label).map(({ item: row, key }) => (
        <figure key={key} className="col-span-full grid grid-cols-subgrid items-center gap-y-2 text-xs">
          <figcaption className="col-span-full flex flex-wrap justify-between gap-x-3 text-sm font-semibold">
            <bdi className="wrap-anywhere">{row.label}</bdi>
            <span>{change(row)}</span>
          </figcaption>
          {(["baseline", "candidate"] as const).map(series => {
            const value = row[series];
            const base = series === "baseline";
            return (
              <div key={series} className="col-span-full grid grid-cols-subgrid items-center gap-y-1">
                <bdi className="max-w-28 wrap-anywhere text-muted-foreground">
                  {base ? baselineLabel ?? m.baseline : candidateLabel ?? m.candidate}
                </bdi>
                <div aria-hidden className="relative col-span-full row-start-2 h-2.5 rounded-sm bg-muted @sm:col-span-1 @sm:col-start-2 @sm:row-start-1">
                  <BarMark as="div" end={width(value)} color={chartColor(base ? "neutral" : "primary", 0)} />
                </div>
                <bdi className="col-start-3 text-end font-mono wrap-anywhere">
                  {measured(value) ? `${number.format(value)} ${unit}` : "—"}
                </bdi>
              </div>
            );
          })}
        </figure>
      ))}
    </div>
  );
}
