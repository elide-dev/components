import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Faq } from "../components/website-layout";
import { questions } from "./fixtures/website";

const meta = {
  title: "Website/Layout/Faq",
  component: Faq,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { items: questions },
} satisfies Meta<typeof Faq>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Where can I find the installation guide?"));
    await expect(canvas.getByRole("link", { name: "Read the installation guide" })).toBeVisible();
  },
};
