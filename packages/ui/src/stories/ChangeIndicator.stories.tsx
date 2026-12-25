import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChangeIndicator } from "../components/change-indicator";
import { StatStrip } from "../components/stat-strip";

const meta = {
  title: "Software Engineering/Benchmarking/Change indicator",
  component: ChangeIndicator,
  args: { direction: "up", tone: "improved", amount: "0.9 pts", label: "Up 0.9 points", since: "since Dec 24" },
} satisfies Meta<typeof ChangeIndicator>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Share: Story = {};
export const Judgments: Story = {
  render: args => (
    <div className="grid justify-items-start gap-3">
      <ChangeIndicator {...args} />
      <ChangeIndicator direction="down" tone="improved" amount="14%" label="Down 14 percent" since="since v1.5" />
      <ChangeIndicator direction="up" tone="regressed" amount="81%" label="Up 81 percent" since="since Dec 1" />
      <ChangeIndicator direction="flat" tone="neutral" amount="No change" label="No change" since="since Dec 23" />
    </div>
  ),
};
export const InStats: Story = {
  render: args => (
    <StatStrip stats={[
      { label: "Cases that pass", value: <span className="grid justify-items-start gap-1">90.3%<ChangeIndicator {...args} /></span> },
      { label: "Test time", value: <span className="grid justify-items-start gap-1">46.9 ms<ChangeIndicator direction="up" tone="regressed" amount="81%" label="Up 81 percent" since="since Dec 1" /></span> },
    ]} />
  ),
};
