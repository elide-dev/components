import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { UsageReport } from "../components/usage-report";
import { fromChartJson, type UsageReportPropsJson } from "../charts/proto";
import report from "./fixtures/cache-usage.json";
import { releaseFocus } from "./fixtures/focus";

// Synthetic, deterministic weekly allowances. The story consumes a standalone ProtoJSON file.
const input: UsageReportPropsJson = report;
const usage = fromChartJson("UsageReport", input);
const meta = {
  title: "Data visualization/Usage report",
  component: UsageReport,
  args: usage,
  decorators: [Story => <div className="mx-auto max-w-5xl"><Story /></div>],
} satisfies Meta<typeof UsageReport>;
export default meta;
type Story = StoryObj<typeof meta>;

export const CacheTraffic: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const days = canvas.getByRole("slider", { name: "Daily transfers" });
    days.focus();
    await userEvent.keyboard("{Home}");
    await expect(canvas.getByText("Transfer mix · Oct 5")).toBeVisible();
    await expect(canvas.getByText("Over allowance by")).toBeVisible();
    await userEvent.click(canvas.getByText("Combined traffic", { selector: "summary > span" }));
    const trend = canvas.getByRole("slider", { name: "Combined traffic" });
    await expect(trend).toHaveValue("0");
    trend.focus();
    await userEvent.keyboard("{End}");
    await expect(days).toHaveValue("13");
    await userEvent.keyboard("{Escape}");
    releaseFocus();
  },
};

export const MissingDay: Story = {
  args: { data: { ...usage.data, series: usage.data.series.map(s => ({ ...s, values: [...s.values.slice(0, -1), null] })) } },
};
export const ZeroAllowance: Story = {
  args: { periods: usage.periods.map(p => ({ ...p, limit: 0 })) },
};
export const UnknownAllowance: Story = {
  args: { periods: usage.periods.map(p => ({ ...p, limit: null })) },
};
