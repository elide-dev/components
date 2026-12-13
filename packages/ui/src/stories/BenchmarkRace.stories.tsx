import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { BenchmarkRace } from "../components/benchmark-race";
import { serving } from "./fixtures/engineering";
import { releaseFocus } from "./fixtures/focus";

const meta = {
  title: "Software Engineering/Benchmarking/Race", component: BenchmarkRace,
  args: serving,
  decorators: [Story => <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-5"><Story /></div>],
} satisfies Meta<typeof BenchmarkRace>;
export default meta;
type Story = StoryObj<typeof meta>;

export const HttpServing: Story = {
  render: args => <><BenchmarkRace {...args} /><a className="mt-3 block text-xs underline" href="https://elide.help/docs/benchmarks#http-serving">Measurement details</a></>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Playback speed/ }));
    await expect(canvas.getByRole("slider")).toHaveValue("2.4");
    await expect(canvas.getByText("15")).toBeVisible();
    releaseFocus();
  },
};

export const Duration: Story = {
  args: {
    row: { label: "Build duration", baseline: 500, candidate: 250 }, batchSize: undefined, unit: "ms",
    baselineLabel: "Before", candidateLabel: "After", slowdown: 4, legend: "Completed runs · one crossing per run · 4× slowdown",
    notes: "Sample data · Median of 30 builds",
  },
};
export const Missing: Story = {
  args: { row: { ...serving.row, candidate: null }, error: "Sample error · Candidate did not complete" },
};
