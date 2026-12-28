import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ReleaseComparison, type SuiteRelease } from "./release-comparison";

const labels = {
  rate: "Pass rate", policy: "Includes skips", points: "pp", excluded: "Excluded", compliance: "Met expectations",
  new: "New", fixed: "Fixed", persistent: "Persistent", unreported: "Unreported", other: "Other",
  empty: "No cases", unavailable: "Missing release",
};
const a: SuiteRelease = { id: "a", label: "Run A", excluded: 1, compliance: 1, results: [
  { label: "module", id: "strict", detail: "strict", outcome: "passed" },
  { label: "module", id: "default", detail: "default", outcome: "failed" },
  { label: "old.js", id: "before", caseId: "stable", outcome: "errored" },
  { label: "skip", id: "skip", outcome: "skipped" },
  { label: "lost", id: "absent", outcome: "unreported" },
] };
const b: SuiteRelease = { id: "b", label: "Run B", excluded: 0, results: [
  { label: "module", id: "strict", detail: "strict", outcome: "failed" },
  { label: "module", id: "default", detail: "default", outcome: "errored" },
  { label: "new.js", id: "after", caseId: "stable", outcome: "passed" },
  { label: "skip", id: "skip", outcome: "passed" },
  { label: "lost", id: "absent", outcome: "passed" },
  { label: "extra", id: "extra", outcome: "failed" },
] };
const props = { labels, releases: [a, b], baselineId: "a", candidateId: "b", onOpen: vi.fn(), onChange: vi.fn() };

it("includes skips in the pass rate and separates omissions, exclusions and compliance", () => {
  render(<ReleaseComparison {...props} />);
  expect(screen.getByText("1 / 4 Passed")).toBeVisible();
  expect(screen.getByText("3 / 6 Passed")).toBeVisible();
  expect(screen.getByText("+25 pp")).toBeVisible();
  expect(screen.getByText("Met expectations 100%")).toBeVisible();
  expect(screen.getByText("Excluded 1")).toBeVisible();
  for (const name of ["New 1", "Fixed 1", "Persistent 1", "Unreported 2", "Other 1"]) {
    expect(screen.getByRole("button", { name })).toBeVisible();
  }
});

it("follows the exact mode and host-mapped identity on each side of a rename", async () => {
  const user = userEvent.setup();
  const onOpen = vi.fn();
  render(<ReleaseComparison {...props} onOpen={onOpen} />);
  await user.click(screen.getByRole("button", { name: /Candidate · Failed · module strict/ }));
  await user.click(screen.getByRole("button", { name: "Persistent 1" }));
  await user.click(screen.getByRole("button", { name: /Baseline · Failed · module default/ }));
  await user.click(screen.getByRole("button", { name: "Fixed 1" }));
  const buttons = within(screen.getByRole("list")).getAllByRole("button");
  await user.click(buttons[0]!);
  await user.click(buttons[1]!);
  expect(onOpen.mock.calls).toEqual([["b", "strict"], ["a", "default"], ["a", "before"], ["b", "after"]]);
});

it("does not report a zero rate on an empty or unknown release", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(<ReleaseComparison {...props} releases={[a, { ...b, results: [] }]} onChange={onChange} />);
  expect(screen.queryByText("0%")).toBeNull();
  expect(screen.queryByText(/ pp$/)).toBeNull();
  expect(screen.getByRole("button", { name: "Unreported 5" })).toBeVisible();
  await user.selectOptions(screen.getByRole("combobox", { name: "Candidate" }), "a");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("candidate", "a");
  rerender(<ReleaseComparison {...props} candidateId="gone" />);
  expect(screen.getByRole("status")).toHaveTextContent("Missing release");
});

it("keeps paged rows bounded and never merges cases by display label", async () => {
  const user = userEvent.setup();
  const results = Array.from({ length: 12 }, (_, index) => ({ ...b.results[0]!, id: String(index) }));
  render(<ReleaseComparison {...props} releases={[{ ...a, results: [] }, { ...b, results }]} />);
  expect(screen.getAllByRole("listitem")).toHaveLength(10);
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
});

it("abbreviates counts in filters while keeping the page range exact", () => {
  const results = Array.from({ length: 24_101 }, (_, index) => ({ ...b.results[0]!, id: String(index) }));
  render(<ReleaseComparison {...props} releases={[{ ...a, results: [] }, { ...b, results }]} />);
  const filter = screen.getByRole("button", { name: /^Unreported / });
  const count = within(filter).getByTitle("24,101");
  expect(count).toHaveTextContent("24k");
  expect(count).not.toHaveAttribute("tabindex");
  expect(screen.getByText("1–10 / 24,101")).toBeVisible();
});
