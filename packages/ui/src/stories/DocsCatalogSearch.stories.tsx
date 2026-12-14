import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { DocsCatalogSearch } from "../components/doclet";
import { entries } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/DocsCatalogSearch", component: DocsCatalogSearch,
  args: { label: "Search all modules", placeholder: "Search types and members", shortcut: true, empty: "No matching declarations", entries },
  decorators: [Story => <div className="mx-auto min-h-[38rem] max-w-[34rem] pt-4"><Story /></div>],
} satisfies Meta<typeof DocsCatalogSearch>;
export default meta;
export const Search: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("combobox");
    await userEvent.type(input, "plan");
    const results = canvas.getAllByRole("option");
    await expect(results[0]).toHaveTextContent("Planner");
    await userEvent.keyboard("{ArrowDown}");
    await expect(results[1]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowUp}");
  },
};
export const Empty: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("combobox"), "not-a-runtime-type");
    await expect(canvas.getByRole("status")).toHaveTextContent("No matching declarations");
  },
};
