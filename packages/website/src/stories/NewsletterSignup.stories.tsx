import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { NewsletterSignup } from "../components/website-forms";

const meta = {
  title: "Website/Forms/NewsletterSignup",
  component: NewsletterSignup,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Email address", submit: "Subscribe", placeholder: "you@example.com", onSubmit: fn() },
} satisfies Meta<typeof NewsletterSignup>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("textbox"), "test@example.com");
    await userEvent.click(canvas.getByRole("button"));
    await expect(meta.args.onSubmit).toHaveBeenCalledWith("test@example.com");
  },
};

export const Pending: Story = { args: { pending: true, status: "Subscribing…" } };
export const Failure: Story = { args: { error: true, status: "Please try again later." } };
