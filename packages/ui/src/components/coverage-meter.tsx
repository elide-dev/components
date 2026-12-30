import type * as React from "react";
import { countFormat, percentFormat } from "../i18n/formatters";
import { coverageMeterClasses as css } from "../lib/styles/coverage-meter";
import { evidenceClasses as evidence } from "../lib/styles/evidence";
import { lineCoverage } from "@elide-dev/code-core/coverage";
import { Disclose } from "../lib/disclose";
import { coverageTier, type CoverageThresholds } from "../lib/coverage-tier";
import { Quantity } from "../lib/quantity";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { cn } from "../lib/utils";
import { summarizeNumber } from "../lib/summary-number";
import { SummaryNumber } from "./summary-number";

export interface CoverageMeterProps {
  /** File, directory or report name. */
  label: string;
  /** Covered executable lines, or null for missing data. */
  covered: number | null;
  /** Executable lines, including misses. Zero means there is nothing to measure. */
  total: number | null;
  className?: string;
  /** Color the percentage by tier. Omit to leave it uncolored. */
  thresholds?: CoverageThresholds | undefined;
}

export type { CoverageThresholds };

/**
 * Static line coverage. Sum counts across files before passing a directory or report total.
 * The bar spans the full track unless an ancestor sets `--eld-coverage-scale` to the
 * line count a full track stands for, which makes bar length comparable across rows.
 * Set `--eld-coverage-name` to the width reserved for names (9rem by default, 7rem in narrow rows).
 * The two number columns have fixed widths, so bars in a list end on one edge under the
 * header; `--eld-coverage-count` and `--eld-coverage-percent` change them.
 */
export function CoverageMeter({ label, covered, total, className, thresholds }: CoverageMeterProps) {
  const { locale } = useLocale();
  const m = useMessages().coverageMeter;
  const name = <Disclose as="bdi" className={css.name}>{label}</Disclose>;
  const measurement = lineCoverage(covered, total);
  if (measurement.kind !== "value") {
    return (
      <div className={cn(css.root, className)}>
        <div className={css.grid}>
          {name}
          <span className={css.state}>{m[measurement.kind]}</span>
        </div>
      </div>
    );
  }

  const number = countFormat(locale);
  const { fraction, missed } = measurement;
  const percent = percentFormat(locale);
  const counts = { covered: number.format(measurement.covered), total: number.format(measurement.total), percent: percent.format(fraction) };
  const short = summarizeNumber(missed, locale);
  const tier = coverageTier(fraction, thresholds);
  const share = (lines: number) => `calc(${lines} / var(--eld-coverage-scale, ${measurement.total}) * 100%)`;
  return (
    <div className={cn(css.root, className)} role={measurement.role} aria-label={label}
      aria-valuemin={0} aria-valuemax={measurement.total} aria-valuenow={measurement.covered}
      aria-valuetext={formatMessage(m.value, counts)}
      data-eld-hint={short ? m.missed + " " + number.format(missed) : undefined} tabIndex={short ? 0 : undefined}>
      <div className={css.grid}>
        {name}
        <div className={css.track} aria-hidden="true">
          {measurement.covered > 0 && <i className={cn(css.covered, tier === "met" && css.coveredMet)} style={{ width: share(measurement.covered) }} />}
          {missed > 0 && <b className={css.missed} style={{ width: share(missed) }} />}
        </div>
        <SummaryNumber embedded value={missed} className={cn(evidence.value, css.count, !missed && css.none)} />
        <span data-coverage-tier={tier} className={cn(css.percent, tier ? css[tier] : css.untiered)}>
          <Quantity format={percent} value={fraction} className={evidence.value} />
        </span>
      </div>
    </div>
  );
}

/** Column hints for a list of meters: missed lines, then the covered share. */
export function CoverageMeterHeader({ className, ...props }: React.ComponentProps<"div">) {
  const m = useMessages().coverageMeter;
  return (
    <div className={cn(css.root, className)} aria-hidden="true" {...props}>
      <div className={css.grid}>
        <span />
        <span />
        <span className={cn(css.hint, css.count)}>{m.missed}</span>
        <span className={css.hint}>{m.covered}</span>
      </div>
    </div>
  );
}
