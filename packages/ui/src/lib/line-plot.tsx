import { memo } from "react";
import { linePlotClasses as css } from "./styles/line-plot";
import { chartColor, chartSymbols, measured, type ChartSeries } from "./chart";
import { cn } from "./utils";
import { areaPath, linePath } from "./line-geometry";

/** A stacked trace stores the lower edge separately from its cumulative values. */
export interface Trace extends ChartSeries {
  baseline?: readonly (number | null)[];
}

const dashes = [undefined, "7 4", "2 4", "8 4 2 4"];

interface PlotProps {
  traces: readonly Trace[];
  fill?: boolean | undefined;
  x: (index: number) => number;
  y: (value: number) => number;
}

const TracePaths = memo(function TracePaths({ traces, fill, x, y }: PlotProps) {
  return (
    <svg className={css.svg} viewBox="0 0 100 100" preserveAspectRatio="none">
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
  );
});

/** Stretch only the paths. Selected and isolated observations retain fixed-size symbols. */
export function LinePlot({ traces, fill, x, y, index }: PlotProps & { index: number }) {
  return (
    <>
      <TracePaths traces={traces} fill={fill} x={x} y={y} />
      {traces.map(({ id, values, tone }, i) => values.map((value, slot) => {
        if (!measured(value)) return null;
        if (slot !== index && (measured(values[slot - 1]) || measured(values[slot + 1]))) return null;
        const symbol = chartSymbols[i % chartSymbols.length];
        return (
          <span key={slot === index ? id + ":cursor" : id + ":" + slot} className={cn(css.label,
            slot === index ? css.labelSize35 : css.size3)}
            style={{ left: x(slot) + "%", top: y(value) + "%" }}>
            <span className={cn(css.labelAbsoluteInset0, symbol)} />
            <span className={cn(css.labelAbsoluteInset05, symbol)} style={{ backgroundColor: chartColor(tone, i) }} />
          </span>
        );
      }))}
    </>
  );
}
