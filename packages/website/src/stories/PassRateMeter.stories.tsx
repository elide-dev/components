import type { Meta, StoryObj } from "@storybook/react-vite";
import { PassRateMeter } from "../components/website-evidence";

const meta = {
  title: "Website/Evidence/PassRateMeter",
  component: PassRateMeter,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Executed tests passed", percent: 98.25 },
} satisfies Meta<typeof PassRateMeter>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NoPasses: Story = { args: { percent: 0 } };
