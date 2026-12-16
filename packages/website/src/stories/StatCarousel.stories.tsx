import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { StatCarousel } from "../components/website-demos";
import { stats } from "./fixtures/website";

const meta = {
  title: "Website/Demos/StatCarousel",
  component: StatCarousel,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Platform", items: stats },
} satisfies Meta<typeof StatCarousel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Languages" }));
    await expect(canvas.getByText("5")).toBeVisible();
  },
};

export const Rotating: Story = { args: { intervalMs: 6000 }, parameters: { chromatic: { disableSnapshot: true } } };
