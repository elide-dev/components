import { fireEvent, render, screen, within } from "@testing-library/react";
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

it("sums measured lines, drills into folders and keeps tiny and unmeasured files listed", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  render(<CoverageTreemap label="All" files={files} onSelect={select} />);
  // 100 / 151 is 66.225%: rounded down, never up.
  expect(screen.getByText("66.2%")).toBeVisible();
  expect(screen.getByText("· 100 / 151")).toBeVisible();
  expect(screen.getByText("· 51 missed")).toBeVisible();
  expect(screen.getByText("No executable lines")).toBeVisible();
  expect(screen.getByText("Coverage unavailable")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /^[0-9.]+% src\/ / }));
  expect(screen.getByText("· 100 / 150")).toBeVisible();
  expect(within(screen.getByRole("list")).getAllByRole("meter")).toHaveLength(2);
  expect(select).not.toHaveBeenCalled();
  await user.click(screen.getByText("All"));
  await user.click(within(screen.getByRole("list")).getByRole("button", { name: "tiny" }));
  expect(select).toHaveBeenCalledExactlyOnceWith("tiny");
  expect(screen.getByRole("button", { name: /^tiny [0-9]/ })).toHaveAttribute("aria-pressed", "true");
});

it("weights area by total or missed lines and ranks rows by missed lines", () => {
  const two = [{ path: "a", total: 150, covered: 149 }, { path: "b", total: 50, covered: 0 }];
  const area = (name: RegExp) => {
    const tile = screen.getByRole("button", { name });
    return parseFloat(tile.style.width) * parseFloat(tile.style.height);
  };
  const { unmount } = render(<CoverageTreemap label="All" files={two} selectedPath="b" />);
  expect(area(/^b [0-9]/) / area(/^a [0-9]/)).toBeCloseTo(1 / 3, 1);
  expect(within(screen.getByRole("list")).getAllByRole("button")[0]).toHaveAccessibleName("b");
  expect(screen.getByRole("button", { name: /^b [0-9]/ })).toHaveAttribute("aria-pressed", "true");
  unmount();
  render(<CoverageTreemap label="All" files={two} size="missed" />);
  // Gaps take a larger share of a small tile, so the ratio runs above 50.
  expect(area(/^b [0-9]/) / area(/^a [0-9]/)).toBeGreaterThan(40);
});

it("rounds down, so a file just short of a gate never reads as meeting it", () => {
  render(<CoverageTreemap label="All" files={[{ path: "a", covered: 7999, total: 10000 }]} thresholds={{ low: 0.5, high: 0.8 }} />);
  expect(screen.getAllByText("79.9%").length).toBeGreaterThan(0);
  expect(screen.getByText("· target 80%")).toBeVisible();

});

it("discloses missed lines on the file button and keeps tile detail exact", () => {
  render(<CoverageTreemap label="All" files={[{ path: "a", covered: 30_000, total: 54_101 }]} />);
  const list = within(screen.getByRole("list"));
  expect(list.getByText("24k")).toBeVisible();
  expect(list.getByRole("button", { name: "a" })).toHaveAttribute("title", "24,101 missed");
  expect(screen.getAllByTitle("24,101")).toHaveLength(2);
  const tile = screen.getByRole("button", { name: /^a [0-9]/ });
  expect(tile).toHaveAccessibleName(/30,000 \/ 54,101 · 24,101 missed/);
  fireEvent.focus(tile);
  expect(screen.getByText("30,000 / 54,101")).toBeVisible();
});

it("names each tile with its counts, missed lines and rank, and shows the same in a card on focus", () => {
  render(<CoverageTreemap label="All" files={files} />);
  const tile = screen.getByRole("button", { name: /^src\/b / });
  expect(tile).toHaveAccessibleName("src/b 50.0% · 25 / 50 · 25 missed · #2 of 3");
  fireEvent.focus(tile);
  expect(screen.getByText("49.0% of missed lines · 82.7% if covered")).toBeInTheDocument();
  fireEvent.keyDown(tile, { key: "Escape" });
  expect(screen.queryByText(/of missed lines/)).toBeNull();
});

it("draws folder labels, file labels or boxes alone", () => {
  const { rerender } = render(<CoverageTreemap label="All" files={files} labels="all" />);
  expect(screen.getByRole("button", { name: /^[0-9.]+% src\/ / })).toBeVisible();
  rerender(<CoverageTreemap label="All" files={files} labels="files" />);
  expect(screen.queryByRole("button", { name: /^[0-9.]+% src\/ / })).toBeNull();
  expect(screen.getByRole("button", { name: /^src\/a / })).toHaveTextContent("a");
  rerender(<CoverageTreemap label="All" files={files} labels="none" />);
  expect(screen.getByRole("button", { name: /^src\/a / })).toBeEmptyDOMElement();
});

it("opens a tile's folder with Shift+Enter", () => {
  render(<CoverageTreemap label="All" files={files} labels="none" />);
  fireEvent.keyDown(screen.getByRole("button", { name: /^src\/a / }), { key: "Enter", shiftKey: true });
  expect(screen.getByText("· 100 / 150")).toBeVisible();
});

it("draws only the map in the map variant, where a tile selects its file", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  render(<CoverageTreemap label="All" files={files} onSelect={select} variant="map" labels="none" />);
  expect(screen.getByRole("group", { name: "All" })).toBeVisible();
  expect(screen.queryByRole("list")).toBeNull();
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.queryByText("No executable lines")).toBeNull();
  await user.click(screen.getByRole("button", { name: /^src\/a [0-9]/ }));
  expect(select).toHaveBeenCalledExactlyOnceWith("src/a");
});

it("colours a file's percentage only when it falls short of the target", () => {
  render(<CoverageTreemap label="All" thresholds={{ low: 0.5, high: 0.8 }}
    files={[{ path: "short", covered: 70, total: 100 }, { path: "met", covered: 90, total: 100 }, { path: "low", covered: 60, total: 100 }]} />);
  const list = within(screen.getByRole("list"));
  const short = list.getByText("70.0%").className, met = list.getByText("90.0%").className;
  expect(met).not.toBe(short);
  expect(list.getByText("60.0%").className).toBe(short);
});

it("keeps the selected file's detail open above the list", () => {
  const files = [
    { path: "src/a.ts", covered: 3, total: 10 },
    { path: "src/lib/b.ts", covered: 9, total: 10 },
  ];
  const { container } = render(<CoverageTreemap label="Coverage" files={files} selectedPath="src/lib/b.ts" />);
  expect(container.querySelector('[data-coverage-detail="src/lib/b.ts"]')).not.toBeNull();
  expect(screen.getByRole("button", { name: "src/lib/b.ts" })).toHaveAttribute("aria-pressed", "true");
});

it("in a compact list folds files at their target behind a count, and unfolds for a selected one", async () => {
  const user = userEvent.setup();
  const met = [{ path: "low", covered: 1, total: 10 }, { path: "ok/a", covered: 9, total: 10 }, { path: "ok/b", covered: 10, total: 10 }];
  const { rerender } = render(<CoverageTreemap label="All" files={met} thresholds={{ low: 0.5, high: 0.8 }} density="compact" summarized />);
  const list = within(screen.getByRole("list"));
  expect(list.getAllByRole("meter")).toHaveLength(1);
  // A summary above gives the percentage and counts; the header keeps what is missed and the target.
  expect(screen.queryByText("· 20 / 30")).toBeNull();
  expect(screen.getByText("10 missed")).toBeVisible();
  const fold = list.getByRole("button", { name: "2 ≥ 80%", expanded: false });
  await user.click(fold);
  expect(list.getAllByRole("meter")).toHaveLength(3);
  await user.click(list.getByRole("button", { name: "2 ≥ 80%", expanded: true }));
  expect(list.getAllByRole("meter")).toHaveLength(1);
  rerender(<CoverageTreemap label="All" files={met} thresholds={{ low: 0.5, high: 0.8 }} density="compact" selectedPath="ok/b" />);
  expect(within(screen.getByRole("list")).getAllByRole("meter")).toHaveLength(3);
});

it("shows a tile's percentage only below the target when asked, and leaves hover detail to the host", () => {
  const two = [{ path: "low", covered: 1, total: 10 }, { path: "met", covered: 9, total: 10 }];
  const { container } = render(<CoverageTreemap label="All" files={two} thresholds={{ low: 0.5, high: 0.8 }} variant="map" tileValues="below" hoverDetail={false} />);
  const tiles = [...container.querySelectorAll<HTMLElement>("button[aria-pressed]")];
  expect(tiles.map(tile => /%/.test(tile.textContent))).toEqual([true, false]);
  fireEvent.pointerEnter(tiles[0]!);
  fireEvent.focus(tiles[0]!);
  expect(screen.queryByText(/of missed lines/)).toBeNull();
});
