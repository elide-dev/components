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
