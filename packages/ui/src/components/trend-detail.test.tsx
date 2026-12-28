import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { startupTrend } from "../stories/fixtures/trend";
import { TrendDetail } from "./trend-detail";

it("retains missing slots and uses the same samples, reference and run links in all views", async () => {
  const user = userEvent.setup();
  const { container } = render(<TrendDetail {...startupTrend} />);
  const slider = screen.getByRole("slider");
  const paths = container.querySelectorAll("svg path[vector-effect]:not([data-bridge])");
  expect(paths[0]!.getAttribute("d")?.match(/M/g)).toHaveLength(2);
  const open = screen.getByRole("link", { name: "Open run" });
  const visit = vi.fn((event: Event) => event.preventDefault());
  open.addEventListener("click", visit);
  slider.focus();
  fireEvent.change(slider, { target: { value: "7" } });
  expect(slider).toHaveAttribute("aria-valuetext", expect.stringContaining("No sample"));
  expect(open).toHaveAttribute("href", "#build-8");
  expect(visit).not.toHaveBeenCalled();
  await user.keyboard("{ArrowRight}{ArrowRight}");
  expect(slider).toHaveAttribute("aria-valuetext", expect.stringContaining("21 ms"));
  await user.keyboard("{Enter}");
  expect(visit).toHaveBeenCalledOnce();
  await user.click(screen.getByText("Build history"));
  const table = within(screen.getByRole("table"));
  expect(table.getAllByRole("row")).toHaveLength(15);
  expect(table.getByRole("link", { name: "#10" })).toHaveAttribute("href", "#build-10");
  expect(table.getByText("No sample")).toBeVisible();
  const summary = container.querySelector("summary")!;
  slider.focus();
  await user.keyboard("{Escape}");
  await vi.waitFor(() => expect(summary).toHaveFocus());
  expect(screen.getByRole("img")).toHaveAccessibleName(startupTrend.description);
});

it("preserves the observed run on reorder and handles a flat series, zero, stale and empty windows", () => {
  const samples = startupTrend.samples.slice(0, 3).map((sample, i) => ({ ...sample, value: 0, stale: i === 0 }));
  const props = { ...startupTrend, reference: undefined };
  const { container, rerender } = render(<TrendDetail {...props} samples={samples} />);
  expect(container.querySelector("path[vector-effect]:not([data-bridge])")).toHaveAttribute("d", "M0,50C9.167,50,40.833,50,50,50C59.167,50,90.833,50,100,50");
  const slider = screen.getByRole("slider");
  fireEvent.change(slider, { target: { value: "0" } });
  expect(slider).toHaveAttribute("aria-valuetext", expect.stringContaining("0 ms · Stale"));
  rerender(<TrendDetail {...props} samples={[...samples].reverse()} />);
  expect(slider).toHaveValue("2");
  rerender(<TrendDetail {...props} samples={[samples[0]!]} />);
  expect(container.querySelector("path[vector-effect]:not([data-bridge])")).toHaveAttribute("d", "M50,50Z");
  rerender(<TrendDetail {...props} samples={[]} />);
  expect(screen.getByText("No builds in this interval")).toBeVisible();
  expect(screen.queryByRole("slider")).toBeNull();
});

it("summarizes the collapsed sample while keeping slider readings exact", () => {
  const sample = { ...startupTrend.samples[0]!, value: 24_101 };
  render(<TrendDetail {...startupTrend} samples={[sample]} />);
  const value = screen.getByText("24k");
  expect(value.closest("summary")).toBeTruthy();
  expect(value.closest("data")).not.toHaveAttribute("tabindex");
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toContain("24,101 ms");
});
