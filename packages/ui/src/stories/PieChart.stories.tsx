import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { HintLayer } from "../components/hint-layer";
import { PieChart } from "../components/pie-chart";
import { releaseFocus } from "./fixtures/focus";

const meta = {
  title: "Data visualization/Pie chart",
  component: PieChart,
  render: args => <><HintLayer /><PieChart {...args} /></>,
  args: {
    label: "Artifacts by type",
    unit: "MiB",
    slices: [
      { id: "images", label: "Container images", value: 544, tone: "primary" },
      { id: "binaries", label: "Native binaries", value: 256, tone: "secondary" },
      { id: "archives", label: "Archives", value: 160, tone: "tertiary" },
      { id: "symbols", label: "Debug symbols", value: 64, tone: "neutral" },
    ],
    labels: { total: "Total", empty: "No activity", incomplete: "Incomplete measurements. Shares unavailable." },
    className: "mx-auto max-w-3xl",
  },
} satisfies Meta<typeof PieChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Artifacts: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const total = canvas.getByText("1k");
    await expect(total).toBeVisible();
    await userEvent.hover(total);
    await expect(await canvas.findByRole("tooltip")).toHaveTextContent("1,024 MiB");
    await userEvent.unhover(total);
    const symbols = canvas.getByRole("button", { name: /Debug symbols 64\sMiB 6\.3%/ });
    symbols.focus();
    await userEvent.keyboard("{Enter}");
    await expect(symbols).toHaveAttribute("aria-pressed", "true");
    releaseFocus();
  },
};

export const CacheReads: Story = {
  args: {
    label: "Build cache · GET requests", variant: "donut", unit: "reads",
    slices: [
      { id: "hit", label: "Hits", value: 12944, tone: "primary" },
      { id: "miss", label: "Misses", value: 3056, tone: "neutral" },
    ],
  },
};

export const SmallShares: Story = {
  args: {
    label: "Network traffic", unit: "KiB", variant: "donut",
    slices: [
      { id: "cached", label: "Cache", value: 9865, tone: "primary" },
      { id: "origin", label: "Origin", value: 134, tone: "secondary" },
      { id: "peer", label: "Peer", value: 1, tone: "tertiary" },
      { id: "local", label: "Local", value: 0, tone: "neutral" },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const peer = canvas.getByRole("button", { name: /Peer 1\sKiB <0\.1%/ });
    await userEvent.click(peer);
    await expect(peer).toHaveAttribute("aria-pressed", "true");
    releaseFocus();
  },
};

export const Incomplete: Story = {
  args: {
    label: "Storage by region", unit: "GiB",
    slices: [
      { id: "eu", label: "Europe", value: 480, tone: "primary" },
      { id: "na", label: "North America", value: null, tone: "secondary" },
      { id: "ap", label: "Asia Pacific", value: 0, tone: "tertiary" },
    ],
  },
};
