import { renderToStaticMarkup } from "react-dom/server";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { PieChart, type PieChartProps } from "./pie-chart";

const props: PieChartProps = {
  label: "Transfer", unit: "GiB",
  labels: { total: "Total", incomplete: "Partial report", empty: "No transfers" },
  slices: [
    { id: "in", label: "Uploads", value: 2 },
    { id: "out", label: "Downloads", value: 6 },
  ],
};

it("retains the input order of angles and follows stable IDs across reorders", async () => {
  const user = userEvent.setup();
  const { container, rerender } = render(<PieChart {...props} />);
  expect(screen.getByRole("figure", { name: "Transfer" })).toHaveTextContent("Total 8 GiB");
  const first = container.querySelector("svg path")!;
  expect(first).toHaveAttribute("d", "M0,-96A96,96,0,0,1,96,0L0,0Z");
  const color = first.getAttribute("fill");
  expect(screen.getByRole("button", { name: /Downloads 6\sGiB 75%/, pressed: true })).toBeVisible();
  await user.click(first);
  rerender(<PieChart {...props} slices={[...props.slices].reverse()} />);
  expect(container.querySelectorAll("svg path")[1]).toHaveAttribute("fill", color);
  expect(screen.getByRole("button", { name: /Uploads 2\sGiB 25%/, pressed: true })).toBeVisible();
});

it("keeps selection controlled when activating a slice by keyboard", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const { rerender } = render(<PieChart {...props} variant="donut" selectedId="in" onSelect={onSelect} />);
  const downloads = screen.getByRole("button", { name: /Downloads/ });
  downloads.focus();
  await user.keyboard("{Enter}");
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("out");
  expect(downloads).toHaveAttribute("aria-pressed", "false");
  rerender(<PieChart {...props} variant="donut" selectedId="out" onSelect={onSelect} />);
  expect(downloads).toHaveAttribute("aria-pressed", "true");
});

it("keeps tiny amounts distinct from zero and prevents rounded shares from implying a whole", async () => {
  const user = userEvent.setup();
  const { container } = render(<PieChart {...props} slices={[
    props.slices[1]!, { id: "tiny", label: "Headers", value: 0.0001 }, { id: "zero", label: "Other", value: 0 },
  ]} />);
  expect(screen.getByRole("button", { name: /Downloads 6\sGiB >99\.9%/ })).toBeVisible();
  expect(screen.getByRole("button", { name: /Headers 0\.0001\sGiB <0\.1%/ })).toBeVisible();
  expect(screen.getByRole("button", { name: /Other 0\sGiB 0%/ })).toBeVisible();
  expect(container.querySelectorAll("svg path title")).toHaveLength(2);
  await user.click(screen.getByRole("button", { name: /Headers/ }));
  expect(container.querySelector("svg > circle[transform]")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /Other/ }));
  expect(container.querySelector("svg > circle[transform]")).toBeNull();
});

it("withholds shares when a part is missing or invalid, without losing the exact rows", () => {
  const { container, rerender } = render(<PieChart {...props} slices={[]} />);
  expect(screen.getByRole("status")).toHaveTextContent("No transfers");
  expect(screen.queryByText("0 GiB")).toBeNull();
  for (const value of [null, -1, Infinity, NaN, 0]) {
    rerender(<PieChart {...props} slices={[
      { id: "in", label: "Uploads", value: value === 0 ? 0 : 8 }, { id: "out", label: "Downloads", value },
    ]} />);
    expect(screen.getByRole("status")).toHaveTextContent(value === 0 ? "No transfers" : "Partial report");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("figure")).not.toHaveTextContent("%");
    expect(container.querySelector("svg")).toBeNull();
  }
});

it("previews a share on hover and restores the pinned category on leave", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<PieChart {...props} variant="donut" onSelect={onSelect} />);
  const uploads = screen.getByRole("button", { name: /Uploads/ });
  await user.hover(uploads);
  expect(screen.getAllByText("25%")).toHaveLength(2);
  expect(uploads).toHaveAttribute("aria-pressed", "false");
  await user.unhover(uploads);
  expect(screen.getAllByText("75%")).toHaveLength(2);
  expect(onSelect).not.toHaveBeenCalled();
});

it("includes the exact amount and share in server-rendered SVG titles", () => {
  const html = renderToStaticMarkup(<PieChart {...props} />);
  expect(html).toMatch(/<title>Uploads · 2\sGiB · 25%<\/title>/);
  expect(html).toMatch(/<title>Downloads · 6\sGiB · 75%<\/title>/);
});
