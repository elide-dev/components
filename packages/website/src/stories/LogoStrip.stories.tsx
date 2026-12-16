import type { Meta, StoryObj } from "@storybook/react-vite";
import { LogoStrip } from "../components/website-layout";
import { languages } from "./fixtures/website";

const meta = {
  title: "Website/Layout/LogoStrip",
  component: LogoStrip,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Languages", items: languages },
} satisfies Meta<typeof LogoStrip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
