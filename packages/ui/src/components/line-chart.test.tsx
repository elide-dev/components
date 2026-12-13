import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { LineChart, type LineChartProps } from "./line-chart";

const props: LineChartProps = {
  label: "Latency",
  labels: { empty: "No samples", table: "Inspect requests", reference: "Budget" },
  reference: 100,
  data: {
    categories: ["a", "b", "c", "d", "e"].map(id => ({ id, label: "Run " + id })),
    unit: "ms",
    series: [
      { id: "median", label: "Median", tone: "secondary", values: [0, 20, null, 10, 40] },
      { id: "p95", label: "p95", tone: "primary", values: [20, 40, 60, 80, 50] },
    ],
  },
};

it("uses one scale, retains a missing slot, and preserves the selected run across the plot and table", async () => {
  const user = userEvent.setup();
  const { container } = render(<LineChart {...props} />);
  const lines = container.querySelectorAll("path[vector-effect]");
  expect(lines).toHaveLength(2);
  expect(lines[0]).toHaveAttribute("d", "M0,100L25,80M75,90L100,60");
  expect(lines[0]).toHaveAttribute("stroke", "var(--chart-secondary)");
  expect(lines[1]).toHaveAttribute("d", "M0,80L25,60L50,40L75,20L100,50");
  const cursor = screen.getByRole("slider");
  cursor.focus();
  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(cursor).toHaveAttribute("aria-valuetext", expect.stringContaining("Run c, Median —, p95 60"));
  await user.click(screen.getByText("Inspect requests"));
  const table = within(screen.getByRole("table"));
  expect(table.getByRole("row", { name: /Run c/ })).toHaveAttribute("aria-current", "true");
  await user.click(table.getByRole("button", { name: "Run a" }));
  expect(cursor).toHaveValue("0");
});

it("uses stable controlled selections and supports an empty series", async () => {
  const onSelect = vi.fn();
  const user = userEvent.setup();
  const { rerender } = render(<LineChart {...props} selectedId="b" onSelect={onSelect} />);
  const cursor = screen.getByRole("slider");
  cursor.focus();
  await user.keyboard("{End}");
  expect(onSelect).toHaveBeenCalledWith("e");
  expect(cursor).toHaveValue("1");
  rerender(<LineChart {...props} data={{ ...props.data, series: [] }} />);
  expect(screen.getByRole("status")).toHaveTextContent("No samples");
  expect(screen.queryByRole("slider")).toBeNull();
});
