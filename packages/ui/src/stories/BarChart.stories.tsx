import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { BarChart } from "../components/bar-chart";
import { releaseFocus } from "./fixtures/focus";

const days = Array.from({ length: 12 }, (_, i) => ({ id: `2026-10-${i + 11}`, label: `Oct ${i + 11}` }));
const meta = {
  title: "Data visualization/Bar chart",
  component: BarChart,
  decorators: [Story => <div className="mx-auto max-w-3xl"><Story /></div>],
  args: {
    label: "Daily cache traffic",
    labels: { empty: "No observations", table: "View data", reference: "Reference" },
    data: {
      unit: "GiB", categories: days,
      series: [
        { id: "download", label: "Downloaded", tone: "primary", values: [65, 82, 111, 98, 120, 65, 53, 87, 108, 142, 114, 94] },
        { id: "upload", label: "Uploaded", tone: "secondary", values: [26, 35, 64, 45, 54, 31, 22, 35, 49, 69, 41, 51] },
      ],
    },
  },
} satisfies Meta<typeof BarChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Grouped: Story = {
  play: async ({ canvasElement }) => {
    const slider = within(canvasElement).getByRole("slider");
    slider.focus();
    await userEvent.keyboard("{Home}");
    await expect(slider.getAttribute("aria-valuetext")).toContain("Oct 11");
    await userEvent.keyboard("{End}");
    await expect(slider.getAttribute("aria-valuetext")).toContain("Oct 22");
    releaseFocus();
  },
};

export const Stacked: Story = {
  args: {
    label: "Build time by phase", mode: "stacked", reference: 90,
    labels: { ...meta.args.labels, reference: "Target" },
    data: {
      unit: "s", categories: days,
      series: [
        { id: "compile", label: "Compile", tone: "primary", values: [42, 39, 41, 56, 39, 30, 27, 32, 29, 43, 36, 32] },
        { id: "tests", label: "Test", tone: "secondary", values: [24, 26, 24, 33, 25, 21, 20, 24, 19, 25, 24, 22] },
        { id: "package", label: "Package", tone: "tertiary", values: [11, 13, 13, 14, 12, 10, 9, 11, 9, 12, 11, 10] },
      ],
    },
  },
};

export const Ranked: Story = {
  args: {
    label: "Native image footprint", orientation: "horizontal", reference: 12, better: "lower",
    labels: { ...meta.args.labels, reference: "Module budget" },
    data: {
      unit: "MiB", categories: [
        { id: "runtime", label: "Runtime" }, { id: "icu", label: "Internationalization" },
        { id: "net", label: "Networking" }, { id: "regex", label: "Regular expressions" },
        { id: "zip", label: "Compression" }, { id: "other", label: "Other modules" },
      ],
      series: [{ id: "disk", label: "Size on disk by module", tone: "primary", values: [16.42, 13.07, 10.81, 8.27, 4.41, 1.17] }],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const row = canvas.getByRole("button", { name: /Networking/ });
    await userEvent.click(row);
    await expect(row).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(canvas.getByRole("button", { name: /Runtime/ }));
    releaseFocus();
  },
};

export const Diverging: Story = {
  args: {
    label: "Effect on build duration", mode: "diverging",
    data: {
      unit: "s", categories: days,
      series: [
        { id: "added", label: "New overhead", tone: "negative", values: [4, 7, 6, 11, 8, 4, 5, 12, 9, 7, 4, 6] },
        { id: "saved", label: "Time saved", tone: "positive", values: [-7, -6, -4, -9, 0, -5, -13, -11, -8, -12, -4, -8] },
      ],
    },
  },
};
