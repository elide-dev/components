import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { AreaChart } from "../components/area-chart";
import { releaseFocus } from "./fixtures/focus";

const categories = Array.from({ length: 14 }, (_, i) => ({
  id: "2026-05-" + String(i + 1).padStart(2, "0"), label: "May " + (i + 1),
}));

const meta = {
  title: "Data visualization/Area chart",
  component: AreaChart,
  decorators: [Story => <div className="mx-auto max-w-3xl"><Story /></div>],
  args: {
    label: "Package downloads",
    labels: { empty: "No downloads measured", table: "Daily downloads", reference: "Reference" },
    data: {
      categories, unit: "GiB",
      series: [
        { id: "maven", label: "Maven", tone: "primary", values: [32, 36, 41, 37, 32, 14, 10, 30, 48, 47, 59, 52, 28, 22] },
        { id: "npm", label: "npm", tone: "secondary", values: [13, 15, 21, 19, 18, 15, 12, 20, 25, 20, 26, 30, 24, 16] },
        { id: "oci", label: "OCI", tone: "tertiary", values: [6, 9, 8, 10, 13, 4, 6, 10, 9, 8, 13, 10, 8, 9] },
      ],
    },
  },
} satisfies Meta<typeof AreaChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Stacked: Story = { args: { mode: "stacked" } };

export const ShareByRegistry: Story = {
  args: { mode: "normalized", label: "Share of daily downloads" },
  play: async ({ canvasElement }) => {
    const slider = within(canvasElement).getByRole("slider");
    slider.focus();
    await userEvent.keyboard("{Home}");
    await expect(slider.getAttribute("aria-valuetext")).toContain("GiB");
    await userEvent.keyboard("{End}");
    releaseFocus();
  },
};

export const IncompleteTotals: Story = {
  args: {
    mode: "stacked",
    data: {
      ...meta.args.data,
      series: meta.args.data.series.map(row => row.id !== "npm" ? row : {
        ...row, values: row.values.map((value, i) => i === 7 ? null : value),
      }),
    },
  },
  render: function PartialReport(args) {
    const [selectedId, select] = useState("2026-05-08");
    return (
      <>
        <AreaChart {...args} selectedId={selectedId} onSelect={select} />
        <p className="mt-3 px-1 text-sm text-muted-foreground">
          The npm report for May 8 is missing. The table keeps the two known readings and the plot leaves a gap in the total.
        </p>
      </>
    );
  },
};

export const Overlay: Story = {
  args: { mode: "overlay", data: { ...meta.args.data, series: meta.args.data.series.slice(0, 2) } },
};
