import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { diagnostics, labels, sarifFindings } from "../stories/fixtures/findings";
import { AnalysisFindings } from "./analysis-findings";

const props = { findings: diagnostics, labels, onSelect: vi.fn() };

it("maps equivalent SARIF and build evidence to the same range and related location", () => {
  expect(sarifFindings).toEqual([diagnostics[0]]);
});

it("reconciles the file and rule summary to the list and selects by stable ID after sorting", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<AnalysisFindings {...props} onSelect={onSelect} />);
  const table = within(screen.getByRole("table"));
  const list = within(screen.getByRole("list"));
  const count = table.getAllByRole("button").reduce((sum, cell) => sum + Number(cell.textContent), 0);
  expect(count).toEqual(list.getAllByRole("listitem").length);
  const pool = table.getByRole("button", { name: /pool.ts · ESLint no-var/ });
  await user.click(pool);
  expect(list.getAllByRole("listitem")).toHaveLength(2);
  await user.click(pool);
  await user.selectOptions(screen.getByRole("combobox", { name: "Sort by" }), "file");
  const last = list.getAllByRole("button").at(-1)!;
  expect(last).toHaveTextContent("pool.ts:3");
  await user.click(last);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("idle");
});

it("retains a selected finding through independent filters and restores keyboard focus on reveal", async () => {
  const user = userEvent.setup();
  render(<AnalysisFindings {...props} />);
  const result = () => screen.getByRole("button", { name: /numeric port/ });
  await user.click(result());
  await user.click(screen.getByRole("button", { name: "Existing 3" }));
  await user.selectOptions(screen.getByRole("combobox", { name: "All tools" }), "ESLint");
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  await user.selectOptions(screen.getByRole("combobox", { name: "All severities" }), "error");
  expect(screen.getByText("No matching findings")).toBeVisible();
  expect(screen.queryByRole("table")).toBeNull();
  const reveal = screen.getByRole("button", { name: /Reveal selection/ });
  reveal.focus();
  await user.keyboard("{Enter}");
  expect(result()).toHaveFocus();
  expect(result()).toHaveAttribute("aria-pressed", "true");
  expect(screen.getAllByRole("listitem")).toHaveLength(5);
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
