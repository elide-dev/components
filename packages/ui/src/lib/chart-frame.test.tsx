import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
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
