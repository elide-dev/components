import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { DataTable } from "./data-table";
import { FilterBar } from "./filter-bar";
import { Pagination } from "./pagination";

it("keys cells by column, preserves slot bindings and discloses supplied rows", () => {
  const link = <a href="/a">First</a>;
  const props = roundTrip("DataTable", {
    caption: "Inventory",
    columns: [{ id: "name", label: "Name" }, { id: "count", label: "Count", numeric: true }],
    rows: [{ id: "a", cells: { count: 0, name: link } }, { id: "b", cells: { name: "Second" } }],
    empty: "No results",
    disclosure: { limit: 1, more: "Show all", less: "Show fewer" },
  }, { link });
  expect(renderToString(<DataTable {...props} />)).not.toContain("Second");
  const { rerender } = render(<DataTable {...props} />);
  const table = screen.getByRole("table", { name: "Inventory" });
  expect(screen.getAllByRole("cell").map(cell => cell.textContent)).toEqual(["First", "0"]);
  const toggle = screen.getByRole("button", { name: "Show all" });
  expect(toggle).toHaveAttribute("aria-controls", table.id);
  fireEvent.click(toggle);
  expect(screen.getByText("Second")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
  expect(screen.queryByText("Second")).toBeNull();
  rerender(<DataTable {...props} rows={[]} />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText("No results")).toHaveAttribute("colspan", "2");
});

it("round trips search actions and initially reveals active filters", () => {
  const bindings = { change: vi.fn(), reset: <button>Reset</button>, status: <select aria-label="State" /> };
  const props = roundTrip("FilterBar", {
    query: "old", label: "Find", onQueryChange: bindings.change, actions: bindings.reset,
    options: { label: "Filters", controls: bindings.status, activeCount: 1 },
  }, bindings);
  expect(renderToString(<FilterBar {...props} />)).toContain("open=");
  const { rerender } = render(<FilterBar {...props} />);
  const input = screen.getByRole("searchbox", { name: "Find" });
  expect(input.closest("search")).toHaveAttribute("aria-label", "Find");
  fireEvent.change(input, { target: { value: "new" } });
  expect(bindings.change).toHaveBeenCalledWith("new");
  expect(input).toHaveValue("old");
  expect(screen.getByRole("combobox")).toBeVisible();
  rerender(<FilterBar {...props} query="" options={undefined} />);
  expect(input).toHaveValue("");
  expect(screen.queryByText("Filters")).toBeNull();
});

it("round trips page offsets and bounds partial and empty pages", () => {
  const change = vi.fn();
  const props = roundTrip("Pagination", {
    label: "Records", offset: 10, limit: 10, total: 24, summary: "11–20 of 24",
    next: "Next", previous: "Previous", onOffsetChange: change,
  }, { change });
  const { rerender } = render(<Pagination {...props} />);
  const previous = screen.getByRole("button", { name: "Previous" });
  const next = screen.getByRole("button", { name: "Next" });
  fireEvent.click(previous);
  fireEvent.click(next);
  expect(change.mock.calls).toEqual([[0], [20]]);
  rerender(<Pagination {...props} offset={20} />);
  expect(next).toBeDisabled();
  rerender(<Pagination {...props} offset={0} total={0} />);
  expect(previous).toBeDisabled();
  expect(next).toBeDisabled();
  rerender(<Pagination {...props} limit={0} />);
  expect(next).toBeDisabled();
});
