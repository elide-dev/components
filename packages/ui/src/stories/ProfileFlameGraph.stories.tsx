import type { Meta, StoryObj } from "@storybook/react-vite";
import { Flame } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";
import { ProfileFlameGraph } from "../components/profile-flame-graph";
import { profile } from "./fixtures/investigation";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Profiling/Flame graph", component: ProfileFlameGraph, args: profile,
  decorators: [Story => <Report icon={Flame} title="CPU profile" subtitle="Aggregate call paths · 100 ms"><Story /></Report>],
} satisfies Meta<typeof ProfileFlameGraph>;
export default meta;
type Story = StoryObj<typeof meta>;

async function recursive(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: /main \/ load \/ parse \/ parse 32/ }));
  await expect(canvas.getByRole("link", { name: "Parser source" })).toBeVisible();
  return canvas;
}

export const Recursion: Story = {
  play: async ({ canvasElement }) => {
    await recursive(canvasElement);
    releaseFocus();
  },
};

export const Zoom: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await recursive(canvasElement);
    await userEvent.click(canvas.getByText("Zoom to frame"));
    await expect(canvas.getByRole("button", { name: "Reset" })).toBeEnabled();
    releaseFocus();
  },
};
