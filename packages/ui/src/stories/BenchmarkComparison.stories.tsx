import { buildPhases } from "@elide-dev/code-core/fixtures/build-phases";
import { Timer } from "../lib/icons";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { BenchmarkComparison } from "../components/benchmark-comparison";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Benchmarking/Comparison",
  component: BenchmarkComparison,
  args: {
    rows: buildPhases,
    unit: "ms",
    better: "lower",
  },
  render: args => (
    <Report icon={Timer} title="Build benchmark"
      subtitle={`${args.better === "lower" ? "↓" : "↑"} better`}>
      <BenchmarkComparison {...args} />
    </Report>
  ),
} satisfies Meta<typeof BenchmarkComparison>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BuildPhases: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dots = canvasElement.querySelectorAll<HTMLElement>("[data-dot]");
    // Parse got faster, resolve slower and emit did not move: left, right and center.
    const [parse, resolve, emit] = Array.from(dots, dot => parseFloat(dot.style.left));
    await expect(parse).toBeLessThan(50);
    await expect(resolve).toBeGreaterThan(50);
    await expect(emit).toBe(50);
    const rows = canvas.getAllByRole("listitem");
    for (const [index, label] of ["Improved by 25%", "Regressed by 10%", "Unchanged"].entries()) {
      await expect(rows[index]).toHaveTextContent(label);
    }
  },
};

export const Throughput: Story = {
  args: {
    better: "higher", unit: "files/s", baselineLabel: "v1.5", candidateLabel: "v1.6",
    rows: [
      { label: "Incremental build", baseline: 800, candidate: 1100 },
      { label: "Cache reads", baseline: null, candidate: 720 },
      { label: "Cache writes", baseline: 375, candidate: null },
    ],
  },
};

export const NarrowWithValues: Story = {
  args: { narrowValues: "always", baselineLabel: "v1.5", candidateLabel: "v1.6" },
  render: args => <div className="mx-auto w-80"><BenchmarkComparison {...args} /></div>,
};

/** Both values as bars from zero, where the sizes themselves are the point, with the change as a factor. */
export const Bars: Story = {
  args: {
    plot: "bars", change: "factor", unit: "ms", better: "lower", baselineLabel: "Previous release", candidateLabel: "This build",
    rows: [
      { label: "Cold start", baseline: 1740, candidate: 372 },
      { label: "Incremental build", baseline: 219, candidate: 144 },
      { label: "Full build", baseline: 2190, candidate: 2410 },
      { label: "Clean", baseline: 86, candidate: 86 },
      { label: "Package", baseline: 310, candidate: null },
    ],
  },
  play: async ({ canvasElement }) => {
    const rows = within(canvasElement).getAllByRole("listitem");
    for (const [index, label] of ["Improved by 78.6%", "Improved by 34.2%", "Regressed by 10%", "Unchanged", "Relative change unavailable"].entries()) {
      await expect(rows[index]).toHaveTextContent(label);
    }
    await expect(canvasElement.querySelectorAll("[data-bar]")).toHaveLength(9);
  },
};

/** Each row against its own larger value: operations that differ by orders of magnitude. */
export const BarsByRow: Story = {
  args: {
    plot: "bars", change: "factor", scale: "row", unit: "ns", better: "lower", baselineLabel: "Before", candidateLabel: "After",
    rows: [
      { label: "Boundary call", baseline: 200000, candidate: 109 },
      { label: "Field read", baseline: 38, candidate: 14.5 },
      { label: "Arithmetic", baseline: 39, candidate: 24.4 },
    ],
  },
};

export const BarsNarrow: Story = {
  args: { ...Bars.args },
  render: args => <div className="w-64"><BenchmarkComparison {...args} /></div>,
};

/** A host writes each value in the unit that suits it; the exact value is in the title. */
export const BarsFormatted: Story = {
  args: { ...Bars.args, format: (value: number, unit: string) => (value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ${unit}`) },
};
