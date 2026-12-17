import type { Meta, StoryObj } from "@storybook/react-vite";
import { GitCompare } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { ApiChangeViewer } from "../components/api-change-viewer";
import { apiChanges } from "./fixtures/navigation";
import { Report } from "./software-engineering/Report";
import { releaseFocus } from "./fixtures/focus";

const meta = {
  title: "Software Engineering/Docs/API change viewer", component: ApiChangeViewer, args: apiChanges,
  decorators: [Story => <Report icon={GitCompare} title="API changes" subtitle="Compare two releases of runtime-kit"><Story /></Report>],
} satisfies Meta<typeof ApiChangeViewer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Signature: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /find\(long\)/ }));
    await userEvent.selectOptions(canvas.getByRole("combobox", { name: /Baseline/ }), "v1.1");
    await expect(canvas.getByRole("link", { name: "find(long)" })).toHaveAttribute("href", "./examples/runtime-kit.html#2.0-find(long)");
    releaseFocus();
  },
};
export const Removed: Story = { args: { selectedId: "missing" } };
