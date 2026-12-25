import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Badge } from "../components/badge";
import { DataTable } from "../components/data-table";

const meta = {
  title: "Reports/DataTable",
  component: DataTable,
  tags: ["autodocs"],
  args: {
    caption: "Patch inventory",
    columns: [{ id: "name", label: "Repository" }, { id: "status", label: "State" }, { id: "count", label: "Patches", numeric: true }],
    rows: [
      { id: "runtime", cells: { name: <a href="#runtime">Runtime</a>, status: <Badge dot>Open</Badge>, count: 6 } },
      { id: "compiler", cells: { name: "Compiler", status: <Badge variant="supported">Merged</Badge>, count: 2 } },
      { id: "tools", cells: { name: "Tools", status: "Pending", count: 0 } },
    ],
    disclosure: { limit: 2, more: "Show all repositories", less: "Show fewer repositories" },
    empty: "No matching repositories.",
  },
} satisfies Meta<typeof DataTable>;
export default meta;

export const Inventory: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("button", { name: "Show all repositories" });
    await expect(canvas.queryByText("Tools")).toBeNull();
    toggle.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText("Tools")).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard(" ");
    await expect(canvas.queryByText("Tools")).toBeNull();
  },
};
export const Empty: StoryObj<typeof meta> = { args: { rows: [] } };

export const Sortable: StoryObj<typeof meta> = {
  args: {
    columns: [{ id: "name", label: "Repository", sortable: true }, { id: "status", label: "State" }, { id: "count", label: "Patches", numeric: true, sortable: true, first: "descending" }],
    defaultSort: { column: "count", direction: "descending" },
    rows: meta.args.rows.map((row, i) => ({ ...row, order: { name: row.id, count: [6, 2, 0][i] ?? 0 } })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Repository" }));
    await expect(canvas.getByRole("columnheader", { name: "Repository" })).toHaveAttribute("aria-sort", "ascending");
    await expect(canvas.getAllByRole("row")[1]).toHaveTextContent("Compiler");
  },
};
