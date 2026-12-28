import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { HintLayer } from "../components/hint-layer";
import { NumberCard } from "../components/number-card";

const meta = {
  title: "Data visualization/Number card",
  component: NumberCard,
  args: { label: "Tests run", value: 24_101 },
  parameters: { layout: "centered" },
  render: args => <><HintLayer /><NumberCard {...args} /></>,
} satisfies Meta<typeof NumberCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Headline: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Tests run")).toBeVisible();
    const value = canvas.getByText("24k").closest("data")!;
    value.focus();
    await expect(value).toHaveFocus();
    const hint = await canvas.findByRole("tooltip");
    await expect(hint).toHaveTextContent("24,101");
    const label = canvas.getByText("Tests run").getBoundingClientRect();
    const popup = hint.getBoundingClientRect();
    await expect(popup.bottom <= label.top || popup.top >= label.bottom).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("tooltip")).toBeNull();
    value.blur();
  },
};
export const WithUnit: Story = { args: { label: "Cache traffic", value: 1_216_429, unit: "MiB" } };
export const Missing: Story = { args: { value: null } };
