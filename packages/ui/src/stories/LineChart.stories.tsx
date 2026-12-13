import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { LineChart } from "../components/line-chart";
import { releaseFocus } from "./fixtures/focus";

const categories = Array.from({ length: 14 }, (_, i) => ({
  id: "2026-04-" + String(i + 1).padStart(2, "0"), label: "Apr " + (i + 1),
}));

const meta = {
  title: "Data visualization/Line chart",
  component: LineChart,
  decorators: [Story => <div className="mx-auto max-w-3xl"><Story /></div>],
  args: {
    label: "Edge request latency",
    labels: { empty: "No requests measured", table: "Daily percentiles", reference: "p95 budget" },
    reference: 120,
    data: {
      categories, unit: "ms",
      series: [
        { id: "p95", label: "p95", tone: "primary", values: [89, 95, 84, 88, 102, 158, 127, 115, 92, 96, 78, 83, 90, 81] },
        { id: "p50", label: "Median", tone: "secondary", values: [38, 43, 32, 39, 47, 61, 52, 49, 40, 38, 30, 37, 41, 35] },
      ],
    },
  },
} satisfies Meta<typeof LineChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Percentiles: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const slider = canvas.getByRole("slider");
    slider.focus();
    await userEvent.keyboard("{Home}{ArrowRight}");
    await expect(slider.getAttribute("aria-valuetext")).toContain("95");
    await userEvent.click(canvas.getByText("Daily percentiles"));
    await expect(canvas.getByRole("table")).toBeVisible();
    await userEvent.click(canvas.getByText("Daily percentiles"));
    slider.focus();
    await userEvent.keyboard("{End}");
    releaseFocus();
  },
};

export const CollectionOutage: Story = {
  args: {
    label: "Runtime startup",
    labels: { ...meta.args.labels, table: "Daily measurements", reference: "Target" },
    reference: 30,
    data: {
      categories, unit: "ms",
      series: [{
        id: "startup", label: "Cold start", tone: "primary",
        values: [28, 26, 31, 35, null, null, 23, null, 26, 24, 21, 24, 22, 19],
      }],
    },
  },
};
