import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { CoverageTreemap } from "./coverage-treemap";

const files = [
  { path: "src/a", covered: 75, total: 100 },
  { path: "src/b", covered: 25, total: 50 },
  { path: "tiny", covered: 0, total: 1 },
  { path: "empty", covered: 0, total: 0 },
  { path: "unknown", covered: null, total: null },
];

it("sums measured lines, drills into folders and keeps tiny and unmeasured files in the list", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  render(<CoverageTreemap label="All" files={files} onSelect={select} />);
  expect(screen.getByText("100 / 151 (66.23%)")).toBeVisible();
  expect(screen.getByText("No executable lines")).toBeVisible();
  expect(screen.getByText("Coverage unavailable")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /src\/ [0-9]/ }));
  expect(screen.getByText("100 / 150 (66.67%)")).toBeVisible();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(select).not.toHaveBeenCalled();
  await user.click(screen.getByText("All"));
  await user.click(within(screen.getByRole("list")).getByRole("button", { name: "tiny" }));
  expect(select).toHaveBeenCalledExactlyOnceWith("tiny");
  expect(screen.getByRole("button", { name: /tiny [0-9]/ })).toHaveAttribute("aria-pressed", "true");
});

it("weights area by total lines and ranks rows by missed lines", () => {
  render(<CoverageTreemap label="All" files={[
    { path: "a", total: 150, covered: 149 }, { path: "b", total: 50, covered: 0 },
  ]} selectedPath="b" />);
  const tile = screen.getByRole("button", { name: /b [0-9]/ });
  expect(parseFloat(tile.style.width) * parseFloat(tile.style.height)).toBeCloseTo(2500);
  expect(within(screen.getByRole("list")).getAllByRole("button")[0]).toHaveAccessibleName("b");
  expect(tile).toHaveAttribute("aria-pressed", "true");
});
