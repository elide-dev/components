import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { fromChartJson } from "../charts/proto";
import fixture from "../stories/fixtures/cache-usage.json";
import { UsageReport } from "./usage-report";

const usage = fromChartJson("UsageReport", fixture);

it("synchronizes daily readings and switches the quota at the billing boundary", async () => {
  const user = userEvent.setup();
  render(<UsageReport {...usage} />);
  const daily = screen.getByRole("slider", { name: "Daily transfers" });
  expect(screen.queryByText("Incomplete usage")).toBeNull();
  expect(screen.getByRole("group", { name: "Oct 12 – 18" })).toHaveAttribute("data-state", "active");
  const meter = screen.getByRole("meter");
  expect(meter).toHaveAttribute("value", "747");
  expect(meter).toHaveAttribute("max", "1000");
  expect(screen.getByText("Remaining")).toHaveTextContent("253 GiB");
  await user.click(screen.getByText("Daily breakdown"));
  const rows = within(screen.getByRole("table", { name: "Daily transfers" }));
  await user.click(rows.getByRole("button", { name: "Oct 11" }));
  expect(daily).toHaveValue("6");
  expect(screen.getByText("Over allowance by")).toHaveTextContent("115 GiB");
  expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toMatch(/1,115\sGiB/);
  await user.click(screen.getByText("Combined traffic", { selector: "summary > span" }));
  const trend = screen.getByRole("slider", { name: "Combined traffic" });
  expect(trend).toHaveValue("6");
  expect(trend.getAttribute("aria-valuetext")).toContain("123 GiB");
  trend.focus();
  await user.keyboard("{ArrowRight}");
  expect(daily).toHaveValue("7");
  expect(screen.getByText("Transfer mix · Oct 12")).toBeVisible();
  expect(screen.getByText("Remaining")).toHaveTextContent("253 GiB");
  await user.selectOptions(screen.getByRole("combobox"), usage.periods[1]!.first);
  expect(daily).toHaveValue("0");
  expect(trend).toHaveValue("0");
  expect(rows.getAllByRole("button")).toHaveLength(7);
});

it("preserves a day absent from the feed as a gap and withholds incomplete totals", async () => {
  const user = userEvent.setup();
  const data = { ...usage.data, categories: usage.data.categories.slice(0, -1),
    series: usage.data.series.map(s => ({ ...s, values: s.values.slice(0, -1) })) };
  render(<UsageReport {...usage} data={data} />);
  expect(screen.getByText("Incomplete usage")).toBeVisible();
  expect(screen.getByText("Incomplete day")).toBeVisible();
  expect(screen.queryByRole("meter")).toBeNull();
  expect(screen.queryByText("Remaining")).toBeNull();
  const daily = screen.getByRole("slider", { name: "Daily transfers" });
  expect(daily).toHaveValue("13");
  daily.focus();
  await user.keyboard("{ArrowLeft}");
  expect(screen.getByText("Transfer mix · Oct 17")).toBeVisible();
  expect(screen.queryByRole("meter")).toBeNull();
});

it("distinguishes a zero allowance from an unknown limit and never divides by zero", () => {
  const { rerender } = render(<UsageReport {...usage} periods={usage.periods.map(p => ({ ...p, limit: 0 }))} />);
  expect(screen.getByText("Over allowance by")).toHaveTextContent("747 GiB");
  expect(screen.queryByRole("meter")).toBeNull();
  rerender(<UsageReport {...usage} periods={usage.periods.map(p => ({ ...p, limit: null }))} />);
  expect(screen.getByText("Allowance unknown")).toBeVisible();
  expect(screen.queryByText("Over allowance by")).toBeNull();
  rerender(<UsageReport {...usage} periods={[]} />);
  expect(screen.getByRole("status")).toHaveTextContent("No transfers recorded");
});
