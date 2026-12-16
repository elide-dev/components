import { useMemo, type ReactNode } from "react";
import { useLocale } from "@elide-dev/components/i18n";
import { websiteClasses as css } from "../lib/styles/website";
import { cn } from "@elide-dev/components";

export interface BenchmarkStripPlotProps {
  caption: string;
  unit: string;
  rows: readonly { label: string; version?: string; value: number; stddev: number }[];
  className?: string;
}

/** Symmetric one-standard-deviation whiskers. Include zero and the full interval. */
export function BenchmarkStripPlot({ caption, unit, rows, className }: BenchmarkStripPlotProps) {
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale, { maximumSignificantDigits: 5 }), [locale]);
  let low = 0;
  let high = 0;
  for (const { value, stddev } of rows) {
    if (stddev < 0 || !Number.isFinite(value - stddev) || !Number.isFinite(value + stddev)) {
      throw new RangeError("Expected finite measurements and nonnegative deviations");
    }
    low = Math.min(low, value - stddev);
    high = Math.max(high, value + stddev);
  }
  const scale = high - low || 1;
  return (
    <figure className={cn(css.plot, className)}>
      <figcaption>{caption}</figcaption>
      <dl>
        {rows.map(({ label, version, value, stddev }) => (
          <div key={label}>
            <dt>{label} <small>{version}</small></dt>
            <dd>
              <span aria-hidden="true" className={css.track}>
                <i style={{ insetInlineStart: `${100 * (value - stddev - low) / scale}%`, width: `${200 * stddev / scale}%` }} />
              </span>
              <bdi>{number.format(value)} ± {number.format(stddev)} {unit}</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}

export interface PassRateMeterProps {
  label: string;
  percent: number;
  className?: string;
}

export function PassRateMeter({ label, percent, className }: PassRateMeterProps) {
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 3 }), [locale]);
  if (!(percent >= 0 && percent <= 100)) throw new RangeError("Expected a percentage between 0 and 100");
  return (
    <div className={cn(css.meter, className)}>
      <strong>{number.format(percent / 100)}</strong>
      <meter min={0} max={100} value={percent} aria-label={label} />
      {label}
    </div>
  );
}

export interface EvidencePanelProps {
  caption: ReactNode;
  children: ReactNode;
  sources: ReactNode;
  className?: string;
}

export function EvidencePanel({ caption, children, sources, className }: EvidencePanelProps) {
  return (
    <figure className={cn(css.evidence, className)}>
      {children}
      <figcaption>{caption}<div className={css.actions}>{sources}</div></figcaption>
    </figure>
  );
}
