import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import type { ComponentProps } from "react";
import { cn } from "../lib/utils";

export interface SparklineProps extends Omit<ComponentProps<"svg">, "values" | "children"> {
  /** Equally spaced observations in chronological order. Preserve missing slots as null. */
  values: readonly (number | null)[];
  /** Text equivalent including metric, window, unit and trend or missing state. */
  label: string;
  /** Optional horizontal guide, included in the value domain. */
  reference?: number;
}

function measured(value: number | null | undefined): value is number {
  return value != null && Number.isFinite(value);
}

/** Static, inline trend. Place the latest value and unit alongside the plot. */
export function Sparkline({ values, label, reference, className, ...props }: SparklineProps) {
  let min = measured(reference) ? reference : Infinity;
  let max = measured(reference) ? reference : -Infinity;
  const markers: number[] = [];
  values.forEach((value, i) => {
    if (!measured(value)) return;
    min = Math.min(min, value);
    max = Math.max(max, value);
    // Mark the current sample and any isolated observations, never a stale endpoint.
    if (i === values.length - 1 || (!measured(values[i - 1]) && !measured(values[i + 1]))) {
      markers.push(i);
    }
  });

  const x = scaleLinear([0, values.length - 1], [3, 117]);
  const y = scaleLinear([min, max], [29, 3]);
  const path = line<number | null>()
    .defined(measured)
    .x((_, i) => x(i))
    .y(value => y(value!))(values);

  return (
    <svg viewBox="0 0 120 32" width={120} height={32}
      className={cn("inline-block align-middle text-[var(--primary-emphasis)]", className)}
      {...props} role="img" aria-label={label}>
      <title>{label}</title>
      {measured(reference) && (
        <line x1={0} x2={120} y1={y(reference)} y2={y(reference)}
          className="stroke-muted-foreground" strokeDasharray="3 3" />
      )}
      {path && <path d={path} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />}
      {markers.map(i => <circle key={i} cx={x(i)} cy={y(values[i]!)} r={2.5} fill="currentColor" />)}
    </svg>
  );
}
