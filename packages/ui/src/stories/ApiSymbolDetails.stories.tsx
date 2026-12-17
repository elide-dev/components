import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { ApiSymbolDetails } from "../components/api-symbol-details";
import { find, numeric } from "./fixtures/navigation";
import { releaseFocus } from "./fixtures/focus";

const meta = {
  title: "Software Engineering/Docs/API symbol details", component: ApiSymbolDetails, args: { symbol: find },
  // The component is its own panel; a second frame around it only nests boxes.
  decorators: [Story => <div className="mx-auto max-w-[44rem]"><Story /></div>],
} satisfies Meta<typeof ApiSymbolDetails>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Declaration: Story = {};
export const Preview: Story = {
  args: { previewLabel: "Preview" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole("link", { name: "find(String)" });
    link.focus();
    await waitFor(() => expect(canvas.getByText("example.runtime.HotPath")).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await expect(link).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Preview" }));
    await waitFor(() => expect(canvas.getByText("example.runtime.HotPath")).toBeVisible());
    releaseFocus();
  },
};
export const Sparse: Story = { args: { symbol: numeric } };
