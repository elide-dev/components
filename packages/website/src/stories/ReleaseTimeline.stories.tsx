import type { Meta, StoryObj } from "@storybook/react-vite";
import { ReleaseTimeline } from "../components/website-editorial";

const meta = {
  title: "Website/Editorial/ReleaseTimeline",
  component: ReleaseTimeline,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: {
    releases: [
      { id: "v2", version: "2.0", dateTime: "2026-10-15", date: "October 15", content: "Added support for traces." },
      { id: "v1", version: "1.0", dateTime: "2026-09-03", date: "September 3", content: "Initial release." },
    ],
  },
} satisfies Meta<typeof ReleaseTimeline>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
