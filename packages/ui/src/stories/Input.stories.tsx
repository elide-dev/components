import type { Meta, StoryObj } from "@storybook/react-vite";
import { Input } from "../components/website-forms";

const meta = {
  title: "Website/Forms/Input",
  component: Input,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { "aria-label": "Name", placeholder: "Full name" },
} satisfies Meta<typeof Input>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
