import type { Meta, StoryObj } from "@storybook/react-vite";
import { Textarea } from "../components/website-forms";

const meta = {
  title: "Website/Forms/Textarea",
  component: Textarea,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { "aria-label": "Message", placeholder: "How can we help?" },
} satisfies Meta<typeof Textarea>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
