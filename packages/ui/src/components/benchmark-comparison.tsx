import { benchmarkComparisonClasses as css } from "../lib/styles/benchmark-comparison";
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
      <span className={improved ? css.changeLabel : css.regression}>
        {formatMessage(improved ? m.improved : m.regressed, { percent: percent.format(ratio) })}
      </span>
    );
  }

  return (
    <div className={cn(css.layout, className)}>
      {keyed(rows, row => row.label).map(({ item: row, key }) => (
        <figure key={key} className={css.figure}>
          <figcaption className={css.figcaption}>
            <bdi className={css.wrapAnywhere}>{row.label}</bdi>
            <span>{change(row)}</span>
          </figcaption>
          {(["baseline", "candidate"] as const).map(series => {
            const value = row[series];
            const base = series === "baseline";
            return (
              <div key={series} className={css.layoutColSpanFullGrid}>
                <bdi className={css.bdi}>
                  {base ? baselineLabel ?? m.baseline : candidateLabel ?? m.candidate}
                </bdi>
                <div aria-hidden className={css.layoutRelativeColSpanFull}>
                  <BarMark as="div" end={width(value)} color={chartColor(base ? "neutral" : "primary", 0)} />
                </div>
                <bdi className={css.bdiColStart3TextEnd}>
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
