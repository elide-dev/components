import type { Meta, StoryObj } from "@storybook/react-vite";
import { MarketingNav } from "../components/website-layout";
import { nav } from "./fixtures/website";

const meta = {
  title: "Website/Layout/MarketingNav",
  component: MarketingNav,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: nav,
} satisfies Meta<typeof MarketingNav>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
