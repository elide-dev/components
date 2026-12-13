import { scaleLinear } from "d3-scale";

/** Share one zero-based domain across both sides of a comparison. */
export function comparisonScale(max: number) {
  const scale = scaleLinear([0, max || 1], [0, 100]);
  return (value: number | null) => value !== null && Number.isFinite(value) && value >= 0 ? `${scale(value)}%` : "0%";
}
