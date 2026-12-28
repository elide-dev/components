import { preciseFormat } from "../i18n/formatters";
import { useLocale } from "../i18n/locale-context";
import { summarizeNumber } from "../lib/summary-number";
import { evidenceClasses as evidence } from "../lib/styles/evidence";
import { summaryNumberClasses as css } from "../lib/styles/summary-number";

export interface SummaryNumberProps {
  /** The unrounded measurement. A missing value is distinct from zero. */
  value: number | null;
  /** A localized unit already in the same scale as the input. */
  unit?: string | undefined;
  /** Keep all digits visible, for example when comparing close measurements. */
  exact?: boolean | undefined;
  /** Inside a focusable row or link, let the parent own keyboard focus. */
  embedded?: boolean | undefined;
  className?: string | undefined;
}

/**
 * Text in the surrounding type, with an exact machine value and spoken reading.
 * Mount HintLayer once for keyboard and touch disclosure alongside native hover.
 */
export function SummaryNumber({ value, unit, exact, embedded, className }: SummaryNumberProps) {
  const { locale } = useLocale();
  if (value === null || !Number.isFinite(value)) return <span className={className}>—</span>;
  const full = preciseFormat(locale).format(value);
  const short = exact ? undefined : summarizeNumber(value, locale);
  const suffix = unit ? (unit === "%" ? "" : "\u00a0") + unit : "";
  const hint = short ? full + suffix : undefined;
  return (
    <data data-slot="summary-number" value={value} className={className} dir="auto"
      title={hint} data-eld-hint={hint} tabIndex={short && !embedded ? 0 : undefined}>
      {short ? <>
        <span aria-hidden="true">{short}</span>
        <span className={css.srOnly}>{full}</span>
      </> : full}
      {suffix && <span className={evidence.unit}>{suffix}</span>}
    </data>
  );
}
