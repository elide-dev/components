import { SummaryNumber } from "./summary-number";
import { summarizePair } from "../lib/summary-number";
import { preciseFormat, changeFormat } from "../i18n/formatters";
import { benchmarkComparisonClasses as css } from "../lib/styles/benchmark-comparison";
import { evidenceClasses as evidence } from "../lib/styles/evidence";
import { BarMark } from "../lib/bar-geometry";
import { Disclose } from "../lib/disclose";
import { Quantity } from "../lib/quantity";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { cn, keyed } from "../lib/utils";
import { ChangeIndicator } from "./change-indicator";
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
  /**
   * "shift" plots each row's relative change around a center line. "bars" draws the two values as bars from zero on
   * one scale, with each value at its bar's end: use it where the sizes themselves are the point.
   */
  plot?: "shift" | "bars" | undefined;
  /** How a row's change is written: a percentage of the baseline, or the factor between the two values ("2.5×"). */
  change?: "percent" | "factor" | undefined;
  /**
   * For the bars plot. "shared" measures every bar against the largest value, so rows compare with each other.
   * "row" measures each row against its own larger value: use it when rows differ by orders of magnitude and the
   * comparison inside a row is the point.
   */
  scale?: "shared" | "row" | undefined;
  /**
   * The bars plot only. Writes each value with its unit, in place of the exact number and `unit`: a host rounds it
   * and picks the unit that suits it ("1.7 s" for 1,740 ms). The exact value stays in the element's title.
   */
  format?: ((value: number, unit: string) => string) | undefined;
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

/** The factor between two values, one decimal under ten: 2.5×, 47×. */
function factorText(row: BenchmarkRow, locale: string) {
  const ratio = Math.max(row.candidate! / row.baseline!, row.baseline! / row.candidate!);
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: ratio < 10 ? 1 : 0 }).format(ratio)}×`;
}

/** What a row's change is, for its color, its sign and its words. */
function judge(row: BenchmarkRow, better: "lower" | "higher") {
  const moved = shift(row);
  const changed = moved !== null && moved !== 0;
  const improved = changed && (moved > 0) === (better === "higher");
  const ratio = changed ? Math.abs(row.candidate! - row.baseline!) / row.baseline! : 0;
  return { moved, changed, improved, ratio };
}

/**
 * Relative change per row on one shared axis: lower values plot left of the
 * center line and higher values right of it. Before and after meet at the
 * arrow, and both drop out before the plot when the container narrows.
 */
export function BenchmarkComparison({
  rows, unit, better, baselineLabel, candidateLabel, narrowValues = "hover", plot = "shift", change = "percent", scale = "shared", format, className,
}: BenchmarkComparisonProps) {
  const { locale } = useLocale();
  const m = useMessages().benchmarkComparison;
  const number = preciseFormat(locale);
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

  const compactPair = ({ baseline, candidate }: BenchmarkRow) =>
    summarizePair(baseline ?? NaN, candidate ?? NaN, locale);
  const reading = (n: number | null, compact: boolean, embedded: boolean) => compact && measured(n)
    ? <SummaryNumber value={n} embedded={embedded} /> : value(n);
  const keep = narrowValues === "always";
  if (!rows.length) return <EmptyState className={className} />;
  if (plot === "bars") {
    const most = (row: BenchmarkRow) => Math.max(measured(row.baseline) ? row.baseline : 0, measured(row.candidate) ? row.candidate : 0);
    const shared = rows.reduce((high, row) => Math.max(high, most(row)), 0) || 1;
    const bar = (measurement: number | null, high: number, color: string, place: string, compact: boolean, quiet?: boolean) => <>
      <span aria-hidden="true" className={cn(css.barsTrack, place)}>
        {measured(measurement) && <BarMark end={100 * measurement / high} color={color} />}
      </span>
      <span className={cn(evidence.value, css.barsValue, place, quiet && css.barsQuiet)}>
        <span className={css.srOnly}>{quiet ? before : after} </span>
        {/* The exact reading for a host-formatted bar must be accessible by keyboard. */}
        {/* oxlint-disable-next-line react-doctor/no-noninteractive-tabindex */}
        {format && measured(measurement) ? <bdi title={`${value(measurement)} ${unit}`} tabIndex={0}>{format(measurement, unit)}</bdi> : <>
          <bdi>{reading(measurement, compact, false)}</bdi>
          {measured(measurement) && <span className={cn(evidence.unit, unitGap)}>{unit}</span>}
        </>}
      </span>
    </>;
    return (
      <div className={cn(css.root, className)}>
        <p aria-hidden="true" className={css.barsKey}>
          <span className={css.barsKeyItem}><span className={css.barsSwatch} style={{ backgroundColor: "var(--chart-neutral)" }} />{before}</span>
          <span className={css.barsKeyItem}><span className={css.barsSwatch} style={{ backgroundColor: "var(--chart-primary)" }} />{after}</span>
        </p>
        <ul className={css.barsList}>
          {keyed(rows, row => row.label).map(({ item: row, key }) => {
            const { moved, changed, improved, ratio } = judge(row, better);
            const verdict = moved === null ? m.unavailable : !changed ? m.unchanged
              : formatMessage(improved ? m.improved : m.regressed, { percent: percent.format(ratio) });
            const compact = !format && compactPair(row);
            const high = scale === "row" ? most(row) || 1 : shared;
            return (
              <li key={key} className={css.barsRow}>
                <Disclose as="bdi" className={css.barsName}>{row.label}</Disclose>
                {bar(row.baseline, high, "var(--chart-neutral)", css.barsBaseline, compact, true)}
                {bar(row.candidate, high, "var(--chart-primary)", css.barsCandidate, compact)}
                {/* The same mark as a change anywhere else: the arrow carries the judgment's color, the amount stays in the text color. */}
                <span className={css.barsVerdict}>
                  {moved === null ? <span className={css.quiet}><span className={css.srOnly}>{verdict}</span><span aria-hidden="true">—</span></span>
                    : <ChangeIndicator direction={!changed ? "flat" : moved > 0 ? "up" : "down"} tone={!changed ? "neutral" : improved ? "improved" : "regressed"}
                      label={verdict} amount={!changed ? m.unchanged : change === "factor" ? factorText(row, locale) : percent.format(ratio)} />}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }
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
          const compact = compactPair(row);
          const hint = compact ? `${before} ${value(row.baseline)} → ${after} ${value(row.candidate)} ${unit}` : undefined;
          const ink = !changed ? css.quiet : improved ? css.improvedInk : css.regressedInk;
          const offset = moved === null ? null : 50 + 46 * Math.max(-1, Math.min(1, moved / reach));
          return (
            // At narrow widths focus reveals the before and after values that hover shows.
            // oxlint-disable-next-line react-doctor/no-noninteractive-tabindex
            <li key={key} tabIndex={0} className={css.row} data-eld-hint={hint}>
              <span aria-hidden="true" className={cn(css.sign, ink)}>{moved === null ? "" : !changed ? "≈" : moved > 0 ? "↑" : "↓"}</span>
              <span className={cn(evidence.value, css.delta, ink)}>
                <span className={css.srOnly}>{verdict}</span>
                <span aria-hidden="true">{moved === null ? "—" : changed && change === "factor" ? factorText(row, locale) : <Quantity format={percent} value={ratio} />}</span>
              </span>
              <span className={cn(evidence.value, css.before)}>
                <span className={css.srOnly}>{before} </span>
                <bdi>{reading(row.baseline, compact, true)}</bdi>
                {measured(row.baseline) && <span className={cn(evidence.unit, unitGap)}>{unit}</span>}
              </span>
              <span aria-hidden="true" className={css.arrow}>→</span>
              <span className={cn(evidence.value, css.after)}>
                <span className={css.srOnly}>{after} </span>
                <bdi>{reading(row.candidate, compact, true)}</bdi>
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
