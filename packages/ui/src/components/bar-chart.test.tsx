import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { BarChart, type BarChartProps } from "./bar-chart";

const props: BarChartProps = {
  label: "Cache traffic",
  labels: { empty: "No readings", reference: "Limit", table: "Inspect values" },
  data: {
    unit: "GiB",
    categories: [{ id: "a", label: "Monday" }, { id: "b", label: "Tuesday" }],
    series: [
      { id: "up", label: "Upload", values: [0, 50] },
      { id: "down", label: "Download", values: [null, 100] },
    ],
  },
};

it("compares grouped bars to zero and keeps missing slots distinct from measured zeros", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const { container } = render(<BarChart {...props} onSelect={onSelect} />);
  expect(Array.from(container.querySelectorAll<HTMLElement>("[data-bar]"), bar => bar.style.height))
    .toEqual(["0%", "50%", "100%"]);
  const slider = screen.getByRole("slider");
  slider.focus();
  await user.keyboard("{Home}");
  expect(onSelect).toHaveBeenCalledWith("a");
  expect(slider.getAttribute("aria-valuetext")).toMatch(/Monday.*Upload 0\sGiB.*Download —/);
});

it("stacks complete observations and preserves measured parts in the exact table", async () => {
  const user = userEvent.setup();
  const { container } = render(<BarChart {...props} mode="stacked" reference={200} />);
  expect(Array.from(container.querySelectorAll<HTMLElement>("[data-bar]"), bar => [bar.style.top, bar.style.height]))
    .toEqual([["75%", "25%"], ["25%", "50%"]]);
  await user.click(screen.getByText("Inspect values"));
  const first = within(screen.getByRole("table")).getByRole("row", { name: /Monday/ });
  expect(first).toHaveTextContent("0 GiB");
  expect(first).toHaveTextContent("—");
});

it("balances a diverging scale and stacks both signs from the center, respecting explicit outcome colors", () => {
  const data = { ...props.data, series: [
    { id: "a", label: "A", values: [30, 0], tone: "neutral" as const },
    { id: "b", label: "B", values: [-10, 0] },
    { id: "c", label: "C", values: [70, 0] },
    { id: "d", label: "D", values: [-40, 0] },
  ] };
  const { container } = render(<BarChart {...props} mode="diverging" data={data} orientation="horizontal" />);
  const bars = [...container.querySelectorAll<HTMLElement>("[data-bar]")];
  expect(bars.slice(0, 4).map(bar => [bar.style.insetInlineStart, bar.style.width])).toEqual([
    ["50%", "15%"], ["45%", "5%"], ["65%", "35%"], ["25%", "20%"],
  ]);
  expect(bars[0]!.style.backgroundColor).toBe("var(--chart-neutral)");
});

it("shows every ranked value and lets a host select by stable ID while comparing to a shared limit", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const { rerender } = render(<BarChart {...props} orientation="horizontal" selectedId="b" reference={200} onSelect={onSelect} />);
  const a = screen.getByRole("button", { name: /Monday/ });
  const b = screen.getByRole("button", { name: /Tuesday/ });
  expect(Array.from(b.querySelectorAll<HTMLElement>("[data-bar]"), bar => bar.style.width)).toEqual(["25%", "50%"]);
  await user.click(a);
  expect(onSelect).toHaveBeenCalledWith("a");
  expect(b).toHaveAttribute("aria-pressed", "true");
  rerender(<BarChart {...props} orientation="horizontal" data={{ ...props.data, series: [] }} />);
  expect(screen.getByRole("status")).toHaveTextContent("No readings");
  expect(screen.queryByRole("button")).toBeNull();
});

it("marks a single-series bar on the wrong side of the reference only when told which side is good", () => {
  const single = { ...props.data, series: [{ id: "size", label: "Size", values: [8, 16] }] };
  const marks = (better?: BarChartProps["better"]) => {
    const { container, unmount } = render(<BarChart {...props} data={single} orientation="horizontal" reference={12} better={better} />);
    const found = Array.from(container.querySelectorAll("[aria-hidden]"), node => node.getAttribute("data-missed")).filter(Boolean);
    const text = container.querySelectorAll("li")[1]!.textContent;
    unmount();
    return [found, text];
  };
  // A budget: more is worse. A target: less is worse. No direction: nothing is judged.
  expect(marks("lower")).toEqual([["over"], expect.stringContaining("↑over 16")]);
  expect(marks("higher")[0]).toEqual(["under"]);
  expect(marks()[0]).toEqual([]);
  // With several series there is no single value to judge.
  const { container } = render(<BarChart {...props} orientation="horizontal" reference={12} better="lower" />);
  expect(container.querySelector("[data-missed]")).toBeNull();
});

it("gives a stack one key, a total a row and each part's value under its bar", () => {
  const data = { unit: "MB", categories: [{ id: "a", label: "Server" }, { id: "b", label: "Client" }],
    series: [{ id: "code", label: "Code", values: [24.6, 7] }, { id: "heap", label: "Heap", values: [12.6, null] }, { id: "data", label: "Data", values: [5.2, 1] }] };
  const { container } = render(<BarChart {...props} data={data} orientation="horizontal" mode="stacked" details={{ a: <span>down 2</span> }} />);
  const [server, client] = screen.getAllByRole("button");
  // The parts are named once, above the rows, and no row is marked until one is chosen.
  expect(container.querySelector("figcaption")).toHaveTextContent("CodeHeapData");
  expect(server).toHaveAttribute("aria-pressed", "false");
  // 24.6 + 12.6 + 5.2 is 42.4, not 42.400000000000006.
  expect(server).toHaveTextContent(/42\.4\sMB/);
  expect(server).toHaveTextContent("Code 24.6");
  expect(server).toHaveTextContent("down 2");
  // One unobserved part leaves the row without a total, as it leaves it without a bar.
  expect(client).toHaveTextContent("—");
  expect(client!.querySelectorAll("[data-bar]")).toHaveLength(0);
});

it("names several grouped series once and shows a row's detail beside its value", () => {
  render(<BarChart {...props} orientation="horizontal" details={{ b: <span>new</span> }} />);
  expect(screen.getByRole("button", { name: /Tuesday/ })).toHaveTextContent("new");
  expect(screen.getByRole("button", { name: /Monday/ })).not.toHaveTextContent("new");
});

it("shows a host's rounded text and keeps the exact value in the title", () => {
  const data = { unit: "ms", categories: [{ id: "a", label: "Cold" }, { id: "b", label: "Warm" }],
    series: [{ id: "run", label: "Run", values: [5126, null] }] };
  const format = (value: number, unit: string) => (unit === "ms" && value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value} ${unit}`.trim());
  const { rerender } = render(<BarChart {...props} data={data} orientation="horizontal" format={format} />);
  expect(screen.getByText("5.1 s")).toHaveAttribute("title", expect.stringMatching(/5,126\sms/));
  // An unobserved value is still a dash, and never goes through the host.
  expect(screen.getByRole("button", { name: /Warm/ })).toHaveTextContent("—");
  // Parts under a stacked bar are written without a unit: the total carries it.
  const stack = { unit: "ms", categories: [{ id: "a", label: "Cold" }],
    series: [{ id: "x", label: "Parse", values: [4000] }, { id: "y", label: "Link", values: [1126] }] };
  rerender(<BarChart {...props} data={stack} orientation="horizontal" mode="stacked" format={format} />);
  expect(screen.getByRole("button")).toHaveTextContent("5.1 s");
  expect(screen.getByText("1126")).toHaveAttribute("title", expect.stringMatching(/1,126\sms/));
});

it("keeps one focus target and discloses all exact series in a grouped row", () => {
  const data = { ...props.data, series: [
    { id: "up", label: "Upload", values: [24_101, 0] },
    { id: "down", label: "Download", values: [1_234, 50] },
  ] };
  render(<BarChart {...props} data={data} orientation="horizontal" />);
  const row = screen.getByRole("button", { name: /Monday/ });
  expect(within(row).getByText("24k")).toBeVisible();
  expect(row.querySelector("[tabindex]")).toBeNull();
  expect(row.getAttribute("data-eld-hint")).toMatch(/Upload 24,101\sGiB · Download 1,234\sGiB/);
});
