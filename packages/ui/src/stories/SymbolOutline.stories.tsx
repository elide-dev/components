import type { Meta, StoryObj } from "@storybook/react-vite";
import { ListTree } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";
import { SymbolOutline } from "../components/symbol-outline";
import { explorer, symbols } from "./fixtures/navigation";
import { Report } from "./software-engineering/Report";
import { releaseFocus } from "./fixtures/focus";

const meta = {
  title: "Software Engineering/Docs/Symbol outline", component: SymbolOutline, args: { symbols, labels: explorer },
  decorators: [Story => <Report icon={ListTree} title="API outline" subtitle="Runtime modules · 1.0"><Story /></Report>],
} satisfies Meta<typeof SymbolOutline>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Overloads: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const search = canvas.getByRole("searchbox");
    await userEvent.type(search, "find(int){ArrowDown}{Enter}");
    await expect(canvas.getByRole("link", { name: "find(int)" })).toHaveAttribute("href", "./examples/runtime-kit.html#1.0-find(int)");
    await userEvent.click(canvas.getByText("Reveal in tree"));
    await expect(canvas.getByRole("treeitem", { name: /find\(int\)/ })).toHaveFocus();
    await expect(search).toHaveValue("find(int)");
    releaseFocus();
  },
};
export const MissingInVersion: Story = { args: { selectedId: "lookup-number", symbols: symbols.slice(0, 1) } };
