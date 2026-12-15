import type { Meta, StoryObj } from "@storybook/react-vite";
import { FormStatus } from "../components/website-forms";

const meta = {
  title: "Website/Forms/FormStatus",
  component: FormStatus,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { children: "Thanks for reaching out." },
} satisfies Meta<typeof FormStatus>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Failure: Story = { args: { error: true, children: "Check your email address." } };
