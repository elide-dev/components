import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { diagnostics, labels, sarifFindings } from "../stories/fixtures/findings";
import { AnalysisFindings } from "./analysis-findings";

const props = { findings: diagnostics, labels, onSelect: vi.fn() };

it("maps equivalent SARIF and build evidence to the same range and related location", () => {
  expect(sarifFindings).toEqual([diagnostics[0]]);
});

it("rolls repeats of one rule into a row that opens to its places, and selects by stable ID", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<AnalysisFindings {...props} onSelect={onSelect} />);
  expect(screen.queryByRole("table")).toBeNull();
  const list = within(screen.getByRole("list", { name: labels.results }));
  expect(list.getAllByRole("listitem")).toHaveLength(3);
  const repeat = list.getByRole("button", { name: /3 places/ });
  expect(repeat).toHaveAttribute("aria-expanded", "false");
  await user.click(repeat);
  expect(repeat).toHaveAttribute("aria-expanded", "true");
  await user.click(list.getByRole("button", { name: "pool.ts:3" }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("idle");
});

it("retains a selected finding through independent filters and restores keyboard focus on reveal", async () => {
  const user = userEvent.setup();
  render(<AnalysisFindings {...props} />);
  const result = () => screen.getByRole("button", { name: "bootstrap.ts:6–8" });
  await user.click(result());
  await user.click(screen.getByRole("button", { name: "Existing 3" }));
  await user.selectOptions(screen.getByRole("combobox", { name: "All tools" }), "ESLint");
  expect(screen.getByRole("button", { name: /2 places/ })).toBeVisible();
  await user.selectOptions(screen.getByRole("combobox", { name: "All severities" }), "error");
  expect(screen.getByText("No matching findings")).toBeVisible();
  const reveal = screen.getByRole("button", { name: /Reveal selection/ });
  reveal.focus();
  await user.keyboard("{Enter}");
  expect(result()).toHaveFocus();
  expect(result()).toHaveAttribute("aria-pressed", "true");
  expect(within(screen.getByRole("list", { name: labels.results })).getAllByRole("listitem")).toHaveLength(3);
});

it("summarizes open findings by severity with repeats rolled up", () => {
  render(<AnalysisFindings {...props} layout="summary" />);
  const counts = screen.getAllByRole("definition").map(node => node.textContent);
  expect(counts).toEqual(["2", "2", "0"]);
  expect(screen.getByText("2 places")).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
});

it("distinguishes unavailable, complete and truncated reports even with zero rows", () => {
  const { rerender } = render(<AnalysisFindings {...props} findings={null} />);
  expect(screen.getByText(labels.missing)).toBeVisible();
  rerender(<AnalysisFindings {...props} findings={[]} />);
  expect(screen.getByText(labels.clean)).toBeVisible();
  rerender(<AnalysisFindings {...props} findings={[]} total={45} />);
  expect(screen.getByText("Partial report · 0 / 45")).toBeVisible();
  expect(screen.queryByText(labels.clean)).toBeNull();
});

it("gives every place its own message when the repeats quote different values", async () => {
  const user = userEvent.setup();
  const row = (id: string, path: string, uses: number) => ({
    id, severity: "warning" as const, status: "new" as const, tool: "oxlint", rule: "no-explicit-any", path, line: 1,
    message: `Unexpected any (${uses} uses).`,
  });
  render(<AnalysisFindings {...props} findings={[row("a", "a.ts", 3), row("b", "b.ts", 5)]} />);
  await user.click(screen.getByRole("button", { name: /2 places/ }));
  expect(screen.getAllByText("Unexpected any (3 uses).")).toHaveLength(2);
  expect(screen.getByText("Unexpected any (5 uses).")).toBeVisible();
});
