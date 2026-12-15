import type { ChartPropsJson, SparklinePropsJson } from '@elide-dev/components/chart-proto';

self.onmessage = ({ data: chart }: MessageEvent<ChartPropsJson>) => {
  const { categories = [], series = [] } = chart.data ?? {};
  const values = categories.map((_, index) => {
    // A partial regional total would undercount requests. Keep its slot empty.
    if (!series.length) return {};
    let value = 0;
    for (const region of series) {
      const count = region.values?.[index]?.value;
      if (typeof count !== 'number' || !Number.isFinite(count)) return {};
      value += count;
    }
    return { value };
  });
  self.postMessage({ ...(chart.label !== undefined && { label: chart.label }), variant: 'SPARKLINE_VARIANT_BAR', values } satisfies SparklinePropsJson);
};
