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

/** Parts of a whole by row: one key above the rows, each row's total beside its bar and each part's value under it. */
export const StackedRows: Story = {
  args: {
    label: "Executable size by part", orientation: "horizontal", mode: "stacked",
    data: {
      unit: "MB", categories: [{ id: "server", label: "Server" }, { id: "cli", label: "Command line" }],
      series: [
        { id: "code", label: "Code", tone: "primary", values: [132.7, 24.6] },
        { id: "heap", label: "Heap", tone: "secondary", values: [177.3, 12.6] },
        { id: "data", label: "Data", tone: "tertiary", values: [5.8, 5.2] },
        { id: "debug", label: "Debug info", tone: "neutral", values: [27.9, 7] },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: /Server/ })).toHaveTextContent("343.7");
    await expect(canvas.getByRole("button", { name: /Command line/ })).toHaveTextContent("49.4");
    await expect(canvas.getByRole("button", { name: /Server/ })).toHaveAttribute("aria-pressed", "false");
  },
};

/** A ranked list with how each value last changed beside it. */
export const RankedWithDetail: Story = {
  args: {
    label: "Open findings by check", orientation: "horizontal",
    details: { docs: <span className="text-detail text-muted-foreground">↓ 323</span>, size: <span className="text-detail text-muted-foreground">↓ 26</span> },
    data: {
      unit: "", categories: [{ id: "docs", label: "Missing documentation" }, { id: "size", label: "Size limits" }, { id: "lint", label: "Lint" }],
      series: [{ id: "findings", label: "Findings", tone: "neutral", values: [991, 223, 6] }],
    },
  },
};

export const NarrowRows: Story = {
  decorators: [Story => <div style={{ width: "min(400px, 100%)" }}><Story /></div>],
  args: {
    orientation: "horizontal",
    format: value => value.toLocaleString("en-US"),
    data: {
      unit: "KiB", categories: [{ id: "build", label: "Runtime and standard library" }],
      series: [
        { id: "disk", label: "Uncompressed size on disk", tone: "primary", values: [8290] },
        { id: "network", label: "Transferred after compression", tone: "secondary", values: [3727] },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const value = within(canvasElement).getByText("8,290", { selector: "bdi" });
    const range = document.createRange();
    range.selectNodeContents(value);
    await expect(range.getClientRects()).toHaveLength(1);
  },
};
