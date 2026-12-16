import type { Meta, StoryObj } from "@storybook/react-vite";
import { userEvent, within } from "storybook/test";
import { MediaDialog } from "../components/website-demos";
import { demos } from "./fixtures/website";

const meta = {
  title: "Website/Demos/MediaDialog",
  component: MediaDialog,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { title: "Runtime walkthrough", trigger: "Watch demo", children: demos[0].content },
} satisfies Meta<typeof MediaDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: "Watch demo" });
    const document = canvasElement.ownerDocument;
    const page = within(document.body);
    await userEvent.click(trigger);
    await page.findByRole("dialog", { name: "Runtime walkthrough" });
  },
};
