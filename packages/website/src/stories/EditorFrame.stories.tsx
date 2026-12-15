import type { Meta, StoryObj } from "@storybook/react-vite";
import { EditorFrame } from "../components/website-demos";
import { demos } from "./fixtures/website";

const meta = {
  title: "Website/Demos/EditorFrame",
  component: EditorFrame,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { title: "app.ts", status: "TypeScript", children: demos[0].content },
} satisfies Meta<typeof EditorFrame>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
