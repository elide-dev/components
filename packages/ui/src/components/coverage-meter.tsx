import { lineCoverage } from "@elide-dev/code-core/coverage";
import { coverageColor } from "../lib/coverage-color";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { cn } from "../lib/utils";

export interface CoverageMeterProps {
  /** File, directory or report name. */
  label: string;
  /** Covered executable lines, or null for missing data. */
  covered: number | null;
  /** Executable lines, including misses. Zero means there is nothing to measure. */
  total: number | null;
  className?: string;
}

/** Static line coverage. Sum counts across files before passing a directory or report total. */
export function CoverageMeter({ label, covered, total, className }: CoverageMeterProps) {
  const { locale } = useLocale();
  const m = useMessages().coverageMeter;
  const name = <bdi className="font-mono wrap-anywhere">{label}</bdi>;
  const row = "flex flex-wrap items-center justify-between gap-2 text-sm";
  const measurement = lineCoverage(covered, total);
  if (measurement.kind !== "value") {
    return (
      <div className={cn(row, className)}>
        {name}
        <span className="text-muted-foreground">{m[measurement.kind]}</span>
      </div>
    );
  }

  const number = new Intl.NumberFormat(locale);
  const { fraction } = measurement;
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(fraction);
  const counts = { covered: number.format(measurement.covered), total: number.format(measurement.total), percent };
  return (
    <div className={cn("min-w-0 @md/files:grid @md/files:grid-cols-[minmax(0,1fr)_30%_11rem] @md/files:items-center @md/files:gap-4", className)} role={measurement.role} aria-label={label}
      aria-valuemin={0} aria-valuemax={measurement.total} aria-valuenow={measurement.covered}
      aria-valuetext={formatMessage(m.value, counts)}>
      <div className={cn(row, "mb-2 @md/files:contents")}>
        {name}
        <span className="text-end tabular-nums @md/files:col-start-3 @md/files:row-start-1">
          <bdi className="me-3 text-muted-foreground">{counts.covered} / {counts.total}</bdi>
          <strong className="inline-block min-w-14 text-end">{percent}</strong>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted @md/files:col-start-2 @md/files:row-start-1">
        <div className="h-full rounded-full" style={{ backgroundColor: coverageColor(fraction, true), width: `${100 * fraction}%` }} />
      </div>
    </div>
  );
}
