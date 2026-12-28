import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { metricReadoutClasses as css } from "../lib/styles/metric-readout";
import { MetricReadout, type MetricReadoutProps } from "./metric-readout";

const props: MetricReadoutProps = {
  label: "Queue", unit: "jobs", sample: { value: 0, at: 100 }, limit: 100, now: 100, staleAfter: 50,
  state: "idle",
  labels: {
    idle: "Idle", delayed: "Delayed", disconnected: "Offline", stale: "Stale",
    active: "Working", missing: "No data", lastKnown: "Last known",
  },
};

it("keeps zero, missing and a stale last reading distinct as the host clock moves", () => {
  const { rerender } = render(<MetricReadout {...props} />);
  expect(screen.getByText("Idle")).toBeVisible();
  expect(screen.getByText("0")).toBeVisible();
  expect(screen.getByText("/ 100")).toBeVisible();
  rerender(<MetricReadout {...props} now={150} />);
  expect(screen.getByText("Stale")).toBeVisible();
  expect(screen.getByText("Last known")).toBeVisible();
  rerender(<MetricReadout {...props} now={99} />);
  expect(screen.getByText("No data")).toBeVisible();
  expect(screen.queryByText("0")).toBeNull();
  rerender(<MetricReadout {...props} state="active" sample={null} />);
  expect(screen.getByText("No data")).toBeVisible();
  expect(screen.queryByText("Working")).toBeNull();
});

it("shows disconnection even when the last observation reached the budget", () => {
  const { container } = render(<MetricReadout {...props} state="disconnected" sample={{ value: 100, at: 0 }}
    trend={{ label: "Queue filled", values: [0, 100, null] }} />);
  expect(screen.getByText("Offline")).toBeVisible();
  expect(screen.getByText("Last known")).toBeVisible();
  expect(screen.getByRole("img")).toHaveAccessibleName("Queue filled");
  expect(container.querySelector("time")).toHaveAttribute("datetime", "1970-01-01T00:00:00.000Z");
});

it("quiets the active state only, and takes a time format, a trend tone and a change", () => {
  const daily: MetricReadoutProps = { ...props, state: "active", status: "exceptions", formatTime: at => `day ${at}`,
    trend: { label: "Fewer jobs", values: [2, 1], tone: "regressed" }, change: <span>Down 1</span> };
  const { rerender } = render(<MetricReadout {...daily} />);
  expect(screen.getByText("Working")).toHaveClass(css.srOnly);
  expect(screen.getByText("day 100")).toBeVisible();
  expect(screen.getByText("Down 1")).toBeVisible();
  const tone = screen.getByRole("img").getAttribute("class");
  rerender(<MetricReadout {...daily} trend={{ ...daily.trend!, tone: "improved" }} />);
  expect(screen.getByRole("img").getAttribute("class")).not.toBe(tone);
  rerender(<MetricReadout {...daily} now={150} />);
  expect(screen.getByText("Stale")).not.toHaveClass(css.srOnly);
  rerender(<MetricReadout {...daily} sample={null} />);
  expect(screen.queryByText("Down 1")).toBeNull();
});

it("leaves a near-miss exact and abbreviates readings clearly below the limit", () => {
  const sample = { at: 100, value: 24_100 };
  const { rerender } = render(<MetricReadout {...props} sample={sample} limit={24_101} />);
  expect(screen.getByText("24,100")).toBeVisible();
  expect(screen.getByText("/ 24,101")).toBeVisible();
  expect(screen.queryByText("24k")).toBeNull();
  rerender(<MetricReadout {...props} sample={sample} limit={50_000} />);
  expect(screen.getByText("24k")).toBeVisible();
  expect(screen.getByText("50k")).toBeVisible();
});
