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
  /** Vertical columns by default. Horizontal rows retain the supplied order, with exact values alongside. */
  orientation?: "vertical" | "horizontal";
  /** Grouped by default. Stacks accumulate each sign separately. Diverging also balances the axis around zero. */
  mode?: "grouped" | "stacked" | "diverging" | undefined;
  /**
   * Which side of `reference` is good: "lower" for a budget, "higher" for a target.
   * With one series, a bar on the wrong side is marked as needing a look.
   */
  better?: "lower" | "higher" | undefined;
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
        <span key={stacked ? "stack" : series[i]!.id} className={cn(css.relative, vertical ? css.columnTrack : css.rowTrack)}>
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

function HorizontalBars({ props, chart, better }: { props: ChartProps; chart: ReturnType<typeof layout>; better: BarChartProps["better"] }) {
  const { data, label, labels, reference, className, selectedId, onSelect } = props;
  const m = useMessages().barChart;
  const { rows, domain: [low, high], stacked } = chart;
  const { locale } = useLocale();
  const [cursor, setCursor] = useState<string>();
  const scale = comparisonScale(high, low);
  const active = rows.find(({ category }) => category.id === (selectedId ?? cursor)) ?? rows[0];
  const observed = rows.some((_, i) => data.series.some(series => measured(series.values[i])));
  return (
    <figure className={cn(css.figure, className)}>
      <figcaption className={css.caption}>
        <span className={css.heading}>
          <strong className={css.title}>{label}</strong>
          {data.series.length === 1 && <span className={css.subtitle}>{data.series[0]!.label}</span>}
        </span>
        {measured(reference) && <span className={css.legend}>
          <span aria-hidden className={css.legendLine} />
          {labels.reference} <bdi>{formatChartValue(reference, data.unit, locale)}</bdi>
        </span>}
      </figcaption>
      {!observed ? <p role="status" className={css.muted}>{labels.empty}</p> : (
        <ul className={css.list}>
          {rows.map(({ category, bars }, i) => {
            const missed = data.series.length === 1 ? missedReference(data.series[0]!.values[i], reference, better) : undefined;
            return (
            <li key={category.id} className={css.item}>
              <button type="button" aria-pressed={active?.category.id === category.id}
                className={css.action}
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
                <span className={css.values}>
                  {data.series.map((series, j) => (
                    <span key={series.id} className={css.series}>
                      {data.series.length > 1 && <>
                        <span aria-hidden className={cn(css.swatch, chartSymbols[j % chartSymbols.length])}
                          style={{ backgroundColor: chartColor(series.tone, j) }} />
                        <bdi className={css.muted}>{series.label}</bdi>
                      </>}
                      <bdi className={cn(css.value, missed && css.missed)}>
                        {missed && <><span aria-hidden className={css.mark}>{missed === "over" ? "↑" : "↓"}</span><span className={css.srOnly}>{m[missed]} </span></>}
                        {formatChartValue(series.values[i], data.unit, locale)}
                      </bdi>
                    </span>
                  ))}
                </span>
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
export function BarChart({ mode, orientation, better, ...props }: BarChartProps) {
  const { data, reference } = props;
  const chart = useMemo(() => layout({ mode, data, reference }), [mode, data, reference]);
  if (orientation === "horizontal") return <HorizontalBars props={props} chart={chart} better={better} />;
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
