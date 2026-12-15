import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { highlightCode } from "@elide-dev/components/components/shiki";
import { EditorFrame } from "../components/website-demos";
import { helloExample, helloSource } from "./fixtures/website";

const meta = {
  title: "Website/Demos/EditorFrame",
  component: EditorFrame,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: { title: "hello.ts", status: "TypeScript", children: null },
} satisfies Meta<typeof EditorFrame>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  // Tokenize before mount so a busy browser cannot defer the example to an idle frame.
  loaders: [async () => ({ helloLines: (await highlightCode(helloSource, "ts")).lines })],
  render: (args, { loaded }) => <EditorFrame {...args}>{helloExample(loaded["helloLines"])}</EditorFrame>,
  play: async ({ canvasElement }) => {
    const source = canvasElement.querySelector('[data-slot="code-block"]')!;
    const terminal = canvasElement.querySelector('[data-slot="terminal"]')!;
    await expect(terminal).toHaveTextContent("elide run hello.ts");
    await expect(terminal).toHaveTextContent("Hello, Elide!");
    const tokens = source.querySelectorAll(".eld-content span");
    const colors = new Set(Array.from(tokens, token => getComputedStyle(token).color));
    await expect(colors.size).toBeGreaterThan(1);
    const left = source.getBoundingClientRect();
    const right = terminal.getBoundingClientRect();
    if (left.top === right.top) {
      await expect(right.left).toBeCloseTo(left.right, 0);
      await expect(right.bottom).toBeCloseTo(left.bottom, 0);
    } else {
      await expect(right.top).toBeCloseTo(left.bottom, 0);
    }
  },
};
