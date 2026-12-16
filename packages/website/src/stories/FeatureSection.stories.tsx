import type { Meta, StoryObj } from "@storybook/react-vite";
import { FeatureSection } from "../components/website-layout";
import { methods } from "./fixtures/website";
import { InstallChooser } from "../components/website-demos";

const meta = {
  title: "Website/Layout/FeatureSection",
  component: FeatureSection,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: { id: "setup", eyebrow: "Getting started", heading: "Install Elide", children: <InstallChooser label="Install" methods={methods} /> },
} satisfies Meta<typeof FeatureSection>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Split: Story = { args: { split: true } };
