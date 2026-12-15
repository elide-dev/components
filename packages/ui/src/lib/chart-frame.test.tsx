import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { formatChartValue } from "./chart";
import { ChartFrame } from "./chart-frame";

function renderAxis(domain: [number, number], unit: string) {
  render(
    <ChartFrame label="Cache" labels={{ empty: "Empty", reference: "Target", table: "History" }}
      domain={domain} data={{
        unit, categories: [{ id: "a", label: "Mon" }, { id: "b", label: "Tue" }],
        series: [{ id: "hits", label: "Hits", values: domain }],
      }}>
      {() => null}
    </ChartFrame>,
  );
}

it("preserves distinct percentage ticks when compact labels collide", () => {
  renderAxis([10.0001, 10.0005], "%");
  const ticks = screen.getAllByText(/^10\.000\d%$/, { selector: "span[aria-hidden]" });
  expect(ticks.map(tick => tick.textContent)).toEqual(["10.0001%", "10.0002%", "10.0003%", "10.0004%", "10.0005%"]);
});

it("keeps compact notation when the ticks are already distinct", () => {
  renderAxis([0, 4000], "requests");
  expect(screen.getByText("2K")).toBeVisible();
});

it("preserves full precision and switches formatting locales across successive chart renders", () => {
  const value = 12345.678912345;
  for (const locale of ["en-US", "de-DE", "ar-EG", "en-US"]) {
    const expected = value.toLocaleString(locale, { maximumSignificantDigits: 21 });
    expect(formatChartValue(value, "MB", locale)).toBe(expected + "\u00a0MB");
    expect(formatChartValue(value, "%", locale)).toBe(expected + "%");
  }
});
