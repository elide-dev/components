import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TableOfContents } from "./table-of-contents";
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
  const lines = container.querySelectorAll("path[vector-effect]:not([data-bridge])");
  expect(lines).toHaveLength(2);
  expect(lines[0]).toHaveAttribute("d", "M0,100L25,80M75,90L100,60");
  expect(lines[0]).toHaveAttribute("stroke", "var(--chart-secondary)");
  expect(lines[1]).toHaveAttribute("d", "M0,80C4.583,76.333,20.417,63.667,25,60C29.583,56.333,45.417,43.667,50,40C54.583,36.333,70.417,20,75,20C79.583,20,95.417,44.5,100,50");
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

it("moves the same marker and refreshes paths and table cells when data changes", async () => {
  const user = userEvent.setup();
  const { container, rerender } = render(<LineChart {...props} />);
  const svg = container.querySelector("svg:has(path[vector-effect])")!;
  const marker = svg.nextElementSibling;
  const path = svg.querySelector("path:not([data-bridge])")!;
  const original = path.getAttribute("d");
  const cursor = screen.getByRole("slider");
  cursor.focus();
  await user.keyboard("{Home}");
  expect(svg.nextElementSibling).toBe(marker);
  expect(marker).toHaveStyle({ left: "0%" });
  await user.click(screen.getByText("Inspect requests"));
  const series = [{ ...props.data.series[0]!, values: [15, 20, null, 10, 40] }, props.data.series[1]!];
  rerender(<LineChart {...props} data={{ ...props.data, series }} />);
  expect(path.getAttribute("d")).not.toBe(original);
  const table = within(screen.getByRole("table"));
  expect(table.getByRole("row", { name: /Run a 15\sms/ })).toHaveAttribute("aria-current", "true");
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

describe("chart pointer scheduling", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function pointer() {
    const slider = screen.getByRole("slider");
    const measure = vi.spyOn(slider, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 40));
    const move = (clientX: number) => fireEvent.pointerMove(slider, { pointerType: "mouse", clientX });
    return { slider, measure, move };
  }

  it("shares one frame with scroll navigation and measures both before selecting the latest point", () => {
    const select = vi.fn();
    render(<>
      <LineChart {...props} onSelect={select} />
      <h2 id="runs">Runs</h2>
      <TableOfContents items={[{ id: "runs", label: "Runs" }]} />
    </>);
    const { slider, measure, move } = pointer();
    const heading = vi.spyOn(screen.getByRole("heading"), "getBoundingClientRect");
    for (let x = 0; x <= 50; x++) move(x);
    fireEvent.scroll(window);
    fireEvent.resize(window);
    expect(vi.getTimerCount()).toBe(1);
    expect(measure).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersToNextFrame(); });
    expect(measure).toHaveBeenCalledOnce();
    expect(heading).toHaveBeenCalledOnce();
    expect(heading).toHaveBeenCalledBefore(select);
    expect(select).toHaveBeenCalledExactlyOnceWith("c");
    expect(slider).toHaveValue("2");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the next frame's move when the previous selection commits", () => {
    const select = vi.fn();
    render(<LineChart {...props} onSelect={select} />);
    const { slider, move } = pointer();
    move(25);
    requestAnimationFrame(() => move(50));
    act(() => { vi.advanceTimersToNextFrame(); });
    expect(slider).toHaveValue("1");
    act(() => { vi.advanceTimersToNextFrame(); });
    expect(slider).toHaveValue("2");
    expect(select.mock.calls).toEqual([["b"], ["c"]]);
  });

  it("lets immediate input supersede queued hover work", () => {
    const select = vi.fn();
    render(<LineChart {...props} onSelect={select} />);
    const { slider, measure, move } = pointer();
    move(25);
    fireEvent.keyDown(slider, { key: "Home" });
    expect(slider).toHaveValue("0");
    move(25);
    fireEvent.change(slider, { target: { value: "3" } });
    expect(slider).toHaveValue("3");
    move(25);
    slider.setPointerCapture = vi.fn();
    fireEvent.pointerDown(slider, { pointerType: "mouse", clientX: 50, pointerId: 1 });
    expect(slider).toHaveValue("2");
    move(25);
    fireEvent.click(screen.getByRole("button", { name: "Run e", hidden: true }));
    expect(slider).toHaveValue("4");
    expect(select.mock.calls).toEqual([["a"], ["d"], ["c"], ["e"]]);
    expect(measure).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("discards moves when a gesture is cancelled, data changes or the chart unmounts", () => {
    const select = vi.fn();
    const { rerender, unmount } = render(<LineChart {...props} onSelect={select} />);
    const { slider, measure, move } = pointer();
    move(25);
    fireEvent.pointerCancel(slider);
    expect(vi.getTimerCount()).toBe(0);
    move(25);
    rerender(<LineChart {...props} data={{ ...props.data, categories: [...props.data.categories].reverse() }} onSelect={select} />);
    expect(vi.getTimerCount()).toBe(0);
    move(25);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(measure).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
  });
});
