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
    const trigger = canvas.getByRole("button", { name: "Watch demo" });
    const document = canvasElement.ownerDocument;
    const page = within(document.body);
    await userEvent.click(trigger);
    // The portal mounts before Base UI moves focus and installs keyboard handling.
    await waitFor(() => {
      const dialog = page.getByRole("dialog", { name: "Runtime walkthrough" });
      expect(dialog).toBeVisible();
      expect(dialog).not.toHaveAttribute("data-starting-style");
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
