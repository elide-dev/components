import type { ChartProps } from "../lib/chart";
import { ChartFrame } from "../lib/chart-frame";
import { valueExtent } from "../lib/line-geometry";
import { LinePlot } from "../lib/line-plot";

export type LineChartProps = ChartProps;

/** Compare equally spaced series on one scale. Null observations leave gaps. */
export function LineChart(props: LineChartProps) {
  const { series } = props.data;
  const domain = valueExtent(series.map(row => row.values)) ?? [0, 1];
  return (
    <ChartFrame {...props} domain={domain}>
      {plot => <LinePlot {...plot} traces={series} />}
    </ChartFrame>
  );
}
