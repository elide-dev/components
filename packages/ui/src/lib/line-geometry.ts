import { area, line } from "d3-shape";
import { measured } from "./chart";

type Values = readonly (number | null)[];
type Scale = (n: number) => number;

/** Include any measured reference in the same domain as the observations. */
export function valueExtent(series: readonly Values[], reference?: number): [number, number] | undefined {
  let low = measured(reference) ? reference : Infinity;
  let high = measured(reference) ? reference : -Infinity;
  for (const values of series) {
    for (const value of values) {
      if (!measured(value)) continue;
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  return low <= high ? [low, high] : undefined;
}

/** D3 ends each segment at a gap, retaining the original slot indices. */
export function linePath(values: Values, x: Scale, y: Scale) {
  return line<number | null>().defined(measured).x((_, i) => x(i)).y(n => y(n!))(values);
}

export function areaPath(values: Values, x: Scale, y: Scale, baseline?: Values) {
  return area<number | null>()
    .defined(measured)
    .x((_, i) => x(i))
    .y0((_, i) => y(baseline?.[i] ?? 0))
    .y1(n => y(n!))(values);
}
