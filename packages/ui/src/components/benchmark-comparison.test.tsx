import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { BenchmarkComparison } from "./benchmark-comparison";

it("uses direction for the verdict while keeping bar lengths on one scale", () => {
  const rows = [
    { label: "A", baseline: 80, candidate: 100 },
    { label: "B", baseline: 50, candidate: 50 },
  ];
  const { container, rerender } = render(<BenchmarkComparison rows={rows} better="higher" unit="ops/s" />);
  expect(screen.getByText("Improved by 25%")).toBeVisible();
  expect(screen.getByText("Unchanged")).toBeVisible();
  expect(screen.getByText("80 ops/s")).toBeVisible();
  expect(Array.from(container.querySelectorAll<HTMLElement>("[aria-hidden] > div"), bar => bar.style.width))
    .toEqual(["80%", "100%", "50%", "50%"]);
  rerender(<BenchmarkComparison rows={rows} better="lower" unit="ms" />);
  expect(screen.getByText("Regressed by 25%")).toBeVisible();
});

it("distinguishes a zero measurement from missing or invalid data", () => {
  const rows = [0, null, NaN, -1].map(candidate => ({ label: "A", baseline: 0, candidate }));
  const { container } = render(<BenchmarkComparison rows={rows} better="lower" unit="ms" />);
  expect(screen.getAllByText("Relative change unavailable")).toHaveLength(4);
  expect(screen.getAllByText("0 ms")).toHaveLength(5);
  expect(screen.getAllByText("—")).toHaveLength(3);
  for (const bar of container.querySelectorAll("[aria-hidden] > div")) expect(bar).toHaveStyle({ width: "0%" });
});
