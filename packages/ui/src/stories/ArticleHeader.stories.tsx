import type { Meta, StoryObj } from "@storybook/react-vite";
import { ArticleHeader } from "../components/website-editorial";

const meta = {
  title: "Website/Editorial/ArticleHeader",
  component: ArticleHeader,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { title: "Tracing a request across languages", meta: "Engineering · October 15", summary: "Follow a request from TypeScript to Kotlin with OpenTelemetry." },
} satisfies Meta<typeof ArticleHeader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
