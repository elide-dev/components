import type { Meta, StoryObj } from "@storybook/react-vite";
import { Boxes } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { BinaryFootprintTreemap } from "../components/binary-footprint-treemap";
import { imageSize } from "./fixtures/engineering";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Build/Binary footprint treemap", component: BinaryFootprintTreemap, args: imageSize,
  decorators: [Story => <Report icon={Boxes} title="Native image footprint" subtitle="Area shows measured bytes in the current build"><Story /></Report>],
} satisfies Meta<typeof BinaryFootprintTreemap>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NativeImage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "org.example/ 9,216 B" }));
    await userEvent.click(canvas.getByRole("button", { name: "Parser/ 8,192 B" }));
    await userEvent.click(canvas.getByRole("button", { name: "parse() 6,144 B" }));
    await expect(within(canvas.getByRole("list")).getAllByRole("button")[0]).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Build 813" }));
    await expect(canvas.getByText("13,313 B")).toBeVisible();
    releaseFocus();
  },
};
export const MissingMeasurement: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Transferred" }));
    releaseFocus();
  },
};
