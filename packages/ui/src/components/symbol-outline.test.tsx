import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { explorer, find, numeric, symbols } from "../stories/fixtures/navigation";
import { SymbolOutline } from "./symbol-outline";

it("ranks exact matches and reveals the selected overload, preserving query and other expanded groups", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const props = roundTrip("SymbolOutline", { symbols, labels: explorer, onSelect }, { onSelect });
  const { rerender } = render(<SymbolOutline {...props} />);
  await user.click(screen.getByRole("treeitem", { name: "cache" }));
  const search = screen.getByRole("searchbox");
  await user.type(search, "find");
  expect(screen.getAllByRole("treeitem", { name: /find\(String\)/ })).toHaveLength(2);
  await user.type(search, "(int){ArrowDown}{Enter}");
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(numeric.id);
  await user.click(screen.getByText(explorer.reveal));
  expect(screen.getByRole("treeitem", { name: /find\(int\)/ })).toHaveFocus();
  expect(screen.getByRole("treeitem", { name: "cache" })).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("treeitem", { name: /Unresolved/ })).toBeVisible();
  expect(search).toHaveValue("find(int)");
  rerender(<SymbolOutline {...props} symbols={[find]} />);
  expect(screen.getByRole("status")).toHaveTextContent(explorer.missing);
  expect(screen.queryByRole("link")).toBeNull();
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it("preserves a deep link and caller links without reporting a new navigation", () => {
  const onSelect = vi.fn();
  render(<SymbolOutline symbols={symbols} labels={explorer} selectedId={find.id} onSelect={onSelect} />);
  expect(within(screen.getByRole("tree")).getByRole("treeitem", { selected: true })).toHaveTextContent("find(String)");
  expect(screen.getByRole("link", { name: /Caller/ })).toHaveAttribute("href", find.callers![0]!.href);
  expect(onSelect).not.toHaveBeenCalled();
});

it("routes nested row clicks and keyboard activation to the latest selection handler", async () => {
  const user = userEvent.setup();
  const before = vi.fn();
  const after = vi.fn();
  const view = render(<SymbolOutline symbols={symbols} labels={explorer} onSelect={before} />);
  await user.type(screen.getByRole("searchbox"), "find(int)");
  const row = screen.getByRole("treeitem", { name: /find\(int\)/ });
  view.rerender(<SymbolOutline symbols={symbols} labels={explorer} onSelect={after} />);
  await user.click(within(row).getByText("find(int)"));
  expect(row).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(before).not.toHaveBeenCalled();
  expect(after).toHaveBeenCalledTimes(2);
  expect(after).toHaveBeenLastCalledWith(numeric.id);
});
