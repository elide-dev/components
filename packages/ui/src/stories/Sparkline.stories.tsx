import type { Meta, StoryObj } from "@storybook/react-vite";
import { Activity } from "lucide-react";
import { Sparkline } from "../components/sparkline";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Benchmarking/Sparkline",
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
