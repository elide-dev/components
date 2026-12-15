import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { RadioGroup } from "../components/website-forms";

const meta = {
  title: "Website/Forms/RadioGroup",
  component: RadioGroup,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Contact by", name: "channel", options: [{ value: "email", label: "Email" }, { value: "phone", label: "Phone" }] },
} satisfies Meta<typeof RadioGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByLabelText("Phone"));
    await expect(canvas.getByLabelText("Phone")).toBeChecked();
  },
};
