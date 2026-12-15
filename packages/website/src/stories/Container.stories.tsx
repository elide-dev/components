import type { Meta, StoryObj } from "@storybook/react-vite";
import { Container } from "../components/website-layout";

const meta = {
  title: "Website/Layout/Container",
  component: Container,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { children: "Elide Technologies" },
} satisfies Meta<typeof Container>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
