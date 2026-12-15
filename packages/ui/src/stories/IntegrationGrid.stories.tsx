import type { Meta, StoryObj } from "@storybook/react-vite";
import { IntegrationGrid } from "../components/website-layout";
import { languages } from "./fixtures/website";

const meta = {
  title: "Website/Layout/IntegrationGrid",
  component: IntegrationGrid,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Languages", items: languages },
} satisfies Meta<typeof IntegrationGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
