import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { HintLayer } from "../components/hint-layer";
import { SummaryNumber } from "../components/summary-number";
import { I18nProvider } from "../i18n/provider";

const meta = {
  title: "Data visualization/Summary number",
  component: SummaryNumber,
  args: { value: 24_101 },
  render: args => <><HintLayer /><p>Ran <SummaryNumber {...args} /> tests.</p></>,
} satisfies Meta<typeof SummaryNumber>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Inline: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const value = canvas.getByText("24k");
    await userEvent.hover(value);
    await expect(await canvas.findByRole("tooltip")).toHaveTextContent("24,101");
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("tooltip")).toBeNull();
    await userEvent.unhover(value);
  },
};

export const Exact: Story = { args: { exact: true } };

export const Localized: Story = {
  render: args => <>
    <HintLayer />
    <I18nProvider locale="ja"><p><SummaryNumber {...args} /> 件のテスト</p></I18nProvider>
    <I18nProvider locale="ar"><p><SummaryNumber {...args} /> اختبار</p></I18nProvider>
  </>,
};
