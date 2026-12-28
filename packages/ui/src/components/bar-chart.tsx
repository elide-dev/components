import { SummaryNumber } from "./summary-number";
import { summarizeNumber } from "../lib/summary-number";
import { barChartClasses as css } from "../lib/styles/bar-chart";
import { useMemo, useState } from "react";
import type * as React from "react";
import { useMessages } from "../i18n/context";
import { useLocale } from "../i18n/locale-context";
import { BarMark } from "../lib/bar-geometry";
import { type ChartProps, chartColor, chartSymbols, formatChartValue, measured } from "../lib/chart";
import { ChartFrame } from "../lib/chart-frame";
import { comparisonScale } from "../lib/comparison-scale";
import { missedReference } from "../lib/reference";
import { cn } from "../lib/utils";

export interface BarChartProps extends ChartProps {
  /** Vertical columns by default. Horizontal rows retain the supplied order, with values alongside. */
  orientation?: "vertical" | "horizontal";
  /** Grouped by default. Stacks accumulate each sign separately. Diverging also balances the axis around zero. */
  mode?: "grouped" | "stacked" | "diverging" | undefined;
  /**
   * Which side of `reference` is good: "lower" for a budget, "higher" for a target.
   * With one series, a bar on the wrong side is marked as needing a look.
   */
  better?: "lower" | "higher" | undefined;
  /**
   * Horizontal rows only: something to show beside a row's value, by category id. Usually how the value last
   * changed. It sits inside the row's button, so it must not be interactive.
   */
  details?: Readonly<Record<string, React.ReactNode>> | undefined;
  /**
   * Horizontal rows only. Writes each value a row shows, in place of the exact number: a host rounds it and picks its
   * unit ("5.1 s" for 5,126 ms). The exact value stays in the element's title and in the table. `unit` is empty for
   * a part under a stacked bar, whose unit the total carries.
   */
  format?: ((value: number, unit: string) => string) | undefined;
}

interface Interval {
  id: string;
  start: number;
  end: number;
  color: string;
}

function layout({ data, mode = "grouped", reference }: Pick<BarChartProps, "data" | "mode" | "reference">) {
  const stacked = mode !== "grouped";
  const guide = measured(reference) ? reference : 0;
  let low = Math.min(0, guide);
  let high = Math.max(0, guide);
  const rows = data.categories.map((category, i) => {
    let positive = 0, negative = 0;
    const bars = data.series.map((series, j) => {
      const value = series.values[i];
      if (!measured(value)) return null;
      const start = stacked ? (value < 0 ? negative : positive) : 0;
      const end = start + value;
      if (!Number.isFinite(end)) return null;
      negative = Math.min(negative, end);
      positive = Math.max(positive, end);
      return { id: series.id, color: chartColor(series.tone, j), start, end };
    });
    // Preserve exact values in the list but avoid drawing a misleading partial total.
    if (stacked && bars.includes(null)) bars.fill(null);
    else {
      low = Math.min(low, negative);
      high = Math.max(high, positive);
    }
    return { category, bars };
  });
  const extent = Math.max(-low, high) || 1;
  const domain: [number, number] = mode === "diverging" ? [-extent, extent] : [low, high === low ? 1 : high];
  return { rows, domain, stacked };
}

function Tracks({ bars, series, scale, stacked, vertical }: {
  series: ChartProps["data"]["series"];
  bars: (Interval | null)[];
  scale: (value: number) => number;
  stacked: boolean;
  vertical?: boolean;
}) {
  return (
    <span className={cn(css.flex, vertical ? css.verticalTracks : css.horizontalTracks)}
      style={vertical ? { columnGap: `min(3px, ${16 / bars.length}%)` } : undefined}>
      {(stacked ? [bars] : bars.map(bar => [bar])).map((track, i) => (
        <span key={stacked ? "stack" : series[i]!.id} className={cn(css.relative, vertical ? css.columnTrack : stacked ? css.stackedTrack : css.rowTrack)}>
          {!track[0] && <span className={cn(css.referenceLine,
            vertical ? css.horizontalLine : css.verticalLine)}
            style={vertical ? { top: `${scale(0)}%` } : { insetInlineStart: `${scale(0)}%` }} />}
          {track.map(bar => bar && (
            <BarMark key={bar.id} color={bar.color} vertical={vertical} stacked={stacked}
              start={scale(bar.start)} end={scale(bar.end)} />
          ))}
        </span>
      ))}
    </span>
  );
}

/** A stacked row's total. One unobserved part leaves the whole row without one, as it leaves it without a bar. */
function sum(series: ChartProps["data"]["series"], i: number) {
  let total = 0;
  for (const { values } of series) {
    const value = values[i];
    if (!measured(value)) return null;
    total += value;
  }
  // Binary fractions do not add exactly: 24.6 + 12.6 + 5.2 + 7 must read 49.4.
  return Number(total.toPrecision(12));
}

function HorizontalBars({ props, chart, better, details, format }: { props: ChartProps; chart: ReturnType<typeof layout>; better: BarChartProps["better"]; details: BarChartProps["details"]; format: BarChartProps["format"] }) {
  const { data, label, labels, reference, className, selectedId, onSelect } = props;
  const m = useMessages().barChart;
  const { rows, domain: [low, high], stacked } = chart;
  const { locale } = useLocale();
  const [cursor, setCursor] = useState<string>();
  const scale = comparisonScale(high, low);
  // No row is marked until one is chosen: a marked first row reads as a finding.
  const active = rows.find(({ category }) => category.id === (selectedId ?? cursor));
  const observed = rows.some((_, i) => data.series.some(series => measured(series.values[i])));
  const several = data.series.length > 1;
  // Parts of a stack read against one key above the rows; each row then has room for its total.
  const totals = stacked && several;
  const shown = (value: number | null | undefined, unit: string) => {
    if (!measured(value)) return "—";
    if (format) return format(value, unit);
    if (Math.abs(value) < 1000) return formatChartValue(value, unit, locale);
    return <SummaryNumber value={value} unit={unit} embedded />;
  };
  const exact = (value: number | null | undefined) =>
    format && measured(value) ? formatChartValue(value, data.unit, locale) : undefined;
  return (
    <figure className={cn(css.figure, className)}>
      <figcaption className={css.caption}>
        <span className={css.heading}>
          <strong className={css.title}>{label}</strong>
          {data.series.length === 1 && <span className={css.subtitle}>{data.series[0]!.label}</span>}
        </span>
        {several && <span aria-hidden className={css.keys}>
          {data.series.map((series, j) => (
            <span key={series.id} className={css.key}>
              <span className={cn(css.swatch, chartSymbols[j % chartSymbols.length])} style={{ backgroundColor: chartColor(series.tone, j) }} />
              {series.label}
            </span>
          ))}
        </span>}
        {measured(reference) && <span className={css.legend}>
          <span aria-hidden className={css.legendLine} />
          {labels.reference} <bdi>{formatChartValue(reference, data.unit, locale)}</bdi>
        </span>}
      </figcaption>
      {!observed ? <p role="status" className={css.muted}>{labels.empty}</p> : (
        <ul className={totals ? css.stackedList : css.list}>
          {rows.map(({ category, bars }, i) => {
            const total = totals ? sum(data.series, i) : null;
            // One focus stop for the entire row, even when several parts are abbreviated.
            const hasDetail = (value: number | null | undefined) => measured(value) && (format || summarizeNumber(value, locale));
            const hint = several && (hasDetail(total) || data.series.some(s => hasDetail(s.values[i])))
              ? [measured(total) && formatChartValue(total, data.unit, locale),
                ...data.series.map(s => s.label + " " + formatChartValue(s.values[i], data.unit, locale))].filter(Boolean).join(" · ")
              : undefined;
            const detail = details?.[category.id] !== undefined && <span className={css.detail}>{details[category.id]}</span>;
            const missed = data.series.length === 1 ? missedReference(data.series[0]!.values[i], reference, better) : undefined;
            return (
            <li key={category.id} className={css.item}>
              <button type="button" aria-pressed={active?.category.id === category.id}
                className={css.action} data-eld-hint={hint}
                onClick={() => {
                  if (selectedId === undefined) setCursor(category.id);
                  onSelect?.(category.id);
                }}>
                <bdi className={css.selected}>{category.label}</bdi>
                {/* A missed row repaints its one series in the caution color; its position past the line is the second cue. */}
                <span aria-hidden className={css.plot} data-missed={missed}
                  style={missed ? { "--chart-primary": "var(--signal-caution)" } as React.CSSProperties : undefined}>
                  <Tracks series={data.series} bars={bars} scale={scale} stacked={stacked} />
                  {low < 0 && <span className={css.baseline} style={{ insetInlineStart: `${scale(0)}%` }} />}
                  {measured(reference) && <span className={css.reference}
                    style={{ insetInlineStart: `${scale(reference)}%` }} />}
                </span>
                {totals ? (
                  <>
                  <span className={css.stackedValues}>
                    {detail}
                    <bdi className={cn(css.value, css.total)} title={exact(total)}>{shown(total, data.unit)}</bdi>
                  </span>
                  {/* Each part's value under its bar, told apart by the key's marks. */}
                  <span className={css.breakdown}>
                    {data.series.map((series, j) => (
                      <span key={series.id} className={css.series}>
                        <span aria-hidden className={cn(css.swatch, chartSymbols[j % chartSymbols.length])}
                          style={{ backgroundColor: chartColor(series.tone, j) }} />
                        <span className={css.srOnly}>{series.label} </span>
                        <bdi className={css.value} title={exact(series.values[i])}>{shown(series.values[i], "")}</bdi>
                      </span>
                    ))}
                  </span>
                  </>
                ) : (
                <span className={css.values}>
                  {data.series.map((series, j) => (
                    <span key={series.id} className={css.series}>
                      {several && <>
                        <span aria-hidden className={cn(css.swatch, chartSymbols[j % chartSymbols.length])}
                          style={{ backgroundColor: chartColor(series.tone, j) }} />
                        <span className={css.srOnly}>{series.label}</span>
                      </>}
                      {j === 0 && detail}
                      <bdi className={cn(css.value, missed && css.missed)} title={exact(series.values[i])}>
                        {missed && <><span aria-hidden className={css.mark}>{missed === "over" ? "↑" : "↓"}</span><span className={css.srOnly}>{m[missed]} </span></>}
                        {shown(series.values[i], data.unit)}
                      </bdi>
                    </span>
                  ))}
                </span>
                )}
              </button>
            </li>
            );
          })}
        </ul>
      )}
    </figure>
  );
}

/** Compare categories on a common zero-based scale. Signed changes keep their supplied semantic tones. */
export function BarChart({ mode, orientation, better, details, format, ...props }: BarChartProps) {
  const { data, reference } = props;
  const chart = useMemo(() => layout({ mode, data, reference }), [mode, data, reference]);
  if (orientation === "horizontal") return <HorizontalBars props={props} chart={chart} better={better} details={details} format={format} />;
  const { domain, rows, stacked } = chart;
  return (
    <ChartFrame {...props} domain={domain} position="band">
      {({ x, y }) => rows.map(({ category, bars }, i) => (
        <span key={category.id} className={css.marker}
          style={{ left: `${x(i)}%`, width: `${74 / rows.length}%` }}>
          <Tracks series={data.series} bars={bars} scale={y} stacked={stacked} vertical />
        </span>
      ))}
    </ChartFrame>
  );
}
