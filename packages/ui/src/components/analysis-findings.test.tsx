import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { diagnostics, labels, sarifFindings } from "../stories/fixtures/findings";
import { analysisFindingsClasses as css } from "../lib/styles/analysis-findings";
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
  await user.click(within(screen.getByRole("group", { name: labels.severity })).getByRole("button", { name: /^Error/ }));
  expect(screen.getByText("No matching findings")).toBeVisible();
  const reveal = screen.getByRole("button", { name: /Reveal selection/ });
  reveal.focus();
  await user.keyboard("{Enter}");
  expect(result()).toHaveFocus();
  expect(result()).toHaveAttribute("aria-pressed", "true");
  expect(within(screen.getByRole("list", { name: labels.results })).getAllByRole("listitem")).toHaveLength(3);
});

it("summarizes open findings by severity with repeats rolled up", () => {
  const { container } = render(<AnalysisFindings {...props} layout="summary" />);
  const counts = [...container.querySelectorAll("data")].map(node => node.textContent);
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

it("discloses large partial totals without abbreviating source coordinates", () => {
  const finding = { ...diagnostics[0]!, path: "a.ts", line: 24_101, endLine: 24_101 };
  render(<AnalysisFindings {...props} findings={[finding]} total={24_101} />);
  expect(screen.getByTitle("24,101")).toHaveTextContent("24k");
  expect(screen.getByRole("button", { name: "a.ts:24101" })).toBeVisible();
});

it("shows each place's own values when the repeats quote different ones", async () => {
  const user = userEvent.setup();
  const row = (id: string, path: string, uses: number) => ({
    id, severity: "warning" as const, status: "new" as const, tool: "oxlint", rule: "no-explicit-any", path, line: 1,
    message: `Unexpected any (${uses} uses).`,
  });
  render(<AnalysisFindings {...props} findings={[row("a", "a.ts", 3), row("b", "b.ts", 5)]} />);
  // The heading says what the places share; each place says only what differs.
  expect(screen.getByText("Unexpected any (… uses).")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /2 places/ }));
  expect(screen.getByText("3")).toBeVisible();
  expect(screen.getByText("5")).toBeVisible();
});

it("filters by a severity count and links a summary's counts and findings to the host", async () => {
  const user = userEvent.setup();
  render(<AnalysisFindings {...props} initialSeverity="warning" />);
  const counts = within(screen.getByRole("group", { name: labels.severity }));
  expect(counts.getByRole("button", { name: /^Warning/ })).toHaveAttribute("aria-pressed", "true");
  await user.click(counts.getByRole("button", { name: /^Warning/ }));
  expect(counts.getByRole("button", { name: /^Warning/ })).toHaveAttribute("aria-pressed", "false");
});

it("links a summary's counts and leading findings through the host's addresses", () => {
  const href = ({ finding, severity }: { finding?: string; severity?: string }) => finding ? `#finding=${finding}` : `#severity=${severity}`;
  render(<AnalysisFindings {...props} layout="summary" href={href} />);
  expect(screen.getByRole("link", { name: /^Error\s*2$/ })).toHaveAttribute("href", "#severity=error");
  const first = screen.getAllByRole("link").find(link => link.getAttribute("href")?.startsWith("#finding="));
  expect(first).toBeDefined();
});

it("marks languages only when the list mixes them, once per run, and filters by language", async () => {
  const row = (id: string, path: string, language: string) => ({
    id, path, language, line: 1, message: `m ${id}`, severity: "warning" as const, status: "new" as const, tool: "t", rule: `r${id}`,
  })
  render(<AnalysisFindings labels={labels} onSelect={() => {}} findings={[
    row("1", "a/A.kt", "kotlin"), row("2", "a/B.kt", "kotlin"), row("3", "a/c.ts", "ts"),
  ]} />)
  expect(screen.getAllByRole("img", { name: "Kotlin" })).toHaveLength(1)
  expect(screen.getAllByRole("img", { name: "TypeScript" })).toHaveLength(1)
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Language" }), "TypeScript")
  expect(screen.queryByRole("img", { name: "Kotlin" })).toBeNull()
})

it("shows no language mark in a one-language list", () => {
  render(<AnalysisFindings labels={labels} onSelect={() => {}} findings={[
    { id: "1", path: "a.ts", language: "ts", line: 1, message: "m", severity: "warning", status: "new", tool: "t", rule: "r" },
  ]} />)
  expect(screen.queryByRole("img", { name: "TypeScript" })).toBeNull()
})

it("in compact density hides empty counts, the sort of a short list and the tool and rule, and keys a roll-up to its own card", () => {
  const { container } = render(<AnalysisFindings {...props} density="compact" status="mark" />);
  expect(screen.queryByRole("combobox", { name: labels.sort })).toBeNull();
  const rolled = container.querySelector('[data-eld-card^="finding-group:"]')!;
  expect(rolled.getAttribute("data-eld-card")).toMatch(/^finding-group:3:/);
  expect(container.querySelectorAll('[data-eld-card^="finding:"]').length).toBeGreaterThan(0);
  // The tool and rule stay in the row for a reader and a search, out of sight.
  const first = diagnostics[0]!;
  expect(screen.getAllByText(`${first.tool} · ${first.rule}`)[0]!.closest("span")).toHaveClass(css.srOnly);
});
