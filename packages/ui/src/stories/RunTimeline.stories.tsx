import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChartGantt } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { RunTimeline } from "../components/run-timeline";
import { timeline } from "./fixtures/operations";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Operations/Run timeline", component: RunTimeline, args: timeline,
  decorators: [Story => <Report icon={ChartGantt} title="Build 813" subtitle="Parallel test shards · publication blocked"><Story /></Report>],
} satisfies Meta<typeof RunTimeline>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FailedShard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const action = canvas.getByText("Open log");
    await userEvent.click(action);
    await expect(canvas.getByText(/AssertionError at line 31/)).toBeVisible();
    await userEvent.click(canvas.getByText("Back to attempt"));
    await expect(action).toHaveFocus();
    releaseFocus();
  },
};

export const Retry: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Retry 1/ }));
    await userEvent.click(canvas.getByText("Open log"));
    await expect(canvas.getByRole("link", { name: "Retry result" })).toHaveAttribute("href", "./examples/build-813.html#b-2");
    releaseFocus();
  },
};

/** Under a headline that gives the totals: the bars, and evidence only for what failed or is chosen. */
export const Compact: Story = { args: { density: "compact" } };
