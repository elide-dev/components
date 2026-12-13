import { chartColor, measured, type ChartSeries } from "./chart";
import { chartSymbols } from "./chart-frame";
import { cn } from "./utils";
import { areaPath, linePath } from "./line-geometry";

/** A stacked trace stores the lower edge separately from its cumulative values. */
export interface Trace extends ChartSeries {
  baseline?: readonly (number | null)[];
}

const dashes = [undefined, "7 4", "2 4", "8 4 2 4"];

/** Stretch only the paths. Selected and isolated observations retain fixed-size symbols. */
export function LinePlot({ traces, fill, x, y, index }: {
  traces: readonly Trace[];
  fill?: boolean;
  x: (index: number) => number;
  y: (value: number) => number;
  index: number;
}) {
  return (
    <>
      <svg className="absolute inset-0 size-full overflow-visible forced-color-adjust-none" viewBox="0 0 100 100" preserveAspectRatio="none">
        {fill && traces.map(({ id, values, baseline, tone }, i) => {
          const shape = areaPath(values, x, y, baseline);
          return shape && <path key={id} d={shape} fill={chartColor(tone, i)} fillOpacity={baseline ? 0.62 : 0.16} />;
        })}
        {traces.map(({ id, values, tone, baseline }, i) => {
          const path = linePath(values, x, y);
          return path && (
            <path key={id} d={path} fill="none" stroke={chartColor(tone, i)} vectorEffect="non-scaling-stroke"
              strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={baseline ? undefined : dashes[i % dashes.length]} />
          );
        })}
      </svg>
      {traces.map(({ id, values, tone }, i) => values.map((value, slot) => {
        if (!measured(value)) return null;
        if (slot !== index && (measured(values[slot - 1]) || measured(values[slot + 1]))) return null;
        const symbol = chartSymbols[i % chartSymbols.length];
        return (
          <span key={id + slot} className={cn("absolute -translate-x-1/2 -translate-y-1/2 forced-color-adjust-none",
            slot === index ? "size-3.5" : "size-3")}
            style={{ left: x(slot) + "%", top: y(value) + "%" }}>
            <span className={cn("absolute inset-0 bg-card forced-colors:bg-[Canvas]", symbol)} />
            <span className={cn("absolute inset-0.5", symbol)} style={{ backgroundColor: chartColor(tone, i) }} />
          </span>
        );
      }))}
    </>
  );
}
