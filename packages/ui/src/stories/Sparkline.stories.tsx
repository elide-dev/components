import type { Meta, StoryObj } from "@storybook/react-vite";
import { Activity } from "lucide-react";
import { Sparkline } from "../components/sparkline";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Data visualization/Sparkline",
  id: "software-engineering-benchmarking-sparkline",
  component: Sparkline,
  args: {
    values: [32, 31, 27, 28, 23, 25, 24, null, 22, 21, 20, 22, 18, 17],
    reference: 25,
    label: "Startup fell from 32 to 17 ms over 14 builds, one missing. Target 25 ms.",
  },
} satisfies Meta<typeof Sparkline>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithReference: Story = {};

export const BuildHistory: Story = {
  render: args => (
    <Report icon={Activity} title="Startup time" subtitle="Last 14 builds · Median duration">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <strong className="font-display text-2xl tabular-nums">{args.values.at(-1) ?? "—"} ms</strong>
          <p className="text-xs text-muted-foreground">Target {args.reference} ms</p>
        </div>
        <Sparkline {...args} className="h-auto w-48 max-w-full" />
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Inspect builds</summary>
        <ol className="mt-2 divide-y divide-border">
          {args.values.map((value, i) => (
            <li key={i} className="flex justify-between py-1 tabular-nums">
              <span>Build {i + 1}</span>
              <span>{value == null ? "No sample" : `${value} ms`}</span>
            </li>
          ))}
        </ol>
      </details>
    </Report>
  ),
};

export const SingleZero: Story = { args: { values: [0], reference: undefined, label: "One sample, 0 ms" } };

export const InMetricRows: Story = {
  render: () => (
    <Report icon={Activity} title="Edge traffic" subtitle="Last 12 hours · Hourly samples">
      <dl className="divide-y divide-border">
        {([
          ["Latency", "28 ms", "line", [43, 35, 34, 32, 35, 49, 46, 41, null, 32, 29, 28], "Fell from 43 to 28 ms. One hour missing."],
          ["Transfer", "23 GiB", "area", [8, 7, 11, 17, 28, 41, 53, 48, 30, 32, 24, 23], "Peaked at 53 GiB, ending at 23 GiB."],
          ["Requests", "6,214", "bar", [970, 843, 2191, 6527, 5052, 4400, 8910, 8230, 7775, 7324, 5811, 6214], "Peaked at 8,910, ending at 6,214."],
        ] as const).map(([label, reading, variant, values, summary]) => (
          <div key={variant} className="grid grid-cols-2 items-center gap-x-4 py-3 first:pt-0 last:pb-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-lg font-semibold">{reading}</dd>
            <dd className="col-start-2 row-span-2 row-start-1">
              <Sparkline className="ms-auto block h-auto w-40 max-w-full" variant={variant} values={values} label={summary} />
            </dd>
          </div>
        ))}
      </dl>
    </Report>
  ),
};
