import type { Meta, StoryObj } from "@storybook/react-vite";
import { EditorFrame } from "../components/website-demos";

const meta = {
  title: "Website/Demos/EditorFrame",
  component: EditorFrame,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen", fitContent: true },
  args: {
    title: "app.ts",
    status: "TypeScript",
    children: (
      <pre style={{ margin: 0, padding: "1rem", overflowX: "auto" }}>
        <code>{'const name: string = "Elide";\nconsole.log(`Hello, ${name}!`);'}</code>
      </pre>
    ),
  },
} satisfies Meta<typeof EditorFrame>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
