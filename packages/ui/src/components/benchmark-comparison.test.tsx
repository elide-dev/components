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

it("draws both values as bars from zero and writes the change as a factor", () => {
  const rows = [
    { label: "Cold", baseline: 200, candidate: 50 },
    { label: "Warm", baseline: 20, candidate: 40 },
    { label: "Idle", baseline: 10, candidate: null },
  ];
  const widths = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>("[data-bar]"), bar => bar.style.width);
  const { container, rerender } = render(
    <BenchmarkComparison rows={rows} better="lower" unit="ms" plot="bars" change="factor" baselineLabel="Before" candidateLabel="After" />);
  const [cold, warm, idle] = screen.getAllByRole("listitem");
  // One scale for every row: the largest value fills its track, and a missing value draws no bar.
  expect(widths(container)).toEqual(["100%", "25%", "10%", "20%", "5%"]);
  expect(cold).toHaveTextContent("Before 200ms");
  expect(cold).toHaveTextContent("After 50ms");
  expect(cold).toHaveTextContent("Improved by 75%");
  expect(cold).toHaveTextContent("↓4×");
  expect(cold!.querySelector("[data-tone]")).toHaveAttribute("data-tone", "improved");
  expect(warm).toHaveTextContent("↑2×");
  expect(warm!.querySelector("[data-tone]")).toHaveAttribute("data-tone", "regressed");
  expect(idle).toHaveTextContent("Relative change unavailable");
  // Each row against its own larger value, where rows differ by orders of magnitude.
  rerender(<BenchmarkComparison rows={rows} better="lower" unit="ms" plot="bars" scale="row" />);
  expect(widths(container)).toEqual(["100%", "25%", "50%", "100%", "100%"]);
  expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("↓75%");
});

it("writes a factor in the shift plot too", () => {
  render(<BenchmarkComparison rows={[{ label: "Parse", baseline: 12, candidate: 66 }]} better="higher" unit="MiB/s" change="factor" />);
  expect(screen.getByRole("listitem")).toHaveTextContent("5.5×");
});

it("lets a host write each bar's value and keeps the exact one in the title", () => {
  const format = (value: number, unit: string) => (value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value} ${unit}`);
  render(<BenchmarkComparison rows={[{ label: "Cold", baseline: 1740, candidate: 37.2 }]} better="lower" unit="ms" plot="bars" format={format} />);
  expect(screen.getByText("1.7 s")).toHaveAttribute("title", "1,740 ms");
  expect(screen.getByText("37.2 ms")).toHaveAttribute("title", "37.2 ms");
});
