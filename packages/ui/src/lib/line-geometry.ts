import { area, line, type CurveGenerator } from "d3-shape";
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

/**
 * A slight smoothing that stays honest. The curve passes through every sample,
 * and its slopes are limited (Fritsch and Carlson) so it never rises above or
 * dips below the values on either side. TENSION shortens the curve handles:
 * 0 draws straight segments, 1 a full monotone spline.
 */
const TENSION = 0.55;

/** The drawing calls a curve makes; a canvas context and D3's path both provide them. */
interface Pen {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(ax: number, ay: number, bx: number, by: number, x: number, y: number): void;
  closePath(): void;
}

class Soft implements CurveGenerator {
  private points: [number, number][] = [];
  private edge = Number.NaN;
  constructor(private readonly context: Pen) {}
  areaStart() { this.edge = 0; }
  areaEnd() { this.edge = Number.NaN; }
  lineStart() { this.points = []; }
  point(x: number, y: number) { this.points.push([+x, +y]); }
  lineEnd() {
    const { points, context } = this;
    const count = points.length;
    if (count) {
      const [x, y] = points[0]!;
      if (this.edge) context.lineTo(x, y); else context.moveTo(x, y);
      const secant = (i: number) => (points[i + 1]![1] - points[i]![1]) / (points[i + 1]![0] - points[i]![0] || 1);
      const slope = (i: number) => {
        if (i === 0) return secant(0);
        if (i === count - 1) return secant(count - 2);
        const [before, after] = [secant(i - 1), secant(i)];
        return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
      };
      for (let i = 0; i + 1 < count; i++) {
        const [x0, y0] = points[i]!;
        const [x1, y1] = points[i + 1]!;
        const reach = ((x1 - x0) * TENSION) / 3;
        if (count === 2 || !reach) context.lineTo(x1, y1);
        else context.bezierCurveTo(x0 + reach, y0 + slope(i) * reach, x1 - reach, y1 - slope(i + 1) * reach, x1, y1);
      }
    }
    if (this.edge || (this.edge !== 0 && count === 1)) context.closePath();
    this.edge = 1 - this.edge;
  }
}

const SMOOTH = (context: Pen) => new Soft(context);

/** D3 ends each segment at a gap, retaining the original slot indices. */
export function linePath(values: Values, x: Scale, y: Scale) {
  return line<number | null>().curve(SMOOTH).defined(measured).x((_, i) => x(i)).y(n => y(n!))(values);
}

export function areaPath(values: Values, x: Scale, y: Scale, baseline?: Values) {
  return area<number | null>()
    .curve(SMOOTH)
    .defined(measured)
    .x((_, i) => x(i))
    .y0((_, i) => y(baseline?.[i] ?? 0))
    .y1(n => y(n!))(values);
}

/** A run of missing samples: the slots that bound it, or the chart's edge where it has no neighbor. */
export interface Gap { from: number; to: number; bridged: boolean }

/** Runs of missing samples. A run with a measured value on both sides can be bridged. */
export function gaps(values: Values): Gap[] {
  const runs: Gap[] = [];
  for (let i = 0; i < values.length; i++) {
    if (measured(values[i])) continue;
    let end = i;
    while (end + 1 < values.length && !measured(values[end + 1])) end++;
    const bridged = i > 0 && end < values.length - 1;
    if (values.length > 1) runs.push({ from: Math.max(0, i - 1), to: Math.min(values.length - 1, end + 1), bridged });
    i = end;
  }
  return runs;
}

// Three decimals, as D3 writes its paths.
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Straight segments across each bridged gap: an interpolation, drawn apart from the measured line. */
export function bridgePath(values: Values, x: Scale, y: Scale) {
  return gaps(values).filter(gap => gap.bridged)
    .map(gap => `M${round(x(gap.from))},${round(y(values[gap.from]!))}L${round(x(gap.to))},${round(y(values[gap.to]!))}`).join("") || null;
}
