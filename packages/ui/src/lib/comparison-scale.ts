import { scaleLinear } from "d3-scale";

/** Project a shared domain to the inline extent of all the chart's tracks. */
export function comparisonScale(max: number, min = 0) {
  const scale = scaleLinear([min, max === min ? min + 1 : max], [0, 100]);
  return (value: number | null) => value !== null && Number.isFinite(value) && value >= min ? scale(value) : 0;
}
