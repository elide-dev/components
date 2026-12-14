import type { Meta, StoryObj } from "@storybook/react-vite";
import { History } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";
import { SessionReplay } from "../components/session-replay";
import { session, interrupted } from "./fixtures/operations";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Operations/Session replay", component: SessionReplay, args: session,
  decorators: [Story => <Report icon={History} title="Install session" subtitle="Recorded events · playback never runs commands"><Story /></Report>],
} satisfies Meta<typeof SessionReplay>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Maven: Story = {};

export const EqualTimestamps: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Package · guava/ }));
    await userEvent.click(canvas.getByText("Next event"));
    await expect(canvas.getByText("17 / 23")).toBeVisible();
    await expect(canvas.queryByText(/3 packages resolved/)).toBeNull();
    releaseFocus();
  },
};

export const FirstFailure: Story = {
  args: interrupted,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("No result recorded")).toBeVisible();
    await userEvent.click(canvas.getByText("First failure"));
    await expect(canvas.getByText("elide.pkl@7a2e6c · L12")).toBeVisible();
    await expect(canvas.queryByText("Worker disconnected")).toBeNull();
    releaseFocus();
  },
};
