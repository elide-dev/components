import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { AreaChart, type AreaChartProps } from "./area-chart";

const props: AreaChartProps = {
  label: "Downloads",
  labels: { empty: "No measurements", table: "Daily traffic", reference: "Reference" },
  data: {
    unit: "GiB",
    categories: ["Mon", "Tue", "Wed"].map(id => ({ id, label: id })),
    series: [
      { id: "npm", label: "npm", values: [1, 2, 3] },
      { id: "oci", label: "OCI", values: [3, 2, 1] },
    ],
  },
};

it("fills from zero in overlay mode and from each previous boundary when stacked", () => {
  const { container, rerender } = render(<AreaChart {...props} reference={4} />);
  const contours = () => container.querySelectorAll("path[vector-effect]:not([data-bridge])");
  expect(contours()[1]).toHaveAttribute("d", "M0,25C9.167,29.583,40.833,45.417,50,50C59.167,54.583,90.833,70.417,100,75");
  rerender(<AreaChart {...props} mode="stacked" />);
  expect(contours()[1]).toHaveAttribute("d", "M0,0C9.167,0,40.833,0,50,0C59.167,0,90.833,0,100,0");
  expect(container.querySelectorAll("path[fill-opacity]")[1]).toHaveAttribute("d", "M0,0C9.167,0,40.833,0,50,0C59.167,0,90.833,0,100,0L100,25C90.833,29.583,59.167,45.417,50,50C40.833,54.583,9.167,70.417,0,75Z");
});

it("normalizes complete columns only while showing raw units in the readout and table", async () => {
  const user = userEvent.setup();
  const data = { ...props.data, series: props.data.series.map((row, i) => ({ ...row, values: [i ? 3 : 1, 0, i ? 1 : 4] })) };
  const { container } = render(<AreaChart {...props} data={data} mode="normalized" />);
  const lines = container.querySelectorAll("path[vector-effect]:not([data-bridge])");
  expect(lines[0]).toHaveAttribute("d", "M0,75ZM100,20Z");
  expect(lines[1]).toHaveAttribute("d", "M0,0ZM100,0Z");
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toMatch(/npm 4\sGiB/);
  await user.click(screen.getByText("Daily traffic"));
  expect(within(screen.getByRole("table")).getAllByText("0 GiB")).toHaveLength(2);
});

it.each([null, -1, NaN, Infinity])("leaves a gap in every boundary if one value is %s", value => {
  const data = { ...props.data, series: [props.data.series[0]!, { ...props.data.series[1]!, values: [3, value, 1] }] };
  const { container } = render(<AreaChart {...props} data={data} mode="stacked" />);
  const lines = container.querySelectorAll("path[vector-effect]:not([data-bridge])");
  expect(lines[0]).toHaveAttribute("d", "M0,75ZM100,25Z");
  expect(lines[1]).toHaveAttribute("d", "M0,0ZM100,0Z");
});
