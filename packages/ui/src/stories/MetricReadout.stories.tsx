import type { Meta, StoryObj } from "@storybook/react-vite";
import { Activity } from "../lib/icons";
import { MetricReadout } from "../components/metric-readout";
import { ChangeIndicator } from "../components/change-indicator";
import { StatStrip } from "../components/stat-strip";
import { Report } from "./software-engineering/Report";

const now = Date.UTC(2026, 11, 12, 18, 30);
const meta = {
  title: "Software Engineering/Benchmarking/Metric readout",
  component: MetricReadout,
  args: {
    label: "Shard 03", unit: "tests", sample: { value: 812, at: now - 5000 }, limit: 1000,
    state: "active", now, staleAfter: 60000,
    labels: {
      active: "Active", idle: "Idle", delayed: "Delayed", stale: "Stale",
      disconnected: "Disconnected", missing: "No sample", lastKnown: "Last known",
    },
    trend: { values: [125, 246, 320, 548, 612, 748, 812], label: "Completed tests rose from 125 to 812 over 30 seconds" },
  },
} satisfies Meta<typeof MetricReadout>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Shard: Story = {
  render: args => (
    <StatStrip className="mx-auto max-w-xs" stats={[{ label: "Compiler unit tests", value: <MetricReadout {...args} /> }]} />
  ),
};
export const BuildSummary: Story = {
  render: args => (
    <Report title="Test run" subtitle="Observed at 6:30 PM UTC" icon={Activity}>
      <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2">
        <MetricReadout {...args} className="bg-card p-4" label="Compiler · 03" />
        <MetricReadout {...args} className="bg-card p-4" label="Runtime · 04" state="delayed"
          sample={{ value: 476, at: now - 25000 }}
          trend={{ values: [10, 225, 420, 443, 462, 470, 476], label: "Runtime slowed to 6 tests in the last five seconds" }} />
        <MetricReadout {...args} className="bg-card p-4" label="Network · 05" sample={{ value: 209, at: now - 90000 }}
          trend={{ values: [20, 95, 151, 209, null, null], label: "Network stopped reporting after 209 tests" }} />
        <MetricReadout {...args} className="bg-card p-4" label="Storage · 06" state="disconnected"
          sample={{ value: 628, at: now - 40000 }}
          trend={{ values: [93, 220, 240, 280, 592, 628, null], label: "Storage disconnected after 628 tests" }} />
      </div>
    </Report>
  ),
};
export const Quotas: Story = {
  render: args => (
    <Report title="Build cache" subtitle="Monthly usage" icon={Activity}>
      <MetricReadout {...args} label="Storage" unit="GiB" sample={{ value: 42.125, at: now }} limit={50}
        trend={{ values: [24, 28, null, 36, 38, 42.125], label: "Storage increased to 42.125 GiB over six days" }} />
      <MetricReadout {...args} label="Egress" unit="GiB" sample={{ value: 0, at: now }} state="idle" trend={undefined} />
      <MetricReadout {...args} label="Requests" unit="reads" sample={null} trend={undefined} />
    </Report>
  ),
};
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
/** Daily figures: dates, not seconds, and a status only on the one that is stale. */
export const DailyFigures: Story = {
  args: { status: "exceptions", formatTime: at => day.format(at), limit: undefined, staleAfter: 14 * 86400000 },
  render: args => (
    <div className="mx-auto grid max-w-2xl gap-6 sm:grid-cols-2">
      <MetricReadout {...args} label="Upstream cases" unit="%" sample={{ value: 90.3, at: now }}
        trend={{ values: [80, 82, 86, 89.4, 90.3], label: "Rose from 80% to 90.3%", tone: "improved" }}
        change={<ChangeIndicator direction="up" tone="improved" amount="0.9 pts" label="Up 0.9 points" since="since Dec 11" />} />
      <MetricReadout {...args} label="Faster than the JVM" unit="kernels" sample={{ value: 20, at: now }} limit={37}
        trend={{ values: [24, 24, 21, 20], label: "Fell from 24 to 20", tone: "regressed" }}
        change={<ChangeIndicator direction="down" tone="regressed" amount="1 kernel" label="Down 1 kernel" since="since Dec 10" />} />
      <MetricReadout {...args} label="Build time" unit="ms" sample={{ value: 27.2, at: now - 20 * 86400000 }} trend={undefined} />
    </div>
  ),
};
