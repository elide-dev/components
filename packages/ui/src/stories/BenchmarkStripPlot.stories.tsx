import type { Meta, StoryObj } from "@storybook/react-vite";
import { BenchmarkStripPlot } from "../components/website-evidence";
import { startup } from "./fixtures/website";

const meta = {
  title: "Website/Evidence/BenchmarkStripPlot",
  component: BenchmarkStripPlot,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: startup,
} satisfies Meta<typeof BenchmarkStripPlot>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Zero: Story = { args: { rows: [{ label: "Control", value: 0, stddev: 0 }] } };
