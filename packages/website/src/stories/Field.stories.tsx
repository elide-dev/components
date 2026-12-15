import type { Meta, StoryObj } from "@storybook/react-vite";
import { Field } from "../components/website-forms";
import { Input } from "../components/website-forms";

const meta = {
  title: "Website/Forms/Field",
  component: Field,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Email", id: "email", children: <Input type="email" id="email" /> },
} satisfies Meta<typeof Field>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Invalid: Story = {
  args: { error: "Enter a valid email address.", children: <Input id="email" type="email" aria-invalid aria-describedby="email-error" /> },
};
