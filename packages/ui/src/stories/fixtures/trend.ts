import type { TrendDetailProps } from "../../components/trend-detail";

export const startupTrend: TrendDetailProps = {
  label: "Median startup",
  description: "Startup fell from 32 to 17 ms over 14 builds, one missing. Target 25 ms.",
  unit: "ms",
  reference: 25, better: "lower",
  defaultExpanded: true,
  labels: {
    run: "Build", time: "Observed", history: "Build history", missing: "No sample",
    empty: "No builds in this interval", stale: "Stale", reference: "Target", open: "Open run",
  },
  samples: [32, 31, 27, 28, 23, 25, 24, null, 22, 21, 20, 22, 18, 17].map((value, i) => ({
    id: `build-${i + 1}`, label: `#${i + 1}`, at: Date.UTC(2026, 11, 1, 10, i * 10),
    value, href: `#build-${i + 1}`,
  })),
};
