import type { Meta, StoryObj } from "@storybook/react-vite";
import { MarketingHero } from "../components/website-layout";
import { hero } from "./fixtures/website";

const meta = {
  title: "Website/Layout/MarketingHero",
  component: MarketingHero,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: hero,
} satisfies Meta<typeof MarketingHero>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
