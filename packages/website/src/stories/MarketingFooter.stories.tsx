import type { Meta, StoryObj } from "@storybook/react-vite";
import { MarketingFooter } from "../components/website-layout";
import { footer } from "./fixtures/website";

const meta = {
  title: "Website/Layout/MarketingFooter",
  component: MarketingFooter,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: footer,
} satisfies Meta<typeof MarketingFooter>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
