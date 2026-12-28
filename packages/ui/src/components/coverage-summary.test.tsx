import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CoverageSummary } from "./coverage-summary";

it("colors each kind of coverage by its tier and shows the counts behind it", () => {
  const { container } = render(<CoverageSummary label="Coverage" thresholds={{ low: 0.5, high: 0.9 }} metrics={[
    { label: "Lines", covered: 184, total: 200 },
    { label: "Branches", covered: 61, total: 84 },
    { label: "Functions", covered: 17, total: 38 },
    { label: "Statements", covered: 9, total: 10, thresholds: { low: 0.95, high: 0.99 } },
    { label: "Regions", covered: null, total: null },
  ]} />);
  expect(screen.getByLabelText("Coverage").tagName).toBe("DL");
  expect([...container.querySelectorAll("dd")].map(cell => cell.querySelector("[data-coverage-tier]")?.getAttribute("data-coverage-tier") ?? null))
    .toEqual(["met", "partial", "low", "low", null]);
  expect(container.querySelectorAll("dd")[1]).toHaveTextContent("72.6%61/ of 84");
  expect(container.querySelectorAll("dd")[4]).toHaveTextContent("Coverage unavailable");
});

it("leaves the percentages uncolored without thresholds", () => {
  const { container } = render(<CoverageSummary label="Coverage" metrics={[{ label: "Lines", covered: 1, total: 2 }]} />);
  expect(container.querySelector("[data-coverage-tier]")).toBeNull();
});

it("shortens headline counts unless doing so would hide missed lines", () => {
  const metrics = [
    { label: "Lines", covered: 24_101, total: 30_000 },
    { label: "Branches", covered: 24_100, total: 24_101 },
  ];
  const { container, rerender } = render(<CoverageSummary label="Coverage" metrics={metrics} />);
  const [lines, branches] = container.querySelectorAll("dd");
  expect(lines).toHaveTextContent("80.3%");
  expect(lines!.querySelector('data[value="24101"]')).toHaveTextContent("24k");
  expect(lines!.querySelector('data[value="24101"]')).toHaveAttribute("title", "24,101");
  expect(branches).toHaveTextContent("99.9%24,100/ of 24,101");
  rerender(<CoverageSummary label="Coverage" metrics={metrics} counts="hint" />);
  expect(screen.getByTitle("24,101 of 30,000")).toBeVisible();
});

it("moves the counts into each cell's hint, focusable to be read by keyboard", () => {
  const { container } = render(<CoverageSummary label="Coverage" counts="hint" metrics={[{ label: "Lines", covered: 184, total: 200 }]} />);
  const cell = container.querySelector("[data-slot=stat-cell]")!;
  expect(cell).toHaveAttribute("title", "184 of 200");
  expect(cell).toHaveAttribute("tabindex", "0");
  expect(container.querySelector("dd")).not.toHaveTextContent("184");
});
