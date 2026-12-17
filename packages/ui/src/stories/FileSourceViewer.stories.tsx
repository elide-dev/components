import type { Meta, StoryObj } from "@storybook/react-vite";
import { FolderTree } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { FileSourceViewer } from "../components/file-source-viewer";
import { files } from "./fixtures/navigation";
import { Report } from "./software-engineering/Report";
import { releaseFocus } from "./fixtures/focus";

const meta = {
  title: "Software Engineering/Source/File viewer", component: FileSourceViewer, args: files,
  decorators: [Story => <Report icon={FolderTree} title="runtime-kit" subtitle="Source files · abc123"><Story /></Report>],
} satisfies Meta<typeof FileSourceViewer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Rename: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("treeitem", { name: "catalog.ts" }));
    await userEvent.click(canvas.getByText("Coverage gaps"));
    const inspect = canvas.getByText("Inspect source");
    await userEvent.click(inspect);
    await expect(canvas.getByText("Missing plan")).toBeVisible();
    await userEvent.click(canvas.getByText("Back to files"));
    await expect(inspect).toHaveFocus();
    releaseFocus();
  },
};
export const PagedDirectory: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("treeitem", { name: "generated" }));
    await userEvent.click(canvas.getByText("Load files"));
    await expect(await canvas.findByText("Plan31.java")).toBeInTheDocument();
    releaseFocus();
    // In Safari the focused load button can pull the viewport past the new rows.
    canvas.getByRole("tree").scrollTop = 0;
    await expect(canvas.getByText("Plan0.java")).toBeVisible();
  },
};

export const Range: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("treeitem", { name: "catalog.ts" }));
    await userEvent.click(canvas.getByText("Inspect source"));
    await expect(canvas.getByRole("link", { name: "src/catalog.ts" })).toHaveAttribute("href", "./examples/runtime-kit.html#abc123-L2-L3");
    releaseFocus();
  },
};
