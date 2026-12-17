import type { Meta, StoryObj } from "@storybook/react-vite";
import { GitCompare } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { PatchViewer } from "../components/patch-viewer";
import { patch, proposal } from "./fixtures/investigation";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Source/Patch viewer", component: PatchViewer, args: patch,
  decorators: [Story => <Report icon={GitCompare} title="Review runtime changes" subtitle="Recorded Test262 failure · illustrative patch"><Story /></Report>],
} satisfies Meta<typeof PatchViewer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Split: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Split"));
    await userEvent.click(canvas.getByText("Context"));
    await expect(canvas.getByRole("link")).toHaveAttribute("href", "./examples/review.html#head-82-L18-L19");
    releaseFocus();
  },
};

export const Deletion: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Next"));
    await expect(canvas.getByRole("button", { name: /installFallback/ })).toHaveFocus();
    releaseFocus();
  },
};

export const UpdatedHead: Story = {
  args: { initialRange: proposal.candidate, proposal: { ...proposal, id: "review-32", artifact: "image-83",
    candidate: { ...proposal.candidate, revision: "head-83" } }, files: [] },
};
