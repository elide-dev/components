import type { Meta, StoryObj } from "@storybook/react-vite";
import { AnnouncementBar } from "../components/website-layout";

const meta = {
  title: "Website/Layout/AnnouncementBar",
  component: AnnouncementBar,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: { children: <a href="https://elide.dev/changelog">Explore the latest release →</a> },
} satisfies Meta<typeof AnnouncementBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
