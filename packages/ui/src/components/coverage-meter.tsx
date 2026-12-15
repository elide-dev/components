import { coverageMeterClasses as css } from "../lib/styles/coverage-meter";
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
  const name = <bdi className={css.bdi}>{label}</bdi>;
  const row = css.row;
  const measurement = lineCoverage(covered, total);
  if (measurement.kind !== "value") {
    return (
      <div className={cn(row, className)}>
        {name}
        <span className={css.textMutedForeground}>{m[measurement.kind]}</span>
      </div>
    );
  }

  const number = new Intl.NumberFormat(locale);
  const { fraction } = measurement;
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(fraction);
  const counts = { covered: number.format(measurement.covered), total: number.format(measurement.total), percent };
  return (
    <div className={cn(css.layout, className)} role={measurement.role} aria-label={label}
      aria-valuemin={0} aria-valuemax={measurement.total} aria-valuenow={measurement.covered}
      aria-valuetext={formatMessage(m.value, counts)}>
      <div className={cn(row, css.layoutMb2MdFilesContents)}>
        {name}
        <span className={css.label}>
          <bdi className={css.bdiMe3TextMutedForeground}>{counts.covered} / {counts.total}</bdi>
          <strong className={css.title}>{percent}</strong>
        </span>
      </div>
      <div className={css.layoutH15OverflowHidden}>
        <div className={css.layoutHFullRoundedFull} style={{ backgroundColor: coverageColor(fraction, true), width: `${100 * fraction}%` }} />
      </div>
    </div>
  );
}
