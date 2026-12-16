import type { Meta, StoryObj } from "@storybook/react-vite";
import { BlogGrid } from "../components/website-editorial";
import { BlogCard } from "../components/website-editorial";

const meta = {
  title: "Website/Editorial/BlogGrid",
  component: BlogGrid,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: {
    children: <>
      <BlogCard href="#tracing" title="Tracing a request across languages" meta="Engineering · October 15" />
      <BlogCard href="#runtime" title="Inside the runtime" meta="Architecture · October 3" />
    </>,
  },
} satisfies Meta<typeof BlogGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
