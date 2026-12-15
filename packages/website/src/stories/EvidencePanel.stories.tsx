import type { Meta, StoryObj } from "@storybook/react-vite";
import { EvidencePanel } from "../components/website-evidence";
import { evidence, startup } from "./fixtures/website";
import { BenchmarkStripPlot } from "../components/website-evidence";

const meta = {
  title: "Website/Evidence/EvidencePanel",
  component: EvidencePanel,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { ...evidence, children: <BenchmarkStripPlot {...startup} /> },
} satisfies Meta<typeof EvidencePanel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
