import type { Meta, StoryObj } from "@storybook/react-vite";
import { BlogCard } from "../components/website-editorial";

const meta = {
  title: "Website/Editorial/BlogCard",
  component: BlogCard,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { href: "#tracing", title: "Tracing a request across languages", meta: "Engineering · October 15", summary: "Follow a request from TypeScript to Kotlin with OpenTelemetry." },
} satisfies Meta<typeof BlogCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
