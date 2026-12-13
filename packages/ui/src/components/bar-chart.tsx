import { useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { BarMark } from "../lib/bar-geometry";
import { type ChartProps, chartColor, chartSymbols, formatChartValue, measured } from "../lib/chart";
import { ChartFrame } from "../lib/chart-frame";
import { comparisonScale } from "../lib/comparison-scale";
import { cn } from "../lib/utils";

export interface BarChartProps extends ChartProps {
  /** Vertical columns by default. Horizontal rows retain the supplied order, with exact values alongside. */
  orientation?: "vertical" | "horizontal";
  /** Grouped by default. Stacks accumulate each sign separately. Diverging also balances the axis around zero. */
  mode?: "grouped" | "stacked" | "diverging";
}

interface Interval {
  id: string;
  start: number;
  end: number;
  color: string;
}

function layout({ data, mode = "grouped", reference }: BarChartProps) {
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

function Tracks({ bars, scale, stacked, vertical }: {
  bars: (Interval | null)[];
  scale: (value: number) => number;
  stacked: boolean;
  vertical?: boolean;
}) {
  return (
    <span className={cn("flex", vertical ? "size-full justify-center" : "w-full flex-col gap-1")}
      style={vertical ? { columnGap: `min(3px, ${16 / bars.length}%)` } : undefined}>
      {(stacked ? [bars] : bars.map(bar => [bar])).map((track, i) => (
        <span key={i} className={cn("relative", vertical ? "h-full min-w-0 max-w-12 flex-1" : "h-2.5 w-full rounded-xs bg-muted")}>
          {!track[0] && <span className={cn("absolute border-dashed border-muted-foreground",
            vertical ? "w-full border-t" : "h-full border-s")}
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

function HorizontalBars({ props, chart }: { props: ChartProps; chart: ReturnType<typeof layout> }) {
  const { data, label, labels, reference, className, selectedId, onSelect } = props;
  const { rows, domain: [low, high], stacked } = chart;
  const { locale } = useLocale();
  const [cursor, setCursor] = useState<string>();
  const scale = comparisonScale(high, low);
  const active = rows.find(({ category }) => category.id === (selectedId ?? cursor)) ?? rows[0];
  const observed = rows.some((_, i) => data.series.some(series => measured(series.values[i])));
  return (
    <figure className={cn("@container min-w-0 rounded-xl border border-border bg-card p-4 text-sm tabular-nums sm:px-6 sm:pt-5", className)}>
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="grid gap-1 wrap-anywhere">
          <strong className="font-display text-lg font-semibold tracking-tight">{label}</strong>
          {data.series.length === 1 && <span className="text-xs text-muted-foreground">{data.series[0].label}</span>}
        </span>
        {measured(reference) && <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span aria-hidden className="w-5 border-t border-dashed border-foreground" />
          {labels.reference} <bdi>{formatChartValue(reference, data.unit, locale)}</bdi>
        </span>}
      </figcaption>
      {!observed ? <p role="status" className="text-muted-foreground">{labels.empty}</p> : (
        <ul className="grid grid-cols-[minmax(0,1fr)_fit-content(55%)] gap-y-1 @md:grid-cols-[minmax(0,25%)_minmax(0,1fr)_fit-content(35%)]">
          {rows.map(({ category, bars }, i) => (
            <li key={category.id} className="col-span-full grid grid-cols-subgrid">
              <button type="button" aria-pressed={active.category.id === category.id}
                className="col-span-full grid min-h-11 cursor-pointer grid-cols-subgrid items-center gap-x-4 gap-y-1 rounded-md px-2 py-2 text-start text-xs wrap-anywhere hover:bg-muted/60 aria-pressed:inset-ring aria-pressed:inset-ring-foreground"
                onClick={() => {
                  if (selectedId === undefined) setCursor(category.id);
                  onSelect?.(category.id);
                }}>
                <bdi className="font-medium">{category.label}</bdi>
                <span aria-hidden className="relative col-span-full row-start-2 @md:col-span-1 @md:col-start-2 @md:row-start-1">
                  <Tracks bars={bars} scale={scale} stacked={stacked} />
                  {low < 0 && <span className="absolute -inset-y-1 border-s border-foreground" style={{ insetInlineStart: `${scale(0)}%` }} />}
                  {measured(reference) && <span className="absolute -inset-y-1 border-s border-dashed border-foreground"
                    style={{ insetInlineStart: `${scale(reference)}%` }} />}
                </span>
                <span className="col-start-2 row-start-1 grid gap-1 @md:col-start-3">
                  {data.series.map((series, j) => (
                    <span key={series.id} className="flex items-center gap-1.5">
                      {data.series.length > 1 && <>
                        <span aria-hidden className={cn("size-2 shrink-0 forced-color-adjust-none", chartSymbols[j % chartSymbols.length])}
                          style={{ backgroundColor: chartColor(series.tone, j) }} />
                        <bdi className="text-muted-foreground">{series.label}</bdi>
                      </>}
                      <bdi className="ms-auto text-end font-mono">{formatChartValue(series.values[i], data.unit, locale)}</bdi>
                    </span>
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** Compare categories on a common zero-based scale. Signed changes keep their supplied semantic tones. */
export function BarChart({ mode, orientation, ...props }: BarChartProps) {
  const chart = layout({ mode, ...props });
  if (orientation === "horizontal") return <HorizontalBars props={props} chart={chart} />;
  const { domain, rows, stacked } = chart;
  return (
    <ChartFrame {...props} domain={domain} position="band">
      {({ x, y }) => rows.map(({ category, bars }, i) => (
        <span key={category.id} className="absolute inset-y-0 -translate-x-1/2"
          style={{ left: `${x(i)}%`, width: `${74 / rows.length}%` }}>
          <Tracks bars={bars} scale={y} stacked={stacked} vertical />
        </span>
      ))}
    </ChartFrame>
  );
}
