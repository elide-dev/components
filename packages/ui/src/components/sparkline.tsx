import { sparklineClasses as css } from "../lib/styles/sparkline";
import { scaleLinear } from "d3-scale";
import type { ComponentProps } from "react";
import { areaPath, bridgePath, gaps, linePath, valueExtent } from "../lib/line-geometry";
import { measured } from "../lib/chart";
import { cn } from "../lib/utils";
import { EmptyValue } from "./empty-state";

export interface SparklineProps extends Omit<ComponentProps<"svg">, "values" | "children"> {
  /** Equally spaced observations in chronological order. Preserve missing slots as null. */
  values: readonly (number | null)[];
  /** Text equivalent including metric, window, unit and trend or missing state. */
  label: string;
  /** Optional horizontal guide, included in the value domain. */
  reference?: number | undefined;
  /** Lines fit the observed range. Filled marks and bars also include zero. */
  variant?: "line" | "area" | "bar";
}

/** Static, inline trend. Place the latest value and unit alongside the plot. */
export function Sparkline({ values, label, reference, variant = "line", className, ...props }: SparklineProps) {
  if (!values.some(value => measured(value))) return <EmptyValue label={label} />;
  const [low, high] = valueExtent([values], reference) ?? [0, 1];
  const x = scaleLinear([0, values.length - 1], [3, 117]);
  const y = scaleLinear(variant === "line" ? [low, high] : [Math.min(0, low), Math.max(0, high)], [29, 3]);
  const path = variant !== "bar" && linePath(values, x, y);
  const fill = variant === "area" && areaPath(values, x, y);
  const slot = 114 / Math.max(1, values.length);
  const width = Math.min(12, slot * 0.76);

  return (
    <svg viewBox="0 0 120 32" width={120} height={32}
      className={cn(css.svg, className)}
      {...props} role="img" aria-label={label}>
      <title>{label}</title>
      {fill && <path d={fill} fill="currentColor" fillOpacity={0.16} />}
      {variant !== "line" && low < 0 && high > 0 &&
        <line x1={0} x2={120} y1={y(0)} y2={y(0)} className={css.strokeMutedForeground} />}
      {measured(reference) && (
        <line x1={0} x2={120} y1={y(reference)} y2={y(reference)}
          className={css.strokeMutedForeground} />
      )}
      {variant !== "bar" && gaps(values).map(gap =>
        <rect key={gap.from} data-gap x={x(gap.from)} width={x(gap.to) - x(gap.from)} y={0} height={32} fill="currentColor" fillOpacity={0.08} />)}
      {variant === "line" && bridgePath(values, x, y) &&
        <path data-bridge d={bridgePath(values, x, y)!} fill="none" stroke="currentColor" strokeWidth={1.5} strokeOpacity={0.5} strokeDasharray="2 3" strokeLinecap="round" />}
      {path && <path d={path} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />}
      {values.map((value, i) => {
        if (!measured(value)) return null;
        if (variant === "bar") {
          const left = 3 + slot * (i + 0.5) - width / 2;
          return value === 0
            ? <line key={left} x1={left} x2={left + width} y1={y(0)} y2={y(0)} stroke="currentColor" />
            : <rect key={left} x={left} y={Math.min(y(0), y(value))} width={width}
              height={Math.abs(y(0) - y(value))} rx={0.7} fill="currentColor" />;
        }
        // Mark the current sample and any isolated observations, never a stale endpoint.
        if (i === values.length - 1 || (!measured(values[i - 1]) && !measured(values[i + 1]))) {
          const cx = x(i);
          return <circle key={cx} cx={cx} cy={y(value)} r={2.5} fill="currentColor" />;
        }
        return null;
      })}
    </svg>
  );
}
