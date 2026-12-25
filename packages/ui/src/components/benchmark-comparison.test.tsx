import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { BenchmarkComparison } from "./benchmark-comparison";

const dots = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>("[data-dot]"), dot => dot.style.left);

it("uses direction for the verdict while plotting every change on one axis", () => {
  const rows = [
    { label: "A", baseline: 80, candidate: 100 },
    { label: "B", baseline: 50, candidate: 50 },
  ];
  const { container, rerender } = render(<BenchmarkComparison rows={rows} better="higher" unit="ops/s" />);
  const [a, b] = screen.getAllByRole("listitem");
  expect(a).toHaveTextContent("Improved by 25%");
  expect(a).toHaveTextContent("Baseline 80ops/s→Candidate 100 ops/s");
  expect(a).toHaveTextContent("↑");
  expect(b).toHaveTextContent("Unchanged");
  expect(b).toHaveTextContent("≈");
  // The largest change reaches the edge of the axis; no change sits on the center line.
  expect(dots(container)).toEqual(["96%", "50%"]);
  rerender(<BenchmarkComparison rows={rows} better="lower" unit="ms" />);
  expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Regressed by 25%");
  expect(dots(container)).toEqual(["96%", "50%"]);
});

it("distinguishes a zero measurement from missing or invalid data", () => {
  const rows = [0, null, NaN, -1].map(candidate => ({ label: "A", baseline: 0, candidate }));
  const { container } = render(<BenchmarkComparison rows={rows} better="lower" unit="ms" />);
  expect(screen.getAllByText("Relative change unavailable")).toHaveLength(4);
  const items = screen.getAllByRole("listitem");
  expect(items[0]).toHaveTextContent("Baseline 0ms→Candidate 0 ms");
  for (const item of items.slice(1)) expect(item).toHaveTextContent(/Baseline 0ms→Candidate —A/);
  expect(dots(container)).toEqual([]);
});

it("keeps a drop to zero on the axis and names the compared versions", () => {
  const rows = [{ label: "A", baseline: 10, candidate: 0 }, { label: "B", baseline: 10, candidate: 12 }];
  const { container } = render(<BenchmarkComparison rows={rows} better="lower" unit="ms" baselineLabel="v1.5" candidateLabel="v1.6" />);
  expect(dots(container)[0]).toBe("4%");
  expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Improved by 100%");
  expect(screen.getAllByText("v1.5").length).toBeGreaterThan(0);
});

it("can keep both values and their names for narrow containers", () => {
  const args = { rows: [{ label: "A", baseline: 10, candidate: 5 }], better: "lower", unit: "ms", baselineLabel: "K2", candidateLabel: "Substrate" } as const;
  const { container, rerender } = render(<BenchmarkComparison {...args} />);
  expect(container.querySelector("p")).toBeNull();
  rerender(<BenchmarkComparison {...args} narrowValues="always" />);
  expect(container.querySelector("p")).toHaveTextContent("K2→Substrate");
  expect(container.querySelector("p")).toHaveAttribute("aria-hidden", "true");
});
