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
  if (covered === null || total === null || !Number.isSafeInteger(covered) || !Number.isSafeInteger(total)
    || covered < 0 || covered > total || total <= 0) {
    return (
      <div className={cn(row, className)}>
        {name}
        <span className="text-muted-foreground">{covered === 0 && total === 0 ? m.empty : m.missing}</span>
      </div>
    );
  }

  const number = new Intl.NumberFormat(locale);
  const fraction = covered / total;
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(fraction);
  const counts = { covered: number.format(covered), total: number.format(total), percent };
  return (
    <div className={cn("min-w-0", className)} role="meter" aria-label={label}
      aria-valuemin={0} aria-valuemax={total} aria-valuenow={covered}
      aria-valuetext={formatMessage(m.value, counts)}>
      <div className={cn(row, "mb-2")}>
        {name}
        <span className="tabular-nums">
          <bdi className="me-3 text-muted-foreground">{counts.covered} / {counts.total}</bdi>
          <strong>{percent}</strong>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary-emphasis" style={{ width: `${100 * fraction}%` }} />
      </div>
    </div>
  );
}
