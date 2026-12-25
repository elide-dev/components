import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { DataTable, type DataTableProps } from "./data-table";

const props: DataTableProps = {
  caption: "Sizes", empty: "None",
  columns: [{ id: "name", label: "Name", sortable: true }, { id: "size", label: "Size", numeric: true, sortable: true, first: "descending" }, { id: "note", label: "Note" }],
  rows: [
    { id: "b", cells: { name: "b10", size: "2 MB" }, order: { size: 2000 } },
    { id: "a", cells: { name: "b9", size: "900 kB" }, order: { size: 900 } },
    { id: "c", cells: { name: "a", size: <i>none</i> } },
  ],
};
const names = () => screen.getAllByRole("row").slice(1).map(row => row.firstElementChild!.textContent);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("sorts by the order value, then back to the given order, with missing values last", () => {
  render(<DataTable {...props} />);
  expect(names()).toEqual(["b10", "b9", "a"]);
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "none");
  expect(screen.getByRole("columnheader", { name: "Note" })).not.toHaveAttribute("aria-sort");
  press("Name");
  expect(names()).toEqual(["a", "b9", "b10"]);
  press("Size");
  expect(names()).toEqual(["b10", "b9", "a"]);
  expect(screen.getByRole("columnheader", { name: "Size" })).toHaveAttribute("aria-sort", "descending");
  press("Size");
  expect(names()).toEqual(["b9", "b10", "a"]);
  press("Size");
  expect(names()).toEqual(["b10", "b9", "a"]);
});

it("starts from a default order and applies it before the disclosure limit", () => {
  render(<DataTable {...props} defaultSort={{ column: "name", direction: "ascending" }} disclosure={{ limit: 1, more: "More", less: "Less" }} />);
  expect(names()).toEqual(["a"]);
});

it("leaves the rows alone and reports presses when the host sorts", () => {
  const onSortChange = vi.fn();
  render(<DataTable {...props} hostSorted sort={{ column: "name", direction: "ascending" }} onSortChange={onSortChange} />);
  expect(names()).toEqual(["b10", "b9", "a"]);
  press("Name");
  expect(onSortChange).toHaveBeenCalledWith({ column: "name", direction: "descending" });
});

it("sends its order over the wire", () => {
  const change = vi.fn();
  roundTrip("DataTable", {
    caption: "Sizes", empty: "None", hostSorted: true, sort: { column: "size", direction: "descending" },
    defaultSort: { column: "name", direction: "ascending" }, onSortChange: change,
    columns: [{ id: "size", label: "Size", sortable: true, first: "descending" }],
    rows: [{ id: "a", cells: { size: "2 MB" }, order: { size: 2000, name: "a" } }],
  }, { change });
});
