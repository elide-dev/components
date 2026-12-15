import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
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
    await userEvent.click(canvas.getByRole("button", { name: "Watch demo" }));
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(page.getByRole("dialog")).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
  },
};
