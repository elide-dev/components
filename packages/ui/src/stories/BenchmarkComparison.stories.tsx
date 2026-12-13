import { Timer } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { BenchmarkComparison } from "../components/benchmark-comparison";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Benchmarking/Comparison",
  component: BenchmarkComparison,
  args: {
    rows: [
      { label: "Parse sources", baseline: 40, candidate: 30 },
      { label: "Resolve imports", baseline: 20, candidate: 22 },
      { label: "Emit modules", baseline: 15, candidate: 15 },
    ],
    unit: "ms",
    better: "lower",
  },
  render: args => (
    <Report icon={Timer} title="Build benchmark"
      subtitle={`Median of 30 runs · ${args.better === "lower" ? "Lower" : "Higher"} is better`}>
      <BenchmarkComparison {...args} />
    </Report>
  ),
} satisfies Meta<typeof BenchmarkComparison>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BuildPhases: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bars = canvasElement.querySelectorAll<HTMLElement>("figure [aria-hidden] > div");
    await expect(Array.from(bars, bar => bar.style.width)).toEqual([
      "100%", "75%", "50%", "55%", "37.5%", "37.5%",
    ]);
    for (const label of ["Improved by 25%", "Regressed by 10%", "Unchanged"]) {
      await expect(canvas.getByText(label)).toBeVisible();
    }
  },
};

export const Throughput: Story = {
  args: {
    better: "higher", unit: "files/s", baselineLabel: "v1.5", candidateLabel: "v1.6",
    rows: [
      { label: "Incremental build", baseline: 800, candidate: 1100 },
      { label: "Cache reads", baseline: 0, candidate: 720 },
      { label: "Cache writes", baseline: 375, candidate: null },
    ],
  },
};
