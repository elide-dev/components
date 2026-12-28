import { lineCoverage } from "@elide-dev/code-core/coverage";
import { coverageSummaryClasses as css } from "../lib/styles/coverage-summary";
import { evidenceClasses as evidence } from "../lib/styles/evidence";
import { useMessages } from "../i18n/context";
import { useLocale } from "../i18n/locale-context";
import { countFormat, shareFormat } from "../i18n/formatters";
import { Quantity } from "../lib/quantity";
import { summarizePair } from "../lib/summary-number";
import { cn } from "../lib/utils";
import { coverageTier, type CoverageThresholds } from "../lib/coverage-tier";
import { StatStrip } from "./stat-strip";
import { SummaryNumber } from "./summary-number";

export interface CoverageMetric {
  /** What is counted, in the reader's language: Lines, Branches, Functions. */
  label: string;
  covered: number | null;
  total: number | null;
  /** Thresholds for this metric alone. Defaults to the summary's. */
  thresholds?: CoverageThresholds | undefined;
}

export interface CoverageSummaryProps {
  label: string;
  /** One headline per kind of coverage, in the order given. */
  metrics: CoverageMetric[];
  /** Color each percentage below `high` by tier: red below `low`, amber below `high`. One at or above `high` is plain. */
  thresholds?: CoverageThresholds | undefined;
  /** Where the counts behind each percentage go: beside it, or into the cell's hint for a summary in brief. Defaults to "inline". */
  counts?: "inline" | "hint" | undefined;
  className?: string;
}

/**
 * The top line of a coverage report: a headline percentage for each kind of
 * coverage a tool reports, with the counts behind it.
 */
export function CoverageSummary({ label, metrics, thresholds, counts = "inline", className }: CoverageSummaryProps) {
  const { locale } = useLocale();
  const m = useMessages().coverageMeter;
  // A headline carries one decimal at most, rounded down like every coverage figure so none reads as reaching a
  // target it misses. Keep the counts exact if rounding would hide the gap.
  const percent = shareFormat(locale);
  const number = countFormat(locale);
  return (
    <StatStrip aria-label={label} className={className} stats={metrics.map(metric => {
      const measurement = lineCoverage(metric.covered, metric.total);
      if (measurement.kind !== "value") return { label: metric.label, value: <span className={css.state}>{m[measurement.kind]}</span> };
      const tier = coverageTier(measurement.fraction, metric.thresholds ?? thresholds);
      const compact = counts === "inline" && summarizePair(measurement.covered, measurement.total, locale);
      return {
        label: metric.label,
        ...(counts === "hint" ? { hint: `${number.format(measurement.covered)} ${m.of} ${number.format(measurement.total)}` } : {}),
        value: <>
          <span data-coverage-tier={tier} className={tier && css[tier]}><Quantity format={percent} value={Math.floor(measurement.fraction * 1000 + 1e-9) / 1000} /></span>
          {counts === "inline" && <span className={cn(evidence.value, css.counts)}>
            <SummaryNumber value={measurement.covered} exact={!compact} />
            <span aria-hidden="true" className={css.slash}>/</span>
            <span className={css.srOnly}> {m.of} </span>
            <SummaryNumber value={measurement.total} exact={!compact} />
          </span>}
        </>,
      };
    })} />
  );
}
