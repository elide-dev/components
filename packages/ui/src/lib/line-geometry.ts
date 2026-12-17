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

// Three decimals, as D3 writes its paths.
const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Appends one run of points to a path: a move to the first (or a line, continuing an area's outline), then the
 * smoothed segments. Each point's slope is the harmonic mean of the secants on either side, or flat at a peak or a
 * trough. Points are flat coordinate arrays and segments are joined once, so a run allocates little beyond its text.
 */
function run(out: string[], xs: readonly number[], ys: readonly number[], continued: boolean) {
  const count = xs.length;
  out.push((continued ? "L" : "M") + round(xs[0]!) + "," + round(ys[0]!));
  if (count === 2) out.push("L" + round(xs[1]!) + "," + round(ys[1]!));
  if (count < 3) return;
  const slopes = new Float64Array(count);
  let before = (ys[1]! - ys[0]!) / (xs[1]! - xs[0]! || 1);
  slopes[0] = before;
  for (let i = 1; i < count - 1; i++) {
    const after = (ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]! || 1);
    slopes[i] = before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    before = after;
  }
  slopes[count - 1] = before;
  for (let i = 0; i + 1 < count; i++) {
    const x0 = xs[i]!, y0 = ys[i]!, x1 = xs[i + 1]!, y1 = ys[i + 1]!;
    const reach = ((x1 - x0) * TENSION) / 3;
    out.push(reach
      ? "C" + round(x0 + reach) + "," + round(y0 + slopes[i]! * reach) + "," + round(x1 - reach) + "," +
        round(y1 - slopes[i + 1]! * reach) + "," + round(x1) + "," + round(y1)
      : "L" + round(x1) + "," + round(y1));
  }
}

/** The measured runs of a series, as slot indices; a missing sample ends a run. */
function runs(values: Values) {
  const found: [number, number][] = [];
  for (let i = 0; i < values.length; i++) {
    if (!measured(values[i])) continue;
    let end = i;
    while (end + 1 < values.length && measured(values[end + 1])) end++;
    found.push([i, end]);
    i = end;
  }
  return found;
}

/** The measured line, one smoothed run per stretch between gaps. A lone sample is a closed point. */
export function linePath(values: Values, x: Scale, y: Scale) {
  const out: string[] = [];
  for (const [from, to] of runs(values)) {
    const xs: number[] = [], ys: number[] = [];
    for (let i = from; i <= to; i++) { xs.push(x(i)); ys.push(y(values[i]!)); }
    run(out, xs, ys, false);
    if (from === to) out.push("Z");
  }
  return out.length ? out.join("") : null;
}

/** The area under each measured run: along the values, back along the baseline, closed. */
export function areaPath(values: Values, x: Scale, y: Scale, baseline?: Values) {
  const out: string[] = [];
  for (const [from, to] of runs(values)) {
    const xs: number[] = [], top: number[] = [], bottom: number[] = [], back: number[] = [];
    for (let i = from; i <= to; i++) { xs.push(x(i)); top.push(y(values[i]!)); }
    for (let i = to; i >= from; i--) { back.push(x(i)); bottom.push(y(baseline?.[i] ?? 0)); }
    run(out, xs, top, false);
    run(out, back, bottom, true);
    out.push("Z");
  }
  return out.length ? out.join("") : null;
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

/** Straight segments across each bridged gap: an interpolation, drawn apart from the measured line. */
export function bridgePath(values: Values, x: Scale, y: Scale) {
  return gaps(values).filter(gap => gap.bridged)
    .map(gap => `M${round(x(gap.from))},${round(y(values[gap.from]!))}L${round(x(gap.to))},${round(y(values[gap.to]!))}`).join("") || null;
}
