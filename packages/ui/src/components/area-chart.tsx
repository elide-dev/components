import { measured, type ChartData, type ChartProps } from "../lib/chart";
import { ChartFrame } from "../lib/chart-frame";
import { valueExtent } from "../lib/line-geometry";
import { LinePlot, type Trace } from "../lib/line-plot";

export interface AreaChartProps extends ChartProps {
  /** Overlay fits signed values. Stacking requires complete nonnegative observations.
   * Normalized stacks use a 0–100 scale (including the reference) and require a positive total. */
  mode?: "overlay" | "stacked" | "normalized";
}

/** Build cumulative boundaries without mutating the original readings used by the table and legend. */
function stack({ series, categories }: ChartData, normalized: boolean): Trace[] {
  const totals = categories.map((_, slot) => {
    let sum = 0;
    for (const row of series) {
      const value = row.values[slot];
      if (!measured(value) || value < 0) return null;
      sum += value;
    }
    return Number.isFinite(sum) && (!normalized || sum > 0) ? sum : null;
  });
  const running = totals.map(() => 0);
  let baseline: (number | null)[] = running.slice();
  return series.map(row => {
    const values = totals.map((sum, slot) => {
      if (sum === null) return null;
      const cumulative = (running[slot] ?? 0) + row.values[slot]!;
      running[slot] = cumulative;
      return normalized ? cumulative / sum * 100 : cumulative;
    });
    const trace = { ...row, baseline, values };
    baseline = values;
    return trace;
  });
}

/** Filled histories share one zero baseline or accumulate into a total per slot. */
export function AreaChart({ mode = "overlay", ...props }: AreaChartProps) {
  const normalized = mode === "normalized";
  const traces = mode === "overlay" ? props.data.series : stack(props.data, normalized);
  const [low, high] = valueExtent(traces.map(row => row.values)) ?? [0, 1];
  return (
    <ChartFrame {...props} normalized={normalized}
      domain={normalized ? [0, 100] : [Math.min(0, low), Math.max(0, high)]}>
      {plot => <LinePlot {...plot} traces={traces} fill />}
    </ChartFrame>
  );
}
