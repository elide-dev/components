import { benchmarkFormat, changeFormat } from "../i18n/formatters";
import { benchmarkComparisonClasses as css } from "../lib/styles/benchmark-comparison";
import { evidenceClasses as evidence } from "../lib/styles/evidence";
import { Disclose } from "../lib/disclose";
import { Quantity } from "../lib/quantity";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { cn, keyed } from "../lib/utils";
import { EmptyState } from "./empty-state";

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
  /** In a narrow container the two values show on hover and focus. "always" keeps them, with their names, under each row. */
  narrowValues?: "hover" | "always" | undefined;
  className?: string;
}

function measured(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}

/** Signed log ratio of candidate to baseline, or null when no ratio exists. */
function shift({ baseline, candidate }: BenchmarkRow) {
  if (!measured(baseline) || !measured(candidate) || baseline === 0) return null;
  return Math.log(candidate / baseline);
}

/**
 * Relative change per row on one shared axis: lower values plot left of the
 * center line and higher values right of it. Before and after meet at the
 * arrow, and both drop out before the plot when the container narrows.
 */
export function BenchmarkComparison({
  rows, unit, better, baselineLabel, candidateLabel, narrowValues = "hover", className,
}: BenchmarkComparisonProps) {
  const { locale } = useLocale();
  const m = useMessages().benchmarkComparison;
  const number = benchmarkFormat(locale);
  const percent = changeFormat(locale);
  const before = baselineLabel ?? m.baseline, after = candidateLabel ?? m.candidate;
  // Ten percent either way is the narrowest span the axis shows.
  const reach = rows.reduce((high, row) => {
    const moved = shift(row);
    return moved !== null && Number.isFinite(moved) ? Math.max(high, Math.abs(moved)) : high;
  }, Math.log(1.1));
  // Symbol units (ms, %, KB) sit tight against the number; word units (files/s) need a thin gap to read as words.
  const unitGap = /^\p{L}{3,}/u.test(unit) ? css.wordUnitGap : evidence.unitGap;
  const value = (measurement: number | null) => measured(measurement) ? number.format(measurement) : "—";

  const keep = narrowValues === "always";
  if (!rows.length) return <EmptyState className={className} />;
  return (
    <div className={cn(css.root, className)}>
      {keep && <p aria-hidden="true" className={css.legend}>{before}<span className={css.readoutArrow}>→</span>{after}</p>}
      <ul className={css.list}>
        <li aria-hidden="true" className={css.row}>
          <span className={cn(css.hint, css.hintBefore)}>{before}</span>
          <span className={cn(css.hint, css.hintAfter)}>{after}</span>
        </li>
        {keyed(rows, row => row.label).map(({ item: row, key }) => {
          const moved = shift(row);
          const changed = moved !== null && moved !== 0;
          const improved = changed && (moved > 0) === (better === "higher");
          const ratio = changed ? Math.abs(row.candidate! - row.baseline!) / row.baseline! : 0;
          const verdict = moved === null ? m.unavailable : !changed ? m.unchanged
            : formatMessage(improved ? m.improved : m.regressed, { percent: percent.format(ratio) });
          const ink = !changed ? css.quiet : improved ? css.improvedInk : css.regressedInk;
          const offset = moved === null ? null : 50 + 46 * Math.max(-1, Math.min(1, moved / reach));
          return (
            // At narrow widths focus reveals the before and after values that hover shows.
            // oxlint-disable-next-line react-doctor/no-noninteractive-tabindex
            <li key={key} tabIndex={0} className={css.row}>
              <span aria-hidden="true" className={cn(css.sign, ink)}>{moved === null ? "" : !changed ? "≈" : moved > 0 ? "↑" : "↓"}</span>
              <span className={cn(evidence.value, css.delta, ink)}>
                <span className={css.srOnly}>{verdict}</span>
                <span aria-hidden="true">{moved === null ? "—" : <Quantity format={percent} value={ratio} />}</span>
              </span>
              <span className={cn(evidence.value, css.before)}>
                <span className={css.srOnly}>{before} </span>
                <bdi>{value(row.baseline)}</bdi>
                {measured(row.baseline) && <span className={cn(evidence.unit, unitGap)}>{unit}</span>}
              </span>
              <span aria-hidden="true" className={css.arrow}>→</span>
              <span className={cn(evidence.value, css.after)}>
                <span className={css.srOnly}>{after} </span>
                <bdi>{value(row.candidate)}</bdi>
                {measured(row.candidate) && <span className={cn(evidence.unit, unitGap)}><span className={css.srOnly}> </span>{unit}</span>}
              </span>
              <Disclose as="bdi" className={css.name}>{row.label}</Disclose>
              <div aria-hidden="true" dir="ltr" className={cn(css.plot, !changed ? css.rest : improved ? css.improved : css.regressed)}>
                <i className={css.zero} />
                {offset !== null && <>
                  <i className={css.reach} style={{ left: `${Math.min(50, offset)}%`, width: `${Math.abs(offset - 50)}%` }} />
                  <i data-dot="" className={css.dot} style={{ left: `${offset}%` }} />
                </>}
              </div>
              <span aria-hidden="true" className={cn(evidence.value, keep ? css.kept : css.readout)}>
                {value(row.baseline)}{measured(row.baseline) && <span className={cn(evidence.unit, unitGap)}>{unit}</span>}
                <span className={css.readoutArrow}>→</span>
                {value(row.candidate)}{measured(row.candidate) && <span className={cn(evidence.unit, unitGap)}>{unit}</span>}
              </span>
            </li>
          );
        })}
        <li aria-hidden="true" dir="ltr" className={cn(css.hint, css.axis)}>
          <span className={css.axisLabel}>↓</span>
          <span className={css.axisLabel}>↑</span>
        </li>
      </ul>
    </div>
  );
}
